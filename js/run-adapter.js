// Adapter between the hybrid week (js/hybrid.js) and the running plans. Another helper (runcore) is extending
// js/running.js with more plans and may export runningWeek(S, week); when it does, that is used first. Until then the
// existing plan() in js/running.js supplies the week. Everything here returns the same small session shape:
//   { type: 'easy'|'long'|'interval'|'threshold'|'steady'|'sprint'|'hyrox', title, km, hard, detail }
// so js/hybrid.js never needs to know which running engine is underneath. Pure, unit tested (tests/hybrid.test.mjs).
import * as R from './running.js';

export const RUN_GOALS = Object.freeze([
  { id: 'general', name: 'General running', sub: 'Run regularly, build a base', plan: 'base' },
  { id: 'k5', name: '5K', sub: 'Get faster over 5 km', plan: 'k5' },
  { id: 'k10', name: '10K', sub: 'Build to a strong 10 km', plan: 'k10' },
  { id: 'half', name: 'Half marathon', sub: '21.1 km', plan: 'half' },
  { id: 'marathon', name: 'Marathon', sub: '42.2 km', plan: 'marathon' },
  { id: 'hyrox', name: 'Hyrox-style race', sub: '8 × 1 km runs with a station after each', plan: 'k10' },
  { id: 'speed', name: 'Speed', sub: 'Sprinting and acceleration', plan: null },
]);
export const runGoal = id => RUN_GOALS.find(g => g.id === id) || RUN_GOALS[0];
const HARD = new Set(['interval', 'threshold', 'steady', 'sprint', 'hyrox']);
const norm = s => ({ type: s.type || 'easy', title: s.title || 'Run', km: +s.km || 0, hard: s.hard ?? HARD.has(s.type), detail: s.detail || '' });

/** Speed block: two sprint sessions and one easy run [J]. Weeks 4, 8… are lighter. */
function speedWeek(week, days) {
  const light = week % 4 === 0, reps = light ? 4 : Math.min(8, 4 + Math.floor((week - 1) / 2));
  const out = [
    { type: 'sprint', title: `Acceleration: ${reps} × 20 m`, km: 3, detail: `Warm up 10 min with A-skips and wall drills. ${reps} × 20 m from a 2- or 3-point start, 1–2 min rest. Stop the set when a rep is clearly slower (about 3%) than your best today. Finish with single-leg calf raises, 3 × 10 each leg: the calves drive the first steps.` },
    { type: 'sprint', title: `Top speed: ${Math.max(3, reps - 2)} × flying 20 m`, km: 3.5, detail: `Warm up 10 min with drills. Build up over 20–30 m, then ${Math.max(3, reps - 2)} × 20 m at full speed, 3–5 min rest between. Fresh legs only: quality, not tiredness. Finish with Nordic curls, 2 × 3–5, and banded hip-flexor raises, 2 × 8 each leg: at top speed the hip flexors swing the legs through.` },
  ];
  for (let i = 2; i < Math.max(3, days); i++) out.push({ type: 'easy', title: '25 min easy', km: 4, detail: 'Easy jog you could talk through, plus 4 strides at the end.' });
  return { kind: light ? 'easy week' : 'build', sessions: out };
}
/** Hyrox-style: keep the 10K plan, turn its threshold day into compromised running (run, station, run) [J]. */
function hyroxify(w, week) {
  let done = false;
  const sessions = w.sessions.map(s => {
    if (done || !['threshold', 'steady', 'interval'].includes(s.type)) return s;
    done = true; const rounds = w.kind === 'build' ? Math.min(6, 3 + Math.floor(week / 3)) : 3;
    return { type: 'hyrox', title: `Race practice: ${rounds} × (1 km + station)`, km: rounds + 2, detail: `Easy 10 min. Then ${rounds} rounds: 1 km at about your 10 km effort straight into one station (sled push or pull, wall balls, lunges, rowing or ski, 3–4 min). Easy 10 min to finish.` };
  });
  return { ...w, sessions };
}

/**
 * One week of running for the hybrid plan.
 * @param goal  a RUN_GOALS id
 * @param o     { days (runs a week), week (1-based), vdot, weeklyKm, longest30Km, slower, S (for runningWeek) }
 * @returns { kind: 'build'|'easy week'|'taper', weeks (plan length), sessions: [normalised] }
 */
export function runWeek(goal, o = {}) {
  const g = runGoal(goal), days = Math.max(2, Math.min(5, o.days || 3)), week = Math.max(1, o.week || 1);
  if (typeof R.runningWeek === 'function' && o.S) { // runcore's engine, when merged
    try { const w = R.runningWeek({ ...o.S, run: { ...(o.S.run || {}), plan: { id: g.plan || goal, goal, days, startedAt: Date.now() } } }, week);
      if (w && Array.isArray(w.sessions) && w.sessions.length) return { kind: w.kind || 'build', weeks: w.weeks || null, sessions: w.sessions.map(norm), engine: 'runningWeek' }; } catch { /* fall back below */ }
  }
  if (goal === 'speed') { const w = speedWeek(week, days); return { ...w, weeks: 8, sessions: w.sessions.map(norm), engine: 'speed' }; }
  // running.js only offers 3–5 days for most plans; with 2 runs a week we take the 3-day plan and drop one easy run.
  const pl = R.plan(g.plan, { days: Math.max(3, days), vdot: o.vdot || null, weeklyKm: o.weeklyKm, longest30Km: o.longest30Km, slower: !!o.slower });
  const n = Math.min(pl.weeks.length, week), w0 = pl.weeks[(n - 1) % pl.weeks.length];
  let w = { kind: w0.kind, sessions: w0.sessions.slice() };
  if (days === 2) { const i = w.sessions.findIndex(s => s.type === 'easy'); if (i >= 0) w.sessions.splice(i, 1); }
  if (goal === 'hyrox') w = hyroxify(w, n);
  return { kind: w.kind, weeks: pl.weeks.length, sessions: w.sessions.map(norm), engine: 'plan' };
}
