// Rep ranges for bodyweight and low-load exercises (QK, 2026-12-09: "Workout gave 6 reps of glute bridge as a main
// set; I can easily do 50. Why 6?"). Heavy-strength ranges (3-6 reps) only make sense when a weight is added and set
// near the limit. Without a load the same few reps are a warm-up, so these exercises get a bodyweight range instead.
// A programme slot can ask for '3-5' (athlete strength block), or a swap can put a glute bridge where a barbell hip
// thrust was; both land here. Pure; tested by tests/reprange.test.mjs.
//
//   easy bodyweight / band / bench work (glute bridge, calf raise, band external rotation...): at least 12-20
//   harder bodyweight work (push-ups, split squats, step-ups, lunges, Cossack squats): at least 8-12
//   one side at a time ('8/side'): at least 10-15 a side for the easy ones (8/side is already fine for control work)
// Left alone: anything with a weight (barbell, dumbbells, machine...), and bodyweight moves that are hard at low reps
// on purpose: Nordic curls, pull-ups and chin-ups, dips, pistols, jumps and throws (power work), isometric holds,
// Pilates (slow, few reps by design), timed or distance work.

import { BODY_HARDER } from './bodybuild.js';

const LOADED = ['Barbell', 'EZ bar', 'Dumbbells', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Kettlebells', 'Plate', 'Sandbag', 'Sled', 'Medicine ball'];
const NOT_LOW = ['Pull-up bar', 'Dip bars', 'Ab wheel', 'Rower', 'SkiErg', 'Treadmill', 'Exercise bike', 'Court', 'Hammer', 'Other'];
// McGill's curl-up and bird dog: few reps on purpose, each held for 8 to 10 s. Never 12-20 quick ones, never near failure,
// and no extra reps each week. (29 Dec 2026: the rule for glute bridges had turned 6 slow holds into 12.)
export const HELD_REPS = Object.freeze(['mcgillCurlUp', 'birdDog']);
// Hard at low reps on purpose, or not a rep-count exercise at all.
const HARD = /nordic|pull.?up|chin.?up|\bdips?\b|pistol|handstand|muscle.?up|copenhagen|\biso|isometric|jump|bound|hop|throw|slam|sprint|plank|hold|rollout|dragon|lever|planche|archer|one.?arm push|clap|plyo/i;
// Bodyweight but still demanding: a moderate range, not 12-20.
const MODERATE = /push.?up|bulgarian|split squat|step.?up|cossack|lunge|pike|inverted row|single.?leg (squat|deadlift|rdl)|shrimp|skater squat|sissy/i;

export const EASY = { lo: 12, hi: 20, below: 10 }, SIDE = { lo: 10, hi: 15, below: 8 }, MID = { lo: 8, hi: 12, below: 8 };
const SPEC = /^\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*(\/side|\/leg|\/arm| each side| each leg| each arm)?\s*$/;

/** 'easy' | 'moderate' | null (null: has a load, or is meant to be hard at low reps, or isn't counted in reps). */
export function lowLoad(x) {
  if (!x) return null;
  const kind = x.kind || 'gym';
  if (kind !== 'gym') return null; // plyo, olympic, run, hyrox, stretch, cardio, pilates keep their own doses
  if (HELD_REPS.includes(x.id)) return null;
  if (LOADED.includes(x.equipment) || NOT_LOW.includes(x.equipment)) return null;
  if (x.hold || ['hold', 'timer', 'intervals', 'stopwatch'].includes(x.coach)) return null;
  const words = `${x.id} ${x.name}`;
  if (HARD.test(words)) return null;
  return MODERATE.test(words) || x.pattern === 'pushUp' ? 'moderate' : 'easy';
}

/** The rep target for a low-load exercise: the programme's own when it is already high enough, else a bodyweight range. */
export function fitReps(x, reps) {
  const tier = lowLoad(x); if (!tier) return reps;
  const m = SPEC.exec(String(reps ?? '')); if (!m) return reps; // '30s', '1 km', '6 rounds'...
  const hi = +(m[2] || m[1]), side = m[3] || '';
  const r = tier === 'moderate' ? MID : side ? SIDE : EASY;
  return hi < r.below ? `${r.lo}-${r.hi}${side}` : reps;
}

/** A programme item [id, sets, reps, rest, note?] with its reps fitted (the same array when nothing changes). */
export function fitItem(it, lib) {
  if (!Array.isArray(it) || !lib) return it;
  const reps = fitReps(lib[it[0]], it[2]);
  return reps === it[2] ? it : [it[0], it[1], reps, ...it.slice(3)];
}

// Once the top of the range is easy on every set, a harder version is the next step (not just more reps).
export const HARDER = Object.freeze({
  gluteBridge: 'Single-leg Glute Bridge, or a loaded Hip Thrust',
  singleLegBridge: 'a loaded Hip Thrust',
  inclinePushUp: 'Push-ups from the floor',
  pushUp: 'Push-ups with your feet raised, or a loaded Bench Press',
  ...BODY_HARDER, // bodyweight muscle building (js/bodybuild.js)
});
