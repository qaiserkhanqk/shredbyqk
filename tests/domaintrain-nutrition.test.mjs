// Domain training, nutrition (10 Dec 2026): 1,000 synthetic profiles through the real targets, meal-plan, Ramadan and
// food-log logic (tools/domaintrain/nutrition.mjs). Fails on any kind of violation not listed in KNOWN, on a KNOWN kind
// that grows past its ceiling, and on food-log accuracy under FOODLOG_MIN. Run: node tests/domaintrain-nutrition.test.mjs
import { runNutrition } from '../tools/domaintrain/nutrition.mjs';

// Kinds still seen, each with a ceiling (count in this run) and the reason it is not fixed yet.
const KNOWN = {
  // Days of 1,400 kcal or less split into 5 meals: one roti, one egg and a cup of chai already pass a 140-280 kcal meal.
  'plan.kcal-over-10pct': 12,
  // A narrow diet (no beef / white meat only) with a high protein target: chicken breast is the main that fits, so it leads
  // lunch and dinner on some days and more than half of a week.
  'plan.lunch-dinner-same': 15,
  'plan.week-repeats': 4,
};
const FOODLOG_MIN = 95; // % of tools/domaintrain/foodlog-cases.json read exactly (ids and amounts) and within 20% on kcal

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : `  — ${detail}`}`); if (!ok) fails++; };

const t0 = Date.now();
const out = runNutrition({ n: 1000, planN: 120, weekOf: 20 });
const secs = (Date.now() - t0) / 1000;
console.log(`${out.cases.profiles} profiles, ${out.cases.plans} meal plans, ${out.cases.ramadanCityDays} Ramadan city-days, ${out.cases.foodLog} food-log phrases`);
for (const t of out.types) {
  const cap = KNOWN[t.type];
  check(`${t.type}: ${t.count}${cap != null ? ` (known, ceiling ${cap})` : ''}`, cap != null && t.count <= cap, JSON.stringify(t.examples.slice(0, 2)));
}
for (const k of ['targets.', 'ramadan.', 'plan.allergy', 'plan.meat-', 'plan.egg-', 'plan.not-halal', 'plan.beef-', 'plan.redmeat-'])
  if (!out.types.some(t => t.type.startsWith(k))) console.log(`ok   no ${k}* violations`);
check(`food log: ${out.stats.foodLog.pct}% of ${out.cases.foodLog} phrases read exactly (≥ ${FOODLOG_MIN}%)`, out.stats.foodLog.pct >= FOODLOG_MIN, out.foodLog.fails.slice(0, 5).map(f => `"${f.text}" → ${f.got}`).join('; '));
// About 5 s on an idle machine; the ceiling leaves room for a busy one (several test runs at once).
check(`runs in under 20 s (${secs.toFixed(1)} s)`, secs < 20);
console.log(fails ? `\n${fails} nutrition domain check(s) failed` : '\nall nutrition domain checks passed');
process.exit(fails ? 1 : 0);
