// The pre-exercise safety check (audit fixes, 23 Dec 2026). Three plain questions, in the app's own words, asked on
// the health step of sign-up and under Me → Health profile. Pure: no DOM, storage or clock (pass `now` and the day key).
// Tested in tests/exercise-safety.test.mjs.
//
// Before this file the app had the wording for such a question on shared links only (js/entry-links.js safetyQ) and
// three Longevity flags no screen ever set (S.lg.urgentSymptom, S.lg.exertionalSymptom, S.lg.acuteIllness, read in
// js/lg-model.js). Nobody was asked before their first workout.
//
// What a "yes" does. These are safety holds, not clinical advice; each only ever makes the app more careful.
//   doctorNo     "A doctor has told me not to exercise"  → exercise is held (js/activity-gate.js reason 'doctor')
//   exertional   "Chest pain, fainting or unusual breathlessness when active" → the same hold, and Longevity's
//                exertionalSymptom flag (its next step becomes "Get checked before exercising")
//   fever        "Ill with a fever now" → today is an ill day (the gate's existing 'ill' reason) and Longevity's
//                acuteIllness flag for today
// Why these three [J]: pre-participation screening asks about known disease, signs or symptoms on exertion, and current
// illness before exercise is recommended (ACSM pre-participation screening update, Riebe et al. 2015, Med Sci Sports Exerc,
// PubMed 26473759, doi:10.1249/MSS.0000000000000664; the wording and the hold are the app's own, not that paper's questionnaire).
// No training with a fever is standard sports-medicine advice [J].
//
// Lifting a 'doctor' hold: only clearByDoctor(), the member's own record that a doctor has cleared them. Un-ticking
// the answer does not lift it, and neither does "None of these" [J]. That is no weaker than the rehab warning hold,
// which also stays until a clinician's decision is recorded. A fever lasts for the day it was reported, like any ill day.

export const SAFETY_ITEMS = Object.freeze([
  { id: 'doctorNo', label: 'A doctor has told me not to exercise', holds: 'doctor' },
  { id: 'exertional', label: 'Chest pain, fainting or unusual breathlessness when active', holds: 'doctor' },
  { id: 'fever', label: 'Ill with a fever now', holds: 'ill' },
]);
export const HOLD_TEXT = 'Please see a doctor before training. Training and step challenges are off until you record that a doctor has cleared you; what you already did still counts.';
export const CLEAR_LABEL = 'A doctor has cleared me to exercise';
export const CLEAR_CONFIRM = 'Only confirm this if a doctor has told you it is safe for you to exercise. Record it?';
const LOG_MAX = 12;

export const safetyOf = S => S?.profile?.exSafety || null;
/** Has the check been answered at all (a skip is not an answer)? */
export const safetyAnswered = S => !!safetyOf(S)?.answeredAt;
/** The 'doctor' hold: an uncleared "yes" here, or a Longevity symptom flag set by any screen. */
export function doctorHold(S, { except = [] } = {}) {
  const e = safetyOf(S);
  return !!(e?.doctorNo || e?.exertional || S?.lg?.urgentSymptom || S?.lg?.exertionalSymptom || urgentOpen(S).filter(x => !except.includes(x)).length);
}
// 25 Dec 2026 (Digital Twin brief, section 04): one neutral place where a department records "an urgent finding is
// open, so the app must not promote exercise". Only the department's short name, the time and the level are kept
// here: never the value, the marker or the symptom, so the general hold line gives nothing private away. The
// department that set it is the only one that clears it (its own rule), or the member's record of a doctor's
// clearance (clearByDoctor). Only ever adds a restriction. [J] engineering rule, not a clinical threshold.
export const URGENT_SOURCES = Object.freeze(['bloods', 'bp', 'maternal', 'joint', 'senses']);
/** Departments with an urgent finding open, e.g. ['bloods']. */
export const urgentOpen = S => Object.keys(safetyOf(S)?.urgent || {}).filter(k => URGENT_SOURCES.includes(k));
/** Record (or refresh) an urgent finding for one department. Returns true when it is new. */
export function setUrgent(S, source, { now, level = 'urgent' } = {}) {
  if (!URGENT_SOURCES.includes(source)) return false;
  const e = ((S.profile ||= {}).exSafety ||= {}), u = (e.urgent ||= {}), had = !!u[source];
  if (!had) { u[source] = { at: now, level }; delete e.clearedAt; setFlag(S, false); log(e, now, `urgent finding open: ${source}`); }
  else if (level === 'emergency') u[source].level = 'emergency';
  return !had;
}
/** The department's own rule says the finding is resolved. Returns true when something was cleared. */
export function clearUrgent(S, source, now) {
  const e = safetyOf(S), u = e?.urgent; if (!u?.[source]) return false;
  delete u[source]; if (!Object.keys(u).length) delete e.urgent; log(e, now, `urgent finding resolved: ${source}`);
  return true;
}
/** A fever reported for this calendar day. */
export const feverOn = (S, day) => !!day && safetyOf(S)?.feverDay === day;
/** The answers as the screen shows them now. */
export const picksOf = (S, day) => { const e = safetyOf(S) || {}; return SAFETY_ITEMS.map(i => i.id).filter(id => (id === 'fever' ? e.feverDay === day : !!e[id])); };

/** Keep Longevity's flags in step. A fever from an earlier day no longer counts. */
export function syncLongevity(S, day) {
  const e = safetyOf(S); if (!e) return false;
  const want = { exertionalSymptom: !!e.exertional, acuteIllness: e.feverDay === day };
  const lg = S.lg;
  if (!lg && !want.exertionalSymptom && !want.acuteIllness) return false;
  const L = (S.lg ||= {}); let changed = false;
  // Only the flags this check owns: exertionalSymptom it set itself (e.lgExertional), acuteIllness it set itself.
  if (want.exertionalSymptom && !L.exertionalSymptom) { L.exertionalSymptom = true; e.lgExertional = true; changed = true; }
  if (!want.exertionalSymptom && e.lgExertional) { if (L.exertionalSymptom) { L.exertionalSymptom = false; changed = true; } delete e.lgExertional; }
  if (want.acuteIllness && !L.acuteIllness) { L.acuteIllness = true; e.lgFever = day; changed = true; }
  if (!want.acuteIllness && e.lgFever) { if (L.acuteIllness) { L.acuteIllness = false; changed = true; } delete e.lgFever; }
  return changed;
}

/**
 * Save the check. picks: the ticked ids ([] = "None of these"). A 'doctor' answer that is already on stays on.
 * Returns { hold: 'doctor' | 'ill' | null, newHold: boolean }.
 */
export function answerSafety(S, picks = [], now, day) {
  const p = (S.profile ||= {}), e = (p.exSafety ||= {}), on = new Set(picks), had = !!(e.doctorNo || e.exertional);
  for (const id of ['doctorNo', 'exertional']) if (on.has(id) && !e[id]) { e[id] = true; e[id + 'At'] = now; log(e, now, `yes: ${id}`); }
  if (on.has('fever')) { if (e.feverDay !== day) log(e, now, 'yes: fever'); e.feverDay = day; }
  else if (e.feverDay === day) { delete e.feverDay; log(e, now, 'fever un-ticked'); }
  e.answeredAt = now; delete e.skippedAt;
  if ((e.doctorNo || e.exertional) && !had) { delete e.clearedAt; setFlag(S, false); } // a new "yes" ends an earlier clearance
  syncLongevity(S, day);
  return { hold: e.doctorNo || e.exertional ? 'doctor' : e.feverDay === day ? 'ill' : null, newHold: !had && !!(e.doctorNo || e.exertional) };
}
/** "Skip for now": not answered. Changes no hold. */
export function skipSafety(S, now) { const e = ((S.profile ||= {}).exSafety ||= {}); if (!e.answeredAt) e.skippedAt = now; return e; }

/** The member records that a doctor has cleared them. The only way a 'doctor' hold from this check is lifted. */
export function clearByDoctor(S, now, day) {
  const e = safetyOf(S); if (!e || !(e.doctorNo || e.exertional || urgentOpen(S).length)) return false;
  log(e, now, `doctor clearance recorded by the member (${[...['doctorNo', 'exertional'].filter(k => e[k]), ...urgentOpen(S)].join(', ')})`);
  e.doctorNo = false; e.exertional = false; delete e.urgent; e.clearedAt = now;
  setFlag(S, true);
  syncLongevity(S, day);
  return true;
}
// The shared flag training reads (js/health-profile.js id exerciseCleared, js/train-guard.js): it lifts training's
// blood-pressure, heart and postpartum guards. Only the two functions below and clearByDoctor ever set it, always behind
// CLEAR_CONFIRM in the screen; un-ticking answers never sets it. Stored in S.profile.healthFlags.
export const CLEARED_FLAG = 'exerciseCleared';
export const WITHDRAW_LABEL = 'Remove "a doctor has cleared me"';
function setFlag(S, on) {
  const p = (S.profile ||= {}), list = (p.healthFlags || []).filter(x => x !== CLEARED_FLAG);
  if (on) list.push(CLEARED_FLAG);
  p.healthFlags = list;
}
export const cleared = S => (S?.profile?.healthFlags || []).includes(CLEARED_FLAG);
/** May the card offer the record when no hold is on? Only when a condition is declared and it is not recorded yet. */
export const canRecordClearance = S => !doctorHold(S) && !cleared(S) && (S?.profile?.healthFlags || []).some(x => x !== CLEARED_FLAG && x !== 'meds');
/**
 * The member records a doctor's clearance, with or without a hold from this check. With a hold: clearByDoctor (false
 * when the hold comes from another screen, and then nothing is recorded). Without one: the record and the flag only.
 */
export function recordClearance(S, now, day) {
  if (doctorHold(S)) return clearByDoctor(S, now, day);
  const e = ((S.profile ||= {}).exSafety ||= {});
  e.clearedAt = now; log(e, now, 'doctor clearance recorded by the member (no hold on)'); setFlag(S, true);
  return true;
}
/** The member takes the record back. No hold returns by itself: the plan is simply careful again. */
export function withdrawClearance(S, now) {
  const e = ((S.profile ||= {}).exSafety ||= {});
  delete e.clearedAt; log(e, now, 'doctor clearance removed by the member'); setFlag(S, false);
  return true;
}
function log(e, at, what) { (e.log ||= []).push({ at, what }); if (e.log.length > LOG_MAX) e.log.splice(0, e.log.length - LOG_MAX); }

/** One short line for the Health profile card. */
export function summary(S, day) {
  const e = safetyOf(S);
  if (doctorHold(S)) return 'On hold: see a doctor before training.';
  if (feverOn(S, day)) return 'Ill day today: no training set.';
  if (!e?.answeredAt) return 'Safety check not answered yet.';
  return e.clearedAt ? 'A doctor has cleared you to exercise (your record).' : 'Safety check: nothing to hold.';
}
