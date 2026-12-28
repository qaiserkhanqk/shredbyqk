// One plan-change service with a ledger (QK movement brief, 15 Dec 2026, section 2 "Make the plan actually adapt").
// Builds on js/plan-change.js (today-only proposals); this file adds the versioned record the brief asks for:
//
//  • Every proposed change stores: source observation ids, original and proposed values, reason, scope
//    ('session' = this one date only, 'recurring' = a new plan revision), expiry, reviewer, decision, base plan version
//    and a rollback reference.
//  • The original programme is never rewritten: a recurring change creates a new version; old versions stay readable.
//  • Completed work never changes. A session already started is never edited.
//  • Idempotent: the same operation (same opId) delivered twice, or replayed after reconnecting, gives one change.
//  • Stale: a decision made against an older plan version is refused and re-opened.
//  • Withdrawn evidence (e.g. a camera clip later found unreliable) flags the future changes that used it for
//    re-evaluation; history is kept as it was.
//  • Missed workload is never crammed: a move onto a day that already has a session is refused.
//
// Pure: no DOM, storage or clock reads. Tested by tests/plan-ledger.test.mjs (Q06).

export const LEDGER_VERSION = 'plan-ledger-1';
const OPS = ['add', 'remove', 'swap', 'reorder', 'shorten', 'reschedule', 'load', 'reps', 'sets', 'rest', 'frequency', 'retest'];

/** plan: { version, sessions: [{ id, date, minutes, items: [{ id, sets, reps, kg, rest }] }] } */
export const createLedger = (plan, completed = []) => ({ v: LEDGER_VERSION, versions: [structuredClone(plan)], active: plan.version, sessionEdits: {}, proposals: {}, seen: {}, completed: [...completed], log: [] });
export const activePlan = L => L.versions.find(p => p.version === L.active);

/** Record a proposal. change: { opId, op, sessionId, scope, from, to, evidence:[ids], reason, expiresAt, now } */
export function propose(L, ch) {
  if (!OPS.includes(ch.op)) return { ok: false, reason: 'unknown-op', L };
  if (L.seen[ch.opId]) return { ok: true, already: true, L, id: L.seen[ch.opId] };
  const N = structuredClone(L), id = `p:${ch.opId}`;
  N.proposals[id] = { id, op: ch.op, sessionId: ch.sessionId, scope: ch.scope === 'recurring' ? 'recurring' : 'session', from: ch.from ?? null, to: ch.to ?? null,
    evidence: [...(ch.evidence || [])], reason: ch.reason || '', expiresAt: ch.expiresAt ?? null, basePlan: L.active, createdAt: ch.now, decision: null, reviewer: null, rollback: null, recheck: false };
  N.seen[ch.opId] = id;
  return { ok: true, L: N, id };
}

/** accept | keep (keep original) | edit (accept with edited `to`). ctx: { opId, now, by, planVersion, startedSessions:[ids] } */
export function decide(L, id, decision, ctx = {}) {
  if (ctx.opId && L.seen[ctx.opId]) return { ok: true, already: true, L };
  const p = L.proposals[id]; if (!p) return { ok: false, reason: 'missing', L };
  if (p.decision) return { ok: true, already: true, L };
  if (ctx.planVersion !== L.active || p.basePlan !== L.active) return { ok: false, reason: 'stale', reopen: true, L };
  if (p.expiresAt != null && ctx.now > p.expiresAt) return { ok: false, reason: 'expired', L };
  if ((ctx.startedSessions || []).includes(p.sessionId) || L.completed.includes(p.sessionId)) return { ok: false, reason: 'started', L };
  const N = structuredClone(L), q = N.proposals[id];
  if (ctx.opId) N.seen[ctx.opId] = id;
  q.decision = decision; q.reviewer = ctx.by || 'self'; q.decidedAt = ctx.now;
  if (decision === 'keep') { N.log.push({ at: ctx.now, id, decision }); return { ok: true, L: N }; }
  const to = decision === 'edit' ? ctx.to : q.to;
  if (q.scope === 'session') {
    const s = applyOp(sessionOf(activePlan(N), q.sessionId, N.sessionEdits), q.op, to);
    if (!s.ok) return { ok: false, reason: s.reason, L };
    if (q.op === 'reschedule' && activePlan(N).sessions.some(x => x.id !== q.sessionId && effDate(x, N.sessionEdits) === to)) return { ok: false, reason: 'no-cramming', L };
    q.rollback = { kind: 'session', sessionId: q.sessionId, before: N.sessionEdits[q.sessionId] ?? null };
    N.sessionEdits[q.sessionId] = s.session;
  } else {
    const base = activePlan(N), next = structuredClone(base); next.version = Math.max(...N.versions.map(v => v.version)) + 1; next.from = base.version;
    for (const s of next.sessions) if (sameSlot(s.id, q.sessionId) && !N.completed.includes(s.id)) { const r = applyOp(s, q.op, to); if (r.ok) Object.assign(s, r.session); }
    N.versions.push(next); q.rollback = { kind: 'version', to: base.version }; N.active = next.version;
  }
  N.log.push({ at: ctx.now, id, decision, to });
  return { ok: true, L: N };
}

/** Undo an accepted change. Completed work is never touched; a session that has started needs `confirm`. */
export function undo(L, id, { now, opId, startedSessions = [], confirm = false } = {}) {
  if (opId && L.seen[opId]) return { ok: true, already: true, L };
  const p = L.proposals[id]; if (!p?.rollback) return { ok: false, reason: 'nothing-to-undo', L };
  if (L.completed.includes(p.sessionId)) return { ok: false, reason: 'completed', L };
  if (startedSessions.includes(p.sessionId) && !confirm) return { ok: false, reason: 'reconfirm', L };
  const N = structuredClone(L); if (opId) N.seen[opId] = id;
  const q = N.proposals[id];
  if (q.rollback.kind === 'session') { if (q.rollback.before == null) delete N.sessionEdits[q.sessionId]; else N.sessionEdits[q.sessionId] = q.rollback.before; }
  else N.active = q.rollback.to; // the newer version stays in history, just not active
  q.decision = 'undone'; q.rollback = null; N.log.push({ at: now, id, decision: 'undo' });
  return { ok: true, L: N };
}

/** Evidence withdrawn: open changes that used it are flagged for re-evaluation; nothing in history is rewritten. */
export function withdrawEvidence(L, obsId) {
  const N = structuredClone(L); let flagged = 0;
  for (const p of Object.values(N.proposals)) if (p.evidence.includes(obsId) && !N.completed.includes(p.sessionId) && p.decision !== 'keep') { p.recheck = true; flagged++; }
  return { L: N, flagged };
}

/** What each session looks like now (plan version + any this-date-only edit). */
export const effective = L => activePlan(L).sessions.map(s => sessionOf(activePlan(L), s.id, L.sessionEdits));
/** Weekly totals recomputed from the effective sessions: minutes, sets and volume (kg × reps × sets). */
export function weeklyTotals(L) {
  const ss = effective(L);
  return { sessions: ss.filter(s => !s.rest).length, minutes: ss.reduce((a, s) => a + (s.minutes || 0), 0),
    sets: ss.reduce((a, s) => a + (s.items || []).reduce((b, i) => b + (i.sets || 0), 0), 0),
    volume: ss.reduce((a, s) => a + (s.items || []).reduce((b, i) => b + (i.sets || 0) * (i.reps || 0) * (i.kg || 0), 0), 0) };
}

const sameSlot = (a, b) => a.split(':').slice(1).join(':') === b.split(':').slice(1).join(':'); // '2026-12-15:gym-a' ~ '2026-12-22:gym-a'
const sessionOf = (plan, id, edits) => structuredClone(edits[id] || plan.sessions.find(s => s.id === id));
const effDate = (s, edits) => (edits[s.id]?.date ?? s.date);
function applyOp(s, op, to) {
  if (!s) return { ok: false, reason: 'missing-session' };
  const x = structuredClone(s), it = id => x.items.find(i => i.id === id);
  switch (op) {
    case 'add': x.items.push(to); break;
    case 'remove': x.items = x.items.filter(i => i.id !== to); break;
    case 'swap': { const i = it(to.from); if (!i) return { ok: false, reason: 'missing-item' }; Object.assign(i, { id: to.to, ...(to.kg != null ? { kg: to.kg } : {}) }); break; }
    case 'reorder': x.items = to.map(id => it(id)).filter(Boolean); break;
    case 'shorten': x.minutes = to.minutes; x.items = to.items ? x.items.filter(i => to.items.includes(i.id)) : x.items; break;
    case 'reschedule': x.date = to; break;
    case 'load': case 'reps': case 'sets': case 'rest': { const i = it(to.id); if (!i) return { ok: false, reason: 'missing-item' }; i[op === 'load' ? 'kg' : op] = to.value; break; }
    case 'frequency': x.frequency = to; break;
    case 'retest': x.retestDate = to; break;
  }
  return { ok: true, session: x };
}
