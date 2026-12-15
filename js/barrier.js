// Repeated friction (launch brief §09, 15 Dec 2026): after missed planned sessions, ask ONE optional question, "What
// got in the way?", and offer one change that fits the answer. Nothing changes unless the person taps Accept, and
// Undo puts it back. No streaks, no shame, no extra notifications. Stays on the phone (S.barrier is not synced:
// js/sync.js sends only careSummary).
export const BARRIER = Object.freeze({
  lookbackDays: 14, minMissed: 2,   // 2 planned days missed in the last 2 weeks [J]
  askGapDays: 21,                   // ask at most once every 3 weeks [J]
  snoozeDays: 14,                   // "Not now" waits 2 weeks [J]
  minDays: 2, minMinutes: 20,       // never propose fewer than 2 days a week or sessions under 20 minutes [J]
});
const DAY = 864e5;
const d0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

export const OPTIONS = Object.freeze([
  { id: 'time', label: 'Not enough time' },
  { id: 'energy', label: 'Too tired' },
  { id: 'pain', label: 'Pain or an injury' },
  { id: 'place', label: 'No gym or kit' },
  { id: 'motivation', label: 'Hard to get started' },
  { id: 'other', label: 'Something else' },
]);

/** Planned weekdays in the last two weeks (before today) with no logged session. */
export function missedDays(S, now = Date.now()) {
  const days = new Set(S?.plan?.days || []); if (!days.size) return [];
  const logged = new Set([...(S.sessions || []).filter(s => !s.demo), ...(S.runs || []), ...(S.classes || [])].map(s => d0(s.at)));
  // Only count from when the plan (or the account, or the programme) is known to have started: days before that were
  // never planned. With no known start, nothing counts as missed (unknown stays unknown).
  const known = [S.plan?.setAt, S.profile?.startedAt, S.program?.start].filter(t => t > 0); if (!known.length) return [];
  const start = Math.max(d0(now) - BARRIER.lookbackDays * DAY, d0(Math.max(...known))), out = [];
  for (let t = start; t < d0(now); t += DAY) { const t0 = d0(t + DAY / 2); if (days.has(new Date(t0).getDay()) && !logged.has(t0)) out.push(t0); }
  return [...new Set(out)];
}

/** Should the question show today? null, or { missed }. */
export function due(S, now = Date.now()) {
  const b = S?.barrier || {};
  if (b.off || (b.snoozeUntil && now < b.snoozeUntil) || (b.askedAt && now - b.askedAt < BARRIER.askGapDays * DAY)) return null;
  if (S?.rehab?.active && !S?.program) return null; // rehab has its own symptom-led check
  const m = missedDays(S, now);
  return m.length >= BARRIER.minMissed ? { missed: m.length } : null;
}

/** The one change offered for an answer. kind 'change' edits the plan (only on Accept); 'route' opens a screen. */
export function proposal(S, id) {
  const days = [...(S?.plan?.days || [])].sort((a, b) => a - b), mins = S?.plan?.minutes || null;
  const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  if (id === 'time') {
    const to = Math.max(BARRIER.minMinutes, mins ? Math.min(mins - 15, 30) : 30);
    if (mins && mins <= to) return { kind: 'route', go: 'shortToday', line: 'Your sessions are already short. On a busy day, use "Short on time?" to fit today\'s workout.' };
    return { kind: 'change', field: 'minutes', from: mins, to, line: `Make your sessions about ${to} minutes. Main lifts stay; extras go first.` };
  }
  if (id === 'energy') {
    if (days.length <= BARRIER.minDays) return { kind: 'route', go: 'recovery', line: 'You already train on few days. Sleep and food often help most; your recovery page shows where you are.' };
    const drop = days[days.length - 1];
    return { kind: 'change', field: 'days', from: days, to: days.filter(d => d !== drop), line: `Train ${days.length - 1} days a week instead of ${days.length}: ${NAMES[drop]} becomes a rest day.` };
  }
  if (id === 'pain') return { kind: 'route', go: 'pain', line: 'Tell the app where it hurts so today\'s workout works around it. If it is sharp or getting worse, see a doctor or physio.' };
  if (id === 'place') return { kind: 'route', go: 'equipment', line: 'Change what kit you have, and your workouts switch to moves you can do where you are.' };
  if (id === 'motivation') return { kind: 'route', go: 'coach', line: 'Message QK: a short plan you agree on together is easier to start.' };
  return { kind: 'none', line: 'Thanks for saying. Nothing in your plan has changed.' };
}

/** Accept a change. Returns the undo record. */
export function accept(S, p, now = Date.now()) {
  if (p?.kind !== 'change') return null;
  S.plan ||= {};
  const undo = { field: p.field, from: p.field === 'days' ? [...(S.plan.days || [])] : S.plan.minutes ?? null, at: now };
  if (p.field === 'days') S.plan.days = [...p.to]; else S.plan.minutes = p.to;
  S.barrier = { ...(S.barrier || {}), accepted: { ...p, at: now }, undo };
  return undo;
}
export function undo(S) {
  const u = S?.barrier?.undo; if (!u) return false;
  S.plan ||= {};
  if (u.field === 'days') S.plan.days = [...u.from]; else if (u.from == null) delete S.plan.minutes; else S.plan.minutes = u.from;
  S.barrier = { ...S.barrier, undo: null, accepted: null, undone: Date.now() };
  return true;
}
export function answered(S, id, now = Date.now()) { S.barrier = { ...(S.barrier || {}), askedAt: now, answer: id }; }
export function notNow(S, now = Date.now()) { S.barrier = { ...(S.barrier || {}), snoozeUntil: now + BARRIER.snoozeDays * DAY }; }
export function stopAsking(S) { S.barrier = { ...(S.barrier || {}), off: true }; }
