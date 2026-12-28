// What each condition pattern DOES to the plan once a dietitian has signed it (23 Dec 2026, build 2: nutrition).
//
// js/nutrition-conditions.js holds the 14 patterns and the review register. Until now an approved pattern could only
// re-order meal options (first / later). The figures written into the patterns (fibre per 1,000 kcal, even
// carbohydrate, extra energy in pregnancy and while breastfeeding, the sodium guide, saturated fat) were text only.
// This file turns each into a concrete, testable change, so that ONE signature in the register switches the whole
// pattern on with nothing left to build:
//
//   order        lead with / move back plan options (js/nutrition-conditions.js approvedTweaks; unchanged)
//   evenCarbs    among a meal's options that fit, the one closest to the meal's carbohydrate share leads (ADA 2026 Rec 5.28)
//   fibreAim     a fibre aim for the day, and among options that fit, the higher-fibre one leads on a tie
//   sodiumGuide  the sodium guide figure shown on the vitamins and minerals card (2,000 mg: ESC 2024, KDIGO 2024)
//   satFatNote   the saturated-fat line for the plan card (ESC/EAS 2019)
//   extraKcal    energy added to the day's target: pregnancy trimester 2 and 3, breastfeeding by months since the birth
//   mealNote     one plain line on the plan card (timing of a tablet, tea away from meals, glucose checks in Ramadan)
//
// Every function takes `approved` (default: the real register). With the real register EMPTY, every function here
// returns "no change": the same target object, the same plan order. The test (tests/nutrition-patterns.test.mjs) passes
// a test-only stub in place of `approved`; it never writes to the register, and it checks the register is still empty.
//
// A guard always wins: nothing a guard keeps out or moves back is led with, extra energy never lifts a guard, and a
// kidney protein cap (already a live guard in js/nutrition.js) is not touched here. Nothing here is a dose.
// Pure: no DOM, storage or clock (pass `now`).
import { PATTERNS, PATTERN, ruleApproved, guardsOf, approvedTweaks } from './nutrition-conditions.js';

/** What each pattern changes once approved. Every pattern has at least one effect; the test pins this table. */
export const EFFECTS = Object.freeze({
  'diabetes.pattern': ['order', 'evenCarbs', 'fibreAim'],
  'bp.pattern': ['order', 'sodiumGuide'],
  'cholesterol.pattern': ['order', 'fibreAim', 'satFatNote'],
  'kidney.pattern': ['order', 'sodiumGuide', 'mealNote'],
  'pmos.pattern': ['order', 'mealNote'],
  'gout.pattern': ['order', 'mealNote'],
  'coeliac.pattern': ['order', 'mealNote'],
  'ibs.pattern': ['order', 'mealNote'],
  'anaemia.pattern': ['order', 'mealNote'],
  'pregnant.pattern': ['extraKcal', 'mealNote'],
  'breastfeeding.pattern': ['extraKcal', 'mealNote'],
  'warfarin.pattern': ['mealNote'],
  'levothyroxine.pattern': ['mealNote'],
  'ramadan.diabetes': ['mealNote'],
});
/** The one plan-card line per pattern (short; the full rule text stays in Food settings). */
export const MEAL_NOTE = Object.freeze({
  'kidney.pattern': 'Protein stays at the general adult amount. Your renal dietitian sets your real figures.',
  'pmos.pattern': 'Regular meals, each with protein and a high-fibre carbohydrate.',
  'gout.pattern': 'Low-fat dairy, daal, eggs and chicken lead. Red meat comes in normal portions, less often.',
  'coeliac.pattern': 'Rice, makai, bajra, besan and daal lead. Check every label and ask how food was made.',
  'ibs.pattern': 'Regular meals without long gaps. Tea and coffee up to 3 cups a day.',
  'anaemia.pattern': 'Add lemon or fruit to iron-rich meals. Keep tea and coffee an hour away from them.',
  'pregnant.pattern': 'Caffeine under 200 mg a day, about two cups of tea or coffee. No liver.',
  'breastfeeding.pattern': 'Drink to thirst and a little more. Caffeine up to 200 mg a day.',
  'warfarin.pattern': 'Keep green leafy vegetables about the same each week. Tell your clinic before a big change.',
  'levothyroxine.pattern': 'Take your tablet as your doctor said, on an empty stomach, at the same time each day.',
  'ramadan.diabetes': 'If you fast, check your glucose through the day. Checking does not break the fast.',
});

const DAY = 864e5;
/**
 * Where a pregnancy or the months after a birth stand, from two optional profile dates:
 *   profile.dueDate  'YYYY-MM-DD' (40 weeks from the last period)  →  { week, trimester: 1 | 2 | 3 }
 *   profile.babyBorn 'YYYY-MM-DD'                                   →  { feedMonths }
 * Unknown stays unknown (null): the app then adds no energy and says what it needs. Trimesters: weeks 1–13, 14–27, 28+.
 */
export function stageOf(p = {}, now = Date.now()) {
  const out = { week: null, trimester: null, feedMonths: null };
  const due = Date.parse(`${p.dueDate || ''}T12:00`), born = Date.parse(`${p.babyBorn || ''}T12:00`);
  if (Number.isFinite(due)) { const w = Math.floor(40 - (due - now) / (7 * DAY)); if (w >= 1 && w <= 43) { out.week = w; out.trimester = w <= 13 ? 1 : w <= 27 ? 2 : 3; } }
  if (Number.isFinite(born) && born <= now) { const m = (now - born) / (30.44 * DAY); if (m <= 24) out.feedMonths = Math.floor(m); }
  return out;
}

/**
 * Everything the approved patterns change for this person.
 * @returns {{ ids:string[], first:string[], later:string[], evenCarbs:boolean, fibrePer1000:number|null,
 *   sodiumMaxMg:number|null, satFatPct:number|null, extraKcal:number, extraWhy:string, needs:string[],
 *   notes:{id:string,text:string}[] }}
 */
export function patternPlan(S, opts = {}, approved = ruleApproved, now = opts.now ?? Date.now()) {
  const g = guardsOf(S, opts), tw = approvedTweaks(S, opts, approved), on = PATTERNS.filter(p => p.when(g.flags) && approved(p.id));
  const has = eff => on.filter(p => EFFECTS[p.id]?.includes(eff));
  const out = { ids: on.map(p => p.id), first: tw.first, later: tw.later, evenCarbs: has('evenCarbs').length > 0,
    fibrePer1000: Math.max(0, ...has('fibreAim').map(p => p.fibrePer1000 || 14)) || null, // cholesterol gives a day range (25–40 g); 14 g per 1,000 kcal lands inside it for 1,800–2,850 kcal
    sodiumMaxMg: has('sodiumGuide').length ? Math.min(...has('sodiumGuide').map(p => p.sodiumMaxMg || 2000)) : null,
    satFatPct: has('satFatNote').length ? Math.min(...has('satFatNote').map(p => p.satFatPct || 7)) : null,
    extraKcal: 0, extraWhy: '', needs: [], notes: [] };
  const st = stageOf(S?.profile || {}, now);
  for (const p of has('extraKcal')) {
    if (p.id === 'pregnant.pattern') {
      if (st.trimester == null) out.needs.push('Add your due date in Food settings and the app adds the extra energy for later pregnancy.');
      else { const x = st.trimester === 2 ? p.extraKcal.t2 : st.trimester === 3 ? p.extraKcal.t3 : 0; if (x > out.extraKcal) { out.extraKcal = x; out.extraWhy = `week ${st.week} of pregnancy`; } }
    }
    if (p.id === 'breastfeeding.pattern') {
      if (st.feedMonths == null) out.needs.push('Add your baby\'s birth date in Food settings and the app adds the extra energy for breastfeeding.');
      else { const x = st.feedMonths < 6 ? p.extraKcal.m0_6 : st.feedMonths < 12 ? p.extraKcal.m7_12 : 0; if (x > out.extraKcal) { out.extraKcal = x; out.extraWhy = 'breastfeeding'; } }
    }
  }
  for (const p of has('mealNote')) if (MEAL_NOTE[p.id]) out.notes.push({ id: p.id, text: MEAL_NOTE[p.id] });
  if (out.satFatPct) out.notes.push({ id: 'cholesterol.pattern', text: 'Oil in place of ghee and butter, and less fried food. Fish twice a week if you eat it.' });
  if (out.sodiumMaxMg) out.notes.push({ id: 'sodium', text: 'Cook with less salt. The guide is one level teaspoon a day in everything you eat.' });
  return out;
}

/**
 * The day's targets with the approved extra energy added. Returns `t` itself when nothing applies.
 * The extra goes to carbohydrate and fat in the day's own ratio; protein is not changed ([J]: the patterns quote
 * energy only). The floors and holds on `t` are kept as they are: this only ever adds food.
 */
export function applyToTargets(t, S, opts = {}, approved = ruleApproved, now = opts.now ?? Date.now()) {
  if (!t) return t;
  const pp = patternPlan(S, opts, approved, now); if (!(pp.extraKcal > 0)) return t;
  const cK = t.carbs * 4, fK = t.fat * 9, share = cK + fK > 0 ? cK / (cK + fK) : 0.6;
  return { ...t, kcal: t.kcal + pp.extraKcal, carbs: t.carbs == null ? null : Math.round(t.carbs + pp.extraKcal * share / 4), fat: Math.round(t.fat + pp.extraKcal * (1 - share) / 9), patternKcal: pp.extraKcal, patternWhy: pp.extraWhy };
}
/** The fibre aim in grams for a day of `kcal`, or null when no approved pattern sets one. */
export const fibreAim = (pp, kcal) => (pp?.fibrePer1000 && kcal > 0 ? Math.round(kcal / 1000 * pp.fibrePer1000) : null);

const fits = (o, m) => Math.abs(o.total.kcal - m.target.kcal) <= 0.1 * Math.max(m.target.kcal, 1); // the same 10% js/dietplan.js uses
/**
 * Re-order a plan's options for evenCarbs and fibreAim. Amounts never change. Only options that fit the meal (within
 * 10% of its calories) can move ahead, and an option a guard or pattern moves back never leads.
 * fibreOf(option) → grams (js/plan-micros.js optionMicros(o).fibre); left out, fibre is not used.
 */
export function applyToPlan(plan, S, opts = {}, approved = ruleApproved, fibreOf = null) {
  if (!plan?.meals) return plan;
  const pp = patternPlan(S, opts, approved); if (!pp.evenCarbs && !(pp.fibrePer1000 && fibreOf)) return plan;
  const g = guardsOf(S, opts), back = new Set([...g.later, ...pp.later]);
  const held = o => (o.items || []).some(i => back.has(i.id));
  for (const m of plan.meals) {
    const os = m.options || []; if (os.length < 2 || !m.target) continue;
    const key = o => [held(o) ? 1 : 0, fits(o, m) ? 0 : 1,
      pp.evenCarbs ? Math.round(Math.abs(o.total.carbs - m.target.carbs) / 10) : 0, // [J] 10 g bands: closer than that is level
      pp.fibrePer1000 && fibreOf ? -Math.round(fibreOf(o)) : 0];
    const ranked = os.map((o, i) => ({ o, i, k: key(o) })).sort((a, b) => { for (let j = 0; j < a.k.length; j++) if (a.k[j] !== b.k[j]) return a.k[j] - b.k[j]; return a.i - b.i; });
    m.options = ranked.map(x => x.o);
  }
  return plan;
}

/** For the review sheet and the test: one row per pattern saying what switches on with its signature. */
export function effectsTable() {
  const words = { order: 'meal options re-ordered (lead with / move back)', evenCarbs: 'the option closest to the meal\'s carbohydrate share leads', fibreAim: 'a fibre aim for the day; the higher-fibre option leads on a tie',
    sodiumGuide: 'the 2,000 mg sodium guide shown as theirs', satFatNote: 'the oil-for-ghee line on the plan card', extraKcal: 'extra energy added to the day\'s target', mealNote: 'one line on the plan card' };
  return PATTERNS.map(p => ({ id: p.id, title: p.title, effects: EFFECTS[p.id] || [], text: (EFFECTS[p.id] || []).map(e => words[e]).join('; '), note: MEAL_NOTE[p.id] || '', src: PATTERN[p.id].src }));
}
