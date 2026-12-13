// One decision, travelling safely through the app (QK complete brief, 13 Dec 2026, section 9 "Transaction contract").
// A signal (general sleep, a private Cycle observation, soreness, the person's own request…) never edits the plan by
// itself. It produces a short-lived PROPOSAL for one dated session; the person picks Keep, Adjust, Move or Rest; apply()
// rechecks everything and writes ONE generic, today-only change; undo() restores it without erasing newer work.
// Pure functions: no DOM, storage or clock reads (pass now). Nothing private (dates of a period, symptoms, ratings,
// consent flags, reason codes) is ever placed in a change: the private explanation stays with the caller.

export const RULE_VERSION = 'plan-change-1';
export const TTL_MS = 6 * 3600 * 1000; // an unanswered proposal expires the same part of the day
const PRIORITY = ['urgent', 'restriction', 'lock', 'choice', 'observation', 'association', 'default']; // section 9, point 2

/** Strongest signal first. Several signals never stack: they share one response. */
export function resolve(signals = []) {
  const s = signals.filter(x => x && PRIORITY.includes(x.level));
  s.sort((a, b) => PRIORITY.indexOf(a.level) - PRIORITY.indexOf(b.level));
  return { top: s[0] || null, count: s.length, urgent: s.some(x => x.level === 'urgent') };
}

/**
 * A shorter version of a gym session: optional finishers removed, main movements kept, accessories trimmed, sets
 * reduced once. Target is about 55% of the time (45 → 25 min), never below 15 minutes. One reduction only.
 */
export function shorterGym(session) {
  const items = (session.items || []).filter(it => !it.optional).map(it => ({ ...it, sets: it.main ? Math.max(2, Math.ceil(it.sets * 0.67)) : Math.max(1, it.sets - 1) }));
  const before = (session.items || []).reduce((n, it) => n + it.sets, 0), after = items.reduce((n, it) => n + it.sets, 0);
  const minutes = Math.max(15, Math.round((session.minutes || 0) * (before ? Math.max(0.5, after / before) : 0.55) / 5) * 5);
  return { ...session, minutes: Math.min(minutes, Math.max(15, Math.round(session.minutes * 0.6 / 5) * 5)), items };
}
/** A run made easier: intervals or tempo become an easy run of comfortable length; distance already run is untouched. */
export function easierRun(session) {
  return { ...session, type: 'easy', hard: false, minutes: Math.min(session.minutes || 30, 30), steps: [{ kind: 'easy', minutes: Math.min(session.minutes || 30, 30) }] };
}

/**
 * Build a proposal. session: { id (dated, e.g. '2026-12-13:gym-a'), date, kind 'gym'|'run'|'walk', minutes, items?, type? }.
 * planRev: the accepted plan's revision now. signals: [{ level, source }]. locks: { coach?: 'name' } freeDates: dates
 * (YYYY-MM-DD) the plan allows a move to. Returns null when there is nothing to offer (no signal).
 */
export function propose({ session, planRev, signals = [], locks = {}, freeDates = [], now }) {
  const r = resolve(signals); if (!r.top || !session) return null;
  const base = { id: `${session.id}@${planRev}:${now}`, v: RULE_VERSION, sessionId: session.id, baseRev: planRev, createdAt: now, expiresAt: now + TTL_MS, signalCount: r.count };
  if (r.urgent) return { ...base, safetyStop: true, options: ['rest'], default: 'rest', before: session, after: { rest: null } }; // help first, no training choice
  if (locks.coach) return { ...base, locked: locks.coach, options: ['keep'], default: 'keep', before: session, after: {}, note: `${locks.coach} set this session. Ask them to change it.` };
  const adjust = session.kind === 'gym' ? shorterGym(session) : session.kind === 'run' && (session.hard || /interval|tempo|threshold|sprint/.test(session.type || '')) ? easierRun(session) : session.kind === 'walk' ? { ...session, split: [Math.ceil(session.minutes / 2), Math.floor(session.minutes / 2)] } : null;
  const move = freeDates.filter(d => d > session.date).sort()[0] || null;
  const options = ['keep', ...(adjust ? ['adjust'] : []), ...(move ? ['move'] : []), 'rest'];
  return { ...base, options, default: 'keep', before: session, after: { adjust, move, rest: null } }; // keep is the default
}

/**
 * Apply the chosen option, once. state: { changes: { [sessionId]: change }, applied: { [proposalId]: sessionId } }.
 * ctx: { planRev, owner, proposalOwner, now, started (sets already logged in that session), lastEvent }.
 * Returns { ok, state, change, already } or { ok:false, reason } and the state unchanged.
 */
export function apply(state = {}, proposal, choice, ctx = {}) {
  const st = { changes: { ...(state.changes || {}) }, applied: { ...(state.applied || {}) } };
  if (!proposal) return { ok: false, reason: 'missing', state };
  if (st.applied[proposal.id]) return { ok: true, already: true, state, change: st.changes[st.applied[proposal.id]] };
  if (!proposal.options.includes(choice)) return { ok: false, reason: 'not-offered', state };
  if (ctx.owner !== ctx.proposalOwner) return { ok: false, reason: 'account', state };
  if (ctx.planRev !== proposal.baseRev) return { ok: false, reason: 'stale', state };
  if (ctx.now > proposal.expiresAt) return { ok: false, reason: 'expired', state };
  if (ctx.lastEvent && ctx.lastEvent.at > proposal.createdAt) return { ok: false, reason: 'stale', state }; // a new workout, late import or edited date
  if (ctx.started && choice !== 'keep') return { ok: false, reason: 'started', state }; // never rewrite a session in progress
  if (choice === 'keep') { st.applied[proposal.id] = proposal.sessionId; return { ok: true, state: st, change: null }; }
  const b = proposal.before, a = proposal.after;
  // Generic and today-only: what changes, never why. No reason codes, no private fields.
  const change = { sessionId: b.id, choice, at: ctx.now, todayOnly: true, before: pick(b),
    after: choice === 'adjust' ? pick(a.adjust) : choice === 'move' ? { ...pick(b), date: a.move } : { rest: true } };
  st.changes[b.id] = change; st.applied[proposal.id] = b.id;
  return { ok: true, state: st, change };
}
const pick = s => s ? { date: s.date, kind: s.kind, minutes: s.minutes, ...(s.items ? { items: s.items.map(({ id, sets }) => ({ id, sets })) } : {}), ...(s.type ? { type: s.type } : {}), ...(s.split ? { split: s.split } : {}) } : null;

/** Undo a change. Refused (reconfirm) when sets were logged against the changed version since; completed work stays. */
export function undo(state = {}, sessionId, { loggedSince = 0, confirm = false } = {}) {
  const ch = state.changes?.[sessionId]; if (!ch) return { ok: false, reason: 'none', state };
  if (loggedSince > 0 && !confirm) return { ok: false, reason: 'reconfirm', state };
  const changes = { ...state.changes }; delete changes[sessionId];
  return { ok: true, state: { ...state, changes }, restored: ch.before };
}

/** What a session looks like today after any accepted change (for Home, Training, logger and watch alike). */
export function effective(session, state = {}) {
  const ch = state.changes?.[session.id]; if (!ch) return session;
  if (ch.after.rest) return { ...session, rest: true, items: [], minutes: 0 };
  return { ...session, ...ch.after, items: ch.after.items ? ch.after.items.map(x => ({ ...(session.items || []).find(i => i.id === x.id), ...x })) : session.items };
}
/**
 * Does a change count against the person? Never: an accepted lighter, moved or rest day is not a failed original target
 * (section 9 point 5). Returns the target the day should be judged against.
 */
export const targetFor = (session, state = {}) => effective(session, state);
/** A temporary change never becomes permanent volume: next week's planned session is read from the plan, not from changes. */
export const durable = () => false;
