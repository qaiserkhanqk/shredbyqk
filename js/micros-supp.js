// Supplements beside the food figures on the "Vitamins and minerals" card (five-star roadmap batch 4: micronutrients,
// 25 Dec 2026). Pure: no DOM, no storage. Unit test: tests/micros-supp.test.mjs. Screen: js/micros-ui.js.
//
// Why: Cronometer counts a logged supplement towards the day. Shred kept the two apart: the card read food only, and
// "Check what I take" (js/suppcheck.js) read supplements only, although several upper levels are set for food and
// supplements TOGETHER. A member on a calcium tablet who also eats a lot of dairy saw no line on either screen.
//
// SWITCH: launch switch `microsSupplements` (js/launch-flags.js), OFF by default. Off: the card is exactly as before.
//
// What this file does:
//  - suppByNutrient(): the member's own confirmed supplements, per card nutrient, from the totals that
//    js/suppcheck.js assess() already adds up (same reader, same units, same "an unclear amount is a gap, never 0").
//  - suppLine(): one plain line for a nutrient's detail: what the supplements add, named by product. The row's own
//    figure stays FOOD ONLY. The two are never merged into one number on the row, because they are not like for like
//    (a label amount is what is in the tablet; the food figure is added up from raw recipe ingredients).
//  - combinedOver(): food and supplements together against an upper level, only where the published level is for
//    both together, and only where the card can read the food (the 60% rule of js/micros.js).
//
// What it will not do:
//  - Suggest, dose or judge a supplement (supplements policy: food first; js/suppcheck.js owns every verdict).
//  - Vitamin A: the food figure is retinol activity (it includes carotene from vegetables) and the upper level is for
//    preformed retinol only, so the two cannot be added. Left out.
//  - Magnesium and folic acid: their upper levels are for supplements alone (js/suppcheck.js, basis 'supplements'),
//    which "Check what I take" already checks. No combined line.
//  - Under 18, and in pregnancy or while breastfeeding: no combined line. The adult levels do not apply under 18, and
//    in pregnancy the doctor or midwife decides (the same rule as js/supplements.js doseGate).
//
// Upper levels used, each already held and sourced elsewhere in the app (nothing new is introduced here):
//  - calcium, zinc, selenium, iron: js/micro-notes.js UPPER (the stricter of NASEM and EFSA; the card's own levels).
//  - vitamin D 100 µg, vitamin E 300 mg, vitamin B6 12 mg: js/suppcheck.js TABLE (EFSA, basis 'total').
import { NUTRIENTS, lifeStageOf, lower } from './micros.js';
import { UPPER, upperFor } from './micro-notes.js';
import { TABLE } from './suppcheck.js';

/** js/suppcheck.js TABLE id -> card nutrient key. Vitamin A is deliberately absent (see the head of this file). */
export const SUPP_KEY = Object.freeze({ iron: 'fe', calcium: 'ca', magnesium: 'mg', zinc: 'zn', selenium: 'se', vitc: 'vitC', vitd: 'vitD', vite: 'vitE', b6: 'b6', b12: 'b12', folate: 'fol' });
const NU = Object.fromEntries(NUTRIENTS.map(n => [n.key, n]));
const fmt = n => (n >= 100 ? Math.round(n).toLocaleString('en') : (Math.round(n * 10) / 10).toString());

/**
 * The member's supplements per card nutrient.
 * @param totals js/suppcheck.js assess().totals: [{ key, amount, unit, sources: [product], gaps }]
 * @returns { [nutrientKey]: { amount, unit, atLeast, sources } }. A total whose unit is not the card's unit for that
 *          nutrient is left out (never converted by guesswork).
 */
export function suppByNutrient(totals = []) {
  const out = {};
  for (const t of totals || []) {
    const key = SUPP_KEY[t?.key], nu = NU[key];
    if (!nu || !(t.amount > 0) || t.unit !== nu.unit) continue;
    out[key] = { amount: t.amount, unit: nu.unit, atLeast: t.gaps > 0, sources: [...(t.sources || [])] };
  }
  return out;
}

/** "Your supplements add about 25 µg a day (Vitamin D3). This is not in the food figure above." or '' */
export function suppLine(key, supp = {}) {
  const s = supp?.[key]; if (!s) return '';
  const from = s.sources.length ? ` (${s.sources.slice(0, 3).join(', ')}${s.sources.length > 3 ? ` and ${s.sources.length - 3} more` : ''})` : '';
  return `Your supplements add ${s.atLeast ? 'at least' : 'about'} ${fmt(s.amount)} ${s.unit} a day${from}. This is not in the food figure above.`;
}

/** The upper level for food and supplements together, or null: { ul, src }. */
export function totalUpper(key, p = {}) {
  if (UPPER[key]) { const ul = upperFor(key, p); return ul == null ? null : { ul, src: UPPER[key].src }; }
  const id = Object.keys(SUPP_KEY).find(k => SUPP_KEY[k] === key), row = TABLE.find(r => r.id === id);
  if (!row?.ul || row.ul.basis !== 'total' || row.unit !== NU[key]?.unit) return null;
  if (+p.age > 0 && +p.age < 18) return null; // adult levels only
  return { ul: row.ul.max, src: row.ul.who };
}

/**
 * Food and supplements together against an upper level.
 * @param res  js/micros.js dayMicros or weekMicros result
 * @param supp suppByNutrient() output
 * @param p    profile ({ age, sex, healthFlags… })
 * @returns [{ key, food, supp, total, ul, text }] : only nutrients where the FOOD figure is shown (60% rule), the
 *          member takes a supplement with it, and the two together pass the level. Food alone over the level is the
 *          existing js/micro-notes.js line, and a supplement alone over it is js/suppcheck.js's verdict; this adds
 *          only the case neither of them can see.
 */
export function combinedOver(res, supp = {}, p = {}) {
  if (+p.age > 0 && +p.age < 18) return [];
  const ls = lifeStageOf(p); if (ls.pregnant || ls.breastfeeding) return [];
  const out = [];
  for (const key of Object.keys(supp || {})) {
    const s = supp[key], f = res?.n?.[key], up = totalUpper(key, p), nu = NU[key];
    if (!up || !f?.shown || !(f.amount > 0)) continue;
    const total = f.amount + s.amount;
    if (!(total > up.ul) || f.amount > up.ul) continue; // food alone over: the existing food line already says so
    const more = s.atLeast || f.share < 0.9;
    out.push({ key, food: f.amount, supp: s.amount, total, ul: up.ul,
      text: `Your food log shows about ${fmt(f.amount)} ${nu.unit} of ${lower(nu.label)} and your supplements add ${fmt(s.amount)} ${nu.unit}: ${more ? 'at least' : 'about'} ${fmt(total)} ${nu.unit} together, above the upper level of ${fmt(up.ul)} ${nu.unit} a day for food and supplements together (${up.src}). Recipe figures are rough. Check the supplement dose with a pharmacist or doctor.` });
  }
  return out;
}
