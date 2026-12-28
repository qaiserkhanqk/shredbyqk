// Vitamins and minerals from the food log (five-star roadmap: nutrition, 22 Dec 2026). Pure logic, no DOM, unit
// tested in tests/micros.test.mjs. The screen is js/micros-ui.js.
//
// Why: MyFitnessPal and Cronometer show vitamins and minerals for a day; Shred showed them for 10 plain foods only.
// The app's dishes are recipes (grams of each raw ingredient, js/nutrition.js), so a dish's vitamins and minerals can be
// ADDED UP from its ingredients wherever a published table gives the ingredient's figures (js/microdata.js: USDA
// FoodData Central SR Legacy rows, each with its FDC ID). Nothing is estimated.
//
// What this file will not do:
//  - It never shows 0 for something it does not know. An ingredient with no figures, a recipe from the Indian
//    databank (no ingredient list), a packaged food and a restaurant's own published numbers add NOTHING, and the day
//    says how much of the food it could read ("share") and names what it could not.
//  - It never calls anyone low or at risk, and never suggests a supplement (supplements policy: food
//    first). A food log cannot show what the body absorbed or stores; only a blood test and a doctor can.
//  - Salt: the recipes do not record the salt added in cooking, so sodium is always "not in our data".
//  - Cooking: the figures are for the RAW ingredients. Minerals stay in the pot; vitamin C, folate and thiamin are
//    partly lost to heat (USDA Table of Nutrient Retention Factors, Release 6, 2007), so those three are marked
//    "before cooking" and the true amount eaten is lower.
//
// Reference amounts: Dietary Reference Intakes, the RDA or (where no RDA exists) the AI, from the US National
// Academies (Institute of Medicine DRI reports 1997–2011; sodium and potassium 2019), as tabulated in the NIH Office
// of Dietary Supplements fact sheets. They are amounts for healthy people in general, not a personal prescription.
import { ING, ING_META, DISH, ingredientsOf } from './nutrition.js';
import { MICRO_ING, MICRO_KEYS } from './microdata.js';
import { classifyDay, STATUS } from './fooddays.js';

const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

/** The nutrients shown, in order. unit as the tables give it; raw: partly lost in cooking (see the head of this file). */
export const NUTRIENTS = Object.freeze([
  { key: 'fe', label: 'Iron', unit: 'mg', group: 'Minerals' },
  { key: 'ca', label: 'Calcium', unit: 'mg', group: 'Minerals' },
  { key: 'mg', label: 'Magnesium', unit: 'mg', group: 'Minerals' },
  { key: 'zn', label: 'Zinc', unit: 'mg', group: 'Minerals' },
  { key: 'k', label: 'Potassium', unit: 'mg', group: 'Minerals' },
  { key: 'p', label: 'Phosphorus', unit: 'mg', group: 'Minerals' },
  { key: 'se', label: 'Selenium', unit: 'µg', group: 'Minerals' },
  { key: 'cu', label: 'Copper', unit: 'mg', group: 'Minerals' },
  { key: 'vitA', label: 'Vitamin A', unit: 'µg', group: 'Vitamins' },
  { key: 'vitC', label: 'Vitamin C', unit: 'mg', group: 'Vitamins', raw: true },
  { key: 'vitD', label: 'Vitamin D', unit: 'µg', group: 'Vitamins' },
  { key: 'vitE', label: 'Vitamin E', unit: 'mg', group: 'Vitamins' },
  { key: 'vitK', label: 'Vitamin K', unit: 'µg', group: 'Vitamins' },
  { key: 'b1', label: 'Thiamin (B1)', unit: 'mg', group: 'Vitamins', raw: true },
  { key: 'b2', label: 'Riboflavin (B2)', unit: 'mg', group: 'Vitamins' },
  { key: 'b3', label: 'Niacin (B3)', unit: 'mg', group: 'Vitamins' },
  { key: 'b6', label: 'Vitamin B6', unit: 'mg', group: 'Vitamins' },
  { key: 'b12', label: 'Vitamin B12', unit: 'µg', group: 'Vitamins' },
  { key: 'fol', label: 'Folate', unit: 'µg', group: 'Vitamins', raw: true },
]);
/** Never worked out from the log, and why (shown as its own line). */
export const NOT_HELD = Object.freeze([{ key: 'na', label: 'Sodium (salt)', why: 'The recipes do not record the salt added in cooking or at the table.' }]);
const SHOWN = NUTRIENTS.map(n => n.key);
/** A label inside a sentence: "iron", "vitamin B12", "thiamin (B1)". */
export const lower = label => label.charAt(0).toLowerCase() + label.slice(1);

/* ---------- reference amounts ---------- */
// [male, female] per day. RDA unless marked AI in REF_KIND. Bands: 14–18, 19–30, 31–50, 51–70, 71+.
// Source: Dietary Reference Intakes (see the head of this file). Checked against the NIH ODS fact sheets' tables.
const BANDS = ['14-18', '19-30', '31-50', '51-70', '71+'];
const REF = {
  fe: [[11, 15], [8, 18], [8, 18], [8, 8], [8, 8]],
  ca: [[1300, 1300], [1000, 1000], [1000, 1000], [1000, 1200], [1200, 1200]],
  mg: [[410, 360], [400, 310], [420, 320], [420, 320], [420, 320]],
  zn: [[11, 9], [11, 8], [11, 8], [11, 8], [11, 8]],
  k: [[3000, 2300], [3400, 2600], [3400, 2600], [3400, 2600], [3400, 2600]],
  p: [[1250, 1250], [700, 700], [700, 700], [700, 700], [700, 700]],
  se: [[55, 55], [55, 55], [55, 55], [55, 55], [55, 55]],
  cu: [[0.89, 0.89], [0.9, 0.9], [0.9, 0.9], [0.9, 0.9], [0.9, 0.9]],
  vitA: [[900, 700], [900, 700], [900, 700], [900, 700], [900, 700]],
  vitC: [[75, 65], [90, 75], [90, 75], [90, 75], [90, 75]],
  vitD: [[15, 15], [15, 15], [15, 15], [15, 15], [20, 20]],
  vitE: [[15, 15], [15, 15], [15, 15], [15, 15], [15, 15]],
  vitK: [[75, 75], [120, 90], [120, 90], [120, 90], [120, 90]],
  b1: [[1.2, 1.0], [1.2, 1.1], [1.2, 1.1], [1.2, 1.1], [1.2, 1.1]],
  b2: [[1.3, 1.0], [1.3, 1.1], [1.3, 1.1], [1.3, 1.1], [1.3, 1.1]],
  b3: [[16, 14], [16, 14], [16, 14], [16, 14], [16, 14]],
  b6: [[1.3, 1.2], [1.3, 1.3], [1.3, 1.3], [1.7, 1.5], [1.7, 1.5]],
  b12: [[2.4, 2.4], [2.4, 2.4], [2.4, 2.4], [2.4, 2.4], [2.4, 2.4]],
  fol: [[400, 400], [400, 400], [400, 400], [400, 400], [400, 400]],
};
// Pregnancy and breastfeeding, ages 19–30 (magnesium is 10 mg higher from 31; under 19 the figures differ and are not held).
const REF_PREGNANT = { fe: 27, ca: 1000, mg: 350, zn: 11, k: 2900, p: 700, se: 60, cu: 1, vitA: 770, vitC: 85, vitD: 15, vitE: 15, vitK: 90, b1: 1.4, b2: 1.4, b3: 18, b6: 1.9, b12: 2.6, fol: 600 };
const REF_BREASTFEEDING = { fe: 9, ca: 1000, mg: 310, zn: 12, k: 2800, p: 700, se: 70, cu: 1.3, vitA: 1300, vitC: 120, vitD: 15, vitE: 19, vitK: 90, b1: 1.4, b2: 1.6, b3: 17, b6: 2, b12: 2.8, fol: 500 };
/** Nutrients whose reference is an Adequate Intake (no RDA has been set). */
export const REF_KIND = Object.freeze({ k: 'AI', vitK: 'AI' });
export const REF_SOURCE = 'Dietary Reference Intakes (US National Academies; tables from the NIH Office of Dietary Supplements)';
export const MIN_REF_AGE = 14; // [J] under 14 the app sets no adult targets anywhere, so no reference amounts either

const lifeStage = (p = {}) => {
  const flags = p.healthFlags || [], from = Object.values(p.lifeStageFrom || {});
  const has = k => flags.includes(k) || p[k] === true || from.some(v => v?.[k] === true);
  // healthFlags says 'pregnant'; the profile and the cycle/skin screens say pregnant / breastfeeding (js/nutrition.js deficitHeld).
  return { pregnant: has('pregnant'), breastfeeding: has('breastfeeding') };
};
/** Pregnant / breastfeeding as this file reads them (for js/micros-supp.js, 25 Dec 2026). Women only, like referenceFor. */
export const lifeStageOf = (p = {}) => (p.sex === 'female' ? lifeStage(p) : { pregnant: false, breastfeeding: false });
/**
 * Reference amounts for a profile: { ref: { key: amount }, basis: 'women 19–30', note }.
 * ref is null, with `why`, under 14 and for a pregnant or breastfeeding client under 19 (their figures differ and the
 * app holds no table for them). No age saved: the 19–30 adult figures, and `basis` says so.
 * Pregnant and breastfeeding together: the higher of the two.
 */
export function referenceFor(p = {}) {
  const age = +p.age, female = p.sex === 'female';
  if (age && age < MIN_REF_AGE) return { ref: null, basis: '', note: '', why: 'Reference amounts are shown from age 14.' };
  const band = !age ? 1 : age <= 18 ? 0 : age <= 30 ? 1 : age <= 50 ? 2 : age <= 70 ? 3 : 4;
  const ref = Object.fromEntries(SHOWN.map(k => [k, REF[k][band][female ? 1 : 0]]));
  const ls = female ? lifeStage(p) : { pregnant: false, breastfeeding: false };
  let stage = '';
  if (ls.pregnant || ls.breastfeeding) {
    if (band === 0) return { ref: null, basis: '', note: '', why: 'In pregnancy and while breastfeeding under 19, your doctor or midwife sets these amounts.' };
    for (const k of SHOWN) ref[k] = Math.max(ls.pregnant ? REF_PREGNANT[k] : 0, ls.breastfeeding ? REF_BREASTFEEDING[k] : 0);
    if (band >= 2) ref.mg += 10; // magnesium: 360 (pregnancy) and 320 (breastfeeding) from age 31
    stage = ls.pregnant && ls.breastfeeding ? ', pregnancy and breastfeeding' : ls.pregnant ? ', pregnancy' : ', breastfeeding';
  }
  // No sex saved: the men's column, and the basis says so (the app's own default for the calorie maths is male too).
  const basis = `${female ? 'women' : p.sex === 'male' ? 'men' : 'men (no sex saved)'} ${age ? BANDS[band].replace('-', '–') : '19–30 (no age saved)'}${stage}`;
  return { ref, basis, note: stage ? 'Your doctor or midwife decides what you need; these are general amounts.' : '' };
}

/* ---------- the figures for one ingredient ---------- */
const OLD_KEYS = ['ca', 'fe', 'mg', 'k', 'na', 'zn', 'vitA', 'vitC', 'vitD', 'b12', 'fol']; // js/nutrition.js ING_META (14 Dec 2026)
/** { n: { key: per 100 g | null }, fdc, desc, note } for a plain ingredient, or null when no table row is held. */
export function ingMicro(id) {
  const m = MICRO_ING[id];
  if (m) return { n: Object.fromEntries(MICRO_KEYS.map((k, i) => [k, m.n[i]])), fdc: m.fdc, desc: m.desc, note: m.note || '' };
  const old = ING_META[id];
  if (old?.micro) return { n: Object.fromEntries(MICRO_KEYS.map(k => [k, OLD_KEYS.includes(k) ? old.micro[k] ?? null : null])), fdc: old.fdc, desc: '', note: '' };
  return null;
}
/** How many of the app's plain ingredients have a table row. */
export const coverage = () => { const ids = Object.keys(ING), held = ids.filter(id => ingMicro(id)); return { held: held.length, of: ids.length, missing: ids.filter(id => !ingMicro(id)) }; };

/* ---------- one logged entry ---------- */
const kcalOf = (id, g) => (ING[id] ? ING[id][1] * g / 100 : 0);
// How a recipe ingredient with no table row is named in "Not in our data: …". The masala row is "Ginger, garlic, chilli
// and masala": cut at the comma it read "ginger", which is not what is missing.
const MISSING_NAME = { spices: 'spices and masala', mixedVeg: 'mixed vegetables', sesame: 'sesame seeds' };
const ingName = id => MISSING_NAME[id] || (ING[id]?.[0] || id).replace(/\s*\(.*?\)\s*/g, ' ').replace(/,.*$/, '').trim();
/**
 * Vitamins and minerals of one log entry ({ ref, opts, kcal, name, official }).
 * Returns { n: { key: amount }, kn: { key: kcal of the ingredients that have a figure for it }, kcal, held (kcal of
 * ingredients with any row), missing: [{ name, kcal }] } . An entry the app cannot break into ingredients returns
 * kcal = its logged calories, held = 0 and itself as the one missing item.
 */
export function entryMicros(e) {
  const out = { n: {}, kn: {}, kcal: 0, held: 0, missing: [] };
  if (!e?.ref) return out;
  const logged = Number.isFinite(+e.kcal) ? +e.kcal : 0;
  // A restaurant's own published numbers are not our recipe: nothing can be added up for them.
  const parts = e.official ? null : ingredientsOf(e.ref, e.opts || {});
  if (!parts || !parts.length) { out.kcal = logged; if (logged > 0 || e.name) out.missing.push({ name: e.name || 'A logged food', kcal: logged, whole: true }); return out; }
  for (const [id, g] of parts) {
    if (!(g > 0)) continue;
    const kc = kcalOf(id, g), m = ingMicro(id);
    out.kcal += kc;
    if (!m) { out.missing.push({ name: ingName(id), kcal: kc }); continue; }
    out.held += kc;
    for (const k of SHOWN) if (m.n[k] != null) { out.n[k] = (out.n[k] || 0) + m.n[k] * g / 100; out.kn[k] = (out.kn[k] || 0) + kc; }
  }
  return out;
}

/* ---------- a day ---------- */
// [J] A nutrient is shown as a number only when the ingredients that have a figure for it make up at least 60% of
// the day's logged calories. Under that, the sum would mostly measure our gaps, not the food. Judgement, 22 Dec 2026.
export const MIN_SHARE = 0.6;
/**
 * A day's vitamins and minerals from its log entries.
 * Returns { kcal, share (0–1 of the logged calories that come from ingredients with a table row),
 *   n: { key: { amount, share, shown } }, missing: [{ name, kcal }] biggest first, top: { key: [{ name, amount }] } }.
 */
export function dayMicros(entries = []) {
  const n = {}, kn = {}, by = {}, miss = new Map();
  let kcal = 0, held = 0;
  for (const e of entries || []) {
    const m = entryMicros(e);
    kcal += m.kcal; held += m.held;
    for (const k of Object.keys(m.n)) { n[k] = (n[k] || 0) + m.n[k]; kn[k] = (kn[k] || 0) + m.kn[k]; ((by[k] ||= new Map())).set(e.name || 'Food', (by[k].get(e.name || 'Food') || 0) + m.n[k]); }
    for (const x of m.missing) miss.set(x.name, (miss.get(x.name) || 0) + x.kcal);
  }
  const out = {};
  for (const k of SHOWN) {
    const share = kcal > 0 ? (kn[k] || 0) / kcal : 0;
    out[k] = { amount: n[k] || 0, share, shown: share >= MIN_SHARE };
  }
  const top = Object.fromEntries(SHOWN.map(k => [k, [...(by[k] || [])].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, amount]) => ({ name, amount }))]));
  return { kcal, share: kcal > 0 ? held / kcal : 0, n: out, missing: [...miss].map(([name, kc]) => ({ name, kcal: kc })).filter(x => x.kcal >= 1).sort((a, b) => b.kcal - a.kcal), top };
}

/* ---------- the last 7 days ---------- */
export const WEEK_MIN_DAYS = 3; // [J] the same 3 logged days the Nutrition score waits for (js/scores.js)
/**
 * The average over the complete food days of the last 7 (today included), by the app's one rule for a complete day
 * (js/fooddays.js). Returns { days, n: { key: { amount, share, shown } }, share, missing } or { days, enough: false }.
 */
export function weekMicros(log = [], { now = Date.now(), incomplete = {}, target = null } = {}) {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const key = dayKey(now - i * 864e5), entries = (log || []).filter(e => e && dayKey(e.at) === key);
    const c = classifyDay(entries, { marked: !!incomplete?.[key], target });
    if (c.status === STATUS.COMPLETE) days.push(dayMicros(c.entries));
  }
  if (days.length < WEEK_MIN_DAYS) return { days: days.length, enough: false };
  const kcal = days.reduce((a, d) => a + d.kcal, 0), n = {}, miss = new Map();
  for (const k of SHOWN) {
    const kn = days.reduce((a, d) => a + d.n[k].share * d.kcal, 0), share = kcal > 0 ? kn / kcal : 0;
    n[k] = { amount: days.reduce((a, d) => a + d.n[k].amount, 0) / days.length, share, shown: share >= MIN_SHARE };
  }
  for (const d of days) for (const x of d.missing) miss.set(x.name, (miss.get(x.name) || 0) + x.kcal);
  // 25 Dec 2026: where each nutrient came from over those days (the day view had this; the 7-day view showed nothing).
  // Amounts are per day, on the same average as the row, so the names and the row add up the same way.
  const top = {};
  for (const k of SHOWN) {
    const by = new Map();
    for (const d of days) for (const x of d.top[k] || []) by.set(x.name, (by.get(x.name) || 0) + x.amount);
    top[k] = [...by].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, amount]) => ({ name, amount: amount / days.length }));
  }
  return { days: days.length, enough: true, n, top, share: kcal > 0 ? days.reduce((a, d) => a + d.share * d.kcal, 0) / kcal : 0,
    missing: [...miss].map(([name, kc]) => ({ name, kcal: kc / days.length })).sort((a, b) => b.kcal - a.kcal) };
}

/* ---------- rows for the screen ---------- */
// [J] A shown nutrient says "at least" when the ingredients with a figure for it are under 90% of the logged calories:
// between 60% (MIN_SHARE) and 90% the sum is real but clearly short of the whole day. Judgement, 22 Dec 2026; named 25 Dec.
export const PARTIAL_UNDER = 0.9;
const round = v => (v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);
/**
 * One row per nutrient for a day or week result: { key, label, unit, group, state, amount, ref, pct, raw, kind, text }.
 * state: 'shown' (a number), or 'gap' (too little of the food has a figure for it: "not in our data").
 * pct is the share of the reference amount, capped for the bar at 100; never a verdict.
 */
export function rows(res, reference) {
  const out = NUTRIENTS.map(nu => {
    const x = res?.n?.[nu.key], ref = reference?.ref?.[nu.key] ?? null, kind = REF_KIND[nu.key] || 'RDA';
    if (!x || !x.shown) return { ...nu, state: 'gap', amount: null, ref, pct: null, kind, sharePct: x ? Math.round((x.share || 0) * 100) : 0, text: 'not in our data', ...(reference?.own?.[nu.key] ? { own: true } : {}) };
    const amount = round(x.amount), pct = ref ? Math.round(x.amount / ref * 100) : null;
    // sharePct (25 Dec 2026): how much of the logged food had a figure for THIS nutrient, for the row's detail.
    return { ...nu, state: 'shown', amount, ref, pct, kind, partial: x.share < PARTIAL_UNDER, sharePct: Math.round(x.share * 100), ...(reference?.own?.[nu.key] ? { own: true } : {}), // own: her doctor's target (js/micros-target.js)
      text: `${amount} ${nu.unit}${ref ? ` of ${ref} ${nu.unit}` : ''}${nu.raw ? ', before cooking' : x.share < PARTIAL_UNDER ? ', at least' : ''}` };
  });
  return out;
}
/** "These figures cover about 82% of what you logged, by energy. Not in our data: masala, fish." (No calorie number:
 *  the line also shows in calorie-free mode, js/nocal.js.) */
export function shareLine(res) {
  if (!res || (!(res.kcal > 0) && !res.enough)) return 'Nothing logged to read yet.';
  const pct = Math.round((res.share || 0) * 100), names = (res.missing || []).slice(0, 4).map(m => m.name.toLowerCase());
  return `These figures cover about ${pct}% of what you logged, by energy.${names.length ? ` Not in our data: ${names.join(', ')}${res.missing.length > 4 ? ` and ${res.missing.length - 4} more` : ''}.` : ''}`;
}

/* ---------- foods in the app that carry the most of a nutrient ---------- */
// Cronometer's "which foods have it" idea, from our own recipes: one home-cooked serving of each dish model, ranked by
// the nutrient. Only dishes where the ingredients with a figure for that nutrient are at least 80% of the dish's
// calories ([J]), so a dish is never ranked on half its recipe. Food first: this lists foods, never supplements.
export const RICH_MIN_SHARE = 0.8;
let RICH_ = null;
function richTable() {
  if (RICH_) return RICH_;
  RICH_ = [];
  for (const d of Object.values(DISH)) {
    if (d.fixed) continue; // chain items: the restaurant's numbers, not our recipe
    const m = entryMicros({ ref: { t: 'dish', id: d.id }, opts: { servings: 1, style: 'home' }, name: d.name });
    if (m.kcal > 0) RICH_.push({ id: d.id, name: d.name, kcal: m.kcal, n: m.n, kn: m.kn });
  }
  return RICH_;
}
/**
 * The dishes with the most of a nutrient per serving: [{ id, name, amount, kcal }], most first.
 * allow(id): leave out dishes the person does not eat (their diet and allergy rules).
 */
export function richIn(key, { max = 5, allow = () => true } = {}) {
  if (!SHOWN.includes(key)) return [];
  return richTable().filter(r => (r.kn[key] || 0) / r.kcal >= RICH_MIN_SHARE && r.n[key] > 0 && allow(r.id))
    .sort((a, b) => b.n[key] - a.n[key]).slice(0, max).map(r => ({ id: r.id, name: r.name, amount: round(r.n[key]), kcal: Math.round(r.kcal) }));
}

/* ---------- one food, for the portion sheet ---------- */
const SHEET_KEYS = ['fe', 'ca', 'zn', 'k', 'vitA', 'vitC', 'b12', 'fol']; // [J] the eight most asked about; the full list is on the day card
/**
 * One line for the portion sheet: "From the recipe's raw ingredients: iron 2.1 mg, calcium 40 mg…". Only nutrients
 * that pass the 60% rule for this food; '' when none do (a food we cannot read says nothing rather than something vague).
 */
export function portionLine(e) {
  const m = entryMicros(e);
  if (!(m.kcal > 0)) return '';
  const parts = NUTRIENTS.filter(nu => SHEET_KEYS.includes(nu.key) && (m.kn[nu.key] || 0) / m.kcal >= MIN_SHARE)
    .map(nu => `${lower(nu.label)} ${round(m.n[nu.key] || 0)} ${nu.unit}`);
  if (!parts.length) return '';
  // [J] an unread ingredient is named only when it is 3% or more of the food's calories (a pinch of masala is not worth a line)
  const gaps = m.missing.filter(x => x.kcal >= m.kcal * 0.03).slice(0, 3).map(x => x.name.toLowerCase());
  return `${e.ref?.t === 'ing' ? 'In this amount, raw' : 'From the recipe\'s raw ingredients'}: ${parts.join(', ')}.${gaps.length ? ` Not in our data: ${gaps.join(', ')}.` : ''}`;
}

/* ---------- pregnancy: liver is not offered as a food to eat more of ---------- */
// Liver is very high in preformed vitamin A, and the NHS advises against liver and liver products in pregnancy
// ("Foods to avoid in pregnancy", nhs.uk, read 22 Dec 2026). The app does not police what is logged; it only stops
// SUGGESTING liver dishes in the "dishes with the most…" list when the profile says pregnant (any screen's answer).
const LIVER = new Set(['liver']);
let LIVER_DISH_ = null;
export function hasLiver(id) {
  LIVER_DISH_ ||= new Set(Object.values(DISH).filter(d => !d.fixed && (ingredientsOf({ t: 'dish', id: d.id }, { servings: 1, style: 'home' }) || []).some(([ing]) => LIVER.has(ing))).map(d => d.id));
  return LIVER_DISH_.has(id);
}
/** May this dish be offered in the "dishes with the most…" list to this person? { ok, note } */
export const offerRule = (p = {}) => (p.sex === 'female' && lifeStage(p).pregnant
  ? { allow: id => !hasLiver(id), note: 'Liver dishes are left out of this list in pregnancy (NHS advice on vitamin A).' }
  : { allow: () => true, note: '' });
