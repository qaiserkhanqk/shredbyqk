// What the client's own logs say about their week (QK, 2026-12-05). Pure logic, unit tested in tests/foodweek.test.mjs.
//
//  - Your patterns (Lose It! insights): a weekday that runs over the target again and again, and the meal behind it.
//    The fix it offers is a bigger-meal day (js/foodplus.js bigDayKcal), so the weekly total stays the same.
//  - What your week was made of: the top 3 calorie and protein sources of the last 7 days, as a share of the week,
//    plus at most one desi swap. A swap is only offered when both foods are dish models (real recipe values), and the
//    saving is worked out from those values at the portions the client logged.
// Never good or bad food: a swap is one option, worded as a number, never a rule.
import * as N from './nutrition.js';

const DAY = 864e5;
const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const r10 = v => Math.round(v / 10) * 10;
export const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const byDay = (log, keys) => {
  const by = {};
  for (const e of log || []) { const k = dayKey(e.at); if (keys.has(k)) (by[k] ||= []).push(e); }
  return by;
};
// A day counts as logged when it isn't marked unfinished and holds a real amount of food (same rule as burnEstimate).
const fullDay = (items, target) => {
  const kcal = items.reduce((a, e) => a + (+e.kcal || 0), 0), meals = new Set(items.map(e => e.meal)).size;
  return kcal >= target * 0.45 || (meals >= 2 && kcal >= target * 0.25);
};

/**
 * A weekday that keeps running over. o: { log, targetFor(dayKey) → kcal, incomplete, now, days (default 28) }.
 * Needs the same weekday logged at least twice, over by 150+ each time and 250+ on average.
 * Returns { dow, day, over, meal, mealOver, n } or null.
 */
export function weekPatterns({ log = [], targetFor, incomplete = {}, now = Date.now(), days = 28 } = {}) {
  if (typeof targetFor !== 'function') return null;
  const keys = Array.from({ length: days }, (_, i) => dayKey(now - (days - i) * DAY)); // up to yesterday
  const by = byDay(log, new Set(keys)), rows = [];
  for (const k of keys) {
    const items = by[k], t = +targetFor(k) || 0;
    if (!items || incomplete[k] || !t || !fullDay(items, t)) continue;
    const kcal = items.reduce((a, e) => a + (+e.kcal || 0), 0), meals = {};
    for (const e of items) meals[e.meal || 'Other'] = (meals[e.meal || 'Other'] || 0) + (+e.kcal || 0);
    rows.push({ k, dow: new Date(Date.parse(k + 'T12:00')).getDay(), over: kcal - t, meals });
  }
  let best = null;
  for (let d = 0; d < 7; d++) {
    const on = rows.filter(r => r.dow === d);
    if (on.length < 2 || on.some(r => r.over < 150)) continue;
    const over = on.reduce((a, r) => a + r.over, 0) / on.length;
    if (over < 250 || (best && best.over >= over)) continue;
    // The meal behind it: the one that's bigger on this weekday than on the client's other logged days.
    const rest = rows.filter(r => r.dow !== d), avg = (rs, m) => rs.length ? rs.reduce((a, r) => a + (r.meals[m] || 0), 0) / rs.length : 0;
    const names = [...new Set(on.flatMap(r => Object.keys(r.meals)))];
    const meal = names.map(m => ({ m, extra: avg(on, m) - avg(rest, m) })).sort((a, b) => b.extra - a.extra)[0];
    best = { dow: d, day: DOW[d], over: r10(over), n: on.length, meal: meal && meal.extra >= 100 ? meal.m : null, mealOver: meal && meal.extra >= 100 ? r10(meal.extra) : 0 };
  }
  return best;
}

/** One line for the pattern, in plain words. */
export function patternLine(p) {
  if (!p) return '';
  return `Your ${p.day} logs have come to about ${p.over.toLocaleString('en')} kcal more than your target${p.meal ? `, mostly at ${p.meal.toLowerCase()}` : ''} (${p.n} of the last 4 weeks). A bigger-meal day can plan for it.`;
}

// Like-for-like swaps between dish models. Each pair is the same role in the meal (a bread for a bread, a drink for a drink).
export const SWAPS = Object.freeze([
  ['paratha', 'roti'], ['lachha_paratha', 'roti'], ['kerala_parotta', 'roti'], ['puri', 'roti'],
  ['naan', 'tandoori_roti'], ['roghni_naan', 'tandoori_roti'], ['garlic_naan', 'tandoori_roti'], ['cheese_naan', 'tandoori_roti'],
  ['chai', 'chai_no_sugar'], ['karak_chai', 'chai_no_sugar'], ['sweet_lassi', 'salted_lassi'],
  ['fried_fish', 'grilled_fish'],
]);
// How each swap food reads in a sentence, counted ("parathas", "cups of chai").
const SAY = Object.freeze({ paratha: 'parathas', lachha_paratha: 'lachha parathas', kerala_parotta: 'parottas', puri: 'puris', naan: 'naans',
  roghni_naan: 'roghni naans', garlic_naan: 'garlic naans', cheese_naan: 'cheese naans', chai: 'cups of chai', karak_chai: 'cups of karak chai',
  sweet_lassi: 'glasses of sweet lassi', fried_fish: 'portions of fried fish', roti: 'rotis', tandoori_roti: 'tandoori rotis',
  chai_no_sugar: 'cups of chai without sugar', salted_lassi: 'glasses of salted lassi', grilled_fish: 'portions of grilled fish' });
const keyOf = e => e.ref ? `${e.ref.t}:${e.ref.id}` : `name:${e.name}`;

/**
 * The last 7 days (today included). Returns null with under 3 logged days, else
 * { days, kcal: [{ name, kcal, pct }], protein: [{ name, g, pct }], swap: { from, to, pct, perDay } | null }.
 */
/** fullDays: how many of them were full days (js/fooddays.js), for the words; without it, the days with food. */
export function weekMadeOf({ log = [], now = Date.now(), minSave = 50, fullDays = null } = {}) {
  const keys = new Set(Array.from({ length: 7 }, (_, i) => dayKey(now - i * DAY)));
  const items = (log || []).filter(e => keys.has(dayKey(e.at)) && e.at <= now);
  const days = new Set(items.map(e => dayKey(e.at))).size;
  if (days < 3) return null;
  const groups = {};
  for (const e of items) {
    const g = groups[keyOf(e)] ||= { name: e.ref?.t === 'dish' && N.DISH[e.ref.id] ? N.DISH[e.ref.id].name : e.name, ref: e.ref, kcal: 0, protein: 0, entries: [] };
    g.kcal += +e.kcal || 0; g.protein += +e.protein || 0; g.entries.push(e);
  }
  const all = Object.values(groups), totK = all.reduce((a, g) => a + g.kcal, 0), totP = all.reduce((a, g) => a + g.protein, 0);
  if (!totK) return null;
  const topK = [...all].sort((a, b) => b.kcal - a.kcal).slice(0, 3), topP = [...all].filter(g => g.protein >= 1).sort((a, b) => b.protein - a.protein).slice(0, 3);
  // At most one swap: the biggest calorie source that has one, if it saves a real amount a day.
  let swap = null;
  for (const g of [...all].sort((a, b) => b.kcal - a.kcal).slice(0, 5)) {
    const pair = g.ref?.t === 'dish' ? SWAPS.find(([a]) => a === g.ref.id) : null;
    if (!pair || !N.DISH[pair[0]] || !N.DISH[pair[1]]) continue;
    const save = g.entries.reduce((a, e) => {
      const sv = +e.opts?.servings || 1;
      return a + N.estimate({ t: 'dish', id: pair[0] }, { servings: sv }).kcal - N.estimate({ t: 'dish', id: pair[1] }, { servings: sv }).kcal;
    }, 0) / days;
    if (save >= minSave) { swap = { from: N.DISH[pair[0]].name, to: N.DISH[pair[1]].name, fromId: pair[0], toId: pair[1], pct: Math.round(g.kcal / totK * 100), perDay: r10(save) }; break; }
  }
  return { days: fullDays ?? days, kcal: topK.map(g => ({ name: g.name, kcal: Math.round(g.kcal), pct: Math.round(g.kcal / totK * 100) })),
    protein: totP ? topP.map(g => ({ name: g.name, g: Math.round(g.protein), pct: Math.round(g.protein / totP * 100) })) : [], swap };
}

/** The swap in one sentence: a number, never a rule. */
export function swapLine(s) {
  if (!s) return '';
  const from = SAY[s.fromId] || s.from, to = SAY[s.toId] || s.to;
  return `${from[0].toUpperCase() + from.slice(1)} were ${s.pct}% of your calories. The same number of ${to} in their place would be about ${s.perDay.toLocaleString('en')} kcal less a day.`;
}
