// Weights for the main barbell lifts, week by week (QK, 29 Dec 2026: enter your lifts and 12 weeks fill in; "Yes, build it").
//
//   1. A recent hard set gives an estimated max: weight × 36 / (37 − reps − reps left) (Brzycki). It was the closest formula
//      up to 10 reps on the bench in 220 men (Mayhew 1995, PMID 7500624), and a 5-rep set predicts best (Reynolds 2006,
//      doi:10.1519/R-15304.1). Both read as abstracts.
//   2. The plan works from a little less than that: 95 %, or 90 % when it came from more than 6 reps. [J; coaching habit]
//   3. Every weight comes from reps + reps left: 3, 2, then 1 left, then an easy week. That is about 90, 94 and 97 % of
//      what they can lift for those reps. [J, approved by QK 29 Dec 2026; no trial of this wave was found]
//   4. Logged sets move the max (walk). A typed weight alone does not.
//
// Not for beginners, under-18s or anyone held back (the caller decides), nor for 10 × 10 plans. Every number marked [J] is
// judgement. Pure: no DOM, storage or clock. Tests: tests/loadplan.test.mjs.
import { sessionsOf, onTime, judge, floorLoad, liftClass } from './progression.js';

export const LIFTS = Object.freeze(['squat', 'frontSquat', 'xBoxSquat', 'benchPress', 'closeGrip', 'xInclineBarbellBenchPress', 'deadlift', 'press', 'xSeatedBarbellPress']);
export const LEFT = Object.freeze([3, 2, 1, null]); // reps left, week 1 to 4; week 4 is easy
export const RULES = Object.freeze({ fresh: 0.95, far: 0.9, easy: 0.83, ignore: 0.02, half: 0.5, up: { 'big-upper': 0.025, 'big-lower': 0.05 }, clean: 0.01, search: 0.1, miss: 0.95, twice: 0.9, hard: 0.97, breakDays: 21, breakCut: 0.9, longDays: 90, longCut: 0.8, jump: 1.25, low: 0.55 }); // [J]
const DAY = 864e5, pos = n => Number.isFinite(n) && n > 0;

/** Estimated max from one set. left: reps left (at most 3 count). null when it cannot be read. */
export function maxFrom(kg, reps, left = 0) {
  if (!pos(kg) || !pos(reps) || reps > 15) return null;
  const n = Math.min(12, reps + Math.min(3, Math.max(0, +left || 0)));
  return n <= 1 ? kg : kg * 36 / (37 - n);
}
/** Share of the plan's max that leaves `left` reps after `reps`. */
export const shareFor = (reps, left) => (37 - Math.min(16, reps + left)) / 36;
/** The plan's max from a set they typed. */
export const typedMax = s => { const m = maxFrom(s?.kg, s?.reps); return m == null || s.reps > 10 ? null : m * (s.reps <= 6 ? RULES.fresh : RULES.far); };

/** Why a typed set cannot be used, or ''. best: a lift this heavy for this body is a typing slip [J]; logged: the max from their own sets. */
const TOP = Object.freeze({ 'big-lower': 4, 'big-upper': 3 }), BAR = 20;
export function typedProblem(ex, s, { weightKg = null, logged = null, reps = 5 } = {}) {
  const top = maxFrom(s?.kg, s?.reps); if (!top) return 'read';
  if (top > (weightKg > 0 ? Math.max(100, weightKg * TOP[CLS[ex] || 'big-upper']) : 400) || (logged > 0 && top > logged * 1.6)) return 'heavy';
  return typedMax(s) * shareFor(reps, 0) < BAR ? 'light' : '';
}
const known = r => r != null && r !== 2.5; // "Good" is not a number of reps
/**
 * The plan's max after everything logged, oldest first. told: { kg, reps, at } they typed (it starts again from there).
 * @returns {{ max, at, from: 'told'|'log' }|null}
 */
export function walk(sets, ex, { told = null, now = Infinity } = {}) {
  const cls = CLS[ex] || 'big-upper', seed = typedMax(told); let max = null, at = 0, from = null, stepAt = 0, missed = 0, low = [], sure = !!seed; // sure: the number has been tested by a typed lift, a hard answer or a missed rep
  if (seed) { max = seed; at = told.at || 0; from = 'told'; }
  for (const d of onTime(sessionsOf(sets, ex).filter(d => (d[0].at || 0) <= now))) { // an old day added after a newer one never moves today's weight
    const t = d[0].at || 0; if (seed && t < (told.at || 0)) continue;
    const gap = at ? (t - at) / DAY : 0; at = Math.max(at, t);
    if (max && gap >= RULES.longDays) { max = null; sure = false; } else if (max && gap >= RULES.breakDays) max *= RULES.breakCut;
    const target = +d[0].target || Math.min(...d.map(s => s.reps)), j = judge(d, { reps: target }), work = d.filter(s => s.kg >= j.kg * 0.95);
    const rated = work.filter(s => known(s.rir)).map(s => +s.rir), left = rated.length ? Math.min(...rated) : null, short = target - Math.min(...work.map(s => s.reps));
    // Best proof of the day: answered sets with their reps left; unanswered ones count as nothing left.
    const est = Math.max(...work.map(s => maxFrom(s.kg, s.reps, known(s.rir) ? s.rir : 0) || 0)) || null; if (!est) continue;
    if (!max) { // first time: an unanswered clean set is read as the plan's own 3 left, so the next weeks do not start below it
      max = short > 0 ? est * RULES.fresh : left == null ? maxFrom(j.kg, j.worst, 3) : est * (left >= 3 ? 1 : RULES.fresh); from = 'log'; stepAt = t; continue; }
    const share = j.kg / max, planned = Math.round((37 - target) - share * 36); // reps the plan expected to be left at this weight
    low = share < RULES.low ? [...low, left == null ? maxFrom(j.kg, j.worst, 3) : est] : [];
    if (low.length >= 3) { max = Math.max(...low); low = []; missed = 0; continue; } // they keep choosing lighter weights
    if (short > 0 || (left != null && left < 4)) sure = true;
    if (short >= 2) { missed++; max *= missed >= 2 ? RULES.twice : RULES.miss; continue; }
    if (short === 1) { missed++; if (missed >= 2) max *= RULES.twice; continue; }
    missed = 0;
    const proven = short <= 0 ? maxFrom(j.kg, j.worst, 0) : null; // what they lifted, with nothing assumed in reserve
    if (proven > max * (1 + RULES.up[cls])) { max = Math.min(proven, max * RULES.jump); sure = true; stepAt = t; continue; } // far past the number typed: believe the bar, a quarter at a time
    if (left != null && left < 4 && planned >= 2 && left <= planned - 2) { max *= RULES.hard; continue; } // much harder than planned: next week stays about here
    const fine = j.cleanOk && !j.grind && j.sets >= (j.planSets || 1), easy = left != null && left >= 4 && planned <= 3;
    if (!sure && fine && easy) { max *= 1 + RULES.search; stepAt = t; continue; } // still looking for their weight
    if (stepAt && t - stepAt < 6 * DAY) continue; // one rise a week
    const cap = max * (1 + RULES.up[cls]), was = max;
    if (fine && (easy || (!sure && left == null && planned <= 3))) max = cap; // all done with 4 or more left, or a new number nobody has questioned
    else if (est > max * (1 + RULES.ignore)) max = Math.min(cap, max + (est - max) * RULES.half);
    else if (fine && 37 - target - share * 36 < 1.5 + 90 / max) max *= 1 + RULES.clean; // the hard week done as planned
    if (max > was) stepAt = t;
  }
  const off = max && at && Number.isFinite(now) ? (now - at) / DAY : 0; // time off counts on the first day back, not one session late
  if (off >= RULES.breakDays) max *= off >= RULES.longDays ? RULES.longCut : RULES.breakCut;
  return max && Number.isFinite(max) ? { max, at, from } : null;
}
const CLS = Object.freeze({ squat: 'big-lower', frontSquat: 'big-lower', xBoxSquat: 'big-lower', deadlift: 'big-lower' });

/** Is this lift on the weekly build-up? scheme: { sets, lo, hi } of today's plan. */
export const onWave = (ex, scheme, plan) => LIFTS.includes(ex) && !!scheme && scheme.lo <= 10 && scheme.sets <= 6 && plan?.level !== 'Beginner';

/** One week's weight in kg, rounded down to a loadable one. week 1-4; easy: a lighter week whatever the number. */
export function weekKg(max, reps, week, item, { unit = 'kg', micro = false, easy = false } = {}) {
  const left = easy ? null : LEFT[(Math.max(1, week) - 1) % 4], share = left == null ? shareFor(reps, 3) * RULES.easy : shareFor(reps, left);
  return Math.max(unit === 'lb' ? 45 * 0.45359237 : BAR, floorLoad(max * share, liftClass(item), unit, micro));
}
/** Today's prescription, in the same shape as progression.nextFor. null when there is no max to work from. */
export function prescribe(ex, item, sets, scheme, { week = 1, light = false, told = null, unit = 'kg', micro = false, now = Date.now() } = {}) {
  const today = new Date(now).setHours(0, 0, 0, 0), m = walk(sets, ex, { told, now: today - 1 }) || (typedMax(told) ? { max: typedMax(told), from: 'told' } : null);
  if (!m || m.max * shareFor(scheme.lo, 0) < BAR) return null; // even the empty bar is too much for these reps: the older rule finds a start
  const easy = light || week === 4, left = LEFT[week - 1];
  return { kg: weekKg(m.max, scheme.lo, week, item, { unit, micro, easy }), reps: scheme.lo, sets: easy ? Math.max(1, Math.round(scheme.sets * 2 / 3)) : scheme.sets, mode: 'linear', cls: liftClass(item), max: m.max, left: easy ? null : left,
    action: easy ? 'light' : 'pct', why: easy ? 'Easy week: lighter weight, fewer sets.' : `Week ${week}: stop with about ${left} ${left === 1 ? 'rep' : 'reps'} left.` };
}

/**
 * The next `weeks` weeks for the plan's main lifts.
 * @param rows [{ ex, item, scheme }], maxes { ex: plan max }, week: where they are in the month (1-4)
 * @returns [{ ex, reps, sets, weeks: [{ n, kg, easy }] }]; the lift's hard week counts 1 % towards the next month, as walk does.
 */
export function ahead(rows, maxes, { week = 1, weeks = 12, unit = 'kg', micro = false, light = false } = {}) {
  return rows.filter(r => maxes[r.ex] > 0).map(r => { let max = maxes[r.ex]; const out = [];
    for (let i = 0; i < weeks; i++) { const w = (week - 1 + i) % 4 + 1; const easy = w === 4 || (light && i === 0); out.push({ n: i + 1, kg: weekKg(max, r.scheme.lo, w, r.item, { unit, micro, easy }), easy }); if (w === 3 && !easy) max *= 1 + RULES.clean; }
    return { ex: r.ex, reps: r.scheme.lo, sets: r.scheme.sets, weeks: out }; });
}
