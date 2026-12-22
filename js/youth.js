// Under-18 training limits (domain training, 10 Dec 2026). Pure, unit tested (tests/domaintrain-training.test.mjs).
//
// Young people can and should lift (NSCA position statement, Faigenbaum 2009, doi:10.1519/JSC.0b013e31819df407;
// international consensus, Lloyd 2014, doi:10.1136/bjsports-2013-092952). Both say near-maximal loads (1–5 rep sets)
// belong to experienced teenagers under qualified supervision, and loads go up in small steps (about 5–10%). The app
// can't supervise, so for anyone under 18:
//   - loaded sets start at 6 reps or more (a 3–5 rep set becomes 6–8) [J];
//   - a weight increase is at most 10% of the last weight, using micro plates when that is smaller [J];
//   - bodyweight sets stop 2–3 reps short of failure, not 1–2 (youthNote) [J].
// Bodyweight, plyometric, running and timed work are left as they are (jumps and sprints have their own rules).
import { liftClass } from './progression.js';

export const YOUTH = Object.freeze({ minReps: 6, maxStep: 0.1, reps: '6-8' });
// 23 Dec 2026 (audit finding 1): a profile with NO age on file gets these limits too, the stricter of the two rule
// sets [J], until an age is added (Home asks once, js/laterq.js). An "18+" sign-up band counts as adult. No profile at
// all (a library call) is unchanged.
export const isYouth = p => (+p?.age > 0 ? +p.age < 18 : !!p && typeof p === 'object' && p.ageBand !== '18+');

const SPEC = /^(\d+)(?:-(\d+))?$/;
/** Reps text for a loaded exercise in a youth plan: under 6 becomes "6-8"; anything else unchanged. */
export function youthReps(x, reps) {
  if (!x || x.kind || !liftClass(x)) return reps; // bodyweight, plyo, run, timed: unchanged
  const m = SPEC.exec(String(reps ?? '').trim()); if (!m) return reps;
  return +m[1] < YOUTH.minReps ? YOUTH.reps : reps;
}
/** Note text for an under-18: sets end further from failure, "1–2 reps short" becomes "2–3 reps short" [J] (bodyweight
 *  muscle building, js/bodybuild.js; technique first, as the youth position statements above advise). */
export const youthNote = note => typeof note === 'string' ? note.replace(/1–2 reps short of failure/g, '2–3 reps short of failure') : note;
/** A day's items for this person: unchanged for adults; for under-18s, heavy rep targets raised to 6–8 and sets kept
 *  2–3 reps short of failure. */
export function youthItems(items, lib, profile) {
  if (!isYouth(profile)) return items;
  return items.map(it => {
    const r = youthReps(lib[it[0]], it[2]), n = youthNote(it[4]);
    return r === it[2] && n === it[4] ? it : [it[0], it[1], r, it[3], n, ...it.slice(5)].slice(0, Math.max(it.length, 3));
  });
}
