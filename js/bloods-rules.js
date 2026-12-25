// Bloods rules: a blood result in a band → changes to the plan in four areas (food, training, recovery, nudge).
// Used by js/bloodsplan.js (the same loop as the weak links: detect, add to the plan, one card with Undo, retest,
// take it out when the result is back in range). Sources and reasoning for every number: docs/bloods-rules.md.
// EVERY rule here is [J]: coaching judgement that needs a named clinical review (docs/clinical-review/bloods.md is the
// pack a clinician signs; js/bloods-report-plan.js holds the source for each action and number). They are patterns to
// plan around, never a diagnosis. No rule here carries a supplement dose: these rules say "talk to your doctor".
// (Dosed supplement cards are a separate gated step in js/supplements.js. Corrected 23 Dec 2026.)
//
// Values are in the unit js/bloods.js stores (ferritin µg/L, vitamin D nmol/L, B12 pmol/L, HbA1c %, glucose and
// lipids mmol/L, CRP mg/L, TSH mIU/L, ALT/AST U/L, creatinine µmol/L, eGFR mL/min/1.73m², testosterone nmol/L,
// haemoglobin g/L, omega-3 index %).
//
// Bands (js/bloodsplan.js band()), as the code works today (corrected 23 Dec 2026):
//   urgent     far outside the usual range (bloods.js 'urgent' or 'review', or this rule's own `urgent`): ONLY "please
//              see your doctor soon", and no training intensity increase that week. No other change.
//   none       the report printed no range: nothing is suggested until the lab's range is added. The `range` here and
//              the typical range in bloods.js are shown as information only.
//   out        outside the LAB'S OWN printed range: the `out` actions are suggested.
//   preferred  inside the lab's range but outside `optimal`: described only, never a suggestion. (The `borderline`
//              action lists below are kept for the day a clinician approves acting inside the lab range; no code
//              path reaches them now.)
//   optimal    inside `optimal`: any changes for this marker come out.
// doctorOnly: the sides where an out-of-range result gets ONLY "please see your doctor" and no plan change (thyroid,
// liver, kidney and testosterone always; iron and haemoglobin when high). A side with no actions behaves the same.
// men: the rule applies to men only (testosterone).

// Review status of every rule below (18 Dec 2026, department finding L1): none has had clinical review yet. The plan
// preview (js/bloodsplan.js preview) shows this on every suggestion. Change it only when a named clinician has signed
// the rules off (docs/bloods-rules.md), never in code alone.
export const RULES_REVIEW = Object.freeze({ status: 'not-reviewed', text: 'Not reviewed by a clinician yet: these are coaching suggestions, not medical advice.' });
export const RETEST_WEEKS = 10;      // [J] default retest, 8–12 weeks: our judgement for when a repeat is worth raising with a clinician (they decide). No source.
export const HOLD_DAYS = 7;          // [J] urgent result: no intensity increase for at least this long (it stays until the member says a doctor has seen it). A cautious hold, not a clinical interval.
// Reminders (QK 2026-12-10, replaces "3 at most" and the monthly prompt): blood tests are a core part of coaching.
// No results: weekly from day 7 after sign-up. A retest date reached: weekly until a newer result is uploaded.
// "Remind me next month" snoozes 4 weeks; "Stop these reminders" stops them (back on in Settings). One a week at most,
// and never on a day a doctor-flag card is shown.
export const NUDGE = Object.freeze({ firstAfterDays: 7, everyDays: 7, snoozeDays: 28, hour: 10 }); // [Q] QK's reminder rule of 10 Dec 2026 (above): weekly, a 4-week snooze, 10:00. Reminder timing only; no health threshold.

const food = (id, text, x = {}) => ({ id, area: 'food', text, dishes: [], prefer: [], less: [], tips: [], ...x });
const train = (id, kind, text, perWeek = 1) => ({ id, area: 'training', kind, text, perWeek });
const rec = (id, text) => ({ id, area: 'recovery', kind: id, text });
const nudge = (id, text) => ({ id, area: 'nudge', kind: 'doctor', text });

// Shared actions (the same id twice counts once in the plan; the card still says why for each result).
const IRON_FOODS = food('ironFoods', 'More iron-rich dishes: kaleji, palak gosht, qeema, cholay, daal with lemon or fruit on the side', {
  dishes: ['kaleji', 'palak_gosht', 'saag_gosht', 'qeema', 'nihari', 'cholay', 'daal_chana', 'daal_masoor', 'rajma', 'chana_chaat'],
  prefer: ['beef', 'mutton', 'qeema', 'muttonKarahi', 'cholay', 'daal', 'rajma', 'palakPaneer', 'chanaChaat'],
  tips: ['Squeeze lemon on palak and daal, or have an orange or guava with the meal.', 'Have chai or coffee an hour away from meals, not with them.'] });
const OILY_FISH = food('oilyFish', 'Oily fish twice a week', {
  dishes: ['salmon_fillet', 'grilled_fish', 'fish_tikka', 'fish_curry'], prefer: ['salmon', 'fish'] });
const LESS_FRIED = food('lessFried', 'Less ghee and fried food: paratha, puri, pakoray and samosay less often', {
  dishes: ['paratha', 'lachha_paratha', 'puri', 'halwa_puri', 'pakora', 'samosa', 'fried_fish'], less: ['paratha', 'alooParatha', 'andaFry'],
  tips: ['Cook with less ghee or oil, and grill or bake instead of frying when you can.'] });
const FIBRE = food('fibreFoods', 'More oats, daal, chana and rajma', {
  dishes: ['oatmeal', 'daal_masoor', 'daal_moong', 'cholay', 'rajma', 'salad'], prefer: ['oats', 'daal', 'daalMoong', 'cholay', 'rajma', 'salad'] });
const LESS_SUGAR = food('lessSugar', 'Fewer sweets and sweet drinks: mithai, jalebi and sweet lassi less often', {
  dishes: ['jalebi', 'gajar_halwa', 'suji_halwa', 'sweet_lassi', 'biscuits'], less: ['mithai', 'kheer', 'sweetLassi', 'cornflakes'],
  tips: ['Swap sweet drinks for water, or chai with less sugar.'] });
const VITD_FOODS = food('vitDFoods', 'Foods with some vitamin D: oily fish, eggs, and milk with added vitamin D', {
  dishes: ['salmon_fillet', 'fish_curry', 'grilled_fish', 'boiled_egg', 'omelette', 'milk_glass'], prefer: ['salmon', 'fish', 'boiledEgg', 'eggs', 'milk'] });
const B12_FOODS = food('b12Foods', 'Foods with B12: eggs, dahi, milk, fish and meat', {
  dishes: ['boiled_egg', 'omelette', 'dahi', 'milk_glass', 'fish_curry', 'qeema', 'kaleji'], prefer: ['boiledEgg', 'eggs', 'dahi', 'greekYogurt', 'milk', 'fish', 'qeema'] });

const LIGHTER = train('lighterDay', 'lighterDay', 'One lighter day a week: one set fewer on the extra exercises');
const DELOAD = train('deloadCheck', 'deloadCheck', 'A deload check once a week: if you feel run-down, take that session lighter');
const CARDIO = train('easyCardio', 'easyCardio', 'Two easy cardio sessions a week, at a pace where you can still talk', 2);
const FATIGUE = rec('watchFatigue', 'Keep an eye on tiredness: if you feel unusually tired or out of breath, ease off and tell your doctor');
const SLEEP = rec('sleepUp', 'Sleep target up: aim for about 30 minutes more in bed each night');
const WALK = rec('walkAfterMeals', 'A 10-minute walk after your main meals');
const DAYLIGHT = rec('daylight', 'A little daylight on your arms most days, outside the hottest hours');

const SEE = text => nudge('seeDoctor', text);
const SUPP = what => nudge('suppDoctor', `If you are thinking about ${what} supplements, talk to your doctor first.`);

export const RULES = Object.freeze([
  { id: 'ferritin', name: 'Ferritin', markers: ['ferritin'], privateReview: true },
  { id: 'hb', name: 'Haemoglobin', markers: ['hb'], urgent: { below: 100 }, retestWeeks: 8, doctorOnly: ['high'],
    optimalPad: 10, // borderline: inside the range but within 10 g/L of its low end
    low: { borderline: [IRON_FOODS], out: [IRON_FOODS, LIGHTER, FATIGUE, SEE('Ask your doctor about this result.')] } },
  { id: 'vitd', name: 'Vitamin D', markers: ['vitd'], range: [50, 250], optimal: [75, 150], retestWeeks: 12, doctorOnly: ['high'],
    low: { borderline: [VITD_FOODS, DAYLIGHT, SUPP('vitamin D')], out: [VITD_FOODS, DAYLIGHT, SUPP('vitamin D'), SEE('Ask your doctor about this result.')] } },
  { id: 'b12', name: 'Vitamin B12', markers: ['b12'], optimal: [221, null], retestWeeks: 12, doctorOnly: ['high'],
    low: { borderline: [B12_FOODS, SUPP('B12')], out: [B12_FOODS, SUPP('B12'), SEE('Ask your doctor about this result.')] } },
  { id: 'hba1c', name: 'HbA1c', markers: ['hba1c'], range: [null, 6.4], optimal: [null, 5.6], urgent: { above: 9 }, retestWeeks: 12, doctorOnly: ['low'],
    high: { borderline: [LESS_SUGAR, FIBRE, WALK, CARDIO], out: [LESS_SUGAR, FIBRE, WALK, CARDIO, SEE('Ask your doctor about this result.')] } },
  { id: 'glucose', name: 'Fasting glucose', markers: ['glucose'], range: [3.9, 6.9], optimal: [3.9, 5.5], urgent: { above: 11 }, retestWeeks: 10, doctorOnly: ['low'],
    high: { borderline: [LESS_SUGAR, FIBRE, WALK, CARDIO], out: [LESS_SUGAR, FIBRE, WALK, CARDIO, SEE('Ask your doctor about this result.')] } },
  { id: 'ldl', name: 'LDL cholesterol', markers: ['ldl'], optimal: [null, 3.0], retestWeeks: 12, doctorOnly: ['low'],
    high: { borderline: [LESS_FRIED, OILY_FISH, FIBRE], out: [LESS_FRIED, OILY_FISH, FIBRE, CARDIO, SEE('Ask your doctor about this result.')] } },
  { id: 'hdl', name: 'HDL cholesterol', markers: ['hdl'], optimal: { male: [1.2, null], female: [1.5, null] }, retestWeeks: 12,
    low: { borderline: [OILY_FISH, LESS_FRIED], out: [OILY_FISH, LESS_FRIED, CARDIO] } },
  { id: 'tg', name: 'Triglycerides', markers: ['tg'], optimal: [null, 1.5], urgent: { above: 5.6 }, retestWeeks: 12,
    high: { borderline: [LESS_SUGAR, OILY_FISH, WALK], out: [LESS_SUGAR, OILY_FISH, LESS_FRIED, WALK, CARDIO, SEE('Ask your doctor about this result.')] } },
  { id: 'crp', name: 'CRP', markers: ['hscrp', 'crp'], range: { hscrp: [null, 3], crp: [null, 5] }, optimal: { hscrp: [null, 1], crp: [null, 5] }, urgent: { above: 10 }, retestWeeks: 8,
    high: { borderline: [SLEEP, OILY_FISH], out: [DELOAD, SLEEP, OILY_FISH, LESS_FRIED, SEE('If it is still raised on a retest, talk to your doctor.')] } },
  { id: 'omega3', name: 'Omega-3 index', markers: ['omega3'], range: [4, null], optimal: [8, null], retestWeeks: 12,
    low: { borderline: [OILY_FISH, SUPP('omega-3')], out: [OILY_FISH, SUPP('omega-3')] } },
  // Doctor only: thyroid, liver, kidney and testosterone out of range get "please see your doctor", never a plan change.
  { id: 'tsh', name: 'TSH', markers: ['tsh'], urgent: { below: 0.1, above: 10 }, doctorOnly: ['low', 'high'], retestWeeks: 10 },
  { id: 'alt', name: 'ALT', markers: ['alt'], urgentTimesHigh: 3, doctorOnly: ['low', 'high'], retestWeeks: 10 },
  { id: 'ast', name: 'AST', markers: ['ast'], urgentTimesHigh: 3, doctorOnly: ['low', 'high'], retestWeeks: 10 },
  { id: 'creat', name: 'Creatinine', markers: ['creat'], doctorOnly: ['low', 'high'], retestWeeks: 10 },
  { id: 'egfr', name: 'eGFR', markers: ['egfr'], urgent: { below: 30 }, doctorOnly: ['low', 'high'], retestWeeks: 10 },
  { id: 'testo', name: 'Testosterone', markers: ['testo'], men: true, doctorOnly: ['low', 'high'], retestWeeks: 10 },
]);
export const RULE = Object.freeze(Object.fromEntries(RULES.map(r => [r.id, r])));
// Review record for each rule (22 Dec 2026, QK one-phone brief §4: "unapproved rules must not change training, calories,
// supplements, treatment or rehab"). A rule's suggestions change the plan ONLY when its record here says 'approved' and
// names who reviewed it and when. Until then they are shown for information and to discuss with a doctor or coach.
// Fill a record in only after a named clinician has genuinely reviewed that rule (docs/bloods-rules.md); never to make
// a test pass or a screen look finished. Doctor flags, the urgent hold and coach edits do not depend on this.
const REVIEWED = Object.freeze({ /* e.g. vitd: { by: 'Dr Name, registration no.', on: '2027-01-15', ref: 'docs/bloods-rules.md#vitd' } */ });
/**
 * A review register → the review status of every rule (23 Dec 2026, build 2 item 8). Pure: it reads the register it is
 * given and nothing else. A rule is 'approved' only when its record carries BOTH who reviewed it and when. The app
 * calls this once, below, with the real register. tests/bloods-signature.test.mjs calls it with a made-up register to
 * prove that a signature alone switches a rule on; that table never leaves the test and never reaches REVIEWED.
 * No app code passes its own register or its own `approved` function (the same test checks the source for that).
 */
export function reviewTable(register = {}) {
  const reg = register && typeof register === 'object' ? register : {};
  return Object.freeze(Object.fromEntries(RULES.map(r => [r.id, Object.freeze(typeof reg[r.id]?.by === 'string' && reg[r.id].by.trim() && typeof reg[r.id]?.on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(reg[r.id].on) ? { status: 'approved', ...reg[r.id] } : { status: 'not-reviewed', by: null, on: null })])));
}
/** The yes/no question the plan asks of a review table. */
export const approvedIn = table => id => table?.[id]?.status === 'approved';
export const RULE_REVIEW = reviewTable(REVIEWED);
export const ruleApproved = approvedIn(RULE_REVIEW);
/** Markers whose out-of-range result never changes the plan, whatever the side. */
export const DOCTOR_ONLY = Object.freeze(RULES.filter(r => r.doctorOnly?.length === 2 && !r.low && !r.high).map(r => r.id));

// Dish tags for diets (js/dietplan.js DIETS): which dishes a vegetarian, "chicken and fish only" or "no beef" plan skips.
export const DISH_TAGS = Object.freeze({
  kaleji: ['redmeat'], palak_gosht: ['redmeat'], saag_gosht: ['redmeat'], qeema: ['redmeat', 'beef'], nihari: ['redmeat', 'beef'],
  salmon_fillet: ['fish'], grilled_fish: ['fish'], fish_tikka: ['fish'], fish_curry: ['fish'], fried_fish: ['fish'],
  boiled_egg: ['egg'], omelette: ['egg'], scrambled_eggs: ['egg'], milk_glass: ['dairy'], dahi: ['dairy'],
});
/** Can this diet eat this dish? diet: js/dietplan.js DIETS id. */
export function dishFits(dish, diet = 'all') {
  const t = DISH_TAGS[dish] || [];
  if (diet === 'veg') return !t.some(x => ['redmeat', 'fish', 'egg'].includes(x));
  if (diet === 'eggetarian') return !t.some(x => ['redmeat', 'fish'].includes(x));
  if (diet === 'whitemeat') return !t.includes('redmeat');
  if (diet === 'nobeef') return !t.includes('beef');
  return true;
}
