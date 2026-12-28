// Portion arithmetic for Nutrition (QK final brief §6, 19 Dec 2026). Pure functions, tested in tests/portion.test.mjs.
//
// The defect this replaces: a shared photo's "A quarter" was rounded to the nearest half serving with a floor of one
// half, so one serving × ¼ became ½ (twice the food), and − on the card or in the portion sheet pushed ¼ back up to ½.
// Rules now:
//   • A share ("All", "Half", "A quarter", "One serving") is applied to the ORIGINAL amount the photo read, once. Tapping
//     Half and then A quarter gives a quarter of the original, never a quarter of the half.
//   • Nothing is rounded to half servings after a fraction: ¼ stays 0.25 through the calculation, the review card, the
//     saved entry, sync, editing and the weekly report (those all read opts.servings and the entry's own numbers).
//   • Weighed or typed grams scale with the same fraction from the original grams.
//   • − and + move half a serving; below one serving − goes to ¼ and stops there, so − never increases an amount.
export const SERVING_STEP = 0.5;
export const SERVING_MIN = 0.25; // [J] the smallest amount the labels can show (fmtN in js/nutrition.js shows quarters)
export const SERVING_MAX = 20;
export const SHARES = Object.freeze([['1', 'All'], ['0.5', 'Half'], ['0.25', 'A quarter'], ['one', 'One serving']]);

const fin = v => Number.isFinite(v) && v > 0;
// Binary-exact quarters stay exact; anything else is kept to 4 decimals so repeated edits cannot drift.
const tidy = v => Math.round(v * 1e4) / 1e4;

/** The fraction a share button means: 'one' is one serving whatever the photo saw; '1', '0.5', '0.25' are fractions. */
export function shareFraction(share) {
  if (share === 'one') return 'one';
  const f = +share;
  return fin(f) && f <= 1 ? f : null;
}

/**
 * The amount after a share. base: the photo's original { servings, grams? }. Returns { servings, grams? } built from
 * the original once, or null for an unknown share. One serving sets one serving (and drops grams the photo implied).
 */
export function applyShare(base, share) {
  const f = shareFraction(share);
  if (f === null || !base || !fin(base.servings)) return null;
  if (f === 'one') return { servings: 1 };
  const out = { servings: tidy(base.servings * f) };
  if (fin(base.grams)) out.grams = tidy(base.grams * f);
  return out;
}

/**
 * One tap of − or +. cur: the servings now; dir: −1 or +1; unit: a menu item's base servings (1 for most foods).
 * Never returns more than cur for −, never less for +; null when nothing changes.
 */
export function stepServings(cur, dir, unit = 1) {
  const u = fin(unit) ? unit : 1, now = fin(cur) ? cur : u, lo = SERVING_MIN * u, hi = SERVING_MAX * u;
  let next;
  if (dir < 0) {
    next = now - SERVING_STEP * u;
    if (next < lo) next = now > lo ? lo : now; // ½ → ¼, and ¼ stays ¼
    if (next < SERVING_STEP * u && now > SERVING_STEP * u) next = SERVING_STEP * u; // 0.75 → ½, not ¼ (half steps above ½)
  } else {
    next = Math.min(hi, now + SERVING_STEP * u);
    if (now < SERVING_STEP * u && next > SERVING_STEP * u) next = SERVING_STEP * u; // ¼ → ½ (mirror of ½ → ¼)
  }
  next = tidy(next);
  return next === tidy(now) ? null : next;
}

/**
 * A typed amount ("2", "1.5", "1,5", "٢"), to the nearest quarter because that is what the label can show: 1.3 counted
 * as 1.3 under a label saying 1¼ would not add up. unit: a menu item's base servings. null while nothing usable is typed.
 */
export function typedServings(text, unit = 1) {
  const u = fin(unit) ? unit : 1;
  const t = String(text ?? '').trim().replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 0x6F0).replace(/[,٫]/, '.');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t) || !fin(+t)) return null;
  return tidy(Math.min(SERVING_MAX, Math.max(SERVING_MIN, Math.round(+t * 4) / 4)) * u);
}

/** Grams that went with an amount, scaled to a new amount (typed grams in the portion sheet). */
export function scaleGrams(grams, from, to) {
  if (!fin(grams) || !fin(from) || !fin(to)) return grams ?? null;
  return tidy(grams * to / from);
}

/** The nutrients of an entry scaled by a factor (for a check in tests and the review card's totals). */
export const scaleNutrients = (e, k) => ({ kcal: e.kcal * k, protein: e.protein * k, carbs: e.carbs * k, fat: e.fat * k });
