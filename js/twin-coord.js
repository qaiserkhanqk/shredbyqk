// The Twin as coordinator: the three data contracts and the bounded task dispatcher (Digital Twin brief, 25 Dec 2026,
// section 03). Pure: no DOM, storage or clock reads (pass `now`). Tests: tests/twin-coord.test.mjs.
//
// This is NOT a second decision engine. js/decision.js still makes today's one decision and js/activity-gate.js still
// owns every restriction on activity. This file only defines what a department may hand to that decision, what a task
// is, and how a task is sent back to the department that owns it:
//
//   contribution(c, ctx)   validate one department contribution at the boundary (A). A bad one is refused with a reason.
//   collect(list, ctx)     all contributions for one member and day: accepted, refused, the source-revision vector and
//                          one status line per department. Order of arrival never changes the result.
//   task / transition      a task and its only valid moves (C). A tap, a page view or a reminder is not completion.
//   planTasks / reconcile  today's task list from the accepted contributions, merged with what is already stored.
//   rank(tasks)            one deterministic order: need, time, burden, department, id. No health score, no weights.
//   makeDispatcher(reg)    send a task to its owning department: registered operations only, validated arguments,
//                          bounded retries, a timeout, no duplicates, no loops, and a late answer for another member or
//                          revision is dropped. Generated text can never be an operation.
//
// What is deliberately absent: no medical rule, no threshold, no score. A department says "restricted", "missing" or
// "proposed"; it never sends its raw private records here. Missing is never zero, normal, healthy or consent.

export const COORD_VERSION = 1;

/** Every department the Twin knows. A department that does not exist in this build simply sends nothing. */
export const DEPARTMENTS = Object.freeze([
  'safety', 'training', 'running', 'rehab', 'sleep', 'checkin', 'food', 'hydration', 'supplements', 'mind', 'cycle',
  'bloods', 'longevity', 'genes', 'skin', 'senses', 'body', 'coach', 'schedule', 'profile',
]);
// Plain names for screens. [J] wording only.
export const DEPT_NAME = Object.freeze({
  safety: 'Safety', training: 'Training', running: 'Running', rehab: 'Rehab', sleep: 'Sleep', checkin: 'Check-in',
  food: 'Food', hydration: 'Water', supplements: 'Supplements', mind: 'Mind', cycle: 'Cycle', bloods: 'Blood results',
  longevity: 'Longevity', genes: 'Genes', skin: 'Skin and hair', senses: 'Eyes and ears', body: 'Movement checks',
  coach: 'Coach', schedule: 'Your time', profile: 'Profile',
});
export const KINDS = Object.freeze(['observation', 'missing', 'restriction', 'proposal', 'check']);
/** What a department may answer instead of a value. None of these means "fine". */
export const STATUS = Object.freeze(['ok', 'unavailable', 'withheld', 'conflicting', 'stale', 'unsupported', 'pending', 'not-applicable']);
/** Why the decision may use a contribution. 'safety' is only ever a restriction with no private detail. */
export const PURPOSES = Object.freeze(['safety', 'today-plan', 'explain', 'history']);

const isStr = v => typeof v === 'string' && v.trim().length > 0;
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const hashOf = x => { const s = JSON.stringify(x); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

/**
 * A. One department contribution, validated. Returns { ok: true, c } (frozen) or { ok: false, why }.
 * c: { dept, subject, id, kind, rev, at (observed, ms), sampleAt?, tz?, status?, value?, unit?, originalUnit?, method?,
 *      quality? ('measured' | 'reported' | 'estimated' | 'unknown'), expiresAt?, purposes: [..], evidence? (a local
 *      reference, never the record), rule? (rule version), action? (for restriction / proposal: an action name),
 *      label (short plain words a member may read), privateLabel? (words only the member's own private screen shows),
 *      task? ({ op, args, expect, minutes, need }) for a proposal or a check }
 * ctx: { subject, now }.
 */
export function contribution(c, { subject, now } = {}) {
  if (!c || typeof c !== 'object') return { ok: false, why: 'not-an-object' };
  if (!DEPARTMENTS.includes(c.dept)) return { ok: false, why: 'unknown-department' };
  if (!KINDS.includes(c.kind)) return { ok: false, why: 'unknown-kind' };
  if (!isStr(c.id)) return { ok: false, why: 'no-id' };
  if (!isStr(c.subject) || c.subject !== subject) return { ok: false, why: 'other-subject' };
  if (!Number.isFinite(c.at)) return { ok: false, why: 'no-time' };
  if (Number.isFinite(now) && c.at > now + 5 * 60e3) return { ok: false, why: 'future' }; // [J] five minutes of clock drift
  if (Number.isFinite(c.expiresAt) && Number.isFinite(now) && c.expiresAt <= now) return { ok: false, why: 'expired' };
  const status = c.status == null ? 'ok' : c.status;
  if (!STATUS.includes(status)) return { ok: false, why: 'unknown-status' };
  const purposes = (Array.isArray(c.purposes) ? c.purposes : []).filter(p => PURPOSES.includes(p));
  if (!purposes.length) return { ok: false, why: 'no-purpose' };
  if (purposes.includes('safety') && c.kind !== 'restriction') return { ok: false, why: 'safety-is-restriction-only' };
  if ((c.kind === 'restriction' || c.kind === 'proposal') && !isStr(c.action)) return { ok: false, why: 'no-action' };
  if (c.kind === 'observation' && status === 'ok' && c.value === undefined) return { ok: false, why: 'no-value' };
  if (c.value !== undefined && c.value !== null && typeof c.value === 'number' && !Number.isFinite(c.value)) return { ok: false, why: 'bad-value' };
  if (!isStr(c.label)) return { ok: false, why: 'no-label' };
  let t = null;
  if (c.task != null) {
    if (c.kind !== 'proposal' && c.kind !== 'check') return { ok: false, why: 'task-on-wrong-kind' };
    if (!isStr(c.task.op)) return { ok: false, why: 'task-no-op' };
    t = Object.freeze({ op: clip(c.task.op, 40), args: Object.freeze({ ...(c.task.args || {}) }), expect: clip(c.task.expect, 120),
      minutes: Number.isFinite(c.task.minutes) ? Math.max(0, Math.round(c.task.minutes)) : null,
      need: ['follow-up', 'timed', 'benefit'].includes(c.task.need) ? c.task.need : 'benefit',
      // The owning department's own proof that the thing was really done (a saved workout id, a saved answer). Only the
      // department can supply it; the screen cannot.
      done: isStr(c.task.done) ? clip(c.task.done, 120) : null });
  }
  return { ok: true, c: Object.freeze({
    dept: c.dept, subject: c.subject, id: clip(c.id, 120), kind: c.kind, rev: clip(c.rev ?? '0', 40), at: c.at,
    sampleAt: Number.isFinite(c.sampleAt) ? c.sampleAt : null, tz: isStr(c.tz) ? c.tz : null, status,
    value: c.value === undefined ? null : c.value, unit: isStr(c.unit) ? c.unit : null, originalUnit: isStr(c.originalUnit) ? c.originalUnit : null,
    method: isStr(c.method) ? clip(c.method, 60) : null, quality: ['measured', 'reported', 'estimated', 'unknown'].includes(c.quality) ? c.quality : 'unknown',
    expiresAt: Number.isFinite(c.expiresAt) ? c.expiresAt : null, purposes: Object.freeze(purposes),
    evidence: isStr(c.evidence) ? clip(c.evidence, 120) : null, rule: isStr(c.rule) ? clip(c.rule, 40) : null,
    // own: the department's own basic fact (no joined-up permission was used). atKnown false: nobody recorded the time.
    own: c.own === true, atKnown: c.atKnown !== false,
    action: isStr(c.action) ? clip(c.action, 40) : null, label: clip(c.label, 160), privateLabel: isStr(c.privateLabel) ? clip(c.privateLabel, 200) : null, task: t,
  }) };
}

/**
 * All contributions for one member and day. permission: { version, on, cats: { dept: true } } (js/twin-consent.js).
 *   • A restriction is always kept: it only ever closes an action, and its label carries no private detail.
 *   • An observation, a missing input, a proposal or a check from a department the member has not allowed for joined-up
 *     planning is refused ('no-permission') unless it is that department's own basic fact for today's plan
 *     (c.own === true: Training saying a session is planned needs no cross-department permission).
 * The result does not depend on the order of `list`.
 *
 * 26 Dec 2026 (launch audit T21): two entries with the same department and id. Whole-number revisions are compared as
 * numbers (10 is newer than 2) and the newer one stands ('superseded'). The same content twice is one entry
 * ('duplicate'). When neither can be shown to be newer (equal, or revisions with no order), every restriction among
 * them stays and nothing else does: a stop is never dropped because of a tie ('conflict').
 */
// 26 Dec 2026 (Mind and Twin brief, item 1): "No action needed." only means a department sent no task, but beside a mood
// rating it reads as a judgement on how someone is, on a day the care card may be up. Mind therefore says what was
// recorded and nothing more, the same words for every rating. No "support is due" flag is ever passed in here.
const NO_ALL_CLEAR = Object.freeze({ mind: 'Mood check-in recorded.' });
const NUM = /^\d{1,15}$/;
const sameWords = (a, b) => ['kind', 'rev', 'status', 'value', 'action', 'label'].every(k => a[k] === b[k]);
/** -1, 0 or 1 when the two revisions have an order; null when they have none. */
export const revOrder = (a, b) => (a === b ? 0 : NUM.test(a) && NUM.test(b) ? Math.sign(+a - +b) : null);
function settle(group, refused) {
  const drop = (c, why) => refused.push({ id: c.id, dept: c.dept, why }), kept = [];
  for (const c of group) kept.some(k => sameWords(k, c)) ? drop(c, 'duplicate') : kept.push(c);
  const live = kept.filter(c => !kept.some(o => revOrder(c.rev, o.rev) === -1)); for (const c of kept) if (!live.includes(c)) drop(c, 'superseded');
  if (live.length < 2) return live;
  const stops = live.filter(c => c.kind === 'restriction'), stay = stops.length ? stops : [[...live].sort((a, b) => b.at - a.at || hashOf(a).localeCompare(hashOf(b)))[0]];
  for (const c of live) if (!stay.includes(c)) drop(c, 'conflict');
  return stay;
}
export function collect(list, { subject, now, permission = null } = {}) {
  const accepted = [], refused = [], groups = new Map();
  const src = [...(Array.isArray(list) ? list : [])].sort((a, b) => String(a?.dept).localeCompare(String(b?.dept)) || String(a?.id).localeCompare(String(b?.id)) || String(a?.rev).localeCompare(String(b?.rev)) || hashOf(a ?? null).localeCompare(hashOf(b ?? null)));
  for (const raw of src) {
    const r = contribution(raw, { subject, now });
    if (!r.ok) { refused.push({ id: raw?.id ?? null, dept: raw?.dept ?? null, why: r.why }); continue; }
    const c = r.c, key = `${c.dept}|${c.id}`;
    const allowed = c.kind === 'restriction' || raw.own === true || (permission?.on === true && permission.cats?.[c.dept] === true);
    if (!allowed) { refused.push({ id: c.id, dept: c.dept, why: 'no-permission' }); continue; }
    groups.set(key, [...(groups.get(key) || []), c]);
  }
  for (const g of groups.values()) accepted.push(...settle(g, refused));
  const vector = {}; for (const c of accepted) vector[c.dept] = hashOf([vector[c.dept] || '', c.id, c.rev, c.status, c.kind, c.action]);
  const byDept = {};
  for (const d of DEPARTMENTS) {
    const mine = accepted.filter(c => c.dept === d), held = refused.some(x => x.dept === d && x.why === 'no-permission');
    if (!mine.length && !held) continue;
    const newest = mine.reduce((m, c) => (c.atKnown ? Math.max(m, c.at) : m), 0);
    byDept[d] = Object.freeze({
      dept: d, name: DEPT_NAME[d], withheld: held && !mine.length, updatedAt: newest || null,
      restricted: mine.some(c => c.kind === 'restriction'), missing: mine.filter(c => c.kind === 'missing').map(c => c.label),
      waiting: mine.filter(c => c.kind === 'check').map(c => c.label), offered: mine.filter(c => c.kind === 'proposal').map(c => c.label),
      facts: mine.filter(c => c.kind === 'observation' && c.status === 'ok').map(c => c.label),
      states: [...new Set(mine.filter(c => c.status !== 'ok').map(c => c.status))],
      // "no action needed" and "no recent information" are different answers.
      line: held && !mine.length ? 'Not used: you have not allowed this for joined-up planning.'
        : mine.some(c => c.kind === 'restriction') ? 'Has a restriction open.'
          : mine.some(c => c.kind === 'check') ? 'Waiting for your answer.'
            : mine.some(c => c.kind === 'proposal') ? 'Has something for today.'
              : mine.every(c => c.status !== 'ok' || c.kind === 'missing') ? 'No recent information.' : NO_ALL_CLEAR[d] || 'No action needed.',
    });
  }
  return Object.freeze({ accepted: Object.freeze(accepted), refused: Object.freeze(refused), vector: Object.freeze(vector), byDept: Object.freeze(byDept) });
}

/* ---------- C. Tasks ---------- */
export const TASK_STATES = Object.freeze(['proposed', 'awaiting-input', 'accepted', 'active', 'completed', 'declined', 'deferred', 'blocked', 'cancelled', 'expired', 'superseded']);
const END = ['completed', 'declined', 'cancelled', 'expired', 'superseded'];
/** The only moves a task can make. Nothing leaves an end state. */
export const MOVES = Object.freeze({
  proposed: ['accepted', 'declined', 'deferred', 'blocked', 'cancelled', 'expired', 'superseded'],
  'awaiting-input': ['accepted', 'declined', 'deferred', 'blocked', 'cancelled', 'expired', 'superseded'],
  accepted: ['active', 'completed', 'blocked', 'cancelled', 'expired', 'superseded'],
  active: ['completed', 'blocked', 'cancelled', 'expired', 'superseded'],
  deferred: ['proposed', 'awaiting-input', 'cancelled', 'expired', 'superseded'],
  blocked: ['proposed', 'awaiting-input', 'cancelled', 'expired', 'superseded'],
  // A member may put back something they declined the same day (a correction path). Nothing else re-opens.
  completed: [], declined: ['proposed', 'awaiting-input'], cancelled: [], expired: [], superseded: [],
});
export const isOpen = t => !!t && !END.includes(t.state);

/** Build today's tasks from accepted contributions. Deterministic ids: the same contribution gives the same task. */
export function planTasks(accepted, { subject, day, decisionRev = 0, planRev = '0', permissionVersion = 0, endOfDay = null } = {}) {
  const out = [];
  for (const c of accepted || []) {
    if ((c.kind !== 'proposal' && c.kind !== 'check') || !c.task) continue;
    const id = `task:${subject}:${day}:${c.dept}:${c.id}`;
    out.push(Object.freeze({
      id, dept: c.dept, own: c.own === true, subject, day, purpose: c.purposes[0], reason: c.label, need: c.task.need, minutes: c.task.minutes,
      op: c.task.op, args: c.task.args, expect: c.task.expect, action: c.action || null,
      state: c.task.done ? 'completed' : c.kind === 'check' ? 'awaiting-input' : 'proposed', evidence: c.task.done || null,
      expiresAt: c.expiresAt ?? endOfDay, decisionRev, planRev: String(planRev), permissionVersion,
      idem: `${id}@${c.rev}`,
    }));
  }
  return out;
}
/**
 * Move a task. ctx: { now, by ('member' | 'department' | 'system'), evidence? }.
 * 'completed' needs evidence from the owning department (a logged set, a saved meal, a saved answer): a tap alone, a
 * page view or a reminder is refused with 'no-evidence'. Returns { ok, task } or { ok: false, reason }.
 */
export function transition(t, to, { now, by = 'member', evidence = null } = {}) {
  if (!t || !TASK_STATES.includes(to)) return { ok: false, reason: 'unknown' };
  if (!(MOVES[t.state] || []).includes(to)) return { ok: false, reason: t.state === to ? 'already' : 'not-allowed' };
  if (to === 'completed' && !(isStr(evidence) && by === 'department')) return { ok: false, reason: 'no-evidence' };
  if (Number.isFinite(t.expiresAt) && Number.isFinite(now) && now >= t.expiresAt && !['expired', 'superseded', 'cancelled'].includes(to)) return { ok: false, reason: 'expired' };
  return { ok: true, task: Object.freeze({ ...t, state: to, at: now, by, evidence: to === 'completed' ? clip(evidence, 120) : t.evidence }) };
}
/**
 * Merge today's fresh task list with what is stored (stored: { id: { state, at, by, evidence, idem } }).
 *   • A stored state is kept (a declined task stays declined; it does not come back the same day).
 *   • 'completed' is asked again every time: it stands only while the owning department still supplies its proof. When
 *     the proof is gone (a workout corrected or removed) the task is open again, and what was true before is kept in
 *     `past` as history (26 Dec 2026, launch audit T17; before this the old proof kept it "Done").
 *   • A stored open task that is no longer proposed (its facts changed) becomes 'superseded'.
 *   • A task past its expiry, or from an earlier day, becomes 'expired'. Never a penalty, never a "missed" count.
 *   • A task whose action the decision now blocks becomes 'blocked'; it returns to its open state when unblocked.
 * Returns { tasks: [...], store: {...} } with a store small enough to keep (ids and states only).
 */
export function reconcile(stored = {}, fresh = [], { now, day, blockedActions = [] } = {}) {
  const tasks = [], store = {}, ids = new Set(fresh.map(t => t.id));
  for (const t of fresh) {
    const s = stored[t.id]; let st = t.state === 'completed' ? 'completed' : s?.state && s.state !== 'completed' && TASK_STATES.includes(s.state) ? s.state : t.state;
    const undone = s?.state === 'completed' && st !== 'completed', past = [...(Array.isArray(s?.past) ? s.past : []), ...(undone ? [{ state: 'completed', evidence: s.evidence ?? null, until: now }] : [])].slice(-5);
    if (s?.idem && s.idem !== t.idem && END.includes(st) && st !== 'completed') st = t.state; // new facts re-open a closed offer
    if (!END.includes(st) && Number.isFinite(t.expiresAt) && now >= t.expiresAt) st = 'expired';
    else if (!END.includes(st) && t.action && blockedActions.includes(t.action)) st = 'blocked';
    else if (st === 'blocked') st = t.state;
    const merged = Object.freeze({ ...t, state: st, at: s?.at ?? null, by: s?.by ?? null, evidence: st === 'completed' ? t.evidence ?? null : null });
    tasks.push(merged); store[t.id] = { state: st, at: merged.at, by: merged.by, evidence: merged.evidence, idem: t.idem, dept: t.dept, reason: t.reason, day, ...(t.own ? { own: true } : {}), ...(past.length ? { past } : {}) };
  }
  for (const [id, s] of Object.entries(stored)) {
    if (ids.has(id)) continue;
    if (s.day !== day) { if (!END.includes(s.state)) store[id] = { ...s, state: 'expired' }; continue; } // yesterday's: kept one step for history, then pruned by the caller
    store[id] = END.includes(s.state) ? s : { ...s, state: 'superseded' };
  }
  return { tasks: rank(tasks), store };
}
const NEED = { 'follow-up': 0, timed: 1, benefit: 2 };
/** One order for everyone: open first; then need, sooner expiry, smaller burden, department order, id. */
export function rank(tasks) {
  return [...tasks].sort((a, b) => (isOpen(b) - isOpen(a)) || (NEED[a.need] - NEED[b.need]) || ((a.expiresAt ?? Infinity) - (b.expiresAt ?? Infinity))
    || ((a.minutes ?? 999) - (b.minutes ?? 999)) || (DEPARTMENTS.indexOf(a.dept) - DEPARTMENTS.indexOf(b.dept)) || a.id.localeCompare(b.id));
}

/* ---------- The bounded dispatcher ---------- */
/**
 * registry: { dept: { op: { validate(args) → true | 'why', run(args, ctx) → value | Promise, purpose } } }.
 * opts: { maxRetries = 1, timeoutMs = 4000, maxDepth = 3, wait(ms) }.
 * dispatch(task, ctx): ctx = { current() → { subject, decisionRev, permissionVersion, permitted(action) → bool }, now() }.
 * Refuses: an unregistered department or operation, invalid arguments, another subject, an old decision revision or
 * permission version, an action the decision does not permit, a duplicate (same idem key: the first answer is reused),
 * a chain deeper than maxDepth, or the same task already in the chain (a loop). After the department answers, the
 * current member, revision and permission are read again: a late answer is dropped ('stale') and never applied.
 */
export function makeDispatcher(registry = {}, { maxRetries = 1, timeoutMs = 4000, maxDepth = 3, wait = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  const done = new Map(), flying = new Map(); let calls = 0;
  const fresh = (task, cur) => cur && cur.subject === task.subject && cur.decisionRev === task.decisionRev && cur.permissionVersion === task.permissionVersion;
  async function dispatch(task, ctx = {}, chain = []) {
    const op = registry?.[task?.dept]?.[task?.op];
    if (!task || !isStr(task.dept) || !isStr(task.op) || !Object.prototype.hasOwnProperty.call(registry, task.dept) || !Object.prototype.hasOwnProperty.call(registry[task.dept], task.op) || typeof op?.run !== 'function') return { ok: false, reason: 'unregistered' };
    if (chain.length >= maxDepth) return { ok: false, reason: 'too-deep' };
    if (chain.includes(task.id)) return { ok: false, reason: 'loop' };
    const cur = ctx.current?.();
    if (!fresh(task, cur)) return { ok: false, reason: 'stale' };
    if (task.action && cur.permitted && !cur.permitted(task.action)) return { ok: false, reason: 'blocked' };
    if (!isOpen(task)) return { ok: false, reason: 'closed' };
    const v = typeof op.validate === 'function' ? op.validate(task.args || {}) : true;
    if (v !== true) return { ok: false, reason: 'invalid', why: typeof v === 'string' ? v : 'arguments' };
    if (done.has(task.idem)) return { ...done.get(task.idem), duplicate: true };
    if (flying.has(task.idem)) return flying.get(task.idem).then(r => ({ ...r, duplicate: true }));
    const run = (async () => {
      let last = { ok: false, reason: 'unavailable' };
      for (let i = 0; i <= maxRetries; i++) {
        calls++;
        try {
          let timer = null;
          const value = await Promise.race([Promise.resolve().then(() => op.run(task.args || {}, { task, chain: [...chain, task.id], dispatch: (t2, c2 = ctx) => dispatch(t2, c2, [...chain, task.id]) })),
            new Promise((_, rej) => { timer = setTimeout(() => rej(Object.assign(new Error('timeout'), { timeout: true })), timeoutMs); })]).finally(() => clearTimeout(timer));
          if (!fresh(task, ctx.current?.())) return { ok: false, reason: 'stale' }; // a late answer is never applied
          const c2 = ctx.current?.(); if (task.action && c2?.permitted && !c2.permitted(task.action)) return { ok: false, reason: 'blocked' };
          last = { ok: true, value }; break;
        } catch (e) { last = { ok: false, reason: e?.timeout ? 'timeout' : 'failed' }; if (i < maxRetries) await wait(0); }
      }
      return last;
    })();
    flying.set(task.idem, run);
    const r = await run; flying.delete(task.idem);
    if (r.ok) done.set(task.idem, r); // a failure may be tried again later; a success is never repeated
    return r;
  }
  return { dispatch, stats: () => ({ calls, done: done.size, flying: flying.size }) };
}

/** A viewer-safe summary of the departments for a shared or coach screen: names and "restricted" only, no reasons. */
export function publicDepartments(byDept = {}) {
  return Object.values(byDept).filter(d => !d.withheld).map(d => ({ dept: d.dept, name: d.name, restricted: d.restricted }));
}
export const _hash = hashOf;
