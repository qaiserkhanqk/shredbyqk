// Fibre, iron and vitamin B12 in the meal plan (23 Dec 2026, build 2: nutrition). Pure: no DOM, no storage.
//
// The plan solver (js/dietplan.js) lands each meal on calories and protein, then carbohydrate and fat. It knew nothing
// about fibre, iron or B12. This file adds two things and changes no amount of any food:
//
//   1. For vegetarian, eggetarian and vegan plans ONLY: among a meal's options that are LEVEL with the one leading
//      (within 5% of the meal's calories and within 3 g of its protein), the option with more iron and B12 leads, then
//      the one with more fibre. Options that are not level never move, so the day's calories and protein stay where the
//      solver put them (to within that 5% / 3 g). For everyone else the plan is returned untouched: same object, same
//      order (tests/nutrition-build2.test.mjs proves it for every diet that eats meat).
//      Why vegetarians: plant (non-haem) iron is absorbed less well, and B12 is found naturally only in animal foods
//      (NIH Office of Dietary Supplements fact sheets for iron and vitamin B12, health-professional versions).
//      [J] the 5% and 3 g "level" band: 3 g is the band js/dietplan.js already uses for vegetarian protein ties.
//   2. One line under any plan: the day's fibre against the Adequate Intake (js/micros-main.js fibreRef), and for
//      vegetarian plans iron and B12 against the reference amounts (js/micros.js referenceFor). Figures follow the
//      card's own rule: a nutrient is shown only when ingredients with a figure make up 60% of the plan's calories.
//
// What it will not do: name a supplement or a dose (supplements policy: food first; the Supplements card is the one
// place for that), or call anyone low. The B12 sentence for vegans points to fortified foods and the doctor.
import { estimate, lookup } from './nutrition.js';
import { entryMicros, referenceFor, MIN_SHARE } from './micros.js';
import { fibreRef } from './micros-main.js';

export const VEG = Object.freeze(['veg', 'eggetarian', 'vegan']);
export const LEVEL_KCAL = 0.05, LEVEL_PROTEIN_G = 3;

/** Fibre (g), iron (mg) and B12 (µg) of one plan option, with the calories each figure covers. */
export function optionMicros(o) {
  const out = { fibre: 0, fe: 0, b12: 0, kcal: 0, knFe: 0, knB12: 0 };
  for (const it of o?.items || []) {
    if (!it?.ref) continue;
    const e = lookup(it.ref) ? estimate(it.ref, it.opts || {}) : null;
    out.fibre += e?.fibre || 0;
    const m = entryMicros({ ref: it.ref, opts: it.opts || {}, kcal: it.kcal, name: it.name });
    out.kcal += m.kcal; out.fe += m.n.fe || 0; out.b12 += m.n.b12 || 0; out.knFe += m.kn.fe || 0; out.knB12 += m.kn.b12 || 0;
  }
  return out;
}
const level = (o, lead, m) => Math.abs(o.total.kcal - lead.total.kcal) <= LEVEL_KCAL * Math.max(m.target?.kcal || lead.total.kcal, 1) && Math.abs(o.total.protein - lead.total.protein) <= LEVEL_PROTEIN_G;
/**
 * Vegetarian plans: level options lead by iron + B12 (each as a share of the adult reference), then fibre.
 * Returns the same plan object. Any other diet: returned untouched.
 */
export function rankForMicros(plan, profile = {}) {
  if (!plan?.meals || !VEG.includes(plan.answers?.diet)) return plan;
  // Under 14 referenceFor holds no table: the ordering then uses the adult women's RDAs (iron 18 mg, B12 2.4 µg; IOM
  // DRI 2001 and 1998, the same figures as js/micros.js REF). They only order the options; nothing is shown from them.
  const ref = referenceFor(profile).ref || { fe: 18, b12: 2.4 };
  for (const m of plan.meals) {
    const os = m.options || []; if (os.length < 2) continue;
    const lead = os[0], score = new Map(os.map(o => { const x = optionMicros(o); return [o, { s: x.fe / ref.fe + x.b12 / ref.b12, fibre: x.fibre }]; }));
    const lv = os.filter(o => level(o, lead, m)); if (lv.length < 2) continue;
    const best = lv.map((o, i) => ({ o, i })).sort((a, b) => (score.get(b.o).s - score.get(a.o).s) || (score.get(b.o).fibre - score.get(a.o).fibre) || a.i - b.i)[0].o;
    if (best !== lead && score.get(best).s > score.get(lead).s + 0.02) os.unshift(...os.splice(os.indexOf(best), 1)); // [J] a difference under 2% of a day's reference is noise
  }
  return plan;
}

/** The plan day's fibre, iron and B12 from each meal's first option: { fibre, fe, b12, feShown, b12Shown, kcal }. */
export function planMicros(plan) {
  const t = { fibre: 0, fe: 0, b12: 0, kcal: 0, knFe: 0, knB12: 0 };
  for (const m of plan?.meals || []) { const o = m.options?.[0]; if (!o) continue; const x = optionMicros(o); for (const k of Object.keys(t)) t[k] += x[k]; }
  return { fibre: t.fibre, fe: t.fe, b12: t.b12, kcal: t.kcal, feShown: t.kcal > 0 && t.knFe / t.kcal >= MIN_SHARE, b12Shown: t.kcal > 0 && t.knB12 / t.kcal >= MIN_SHARE };
}
const r1 = v => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
/**
 * Lines for under the plan: [{ id, text }]. Never a calorie number (works in calorie-free mode).
 * fibre for everyone; iron and B12 for vegetarian plans.
 */
export function planMicroLines(plan, profile = {}, { tip = false } = {}) {
  if (!plan?.meals?.some(m => m.options?.length)) return [];
  const x = planMicros(plan), out = [], fr = fibreRef(profile), partial = plan.meals.some(m => m.out);
  if (x.fibre > 0) out.push({ id: 'fibre', text: `Fibre in this plan: about ${Math.round(x.fibre)} g${fr ? ` (a common aim is ${fr} g a day)` : ''}${partial ? ', not counting the meal out' : ''}.${tip && fr && !partial && x.fibre < fr - 3 ? ' A fruit, a salad or a bowl of daal closes the gap.' : ''}` }); // tip: left out with kidney disease, potassium-raising tablets or IBS
  if (VEG.includes(plan.answers?.diet)) {
    const ref = referenceFor(profile).ref, bits = [];
    if (x.feShown) bits.push(`iron about ${r1(x.fe)} mg${ref ? ` of ${ref.fe} mg` : ''}`);
    if (x.b12Shown) bits.push(`vitamin B12 about ${r1(x.b12)} µg${ref ? ` of ${ref.b12} µg` : ''}`);
    if (bits.length) out.push({ id: 'veg', text: `From the recipes: ${bits.join(', ')}. Meals of the same size and protein lead with the one that has more of both.` });
    out.push({ id: 'vegWhy', text: plan.answers.diet === 'vegan'
      ? 'Plants hold almost no vitamin B12. Fortified foods carry it; ask your doctor about a B12 check. Lemon or fruit with daal helps iron.'
      : (l => (l ? `${l[0].toUpperCase()}${l.slice(1)} ${/ and /.test(l) ? 'carry' : 'has'} vitamin B12. ` : ''))([['milk and dahi', 'dairy'], ['eggs', 'egg']].filter(([, k]) => !(plan.answers.avoid || []).includes(k)).map(x => x[0]).join(' and ')) + 'Lemon or fruit with daal and chana helps your body take up their iron.' });
  }
  return out;
}
