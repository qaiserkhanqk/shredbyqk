// The rehab start flow (QK phone test, 2026-12-10, items 3, 6 and 7): questions once, then the tests, then the plan.
//  - Start answers are kept per condition and reused: later visits go straight to the tests and the plan. They are
//    asked again, gently, when they are over 6 weeks old, or when the last check-ins showed a flare-up or "worse".
//  - A "yes" to a warning-sign question no longer ends the flow. The person sees the advice (with the emergency number
//    when it is an emergency), and can continue only after saying, in so many words, that they understand. That
//    choice is logged with the time and shown as a small banner on the programme. [J, physio sign-off]
// Pure: no DOM. js/app.js draws the screens.
import { setUrgent, clearUrgent } from './exercise-safety.js';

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
export function resolveFlag(plan, how, { now = Date.now(), level = null, by = null, review = false, protocol = SELF_CLEAR } = {}) {
  const ack = plan?.flagAck;
  if (!flagOpen(ack)) return { ok: false, why: 'none' };
  const r = resolveAck(ack, how, { now, level, by, review, protocol }); if (!r.ok) return r;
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
export function carryFlag(prev, newAck, { now = Date.now(), review = false, protocol = SELF_CLEAR } = {}) {
  if (newAck) return newAck;
  const ack = prev?.flagAck;
  if (!flagOpen(ack)) return null;
  if (dayOf(ack.at) === dayOf(now) || !selfClearOn({ review, protocol })) return ack; // 23 Dec 2026 (Codex P2): unsigned → carried open
  return { ...ack, resolved: { at: now, how: 'safety-recheck', ...(reviewOnly({ review, protocol }) ? { review: true } : {}) } };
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


/* 23 Dec 2026 (Codex regression brief, Phase 2): the review switch is not client authorisation.
 * Reproduced: with the protocol on for review and unsigned, a client's clean re-answer on a later day lifted an urgent
 * warning, although docs/rehab/self-clear-protocol.md itself says "Sign below before the pilot or any real client uses
 * rehab". Now a client's re-answer clears only when the protocol is SIGNED by a named clinician (signed:true and `by`).
 * While it is only on for review (review:true, unsigned), the route works inside internal review alone: the caller
 * passes review:true, which js/app.js sets from the owner preview (a sandbox of made-up people whose data is thrown
 * away). A clearance made that way is marked review:true on the record. SELF_CLEAR itself is unchanged, and nothing
 * here signs it: only QK and the physio do, by editing the line above. Cautious choice made while QK was away; to go
 * back to the 21 Dec behaviour on every phone, sign the protocol (or make selfClearOn return protocol.approved). */
export function selfClearOn({ review = false, protocol = SELF_CLEAR } = {}) {
  if (!protocol?.approved) return false;
  if (protocol.signed === true && String(protocol.by || '').trim()) return true;
  return protocol.review === true && review === true;
}
const reviewOnly = ({ review = false, protocol = SELF_CLEAR } = {}) => selfClearOn({ review, protocol }) && !(protocol.signed === true && String(protocol.by || '').trim());

function resolveAck(ack, how, { now = Date.now(), level = null, by = null, review = false, protocol = SELF_CLEAR } = {}) {
  if (how === 'safety-recheck') {
    if (!selfClearOn({ review, protocol })) return { ok: false, why: 'clinician-needed' };
    if (level) return { ok: false, why: 'still-flagged' };
    if (dayOf(ack.at) === dayOf(now)) return { ok: false, why: 'same-day' };
  } else if (how === 'clinician') {
    if (!String(by || '').trim()) return { ok: false, why: 'no-clinician' };
  } else return { ok: false, why: 'route' };
  // 21 Dec 2026 (QK 4.7 brief B1-5): the name comes from clinician mode on this phone (a PIN the clinician set), not
  // from a register, so the record says it is unverified; the app never shows it as a verified clinician.
  ack.resolved = { at: now, how, ...(by ? { by: String(by).trim() } : {}), ...(how === 'clinician' ? { verified: false } : {}), ...(how === 'safety-recheck' && reviewOnly({ review, protocol }) ? { review: true } : {}) };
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

/**
 * 23 Dec 2026 (Codex regression brief, Phase 2): one re-answer, both records, one result.
 * Reproduced: the recheck resolved the running programme's acknowledgement only and the app said training was back
 * on, while the person's own warning record (rehab.warning) still held activity (js/activity-gate.js). Now the same
 * clean answers are put to both records under the same rules, and `cleared` is true only when no warning is left
 * open. Nothing is deleted: both records keep their dates and gain `resolved`.
 * opts: { now, level, review, protocol }. Returns { ok (anything resolved), cleared, open, why, programme, person }.
 */
export function recheckWarnings(S, opts = {}) {
  const none = { ok: false, why: 'none' }, p = S?.rehab?.active;
  const programme = p ? resolveFlag(p, 'safety-recheck', opts) : none;
  const person = S?.rehab ? resolveWarning(S.rehab, 'safety-recheck', opts) : none;
  const open = !!openWarning(S), ok = programme.ok || person.ok;
  const refused = [programme, person].find(r => !r.ok && r.why !== 'none');
  return { ok, cleared: ok && !open, open, why: open ? (refused?.why || 'open') : ok ? 'safety-recheck' : 'none', programme, person };
}
/** The one short line after a re-answer. gate: js/activity-gate.js decision AFTER the recheck (null when unknown).
 *  It never says activity is back unless the final decision says so. */
export function recheckMessage(r, gate) {
  if (r?.why === 'same-day') return 'Please answer these again on a later day. Until then, training and step challenges stay off.';
  if (r?.why === 'clinician-needed') return 'Thanks. A physio or doctor still needs to check the warning sign before training and step challenges come back.';
  if (r?.why === 'still-flagged') return 'A warning sign is still there, so training and step challenges stay off.';
  if (!r?.ok) return 'Nothing to update.';
  if (r.open || !gate) return 'Thanks. Your answers are saved. A warning sign on your rehab record still needs a physio or doctor to check it, so training and step challenges stay off.';
  if (gate.exercise === false) return `Thanks. No warning sign today. ${gate.text}`;
  return gate.steps === false ? 'Thanks. No warning sign today, so training suggestions are back on. Follow your rehab plan.' : 'Thanks. No warning sign today, so training and step suggestions are back on.';
}

/* ---------- One gate for an urgent rehab warning (25 Dec 2026, Digital Twin brief, requirement 11) ----------
 * An open emergency or urgent warning sign (a hot, red, swollen joint; new bladder or bowel trouble with back pain; any
 * other sign at those levels) is also recorded as the neutral urgent finding 'joint' in js/exercise-safety.js, so the
 * one activity gate closes exercise and step promotion everywhere with its general line. Only the department's short
 * name, the time and the level are kept there: never which sign.
 * Re-derived from the stored records, so it is safe to call at startup and after every change:
 *   - an open warning not yet mirrored → setUrgent once, and the warning record is marked (`gateAt`: the time of the newest report mirrored);
 *   - no open warning → clearUrgent (the only rehab route to that is a physio or doctor marking it checked in
 *     Clinician mode, or the signed self-clearance protocol; saying "I understand" or ending a programme never does).
 * The mark means the member's own "a doctor has cleared me" record (clearByDoctor) lifts the general doctor hold once
 * and is not undone by the next start-up; the rehab warning itself still stays open, and still keeps rehab exercises and
 * training off (js/rehab-stop.js, js/activity-gate.js reason 'warning'), until a clinician marks it checked.
 * Returns 'set' | 'cleared' | null. */
export function syncJointUrgent(S, now = Date.now()) {
  if (!S) return null;
  const w = openWarning(S);
  if (!w) return clearUrgent(S, 'joint', now) ? 'cleared' : null;
  const open = [S.rehab?.active?.flagAck, S.rehab?.warning].filter(x => flagOpen(x));
  const level = open.some(x => x.level === 'emergency') ? 'emergency' : w.level;
  const last = Math.max(...open.flatMap(x => [x.at, ...(x.also || []).map(a => a.at)]).filter(Number.isFinite), 0); // newest report
  const mark = Math.max(...open.map(x => (Number.isFinite(x.gateAt) ? x.gateAt : -1)));
  const cur = S.profile?.exSafety?.urgent?.joint;
  // Raise it when it has never been mirrored, when a newer report arrived since (even after the member's own doctor
  // clearance: that covered the earlier report, not this one), or when a still-open finding must go up to emergency.
  const raise = mark < 0 || last > mark || (cur && cur.level !== level && level === 'emergency');
  for (const x of open) x.gateAt = Math.max(mark, last, 0); // both copies of one report carry the mark
  if (!raise) return null;
  setUrgent(S, 'joint', { now, level });
  return 'set';
}

/** The sheet shown instead of the start questions, the tests or a plan while a warning is open. Words only. */
export function startHeld(S, fmt = at => new Date(at).toLocaleDateString()) {
  const w = openWarning(S); if (!w) return null;
  return { level: w.level, title: w.level === 'emergency' ? 'You reported an urgent warning sign' : 'You reported a warning sign',
    text: `On ${fmt(w.at)} you told us about a warning sign. Our advice: get this checked before you exercise. The app starts no tests, plan or exercises until a physio or doctor has checked it and marked it in Clinician mode on this phone.` };
}
