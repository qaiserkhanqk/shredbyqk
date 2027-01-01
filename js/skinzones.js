// The Skin page's first card (QK 2026-12-10, "take a picture" skin check): the latest check as a four-zone map
// (forehead, nose, cheeks, chin) with visible shine, pigmentation, redness and small red spots per zone, and a short "use / avoid"
// list. Pure; the pixel maths is js/skincheck.js, suggestions js/skincare.js. Cosmetic only: these are what the
// camera sees in one photo, never a diagnosis. Tested by tests/skinzones.test.mjs.
import { scoreOf, isHeld } from './skinheld.js';
export const MAP_ZONES = Object.freeze([
  { id: 'forehead', label: 'Forehead', from: ['forehead'] },
  { id: 'nose', label: 'Nose', from: ['nose'] },
  { id: 'cheeks', label: 'Cheeks', from: ['cheekL', 'cheekR'] },
  { id: 'chin', label: 'Chin', from: ['chin'] },
]);
// Plain names people use. Pigmentation = dark spots or uneven tone, whichever shows more.
export const COLS = Object.freeze([
  // ids kept for saved data; labels say what a camera sees (QK final brief, 19 Dec 2026: "Oil" → "Visible shine", and
  // red spots are never called breakouts).
  { id: 'oil', label: 'Visible shine', signs: ['shine'] },
  { id: 'pigment', label: 'Pigmentation', signs: ['spots', 'tone'] }, // not shown since 1 Jan 2027 (js/skinheld.js)
  { id: 'redness', label: 'Redness', signs: ['redness'] },
  { id: 'breakouts', label: 'Small red spots', signs: ['breakouts'], counted: true },
].filter(c => !c.signs.every(isHeld)));
/** 0–100 score → a word. Same cut-offs as the skin check bars (25 / 50 / 75). */
export const word = v => (v == null ? '–' : v >= 75 ? 'High' : v >= 50 ? 'Medium' : v >= 25 ? 'Some' : 'Low');

/** { zoneId: { oil, pigment, redness, breakouts } } with scores 0–100 (null = not seen) and the breakouts count. */
export function zoneTable(zones = {}) {
  const out = {};
  for (const Z of MAP_ZONES) {
    const zs = Z.from.map(id => zones[id]).filter(z => z?.scores);
    const row = {};
    for (const C of COLS) {
      const v = zs.flatMap(z => C.signs.map(s => scoreOf(z, s))).filter(x => x != null);
      row[C.id] = v.length ? Math.max(...v) : null;
      if (C.counted) { const n = zs.map(z => z.counts?.breakouts).filter(x => x != null); row.breakoutCount = n.length ? n.reduce((a, b) => a + b, 0) : null; }
    }
    out[Z.id] = zs.length ? row : null;
  }
  return out;
}
/** The strongest sign in a zone, for the map colour: 0–100 or null. */
export const zoneLevel = row => (row ? Math.max(0, ...COLS.map(c => row[c.id] ?? 0)) : null);

/** Over the whole face: which columns stand out (score ≥ 40, or 3+ small red spots). */
export function standout(table) {
  const max = id => Math.max(-1, ...Object.values(table).filter(Boolean).map(r => r[id] ?? -1));
  const count = Object.values(table).filter(Boolean).reduce((a, r) => a + (r.breakoutCount || 0), 0);
  return { oil: max('oil') >= 40, pigment: max('pigment') >= 40, redness: max('redness') >= 40, breakouts: count >= 3 || max('breakouts') >= 40 };
}

/**
 * Short "use" and "avoid" lists. rec: js/skincare.js recommend() output (routine + ingredients, already safe for
 * pregnancy and under-18s). who: { pregnant, sensitive, type }. Lines are short; detail lives on the full check.
 */
export function useAvoid(rec, table, who = {}) {
  const use = [...(rec?.routine || []), ...(rec?.ingredients || [])].map(r => r.title.replace(/\s*[:(].*$/, '').replace(/, morning and night$/, ''));
  const s = table ? standout(table) : {}, avoid = [];
  // First, so the limit of five below can never cut it off (29 Dec 2026).
  if (who.pregnant) avoid.push('Retinoids (retinol, tretinoin) while pregnant or breastfeeding');
  else if (who.planning) avoid.push('Retinoids (retinol, tretinoin) while trying for a baby');
  if (s.oil || who.type === 'oily') avoid.push('Heavy oils and rich creams on oily areas');
  if (s.breakouts) avoid.push('Picking or squeezing spots');
  if (s.breakouts || s.oil) avoid.push('Harsh scrubs');
  if (s.redness || who.sensitive) avoid.push('Fragrance and alcohol-heavy toners');
  if (s.pigment) avoid.push('Sun without sunscreen; lemon or home bleaching');
  avoid.push('Very hot water on your face');
  return { use: [...new Set(use)].slice(0, 6), avoid: [...new Set(avoid)].slice(0, 5) };
}
