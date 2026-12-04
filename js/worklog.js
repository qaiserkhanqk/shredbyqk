// The workout list (Hevy-style): today's whole session on one screen. Every exercise, every set row with what
// you did last time, the weight and reps QK planned, and a tick. Tick = logged. Tap the tick again = undone.
// Sets can be done in any order, edited after logging, skipped, or added to.
//
// Also the month lock: a programme runs for a 4-week block so progress can be measured on the same lifts.
// Changing early is allowed, but it is a deliberate step with a reason, and the reasons that a swap can solve
// (an injury, missing equipment) are routed to a swap instead of throwing the month away.
// Pure: no DOM, no storage. js/app.js draws it and saves.

export const BLOCK_DAYS = 28;

const dayStart = now => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** Sets of exercise k logged today, oldest first. */
export const todaySets = (sessions, k, now = Date.now()) => {
  const t0 = dayStart(now);
  return sessions.filter(s => s.ex === k && s.at >= t0 && !s.demo).sort((a, b) => a.at - b.at);
};

/** The last earlier day this exercise was trained: its sets, oldest first (the "Previous" column). */
export function previousSets(sessions, k, now = Date.now()) {
  const t0 = dayStart(now), past = sessions.filter(s => s.ex === k && s.at < t0 && !s.demo && (s.reps || s.kg));
  if (!past.length) return [];
  const lastDay = dayStart(Math.max(...past.map(s => s.at)));
  return past.filter(s => dayStart(s.at) === lastDay).sort((a, b) => a.at - b.at);
}

/**
 * The rows for one exercise.
 * @param plan { sets, kg, reps } QK's plan for today (kg null for bodyweight).
 * @param extra sets the lifter added on top of the plan today.
 * nextKg: the weight QK worked out from a first-time feeler set (wins over carrying forward).
 * Not-yet-done rows carry the weight forward from the last logged set today (what you'd type in Hevy anyway),
 * otherwise QK's planned weight.
 */
export function exerciseRows(sessions, k, plan, { extra = 0, now = Date.now(), nextKg = null } = {}) {
  const done = todaySets(sessions, k, now), prev = previousSets(sessions, k, now);
  const n = Math.max(plan.sets + extra, done.length);
  const last = done[done.length - 1];
  const rows = [];
  for (let i = 0; i < n; i++) {
    const d = done[i], p = prev[i] || null;
    rows.push(d
      ? { n: i + 1, done: true, at: d.at, kg: d.kg ?? null, reps: d.reps, rir: d.rir ?? null, type: d.type || '', prev: p && { kg: p.kg ?? null, reps: p.reps } }
      : { n: i + 1, done: false, kg: nextKg ?? last?.kg ?? plan.kg ?? null, reps: plan.reps, rir: null, prev: p && { kg: p.kg ?? null, reps: p.reps } });
  }
  return { k, rows, doneCount: done.length, planned: plan.sets + extra, complete: done.length >= plan.sets + extra };
}

/** Set 1 is far from QK's planned weight (25% or more either way): ask how it felt and re-plan from it. */
export const farOff = (planKg, kg) => planKg > 0 && kg > 0 && Math.abs(kg - planKg) / planKg >= 0.25;

/** How far through today's session: { done, total }. */
export const progress = exs => ({ done: exs.reduce((a, e) => a + Math.min(e.doneCount, e.planned), 0), total: exs.reduce((a, e) => a + e.planned, 0) });

/** Volume today (kg × reps over logged weighted sets). */
export const volume = exs => Math.round(exs.reduce((a, e) => a + e.rows.filter(r => r.done && r.kg && r.type !== 'W').reduce((b, r) => b + r.kg * r.reps, 0), 0));

/* ---------------- Month lock ---------------- */

/** Where the current block stands: { locked, week (1–4), daysLeft }. Locked = inside the first 4 weeks of a block. */
export function lockState(program, now = Date.now()) {
  if (!program?.id) return { locked: false, week: 0, daysLeft: 0 };
  const start = program.blockStart || program.start || now, days = Math.floor((now - start) / 864e5);
  const left = BLOCK_DAYS - days;
  return { locked: left > 0, week: Math.min(4, Math.floor(days / 7) + 1), daysLeft: Math.max(0, left) };
}

// Why someone wants to change early, and what QK does about it.
//   swap  = keep the programme, swap the exercise that's the problem (same muscles, same sets)
//   ease  = keep the programme, lighten it (the plan already adapts weights to how sets feel)
//   allow = a real reason to change programme: let them, the new block starts from today
export const CHANGE_REASONS = [
  { key: 'pain', label: 'An exercise hurts or an injury', action: 'swap' },
  { key: 'equipment', label: 'I don\'t have the equipment', action: 'swap' },
  { key: 'hard', label: 'It\'s too hard', action: 'ease' },
  { key: 'time', label: 'I don\'t have the time for it', action: 'allow' },
  { key: 'goal', label: 'My goal has changed', action: 'allow' },
  { key: 'bored', label: 'I don\'t enjoy it', action: 'allow' },
];
export const reasonAction = key => CHANGE_REASONS.find(r => r.key === key)?.action || 'allow';

/* ---------- Set types (2026-12-04) ---------- */
/** Tap the set number to cycle: working → W (warm-up) → D (drop set) → F (to failure) → working. */
export const SET_TYPES = Object.freeze(['', 'W', 'D', 'F']);
export const SET_TYPE_NAME = Object.freeze({ '': 'Working set', W: 'Warm-up set: not counted in totals or personal bests', D: 'Drop set', F: 'To failure' });
export const nextType = t => SET_TYPES[(SET_TYPES.indexOf(t || '') + 1) % SET_TYPES.length];
