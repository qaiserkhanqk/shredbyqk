// Launch fixes, food team (audit J06; 26 Dec 2026): no score, tip or line works towards a target the app withholds.
// Synthetic people only. Run: node tests/lf-food-scores.test.mjs
import * as N from '../js/nutrition.js';
import { nutritionScore } from '../js/scores.js';
import { weekScore } from '../js/leaderboard.js';
import { weekReport } from '../js/weekly.js';
import { compWeekStart } from '../js/periods.js';
let fail = 0, pass = 0;
const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d).slice(0, 500) : ''}`); ok ? pass++ : fail++; };
const NOW = new Date('2026-12-24T18:00:00+04:00').getTime(), DAY = 864e5; Date.now = () => NOW;
const P = { age: 31, sex: 'female', weightKg: 60, heightCm: 165, trainDays: 4, goal: 'muscle' };
const log = (kcal, protein, days = 5) => Array.from({ length: days }, (_, i) => ({ id: 'd' + i, at: NOW - i * DAY - 3 * 3600e3, meal: 'Lunch', name: 'x', kcal, protein, ref: { t: 'ing', id: 'egg' }, opts: {} }));
const S = (profile, l, prefs) => ({ profile: { ...P, ...profile }, food: { log: l }, sessions: [], prefs });
const T = N.targets(P);
const CAL = /kcal|calorie/i;

const plain = nutritionScore(S({}, log(T.kcal, T.protein)), NOW);
check('control: a usual adult is scored on calories, protein and vegetables', 'calories' in plain.parts && 'protein' in plain.parts && plain.parts.calories > 95, plain);
for (const [name, p] of [['pregnant', { healthFlags: ['pregnant'], pregnant: true }], ['breastfeeding', { breastfeeding: true, healthFlags: ['breastfeeding'] }], ['older single tick', { healthFlags: ['pregnant'] }], ['after a birth', { lifeStageFrom: { cycle: { postpartum: true } } }]]) {
  const t = N.targets({ ...P, ...p }), lo = nutritionScore(S(p, log(900, t.protein || 90)), NOW), hi = nutritionScore(S(p, log(2600, t.protein || 90)), NOW);
  check(`J06 ${name}: calories are tracked only, so they never move the score`, t.trackOnly === true && !('calories' in lo.parts) && lo.score === hi.score, [t.trackOnly, lo.score, hi.score]);
  check(`J06 ${name}: no calorie words in the score or its tip`, !CAL.test(`${lo.why} ${lo.improve || lo.fix || lo.tip || ''}`) && !CAL.test(JSON.stringify(hi)), lo);
  const w = weekScore({ ...S(p, log(900, 20)), plan: { days: [1, 3, 5] } }, NOW), tips = [...(w.tips || []), ...(w.suggestions || [])];
  check(`J06 ${name}: the leaderboard gives no food tip`, !tips.some(x => x.part === 'food'), tips);
  const r = weekReport({ log: log(900, 90), profile: { ...P, ...p }, now: NOW, sessions: [], weights: [] });
  check(`J06 ${name}: the weekly report praises and asks nothing about calories`, !CAL.test(JSON.stringify([r.wins, r.focus])), [r.wins, r.focus]);
}
{ const k = { healthFlags: ['kidney'] }, t = N.targets({ ...P, ...k }), s = nutritionScore(S(k, log(T.kcal, 20)), NOW), w = weekScore({ ...S(k, log(900, 20, 1)), plan: { days: [1, 3, 5] } }, NOW), f = (w.suggestions || w.tips || []).find(x => x.part === 'food');
  check('J06 kidney: protein is out of the score and no line asks for more', !!t.proteinHeld && !('protein' in s.parts) && !/protein/i.test(JSON.stringify([s.why, s.improve, s.fix, s.tip])), s);
  check('J06 kidney: the leaderboard tip names calories only', !!f && /\(calories\)/.test(f.text), f); }
{ const s = nutritionScore(S({}, log(600, 200), { noCal: true, hideCalories: true, nocal: true }), NOW);
  check('J06 numbers hidden by choice: still scored against the plan', 'calories' in s.parts, s.parts); }
{ const w = weekScore({ ...S({}, log(900, 20, 1)), plan: { days: [1, 3, 5] } }, NOW), f = (w.suggestions || w.tips || []).find(x => x.part === 'food');
  check('control: a usual adult still gets the food tip', !!f && /calories and protein/.test(f.text) && compWeekStart(NOW) < NOW, f); }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
