// The morning check-in answer (QK one-phone brief §2, 22 Dec 2026: "Missing data must never become zero, a normal
// finding or a penalty"). The four sliders used to open at 3, and Save stored 3, 3, 3, 3 as a full answer even when none
// was touched. Now only a slider the person moved (or one already answered today) is saved. A check-in is "full" only
// when all four were answered; a part-answered one is kept, shapes nothing it has no answer for, and never counts
// towards the weekly Recovery number (js/lg-core.js recoveryHealth needs all four). Pure.
export const KEYS = Object.freeze(['sleepQ', 'fatigue', 'stress', 'soreness']);
export const LABEL = Object.freeze({ sleepQ: 'Sleep quality', fatigue: 'Tiredness', stress: 'Stress', soreness: 'Muscle soreness' });
const okAnswer = v => Number.isInteger(v) && v >= 1 && v <= 7;
/**
 * @param values   { sleepQ, fatigue, stress, soreness } as the sliders stand (numbers 1–7)
 * @param answered { sleepQ: bool, … } true for a slider the person moved, or one saved earlier today
 * @returns { entry, full, answered: [key], missing: [key], message }  entry is null when nothing at all was answered
 */
export function buildCheckin({ values = {}, answered = {}, sleepH = null, now = Date.now(), extra = {} } = {}) {
  const have = KEYS.filter(k => answered[k] && okAnswer(+values[k])), missing = KEYS.filter(k => !have.includes(k));
  const h = typeof sleepH === 'number' && sleepH > 0 && sleepH <= 24 ? sleepH : null;
  if (!have.length && h == null) return { entry: null, full: false, answered: [], missing, message: 'Nothing to save yet. Move a slider to answer it, or add your hours of sleep.' };
  const full = missing.length === 0;
  const entry = { at: now, sleepH: h, ...Object.fromEntries(have.map(k => [k, +values[k]])), ...(full ? { detailed: true } : { partial: true }), ...extra };
  const message = full ? 'Saved. All four answered.' : have.length ? `Saved ${have.length} of 4 answers. Not answered: ${missing.map(k => LABEL[k].toLowerCase()).join(', ')}. Answer all four on 3 days in a week for your weekly Recovery.` : 'Saved your hours of sleep. The four questions are not answered yet.';
  return { entry, full, answered: have, missing, message };
}
/** Which sliders start as answered: those with a saved answer for today (never the display default). */
// The four numbers behind a one-tap answer (Great / OK / Rough, js/readyone.js, est: true) are an estimate, not her
// answers: after one tap no slider starts as answered, so an untouched slider is never saved as a number (23 Dec 2026, journey 02).
export const answeredFrom = saved => Object.fromEntries(KEYS.map(k => [k, saved?.est === true && !saved?.detailed ? false : okAnswer(saved?.[k])]));

/**
 * A check-in by itself never changes today's weights (QK one-phone brief §5, 22 Dec 2026: "a poor full check-in may
 * offer a lighter workout with confirmation"). The lighter session worked out from her check-in is held as an offer
 * and applied only after her own tap, for that day. Her own "I'm tired" tap inside a workout is already her choice.
 * @returns { apply, offer }  apply: what changes today's weights (or null); offer: what she can choose (or null)
 */
export function heldUntilAccepted({ explicit = null, fromCheck = null, accepted = false } = {}) {
  if (explicit) return { apply: explicit, offer: null };
  if (!fromCheck) return { apply: null, offer: null };
  return accepted ? { apply: fromCheck, offer: null } : { apply: null, offer: fromCheck };
}
/** After a new check-in: an easier day already chosen today stays when the new answers point to the same or an easier day (31 Dec 2026).
 *  Better answers ask again. was / now: readyFromCheck() before and after ({ load } or null = nothing eased). */
export const keepEasier = (accepted, was, now) => !!accepted && !!now && (now.load ?? 1) <= (was?.load ?? 1);
/** Did she choose the easier session today? S.readyOffer = { day:'YYYY-MM-DD', at }. Never carries to another day. */
export const acceptedToday = (S, day) => !!S?.readyOffer && S.readyOffer.day === day;
