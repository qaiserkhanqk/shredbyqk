// Server-side closed-period boundary for weekly scores (QK final brief §3, 19 Dec 2026). Runs supabase/schema.sql and
// every migration in a disposable in-memory Postgres (PGlite) with synthetic accounts, through the app's own role
// (authenticated, row-level security on), as Supabase would.
//
// Run (PGlite is NOT a project dependency; install it in a scratch folder first):
//   mkdir -p /tmp/pg && (cd /tmp/pg && npm init -y >/dev/null && npm i @electric-sql/pglite)
//   PGLITE_DIR=/tmp/pg node tests/closed-period-scores.pglite.mjs
// Without PGlite it prints SKIPPED and exits 0 (counted as skipped, not passed, in the report).
//
// Part 1 reproduces the defect on the server before 20261219_closed_period_scores.sql: an older app (with the `i < 2`
// shortcut) rewrote week 2026-11-23 from 80 to 0 after November's board closed. Part 2 applies the migration: the
// boundary is exactly 00:00 Dubai on 1 Dec 2026 (23:59:59 on 30 Nov is still open), the stored 80 is kept, the 0 is
// queued once for review, an open week still takes a correction to 0, and the coach can accept or reject. Part 3:
// re-run is safe. Part 4: rollback.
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
  console.log('closed-period-scores: SKIPPED (PGlite not installed; see the header of this file). Server enforcement is unverified in this run.');
  process.exit(0);
}
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const THIS = 'supabase/migrations/20261219_closed_period_scores.sql', DOWN = 'supabase/migrations/rollback/20261219_closed_period_scores_down.sql';
const MIG = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort().map(f => `supabase/migrations/${f}`);
const BEFORE = MIG.filter(f => f !== THIS);
let pass = 0, fail = 0, reproduced = 0;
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
const COACH = U('c1'), OTHER = U('c2'), A = U('a1'), B = U('b1');
async function fresh() { const db = new PGlite(); await db.exec(SHIM); return db; }
async function apply(db, files) { for (const f of files) { try { await db.exec(read(f)); } catch (e) { throw new Error(`${f}: ${e.message}`); } } }
async function as(db, uid, sql, params = []) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid || '']);
  await db.exec(uid ? 'set role authenticated' : 'set role anon');
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
}
const tryAs = async (db, uid, sql, params) => { try { return { rows: await as(db, uid, sql, params) }; } catch (e) { return { error: e.message }; } };
async function seed(db) {
  await db.exec(`insert into auth.users (id, email) values ${[COACH, OTHER, A, B].map(id => `('${id}', '${id.slice(-2)}@test.invalid')`).join(',')} on conflict do nothing;
    update public.profiles set role = 'coach', invite_code = 'QKTEST01', name = 'QK' where id = '${COACH}';
    update public.profiles set role = 'coach', invite_code = 'ZZTEST01', name = 'Zed' where id = '${OTHER}';`);
  for (const id of [A, B]) await as(db, id, `select public.join_coach('qktest01')`);
}
// The app's upsert (js/sync.js cloud.upsert 'scores' on client_id,week): insert … on conflict do update.
const upsert = (db, uid, week, score, rev) => as(db, uid, `insert into public.scores (client_id, week, score, parts, rules_version, evidence_version, rev)
  values (auth.uid(), $1::date, $2, '{"train":0}'::jsonb, 1, 3, $3) on conflict (client_id, week) do update set score = excluded.score, parts = excluded.parts,
  rules_version = excluded.rules_version, evidence_version = excluded.evidence_version, rev = excluded.rev`, [week, score, rev]);
const stored = async (db, uid, week) => (await db.query(`select score from public.scores where client_id = $1 and week = $2::date`, [uid, week])).rows[0]?.score ?? null;
const CLOSED = '2026-11-23'; // November's last board week (Thursday 26 Nov); this file runs after 1 Dec 2026
// An open week: the current Dubai week (always in the open board month).
const dubaiNow = Date.now() + 4 * 36e5, OPEN = new Date(dubaiNow - ((new Date(dubaiNow).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);

/* ---------------- Part 1: the defect before the migration ---------------- */
const old = await fresh();
await apply(old, ['supabase/schema.sql', ...BEFORE]);
await seed(old);
await upsert(old, A, CLOSED, 80, 1);
await upsert(old, A, CLOSED, 0, 2); // an older app's `i < 2` rewrite, sent on 2 December
if (await stored(old, A, CLOSED) === 0) reproduced++; else console.log('NOT REPRODUCED: closed week rewritten');

/* ---------------- Part 2: the migration ---------------- */
const db = old;
await apply(db, [THIS]);
await as(db, A, `select 1`); // sanity
await db.query(`update public.scores set score = 80 where client_id = $1 and week = $2::date`, [A, CLOSED]); // restore the posted 80 (server job, no member)
const lockedAt = (await db.query(`select public.score_week_locked_at('2026-11-23'::date) as t`)).rows[0].t;
ok('boundary: week 2026-11-23 locks at 00:00 Dubai on 1 Dec 2026 (30 Nov 20:00 UTC)', new Date(lockedAt).toISOString() === '2026-11-30T20:00:00.000Z', String(lockedAt));
ok('boundary: 23:59:59 Dubai on 30 Nov is still open', Date.parse('2026-11-30T23:59:59+04:00') < new Date(lockedAt).getTime());
ok('boundary: noon on 2 Dec is closed', Date.parse('2026-12-02T12:00:00+04:00') >= new Date(lockedAt).getTime());
const more = (await db.query(`select w::text, public.score_week_locked_at(w)::text t from (values ('2026-11-30'::date), ('2026-12-28'::date), ('2027-03-29'::date)) v(w)`)).rows;
ok('boundary: matches js/periods.js for December (locks 5 Jan 2027) and a 5-week month', more[0].t.startsWith('2027-01-04 20:00') && more[1].t.startsWith('2027-01-04 20:00') && more[2].t.startsWith('2027-05-03 20:00'), JSON.stringify(more));
await upsert(db, A, CLOSED, 0, 3);
ok('closed week: an app rewrite (upsert) keeps the stored 80', await stored(db, A, CLOSED) === 80);
const q = (await db.query(`select was_score, proposed_score, status from public.score_corrections where client_id = $1 and week = $2::date`, [A, CLOSED])).rows;
ok('closed week: the 0 is queued for review (was 80)', q.length === 1 && q[0].was_score === 80 && q[0].proposed_score === 0 && q[0].status === 'pending', JSON.stringify(q));
await upsert(db, A, CLOSED, 0, 4);
ok('closed week: a retry of the same value is queued once', (await db.query(`select count(*)::int n from public.score_corrections where client_id = $1`, [A])).rows[0].n === 1);
const plain = await tryAs(db, A, `update public.scores set score = 5 where client_id = auth.uid() and week = $1::date`, [CLOSED]);
ok('closed week: a plain update is also kept (no error, value unchanged, queued)', !plain.error && await stored(db, A, CLOSED) === 80
  && (await db.query(`select count(*)::int n from public.score_corrections where client_id = $1 and proposed_score = 5`, [A])).rows[0].n === 1);
await upsert(db, B, CLOSED, 70, 1);
ok('closed week: a new back-dated row is not inserted, it is queued (was null)', await stored(db, B, CLOSED) === null
  && (await db.query(`select was_score from public.score_corrections where client_id = $1`, [B])).rows[0]?.was_score === null);
await upsert(db, A, CLOSED, 80, 5);
ok('closed week: re-sending the stored value queues nothing', (await db.query(`select count(*)::int n from public.score_corrections where client_id = $1 and proposed_score = 80`, [A])).rows[0].n === 0);
// Open week: unchanged behaviour, including a legitimate correction to 0.
await upsert(db, A, OPEN, 30, 10); await upsert(db, A, OPEN, 0, 11);
ok('open week: a correction to 0 is written', await stored(db, A, OPEN) === 0);
ok('open week: nothing queued', (await db.query(`select count(*)::int n from public.score_corrections where week = $1::date`, [OPEN])).rows[0].n === 0);
await upsert(db, A, OPEN, 40, 9);
ok('open week: an older revision still loses (scores_keep_newest unchanged)', await stored(db, A, OPEN) === 0);
// Privacy and review.
ok('member reads only their own corrections', (await as(db, B, `select client_id from public.score_corrections`)).every(r => r.client_id === B));
ok('a member cannot write the review table directly', !!(await tryAs(db, A, `insert into public.score_corrections (client_id, week, proposed_score) values (auth.uid(), '2026-11-23', 100)`)).error);
const cid = (await db.query(`select id from public.score_corrections where client_id = $1 and proposed_score = 0`, [A])).rows[0].id;
ok('another coach cannot review it', !!(await tryAs(db, OTHER, `select public.review_score_correction($1, true)`, [cid])).error);
ok('a member cannot review their own', !!(await tryAs(db, A, `select public.review_score_correction($1, true)`, [cid])).error);
const r1 = await as(db, COACH, `select public.review_score_correction($1, true) as r`, [cid]);
ok('the coach accepts: the closed week now holds 0, marked accepted', r1[0].r === 'accepted' && await stored(db, A, CLOSED) === 0
  && (await db.query(`select status from public.score_corrections where id = $1`, [cid])).rows[0].status === 'accepted');
const cid5 = (await db.query(`select id from public.score_corrections where client_id = $1 and proposed_score = 5`, [A])).rows[0].id;
const r2 = await as(db, COACH, `select public.review_score_correction($1, false) as r`, [cid5]);
ok('the coach rejects: the score is unchanged', r2[0].r === 'rejected' && await stored(db, A, CLOSED) === 0);
ok('a settled correction cannot be settled again', (await as(db, COACH, `select public.review_score_correction($1, true) as r`, [cid5]))[0].r === 'not_pending');
ok('reviewing a correction never touches awards', (await db.query(`select count(*)::int n from public.rewards`)).rows[0].n === 0);

/* ---------------- Part 3: re-run, and an empty database ---------------- */
const before = JSON.stringify((await db.query(`select client_id, week, score from public.scores order by 1, 2`)).rows) + (await db.query(`select count(*)::int n from public.score_corrections`)).rows[0].n;
await apply(db, [THIS]);
ok('re-run: scores and corrections unchanged', before === JSON.stringify((await db.query(`select client_id, week, score from public.scores order by 1, 2`)).rows) + (await db.query(`select count(*)::int n from public.score_corrections`)).rows[0].n);
const empty = await fresh(); await apply(empty, ['supabase/schema.sql', ...MIG]); await seed(empty);
await upsert(empty, A, CLOSED, 50, 1);
ok('empty database, every file: a closed week cannot be created from an app', await stored(empty, A, CLOSED) === null);

/* ---------------- Part 4: rollback ---------------- */
await apply(db, [DOWN]);
await upsert(db, B, CLOSED, 60, 2);
ok('rollback: runs; the guard is gone (old behaviour)', await stored(db, B, CLOSED) === 60);
ok('rollback: the review record is kept', (await db.query(`select count(*)::int n from public.score_corrections`)).rows[0].n >= 3);
await apply(db, [THIS]);
ok('re-apply after rollback works', (await db.query(`select count(*)::int n from pg_trigger where tgname = 'scores_closed_period'`)).rows[0].n === 1);

console.log(`closed-period-scores: defect reproduced on the server before 20261219: ${reproduced}/1`);
console.log(fail || !reproduced ? `closed-period-scores: ${fail} failed, ${pass} passed` : `closed-period-scores: all pass (${pass})`);
process.exit(fail || !reproduced ? 1 : 0);
