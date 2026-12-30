// Daily evidence, wins and Home's score card model (brief §2–§4, 15 Dec 2026). Synthetic data only, frozen clock.
// Run: TZ=Asia/Dubai node tests/wins.test.mjs
import assert from 'node:assert/strict';
import * as E from '../js/evidence.js';
import { dayWins, winsLine, toCelebrate, remember } from '../js/wins.js';
import { homeSummary, standingsText, standing } from '../js/homecard.js';
import { weekOf, legacyMonthOf } from '../js/periods.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// 22 Dec 2026: Tuesday 15 Dec 14:00 on the machine's own clock (was fixed at +04:00). Wins are dated on the phone's
// own day, and every record below is placed relative to NOW, so the scenario is the same member day in any zone.
// Fixed at Dubai time, 14:00 was already Wednesday at UTC+14 and still the small hours of Tuesday in Los Angeles.
const NOW = new Date(2026, 11, 15, 14).getTime(), H = 3600e3, D = 864e5;
const TODAY = '2026-12-15';

// occurrence time
eq(E.occurred(NOW - H, NOW), 'ok', 'past is ok'); eq(E.occurred(NOW + 5 * 60e3, NOW), 'pending', 'a few minutes ahead is pending');
eq(E.occurred(NOW + D, NOW), 'future', 'tomorrow is future'); eq(E.occurred('nonsense', NOW), 'invalid'); eq(E.occurred(NaN, NOW), 'invalid'); eq(E.occurred(0, NOW), 'invalid', 'epoch zero is not a real event');

// calendar keys are date arithmetic, DST-proof
eq(E.addDays('2026-03-28', 2), '2026-03-30', 'across the UK clock change'); eq(E.addDays('2028-02-28', 1), '2028-02-29', 'leap day'); eq(E.mondayOf('2026-12-15'), '2026-12-14');
eq(E.keyOf(Date.UTC(2026, 11, 31, 21), 'Asia/Dubai'), '2027-01-01', 'Dubai is already in January'); eq(E.keyOf(Date.UTC(2026, 11, 31, 21), 'Europe/London'), '2026-12-31');
eq(E.normKey('Tue Dec 15 2026'), '2026-12-15', 'old toDateString keys'); eq(E.normKey('2026-12-15'), '2026-12-15');

// the one step goal: adjusted → profile → 8,000; 0 is valid (not eligible)
eq(E.stepGoal({}).goal, 8000); eq(E.stepGoal({ profile: { stepGoal: 7500 } }).goal, 7500);
eq(E.stepGoal({ profile: { stepGoal: 7500 }, food: { adapt: { stepGoal: 9000 } } }).goal, 9000, 'the approved adjusted target wins');
eq(E.stepGoal({ profile: { stepGoal: 0 } }), { goal: 0, source: 'profile', eligible: false }, 'zero = steps are not one of their goals');
eq(E.stepGoal({ profile: { stepGoal: '' } }).goal, 8000, 'blank is absent, not zero');

// training goal: plan days → programme → profile; low frequency kept; explicit empty plan = none
eq(E.trainGoal({ plan: { days: [1] } }).perWeek, 1, 'one day a week stays one'); eq(E.trainGoal({ plan: { days: [1, 3, 3, 9] } }).perWeek, 2, 'bad and duplicate days dropped');
eq(E.trainGoal({ program: { days: 4 }, profile: { weeklyGoal: 2 } }).perWeek, 4); eq(E.trainGoal({ profile: { weeklyGoal: 0 } }).perWeek, 0); eq(E.trainGoal({ plan: { days: [] } }).perWeek, 0);

// readiness answers are validated one by one: a blank is missing, never 4
const a = E.checkAnswers({ at: NOW - H }, NOW); eq(a.answered, [], 'a timestamp-only check-in answered nothing');
eq(E.checkAnswers({ at: NOW - H, stress: 9, fatigue: '3' }, NOW).answered, ['fatigue'], 'out-of-range dropped, numeric string kept');

// sets
ok(!E.validSet({ at: NOW - H, reps: 10, demo: true }, NOW) && !E.validSet({ at: NOW - H, reps: 0 }, NOW) && !E.validSet({ at: NOW - H, reps: 8, aborted: true }, NOW) && !E.validSet({ at: NOW + D, reps: 8 }, NOW), 'demo, empty, aborted and future sets never count');

// --- day evidence and wins
const base = { profile: { weight: 80 }, plan: { days: [2] }, sessions: [], food: { steps: {} } };
let S = { ...base, sessions: [{ at: NOW - 3 * D, ex: 'squat', reps: 8, kg: 60 }, { at: NOW - 2 * H, ex: 'squat', reps: 8, kg: 65 }] };
let w = dayWins(S, { now: NOW, uid: 'u1' });
eq(w.map(x => x.cat), ['training', 'best'], 'planned Tuesday session + heavier comparable set');
// 17 Dec 2026: an older set with no finish record no longer guesses "completed your planned session" (owner's brief §2).
eq(w[0].title, 'Activity logged'); eq(w[0].why, '1 set logged.'); eq(w[0].id, 'u1:2026-12-15:training', 'stable account-scoped id');
eq(dayWins(S, { now: NOW, uid: 'u1' }).map(x => x.id), w.map(x => x.id), 'deterministic');
// a deleted session retracts the win
eq(dayWins({ ...S, sessions: S.sessions.slice(0, 1) }, { now: NOW }).length, 0, 'evidence gone → win gone');
// two sessions in a day: still one training win
eq(dayWins({ ...S, sessions: [...S.sessions, { at: NOW - H, ex: 'row', reps: 10, kg: 40 }] }, { now: NOW }).filter(x => x.cat === 'training').length, 1, 'two workouts, one win');
// future and demo sets give nothing
eq(dayWins({ ...base, sessions: [{ at: NOW + 3 * H, ex: 'squat', reps: 8 }, { at: NOW - H, ex: 'squat', reps: 8, demo: true }] }, { now: NOW }).length, 0, 'no win for future or demo sets');
// steps: reached the goal; above the goal earns nothing extra; future step days never counted
eq(dayWins({ ...base, food: { steps: { 'Tue Dec 15 2026': 8200 } } }, { now: NOW }).map(x => x.cat), ['activity']);
eq(dayWins({ ...base, food: { steps: { 'Tue Dec 15 2026': 7999 } } }, { now: NOW }).length, 0, 'under goal: no win');
eq(dayWins({ ...base, food: { steps: { 'Tue Dec 15 2026': 500000 } } }, { now: NOW }).length, 0, 'impossible reading dropped');
eq(E.dayEvidence({ ...base, food: { steps: { 'Wed Dec 16 2026': 9000 } } }, '2026-12-16', { now: NOW }).activity.steps, null, 'tomorrow\'s steps are not counted');
eq(dayWins({ ...base, profile: { stepGoal: 0 }, food: { steps: { 'Tue Dec 15 2026': 9000 } } }, { now: NOW }).length, 0, 'steps not a goal: no step win');
// calm: ten sessions, one win
eq(dayWins({ ...base, calm: Array.from({ length: 10 }, (_, i) => ({ at: NOW - i * 60e3 })) }, { now: NOW }).filter(x => x.cat === 'mind').length, 1);
// sleep: shown once on the wake date, only as regularity, only with 3 earlier nights
const nights = [3, 2, 1].map(d => ({ at: NOW - d * D - 6 * H, sleepH: 7 }));
eq(dayWins({ ...base, readiness: [...nights, { at: NOW - 6 * H, sleepH: 7.5 }] }, { now: NOW }).map(x => x.cat), ['sleep']);
eq(dayWins({ ...base, readiness: [...nights, { at: NOW - 6 * H, sleepH: 4 }] }, { now: NOW }).length, 0, 'irregular: no win, and no "bad sleep" either');
eq(dayWins({ ...base, readiness: [...nights] }, { now: NOW }).length, 0, 'no answer today: nothing (missing is not poor)');
// rehab: today's check-in, no bonus for extra
eq(dayWins({ ...base, plan: { days: [] }, rehab: { active: { checkins: [{ at: NOW - H, during: 2 }] } } }, { now: NOW }).map(x => x.cat), ['rehab']);
// return after a break
eq(dayWins({ ...base, sessions: [{ at: NOW - 20 * D, ex: 'squat', reps: 5 }, { at: NOW - H, ex: 'row', reps: 5 }] }, { now: NOW }).map(x => x.cat), ['training', 'return']);
// "Did you train?" yes counts, labelled self-reported
const self = dayWins({ ...base, checkins: [{ at: NOW - H }] }, { now: NOW }); eq(self[0].selfReport, true);

// line, celebration once, never for an old day
eq(winsLine([], { rest: true }).line, 'Rest is part of today\'s plan.'); ok(/^No wins yet today/.test(winsLine([]).line));
eq(winsLine(w).line, '2 wins today · Activity logged'); // 17 Dec 2026: no guessed completion (owner's brief §2)
const c1 = toCelebrate(w, [], { now: NOW }); eq(c1.id, w[0].id); eq(toCelebrate(w, remember([], [c1.id]), { now: NOW }).id, w[1].id, 'each win once');
eq(toCelebrate(dayWins(S, { now: NOW, key: '2026-12-12' }), [], { now: NOW }), null, 'a backfilled past day is never celebrated');
eq(remember(Array.from({ length: 100 }, (_, i) => 'x' + i), ['y']).length, 60, 'bounded');

// --- Home summary
const wk = weekOf(NOW).id, mo = legacyMonthOf(NOW).id;
let sum = homeSummary({ S: {}, scores: { health: { score: null } }, now: NOW });
eq(sum.ring.state, 'starting'); eq(sum.ring.title, 'Building your baseline'); /* wording from the UX & retention brief P0 §2, 16 Dec 2026 */ ok(/How do you feel/.test(sum.ring.start), 'first step is the easiest one');
eq(sum.standings.private, true, 'no coach: private, points only'); eq(standingsText(sum.standings).month, 'Private · points only');
// 16 Dec 2026: a rank shows only after an explicit choice to take part (UX & retention brief, competition integrity 3).
sum = homeSummary({ S: { profile: { compConsent: 'named' }, board: { week: { period: wk, rank: 18, players: 240, at: NOW - H }, month: { period: mo, rank: 24, at: NOW - 8 * H } } }, scores: { health: { score: 82, band: { id: 'good' } }, nutrition: { score: 80 }, workout: { score: 70 }, recovery: { score: null }, activity: { score: 90 } }, week: { score: 68 }, now: NOW, connected: true });
eq(sum.ring.coverage, '3 of 4 areas'); const t = standingsText(sum.standings);
eq(t.week, 'This week 68 pts · #18 of 240'); ok(/^This month #24 \(as of/.test(t.month), 'an old month rank says how old');
eq(standing({ period: 'W2026-12-07', rank: 3, at: NOW }, wk, NOW).rank, null, 'last week\'s rank is never shown as this week\'s');
eq(homeSummary({ S: { prefs: { hideCompetition: true } }, scores: {}, now: NOW }).standings.hidden, true, 'competition can be hidden from Home');
eq(homeSummary({ S: { profile: { boardJoin: true, boardJoinVia: 'existing' }, board: { week: { period: wk, rank: 18, players: 240, at: NOW } } }, scores: {}, week: { score: 68 }, now: NOW, connected: true }).standings.private, true, 'a cached rank without consent stays private');
eq(homeSummary({ S: { sessions: [{ at: NOW + 2 * 60e3, reps: 5 }] }, scores: {}, now: NOW }).ring.pending, 1, 'pending entries are shown as waiting');

// 30 Dec 2026 (app walk, F7): the first workout ever: a second set that beats the first is not "better than your last".
{ const at = NOW, a1 = { at: at - 6e5, ex: 'squat', name: 'Squat', kg: 40, reps: 8, good: 8, manual: true }, b1 = { ...a1, at: at - 3e5, kg: 50 }, old = { ...a1, at: at - 7 * 864e5 }, best = S => dayWins(S, { now: at, tz: 'UTC' }).some(w => w.cat === 'best');
  eq(best({ sessions: [a1, b1] }), false, 'first workout: no "better than last"'); eq(best({ sessions: [old, a1, b1] }), true, 'against an earlier day it still counts'); }
console.log(`wins + evidence + homecard: all pass (${n})`);
