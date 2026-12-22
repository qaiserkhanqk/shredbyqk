// Plate calculator (22 Dec 2026, five-star roadmap: strength; like Strong's and Hevy's plate calculators).
// Given the weight on the bar, says which plates go on each side: with the lifter's own bar (20, 15 or 10 kg), only
// the plates their gym has, and, when the weight cannot be made exactly, the nearest weights below and above it.
// js/progression.js plates() (a 20 kg bar, every plate, exact weights only) stays as it is for the plan lines; this
// is the fuller calculator for the workout list. Pure: no DOM, no storage. Tested by tests/platecalc.test.mjs.
//
// NUMBERS, with their source:
//  - 20 kg bar, 15 kg bar: the men's and women's barbells of the International Weightlifting Federation (IWF Technical
//    and Competition Rules & Regulations, "Barbell": men's bar 20 kg, women's bar 15 kg). Powerlifting
//    uses a 20 kg bar (International Powerlifting Federation, Technical Rules Book, "Bars and discs").
//  - 10 kg bar: no federation standard. Light "technique" bars are commonly sold at 10 kg. [J] offered as a choice,
//    with any other bar typed in by hand (5 to 30 kg).
//  - Plates in kg: 25, 20, 15, 10, 5, 2.5 and 1.25 are the IPF disc sizes (same rules book); 0.5 kg is an IWF change
//    plate, offered only to lifters who say they have micro plates (Settings).
//  - Pounds: 45 lb bar with 45, 35, 25, 10, 5, 2.5 lb plates. No international federation lifts in pounds: this is
//    the usual set in US-style gyms. [J], labelled convention.
//  - Collars are not counted. Competition collars weigh 2.5 kg each (IWF and IPF), gym spring clips a few grams;
//    counting them would mis-state the load for most gym lifters. [J]
//  - Any number of each plate is assumed (a gym rack has several pairs). [J]

export const BARS = Object.freeze({
  kg: Object.freeze([{ w: 20, name: 'Olympic bar' }, { w: 15, name: 'Women\'s Olympic bar' }, { w: 10, name: 'Light bar' }]),
  lb: Object.freeze([{ w: 45, name: 'Olympic bar' }, { w: 35, name: 'Women\'s Olympic bar' }, { w: 15, name: 'Light bar' }]),
});
export const PLATES = Object.freeze({ kg: Object.freeze([25, 20, 15, 10, 5, 2.5, 1.25]), lb: Object.freeze([45, 35, 25, 10, 5, 2.5]) });
export const MICRO = Object.freeze({ kg: 0.5, lb: 1.25 });
export const BAR_LIMITS = Object.freeze({ kg: [5, 30], lb: [10, 65] });

const U = 100; // work in hundredths so 1.25 + 2.5 never drifts
const int = x => Math.round(Number(x) * U);
const num = x => Math.round(x) / U;
const uOf = unit => (unit === 'lb' ? 'lb' : 'kg');

/** Every plate size on offer for a unit (micro plate included), heaviest first. */
export const allPlates = unit => [...PLATES[uOf(unit)], MICRO[uOf(unit)]].sort((a, b) => b - a);

/**
 * The bar and plates to use: the lifter's saved choice (prefs.plateCalc[unit]) made safe, else the defaults.
 * micro: they have micro plates (Settings), so the small change plate is in the default set.
 */
export function settings(prefs, unit = 'kg', { micro = false } = {}) {
  const u = uOf(unit), saved = prefs?.plateCalc?.[u] || {}, [lo, hi] = BAR_LIMITS[u], known = allPlates(u);
  const bar = Number.isFinite(+saved.bar) && +saved.bar >= lo && +saved.bar <= hi ? +saved.bar : BARS[u][0].w;
  const own = Array.isArray(saved.plates) ? known.filter(p => saved.plates.some(x => Math.abs(+x - p) < 1e-9)) : null;
  const plates = own && own.length ? own : micro ? known : [...PLATES[u]];
  return { unit: u, bar, plates, custom: !!(own && own.length) || bar !== BARS[u][0].w };
}
/** Save a choice of bar and plates on prefs (returns prefs). Defaults are not stored. */
export function saveSettings(prefs, unit, { bar, plates } = {}) {
  const P = prefs || {}, u = uOf(unit), s = settings({ plateCalc: { [u]: { bar, plates } } }, u);
  const isDefault = s.bar === BARS[u][0].w && s.plates.length === PLATES[u].length && s.plates.every(p => PLATES[u].includes(p));
  if (isDefault) { if (P.plateCalc) { delete P.plateCalc[u]; if (!Object.keys(P.plateCalc).length) delete P.plateCalc; } return P; }
  (P.plateCalc ||= {})[u] = { bar: s.bar, plates: s.plates };
  return P;
}

// Fewest plates for every per-side weight up to `max` (hundredths): table[w] = the plate last added, or 0.
function table(plates, max) {
  const sizes = plates.map(int).filter(p => p > 0).sort((a, b) => b - a), n = new Int32Array(max + 1).fill(-1), via = new Int32Array(max + 1);
  n[0] = 0;
  for (let w = 1; w <= max; w++) for (const p of sizes) {
    if (p > w || n[w - p] < 0) continue;
    if (n[w] < 0 || n[w - p] + 1 < n[w]) { n[w] = n[w - p] + 1; via[w] = p; } // sizes are heaviest first: ties keep the heavier plate
  }
  return { n, via };
}
const sideOf = (via, w) => { const out = []; while (w > 0) { out.push(num(via[w])); w -= via[w]; } return out.sort((a, b) => b - a); };

/** "25 × 2 + 10 + 2.5": one side, heaviest first. */
export function sideText(side) {
  const out = []; for (const p of side) { const last = out[out.length - 1]; if (last && last.p === p) last.n++; else out.push({ p, n: 1 }); }
  return out.map(x => (x.n > 1 ? `${x.p} × ${x.n}` : `${x.p}`)).join(' + ');
}

/**
 * The plates for `total` on the bar (total, bar and plates all in the same unit).
 * @returns null for no weight, else
 *   { unit, bar, target, exact, under, total, side, text, below, above }
 *   exact: the target can be loaded; side = the plates for one side (heaviest first), total = target.
 *   under: the target is lighter than the empty bar.
 *   not exact: below / above = { total, side } for the nearest loadable weights (above may be null with few plates),
 *   and side / total are those of the nearer one (below wins a tie: the lighter, careful side).
 */
export function plan(total, { unit = 'kg', bar, plates } = {}) {
  const u = uOf(unit), B = Number.isFinite(+bar) && +bar > 0 ? +bar : BARS[u][0].w, set = (plates && plates.length ? plates : PLATES[u]).map(Number).filter(p => p > 0);
  const T = int(total); if (!(T > 0) || !set.length) return null;
  const base = { unit: u, bar: B, target: num(T) };
  if (T < int(B)) return { ...base, exact: false, under: true, total: B, side: [], below: null, above: { total: B, side: [] }, text: `Lighter than the ${B} ${u} bar` };
  const need = (T - int(B)) / 2, step = Math.min(...set.map(int)), max = Math.ceil(need) + step + 1, { n, via } = table(set, max);
  const at = w => ({ total: num(int(B) + 2 * w), side: sideOf(via, w) });
  if (Number.isInteger(need) && n[need] >= 0) { const r = at(need); return { ...base, exact: true, under: false, ...r, below: null, above: null, text: describe(B, u, r.side) }; }
  let lo = Math.floor(need); while (lo > 0 && n[lo] < 0) lo--;
  let hi = Math.ceil(need); while (hi <= max && n[hi] < 0) hi++;
  const below = at(lo), above = hi <= max ? at(hi) : null, near = above && (above.total - num(T)) < (num(T) - below.total) - 1e-9 ? above : below;
  return { ...base, exact: false, under: false, total: near.total, side: near.side, below, above, text: `Nearest: ${near.total} ${u} · ${describe(B, u, near.side)}` };
}
/** "20 kg bar + 20 + 5 each side" or "Just the 20 kg bar". */
export const describe = (bar, unit, side) => (side.length ? `${bar} ${unit} bar + ${sideText(side)} each side` : `Just the ${bar} ${unit} bar`);

/** Is this a lift loaded with plates on a straight barbell? (An EZ or trap bar has no standard weight, so no line.) */
export const usesBar = item => !!item && item.equipment === 'Barbell';
