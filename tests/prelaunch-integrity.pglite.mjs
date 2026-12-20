// Pre-launch database and sync review (brief §10, QK decisions F, J and K), 20 Dec 2026. Runs supabase/schema.sql and
// every migration in a disposable in-memory Postgres (PGlite) with synthetic accounts, through the app's own role
// (authenticated, row-level security on). Never touches a real Supabase project.
//
// Run (PGlite is NOT a project dependency; install it in a scratch folder first):
//   mkdir -p /tmp/pg && (cd /tmp/pg && npm init -y >/dev/null && npm i @electric-sql/pglite)
//   PGLITE_DIR=/tmp/pg node tests/prelaunch-integrity.pglite.mjs
// Without PGlite it prints SKIPPED and exits 0 (counted as skipped, not passed).
//
// Parts: 1 migration order, re-run, rollback and older servers · 2 coach "received" (F) · 3 message receipts ·
// 4 tombstones, archive, restore, API deletes, account deletion (K) · 5 community time zone (J) · 6 sync scenarios
// driven by the app's own js/setsync.js (several workouts a day, edit and undo, back-dated, late watch workout, offline,
// interrupted upload, duplicates, conflicts, sign-out during sync, two accounts on one phone, backup/restore, reinstall,
// account switching, background/foreground overlap, poor network) · 7 the reconcile question for older-version deletes.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pushSets, reconcile, pending, legacyCandidates, decideLegacy, restoredLegacy, sessionRow } from '../js/setsync.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let PGlite;
try {
  const req = createRequire(path.join(process.env.PGLITE_DIR || ROOT, 'package.json'));
  ({ PGlite } = await import(pathToFileURL(req.resolve('@electric-sql/pglite')).href));
} catch {
  console.log('prelaunch-integrity.pglite: SKIPPED (PGlite not installed; see the header of this file). Unverified in this run.');
  process.exit(0);
}
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const MIG = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort().map(f => `supabase/migrations/${f}`);
const THIS = 'supabase/migrations/20261220_prelaunch_integrity.sql', TZM = 'supabase/migrations/20261220_community_tz.sql';
const DOWN = 'supabase/migrations/rollback/20261220_prelaunch_integrity_down.sql', TZDOWN = 'supabase/migrations/rollback/20261220_community_tz_down.sql';
const SYNC = 'supabase/migrations/20261219_session_sync.sql', SYNCDOWN = 'supabase/migrations/rollback/20261219_session_sync_down.sql';
const MSG = 'supabase/migrations/20261219_message_delivery.sql';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, typeof extra === 'string' ? extra : JSON.stringify(extra)); } };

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
const COACH = U('c1'), COACH2 = U('c2'), A = U('a1'), B = U('b1'), X = U('e1');
async function fresh() { const db = new PGlite(); await db.exec(SHIM); return db; }
async function apply(db, files) { for (const f of files) { try { await db.exec(read(f)); } catch (e) { throw new Error(`${f}: ${e.message}`); } } }
async function as(db, uid, sql, params = []) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid || '']);
  await db.exec(uid ? 'set role authenticated' : 'set role anon');
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
}
const tryAs = async (db, uid, sql, params) => { try { return { rows: await as(db, uid, sql, params) }; } catch (e) { return { error: e.message }; } };
async function seed(db) {
  await db.exec(`insert into auth.users (id, email) values ${[COACH, COACH2, A, B, X].map(id => `('${id}', '${id.slice(-2)}@test.invalid')`).join(',')} on conflict do nothing;
    update public.profiles set role = 'coach', invite_code = 'QKTEST01', name = 'Coach One' where id = '${COACH}';
    update public.profiles set role = 'coach', invite_code = 'QKTEST02', name = 'Coach Two' where id = '${COACH2}';`);
  for (const id of [A, B]) await as(db, id, `select public.join_coach('qktest01')`);
  await as(db, X, `select public.join_coach('qktest02')`);
}
const iso = v => (v instanceof Date ? v.toISOString() : new Date(v).toISOString());
// What PostgREST does for the app's Cloud calls, against PGlite, as the member. `net` can fail calls (poor network).
function cloudOn(db, uid, net = null) {
  const gate = async (when) => { if (net) await net(when); };
  return {
    uid,
    async syncSets(rows) {
      await gate('before');
      const r = await tryAs(db, uid, `select * from public.sync_sets($1::jsonb)`, [JSON.stringify(rows)]);
      if (r.error) { const e = new Error(r.error); e.status = /does not exist/.test(r.error) ? 404 : 400; throw e; }
      await gate('after'); // the server applied it; the reply may still be lost
      return r.rows.map(x => ({ ...x, at: iso(x.at), rev: Number(x.rev) }));
    },
    async upsert(table, rows) {
      for (const x of rows) await as(db, uid, `insert into public.sessions (client_id, at, ex, name, reps, good, kg, secs, target, guided, faults, vl)
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) on conflict (client_id, at, ex) do update set name = excluded.name, reps = excluded.reps,
        good = excluded.good, kg = excluded.kg, secs = excluded.secs, target = excluded.target, guided = excluded.guided, faults = excluded.faults, vl = excluded.vl`,
        [x.client_id, x.at, x.ex, x.name, x.reps, x.good, x.kg, x.secs, x.target, x.guided, x.faults, x.vl]);
    },
    async deleteSets(keys) { for (const k of keys) await as(db, uid, `delete from public.sessions where client_id = auth.uid() and at = $1 and ex = $2`, [iso(k.at), k.ex]); },
    async legacySets() { return (await as(db, uid, `select at, ex, name, reps, kg::float8 kg, rev::int rev, op_id from public.sessions where client_id = auth.uid() and deleted_at is null and op_id is null`)).map(r => ({ ...r, at: iso(r.at) })); },
    async restoreSet(at, ex) { return (await as(db, uid, `select public.restore_set($1, $2) r`, [at, ex]))[0].r; },
  };
}
const NOW = Date.parse('2026-12-19T10:00:00+04:00'), H = 36e5, D = 864e5;
const st = () => ({ sessions: [], cloud: {} });
const coachSees = async (db, who) => (await as(db, COACH, `select ex, reps, kg::float8 kg, at from public.sessions where client_id = $1 order by at`, [who]));
const rows = async (db, who) => (await db.query(`select ex, reps, kg::float8 kg, rev::int rev, deleted_at, op_id from public.sessions where client_id = $1 order by at, ex`, [who])).rows;
const push = (db, uid, S, now = NOW, net) => pushSets(cloudOn(db, uid, net), S, { now });
const n = async (db, sql, p = []) => (await db.query(sql, p)).rows[0].n;

/* ---------------- 1. Order, re-run, rollback, older servers ---------------- */
{
  // This migration before the 19 Dec ones (wrong order): applies, and writes on the older server keep working.
  const db = await fresh(); await apply(db, ['supabase/schema.sql', ...MIG.filter(f => f !== SYNC && f !== MSG)]); await seed(db);
  const S = st(); S.sessions.push({ at: NOW - H, ex: 'squat', reps: 8, kg: 60 });
  const r = await push(db, A, S);
  ok('1 applied before 20261219_session_sync: the older server still takes sets (app falls back)', r.mode === 'legacy' && (await coachSees(db, A)).length === 1);
  S.sessions = []; await push(db, A, S);
  ok('1 …and a member\'s delete is a real delete there, as before', (await coachSees(db, A)).length === 0 && (await n(db, `select count(*)::int n from public.sessions where client_id = $1`, [A])) === 0);
  await apply(db, [SYNC, MSG, THIS]);
  ok('1 the 19 Dec migrations then this one again: applies cleanly', (await n(db, `select count(*)::int n from pg_trigger where tgname in ('sessions_archive','sessions_soft_delete','messages_receipts')`)) === 3);
}
const db = await fresh(); await apply(db, ['supabase/schema.sql', ...MIG]); await seed(db);
{
  await apply(db, [THIS, TZM]);
  ok('1 re-run of both new migrations is harmless', (await n(db, `select count(*)::int n from pg_trigger where tgname = 'sessions_archive'`)) === 1);
}

/* ---------------- 2. Coach "received" on a review request (F) ---------------- */
{
  const req = { id: 'rv_test_1', rev: 2, at: iso(NOW), reason: 'Knee worse' };
  await as(db, A, `update public.profiles set review_request = $1::jsonb where id = auth.uid()`, [JSON.stringify(req)]);
  ok('2 another coach cannot mark it', !!(await tryAs(db, COACH2, `select public.ack_review($1, 'rv_test_1', 2)`, [A])).error);
  ok('2 the member cannot mark their own', !!(await tryAs(db, A, `select public.ack_review($1, 'rv_test_1', 2)`, [A])).error);
  ok('2 a different request id is refused', !!(await tryAs(db, COACH, `select public.ack_review($1, 'rv_other', 1)`, [A])).error);
  ok('2 a revision the server does not hold is refused', !!(await tryAs(db, COACH, `select public.ack_review($1, 'rv_test_1', 3)`, [A])).error);
  const before = (await db.query(`select to_jsonb(p) - 'updated_at' j from public.profiles p where id = $1`, [A])).rows[0].j;
  ok('2 the member\'s own coach marks it received', !(await tryAs(db, COACH, `select public.ack_review($1, 'rv_test_1', 2)`, [A])).error);
  const after = (await db.query(`select to_jsonb(p) - 'updated_at' j from public.profiles p where id = $1`, [A])).rows[0].j;
  ok('2 marking received changes nothing on the member\'s profile (not a review, not clearance)', JSON.stringify(before) === JSON.stringify(after));
  ok('2 the member reads the mark', (await as(db, A, `select review_rev from public.review_acks`)).map(r => r.review_rev).join() === '2');
  ok('2 another member cannot read it', !(await as(db, B, `select 1 from public.review_acks`)).length && !(await as(db, X, `select 1 from public.review_acks`)).length);
  ok('2 the coach reads it; the other coach does not', (await as(db, COACH, `select 1 from public.review_acks`)).length === 1 && !(await as(db, COACH2, `select 1 from public.review_acks`)).length);
  ok('2 nobody writes the table directly', !!(await tryAs(db, A, `insert into public.review_acks (client_id, review_id, review_rev) values (auth.uid(), 'x', 1)`)).error
    && !!(await tryAs(db, COACH, `update public.review_acks set review_rev = 9`)).error);
  await as(db, COACH, `select public.ack_review($1, 'rv_test_1', 1)`, [A]);
  ok('2 an older revision never lowers a later mark', (await db.query(`select review_rev from public.review_acks where client_id = $1`, [A])).rows[0].review_rev === 2);
}

/* ---------------- 3. Message delivery and explicit read receipts ---------------- */
{
  await as(db, COACH, `insert into public.messages (coach_id, client_id, kind, body) values (auth.uid(), $1, 'cheer', 'Good week')`, [A]);
  const id = (await db.query(`select id from public.messages where client_id = $1 order by id desc limit 1`, [A])).rows[0].id;
  const m = async () => (await db.query(`select read_at, delivered_at, created_at from public.messages where id = $1`, [id])).rows[0];
  await as(db, A, `update public.messages set delivered_at = now() where id = $1`, [id]);
  ok('3 fetched: delivered, not read (the app sets read only on "Mark as read")', (await m()).delivered_at && !(await m()).read_at);
  await as(db, A, `update public.messages set delivered_at = null where id = $1`, [id]);
  ok('3 a delivery mark cannot be cleared', !!(await m()).delivered_at);
  await as(db, A, `update public.messages set read_at = now() + interval '3 days' where id = $1`, [id]);
  const r1 = await m();
  ok('3 a read time in the future is clamped to now', r1.read_at && new Date(r1.read_at) <= new Date(Date.now() + 60e3));
  await as(db, A, `update public.messages set read_at = null where id = $1`, [id]);
  ok('3 a read mark cannot be cleared or changed', +new Date((await m()).read_at) === +new Date(r1.read_at));
  await as(db, COACH, `insert into public.messages (coach_id, client_id, kind, body) values (auth.uid(), $1, 'note', 'Old phone')`, [A]);
  const id2 = (await db.query(`select id from public.messages where client_id = $1 order by id desc limit 1`, [A])).rows[0].id;
  await as(db, A, `update public.messages set read_at = '2000-01-01' where id = $1`, [id2]); // an older app sets read on fetch
  const r2 = (await db.query(`select read_at, delivered_at, created_at from public.messages where id = $1`, [id2])).rows[0];
  ok('3 an older app\'s read mark still works, is never before the message, and implies delivered', r2.read_at && +new Date(r2.read_at) >= +new Date(r2.created_at) && +new Date(r2.delivered_at) === +new Date(r2.read_at));
  ok('3 a member cannot change what the coach wrote', !!(await tryAs(db, A, `update public.messages set body = 'x' where id = $1`, [id])).error);
  ok('3 another member cannot mark it', (await tryAs(db, B, `update public.messages set read_at = now() where id = $1 returning id`, [id2])).rows?.length === 0);
}

/* ---------------- 4. Tombstones, archive, restore, API deletes, account deletion (K) ---------------- */
{
  const S = st(); S.sessions.push({ at: NOW - 3 * H, ex: 'squat', name: 'Squat', reps: 8, kg: 60 }, { at: NOW - 2 * H, ex: 'bench', reps: 5, kg: 40 });
  await push(db, B, S);
  S.sessions = S.sessions.filter(s => s.ex !== 'squat'); await push(db, B, S);
  const arc = (await db.query(`select content, reason from public.session_archive where client_id = $1 and ex = 'squat'`, [B])).rows;
  ok('4 a deletion keeps the numbers in the archive (audit trail), not in the tombstone', arc.length === 1 && arc[0].content.reps === 8 && arc[0].reason === 'deleted' && (await rows(db, B)).find(r => r.ex === 'squat').reps == null);
  // An older app writes to the tombstone: it stays numberless (19 Dec guard kept deleted_at but took the numbers).
  await cloudOn(db, B).upsert('sessions', [sessionRow(B, { at: NOW - 3 * H, ex: 'squat', reps: 8, kg: 60 })]);
  const t = (await rows(db, B)).find(r => r.ex === 'squat');
  ok('4 an older app\'s write to a deleted set leaves it deleted and empty', t.deleted_at && t.reps == null && t.kg == null, t);
  ok('4 the coach never sees it', !(await coachSees(db, B)).some(r => r.ex === 'squat'));
  // Restore within 30 days.
  ok('4 another member cannot restore it', !!(await tryAs(db, A, `select public.restore_set($1, 'squat')`, [iso(NOW - 3 * H)])).error);
  await as(db, B, `select public.restore_set($1, 'squat')`, [iso(NOW - 3 * H)]);
  const back = (await rows(db, B)).find(r => r.ex === 'squat');
  ok('4 the member restores it: numbers back, live again, revision moved on', !back.deleted_at && back.reps === 8 && back.kg === 60 && back.rev > t.rev, back);
  ok('4 restoring twice is refused (nothing to restore)', !!(await tryAs(db, B, `select public.restore_set($1, 'squat')`, [iso(NOW - 3 * H)])).error);
  // A member's API DELETE becomes an archived tombstone.
  await cloudOn(db, B).deleteSets([{ at: NOW - 2 * H, ex: 'bench' }]);
  const bt = (await rows(db, B)).find(r => r.ex === 'bench');
  ok('4 a member\'s DELETE through the API leaves a tombstone, archived', bt?.deleted_at && bt.reps == null
    && (await n(db, `select count(*)::int n from public.session_archive where client_id = $1 and ex = 'bench' and reason = 'deleted (API)'`, [B])) === 1);
  await db.exec(`update public.session_archive set archived_at = now() - interval '31 days' where ex = 'bench'`);
  ok('4 after 30 days it can no longer be restored [J]', !!(await tryAs(db, B, `select public.restore_set($1, 'bench')`, [iso(NOW - 2 * H)])).error);
  ok('4 the archive is private to the member (not the coach, not others)', (await as(db, B, `select 1 from public.session_archive`)).length >= 2
    && !(await as(db, COACH, `select 1 from public.session_archive`)).length && !(await as(db, A, `select 1 from public.session_archive where client_id <> auth.uid()`)).length);
  ok('4 nobody writes the archive directly', !!(await tryAs(db, B, `insert into public.session_archive (client_id, at, ex, content, reason) values (auth.uid(), now(), 'x', '{}', 'x')`)).error);
}

/* ---------------- 5. Community time zone (J) ---------------- */
{
  ok('5 default: Asia/Dubai', (await as(db, A, `select public.my_community_tz() z`))[0].z === 'Asia/Dubai');
  await as(db, COACH, `update public.profiles set community_tz = 'Asia/Karachi' where id = auth.uid()`);
  ok('5 the coach sets Asia/Karachi; their members read it', (await as(db, A, `select public.my_community_tz() z`))[0].z === 'Asia/Karachi' && (await as(db, B, `select public.my_community_tz() z`))[0].z === 'Asia/Karachi');
  ok('5 another community is unaffected', (await as(db, X, `select public.my_community_tz() z`))[0].z === 'Asia/Dubai');
  ok('5 only the two zones are accepted', !!(await tryAs(db, COACH, `update public.profiles set community_tz = 'Europe/London' where id = auth.uid()`)).error);
  await as(db, A, `update public.profiles set community_tz = 'Asia/Dubai' where id = auth.uid()`);
  ok('5 a member cannot change their community\'s zone', (await as(db, A, `select public.my_community_tz() z`))[0].z === 'Asia/Karachi');
  ok('5 signed out: refused', !!(await tryAs(db, null, `select public.my_community_tz()`)).error);
  await as(db, COACH, `update public.profiles set community_tz = null where id = auth.uid()`);
}

/* ---------------- 6. Sync scenarios through the app's own js/setsync.js ---------------- */
{
  const P = U('f1'); await db.exec(`insert into auth.users (id, email) values ('${P}', 'f1@test.invalid')`); await as(db, P, `select public.join_coach('qktest01')`);
  const S = st();
  // Several workouts in one day, then an edit and an undo.
  for (const [h, ex] of [[9, 'squat'], [9.1, 'squat'], [13, 'press'], [19, 'row']]) S.sessions.push({ at: NOW - D + h * H, ex, reps: 5, kg: 50 });
  S.sessions[1].ex = 'squat'; S.sessions[1].at += 60e3; // a second set of the same exercise a minute later
  await push(db, P, S);
  ok('6 several workouts in one day: every set arrives once', (await coachSees(db, P)).length === 4);
  S.sessions[2].reps = 6; S.sessions[2].editedAt = NOW; S.sessions.pop(); await push(db, P, S);
  ok('6 edit and undo: the edit applies and the undone set leaves the coach\'s view', (await coachSees(db, P)).some(r => r.ex === 'press' && r.reps === 6) && !(await coachSees(db, P)).some(r => r.ex === 'row'));
  // Back-dated, and a late Apple Watch workout (a set from 3 days ago reaching the phone today).
  S.sessions.push({ at: NOW - 5 * D, ex: 'dl', reps: 3, kg: 120, past: true }, { at: NOW - 3 * D + 7 * H, ex: 'watch:run', secs: 1800, guided: true });
  await push(db, P, S);
  ok('6 back-dated and late watch workouts arrive with their own dates', (await coachSees(db, P)).filter(r => ['dl', 'watch:run'].includes(r.ex)).length === 2);
  // Offline: several changes queued, then one sync.
  S.sessions.push({ at: NOW - 2 * H, ex: 'curl', reps: 10, kg: 12 }); S.sessions.find(s => s.ex === 'dl').reps = 4;
  S.sessions = S.sessions.filter(s => s.ex !== 'watch:run');
  let down = true; const offline = async () => { if (down) throw new TypeError('offline'); };
  let threw = false; try { await push(db, P, S, NOW, offline); } catch { threw = true; }
  ok('6 offline: the sync fails and every change stays queued', threw && pending(S.cloud.sets).length === 3);
  down = false; await push(db, P, S);
  ok('6 back online: all three changes land in one sync', pending(S.cloud.sets).length === 0 && (await coachSees(db, P)).some(r => r.ex === 'curl') && (await coachSees(db, P)).some(r => r.ex === 'dl' && r.reps === 4) && !(await coachSees(db, P)).some(r => r.ex === 'watch:run'));
  // Interrupted upload: the server applied it, the reply was lost; the retry is recognised, nothing doubles.
  S.sessions.push({ at: NOW - H, ex: 'lunge', reps: 12, kg: 16 });
  const lost = async when => { if (when === 'after') throw new TypeError('The network connection was lost.'); };
  try { await push(db, P, S, NOW, lost); } catch {}
  const revA = (await rows(db, P)).find(r => r.ex === 'lunge').rev;
  await push(db, P, S);
  ok('6 interrupted upload: the retry is recognised (same revision, no conflict, no duplicate)', (await rows(db, P)).filter(r => r.ex === 'lunge').length === 1 && (await rows(db, P)).find(r => r.ex === 'lunge').rev === revA
    && (await n(db, `select count(*)::int n from public.session_conflicts where client_id = $1`, [P])) === 0);
  ok('6 duplicate prevention: a second sync sends nothing', (await push(db, P, S)).sent === 0);
  // Background/foreground: two syncs overlap (resume fires while a sync runs).
  S.sessions.push({ at: NOW - 30 * 60e3, ex: 'plank', secs: 60 });
  await Promise.all([push(db, P, S), push(db, P, S)]);
  ok('6 two overlapping syncs leave one row and nothing pending', (await rows(db, P)).filter(r => r.ex === 'plank').length === 1 && pending(S.cloud.sets).length === 0);
  // Conflicting revisions from a restored backup on a second phone.
  const S2 = JSON.parse(JSON.stringify(S));
  S.sessions.find(s => s.ex === 'press').reps = 7; S.sessions.find(s => s.ex === 'press').editedAt = NOW + 60e3;
  S2.sessions.find(s => s.ex === 'press').reps = 9; S2.sessions.find(s => s.ex === 'press').editedAt = NOW + 120e3;
  await push(db, P, S2); const rc = await push(db, P, S);
  ok('6 backup/restore on a second phone: the later edit wins, the other is kept as a conflict, both phones agree', (await coachSees(db, P)).find(r => r.ex === 'press').reps === 9 && rc.conflicts === 1 && S.sessions.find(s => s.ex === 'press').reps === 9);
  // Poor network: every other call fails; repeated syncs converge.
  for (let i = 0; i < 5; i++) S.sessions.push({ at: NOW - (10 + i) * 60e3, ex: `pn${i}`, reps: i + 1 });
  let k = 0; const flaky = async when => { if (when === 'before' && k++ % 2 === 0) throw new TypeError('timeout'); };
  for (let i = 0; i < 6 && pending(reconcile(S, P, NOW)).length; i++) { try { await push(db, P, S, NOW, flaky); } catch {} }
  ok('6 poor network: repeated tries converge, each set once', pending(S.cloud.sets).length === 0 && (await rows(db, P)).filter(r => r.ex.startsWith('pn')).length === 5);
  // Two accounts on one phone, account switching and sign-out during sync.
  const Q = U('f2'); await db.exec(`insert into auth.users (id, email) values ('${Q}', 'f2@test.invalid')`); await as(db, Q, `select public.join_coach('qktest01')`);
  const shared = JSON.parse(JSON.stringify(S)); // the same phone, now signed in as Q with P's ledger still in the saved state
  const before = (await rows(db, P)).length;
  await push(db, Q, shared);
  ok('6 account switch: the other account\'s ledger is discarded, nothing is written to the first account', shared.cloud.sets.uid === Q && (await rows(db, P)).length === before);
  ok('6 …and the second account\'s writes are its own (row-level security)', (await rows(db, Q)).length > 0 && !(await as(db, Q, `select 1 from public.sessions where client_id <> auth.uid()`)).length);
  // Sign-out during sync: the request runs under the old token, the reply must not mark the new account's ledger.
  const S3 = st(); S3.sessions.push({ at: NOW - 5 * 60e3, ex: 'signout', reps: 1 }); reconcile(S3, P, NOW);
  const c3 = cloudOn(db, P); const mid = { ...c3, uid: P, syncSets: async r => { const out = await c3.syncSets(r); S3.cloud.sets = { v: 1, uid: Q, dev: 'other', items: {} }; return out; } };
  await pushSets(mid, S3, { now: NOW });
  ok('6 sign-out during sync: the reply is not applied to the next account\'s ledger', Object.keys(S3.cloud.sets.items).length === 0 && S3.cloud.sets.uid === Q);
  // Reinstall: an empty phone never deletes anything on the server.
  const fresh0 = st(); const r0 = await push(db, P, fresh0);
  ok('6 reinstall: an empty phone sends nothing and deletes nothing', r0.sent === 0 && (await coachSees(db, P)).length > 5);
}

/* ---------------- 7. Sets an older app version deleted (K) ---------------- */
{
  const R = U('f3'); await db.exec(`insert into auth.users (id, email) values ('${R}', 'f3@test.invalid')`); await as(db, R, `select public.join_coach('qktest01')`);
  // An older app wrote four sets by plain upsert, then deleted 'old2' on the phone only (it never told the server).
  const old = [['old1', 4], ['old2', 3], ['old3', 2], ['other', 1]].map(([ex, d]) => ({ at: NOW - d * D, ex, reps: 5, kg: 20 }));
  await cloudOn(db, R).upsert('sessions', old.map(s => sessionRow(R, s)));
  const S = st(); S.sessions = old.filter(s => s.ex !== 'old2' && s.ex !== 'other').map(s => ({ ...s }));
  S.sessions.push({ at: NOW - 6 * D, ex: 'oldest', reps: 1 }, { at: NOW - H, ex: 'today', reps: 1 });
  await push(db, R, S); // the new app version's first sync
  const c = legacyCandidates(S, await cloudOn(db, R).legacySets(), R);
  ok('7 the ambiguous rows are found and nothing is deleted on its own', c.map(x => x.ex).sort().join() === 'old2,other' && (await coachSees(db, R)).length === 6, c);
  decideLegacy(S, c.filter(x => x.ex === 'old2'), 'remove', { now: NOW }); decideLegacy(S, c.filter(x => x.ex === 'other'), 'keep', { now: NOW });
  await push(db, R, S);
  const a = (await db.query(`select reason from public.session_archive where client_id = $1 and ex = 'old2'`, [R])).rows;
  ok('7 "Remove" sends a tombstone; the server archives it as the member\'s answer', !(await coachSees(db, R)).some(x => x.ex === 'old2') && a.length === 1 && a[0].reason === 'legacy-reconcile');
  ok('7 "Keep" keeps it, and neither is asked again', (await coachSees(db, R)).some(x => x.ex === 'other') && legacyCandidates(S, await cloudOn(db, R).legacySets(), R).length === 0);
  const key = `old2@${NOW - 3 * D}`;
  await cloudOn(db, R).restoreSet(iso(NOW - 3 * D), 'old2'); restoredLegacy(S, key); await push(db, R, S);
  ok('7 Undo restores it to the coach\'s record and the phone does not delete it again', (await coachSees(db, R)).some(x => x.ex === 'old2') && !pending(S.cloud.sets).length);
  // A set changed on the server since the question (another phone): the removal does not apply blindly.
  const S4 = st(); S4.sessions.push({ at: NOW - 10 * D, ex: 'span', reps: 1 }, { at: NOW, ex: 'span2', reps: 1 }); await push(db, R, S4);
  const c4 = legacyCandidates(S4, await cloudOn(db, R).legacySets(), R).filter(x => x.ex === 'other');
  await cloudOn(db, R).upsert('sessions', [sessionRow(R, { at: NOW - D, ex: 'other', reps: 9, kg: 20 })]); // an old phone edits it meanwhile
  decideLegacy(S4, c4, 'remove', { now: NOW }); const rr = await push(db, R, S4);
  const arc = (await db.query(`select content from public.session_archive where client_id = $1 and ex = 'other' order by id desc limit 1`, [R])).rows[0];
  ok('7 a set edited elsewhere after the question: the member\'s removal applies (deletion beats an edit, as everywhere), but the newer numbers are archived and the clash recorded, so it can be restored',
    c4.length === 1 && rr.sent >= 1 && !(await coachSees(db, R)).some(x => x.ex === 'other') && arc?.content?.reps === 9
    && (await n(db, `select count(*)::int n from public.session_conflicts where client_id = $1 and ex = 'other'`, [R])) === 1, { c4, arc });
}

/* ---------------- 8. Account deletion, rollback, re-apply ---------------- */
{
  await as(db, B, `select public.delete_my_account()`);
  ok('8 account deletion still removes every set, tombstone and archive row (cascade is not soft-deleted)', (await n(db, `select count(*)::int n from public.sessions where client_id = $1`, [B])) === 0
    && (await n(db, `select count(*)::int n from public.session_archive where client_id = $1`, [B])) === 0);
  await apply(db, [DOWN, TZDOWN]);
  ok('8 rollback removes the new objects', (await n(db, `select count(*)::int n from pg_trigger where tgname in ('sessions_archive','sessions_soft_delete','messages_receipts')`)) === 0
    && (await n(db, `select count(*)::int n from information_schema.tables where table_name in ('review_acks','session_archive')`)) === 0);
  const S = st(); S.sessions.push({ at: NOW - 20 * 60e3, ex: 'after-rollback', reps: 3 });
  const r = await push(db, A, S);
  ok('8 after rollback the 19 Dec sync still works', r.mode === 'rpc' && (await coachSees(db, A)).some(x => x.ex === 'after-rollback'));
  await apply(db, [THIS, TZM]);
  ok('8 re-apply after rollback works', (await n(db, `select count(*)::int n from pg_trigger where tgname = 'sessions_archive'`)) === 1);
  // Rolling back 20261219_session_sync while this one is applied: members' deletes are real deletes again, nothing breaks.
  await apply(db, [SYNCDOWN]);
  S.sessions = []; const r2 = await push(db, A, S);
  ok('8 with 20261219_session_sync rolled back first, the app falls back and deletes still work', r2.mode === 'legacy' && !(await coachSees(db, A)).some(x => x.ex === 'after-rollback'));
}

console.log(`prelaunch-integrity.pglite: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
