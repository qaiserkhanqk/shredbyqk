// "Something hurts": the safety questions come before the first workout (QK approved the flow, 27 Dec 2026,
// recommendation 5). Pure: no DOM, no storage. js/pain-check-ui.js shows it, js/app.js asks painDue() before a start.
//
// Before: someone who said "my back hurts" at sign-up, or tapped "This hurts" in a workout, got swapped exercises but
// never met the warning-sign questions; only a person who opened Rehab did. This only ever ADDS a check. It clears
// nobody for anything, never replaces the activity gate (js/activity-gate.js) and never lifts a hold.
//
// The questions are the reviewed ones in js/rehab.js (area flags, general flags, blood thinners, joint inflammation),
// not new ones, plus one line for surgery, a break or an unchecked injury, which QK approved in the flow (level
// 'assess': get it checked first). Emergency and urgent signs are recorded as a rehab warning, so every other screen
// stops too. 'soon' and 'assess' keep training off here until the person records that they have been checked. [J]
import { CONDITIONS, screenConditionFor, safetyQuestions, safetyResult, AREAS } from './rehab.js';
import { REASK_LEVELS } from './rehab-flow.js';

// The builder's sore-area keys (js/personal.js PAIN) as the body areas the questions are written for.
export const AREA_OF_KEY = Object.freeze({ shoulder: 'Shoulder', knee: 'Knee', back: 'Lower back', elbow: 'Elbow', wrist: 'Wrist & hand', hip: 'Hip', ankle: 'Ankle & foot',
  shin: 'Shin', calf: 'Shin', hamstring: 'Thigh', groin: 'Hip', neck: 'Neck' });
/** A body-area label for a label or a builder key; null when it is neither. */
export const areaLabel = a => (AREAS.includes(a) ? a : AREA_OF_KEY[String(a ?? '').toLowerCase()] || null);

export const INJURY_Q = Object.freeze({ q: 'Surgery or a broken bone here recently, or a serious injury nobody has checked yet?', level: 'assess' });

/** The questions for one area. Areas with no screening set of their own take every non-surgical condition's flags. */
export function painQuestions(area) {
  const a = areaLabel(area) || 'General', id = screenConditionFor(a), c = id && CONDITIONS.find(x => x.id === id);
  const flags = c ? c.flags : a === 'General' ? [] : CONDITIONS.filter(x => x.area === a && !x.postOp).flatMap(x => x.flags);
  const seen = new Set();
  return [INJURY_Q, ...safetyQuestions({ flags })].filter(f => !seen.has(f.q) && seen.add(f.q));
}

/** ticked: the indexes the person ticked. none: they tapped "None of these". No answer is never read as "no". */
export function painResult(area, ticked = [], none = false) {
  const qs = painQuestions(area), on = new Set(ticked.map(Number));
  if (!on.size && !none) return { ok: false, unanswered: true, level: null, hits: [] };
  const { level, hits } = safetyResult(qs, Object.fromEntries(qs.map((_, i) => [i, on.has(i)])));
  // A single tick from a group that needs two (joint inflammation) has no level; it is kept as answered, as in Rehab.
  return { ok: !level, unanswered: false, level: level || null, hits, stop: REASK_LEVELS.includes(level) };
}

/** Someone just said this area hurts: the questions are due before the next workout. */
export function reportPain(S, area, now) {
  const a = areaLabel(area); if (!a) return null;
  const P = (S.profile.painCheck ||= {}); P[a] = { ...(P[a] || {}), dueAt: now }; delete P[a].held;
  return a;
}
/** Before a pain is cleared (js/limits.js clearPain): safety questions due only because of the sign-up answer are written down
 *  as due, so clearing the area never skips them. Holds already live in painCheck and are not touched. (1 Jan 2027) */
export function keepQuestions(S, opts = {}) {
  const d = painDue(S, opts); return d && !S.profile.painCheck?.[d.area]?.dueAt ? reportPain(S, d.area, Date.now()) : null;
}
/** Record the answers. A clean result, or the person's own record that they were checked, takes the area off the list. */
export function recordPainCheck(S, area, res, now) {
  const a = areaLabel(area); if (!a || res?.unanswered) return null;
  const P = (S.profile.painCheck ||= {}), r = (P[a] ||= {});
  if (res.ok) { r.at = now; delete r.dueAt; delete r.held; } else { r.dueAt ||= now; r.held = { level: res.level, at: now }; }
  return r;
}
/** "I've been checked and cleared": the member's own record, like the doctor's hold (js/exercise-safety.js clearByDoctor).
 *  Only for 'soon' and 'assess'. An emergency or urgent sign stays with the rehab warning and its own rules. */
export function clearedByPro(S, area, now) {
  const r = S?.profile?.painCheck?.[areaLabel(area)]; if (!r?.held || REASK_LEVELS.includes(r.held.level)) return false;
  r.at = now; r.cleared = { at: now, was: r.held.level }; delete r.dueAt; delete r.held; return true;
}

/**
 * The area whose questions are still due, or null. rehabArea: the area of the running rehab programme, whose own
 * start check asked these questions. Someone who signed up before this existed, said where it hurts and has not
 * trained yet is asked as well; people already training are not interrupted.
 */
export function painDue(S, { rehabArea = null, trained = false } = {}) {
  const p = S?.profile || {}, P = p.painCheck || {}, own = a => rehabArea && areaLabel(rehabArea) === a;
  for (const [a, r] of Object.entries(P)) if (r?.dueAt && !own(a)) return { area: a, held: r.held || null };
  const lim = areaLabel(p.limitation?.area ?? p.limitation);
  if (lim && !p.limitationNone && !trained && !P[lim]?.at && !own(lim) && !S?.rehab?.active && !S?.rehab?.history?.length) return { area: lim, held: null };
  return null;
}
