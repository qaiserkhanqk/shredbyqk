// One decision, travelling safely through the app (QK complete brief, 13 Dec 2026, section 9 "Transaction contract").
// A signal (general sleep, a private Cycle observation, soreness, the person's own request…) never edits the plan by
// itself. It produces a short-lived PROPOSAL for one dated session; the person picks Keep, Adjust, Move or Rest; apply()
// rechecks everything and writes ONE generic, today-only change; undo() restores it without erasing newer work.
// Pure functions: no DOM, storage or clock reads (pass now). Nothing private (dates of a period, symptoms, ratings,
// consent flags, reason codes) is ever placed in a change: the private explanation stays with the caller.

export const RULE_VERSION = 'plan-change-1';
const pad = n => String(n).padStart(2, '0');
const ISO = /^\d{4}-\d{2}-\d{2}$/;
/**
 * One calendar day for any date the app has stored: 'YYYY-MM-DD' stays as it is; a legacy display date
 * (Date#toDateString, "Sat Dec 19 2026", which js/app.js todayKey() used for today's session), a full ISO time or a
 * timestamp becomes the phone's own local day. Anything else is null. 19 Dec 2026 (journey brief §1, check 01): a
 * display date was compared as a string with YYYY-MM-DD free dates, so "Move" never found a day ("2026-12-20" sorts
 * before "Sat …"). Dates are now normalised before any comparison.
 */
export function isoDay(x) {
  if (typeof x === 'string' && ISO.test(x)) return x;
  const t = typeof x === 'number' ? x : typeof x === 'string' && x.trim() ? Date.parse(x) : NaN;
  if (!Number.isFinite(t)) return null;
  const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** The day a stored change belongs to: its session's date, else the date at the start of its session id. */
const changeDay = ch => isoDay(ch?.before?.date) || isoDay(String(ch?.sessionId || '').split(':')[0]);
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
  const day = isoDay(session.date);
  const base = { id: `${session.id}@${planRev}:${now}`, v: RULE_VERSION, sessionId: session.id, day, baseRev: planRev, createdAt: now, expiresAt: now + TTL_MS, signalCount: r.count };
  if (r.urgent) return { ...base, safetyStop: true, options: ['rest'], default: 'rest', before: session, after: { rest: null } }; // help first, no training choice
  if (locks.coach) return { ...base, locked: locks.coach, options: ['keep'], default: 'keep', before: session, after: {}, note: `${locks.coach} set this session. Ask them to change it.` };
  const adjust = session.kind === 'gym' ? shorterGym(session) : session.kind === 'run' && (session.hard || /interval|tempo|threshold|sprint/.test(session.type || '')) ? easierRun(session) : session.kind === 'walk' ? { ...session, split: [Math.ceil(session.minutes / 2), Math.floor(session.minutes / 2)] } : null;
  const move = day ? freeDates.map(isoDay).filter(d => d && d > day).sort()[0] || null : null; // never compare mixed formats
  const options = ['keep', ...(adjust ? ['adjust'] : []), ...(move ? ['move'] : []), 'rest'];
  return { ...base, options, default: 'keep', before: session, after: { adjust, move, rest: null } }; // keep is the default
}

/**
 * Apply the chosen option, once. state: { changes: { [sessionId]: change }, applied: { [proposalId]: sessionId } }.
 * ctx: { planRev, owner, proposalOwner, now, day (today, YYYY-MM-DD), started (sets already logged in that session), lastEvent }.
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
  // Past midnight the offer was for yesterday's session: never apply it to a day the person is no longer looking at.
  if (ctx.day && proposal.day && isoDay(ctx.day) !== proposal.day) return { ok: false, reason: 'stale', state };
  if (ctx.lastEvent && ctx.lastEvent.at > proposal.createdAt) return { ok: false, reason: 'stale', state }; // a new workout, late import or edited date
  if (ctx.started && choice !== 'keep') return { ok: false, reason: 'started', state }; // never rewrite a session in progress
  if (choice === 'keep') { st.applied[proposal.id] = proposal.sessionId; return { ok: true, state: st, change: null }; }
  const b = proposal.before, a = proposal.after;
  // Generic and today-only: what changes, never why. No reason codes, no private fields.
  const change = { sessionId: b.id, day: proposal.day ?? isoDay(b.date), choice, at: ctx.now, todayOnly: true, before: pick(b),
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

/**
 * The accepted plan for one calendar day (YYYY-MM-DD), resolved once from what the app already stores, so Home,
 * Training, the activity gate, "Did you train?" and reminders all read the same answer (journey brief §3 "Choose
 * once", 19 Dec 2026). Pure; nothing new is stored.
 *   rest       true when the person chose rest that day: "Rest today" (S.planChange), a rest exception
 *              (S.opps.ex, js/barrier.js "just today"), or a lighter day accepted as full rest (S.dayBrain), unless it
 *              was undone. A session moved AWAY from the day also leaves it a rest day, unless another was moved in.
 *   movedOut   the change that moved this day's session to another day, or null
 *   movedIn    the change that moved a session onto this day, or null
 *   cap        minutes for the day after an accepted shorter version or a "just today" time cap, else null
 *   coachLock  the coach's lock for the day (js/brain-today.js applyCoach), else null: a lock keeps the plan as
 *              written, so "Change today's session" offers Keep only. A safety rule is never a choice here: it keeps
 *              its own clearance (js/activity-gate.js), whatever this says.
 * A rest is the person's own choice and is reversible: Undo removes the change and this answer follows.
 */
export function dayPlan(S = {}, key) {
  const k = isoDay(key), out = { day: k, rest: false, movedOut: null, movedIn: null, cap: null, coachLock: null, source: null };
  if (!k) return out;
  for (const ch of Object.values(S?.planChange?.changes || {})) {
    if (!ch) continue;
    if (ch.choice === 'move' && isoDay(ch.after?.date) === k) out.movedIn = ch;
    if (changeDay(ch) !== k) continue;
    if (ch.choice === 'rest' || ch.after?.rest) { out.rest = true; out.source = 'plan-change'; }
    else if (ch.choice === 'move' && isoDay(ch.after?.date) !== k) out.movedOut = ch;
    else if (ch.choice === 'adjust' && ch.after?.minutes > 0) out.cap = ch.after.minutes;
  }
  const ex = S?.opps?.ex?.[k];
  if (ex?.kind === 'rest') { out.rest = true; out.source ||= 'exception'; }
  if (ex?.kind === 'time' && ex.mins > 0) out.cap = out.cap ? Math.min(out.cap, ex.mins) : ex.mins;
  const dd = S?.dayBrain?.days?.[k];
  if (dd?.set?.intensity === 'rest' && !dd.undone?.intensity) { out.rest = true; out.source ||= 'day-plan'; }
  if (out.movedOut && !out.movedIn) { out.rest = true; out.source ||= 'moved'; }
  out.coachLock = S?.dayBrain?.coach?.locks?.[k] || null;
  return out;
}
