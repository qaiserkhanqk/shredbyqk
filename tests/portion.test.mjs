// Portion arithmetic (js/portion.js), QK final brief §6, 19 Dec 2026: "one serving × 'A quarter' becomes 0.5".
// Run: node tests/portion.test.mjs
import { applyShare, stepServings, typedServings, scaleGrams, shareFraction, SERVING_MIN } from '../js/portion.js';
import * as N from '../js/nutrition.js';
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + JSON.stringify(detail) : ''}`); if (!ok) fails++; };

// The old rule, kept here only to show the defect it had (js/food.js before 19 Dec 2026).
const oldShare = (servings, f) => Math.max(0.5, Math.round(servings * f * 2) / 2);
check('the old rule doubled a quarter (reproduction)', oldShare(1, 0.25) === 0.5);

// A 400 kcal, 20 g protein serving (the brief's example), as a plain entry.
const serving = { kcal: 400, protein: 20 };
const scaled = (s, sv) => ({ kcal: s.kcal * sv, protein: s.protein * sv });
{ const a = applyShare({ servings: 1 }, '0.25');
  check('one serving × A quarter = 0.25 servings', a.servings === 0.25, a);
  const k = scaled(serving, a.servings);
  check('400 kcal / 20 g protein → 100 kcal / 5 g', k.kcal === 100 && k.protein === 5, k); }
check('one serving × Half = 0.5', applyShare({ servings: 1 }, '0.5').servings === 0.5);
check('one serving × All = 1', applyShare({ servings: 1 }, '1').servings === 1);
check('four katori × A quarter = 1 (not rounded)', applyShare({ servings: 4 }, '0.25').servings === 1);
check('1.5 × A quarter = 0.375 exactly (no half-serving rounding)', applyShare({ servings: 1.5 }, '0.25').servings === 0.375);
check('"One serving" is one serving, whatever the photo read', applyShare({ servings: 4, grams: 900 }, 'one').servings === 1 && applyShare({ servings: 4, grams: 900 }, 'one').grams === undefined);
check('unknown share does nothing', applyShare({ servings: 1 }, '3') === null && applyShare({ servings: 1 }, 'x') === null && shareFraction('2') === null);
// Each fraction applies to the ORIGINAL amount once: Half, then A quarter, is a quarter of the original.
{ const base = { servings: 2 }; let now = applyShare(base, '0.5'); now = applyShare(base, '0.25');
  check('Half then A quarter = a quarter of the original (0.5), not of the half (0.25)', now.servings === 0.5, now);
  now = applyShare(base, '1'); check('then All = the original again (the share undone)', now.servings === 2); }
// Manual grams scale with the same fraction from the original grams.
{ const a = applyShare({ servings: 1, grams: 260 }, '0.25');
  check('typed grams × A quarter: 260 g → 65 g', a.grams === 65 && a.servings === 0.25, a); }

// − and +: half a serving at a time; below ½ the step is to ¼ and stops; − never increases an amount.
check('− from 1 → ½', stepServings(1, -1) === 0.5);
check('− from ½ → ¼', stepServings(0.5, -1) === 0.25);
check('− from ¼ does nothing (was: pushed up to ½)', stepServings(0.25, -1) === null);
check('+ from ¼ → ½', stepServings(0.25, 1) === 0.5);
check('− from ¾ → ½', stepServings(0.75, -1) === 0.5);
check('+ from 20 does nothing', stepServings(20, 1) === null);
check('menu item with base 2: − from 2 → 1, from 1 → ½', stepServings(2, -1, 2) === 1 && stepServings(1, -1, 2) === 0.5);
for (const s of [0.25, 0.375, 0.5, 0.6, 1, 1.37, 3, 19.9]) {
  const d = stepServings(s, -1), u = stepServings(s, 1);
  check(`never − above or + below the amount (${s})`, (d === null || d < s) && (u === null || u > s) && (d === null || d >= SERVING_MIN), { s, d, u });
}
// Repeated edits do not drift: ¼ → + → − returns to ¼; ½ ⇄ 1 ten times returns to ½.
{ let s = 0.25; s = stepServings(s, 1); s = stepServings(s, -1); check('¼ → + → − returns to ¼', s === 0.25, s);
  s = 0.5; for (let i = 0; i < 10; i++) { s = stepServings(s, 1); s = stepServings(s, -1); } check('½ ⇄ 1 ten times returns to ½', s === 0.5, s); }
check('grams follow the servings and return exactly', scaleGrams(scaleGrams(100, 1, 0.25), 0.25, 1) === 100 && scaleGrams(100, 1, 0.25) === 25);

// Through the app's own nutrition model: a quarter katori of karahi is exactly a quarter of one katori, and its label
// says ¼ (fmtN), so the saved entry, the edit sheet and the report show what was eaten.
{ const ref = { t: 'dish', id: 'chicken_karahi' }, one = N.estimate(ref, { servings: 1, style: 'home' }), q = N.estimate(ref, { servings: 0.25, style: 'home' });
  check('nutrition model: ¼ katori = one katori ÷ 4 (kcal and protein)', Math.abs(q.kcal - one.kcal / 4) < 1e-9 && Math.abs(q.protein - one.protein / 4) < 1e-9, { one: one.kcal, q: q.kcal });
  check('label for 0.25: "¼ katori"', /^¼ katori/.test(N.serveLabel(N.DISH.chicken_karahi, 0.25)), N.serveLabel(N.DISH.chicken_karahi, 0.25));
  const two = N.estimate(ref, { servings: 2, style: 'home' });
  check('two portions = twice one portion', Math.abs(two.kcal - 2 * one.kcal) < 1e-9); }

// A typed amount (28 Dec 2026).
for (const [text, unit, want] of [['3', 1, 3], ['1.3', 1, 1.25], ['1,5', 1, 1.5], [' 2 ', 1, 2], ['٢', 1, 2], ['۱٫۵', 1, 1.5], ['.5', 1, 0.5], ['0.1', 1, 0.25], ['99', 1, 20], ['2', 1.5, 3], ['', 1, null], ['0', 1, null], ['-2', 1, null], ['abc', 1, null], ['1e3', 1, null], [null, 1, null]])
  check(`typed ${JSON.stringify(text)} (unit ${unit}) = ${want}`, typedServings(text, unit) === want, typedServings(text, unit));

console.log(`\n${n - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
