// Audit J17 and J18 (26 Dec 2026), the server's side: supabase/migrations/20261226_rank_exact.sql in a disposable
// in-memory Postgres, compared with the coach screen's own functions. Invented accounts; no real project is touched.
// Run: PGLITE_DIR=<folder with @electric-sql/pglite> node tests/lf-coach-rank.pglite.mjs
import { loadPg, freshDb, apply, as, tryAs, su, U } from './lib/club-pg.mjs';
import { notRun } from './lib/need-pg.mjs';
import { monthTotals, weeksOfMonth } from '../js/leaderboard.js';
import { eligibility } from '../js/awards.js';
import { keyOf, mondayOf } from '../js/evidence.js';
const PGlite = await loadPg(); if (!PGlite) notRun('lf-coach-rank.pglite');
let fails = 0, n = 0;
const ok = (name, pass, got) => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${!pass && got !== undefined ? '  — ' + JSON.stringify(got)?.slice(0, 500) : ''}`); };
const UP = 'supabase/migrations/20261226_rank_exact.sql', DOWN = 'supabase/migrations/rollback/20261226_rank_exact_down.sql';
const db = await freshDb(PGlite, f => !f.endsWith('20261226_rank_exact.sql') && !f.endsWith('20270101_app_board.sql') /* 1 Jan 2027: that one needs rank_exact first */);
const MONTH = '2026-10', M1 = '2026-10-01', W = weeksOfMonth(MONTH), END = '2026-11-02'; // Mondays 28 Sep to 26 Oct
const coachD = U(1), coachK = U(2), all = {};
const EARLY = '2026-08-15T12:00:00Z';
await su(db, 'insert into auth.users (id, email) values ($1, $2), ($3, $4)', [coachD, 'c1@test.invalid', coachK, 'c2@test.invalid']);
await su(db, `update public.profiles set role = 'coach', name = 'Coach', invite_code = 'QA' || right(id::text, 6) where id in ($1, $2)`, [coachD, coachK]);
await su(db, `update public.profiles set community_tz = 'Asia/Karachi' where id = $1`, [coachK]);
let no = 10;
async function member(name, pts, { joined = EARLY, coach = coachD, display = 'named', old = null } = {}) {
  const id = U(no++); all[name] = { id, joined, coach, scores: [] };
  await su(db, 'insert into auth.users (id, email) values ($1, $2)', [id, `${name}@test.invalid`]);
  await su(db, 'update public.profiles set coach_id = $1, name = $2 where id = $3', [coach, name, id]);
  if (old) await su(db, `insert into public.board_members (client_id, coach_id, display, status, joined_at, left_at, end_reason) values ($1, $2, 'named', 'withdrawn', $3, $4, 'withdrawn')`, [id, coach, old, joined]);
  await su(db, `insert into public.board_members (client_id, coach_id, display, status, joined_at) values ($1, $2, $3, 'active', $4)`, [id, coach, display, joined]);
  for (const [i, score] of pts.entries()) if (score != null) { await su(db, 'insert into public.scores (client_id, week, score) values ($1, $2, $3)', [id, W[i], score]); all[name].scores.push({ client_id: id, week: W[i], score }); }
}
await member('close-hi', [71, 70, 70, 70, 70]); await member('close-lo', [70, 70, 70, 70, 70]); await member('true-tie', [66, 74, 70, 70, 70]);
await member('third', [100, 0, 0, null, null]); await member('thirds', [null, null, 40, 0, 20]); // averages 20 over 5 weeks and 20 over 3
await member('late', [90, 90, 90, 30, 30], { joined: '2026-10-20T08:00:00Z', display: 'anonymous' }); // only the last two weeks count
await member('j14', [null, null, null, 25, 25], { joined: '2026-10-19T19:59:00Z' }); await member('j13', [null, null, null, 26, 26], { joined: '2026-10-19T20:00:00Z' });
await member('one-week', [null, null, null, null, 95]); await member('zeros', [50, 0, 0, 0, 0]);
await member('rejoined', [80, 80, 80, 80, 10], { joined: '2026-10-26T08:00:00Z', old: EARLY });
await member('k14', [null, null, null, 25, 25], { joined: '2026-10-19T18:59:00Z', coach: coachK }); await member('k13', [null, null, null, 25, 25], { joined: '2026-10-19T19:01:00Z', coach: coachK });
for (const [i, s] of [55, 54, 53, 52].entries()) await member('fill' + i, [s, s, s, s, s]);

const joinKey = m => keyOf(Date.parse(m.joined), m.coach === coachK ? 'Asia/Karachi' : 'Asia/Dubai');
const coachRows = c => monthTotals(Object.values(all).filter(m => m.coach === c).flatMap(m => m.scores.filter(s => s.week >= mondayOf(joinKey(m)))), MONTH);
const board = (uid, page = 0, size = 50) => as(db, uid, `select rank::int, name, score::int, me, players::int, top3_cutoff::int as cut from public.leaderboard_v2('LM2026-10', $1, $2) order by rank, name`, [page, size]);
const sig = rows => rows.map(r => `${r.rank}:${r.score}`).sort().join(' ');
const can = async (uid, name) => (await as(db, uid, 'select public.award_eligible($1, $2, $3::date) as ok', [all[name].id, all[name].coach, M1]))[0].ok;

const before = await board(coachD);
ok('before: 70.2 and 70.0 shared a place (the fault)', before.find(r => r.name === 'close-hi').rank === before.find(r => r.name === 'close-lo').rank, before.slice(0, 4));
await apply(db, [UP]); await apply(db, [UP]); // twice: safe to re-run

const now = await board(coachD), mine = coachRows(coachD);
ok('members and the coach see the same places and points', sig(now) === sig(mine), { server: sig(now), coach: sig(mine) });
const at = name => mine.find(r => r.client_id === all[name].id);
ok('70.2 is ahead of 70.0, both shown as 70', at('close-hi').rank < at('close-lo').rank && now.filter(r => r.score === 70).length === 3);
ok('a true tie still shares its place, and the next place is skipped', at('close-lo').rank === at('true-tie').rank && now.filter(r => r.rank === at('close-lo').rank).length === 2 && !now.some(r => r.rank === at('close-lo').rank + 1), sig(now));
ok('equal averages over different numbers of weeks tie', at('third').rank === at('thirds').rank);
ok('a late joiner is averaged from their own week, and stays anonymous', now.some(r => r.name === 'Anonymous' && r.score === 30) && at('late').score === 30, now);
const viewer = await board(all['close-lo'].id); ok('a member sees the very same places', sig(viewer) === sig(now) && viewer.filter(r => r.me).length === 1);
const older = await as(db, coachD, `select rank::int, score::int from public.leaderboard('2026-10-26', 1)`); ok('the older board call agrees', sig(older) === sig(now));
ok('the top-three cut-off is the points of third place', now[0].cut === Math.min(...now.filter(r => r.rank <= 3).map(r => r.score)), now[0]);
const seen = new Map(); for (let p = 0; p < 7; p++) for (const r of await board(coachD, p, 3)) seen.set(r.name, r);
ok('paging three at a time shows every place, the same as in one go', sig([...seen.values()]) === sig(now), sig([...seen.values()]));
const week = await as(db, coachD, `select rank::int, score::int from public.leaderboard('2026-10-26', 0)`); ok('control: the weekly board ranks whole points as before', week[0].score === 95 && week[0].rank === 1);

const want = { 'close-hi': true, j14: true, j13: false, 'one-week': false, zeros: false, rejoined: false, late: false, k14: true, k13: false };
for (const [name, yes] of Object.entries(want)) {
  const m = all[name], got = await can(m.coach, name), from = mondayOf(joinKey(m));
  const js = eligibility({ role: 'client', optedIn: true, joinedKey: joinKey(m), activeWeeks: m.scores.filter(s => s.score > 0 && s.week >= from).length }, 'LM2026-10');
  ok(`${name}: server ${yes ? 'allows' : 'refuses'} a prize, and the coach screen agrees`, got === yes && js.ok === yes, { server: got, coach: js });
}
ok('the month end is the same date on both sides', (await su(db, `select (max(w) + 7)::text as e from public.board_month_weeks($1::date) w`, [M1]))[0].e === END);
let r = await tryAs(db, coachD, `select status from public.award_set($1, $2::date, 1, 'confirm')`, [all.j13.id, M1]); ok('award_set refuses the late joiner', /not on the board/.test(r.error || ''), r);
r = await tryAs(db, coachD, `insert into public.rewards (client_id, coach_id, month, place, status) values ($1, $2, $3::date, 1, 'confirmed')`, [all['one-week'].id, coachD, M1]); ok('and so does a direct write from the app', !!r.error, r);
r = await tryAs(db, coachD, `select status from public.award_set($1, $2::date, 1, 'confirm')`, [all['close-hi'].id, M1]); ok('control: an eligible member can be confirmed', r.rows?.[0]?.status === 'confirmed', r);
ok('another coach cannot ask about this community', (await as(db, coachK, 'select public.award_eligible($1, $2, $3::date) as ok', [all['close-hi'].id, coachD, M1]))[0].ok === false);
for (const who of [all.late.id, null]) for (const sql of [`select * from public.board_ranked('2026-10-26', 1, '${coachD}')`, `select public.board_tz('${coachD}')`, `select * from public.board_month_weeks('${M1}')`]) ok(`${who ? 'a member' : 'a signed-out visitor'} cannot call ${sql.match(/public\.(\w+)/)[1]}`, /permission denied/.test((await tryAs(db, who, sql)).error || ''));

await apply(db, [DOWN]); ok('rollback: the board is exactly as before', JSON.stringify(await board(coachD)) === JSON.stringify(before) && (await can(coachD, 'j13')) === true);
await apply(db, [DOWN]); await apply(db, [UP]); ok('and it can be applied again', sig(await board(coachD)) === sig(mine));
await db.close();
console.log(`\nlf-coach-rank.pglite: ${n - fails} PASS, ${fails} FAIL`); process.exitCode = fails ? 1 : 0;
