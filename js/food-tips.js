// The day brain's food tips on the Food screen (23 Dec 2026, build 2: nutrition). Pure: no DOM, no storage.
//
// js/brain-hooks.js turns today's brain decision into flags and one-line tips for each screen. Food read only
// `eatEnough`. Iron, protein, vitamin D, B12, suhoor-iftar, portion and fluids were written on Home and nowhere else.
// Here they become short lines for the Food screen: one line each, the brain's own sentence, a way to act on it where
// the app has one (dishes that carry the nutrient, the water card, the Ramadan day), and a "Not today" that hides it
// until tomorrow. Nothing is logged or changed by a tip.
//
// Guards (js/nutrition-conditions.js guardsOf) win over a tip:
//   kidney disease            no protein tip (noProteinBoost), and no fluids tip when a fluid limit applies
//   a fasting plan is unsafe  no suhoor-iftar tip (the Ramadan card already says to plan the fast with the doctor)
//   calorie-free mode         the "portion" tip is left out (it talks about a target) [J]
// A food tip never names a supplement or a dose (supplements policy: food first).
const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

/** The brain setting keys Food owns, in the order shown. nutrient: js/micros.js key; action: a screen jump. */
export const TIPS = Object.freeze([
  { key: 'food.eat-enough', flag: 'eatEnough' },
  { key: 'food.iron', flag: 'ironFoods', nutrient: 'fe', find: 'Dishes with iron' },
  { key: 'food.protein', flag: 'proteinSnack', action: 'protein', find: 'Protein snacks' },
  { key: 'food.vitamin-d', flag: 'vitaminDFoods', nutrient: 'vitD', find: 'Dishes with vitamin D' },
  { key: 'food.b12', flag: 'b12Foods', nutrient: 'b12', find: 'Dishes with B12' },
  { key: 'food.suhoor-iftar', flag: 'suhoorIftar', action: 'ramadan', find: 'Your Ramadan day' },
  { key: 'food.portion', flag: 'portion' },
  { key: 'food.less-sweet', flag: 'lessSweet' },
  { key: 'recovery.fluids', flag: 'fluids', action: 'water', find: 'Water' },
]);
export const MAX_TIPS = 3; // [J] three lines at most, so the screen stays short

/** The keys hidden today: S.food.tipsOff = { day: 'YYYY-MM-DD', keys: [] }. Yesterday's list is forgotten. */
export const dismissedToday = (S, now = Date.now()) => (S?.food?.tipsOff?.day === dayKey(now) ? S.food.tipsOff.keys || [] : []);
export function dismiss(S, key, now = Date.now()) {
  const f = (S.food ||= {}), day = dayKey(now), keys = f.tipsOff?.day === day ? f.tipsOff.keys || [] : [];
  f.tipsOff = { day, keys: [...new Set([...keys, key])] };
  return f.tipsOff;
}
/**
 * The tips to show. hooks: js/brain-today-ui.js hooks() ({ food: {flags}, tips: [{ key, text }] }) or null.
 * guards: js/nutrition-conditions.js guardsOf(S). noCal: calorie-free mode.
 * @returns [{ key, text, nutrient?, action?, find? }]
 */
export function foodTips(hooks, { guards = {}, noCal = false, dismissed = [], ramadan = false } = {}) {
  if (!hooks) return [];
  const text = new Map((hooks.tips || []).map(t => [t.key, t.text])), flags = { ...(hooks.food || {}), ...(hooks.sleep || {}) };
  const out = [];
  for (const t of TIPS) {
    if (!flags[t.flag] && !text.has(t.key)) continue;
    if (!text.get(t.key) || dismissed.includes(t.key)) continue;
    if (t.key === 'food.protein' && guards.noProteinBoost) continue;
    if (t.key === 'recovery.fluids' && guards.fluidLimit) continue;
    if (t.key === 'food.suhoor-iftar' && (guards.noFastingPlan || !ramadan)) continue;
    if (t.key === 'food.portion' && noCal) continue;
    out.push({ key: t.key, text: text.get(t.key).replace(/\.?$/, '.'), ...(t.nutrient ? { nutrient: t.nutrient } : {}), ...(t.action ? { action: t.action } : {}), ...(t.find ? { find: t.find } : {}) });
  }
  return out.slice(0, MAX_TIPS);
}
