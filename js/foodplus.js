// Nutrition additions from the MyFitnessPal / MacroFactor comparison (QK, 2026-12-05;
// docs/research/nutrition-compare-2026-12-05.md). Pure logic, no DOM, unit tested in tests/foodplus.test.mjs.
//
//  - Diet style: balanced (default), more protein, lower carb, lower fat. Protein never drops; fat stays 20–40%.
//  - Training-day calories: a bit more on training days, a bit less on rest days, the same weekly total.
//  - Big-meal budget: a shaadi or dawat gets extra calories; the days before give a little each. Protein stays.
//  - Burn: calories eaten minus what the weight trend says was stored (MacroFactor's "expenditure" idea).
//  - Trend weight for any day, the logging streak, Quick Add, My recipes, label foods, nutrient foods, grocery list.
import { eatenEntries } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11)
import * as N from './nutrition.js';

const DAY = 864e5;
export const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const r10 = v => Math.round(v / 10) * 10;
const r1 = v => Math.round(v * 10) / 10;

/* ---------- Diet style (defined in nutrition.js, which targets() uses) ---------- */
export { DIET_STYLES, dietStyle, splitMacros } from './nutrition.js';
import { splitMacros } from './nutrition.js';

/* ---------- One day's target: training days and big meals ---------- */
export const TRAIN_DAY_SHARE = 0.1; // about 10% more on a training day (MacroFactor and Carbon offer the same idea)
/**
 * Calories for one day when training days get more. Weekly total stays the same; rest days never go under the floor.
 * n: training days a week (from the plan). Returns the day's kcal.
 */
export function trainingDayKcal(kcal, { trainDay, n, floor = 0, on = true } = {}) {
  if (!on || !(n > 0 && n < 7)) return kcal;
  // Neither day moves more than 10%: rest days give what training days get, and never go under the floor.
  const cap = kcal * TRAIN_DAY_SHARE, minus = Math.max(0, Math.min(cap, cap * n / (7 - n), kcal - floor)), plus = minus * (7 - n) / n;
  return r10(trainDay ? kcal + plus : kcal - minus);
}
/* ---------- Bigger-meal days (QK, 2026-12-05): MacroFactor's calorie shifting ---------- */
// The client picks up to 2 weekdays (Friday lunch, Sunday family meal) that get more. The other days each give a
// little, so the weekly total stays the same. No other day gives more than 12% or goes under the floor.
export const BIG_DAY_MAX = 2;
export const BIG_DAY_EXTRAS = [200, 300, 500];
export function bigDayKcal(kcal, { dow, days = [], extra = 300, floor = 0 } = {}) {
  const ds = [...new Set((days || []).map(Number).filter(d => d >= 0 && d <= 6))].slice(0, BIG_DAY_MAX), m = ds.length;
  if (!m || dow == null) return kcal;
  const give = Math.max(0, Math.min(kcal * EVENT_GIVE, kcal - floor, (+extra || 300) * m / (7 - m))), plus = give * (7 - m) / m;
  return r10(ds.includes(+dow) ? kcal + plus : kcal - give);
}
export const EVENT_MAX = 1000;  // extra calories for one event, at most
export const EVENT_DAYS = 5;    // the days before that share the cost
export const EVENT_GIVE = 0.12; // no day gives more than 12% of its target
/** Normalise a planned event: { day: 'YYYY-MM-DD', extra, label }. */
// `from` is the day it was planned: the days after that and before the event give a little (planning never changes the day you plan it).
export const makeEvent = (day, extra, label = 'Big meal', from = dayKey(Date.now())) => ({ day, extra: Math.max(100, Math.min(EVENT_MAX, Math.round(+extra / 50) * 50 || 500)), label: String(label || 'Big meal').slice(0, 40), from });
/**
 * The calorie change for day `k` from planned events: + on the event day, − on the days before it (after the day it
 * was planned; past events are ignored). kcal and floor: the normal day's target and the safety floor.
 * Returns { delta, events: [{ e, role: 'event'|'save' }] }.
 */
export function eventDelta(events = [], k, { kcal, floor = 0, today = dayKey(Date.now()) } = {}) {
  let delta = 0; const hits = [];
  const give = Math.max(0, Math.min(kcal * EVENT_GIVE, kcal - floor));
  for (const e of events) {
    if (!e?.day || e.day < today || !(+e.extra > 0)) continue;
    if (e.day === k) { delta += +e.extra; hits.push({ e, role: 'event' }); continue; }
    const saveDays = saveDaysFor(e, today);
    if (saveDays.includes(k) && saveDays.length) { delta -= Math.min(give, e.extra / saveDays.length); hits.push({ e, role: 'save' }); }
  }
  return { delta: Math.round(delta / 10) * 10, events: hits };
}
/** The days that give a little for an event: up to 5 days before it, after the day it was planned. */
export function saveDaysFor(e, today = dayKey(Date.now())) {
  const out = [], ev = Date.parse(e.day + 'T12:00'), start = e.from || today;
  for (let i = 1; i <= EVENT_DAYS; i++) { const k = dayKey(ev - i * DAY); if (k > start) out.push(k); }
  return out.reverse();
}
/** How much of an event the days before can cover (the rest is simply extra that week, which the check-in absorbs). */
export function eventCover(e, { kcal, floor = 0, today = dayKey(Date.now()) } = {}) {
  const days = saveDaysFor(e, today).length, give = Math.max(0, Math.min(kcal * EVENT_GIVE, kcal - floor));
  const covered = Math.round(Math.min(e.extra, give * days) / 10) * 10;
  return { days, covered, perDay: days ? Math.round(Math.min(give, e.extra / days) / 10) * 10 : 0, uncovered: Math.max(0, e.extra - covered) };
}
/**
 * The day's targets: base targets (from N.targets) with training-day calories and planned events applied.
 * Protein never changes; fat keeps its share of calories; carbs take the rest.
 * o: { trainDay, n, trainShift (bool), events, k (day key), today, style, noBoost }
 */
export function dayTargets(t, o = {}) {
  if (!t) return null;
  const k = o.k || dayKey(Date.now()), floor = t.floor || 0;
  if (t.onBreak || t.held) return { ...t, day: { kcal: t.kcal, train: 0, big: 0, event: 0, events: [] } };
  const trained = trainingDayKcal(t.kcal, { trainDay: o.trainDay, n: o.n, floor, on: !!o.trainShift });
  const dow = new Date(Date.parse(k + 'T12:00')).getDay();
  const big = bigDayKcal(trained, { dow, days: o.bigDays, extra: o.bigExtra, floor });
  const ev = eventDelta(o.events || [], k, { kcal: big, floor, today: o.today || dayKey(Date.now()) });
  const kcal = Math.max(floor, r10(big + ev.delta));
  // 25 Dec 2026: the protein target is withheld (kidney: js/nutrition-targets.js renalHold), so no carbohydrate is worked out from it.
  if (t.proteinHeld) return { ...t, kcal, fat: t.kcal > 0 ? Math.round(t.fat * kcal / t.kcal) : t.fat, carbs: null, day: { kcal, base: t.kcal, train: trained - t.kcal, big: big - trained, event: kcal - big, events: ev.events } };
  const m = splitMacros(kcal, t.protein, o.style || 'balanced', { noBoost: true }); // protein already styled in targets()
  return { ...t, kcal, fat: m.fat, carbs: m.carbs, day: { kcal, base: t.kcal, train: trained - t.kcal, big: big - trained, event: kcal - big, events: ev.events } };
}

/* ---------- Burn (expenditure) ---------- */
/**
 * Average daily burn over the last `days`: average intake on fully logged days, minus the energy the weight trend says
 * was stored (7,700 kcal per kg; the same rule as the weekly report). Needs 7+ full days and 10+ days of weigh-ins.
 * Returns { kcal, days, intake, perWeek } or null.
 */
export function burnEstimate({ log = [], weights = [], incomplete = {}, target = 2000, now = Date.now(), days = 21, trend } = {}) {
  const keys = Array.from({ length: days }, (_, i) => dayKey(now - (days - i) * DAY)); // up to yesterday: today isn't finished
  const by = {}; for (const e of eatenEntries(log, now)) { const k = dayKey(e.at); if (keys.includes(k)) (by[k] ||= []).push(e); }
  const full = keys.filter(k => !incomplete[k] && by[k] && by[k].every(e => e.kcal != null)).map(k => ({ kcal: by[k].reduce((a, e) => a + e.kcal, 0), meals: new Set(by[k].map(e => e.meal)).size }))
    .filter(d => d.kcal >= target * 0.45 || (d.meals >= 2 && d.kcal >= target * 0.25));
  if (full.length < 7 || !trend || trend.spanDays < 10) return null;
  const intake = full.reduce((a, d) => a + d.kcal, 0) / full.length;
  return { kcal: r10(intake - trend.perWeek * 7700 / 7), days: full.length, intake: r10(intake), perWeek: r1(trend.perWeek) };
}
/** "Up 60 since last week" from the burn history kept at each check-in. */
export function burnChange(history = [], kcal) {
  const prev = history.filter(h => h.burn).slice(-1)[0];
  return prev ? Math.round((kcal - prev.burn) / 10) * 10 : null;
}

/* ---------- Trend weight and streak ---------- */
/** The 7-day average weight on the day of `at` (same smoothing as the weight chart), or null. */
export function trendAt(weights = [], at = Date.now()) {
  const near = weights.filter(w => w.at <= at && w.at > at - 7 * DAY && w.kg > 0);
  return near.length >= 2 ? r1(near.reduce((a, w) => a + w.kg, 0) / near.length) : null;
}
/** Days in a row with anything logged, ending today (or yesterday, so the morning doesn't break it). Counts logging, not "on target". */
export function logStreak(log = [], now = Date.now()) {
  const days = new Set(log.map(e => dayKey(e.at)));
  let d = days.has(dayKey(now)) ? 0 : 1, n = 0;
  while (days.has(dayKey(now - (d + n) * DAY))) n++;
  return n;
}

/* ---------- Your own foods: Quick Add, label foods, recipes ---------- */
// All three become products (the same shape as barcode foods, js/barcode.js), so the log, search, edits and weekly
// report treat them like any packaged food. Values for one serving are stored as per100 with servingG 100.
const id = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const clampN = (v, max) => Math.max(0, Math.min(max, +v || 0));
/** Quick Add: just calories, or calories plus protein, carbs and fat. Returns a product. */
export function quickProduct({ kcal, protein, carbs, fat, name } = {}) {
  const k = clampN(kcal, 5000);
  if (k < 1) return null;
  let p = clampN(protein, 400), c = clampN(carbs, 800), f = clampN(fat, 400);
  const fromMacros = p * 4 + c * 4 + f * 9;
  if (!fromMacros) { c = k * 0.5 / 4; f = k * 0.3 / 9; p = k * 0.2 / 4; } // only calories typed: a typical split, flagged
  return { code: id('q'), kind: 'quick', name: String(name || '').trim().slice(0, 60) || `Quick add · ${Math.round(k)} kcal`, source: 'Quick add (entered by you)',
    per100: { kcal: k, protein: r1(p), carbs: r1(c), fat: r1(f), fibre: 0 }, servingG: 100, servingLabel: '1 serving', guessedMacros: !fromMacros };
}
/**
 * A packaged food from its nutrition label: values per 100 g (or per serving with its grams).
 * { name, per: '100g'|'serving', servingG, kcal, protein, carbs, fat, fibre, sugar, salt } → product or { error }.
 */
export function labelProduct(v = {}) {
  const kcal = +v.kcal, sg = +v.servingG || null;
  if (!(kcal > 0)) return { error: 'Calories are missing.' };
  if (v.per === 'serving' && !(sg > 0)) return { error: 'Add the serving size in grams.' };
  const m = v.per === 'serving' ? 100 / sg : 1, per100 = Object.fromEntries(['kcal', 'protein', 'carbs', 'fat', 'fibre', 'sugar', 'salt'].map(k => [k, v[k] == null || v[k] === '' ? (k === 'sugar' || k === 'salt' ? null : 0) : r1(+v[k] * m)]));
  if (per100.kcal > 950) return { error: 'That is more calories than 100 g of any food can have. Check the numbers.' };
  // Label maths: protein and carbs 4, fat 9 per gram. More than 25% off means a misread (or kJ typed as kcal).
  const est = per100.protein * 4 + per100.carbs * 4 + per100.fat * 9;
  const warn = est > 20 && Math.abs(est - per100.kcal) / per100.kcal > 0.25 ? 'The calories and the protein, carbs and fat don\'t add up. Please check them against the label.' : null;
  return { code: id('l'), kind: 'label', name: String(v.name || '').trim().slice(0, 60) || 'My packaged food', source: 'the label (entered by you)', per100, servingG: sg, servingLabel: sg ? `${sg} g` : null, warn };
}
/**
 * My recipe: the whole pot, then how many plates it makes. items: log-style entries ({ name, kcal, protein, carbs, fat, fibre }).
 * Returns a product whose one serving is one plate, or a DRAFT when something that decides the total is not known.
 *
 * 25 Dec 2026 (Brief 01 section 2D). Before this, an ingredient with no calories counted as 0, and a recipe with no
 * plate count was treated as one plate. Now:
 *  - a number that is really 0 (water: 0 kcal) is used; a value that is absent, blank or not a number is MISSING;
 *  - missing calories, protein, carbs or fat on an ingredient, a missing ingredient amount, an unanswered oil question
 *    and a missing plate count each keep the recipe as a draft with the reason, and no per-plate total is produced;
 *  - one plate is only assumed when the caller says so explicitly (servings: 1 typed by the person, or singleServing: true);
 *  - fibre is the one value allowed to be unknown: the recipe is still final and `unknown: ['fibre']` records that the
 *    fibre figure covers only the ingredients that have one.
 * oil: undefined = not asked (recipes saved before this date keep working), 'listed' = it is one of the ingredients,
 *      'none' = the cook said none was used, 'unknown' = used but the amount is not known yet (draft).
 */
export const isKnown = v => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(+v);
const OIL_ITEM = /\b(oil|ghee|butter|makhan|banaspati|dalda|tel)\b/i;
export const RECIPE_REASON_TEXT = Object.freeze({
  yield: 'How many plates the pot makes is not filled in.',
  amount: 'The amount of an ingredient is missing',
  nutrient: 'The food values of an ingredient are not known',
  oil: 'The oil or ghee in the pot is not filled in.',
});
/** What stops a recipe total from being final: [{ code: 'yield'|'amount'|'nutrient'|'oil', item?, text }]. Empty = complete. */
export function recipeGaps({ items = [], servings, singleServing = false, oil } = {}) {
  const gaps = [], nm = e => String(e?.name || 'an ingredient');
  if (!(singleServing === true) && !(isKnown(servings) && +servings >= 1)) gaps.push({ code: 'yield', text: RECIPE_REASON_TEXT.yield });
  items.forEach((e, i) => {
    const isOil = e?.role === 'oil' || (e?.role == null && OIL_ITEM.test(String(e?.ref?.id || '') + ' ' + String(e?.name || '')));
    const amountMissing = e?.amountKnown === false || (e?.ref && e.opts && !(isKnown(e.opts.grams) && +e.opts.grams > 0) && !(isKnown(e.opts.servings) && +e.opts.servings > 0));
    const valuesMissing = ['kcal', 'protein', 'carbs', 'fat'].some(k => !isKnown(e?.[k]));
    if (isOil && (amountMissing || valuesMissing)) gaps.push({ code: 'oil', item: i, text: `The amount of ${nm(e).toLowerCase()} is not filled in.` });
    else if (amountMissing) gaps.push({ code: 'amount', item: i, text: `${RECIPE_REASON_TEXT.amount}: ${nm(e)}.` });
    else if (valuesMissing) gaps.push({ code: 'nutrient', item: i, text: `${RECIPE_REASON_TEXT.nutrient}: ${nm(e)}.` });
  });
  if (oil === 'unknown' && !gaps.some(g => g.code === 'oil')) gaps.push({ code: 'oil', text: RECIPE_REASON_TEXT.oil });
  return gaps;
}
export function recipeProduct({ name, items = [], servings, parts = null, singleServing = false, oil } = {}) {
  if (!items.length) return { error: 'Add at least one ingredient.' };
  const gaps = recipeGaps({ items, servings, singleServing, oil });
  const n = singleServing === true && !isKnown(servings) ? 1 : isKnown(servings) && +servings >= 1 ? Math.max(1, Math.min(40, Math.round(+servings))) : null;
  const title = String(name || '').trim().slice(0, 60) || 'My recipe';
  const partsOut = parts || items.map(e => ({ ref: e.ref, opts: e.opts, name: e.name, label: e.label, ...(e.role ? { role: e.role } : {}) }));
  if (gaps.length) return { draft: true, code: id('rd'), kind: 'recipe', name: title, servings: n, per100: null, total: null, reasons: gaps, reason: gaps[0].text,
    oil: oil ?? null, ...(singleServing === true ? { singleServing: true } : {}), parts: partsOut, items: items.map(e => ({ ...e })) };
  const tot = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }; let fibreGap = false;
  for (const e of items) { for (const k of ['kcal', 'protein', 'carbs', 'fat']) tot[k] += +e[k]; if (isKnown(e.fibre)) tot.fibre += +e.fibre; else fibreGap = true; }
  return { code: id('r'), kind: 'recipe', name: title, source: `your recipe (${n} plate${n > 1 ? 's' : ''})`,
    per100: Object.fromEntries(Object.entries(tot).map(([k, v]) => [k, r1(v / n)])), servingG: 100, servingLabel: '1 plate', servings: n, parts: partsOut,
    ...(oil ? { oil } : {}), ...(singleServing === true ? { singleServing: true } : {}), ...(fibreGap ? { unknown: ['fibre'] } : {}) };
}
/** Your own foods that match a search (every word in the name). */
export function findCustom(list = [], q = '') {
  const words = String(q).toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return list.filter(p => words.every(w => p.name.toLowerCase().includes(w)));
}

/* ---------- Favourites and recent ---------- */
export const refKey = ref => `${ref.t}:${ref.id}`;
/** Recent foods: the last distinct foods logged, newest first, with the last portion used. */
export function recentFoods(log = [], max = 8) {
  const seen = new Set(), out = [];
  for (const e of [...log].sort((a, b) => b.at - a.at)) {
    if (!e.ref) continue;
    const k = refKey(e.ref) + '|' + e.name; if (seen.has(k)) continue;
    seen.add(k); out.push({ ref: e.ref, opts: e.opts, name: e.name, label: e.label, kcal: e.kcal, official: e.official });
    if (out.length >= max) break;
  }
  return out;
}
export function toggleFav(favs = [], f) {
  const k = refKey(f.ref) + '|' + f.name, i = favs.findIndex(x => refKey(x.ref) + '|' + x.name === k);
  if (i >= 0) return favs.filter((_, j) => j !== i);
  return [{ ref: f.ref, opts: f.opts, name: f.name, label: f.label, kcal: f.kcal, official: f.official }, ...favs].slice(0, 40);
}
export const isFav = (favs = [], ref, name) => favs.some(x => refKey(x.ref) === refKey(ref) && x.name === name);

/* ---------- Foods high in a nutrient (Cronometer's "Oracle", for desi kitchens) ---------- */
// Values per typical portion, rounded from USDA FoodData Central (SR Legacy); daily amounts from the NIH Office of
// Dietary Supplements (adults 19–50). Only nutrients and foods with solid data are listed. `q` is what search uses.
export const NUTRIENTS = Object.freeze({
  iron: { label: 'Iron', unit: 'mg', daily: { male: 8, female: 18 }, note: 'Lemon on top helps you absorb it; have chai an hour away from meals.', foods: [
    { name: 'Kaleji (chicken liver), 100 g cooked', q: 'kaleji', v: 11.6 },
    { name: 'Daal masoor, 1 katori (150 g cooked)', q: 'daal masoor', v: 5 },
    { name: 'Palak, 1 katori (150 g cooked)', q: 'palak', v: 5.4 },
    { name: 'Cholay, 1 katori (150 g cooked)', q: 'cholay', v: 4.3 },
    { name: 'Beef, 100 g cooked', q: 'beef', v: 2.6 }] },
  calcium: { label: 'Calcium', unit: 'mg', daily: { male: 1000, female: 1000 }, note: 'Dairy is the easiest source. Palak has calcium too, but the body absorbs little of it.', foods: [
    { name: 'Milk, 1 glass (250 ml)', q: 'milk', v: 300 },
    { name: 'Dahi, 1 katori (200 g)', q: 'dahi', v: 240 },
    { name: 'Doodh patti chai (150 ml milk)', q: 'doodh patti', v: 180 },
    { name: 'Til (sesame), 1 tablespoon', q: 'sesame', v: 88 },
    { name: 'Cholay, 1 katori (150 g cooked)', q: 'cholay', v: 74 }] },
  fibre: { label: 'Fibre', unit: 'g', daily: null, perKcal: 14, note: 'About 14 g for every 1,000 kcal you eat. Add water as you add fibre.', foods: [
    { name: 'Daal masoor, 1 katori (150 g cooked)', q: 'daal masoor', v: 11.9 },
    { name: 'Cholay, 1 katori (150 g cooked)', q: 'cholay', v: 11.4 },
    { name: 'Atta roti, 1 (40 g atta)', q: 'roti', v: 4.3 },
    { name: 'Apple, 1 medium', q: 'apple', v: 4.4 },
    { name: 'Oats, 40 g dry', q: 'oats', v: 4.2 },
    { name: 'Guava (amrood), 1', q: 'guava', v: 3 }] },
  vitd: { label: 'Vitamin D', unit: 'IU', daily: { male: 600, female: 600 }, note: 'Few foods have much. Sun on your arms for 15–20 minutes helps. If you get little sun, ask your doctor whether you need more.', foods: [
    { name: 'Salmon, 100 g cooked', q: 'salmon', v: 526 },
    { name: 'Egg, 1 whole', q: 'egg', v: 41 },
    { name: 'Fortified milk, 1 glass (if the pack says vitamin D)', q: 'milk', v: 100 }] },
  b12: { label: 'Vitamin B12', unit: 'µg', daily: { male: 2.4, female: 2.4 }, note: 'Only animal foods have it. Dairy and eggs are the vegetarian sources. If you eat none, ask a doctor or pharmacist about B12.', foods: [
    { name: 'Beef, 100 g cooked', q: 'beef', v: 2.6 },
    { name: 'Milk, 1 glass (250 ml)', q: 'milk', v: 1.1 },
    { name: 'Dahi, 1 katori (200 g)', q: 'dahi', v: 0.75 },
    { name: 'Egg, 1 whole', q: 'egg', v: 0.45 }] },
});
export function nutrientFoods(id, { sex = 'male', kcal = 2000, diet = null } = {}) {
  const n = NUTRIENTS[id]; if (!n) return null;
  const veg = ['veg', 'eggetarian'].includes(diet), meat = /kaleji|beef|salmon|liver/i;
  const foods = n.foods.filter(f => !veg || !meat.test(f.q + f.name) || (diet === 'eggetarian' && /egg/.test(f.q)));
  const daily = n.daily ? n.daily[sex === 'female' ? 'female' : 'male'] : Math.round(n.perKcal * kcal / 1000);
  return { ...n, id, daily, foods };
}

/* ---------- Grocery list from the diet plan ---------- */
const AISLE = [
  ['Meat, chicken and fish', ['chicken', 'chickenBreast', 'chickenMince', 'chickenSkin', 'mutton', 'beef', 'beefMince', 'beefSteak', 'lamb', 'fish', 'salmon', 'squid', 'shrimp', 'liver', 'quail', 'sausage']],
  ['Eggs and dairy', ['egg', 'eggWhite', 'milk', 'milkLow', 'dahi', 'greekYogurt', 'paneer', 'cream', 'khoya', 'cheese', 'mozzarella', 'feta', 'butter', 'creamCheese', 'evapMilk']],
  ['Atta, rice, daal and bread', ['atta', 'maida', 'suji', 'makki', 'rice', 'riceCooked', 'besan', 'dalia', 'vermicelli', 'masoor', 'moong', 'chanaDal', 'mash', 'kabuli', 'rajma', 'bread', 'brownBread', 'oats', 'pasta', 'pita', 'bun', 'tortilla', 'soyaChunks', 'tofu', 'cornflakes', 'granola']],
  ['Vegetables and fruit', ['onion', 'tomato', 'potato', 'spinach', 'sarson', 'peas', 'okra', 'cauliflower', 'carrot', 'capsicum', 'cucumber', 'mixedVeg', 'cabbage', 'eggplant', 'mushroom', 'garlic', 'parsley', 'banana', 'apple', 'mango', 'dates', 'orange', 'guava', 'berries', 'avocado']],
  ['Oil, nuts and the rest', ['oil', 'ghee', 'nuts', 'peanuts', 'peanutButter', 'sesame', 'sugar', 'honey', 'whey', 'spices']],
];
const AISLE_OF = Object.fromEntries(AISLE.flatMap(([a, ids]) => ids.map(i => [i, a])));
const COUNTED = { egg: 50, eggWhite: 33, banana: 120, apple: 180, orange: 130, guava: 100, bun: 50, pita: 60 }; // grams of one
const LIQUID = new Set(['milk', 'milkLow']);
function amountText(ing, g) {
  if (COUNTED[ing]) { const n = Math.ceil(g / COUNTED[ing]); return `${n} ${ing === 'egg' || ing === 'eggWhite' ? (n > 1 ? 'eggs' : 'egg') : ''}`.trim(); }
  if (LIQUID.has(ing)) return g >= 1000 ? `${r1(g / 1000)} litres` : `${Math.ceil(g / 250) * 250} ml`;
  if (g >= 1000) return `${r1(g / 1000)} kg`;
  return `${Math.max(50, Math.ceil(g / 50) * 50)} g`;
}
/**
 * Shopping for `days` days of the diet plan (the first option of each meal, the one shown as "Your plan").
 * Home dishes are broken into their raw ingredients. Returns [{ aisle, items: [{ id, name, grams, text }] }].
 */
export function groceryList(plan, days = 7) {
  if (!plan?.meals?.length) return [];
  const g = {}, extra = {};
  for (const m of plan.meals) {
    const o = m.options?.[0]; if (!o) continue;
    for (const it of o.items || []) {
      const ings = it.ref ? N.ingredientsOf(it.ref, it.opts || {}) : null;
      if (ings) for (const [ing, grams] of ings) { if (ing !== 'spices') g[ing] = (g[ing] || 0) + grams * days; }
      else extra[it.name] = (extra[it.name] || 0) + (it.amount || 1) * days;
    }
  }
  return groceryFromGrams(g, extra);
}
/** The aisle list from summed raw grams ({ ingredientId: grams }) and counted extras ({ name: n }). Amounts are added
 *  before this rounds them for display (25 Dec 2026, brief 02: the week's list sums the actual meals, js/weekplan.js). */
export function groceryFromGrams(g = {}, extra = {}) {
  const out = AISLE.map(([aisle]) => ({ aisle, items: [] }));
  const other = out[out.length - 1];
  for (const [ing, grams] of Object.entries(g)) {
    if (grams < 5) continue;
    const box = out.find(x => x.aisle === AISLE_OF[ing]) || other;
    box.items.push({ id: ing, name: (N.ING[ing]?.[0] || ing).replace(/, (raw|dry)$/, ''), grams: Math.round(grams), text: amountText(ing, grams) });
  }
  for (const [name, n] of Object.entries(extra)) other.items.push({ id: name, name, grams: 0, text: `${r1(n)} ×` });
  for (const b of out) b.items.sort((a, c) => c.grams - a.grams);
  return out.filter(b => b.items.length);
}
export function groceryText(list, days = 7, title = null) {
  return [title || `Shopping list · ${days} days of my Shred plan`, ...list.flatMap(b => ['', b.aisle.toUpperCase(), ...b.items.map(i => `• ${i.name}: ${i.text}`)])].join('\n');
}
