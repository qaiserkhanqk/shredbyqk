// Injury & Recovery brief §05 D (QK, 25 Dec 2026), care helper: the accountable-service DATA MODEL and its states.
// Pure: no DOM, no storage, no network. Tests: tests/ir-service.test.mjs.
//
// NO PROVIDER IS CONNECTED. Nothing in this file talks to a clinic, a register or a server, and it ships no demo data.
// So the truthful status of every plan today is 'unmonitored', and that is what serviceStatus returns. The states,
// identity fields and isolation rules are here so that a real service can be attached later without a redesign.
//
// Rules this file enforces:
//   - Credentials come only from a verification record made by an operator against a regulator's register. A name the
//     member or clinician typed, and the local clinician-mode PIN, never make anyone "verified".
//   - Legacy clinician-mode entries (plan.clinicians, plan.confirmedBy, notes with `by`) are kept and read as unverified.
//   - Organisation isolation: a case is visible only inside its own organisation.
//   - A coach sees functional limits the member consented to share and nothing else (js/ir-care.js coachView).
//   - No institution badge, no "doctor reviewing" wording, unless a case is accepted by a verified professional.
export const CASE_STATES = Object.freeze(['unassigned', 'offered', 'accepted', 'assessment-due', 'assessed', 'review-due', 'held', 'referred', 'discharged']);
const NEXT = Object.freeze({
  unassigned: ['offered'], offered: ['accepted', 'unassigned'], accepted: ['assessment-due', 'held', 'referred'],
  'assessment-due': ['assessed', 'held', 'referred'], assessed: ['review-due', 'held', 'referred', 'discharged'],
  'review-due': ['assessed', 'held', 'referred', 'discharged'], held: ['assessment-due', 'review-due', 'referred'], referred: ['accepted', 'discharged'], discharged: [],
});
export const ROLES = Object.freeze(['physiotherapist', 'doctor', 'sports-therapist', 'operator', 'coach']);
const CLINICAL = Object.freeze(['physiotherapist', 'doctor', 'sports-therapist']);
const str = s => String(s ?? '').trim();

/**
 * A professional's identity record. `verified` is computed, never stored as a typed-in flag:
 * it needs a licence number, the regulator, the jurisdiction, who checked it (an operator id, not the person
 * themselves), when, and an expiry that has not passed.
 */
export function professional(p = {}) {
  return { id: str(p.id) || null, name: str(p.name) || null, role: ROLES.includes(p.role) ? p.role : null, org: str(p.org) || null,
    licence: { number: str(p.licence?.number) || null, regulator: str(p.licence?.regulator) || null, jurisdiction: str(p.licence?.jurisdiction) || null,
      checkedBy: str(p.licence?.checkedBy) || null, checkedAt: Number.isFinite(p.licence?.checkedAt) ? p.licence.checkedAt : null, expiresAt: Number.isFinite(p.licence?.expiresAt) ? p.licence.expiresAt : null },
    scope: Array.isArray(p.scope) ? p.scope.map(str).filter(Boolean) : [] };
}
export function isVerified(p, { now = Date.now() } = {}) {
  const x = professional(p), l = x.licence;
  return !!(x.id && x.name && CLINICAL.includes(x.role) && x.org && l.number && l.regulator && l.jurisdiction && l.checkedBy && l.checkedBy !== x.id && l.checkedAt != null && l.checkedAt <= now && l.expiresAt != null && l.expiresAt > now);
}
/** Clinician mode on this phone: a PIN and a typed name. Kept, shown, and always unverified. */
export function legacyClinicians(plan = {}) {
  const out = new Map();
  for (const [name, c] of Object.entries(plan.clinicians || {})) out.set(name, { name, role: c?.role ?? null, firstAt: c?.firstAt ?? null, verified: false, source: 'clinician-mode' });
  if (plan.confirmedBy && !out.has(plan.confirmedBy)) out.set(plan.confirmedBy, { name: plan.confirmedBy, role: null, firstAt: null, verified: false, source: 'clinician-mode' });
  for (const n of plan.notes || []) if (n?.by && !out.has(n.by)) out.set(n.by, { name: n.by, role: null, firstAt: n.at ?? null, verified: false, source: 'clinician-mode' });
  return [...out.values()];
}
/** A PIN or a typed name is never a credential, whatever else is passed with it. */
export const pinEstablishesCredentials = () => false;

/* ---------- Cases ---------- */
export function newCase({ id, member, episode, org, now = Date.now() } = {}) {
  if (!str(id) || !str(member) || !str(org)) throw new Error('case needs id, member and org');
  return { id: str(id), member: str(member), episode: str(episode) || null, org: str(org), state: 'unassigned', owner: null, openedAt: now, dueAt: null, log: [{ at: now, from: null, to: 'unassigned', by: null }] };
}
/**
 * Move a case. `by` must be a verified professional of the SAME organisation for every clinical step; an operator may
 * only offer or un-offer. Returns { ok, why }. An illegal step changes nothing.
 */
export function moveCase(c, to, by, { now = Date.now(), dueAt = null, referTo = null } = {}) {
  if (!c || !CASE_STATES.includes(to)) return { ok: false, why: 'unknown-state' };
  const who = professional(by);
  // A refused step changes nothing in the case, and the attempt itself is kept (who, what, why, when).
  const refuse = why => { (c.attempts ||= []).push({ at: now, to, by: who.id || null, role: who.role || null, why }); return { ok: false, why }; };
  if (!NEXT[c.state].includes(to)) return refuse('not-allowed-from-' + c.state);
  if (!who.id || who.org !== c.org) return refuse('other-organisation');
  const operatorStep = (c.state === 'unassigned' && to === 'offered') || (c.state === 'offered' && to === 'unassigned');
  if (!operatorStep && !isVerified(by, { now })) return refuse('not-verified');
  if (operatorStep && who.role !== 'operator' && !isVerified(by, { now })) return refuse('not-verified');
  if (c.owner && !operatorStep && to !== 'accepted' && who.id !== c.owner) return refuse('not-the-owner');
  if (c.state === 'referred' && to === 'accepted' && c.owner && who.id !== c.owner) return refuse('not-the-owner');
  if (to === 'accepted') c.owner = who.id;
  // A referral is a request, not a handover: the referring owner stays responsible until someone else accepts.
  if (to === 'referred') c.referral = { at: now, to: str(referTo) || null, acknowledgedAt: null, declinedAt: null };
  c.log.push({ at: now, from: c.state, to, by: who.id }); c.state = to; c.dueAt = Number.isFinite(dueAt) ? dueAt : null;
  return { ok: true, why: null };
}
/** The receiving side answers a referral. Declined or unanswered: the case stays with its referring owner. */
export function answerReferral(c, answer, { now = Date.now() } = {}) {
  if (!c?.referral || c.state !== 'referred' || !['acknowledged', 'declined'].includes(answer)) return { ok: false, why: 'no-open-referral' };
  if (answer === 'acknowledged') c.referral.acknowledgedAt = now; else c.referral.declinedAt = now;
  c.log.push({ at: now, from: 'referred', to: 'referred', by: null, note: 'referral ' + answer });
  return { ok: true, owner: c.owner, next: answer === 'declined' ? 'reassign-or-escalate' : null };
}
/** An operator takes a case back from an owner whose registration no longer verifies, and offers it again. The
 *  operator cannot do this while the owner is still verified, and never performs a clinical step. */
export function reassign(c, operator, owner, { now = Date.now() } = {}) {
  const op = professional(operator);
  const refuse = why => { (c.attempts ||= []).push({ at: now, to: 'offered', by: op.id || null, role: op.role || null, why }); return { ok: false, why }; };
  if (op.role !== 'operator' || op.org !== c.org) return refuse('not-an-operator-here');
  if (c.state === 'discharged') return refuse('closed');
  if (c.owner && owner && professional(owner).id === c.owner && isVerified(owner, { now })) return refuse('owner-still-verified');
  c.log.push({ at: now, from: c.state, to: 'offered', by: op.id, note: 'owner no longer verified: ' + (c.owner || 'none') });
  c.owner = null; c.state = 'offered'; c.dueAt = null;
  return { ok: true, why: null };
}
/** Organisation isolation: only cases of the viewer's own organisation, and for a coach none at all. */
export function visibleCases(cases = [], viewer = {}) {
  const v = professional(viewer); if (!v.org || v.role === 'coach' || !v.role) return [];
  return cases.filter(c => c.org === v.org);
}

/* ---------- What the member is told ---------- */
/**
 * The one truthful line about who is looking at this plan.
 * No case, or a case nobody verified has accepted → 'unmonitored' (the only value possible today).
 * → { status: 'unmonitored' | 'offered' | 'monitored', badge: null, reviewer: null | { name, role } }
 * badge is always null: this app shows no institution badge.
 */
export function serviceStatus(c = null, owner = null, { now = Date.now() } = {}) {
  if (!c || c.state === 'unassigned' || c.state === 'discharged') return { status: 'unmonitored', badge: null, reviewer: null };
  if (c.state === 'offered') return { status: 'offered', badge: null, reviewer: null };
  if (!owner || professional(owner).id !== c.owner || !isVerified(owner, { now })) return { status: 'unmonitored', badge: null, reviewer: null };
  return { status: 'monitored', badge: null, reviewer: { name: professional(owner).name, role: professional(owner).role } };
}

/* ---------- Operator review queue (never on the member's daily screen) ---------- */
export const OVERDUE_GRACE_H = 0; // [J] a case is overdue the moment its due time passes; the operator sets due times
/**
 * → { rows: [{ id, org, state, owner, dueAt, overdue, incident }], byOwner: { [id]: { open, capacity, over } },
 *     unowned, overdue, incidents }
 * capacity: { [ownerId]: n } set by the operator; with none set, `over` is null (unknown, not "fine").
 */
export function reviewQueue(cases = [], { now = Date.now(), capacity = {}, incidents = [], viewer = null } = {}) {
  const list = viewer ? visibleCases(cases, viewer) : cases;
  const open = list.filter(c => c.state !== 'discharged');
  const rows = open.map(c => ({ id: c.id, org: c.org, state: c.state, owner: c.owner, dueAt: c.dueAt, overdue: Number.isFinite(c.dueAt) && now > c.dueAt + OVERDUE_GRACE_H * 36e5, incident: incidents.some(i => i.case === c.id && !i.closedAt), referralWaiting: c.state === 'referred' && !c.referral?.acknowledgedAt }));
  const byOwner = {};
  for (const r of rows) if (r.owner) { const o = (byOwner[r.owner] ||= { open: 0, capacity: Number.isFinite(capacity[r.owner]) ? capacity[r.owner] : null, over: null }); o.open++; }
  for (const o of Object.values(byOwner)) o.over = o.capacity == null ? null : o.open > o.capacity;
  rows.sort((a, b) => (b.incident - a.incident) || (b.overdue - a.overdue) || ((a.dueAt ?? Infinity) - (b.dueAt ?? Infinity)));
  return { rows, byOwner, unowned: rows.filter(r => !r.owner).length, overdue: rows.filter(r => r.overdue).length, incidents: rows.filter(r => r.incident).length };
}
export function incident({ id, caseId, kind, at = Date.now(), note = '' } = {}) {
  if (!str(id) || !str(kind)) throw new Error('incident needs id and kind');
  return { id: str(id), case: str(caseId) || null, kind: str(kind), at, note: str(note).slice(0, 500), closedAt: null };
}
/**
 * Capture failure rates by device and task, from attempt rows { device, task, ok } (the camera helper's capture log is
 * the intended source; none is read here). A cell with fewer than `min` attempts reports rate null: too few to say.
 */
export function captureFailureRates(attempts = [], { min = 20 } = {}) { // [J] minimum attempts before a rate is shown
  const cells = {};
  for (const a of attempts) { if (!a || !str(a.device) || !str(a.task) || typeof a.ok !== 'boolean') continue; const k = `${a.device}|${a.task}`, c = (cells[k] ||= { device: a.device, task: a.task, n: 0, failed: 0 }); c.n++; if (!a.ok) c.failed++; }
  return Object.values(cells).map(c => ({ ...c, rate: c.n >= min ? c.failed / c.n : null }));
}
