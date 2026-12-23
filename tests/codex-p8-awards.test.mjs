// Codex regression brief, 23 Dec 2026, Phase 8: fair leaderboards and monthly prizes.
// The month's standing is the average of the weekly points. js/leaderboard.js monthTotals rounded it and passed only
// the rounded number on, so js/awards.js proposeAwards (whose published first tie-break is the unrounded score) never
// saw the difference: 70.2 and 70.0 were a "tie on 70" for the coach to settle by hand.
// Production functions only (monthTotals, ranked, proposeAwards, act). Synthetic members; no prize is issued.
// Run: node tests/codex-p8-awards.test.mjs   (TZ=Asia/Dubai and TZ=Asia/Karachi)
import { readFileSync } from 'node:fs';
import * as LB from '../js/leaderboard.js';
import * as AW from '../js/awards.js';

let fails = 0, n = 0;
const ok = (name, pass, detail) => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${!pass && detail !== undefined ? '  — ' + JSON.stringify(detail)?.slice(0, 500) : ''}`); };
// December 2026 has five board weeks (weeks whose Thursday is in December): Mondays 30 Nov, 7, 14, 21 and 28 Dec.
const WEEKS = ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'], MONTH = '2026-12', PERIOD = 'LM2026-12';
const weekly = (id, pts, from = 0) => pts.map((score, i) => ({ client_id: id, week: WEEKS[from + i], score }));
const member = (x = {}) => ({ role: 'client', optedIn: true, joinedKey: '2026-11-01', activeWeeks: 5, ...x });
const totals = rows => LB.monthTotals(rows, MONTH, { asOf: WEEKS[4] });
const by = (rows, id) => rows.find(r => r.client_id === id);

ok('P8-00 the month has the five weeks the fixture needs', LB.weeksOfMonth(MONTH, WEEKS[4]).join() === WEEKS.join(), LB.weeksOfMonth(MONTH, WEEKS[4]));
{ // The brief's fixture.
  const rows = totals([...weekly('A', [70, 70, 70, 70, 70]), ...weekly('B', [71, 70, 70, 70, 70])]);
  const A = by(rows, 'A'), B = by(rows, 'B');
  ok('P8-01 the unrounded monthly average is kept: A 70.0, B 70.2', Math.abs(A.exact - 70) < 1e-9 && Math.abs(B.exact - 70.2) < 1e-9, { A, B });
  ok('P8-02 the points shown stay whole numbers (70 and 70): scoring itself is unchanged', A.score === 70 && B.score === 70 && A.total === 350 && B.total === 351);
  ok('P8-03 ranking: B is first and A second, not joint first', B.rank === 1 && A.rank === 2, { A: A.rank, B: B.rank });
  const members = { A: member(), B: member() };
  const r = AW.proposeAwards(rows, members, PERIOD);
  ok('P8-04 awards: no tie is reported', r.slots.every(s => s.state !== 'tie'), r.slots);
  ok('P8-05 awards: first place is proposed for B (70.2), second for A (70.0)', r.slots[0]?.client_id === 'B' && r.slots[1]?.client_id === 'A', r.slots);
  ok('P8-06 the proposal carries the unrounded score, so the coach sees why B is ahead', Math.abs((r.slots[0]?.exact ?? NaN) - 70.2) < 1e-9 && AW.scoreText?.(r.slots[0]) === '70.2' && AW.scoreText?.(r.slots[1]) === '70', r.slots);
  ok('P8-07 the order does not depend on the order the rows arrive in', AW.proposeAwards([...rows].reverse(), members, PERIOD).slots[0]?.client_id === 'B');
}
{ // A real tie is still the coach's to settle.
  const rows = totals([...weekly('A', [70, 70, 70, 70, 70]), ...weekly('B', [70, 70, 70, 70, 70]), ...weekly('C', [60, 60, 60, 60, 60])]);
  const r = AW.proposeAwards(rows, { A: member(), B: member(), C: member() }, PERIOD);
  ok('P8-08 a true tie (same unrounded score, weeks and plan share) is reported as a tie and the lower places wait', r.slots[0].state === 'tie' && r.slots[0].candidates.slice().sort().join() === 'A,B' && r.slots.slice(1).every(s => s.state === 'waiting'), r.slots);
  ok('P8-09 and the two share a rank on the board', by(rows, 'A').rank === 1 && by(rows, 'B').rank === 1 && by(rows, 'C').rank === 3);
  const noise = totals([...weekly('A', [70.1, 70.2, 70.3, 70, 70]), ...weekly('B', [70.3, 70, 70.2, 70, 70.1])]);
  ok('P8-10 the same points added in another order are a tie (float noise is not a win)', AW.proposeAwards(noise, { A: member(), B: member() }, PERIOD).slots[0].state === 'tie' && by(noise, 'A').rank === by(noise, 'B').rank, noise);
}
{ // Published tie-break order after the unrounded score.
  const rows = totals([...weekly('A', [70, 70, 70, 70, 70]), ...weekly('B', [70, 70, 70, 70, 70])]).map(r => ({ ...r, weeks: r.client_id === 'A' ? 4 : 5 }));
  ok('P8-11 equal unrounded scores: more weeks with a qualifying action comes first', AW.proposeAwards(rows, { A: member(), B: member() }, PERIOD).slots[0]?.client_id === 'B');
}
{ // Duplicate sync, corrected scores, late joining, consent.
  const dup = totals([...weekly('A', [70, 70, 70, 70, 70]), ...weekly('B', [71, 70, 70, 70, 70]), { client_id: 'B', week: WEEKS[0], score: 71 }]);
  ok('P8-12 the same week sent twice counts once', by(dup, 'B').total === 351 && Math.abs(by(dup, 'B').exact - 70.2) < 1e-9, by(dup, 'B'));
  const fixed = totals([...weekly('A', [70, 70, 70, 70, 70]), { client_id: 'A', week: WEEKS[4], score: 60, updated_at: '2026-12-30T10:00:00Z' }]);
  ok('P8-13 a corrected score for a week replaces the earlier one (it is not added to it)', by(fixed, 'A').total === 340 && Math.abs(by(fixed, 'A').exact - 68) < 1e-9, by(fixed, 'A'));
  const late = totals([...weekly('A', [70, 70, 70, 70, 70]), ...weekly('L', [80, 80, 80], 2)]);
  ok('P8-14 a late joiner is averaged over their own weeks (80), as before', by(late, 'L').score === 80 && Math.abs(by(late, 'L').exact - 80) < 1e-9, by(late, 'L'));
  const rows = totals([...weekly('A', [70, 70, 70, 70, 70]), ...weekly('B', [71, 70, 70, 70, 70])]);
  const priv = AW.proposeAwards(rows, { A: member(), B: member({ optedIn: false }) }, PERIOD);
  ok('P8-15 a private account (or withdrawn consent) is never proposed, whatever its score', priv.slots[0]?.client_id === 'A' && priv.skipped.some(s => s.client_id === 'B' && /private/i.test(s.why)), priv);
  const coach = AW.proposeAwards(rows, { A: member(), B: member({ role: 'coach' }) }, PERIOD);
  ok('P8-16 a coach is never proposed', coach.slots[0]?.client_id === 'A');
}
{ // Manual approval and no duplicate fulfilment (unchanged, checked so the fix cannot loosen them).
  const award = { state: 'review', place: 1, client_id: 'B', period: PERIOD };
  ok('P8-17 nothing is confirmed without the coach', AW.act(award, 'confirm', { role: 'client', phase: 'review' }).ok === false);
  ok('P8-18 nothing is confirmed before the month has closed and the grace period has passed', AW.act(award, 'confirm', { role: 'coach', phase: 'grace' }).ok === false && AW.act(award, 'confirm', { role: 'coach', phase: 'open' }).ok === false);
  const done = AW.act(award, 'confirm', { role: 'coach', phase: 'review' });
  ok('P8-19 the coach confirms by hand', done.ok === true && done.award.state === 'confirmed', done);
  ok('P8-20 a second winner for the same place is refused', AW.act({ ...award, client_id: 'A' }, 'confirm', { role: 'coach', phase: 'review', others: [done.award] }).ok === false);
  const given = AW.act(done.award, 'fulfil', { role: 'coach' });
  ok('P8-21 a prize marked given cannot be given again', given.ok === true && AW.act(given.award, 'fulfil', { role: 'coach' }).ok === false);
  ok('P8-22 the same request twice has the same key (a retry is one award)', AW.awardKey('c1', PERIOD, 1) === AW.awardKey('c1', PERIOD, 1));
}
{ // Wiring: the coach's preview shows the proposal's own score text.
  const src = readFileSync(new URL('../js/coach-extra.js', import.meta.url), 'utf8');
  ok('P8-23 the coach preview prints the unrounded score where it decides the place', /scoreText\(s\)/.test(src));
}
console.log(`\ncodex-p8-awards: ${n - fails} PASS, ${fails} FAIL`);
if (fails) process.exit(1);
