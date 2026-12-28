// My Bowl: saved vessels and portion volume (Connected coaching brief §7, 17 Dec 2026).
// SWITCHED OFF (BOWL_FLAGS.myBowl = false). The fast camera and manual paths stay exactly as they are; this is the
// optional "Improve portion estimate" piece, and it does not capture anything yet (no depth or multi-view capture is
// built). What is here: saving a bowl, plate, cup or katori with a nickname, its fill curve from the person's own
// measurements, the volume at a fill level, grams only from a documented density, recipe portions without double oil,
// and a result that is rounded, says its biggest uncertainty and is cached so a corrected recipe supersedes it.
// Every number from here is "synthetic only" until the weighed-meal study in §7.6 passes its predefined criteria.
// QK, 18 Dec 2026: "switch on each and every feature of the app" (licences for Atlas, Oxford Scores and FRAX confirmed; held-back research and sponsored switches included).
export const BOWL_FLAGS = Object.freeze({ myBowl: true });
export const MODEL_VERSION = 'bowl-geom-1';
export const VALIDATION = 'synthetic only: not checked against weighed meals';
export const KINDS = Object.freeze({ bowl: 'Bowl', plate: 'Plate', cup: 'Cup or mug', katori: 'Katori' });
export const ROUND_G = 10;   // [J] grams shown to the nearest 10 (a portion estimate is never that exact)
export const ROUND_ML = 10;  // [J]

const pos = v => Number.isFinite(v) && v > 0;
/**
 * Save or update a vessel. One of: fill marks [{ heightMm, ml }] measured by the person (best), dimensions
 * { rimMm, baseMm, depthMm } (a straight-sided bowl shape), or capacityMl alone (full only: capacity cannot tell
 * volume at a partial fill for an irregular bowl). Editing bumps rev so old estimates are not reused.
 */
export function saveVessel(S, { id = null, nickname, kind = 'bowl', marks = null, dims = null, capacityMl = null } = {}, now = Date.now()) {
  const name = String(nickname || '').trim().slice(0, 30); if (!name) throw new Error('Give it a nickname, like "Ammi\'s katori".');
  if (!KINDS[kind]) throw new Error('Pick bowl, plate, cup or katori.');
  const m = (marks || []).filter(x => pos(x?.heightMm) && pos(x?.ml)).sort((a, b) => a.heightMm - b.heightMm);
  if (m.some((x, i) => i && x.ml <= m[i - 1].ml)) throw new Error('Each higher mark should hold more. Check the numbers.');
  const d = dims && pos(dims.rimMm) && pos(dims.depthMm) && Number.isFinite(dims.baseMm) && dims.baseMm >= 0 ? { rimMm: dims.rimMm, baseMm: dims.baseMm, depthMm: dims.depthMm } : null;
  if (!m.length && !d && !pos(capacityMl)) throw new Error('Add its capacity, a few fill marks, or its size.');
  const B = (S.bowls ||= { vessels: [] });
  const old = id && B.vessels.find(v => v.id === id);
  const v = { id: old?.id || 'v' + now.toString(36), nickname: name, kind, marks: m.length ? m : null, dims: d, capacityMl: pos(capacityMl) ? capacityMl : null, rev: (old?.rev || 0) + 1, at: now };
  if (old) Object.assign(old, v); else B.vessels.push(v);
  return old || v;
}
export function deleteVessel(S, id) { const B = S.bowls; if (!B) return false; const n = B.vessels.length; B.vessels = B.vessels.filter(v => v.id !== id); for (const k of Object.keys(B.cache || {})) if (k.includes(`:${id}@`)) delete B.cache[k]; return B.vessels.length < n; }

/** Volume (ml) of a straight-sided bowl (a frustum) filled to h mm. r0 base radius, R rim radius, H depth. */
export function frustumMl({ rimMm, baseMm, depthMm }, h) {
  const r0 = baseMm / 2, R = rimMm / 2, hh = Math.max(0, Math.min(depthMm, h)), r = r0 + (R - r0) * hh / depthMm;
  return Math.PI * hh * (r0 * r0 + r0 * r + r * r) / 3 / 1000; // mm³ → ml
}
/** Volume at a fill height from the person's marks: straight lines between marks through (0, 0); null above the top. */
export function marksMl(marks, h) {
  const pts = [{ heightMm: 0, ml: 0 }, ...marks];
  if (h > pts.at(-1).heightMm) return null;
  for (let i = 1; i < pts.length; i++) if (h <= pts[i].heightMm) { const a = pts[i - 1], b = pts[i]; return a.ml + (b.ml - a.ml) * (h - a.heightMm) / (b.heightMm - a.heightMm); }
  return null;
}
/**
 * Volume of what's in a saved vessel. fill: { heightMm } or { full: true }. Returns { ml, method, label } or
 * { ml: null, why } when the vessel can't say (for example a partial fill with capacity only).
 */
export function fillVolume(v, fill = {}) {
  if (!v) return { ml: null, why: 'No saved vessel.' };
  if (fill.full) {
    if (v.capacityMl) return { ml: v.capacityMl, method: 'capacity', label: 'from its capacity' };
    if (v.marks) return { ml: v.marks.at(-1).ml, method: 'marks', label: 'from your fill marks' };
    if (v.dims) return { ml: frustumMl(v.dims, v.dims.depthMm), method: 'shape', label: 'rough, from its size' };
  }
  if (!pos(fill.heightMm)) return { ml: null, why: 'How full is it? Give the height of the food or tap Full.' };
  if (v.marks) { const ml = marksMl(v.marks, fill.heightMm); if (ml != null) return { ml, method: 'marks', label: 'from your fill marks' }; }
  if (v.dims) { if (fill.heightMm > v.dims.depthMm * 1.05) return { ml: null, why: 'Heaped above the rim: the shape can\'t tell. Enter grams or a household measure.' }; return { ml: frustumMl(v.dims, fill.heightMm), method: 'shape', label: 'rough, from its size' }; }
  return { ml: null, why: 'Capacity alone can\'t tell how much is in a part-filled bowl. Add fill marks, or enter grams.' };
}

/**
 * Grams from volume. Only with a documented density for this food AND preparation (g per ml, with its source):
 * the app has no density table yet, so this abstains unless one is given. A scale weight always wins.
 */
export function gramsFrom(ml, { density = null, scaleG = null } = {}) {
  if (pos(scaleG)) return { g: scaleG, method: 'scale', label: 'your scale' };
  if (!pos(ml)) return { g: null, why: 'No volume.' };
  if (!density || !pos(density.gPerMl) || !density.source) return { g: null, why: 'No documented density for this food yet. Use grams or a household measure.' };
  return { g: ml * density.gPerMl, method: 'density', label: `from volume × density (${density.source})` };
}

/**
 * A portion of a family recipe: nutrients per gram of the cooked dish from total ingredients and the cooked edible
 * yield. Oil is counted once: if the ingredients include it, it is not added again; unseen ghee, butter, sugar or
 * sauce is reported unknown, never guessed.
 */
export function recipePortion({ ingredients = [], cookedYieldG = null, portionG = null, extraOilSeen = false } = {}) {
  if (!pos(cookedYieldG) || !pos(portionG)) return { kcal: null, why: 'Need the cooked weight of the whole pot and of the portion.' };
  const kcal = ingredients.reduce((s, i) => s + (Number.isFinite(i.kcal) ? i.kcal : 0), 0);
  const hasOil = ingredients.some(i => i.oil);
  const share = portionG / cookedYieldG;
  return { kcal: kcal * share, share, oilCounted: hasOil, unknowns: hasOil ? [] : [extraOilSeen ? 'oil or ghee seen but not in the recipe' : 'oil or ghee not listed'] };
}

/** Round a portion result for display, with its biggest uncertainty and a qualitative label (no false range). */
export function present({ g = null, ml = null, method, label, unknowns = [] } = {}) {
  const r = (x, k) => (Number.isFinite(x) ? Math.max(k, Math.round(x / k) * k) : null);
  const biggest = unknowns[0] || (method === 'shape' ? 'the bowl\'s shape is estimated from its size' : method === 'density' ? 'the density of this food as cooked' : method === 'marks' ? 'how level the food sits' : method === 'scale' ? null : 'portion size');
  const qual = method === 'scale' ? 'weighed' : method === 'marks' ? 'fair estimate' : 'rough estimate';
  return { g: r(g, ROUND_G), ml: r(ml, ROUND_ML), label, quality: qual, biggestUncertainty: biggest, range: null, validation: method === 'scale' ? null : VALIDATION, edit: true };
}

/** Cache key: account, capture, vessel revision, recipe revision, portion and model version (brief §7.5). */
export const cacheKey = ({ uid, captureId, vessel, recipe = null, portion }) => [uid, captureId, `${vessel.id}@${vessel.rev}`, recipe ? `${recipe.id}@${recipe.rev}` : '-', portion, MODEL_VERSION].join(':');
export function cached(S, k) { return S.bowls?.cache?.[k] || null; }
export function remember(S, k, result) { ((S.bowls ||= { vessels: [] }).cache ||= {})[k] = result; return result; }
