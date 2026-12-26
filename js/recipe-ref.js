// A measured recipe the meal plan can carry (QK brief 02 section 5, 25 Dec 2026). Pure: no DOM, storage or clock.
//
// The problem it solves: js/dietplan.js retotal() and sanitizePlan() rebuild a plan from known plan foods only, so a
// recipe that came from a share would be dropped (or, worse, kept with numbers nobody checked). A recipe reference is
// a LOSSLESS list of ingredients the app's own food table knows, with real grams for the whole pot and the number of
// servings the pot makes. Its calories, protein, carbohydrate, fat and its allergy tags are never stored as facts: they
// are worked out again from js/nutrition.js every time the plan is loaded, synced or edited.
//
//   ref = { v: 1, rid, ver, name, yield, ings: [[ingredientId, grams], ...], fp }
//
// Rules (each one is tested in tests/recipe-ref.test.mjs):
//   • Every ingredient must be a known ingredient id with a finite weight above zero. No unknown food, no NaN, no
//     negative number, no missing serving count, no "one serving" default.
//   • `fp` is a fingerprint of the content. A reference whose content was changed without a new fingerprint is refused.
//     It guards against damage and half-written records; it is not a signature and is not treated as one: a well-formed
//     reference can still only ever name known ingredients in bounded amounts.
//   • One serving is the pot divided by `yield`. The nominal "100 g" a recipe product uses to mean "one plate"
//     (js/foodplus.js) is never read as a weight here. The real weight of the pot is the sum of the ingredient grams
//     (raw, as shopped); a cooked plate weight is only known when someone weighed it (plateG on the recipe record).
//   • Rounding is for display only: every figure here is unrounded.
import { ING, estimateIng } from './nutrition.js';

export const REF_VERSION = 1;
export const RX = 'rx:';
export const MAX_ING_GRAMS = 20000, MAX_YIELD = 40, MAX_SERVINGS_EATEN = 8; // [J] bounds: a home pot, a home portion
const KEYS = ['kcal', 'protein', 'carbs', 'fat', 'fibre'];

function fnv(str) { // FNV-1a, two passes for 64 bits of hex
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x9e3779b9;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ (c + i), 0x85ebca6b); }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
const canon = r => `${r.v}|${r.rid}|${r.ver}|${r.name}|${r.yield}|${r.ings.map(([i, g]) => `${i}:${g}`).join(',')}`;
export const fingerprint = r => fnv(canon(r));
export const refId = r => `${RX}${r.rid}@${r.ver}`;
/** The product code a logged serving carries (js/nutrition.js products): one per recipe VERSION, so a diary entry
 *  always points at the version that was eaten. */
export const productCode = r => `igr-${r.rid}-v${r.ver}`;

/** Build a reference. Returns { ref } or { error }. Same-ingredient lines are added together; order is fixed. */
export function makeRef({ rid, ver = 1, name, servings, ings } = {}) {
  if (typeof rid !== 'string' || !/^[a-z0-9-]{4,48}$/.test(rid)) return { error: 'id' };
  if (!Number.isInteger(ver) || ver < 1 || ver > 9999) return { error: 'version' };
  if (!Number.isFinite(servings) || servings < 0.5 || servings > MAX_YIELD) return { error: 'servings' };
  if (!Array.isArray(ings) || !ings.length || ings.length > 40) return { error: 'ingredients' };
  const sum = new Map();
  for (const row of ings) {
    const [id, g] = Array.isArray(row) ? row : [];
    if (typeof id !== 'string' || !Object.hasOwn(ING, id)) return { error: `unknown-ingredient:${String(id).slice(0, 30)}` };
    if (typeof g !== 'number' || !Number.isFinite(g) || g <= 0 || g > MAX_ING_GRAMS) return { error: `amount:${id}` };
    sum.set(id, (sum.get(id) || 0) + g);
  }
  const r = { v: REF_VERSION, rid, ver, name: String(name || '').replace(/[<>]/g, '').trim().slice(0, 60) || 'Recipe', yield: servings, ings: [...sum].sort((a, b) => (a[0] < b[0] ? -1 : 1)) };
  r.fp = fingerprint(r);
  const t = recipeTotals(r);
  if (!t || !(t.batch.kcal > 0)) return { error: 'no-energy' };
  return { ref: r };
}
/** Is this a well-formed, undamaged reference? Strict: anything odd is a no. */
export function checkRecipeRef(r) {
  if (!r || typeof r !== 'object' || r.v !== REF_VERSION) return false;
  if (typeof r.rid !== 'string' || !/^[a-z0-9-]{4,48}$/.test(r.rid) || !Number.isInteger(r.ver) || r.ver < 1 || r.ver > 9999) return false;
  if (typeof r.name !== 'string' || !r.name || r.name.length > 60 || /[<>]/.test(r.name)) return false;
  if (typeof r.yield !== 'number' || !Number.isFinite(r.yield) || r.yield < 0.5 || r.yield > MAX_YIELD) return false;
  if (!Array.isArray(r.ings) || !r.ings.length || r.ings.length > 40) return false;
  const seen = new Set();
  for (const row of r.ings) {
    if (!Array.isArray(row) || row.length !== 2) return false;
    const [id, g] = row;
    if (typeof id !== 'string' || !Object.hasOwn(ING, id) || seen.has(id)) return false;
    if (typeof g !== 'number' || !Number.isFinite(g) || g <= 0 || g > MAX_ING_GRAMS) return false;
    seen.add(id);
  }
  return typeof r.fp === 'string' && r.fp === fingerprint(r);
}
/** Totals from the food table: { batch, perServing, rawGrams }. null for a reference that does not check. */
export function recipeTotals(r) {
  if (!r || !Array.isArray(r.ings) || !(r.yield > 0)) return null;
  const batch = Object.fromEntries(KEYS.map(k => [k, 0])); let rawGrams = 0;
  for (const [id, g] of r.ings) {
    if (!Object.hasOwn(ING, id) || !Number.isFinite(g)) return null;
    const e = estimateIng(id, g); for (const k of KEYS) batch[k] += e[k];
    rawGrams += g;
  }
  if (KEYS.some(k => !Number.isFinite(batch[k]))) return null;
  return { batch, perServing: Object.fromEntries(KEYS.map(k => [k, batch[k] / r.yield])), rawGrams };
}
/** What `servings` servings come to (half a serving, two servings): unrounded. null when the amount is not usable. */
export function portion(r, servings) {
  const t = checkRecipeRef(r) ? recipeTotals(r) : null;
  if (!t || typeof servings !== 'number' || !Number.isFinite(servings) || servings <= 0 || servings > MAX_SERVINGS_EATEN) return null;
  return Object.fromEntries(KEYS.map(k => [k, t.perServing[k] * servings]));
}
/** The raw ingredients behind `servings` servings: [[ingredientId, grams]], unrounded (for the shopping list). */
export function portionIngredients(r, servings) {
  if (!checkRecipeRef(r) || !Number.isFinite(servings) || servings <= 0) return null;
  return r.ings.map(([id, g]) => [id, g * servings / r.yield]);
}
/** The product a logged serving points at (same shape as a barcode food). servingG is the nominal "one serving" unit
 *  that js/nutrition.js estimateProduct needs; nominalServing says so, and plateG carries a real weight if known. */
export function productOf(r, { plateG = null, source = 'a recipe from your share' } = {}) {
  const t = checkRecipeRef(r) ? recipeTotals(r) : null; if (!t) return null;
  return { code: productCode(r), kind: 'igrecipe', name: r.name, source, per100: { ...t.perServing }, servingG: 100, nominalServing: true, servingLabel: '1 serving',
    plateG: Number.isFinite(plateG) && plateG > 0 ? plateG : null, servings: r.yield, rx: r };
}
