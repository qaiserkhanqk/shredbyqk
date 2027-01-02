// One exercise's history: each session's top set, the trend, the records, and what would be a new best today
// (22 Dec 2026, five-star roadmap: strength; like the exercise pages in Strong and Hevy).
// Pure: no DOM, no storage. Tested by tests/lifthistory.test.mjs. Read by js/strength-ui.js.
//
// What counts is the same as js/bests.js: logged working sets. Warm-ups (type 'W'), demo and camera-guided practice
// sets are left out. Nothing is stored: everything is worked out from the log each time, so an edited or undone set
// can never leave a stale record behind.
//
// NUMBERS, with their source:
//  - Estimated 1-rep max: the Epley formula, weight × (1 + reps / 30) (Epley B. Poundage chart. In: Boyd Epley
//    Workout. Lincoln, NE: Body Enterprises; 1985). It is js/bests.js e1rm(), used here unchanged: only sets of 12 reps
//    or fewer (that cap is the existing rule of js/bests.js, [J]). Estimates from fewer reps sit closer to a tested max
//    than estimates from many reps (Reynolds JM, Gordon TJ, Robergs RA. J Strength Cond Res 2006;20(3):584-592,
//    PMID 16937972). It is an estimate, never called a measured max.
//  - "Level" when the estimate moved less than 1% between the first and last of the sessions compared: [J] our
//    judgement, about the size of rounding to the nearest plate.
//  - Rep bests shown at 1, 3, 5, 8 and 10 reps: [J] the common strength and muscle-building rep counts.
//  - The trend looks at the last 6 sessions: [J] about a month and a half of training a lift once a week.
import { e1rm } from './bests.js';
import { isVoid } from './evidence.js';

const counts = s => s && !isVoid(s) && !s.guided && s.type !== 'W' && s.reps > 0;
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const FLAT = 0.01, TREND_SESSIONS = 6, REP_TARGETS = Object.freeze([1, 3, 5, 8, 10]);

/**
 * The exercise's sessions, oldest first: one per day trained.
 * [{ key, at, sets, top, e1, volume, reps }]  top = the heaviest set (most reps breaks a tie; for bodyweight, most reps),
 * e1 = best estimated 1-rep max that day in kg (0 for bodyweight or sets over 12 reps), volume = kg × reps summed.
 */
export function sessionsFor(sessions, ex) {
  const by = new Map();
  for (const s of sessions || []) { if (s.ex !== ex || !counts(s)) continue; const k = dayKey(s.at); if (!by.has(k)) by.set(k, []); by.get(k).push(s); }
  return [...by.entries()].map(([key, sets]) => {
    sets.sort((a, b) => a.at - b.at);
    const top = sets.reduce((b, s) => (!b || (s.kg || 0) > (b.kg || 0) || ((s.kg || 0) === (b.kg || 0) && s.reps > b.reps) ? s : b), null);
    return { key, at: sets[0].at, sets, top, e1: Math.max(0, ...sets.map(s => e1rm(s.kg, s.reps))), reps: sets.reduce((a, s) => a + s.reps, 0),
      volume: sets.reduce((a, s) => a + (s.kg > 0 ? s.kg * s.reps : 0), 0) };
  }).sort((a, b) => a.at - b.at);
}

/**
 * Where the lift is heading over its last `last` sessions: null with fewer than 2 sessions to compare.
 * { metric: 'e1rm' | 'reps', n, from, to, change, dir: 'up' | 'down' | 'level', values }
 * metric 'e1rm' for weighted lifts (kg), 'reps' for bodyweight (best set's reps). change is a fraction (0.05 = 5%).
 */
export function trend(days, { last = TREND_SESSIONS } = {}) {
  const weighted = (days || []).filter(d => d.e1 > 0), use = weighted.length >= 2 ? weighted : (days || []).filter(d => !(d.top?.kg > 0));
  if (use.length < 2) return null;
  const metric = use === weighted ? 'e1rm' : 'reps', win = use.slice(-last), values = win.map(d => (metric === 'e1rm' ? d.e1 : d.top.reps));
  const from = values[0], to = values[values.length - 1], change = from > 0 ? (to - from) / from : 0;
  return { metric, n: win.length, from, to, change, dir: change > FLAT ? 'up' : change < -FLAT ? 'down' : 'level', values, days: win.map(d => d.at) };
}

/**
 * The exercise's records: { sessions, firstAt, heaviest, bestE1, mostReps, bestVolume } (null where there is none).
 * heaviest / mostReps: the set. bestE1: { set, kg }. bestVolume: { at, kg } for the best single session.
 */
export function records(sessions, ex) {
  const days = sessionsFor(sessions, ex), all = days.flatMap(d => d.sets);
  if (!all.length) return { sessions: 0, firstAt: null, heaviest: null, bestE1: null, mostReps: null, bestVolume: null };
  const top = f => all.reduce((b, s) => (f(s) > (b ? f(b) : 0) ? s : b), null);
  const e1 = top(s => e1rm(s.kg, s.reps)), vol = days.reduce((b, d) => (d.volume > (b ? b.volume : 0) ? d : b), null);
  return { sessions: days.length, firstAt: days[0].at, heaviest: top(s => s.kg || 0), bestE1: e1 ? { set: e1, kg: e1rm(e1.kg, e1.reps) } : null,
    mostReps: top(s => s.reps), bestVolume: vol ? { at: vol.at, kg: vol.volume } : null };
}

/** The heaviest weight lifted for at least n reps, for n in 1, 3, 5, 8, 10: [{ reps, kg, at, did }] (did = the reps of that set). */
export function repBests(sessions, ex, targets = REP_TARGETS) {
  const all = (sessions || []).filter(s => s.ex === ex && counts(s) && s.kg > 0);
  return targets.map(n => { const b = all.filter(s => s.reps >= n).reduce((x, s) => (!x || s.kg > x.kg || (s.kg === x.kg && s.at < x.at) ? s : x), null); return b ? { reps: n, kg: b.kg, at: b.at, did: b.reps } : null; }).filter(Boolean);
}

/**
 * What would make the next set at `kg` a new best, by the same rules as js/bests.js newBests():
 * { kind: 'weight' | 'reps' | 'e1rm', reps } = the fewest reps that set a best, or null (no earlier sets, or more
 * reps than is sensible to ask for). For a bodyweight exercise pass kg 0: { kind: 'reps', reps: most so far + 1 }.
 * `before`: only sets earlier than this time count (default: all of them).
 */
export function toBeat(sessions, ex, kg, { before = Infinity, maxReps = 30 } = {}) {
  const past = (sessions || []).filter(s => s.ex === ex && counts(s) && s.at < before);
  if (!past.length) return null;
  if (!(kg > 0)) {
    if (past.some(s => s.kg > 0)) return null;
    const reps = Math.max(...past.map(s => s.reps)) + 1; return reps <= maxReps ? { kind: 'reps', reps } : null;
  }
  const EPS = 0.01, maxKg = Math.max(0, ...past.map(s => s.kg || 0));
  if (kg > maxKg + EPS) return { kind: 'weight', reps: 1 };
  const maxE = Math.max(0, ...past.map(s => e1rm(s.kg, s.reps))), atOrAbove = past.filter(s => (s.kg || 0) >= kg - EPS);
  let best = null;
  for (let r = 1; r <= 12; r++) if (e1rm(kg, r) > maxE * 1.005) { best = { kind: 'e1rm', reps: r }; break; }
  if (atOrAbove.length) { const r = Math.max(...atOrAbove.map(s => s.reps)) + 1; if (!best || r < best.reps) best = { kind: 'reps', reps: r }; }
  return best && best.reps <= maxReps ? best : null;
}

/**
 * The newest estimated 1-rep max, and how it moved since the session before (1 Jan 2027): { kg, at, set, prev: { kg, at } |
 * null, change: fraction | null }, or null when no set gives an estimate.
 */
export function oneRep(sessions, ex) {
  const days = sessionsFor(sessions, ex).filter(d => d.e1 > 0), d = days[days.length - 1], p = days[days.length - 2]; if (!d) return null;
  return { kg: d.e1, at: d.at, set: d.sets.find(s => e1rm(s.kg, s.reps) === d.e1), prev: p ? { kg: p.e1, at: p.at } : null, change: p ? (d.e1 - p.e1) / p.e1 : null };
}

/**
 * The sessions that set a new best estimate, newest first (the first one included: it is the mark to beat).
 * [{ at, e1, set, pct, reps, volume, intensity }]  pct = the best set's weight as a share of that day's estimate;
 * intensity = the average weight lifted that day as a share of it, each rep counted once. Weighted sets only.
 */
export function recordDays(sessions, ex) {
  let best = 0; const out = [];
  for (const d of sessionsFor(sessions, ex)) {
    if (!(d.e1 > best + 0.01)) continue;
    best = d.e1; const w = d.sets.filter(s => s.kg > 0), reps = w.reduce((a, s) => a + s.reps, 0), set = w.find(s => e1rm(s.kg, s.reps) === d.e1);
    out.unshift({ at: d.at, e1: d.e1, set, pct: set.kg / d.e1, reps, volume: d.volume, intensity: d.volume / reps / d.e1 });
  }
  return out;
}

/** The sets the history and the records read: every logged set plus the lifts typed in by hand. */
export const withEntries = S => (S?.maxLog?.length ? [...(S.sessions || []), ...S.maxLog].sort((a, b) => a.at - b.at) : S?.sessions || []);

/** Every lift with an estimate, most trained first: [{ ex, n, ...oneRep() }]. */
export function board(sessions) {
  const n = new Map(); for (const s of sessions || []) if (counts(s) && s.kg > 0) n.set(s.ex, (n.get(s.ex) || 0) + 1);
  return [...n.entries()].map(([ex, c]) => { const o = oneRep(sessions, ex); return o && { ex, n: c, ...o }; }).filter(Boolean).sort((a, b) => b.n - a.n);
}

/**
 * One lift typed in by hand ("Add entry"). It is kept in S.maxLog, not in S.sessions: it counts in the history, the records
 * and the estimate, and nothing that reads workouts (the plan, training days, the streak, the competition, the coach) sees it. day: 'YYYY-MM-DD', today or earlier. Null when the numbers cannot be right.
 */
export function entrySet({ ex, kg, reps, day }, lib, { sessions = [], now = Date.now() } = {}) {
  kg = Math.round(+kg * 100) / 100; reps = +reps;
  if (!lib?.[ex] || !(kg > 0 && kg <= 1000) || !(Number.isInteger(reps) && reps >= 1 && reps <= 12)) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '') || day > dayKey(now)) return null;
  const t0 = new Date(`${day}T18:00:00`).getTime(); if (!Number.isFinite(t0) || dayKey(t0) !== day) return null;
  let at = Math.min(t0, now - 1); const used = new Set((sessions || []).filter(s => s?.ex === ex).map(s => s.at)); while (used.has(at)) at--;
  return { at, ex, name: lib[ex].name, kg, reps, entry: true, loggedAt: now };
}

/** A small trend line for an inline SVG: { d, x, y } (path and its last point) in a w × h box, or null under 2 values. */
export function spark(values, { w = 120, h = 32, pad = 3 } = {}) {
  const v = (values || []).filter(Number.isFinite); if (v.length < 2) return null;
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  const X = i => pad + i * (w - 2 * pad) / (v.length - 1), Y = x => (hi === lo ? h / 2 : pad + (1 - (x - lo) / span) * (h - 2 * pad));
  const r = n => Math.round(n * 10) / 10;
  return { d: v.map((x, i) => `${i ? 'L' : 'M'}${r(X(i))} ${r(Y(x))}`).join(' '), x: r(X(v.length - 1)), y: r(Y(v[v.length - 1])) };
}
