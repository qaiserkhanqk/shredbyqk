// 1 Jan 2027, found in the app: a member with no height (so no calorie target) and two weeks or more of weigh-ins could
// not open Nutrition: js/adapt.js read the target's calories while there was no target. Apple Health brings weigh-ins in
// by itself, so nobody has to type one for this to happen.
import { evaluate } from '../js/adapt.js';
const D = 864e5, now = Date.parse('2027-01-01T12:00:00+04:00'); let pass = 0, fail = 0;
const ok = (n, c, x = '') => { c ? pass++ : fail++; if (!c) console.log('FAIL', n, x); };
for (const goal of ['lose', 'maintain', 'gain']) for (const step of [-0.6, -0.2, 0, 0.2, 0.6]) for (const n of [2, 4, 8, 15]) for (const log of [false, true]) {
  const weights = [...Array(n)].map((_, i) => ({ at: now - (n - 1 - i) * 3 * D, kg: 70 + step * i }));
  const o = { weights, goal, target: null, adapt: {}, avgSteps: 5000, now, ...(log ? { energy: { known: true, kcal: 2200, band: [2050, 2350], sd: 90, intake: 2000, fromLog: 2200, formula: 2150, days: 21, weighIns: n }  } : {}) };
  let r, e; try { r = evaluate(o); } catch (x) { e = x; }
  ok(`${goal} ${step} ${n}${log ? ' logged' : ''}: answers`, r && !e, e?.message);
  ok(`${goal} ${step} ${n}${log ? ' logged' : ''}: no made-up calories`, !/undefined|NaN|null/.test(JSON.stringify([r?.title, r?.message, r?.choices?.map(c => c.label)])), r?.message);
}
console.log(`no-target-weighins: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
