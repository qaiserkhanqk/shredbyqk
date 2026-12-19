// Workout set sync against the real SQL (QK follow-up brief, 19 Dec 2026, Phase 2). Runs supabase/schema.sql and
// every migration in a disposable in-memory Postgres (PGlite) with synthetic accounts, through the app's own role
// (authenticated, row-level security on), and drives it with the app's own js/setsync.js.
//
// Run (PGlite is NOT a project dependency; install it in a scratch folder first):
//   mkdir -p /tmp/pg && (cd /tmp/pg && npm init -y >/dev/null && npm i @electric-sql/pglite)
//   PGLITE_DIR=/tmp/pg node tests/setsync.pglite.mjs
// Without PGlite it prints SKIPPED and exits 0 (counted as skipped, not passed, in the report).
//
// Part 1: a server without 20261219_session_sync.sql — the app falls back to upserts and DELETEs (undo, edits and
// back-dated sets still arrive). Part 2: the migration — acceptance tests 1-3, 7-9, never resurrecting, coach view,
// older app versions, privacy. Part 3: re-run. Part 4: rollback.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pushSets, sessionRow } from '../js/setsync.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let PGlite;
try {
  const req = createRequire(path.join(process.env.PGLITE_DIR || ROOT, 'package.json'));
  ({ PGlite } = await import(pathToFileURL(req.resolve('@electric-sql/pglite')).href));
} catch {
  console.log('setsync.pglite: SKIPPED (PGlite not installed; see the header of this file). Server set sync is unverified in this run.');
  process.exit(0);
}
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const THIS = 'supabase/migrations/20261219_session_sync.sql', DOWN = 'supabase/migrations/rollback/20261219_session_sync_down.sql';
const MIG = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort().map(f => `supabase/migrations/${f}`);
const BEFORE = MIG.filter(f => f !== THIS);
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, extra); } };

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
const COACH = U('c1'), A = U('a1'), B = U('b1');
async function fresh() { const db = new PGlite(); await db.exec(SHIM); return db; }
async function apply(db, files) { for (const f of files) { try { await db.exec(read(f)); } catch (e) { throw new Error(`${f}: ${e.message}`); } } }
async function as(db, uid, sql, params = []) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid || '']);
  await db.exec(uid ? 'set role authenticated' : 'set role anon');
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
}
const tryAs = async (db, uid, sql, params) => { try { return { rows: await as(db, uid, sql, params) }; } catch (e) { return { error: e.message }; } };
async function seed(db) {
  await db.exec(`insert into auth.users (id, email) values ${[COACH, A, B].map(id => `('${id}', '${id.slice(-2)}@test.invalid')`).join(',')} on conflict do nothing;
    update public.profiles set role = 'coach', invite_code = 'QKTEST01', name = 'QK' where id = '${COACH}';`);
  for (const id of [A, B]) await as(db, id, `select public.join_coach('qktest01')`);
}
const iso = v => (v instanceof Date ? v.toISOString() : new Date(v).toISOString());
// What PostgREST does for the app's Cloud calls, against PGlite, as the member.
function cloudOn(db, uid) {
  return {
    uid,
    async syncSets(rows) {
      const r = await tryAs(db, uid, `select * from public.sync_sets($1::jsonb)`, [JSON.stringify(rows)]);
      if (r.error) { const e = new Error(r.error); e.status = /does not exist/.test(r.error) ? 404 : 400; throw e; }
      return r.rows.map(x => ({ ...x, at: iso(x.at), rev: Number(x.rev) }));
    },
    async upsert(table, rows) {
      for (const x of rows) await as(db, uid, `insert into public.sessions (client_id, at, ex, name, reps, good, kg, secs, target, guided, faults, vl)
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) on conflict (client_id, at, ex) do update set name = excluded.name, reps = excluded.reps,
        good = excluded.good, kg = excluded.kg, secs = excluded.secs, target = excluded.target, guided = excluded.guided, faults = excluded.faults, vl = excluded.vl`,
        [x.client_id, x.at, x.ex, x.name, x.reps, x.good, x.kg, x.secs, x.target, x.guided, x.faults, x.vl]);
    },
    async deleteSets(keys) { for (const k of keys) await as(db, uid, `delete from public.sessions where client_id = auth.uid() and at = $1 and ex = $2`, [iso(k.at), k.ex]); },
  };
}
const NOW = Date.parse('2026-12-19T10:00:00+04:00'), H = 36e5, D = 864e5;
const st = () => ({ sessions: [], cloud: {} });
const coachSees = async (db, who) => (await as(db, COACH, `select ex, reps, kg::float8 kg from public.sessions where client_id = $1 order by at`, [who]));
const live = async (db, who) => (await db.query(`select ex, reps, kg::float8 kg, rev::int rev, deleted_at from public.sessions where client_id = $1 order by at, ex`, [who])).rows;
const push = (db, uid, S, now = NOW) => pushSets(cloudOn(db, uid), S, { now });

/* ---------------- Part 1: a server without the migration ---------------- */
{
  const db = await fresh(); await apply(db, ['supabase/schema.sql', ...BEFORE]); await seed(db);
  const S = st(); S.sessions.push({ at: NOW - H, ex: 'squat', reps: 8, kg: 60 });
  const r1 = await push(db, A, S);
  ok('old server: the app falls back (no sync_sets) and the set arrives', r1.mode === 'legacy' && (await coachSees(db, A)).length === 1);
  S.sessions = []; await push(db, A, S);
  ok('old server: an undo after sync is deleted for the coach', (await coachSees(db, A)).length === 0);
  S.sessions.push({ at: NOW - D - H, ex: 'bench', reps: 5, kg: 50, past: true }); await push(db, A, S);
  ok('old server: a back-dated set arrives', (await coachSees(db, A)).some(r => r.ex === 'bench'));
}

/* ---------------- Part 2: the migration ---------------- */
const db = await fresh(); await apply(db, ['supabase/schema.sql', ...MIG]); await seed(db);
// An older app version already stored a row (rev 0 from the column default).
await cloudOn(db, A).upsert('sessions', [sessionRow(A, { at: NOW - 3 * D, ex: 'row', reps: 8, kg: 40 })]);
{
  const S = st(); S.sessions.push({ at: NOW - 3 * D, ex: 'row', reps: 8, kg: 40 }, { at: NOW - H, ex: 'squat', name: 'Squat', reps: 8, kg: 60 });
  const r = await push(db, A, S);
  ok('first sync on the new server uses sync_sets; the older row is taken over, not duplicated', r.mode === 'rpc' && (await live(db, A)).length === 2, JSON.stringify(await live(db, A)));
  // 1. undo after sync
  S.sessions = S.sessions.filter(s => s.ex !== 'squat'); await push(db, A, S);
  const sq = (await live(db, A)).find(x => x.ex === 'squat');
  ok('1 an undo becomes a tombstone (no numbers) and the coach no longer sees the set', sq?.deleted_at && sq.reps == null && sq.kg == null && !(await coachSees(db, A)).some(x => x.ex === 'squat'), JSON.stringify(sq));
  // 2. yesterday's workout after today's sync
  S.sessions.push({ at: NOW - 20 * 60e3, ex: 'press', reps: 5, kg: 30 }); await push(db, A, S);
  S.sessions.unshift({ at: NOW - D, ex: 'dl', reps: 5, kg: 100, past: true }); await push(db, A, S);
  ok('2 today and a back-dated workout both reach the server', (await coachSees(db, A)).filter(x => ['press', 'dl'].includes(x.ex)).length === 2);
  // 3. edit after sync
  const press = S.sessions.find(s => s.ex === 'press'); press.reps = 6; press.kg = 32.5; press.editedAt = NOW; await push(db, A, S);
  ok('3 an edit to reps and weight is applied', (await coachSees(db, A)).some(x => x.ex === 'press' && x.reps === 6 && x.kg === 32.5));
  // 7. retry of an applied operation: the same operation sent twice is applied once
  press.reps = 7; press.editedAt = NOW + 1;
  const c = cloudOn(db, A); let rows = null; const spy = { ...c, uid: A, syncSets: async x => { rows = x; await c.syncSets(x); throw Object.assign(new TypeError('The network connection was lost.'), { status: undefined }); } };
  try { await pushSets(spy, S, { now: NOW }); } catch {}
  const revAfter = (await live(db, A)).find(x => x.ex === 'press').rev;
  const again = await c.syncSets(rows);
  ok('7 a retried operation is recognised (same revision, no conflict)', again[0].status === 'applied' && again[0].rev === revAfter
    && (await db.query(`select count(*)::int n from public.session_conflicts`)).rows[0].n === 0);
  await push(db, A, S);
  ok('7 the phone then records it as confirmed: nothing left to send', (await push(db, A, S)).sent === 0 && (await live(db, A)).find(x => x.ex === 'press').rev === revAfter);
  // 8. deleted before its first upload: only a numberless tombstone goes up
  S.sessions.push({ at: NOW - 60e3, ex: 'lunge', reps: 12, kg: 16 }); S.sessions = S.sessions.filter(s => s.ex !== 'lunge'); await push(db, A, S);
  const lg = (await live(db, A)).find(x => x.ex === 'lunge');
  ok('8 a set deleted before its first upload is never visible and carries no numbers', !lg || (lg.deleted_at && lg.reps == null && lg.kg == null));
}
// 9. Two phones edit the same set; and a stale phone never resurrects a deleted set.
{
  const P1 = st(); P1.sessions.push({ at: NOW - 2 * H, ex: 'squat', reps: 5, kg: 80 }, { at: NOW - 2 * H, ex: 'bench', reps: 5, kg: 60 });
  await push(db, B, P1);
  const P2 = JSON.parse(JSON.stringify(P1)); // restored backup on a second phone (same device id in the ledger)
  P1.sessions[0].reps = 6; P1.sessions[0].editedAt = NOW - 10 * 60e3;
  P2.sessions[0].reps = 7; P2.sessions[0].editedAt = NOW - 5 * 60e3;
  await push(db, B, P2); const r1 = await push(db, B, P1);
  const sq = (await live(db, B)).find(x => x.ex === 'squat');
  ok('9 the newer edit is kept when the older arrives later', sq.reps === 7 && r1.conflicts === 1 && P1.sessions[0].reps === 7, JSON.stringify(sq));
  const conf = (await db.query(`select kept, lost from public.session_conflicts where client_id = $1`, [B])).rows;
  ok('9 the losing edit is kept in session_conflicts', conf.length === 1 && conf[0].lost.reps === 6 && conf[0].kept.reps === 7, JSON.stringify(conf));
  // P1 deletes bench; P2 (stale) edits bench and reconnects.
  P1.sessions = P1.sessions.filter(s => s.ex !== 'bench'); await push(db, B, P1);
  P2.sessions.find(s => s.ex === 'bench').reps = 9; P2.sessions.find(s => s.ex === 'bench').editedAt = NOW; const r2 = await push(db, B, P2);
  ok('reconnecting with a stale copy never resurrects a deleted set (server and phone)', (await live(db, B)).find(x => x.ex === 'bench').deleted_at && r2.conflicts === 1 && !P2.sessions.some(s => s.ex === 'bench'));
  // Delete beats a concurrent edit the other way round too.
  const P3 = JSON.parse(JSON.stringify(P1)); P1.sessions[0].reps = 8; P1.sessions[0].editedAt = NOW; P3.sessions = [];
  await push(db, B, P1); await push(db, B, P3);
  ok('a deletion beats a concurrent edit (same rule as the watch contract)', (await live(db, B)).find(x => x.ex === 'squat').deleted_at);
  // An older app version writes to a tombstoned row: it stays deleted, the revision moves on.
  const before = (await live(db, B)).find(x => x.ex === 'squat').rev;
  await cloudOn(db, B).upsert('sessions', [sessionRow(B, { at: NOW - 2 * H, ex: 'squat', reps: 5, kg: 80 })]);
  const after = (await live(db, B)).find(x => x.ex === 'squat');
  ok('an older app version cannot bring a deleted set back; its write moves the revision on', after.deleted_at && after.rev === before + 1);
  ok('a plain PATCH cannot clear a tombstone', !(await tryAs(db, B, `update public.sessions set deleted_at = null where client_id = auth.uid() and ex = 'squat'`)).error
    && (await live(db, B)).find(x => x.ex === 'squat').deleted_at);
}
// Privacy and roles.
{
  ok('the coach never sees tombstones', !(await coachSees(db, B)).length);
  ok('the coach reads the client\'s conflicts', (await as(db, COACH, `select id from public.session_conflicts where client_id = $1`, [B])).length >= 1);
  ok('a member reads only their own conflicts', (await as(db, A, `select client_id from public.session_conflicts`)).every(r => r.client_id === A));
  ok('a member cannot write the conflict table directly', !!(await tryAs(db, A, `insert into public.session_conflicts (client_id, at, ex) values (auth.uid(), now(), 'x')`)).error);
  ok('sync_sets refuses anyone signed out', !!(await tryAs(db, null, `select * from public.sync_sets('[]'::jsonb)`)).error);
  const n0 = (await live(db, B)).length;
  await as(db, A, `select * from public.sync_sets($1::jsonb)`, [JSON.stringify([{ at: iso(NOW - 2 * H), ex: 'bench', deleted: false, reps: 99, base_rev: 0, op_id: 'x' }])]);
  ok('sync_sets only ever writes the signed-in member\'s own rows', (await live(db, B)).length === n0 && (await live(db, B)).find(x => x.ex === 'bench').reps !== 99);
}

/* ---------------- Part 3: re-run ---------------- */
{
  const snap = JSON.stringify(await live(db, A)) + JSON.stringify(await live(db, B));
  await apply(db, [THIS]);
  ok('re-run: rows unchanged', snap === JSON.stringify(await live(db, A)) + JSON.stringify(await live(db, B)));
}

/* ---------------- Part 4: rollback ---------------- */
{
  await apply(db, [DOWN]);
  ok('rollback: tombstones are removed for real, live sets kept', !(await db.query(`select 1 from public.sessions where deleted_at is not null`)).rows.length
    && (await coachSees(db, A)).some(x => x.ex === 'press'));
  const S = st(); S.sessions.push({ at: NOW - 30 * 60e3, ex: 'curl', reps: 10, kg: 12 });
  const r = await push(db, A, S); S.sessions = []; await push(db, A, S);
  ok('rollback: the app falls back and an undo is still delivered', r.mode === 'legacy' && !(await coachSees(db, A)).some(x => x.ex === 'curl'));
  ok('rollback: the conflict record is kept', (await db.query(`select count(*)::int n from public.session_conflicts`)).rows[0].n >= 2);
  await apply(db, [THIS]);
  ok('re-apply after rollback works', (await db.query(`select count(*)::int n from pg_trigger where tgname = 'sessions_guard'`)).rows[0].n === 1);
}
console.log(`setsync.pglite: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
