// The shared health profile (audit fixes, 23 Dec 2026). ONE reader for the conditions and medicines a person has
// declared anywhere in the app. Pure: no DOM, storage or clock. Tested in tests/health-profile.test.mjs.
//
// Before this file, each module built the same union by hand (js/brain-today.js fluidText, js/helpnow.js smallSteps,
// js/supplements.js declaredFlags) and could disagree. The four places a declaration can live:
//   S.profile.healthFlags   list of flag ids (written by the health question: sign-up and Profile, js/health-intake.js)
//   S.profile.health        ticks under Home settings "Anything we should know?" ({ bpMeds: true, … }, js/brain-signals.js MEDS)
//   S.profile.meds          the person's own words for their regular medicines (text, or a list)
//   S.food.supp.flags       ticks on the Food supplement screen (js/supplements.js FLAGS)
// healthFlagsOf is a pure union of those four and nothing else. It never decides what a flag means: each department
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
  { id: 'endometriosis', label: 'Endometriosis', about: 'Endometriosis a doctor has diagnosed.', ask: true, women: true }, // NEW (mind and cycle helper, 23 Dec 2026): read by js/cycle-care.js only, to word a painful day; never changes a plan by itself
  { id: 'asthma', label: 'Asthma', about: 'Asthma or another long-term breathing condition.', ask: true }, // NEW
  { id: 'anaemia', label: 'Anaemia', about: 'Low iron or low haemoglobin a doctor has told you about.', ask: true }, // NEW
  { id: 'joint', label: 'Joint or back problem', about: 'A long-term joint, bone or back problem.', ask: true }, // NEW
  { id: 'liver', label: 'Liver condition', about: 'A liver condition a doctor has told you about.', ask: true },
  { id: 'pregnant', label: 'Pregnant or breastfeeding', about: 'Pregnant now, or breastfeeding.', ask: true, women: true, adult: true },
  { id: 'other', label: 'Other', about: 'Something else a doctor has told you about.', ask: true }, // NEW
  // Older ids, still read everywhere. Not chips of their own.
  { id: 'heart', label: 'Heart or blood pressure', about: 'The older single tick for a heart or blood-pressure condition.', ask: false },
  { id: 'meds', label: 'Regular medicine', about: 'Takes a medicine regularly.', ask: false },
]);
export const CONDITION_IDS = Object.freeze(CONDITIONS.map(c => c.id));
const ALIAS = { pcos: 'pmos' }; // PCOS was renamed PMOS in 2026 (js/supplements.js cleanFlags)
const norm = id => ALIAS[id] || id;
const hasText = m => (typeof m === 'string' ? m.trim().length > 0 : Array.isArray(m) ? m.some(x => String(x ?? '').trim()) : false);

/** Every declared flag id, from all four places. @returns {Set<string>} */
export function healthFlagsOf(S) {
  const p = S?.profile || {}, out = new Set();
  for (const f of p.healthFlags || []) if (f) out.add(norm(String(f)));
  for (const f of S?.food?.supp?.flags || []) if (f) out.add(norm(String(f)));
  for (const [k, v] of Object.entries(p.health || {})) if (v) out.add(norm(k));
  if (hasText(p.meds)) out.add('meds');
  return out;
}
/** Has the person declared this flag anywhere? */
export const hasFlag = (S, id) => healthFlagsOf(S).has(norm(id));
/** The CONDITIONS entry for an id (or undefined). */
export const conditionOf = id => CONDITIONS.find(c => c.id === norm(id));
