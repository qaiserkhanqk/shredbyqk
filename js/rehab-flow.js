// The rehab start flow (QK phone test, 2026-12-10, items 3, 6 and 7): questions once, then the tests, then the plan.
//  - Start answers are kept per condition and reused: later visits go straight to the tests and the plan. They are
//    asked again, gently, when they are over 6 weeks old, or when the last check-ins showed a flare-up or "worse".
//  - A "yes" to a warning-sign question no longer ends the flow. The person sees the advice (with the emergency number
//    when it is an emergency), and can continue only after saying, in so many words, that they understand. That
//    choice is logged with the time and shown as a small banner on the programme. [J, physio sign-off]
// Pure: no DOM. js/app.js draws the screens.

export const REASK_DAYS = 42; // 6 weeks [J]
const DAY = 864e5;
/** Warning levels whose acknowledgement lasts only for the day it was given. */
export const REASK_LEVELS = ['emergency', 'urgent'];

/** Saved start answers for a condition, or null. */
export const savedAnswers = (rehab, condId) => rehab?.answers?.[condId] || null;

/** Keep the start answers for a condition (safety answers, pain answers, the start info and any acknowledgement). */
export function rememberAnswers(rehab, condId, rec, now = Date.now()) {
  (rehab.answers ||= {})[condId] = { ...rec, at: now };
  return rehab.answers[condId];
}

/** A plan's last check-ins (or weekly rating) since `since` showed a flare-up or "worse". */
export function flaredSince(p, since = 0) {
  if (!p) return false;
  const limit = p.painLimit ?? 3;
  const ks = (p.checkins || []).filter(k => k.at >= since).slice(-2);
  if (ks.some(k => k.during >= limit + 2)) return true;
  const g = (p.groc || []).filter(x => x.at >= since).slice(-1)[0];
  return !!(g && g.value < 0) || !!(p.paused && p.paused.at >= since);
}

/**
 * Whether to ask the start questions again. lastPlan: the most recent programme for this condition (active or ended).
 * Returns { ask, why, text }.
 */
export function answersCheck(rec, { now = Date.now(), lastPlan = null } = {}) {
  if (!rec) return { ask: true, why: 'first', text: '' };
  if (now - rec.at > REASK_DAYS * DAY) return { ask: true, why: 'old', text: 'It\'s over 6 weeks since you answered these, so please check them again.' };
  // 13 Dec 2026 review (movement.md): a saved "I understand" to an urgent warning sign from an earlier day counted as
  // fresh, so the questions were skipped. Saying you understand is never clearance: an emergency or urgent sign
  // acknowledged on an earlier day means the safety questions are asked again.
  const ack = rec.info?.flagAck || rec.flagAck;
  if (ack && REASK_LEVELS.includes(ack.level) && new Date(ack.at ?? rec.at).toDateString() !== new Date(now).toDateString())
    return { ask: true, why: 'ack', text: 'Last time you told us about a warning sign that needed a doctor. Please answer the safety questions again before carrying on.' };
  if (flaredSince(lastPlan, rec.at)) return { ask: true, why: 'flare', text: 'Your last check-ins showed a flare-up or it getting worse, so please answer these again.' };
  return { ask: false, why: 'fresh', text: '' };
}

/** The most recent programme for a condition: the active one, else the last one in the history. */
export function lastPlanFor(rehab, condId) {
  if (rehab?.active?.cond === condId) return rehab.active;
  return [...(rehab?.history || [])].reverse().find(p => p.cond === condId) || null;
}

/** The record kept when someone continues past a warning sign. */
export const flagAck = (level, hits, now = Date.now()) => ({ at: now, level, hits: hits.map(h => h.q) });

/** The small banner on the programme after a warning sign was acknowledged. */
export function flagBanner(ack, fmt = at => new Date(at).toLocaleDateString()) {
  if (!ack) return null;
  const emergency = ack.level === 'emergency';
  return {
    title: emergency ? 'You reported an urgent warning sign' : 'You reported a warning sign',
    text: `On ${fmt(ack.at)} you said yes to: ${ack.hits.join(' ')} You chose to continue. Please see a doctor about it${emergency ? ' urgently' : ''}. If it gets worse, stop and get help${emergency ? ' now' : ''}.`,
  };
}

/** Plain words for the acknowledgement button and the extra tick for emergencies. */
export const ACK_WORDS = {
  button: 'I understand — continue with the tests and plan',
  tick: 'I understand this could be serious and that I should get emergency help. I choose to continue for now.',
};
