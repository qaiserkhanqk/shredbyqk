// The run plan reads rehab, sore areas, the check-in, Ramadan and heat (js/run-guard.js). Run: node tests/run-guard.test.mjs
import { runAdjust, RUN_SWAP } from '../js/run-guard.js';
import { activityGate } from '../js/activity-gate.js';
import { weekNo } from '../js/hybrid.js';
let fail = 0, n = 0; const check = (name, ok, extra = '') => { n++; if (!ok) { fail++; console.log('FAIL', name, extra); } };
const HARD = [{ kind: 'run', band: 'interval', type: 'quality', km: 8 }], EASY = [{ kind: 'run', band: 'easy', type: 'easy', km: 5 }], NOW = Date.UTC(2026, 11, 20, 8);
check('nothing to read: nothing said', (r => !r.hold && !r.swap && !r.easy && r.lines.length === 0)(runAdjust({}, HARD)));
const paused = activityGate({ rehab: { active: { paused: { where: 'Session stopped' }, checkins: [] } } }, { now: NOW });
check('paused rehab: no run today, in the gate\'s own words', (r => r.hold && r.lines[0] === paused.text)(runAdjust({ gate: paused }, HARD)));
check('a chosen rest day is not a safety hold', !runAdjust({ gate: { exercise: false, reason: 'rest', text: 'x' } }, HARD).hold);
for (const a of ['knee', 'ankle', 'shin', 'calf', 'hamstring', 'groin', 'hip']) check(`sore ${a}: the run is swapped for low-impact cardio`, (r => r.swap && !r.hold && r.lines[0].includes(RUN_SWAP))(runAdjust({ areas: [a] }, EASY)));
check('a sore shoulder does not change a run', !runAdjust({ areas: ['shoulder', 'wrist', 'neck'] }, EASY).swap);
check('joint replacement: running left out', runAdjust({ guards: { active: ['joint-replacement.low-impact'] } }, EASY).swap);
check('check-in "adjust": hard session offered as easy, not forced', (r => r.easy && r.tone === 'offer' && /could/.test(r.lines[0]))(runAdjust({ level: 'adjust' }, HARD)));
check('check-in "adjust" on an easy day: nothing', runAdjust({ level: 'adjust' }, EASY).lines.length === 0);
// 29 Dec 2026: the day brain's "No hard intervals today" (a doctor flag on a blood result) reached no run plan.
check('no hard intervals today: the hard run is offered easy, without saying why', (r => r.easy && r.lines.length === 1 && /No hard intervals today/.test(r.lines[0]) && !/blood|result|doctor/i.test(r.lines[0]))(runAdjust({ noHardIntervals: true }, HARD)));
check('no hard intervals on an easy day: nothing to say', (r => !r.easy && r.lines.length === 0)(runAdjust({ noHardIntervals: true }, EASY)));
check('no hard intervals with a heart condition: easy is said once', runAdjust({ noHardIntervals: true, guards: { active: ['bp-heart.no-max'] } }, HARD).lines.length === 1);
check('a sore knee still wins: the run is swapped', runAdjust({ noHardIntervals: true, areas: ['knee'] }, HARD).swap);
check('check-in "recover": offer of 20 to 30 easy minutes or rest', /20 to 30 easy minutes, or rest/.test(runAdjust({ level: 'recover' }, EASY).lines.join(' ')));
check('rehab red light: easier, shorter', /easier, shorter/.test(runAdjust({ rehabLight: 'red' }, HARD).lines.join(' ')));
check('Ramadan: hard after iftar; easy near iftar', /after iftar/.test(runAdjust({ ramadan: true }, HARD).lines.join(' ')) && /before iftar/.test(runAdjust({ ramadan: true }, EASY).lines.join(' ')));
check('extreme heat: indoors or before sunrise, skip the hard part', (r => r.easy && /indoors or before sunrise/.test(r.lines.join(' ')))(runAdjust({ heat: 'extreme' }, HARD)));
check('hot: run early or indoors', /early or indoors/.test(runAdjust({ heat: 'hot' }, EASY).lines.join(' ')));
check('pregnancy or blood pressure: easy pace, no all-out efforts', runAdjust({ guards: { active: ['pregnancy.safer'] } }, HARD).easy && runAdjust({ guards: { active: ['bp-heart.no-max'] } }, HARD).easy);
check('insulin: carry sugar', /fast sugar/.test(runAdjust({ guards: { active: ['diabetes.hypo-aware'] } }, EASY).lines.join(' ')));
check('at most three lines', runAdjust({ level: 'recover', heat: 'extreme', ramadan: true, rehabLight: 'red', guards: { active: ['diabetes.hypo-aware'] } }, HARD).lines.length === 3);
check('no line says risk or injury', ['adjust', 'recover'].every(l => !/risk|injur/i.test(runAdjust({ level: l, heat: 'extreme', ramadan: true, rehabLight: 'red' }, HARD).lines.join(' '))));
check('a day with no run: no run lines', runAdjust({ level: 'recover', ramadan: true, heat: 'hot' }, []).lines.length === 0);
check('a sore lower back: the hard run is offered easy, an easy run is left alone', runAdjust({ areas: ['back'] }, HARD).easy && !runAdjust({ areas: ['back'] }, HARD).swap && !runAdjust({ areas: ['back'] }, EASY).lines.length);
check('the day plan is lighter and nobody checked in: the hard run is offered easy', (r => r.easy && !r.hold && r.tone === 'offer' && /could/.test(r.lines[0]) && !/ill|blood|HRV|cycle/i.test(r.lines[0]))(runAdjust({ dayLighter: true }, HARD)));
check('…an easy run is left alone, and the check-in says it once', !runAdjust({ dayLighter: true }, EASY).lines.length && runAdjust({ dayLighter: true, level: 'adjust' }, HARD).lines.length === 1 && runAdjust({ dayLighter: true, noHardIntervals: true }, HARD).lines.length === 1);
/* one week number for Home and the Hybrid screen */
check('hybrid week 1 on the start day, 2 after seven days, 1 with no start', weekNo({ startedAt: NOW }, NOW) === 1 && weekNo({ startedAt: NOW - 7 * 864e5 }, NOW) === 2 && weekNo({ startedAt: NOW - 20 * 864e5 }, NOW) === 3 && weekNo({}, NOW) === 1 && weekNo(null, NOW) === 1);
console.log(fail ? `${fail} of ${n} FAILED` : `run-guard: all ${n} pass`); process.exit(fail ? 1 : 0);
