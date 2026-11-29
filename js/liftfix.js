// What is holding a lift back, read from the video, and what to do about it.
// The camera sees joints and the bar: where they are, how fast they move, and where in the lift the bar slows most
// (the sticking point). It does not see which muscle is working. So this file says what the movement shows, what
// coaches usually find behind it, and one cue, one drill and one or two extra exercises to try. The links from a
// sticking point to a weak muscle are coaching practice, not trial findings, and the app says so.
// Pure, unit tested (tests/liftfix.test.mjs).

/**
 * Where the bar slows most on the way up. points = [{ t (ms), y }] for one rep, y in any unit, smaller = higher
 * (image coordinates). Looks only at the lift (from the lowest point to the top).
 * @returns { third: 'bottom'|'middle'|'top', slowest: 0..1 (how far up), ratio: slowest speed ÷ average speed } or null
 */
export function stickingPoint(points) {
  const p = (points || []).filter(q => Number.isFinite(q.t) && Number.isFinite(q.y)); if (p.length < 8) return null;
  let lo = 0; for (let i = 1; i < p.length; i++) if (p[i].y > p[lo].y) lo = i;      // lowest position (largest y)
  let hi = lo; for (let i = lo; i < p.length; i++) if (p[i].y < p[hi].y) hi = i;       // highest after it
  const up = p.slice(lo, hi + 1), range = p[lo].y - p[hi].y, dur = up.length ? up[up.length - 1].t - up[0].t : 0;
  if (up.length < 6 || !(range > 0) || !(dur > 0)) return null;
  // Speed in 5 equal slices of the distance, so a pause shows up where it happens.
  const N = 5, times = Array(N).fill(0);
  for (let i = 1; i < up.length; i++) { const frac = (p[lo].y - (up[i].y + up[i - 1].y) / 2) / range, k = Math.max(0, Math.min(N - 1, Math.floor(frac * N))); times[k] += up[i].t - up[i - 1].t; }
  const avg = dur / N; let worst = 0; for (let k = 1; k < N; k++) if (times[k] > times[worst]) worst = k;
  const slowest = (worst + 0.5) / N;
  return { third: slowest < 1 / 3 ? 'bottom' : slowest < 2 / 3 ? 'middle' : 'top', slowest: Math.round(slowest * 100) / 100, ratio: Math.round(avg / (times[worst] || avg) * 100) / 100, even: times[worst] < avg * 1.35 };
}
/** The sticking point across a set: the third where most reps slow, from the later (harder) reps. */
export function setSticking(reps) {
  const s = (reps || []).map(stickingPoint).filter(Boolean); if (s.length < 2) return s[0] || null;
  const late = s.slice(-Math.max(2, Math.ceil(s.length / 2))), count = { bottom: 0, middle: 0, top: 0 };
  for (const x of late) if (!x.even) count[x.third]++;
  const third = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  return third[1] ? { third: third[0], reps: third[1], of: late.length, even: false } : { third: null, even: true, of: late.length };
}

const fix = (shows, often, cue, drill, add) => ({ shows, often, cue, drill, add });
/** What a slow part of each lift usually means. `add` = library exercise ids. */
export const STICKING = Object.freeze({
  squat: {
    bottom: fix('You slow most just out of the bottom.', 'Often: losing tightness at the bottom, or the legs not yet strong in the deepest position.', 'Stay tight at the bottom and drive up through the whole foot.', 'Pause squats: 2 seconds at the bottom, with 70–80% of your working weight.', ['xBoxSquat', 'frontSquat', 'bulgarian']),
    middle: fix('You slow most halfway up.', 'Often: the hips rising faster than the chest, so the back takes over from the legs.', 'Chest and hips rise together. Push your back up into the bar.', 'Tempo squats: 3 seconds down, no bounce, steady up.', ['frontSquat', 'legPress', 'hipThrust']),
    top: fix('You slow most near the top.', 'Often: finishing with the hips. This is the least common place to be stuck in a squat.', 'Squeeze your glutes and stand tall.', 'Hip thrusts after squats.', ['hipThrust', 'rdl']),
  },
  deadlift: {
    bottom: fix('The bar is slowest off the floor.', 'Often: the start position (hips too high or too low, bar away from the shins) or not using the legs to begin the lift.', 'Shins to the bar, chest up, then push the floor away.', 'Paused deadlifts: stop 5 cm off the floor for 2 seconds.', ['yRomanianDeadliftFromDeficit', 'frontSquat', 'legPress']),
    middle: fix('The bar slows around the knees.', 'Often: the bar drifting away from the legs, or the upper back rounding.', 'Drag the bar up your legs. Squeeze your armpits.', 'Deadlifts paused at the knee, or Romanian deadlifts.', ['rdl', 'dbRow', 'latPulldown']),
    top: fix('You slow most at the finish.', 'Often: the hips not coming through. Glutes and grip are the usual limits here.', 'Drive your hips to the bar and stand tall. Do not lean back.', 'Hip thrusts and pulls from blocks or pins at knee height.', ['hipThrust', 'rdl', 'farmerCarry']),
  },
  bench: {
    bottom: fix('The bar is slowest off the chest.', 'Often: losing tightness at the bottom (shoulder blades and feet), or the chest not yet strong at full stretch.', 'Shoulder blades back and down, feet planted, and press yourself away from the bar.', 'Paused bench: 2 seconds on the chest.', ['xBarbellFloorPress', 'dbBench', 'dbFly']),
    middle: fix('The bar slows halfway up.', 'Often: elbows flaring too early, or the shoulders taking over.', 'Keep your elbows under the bar and push back towards the rack.', 'Pin or spoto press: stop just above the chest.', ['inclinePress', 'press', 'dbBench']),
    top: fix('You slow most near lockout.', 'Often: the triceps. This is the usual limit at the top.', 'Finish by straightening your arms hard.', 'Close-grip bench after your main sets.', ['closeGrip', 'xTricepsDip', 'pushdown']),
  },
});

/** What each joint fault usually means and how to work on it. Keys are the rule ids in js/exercises.js. */
export const FAULTS = Object.freeze({
  sq_valgus: fix('Your knees move inwards on the way up.', 'Often: hips not yet strong enough to hold the knees out under load, or the weight is too heavy for now.', 'Push your knees out over your little toes.', 'Squats with a light band above the knees; slow the way down.', ['bandedWalk', 'bulgarian', 'hipThrust']),
  sq_heels: fix('Your heels lift.', 'Often: stiff ankles, or a stance that is too narrow.', 'Whole foot on the floor. Sit down between your heels.', 'Ankle rocks against a wall, 2 x 10 each side, before squatting. A small heel lift under the heels is a fair short-term fix.', ['gobletSquat', 'calfRaise']),
  sq_chest: fix('Your chest drops forward.', 'Often: the upper back or trunk giving way, or the bar sitting too high for your build.', 'Chest proud, elbows under the bar.', 'Front squats or goblet squats, which punish a dropped chest.', ['frontSquat', 'gobletSquat', 'plank']),
  sq_depth: fix('You stop above parallel.', 'Often: too much weight, or hips and ankles that are stiff in that position.', 'Sit down until your hips are level with your knees.', 'Squat to a box at the right height with less weight, then take the box away.', ['gobletSquat', 'xBoxSquat']),
  sq_hips_first: fix('Your hips rise before your chest.', 'Often: the legs giving the work to the back when it gets heavy.', 'Chest and hips rise together.', 'Tempo squats and front squats.', ['frontSquat', 'legPress', 'xBoxSquat']),
  sq_shift: fix('You shift to one side.', 'Often: one leg stronger than the other, or one hip or ankle stiffer.', 'Even pressure through both feet.', 'Single-leg work, weaker side first.', ['bulgarian', 'stepDown', 'xDumbbellSplitSquat']),
  dl_hips_first: fix('Your hips shoot up before the bar moves.', 'Often: starting with the hips too low, or the legs not driving the start.', 'Chest and hips rise together. Push the floor away.', 'Paused deadlifts just off the floor.', ['yRomanianDeadliftFromDeficit', 'frontSquat', 'rdl']),
  rdl_bar: fix('The bar drifts away from your legs.', 'Often: the lats not holding the bar in.', 'Drag the bar up your legs.', 'Straight-arm pulldowns before deadlifts, and slow Romanian deadlifts.', ['rdl', 'latPulldown', 'dbRow']),
  rdl_arms: fix('Your arms bend in the pull.', 'Often: trying to lift with the arms. Arms are hooks.', 'Long arms. Let the legs and hips do it.', 'Deadlifts with a slow first 10 cm.', ['rdl', 'farmerCarry']),
  bp_butt: fix('Your hips lift off the bench.', 'Often: feet too far back, or using the lift of the hips to finish heavy reps.', 'Hips stay down. Push your feet into the floor, not up.', 'Lighter sets with feet flat and planted wider.', ['xBarbellFloorPress', 'dbBench']),
  bp_scap: fix('Your shoulders roll forward.', 'Often: losing the set-up as you tire.', 'Shoulder blades back and down, all the way through.', 'Paused bench with a deliberate re-set every rep; more rowing.', ['dbRow', 'facePull', 'xBarbellFloorPress']),
  bp_depth: fix('The bar stops above your chest.', 'Often: too much weight, or guarding a shoulder.', 'Touch your chest lightly every rep.', 'Paused bench with less weight. Shoulder pain here means see a physio.', ['xBarbellFloorPress', 'dbBench']),
});
export const LIFT_OF = Object.freeze({ squat: 'squat', rdl: 'deadlift', deadlift: 'deadlift', bench: 'bench' });
export const HONEST = 'The camera sees your joints and the bar, not your muscles. "Often" is what coaches usually find behind this picture; try the fix for 3–4 weeks and re-film.';

/**
 * The one or two things most worth fixing, from a set.
 * @param o { pattern (exercise pattern key), faults: { id: count }, reps, sticking: from setSticking(), drift (fraction of torso), have: id => boolean }
 */
export function diagnose(o) {
  const lift = LIFT_OF[o.pattern]; if (!lift) return [];
  const out = [], have = o.have || (() => true), pick = ids => ids.filter(have).slice(0, 2);
  const faults = Object.entries(o.faults || {}).filter(([id, n]) => FAULTS[id] && n > 0).sort((a, b) => b[1] - a[1]);
  for (const [id, n] of faults.slice(0, 1)) { const f = FAULTS[id]; if (!o.reps || n / o.reps >= 0.3) out.push({ kind: 'joint', id, title: f.shows, often: f.often, cue: f.cue, drill: f.drill, add: pick(f.add), seen: `${n} of ${o.reps || n} reps` }); }
  const st = o.sticking;
  if (st && !st.even && st.third && STICKING[lift][st.third]) { const f = STICKING[lift][st.third]; out.push({ kind: 'speed', id: `stick_${st.third}`, title: f.shows, often: f.often, cue: f.cue, drill: f.drill, add: pick(f.add), seen: st.reps ? `${st.reps} of your last ${st.of} reps` : '' }); }
  if (lift !== 'bench' && o.drift > 0.25 && !out.some(x => x.id === 'rdl_bar')) out.push({ kind: 'path', id: 'drift', title: 'The bar wanders forward and back instead of travelling straight up.', often: 'Often: the weight moving towards your toes or heels during the lift.', cue: 'Keep the bar over the middle of your foot.', drill: 'Film from the side with lighter weight and watch the line.', add: [], seen: `${Math.round(o.drift * 100)}% of your torso length` });
  return out.slice(0, 2);
}
