// Department check: ranking and rewards, plus the no-leak checks for menstrual health and recovery (launch
// department audit, 17 Dec 2026; docs/launch/department-checks.md). Pins current behaviour only.
// Run: TZ=Asia/Dubai node tests/dept-ranking.test.mjs
import * as LB from '../js/leaderboard.js';
import * as BS from '../js/boardstate.js';
import * as AW from '../js/awards.js';
import * as SS from '../js/scoresync.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };
const T = (d, h = 9) => Date.UTC(2026, 11, d, h - 4);

/* ---------- Ties and near-rank context ---------- */
const r = LB.ranked([{ id: 'a', score: 50 }, { id: 'b', score: 40 }, { id: 'c', score: 40 }, { id: 'd', score: 30 }]);
ok('shared ties: 1, 2, 2, 4', r.map(x => x.rank).join() === '1,2,2,4', r);
ok('sharing a place: the gap is to the next place up, never to the person tied with you', BS.gapText([{ rank: 1, score: 50 }, { rank: 2, score: 40 }, { rank: 2, score: 40, me: true }]) === '10 points behind #1.');
ok('near-rank context is facts only and names where the top 3 starts', BS.gapText([{ rank: 1, score: 80 }, { rank: 2, score: 70 }, { rank: 3, score: 60 }, { rank: 4, score: 55 }, { rank: 5, score: 50, me: true }]) === '5 points behind #4. Top 3 starts at 60 points.');
ok('no row for me: no gap line', BS.gapText([{ rank: 1, score: 80 }]) === null);
/* ---------- Weekly vs monthly ---------- */
ok('1 December 2026 (a Tuesday) belongs to a board month from day one (Thursday rule)', LB.weeksOfMonth('2026-12')[0] === '2026-11-30');
ok('each week is in exactly one month', !LB.weeksOfMonth('2026-11').includes('2026-11-30') && LB.weeksOfMonth('2026-12').includes('2026-11-30'));
const m = LB.monthTotals([{ client_id: 'old', week: '2026-11-30', score: 60 }, { client_id: 'old', week: '2026-12-07', score: 60 }, { client_id: 'new', week: '2026-12-07', score: 60 }], '2026-12', { asOf: '2026-12-07' });
ok('a mid-month joiner is averaged over their own weeks (60 and 60 tie at rank 1)', m.every(x => x.rank === 1 && x.score === 60), m);
/* ---------- Stale and delayed replies ---------- */
const saved = BS.saveStanding({}, 'week', { rank: 3, players: 10, score: 40 }, { period: 'W2026-12-14', uid: 'u1' });
ok('a saved rank is not shown for another account', !BS.usable(saved, { period: 'W2026-12-14', uid: 'u2' }));
ok('a saved rank is not shown for another period', !BS.usable(saved, { period: 'W2026-12-21', uid: 'u1' }));
const g = BS.requestGuard(), t1 = g.take('week'), t2 = g.take('month');
ok('a late reply from an earlier tab request is ignored', !g.current(t1, 'week') && g.current(t2, 'month'));
/* ---------- Awards: eligibility, unique places, human confirmation ---------- */
const P = 'LM2026-11', mem = { optedIn: true, joinedKey: '2026-11-01', activeWeeks: 3 };
const prop = AW.proposeAwards([{ client_id: 'a', score: 70 }, { client_id: 'b', score: 70 }, { client_id: 'c', score: 60 }], { a: mem, b: mem, c: mem }, P);
ok('a tie on a place is left for the coach, and the places below wait', prop.slots[0].state === 'tie' && prop.slots.slice(1).every(s => s.state === 'waiting'), prop.slots);
const priv = AW.proposeAwards([{ client_id: 'x', score: 99 }], { x: { ...mem, optedIn: false } }, P);
ok('a private member is never proposed', priv.slots.length === 0 && /private/.test(priv.skipped[0]?.why), priv);
ok('a coach is never eligible', !AW.eligibility({ ...mem, role: 'coach' }, P).ok);
const confirmed = { state: 'confirmed', place: 1, client_id: 'a' };
ok('one member cannot hold two places in a month', !AW.act({ state: 'review', place: 2, client_id: 'a' }, 'confirm', { role: 'coach', phase: 'review', others: [confirmed] }).ok);
ok('one place cannot have two confirmed winners', !AW.act({ state: 'review', place: 1, client_id: 'c' }, 'confirm', { role: 'coach', phase: 'review', others: [confirmed] }).ok);
ok('nothing is confirmed during the 24-hour grace for late syncs', /late syncs/.test(AW.act({ state: 'review', place: 1, client_id: 'c' }, 'confirm', { role: 'coach', phase: 'grace' }).why));
ok('only the coach can confirm', !AW.act({ state: 'review', place: 1, client_id: 'c' }, 'confirm', { role: 'member', phase: 'review' }).ok);
ok('a repeated request has the same key (no double award)', AW.awardKey('k', P, 1) === AW.awardKey('k', P, 1));
/* ---------- Menstrual and health data never reach the board ---------- */
const base = { profile: { sex: 'female', age: 30, trainDays: 3 }, sessions: [15, 16, 17].map(d => ({ ex: 'squat', at: T(d), reps: 5, kg: 60 })) };
const withCycle = JSON.parse(JSON.stringify(base)); withCycle.cycle = { on: true, periods: [{ start: '2026-12-10' }], log: { '2026-12-15': { flow: 'heavy', symptoms: ['cramps'] } } }; withCycle.profile.pregnant = true;
const now = T(17, 14);
ok('cycle and pregnancy data do not change the weekly score', JSON.stringify(LB.weekScore(base, null, now)) === JSON.stringify(LB.weekScore(withCycle, null, now)));
const row = SS.planUploads(withCycle, { now, uid: 'u1' }).rows[0];
ok('the uploaded board row holds only score fields (no cycle, pregnancy or symptom words)', row && Object.keys(row).sort().join() === 'client_id,evidence_version,parts,rev,rules_version,score,updated_at,week' && !/cycle|period|pregnan|flow|cramp/i.test(JSON.stringify(row)), row);
console.log(fail ? `dept-ranking: ${fail} of ${pass + fail} FAILED` : `dept-ranking: all ${pass} pass`);
process.exit(fail ? 1 : 0);
