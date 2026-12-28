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

/** A small trend line for an inline SVG: { d, x, y } (path and its last point) in a w × h box, or null under 2 values. */
export function spark(values, { w = 120, h = 32, pad = 3 } = {}) {
  const v = (values || []).filter(Number.isFinite); if (v.length < 2) return null;
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  const X = i => pad + i * (w - 2 * pad) / (v.length - 1), Y = x => (hi === lo ? h / 2 : pad + (1 - (x - lo) / span) * (h - 2 * pad));
  const r = n => Math.round(n * 10) / 10;
  return { d: v.map((x, i) => `${i ? 'L' : 'M'}${r(X(i))} ${r(Y(x))}`).join(' '), x: r(X(v.length - 1)), y: r(Y(v[v.length - 1])) };
}
