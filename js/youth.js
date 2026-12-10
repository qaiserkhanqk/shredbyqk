// Under-18 training limits (domain training, 10 Dec 2026). Pure, unit tested (tests/domaintrain-training.test.mjs).
//
// Young people can and should lift (NSCA position statement, Faigenbaum 2009, doi:10.1519/JSC.0b013e31819df407;
// international consensus, Lloyd 2014, doi:10.1136/bjsports-2013-092952). Both say near-maximal loads (1–5 rep sets)
// belong to experienced teenagers under qualified supervision, and loads go up in small steps (about 5–10%). The app
// can't supervise, so for anyone under 18:
//   - loaded sets start at 6 reps or more (a 3–5 rep set becomes 6–8) [J];
//   - a weight increase is at most 10% of the last weight, using micro plates when that is smaller [J].
// Bodyweight, plyometric, running and timed work are left as they are (jumps and sprints have their own rules).
import { liftClass } from './progression.js';

export const YOUTH = Object.freeze({ minReps: 6, maxStep: 0.1, reps: '6-8' });
export const isYouth = p => +p?.age > 0 && +p.age < 18;

const SPEC = /^(\d+)(?:-(\d+))?$/;
/** Reps text for a loaded exercise in a youth plan: under 6 becomes "6-8"; anything else unchanged. */
export function youthReps(x, reps) {
  if (!x || x.kind || !liftClass(x)) return reps; // bodyweight, plyo, run, timed: unchanged
  const m = SPEC.exec(String(reps ?? '').trim()); if (!m) return reps;
  return +m[1] < YOUTH.minReps ? YOUTH.reps : reps;
}
/** A day's items for this person: unchanged for adults; for under-18s, heavy rep targets raised to 6–8. */
export function youthItems(items, lib, profile) {
  if (!isYouth(profile)) return items;
  return items.map(it => { const r = youthReps(lib[it[0]], it[2]); return r === it[2] ? it : [it[0], it[1], r, ...it.slice(3)]; });
}
