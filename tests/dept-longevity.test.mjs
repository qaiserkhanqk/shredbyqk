// Department check: longevity, blood work and metabolic signals (launch department audit, 17 Dec 2026;
// docs/launch/department-checks.md). Pins current behaviour only, including the known gap that a metabolic and
// inflammation result set is applied as many separate changes, not one coordinated preview with clinical approval.
// Run: TZ=Asia/Dubai node tests/dept-longevity.test.mjs
import * as BP from '../js/bloodsplan.js';
import * as B from '../js/bloods.js';
import { LIB } from '../js/library.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };
const NOW = Date.UTC(2026, 11, 17), DAY = 864e5;
const e = (id, si, x = {}) => ({ id, si, unit: B.marker(id).units[0], at: NOW - 3 * DAY, ...x });
const metabolic = () => ({ profile: { sex: 'male', age: 40 }, longevity: { bloods: [e('hba1c', 6.8, { hi: 6.4 }), e('glucose', 7.5, { lo: 3.9, hi: 6.9 }), e('tg', 2.6, { hi: 1.7 }), e('hscrp', 5, { hi: 3 })] } });

const S = metabolic(), card = BP.update(S, NOW);
const kinds = card.added.map(k => k.split(':')[1]);
// KNOWN GAP L1: four related results give 21 separate changes, applied at once, with repeats of the same advice.
ok('KNOWN GAP: HbA1c, glucose, triglycerides and CRP out of range add 21 separate changes in one go', card.added.length === 21, card.added);
ok('KNOWN GAP: the same advice is listed more than once (walk after meals ×3, see your doctor ×4)', kinds.filter(k => k === 'walkAfterMeals').length === 3 && kinds.filter(k => k === 'seeDoctor').length === 4, kinds);
ok('KNOWN GAP: there is no preview or approval step (changes are active as soon as results are saved)', BP.active(S.bloodPlan).length > 0);
// What does NOT stack: the training and food effects are applied once each.
const items = [['squat', 3, 8, 90], ['rdl', 3, 8, 90], ['lunge', 3, 10, 60], ['plank', 3, '30s', 45]];
const days = [0, 1, 2, 3].map(d => BP.forSession(items, S.bloodPlan, LIB, { dayIndex: d, planLen: 4, have: ['bodyweight', 'dumbbell', 'barbell'] }));
ok('three "easy cardio" changes still add at most one cardio item to a session', days.every(r => r.items.filter(it => /^cardio/.test(it[0])).length <= 1), days.map(r => r.items.map(i => i[0])));
ok('a deload check never removes sets from the first two lifts', days.every(r => r.items[0][1] === 3 && r.items[1][1] === 3));
const fb = BP.foodBias(S);
ok('food changes merge into one list with no repeated dish', fb.dishes.length === new Set(fb.dishes).size && fb.avoid.length === new Set(fb.avoid).size, fb);
ok('every change can be undone', (() => { const k = card.added[0]; BP.undo(S, k); return !BP.active(S.bloodPlan).some(c => c.key === k); })());
ok('running the same upload again adds nothing', (BP.update(S, NOW + 1000)?.added.length ?? 0) === 0);
// Results with no lab range, or very old, do not drive the plan.
const noRange = { profile: { sex: 'male', age: 40 }, longevity: { bloods: [e('hba1c', 6.8)] } };
ok('a result with no lab range printed changes nothing', (BP.update(noRange, NOW)?.added.length ?? 0) === 0);
console.log(fail ? `dept-longevity: ${fail} of ${pass + fail} FAILED` : `dept-longevity: all ${pass} pass`);
process.exit(fail ? 1 : 0);
