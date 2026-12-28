// The one diet-phase decision (js/diet-phase.js, 26 Dec 2026). Synthetic people. Run: TZ=Asia/Dubai node tests/diet-phase.test.mjs
import * as D from '../js/diet-phase.js';
import * as N from '../js/nutrition.js';
import { goalWeightFor } from '../js/adapt.js';
let fails = 0, n = 0;
const check = (name, ok, d = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' — ' + JSON.stringify(d)}`); if (!ok) fails++; };
const NOW = new Date(2026, 11, 26, 9).getTime(), DAY = 864e5, WK = 7 * DAY;
const P = (o = {}) => ({ age: 32, sex: 'male', heightCm: 178, weightKg: 84, job: 'desk', goal: 'lose', dietGoal: 'lose', pace: 'steady', ...o });
const fine = { wellbeing: { days: 5, sleepH: 7.4, rough: 0 }, strength: { change: 1 }, engagement: { foodDays14: 13 } };
const ask = (p, A, o = {}) => D.phaseNext({ profile: p, adapt: A, weights: [], signals: fine, trendPct: -0.5, target: { kcal: 2000, floor: 1500, tdee: 2600 }, trainDays28: 12, now: NOW, ...o });
const cutting = w => ({ goalSeen: 'lose', dietFrom: NOW - w * WK, cutStart: NOW - w * WK });

check('8 good weeks into a cut: nothing to decide', ask(P(), cutting(8)) === null);
const long = ask(P(), cutting(17)); check('17 weeks: the app says hold', long?.to === 'hold' && long.why === 'long', long);
check('a much heavier member is given longer', ask(P({ weightKg: 118 }), cutting(17)) === null && ask(P({ weightKg: 118 }), cutting(25))?.to === 'hold');
check('diet breaks do not count as weeks of cutting', Math.round(D.dietWeeks({ dietFrom: NOW - 18 * WK, breaks: [{ start: NOW - 9 * WK, end: NOW - 7 * WK }] }, [], NOW)) === 16);
check('at the lowest food, logging well, weight steady: hold, not less food', ask(P(), cutting(9), { trendPct: 0, target: { kcal: 1520, floor: 1500, tdee: 2100 } })?.why === 'floor');
check('the same but barely logging: no verdict', ask(P(), cutting(9), { trendPct: 0, target: { kcal: 1520, floor: 1500, tdee: 2100 }, signals: { engagement: { foodDays14: 4 } } }) === null);
const brk = { due: true, why: 'x', weeks: 1, kcal: 2500, weeksCut: 9, signs: ['short sleep', 'lifts dipping'] };
check('a due break is offered, and a finished cut comes before a break', ask(P(), cutting(9), { breakAdv: brk })?.to === 'break' && ask(P(), cutting(17), { breakAdv: brk })?.to === 'hold');

for (const [name, p, o] of [['rehab', P(), { rehab: true }], ['Ramadan', P(), { ramadan: true }], ['under 18', P({ age: 16 })], ['pregnant', P({ sex: 'female', pregnant: true })], ['underweight', P({ weightKg: 52 })], ['a break running', P({ dietBreak: { start: NOW - DAY, end: NOW + 6 * DAY, kcal: 2500 } })]])
  check(`${name}: no phase change is offered`, ask(p, cutting(20), o || {}) === null);
check('stepping up: no other phase is offered', ask(P(), { ...cutting(20), stepUp: { since: NOW - WK } }) === null);

{ const p = P({ goalPlan: { targetKg: 78, deficit: 400, perWeekKg: 0.4 } }), A = cutting(17), nx = ask(p, A), before = N.targets(p).kcal;
  D.applyPhase({ profile: p, adapt: A, next: nx, choice: 'yes', weights: [{ at: NOW, kg: 82 }], goalKg: 78, burn: 2550, now: NOW });
  const t = N.targets(p, NOW); check('hold: food rises to what they burn', p.dietGoal === 'maintain' && t.kcal > before && Math.abs(t.kcal - 2550) <= 30, [before, t.kcal]);
  check('hold: two thirds of the cut, and it remembers there is more to lose', A.hold.weeks === 11 && A.hold.more === true && !A.cutStart && !A.dietFrom, A);
  check('during the hold nothing is asked', ask(p, A, { trendPct: 0, now: NOW + 5 * WK }) === null);
  const again = ask(p, A, { trendPct: 0.05, now: NOW + 12 * WK }); check('hold done and steady: cut again is offered', again?.to === 'cut', again);
  check('hold done but weight still moving: wait', ask(p, A, { trendPct: 0.4, now: NOW + 12 * WK }) === null);
  check('hold done but no weigh-ins: wait', ask(p, A, { trendPct: null, now: NOW + 12 * WK }) === null);
  check('someone who told us they take a GLP-1 medicine is never offered a new cut', ask({ ...p, meds: 'Ozempic weekly' }, A, { trendPct: 0, now: NOW + 12 * WK }) === null);
  check('older adults and kidney disease are never offered a new cut', ask({ ...p, age: 67 }, A, { trendPct: 0, now: NOW + 12 * WK }) === null && ask({ ...p, healthFlags: ['kidney'] }, A, { trendPct: 0, now: NOW + 12 * WK }) === null);
  D.applyPhase({ profile: p, adapt: A, next: again, choice: 'yes', now: NOW + 12 * WK });
  check('the goal weight they were heading for comes back', goalWeightFor(p) === 78, p);
  check('the new cut starts at the gentlest pace, counted from today', p.dietGoal === 'lose' && p.pace === N.PACES[0].id && D.dietWeeks(A, [], NOW + 12 * WK) < 0.01, [p.pace, A]); }

{ const p = P({ dietGoal: 'maintain' }), A = { goalSeen: 'maintain', hold: { since: NOW - 9 * WK, weeks: 8, from: 'cut', more: false } };
  const b = ask(p, A, { trendPct: 0, whtr: 0.46 }); check('goal reached, held steady, training: build is offered', b?.to === 'build', b);
  check('not without a waist measure', ask(p, A, { trendPct: 0, whtr: null }) === null);
  check('not when hardly training, or tired', ask(p, A, { trendPct: 0, whtr: 0.46, trainDays28: 3 }) === null && ask(p, A, { trendPct: 0, whtr: 0.46, tired: 2 }) === null);
  check('waist at half of height: a cut, never a build', ask(p, A, { trendPct: 0, whtr: 0.53 })?.to === 'cut');
  D.applyPhase({ profile: p, adapt: A, next: b, choice: 'no', now: NOW });
  check('"Stay here" is respected for 8 weeks', ask(p, A, { trendPct: 0, whtr: 0.46, now: NOW + 7 * WK }) === null && ask(p, A, { trendPct: 0, whtr: 0.46, now: NOW + 9 * WK })?.to === 'build');
  D.applyPhase({ profile: p, adapt: A, next: b, choice: 'yes', now: NOW });
  check('build starts slowly', p.dietGoal === 'gain' && p.gainPace === 'slow' && A.buildFrom === NOW && !A.hold);
  check('build: waist at half of height ends it', ask(p, A, { trendPct: 0.3, whtr: 0.505, now: NOW + 5 * WK })?.why === 'waist');
  check('build: 16 weeks and the app says hold', ask(p, A, { trendPct: 0.3, whtr: 0.46, now: NOW + 17 * WK })?.why === 'long-build'); }

check('drifted below their goal while holding: no new cut', ask(P({ dietGoal: 'maintain' }), { goalSeen: 'maintain', hold: { since: NOW - 9 * WK, weeks: 8, from: 'cut', more: true, goalKg: 80 } }, { trendPct: 0, whtr: 0.46, weights: [{ at: NOW, kg: 79 }] })?.to === 'build');
check('someone who chose to stay the same is never asked to change', ask(P({ dietGoal: 'maintain', goal: 'maintain' }), { goalSeen: 'maintain' }, { trendPct: 0, whtr: 0.55 }) === null);

{ const p = P({ dietGoal: 'maintain' }), A = {}; D.note({ profile: p, adapt: A, weights: [{ at: NOW - 30 * WK, kg: 90 }], now: NOW - 3 * WK });
  p.dietGoal = 'lose'; D.note({ profile: p, adapt: A, weights: [{ at: NOW - 30 * WK, kg: 90 }], now: NOW - 2 * WK });
  check('a cut started anywhere in the app is counted from that day, not from old weigh-ins', Math.round(D.dietWeeks(A, [{ at: NOW - 30 * WK, kg: 90 }], NOW)) === 2, A); }
{ const A = { cutStart: NOW - 3 * WK, breaks: [{ start: NOW - 5 * WK, end: NOW - 3 * WK, endedAt: NOW - 3 * WK, weeksCut: 10 }] };
  D.note({ profile: P(), adapt: A, now: NOW }); check('someone already mid-cut keeps the weeks before their last break', Math.round(D.dietWeeks(A, [], NOW)) === 13, D.dietWeeks(A, [], NOW)); }
const lines = [long, ask(P(), cutting(9), { breakAdv: brk })].flatMap(x => [x.title, x.line, x.yes, x.no]);
check('plain words, short lines', lines.every(l => l.length <= 120 && !/accurate|validated|diagnose|treat|cure|unlock|elevate|revolution|game-changer|metabolism/i.test(l)), lines);
check('the ring has a name and a week', D.phaseRing({ profile: P(), adapt: cutting(5), now: NOW })?.week === 6);
console.log(`${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
