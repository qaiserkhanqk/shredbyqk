import { allergyOpen } from './allergy-ask.js';
import { ALLERGENS } from './signup-draft.js';
import { lifeStage as lifeStageOf } from './lifestage.js';
import { healthFlagsOf, CONDITIONS, FOOD_DETAILS } from './health-profile.js';
import * as HP from './health-profile.js'; // cycleConditions: see js/nutrition-conditions.js
import { answerState } from './health-intake.js'; // unanswered, "none" and "declared" told apart in one place (audit J03)
import { getBloodsSignals, renalReviewOf } from './bloodsplan.js'; // 25 Dec 2026: Food and Bloods read one result the same way
import { splitList, readQuantity, settle } from './quantity.js'; // one tokenizer for every amount and ingredient list (17 Dec 2026)
// Supplement guide: a short, personal list built from the client's goal, training, food log and what they tell the app.
// Food first: every item says what in THEIR data led to it. Doses are the ones used in the research cited.
//   creatine      3–5 g a day of creatine monohydrate (ISSN position stand, Kreider 2017)
//   vitamin D     risk-based since 23 Dec 2026: offered only to someone who gets little sun (the "lowSun" answer) or has a
//                 low result on file. Little sun: the reference intake, 600–800 IU (15–20 µg) a day. The Endocrine
//                 Society 2024 guideline (Demay, PMID 38828931) advises against routine vitamin D above the reference
//                 intake, and against routine testing, in healthy adults under 75, so the guide no longer offers it to
//                 every untested adult and never says "a blood test tells you". Upper level 4,000 IU (EFSA 2023, PMID 37560437)
//   omega-3       about 500 mg to 1 g of EPA + DHA a day when fish is eaten less than twice a week (EFSA: 250 mg minimum)
//   magnesium     not suggested by the guide since 23 Dec 2026 (the sleep trials are rated low to very low quality in the
//                 app's own evidence table, js/suppcheck.js). A member's own product is still checked: 200–250 mg, and
//                 ONE ceiling everywhere, 250 mg a day from supplements (EFSA; the stricter of EFSA 250 and US 350)
//   protein       a 20–40 g serving when food falls short of the protein target (ISSN, Jäger 2017)
//   B12           at least 10 µg a day or 2,000 µg once a week for vegetarians and vegans
//   PCOS          myo-inositol 2 g twice a day (2023 International PCOS Guideline: "could be considered", limited
//                 evidence); berberine 500 mg two or three times a day with meals has small trials for insulin resistance
//                 but interacts with medicines, so it is "ask your doctor first", never a default
//   caffeine      3 mg per kg about 30–60 min before training (ISSN, Guest 2021, PMID 33388079), and never more than
//                 200 mg at one time or 400 mg in a day (EFSA 2015, doi 10.2903/j.efsa.2015.4102). The stricter figure
//                 wins: at 80 kg the suggestion is 200 mg, not 240 (23 Dec 2026)
//   magnesium     (background) bisglycinate 250 mg: a small benefit for sleep (d≈0.2), mostly in people whose diet is
//                 low in magnesium (RCT, n=155, PMID 40918053); Huberman's threonate + theanine + apigenin evening
//                 stack did not beat placebo in a 2026 RCT (PMID 42829807), so apigenin is left out (that trial's morning
//                 ashwagandha 600 mg + rhodiola arm did help stress and sleep)
//   omega-3       above 1 g of EPA + DHA a day, trials found more atrial fibrillation (Gencer 2021, Circulation,
//                 doi 10.1161/CIRCULATIONAHA.121.055654); the check notes it above 1 g and flags above 2 g
//   creatine      3–5 g is the dose; no basis for higher "brain" doses (cognition benefit small, doi 10.3389/fnut.2024.1424972);
//                 the check flags above 10 g a day
//   vitamin D     2026 BMJ meta-analysis of 69 RCTs: little or no effect on falls or fractures (doi 10.1136/bmj-2025-088050),
//                 so the copy never says it protects bones
// (Re-checked 2026-12-05 against PubMed; Norton's and Huberman's pages were not re-opened that day.)
//   L-theanine    200 mg for stress or sleep (small RCT, PMID 31623400); low risk
//   glycine       not suggested by the guide since 23 Dec 2026. The 3 g trials are very small and linked to one maker
//                 (Bannai 2012, n=10, PMID 22529837; Yamadera 2007, n=11, doi 10.1111/j.1479-8425.2007.00262.x;
//                 Inagawa 2006, n=19, doi 10.1111/j.1479-8425.2006.00193.x). A member's own glycine is still checked against 3 g
//   ashwagandha   300–600 mg of a standardised extract for high stress (sleep SMD −0.59, PMID 34559859); liver injury and
//                 thyroid cases reported, so never with liver or thyroid disease, and in 8-week blocks with a break
// (Researched 2026-12-02 from Layne Norton's supplement tiers and Andrew Huberman's toolkit, checked against trials.)
// Safety rules: nothing for under-18s; in pregnancy or breastfeeding the app gives no list (the doctor decides);
// kidney disease removes creatine (Kreider 2017, PMID 28615996: see a doctor first) and magnesium; regular medication adds "check with your doctor or pharmacist".
// A supplement supports a diet; none of these treats or cures a condition, and the wording never says so.
// My supplements (added 2026-12-05): the client logs what they take; check() compares each one with the doses above.
// The "above" line is the safe upper level where the header gives one (vitamin D 4,000 IU, magnesium 250 mg from
// supplements), otherwise the top of the dose the research used. Anything not in this table: "the app doesn't have
// enough research to judge this one, so ask QK". The same safety rules apply to the client's own list.
// What the code does about doses (kept in step with docs/bloods-rules.md, 23 Dec 2026): a dose is shown only when
// doseGate() passes (18 or over, not pregnant, breastfeeding or trying, no declared condition or medicine, and "none
// apply" pressed). Everyone else gets food advice and a doctor or pharmacist line, with no dose.
// PROVISIONAL until the clinical team approves it. Pure; tested by tests/supplements.test.mjs.

/** PCOS was renamed PMOS in 2026 (js/cycle/status-rules.js ALIASES): an answer saved as 'pcos' reads as 'pmos'. */
export const cleanFlags = list => [...new Set((list || []).map(x => (x === 'pcos' ? 'pmos' : x)))];
export const FLAGS = Object.freeze([
  { id: 'pmos', label: 'PMOS (previously called PCOS), diagnosed' },
  { id: 'veg', label: 'Vegetarian or vegan' },
  { id: 'pregnant', label: 'Pregnant or breastfeeding' },
  { id: 'kidney', label: 'Kidney disease' },
  { id: 'meds', label: 'I take regular medication' },
  { id: 'lowSun', label: 'Mostly indoors or covered up' },
  { id: 'thyroid', label: 'Thyroid condition' },
  { id: 'liver', label: 'Liver disease' },
  { id: 'heart', label: 'Heart or blood pressure' },
]);
const EV = { strong: 'Strong evidence', moderate: 'Moderate evidence', limited: 'Limited evidence' };
const FISH = /\b(fish|machli|machhli|salmon|tuna|sardine|mackerel|rohu|pomfret|hilsa|prawn|shrimp|trout|hammour)\b/i;

/** Days with fish in the last 14 days of the food log. */
export function fishDays(log = [], now = Date.now()) {
  return new Set(log.filter(e => now - e.at <= 14 * 864e5 && e.at <= now && FISH.test(`${e.name || ''} ${e.ref?.id || ''}`)).map(e => new Date(e.at).toDateString())).size;
}

/**
 * @param c { age, sex, goal, trainDays (a week), proteinAvg, proteinTarget, fishDays (last 14 days), loggedDays (last 14),
 *            flags: string[], sleepPoor: boolean, vitD?: number (latest 25-OH vitamin D in nmol/L, from the blood log) }
 * @returns { blocked?: string, items: [{ id, name, dose, when, why, evidence, caution? }], notes: string[] }
 */
/**
 * The ONE check for whether personalised supplement doses may be shown at all (journey brief checks 14-15, 19 Dec 2026;
 * QK's final decision for the pre-launch cycle, 20 Dec 2026: withhold personalised doses until the eligibility answers
 * are known). Every surface that can show a supplement number asks this: the guide, the dose check, blood-result cards,
 * the supplement checker (js/suppcheck.js), Food's guide and lists, Muhammad's supplement answer (js/assist.js), every
 * chat reply on the phone (chatGuard below) and the live assistant's prompt (js/chatbot.js buildPrompt).
 * Unknown never means healthy: a missing age, a missing health answer or an unreadable lab result withholds the number.
 * Reasons, in order (the first that applies wins, so a minor is never told "add your age"):
 *   age        under 18 by age or by the under-18 age band               (block: no list of their own either)
 *   lifeStage  pregnant, breastfeeding or trying for a baby, any screen  (block: the doctor or midwife decides)
 *   noAge      no age on file (an "18+" band counts as a known adult)
 *   meds       a regular medicine declared anywhere
 *   condition  kidney, liver, thyroid, heart or blood pressure, PMOS, from any screen
 *   unconfirmed  nothing declared but no explicit "no conditions, no regular medicines" answer either
 *   lab        (only with opts.lab) the blood result behind a dose is missing its lab range, over a year old or
 *              contradicted by another result from the same day
 * @param c   the context of contextOf()/guide(): { age, adult, minor, flags, lifeStage, cycleStatus, confirmedNone }
 * @param opts { lab: one getBloodsSignals() row, when the number would come from a blood result }
 * @returns null (eligible: the usual doses may show) or { why, block, guide, check, sentence, dose, action }
 *   sentence: the one plain sentence for the screen; action: { id, label } the one thing that fills the gap, or null
 *   when no answer in the app changes it (under 18, pregnancy, a declared medicine or condition); dose: the text that
 *   stands where the number would be (no digits).
 */
// 23 Dec 2026 (audit fixes): the health question's new ids (js/health-profile.js CONDITIONS) withhold doses too. The
// owner's supplement policy is "dosed suggestions only with no declared condition or medicine", so every declared
// condition counts, including "other" and a joint or back problem [J: stricter; a named dietitian may narrow it].
// 26 Dec 2026 (audit J03): read from the shared list, so a condition added there can't be missed here (gut conditions,
// endometriosis, osteoporosis, arthritis, prediabetes, high cholesterol, gout, coeliac disease and IBS were).
const NOT_CONDITION = ['pregnant', 'breastfeeding', 'meds', 'insulin', 'sulfonylurea', 'exerciseCleared'];
export const CONDITION_FLAGS = Object.freeze([...new Set(['kidney', 'liver', 'thyroid', 'heart', 'pmos', 'diabetes', 'bp', 'cardiac', 'asthma', 'anaemia', 'joint', 'other',
  ...CONDITIONS.map(c => c.id), ...FOOD_DETAILS.filter(d => d.group === 'condition').map(d => d.id)])].filter(id => !NOT_CONDITION.includes(id)));
/** Every id that means "takes a regular medicine": the umbrella, the Food details and the Home settings ticks. */
export const MEDICINE_FLAGS = Object.freeze(['meds', ...FOOD_DETAILS.filter(d => d.group === 'medicine').map(d => d.id), 'betaBlockers', 'thyroidMeds', 'diabetesMeds']);
const LAB_OK = ['borderline', 'out', 'outside', 'optimal', 'within', 'preferred'];
export const ELIGIBILITY_ACTIONS = Object.freeze({
  age: { id: 'age', label: 'Add your age', go: 'profile' },
  confirm: { id: 'confirm', label: 'Answer the health question', go: 'food' },
  lab: { id: 'lab', label: 'Check your blood result', go: 'longevity' },
});
export function knownAdult(c = {}) { const a = +c.age; return (a >= 18 && a <= 120) || (!(a > 0) && c.adult === true); }
export function doseGate(c = {}, { lab = null } = {}) {
  const f = new Set(cleanFlags(c.flags)), a = +c.age, cyc = c.cycleStatus || null;
  const g = (why, o) => ({ why, block: false, action: null, ...o });
  if ((a > 0 && a < 18) || c.minor) return g('age', { block: true,
    guide: 'The supplement guide is for adults. Under 18, food comes first: ask a parent or your doctor before taking any supplement.',
    check: 'Supplement checks are for adults. Under 18, ask a parent or your doctor before taking any supplement.',
    sentence: 'Under 18, food comes first: ask a parent and your doctor before any supplement.', dose: 'No dose: under 18, food comes first.' });
  if (c.lifeStage || f.has('pregnant') || f.has('breastfeeding') || cyc === 'pregnant' || cyc === 'postpartum') return g('lifeStage', { block: true,
    guide: f.has('pregnant') && !c.lifeStage ? 'In pregnancy and while breastfeeding, your doctor or midwife decides what you take (folic acid and vitamin D are the usual ones). This guide stays off until then.'
      : 'In pregnancy, while breastfeeding or when trying for a baby, your doctor or midwife decides what you take (folic acid and vitamin D are the usual ones). This guide stays off until then.',
    check: 'In pregnancy, while breastfeeding or when trying for a baby, your doctor or midwife decides what you take and how much. The app does not check doses then.',
    sentence: 'In pregnancy, while breastfeeding or when trying for a baby, your doctor or midwife decides what you take and how much.', dose: 'No dose: your doctor or midwife decides.' });
  // An age the app can't use (0, text, over 120) is unknown, not adult. An "18+" age band is a known adult.
  if (!knownAdult(c)) return g('noAge', { action: ELIGIBILITY_ACTIONS.age,
    check: 'Saved. The app checks doses once your age is on file.',
    sentence: 'Your age is not on file, so the app shows no supplement doses yet.', dose: 'No dose shown yet.' }); // the reason is said once for the whole list (gateLine), not on every item
  // 25 Dec 2026 (Digital Twin brief 07.04): a kidney result on file that needs a doctor's view first (latest eGFR under
  // 60; KDIGO 2024 CKD guideline, section 3.3.1) withholds every dose, declared condition or not. Not a diagnosis.
  if (c.renalReview) return g('labReview', {
    check: 'A kidney result on file needs your doctor\'s view first, so the app does not judge this dose. Your doctor or pharmacist decides what is safe for you.',
    sentence: 'A kidney result on file needs your doctor\'s view first, so the app shows no supplement doses. Your doctor or pharmacist decides what is safe for you.', dose: 'No dose shown: a kidney result needs your doctor\'s view first.' });
  if (MEDICINE_FLAGS.some(x => f.has(x))) return g('meds', {
    check: 'You take a regular medicine, so your pharmacist or doctor checks this dose with you. The app does not judge it.',
    sentence: 'You take a regular medicine, so your pharmacist or doctor sets any supplement dose.', dose: 'No dose shown: you take a regular medicine, so your pharmacist or doctor sets it.' });
  const cond = CONDITION_FLAGS.filter(x => f.has(x) || cyc === x);
  if (cond.length) return g('condition', { conditions: cond,
    check: 'You told the app about a health condition, so your pharmacist or doctor checks this dose with you. The app does not judge it.',
    sentence: 'You told the app about a health condition, so your pharmacist or doctor sets any supplement dose.', dose: 'No dose shown: you told the app about a health condition, so your pharmacist or doctor sets it.' });
  if (c.confirmedNone !== true) return g('unconfirmed', { action: ELIGIBILITY_ACTIONS.confirm,
    check: 'Saved. The app checks doses once you answer the health question.',
    sentence: 'You haven\'t told the app yet whether any health condition or regular medicine applies to you, so it shows no supplement doses.', dose: 'No dose shown yet.' });
  if (lab) {
    const state = lab.conflict ? 'conflict' : lab.stale ? 'stale' : LAB_OK.includes(lab.band) ? null : 'missing';
    if (state) return g('lab', { labState: state, action: ELIGIBILITY_ACTIONS.lab,
      check: 'The app checks this dose once your blood result is complete and up to date.',
      sentence: state === 'conflict' ? 'Two results from the same day disagree, so the app shows no dose until one is corrected or you retest.'
        : state === 'stale' ? 'This result is over a year old. A new test shows where you are now; nothing changes until then.'
        : 'This result has no lab range the app can use, so it shows no dose.', dose: 'No dose shown yet.' });
  }
  return null;
}
/** The one line a screen shows under the gate: the sentence and, when an answer in the app fills the gap, its action. */
export function gateLine(gate) { return gate ? { text: gate.sentence, action: gate.action || null } : null; }

/* ---------- Dose numbers in free text (chat replies, knowledge answers) ----------
   A supplement dose is a number with a dose unit in a sentence about a supplement. A number that is an upper limit or a
   warning ("never above 4,000 IU", "more than 400 mg") is a warning, which stays. */
const SUPP_WORDS = /\b(supplements?|creatine|vitamin\s*d3?|d3|omega[- ]?3|fish oil|algae oil|epa|dha|magnesium|whey|protein (powder|shake)|casein|caffeine|pre[- ]?workout|inositol|myo-inositol|berberine|b12|glycine|theanine|l-theanine|ashwagandha|zinc|iron|multivitamin|melatonin|folic acid|folate|biotin|collagen|electrolytes?|beta[- ]?alanine|citrulline|vitamin\s*[abcek]\d?)\b/i;
const DOSE_NUM = /(\d[\d,.]*(?:\s*(?:–|-|to)\s*\d[\d,.]*)?)\s*(mg|g|µg|mcg|iu)\b(\s*(?:per|\/)\s*kg)?/gi;
const LIMIT_BEFORE = /(upper (limit|level)|limit of|more than|above|over|at most|not exceed|no more than|never goes above|don'?t go above|do not take more than|exceed|beyond|under|below|less than|up to the|ul\b|keep (the total|it) under)\W*(\w+\W+){0,3}$/i;
const sentencesOf = t => String(t || '').match(/(?:[^.!?\n]|[.!?](?![\s)]|$))+[.!?]*[ \t]*|\n/g) || []; // "1.5 g" stays one sentence
/** The dose numbers in one text that are not limits or warnings: [{ text, sentence }]. Empty when there are none. */
export function doseDisclosures(text) {
  const out = [], about = SUPP_WORDS.test(String(text || ''));
  let prevOwn = false;
  for (const sn of sentencesOf(text)) {
    if (!sn.trim()) continue;
    // A sentence about a supplement, or (in a text about one) any amount in mg, µg or IU: "Vitamin D is often low here.
    // The usual amount is 1,000–2,000 IU." Plain grams carry over only from a supplement sentence or the one just
    // before it ("Creatine is well studied. Take 5 g a day."), so "Aim for 30 g of protein at dinner" elsewhere stays.
    const own = SUPP_WORDS.test(sn), near = own || prevOwn; prevOwn = own;
    if (!own && !about) continue;
    for (const m of sn.matchAll(DOSE_NUM)) {
      if (!near && m[2].toLowerCase() === 'g') continue;
      const before = sn.slice(0, m.index);
      if (LIMIT_BEFORE.test(before)) continue;
      out.push({ text: m[0].trim(), sentence: sn.trim() });
    }
  }
  return out;
}
/**
 * Every chat reply on the phone passes through this before it is shown or read aloud (js/chatui.js), whoever wrote it:
 * the rules, the knowledge answers, the live assistant. Under the gate, each sentence that gives a supplement dose is
 * taken out and the gate's one sentence (and its action) is said once instead. Warnings and limits stay.
 * @returns { body, changed }
 */
export function chatGuard(body, gate) {
  const text = String(body ?? '');
  const found = gate ? doseDisclosures(text) : [];
  if (!found.length) return { body: text, changed: false };
  const drop = new Set(found.map(x => x.sentence)); // judged in the whole text, so a sentence that only says "the usual amount is…" goes too
  const kept = sentencesOf(text).filter(sn => !drop.has(sn.trim())).join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const add = `${gate.sentence}${gate.action ? ` ${gate.action.label} in the app to see doses.` : ''}`;
  return { body: kept ? `${kept}${/[.!?]$/.test(kept) ? '' : '.'} ${add}` : add, changed: true };
}
// Caffeine: EFSA 2015 (doi 10.2903/j.efsa.2015.4102): no safety concern up to 200 mg at one time and 400 mg a day for
// healthy adults. One ceiling for the suggestion and for the check of a member's own product.
export const CAFFEINE_DOSE_MAX = 200, CAFFEINE_DAY_MAX = 400;
// Magnesium from supplements: ONE ceiling, 250 mg a day (EFSA). The US level is 350 mg; the stricter one is used.
export const MAGNESIUM_SUPP_MAX = 250;
/* ---------- Foods she can't have or doesn't eat (26 Dec 2026, audit J04) ----------
   c.exclude: { diet, avoid, noTags } from contextOf (the plan's answers plus everything told since). Only the food rules
   were applied before; the guide still offered fish oil and whey to someone who excludes fish and dairy, and to a vegan. */
const DIET_OUT = { eggetarian: ['meat', 'chicken', 'fish'], veg: ['meat', 'chicken', 'fish', 'egg'], vegan: ['meat', 'chicken', 'fish', 'egg', 'dairy'] };
/** Every food tag kept out: allergies, kinds of food refused, and what the diet leaves out. */
export function excludedTags(c = {}) {
  const x = c.exclude || {}, d = x.diet || 'all';
  return new Set([...(c.allergies || []), ...(x.avoid || []), ...(x.noTags || []), ...(['all', 'nobeef', 'whitemeat'].includes(d) ? [] : DIET_OUT[d] || DIET_OUT.vegan)]);
}
const proteinFoods = no => [['eggs', 'egg'], ['chicken', 'chicken'], ['fish', 'fish'], ['daal', null], ['yoghurt', 'dairy'], ['chickpeas', null]].filter(([, t]) => !t || !no.has(t)).filter(([n]) => n !== 'fish' || no.has('chicken') || no.has('egg')).slice(0, 4).map(([n]) => n).join(', ');
/** The protein powder that fits, or null when none the app knows does. */
function proteinName(c, f, no) {
  if (c.allergyOpen && !no.has('dairy')) return 'Protein powder (pea)'; // no allergy answer yet (1 Jan 2027)
  const soy = !no.has('soy'), plant = soy ? 'pea or soy' : 'pea';
  if (no.has('dairy')) return `Protein powder (${plant})`;
  return f.has('veg') ? `Protein powder (${plant}, or whey if you take dairy)` : 'Whey protein';
}
// What a typical product of each kind can contain besides its active part [J]: capsules, carrier oils, lecithin, lanolin
// (vitamin D3) and milk used in making ashwagandha extract. Only ever used to withhold. '*' = any allergy at all.
const MAY = { vitd: ['fish', 'soy', 'peanut'], omega3: ['fish', 'shellfish', 'soy'], protein: ['*'], ashwagandha: ['dairy'] };
const NOT_VEGAN = { vitd: 'D3 made from sheep\'s wool', ashwagandha: 'milk' };
export const INGREDIENT_DOSE = 'No dose shown: check the ingredients with your pharmacist first.';
const TAG_WORD = { dairy: 'dairy', gluten: 'gluten', nuts: 'nuts', peanut: 'peanut', egg: 'egg', fish: 'fish', shellfish: 'shellfish', sesame: 'sesame', soy: 'soy' };
function unsureFor(id, c = {}) {
  const cant = new Set([...(c.allergies || []), ...(c.exclude?.avoid || [])]), may = MAY[id];
  if (may) { const hit = may.includes('*') ? [...cant] : may.filter(t => cant.has(t)); if (hit.length) return hit.map(t => TAG_WORD[t] || t).join(' or '); }
  return c.exclude?.diet === 'vegan' && NOT_VEGAN[id] ? NOT_VEGAN[id] : null;
}
/** What in a product of this name she has said she can't have or doesn't eat, as a word, or null. Reads the name only. */
const MADE_OF = [[/fish oil|cod liver|krill|salmon oil|marine collagen/i, 'fish'], [/whey|casein|colostrum/i, 'dairy'], [/\begg\b|albumen/i, 'egg'], [/\bsoya?\b/i, 'soy'], [/peanut/i, 'peanut'], [/almond|walnut|hazelnut|cashew/i, 'nuts'], [/krill|glucosamine|chitosan/i, 'shellfish'], [/sesame|tahini/i, 'sesame'], [/wheat|barley/i, 'gluten']];
export function conflictIn(text = '', c = {}) { const no = excludedTags(c), hit = MADE_OF.find(([re, t]) => no.has(t) && re.test(String(text))); return hit ? TAG_WORD[hit[1]] : null; }
export function guide(c = {}) {
  const f = new Set(cleanFlags(c.flags)), no = excludedTags(c), items = [], notes = [];
  const gate = doseGate(c); if (gate?.block) return { blocked: gate.guide, gate: gate.why, items, notes };
  const meds = f.has('meds') ? ' You take regular medication: check with your doctor or pharmacist first.' : '';
  // Master brief (13 Dec 2026): with a declared medicine, or no age on file, nothing here counts as a go-ahead; every
  // surface that reads the guide (Food, chat, the supplement checker) treats the items as "ask first".
  // 20 Dec 2026 (QK's final decision, pre-launch brief §4): under any gate reason the items keep their name, reason,
  // evidence and warnings, but no number: the dose is withheld (gate.dose) until the missing answer is given. The age
  // and "health question" notes that used to sit on every item are now the gate's one sentence (gateLine), shown once.
  const askFirst = !!gate;
  const add = (id, name, dose, when, why, evidence, caution = '') => items.push({ id, name, dose, when, why, evidence: EV[evidence], caution: (caution + meds).trim(), ...(askFirst ? { askFirst: true } : {}) });

  // Creatine: anyone doing strength or power training.
  if (((c.trainDays || 0) >= 2 || ['muscle', 'recomp', 'strength', 'athlete', 'power'].includes(c.goal)) && !f.has('kidney') && !c.renalReview) add('creatine', 'Creatine monohydrate', '3–5 g a day', 'Any time, every day (also on rest days). No loading needed.',
    `${c.trainDays ? `You train ${c.trainDays} days a week.` : 'You are training for muscle and strength.'} Creatine is the best-studied supplement for strength, power and muscle.`, 'strong', 'Drink enough water. It can add 1–2 kg of water weight in muscle.');
  // Vitamin D: most people in the Gulf and South Asia are low despite the sun; a known low level makes it the first item.
  // 25 Dec 2026 (Digital Twin brief 07.04): Food reads the result the way Bloods does. With the saved results in the
  // context (c.labs, from contextOf), a dose line needs what the Bloods card needs: a result below the range the lab
  // printed, not over a year old and not contradicted. A bare number (c.vitD with no c.labs) is the older path that
  // tests and the knowledge answers use. A product already on the member's list means nothing is added (below).
  const dSig = c.labs ? c.labs.vitd || null : undefined;
  const lowD = dSig === undefined ? c.vitD != null && c.vitD < 50 : !!dSig && lowOf(dSig) && !dSig.stale && !dSig.conflict;
  const dValue = dSig ? `${dSig.value} ${dSig.unit || ''}`.trim() : c.vitD != null ? `${Math.round(c.vitD)} nmol/L` : '';
  const dHave = totals(c.mine || []).find(x => x.key === 'vitd');
  // 26 Dec 2026 (audit J02): the "little sun" amount obeys the same two checks as the low-result amount. A result on file
  // the app can't use (no lab range, over a year old, contradicted) gives no amount, and nothing is added on top of a
  // vitamin D product already on her list.
  const dLab = dSig ? doseGate({ age: 30, confirmedNone: true }, { lab: dSig }) : null;
  // 23 Dec 2026 (audit 03 finding 6): risk-based. Only for little sun or a low result on file; an untested adult with
  // ordinary sun is no longer offered it (Endocrine Society 2024, PMID 38828931). Little sun: the reference intake.
  if (lowD || (f.has('lowSun') && (c.vitD == null || c.vitD < 75))) add('vitd', 'Vitamin D3', dHave ? VITD_HAVE_DOSE : dLab ? 'No dose shown yet.' : lowD ? VITD_LOW_DOSE : '600–800 IU (15–20 µg) a day', 'With a meal that has some fat.',
    lowD ? (dSig ? `Your last vitamin D result was ${dValue}, below your lab's range.` : `Your last vitamin D result was ${dValue}, below the usual 50.`) : 'You are mostly indoors or covered up, so your skin makes little vitamin D. This is the everyday reference amount.',
    'moderate', dHave || dLab ? `Show your result to your doctor or pharmacist.` : lowD ? 'Show your result to your doctor. Do not take more than 4,000 IU a day unless your doctor says so.' : 'Do not take more than 4,000 IU a day unless your doctor says so.');
  { const d = items.find(i => i.id === 'vitd'); if (d && dHave) d.noAdd = true; else if (d && dLab) Object.assign(d, { askFirst: true, withheld: 'lab', why: dLab.sentence }); }
  // Omega-3: only when the log shows little fish.
  const algae = f.has('veg') || no.has('fish');
  if (((c.loggedDays || 0) < 5) || (c.fishDays || 0) < 2 || algae) add('omega3', algae || c.allergyOpen ? 'Algae oil (EPA + DHA)' : 'Fish oil (EPA + DHA)', '500 mg to 1 g of EPA + DHA a day', 'With food.',
    algae ? 'You don\'t eat fish. Algae oil gives the same omega-3 fats.' : (c.loggedDays || 0) < 5 ? 'Unless you eat oily fish twice a week. Two fish meals a week cover this without a supplement.' : `Your food log shows fish on ${c.fishDays || 0} of the last 14 days. Two fish meals a week would cover this without a supplement.`,
    'moderate', 'If you take blood-thinning medicine, ask your doctor first.');
  // Protein powder: only when food is short. The type follows what she eats (26 Dec 2026, audit J04).
  const powder = proteinName(c, f, no);
  if (powder && c.proteinTarget && c.proteinAvg != null && c.proteinAvg < 0.8 * c.proteinTarget) add('protein', powder, `One 25–30 g serving a day (you are about ${Math.round(c.proteinTarget - c.proteinAvg)} g short)`, 'After training or with breakfast.',
    `You average ${Math.round(c.proteinAvg)} g of protein against a target of ${Math.round(c.proteinTarget)} g. Food first: ${proteinFoods(c.allergyOpen ? new Set([...no, ...ALLERGEN_TAGS()]) : no)}. A shake fills the gap.`, 'strong');
  else if (powder && c.proteinTarget && c.proteinAvg == null && ['muscle', 'recomp', 'lose', 'strength', 'athlete', 'power'].includes(c.goal)) add('protein', powder, 'One 25–30 g serving, on days food falls short', 'After training or with breakfast.',
    `Your target is ${Math.round(c.proteinTarget)} g of protein a day. Food first; a shake helps on the days you can't reach it.`, 'strong');
  // Caffeine before training (tea or coffee counts).
  if ((c.trainDays || 0) >= 2 && !f.has('heart')) add('caffeine', 'Caffeine (coffee, tea or a tablet)', c.weightKg ? (mg => (mg >= CAFFEINE_DOSE_MAX ? `About ${CAFFEINE_DOSE_MAX} mg (the most at one time)` : `About ${mg} mg (3 mg per kg)`))(Math.round(c.weightKg * 3 / 10) * 10) : `3 mg per kg of body weight, and never more than ${CAFFEINE_DOSE_MAX} mg at one time`, '30–60 minutes before training. Not after mid-afternoon, so it doesn\'t spoil your sleep.',
    'It makes hard sessions feel easier and helps strength and endurance. A strong coffee has about 100–150 mg.', 'strong', 'Skip it if it makes you anxious or jittery. Count tea, coffee and energy drinks: no more than 400 mg in a day.');
  // Magnesium and glycine for sleep are no longer suggested (23 Dec 2026, audit 03 finding 6): the app's own evidence
  // table rates the magnesium sleep trials low to very low quality, and the glycine trials are very small (n = 10–19).
  // Food comes first: nuts, seeds, beans and leafy greens for magnesium. A member's own product is still checked.
  // Sleep and stress: low-risk options first.
  if (c.stressHigh || c.sleepPoor) add('theanine', 'L-theanine', '200 mg', c.sleepPoor ? 'In the evening.' : 'When you feel stressed, or in the evening.', c.stressHigh ? 'Your check-ins show high stress. Theanine (found in tea) may help you feel calmer without making you sleepy.' : 'It may help you wind down before bed.', 'limited', 'Skip it if it gives you vivid dreams.');
  if (c.stressHigh && !f.has('thyroid') && !f.has('liver')) add('ashwagandha', 'Ashwagandha (KSM-66 or Sensoril)', '300–600 mg a day of a standardised extract', 'With food, in the evening.', 'Your check-ins show high stress. In trials it lowered stress and helped sleep, more at 600 mg and after 8 weeks.', 'moderate', 'Take it for 8 weeks, then a 2-week break. Stop and see a doctor if your skin or eyes turn yellow or your urine darkens. Not with liver or thyroid disease, or with sedatives.');
  // B12: vegetarians and vegans.
  if (f.has('veg')) add('b12', 'Vitamin B12', 'At least 10 µg a day, or 2,000 µg once a week', 'Any time.', 'B12 comes almost only from animal foods, so vegetarians and vegans need a reliable source.', 'strong');
  // PMOS (previously called PCOS), as the client reported it.
  if (f.has('pmos')) {
    add('inositol', 'Myo-inositol', '2 g twice a day (4 g a day)', 'Morning and evening.',
      'You told the app about PMOS (previously called PCOS). The 2023 international guideline says inositol can be considered; it is well tolerated, and the evidence for cycles and insulin is limited.', 'limited', 'Tell the doctor who looks after your PMOS, especially if you are trying to conceive.');
    items.push({ id: 'berberine', name: 'Berberine', dose: 'Only with your doctor: studies used 500 mg two or three times a day with meals', when: 'Ask first.',
      why: 'Small trials in PMOS (then called PCOS) show better insulin and cholesterol numbers. It acts like a medicine and interacts with others (including metformin).', evidence: EV.limited,
      caution: 'Ask your doctor before taking it. Never in pregnancy or while breastfeeding.', askFirst: true });
    notes.push('With PMOS, the things with the strongest evidence are regular training, enough protein and a steady weight. Supplements come after those.');
  }
  if (c.stressHigh && (f.has('thyroid') || f.has('liver'))) notes.push('Ashwagandha is left out because of your thyroid or liver condition.');
  if (f.has('kidney')) notes.push('With kidney disease, creatine and magnesium are left out. Ask your kidney doctor before any supplement.');
  else if (c.renalReview) notes.push('Creatine is left out: a kidney result on file needs your doctor\'s view first.');
  if (dSig && !lowD && dSig.band === 'none' && !dSig.conflict) notes.push('Your vitamin D result has no lab range the app can use, so it shows no vitamin D dose. Show the result to your doctor.');
  // Allergy (25 Dec 2026, Digital Twin brief 07.03): the app does not know what is inside a product.
  if ((c.allergies || []).length) notes.push(ALLERGY_LINE);
  if (f.has('veg') || c.sex === 'female') notes.push('Iron: only with a blood test. Ask your doctor for a ferritin test if you are often tired; the app does not suggest iron without one.');
  notes.push('Supplements add to a good diet; they do not replace it, and none of these treats a condition. Buy products that are third-party tested.');
  // QK's supplements rule (10 Dec 2026; scorecard sup-01, 16 Dec 2026): dosed suggestions only for people with no declared
  // medicine. With a regular medicine the guide names the item and why, but the dose is the pharmacist's or doctor's call,
  // matching fromBloods() ("declared medicine → food only, no dose").
  // 20 Dec 2026: every gate reason (not only a medicine) withholds the number, berberine included.
  // An item whose usual products can contain something she told the app she can't have: the contents are unknown here, so
  // no amount and no Take button until a pharmacist has read the label (26 Dec 2026, audit J04).
  for (const i of items) { const hit = unsureFor(i.id, c); if (hit && !i.withheld) Object.assign(i, { askFirst: true, withheld: 'ingredients', dose: INGREDIENT_DOSE, caution: `${i.caution} Some of these products contain ${hit}.`.trim() }); }
  if (gate) { for (const i of items) { i.dose = gate.dose; i.withheld = gate.why; } return { items, notes, gate: gate.why, gateLine: gateLine(gate) }; }
  return { items, notes };
}

/* ---------- My supplements: the client's own list, checked against the research above ---------- */
export const TIMES = Object.freeze([
  { id: 'morning', label: 'Morning' }, { id: 'meal', label: 'With a meal' }, { id: 'evening', label: 'Evening' }, { id: 'training', label: 'Before training' },
]);
// unit: the one the dose is checked in. lo–hi: the dose the research used. max: above this, the app says so.
const KNOWN = [
  { id: 'berberine', re: /berberine/i, name: 'Berberine', askFirst: true },
  { id: 'iron', re: /\biron\b|ferrous|ferric/i, name: 'Iron', ironRule: true },
  { id: 'inositol', re: /inositol/i, name: 'Myo-inositol', unit: 'g', lo: 2, hi: 4, max: 4, used: '2–4 g a day, often 2 g twice a day' },
  { id: 'magnesium', re: /magnes/i, name: 'Magnesium', unit: 'mg', lo: 200, hi: 250, max: MAGNESIUM_SUPP_MAX, used: '200–250 mg of magnesium', maxWhy: 'The app uses 250 mg a day from supplements as the upper limit (the EU level; the US level is 350 mg). Check the label for elemental magnesium.' },
  { id: 'ashwagandha', re: /ashwagandha|withania|ksm-?66|sensoril/i, name: 'Ashwagandha', unit: 'mg', lo: 300, hi: 600, max: 600, used: '300–600 mg a day of a standardised extract' },
  { id: 'creatine', re: /creatine/i, name: 'Creatine', unit: 'g', lo: 3, hi: 5, max: 10, used: '3–5 g a day', noExtra: true },
  { id: 'vitd', re: /vit(amin)?\.?\s*d\b|vit(amin)?\.?\s*d3|\bd3\b|cholecalciferol/i, name: 'Vitamin D3', unit: 'IU', lo: 1000, hi: 2000, max: 4000, used: '1,000–2,000 IU (25–50 µg) a day', maxWhy: '4,000 IU a day is the upper limit for adults set by health authorities. Stay under it unless your doctor tells you otherwise.' },
  { id: 'omega3', re: /omega|fish oil|algae oil|\bepa\b|\bdha\b|cod liver/i, name: 'Omega-3 (EPA + DHA)', unit: 'mg', lo: 500, hi: 1000, max: 2000, used: '500 mg to 1 g of EPA + DHA a day', overNote: 'In trials, omega-3 supplements were linked to more atrial fibrillation (an irregular heartbeat), and the risk was higher above 1 g a day.', maxWhy: 'Count only the EPA + DHA on the label, not the capsule weight: a 1,000 mg fish oil capsule often has about 300 mg.' },
  { id: 'folate', re: /\bfol(ic acid|ic|ate|inic acid)\b|methyl-?folate|\b5-?mthf\b/i, name: 'Folic acid', unit: 'µg', lo: 400, hi: 400, max: 1000, used: '400 µg a day', maxWhy: '1,000 µg a day of folic acid from supplements and fortified foods is the adult upper limit (NIH ODS folate fact sheet; EFSA 2006). Stay under it unless your doctor tells you otherwise.' },
  { id: 'b12', re: /\bb[- ]?12\b|cobalamin/i, name: 'Vitamin B12', unit: 'µg', lo: 10, hi: 2000, max: 2000, used: 'at least 10 µg a day, or 2,000 µg once a week' },
  { id: 'protein', re: /whey|casein|protein|isolate/i, name: 'Protein powder', unit: 'g', lo: 20, hi: 40, max: 40, used: 'a 20–40 g serving' },
  { id: 'caffeine', re: /caffeine|coffee|espresso|pre-?workout/i, name: 'Caffeine', unit: 'mg', perKg: [3, 6], max: CAFFEINE_DOSE_MAX, used: '3 mg per kg of body weight, up to 200 mg at one time (studies go to 6 mg per kg)', maxWhy: 'For most healthy adults, health authorities (EFSA) see no safety concern up to 200 mg at a time and 400 mg a day.' },
  { id: 'theanine', re: /theanine/i, name: 'L-theanine', unit: 'mg', lo: 100, hi: 400, max: 400, used: '100–400 mg' },
  { id: 'glycine', re: /\bglycine\b/i, name: 'Glycine', unit: 'g', lo: 3, hi: 3, max: 3, used: '3 g before bed (very small trials: Bannai 2012, PMID 22529837)' },
];
/** Which supplement in the research table a name matches, or null. */
export function match(name = '') { return KNOWN.find(k => k.re.test(name)) || null; }
/** The guide's items as choices for the add form (known ones only). */
export const CHOICES = Object.freeze(KNOWN.filter(k => !k.ironRule).map(k => ({ id: k.id, name: k.name, unit: k.unit || '' })));

const toMg = { g: 1000, mg: 1, 'µg': 0.001 };
/** An amount in unit u as the item's unit want, or null. Vitamin D only: 1 µg = 40 IU. Never IU → µg. */
function convert(amount, u, want) {
  const from = String(u || '').toLowerCase(), to = String(want || '').toLowerCase();
  if (!to || from === to) return amount;
  if (to === 'iu' && from === 'µg') return amount * 40; // vitamin D: 1 µg = 40 IU
  if (to === 'µg' && from === 'iu') return null;
  if (toMg[from] && toMg[to]) return +(amount * toMg[from] / toMg[to]).toFixed(3);
  return null;
}
/**
 * The dose in a label line or dose box, with how sure the app is (js/quantity.js reads it).
 * @returns { status: 'ok'|'missing'|'unclear', amount, unit, raw, why }. "unclear": the person is asked to correct it;
 *   amount is null unless status is 'ok', never 0.
 * o.guide: the text is the guide's own dose wording ("1,000–2,000 IU (25–50 µg) a day"): its range reads as the low
 *   end, as it always has. Typed text with a range is "unclear".
 */
export function readDose(text = '', unit = '', { guide = false } = {}) {
  const raw = String(text ?? '');
  const cup = raw.match(/(\d+(?:\.\d+)?)?\s*(cups?|mugs?|shots?)\b/i);
  if (cup && unit === 'mg') return { status: 'ok', amount: (+cup[1] || 1) * (/shot/i.test(cup[2]) ? 65 : 100), unit: 'mg', raw, why: null };
  const q = settle(readQuantity(raw, { unit, range: guide ? 'low' : null }), (a, u) => convert(a, u, unit));
  if (q.status === 'unclear') return { status: 'unclear', amount: null, unit, raw, why: q.why };
  if (q.status !== 'ok') return { status: 'missing', amount: null, unit, raw, why: q.status === 'count' ? `"${raw.trim()}" is a number of ${q.unit || 'servings'}, not an amount` : 'no amount given' };
  const amount = convert(q.amount, q.unit, unit);
  if (amount == null) return { status: 'missing', amount: null, unit, raw, why: `${q.unit} can't be changed into ${unit}` };
  return { status: 'ok', amount, unit: unit || q.unit, raw, why: null };
}
/** "5 g", "2000iu", "5,000 IU", "50 mcg", "300" → { amount, unit } in the item's unit, or null (missing or unclear). A bare number takes the item's unit. */
export function parseDose(text = '', unit = '', o = {}) {
  const d = readDose(text, unit, o);
  return d.status === 'ok' ? { amount: d.amount, unit: d.unit } : null;
}
const n = x => x.toLocaleString('en', { maximumFractionDigits: 1 });

/**
 * Check one supplement the client added.
 * @param s { name, dose (text from the label, like "5 g") }
 * @param c the same context as guide()
 * @returns { kind: 'ok'|'above'|'nodose'|'unclear'|'unknown'|'doctor'|'blocked'|'recorded', key, onGuide, text, caution }
 *   recorded: saved on their list, no verdict yet (the eligibility gate is waiting for their age or health answer).
 *   unclear: the dose can be read two ways ("1,5 mg", "5,000" with no unit), so the app asks for a correction.
 */
export function check(s = {}, c = {}) {
  const f = new Set(cleanFlags(c.flags)), k = match(s.name);
  const meds = f.has('meds') ? 'You take regular medication: check with your doctor or pharmacist before taking any of these.' : '';
  const out = (kind, text, caution = '') => ({ kind, key: k?.id || null, onGuide, text, caution: [caution, meds].filter(Boolean).join(' ') });
  let onGuide = false;
  const gate = doseGate(c); // the shared rule (19 Dec 2026): age band and life stage count, not only an exact age or a flag
  if (gate?.why === 'age') return { kind: 'blocked', key: k?.id || null, onGuide, text: gate.check, caution: '' };
  if (gate?.block) return out('doctor', gate.check);
  { const has = conflictIn(`${s.name || ''} ${s.contains || ''}`, c);
    if (has) return out('doctor', `You told the app you don't have ${has}, and this is usually made with it. Check the label with your pharmacist before you take it.`); }
  if (!k) return out('unknown', 'The app doesn\'t have enough research to judge this one. Ask a pharmacist or your doctor, or ask QK.');
  if (k.ironRule) return out('doctor', 'Iron: only if your doctor advises it after a blood test. The app does not check iron doses.');
  if (k.askFirst) return out('doctor', 'Berberine acts like a medicine and can interact with medicines, including metformin. Take it only if your doctor agrees.', 'Never in pregnancy or while breastfeeding.');
  if (f.has('kidney') && ['creatine', 'magnesium'].includes(k.id)) return out('doctor', `With kidney disease, the app leaves ${k.id} out. Ask your kidney doctor before taking it.`);
  if (k.id === 'ashwagandha' && (f.has('thyroid') || f.has('liver'))) return out('doctor', 'With a thyroid or liver condition, the app leaves ashwagandha out. Ask your doctor before taking it.');
  if (k.id === 'caffeine' && f.has('heart')) return out('doctor', 'With a heart or blood pressure condition, ask your doctor about caffeine before training.');
  // 20 Dec 2026 (QK's final decision): under the other gate reasons the item stays recorded (the person may keep a list of
  // what they already take) but the app gives no verdict and no number of its own. The warnings above stay, an amount
  // that can't be read still asks for a correction, and one above the safe upper level is still said, without a
  // "usual dose" figure or a figure for their weight.
  if (gate) {
    const rd0 = readDose(s.dose, k.unit, { guide: !!s.guide });
    if (rd0.status === 'unclear') return out('unclear', `The app can't be sure of the dose "${String(s.dose).trim()}": ${rd0.why}. Type it again as it reads on the label, with its unit (mg, µg or IU).`);
    if (rd0.status === 'ok' && k.max != null && rd0.amount > k.max) { const L = LIMITS[k.id];
      return out('above', `What you take is above the usual upper amount.${L ? ` The upper limit is ${L.max.toLocaleString('en')} ${L.unit} a day ${L.why}.` : ''} Ask your pharmacist or doctor before staying at this dose.`); }
    return out(['meds', 'condition'].includes(gate.why) ? 'doctor' : 'recorded', gate.check);
  }
  const g = guide(c); onGuide = !!g.items?.some(i => i.id === k.id);
  const where = onGuide ? 'On your guide' : 'Not on your guide right now';
  // Caffeine: the research dose is per kg, but the flag is EFSA's 200 mg at a time, and no personal figure above 400 mg is shown.
  const lo = k.perKg ? (c.weightKg ? k.perKg[0] * c.weightKg : null) : k.lo, max = k.max, studyTop = k.perKg && c.weightKg ? Math.min(400, Math.round(k.perKg[1] * c.weightKg / 10) * 10) : null;
  const rd = readDose(s.dose, k.unit, { guide: !!s.guide }), d = rd.status === 'ok' ? rd : null;
  if (rd.status === 'unclear') return out('unclear', `${where}. The app can't be sure of the dose "${String(s.dose).trim()}": ${rd.why}. Type it again as it reads on the label, with the unit, like ${k.unit === 'IU' ? '1000 IU' : `100 ${k.unit}`}.`);
  if (!d) return out('nodose', `${where}. Add the dose from the label to check it. The usual dose is ${k.used}.`);
  const amt = `${n(d.amount)} ${d.unit}`;
  if (d.amount > max) return out('above', `${amt} is above the usual dose, which is ${k.used}.${studyTop ? ` For your weight, up to about ${n(studyTop)} mg has been used.` : ''}${k.overNote ? ' ' + k.overNote : ''} ${k.maxWhy || 'Ask Muhammad, or your doctor or pharmacist, before staying at this dose.'}`);
  if (k.hi != null && d.amount > k.hi) return out('ok', `${where}. ${amt} is more than the usual dose (${k.used}).${k.noExtra ? ` Taking more than ${k.used} has not been shown to add benefit.` : ''}`, k.overNote || '');
  if (lo == null) return out('nodose', `${where}. The usual dose is ${k.used}. Add your weight in your profile to check your dose.`);
  if (d.amount < lo * 0.5 && k.id !== 'b12') return out('ok', `${where}. ${amt} is below the usual dose (${k.used}). Ask QK before changing your dose.`);
  return out('ok', `${where}. ${amt} is a usual dose.`);
}

/* ---------- Daily totals across everything taken (QK, 2026-12-05) ----------
   The same nutrient can come from more than one product: magnesium glycinate and a multivitamin, vitamin D3 and a
   multivitamin, caffeine from coffee and a pre-workout. These are the usual daily upper limits for adults. */
export const LIMITS = Object.freeze({
  magnesium: { name: 'Magnesium', unit: 'mg', max: MAGNESIUM_SUPP_MAX, why: 'from supplements (the EU limit; the US one is 350 mg, and the app uses the stricter)' }, // 23 Dec 2026: 350 → 250
  vitd: { name: 'Vitamin D', unit: 'IU', max: 4000, why: 'for adults' },
  caffeine: { name: 'Caffeine', unit: 'mg', max: CAFFEINE_DAY_MAX, why: 'for healthy adults (EFSA)' },
  omega3: { name: 'Omega-3 (EPA + DHA)', unit: 'mg', max: 2000, why: 'above this, trials saw more heart-rhythm problems (atrial fibrillation)' },
  // Folic acid: the adult UL is 1,000 µg a day from supplements and fortified foods (NIH ODS folate fact sheet;
  // IOM 1998; EFSA 2006). Food folate doesn't count towards it.
  folate: { name: 'Folic acid', unit: 'µg', max: 1000, why: 'from supplements and fortified foods (NIH ODS, EFSA)' },
});
/**
 * A multivitamin's label ("Magnesium 100 mg, vitamin D3 5,000 IU") for the nutrients with a limit.
 * @returns { found: [{ key, amount, raw }], unresolved: [{ key, raw, why, status }] }: every part that names one of
 *   them is in exactly one list, with its original text. Nothing is dropped and nothing is read as 0.
 */
export function readContents(text = '') {
  const found = [], unresolved = [];
  for (const part of splitList(text, { words: true })) { // "5,000" stays one number; "D3" isn't 3 IU (js/quantity.js)
    const k = match(part); if (!k || !LIMITS[k.id]) continue;
    const d = readDose(part, LIMITS[k.id].unit);
    if (d.status === 'ok') found.push({ key: k.id, amount: d.amount, raw: part });
    else unresolved.push({ key: k.id, raw: part, why: d.why, status: d.status });
  }
  return { found, unresolved };
}
/** "Magnesium 100 mg, vitamin D3 1000 IU" (a multivitamin's label) → [{ key, amount }] for the nutrients with a limit that could be read. */
export function contents(text = '') { return readContents(text).found.map(({ key, amount }) => ({ key, amount })); }
/**
 * What the list adds up to in a day, against the upper limits. mine: [{ name, dose, contains? }].
 * foodCaffeine: caffeine (mg) from drinks logged in Food today. Returns rows for each nutrient that has a source:
 * [{ key, name, unit, amount, max, why, over, sources: [name], unresolved: [{ source, raw, why }], complete }],
 * over-limit first. A product whose amount is missing or unclear is never counted as 0: it is listed in unresolved,
 * complete is false, and amount is what the readable products add up to ("at least").
 * The product's own nutrient (its name) counts from its dose unless its contents already list that nutrient, so it is
 * neither dropped nor counted twice (17 Dec 2026).
 */
/**
 * One day of the client's own supplement list, kept apart (journey brief, 19 Dec 2026). Reproduced on v306: Food summed
 * the whole saved list and showed it as "… today, above the usual daily limit" whatever had been taken or skipped.
 *   projected: totals over the limit if everything on the list is taken (a plan, never called "today"). It does not
 *              change with Skip or Undo, so a warning never disappears because an item was skipped.
 *   taken:     totals over the limit from the items marked Taken that day (with that day's food caffeine).
 *   counts:    taken, skipped and not marked (unknown: never shown as skipped, never counted as taken).
 * @param mark id => { s: 'taken'|'skip' } | null for the day
 */
export function dayStatus(mine = [], mark = () => null, foodCaffeine = 0) {
  const st = m => mark(m.id)?.s || null, taken = mine.filter(m => st(m) === 'taken');
  return { projected: totals(mine, foodCaffeine).filter(x => x.over), taken: totals(taken, foodCaffeine).filter(x => x.over),
    counts: { taken: taken.length, skipped: mine.filter(m => st(m) === 'skip').length, unknown: mine.filter(m => !st(m)).length } };
}
export function totals(mine = [], foodCaffeine = 0) {
  const sum = {}, row = key => (sum[key] ||= { amount: 0, sources: [], unresolved: [] });
  const put = (key, amount, src) => { const r = row(key); r.amount += amount; if (!r.sources.includes(src)) r.sources.push(src); };
  const gap = (key, source, raw, why) => row(key).unresolved.push({ source, raw: String(raw || '').trim(), why });
  for (const m of mine) {
    const k = match(m.name), inside = readContents(m.contains || ''), name = m.name || 'a product';
    inside.found.forEach(x => put(x.key, x.amount, name));
    inside.unresolved.forEach(x => gap(x.key, name, x.raw, x.why));
    const listed = new Set([...inside.found, ...inside.unresolved].map(x => x.key));
    if (k && LIMITS[k.id] && !listed.has(k.id)) {
      const d = readDose(m.dose || '', LIMITS[k.id].unit, { guide: !!m.guide });
      if (d.status === 'ok') put(k.id, d.amount, name); else gap(k.id, name, m.dose, d.why);
    }
  }
  if (foodCaffeine > 0) put('caffeine', foodCaffeine, 'drinks in your food log today');
  return Object.entries(sum).map(([key, v]) => ({ key, ...LIMITS[key], amount: Math.round(v.amount), sources: v.sources, over: v.amount > LIMITS[key].max, unresolved: v.unresolved, complete: !v.unresolved.length }))
    .sort((a, b) => b.over - a.over);
}
/** "Multivitamin (\"1,5 µg\": why)" for a totals row's unresolved list: names each item and quotes what was typed. */
export const unresolvedText = (u = []) => u.map(x => (x.raw ? `${x.source} ("${x.raw}")` : x.source)).filter((v, i, a) => a.indexOf(v) === i).join(', ');
/** Caffeine from today's logged drinks, roughly: brewed coffee 100 mg, espresso drinks 65, chai or tea 40, cola 35, energy drink 80. */
export function foodCaffeine(entries = []) {
  const per = [[/energy drink|red ?bull|monster/i, 80], [/espresso|latte|cappuccino|flat white|americano|cortado|macchiato/i, 65], [/coffee|nescafe/i, 100], [/chai|\btea\b/i, 40], [/cola|coke|pepsi/i, 35]];
  return Math.round(entries.reduce((a, e) => { const hit = per.find(([re]) => re.test(e.name || '')); return a + (hit ? hit[1] * (+e.opts?.servings || 1) : 0); }, 0));
}

/* ---------- More clash checks for "My supplements" (QK, 2026-12-10) [J] ----------
   Same idea as the skin-routine clash checker: what the client takes, checked against itself and against their day.
   Sources: vitamin A upper limit 3,000 µg RAE (10,000 IU) a day for adults (NIH ODS fact sheet; EFSA 2006); iron and
   calcium compete for absorption, so space them about 2 hours apart (NIH ODS iron fact sheet); tea and coffee
   polyphenols cut non-haem iron absorption (Hurrell 1999, Br J Nutr); biotin can make thyroid and other immunoassay
   results wrong, so the person tells the lab they take it (FDA safety communication 2019; no fixed pause time in the app); St John's wort and grapefruit
   change how the liver handles many medicines (NIH NCCIH; FDA). Caffeine after mid-afternoon delays sleep (Drake 2013,
   J Clin Sleep Med: 400 mg 6 hours before bed). Never blocks, never prescribes. */
const EXTRA = {
  vita: /vit(amin)?\.?\s*a\b|retinol|retinyl|cod liver/i,
  calcium: /calcium|\bcal-?mag\b/i,
  biotin: /biotin|\bb7\b|hair,? skin|hair & skin|hair and nails/i,
  stjohn: /st\.? ?john'?s? ?wort|hypericum/i,
  grapefruit: /grapefruit|seville orange|pomelo/i,
  preworkout: /pre-?workout|c4\b|ghost|stim/i,
  iron: /\biron\b|ferrous|ferric/i,
};
export const VITA_LIMIT = Object.freeze({ name: 'Vitamin A', unit: 'µg', max: 3000, maxIU: 10000, why: 'for adults (NIH ODS, EFSA)' });
const has = (m, re) => re.test(`${m.name || ''} ${m.contains || ''}`);
/**
 * Clashes in the client's own list: [{ id, level: 'warn'|'info', text }].
 * @param mine [{ name, dose, time, contains }]  @param ctx { foodToday: [names], testSoon: { tsh: boolean }, flags }
 */
export function clashes(mine = [], ctx = {}) {
  const out = [], add = (id, level, text) => out.push({ id, level, text });
  // Vitamin A across products (label in IU or µg RAE).
  // A product with no readable amount is unknown, never zero: the app never says "under the limit" when it can't add
  // them up (13 Dec 2026 review, clinical.md shared exclusions).
  // 17 Dec 2026: read with the shared tokenizer (js/quantity.js), so "10,000 IU" in a contents list is 3,000 µg, not 3.
  // A bare number is µg, as before; IU → µg uses 0.3 (retinol); an amount that can be read two ways is "unclear".
  const toVitA = (a, u) => ({ iu: a * 0.3, 'µg': a, mg: a * 1000, g: a * 1e6 })[String(u).toLowerCase()] ?? null;
  const aProd = mine.filter(m => has(m, EXTRA.vita)), aRead = aProd.map(m => {
    const text = splitList(m.contains || '').find(p => EXTRA.vita.test(p)) || m.dose || '';
    const q = settle(readQuantity(text, { unit: 'µg' }), toVitA);
    return { status: q.status, v: q.status === 'ok' ? toVitA(q.amount, q.unit) : null, raw: String(text).trim() };
  }), vitA = aRead.map(r => r.v);
  const aTotal = Math.round(vitA.reduce((a, b) => a + (b || 0), 0)), aUnknown = aProd.filter((m, i) => vitA[i] == null).map(m => m.name || 'a product');
  const aUnclear = aProd.map((m, i) => (aRead[i].status === 'unclear' ? `${m.name || 'a product'} ("${aRead[i].raw}")` : null)).filter(Boolean);
  const fixA = aUnclear.length ? ` The amount in ${aUnclear.join(', ')} can be read more than one way: type it again as it reads on the label.` : '';
  const lim = `${VITA_LIMIT.max.toLocaleString('en')} µg (${VITA_LIMIT.maxIU.toLocaleString('en')} IU)`;
  if (aTotal > VITA_LIMIT.max) add('vita', 'warn', `Vitamin A adds up to ${aUnknown.length ? 'at least' : 'about'} ${aTotal.toLocaleString('en')} µg a day, above the adult upper limit of ${lim}. Drop one of the products.${fixA}`);
  else if (vitA.length > 1 && aUnknown.length) add('vita', 'info', `Vitamin A is in ${vitA.length} of your products, and the amount isn't known for ${aUnknown.join(', ')}. The app can't add them up, so it can't check them against the adult upper limit of ${lim}. Show the labels to your pharmacist.${fixA}`);
  else if (vitA.length > 1) add('vita', 'info', `Vitamin A is in ${vitA.length} of your products. From the amounts you entered, together they come to about ${aTotal.toLocaleString('en')} µg a day, under the adult upper limit of ${lim}.`);
  // Vitamin D in more than one product, over the limit.
  // An amount that is missing or can't be read is never 0: "at least", and the item is named (17 Dec 2026).
  const tot = totals(mine), stacked = (id, label, unit) => {
    const t = tot.find(x => x.key === id); if (!t) return;
    const gaps = t.unresolved || [], products = new Set([...t.sources, ...gaps.map(u => u.source)]);
    const lim = `${LIMITS[id].max.toLocaleString('en')} ${unit}`, miss = gaps.length ? ` The amount for ${unresolvedText(gaps)} isn't counted: correct it in My supplements.` : '';
    if (t.over && t.sources.length > 1) add(id, 'warn', `${label} from ${t.sources.join(' + ')} adds up to ${gaps.length ? 'at least ' : ''}${t.amount.toLocaleString('en')} ${unit} a day, above the adult upper limit of ${lim} (NIH ODS, EFSA). Drop one of them.${miss}`);
    else if (!t.over && gaps.length && products.size > 1) add(id, 'info', `${label} is in ${products.size} of your products, but the amount for ${unresolvedText(gaps)} can't be read, so the app can't check the total against the adult upper limit of ${lim}. Correct it in My supplements, or show the labels to your pharmacist.`);
  };
  stacked('vitd', 'Vitamin D', 'IU');
  // Folic acid in more than one product, over the limit (one product over it gets the check's own "above" line).
  stacked('folate', 'Folic acid', 'µg');
  const iron = mine.filter(m => has(m, EXTRA.iron)), calcium = mine.filter(m => has(m, EXTRA.calcium));
  if (iron.length && calcium.length) {
    const same = iron.some(i => calcium.some(c => i !== c && (i.time || 'x') === (c.time || 'y'))) || iron.some(i => calcium.includes(i));
    add('ironCalcium', same ? 'warn' : 'info', 'Iron and calcium block each other. Take them at least 2 hours apart.');
  }
  if (iron.length && ((ctx.foodToday || []).some(n => /\b(tea|chai|coffee|espresso|latte|cappuccino|nescafe)\b/i.test(n)) || mine.some(m => /coffee|caffeine/i.test(m.name || ''))))
    add('ironTea', 'info', 'Tea and coffee cut how much iron you absorb. Keep them an hour away from your iron.');
  // No fixed pause time: how long to stop depends on the dose and the lab's test, so the lab decides (13 Dec 2026 review).
  if (mine.some(m => has(m, EXTRA.biotin)) && ctx.testSoon?.tsh) add('biotin', 'warn', 'Biotin (often in hair and skin supplements) can make thyroid and some other blood test results wrong. Tell the lab and your doctor that you take biotin before your blood test, and ask them whether to pause it.');
  if (mine.some(m => has(m, EXTRA.stjohn) || has(m, EXTRA.grapefruit))) add('interact', 'warn', 'St John\'s wort and grapefruit change how the body handles many medicines. Check with your pharmacist.');
  const stim = mine.filter(m => has(m, EXTRA.preworkout) || /caffeine/i.test(m.name || ''));
  if (stim.length > 1) add('stim', 'info', `${stim.map(m => m.name).join(' and ')} both have caffeine. Count them together and stay under 400 mg a day.`);
  if (stim.some(m => m.time === 'evening')) add('stimLate', 'warn', 'Caffeine in the evening delays sleep. Take stimulants before about 2 pm, or 8 hours before bed.');
  // Against the medicines the person declared (ledger 17, 12 Dec 2026). Only well-documented pairs; never blocks, never
  // tells anyone to stop a medicine. Sources: NHS levothyroxine page ("take iron, calcium or antacids at least 4 hours
  // apart"); NIH ODS iron, calcium and magnesium fact sheets (levothyroxine absorption); NHS ramipril / losartan pages
  // and NIH ODS potassium fact sheet (potassium with ACE inhibitors, ARBs, potassium-sparing diuretics); NIH NCCIH
  // (berberine, chromium and cinnamon with diabetes medicines). Anything the app does not recognise is said plainly.
  const meds = new Set(ctx.meds || []), flags = new Set(cleanFlags(ctx.flags));
  if (meds.has('thyroidMeds')) {
    const bind = mine.filter(m => has(m, EXTRA.iron) || has(m, EXTRA.calcium) || has(m, MEDX.magnesium) || has(m, MEDX.multi) || has(m, MEDX.antacid));
    if (bind.length) add('medThyroid', 'warn', `${bind.map(m => m.name).join(', ')} can reduce how much of your thyroid medicine your body absorbs. Take them at least 4 hours apart from it, and check the timing with your pharmacist.`);
    if (mine.some(m => has(m, EXTRA.biotin)) && !ctx.testSoon?.tsh) add('medBiotin', 'info', 'Biotin can make thyroid blood tests read wrong. Tell your doctor and the lab that you take biotin before a thyroid test.');
  }
  if (meds.has('bpMeds') && mine.some(m => has(m, MEDX.potassium))) add('medPotassium', 'warn', 'Potassium supplements with some blood-pressure medicines (for example ramipril, losartan or spironolactone) can push potassium too high. Check with your pharmacist before taking it.');
  if (meds.has('diabetesMeds')) {
    const sugar = mine.filter(m => has(m, MEDX.sugar));
    if (sugar.length) add('medSugar', 'warn', `${sugar.map(m => m.name).join(', ')} may lower blood sugar on top of your diabetes medicine. Check with your doctor or pharmacist first.`);
  }
  if (meds.size || flags.has('meds')) {
    const unknown = mine.filter(m => !match(m.name || '') && !Object.values(EXTRA).concat(Object.values(MEDX)).some(re => has(m, re)));
    if (unknown.length) add('medUnknown', 'info', `The app has no interaction information for ${unknown.map(m => m.name).join(', ')}. You take a regular medicine, so show this list to your pharmacist.`);
  }
  return out;
}
const MEDX = {
  magnesium: /magnesium|\bmag\b/i,
  multi: /multi-?vit|multivitamin|multi-?mineral|centrum|supradyn/i,
  antacid: /antacid|gaviscon|rennie|tums|aluminium hydroxide/i,
  potassium: /potassium|\bk\+|salt substitute|lo-?salt/i,
  sugar: /berberine|chromium|cinnamon|bitter melon|karela|gymnema|fenugreek|methi/i,
};

/* ---------- Supplements from blood results (QK, 2026-12-10; final rule) [J] ----------
   REQUIRED before release: compliance-checker review of this whole table (UAE health-claim rules).
   Food first, always: every card lists the food actions, then a supplement only as a second step ("If you'd rather
   top up faster"). Doses stay at or under the adult tolerable upper limit (UL); never megadoses.
     vitamin D3  low 2,000 IU/day, the same line Food shows (25 Dec 2026: it was "up to 4,000 IU", the upper limit used
                 as a dose). UL 4,000 IU: NIH ODS vitamin D fact sheet, intake and upper limits; EFSA 2012, 100 µg.
                 An upper limit is never a suggested dose, and nothing is added on top of a product already taken.
     B12         normal: food is enough · low 500–1,000 µg/day by mouth (no UL set: NIH ODS, EFSA 2015; oral high
                 dose works like injections for most people: Butler 2006, Fam Pract)
     omega-3     normal 250–500 mg EPA+DHA/day or oily fish twice a week · low 1–2 g/day (EFSA 2012: up to 5 g/day no
                 safety concern; the app stays at 2 g because AF was higher above 1 g: Gencer 2021, Circulation)
     magnesium   normal: food is enough · low 200–250 mg/day from supplements (23 Dec 2026: one ceiling, 250 mg, the
                 EFSA level; the US level of 350 mg, IOM 1997, is no longer used)
     folate      normal: food is enough · low 400 µg/day folic acid (UL 1,000 µg from supplements: NIH ODS, EFSA)
   Who gets a dose: only adults with no declared condition and no declared medicine (Food > "Anything the app should
   know?", and the cycle status: PMOS, thyroid, pregnant, breastfeeding or after a baby). Everyone else: food only, plus
   "Because of [X], check supplements with your pharmacist or doctor."
   Red zone, unchanged, never dosed: iron (overload risk: food first, "talk to your doctor about iron"), hormones
   (thyroid, testosterone and others), potassium, liver and kidney results, and any urgent result (doctor only).
   After the retest: back in range → no dose, a line to ask the pharmacist about stopping. Every suggestion has a retest date.
   13 Dec 2026 review (clinical.md): a dose shows only when the person has CONFIRMED no condition and no regular medicine
   (contextOf().confirmedNone), is 18 or over, and is not pregnant, breastfeeding or trying; unanswered is never "none".
   A result with no lab range, or inside it, gets no card and no dose ("maintenance" doses are gone).
   Wording: supplements "support" or "help top up", never treat, cure or fix. No brands. */
export const VITD_LOW_DOSE = '2,000 IU a day with a meal'; // one line for Food and Bloods (it was 2,000 in Food and "up to 4,000" in Bloods)
export const VITD_HAVE_DOSE = 'Nothing added: you already take vitamin D. Show your result and your product to your doctor or pharmacist';
export const ALLERGY_LINE = 'You told the app about a food allergy or a food you cannot have. Check the ingredients of any supplement with your pharmacist before you start it.';
export const supplementsCommercialLink = null; // QK may add a partner shop later, always labelled "partner". Off.
const W = 7 * 864e5;
export const BLOOD_SUPPS = Object.freeze({
  vitd: { supp: 'vitd', name: 'Vitamin D3', ul: '4,000 IU a day', unit: 'IU', ulAmount: 4000,
    food: ['Oily fish (salmon, sardines, mackerel) twice a week', 'Eggs, with the yolk', 'Fortified milk or yoghurt', '10–20 minutes of midday sun on your arms when you can'],
    normal: { dose: '1,000–2,000 IU a day with a meal', top: 2000 }, low: { dose: VITD_LOW_DOSE, top: 2000, noAdd: true },
    src: 'NIH ODS vitamin D fact sheet; EFSA 2012 (UL 100 µg = 4,000 IU)' },
  b12: { supp: 'b12', name: 'Vitamin B12', ul: 'no upper limit set', unit: 'µg', ulAmount: null,
    food: ['Eggs, milk, yoghurt and paneer', 'Meat, chicken or fish', 'Fortified cereal or nutritional yeast if you eat little animal food'],
    normal: null, low: { dose: '500–1,000 µg a day by mouth', top: 1000 },
    src: 'NIH ODS vitamin B12 fact sheet; EFSA 2015; Butler 2006, Fam Pract' },
  omega3: { supp: 'omega3', name: 'Omega-3 (EPA + DHA)', ul: '5 g a day (EFSA); the app stays at 2 g', unit: 'mg', ulAmount: 2000,
    food: ['Oily fish (salmon, sardines, mackerel, rohu) twice a week', 'Walnuts, chia or ground flaxseed every day'],
    normal: { dose: '250–500 mg of EPA + DHA a day, or oily fish twice a week', top: 500 }, low: { dose: '1–2 g of EPA + DHA a day with food', top: 2000 },
    src: 'EFSA 2012 (EPA+DHA up to 5 g/day); Gencer 2021, Circulation (AF above 1 g)' },
  mg: { supp: 'magnesium', name: 'Magnesium (glycinate)', ul: '250 mg a day from supplements', unit: 'mg', ulAmount: MAGNESIUM_SUPP_MAX,
    food: ['Nuts and seeds (almonds, pumpkin seeds)', 'Beans, chickpeas and daal', 'Leafy greens and whole grains'],
    normal: null, low: { dose: '200–250 mg a day in the evening', top: MAGNESIUM_SUPP_MAX },
    src: 'EFSA (250 mg a day from supplements); NIH ODS magnesium fact sheet (US level 350 mg, not used)' },
  folate: { supp: 'folate', name: 'Folic acid', ul: '1,000 µg a day from supplements', unit: 'µg', ulAmount: 1000,
    food: ['Leafy greens (spinach, methi)', 'Lentils, chickpeas and beans', 'Oranges and fortified bread'],
    normal: null, low: { dose: '400 µg a day', top: 400 },
    src: 'NIH ODS folate fact sheet; EFSA 2006 (UL 1 mg folic acid)' },
});
const RED_FOOD = {
  ferritin: ['Red meat, chicken and fish', 'Lentils, chickpeas and spinach with something rich in vitamin C (lemon, guava, orange)', 'Tea and coffee an hour away from meals'],
  hb: ['Red meat, chicken and fish', 'Lentils and beans with vitamin C'],
};
const RED = { ferritin: 'iron', hb: 'iron', iron: 'iron', tsh: 'hormone', ft4: 'hormone', ft3: 'hormone', testo: 'hormone', k: 'potassium',
  alt: 'liver', ast: 'liver', ggt: 'liver', alp: 'liver', bili: 'liver', creat: 'kidney', egfr: 'kidney', urea: 'kidney' };
const RED_LINE = {
  iron: 'Talk to your doctor about iron. Too much iron builds up in the body, so the app never doses it.',
  hormone: 'Hormone results are for your doctor. The app never suggests supplements for them.',
  potassium: 'Potassium is for your doctor to look at. Don\'t take potassium supplements on your own.',
  liver: 'Liver results are for your doctor. Don\'t add supplements for them.',
  kidney: 'Kidney results are for your doctor. Don\'t add supplements for them.',
  urgent: 'See your doctor soon about this result. No supplement suggestions for it.',
};
const lowOf = s => (['borderline', 'out'].includes(s.band) && s.side === 'low') || (s.band === 'outside' && s.side === 'below');
const highOf = s => (['borderline', 'out'].includes(s.band) && s.side === 'high') || (s.band === 'outside' && s.side === 'above');
const normalOf = s => ['optimal', 'within'].includes(s.band);
/**
 * Every medicine and condition the person has declared anywhere in the app, as supplement flags (sim100 B3, 2026-12-10):
 *   Food → supplements settings (S.food.supp.flags), Today settings "Anything we should know?" (S.profile.health:
 *   betaBlockers, bpMeds, thyroidMeds, diabetesMeds, pregnant, or any other medicine ticked), profile health flags,
 *   and the cycle status (PMOS, thyroid, pregnant, postpartum). Any of them means food first plus the pharmacist line.
 */
const HEALTH_FLAG = { pregnant: 'pregnant', thyroidMeds: 'thyroid', bpMeds: 'heart', betaBlockers: 'heart' };
const CYCLE_FLAG = { pmos: 'pmos', thyroid: 'thyroid', pregnant: 'pregnant', postpartum: 'pregnant' };
export function declaredFlags(S = {}, cycleStatus = null) {
  const p = S.profile || {}, h = p.health || {}, out = [...healthFlagsOf(S)].filter(id => !(id in h)); // 24 Dec 2026: the shared reader (also catches medicines written in the person's own words)
  const said = healthFlagsOf(S);
  for (const k of Object.keys(h)) { if (!said.has(k)) continue; /* a stored written "no" is not a yes (24 Dec 2026) */ if (k !== 'pregnant') out.push('meds'); if (HEALTH_FLAG[k]) out.push(HEALTH_FLAG[k]); }
  if (p.pregnant === true) out.push('pregnant');
  if (CYCLE_FLAG[cycleStatus]) out.push(CYCLE_FLAG[cycleStatus]);
  out.push(...(HP.cycleConditions?.() || [])); // PMOS or thyroid ticked in Cycle beside another answer (29 Dec 2026): on-phone checks only, never sent
  return cleanFlags(out);
}
/** The context fromBloods() and the cards need, from the app state: one place, so every screen sees the same flags. */
/** What she eats and can't have, from the plan's answers and everything told since (the same union js/dietplan.js rulesOf makes). */
export function exclusionsOf(S = {}) {
  const a = S.food?.planAnswers || {}, r = S.food?.restrict || {}, both = k => [...new Set([...(a[k] || []), ...(r[k] || [])].filter(x => typeof x === 'string'))];
  return { diet: r.diet || a.diet || (S.profile?.diet === 'vegan' ? 'vegan' : 'all'), avoid: both('avoid'), noTags: both('noTags') };
}
export function contextOf(S = {}, { cycleStatus = null } = {}) {
  const p = S.profile || {}, preg = S.beauty?.skin?.routine?.answers?.preg, exclude = exclusionsOf(S), flags = declaredFlags(S, cycleStatus);
  if (!['all', 'nobeef', 'whitemeat'].includes(exclude.diet) && !flags.includes('veg')) flags.push('veg');
  return { age: +p.age || null, flags, exclude, allergyOpen: allergyOpen(S.food), cycleStatus: cycleStatus || null, mine: S.food?.supp?.mine || [], coached: !!S.cloud?.coach,
    // Explicit "none of these" for conditions and medicines; nothing ticked is NOT the same (13 Dec 2026 review).
    // 26 Dec 2026 (audit J03): an older saved "none" beside a declared medicine or condition is not an answer.
    confirmedNone: answerState(S) === 'none',
    // Pregnancy, breastfeeding or trying, from any screen that asked.
    lifeStage: p.breastfeeding === true || p.pregnant === true || p.tryingToConceive === true || (preg && preg !== 'no') || lifeStageOf(S, { cycleStatus }).restrictSupps ? true : false, // any screen (13 Dec 2026 review, R2)
    minor: p.ageBand === 'under18', adult: p.ageBand === '18+', // an "18+" band is a known adult for the gate (20 Dec 2026)
    // 25 Dec 2026 (Digital Twin brief 07.03 and 07.04). prescribed: which supplements the member's own medicine words
    // name (ids only, never the words). allergies: foods the member cannot have. renalReview: a kidney result on file
    // that needs a doctor's view first. labs: the saved result Food and Bloods both read (absent when not loaded).
    prescribed: prescribedIn(HP.medsWords(S)), allergies: exclude.avoid,
    renalReview: !!p.renalReview || !!renalReviewOf(S),
    ...(Array.isArray(S.longevity?.bloods) ? { labs: { vitd: getBloodsSignals(S).find(x => x.id === 'vitd') || null } } : {}) };
}
/** Which known supplements the member's own words for their medicines name, as ids: { folate: true }. */
export function prescribedIn(meds) {
  const text = (Array.isArray(meds) ? meds.join(', ') : typeof meds === 'string' ? meds : '').trim(), out = {};
  if (text) for (const k of KNOWN) if (k.re.test(text)) out[k.id] = true;
  return out;
}
/**
 * Who reviews a supplement question for this member, and what the card says (25 Dec 2026, Digital Twin brief 07.03).
 * Every branch of a blood-result card (low, back in range, high) asks this BEFORE any start, stop or dose wording.
 * The app never tells anyone to stop a supplement: a prescribed one is the prescriber's decision.
 * @returns null (no review route: an adult with nothing declared and every answer known) or { why, who, line }
 */
export function reviewRoute(c = {}, t = null) {
  const gate = doseGate(c), f = new Set(cleanFlags(c.flags)), name = t ? t.name.toLowerCase() : 'this supplement';
  const rx = !!(t && c.prescribed?.[t.supp]);
  if (gate?.why === 'age') return { why: 'age', who: 'a parent and your doctor', line: 'Under 18: food first. Ask a parent and your doctor before any supplement.' };
  const stage = c.lifeStage || f.has('pregnant') || c.cycleStatus === 'pregnant' || c.cycleStatus === 'postpartum';
  if (stage) return { why: 'lifeStage', who: 'your doctor or midwife', line: `In pregnancy, while breastfeeding or when trying for a baby, your doctor or midwife decides what you take and how much. ${rx ? `Keep taking your ${name} as prescribed` : 'Keep taking anything they prescribed or advised'}, and show them this result. The app gives no start, stop or dose advice here.` };
  if (rx) return { why: 'prescribed', who: 'the doctor who prescribed it, or your pharmacist', line: `You told the app you take ${name} as a medicine. Keep taking it as prescribed, and show this result to the doctor who prescribed it or to your pharmacist. The app gives no start, stop or dose advice here.` };
  if (c.renalReview) return { why: 'labReview', who: 'your doctor or pharmacist', line: gate?.sentence || 'A kidney result on file needs your doctor\'s view first, so the app shows no supplement doses.' };
  if (f.has('meds')) return { why: 'meds', who: 'your pharmacist or doctor', line: 'You take a regular medicine, so do not start, stop or change a supplement on your own. Show this result to your pharmacist or doctor.' };
  if (gate?.why === 'condition') return { why: 'condition', who: 'your pharmacist or doctor', line: 'You told the app about a health condition, so do not start, stop or change a supplement on your own. Show this result to your pharmacist or doctor.' };
  return null;
}
/** Why this person gets food-only advice, as words for "You told the app about [X]…", or null. */
export function restrictedBy(c = {}) {
  const gate = doseGate(c);
  if (gate?.why === 'age') return 'your age';
  if (gate && c.lifeStage) return 'pregnancy, breastfeeding or trying for a baby';
  const f = new Set(cleanFlags(c.flags)), names = { meds: 'a regular medicine', pregnant: 'pregnancy or breastfeeding', kidney: 'a kidney condition', liver: 'a liver condition', thyroid: 'a thyroid condition', heart: 'a heart or blood-pressure condition', pmos: 'PMOS (previously called PCOS)' };
  const cyc = { pmos: 'PMOS (previously called PCOS)', thyroid: 'a thyroid condition', pregnant: 'pregnancy', postpartum: 'breastfeeding or a recent birth' };
  const why = [...Object.keys(names).filter(k => f.has(k)).map(k => names[k]), ...(cyc[c.cycleStatus] ? [cyc[c.cycleStatus]] : [])];
  return why.length ? [...new Set(why)].join(' and ') : null;
}
/** A card's food lines without anything she can't have or doesn't eat. A line naming one such food is left out whole. */
const FOOD_WORDS = { dairy: /milk|yoghurt|paneer/i, egg: /\begg/i, fish: /fish|salmon|sardine|mackerel|rohu/i, nuts: /walnut|almond|\bnuts\b/i, meat: /\bmeat\b/i, chicken: /chicken/i, gluten: /bread|cereal|whole grain/i };
const ALLERGEN_TAGS = () => ALLERGENS.map(([k]) => k); // no allergy answer yet: none of the common ones is named (1 Jan 2027)
function foodsFor(list, c) {
  const no = new Set([...excludedTags(c), ...(c.allergyOpen ? ALLERGEN_TAGS() : [])]), ok = list.filter(l => !Object.entries(FOOD_WORDS).some(([t, re]) => no.has(t) && re.test(l)));
  return ok.length ? ok : ['Ask a dietitian which foods fit what you can and can\'t have.'];
}
/**
 * Supplement cards from blood results: food first, then (only for adults with nothing declared) a dose within the UL.
 * @param signals getBloodsSignals() rows (with previousBand when known)
 * @param c { age, flags, cycleStatus, mine: my supplements, coached }
 * @returns [{ id, marker, name, kind: 'maintain'|'topup'|'stepdown'|'food'|'doctor', food: [], supplement: null | {
 *   name, dose, ul, lead: "If you'd rather top up faster:" }, line: string|null, doctor: boolean, retestAt, why, src, clash? }]
 */
export function fromBloods(signals = [], c = {}) {
  const out = [], restricted = restrictedBy(c), kid = doseGate(c)?.why === 'age', stack = totals(c.mine || []);
  for (const s of signals) {
    const id = s.id, at = s.at || Date.parse(s.date) || Date.now();
    const urgent = s.band === 'urgent', red = urgent ? 'urgent' : RED[id] || (s.hormone ? 'hormone' : null);
    if (red) {
      if (normalOf(s) && red !== 'urgent') continue;
      out.push({ id: `${id}:${s.date}`, marker: id, name: s.name, kind: 'doctor', food: urgent || !RED_FOOD[id] ? [] : foodsFor(RED_FOOD[id], c), supplement: null, doctor: true,
        line: kid && !urgent ? 'Under 18: food first. Ask a parent and your doctor before any supplement.' : RED_LINE[red], retestAt: null, why: `${s.name} ${s.value} ${s.unit || ''} on ${s.date}`.trim() });
      continue;
    }
    const t = BLOOD_SUPPS[id]; if (!t) continue;
    // No lab range on the report (or a result that can't be read): nothing until it has one (13 Dec 2026 review).
    if (!['borderline', 'out', 'outside', 'optimal', 'within', 'preferred'].includes(s.band)) continue;
    // Two results from the same day that disagree (20 Dec 2026, pre-launch brief §4): neither sets a dose; one quiet card.
    if (s.conflict) { out.push({ id: `${id}:${s.date}`, marker: id, name: s.name, kind: 'retest', food: [], supplement: null, doctor: false, retestAt: Date.now(), src: t.src, restricted: true, gate: 'lab',
      action: ELIGIBILITY_ACTIONS.lab, line: doseGate({ age: 30, confirmedNone: true }, { lab: s }).sentence, why: `${s.name} ${s.value} ${s.unit || ''} on ${s.date}`.replace(/\s+/g, ' ').trim() }); continue; }
    // A result over a year old: one quiet retest card, no food or supplement change (master brief, 13 Dec 2026).
    if (s.stale) { out.push({ id: `${id}:${s.date}`, marker: id, name: s.name, kind: 'retest', food: [], supplement: null, doctor: false, retestAt: Date.now(), src: t.src,
      line: `This result is over a year old. A new test shows where you are now; nothing changes until then.`, why: `${s.name} ${s.value} ${s.unit || ''} on ${s.date}`.replace(/\s+/g, ' ').trim() }); continue; }
    // "Back in range" only after a LOW result. Coming down from above the range is not a reason to step a dose down,
    // and the app never assumes the person was taking anything.
    // 25 Dec 2026: a lab-range result says 'below', which never matched 'low', so this branch could not be reached from a real report.
    const prevLow = s.previousBand ? ['borderline', 'out', 'outside'].includes(s.previousBand) && (s.previousSide ? ['low', 'below'].includes(s.previousSide) : s.previous && s.previous.value < s.value) : false;
    let kind = null, tier = null;
    if (lowOf(s)) { kind = 'topup'; tier = t.low; }
    else if (normalOf(s) && prevLow) { kind = 'stepdown'; tier = null; }
    // In range: no card and no "maintenance" dose (13 Dec 2026 review, clinical.md: D 100 inside 50–250 gave a dose).
    // Above the range (25 Dec 2026, Digital Twin brief 07.03): the review route first. The app never says "stop": a
    // prescribed supplement is the prescriber's decision, and the card keeps the value and says who can review it.
    else if (highOf(s)) { const route = reviewRoute(c, t);
      out.push({ id: `${id}:${s.date}`, marker: id, name: s.name, kind: 'food', food: [], supplement: null, doctor: false, ...(route ? { restricted: true, gate: route.why, reviewBy: route.who } : {}),
        line: route ? `Your ${s.name.toLowerCase()} is above the range. ${route.line}` : `Your ${s.name.toLowerCase()} is above the range. The app suggests no ${t.name.toLowerCase()} supplement for it. If you already take one, ask your pharmacist or doctor whether to carry on; do not change it on your own.`,
        retestAt: at + 12 * W, why: `${s.name} ${s.value} ${s.unit || ''} on ${s.date}`.trim(), src: t.src }); continue; }
    else continue;
    const retestAt = at + (kind === 'topup' ? 10 : 26) * W; // top-up: retest in 8–12 weeks; maintenance: 6 months
    const card = { id: `${id}:${s.date}`, marker: id, name: s.name, kind, food: kind === 'stepdown' ? [] : foodsFor(t.food, c), supplement: null, doctor: false, line: null, retestAt, src: t.src,
      why: `${s.name} ${s.value} ${s.unit || ''} on ${s.date}${s.previous ? `, ${s.value > s.previous.value ? 'up' : s.value < s.previous.value ? 'down' : 'the same as'} ${s.value === s.previous.value ? '' : 'from '}${s.previous.value} on ${s.previous.date}` : ''}`.replace(/\s+/g, ' ').trim() };
    if (kind === 'stepdown') { const route = reviewRoute(c, t);
      card.line = route ? `Back inside your lab's range. ${route.line}` : `Back inside your lab's range. If you started a ${t.name.toLowerCase()} supplement for this, ask your pharmacist or doctor whether to keep taking it.`;
      if (route) { card.restricted = true; card.gate = route.why; card.reviewBy = route.who; }
      out.push(card); continue; }
    // The shared gate (20 Dec 2026, QK's final decision): no dose unless every eligibility answer is known and the result
    // itself is readable, current and not contradicted. The card keeps its food advice and says what is missing, once.
    const route = reviewRoute(c, t), gate = doseGate(c, { lab: s }) || (route ? { why: route.why, sentence: route.line, action: null } : null);
    if (gate) {
      card.line = gate.why === 'age' ? 'Under 18: food first. Ask a parent and your doctor before any supplement.'
        : gate.why === 'noAge' ? 'Your age is not on file, so the app shows food only. A pharmacist can tell you whether a supplement suits you.'
        : gate.why === 'unconfirmed' ? 'The app shows food only until you confirm that no health condition and no regular medicine applies to you. A pharmacist can tell you whether a supplement suits you.'
        : route && ['lifeStage', 'prescribed', 'labReview'].includes(route.why) ? route.line
        : restricted ? `You told the app about ${restricted}, so check supplements with your pharmacist or doctor.` : gate.sentence;
      card.restricted = true; card.gate = gate.why; card.action = gate.action || null; if (route) card.reviewBy = route.who;
      if (gate.why === 'unconfirmed') card.needsConfirm = true;
      out.push(card); continue;
    }
    if (tier) {
      // One number for the dose line and the clash line (sim100 B8): what fits under the upper limit after what they
      // already take. Never a suggestion that would take the total over the limit (sim100 B4).
      let dose = tier.dose, clash = null, top = tier.top;
      const have = stack.find(x => x.key === t.supp);
      // Part of what they take can't be read (17 Dec 2026): the room under the limit is unknown, so no dose to add.
      if (have?.unresolved?.length && t.ulAmount) {
        clash = `The app can't add up the ${t.name.toLowerCase()} you already take: the amount for ${unresolvedText(have.unresolved)} isn't known. Correct it in My supplements before adding more.`;
        dose = null;
      } else if (have && have.amount > 0 && tier.noAdd) {
        // Vitamin D (25 Dec 2026, Digital Twin brief 07.04): a product is already taken, so nothing is added to it.
        clash = `You already take ${have.amount.toLocaleString('en')} ${t.unit} a day (${have.sources.join(' + ')}). The app adds nothing to it. Show your result and your product to your doctor or pharmacist.`;
        dose = null;
      } else if (have && t.ulAmount && have.amount + tier.top > t.ulAmount) {
        // 25 Dec 2026: the room left under the upper limit is not a dose. No "up to N more" line.
        clash = `You already take ${have.amount.toLocaleString('en')} ${t.unit} a day (${have.sources.join(' + ')}). Adding ${tier.top.toLocaleString('en')} ${t.unit} would go over the upper limit of ${t.ul}. Don't add more; ask your pharmacist or doctor.`;
        dose = null;
      }
      card.supplement = dose ? { name: t.name, dose, top, ul: t.ul, lead: kind === 'stepdown' ? 'Everyday dose:' : 'If you\'d rather top up faster:' } : null;
      if (clash) card.clash = clash;
      if (card.supplement && (c.allergies || []).length) card.allergy = ALLERGY_LINE;
      const unsure = unsureFor(t.supp, c); if (card.supplement && unsure) { card.supplement = null; card.line = `Some of these products contain ${unsure}, which you told the app you don't have. ${INGREDIENT_DOSE}`; }
    }
    out.push(card);
  }
  return out;
}
