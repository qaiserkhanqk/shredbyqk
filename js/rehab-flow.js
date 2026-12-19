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

/* ---------- One unresolved warning sign, everywhere (journey brief, check 10, 19 Dec 2026) ----------
 * Reproduced: an urgent warning sign the person acknowledged ("I understand — continue") blocked rehab progression
 * (js/rehab-guard.js progressionGuard) but js/activity-gate.js still let Home, Training, reminders, quick start, links
 * and the assistant suggest training. The SAME reviewed rule is now read everywhere: an acknowledgement of an
 * emergency or urgent sign (REASK_LEVELS, already the rule answersCheck uses) is an open warning until it is resolved.
 * Saying "I understand" is never resolution. Resolution is one of the two existing reviewed routes:
 *   'safety-recheck'  the full safety questions answered again with no warning sign, on a LATER day than the
 *                     acknowledgement (answersCheck already asks them again on a later day for exactly this reason);
 *   'clinician'       marked checked in clinician mode, logged under the clinician's name.
 * No new clinical threshold or wording: the levels and the re-ask rule are the reviewed ones above. Pure. */
export const RESOLVE_ROUTES = Object.freeze(['safety-recheck', 'clinician']);
const dayOf = t => new Date(t).toDateString();
/** Is this acknowledgement an open (unresolved) emergency or urgent warning? */
export function flagOpen(ack) {
  if (!ack || !REASK_LEVELS.includes(ack.level)) return false;
  const r = ack.resolved;
  return !(r && RESOLVE_ROUTES.includes(r.how) && Number.isFinite(r.at));
}
/**
 * Resolve the open warning on a programme. how: 'safety-recheck' (needs a later day than the acknowledgement and a
 * clean answer set: level must be null) or 'clinician' (needs a name). Returns { ok, why } and, when ok, records
 * ack.resolved and a log note. Never deletes the acknowledgement: the history stays on the programme and report.
 */
export function resolveFlag(plan, how, { now = Date.now(), level = null, by = null } = {}) {
  const ack = plan?.flagAck;
  if (!flagOpen(ack)) return { ok: false, why: 'none' };
  if (how === 'safety-recheck') {
    if (level) return { ok: false, why: 'still-flagged' };
    if (dayOf(ack.at) === dayOf(now)) return { ok: false, why: 'same-day' };
  } else if (how === 'clinician') {
    if (!String(by || '').trim()) return { ok: false, why: 'no-clinician' };
  } else return { ok: false, why: 'route' };
  ack.resolved = { at: now, how, ...(by ? { by: String(by).trim() } : {}) };
  (plan.notes ||= []).push({ at: now, kind: 'safety', text: how === 'clinician'
    ? `Warning sign from ${dayOf(ack.at)} marked checked by ${String(by).trim()} (clinician mode).`
    : `Safety questions answered again with no warning sign. The warning sign from ${dayOf(ack.at)} no longer holds back other activity.` });
  return { ok: true, why: how };
}
/**
 * Which acknowledgement a NEW programme keeps when it replaces the running one (the start questions answered again
 * through "Update my answers" or "Review again"). An open warning from the same day is carried over: answering the
 * questions differently minutes later is not a check. On a later day, clean answers resolve it ('safety-recheck'),
 * and the resolved record is kept for the log. A new warning (newAck) always wins.
 */
export function carryFlag(prev, newAck, { now = Date.now() } = {}) {
  if (newAck) return newAck;
  const ack = prev?.flagAck;
  if (!flagOpen(ack)) return null;
  if (dayOf(ack.at) === dayOf(now)) return ack;
  return { ...ack, resolved: { at: now, how: 'safety-recheck' } };
}
