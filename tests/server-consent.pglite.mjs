// Server consent and prize eligibility (brief §1B, 18 Dec 2026): runs supabase/schema.sql and the migrations in a
// disposable in-memory Postgres (PGlite, Postgres compiled to WebAssembly) with synthetic accounts, through the app's
// real role (authenticated, row-level security on), as Supabase would.
//
// Run (PGlite is NOT a project dependency; install it in a scratch folder first):
//   mkdir -p /tmp/pg && (cd /tmp/pg && npm init -y >/dev/null && npm i @electric-sql/pglite)
//   PGLITE_DIR=/tmp/pg node tests/server-consent.pglite.mjs
// Without PGlite it prints SKIPPED and exits 0, so the normal unit suite stays green.
//
// Part 1 reproduces the defects on the 15 Dec 2026 server (schema + migrations before 18 Dec): a score row put people
// on the board, my_prizes() ignored the board, a coach change carried the board flag across communities, re-running
// the board migration re-enrolled people who had left, and a request_key returned another coach's award.
// Part 2 applies 20261218_board_consent.sql to that same database (the upgrade fixture). Part 3 runs everything on an
// empty database. Part 4: re-running every file keeps the fixes and the members. Part 5: rollback. Part 6: the
// lifecycle / usage tables (20261218_usage_lifecycle.sql).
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
  console.log('server-consent: SKIPPED (PGlite not installed; see the header of tests/server-consent.pglite.mjs). Server enforcement is unverified in this run.');
  process.exit(0);
}

const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const MIG = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => f.endsWith('.sql')).sort().map(f => `supabase/migrations/${f}`);
// 18 Dec 2026: OLD is the 15 Dec server, so files dated before 20261218 only (it used to be "every file that is not
// 20261218", which would put the later 20261219_prize_offers.sql on the 15 Dec server). Parts 3-5 still run every file.
const OLD = MIG.filter(f => path.basename(f) < '20261218'), NEW = MIG.filter(f => /20261218_/.test(f));
let pass = 0, fail = 0, reproduced = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log('FAIL', name, extra); } };
const defect = (name, cond) => { if (cond) reproduced++; else console.log('NOT REPRODUCED', name); };

// Supabase stand-in: the API roles, the auth schema, auth.uid() from the request's JWT claim, and Supabase's default
// privileges (new tables and functions are open to the API roles unless a file revokes them).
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
const Q = U('c1'), Z = U('c2');
const people = { A: U('a1'), B: U('b1'), C: U('c3'), D: U('d1'), E: U('e1'), F: U('f1'), G: U('91'), K: U('k1'.replace('k', '7')), X: U('99') };

async function fresh() { const db = new PGlite(); await db.exec(SHIM); return db; }
async function apply(db, files) { for (const f of files) { try { await db.exec(read(f)); } catch (e) { throw new Error(`${f}: ${e.message}`); } } }
async function seed(db) {
  const ids = [Q, Z, ...Object.values(people)];
  await db.exec(`insert into auth.users (id, email) values ${ids.map(id => `('${id}', '${id.slice(-3)}@test.invalid')`).join(',')} on conflict do nothing;`);
  await db.exec(`update public.profiles set role = 'coach', invite_code = 'QKTEST01', name = 'QK', prizes = '{"1":"Free month","2":"T-shirt"}' where id = '${Q}';
    update public.profiles set role = 'coach', invite_code = 'ZZTEST01', name = 'Zed' where id = '${Z}';
    update public.profiles set name = 'Member ' || right(id::text, 2);`);
  // Board names are the nickname: one letter per synthetic member, so the checks can say who is listed.
  for (const [k, id] of Object.entries(people)) await db.exec(`update public.profiles set nickname = '${k}' where id = '${id}'`);
  // Everyone but G joins coach Q; G joins coach Z. (join_coach runs as the member, like the app.)
  for (const [k, id] of Object.entries(people)) await as(db, id, `select public.join_coach('${k === 'G' ? 'zztest01' : 'qktest01'}')`);
  // Score rows (each member's own app writes them): last week and this week. X has none.
  for (const [k, id] of Object.entries(people)) if (k !== 'X') await as(db, id, `insert into public.scores (client_id, week, score) values (auth.uid(), '${PREV}', 50), (auth.uid(), '${WK}', ${60 + k.charCodeAt(0) % 30}) on conflict do nothing`);
}
// Run SQL as a signed-in member (role authenticated, RLS on). uid null = signed-out visitor (anon).
async function as(db, uid, sql, params = []) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid || '']);
  await db.exec(uid ? 'set role authenticated' : 'set role anon');
  try { return (await db.query(sql, params)).rows; } finally { await db.exec('reset role'); await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
}
const tryAs = async (db, uid, sql, params) => { try { return { rows: await as(db, uid, sql, params) }; } catch (e) { return { error: e.message }; } };
const board = async (db, uid, wk = WK, months = 0) => as(db, uid, 'select * from public.leaderboard($1::date, $2)', [wk, months]);
const names = rows => rows.map(r => r.name);
const key = Object.fromEntries(Object.entries(people).map(([k, v]) => [v, k]));
// Who a viewer sees on this week's board, as letters ('?' for an anonymous row that is not the viewer).
const who = async (db, viewer) => (await board(db, viewer)).map(r => (r.me ? key[viewer] || 'coach' : r.name === 'Anonymous' ? '?' : r.name)).sort().join('');
const consent = (db, uid, state, at, k = null, v = 1) => as(db, uid, 'select public.board_consent($1, $2::timestamptz, $3, $4) as r', [state, at, k, v]).then(r => r[0].r);
const prizes = async (db, uid) => (await as(db, uid, 'select public.my_prizes() as p'))[0].p;
const iso = ms => new Date(ms).toISOString();
const NOW = Date.now();
// A tap on the phone, now (strictly later than the previous one).
const tap = async () => { await new Promise(r => setTimeout(r, 4)); return iso(Date.now()); };
// Community weeks (Asia/Dubai, UTC+4, no daylight saving): this week's Monday, the week before, and this board month.
const dayKey = ms => new Date(ms).toISOString().slice(0, 10);
const dubai = NOW + 4 * 36e5, WK = dayKey(dubai - ((new Date(dubai).getUTCDay() + 6) % 7) * 864e5), PREV = dayKey(Date.parse(WK) - 7 * 864e5);
const MONTH = dayKey(Date.parse(WK) + 3 * 864e5).slice(0, 7); // the month whose board this week belongs to (Thursday rule)

/* ---------------- Part 1: the defects on the 15 Dec 2026 server ---------------- */
const old = await fresh();
await apply(old, ['supabase/schema.sql']);
await seed(old);
await apply(old, OLD); // board_privacy's backfill runs here, after the score rows exist
// D never chose anything: the backfill put D (and everyone with a score) on the board.
defect('a score row put a member on the board', (await who(old, people.A)).includes('D'));
// X has no score and is private, yet sees the prizes.
defect('my_prizes() ignores the board', (await prizes(old, people.X))?.['1'] === 'Free month');
// C leaves (the app writes board_opt_in = false); re-running the board migration puts C back.
await as(old, people.C, 'update public.profiles set board_opt_in = false where id = auth.uid()');
await apply(old, ['supabase/migrations/20261215_board_privacy.sql']);
defect('re-running the board migration re-enrols a member who left', (await old.query(`select board_opt_in from public.profiles where id = '${people.C}'`)).rows[0].board_opt_in === true);
// F moves to coach Z and shows up on Z's board without being asked.
await as(old, people.F, `select public.join_coach('zztest01')`);
defect('the board flag follows a member into another community', (await who(old, people.G)).includes('F'));
await as(old, people.F, `select public.join_coach('qktest01')`); // back to Q for the journeys below
// A stale phone turns the flag back on after the member left elsewhere.
await as(old, people.E, 'update public.profiles set board_opt_in = false where id = auth.uid()');
await as(old, people.E, 'update public.profiles set board_opt_in = true where id = auth.uid()');
defect('a stale phone re-enrols a member', (await who(old, people.A)).includes('E'));

/* ---------------- Part 2: the upgrade (same database, then this migration) ---------------- */
await apply(old, NEW);
const db = old;
ok('upgrade: nobody is on any board from a flag, score or legacy row', (await who(db, people.A)) === '' && (await who(db, people.G)) === '');
ok('upgrade: legacy flags kept as audit rows, never active', (await db.query(`select count(*)::int n from public.board_members where status = 'legacy_unconfirmed'`)).rows[0].n >= 5
  && (await db.query(`select count(*)::int n from public.board_members where status = 'active'`)).rows[0].n === 0);
ok('upgrade: board_opt_in mirror is false for everyone', (await db.query('select bool_or(board_opt_in) b from public.profiles')).rows[0].b === false);
ok('upgrade: my_prizes() hidden from a private member', (await prizes(db, people.X)) === null && (await prizes(db, people.D)) === null);
await scenario(db, 'upgrade');

/* ---------------- Part 3: an empty database, every file in order ---------------- */
const empty = await fresh();
await apply(empty, ['supabase/schema.sql', ...MIG]);
await seed(empty);
ok('empty: nobody on the board after sign-up and scores', (await who(empty, people.A)) === '');
ok('empty: new profiles start private', (await empty.query('select bool_or(board_opt_in) b from public.profiles')).rows[0].b === false);
await scenario(empty, 'empty');

/* ---------------- Part 4: re-running every file (the README says they are safe to re-run) ---------------- */
// 20261210_hybrid_runs.sql cannot be re-run (its "create policy" has no "drop policy if exists" first); left as found
// (applied migrations are not rewritten) and reported in docs/launch/server-consent.md.
const RERUN = ['supabase/schema.sql', ...MIG.filter(f => !/20261210_hybrid_runs/.test(f))];
for (const [label, d] of [['upgrade', db], ['empty', empty]]) {
  const before = await who(d, people.A), mem = (await d.query(`select count(*)::int n from public.board_members where status = 'active'`)).rows[0].n;
  await apply(d, RERUN);
  ok(`${label} re-run: the same members stay on the board`, (await who(d, people.A)) === before && before.length > 0, `${before} → ${await who(d, people.A)}`);
  ok(`${label} re-run: no membership added or lost`, (await d.query(`select count(*)::int n from public.board_members where status = 'active'`)).rows[0].n === mem);
  ok(`${label} re-run: the old backfill re-enrols nobody (D stays off)`, !(await who(d, people.A)).includes('D') && (await d.query(`select board_opt_in from public.profiles where id = '${people.D}'`)).rows[0].board_opt_in === false);
  ok(`${label} re-run: prizes still hidden from D`, (await prizes(d, people.D)) === null);
}

/* ---------------- Part 5: rollback (fails closed) ---------------- */
const rb = await fresh();
await apply(rb, ['supabase/schema.sql', ...MIG]); await seed(rb);
await consent(rb, people.A, 'named', await tap(), 'named#1@a');
await apply(rb, ['supabase/migrations/rollback/20261218_usage_lifecycle_down.sql', 'supabase/migrations/rollback/20261218_board_consent_down.sql']);
ok('rollback: runs, and the explicit member stays on the 15 Dec board', (await who(rb, people.B)) === 'A');
ok('rollback: D (score only) still not on the board', !(await who(rb, people.B)).includes('D'));
ok('rollback: prizes only for the member on the board', (await prizes(rb, people.A))?.['1'] === 'Free month' && (await prizes(rb, people.D)) === null);
ok('rollback: consent audit kept', (await rb.query(`select count(*)::int n from public.board_members`)).rows[0].n > 0);
const rbUsage = await tryAs(rb, people.A, `insert into public.usage_consents (client_id, epoch, from_at) values (auth.uid(), 'abcd1', now())`);
ok('rollback: usage collection disabled', !!rbUsage.error);
await apply(rb, NEW); // re-apply after a rollback
ok('re-apply after rollback: the member is still on, D still off', (await who(rb, people.B)) === 'A');

/* ---------------- Part 6: lifecycle and usage rows ---------------- */
await usage(empty);

console.log(`server-consent: defects reproduced on the 15 Dec server: ${reproduced}/5`);
console.log(`server-consent: ${pass} pass, ${fail} fail (PGlite ${(await db.query('select version() v')).rows[0].v.split(' ').slice(0, 2).join(' ')})`);
if (fail || reproduced < 5) process.exit(1);

/* ---------------- The member journeys, on a migrated database ---------------- */
async function scenario(d, L) {
  const t = s => `${L}: ${s}`;
  // A: named, B: anonymous. Both chose a minute ago on their phones.
  const tA = await tap();
  ok(t('A joins (named)'), (await consent(d, people.A, 'named', tA, 'named#1@a')) === 'joined');
  ok(t('B joins (anonymous)'), (await consent(d, people.B, 'anonymous', await tap(), 'anonymous#1@b')) === 'joined');
  ok(t('the same request again changes nothing'), (await consent(d, people.A, 'named', tA, 'named#1@a')) === 'joined'
    && (await d.query(`select count(*)::int n from public.board_members where client_id = '${people.A}' and status = 'active'`)).rows[0].n === 1);
  const rows = await board(d, people.A);
  ok(t('board lists exactly A and B; anonymous shows as Anonymous'), rows.length === 2 && names(rows).includes('Anonymous') && rows.every(r => r.players === '2' || r.players === 2n || +r.players === 2), JSON.stringify(rows));
  ok(t('my own row is marked for me'), rows.filter(r => r.me).length === 1);
  ok(t('this week counts; the week before joining does not'), +(await board(d, people.A, PREV)).length === 0);
  ok(t('totals: the week board score is the stored score'), +rows.find(r => r.me).score === +(await d.query(`select score from public.scores where client_id = '${people.A}' and week = '${WK}'`)).rows[0].score);
  const month = await as(d, people.A, `select * from public.leaderboard_v2('LM${MONTH}', 0, 50)`);
  ok(t('month board (v2): same two members, the period labelled, top-3 cut-off set'), month.length === 2 && month.every(r => r.period === `LM${MONTH}`) && month[0].top3_cutoff != null, JSON.stringify(month));
  ok(t('month average counts from the join week only (1 week, not 2)'), +month.find(r => r.me).score === +rows.find(r => r.me).score);
  ok(t('prizes shown to a member on the board'), (await prizes(d, people.A))?.['1'] === 'Free month');
  ok(t('the coach sees the same board'), (await board(d, Q)).length === 2);
  ok(t('B switches to named: one membership, name now shown'), (await consent(d, people.B, 'named', await tap(), 'named#2@b')) === 'joined' && (await who(d, people.A)) === 'AB'
    && (await d.query(`select count(*)::int n from public.board_members where client_id = '${people.B}' and status = 'active'`)).rows[0].n === 1);
  // D: never joined, has scores. X: never joined, no scores.
  ok(t('never joined: not listed, sees the others, no own row'), (await who(d, people.D)) === 'AB' && !(await board(d, people.D)).some(r => r.me));
  ok(t('never joined: no prizes'), (await prizes(d, people.D)) === null && (await prizes(d, people.X)) === null);
  // 23 Dec 2026 (deliberate change, supabase/migrations/20261223_hardening.sql): a signed-out caller is now refused
  // outright ("permission denied") instead of being handed an empty board. Still asserted: no rows and no prizes.
  const nothing = async f => { try { const r = await f(); return r == null || r.length === 0; } catch (e) { return /permission denied/.test(e.message); } };
  ok(t('signed-out visitor: no board, no prizes'), await nothing(() => board(d, null)) && await nothing(() => prizes(d, null)));
  // C joins, then opts out from the new app; C2-style: E leaves through the older app's column write.
  const tC1 = await tap(); await consent(d, people.C, 'named', tC1, 'named#1@c'); const tStale = await tap();
  ok(t('C on the board after joining'), (await who(d, people.A)) === 'ABC');
  ok(t('C opts out: removed at once'), (await consent(d, people.C, 'private', await tap(), 'private#2@c')) === 'left' && (await who(d, people.A)) === 'AB');
  ok(t('opted out: no prizes, no own row'), (await prizes(d, people.C)) === null && !(await board(d, people.C)).some(r => r.me));
  ok(t('opted out: a delayed retry of the old join does not re-enrol'), (await consent(d, people.C, 'named', tC1, 'named#1@c')) === 'not_joined' && (await who(d, people.A)) === 'AB');
  ok(t('opted out: an older choice from a stale phone is refused'), (await consent(d, people.C, 'named', tStale, 'named#1b@c')) === 'stale' && (await who(d, people.A)) === 'AB');
  ok(t('opted out: a score upload does not re-enrol'), (await tryAs(d, people.C, `insert into public.scores (client_id, week, score) values (auth.uid(), '${WK}', 99) on conflict (client_id, week) do update set score = 99`)).rows && (await who(d, people.A)) === 'AB');
  ok(t('the app cannot turn the flag on by itself'), (await tryAs(d, people.C, 'update public.profiles set board_opt_in = true where id = auth.uid()')).rows
    && (await d.query(`select board_opt_in from public.profiles where id = '${people.C}'`)).rows[0].board_opt_in === false && (await who(d, people.A)) === 'AB');
  ok(t('the app cannot write membership rows'), !!(await tryAs(d, people.C, `insert into public.board_members (client_id, coach_id, display, status, joined_at) values (auth.uid(), '${Q}', 'named', 'active', now())`)).error);
  ok(t('the app cannot read other members\' consent rows'), (await as(d, people.C, 'select client_id from public.board_members')).every(r => r.client_id === people.C));
  // E: joined, left with the older app (column write), then rejoined by choice.
  await consent(d, people.E, 'named', await tap(), 'named#1@e');
  await as(d, people.E, 'update public.profiles set board_opt_in = false where id = auth.uid()');
  ok(t('older app leaving (board_opt_in = false) is honoured and recorded'), !(await who(d, people.A)).includes('E')
    && (await d.query(`select count(*)::int n from public.board_members where client_id = '${people.E}' and status = 'withdrawn'`)).rows[0].n === 1);
  ok(t('rejoined by a new choice: back on'), (await consent(d, people.E, 'named', await tap(), 'named#3@e')) === 'joined' && (await who(d, people.A)).includes('E'));
  await consent(d, people.E, 'private', await tap(), 'private#4@e');
  // K: clock and version checks.
  ok(t('a choice dated far in the future is refused'), (await consent(d, people.K, 'named', iso(Date.now() + 3 * 864e5), 'named#1@k')) === 'clock');
  ok(t('consent under older wording is refused'), (await consent(d, people.K, 'named', await tap(), 'named#2@k', 0)) === 'stale_version');
  ok(t('K still private'), !(await who(d, people.A)).includes('K'));
  // F: joined Q, then switched to coach Z.
  const tF = await tap(); await consent(d, people.F, 'named', tF, 'named#1@f');
  ok(t('F on Q\'s board'), (await who(d, people.A)).includes('F'));
  await as(d, people.F, `select public.join_coach('zztest01')`);
  ok(t('switched community: off Q\'s board'), !(await who(d, people.A)).includes('F'));
  // G (Z's member) joins Z's board.
  ok(t('G joins Z\'s board'), (await consent(d, people.G, 'named', await tap(), 'named#1@g')) === 'joined');
  ok(t('switched community: F not on Z\'s board without choosing there'), !(await who(d, people.G)).includes('F') && (await who(d, people.G)) === 'G');
  ok(t('switched community: F\'s old choice cannot join Z (made before the move)'), (await consent(d, people.F, 'named', tF, 'named#1b@f')) === 'stale');
  ok(t('switched community: no Q prizes for F'), (await prizes(d, people.F)) === null);
  ok(t('wrong community: Q\'s members never on Z\'s board and back'), !(await who(d, people.G)).match(/[ABCDE]/) && !(await who(d, people.A)).includes('G'));
  ok(t('wrong community: Z\'s coach sees only G'), (await board(d, Z)).length === 1);
  ok(t('wrong community: a member cannot read another community\'s board rows'), (await as(d, people.G, 'select client_id from public.board_members')).every(r => r.client_id === people.G));
  // Switched account: the same phone signed in as A then as D. Rank comes from the account, not the phone.
  ok(t('switched account: D sees no own rank where A had one'), (await board(d, people.A)).some(r => r.me) && !(await board(d, people.D)).some(r => r.me));
  ok(t('switched account: D cannot leave or join for A'), !!(await tryAs(d, people.D, `select public.board_end('${people.A}', 'withdrawn')`)).error && (await who(d, people.B)).includes('A'));

  // ---- Awards (settlement). October 2026 is over (with its grace). A joined in September (fixture row, owner).
  await d.exec(`update public.board_members set joined_at = '2026-09-20T08:00:00Z' where client_id = '${people.A}' and status = 'active'`);
  const award = (uid, client, place, k, month = '2026-10-01', action = 'confirm') => tryAs(d, uid, 'select * from public.award_set($1, $2::date, $3, $4, $5, $6)', [client, month, place, action, 'Free month', k]);
  // 26 Dec 2026 (audit J18, 20261226_rank_exact.sql): a prize now also needs points in two of the month's weeks, as on
  // the coach screen, so A is given two October weeks first. Changed on purpose; the refusals below are unchanged.
  await d.query(`insert into public.scores (client_id, week, score) values ('${people.A}', '2026-10-05', 50), ('${people.A}', '2026-10-12', 50) on conflict do nothing`);
  ok(t('award: confirmed for a member on the board since before the month'), (await award(Q, people.A, 1, `${L}:LM2026-10:1`)).rows?.[0]?.status === 'confirmed');
  ok(t('award: a delayed retry returns the same award, no duplicate'), (await award(Q, people.A, 1, `${L}:LM2026-10:1`)).rows?.[0]?.status === 'confirmed'
    && (await d.query(`select count(*)::int n from public.rewards where client_id = '${people.A}' and month = '2026-10-01'`)).rows[0].n === 1);
  ok(t('award: a second award for the same member and month is refused'), /already has/.test((await award(Q, people.A, 2, `${L}:LM2026-10:2a`)).error || ''));
  ok(t('award: refused for B, who joined after October closed'), /not on the board/.test((await award(Q, people.B, 2, `${L}:LM2026-10:2`)).error || ''));
  ok(t('award: refused for D (score only, never joined)'), /not on the board/.test((await award(Q, people.D, 2, `${L}:LM2026-10:2d`)).error || ''));
  ok(t('award: refused for C (opted out)'), /not on the board/.test((await award(Q, people.C, 2, `${L}:LM2026-10:2c`)).error || ''));
  ok(t('award: a direct write to rewards for an ineligible member is refused'), !!(await tryAs(d, Q, `insert into public.rewards (client_id, coach_id, month, place, prize) values ($1, $2, '2026-10-01', 3, 'x')`, [people.D, Q])).error);
  ok(t('award: another coach\'s request key never returns this coach\'s row'), !(await award(Z, people.G, 1, `${L}:LM2026-10:1`)).rows);
  ok(t('award: Z cannot award Q\'s member'), /not your member/.test((await award(Z, people.A, 1, `${L}:z1`)).error || ''));
  ok(t('award: the month that is still open is refused'), /not over/.test((await award(Q, people.A, 1, `${L}:LM${MONTH}:1`, `${MONTH}-01`)).error || ''));
  // A leaves after winning: the award stays (audit) and can still be marked given; A keeps seeing their own history.
  await consent(d, people.A, 'private', await tap(), 'private#9@a');
  ok(t('history: a past award stays after the member leaves'), (await d.query(`select status from public.rewards where client_id = '${people.A}' and month = '2026-10-01'`)).rows[0]?.status === 'confirmed');
  const given = await award(Q, people.A, 1, null, '2026-10-01', 'fulfil');
  ok(t('history: settling the existing award still works'), given.rows?.[0]?.status === 'fulfilled', JSON.stringify(given));
  ok(t('history: the member still sees their own award; nobody else does'), (await as(d, people.A, 'select month from public.rewards')).length === 1 && (await as(d, people.B, 'select month from public.rewards')).length === 0);
  ok(t('history: audit rows kept'), (await d.query(`select count(*)::int n from public.award_audit where client_id = '${people.A}'`)).rows[0].n >= 2);
  ok(t('award: no new award for A for a later month after leaving'), /not on the board/.test((await award(Q, people.A, 1, `${L}:LM2026-11:1`, '2026-11-01')).error || ''));
  // Rejoin A for the re-run checks (Part 4) and keep B on.
  await consent(d, people.A, 'named', await tap(), 'named#10@a');
}

async function usage(d) {
  const A = people.A, B = people.B, from = iso(NOW - 2 * 864e5), day0 = from.slice(0, 10), day1 = iso(NOW - 864e5).slice(0, 10);
  const row = (uid, epoch, day, kind, count = 1) => ({ id: `${uid}:${epoch}:${day}:${kind}`, uid, epoch, day, kind, count });
  const put = (uid, r) => tryAs(d, uid, `insert into public.usage_counts (id, client_id, epoch, day, kind, count, v) values ($1, $2, $3, $4::date, $5, $6, 4)
    on conflict (id) do update set count = excluded.count`, [r.id, r.uid, r.epoch, r.day, r.kind, r.count]);
  ok('usage: no row without a sharing period', !!(await put(A, row(A, 'ep1a', day1, 'board_open'))).error);
  ok('usage: open a sharing period', !(await tryAs(d, A, `insert into public.usage_consents (client_id, epoch, from_at) values (auth.uid(), 'ep1a', $1)`, [from])).error);
  ok('usage: a count after consent is stored', !(await put(A, row(A, 'ep1a', day1, 'board_open', 2))).error);
  ok('usage: a retry upserts the same row (no double count)', !(await put(A, row(A, 'ep1a', day1, 'board_open', 2))).error
    && (await as(d, A, 'select count(*)::int n, sum(count)::int c from public.usage_counts')).at(0).c === 2);
  ok('usage: a day before consent is refused', !!(await put(A, row(A, 'ep1a', iso(NOW - 5 * 864e5).slice(0, 10), 'board_open'))).error);
  ok('usage: an id that does not match its content is refused', !!(await put(A, { ...row(A, 'ep1a', day1, 'home_visit'), id: `${A}:ep1a:${day1}:board_open:x` })).error);
  ok('usage: unknown event names refused (no free text)', !!(await put(A, row(A, 'ep1a', day1, 'note: felt dizzy'))).error);
  ok('usage: another account\'s rows cannot be written or read', !!(await put(B, row(A, 'ep1a', day1, 'home_visit'))).error && (await as(d, B, 'select * from public.usage_counts')).length === 0);
  ok('usage: the coach cannot read members\' counts', (await as(d, Q, 'select * from public.usage_counts')).length === 0 && (await as(d, Q, 'select * from public.lifecycle_events')).length === 0);
  ok('usage: anon cannot read', !!(await tryAs(d, null, 'select * from public.usage_counts')).error || (await as(d, null, 'select * from public.usage_counts')).length === 0);
  const life = (uid, kind, at) => tryAs(d, uid, `insert into public.lifecycle_events (id, client_id, kind, at, v) values ($1, auth.uid(), $2, $3::timestamptz, 4) on conflict (id) do update set at = excluded.at`, [`${uid}:m:${kind}`, kind, at]);
  ok('lifecycle: an event after consent is stored, once', !(await life(A, 'first_start', iso(NOW - 864e5))).error && !(await life(A, 'first_start', iso(NOW - 864e5))).error
    && (await as(d, A, 'select count(*)::int n from public.lifecycle_events')).at(0).n === 1);
  ok('lifecycle: an event before consent is refused', !!(await life(A, 'signup', iso(NOW - 5 * 864e5))).error);
  ok('lifecycle: unknown kinds refused', !!(await life(A, 'symptom_logged', iso(NOW - 864e5))).error);
  ok('lifecycle: no free-text, health-value or note columns exist', (await d.query(`select column_name from information_schema.columns where table_name in ('usage_counts', 'lifecycle_events', 'usage_consents')`)).rows.every(r => ['id', 'client_id', 'epoch', 'day', 'kind', 'count', 'v', 'received_at', 'at', 'from_at', 'revoked_at', 'created_at'].includes(r.column_name)));
  ok('usage: the start of a period cannot be moved earlier', (await tryAs(d, A, `update public.usage_consents set from_at = '2020-01-01' where client_id = auth.uid()`)).rows !== undefined
    && (await d.query(`select from_at from public.usage_consents where client_id = '${A}'`)).rows[0].from_at.getTime() === Date.parse(from));
  ok('usage: revoke closes the period', (await as(d, A, 'select public.usage_revoke(null) as n'))[0].n === 1);
  ok('usage: nothing new accepted after revoking', !!(await put(A, row(A, 'ep1a', day1, 'home_visit'))).error && !!(await life(A, 'plan_accepted', iso(NOW - 6e4))).error);
  ok('usage: a second period (re-consent) is separate; earlier rows are not merged into it', !(await tryAs(d, A, `insert into public.usage_consents (client_id, epoch, from_at) values (auth.uid(), 'ep2b', now())`)).error
    && !!(await put(A, row(A, 'ep2b', day0, 'board_open'))).error // two days back: before the new period anywhere
    && (await as(d, A, `select count(*)::int n from public.usage_counts where epoch = 'ep2b'`)).at(0).n === 0);
  await as(d, A, 'select public.delete_my_account()');
  ok('usage: deleting the account removes its rows', (await d.query(`select count(*)::int n from public.usage_counts where client_id = '${A}'`)).rows[0].n === 0
    && (await d.query(`select count(*)::int n from public.board_members where client_id = '${A}'`)).rows[0].n === 0);
}
