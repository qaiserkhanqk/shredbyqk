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

/** Where "this workout" begins: the start of today, or of the day a still-open workout began. A workout running from
 *  23:54 to 00:03 keeps its sets after midnight (master brief, 13 Dec 2026). */
export const workoutSince = (w, now = Date.now()) =>
  w?.identity && !w.review && Number.isFinite(w.start) ? Math.min(dayStart(now), dayStart(w.start)) : dayStart(now);

/** Sets of exercise k logged today (or since `since`), oldest first. */
export const todaySets = (sessions, k, now = Date.now(), since = dayStart(now)) => {
  const t0 = since;
  return sessions.filter(s => s.ex === k && s.at >= t0 && !s.demo).sort((a, b) => a.at - b.at);
};

/** A weight set by hand (or by the app from a feeler set) holds until a working set is logged on a LATER day.
 *  Today's warm-ups and today's own sets never cancel it: before 2026-12-05 any set logged after it (a warm-up
 *  too) dropped it, and the plan fell back to older days (80 kg instead of today's 100 kg after warm-ups). */
export function overrideHolds(o, sessions, k, now = Date.now()) {
  if (!o || !(o.kg > 0)) return false;
  const t0 = dayStart(now), before = sessions.filter(s => s.ex === k && !s.demo && s.type !== 'W' && s.at < t0).map(s => s.at);
  return o.at > Math.max(0, ...before);
}

/** The last earlier day this exercise was trained: its sets, oldest first (the "Previous" column). */
export function previousSets(sessions, k, now = Date.now(), since = dayStart(now)) {
  const t0 = since, past = sessions.filter(s => s.ex === k && s.at < t0 && !s.demo && (s.reps || s.kg));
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
export function exerciseRows(sessions, k, plan, { extra = 0, now = Date.now(), nextKg = null, types = {}, since = dayStart(now) } = {}) {
  // Warm-ups (type W) are left out of "Previous" and of the weight carried forward, so working sets line up.
  const done = todaySets(sessions, k, now, since), prev = previousSets(sessions, k, now, since).filter(s => s.type !== 'W');
  const n = Math.max(plan.sets + extra, done.length);
  const last = done.filter(d => d.type !== 'W').pop();
  // Each row has a planned type (W rows come from "Add warm-up sets" or a tap on the set number). Done warm-ups
  // fill the W rows in order and done working sets fill the other rows, so skipping a warm-up, or ticking a
  // working set first, never puts a working set in a warm-up row. Sets with no matching row take the next free one.
  const slot = i => (types[i + 1] === 'W' ? 'W' : '');
  const at = new Array(n).fill(null), pools = { W: done.filter(d => d.type === 'W'), '': done.filter(d => d.type !== 'W') };
  for (let i = 0; i < n; i++) at[i] = pools[slot(i)].shift() || null;
  const rest = [...pools.W, ...pools['']].sort((a, b) => a.at - b.at);
  for (let i = 0; i < n && rest.length; i++) if (!at[i]) at[i] = rest.shift();
  const rows = [];
  let w = 0;
  for (let i = 0; i < n; i++) {
    const d = at[i], ty = d ? d.type || '' : types[i + 1] || '', p = ty === 'W' ? null : prev[w++] || null, wn = ty === 'W' ? null : w; // working sets count 1, 2, 3 after warm-ups
    rows.push(d
      ? { n: i + 1, wn, done: true, at: d.at, kg: d.kg ?? null, reps: d.reps, rir: d.rir ?? null, type: d.type || '', prev: p && { kg: p.kg ?? null, reps: p.reps } }
      : { n: i + 1, wn, done: false, kg: nextKg ?? last?.kg ?? plan.kg ?? null, reps: plan.reps, rir: null, type: ty, prev: p && { kg: p.kg ?? null, reps: p.reps } });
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

/* ---------- Warm-up sets (2026-12-04) ---------- */
/** Suggested warm-ups before a heavy barbell lift: about 40% × 8, 60% × 5, 80% × 3 of the working weight,
 *  rounded down to the plates, never below the empty bar (20 kg) and never repeating a weight.
 *  Only for barbell lifts ('big-…' classes) with a working weight of 40 kg or more; [] otherwise. */
export function warmupSets(workKg, cls, { grain = 2.5, bar = 20 } = {}) {
  if (!cls?.startsWith('big') || !(workKg >= 40)) return [];
  const out = [];
  for (const [f, reps] of [[0.4, 8], [0.6, 5], [0.8, 3]]) {
    const kg = Math.max(bar, Math.floor(workKg * f / grain + 1e-9) * grain);
    if (kg >= workKg || out.some(w => w.kg === kg)) continue;
    out.push({ kg, reps });
  }
  return out;
}

// Persist the identity on the open workout itself. Distinct starts can have the
// same timestamp. Freeze the local day and slot at start, even across travel.
export function workoutStamp(w) {
  if (!w || !Number.isFinite(w.start) || !Number.isFinite(new Date(w.start).getTime())) return {};
  if (!w.identity) {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    const id = Array.from(bytes, x => x.toString(16).padStart(2,'0')).join('');
    const d = new Date(w.start);
    const day = [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
    w.identity = { workoutId: 'w-'+id, opportunityId: w.opportunityId || 'o-'+id,
      workoutStart: w.start, workoutDay: day, workoutSlot: d.getHours()<12?'am':'pm',
      workoutOffset: d.getTimezoneOffset(), workoutZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
  }
  return { ...w.identity };
}

// Keep past days for the Previous column. Scope today's ticks to this workout.
// During migration old, unstamped ticks are kept on a resumed legacy list.
export function forWorkout(sessions, w, now = Date.now()) {
  if (!w?.identity || w.review) return sessions;
  const start = workoutSince(w, now);
  return sessions.filter(s => s.at < start || s.workoutId === w.identity.workoutId || (!s.workoutId && w.legacy));
}

// One rating per workout (review 12 Dec 2026, item 09). With a workout id, a second workout the same day gets its own
// rating instead of overwriting the first; tapping again on the same workout changes it. Without an id (older data,
// a class), the old one-per-day rule applies. Returns the list (mutated in place).
export function rateWorkout(feels, rating, { at = Date.now(), workoutId = null } = {}) {
  const F = feels || [], last = F[F.length - 1];
  const same = workoutId ? F.find(f => f.workoutId === workoutId)
    : last && !last.workoutId && dayStart(last.at) === dayStart(at) ? last : null;
  if (same) same.rating = rating; else F.push({ at, rating, ...(workoutId ? { workoutId } : {}) });
  return F;
}
