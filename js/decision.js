// One dated decision for today (QK master brief, 23 Dec 2026, section 06 "Make the digital twin the centre").
//
// This file adds NO new engine. The specialists keep their own sums: js/brain-today.js decides the day, js/activity-gate.js
// owns restrictions, js/plan-change.js and js/barrier.js own today-only changes, js/plan-ledger.js owns the versioned
// record. This file joins what they already answered into ONE record that Home, the twin, Talk to Muhammad, Training and the
// coach copy read, so no screen works out its own competing answer when it opens.
//
//   decide(S, facts)      the record: member, day, id, revision, base plan, input revisions, active restrictions,
//                         permitted and blocked actions, one next action, one alternative, one reason, limits.
//   can(d, action)        the check every action runs again at the moment it happens (a direct link, a voice command,
//                         a stale screen and an alternative choice all pass through it).
//   parseMinutes(text)    "I only have 20 minutes today" in English, Roman Urdu and Urdu → 20.
//   timeProposal / applyTime / undoTime / invalidate   the 45 → 20 minute journey as one transaction: preview, accept
//                         once, keep, undo, expiry, another account, a plan edited meanwhile, a hold arriving mid-preview.
//   forHome / forTalk / forTwin / forCoach   permission-filtered views of the same record.
//
// Stored: S.decision = { v, days: { 'YYYY-MM-DD': { hash, rev, id, at } }, pending, applied: { proposalId: at },
//   ledger: { day, L } (js/plan-ledger.js, today's session only), log: [ { at, day, op, from, to, decision } ] }.
// Everything stays on the phone. The coach copy (forCoach) is an allowlist: the day, that the session was made shorter
// by the client and its length. Never a reason, a restriction's cause or a private signal.
// Pure: no DOM, storage or clock reads (pass now). Tests: tests/decision.test.mjs.
import * as BRK from './barrier.js';
import * as OPP from './opportunity.js';
import * as LEDGER from './plan-ledger.js';
import { isoDay, TTL_MS } from './plan-change.js';
import * as COORD from './twin-coord.js';

export const DECISION_VERSION = 2;
// 25 Dec 2026 (Digital Twin brief, section 04). Version 2:
//   • A safety check that did not arrive is never read as permission: with no gate, every exercise, rehab-start, step
//     and plan-change action is blocked with reason 'unchecked'. Help, logging, history and calm stay open.
//   • Starting a rehab session ('start-rehab') and a step or walk challenge ('step-challenge') are their own actions.
//     Opening the rehab page ('rehab') is still care and is never blocked.
//   • The record carries the departments' contributions, the member's personalisation choice and the task list
//     (js/twin-coord.js). They are part of the revision, so the same facts always give the same decision.
export const UNCHECKED_TEXT = 'Today\'s safety check could not be read, so training is not offered yet. Help, logging and your history are open. Close and reopen the app; if this stays, tell your coach.';
// [J] reasons that stop a rehab session from starting: the rehab screen's own pauses and warnings, and a doctor's hold
// (which includes an urgent finding a department recorded, js/exercise-safety.js urgentOpen). A day off, a pause or an
// ill day do not stop a rehab session here; the rehab screen keeps its own checks.
export const REHAB_STOPS = Object.freeze(['unchecked', 'doctor', 'safety-stop', 'medical', 'warning']);
export const MIN_MINUTES = 20; // [J] the same floor "Something changed?" uses (BARRIER.minMinutes in js/barrier.js; tests/decision.test.mjs keeps the two equal). A literal, because barrier.js reaches this file through brain-today.js, so reading BARRIER here at load time fails.
const LOG_KEEP = 60, DAYS_KEEP = 35; // [J] about a month of daily records and two months of changes, on the phone

/** Every action a screen, a link or a voice command may ask for. Exercise actions are the ones a restriction stops. */
export const ACTIONS = Object.freeze({
  'start-workout': 'exercise', 'next-set': 'exercise', 'max-test': 'exercise', 'record-movement': 'exercise',
  'start-rehab': 'rehab', 'step-challenge': 'steps',
  'shorter-today': 'plan', 'move-today': 'plan', 'rest-today': 'care',
  'log-set-done': 'record', 'log-food': 'record', 'check-in': 'record', 'review-history': 'record',
  'calm': 'care', 'rehab': 'care', 'help': 'care', 'talk': 'care',
});
// What is offered instead while exercise is stopped. Information and care only: nothing here prescribes a workout.
const WHILE_RESTRICTED = ['check-in', 'log-food', 'review-history', 'calm', 'help', 'talk'];

const hashOf = x => { const s = JSON.stringify(x); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
export function state(S) {
  const d = (S.decision ||= {});
  d.v = DECISION_VERSION; d.days ||= {}; d.applied ||= {}; d.log ||= [];
  return d;
}

/**
 * Today's one decision.
 * facts: { now, day ('YYYY-MM-DD', the member's own local day), member (account id), planRev (string),
 *   gate (js/activity-gate.js result), brain ({ hold, locked, changes:[{setting,value,undone,private}] } or null),
 *   session ({ id, planned, minutes, fullMinutes, exercises, started, done } or null when no session is planned),
 *   step ({ act, label, why, go } the next action Home already chose, js/todaycard.js),
 *   checkin ({ at, level } or null), missing ([plain words for inputs that are unknown today]),
 *   also ([{ kind: 'run' | 'rehab', title, done }] what else is planned today besides the gym session; 24 Dec 2026:
 *   before this the record knew the gym programme only, so a run day read as "No session planned today") }.
 * The same inputs always give the same id and revision; any changed input gives a new revision. Nothing is written
 * here: remember() stores the revision.
 */
/** What else is planned today, cleaned: only a run or a rehab session, with a title. */
const cleanAlso = xs => (Array.isArray(xs) ? xs : []).filter(a => a && (a.kind === 'run' || a.kind === 'rehab') && String(a.title || '').trim()).map(a => Object.freeze({ kind: a.kind, title: String(a.title).trim().slice(0, 80), done: !!a.done }));
/** "a run (Easy 5 km) and rehab (Knee)": the planned, not yet done, other sessions in plain words. '' when none. */
export const alsoText = d => { const xs = (d?.also || []).filter(a => !a.done).map(a => `${a.kind === 'run' ? 'a run' : 'rehab'} (${a.title})`); return xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0] || ''; };
export function decide(S, facts = {}) {
  const { now, day, member = BRK.accountOf(S), planRev = '0', gate = null, brain = null, session = null, step = null, checkin = null, missing = [] } = facts;
  const also = cleanAlso(facts.also);
  const k = isoDay(day);
  // v2: what the departments handed in (js/twin-coord.js collect: validated, permission-checked, order-independent).
  const permission = facts.permission && Number.isFinite(facts.permission.version) ? facts.permission : { version: 0, on: false, cats: {} };
  const co = COORD.collect(facts.contributions || [], { subject: member, now, permission });
  const unchecked = !gate; // no answer from js/activity-gate.js: never "cleared"
  const restrictions = unchecked ? ['unchecked'] : [...(gate.reasons || [])].filter(r => r !== 'rehab');
  const exerciseOff = unchecked ? true : !gate.exercise;
  const offReason = unchecked ? 'unchecked' : gate.reason, offText = unchecked ? UNCHECKED_TEXT : gate.text;
  const rehabStop = restrictions.find(r => REHAB_STOPS.includes(r)) || null, stepsOff = unchecked ? true : !gate.steps;
  const ex = k ? OPP.exceptionOn(S, k) : null, timeEx = ex?.kind === 'time' ? ex : null;
  const locked = !!brain?.locked;
  const inputs = { plan: String(planRev), gate: unchecked ? 'unchecked' : (gate.reasons || []).join('+') || 'clear', checkin: checkin?.at || 0, level: checkin?.level || null,
    brain: (brain?.changes || []).filter(c => !c.undone).map(c => `${c.setting}=${c.value}`).sort().join(','), lock: locked,
    session: session ? `${session.id}|${session.fullMinutes || session.minutes || 0}|${session.started ? 's' : ''}${session.done ? 'd' : ''}` : 'none', time: timeEx ? `${timeEx.mins}@${timeEx.at || 0}` : '', ...(also.length ? { also: also.map(a => `${a.kind}:${a.title}:${a.done ? 'd' : ''}`).join('|') } : {}),
    ...(permission.version ? { perm: permission.version } : {}), ...(Object.keys(co.vector).length ? { src: co.vector } : {}) };
  const hash = hashOf([member, k, inputs]);
  const prev = S?.decision?.days?.[k], revision = prev ? (prev.hash === hash ? prev.rev : prev.rev + 1) : 1;

  const permitted = [], blocked = [];
  for (const [a, kind] of Object.entries(ACTIONS)) {
    let why = null;
    if (kind === 'exercise' && exerciseOff) why = offReason;
    else if (kind === 'rehab' && rehabStop) why = rehabStop;
    else if (kind === 'steps' && stepsOff) why = offReason || 'rehab';
    else if (a === 'shorter-today' || a === 'move-today') {
      if (exerciseOff) why = offReason; else if (!session?.planned) why = 'no-session'; else if (session.done) why = 'done';
      else if (locked) why = 'coach-lock'; else if (a === 'shorter-today' && session.started) why = 'started';
    } // a second workout in a day stays allowed: a finished session blocks nothing here
    // A department's own restriction on one action (never widened to other actions, never a positive permission).
    if (!why && co.accepted.some(c => c.kind === 'restriction' && c.action === a)) why = 'department';
    if (why) blocked.push({ action: a, reason: why }); else permitted.push(a);
  }
  // Today's tasks: what the departments proposed or are waiting on, merged with what the member already answered.
  const endOfDay = k ? (() => { const [y, m, dd] = k.split('-').map(Number); return new Date(y, m - 1, dd + 1).getTime(); })() : null;
  const fresh = COORD.planTasks(co.accepted, { subject: member, day: k, decisionRev: revision, planRev, permissionVersion: permission.version, endOfDay });
  const tk = COORD.reconcile(S?.decision?.tasks || {}, fresh, { now, day: k, blockedActions: blocked.map(b => b.action) });
  const openTasks = tk.tasks.filter(COORD.isOpen).filter(t => t.state !== 'blocked' && t.state !== 'deferred');

  const minutes = session?.planned ? { planned: session.fullMinutes || session.minutes || null, today: timeEx ? timeEx.mins : (session.minutes || null), changedBy: timeEx ? 'you' : null } : null;
  // One next action. A restriction always decides it; otherwise Home's own step stands (never recomputed here).
  const primary = exerciseOff ? { act: 'restricted', label: 'See why training is off', go: 'train' }
    : step?.act ? { act: step.act, label: step.label || '', go: step.go || null } : { act: 'open', label: 'Open Training', go: 'train' };
  const alternative = exerciseOff ? { act: 'calm', label: 'A calm minute' }
    : session?.planned && !session.done && !session.started && !locked && !timeEx ? { act: 'shorter-today', label: 'Short on time today?' }
      : timeEx ? { act: 'undo-shorter', label: 'Back to the full session' } : null;
  const reason = exerciseOff ? (offText || 'Training is off today.') : timeEx ? `You chose about ${timeEx.mins} minutes for today.` : (step?.why || '');
  const limits = [...missing];
  if (!checkin) limits.push('No check-in today, so how you feel is unknown.');
  const evidence = [
    ...(restrictions.length ? [{ id: `gate:${k}`, label: 'An active restriction', private: true }] : []),
    ...(checkin ? [{ id: `checkin:${checkin.at}`, label: 'Your check-in today', private: true }] : []),
    ...(timeEx ? [{ id: `time:${k}`, label: 'Your time for today', private: false }] : []),
    { id: `plan:${planRev}`, label: 'Your plan', private: false },
  ];
  return Object.freeze({ v: DECISION_VERSION, id: `d:${member}:${k}:${hash}`, member, day: k, revision, hash, basePlan: String(planRev), inputs: Object.freeze(inputs),
    restricted: exerciseOff, restrictions: Object.freeze(restrictions), permitted: Object.freeze(permitted), blocked: Object.freeze(blocked),
    primary: Object.freeze(primary), alternative: alternative && Object.freeze(alternative), reason, limits: Object.freeze(limits), also: Object.freeze(also),
    policy: `decision-${DECISION_VERSION}+coord-${COORD.COORD_VERSION}`, permission: Object.freeze({ version: permission.version, on: !!permission.on }),
    sources: co.vector, departments: co.byDept, refused: co.refused, tasks: Object.freeze(tk.tasks), taskStore: tk.store,
    next: openTasks[0] || null, deferred: Object.freeze(tk.tasks.filter(t => t.state === 'deferred' || t.state === 'blocked')), expiresAt: endOfDay,
    minutes: minutes && Object.freeze(minutes), locked, reviewAt: k ? `${OPP.keyAdd(k, 1)}T00:00` : null, evidence: Object.freeze(evidence), at: now });
}
/** Store the revision of today's decision (what "has anything changed?" is compared with). Returns true when new. */
export function remember(S, d) {
  if (!d?.day) return false;
  const st = state(S), prev = st.days[d.day];
  // v2: today's task states (ids and states only; no private value is kept here). Yesterday's are pruned.
  let tasksChanged = false;
  if (d.taskStore) { const keep = Object.fromEntries(Object.entries(d.taskStore).filter(([, v]) => v.day === d.day)); if (JSON.stringify(keep) !== JSON.stringify(st.tasks || {})) { if (Object.keys(keep).length) st.tasks = keep; else delete st.tasks; tasksChanged = true; } }
  if (prev?.hash === d.hash) return tasksChanged;
  st.days[d.day] = { hash: d.hash, rev: d.revision, id: d.id, at: d.at };
  const cut = OPP.keyAdd(d.day, -DAYS_KEEP);
  for (const k of Object.keys(st.days)) if (k < cut) delete st.days[k];
  return true;
}
/** The check an action runs again at the moment it happens. */
export function can(d, action) {
  // 25 Dec 2026: an own-property check. `in` also answered yes for 'constructor' and 'toString', so a made-up action
  // name could pass the allowlist (found by tests/decision-v2.test.mjs).
  if (!d || typeof action !== 'string' || !Object.prototype.hasOwnProperty.call(ACTIONS, action)) return { ok: false, reason: 'unknown' };
  const b = d.blocked.find(x => x.action === action);
  return b ? { ok: false, reason: b.reason, text: d.restricted ? d.reason : '' } : { ok: true };
}

/**
 * The member answers a task: 'declined' (Not today), 'deferred' (Later) or back to open. Completion is never set
 * here: only the owning department's own record completes a task (js/twin-coord.js transition, 'no-evidence').
 * Checked against the task as it is now: another day's, another member's or an already closed task is refused.
 * Returns { ok, state } or { ok: false, reason }.
 */
export function answerTask(S, d, taskId, to, { now } = {}) {
  const t = d?.tasks?.find(x => x.id === taskId);
  if (!t) return { ok: false, reason: 'unknown' };
  if (t.subject !== d.member || t.day !== d.day) return { ok: false, reason: 'stale' };
  if (!['declined', 'deferred', 'proposed', 'awaiting-input'].includes(to)) return { ok: false, reason: 'not-offered' };
  const r = COORD.transition(t, to, { now, by: 'member' });
  if (!r.ok) return r;
  const st = state(S); const was = (st.tasks ||= {})[t.id]; st.tasks[t.id] = { state: to, at: now, by: 'member', evidence: null, idem: t.idem, dept: t.dept, reason: t.reason, day: t.day, ...(t.own ? { own: true } : {}), ...(was?.past ? { past: was.past } : {}) };
  log(st, { id: `task:${t.id}:${now}`, at: now, day: t.day, op: 'task', from: { state: t.state }, to: { state: to }, decision: to });
  return { ok: true, state: to };
}

/* ---------- "I only have N minutes today" ---------- */
const UR_DIGITS = { '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9, '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9 };
const WORDS = { ten: 10, fifteen: 15, twenty: 20, 'twenty five': 25, thirty: 30, forty: 40, 'forty five': 45, das: 10, pandrah: 15, bees: 20, pachees: 25, tees: 30 };
/**
 * Minutes a person says they have. Reads "I only have 20 minutes today", "20 min", "sirf 20 minute hain",
 * "bees minute", "half an hour", "aadha ghanta", "۲۰ منٹ". Returns a whole number of minutes, or null when the
 * sentence does not give a time (so the screen asks; it never guesses).
 */
export function parseMinutes(text) {
  let t = String(text || '').toLowerCase().replace(/[۰-۹٠-٩]/g, c => UR_DIGITS[c]).replace(/[-‐‑]/g, ' ');
  if (/half an hour|half hour|aadha ghanta|adha ghanta|آدھا گھنٹ|آدھے گھنٹ/.test(t)) return 30;
  const unit = '(?:minutes?|mins?|mints?|minat|mnt|منٹ)';
  let m = t.match(new RegExp(`(\\d{1,3})\\s*${unit}`));
  if (!m) { const w = Object.keys(WORDS).sort((a, b) => b.length - a.length).find(x => new RegExp(`\\b${x}\\s*${unit}`).test(t)); if (w) return WORDS[w]; }
  if (!m) m = t.match(/(?:only have|only got|just have|sirf|bas)\s*(\d{1,3})\b/);
  const n = m ? +m[1] : NaN;
  return Number.isFinite(n) && n >= 1 && n <= 240 ? n : null;
}

/**
 * Preview of a shorter session for today. Nothing is written except the pending proposal (so a restart or a second
 * screen sees the same offer). ctx: { now, day, account, planRev, gate, session, locked }.
 * Returns { ok:true, proposal } or { ok:false, reason, text }: 'restricted' (a hold, an ill day, a doctor's instruction…),
 * 'no-session', 'done', 'started' (use the in-workout "Short on time?"), 'coach-lock', 'fits' (the session already
 * fits), 'too-short' (under the 20-minute floor: rest or move the session instead).
 */
export function timeProposal(S, minutes, ctx = {}) {
  const { now, day, account = BRK.accountOf(S), planRev = '0', gate = null, session = null, locked = false, items = null } = ctx, k = isoDay(day);
  if (!gate) return { ok: false, reason: 'restricted', unchecked: true, text: UNCHECKED_TEXT }; // v2: no safety answer, no offer
  if (!gate.exercise) return { ok: false, reason: 'restricted', text: gate.text };
  if (!session?.planned) { const o = alsoText({ also: cleanAlso(ctx.also) }); return o ? { ok: false, reason: 'no-session', other: true, text: `Today's plan is ${o}, not a gym session. Change its length on its own screen.` } : { ok: false, reason: 'no-session', text: 'There is no session planned today.' }; }
  if (session.done) return { ok: false, reason: 'done', text: 'Today\'s session is already done.' };
  if (session.started) return { ok: false, reason: 'started', text: 'A workout is in progress. Use "Short on time?" inside it.' };
  if (locked) return { ok: false, reason: 'coach-lock', text: 'Your coach set this session. Ask them to change it.' };
  const full = session.fullMinutes || session.minutes || 0, want = Math.round(+minutes);
  if (!Number.isFinite(want) || want <= 0) return { ok: false, reason: 'no-minutes', text: 'How many minutes do you have?' };
  if (want < MIN_MINUTES) return { ok: false, reason: 'too-short', text: `The shortest session is ${MIN_MINUTES} minutes. With less time, rest today or move the session.`, floor: MIN_MINUTES };
  if (full && want >= full) return { ok: false, reason: 'fits', text: `Your session already fits: about ${full} minutes.` };
  // 23 Dec 2026 (Codex regression brief, Phase 3): `sig` is what the session was when the offer was made (see sigOf).
  const proposal = { id: `t:${session.id}@${planRev}:${now}`, kind: 'time', day: k, sessionId: session.id, sig: sigOf(session, items), sigItems: Array.isArray(items), account, baseRev: String(planRev), mark: markOf(S, k), perm: permOf(ctx), createdAt: now,
    expiresAt: Math.min(now + TTL_MS, endOfDay(k)), from: { minutes: full }, to: { minutes: want },
    unchanged: ['Your programme', 'Your other training days', 'Sets you already logged'], affects: [k] };
  // 27 Dec 2026 (six-month Twin brief, section 4): a screen passes its own box (ctx.hold) and a preview then lives only
  // there, so looking at a shorter day, or closing it, leaves every saved record exactly as it was.
  (ctx.hold || state(S)).pending = proposal;
  return { ok: true, proposal };
}
/** What today already carries (a shorter day, a rest day), so an offer made before another change is seen as old. */
const markOf = (S, k) => { const ex = k ? OPP.exceptionOn(S, k) : null; return ex ? `${ex.kind}|${ex.mins || ''}|${ex.at || ''}` : ''; };
const permOf = ctx => (Number.isFinite(ctx.permission?.version) ? ctx.permission.version : null);
const endOfDay = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d + 1).getTime(); };
/* 23 Dec 2026 (Codex regression brief, Phase 3): the identity of the session an offer was made for: its id, its full
 * length, how many exercises, and (when the caller gives them) each exercise and its sets. A session swapped for
 * another under the same plan revision has a different signature even when the id and the length are the same. */
const sigOf = (session, items) => hashOf([session?.id ?? null, session?.fullMinutes || session?.minutes || 0, session?.exercises ?? null, Array.isArray(items) ? items.map(i => [i.id, i.sets]) : null]);

/**
 * Why a pending preview may no longer be used, or null. Called before Accept, on every return to the app, and when a
 * restriction, an account change or a plan edit arrives. A reason drops the preview everywhere at once.
 */
export function invalidate(S, ctx = {}) {
  const st = ctx.hold || state(S), p = st.pending; if (!p) return null;
  const { now, day, account = BRK.accountOf(S), planRev = '0', gate = null, session = null } = ctx;
  // 23 Dec 2026 (Codex regression brief, Phase 3). Reproduced with tools/decision-matrix: an offer was still accepted
  // after the coach locked the session, after the session went away, stopped being planned or was swapped for another
  // under the same plan revision. Added reasons, checked only when the caller says what today's session is now
  // (a `session` key in ctx; js/decision-ui.js always sends it):
  //   'no-session'  nothing is planned today any more (removed, moved to another day, or no longer planned)
  //   'replaced'    a different session stands in its place (other id, or same id with other content)
  //   'coach-lock'  the coach set today's session after the preview (ctx.locked)
  const told = Object.prototype.hasOwnProperty.call(ctx, 'session');
  const swapped = () => !!session && ((p.sessionId && session.id !== p.sessionId) || (p.sig && (!p.sigItems || Array.isArray(ctx.items)) && sigOf(session, p.sigItems ? ctx.items : null) !== p.sig));
  const why = !gate || !gate.exercise ? 'restricted' : p.account !== account ? 'account' : String(planRev) !== p.baseRev || (p.mark !== undefined && p.mark !== markOf(S, p.day)) || (p.perm != null && permOf(ctx) != null && p.perm !== permOf(ctx)) ? 'stale'
    : now > p.expiresAt || (day && isoDay(day) !== p.day) ? 'expired'
      : told && !session?.planned ? 'no-session' : told && swapped() ? 'replaced'
        : session?.started ? 'started' : session?.done ? 'done' : ctx.locked ? 'coach-lock' : null;
  if (why) st.pending = null;
  return why;
}

/**
 * Accept a preview, once. Everything is checked again at this moment, restrictions first. The write uses the stores
 * the workout already reads (js/barrier.js applyToday: one dated exception and today's time cap), and the versioned
 * record goes to js/plan-ledger.js. A second tap, a replay after reconnecting or a restart gives the same one change.
 * choice: 'accept' | 'keep'. Returns { ok, already?, change } or { ok:false, reason } with nothing changed.
 */
export function applyTime(S, shownOffer, choice, ctx = {}) {
  const { now, items = [] } = ctx;
  if (!shownOffer) return { ok: false, reason: 'missing' };
  // 27 Dec 2026: closing a preview held by a screen touches no saved record at all.
  if (choice === 'keep' && ctx.hold) { if (ctx.hold.pending?.id === shownOffer.id) ctx.hold.pending = null; return { ok: true, change: null }; }
  const st = state(S), box = ctx.hold || st; let proposal = shownOffer;
  if (st.applied[proposal.id]) return { ok: true, already: true, change: st.log.find(x => x.id === proposal.id) || null };
  // 23 Dec 2026 (Codex regression brief, Phase 3). Was: `st.pending = proposal`, which made whatever offer a screen
  // still held the live one again, so an older tab could accept an offer a newer preview had replaced (and the newer
  // one was lost). Now only the stored, live offer can be accepted. A different live offer is left exactly as it is.
  if (box.pending?.id !== proposal.id) return { ok: false, reason: box.pending ? 'superseded' : 'closed' };
  // 27 Dec 2026: the same ID with different content is not the offer that was shown. It is refused, and only the kept
  // copy is ever used from here on, never the one the caller handed in.
  if (JSON.stringify(box.pending) !== JSON.stringify(proposal)) return { ok: false, reason: 'changed' };
  proposal = box.pending;
  if (!Object.prototype.hasOwnProperty.call(ctx, 'session')) return { ok: false, reason: 'no-session' }; // accepting needs today's session, stated
  const why = invalidate(S, ctx);
  if (why) return { ok: false, reason: why, text: why === 'restricted' ? (ctx.gate ? ctx.gate.text || '' : UNCHECKED_TEXT) : '' };
  if (choice === 'keep') { st.applied[proposal.id] = now; box.pending = null; log(st, { id: proposal.id, at: now, day: proposal.day, op: 'shorten', from: proposal.from, to: proposal.to, decision: 'keep' }); return { ok: true, change: null }; }
  if (choice !== 'accept') return { ok: false, reason: 'not-offered' };
  const line = `Today: about ${proposal.to.minutes} minutes. Main lifts stay; extras go first. Your usual plan stays as it is.`;
  const r = BRK.applyToday(S, { kind: 'exception', ex: { kind: 'time', mins: proposal.to.minutes, prescribed: proposal.from.minutes }, line }, now);
  if (!r.ok) return { ok: false, reason: r.reason || 'invalid' };
  // The versioned record: today's session as one plan version, the change as one accepted proposal with a rollback.
  let L = LEDGER.createLedger({ version: 1, sessions: [{ id: proposal.sessionId, date: proposal.day, minutes: proposal.from.minutes, items: items.map(i => ({ id: i.id, sets: i.sets })) }] });
  const pr = LEDGER.propose(L, { opId: proposal.id, op: 'shorten', sessionId: proposal.sessionId, scope: 'session', from: proposal.from, to: { minutes: proposal.to.minutes }, evidence: [`time:${proposal.day}`], reason: 'client-time', expiresAt: proposal.expiresAt, now: proposal.createdAt });
  const dr = LEDGER.decide(pr.L, pr.id, 'accept', { opId: `${proposal.id}:accept`, now, by: 'self', planVersion: 1, startedSessions: [] });
  L = dr.ok ? dr.L : pr.L;
  st.ledger = { day: proposal.day, proposalId: pr.id, L };
  st.applied[proposal.id] = now; box.pending = null;
  const change = { id: proposal.id, at: now, day: proposal.day, op: 'shorten', from: proposal.from, to: proposal.to, decision: 'accept' };
  log(st, change);
  for (const k of Object.keys(st.applied)) if (now - st.applied[k] > 14 * 864e5) delete st.applied[k];
  return { ok: true, change };
}
function log(st, row) { st.log.push(row); if (st.log.length > LOG_KEEP) st.log.splice(0, st.log.length - LOG_KEEP); }

/**
 * Take today's shorter session back. Work already finished is never rewritten: after the session is done there is
 * nothing left to restore (reason 'completed'). With sets logged since, the caller confirms first ('reconfirm').
 * Undo only ever removes the client's own time choice. It never removes a restriction.
 */
export function undoTime(S, ctx = {}) {
  const st = state(S), { now, day, session = null, confirm = false, loggedSince = 0 } = ctx, k = isoDay(day);
  const ex = OPP.exceptionOn(S, k);
  if (ex?.kind !== 'time') return { ok: false, reason: 'none' };
  if (session?.done) return { ok: false, reason: 'completed' };
  if (loggedSince > 0 && !confirm) return { ok: false, reason: 'reconfirm' };
  const r = BRK.undoToday(S, now);
  if (!r.ok) return { ok: false, reason: r.reason };
  if (st.ledger?.day === k) { const u = LEDGER.undo(st.ledger.L, st.ledger.proposalId, { now, opId: `${st.ledger.proposalId}:undo`, startedSessions: loggedSince > 0 ? [Object.keys(st.ledger.L.sessionEdits)[0]] : [], confirm: true }); if (u.ok) st.ledger.L = u.L; }
  log(st, { id: `undo:${k}:${now}`, at: now, day: k, op: 'shorten', from: { minutes: ex.mins }, to: { minutes: ex.prescribed || null }, decision: 'undo' });
  return { ok: true, restored: ex.prescribed || null };
}

/* ---------- Views: the same record, filtered for who is looking ---------- */
/** Home: one line under the next action, and whether Undo is offered. */
export function forHome(d) {
  if (!d) return null;
  const m = d.minutes;
  return { restricted: d.restricted, line: d.restricted ? '' : m?.changedBy ? `Today: about ${m.today} min, your choice${m.planned ? ` (planned ${m.planned})` : ''}.` : '', undo: !!m?.changedBy && !d.restricted, alternative: d.alternative };
}
/** Talk to Muhammad: the three questions a client can ask, answered from the record (never recomputed, never a model). */
export function forTalk(d) {
  if (!d) return null;
  const o = alsoText(d);
  const what = d.restricted ? 'Training is off today.' : o && !d.minutes ? `Today's plan is ${o}.` : `${d.primary.label || 'Open Training.'}${o ? ` Also planned today: ${o}.` : ''}`;
  const change = d.restricted ? 'Not today. This stays until it is cleared. Your history and your plan are kept.'
    : d.permitted.includes('shorter-today') ? 'Yes. You can make it shorter, move it or rest today. Your programme and your logged sets stay.'
      : d.minutes?.changedBy ? 'You already made today shorter. You can undo that.' : d.locked ? 'Your coach set today\'s session. Ask them to change it.' : 'Your programme and your logged sets stay whatever you choose.';
  return { what, why: d.reason || 'It is the next session in your plan.', change, limits: [...d.limits] };
}
/** The twin page: today's plan as one dated fact beside the records, with its limits. */
export function forTwin(d) {
  if (!d) return null;
  return { day: d.day, revision: d.revision, line: d.restricted ? 'Training is off today.' : d.minutes ? `Planned today: about ${d.minutes.today} min${d.minutes.changedBy ? ' (you made it shorter)' : ''}${alsoText(d) ? `, and ${alsoText(d)}` : ''}.` : alsoText(d) ? `Planned today: ${alsoText(d)}.` : 'No session planned today.', limits: [...d.limits] };
}
/**
 * What an authorised coach may see of today's decision: an allowlist. The day, that the client made the session
 * shorter and the two lengths. Never why, never which restriction, never a private signal. (The lighter-session and
 * hold lines a coach already gets come from js/brain-today.js forSync, unchanged.)
 */
/**
 * The Twin's "Why today?" for the member's own private screen: the departments that contributed, with dates and
 * honest states, the tasks by department, what is waiting, and what would change the answer. No score.
 */
export function forWhy(d) {
  if (!d) return null;
  const deps = Object.values(d.departments || {}).map(x => ({ dept: x.dept, name: x.name, line: x.line, facts: [...x.facts], missing: [...x.missing], waiting: [...x.waiting], offered: [...x.offered], updatedAt: x.updatedAt, states: [...x.states], withheld: x.withheld }));
  const changes = [];
  if (d.restricted) changes.push('When the restriction is cleared, training is offered again.');
  if (!d.restricted && d.limits.length) changes.push('A check-in today would let the plan fit how you feel.');
  if (d.minutes && !d.minutes.changedBy && d.permitted.includes('shorter-today')) changes.push('Telling the app how many minutes you have changes today\'s session only.');
  return { day: d.day, revision: d.revision, restricted: d.restricted, reason: d.reason, next: d.primary, alternative: d.alternative, limits: [...d.limits],
    departments: deps, tasks: d.tasks.map(t => ({ id: t.id, dept: t.dept, reason: t.reason, state: t.state, minutes: t.minutes })), changes, reviewAt: d.reviewAt, personalised: !!d.permission?.on };
}
/**
 * For rewards, the leaderboard, challenges, notifications and any shared display: whether activity may be promoted
 * today, and nothing else. Never a reason, a department or a private signal. No gate answer means "do not promote".
 */
export function forShared(d) {
  if (!d) return { promote: false, steps: false };
  return { promote: !d.restricted && d.permitted.includes('start-workout'), steps: d.permitted.includes('step-challenge') };
}
export function forCoach(S, day) {
  const k = isoDay(day), ex = k ? OPP.exceptionOn(S, k) : null;
  if (ex?.kind !== 'time') return null;
  return { day: k, change: 'shorter', minutes: ex.mins, planned: ex.prescribed || null, by: 'client' };
}
