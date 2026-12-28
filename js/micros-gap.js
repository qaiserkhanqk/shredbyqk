// Foods that would add to a nutrient the member's own log runs under (five-star roadmap batch 4: micronutrients,
// 25 Dec 2026). Pure: no DOM, no storage. Unit test: tests/micros-gap.test.mjs. Screen: js/micros-ui.js.
//
// Why: Cronometer's "Oracle" suggests foods for the nutrients a diary is short of. Shred listed the richest dishes for
// any nutrient the member tapped, but never tied it to HER week, and never offered plain foods (an egg, dahi, a banana).
//
// SWITCH: launch switch `microsGapFoods` (js/launch-flags.js), OFF by default. Off: the card is exactly as before.
//
// What it does:
//  - gaps(): which of the eight main nutrients (js/micros-main.js MAIN) ran under the reference amount on the 7-day
//    average, by the rule below.
//  - foodsFor(): for one nutrient, the everyday foods with the most of it in one usual portion, from the app's OWN
//    plan food list (js/dietplan.js FOODS: the eggs, dahi, daal, roti, fruit and home dishes QK's plans are built from),
//    each at the portion the plan itself starts from. Every figure is added up from the same USDA rows the card uses
//    (js/microdata.js). Nothing is estimated and no new value is introduced here. The far longer dish list
//    (js/micros.js richIn) stays where it was, under each row: ranked by amount alone it leads with party dishes
//    (a whole lamb sajji), which is no help to someone planning tomorrow's breakfast.
//  - A food is listed only when ingredients with a figure for that nutrient make up 80% of its calories
//    (RICH_MIN_SHARE, the card's existing rule for ranking a dish), and never when one portion alone would pass the
//    adult upper level for that nutrient (js/micro-notes.js upperFor).
//  - gapFoods(): the two together, for the card.
//
// The rule for "under" ([J], judgement, 25 Dec 2026). A nutrient counts only when ALL of these hold:
//  - the 7-day average exists (3 complete food days, js/micros.js WEEK_MIN_DAYS);
//  - foods with a figure for it make up at least 90% of the logged energy (PARTIAL_UNDER). Between 60% and 90% the card
//    shows "at least", and a floor cannot be called under anything;
//  - the average is below GAP_UNDER (80%) of the reference amount. Reasoning for 80%: the US reference bodies set most
//    RDAs at about 1.2 times the average requirement, so 0.8 of the RDA is roughly that average requirement. The app
//    holds no table of average requirements, and two of the eight (potassium, and vitamin D in practice) do not follow
//    that pattern, so this is labelled judgement, not a published cut-off.
// It is a statement about the FOOD LOG against a general reference amount. It is never a statement about the body:
// the card says so, and no line uses the words low, lacking or short of for the member herself.
//
// Safety (each rule only removes a suggestion):
//  - Food first: this file never names a supplement, a dose or a product (QK's supplements policy).
//  - The member's diet, allergies, halal setting and condition food rules are applied through `allow(ref)`, the same
//    check every other suggestion in Nutrition uses (js/dietplan.js refAllowed with js/nutrition-conditions.js rules).
//  - Kidney disease: no food is suggested for any nutrient ([J], in line with the existing guard "Your kidney doctor
//    or dietitian sets your real amounts", KDIGO 2024, PMID 38490803). One line says why.
//  - A blood-pressure medicine that can raise potassium: no potassium foods (the existing guard, ESC 2024,
//    PMID 39210715). Warfarin: no vitamin K foods (the existing guard, Violi 2016, PMID 26962786).
//  - Foods the condition guards already move to the back of the plan (`later`: salty dishes for blood pressure,
//    red meat for gout) are left out of these lists.
//  - Pregnancy: liver dishes are left out (js/micros.js offerRule, NHS advice on vitamin A).
//  - Whey powder and cooking oil are never listed: one is a supplement-type product, the other is not a food to eat more of.
import { NUTRIENTS, PARTIAL_UNDER, RICH_MIN_SHARE, entryMicros, lower } from './micros.js';
import { upperFor } from './micro-notes.js';
import { MAIN } from './micros-main.js';
import { FOODS, optsFor } from './dietplan.js';
import { lookup } from './nutrition.js';

export const GAP_UNDER = 0.8; // [J] see the head of this file
export const GAP_MAX_NUTRIENTS = 3; // [J] at most three nutrients at once, the furthest under first: a short list gets read
export const GAP_MAX_FOODS = 3; // [J] three foods per nutrient
const NU = Object.fromEntries(NUTRIENTS.map(n => [n.key, n]));
const NEVER = new Set(['whey', 'oil']); // see "Safety" above
const round = v => (v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);

/**
 * The main nutrients whose 7-day average is under the reference amount, furthest under first.
 * @param week      js/micros.js weekMicros() result
 * @param reference js/micros.js referenceFor() result
 * @returns [{ key, label, unit, amount, ref, pct }]
 */
export function gaps(week, reference, { keys = MAIN } = {}) {
  if (!week?.enough || !reference?.ref) return [];
  const out = [];
  for (const key of keys) {
    const x = week.n?.[key], ref = reference.ref[key], nu = NU[key];
    if (!nu || !x?.shown || !(ref > 0) || x.share < PARTIAL_UNDER) continue;
    if (!(x.amount < GAP_UNDER * ref)) continue;
    out.push({ key, label: nu.label, unit: nu.unit, amount: round(x.amount), ref, pct: Math.round(x.amount / ref * 100) });
  }
  return out.sort((a, b) => a.pct - b.pct);
}

/* ---------- the plan's own foods, each at the portion the plan starts from ---------- */
const portionOf = f => (f.min > 0 ? f.min : f.step);
function portionLabel(f, a) {
  if (f.unit === 'g') return `${Math.round(a)} g${f.dry ? ' dry' : f.raw ? ' raw' : ''}`;
  if (f.unit === 'ml') return `${Math.round(a)} ml`;
  const c = a * (f.count || 1); // count: pieces in one serving (reshmi kebab: 2), as js/dietplan.js describe() counts them
  const n = c === 0.5 ? 'half a' : String(c), unit = c > 1 && !['katori', 'tsp'].includes(f.unit) ? f.unit + 's' : f.unit;
  return `${n} ${unit}`;
}
let TABLE_ = null;
function planTable() {
  if (TABLE_) return TABLE_;
  TABLE_ = [];
  for (const f of Object.values(FOODS)) {
    if (NEVER.has(f.id)) continue;
    const a = portionOf(f), m = entryMicros({ ref: f.ref, opts: optsFor(f.id, a), name: f.name });
    if (m.kcal > 0) TABLE_.push({ id: f.id, ref: f.ref, name: f.name, portion: portionLabel(f, a), kcal: m.kcal, n: m.n, kn: m.kn });
  }
  return TABLE_;
}
const search = name => name.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*\/.*$/, '').replace(/,.*$/, '').trim();

/**
 * Foods with the most of one nutrient per usual portion: [{ name, portion, amount, unit, find }], most first.
 * @param key   nutrient key
 * @param allow (ref) => boolean: the member's diet, allergy, halal and condition rules. A ref it refuses is left out.
 * @param later Set of plan-food ids the condition guards hold back (js/nutrition-conditions.js guardsOf().later)
 * @param offer js/micros.js offerRule(profile): keeps liver dishes out in pregnancy
 * @param profile for the upper-level check (under 18 the app holds no level, so that check does not apply)
 */
export function foodsFor(key, { allow = () => true, later = new Set(), offer = { allow: () => true }, profile = {}, max = GAP_MAX_FOODS } = {}) {
  const nu = NU[key]; if (!nu) return [];
  const out = [], ul = upperFor(key, profile);
  for (const r of planTable()) {
    if (later.has(r.id) || !(r.n[key] > 0) || (r.kn[key] || 0) / r.kcal < RICH_MIN_SHARE) continue;
    if (r.ref.t === 'dish' && !offer.allow(r.ref.id)) continue;
    if (!allow(r.ref)) continue;
    if (ul != null && r.n[key] > ul) continue; // one portion alone over the adult upper level: never offered
    out.push({ name: r.name, portion: r.portion, amount: r.n[key], unit: nu.unit, find: search(lookup(r.ref)?.name || r.name) }); // find: the name the food search knows it by
  }
  return out.sort((a, b) => b.amount - a.amount).slice(0, max).map(x => ({ ...x, amount: round(x.amount) }));
}

export const GAP_INTRO = 'This compares your food log with general reference amounts. It cannot show what your body absorbs or stores: only a blood test and a doctor can.';
export const GAP_KIDNEY = 'With kidney disease, your kidney doctor or dietitian sets what you eat, so no foods are suggested here.';
export const GAP_POTASSIUM = 'Your blood-pressure medicine can raise potassium, so no potassium foods are suggested. Ask your doctor.';
export const GAP_WARFARIN = 'With warfarin, vitamin K foods are best kept steady from week to week, so none are suggested. Ask your clinic.';
// NIH Office of Dietary Supplements, Vitamin D fact sheet for health professionals: few foods naturally hold vitamin D,
// and the skin makes it in sunlight. So a food figure under the reference amount is the usual case, and the line says so.
export const GAP_VITD = 'Few foods hold much vitamin D, and the skin makes it in sunlight, so a food figure under the reference amount is common.';

/**
 * The block for the card.
 * @param week, reference  as gaps()
 * @param o { allow(ref), guards (js/nutrition-conditions.js guardsOf()), offer (js/micros.js offerRule()), profile }
 * @returns { days, items: [{ key, label, unit, amount, ref, pct, text, note, foods }], notes: [string], more: number }
 *          items is empty when nothing is under, when there is no 7-day average, and with kidney disease.
 */
export function gapFoods(week, reference, { allow = () => true, guards = null, offer = { allow: () => true }, profile = {} } = {}) {
  const all = gaps(week, reference), out = { days: week?.days || 0, items: [], notes: [], more: 0 };
  if (!all.length) return out;
  const flags = guards?.flags || new Set(), later = new Set(guards?.later || []);
  if (flags.has('kidney')) { out.notes.push(GAP_KIDNEY); return out; }
  for (const g of all) {
    if (out.items.length >= GAP_MAX_NUTRIENTS) { out.more++; continue; }
    const text = `${g.label}: about ${g.amount} ${g.unit} a day on average, of ${g.ref} ${g.unit}.`;
    let foods = [], note = '';
    if (g.key === 'k' && guards?.noPotassiumPush) note = GAP_POTASSIUM;
    else if (g.key === 'vitK' && flags.has('warfarin')) note = GAP_WARFARIN;
    else {
      foods = foodsFor(g.key, { allow, later, offer, profile });
      if (g.key === 'vitD') note = GAP_VITD;
      else if (!foods.length) note = `No food in the app that fits your food choices has a full ${lower(g.label)} figure.`;
    }
    out.items.push({ ...g, text, note, foods });
  }
  return out;
}
