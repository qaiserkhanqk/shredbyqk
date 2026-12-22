// Department check: strength, running and hybrid (launch department audit, 17 Dec 2026;
// docs/launch/department-checks.md). Pins current behaviour only, including one known limit (personal bests do not
// look at technique), which is recorded in the audit as a product decision, not fixed here.
// Run: TZ=Asia/Dubai node tests/dept-training.test.mjs
import * as BE from '../js/bests.js';
import * as H from '../js/hybrid.js';
import * as WL from '../js/worklog.js';
import * as LB from '../js/leaderboard.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };
const T = (d, h = 9) => Date.UTC(2026, 11, d, h - 4); // Dubai local

/* ---------- Personal bests: rep ranges, warm-ups, practice ---------- */
const log = [{ ex: 'squat', at: T(1), kg: 100, reps: 5 }, { ex: 'squat', at: T(3), kg: 100, reps: 5 }];
ok('the first time an exercise is logged is not a best', BE.newBests([], { ex: 'squat', at: T(1), kg: 100, reps: 5 }).length === 0);
ok('a warm-up set is never a best', BE.newBests(log, { ex: 'squat', at: T(5), kg: 140, reps: 3, type: 'W' }).length === 0);
ok('a camera-guided practice set is never a best', BE.newBests(log, { ex: 'squat', at: T(5), kg: 140, reps: 3, guided: true }).length === 0);
ok('the estimated 1-rep max ignores sets above 12 reps', BE.e1rm(60, 15) === 0 && BE.e1rm(60, 12) > 0);
ok('a heavier set is "Heaviest weight"', BE.newBests(log, { ex: 'squat', at: T(5), kg: 105, reps: 3 })[0]?.kind === 'weight');
ok('a different exercise id never sets a best on squat (front squat is its own record)', BE.newBests(log, { ex: 'frontSquat', at: T(5), kg: 140, reps: 3 }).length === 0);
// Known limit (audit finding T1): technique is not considered. A camera set with 1 of 5 reps judged good still counts.
// 18 Dec 2026: finding T1 fixed (brief §5A). A camera set with technique faults no longer sets a personal best; the
// would-be best is reported by BE.withheldBest for a neutral note. Was: 'KNOWN LIMIT ... still shows "Heaviest weight"'.
ok('T1 fixed: a heavier camera set with mostly faulty reps does not show "Heaviest weight"', BE.newBests(log, { ex: 'squat', at: T(5), kg: 110, reps: 5, good: 1, faults: { depth: 4 } }).length === 0 && BE.withheldBest(log, { ex: 'squat', at: T(5), kg: 110, reps: 5, good: 1, faults: { depth: 4 } })?.kind === 'weight');

/* ---------- Hybrid week: recovery conflicts and doubles ---------- */
const week = [{ kind: 'run', type: 'long' }, { kind: 'run', type: 'interval', hard: true }, { kind: 'gym', legs: 'heavy', hard: true, title: 'Legs' }, { kind: 'gym', title: 'Upper' }];
const r = H.solveWeek(week, H.weekPrefs({}));
const dayOf = i => r.place[i], long = dayOf(0), hardRun = dayOf(1), legs = dayOf(2);
ok('a 4-session week is placed', r.ok, r);
ok('heavy legs are never the day before the long run or the hard run', legs + 1 !== long && legs + 1 !== hardRun, r.place);
ok('hard days are never back to back (including across Sunday to Monday)', Math.abs(hardRun - legs) !== 1 && !([hardRun, legs].includes(6) && [hardRun, legs].includes(0)), r.place);
ok('no double session unless the person allows one', new Set(r.place).size === r.place.length, r.place);
const tight = H.solveWeek(week, H.weekPrefs({ activeDays: 3 }));
ok('3 days for 4 sessions with no double allowed: not placed, nothing forced', !tight.ok, tight);
const why = H.explainConflict(week, H.weekPrefs({ activeDays: 3 }));
ok('…and the person is offered choices (add a day, allow a double, drop a session)', why.choices.length >= 2, why.choices.map(c => c.label));
const dbl = H.solveWeek(week, H.weekPrefs({ activeDays: 3, doubles: [2] }));
ok('a double is used only on the day the person allowed', dbl.ok && dbl.place.filter(d => d === 2).length === 2 && dbl.place.filter(d => d !== 2).every((d, i, a) => a.indexOf(d) === i), dbl);
const moved = H.solveWeek(week, H.weekPrefs({ blocked: [r.place[3]], previous: null }));
ok('rescheduling: blocking a day moves the session off it and the rules still hold', moved.ok && !moved.place.includes(r.place[3]), moved);

/* ---------- Two intentional workouts on one day, and interrupted logging ---------- */
// 22 Dec 2026: 06:00, 18:00 and 19:00 on the machine's own clock, L() (were Dubai times). A workout's day and am/pm slot are
// stamped from the phone's own clock (js/worklog.js); 06:00 and 18:00 Dubai are evening and morning in Los Angeles,
// and two different days at UTC+14, so this check failed on those machines.
const L = h => new Date(2026, 11, 10, h).getTime(), am = { start: L(6) }, pm = { start: L(18) };
const sa = WL.workoutStamp(am), sb = WL.workoutStamp(pm);
ok('two workouts on one day get different ids and am/pm slots', sa.workoutId && sb.workoutId && sa.workoutId !== sb.workoutId && sa.workoutSlot === 'am' && sb.workoutSlot === 'pm', [sa, sb]);
const sets = [{ ex: 'bench', at: L(6), reps: 5, kg: 60, workoutId: sa.workoutId }, { ex: 'squat', at: L(18), reps: 5, kg: 80, workoutId: sb.workoutId }];
ok('the evening workout does not show the morning sets as its own', WL.forWorkout(sets, pm, L(19)).every(s => s.workoutId !== sa.workoutId || s.at < WL.workoutSince(pm, L(19))));
// Training points count days, not sessions: a double day is one day, and extra days beyond the plan add nothing.
const S = n => ({ profile: { trainDays: 4 }, sessions: Array.from({ length: n }, (_, i) => ({ ex: 'squat', at: T(14 + i), reps: 5, kg: 60 })) });
const now = T(20, 12);
ok('training points are capped at the plan (4, 6 and 7 days all give 30)', [4, 6, 7].every(n => LB.weekScore(S(n), null, now).parts.train === 30));
const two = S(4); two.sessions.push({ ex: 'bench', at: T(14, 19), reps: 5, kg: 40 });
ok('a second session on the same day is one training day, not two', LB.weekScore(two, null, now).trainDays === 4);
console.log(fail ? `dept-training: ${fail} of ${pass + fail} FAILED` : `dept-training: all ${pass} pass`);
process.exit(fail ? 1 : 0);
