// One made-up member whose food numbers fit together (29 Dec 2026), for js/foodboard.js screens and pictures: eats to a
// 2,350 kcal target in real portions from the app's own food table, burns about 2,830, and so loses about 0.44 kg a week.
// Every figure on every page can be checked against the others. Nobody real.
const path = require('path'), DAY = 864e5;
const BREAKFAST = [[['omelette', 1.5], ['roti', 1.5], ['greek_yogurt', 1]], [['boiled_egg', 3], ['roti', 2], ['greek_yogurt', 1]]];
const LUNCH = [[['chicken_karahi', 1], ['roti', 2]], [['daal_masoor', 1], ['chicken_tikka', 1], ['roti', 1]], [['qeema', 1], ['roti', 2]]];
const SNACK = [[['chana_chaat', 1]], [['dahi', 1]], [['chana_chaat', 1]]];
const DINNER = [[['chicken_tikka', 1.5], ['roti', 1.5]], [['chicken_biryani', 1], ['dahi', 1]], [['chicken_tikka', 1.5], ['daal_masoor', 0.5], ['roti', 1]]];
/** Put the member on a copy of the snapshot `S`. now: ms. */
async function foodMember(S, now) {
  const N = await import(path.resolve(__dirname, '../../js/nutrition.js')), P = S.profile;
  for (const k of ['goalPlan', 'kcalAdjust', 'goalKg', 'goalKgFor', 'ownTargets']) delete P[k];
  Object.assign(P, { dietGoal: 'lose', pace: 'steady', sex: 'male', age: 34, heightCm: 178, weightKg: 88 }); S.prefs = { ...(S.prefs || {}) }; S.scans = [];
  const kcalAt = N.targets(P).kcal, food = (id, servings) => { const e = N.estimate({ t: 'dish', id }, { servings }), d = N.DISH[id], r = (v, f = 10) => Math.round(v * f) / f; return { source: 'search', ref: { t: 'dish', id }, opts: { servings }, name: d.name, label: `${servings} × ${d.unit || 'portion'}`, kcal: Math.round(e.kcal), protein: r(e.protein), carbs: r(e.carbs), fat: r(e.fat), fibre: r(e.fibre), low: e.low, high: e.high }; };
  const part = {}, dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const log = [], add = (d, h, meal, items) => { const at = new Date(now - d * DAY).setHours(h, 0, 0, 0); if (at <= now) items.forEach((x, i) => log.push({ id: `fm${d}-${h}-${i}`, at: at + i, meal, ...x })); };
  for (let d = 56; d >= 0; d--) {
    const day = [[8, 'Breakfast', BREAKFAST[d % 2]], [13, 'Lunch', LUNCH[d % 3]], [17, 'Snack', SNACK[d % 3]], [20, 'Dinner', DINNER[(d + 1) % 3]]].map(([h, m, xs]) => [h, m, xs.map(([id, s]) => food(id, s))]);
    if (d === 0) { add(d, 8, ...day[0].slice(1)); add(d, 13, ...day[1].slice(1)); continue; } // today: breakfast and lunch so far
    if (d === 4 || d === 19) { add(d, 8, ...day[0].slice(1)); part[dayKey(now - d * DAY)] = true; continue; } // two days marked "I didn't log everything"
    // One roti more or less at dinner brings each day near the target, as a person following it would eat.
    const sum = day.flatMap(x => x[2]).reduce((a, x) => a + x.kcal, 0), want = kcalAt + [60, -90, 30][d % 3], extra = Math.round((want - sum) / 98) / 2;
    if (extra > 0) day[3][2].push(food('roti', extra)); let over = -extra; for (const x of day) x[2].forEach((it, i) => { const cut = it.ref.id === 'roti' ? Math.min(over, it.opts.servings - 0.5) : 0; if (cut > 0) { x[2][i] = food('roti', it.opts.servings - cut); over -= cut; } });
    day.forEach(x => add(d, ...x));
  }
  S.food.log = log; S.food.incomplete = part; S.food.weights = Array.from({ length: 24 }, (_, i) => ({ at: now - (56 - i * 2.4) * DAY, kg: +(88 + (56 - i * 2.4) / 7 * 0.44 + [0.15, -0.1, 0.05, -0.15, 0.05][i % 5]).toFixed(1) }));
  S.food.adapt = { goalSeen: 'lose', dietFrom: now - 56 * DAY, cutStart: now - 56 * DAY, lastAt: now - 2 * DAY };
  return S;
}
module.exports = { foodMember };
