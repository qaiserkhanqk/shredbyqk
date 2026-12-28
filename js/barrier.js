// Repeated friction (launch brief §09, 15 Dec 2026) and plan exceptions (QK master prompt rev 3, 17 Dec 2026,
// "First implementation priority" §1–§5 and section C "Replace blunt inactivity rules").
//
// "What got in the way?" is asked only after CONFIRMED misses: the person said "Skipping today" or confirmed it.
// Silence, a missing log, a late watch sync, travel or a phone left at home are unknown, never missed
// (js/opportunity.js). Then ONE optional question, and one idea that fits the answer:
//   • "Just today" (the default) is a dated exception: a shorter version, other kit, or rest via "Change today's
//     session". It never touches plan.days or plan.minutes.
//   • "Going forward" is a separate proposal with a before/after preview. review() binds it to that exact preview,
//     the plan revision, the account and an expiry; commit() writes it once, atomically, and refuses anything that
//     changed in between (it never silently accepts a different result).
//   • Undo checks the plan is still the version it wrote. After a later edit it refuses and offers a fresh review;
//     it never overwrites newer work.
// Nothing changes unless the person accepts. No streaks, no shame, no extra notifications. Stays on the phone
// (S.barrier is not synced: js/sync.js sends only careSummary, which carries counts, never answers).
import { RETURN, daysAwayKey, isReturn, returnOwner } from './return-rule.js';
import { returnHold, gateOf, lastActive, comeback } from './motivate.js';
import * as OPP from './opportunity.js';
import { finishPlan, takeBreak } from './membership.js';
import { supportState } from './dash.js';
import { allowed as askAllowed, shown as askShown } from './askbudget.js';

/* 19 Dec 2026 (journey brief §1 check 04, §3 "Ask only when the answer changes the next action"): every optional
 * question here ("What got in the way?", "Does it keep happening?", "What would you change?", "Welcome back. What fits
 * this week?") now asks the app's ONE allowance (js/askbudget.js) first: the global off switch, a muted topic, "just
 * listen", day one and one optional question a day across the app. Before, the "keep happening?" follow-up still showed
 * after "Don't ask me optional questions". The card's own stricter limits (3-week gap, snooze, two unanswered days) stay.
 * A goal reached, Undo and an accepted change are not optional questions and are never held back by this. */
export const ASK_TOPIC = Object.freeze({ due: 'barrier', recurring: 'barrier-recurring', fit: 'barrier-fit', welcome: 'barrier-welcome' });
// [J] "What got in the way?" (after confirmed skips) and "Welcome back" (after a break) already have their own, stricter
// pacing (a 3-week gap; once per break) and their answer changes the next session, so the shared daily/weekly pacing
// does not hold them back; every switch the person set (off, muted, just listen) and day one still do, and showing them
// still uses up the day's allowance so other optional questions wait. The follow-ups take the full allowance.
const OWN_PACE = Object.freeze(['due', 'welcome']);
const mayAsk = (S, which, now) => { const r = askAllowed(S, ASK_TOPIC[which], now); return r.ok || (OWN_PACE.includes(which) && (r.why === 'one-a-day' || r.why === 'one-a-week')); };
/** Count a barrier question as shown in the shared allowance (call once it was in front of the person). */
export const markShown = (S, which, now = Date.now()) => { if (S && ASK_TOPIC[which]) askShown(S, ASK_TOPIC[which], now); };

export const BARRIER = Object.freeze({
  lookbackDays: 14, minMissed: 2,   // 2 confirmed misses in the last 2 weeks [J] (kept from v267)
  askGapDays: 21,                   // ask at most once every 3 weeks [J] (kept from v267)
  snoozeDays: 14,                   // "Not now" waits 2 weeks [J] (kept from v267)
  minDays: 2, minMinutes: 20,       // never propose fewer than 2 days a week or sessions under 20 minutes [J]
  proposalHours: 24,                // an unanswered "going forward" preview expires after a day [J]
  returnGapDays: RETURN.gapDays,    // nothing recorded for a week or more: "Welcome back", no backlog [J]. 23 Dec 2026: was 14; now the one shared gap (js/return-rule.js)
  dislikeMin: 2,                    // 2 sessions done but "didn't feel right" in 2 weeks: ask what to change [J]
  recurringWindowDays: 14,          // after a "not enough time" answer, ask once within 2 weeks whether it keeps happening [J]
  recurringShownMax: 2,             // shown on 2 days with no answer: stop asking (same as js/reminders.js MISS_LIMIT) [J]
  quietStart: 23, quietEnd: 8,      // the app's quiet hours (js/reminders.js): no question then
});
const DAY = 864e5;
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const OPTIONS = Object.freeze([
  { id: 'time', label: 'Not enough time' },
  { id: 'energy', label: 'Too tired' },
  { id: 'pain', label: 'Pain or an injury' },
  { id: 'place', label: 'No gym or kit' },
  { id: 'motivation', label: 'Hard to get started' },
  { id: 'other', label: 'Something else' },
]);

/** Which account a proposal belongs to (a second person signing in on this phone is a different account). */
export const accountOf = S => S?.ownerUid || S?.cloud?.uid || 'local';
const keyTime = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
/** Is something holding training back right now (rehab-only, a pause, a finish, a rehab restriction)? */
const holdNow = (S, now) => !!OPP.pauseOn(S, OPP.todayKey(now)) || !!S?.rehab?.active?.paused;
const restricted = S => !!S?.rehab?.active || (S?.profile?.pain || []).length > 0;

/** Confirmed misses in the last two weeks (before today), as local-midnight times. Silence is never one. */
export function missedDays(S, now = Date.now()) {
  if (!S?.plan?.days?.length) return [];
  return OPP.confirmedMisses(S, now, BARRIER.lookbackDays).map(keyTime);
}
/** Planned days in the last two weeks we know nothing about (shown honestly, never counted against anyone). */
export function unknownDays(S, now = Date.now()) {
  const t = OPP.todayKey(now);
  return OPP.range(S, OPP.keyAdd(t, -BARRIER.lookbackDays), OPP.keyAdd(t, -1), now).filter(x => x.status === 'unknown').length;
}

/** Should the question show today? null, or { missed }. */
export function due(S, now = Date.now(), { gate } = {}) {
  const b = S?.barrier || {};
  if (b.off || (b.snoozeUntil && now < b.snoozeUntil) || (b.askedAt && now - b.askedAt < BARRIER.askGapDays * DAY)) return null;
  if (S?.rehab?.active && !S?.program) return null; // rehab has its own symptom-led check
  if (holdNow(S, now)) return null;                 // paused or finished by choice: no questions
  // 19 Dec 2026 (follow-up Phase 7): an open request for help (sent, delivered or seen, not withdrawn) overrides the
  // routine "What got in the way?" question: a person is answering them.
  const st = supportState(S?.mindShare, now); if (st && st !== 'withdrawn') return null;
  if (returnHold(S, now, { gate })) return null; // unwell, held, resting or left (27 Dec 2026): not the day to ask
  if (!mayAsk(S, 'due', now)) return null;
  const m = missedDays(S, now);
  return m.length >= BARRIER.minMissed ? { missed: m.length } : null;
}

/* ---------- Proposals ---------- */
/** Minutes planned today: plan.minutes is either one number or { weekday: minutes } (Training → time per day). */
function minutesToday(S, now) {
  const m = S?.plan?.minutes;
  return typeof m === 'number' ? m : m && typeof m === 'object' ? (+m[new Date(now).getDay()] || null) : null;
}
/** Which day to drop when fewer days would help: keep the most even spacing (recovery between sessions), never the
 *  highest weekday number by default (brief §3). Ties: the day the person trains least often, then the later day. */
function dropChoice(S, days) {
  const order = d => (d + 6) % 7, done = [0, 0, 0, 0, 0, 0, 0];
  for (const s of S?.sessions || []) if (s && !s.demo && s.at > 0) done[new Date(s.at).getDay()]++;
  const minGap = ds => { const o = ds.map(order).sort((a, b) => a - b); if (o.length < 2) return 7; let g = 7; for (let i = 0; i < o.length; i++) g = Math.min(g, ((o[(i + 1) % o.length] - o[i]) + 7) % 7 || 7); return g; };
  return days.map(d => ({ d, gap: minGap(days.filter(x => x !== d)), used: done[d] }))
    .sort((a, b) => b.gap - a.gap || a.used - b.used || order(b.d) - order(a.d)).map(x => x.d);
}
/** Where a moved weekday should go: the free day that keeps sessions furthest apart; ties prefer the weekend. */
function moveChoice(days, from) {
  const order = d => (d + 6) % 7, rest = days.filter(d => d !== from);
  const gapTo = c => rest.length ? Math.min(...rest.map(r => { const g = Math.abs(order(c) - order(r)); return Math.min(g, 7 - g); })) : 7;
  return [0, 1, 2, 3, 4, 5, 6].filter(c => !days.includes(c))
    .map(c => ({ c, gap: gapTo(c), wk: c === 0 || c === 6 ? 0 : 1 }))
    .sort((a, b) => b.gap - a.gap || a.wk - b.wk || order(b.c) - order(a.c)).map(x => x.c);
}
const dayList = ds => ds.map(d => NAMES[d]).join(', ');

/**
 * The one idea offered for an answer. opts.scope: 'today' (default: one dated exception) | 'forward' (a recurring
 * proposal that needs review). opts.day: the weekday to move for id 'move' ("Thursdays run late").
 * kinds: 'exception' (today only) | 'change' (recurring, preview first) | 'route' (opens a screen) | 'none'.
 */
export function proposal(S, id, { scope = 'today', now = Date.now(), day = null } = {}) {
  const days = [...(S?.plan?.days || [])].sort((a, b) => a - b), mins = minutesToday(S, now);
  const forward = scope === 'forward';
  if (id === 'pain') return { kind: 'route', go: 'pain', scope, line: 'Tell the app where it hurts so today\'s workout works around it. If it is sharp or getting worse, see a doctor or physio.' };
  if (forward && restricted(S) && ['time', 'energy', 'move'].includes(id)) return { kind: 'route', go: 'rehab', scope, line: 'While your rehab plan is active, changes to your weekly plan wait for your rehab review. For today, use "Change today\'s session".' };
  if (id === 'time') {
    const to = Math.max(BARRIER.minMinutes, mins ? Math.min(mins - 15, 30) : 30);
    if (mins && mins <= to) return { kind: 'route', go: 'shortToday', scope, line: 'Your sessions are already short. On a busy day, use "Short on time?" to fit today\'s workout.' };
    if (!forward) return { kind: 'exception', scope: 'today', ex: { kind: 'time', mins: to, prescribed: mins }, line: `Today: a ${to}-minute version. Main lifts stay; extras go first. Your usual plan stays as it is.` };
    const before = S?.plan?.minutes ?? null;
    const after = before && typeof before === 'object' ? Object.fromEntries(days.map(d => [d, Math.min(+before[d] || to, to)])) : to;
    return { kind: 'change', scope: 'recurring', answer: id, field: 'minutes', before, after, line: `From next session: about ${to} minutes${mins ? ` instead of ${mins}` : ''}. Main lifts stay; extras go first.` };
  }
  if (id === 'energy') {
    if (!forward) return { kind: 'route', go: 'todayChange', scope: 'today', line: 'Take today easier: a shorter session or a rest day. Your usual plan stays as it is.' };
    if (days.length <= BARRIER.minDays) return { kind: 'route', go: 'recovery', scope, line: 'You already train on few days. Sleep and food often help most; your recovery page shows where you are.' };
    const [drop, ...others] = dropChoice(S, days);
    return { kind: 'change', scope: 'recurring', answer: id, field: 'days', before: days, after: days.filter(d => d !== drop), drop, choices: others,
      line: `Train ${days.length - 1} days a week instead of ${days.length}: ${NAMES[drop]} becomes a rest day, so the others stay well spaced.` };
  }
  if (id === 'move') {
    const from = Number.isInteger(day) ? day : null;
    if (from == null || !days.includes(from)) return { kind: 'none', line: 'Nothing in your plan has changed.' };
    const [to, ...others] = moveChoice(days, from);
    if (to == null) return { kind: 'route', go: 'coach', scope, line: 'Every day already has a session. Message QK and we\'ll find a better fit together.' };
    const after = days.filter(d => d !== from).concat(to).sort((a, b) => a - b);
    return { kind: 'change', scope: 'recurring', answer: id, field: 'days', before: days, after, from, to, choices: others,
      line: `I recommend moving your ${NAMES[from]} session to ${NAMES[to]}. Does that work?` };
  }
  if (id === 'place') {
    if (!forward) return { kind: 'exception', scope: 'today', ex: { kind: 'equipment', setup: 'travel' }, line: 'Today: moves for the kit you have with you, same muscles. Your usual plan stays as it is.' };
    return { kind: 'route', go: 'equipment', scope, line: 'Change what kit you have, and your workouts switch to moves you can do where you are.' };
  }
  if (id === 'motivation') return { kind: 'route', go: 'coach', scope, line: 'Message QK: a short plan you agree on together is easier to start.' };
  return { kind: 'none', scope, line: 'Thanks for saying. Nothing in your plan has changed.' };
}

/** Before/after of a recurring proposal, in plain words (the preview the person agrees to). */
export function preview(p) {
  if (p?.kind !== 'change') return null;
  if (p.field === 'days') return { before: `Now: ${dayList(p.before) || 'no set days'}`, after: `After: ${dayList(p.after)}` };
  const m = v => (typeof v === 'number' ? `about ${v} min` : v && typeof v === 'object' ? Object.entries(v).map(([d, x]) => `${NAMES[d].slice(0, 3)} ${x} min`).join(', ') : 'not set');
  return { before: `Now: ${m(p.before)}`, after: `After: ${m(p.after)}` };
}

/**
 * Bind a recurring proposal to what the person is looking at: the exact preview, plan revision and fingerprint,
 * account and expiry. Stored as S.barrier.pending (one at a time). Returns the bound record.
 */
export function review(S, p, now = Date.now(), { account = accountOf(S) } = {}) {
  if (p?.kind !== 'change') return p;
  OPP.trackPlan(S, now);
  const rec = { ...p, id: `rv:${now}:${OPP.planRev(S)}`, account, baseRev: OPP.planRev(S), baseSig: OPP.planSig(S), createdAt: now, expiresAt: now + BARRIER.proposalHours * 3600e3, preview: preview(p) };
  S.barrier = { ...(S.barrier || {}), pending: rec };
  return rec;
}
/** Drop a pending proposal that no longer fits (other account, plan edited, expired, a hold). Returns the reason or null. */
export function invalidate(S, now = Date.now(), { account = accountOf(S) } = {}) {
  const p = S?.barrier?.pending; if (!p) return null;
  const why = p.account !== account ? 'account' : OPP.planSig(S) !== p.baseSig ? 'stale' : now > p.expiresAt ? 'expired' : holdNow(S, now) ? 'hold' : null;
  if (why) S.barrier = { ...S.barrier, pending: null };
  return why;
}
/** Commit a reviewed proposal once, atomically. Returns { ok, rev } or { ok:false, reason } with nothing changed. */
export function commit(S, rec, now = Date.now(), { account = accountOf(S) } = {}) {
  const b = S?.barrier || {};
  if (rec?.id && b.committed?.[rec.id]) return { ok: true, already: true };
  const p = b.pending;
  if (!p || !rec || p.id !== rec.id) return { ok: false, reason: 'missing' };
  if (p.account !== account) { invalidate(S, now, { account }); return { ok: false, reason: 'account' }; }
  if (now > p.expiresAt) { S.barrier = { ...b, pending: null }; return { ok: false, reason: 'expired' }; }
  if (OPP.planSig(S) !== p.baseSig) { S.barrier = { ...b, pending: null }; return { ok: false, reason: 'stale' }; }
  if (holdNow(S, now) || (restricted(S) && p.field)) { S.barrier = { ...b, pending: null }; return { ok: false, reason: 'hold' }; }
  const fresh = proposal(S, p.answer, { scope: 'forward', now: p.createdAt, day: p.from ?? null });
  if (fresh.kind !== 'change' || JSON.stringify(fresh.after) !== JSON.stringify(p.after) || fresh.field !== p.field) { S.barrier = { ...b, pending: null }; return { ok: false, reason: 'changed' }; }
  // One write: the field, then one new plan revision.
  S.plan ||= {};
  const from = structuredClone(S.plan[p.field] ?? null);
  S.plan[p.field] = structuredClone(p.after);
  const rev = OPP.trackPlan(S, now, 'client-review');
  S.barrier = { ...b, pending: null, committed: { ...(b.committed || {}), [p.id]: now }, accepted: { line: p.line, at: now, scope: 'recurring' },
    undo: { id: p.id, field: p.field, from, to: structuredClone(p.after), sigAfter: OPP.planSig(S), rev, at: now, account } };
  return { ok: true, rev };
}

/* ---------- Today only ---------- */
/** Apply a "just today" exception: a dated record plus the today-only effect the workout already reads
 *  (S.timeCap for time, S.profile.setupToday for kit). plan.days and plan.minutes are never touched. */
export function applyToday(S, p, now = Date.now()) {
  if (p?.kind !== 'exception') return { ok: false, reason: 'not-today' };
  const key = OPP.todayKey(now), ds = new Date(now).toDateString();
  const rec = OPP.addException(S, key, p.ex, now); if (!rec) return { ok: false, reason: 'invalid' };
  if (p.ex.kind === 'time') S.timeCap = { day: ds, mins: p.ex.mins };
  if (p.ex.kind === 'equipment') (S.profile ||= {}).setupToday = { key: p.ex.setup, day: ds };
  S.barrier = { ...(S.barrier || {}), accepted: { line: p.line, at: now, scope: 'today' }, today: { key, kind: p.ex.kind } };
  return { ok: true, key };
}
/** Take today's exception back. */
export function undoToday(S, now = Date.now()) {
  const t = S?.barrier?.today, key = OPP.todayKey(now), ds = new Date(now).toDateString();
  if (!t || t.key !== key) return { ok: false, reason: 'none' };
  OPP.removeException(S, key);
  if (t.kind === 'time' && S.timeCap?.day === ds) S.timeCap = null;
  if (t.kind === 'equipment' && S.profile?.setupToday?.day === ds) delete S.profile.setupToday;
  S.barrier = { ...S.barrier, today: null, accepted: null };
  return { ok: true };
}

/** Accept: a today-only exception applies at once; a recurring change goes through review → commit. */
export function accept(S, p, now = Date.now(), ctx = {}) {
  if (p?.kind === 'exception') return applyToday(S, p, now);
  if (p?.kind !== 'change') return null;
  const rec = p.id ? p : review(S, p, now, ctx);
  return commit(S, rec, now, ctx);
}
/** Undo the last recurring change, only if the plan is still exactly what it wrote. */
export function undo(S, now = Date.now(), { account = accountOf(S) } = {}) {
  const u = S?.barrier?.undo; if (!u) return { ok: false, reason: 'none' };
  if (u.account && u.account !== account) return { ok: false, reason: 'account' };
  if (OPP.planSig(S) !== u.sigAfter) { S.barrier = { ...S.barrier, undo: null, accepted: null }; return { ok: false, reason: 'newer-edit' }; }
  S.plan ||= {};
  if (u.from == null) delete S.plan[u.field]; else S.plan[u.field] = structuredClone(u.from);
  OPP.trackPlan(S, now, 'client-undo');
  S.barrier = { ...S.barrier, undo: null, accepted: null, undone: now };
  return { ok: true };
}
export function answered(S, id, now = Date.now()) { S.barrier = { ...(S.barrier || {}), askedAt: now, answer: id }; if (id === 'time') timeConflict(S, now); }

/* ---------- A time conflict: one interruption or a recurring barrier? (owner's brief §4/§5A, 18 Dec 2026) ----------
 * When time is the problem the person first gets a shorter version, another day or rest for TODAY (somethingChanged).
 * Afterwards the app may ask ONCE, never in quiet hours or on a planned break, whether it keeps happening. "Just this
 * once" changes nothing; "It keeps happening" opens a going-forward preview that changes nothing until accepted.
 * Shown on two days with no answer, or after "Don't ask again", it stops for good. */
export function timeConflict(S, now = Date.now()) {
  const r = S?.barrier?.recurring || {};
  if (r.answer) return; // asked once already: a later conflict never re-asks
  S.barrier = { ...(S.barrier || {}), recurring: { ...r, lastAt: now, count: (r.count || 0) + 1 } };
}
const quietHour = now => { const h = new Date(now).getHours(); return h >= BARRIER.quietStart || h < BARRIER.quietEnd; };
export function recurringAsk(S, now = Date.now()) {
  const b = S?.barrier || {}, r = b.recurring;
  if (!r?.lastAt || r.answer || b.off || now - r.lastAt > BARRIER.recurringWindowDays * DAY) return null;
  if ((r.shown || []).length >= BARRIER.recurringShownMax || quietHour(now) || holdNow(S, now)) return null;
  if (!mayAsk(S, 'recurring', now)) return null;
  return { line: 'Earlier you were short on time. Was that a one-off, or does it keep happening?',
    options: [{ id: 'once', label: 'Just this once' }, { id: 'recurring', label: 'It keeps happening' }] };
}
/** The question was on screen today (counted once per day). */
export function recurringShown(S, now = Date.now()) {
  const r = S?.barrier?.recurring; if (!r) return;
  const k = OPP.todayKey(now), shown = r.shown || [];
  if (!shown.includes(k)) S.barrier = { ...S.barrier, recurring: { ...r, shown: [...shown, k] } };
  markShown(S, 'recurring', now);
}
/** 'once' → nothing changes. 'recurring' → a going-forward proposal (kind 'change') to preview with review(). */
export function answerRecurring(S, id, now = Date.now()) {
  if (!['once', 'recurring'].includes(id)) return { next: null };
  const r = S?.barrier?.recurring || {};
  S.barrier = { ...(S.barrier || {}), recurring: { ...r, answer: id, answeredAt: now } };
  if (id === 'once') return { next: null, line: 'Thanks. Your plan stays as it is.' };
  const p = proposal(S, 'time', { scope: 'forward', now });
  return { next: p, line: p.kind === 'change' ? 'Here is a shorter plan to look at. Nothing changes until you accept.' : p.line };
}
export function notNow(S, now = Date.now()) { S.barrier = { ...(S.barrier || {}), snoozeUntil: now + BARRIER.snoozeDays * DAY }; }
export function stopAsking(S) { S.barrier = { ...(S.barrier || {}), off: true }; }

/* ---------- "Something changed?" on the Today card ---------- */
export const CHANGED = Object.freeze([
  { id: 'time', label: 'Time is short' },
  { id: 'kit', label: 'No equipment' },
  { id: 'unwell', label: 'Feeling unwell or pain' },
  { id: 'scope', label: 'Just today or going forward?' },
]);
/** Always one tap away, whatever the preference or answer. */
export const SAFETY = Object.freeze([{ go: 'stop', label: 'Stop' }, { go: 'help', label: 'Help now' }]);
/**
 * What the sheet shows for an answer. mode: 'recommend' (default, "Give me your recommendation") shows one option and
 * keeps the rest behind "Other options"; 'alternatives' ("Show me alternatives too") lists them straight away. The
 * mode changes only how much is shown: the recommendation, the safety routes and the rules are the same.
 */
export function somethingChanged(S, reason, { mode = 'recommend', now = Date.now() } = {}) {
  const base = { safety: SAFETY, mode: mode === 'alternatives' ? 'alternatives' : 'recommend' };
  let rec, others = [];
  if (reason === 'time') { rec = proposal(S, 'time', { scope: 'today', now }); others = [{ go: 'todayChange', label: 'Shorter session, another day or rest' }, { go: 'shortToday', label: 'Pick the minutes myself' }]; }
  else if (reason === 'kit') { rec = proposal(S, 'place', { scope: 'today', now }); others = [{ go: 'equipment', label: 'Change my kit for good' }, { go: 'todayChange', label: 'Another day or rest' }]; }
  else if (reason === 'unwell') { rec = { kind: 'route', go: 'pain', scope: 'today', line: 'Let\'s look after that first. Tell the app what hurts and today\'s plan works around it. If it\'s sharp, getting worse, or you feel unwell, rest today and see a doctor or physio.' }; others = [{ go: 'todayChange', label: 'Rest today' }]; }
  else if (reason === 'scope') return { ...base, ask: 'Just today or going forward?', choices: [{ id: 'today', label: 'Just today' }, { id: 'forward', label: 'Going forward' }] };
  else return { ...base, rec: proposal(S, 'other', { now }), others: [], showOthers: false };
  return { ...base, rec, others, showOthers: base.mode === 'alternatives' };
}

/* ---------- Coming back, liking it, finishing ---------- */
/** After a week or more with nothing recorded (the shared gap, js/return-rule.js): "Welcome back. What fits this week?" No count, no backlog, no catch-up. */
const lastDay = (S, now) => { const t = lastActive(S || {}, now); return t ? OPP.todayKey(t) : null; }; // real activity only: a deleted or aborted set is not a visit
export function welcomeBack(S, now = Date.now(), { gate } = {}) {
  if (!S?.plan?.days?.length || holdNow(S, now) || returnHold(S, now, { gate })) return null;
  const last = lastDay(S, now); if (!last) return null;
  const gap = daysAwayKey(last, now);
  if (!isReturn(gap) || S?.barrier?.welcomed === last) return null;
  if (!mayAsk(S, 'welcome', now)) return null;
  return { last, line: 'Welcome back. What fits this week?', options: [{ id: 'same', label: 'Same as before' }, { id: 'fewer', label: 'Fewer days for now' }, { id: 'coach', label: 'Talk to Muhammad' }] };
}
export const welcomed = (S, last) => { S.barrier = { ...(S.barrier || {}), welcomed: last }; };
/**
 * The ONE answer to "may anything invite them back now, and which?" (27 Dec 2026, client retention brief, phase 1). Home,
 * Training and the follow-up card all read it, so two of them can never speak for the same gap. gate: the screen's own
 * activity decision (js/activity-gate.js), which knows today's check-in; left out, it is read here.
 * decision: the kind of Home's one decision for today (js/today.js), when known: a way-back card never argues with it.
 * { owner: 'barrier' | 'comeback' | null, card (Home's way-back card), hold (js/motivate.js returnHold), quiet: true when
 *   no other return message may take its place (held, already owned, or already answered for this gap) }
 */
// Only when that decision is a workout, or not known. A list of the days it must stay quiet missed one the app had renamed.
export function returnNow(S, now = Date.now(), { gate, decision = null } = {}) {
  gate = gateOf(S, now, gate); // read once for all three
  const hold = returnHold(S, now, { gate }); if (hold) return { owner: null, card: null, hold, quiet: true };
  const last = lastDay(S, now), answered = !!last && S?.barrier?.welcomed === last;
  const ask = !answered && welcomeBack(S, now, { gate }), contrary = decision != null && decision !== 'workout', card = answered || ask || contrary ? null : comeback(S, now, { gate });
  const owner = returnOwner({ barrier: !!ask, comeback: !!card });
  return { owner, card, hold: null, quiet: answered || contrary || !!owner };
}
/** Done but disliked, twice in two weeks: ask what to change. Completion alone is never called a success. */
export function fitCheck(S, now = Date.now(), { gate } = {}) {
  const b = S?.barrier || {};
  if (returnHold(S, now, { gate }) || isReturn(daysAwayKey(lastDay(S, now), now))) return null; // held, or just coming back: not now
  if (b.off || (b.fitAskedAt && now - b.fitAskedAt < BARRIER.askGapDays * DAY)) return null;
  const t = OPP.todayKey(now), s = OPP.summary(S, OPP.keyAdd(t, -BARRIER.lookbackDays), t, now);
  if (s.disliked < BARRIER.dislikeMin) return null;
  if (!mayAsk(S, 'fit', now)) return null;
  return { line: 'You\'ve been getting the sessions done, but you said they haven\'t felt right. What would you change?',
    options: [{ id: 'exercises', label: 'The exercises' }, { id: 'time', label: 'How long they take' }, { id: 'days', label: 'Which days' }, { id: 'coach', label: 'Talk to Muhammad' }] };
}
/** The person reached their goal: reflect it, offer a choice, never a sale or a deficit. */
export const GOAL_DONE = Object.freeze({ line: 'You\'ve reached the goal you set. What would feel useful now?',
  options: Object.freeze([{ id: 'routine', label: 'Keep my routine' }, { id: 'new', label: 'Try something new' }, { id: 'less', label: 'Check in less often' }, { id: 'pause', label: 'Take a break' }, { id: 'finish', label: 'Finish with a plan I can keep' }]) });
/** Act on the choice. 'finish' is the same exit as Me → goal reached (js/membership.js finishPlan, journey brief
 *  check 07): planned training stops (nothing after it is due or missed), the private plan summary is saved, history
 *  stays. opts: { goalText } for the summary's first line, { goalId } the reached goal record (js/goalrecord.js). */
export function goalChoice(S, id, now = Date.now(), { goalText = '', goalId = null } = {}) {
  if (id === 'finish') { finishPlan(S, now, { goalText, goalId }); return { ok: true, line: 'Done. Nothing more is planned. Your history and your plan to keep stay here whenever you want them.' }; }
  if (id === 'pause') { const p = takeBreak(S, now, { goalId }); return { ok: true, line: `Your break has started. Nothing is planned or reminded until ${p.until}. Your history stays, and training opens again after that.` }; }
  if (id === 'less') return { ok: true, go: 'contact', line: 'Choose how often QK checks in. Your plan and access stay the same.' };
  if (id === 'new') return { ok: true, go: 'goal', line: 'Pick what you\'d like to work on next.' };
  return { ok: true, line: 'Your routine stays as it is.' };
}
