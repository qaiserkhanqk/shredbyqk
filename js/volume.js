// Weight lifted: per workout, week, month and lifetime, plus the bests that make a workout feel like a win.
// Volume = weight × reps for every logged set with a weight (the weight as entered; for dumbbells, one dumbbell).
// Bodyweight moves count as reps, not kg, so nobody's total is inflated by a guess.
// Efficient by design: rollup() keeps running totals in S.totals and only reads sets it hasn't seen, so a client
// with years of history costs the same as one with a week. Pure functions, unit tested (tests/volume.test.mjs).
import { e1rm } from './progression.js';
import { biggest } from './lift-compare.js';
import { formCoverage, FORM_COVERAGE } from './formscore.js';

const DAY = 864e5;
const real = s => s && !s.demo && s.type !== 'W'; // warm-up sets are not counted (2026-12-04)
export const setKg = s => (real(s) && s.kg > 0 && s.reps > 0 ? s.kg * s.reps : 0);
const pad = n => String(n).padStart(2, '0');
const local = t => new Date(t);
export const dayKey = t => { const d = local(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const monthKey = t => dayKey(t).slice(0, 7);
export function weekKey(t) { const d = local(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(d.getTime()); }

/** "That's 2 Suzuki Mehrans": the biggest real object they lifted at least once (sourced weights, rounded down). */
export const equivalent = kg => biggest(kg);

/**
 * Everything for the "workout complete" screen. sets: this workout's sets (same day), history: all earlier sets.
 * Returns totals, PRs (heaviest weight, best estimated 1-rep max, most reps at a weight), comparisons with the
 * last time they did this workout, and the number of this workout ever.
 */
export function workoutSummary(sets = [], history = [], { lib = {}, workoutsBefore = 0 } = {}) {
  sets = uniqueSets(sets); history = uniqueSets(history);
  const kg = sets.reduce((a, s) => a + setKg(s), 0), reps = sets.reduce((a, s) => a + (s.reps || 0), 0);
  const exs = [...new Set(sets.map(s => s.ex))];
  const t0 = Math.min(...sets.map(s => s.at)), t1 = Math.max(...sets.map(s => s.at));
  const minutes = sets.length > 1 ? Math.max(1, Math.round((t1 - t0) / 60000) + 2) : null;
  const prs = [];
  for (const ex of exs) {
    const mine = sets.filter(s => s.ex === ex && s.kg > 0 && s.reps > 0), before = history.filter(s => s.ex === ex && s.kg > 0 && s.reps > 0);
    if (!mine.length || !before.length) continue; // first time: a baseline, not a PR
    const name = lib[ex]?.name || mine[0].name || ex;
    const top = Math.max(...mine.map(s => s.kg)), prevTop = Math.max(...before.map(s => s.kg));
    const best1 = Math.max(...mine.map(s => e1rm(s.kg, s.reps))), prev1 = Math.max(...before.map(s => e1rm(s.kg, s.reps)));
    if (top > prevTop) prs.push({ ex, name, kind: 'weight', text: `Heaviest ever: ${top} kg`, value: top, was: prevTop });
    else if (best1 > prev1 + 0.5) prs.push({ ex, name, kind: 'e1rm', text: `Strongest set ever (est. 1-rep max ${Math.round(best1)} kg)`, value: Math.round(best1), was: Math.round(prev1) });
    else {
      const atTop = mine.filter(s => s.kg === top), r = Math.max(...atTop.map(s => s.reps)), prevR = Math.max(0, ...before.filter(s => s.kg === top).map(s => s.reps));
      if (prevR && r > prevR) prs.push({ ex, name, kind: 'reps', text: `Most reps at ${top} kg: ${r}`, value: r, was: prevR });
    }
  }
  // Same exercises last time → "+12% volume" (only when the comparison is like for like). "Last time" is the last
  // WORKOUT with that exercise (19 Dec 2026: was the last day, which merged a morning and an evening session).
  const lastOf = new Map();
  for (const s of history) if (exs.includes(s.ex) && s.at > (lastOf.get(s.ex)?.at || 0)) lastOf.set(s.ex, s);
  let prevKg = 0, compared = 0;
  for (const ex of exs) {
    const l = lastOf.get(ex); if (!l) continue;
    const id = workoutOf(l); prevKg += history.filter(s => s.ex === ex && workoutOf(s) === id).reduce((a, s) => a + setKg(s), 0);
    compared++;
  }
  const change = compared === exs.length && prevKg > 0 && kg > 0 ? Math.round((kg / prevKg - 1) * 100) : null;
  // Form from judged reps only, with its coverage (journey brief check 09, 19 Dec 2026: the same tally as Progress,
  // js/formscore.js formCoverage). No percentage when fewer than 5 reps, or fewer than half the counted reps, were judged.
  const fc = formCoverage(sets, { minReps: FORM_COVERAGE.finishMinReps });
  return {
    kg: Math.round(kg), reps, sets: sets.length, exercises: exs.length, minutes, prs, change, number: workoutsBefore + 1,
    form: fc.adequate ? fc.score : null, formCoverage: fc.counted ? { assessed: fc.assessed, counted: fc.counted } : null, equivalent: equivalent(kg),
  };
}

/** Milestones worth a bigger celebration: workout counts and lifetime kg. */
export const WORKOUT_MILESTONES = [1, 5, 10, 25, 50, 75, 100, 150, 200, 250, 300, 365, 500, 750, 1000];
export const KG_MILESTONES = [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2000000, 5000000];
export function milestones(before, after) {
  const out = [];
  for (const n of WORKOUT_MILESTONES) if (before.workouts < n && after.workouts >= n) out.push({ kind: 'workouts', n, text: n === 1 ? 'Your first workout with QK!' : `Workout number ${n}!` });
  for (const n of KG_MILESTONES) if (before.kg < n && after.kg >= n) out.push({ kind: 'kg', n, text: `${n >= 1000 ? (n / 1000).toLocaleString() + ' tonne' + (n > 1000 ? 's' : '') : n + ' kg'} lifted in total!` });
  return out;
}

/* ---------- Workout identity (journey brief check 08, 19 Dec 2026) ----------
 * A workout is its durable id (js/worklog.js identity.workoutId on every set; a watch or second-device copy names the
 * phone's workout in sameWorkoutAs), not its date. Older sets without an id: one workout per day, as before. Two
 * workouts on one day are two sessions and ONE active day. Before this, every same-day set was one workout, and the
 * Finish screen timed 08:00 squats to 17:00 bench as a 542-minute session. A set seen twice (an offline retry, a
 * restored copy) counts once by its sync key ex@at (js/setsync.js setKey). The day is the workout's intended day
 * (workoutDay, frozen when it started), so a session that crosses midnight stays on one day. */
const idOK = v => typeof v === 'string' && v.length > 0;
export const workoutOf = s => idOK(s?.sameWorkoutAs) ? s.sameWorkoutAs : idOK(s?.workoutId) ? s.workoutId : `legacy:${dayKey(s.at)}`;
export const setDay = s => (typeof s?.workoutDay === 'string' && /^\d{4}-\d\d-\d\d$/.test(s.workoutDay) ? s.workoutDay : dayKey(s.at));
const setSig = s => `${s.ex}@${+s.at}`; // the same key as js/setsync.js setKey
const noonOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
/** Real sets with one copy per set (ex@at). */
export function uniqueSets(list = []) {
  const seen = new Set(), out = [];
  for (const s of list) { if (!real(s)) continue; const k = setSig(s); if (seen.has(k)) continue; seen.add(k); out.push(s); }
  return out;
}
/** Sets grouped by workout: [{ id, sets, start, end, day }], oldest first. */
export function workoutsIn(list = []) {
  const by = new Map();
  for (const s of uniqueSets(list)) {
    const id = workoutOf(s); let g = by.get(id);
    if (!g) by.set(id, g = { id, sets: [], start: s.at, end: s.at, day: null });
    g.sets.push(s); g.start = Math.min(g.start, s.at); g.end = Math.max(g.end, s.at);
    if (!g.day && typeof s.workoutDay === 'string' && !idOK(s.sameWorkoutAs)) g.day = setDay(s);
  }
  for (const g of by.values()) g.day ||= dayKey(g.start);
  return [...by.values()].sort((a, b) => a.start - b.start);
}

export const TOTALS_VERSION = 2;
/**
 * Running totals, updated incrementally. S.totals = { v, upTo, kg, reps, sets, workouts, activeDays, days: {dayKey: kg},
 * weeks: {weekKey: {kg, reps, sets, days, workouts}}, months: {monthKey: {kg, reps, sets, days, workouts}}, wids }.
 * Only sets after `upTo` are read, so this is cheap to call after every set. workouts = distinct workout ids (see
 * above); days / activeDays = days with sets. Totals from before version 2 (a workout was a day) are recounted once.
 * Returns the same object (mutated) for convenience.
 */
export function rollup(S) {
  if (S.totals && S.totals.v !== TOTALS_VERSION) S.totals = null;
  const T = (S.totals ||= { v: TOTALS_VERSION, upTo: 0, kg: 0, reps: 0, sets: 0, workouts: 0, activeDays: 0, days: {}, weeks: {}, months: {}, wids: {} });
  T.wids ||= {};
  const fresh = uniqueSets((S.sessions || []).filter(s => real(s) && s.at > T.upTo)).sort((a, b) => a.at - b.at);
  const keysOf = new Map(); // day → [week, month], worked out once per day (20,000 sets stay fast)
  for (const s of fresh) {
    const dk = dayKey(s.at), id = idOK(s.sameWorkoutAs) ? s.sameWorkoutAs : idOK(s.workoutId) ? s.workoutId : `legacy:${dk}`;
    const known = id in T.wids, d = known ? T.wids[id] : (typeof s.workoutDay === 'string' && /^\d{4}-\d\d-\d\d$/.test(s.workoutDay) ? s.workoutDay : dk);
    let wm = keysOf.get(d); if (!wm) { const t = noonOf(d); keysOf.set(d, wm = [weekKey(t), monthKey(t)]); }
    const [w, m] = wm, newDay = !(d in T.days), kg = setKg(s);
    T.kg += kg; T.reps += s.reps || 0; T.sets++;
    if (!known) { T.wids[id] = d; T.workouts++; }
    if (newDay) { T.days[d] = 0; T.activeDays++; }
    T.days[d] += kg;
    for (const [bucket, k] of [[T.weeks, w], [T.months, m]]) {
      const b = (bucket[k] ||= { kg: 0, reps: 0, sets: 0, days: 0, workouts: 0 });
      b.kg += kg; b.reps += s.reps || 0; b.sets++; if (newDay) b.days++; if (!known) b.workouts = (b.workouts || 0) + 1;
    }
    T.upTo = s.at;
  }
  // Keep day-level detail (and the workout ids seen) for a year only; weeks and months are kept forever: a few bytes each.
  const cutoff = dayKey(Date.now() - 400 * DAY);
  for (const d of Object.keys(T.days)) if (d < cutoff) delete T.days[d];
  for (const [id, d] of Object.entries(T.wids)) if (d < cutoff) delete T.wids[id];
  return T;
}
/** Recount from scratch (after a set is edited or deleted). */
export function recount(S) { S.totals = null; return rollup(S); }
