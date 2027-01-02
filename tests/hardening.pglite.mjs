// The whole server schema, checked in a disposable in-memory Postgres (PGlite): build 2, backend, 23 Dec 2026.
// Part 1 looks at EVERY table and EVERY function after supabase/schema.sql and all migrations have run: row-level
// security on, no table readable signed out except the one that is public by design, no function callable signed out
// except the one that is public by design. Part 2 exercises 20261223_hardening.sql: before and after, its re-run and
// its rollback. Synthetic accounts only.
//
// Run:  PGLITE_DIR=/path/to/pg node tests/hardening.pglite.mjs     (see the header of tests/server-consent.pglite.mjs)
// Without PGlite it prints NOT RUN, which is not a pass; with REQUIRE_PGLITE=1 it fails (tests/lib/need-pg.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { notRun } from './lib/need-pg.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let PGlite;
try {
  const req = createRequire(path.join(process.env.PGLITE_DIR || ROOT, 'package.json'));
  ({ PGlite } = await import(pathToFileURL(req.resolve('@electric-sql/pglite')).href));
} catch {
  notRun('hardening.pglite');
}
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const MIG = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort().map(f => `supabase/migrations/${f}`);
const THIS = 'supabase/migrations/20261223_hardening.sql', DOWN = 'supabase/migrations/rollback/20261223_hardening_down.sql';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL', name, typeof extra === 'string' ? extra : JSON.stringify(extra)); } };

// Same Supabase stand-in as tests/account-privacy.pglite.mjs: the three roles, auth.uid(), and Supabase's habit of
// granting everything new to all three (which is why a function is open to signed-out callers unless revoked).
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
const A = U('a1'), B = U('b1'), C1 = U('c1'), C2 = U('c2'); // two members, two coaches
async function as(db, uid, sql) {
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}; select set_config('request.jwt.claim.sub', '${uid || ''}', false);`);
  try { return await db.query(sql); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`); }
}
const tryAs = async (db, uid, sql) => { try { await as(db, uid, sql); return null; } catch (e) { return e.message; } };
const rows = async (db, sql) => (await db.query(sql)).rows;
async function fresh(files) {
  const db = new PGlite(); await db.exec(SHIM);
  await db.exec(read('supabase/schema.sql'));
  for (const f of files) { try { await db.exec(read(f)); } catch (e) { throw new Error(`${f}: ${e.message}`); } }
  await db.exec(`insert into auth.users (id, email) values ('${A}', 'a@test.invalid'), ('${B}', 'b@test.invalid'), ('${C1}', 'c1@test.invalid'), ('${C2}', 'c2@test.invalid') on conflict do nothing;
    update public.profiles set role = 'coach', invite_code = 'QKCOACH1', name = 'Coach One' where id = '${C1}';
    update public.profiles set role = 'coach', invite_code = 'QKCOACH2', name = 'Coach Two' where id = '${C2}';`);
  return db;
}
const anonFns = db => rows(db, `select p.oid::regprocedure::text sig, p.prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege('anon', p.oid, 'execute') order by 1`);
const authFns = async db => (await rows(db, `select p.oid::regprocedure::text sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege('authenticated', p.oid, 'execute') order by 1`)).map(r => r.sig);

// ---------- Part 0: the state before this file (reproduces the findings) ----------
const before = await fresh(MIG.filter(f => f !== THIS && !f.endsWith('20270101_app_board.sql'))); // 1 Jan 2027: that one refuses to run without this step
{
  const open = await anonFns(before);
  ok('before: many functions can be called signed out, join_coach among them (M4)', open.length > 20 && open.some(f => /^join_coach\(/.test(f.sig)) && open.filter(f => f.prosecdef).length > 10, open.length);
  // the hourly limit never counts a signed-out caller
  for (let i = 0; i < 12; i++) await tryAs(before, null, `select public.join_coach('WRONG${i}')`).catch(() => {});
  const hit = await as(before, null, `select public.join_coach('QKCOACH1') as name`).then(r => r.rows[0]?.name, e => `ERR ${e.message}`);
  ok('before: a signed-out caller can test coach codes without limit and learn the coach\'s name', hit === 'Coach One', hit);
  await as(before, A, `select public.join_coach('QKCOACH1')`);
  await before.exec(`insert into public.score_corrections (client_id, week, proposed_score, status, reviewed_by, reviewed_at) values ('${A}', '2026-11-02', 70, 'accepted', '${C1}', now())`);
  const whyNot = await tryAs(before, C1, `select public.delete_my_account()`) || '';
  ok('before: a coach with a client cannot delete their account ("not your membership")', /not your membership/.test(whyNot), whyNot);
  await before.exec(`update public.profiles set coach_id = null where id = '${A}'`);
  const fk = await tryAs(before, C1, `select public.delete_my_account()`) || '';
  ok('before: with no clients left, a coach who reviewed a score correction still cannot (H2: foreign key)', /foreign key|violates/i.test(fk), fk);
  ok('before: there is no way to leave a coach (H3)', !(await rows(before, `select 1 from pg_proc where proname = 'leave_coach'`)).length);
}

// ---------- Part 1: every table and every function, with every file applied ----------
const db = await fresh(MIG);
{
  const tables = await rows(db, `select c.relname t, c.relrowsecurity rls, (select count(*)::int from pg_policy p where p.polrelid = c.oid) pol from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p') order by 1`);
  ok('there are tables to check', tables.length >= 54, tables.length);
  ok('row-level security is on for every table', tables.every(t => t.rls), tables.filter(t => !t.rls).map(t => t.t));
  const noPolicy = tables.filter(t => !t.pol).map(t => t.t);
  // 26 Dec 2026 (audit N1): five server-only tables came after this check was written (20261225_chat_claims.sql and
  // 20261225_ig_recipes.sql). They have row-level security on and no policy, on purpose. Before they were added to the
  // list, each was given a row and tried as a member, as a coach and signed out: nothing comes back and nothing goes in.
  // 27 Dec 2026: ai_usage (20261227_ai_usage.sql, the monthly AI limit) joins them and gets the same tries.
  // 2 Jan 2027: app_board_reports (20270101_app_board.sql, names reported on the leaderboard) joins them and gets the same tries.
  const SERVER_ONLY = ['ai_usage', 'app_board_reports', 'chat_claims', 'ig_deliveries', 'ig_hits', 'ig_jobs', 'ig_pairs', 'join_attempts'];
  const SHARE = '00000000-0000-0000-0000-0000000000f1';
  await db.exec(`insert into public.ig_shares (sid, owner, src_type, via, at, updated_at, fp, state) values ('${SHARE}', '${A}', 'ig_reel', 'dm', 1, 1, 'made-up', 'received')`);
  const ROW = { ai_usage: `(client_id, day, kind, n) values ('${A}', current_date, 'photo', 1)`, app_board_reports: `(reporter, reported, alias) values ('${A}', '${B}', 'made-up@')`, chat_claims: `(message_id, owner, expires_at) values ('made-up@', 'x', now())`, ig_deliveries: `(key, at_ms) values ('made-up@', 1)`, ig_hits: `(bucket, at_ms) values ('made-up@', 1)`,
    ig_jobs: `(owner, sid, ver, at) values ('${A}', '${SHARE}', 1, 1)`, ig_pairs: `(code_hash, uid, expires_at, at) values ('made-up@', '${A}', 1, 1)`, join_attempts: `(uid) values ('${A}')` };
  const COL = { ai_usage: 'n', app_board_reports: 'alias', chat_claims: 'owner', ig_deliveries: 'key', ig_hits: 'bucket', ig_jobs: 'state', ig_pairs: 'code_hash', join_attempts: 'uid' };
  for (const t of SERVER_ONLY) {
    await db.exec(`insert into public.${t} ${ROW[t].replaceAll('made-up@', 'server')}`);
    const all = async () => JSON.stringify(await rows(db, `select * from public.${t} order by 1`)), kept = await all(), got = [];
    for (const [who, uid] of [['the member it is about', A], ['another member', B], ['a coach', C1], ['signed out', null]]) {
      const read = await as(db, uid, `select * from public.${t}`).then(r => r.rows.length, () => 0); if (read) got.push(`${who} read ${read}`);
      if (!(await tryAs(db, uid, `insert into public.${t} ${ROW[t].replaceAll('made-up@', 'app')}`))) got.push(`${who} wrote`);
      await tryAs(db, uid, `update public.${t} set ${COL[t]} = ${COL[t]}`); await tryAs(db, uid, `delete from public.${t}`);
    }
    ok(`${t}: holds a row, and no app account can read, add, change or delete one`, kept.length > 5 && !got.length && (await all()) === kept, got);
  }
  await db.exec(`delete from public.join_attempts; delete from public.ig_jobs; delete from public.ig_pairs; delete from public.ig_shares`);
  ok('only the server-only tables have no policy (nothing but the server and join_coach writes them)', noPolicy.join() === SERVER_ONLY.join(), noPolicy);
  ok('no views or materialised views (they would bypass row-level security)', !(await rows(db, `select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('v', 'm')`)).length);

  // Rows in every table that can take one without a parent, then read as signed out and as an unrelated member.
  await as(db, A, `select public.join_coach('QKCOACH1')`);
  await db.exec(`insert into public.sessions (client_id, at, ex, reps) values ('${A}', now(), 'squat', 5) on conflict do nothing`).catch(() => {});
  await db.exec(`insert into public.checkins (client_id, at) values ('${A}', now()) on conflict do nothing`).catch(() => {});
  await db.exec(`insert into public.events (client_id) values ('${A}') on conflict do nothing`).catch(() => {});
  await db.exec(`insert into public.chats (client_id, coach_id, sender, body) values ('${A}', '${C1}', 'client', 'made-up message')`).catch(() => {});
  await db.exec(`insert into public.messages (coach_id, client_id, kind, body) values ('${C1}', '${A}', 'cheer', 'made-up note')`).catch(() => {});
  // Tables any signed-in member may list, by design: approved restaurant menus, the two run clubs' names. profiles is
  // checked on its own just below (own row only).
  const PUBLIC_TO_MEMBERS = ['shared_places', 'run_clubs', 'profiles'];
  const leaks = [], errors = [], strangers = [];
  for (const { t } of tables) {
    const total = (await rows(db, `select count(*)::int n from public."${t}"`))[0].n;
    try { const n = (await as(db, null, `select count(*)::int n from public."${t}"`)).rows[0].n; if (n > 0 && t !== 'shared_places') leaks.push(`${t}:${n}`); } catch (e) { errors.push(t); }
    try { const n = (await as(db, B, `select count(*)::int n from public."${t}"`)).rows[0].n; if (n > 0 && total > 0 && !PUBLIC_TO_MEMBERS.includes(t)) strangers.push(`${t}:${n}`); } catch { /* a refusal is fine */ }
  }
  ok('signed out: no table gives up a row (a refusal or an empty answer), shared places apart', leaks.length === 0, leaks);
  ok('an unrelated member sees none of A\'s rows in any table', strangers.length === 0, strangers);
  ok('an unrelated member sees only their own profile', (await as(db, B, `select id from public.profiles`)).rows.every(r => r.id === B));
  const seeded = (await rows(db, `select (select count(*) from public.sessions)::int s, (select count(*) from public.chats)::int c, (select count(*) from public.messages)::int m`))[0];
  ok('the check had real rows to hide (sets, chat, messages)', seeded.s > 0 && seeded.c > 0 && seeded.m > 0, seeded);
  ok('A\'s coach reads A\'s sets; the other coach does not', (await as(db, C1, `select count(*)::int n from public.sessions`)).rows[0].n > 0 && (await as(db, C2, `select count(*)::int n from public.sessions`)).rows[0].n === 0);
  // Writes: signed out can insert nowhere.
  const wrote = [];
  for (const { t } of tables) { const cols = await rows(db, `select column_name c from information_schema.columns where table_schema = 'public' and table_name = '${t}' and column_name in ('client_id', 'user_id', 'id', 'coach_id') limit 1`); if (!cols.length) continue;
    const err = await tryAs(db, null, `insert into public."${t}" ("${cols[0].c}") values ('${A}')`); if (!err) wrote.push(t); }
  ok('signed out: no table accepts an insert', wrote.length === 0, wrote);

  const open = await anonFns(db);
  ok('signed out: the only function that can be called is beacon_position(token)', open.map(f => f.sig).join() === 'beacon_position(text)', open.map(f => f.sig));
  const definerNoPath = await rows(db, `select p.oid::regprocedure::text sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`);
  ok('every function that runs with the owner\'s rights pins its search path', definerNoPath.length === 0, definerNoPath);
  // 2 Jan 2027: `before` is built without 20270101_app_board.sql (it refuses to run without this step), so the leaderboard's three functions are
  // new here. They are named one by one: nothing may be taken from members, and nothing else may be added.
  { const was = (await authFns(before)).filter(s => !/^leave_coach|^coach_change_clears/.test(s)), is = (await authFns(db)).filter(s => !/^leave_coach|^coach_change_clears/.test(s)), added = is.filter(s => !was.includes(s));
    ok('whoever could run a function signed in before still can (nothing was taken from members)', was.length > 0 && was.every(s => is.includes(s)), was.filter(s => !is.includes(s)));
    ok('the only new functions for members are the leaderboard\'s three', JSON.stringify(added) === JSON.stringify(['app_board(text)', 'app_board_choose(text,text,timestamp with time zone,boolean)', 'app_board_report(uuid)']), added); }
  const serverOnly = ['perf_server_add_test', 'prize_offer_write', 'board_ranked'];
  ok('server-only functions are still closed to members', (await authFns(db)).every(s => !serverOnly.some(n => s.startsWith(n + '('))));
}

// ---------- Part 2: what the file changes ----------
{
  ok('signed out: join_coach is refused', /permission denied/i.test(await tryAs(db, null, `select public.join_coach('QKCOACH1')`) || ''));
  ok('signed in: join_coach still works', (await as(db, B, `select public.join_coach('QKCOACH1') as name`)).rows[0].name === 'Coach One');
  for (let i = 0; i < 10; i++) await as(db, B, `select public.join_coach('NOPE${i}')`);
  ok('signed in: the eleventh wrong code in an hour is refused', /Too many tries/.test(await tryAs(db, B, `select public.join_coach('NOPE11')`) || ''));
  ok('a runner\'s contact can still open a beacon link signed out', !(await tryAs(db, null, `select * from public.beacon_position('no-such-token')`)));

  // Leaving a coach.
  await db.exec(`insert into public.coach_plans (client_id, coach_id, plan, note) values ('${A}', '${C1}', '{"days":[1,3]}', 'made-up plan') on conflict do nothing;
    update public.profiles set blood_plan = '{"x":1}', family_share = '{"y":1}', care = '{"z":1}', review_request = '{"r":1}', perf = '{"p":1}' where id = '${A}';`);
  await as(db, A, `insert into public.rehab_records (client_id, programme_id, cond, record, consent_at) values ('${A}', 'p1', 'knee', '{"made":"up"}', now())`);
  ok('before leaving: the coach reads the plan, the shared rehab record and the shared columns', (await as(db, C1, `select blood_plan from public.profiles where id = '${A}'`)).rows[0]?.blood_plan && (await as(db, C1, `select count(*)::int n from public.rehab_records`)).rows[0].n === 1);
  ok('signed out: leave_coach is refused', !!(await tryAs(db, null, `select public.leave_coach()`)));
  ok('a member cannot clear coach_id by a plain update', (await as(db, A, `update public.profiles set coach_id = null where id = auth.uid()`), (await rows(db, `select coach_id from public.profiles where id = '${A}'`))[0].coach_id === C1));
  ok('leave_coach works for the member', !(await tryAs(db, A, `select public.leave_coach()`)));
  const p = (await rows(db, `select coach_id, blood_plan, family_share, care, review_request, perf from public.profiles where id = '${A}'`))[0];
  ok('…the member has no coach, and what was shared for that coach is emptied', p.coach_id === null && [p.blood_plan, p.family_share, p.care, p.review_request, p.perf].every(v => v === null), p);
  ok('…the coach\'s plan and the shared rehab record are removed', (await rows(db, `select (select count(*) from public.coach_plans where client_id = '${A}')::int + (select count(*) from public.rehab_records where client_id = '${A}')::int n`))[0].n === 0);
  ok('…the member\'s own history stays', (await as(db, A, `select count(*)::int n from public.sessions`)).rows[0].n > 0);
  ok('…the former coach reads none of it any more', (await as(db, C1, `select count(*)::int n from public.sessions`)).rows[0].n === 0 && !(await as(db, C1, `select id from public.profiles where id = '${A}'`)).rows.length);
  ok('…and B, still a client, is untouched', (await rows(db, `select coach_id from public.profiles where id = '${B}'`))[0].coach_id === C1);
  ok('leaving twice is harmless', !(await tryAs(db, A, `select public.leave_coach()`)));

  // Changing coach: the new coach does not inherit what was shared for the old one.
  await as(db, A, `select public.join_coach('QKCOACH1')`);
  await as(db, A, `update public.profiles set blood_plan = '{"x":2}', care = '{"z":2}' where id = auth.uid()`);
  ok('sharing with the current coach still works after joining', (await as(db, C1, `select blood_plan from public.profiles where id = '${A}'`)).rows[0].blood_plan?.x === 2);
  await as(db, A, `select public.join_coach('QKCOACH2')`);
  const q = (await as(db, C2, `select blood_plan, care from public.profiles where id = '${A}'`)).rows[0];
  ok('on a change of coach the new coach starts with nothing shared', q && q.blood_plan === null && q.care === null, q);
  await as(db, A, `update public.profiles set care = '{"z":3}' where id = auth.uid()`);
  ok('an ordinary profile update (no coach change) clears nothing', (await rows(db, `select care from public.profiles where id = '${A}'`))[0].care?.z === 3);

  // Deleting a coach account that confirmed a reward.
  await db.exec(`insert into public.score_corrections (client_id, week, proposed_score, status, reviewed_by, reviewed_at) values ('${A}', '2026-11-02', 70, 'accepted', '${C2}', now())`);
  const err = await tryAs(db, C2, `select public.delete_my_account()`);
  ok('a coach who reviewed a correction and still has a client can delete their account', !err, err);
  ok('…the client is left with no coach and nothing shared', (r => r.coach_id === null && r.care === null)((await rows(db, `select coach_id, care from public.profiles where id = '${A}'`))[0]));
  ok('a member still cannot end someone else\'s board membership directly', /not your membership/.test(await tryAs(db, B, `select public.board_end('${A}', 'community_change')`) || ''));
  ok('…and is gone; the correction stays with an empty reviewer', !(await rows(db, `select 1 from auth.users where id = '${C2}'`)).length && (await rows(db, `select reviewed_by from public.score_corrections where client_id = '${A}'`))[0]?.reviewed_by === null);

  // One copy of a chat message.
  await as(db, B, `insert into public.chats (client_id, coach_id, sender, body, client_key) values ('${B}', '${C1}', 'client', 'hello', 'local1') on conflict (client_id, client_key) do nothing`);
  await as(db, B, `insert into public.chats (client_id, coach_id, sender, body, client_key) values ('${B}', '${C1}', 'client', 'hello', 'local1') on conflict (client_id, client_key) do nothing`);
  await as(db, B, `insert into public.chats (client_id, coach_id, sender, body, client_key) values ('${B}', '${C1}', 'client', 'hello', 'local2') on conflict (client_id, client_key) do nothing`);
  await as(db, B, `insert into public.chats (client_id, coach_id, sender, body) values ('${B}', '${C1}', 'client', 'no key 1')`);
  await as(db, B, `insert into public.chats (client_id, coach_id, sender, body) values ('${B}', '${C1}', 'client', 'no key 2')`);
  ok('the same key twice is one row; another key is another row; rows without a key are never merged', (await rows(db, `select count(*)::int n from public.chats where client_id = '${B}'`))[0].n === 4);
  ok('a member cannot write a chat row for someone else by reusing a key', !!(await tryAs(db, A, `insert into public.chats (client_id, coach_id, sender, body, client_key) values ('${B}', '${C1}', 'client', 'forged', 'local1')`)));
  ok('an "opened" event sent twice for the same minute is one row', (await as(db, B, `insert into public.events (client_id, kind, at) values ('${B}', 'open', '2026-12-23T08:00:00Z') on conflict (client_id, at, kind) do nothing`), await as(db, B, `insert into public.events (client_id, kind, at) values ('${B}', 'open', '2026-12-23T08:00:00Z') on conflict (client_id, at, kind) do nothing`), (await rows(db, `select count(*)::int n from public.events where client_id = '${B}'`))[0].n === 1));
}

// ---------- Part 3: run twice, roll back, apply again ----------
{
  let err = null; try { await db.exec(read(THIS)); } catch (e) { err = e.message; }
  ok('the file can be run twice', !err, err);
  ok('…and the signed-out list is the same', (await anonFns(db)).map(f => f.sig).join() === 'beacon_position(text)');
  err = null; try { await db.exec(read(DOWN)); } catch (e) { err = e.message; }
  ok('the rollback runs', !err, err);
  ok('rollback: leave_coach is gone, functions stay closed to signed-out callers, the chat key stays', !(await rows(db, `select 1 from pg_proc where proname = 'leave_coach'`)).length && (await anonFns(db)).map(f => f.sig).join() === 'beacon_position(text)' && (await rows(db, `select 1 from information_schema.columns where table_name = 'chats' and column_name = 'client_key'`)).length === 1);
  err = null; try { await db.exec(read(THIS)); } catch (e) { err = e.message; }
  ok('the file applies again after a rollback', !err && (await rows(db, `select 1 from pg_proc where proname = 'leave_coach'`)).length === 1, err);
  // schema.sql run again (M5): what does it undo? Reported, and the safe order is in docs/server/go-live.md.
  err = null; try { await db.exec(read('supabase/schema.sql')); } catch (e) { err = e.message; }
  const reopened = (await anonFns(db)).map(f => f.sig).filter(s => s !== 'beacon_position(text)');
  console.log(`note  schema.sql run again after the migrations ${err ? `fails (${err.slice(0, 80)})` : 'runs'}; functions it re-opens to signed-out callers: ${reopened.length ? reopened.join(', ') : 'none'}`);
  await db.exec(read(THIS));
  ok('running this file last closes them again', (await anonFns(db)).map(f => f.sig).join() === 'beacon_position(text)');
}

console.log(fail ? `hardening: ${fail} FAILED, ${pass} passed` : `hardening: all ${pass} pass`);
process.exit(fail ? 1 : 0);
