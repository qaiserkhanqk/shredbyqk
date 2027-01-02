// Personal bests (2026-12-04, like Hevy and Strong): a set that beats everything before it on that exercise.
// Pure; tested by tests/bests.test.mjs. Nothing is stored: a set's bests are worked out from the log each time,
// so undoing or editing a set can never leave a stale badge behind.
// Counted: logged working sets. Not counted: warm-ups (type 'W'), demo and camera-guided practice sets.
// The very first time an exercise is logged is not a "best" (there is nothing to beat).
import { isVoid } from './evidence.js';
// 26 Dec 2026: nor a deleted, aborted, draft, unconfirmed or invalid set, on either side of the comparison: deleting a
// lift takes its best away, and a deleted old best no longer blocks a real new one.
const counts = s => s && !isVoid(s) && !s.guided && s.type !== 'W' && s.reps > 0;
/** Estimated 1-rep max (Epley), only from sets of 12 reps or fewer, where the estimate holds up reasonably. */
export const e1rm = (kg, reps) => kg > 0 && reps > 0 && reps <= 12 ? kg * (1 + reps / 30) : 0;
const EPS = 0.01;

/**
 * Technique (department finding T1, 18 Dec 2026): a set the camera judged counts toward a record only when no rep was
 * flagged. Any fault in its tally, or reps judged not good (reps the camera could not judge, "unsure", are not faults),
 * or an explicit technique/variation mismatch makes the comparison invalid, so the best is withheld, never shown.
 * Manual sets (no camera) have no technique data and still count, as before.
 */
export function techniqueOk(s) {
  if (!s) return false;
  if (s.mismatch === true || s.formMismatch === true) return false;
  const faults = Object.values(s.faults || {}).reduce((a, n) => a + (Number(n) > 0 ? Number(n) : 0), 0);
  if (faults > 0) return false;
  const reps = Number(s.reps) || 0, good = Number(s.good), unsure = Number(s.unsure) || 0;
  // Reps the person added by hand after the camera missed them (s.edited) were never judged: not faults either.
  if (!s.manual && !s.edited && s.good !== undefined && s.good !== null && Number.isFinite(good) && reps - good - unsure > 0) return false;
  return true;
}
/** Bests this set WOULD have set but for its technique: { kind, label, reason: 'technique' } or null (for a neutral note). */
export function withheldBest(sessions, set) {
  if (!counts(set) || techniqueOk(set)) return null;
  const b = rawBests(sessions, set)[0];
  return b ? { ...b, reason: 'technique' } : null;
}

/** Bests set by this one set, most important first: [{ kind, label }] (empty if none). A set with a technique fault
 *  sets none (T1); earlier sets, faulty or not, still stand as the mark to beat, so a best is never claimed below a
 *  weight already lifted. */
export function newBests(sessions, set) {
  if (!counts(set) || !techniqueOk(set)) return [];
  return rawBests(sessions, set);
}
function rawBests(sessions, set) {
  const before = (sessions || []).filter(s => s.ex === set.ex && counts(s) && s.at < set.at);
  // 1 Jan 2027: the whole first workout with a lift sets the mark; set 2 beating set 1 a minute later is not a best.
  if (!before.some(s => new Date(s.at).toDateString() !== new Date(set.at).toDateString())) return [];
  const out = [];
  if (set.kg > 0) {
    const maxKg = Math.max(0, ...before.map(s => s.kg || 0));
    if (set.kg > maxKg + EPS) out.push({ kind: 'weight', label: 'Heaviest weight' });
    const e = e1rm(set.kg, set.reps), maxE = Math.max(0, ...before.map(s => e1rm(s.kg, s.reps)));
    if (e > maxE * 1.005 && !out.length) out.push({ kind: 'e1rm', label: 'Best estimated 1-rep max' });
    const atOrAbove = before.filter(s => (s.kg || 0) >= set.kg - EPS);
    if (atOrAbove.length && set.reps > Math.max(...atOrAbove.map(s => s.reps))) out.push({ kind: 'reps', label: 'Most reps at this weight' });
  } else if (before.every(s => !(s.kg > 0)) && set.reps > Math.max(...before.map(s => s.reps))) {
    out.push({ kind: 'reps', label: 'Most reps' });
  }
  return out;
}

/** An exercise's records, for its history sheet: { heaviest, bestE1, mostReps } (each a set, or null). */
export function bestsFor(sessions, ex) {
  const all = (sessions || []).filter(s => s.ex === ex && counts(s));
  const top = (f) => all.reduce((b, s) => (f(s) > (b ? f(b) : 0) ? s : b), null);
  return { heaviest: top(s => s.kg || 0), bestE1: top(s => e1rm(s.kg, s.reps)), mostReps: top(s => s.reps) };
}

/**
 * End-of-block recap (comparison doc 2026-12-06 fix #13, like Hevy's monthly report): for the exercises trained both in
 * the first 10 days and the last 10 days of a block, the best estimated 1-rep max then and now. Most-trained first.
 * Returns [{ ex, from, to }] with kg rounded to 0.5 (at most `max` rows).
 */
export function blockRecap(sessions, start, end, { max = 3 } = {}) {
  const W = 10 * 864e5, inBlock = (sessions || []).filter(s => counts(s) && s.kg > 0 && s.at >= start && s.at < end);
  const by = new Map();
  for (const s of inBlock) { const r = by.get(s.ex) || { ex: s.ex, n: 0, from: 0, to: 0 }; r.n++; const e = e1rm(s.kg, s.reps);
    if (s.at < start + W) r.from = Math.max(r.from, e); if (s.at >= end - W) r.to = Math.max(r.to, e); by.set(s.ex, r); }
  const half = x => Math.round(x * 2) / 2;
  return [...by.values()].filter(r => r.from > 0 && r.to > 0).sort((a, b) => b.n - a.n).slice(0, max).map(r => ({ ex: r.ex, from: half(r.from), to: half(r.to) }));
}
