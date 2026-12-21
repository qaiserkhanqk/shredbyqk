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
 *                     acknowledgement. 20 Dec 2026 (QK decision G): DISABLED until a clinician approves a
 *                     self-clearance protocol (SELF_CLEAR below); until then it resolves nothing;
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
 * Resolve the open warning on a programme. how: 'safety-recheck' (only under an approved SELF_CLEAR protocol; needs a later day
 * and a clean answer set: level must be null) or 'clinician' (needs a name). Returns { ok, why } and, when ok, records
 * ack.resolved and a log note. Never deletes the acknowledgement: the history stays on the programme and report.
 */
export function resolveFlag(plan, how, { now = Date.now(), level = null, by = null } = {}) {
  const ack = plan?.flagAck;
  if (!flagOpen(ack)) return { ok: false, why: 'none' };
  const r = resolveAck(ack, how, { now, level, by }); if (!r.ok) return r;
  (plan.notes ||= []).push({ at: now, kind: 'safety', text: how === 'clinician'
    ? `Warning sign from ${dayOf(ack.at)} marked checked by ${String(by).trim()} (clinician mode).`
    : `Safety questions answered again with no warning sign. The warning sign from ${dayOf(ack.at)} no longer holds back other activity.` });
  return r;
}
/**
 * Which acknowledgement a NEW programme keeps when it replaces the running one (the start questions answered again
 * through "Update my answers" or "Review again"). An open warning from the same day is carried over: answering the
 * questions differently minutes later is not a check. On a later day, clean answers resolve it ('safety-recheck')
 * ONLY under a clinician-approved self-clearance protocol (SELF_CLEAR, QK decision G, 20 Dec 2026); until then the
 * open warning is carried over unchanged. A new warning (newAck) always wins.
 */
export function carryFlag(prev, newAck, { now = Date.now() } = {}) {
  if (newAck) return newAck;
  const ack = prev?.flagAck;
  if (!flagOpen(ack)) return null;
  if (dayOf(ack.at) === dayOf(now) || !SELF_CLEAR.approved) return ack;
  return { ...ack, resolved: { at: now, how: 'safety-recheck' } };
}

/* ---------- Urgent warnings that stay until checked (QK decision G, 20 Dec 2026) ----------
 * Reproduced before this change:
 *  - A "yes" to an emergency or urgent warning sign in the start questions, answered with the advice sheet's "OK"
 *    ("OK, I'll get checked first" or the stop sheet's "OK"), saved nothing. The sheet closed and Home, Training,
 *    reminders and the leaderboard went on suggesting training and step challenges as before.
 *  - A programme paused by a warning sign (session stop, weekly check-in, discharge check) could be ended with
 *    "End programme"; the pause went with it, so the hold disappeared without anyone checking the sign.
 *  - On a later day, answering the start questions again with no sign cleared an urgent warning by itself.
 * QK's decision: an urgent warning never disappears because the person tapped OK; until a clinician approves a
 * self-clearance protocol, a clinically significant (emergency or urgent, REASK_LEVELS) warning is cleared only by a
 * clinician (clinician mode, logged under their name). The safety advice and emergency numbers are unchanged.
 * SELF_CLEAR records that approval. It is OFF: no protocol has been approved, so 'safety-recheck' resolves nothing.
 * Turning it on needs a named clinician, a date and the protocol document; it is never switched on by the app. */
// 21 Dec 2026, QK: "I want you to turn on rehab. I will show it to the physio and get it signed." ON FOR REVIEW:
// `signed` stays false and `by` stays empty until QK and the physio sign docs/rehab/self-clear-protocol.md. No one has
// signed. Turn it off again with approved: false.
export const SELF_CLEAR = Object.freeze({ approved: true, review: true, signed: false, by: null, date: '2026-12-21', protocol: 'docs/rehab/self-clear-protocol.md' });

function resolveAck(ack, how, { now = Date.now(), level = null, by = null } = {}) {
  if (how === 'safety-recheck') {
    if (!SELF_CLEAR.approved) return { ok: false, why: 'clinician-needed' };
    if (level) return { ok: false, why: 'still-flagged' };
    if (dayOf(ack.at) === dayOf(now)) return { ok: false, why: 'same-day' };
  } else if (how === 'clinician') {
    if (!String(by || '').trim()) return { ok: false, why: 'no-clinician' };
  } else return { ok: false, why: 'route' };
  // 21 Dec 2026 (QK 4.7 brief B1-5): the name comes from clinician mode on this phone (a PIN the clinician set), not
  // from a register, so the record says it is unverified; the app never shows it as a verified clinician.
  ack.resolved = { at: now, how, ...(by ? { by: String(by).trim() } : {}), ...(how === 'clinician' ? { verified: false } : {}) };
  return { ok: true, why: how };
}

/**
 * Keep an emergency or urgent warning sign on the person's rehab record (S.rehab.warning), whatever they tap next.
 * where: 'start' (start questions), 'recheck', 'Session stopped', 'Weekly check-in', 'Discharge check'. Other levels
 * ('soon', 'assess') are advice only and are not kept here. An open warning is never replaced by a newer one: the
 * newer sign is added to it (bounded), so the first date stays visible. Returns the open warning, or null.
 */
export function recordWarning(rehab, level, hits = [], { now = Date.now(), where = 'start' } = {}) {
  if (!rehab || !REASK_LEVELS.includes(level)) return null;
  const qs = (hits || []).map(h => (typeof h === 'string' ? h : h?.q)).filter(Boolean).slice(0, 8);
  const cur = rehab.warning;
  if (flagOpen(cur)) {
    if (level === 'emergency' && cur.level !== 'emergency') cur.level = 'emergency'; // the more serious sign leads
    cur.also = [...(cur.also || []), { at: now, level, hits: qs, where }].slice(-10);
    return cur;
  }
  if (cur) rehab.warnings = [...(rehab.warnings || []), cur].slice(-20); // a resolved one stays in the history
  rehab.warning = { at: now, level, hits: qs, where };
  return rehab.warning;
}

/** The open emergency or urgent warning that holds activity back, or null: the running programme's acknowledgement
 *  first, else the person's own warning record (kept when no programme runs, or after a programme ended). */
export function openWarning(S) {
  const a = S?.rehab?.active?.flagAck;
  if (flagOpen(a)) return a;
  return flagOpen(S?.rehab?.warning) ? S.rehab.warning : null;
}

/** Resolve the person's own warning record (rehab.warning). Same routes and rules as resolveFlag. */
export function resolveWarning(rehab, how, opts = {}) {
  const w = rehab?.warning;
  if (!flagOpen(w)) return { ok: false, why: 'none' };
  const r = resolveAck(w, how, opts);
  if (r.ok) (rehab.log ||= []).push({ at: w.resolved.at, kind: 'safety', text: how === 'clinician'
    ? `Warning sign from ${dayOf(w.at)} marked checked by ${String(opts.by).trim()} (clinician mode).`
    : `Safety questions answered again with no warning sign. The warning sign from ${dayOf(w.at)} no longer holds back other activity.` });
  return r;
}
