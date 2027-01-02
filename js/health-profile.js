// The shared health profile (audit fixes, 23 Dec 2026). ONE reader for the conditions and medicines a person has
// declared anywhere in the app. Pure: no DOM, storage or clock. Tested in tests/health-profile.test.mjs.
//
// Before this file, each module built the same union by hand (js/brain-today.js fluidText, js/helpnow.js smallSteps,
// js/supplements.js declaredFlags) and could disagree. The four places a declaration can live:
//   S.profile.healthFlags   list of flag ids (written by the health question: sign-up and Profile, js/health-intake.js)
//   S.profile.health        ticks under Home settings "Anything we should know?" ({ bpMeds: true, … }, js/brain-signals.js MEDS)
//   S.profile.meds          the person's own words for their regular medicines (text, or a list)
//   S.food.supp.flags       ticks on the Food supplement screen (js/supplements.js FLAGS)
// healthFlagsOf is a union of those four, plus the umbrella id a finer answer means (FOOD_DETAILS: Warfarin is a regular
// medicine, Type 1 is diabetes). It never decides what a flag does: each department
// keeps its own rule and reads the flag here. Health data stays on the phone (tests/privacy-payloads.test.mjs).
//
// "Not answered" is not "none": use answerState() from js/health-intake.js when a rule needs to know whether the person
// has answered the health question at all.

/**
 * Every condition the health question offers, plus the older ids other screens already store.
 * id: the stored flag. label: the chip. about: one plain line. ask: shown as a chip in the health question.
 * Ids marked NEW were added on 23 Dec 2026 for the sign-up question; every other id was already stored and read.
 */
export const CONDITIONS = Object.freeze([
  { id: 'diabetes', label: 'Diabetes', about: 'Type 1, type 2 or diabetes in pregnancy.', ask: true }, // NEW
  { id: 'bp', label: 'High blood pressure', about: 'Raised blood pressure, treated or not.', ask: true }, // NEW (also stores the older umbrella id "heart")
  { id: 'cardiac', label: 'Heart condition', about: 'Any heart problem a doctor has told you about.', ask: true }, // NEW (also stores "heart")
  { id: 'kidney', label: 'Kidney disease', about: 'Reduced kidney function or a kidney condition.', ask: true },
  { id: 'thyroid', label: 'Thyroid', about: 'An underactive or overactive thyroid.', ask: true },
  { id: 'pmos', label: 'PCOS', about: 'Polycystic ovary syndrome (now also called PMOS), diagnosed.', ask: true, women: true },
  { id: 'asthma', label: 'Asthma', about: 'Asthma or another long-term breathing condition.', ask: true }, // NEW
  { id: 'anaemia', label: 'Anaemia', about: 'Low iron or low haemoglobin a doctor has told you about.', ask: true }, // NEW
  { id: 'joint', label: 'Joint or back problem', about: 'A long-term joint, bone or back problem.', ask: true }, // NEW
  { id: 'liver', label: 'Liver', about: 'A liver condition a doctor has told you about.', ask: true },
  { id: 'pregnant', label: 'Pregnant or breastfeeding', about: 'Pregnant now, or breastfeeding.', ask: true, women: true, adult: true },
  { id: 'other', label: 'Other', about: 'Something else a doctor has told you about.', ask: true }, // NEW
  { id: 'gut', label: 'Digestive condition', about: 'A bowel, stomach or digestive condition a doctor has diagnosed (for example IBS, coeliac disease, Crohn\'s or colitis).', ask: false, under: 'other' }, // 24 Dec 2026: Digestion read a list nothing wrote, so a declared gut condition never reached it
  { id: 'endometriosis', label: 'Endometriosis', about: 'Endometriosis a doctor has diagnosed.', ask: false, under: 'other', women: true }, // follow-up shown once Other is ticked, so the first sign-up view stays within its word limit (merge, 23 Dec 2026). NEW (mind and cycle helper, 23 Dec 2026): read by js/cycle-care.js only, to word a painful day; never changes a plan by itself
  // Training ids (23 Dec 2026, training helper; read by js/train-guard.js). Follow-up chips, not first-view chips:
  // `under` names the chip that brings each one up in the health question (sign-up and Me), so the first view of the
  // sign-up step stays as short as it was. exerciseCleared is never a chip: only the doctor-clearance record sets it
  // (js/exercise-safety.js), behind the same confirmation as lifting a doctor hold.
  { id: 'osteoporosis', label: 'Osteoporosis or low bone density', about: 'Thin bones a doctor has told you about.', ask: false, under: 'joint' },
  { id: 'jointReplacement', label: 'Joint replacement', about: 'A replaced hip, knee or other joint.', ask: false, under: 'joint' },
  { id: 'arthritis', label: 'Arthritis', about: 'Osteoarthritis or an inflammatory arthritis.', ask: false, under: 'joint' },
  { id: 'insulin', label: 'Insulin', about: 'Takes insulin.', ask: false, under: 'diabetes' },
  { id: 'sulfonylurea', label: 'Sulfonylurea tablets', about: 'Takes a sulfonylurea (for example gliclazide or glimepiride).', ask: false, under: 'diabetes' },
  { id: 'exerciseCleared', label: 'Doctor has cleared hard exercise', about: 'A doctor has said hard exercise is fine.', ask: false },
  // Older ids, still read everywhere. Not chips of their own.
  { id: 'heart', label: 'Heart or blood pressure', about: 'The older single tick for a heart or blood-pressure condition.', ask: false },
  { id: 'meds', label: 'Regular medicine', about: 'Takes a medicine regularly.', ask: false },
]);
export const CONDITION_IDS = Object.freeze(CONDITIONS.map(c => c.id));
import { canonicalId } from './condition-alias.js'; // 23 Dec 2026: PCOS, PCOD and PMOS are one id ('pmos'); every other id is returned unchanged
const norm = id => canonicalId(id);
const hasText = m => (typeof m === 'string' ? m.trim().length > 0 : Array.isArray(m) ? m.some(x => String(x ?? '').trim()) : false);

// A yes is true or any text other than a written no: a stored 'no' or 'false' must never read as a declared condition.
const yes = v => v === true || (typeof v === 'string' ? !/^(|no|false|none|0)$/i.test(v.trim()) : !!v);

/**
 * The finer answers from Food settings ("Health details for food"), stored in S.profile.healthFlags beside the ids above.
 * implies: the umbrella id every older rule reads. 26 Dec 2026 (audit J03): Warfarin ticked there never read as a
 * regular medicine, so supplement doses stayed on and "I take no regular medicines" was still offered.
 */
export const FOOD_DETAILS = Object.freeze([
  { id: 'diabetesT1', label: 'Type 1 diabetes', group: 'condition', implies: ['diabetes'] },
  { id: 'diabetesT2', label: 'Type 2 diabetes', group: 'condition', implies: ['diabetes'] },
  { id: 'prediabetes', label: 'Prediabetes', group: 'condition' },
  { id: 'cholesterol', label: 'High cholesterol', group: 'condition' },
  { id: 'gout', label: 'Gout', group: 'condition' },
  { id: 'coeliac', label: 'Coeliac disease (gluten)', group: 'condition' },
  { id: 'ibs', label: 'IBS', group: 'condition' },
  { id: 'breastfeeding', label: 'Breastfeeding', group: 'condition', women: true },
  { id: 'insulin', label: 'Insulin', group: 'medicine', implies: ['meds'] },
  { id: 'sulfonylurea', label: 'Gliclazide, glimepiride or a similar diabetes tablet', group: 'medicine', implies: ['meds'] },
  { id: 'warfarin', label: 'Warfarin', group: 'medicine', implies: ['meds'] },
  { id: 'levothyroxine', label: 'Levothyroxine (thyroid tablet)', group: 'medicine', implies: ['meds'] },
  { id: 'bpMeds', label: 'Blood-pressure medicine', group: 'medicine', implies: ['meds'] },
]);
const IMPLIES = Object.freeze(Object.fromEntries(FOOD_DETAILS.filter(d => d.implies).map(d => [d.id, d.implies])));

// A damaged list (29 Dec 2026) must never stop the warnings that read it: an object counts its yes answers, anything else is empty.
const flagList = x => (Array.isArray(x) ? x : x && typeof x === 'object' ? Object.keys(x).filter(k => yes(x[k])) : []);
/** Medicines saved as reminders in Joints (js/joints.js). 1 Jan 2027: no other section read them, so warfarin or insulin typed
 *  there brought no caution in Food. For checks on this phone only: a name is never sent, shared or printed. */
export const reminderMeds = S => (Array.isArray(S?.joints?.meds) ? S.joints.meds : []).filter(m => m && m.on !== false && hasText(m.name)).map(m => m.name.trim());
/** Every medicine in the person's own words, from the health question and the reminders, as one text. */
export const medsWords = S => [...[S?.profile?.meds].flat().map(m => (typeof m === 'string' ? m : m?.name || '')), ...reminderMeds(S)].filter(hasText).join(', ');
/** The reminders' names beside the profile, for the rules that are handed a profile only (js/diet-phase.js). */
export function syncMeds(S) { const p = S?.profile; if (!p) return; const t = reminderMeds(S).join(', '); if (t) p.medsAlso = t; else delete p.medsAlso; if (p.boneTick && !(p.healthFlags || []).includes('osteoporosis')) delete p.boneTick; }
/** "Have you been told you have osteoporosis?" in the bone check. A yes ticks the condition; a corrected "no" takes back only
 *  the tick this answer made (profile.boneTick), never one made by hand. Returns true when a tick was added. */
export function boneSaid(S, told) {
  const p = (S.profile ||= {}), has = healthFlagsOf(S).has('osteoporosis'), mine = p.boneTick === true;
  if (told) { if (has) return false; p.healthFlags = [...(p.healthFlags || []), 'osteoporosis']; p.healthConfirmedNone = false; p.boneTick = true; return true; }
  if (mine) { p.healthFlags = (p.healthFlags || []).filter(f => f !== 'osteoporosis'); delete p.boneTick; }
  return false;
}
/** Medicines recognised by name (js/nutrition-conditions.js says what Food does with each). */
export const MED_WORDS = Object.freeze({
  insulin: /\b(insulin|lantus|glargine|basaglar|toujeo|tresiba|degludec|levemir|detemir|novorapid|novomix|humalog|humulin|mixtard|actrapid|insulatard|ryzodeg|apidra|fiasp)\b/i,
  sulfonylurea: /\b(sulph?onylureas?|gliclazide|diamicron|glimepiride|amaryl|getryl|glibenclamide|glyburide|daonil|glipizide|minidiab|repaglinide|nateglinide)\b/i,
  warfarin: /\b(warfarin|coumadin|marevan|acenocoumarol|sintrom)\b/i,
  levothyroxine: /\b(levothyroxine|l-?thyroxine|thyroxine|eltroxin|synthroid|euthyrox|thyronorm|thyrox)\b/i,
  bpMedsK: /\b(lisinopril|ramipril|enalapril|perindopril|captopril|losartan|valsartan|telmisartan|candesartan|irbesartan|olmesartan|spironolactone|eplerenone|amiloride)\b/i,
  bpMeds: /\b(amlodipine|nifedipine|lisinopril|ramipril|enalapril|perindopril|captopril|losartan|valsartan|telmisartan|candesartan|irbesartan|olmesartan|spironolactone|eplerenone|amiloride|hydrochlorothiazide|indapamide|chlorthalidone|bisoprolol|atenolol|metoprolol|carvedilol|nebivolol|blood ?pressure (tablet|medicine|medication)s?)\b/i,
  diabetesMeds: /\b(metformin|glucophage|sitagliptin|januvia|vildagliptin|galvus|empagliflozin|jardiance|dapagliflozin|forxiga|semaglutide|ozempic|rybelsus|liraglutide|victoza|pioglitazone|diabetes (tablet|medicine|medication)s?)\b/i,
});
/** Every declared flag id, from all four places, with the umbrella id each finer answer means. @returns {Set<string>} */
export function healthFlagsOf(S) {
  const p = S?.profile || {}, out = new Set();
  for (const f of flagList(p.healthFlags)) if (f) out.add(norm(String(f)));
  for (const f of flagList(S?.food?.supp?.flags)) if (f) out.add(norm(String(f)));
  for (const [k, v] of Object.entries(p.health || {})) if (yes(v)) out.add(norm(k));
  if (hasText(p.meds) || reminderMeds(S).length) out.add('meds');
  for (const id of [...out]) for (const u of IMPLIES[id] || []) out.add(u);
  return out;
}
/* What she told Cycle's own set-up (PMOS, thyroid), for the checks that run on this phone (29 Dec 2026). In memory only,
 * never saved, and kept out of healthFlagsOf: that list also feeds the coach chat, the doctor page and the health
 * question's own ticks. js/cycle-care-ui.js sets it with her Cycle agreement and clears it after a no. Before this, Cycle
 * passed on one status, so PMOS was lost when she also ticked the pill or perimenopause. */
let fromCycle = [], cycleOwner = null;
export function setCycleConditions(list, hers = null) { fromCycle = (Array.isArray(list) ? list : []).map(norm).filter(x => x === 'pmos' || x === 'thyroid'); cycleOwner = hers; }
export const cycleConditions = () => { try { return cycleOwner && !cycleOwner() ? [] : [...fromCycle]; } catch { return []; } };
/** Declared anywhere, Cycle included. For on-phone checks only: never for anything sent, shared or printed. */
export const conditionsOf = S => new Set([...healthFlagsOf(S), ...cycleConditions()]);
/** Everything declared, plus what a medicine typed by name means (ramipril = blood-pressure medicine). For checks on this phone
 *  only: healthFlagsOf also feeds the coach chat and the doctor page, and a typed name must add nothing there (1 Jan 2027). */
export function phoneFlagsOf(S) {
  const out = healthFlagsOf(S), text = medsWords(S); if (!text) return out;
  for (const [id, rx] of Object.entries(MED_WORDS)) if (rx.test(text)) for (const x of [id === 'bpMedsK' ? 'bpMeds' : id, ...(IMPLIES[id] || [])]) out.add(x);
  return out;
}
/** The same flags as { id: true }, for rules written against an object (js/hydration.js electrolytes). */
export const healthFlagMap = S => Object.fromEntries([...phoneFlagsOf(S)].map(id => [id, true]));
/** Has the person declared this flag anywhere? */
export const hasFlag = (S, id) => healthFlagsOf(S).has(norm(id));
/** The CONDITIONS entry for an id (or undefined). */
export const conditionOf = id => CONDITIONS.find(c => c.id === norm(id));
