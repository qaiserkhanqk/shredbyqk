// Account privacy on the server (pre-launch brief §5 and QK decision H, 20 Dec 2026): runs supabase/schema.sql and
// every migration in a disposable in-memory Postgres (PGlite) with synthetic accounts through the app's real role
// (authenticated, row-level security on), then 20261220_account_privacy.sql, its re-run and its rollback.
//
// Run (PGlite is NOT a project dependency; install it in a scratch folder first, as tests/server-consent.pglite.mjs says):
//   PGLITE_DIR=/path/to/pg node tests/account-privacy.pglite.mjs
// Without PGlite it prints SKIPPED and exits 0, so the normal unit suite stays green.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let PGlite;
try {
  const req = createRequire(path.join(process.env.PGLITE_DIR || ROOT, 'package.json'));
  ({ PGlite } = await import(pathToFileURL(req.resolve('@electric-sql/pglite')).href));
} catch {
  console.log('account-privacy: SKIPPED (PGlite not installed; see the header of tests/server-consent.pglite.mjs). Server side unverified in this run.');
  process.exit(0);
}

const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const MIG = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort().map(f => `supabase/migrations/${f}`);
const THIS = 'supabase/migrations/20261220_account_privacy.sql', DOWN = 'supabase/migrations/rollback/20261220_account_privacy_down.sql';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra); } };

// Same Supabase stand-in as tests/server-consent.pglite.mjs.
const SHIM = `
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`;

const U = n => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const A = U('a1'), B = U('b1'); // two synthetic people who share one phone
const EP = 'https://push.example.invalid/endpoint-shared-phone-0001';

async function as(db, uid, sql) {
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}; select set_config('request.jwt.claim.sub', '${uid || ''}', false);`);
  try { return await db.query(sql); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`); }
}
const tryAs = async (db, uid, sql) => { try { await as(db, uid, sql); return null; } catch (e) { return e.message; } };
async function fresh(files) {
  const db = new PGlite(); await db.exec(SHIM);
  await db.exec(read('supabase/schema.sql'));
  for (const f of files) { try { await db.exec(read(f)); } catch (e) { throw new Error(`${f}: ${e.message}`); } }
  await db.exec(`insert into auth.users (id, email) values ('${A}', 'a@test.invalid'), ('${B}', 'b@test.invalid') on conflict do nothing;`);
  return db;
}
const owner = async db => (await db.query(`select client_id from public.push_subs where endpoint = '${EP}'`)).rows[0]?.client_id || null;

// Part 1: the defect on the 19 Dec server (no 20261220 file). A saved the phone's address, B signs in on the same phone.
{
  const db = await fresh(MIG.filter(f => f !== THIS));
  await as(db, A, `insert into public.push_subs (endpoint, client_id, p256dh, auth) values ('${EP}', auth.uid(), 'k', 'x')`);
  const err = await tryAs(db, B, `insert into public.push_subs (endpoint, client_id, p256dh, auth) values ('${EP}', auth.uid(), 'k2', 'x2') on conflict (endpoint) do update set client_id = excluded.client_id`);
  ok('before: B\'s upsert of the shared phone\'s address is refused (reproduces the leak)', !!err, err || 'no error');
  ok('before: the address still belongs to A, so A\'s pushes keep reaching B\'s lock screen', await owner(db) === A);
  ok('before: no push_detail column', !(await db.query(`select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'push_detail'`)).rows.length);
}

// Part 2: every file, including 20261220.
const db = await fresh(MIG);
{
  const col = (await db.query(`select data_type, column_default, is_nullable from information_schema.columns where table_name = 'profiles' and column_name = 'push_detail'`)).rows[0];
  ok('push_detail exists, boolean, not null, default false', col?.data_type === 'boolean' && col.is_nullable === 'NO' && /false/.test(col.column_default || ''), JSON.stringify(col));
  ok('a new profile starts generic (push_detail false)', (await db.query(`select push_detail from public.profiles where id = '${A}'`)).rows[0]?.push_detail === false);
  ok('a person can set their own push_detail', !(await tryAs(db, A, `update public.profiles set push_detail = true where id = auth.uid()`)) && (await db.query(`select push_detail from public.profiles where id = '${A}'`)).rows[0].push_detail === true);
  await as(db, B, `update public.profiles set push_detail = true where id = '${A}'`); // RLS: touches nothing
  await db.exec(`update public.profiles set push_detail = false where id = '${A}'`);
  await as(db, B, `update public.profiles set push_detail = true where id = '${A}'`);
  ok('another account cannot change it', (await db.query(`select push_detail from public.profiles where id = '${A}'`)).rows[0].push_detail === false);

  await as(db, A, `select public.push_claim('${EP}', 'k', 'x')`);
  ok('A claims the phone\'s address', await owner(db) === A);
  await db.exec(`update public.push_subs set last_sent = current_date, last_checkin_for = current_date where endpoint = '${EP}'`);
  await as(db, B, `select public.push_claim('${EP}', 'k2', 'x2')`);
  ok('B signing in on the same phone takes the address: A\'s pushes no longer reach it', await owner(db) === B);
  const row = (await db.query(`select last_sent, last_checkin_for, p256dh from public.push_subs where endpoint = '${EP}'`)).rows[0];
  ok('B starts with no reminder history of A', row.last_sent === null && row.last_checkin_for === null && row.p256dh === 'k2', JSON.stringify(row));
  ok('A cannot read B\'s row afterwards', !(await as(db, A, `select * from public.push_subs`)).rows.length);
  await as(db, B, `select public.push_claim('${EP}', 'k3', 'x3')`);
  ok('re-claim by the same owner keeps one row', (await db.query(`select count(*)::int n from public.push_subs`)).rows[0].n === 1);
  ok('signed-out (anon) cannot claim', !!(await tryAs(db, null, `select public.push_claim('${EP}', 'k', 'x')`)));
  ok('signed-in with no account id cannot claim', !!(await tryAs(db, '', `select public.push_claim('${EP}', 'k', 'x')`)));
  ok('a bad address is refused', !!(await tryAs(db, A, `select public.push_claim('x', 'k', 'x')`)));
  // Sign-out (js/push.js dropPush): the person deletes their own row through the API; nobody else's.
  await as(db, A, `delete from public.push_subs where endpoint = '${EP}'`);
  ok('A cannot delete B\'s address', await owner(db) === B);
  await as(db, B, `delete from public.push_subs where client_id = auth.uid() and endpoint = '${EP}'`);
  ok('B\'s sign-out removes B\'s address', await owner(db) === null);
}

// Part 3: running the file again changes nothing and keeps people's choices; Part 4: rollback keeps the column.
{
  await db.exec(`update public.profiles set push_detail = true where id = '${B}'`);
  await db.exec(read(THIS));
  ok('re-running keeps a person\'s choice', (await db.query(`select push_detail from public.profiles where id = '${B}'`)).rows[0].push_detail === true);
  await db.exec(read(DOWN));
  ok('rollback removes push_claim', !(await db.query(`select 1 from pg_proc where proname = 'push_claim'`)).rows.length);
  ok('rollback keeps push_detail and its values', (await db.query(`select push_detail from public.profiles where id = '${B}'`)).rows[0].push_detail === true);
  await db.exec(read(THIS));
  ok('the migration applies again after rollback', (await db.query(`select 1 from pg_proc where proname = 'push_claim'`)).rows.length === 1);
}

console.log(`account-privacy (PGlite): ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
