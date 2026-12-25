// Injury & Recovery brief §03 (QK, 25 Dec 2026), care helper: the care details that sit behind the one daily card.
// Pure: no DOM, no storage, no network. Every function takes the plan (S.rehab.active or another episode's plan) and
// returns a value or changes only that plan. Tests: tests/ir-care.test.mjs.
//
// What this file never does:
//   - add load, sets, sessions or a phase. Where signals disagree it asks for a review (divergence).
//   - pick an exercise or a dose. A "shorter version" is shown only when the programme itself carries one that a
//     clinician signed (approvedShort); none exists today, so the answer is "not approved yet".
//   - turn a blank answer into a No. Unanswered is unanswered.
//   - share private answers (confidence, pressure to return) with a coach (coachView leaves them out by allowlist).
// [J] marks a judgement value with no clinical citation behind it; each one is listed in docs/injury-recovery/care.md.
const DAY = 864e5;
const care = plan => (plan.care ||= {});
const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();

/* ---------- 1. One goal, from intake to Home, reassessment and reports ---------- */
export const GOAL_MAX = 120; // [J] characters; long enough for a sentence, short enough for one line on the card
const CONSULT_GOAL = Object.freeze({ daily: 'everyday activities', gym: 'gym training', sport: 'your sport' });
/** The member's goal in their own words, or the activity they named at intake, or null. Never invented. */
export function goalOf(plan) {
  if (!plan) return null;
  const own = clean(plan.goal?.text); if (own) return { text: own, source: 'member', at: plan.goal.at ?? null };
  const act = (plan.acts || []).map(a => clean(typeof a === 'string' ? a : a?.name)).find(Boolean);
  if (act) return { text: act, source: 'intake-activity', at: plan.startedAt ?? null };
  const g = CONSULT_GOAL[plan.consult?.goal]; if (g) return { text: g, source: 'intake-choice', at: plan.startedAt ?? null };
  return null;
}
/** Change the goal. The earlier goal moves to goal.history with its dates; check-ins, tests and phase are untouched. */
export function setGoal(plan, text, { now = Date.now(), source = 'member' } = {}) {
  const t = clean(text).slice(0, GOAL_MAX);
  if (!t) return { ok: false, why: 'empty' };
  const prev = plan.goal;
  if (prev?.text === t) return { ok: true, changed: false, goal: prev };
  const history = [...(prev?.history || [])];
  if (prev?.text) history.push({ text: prev.text, from: prev.at ?? null, to: now });
  plan.goal = { text: t, at: now, source, history };
  return { ok: true, changed: true, goal: plan.goal };
}
/** Every goal this episode has had, oldest first, for the reports. */
export const goalHistory = plan => [...(plan?.goal?.history || []), ...(plan?.goal?.text ? [{ text: plan.goal.text, from: plan.goal.at ?? null, to: null }] : [])];

/* ---------- 2. Before a test: space, support, fall risk ---------- */
// Which tests ask first. [J]: every balance, hop, single-leg and sit-to-stand test. Nothing here measures fall risk;
// it is four plain questions and the cautious answer wins.
export const PRETEST_FOR = /hop|balance|slBalance|starReach|sideHop|figure8|tug|chairStand|slSitToStand|stepDown|calfRaise|landing|sprint/i;
export const needsPreTest = testId => PRETEST_FOR.test(String(testId || ''));
/**
 * answers: { space, support, unsteady, nearby } each true | false | null (not answered).
 * → { ok, why }  why: 'unanswered' | 'no-space' | 'no-support' | 'unsteady' | null. `nearby` never blocks on its own.
 */
export function preTestCheck(a = {}) {
  for (const k of ['space', 'support', 'unsteady']) if (a[k] !== true && a[k] !== false) return { ok: false, why: 'unanswered', missing: k };
  if (a.unsteady === true) return { ok: false, why: 'unsteady' };
  if (a.space === false) return { ok: false, why: 'no-space' };
  if (a.support === false) return { ok: false, why: 'no-support' };
  return { ok: true, why: null };
}
export function recordPreTest(plan, testId, answers, { now = Date.now() } = {}) {
  const r = preTestCheck(answers);
  (care(plan).preTests ||= []).push({ at: now, test: testId, answers: { ...answers }, ok: r.ok, why: r.why });
  return r;
}

/* ---------- 3. Prescribed against actual ---------- */
/**
 * Keep what was set and what was done as two things. prescribed: [[id, doseText]] (the plan's own list that day).
 * actual: [{ id, variant?, dose?, done }] as the member reports it. Nothing here changes the prescription.
 */
export function recordSession(plan, { prescribed = [], actual = [], now = Date.now() } = {}) {
  const pres = prescribed.map(([id, dose]) => ({ id, dose: dose ?? null }));
  const act = actual.map(a => ({ id: a.id, variant: a.variant ?? null, dose: a.dose ?? null, done: a.done === true ? true : a.done === false ? false : null }));
  const row = { at: now, prescribed: pres, actual: act, diff: sessionDiff(pres, act) };
  (care(plan).sessions ||= []).push(row);
  return row;
}
export function sessionDiff(pres, act) {
  const by = new Map(act.map(a => [a.id, a]));
  const out = [];
  for (const p of pres) {
    const a = by.get(p.id);
    if (!a || a.done === null) out.push({ id: p.id, kind: 'not-recorded' });
    else if (a.done === false) out.push({ id: p.id, kind: 'skipped' });
    else if (a.variant) out.push({ id: p.id, kind: 'variant', variant: a.variant });
    else if (a.dose && a.dose !== p.dose) out.push({ id: p.id, kind: 'dose', prescribed: p.dose, actual: a.dose });
  }
  for (const a of act) if (!pres.some(p => p.id === a.id)) out.push({ id: a.id, kind: 'extra' });
  return out;
}

/* ---------- 4. Signals that disagree ask for a review ---------- */
// [J] How far a number must move to count as a change. Pain and function use 2 points on their 0-10 scales, motion
// 10 degrees, confidence one step of four. These are working values for "is it moving", not clinical cut-offs.
export const CHANGE = Object.freeze({ pain: 2, function: 2, motion: 10, confidence: 1 });
const dir = (first, last, min, lowerIsBetter = false) => {
  if (!Number.isFinite(first) || !Number.isFinite(last)) return null;
  const d = last - first; if (Math.abs(d) < min) return 'same';
  return (d < 0) === lowerIsBetter ? 'better' : 'worse';
};
const ends = arr => (arr.length >= 2 ? [arr[0], arr[arr.length - 1]] : [NaN, NaN]);
export const CONFIDENCE = Object.freeze({ low: 0, some: 1, most: 2, full: 3 });
/**
 * Compare where pain, function, confidence and motion are heading over the window (default 28 days [J]).
 * → { signals, known, diverges, action, addLoad: false, missing }. action is 'request-review' or null, never more load.
 * Fewer than two known signals → diverges false and `missing` says what is unknown.
 */
export function divergence(plan, { now = Date.now(), days = 28 } = {}) {
  const from = now - days * DAY, inWin = x => x && Number.isFinite(x.at) && x.at >= from && x.at <= now;
  const pain = ends((plan.checkins || []).filter(inWin).map(k => k.during).filter(Number.isFinite));
  const func = ends((plan.psfs || []).filter(inWin).map(k => k.score).filter(Number.isFinite));
  const conf = ends((plan.care?.feel || []).filter(inWin).map(k => CONFIDENCE[k.confidence]).filter(Number.isFinite));
  // Motion: per test, the same side or the single value, first against last in the window.
  const byTest = {};
  for (const t of (plan.tests || []).filter(inWin)) { const v = Number.isFinite(t.value) ? t.value : Number.isFinite(t[plan.injured]) ? t[plan.injured] : NaN; if (Number.isFinite(v)) (byTest[t.test] ||= []).push(v); }
  const motions = Object.values(byTest).filter(a => a.length >= 2).map(a => dir(a[0], a[a.length - 1], CHANGE.motion));
  const motion = motions.includes('worse') ? 'worse' : motions.includes('better') ? 'better' : motions.length ? 'same' : null;
  const signals = { pain: dir(pain[0], pain[1], CHANGE.pain, true), function: dir(func[0], func[1], CHANGE.function), confidence: dir(conf[0], conf[1], CHANGE.confidence), motion };
  const known = Object.entries(signals).filter(([, v]) => v), missing = Object.keys(signals).filter(k => !signals[k]);
  const vals = known.map(([, v]) => v);
  const diverges = known.length >= 2 && vals.includes('better') && vals.includes('worse');
  return { signals, known: known.map(([k]) => k), missing, diverges, action: diverges ? 'request-review' : null, addLoad: false };
}

/* ---------- 5. A missed session: one optional tap, no make-up sessions ---------- */
export const MISSED_REASONS = Object.freeze(['time', 'equipment', 'unsure', 'symptoms', 'other']);
export function recordMissed(plan, reason, { now = Date.now() } = {}) {
  const r = MISSED_REASONS.includes(reason) ? reason : null; // skipped = recorded with no reason
  (care(plan).missed ||= []).push({ at: now, reason: r });
  return missedNext(plan, r);
}
/**
 * A shorter version the PROGRAMME carries, signed by a clinician and in date. Today no programme has one, so this
 * returns null and the member is told so. Shape expected on a phase: short: { exercises: [[id, dose]], signOff: {
 * reviewer, profession, signedAt, reviewDue } }. An unsigned or out-of-date one is ignored.
 */
export function approvedShort(cond, phaseIdx, { now = Date.now() } = {}) {
  const s = cond?.phases?.[phaseIdx]?.short, so = s?.signOff;
  if (!s || !Array.isArray(s.exercises) || !s.exercises.length) return null;
  if (!so || !clean(so.reviewer) || !clean(so.profession) || !Number.isFinite(so.signedAt) || !Number.isFinite(so.reviewDue)) return null;
  if (so.signedAt > now || so.reviewDue <= now) return null;
  return { exercises: s.exercises.map(([id, d]) => [id, d]), reviewer: so.reviewer, reviewDue: so.reviewDue };
}
/** What the app does next for a reason. makeUp is always 0: a missed session is never stacked onto another day. */
export function missedNext(plan, reason, { cond = null, now = Date.now() } = {}) {
  const base = { reason: reason || null, makeUp: 0, weekTarget: plan.sessionsPerWeek || 3 };
  if (reason === 'symptoms') return { ...base, next: 'safety-check' };
  if (reason === 'time') { const s = cond ? approvedShort(cond, plan.phase, { now }) : null; return { ...base, next: s ? 'short' : 'no-short', short: s }; }
  if (reason === 'equipment') return { ...base, next: 'no-swap' }; // no signed equipment-free swap list exists
  if (reason === 'unsure') return { ...base, next: 'how-to' };
  return { ...base, next: 'noted' };
}

/* ---------- 6. Confidence and pressure to return (private) ---------- */
export const PRESSURE = Object.freeze(['no', 'a-bit', 'a-lot']);
export function setFeeling(plan, { confidence = null, pressure = null } = {}, { now = Date.now() } = {}) {
  const c = confidence in CONFIDENCE ? confidence : null, pr = PRESSURE.includes(pressure) ? pressure : null;
  if (c == null && pr == null) return { ok: false, why: 'unanswered' };
  (care(plan).feel ||= []).push({ at: now, confidence: c, pressure: pr, private: true });
  return { ok: true, review: pr === 'a-lot' || c === 'low' }; // a reason to offer a review; never a reason to add or remove load here
}
/** Private by allowlist: a coach view is built from these keys only, and only those the member consented to. */
export const COACH_FIELDS = Object.freeze(['limits', 'avoid', 'phaseName', 'paused']);
export function coachView(plan, { consent = {}, cond = null } = {}) {
  if (!plan || consent.coach !== true) return null;
  const out = {};
  if (consent.limits === true) { out.limits = plan.restrictions?.text ? [plan.restrictions.text] : []; out.avoid = [...(plan.care?.avoid || [])]; }
  if (consent.phase === true && cond) out.phaseName = cond.phases?.[plan.phase]?.name ?? null;
  if (consent.limits === true) out.paused = !!plan.paused; // "training is off for now", with no reason attached
  return out;
}

/* ---------- 7. Persistent pain: route and wording ---------- */
/** True when intake said the pain has lasted over 3 months (js/rehab.js consultation: duration 'persistent'). */
export const persistentPain = plan => plan?.consult?.duration === 'persistent';

/* ---------- 8. Work duties ---------- */
export const WORK_DUTIES = Object.freeze(['sitting', 'standing', 'lifting', 'shifts', 'driving', 'manual']);
export function setWork(plan, duties = [], { now = Date.now() } = {}) {
  const d = [...new Set(duties)].filter(x => WORK_DUTIES.includes(x));
  care(plan).work = { at: now, duties: d, fitNote: false }; // the app never issues or implies a fit note
  return care(plan).work;
}

/* ---------- 10. How an episode ended ---------- */
// Five different things, never merged. 'discharged' needs a signature from a VERIFIED professional (js/ir-service.js);
// the member finishing the last phase is 'completed', and stopping early is 'stopped'.
export const END_STATES = Object.freeze(['completed', 'stopped', 'paused', 'lost', 'discharged']);
export const LOST_AFTER_DAYS = 28; // [J] days with no check-in and no pause before an open episode reads as lost to follow-up
export function endState(plan, { now = Date.now() } = {}) {
  if (!plan) return null;
  if (plan.discharge?.signedBy?.verified === true && Number.isFinite(plan.discharge.signedAt)) return 'discharged';
  if (plan.endedAt && plan.endReason === 'stopped') return 'stopped';
  if (plan.endedAt && (plan.discharged || plan.endReason === 'completed')) return 'completed';
  if (plan.endedAt) return 'stopped'; // ended with no record of completion: never upgraded to completed
  if (plan.paused) return 'paused';
  const last = Math.max(plan.startedAt || 0, ...(plan.checkins || []).map(k => k.at || 0), ...(plan.tests || []).map(k => k.at || 0));
  if (last && now - last >= LOST_AFTER_DAYS * DAY) return 'lost';
  return null; // open and active
}
/** Recurrence checks near three and six months after the end, only with the member's recorded consent. */
export const RECURRENCE_DAYS = Object.freeze([91, 182]); // [J] "near three and six months"
export function setRecurrenceConsent(plan, on, { now = Date.now() } = {}) { care(plan).recurrence = { consent: on === true, at: now, answers: care(plan).recurrence?.answers || [] }; return care(plan).recurrence; }
export function recurrenceDue(plan, { now = Date.now() } = {}) {
  const r = plan?.care?.recurrence;
  if (!plan?.endedAt || r?.consent !== true) return [];
  return RECURRENCE_DAYS.map(d => ({ days: d, at: plan.endedAt + d * DAY })).filter(x => now >= x.at && !(r.answers || []).some(a => a.days === x.days));
}
export function answerRecurrence(plan, days, back, { now = Date.now() } = {}) {
  const r = plan?.care?.recurrence; if (r?.consent !== true || !RECURRENCE_DAYS.includes(days) || (back !== true && back !== false)) return { ok: false };
  r.answers.push({ days, at: now, back });
  return { ok: true, next: back ? 'assessment' : null }; // it came back → a fresh assessment, never the old plan restarted
}

/* ---------- 11. Rheumatology fields ---------- */
export const STIFFNESS = Object.freeze(['none', 'under30', '30to60', 'over60']);
/**
 * fatigue 0-10 | null, stiffness one of STIFFNESS | null, flare true|false|null, hotJoint true|false|'unsure'|null.
 * A hot, red, swollen joint is never filed as a routine flare: route 'urgent', exercise off, see a doctor today.
 * 'unsure' is treated the same way (the cautious answer wins). Medicines are never touched.
 */
export function recordRheum(plan, a = {}, { now = Date.now() } = {}) {
  const row = { at: now, fatigue: Number.isFinite(a.fatigue) ? Math.max(0, Math.min(10, Math.round(a.fatigue))) : null,
    stiffness: STIFFNESS.includes(a.stiffness) ? a.stiffness : null, flare: a.flare === true ? true : a.flare === false ? false : null,
    hotJoint: a.hotJoint === true ? true : a.hotJoint === false ? false : a.hotJoint === 'unsure' ? 'unsure' : null };
  (care(plan).rheum ||= []).push(row);
  const hot = row.hotJoint === true || row.hotJoint === 'unsure';
  return { row, route: hot ? 'urgent' : null, exerciseOff: hot, routineFlare: !hot && row.flare === true, medicines: 'unchanged' };
}
export const HOT_JOINT_Q = 'One joint is hot, red and swollen.';
