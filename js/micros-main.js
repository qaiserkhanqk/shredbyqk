// The short view of the vitamins and minerals card (23 Dec 2026, build 2: nutrition). Pure: no DOM, no storage.
//
// Why: the card listed 19 nutrients in one go and said nothing about salt or fibre. Cronometer leads with the few most
// people ask about; this does the same, and keeps the full list one tap away.
//
//   MAIN     The eight shown first: iron, calcium, vitamin D, vitamin B12, folate, potassium, magnesium, zinc. [J] These
//            are the ones a food log most often shows short in the general population, and the ones the app's own Brain
//            hooks talk about (js/brain-hooks.js). The other eleven are unchanged, under "All vitamins and minerals".
//   Fibre    Added up from the same recipes as the calories (js/nutrition.js, USDA). Reference: 14 g per 1,000 kcal,
//            the Adequate Intake of the Dietary Reference Intakes (Institute of Medicine 2005), which is 25 g a day for
//            women and 38 g for men aged 19–50 at the reference energy intakes. Shown against those two day figures so
//            no calorie number is needed (calorie-free mode, js/nocal.js).
//   Sodium   A FLOOR, never a total. The recipes hold no figure for salt added in the pot or at the table, and nobody
//            can know it from a log. What CAN be added up is the sodium the ingredients carry themselves (USDA rows in
//            js/microdata.js): bread, cheese, milk, meat, vegetables. So the line reads "at least N mg from the foods
//            themselves", says plainly that cooking and table salt are not in it, and gives the public guide beside it
//            (under 2,000 mg sodium = 5 g salt a day: WHO 2012; ESC 2024, PMID 39210715). 1 g of salt holds 393 mg of
//            sodium (23.0 / 58.4, the atomic weights), so salt g = sodium mg × 2.54 / 1000.
//            No estimate of cooking salt is made: an invented teaspoon would be a made-up number.
//            25 Dec 2026, switch microsPackagedSodium (off by default): a scanned packaged food adds the sodium its
//            own label declares (salt ÷ 2.5: Regulation (EU) No 1169/2011, Annex I; js/nutrition.js estimateProduct).
//            The day is still a floor, because cooking and table salt are still not in it.
import { ING, ingredientsOf, lookup, estimate } from './nutrition.js';
import { ingMicro } from './micros.js';

export const MAIN = Object.freeze(['fe', 'ca', 'vitD', 'b12', 'fol', 'k', 'mg', 'zn']);
export const isMain = key => MAIN.includes(key);
/** Rows split for the card: { main: [...in MAIN order], rest: [...the original order] }. */
export function splitRows(rows = []) {
  return { main: MAIN.map(k => rows.find(r => r.key === k)).filter(Boolean), rest: rows.filter(r => !isMain(r.key)) };
}

/* ---------- sodium: the floor ---------- */
export const SODIUM_GUIDE_MG = 2000; // WHO 2012 sodium guideline; ESC 2024 (PMID 39210715)
export const SALT_PER_SODIUM = 2.54; // g of salt per g of sodium (58.44 / 22.99)
export const saltG = sodiumMg => Math.round(sodiumMg * SALT_PER_SODIUM / 100) / 10;
/**
 * Sodium the logged ingredients carry themselves. entries: the day's log entries.
 * Returns { mg, share (0–1 of the logged calories whose ingredients have a sodium figure), kcal, packMg }.
 * A food the app cannot break into ingredients adds nothing and lowers the share; it is never counted as zero.
 *
 * packaged (25 Dec 2026, switch microsPackagedSodium, off by default): a scanned packaged food adds the sodium its own
 * label declares (the entry's sodiumMg, kept at logging time; for an older entry, worked out again from the saved
 * product). A label's figure is the whole product, salt included, so it is a real amount, not a floor; the day stays
 * a floor because cooking and table salt are still not in it. A product whose label gives no salt figure adds nothing
 * and lowers the share, as before. packMg is the part of mg that came from labels.
 */
export function sodiumFloor(entries = [], { packaged = false } = {}) {
  let mg = 0, kcal = 0, held = 0, packMg = 0;
  for (const e of entries || []) {
    if (!e?.ref) continue;
    const logged = Number.isFinite(+e.kcal) ? +e.kcal : 0;
    const parts = e.official ? null : ingredientsOf(e.ref, e.opts || {});
    if (!parts || !parts.length) {
      kcal += logged;
      const na = packaged ? labelSodium(e) : null;
      if (na != null) { mg += na; packMg += na; held += logged; }
      continue;
    }
    for (const [id, g] of parts) {
      if (!(g > 0) || !ING[id]) continue;
      const kc = ING[id][1] * g / 100, na = ingMicro(id)?.n?.na;
      kcal += kc;
      if (na != null) { mg += na * g / 100; held += kc; }
    }
  }
  return { mg, kcal, share: kcal > 0 ? held / kcal : 0, packMg };
}
/** Sodium (mg) a scanned product's label declares for this log entry, or null when the label gives none. */
export function labelSodium(e) {
  if (e?.ref?.t !== 'bc') return null;
  if (Number.isFinite(e.sodiumMg) && e.sodiumMg >= 0) return +e.sodiumMg;
  const na = lookup(e.ref) ? estimate(e.ref, e.opts || {})?.sodiumMg : null;
  return Number.isFinite(na) && na >= 0 ? na : null;
}
/** Average of several days' floors (the 7-day view). */
export function sodiumFloorDays(days = [], o = {}) {
  const f = days.map(d => sodiumFloor(d, o)).filter(x => x.kcal > 0); if (!f.length) return { mg: 0, kcal: 0, share: 0, packMg: 0 };
  const kcal = f.reduce((a, x) => a + x.kcal, 0);
  return { mg: f.reduce((a, x) => a + x.mg, 0) / f.length, kcal: kcal / f.length, share: kcal > 0 ? f.reduce((a, x) => a + x.share * x.kcal, 0) / kcal : 0, packMg: f.reduce((a, x) => a + x.packMg, 0) / f.length };
}
export const SODIUM_NOT_COUNTED = 'Salt added in cooking or at the table is not counted, so your real figure is higher.';
/** The sodium line: { state: 'floor' | 'gap', text }. Under 60% read (the card's own rule): no number. */
export function sodiumLine(floor, { minShare = 0.6 } = {}) {
  if (!floor || !(floor.kcal > 0) || floor.share < minShare) return { state: 'gap', text: 'not in our data. The recipes do not record the salt added in cooking or at the table.' };
  const mg = Math.round(floor.mg / 10) * 10, pack = Math.round((floor.packMg || 0) / 10) * 10;
  if (pack > 0) return { state: 'floor', mg, packMg: pack, text: `at least ${mg.toLocaleString('en')} mg (about ${saltG(mg)} g of salt): ${pack.toLocaleString('en')} mg from the labels of packaged food you logged, the rest from the foods themselves. ${SODIUM_NOT_COUNTED}` };
  return { state: 'floor', mg, text: `at least ${mg.toLocaleString('en')} mg from the foods themselves (about ${saltG(mg)} g of salt). ${SODIUM_NOT_COUNTED}` };
}

/* ---------- fibre ---------- */
// Adequate Intake, g a day (Institute of Medicine 2005, DRI for fibre: 14 g per 1,000 kcal). [men, women].
const FIBRE_AI = [[38, 26], [38, 25], [38, 25], [30, 21], [30, 21]]; // 14–18, 19–30, 31–50, 51–70, 71+
export function fibreRef(p = {}) {
  const age = +p.age, band = !age ? 1 : age <= 18 ? 0 : age <= 30 ? 1 : age <= 50 ? 2 : age <= 70 ? 3 : 4;
  if (age && age < 14) return null;
  return FIBRE_AI[band][p.sex === 'female' ? 1 : 0];
}
const fibreOfEntry = e => (Number.isFinite(+e?.fibre) && e.fibre != null ? +e.fibre : e?.ref && lookup(e.ref) ? (estimate(e.ref, e.opts || {})?.fibre ?? null) : null);
/** Fibre of a day: { g, known (entries with a figure), of (entries) }. An entry with no fibre figure adds nothing. */
export function fibreDay(entries = []) {
  let g = 0, known = 0, of = 0;
  for (const e of entries || []) { if (!e?.ref) continue; of++; const f = fibreOfEntry(e); if (f != null) { g += f; known++; } }
  return { g, known, of };
}
export function fibreLine(f, ref) {
  if (!f || !f.of) return { state: 'gap', text: 'nothing logged' };
  if (!f.known) return { state: 'gap', text: 'not in our data' };
  const g = Math.round(f.g);
  return { state: 'shown', g, pct: ref ? Math.min(100, Math.round(f.g / ref * 100)) : null, text: `${g} g${ref ? ` of ${ref} g` : ''}${f.known < f.of ? ', at least' : ''}` };
}

/* ---------- the "Why?" fold ---------- */
export const WHY_MAIN = 'These eight come first because they are the ones most people ask about. The other eleven are under "All vitamins and minerals".';
export const WHY_FIBRE = 'Fibre: the Adequate Intake (Institute of Medicine, 2005) is 25 g a day for women and 38 g for men, a little less after 50.'; // no energy figure in the wording: this card is the same in calorie-free mode
export const WHY_SODIUM_PACK = 'Packaged food: the salt on the label, turned into sodium (salt divided by 2.5, the rule food labels use). A label with no salt figure adds nothing.';
export const WHY_SODIUM = 'Sodium: the guide is under 2,000 mg a day, which is 5 g of salt (World Health Organization, 2012). We can only add up the sodium that foods carry themselves. Nobody can read cooking salt from a log, so we do not guess it.';
