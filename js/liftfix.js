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
  lu_valgus: fix('Your front knee moves inwards.', 'Often: the hip on that side not yet holding the knee out, or a step that is too narrow.', 'Keep your front knee over your middle toes.', 'Split squats with a light band pulling the knee in, so you push against it; slow the way down.', ['bandedWalk', 'bulgarian', 'hipThrust']),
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

/**
 * A coaching possibility for every form rule the camera checks (ids from js/exercises.js): what the lifter may not
 * be doing, said as a possibility, with the muscle or habit to think about. Shown only when the fault keeps showing.
 */
export const MAYBE = Object.freeze({
  // Squat
  sq_valgus: 'You may not be using your glutes to hold your knees out. Think "spread the floor" with your feet.',
  sq_heels: 'Your ankles may be stiff, or your weight may be drifting to your toes. Sit between your heels and keep the whole foot down.',
  sq_feet: 'Your stance may not suit your hips. Try feet a little wider with toes turned out slightly.',
  sq_shift: 'You may be favouring your stronger leg. Press evenly through both feet and squeeze the glute on the weaker side.',
  fsq_elbows: 'Your upper back may be letting go. Drive your elbows up and squeeze your shoulder blades.',
  sq_chest: 'You may not be bracing your core before you go down. Big breath into your belly, ribs down, then squat.',
  sq_depth: 'You may be cutting it short because the weight is heavy or the bottom feels unsteady. Go lighter and own the bottom.',
  sq_hips_first: 'Your legs may be handing the work to your lower back. Push through your quads and lead with your chest.',
  sq_lockout: 'You may not be finishing with your glutes. Squeeze them and stand all the way up.',
  // Lower back (3D tracking) and hinge finish
  sq_round: 'Your hips may run out of room at the bottom. Squat only as deep as your back stays flat, and brace before you go down.',
  rdl_round: 'Your hamstrings may be reaching their end before the bar is low enough. Stop where your back stays flat and push your hips back.',
  rdl_arch: 'You may be finishing with your lower back instead of your glutes. Squeeze your glutes to stand tall, ribs down.',
  // Hip thrust
  ht_arch: 'You may be lifting with your lower back instead of your glutes. Tuck your ribs, chin down, and squeeze your glutes at the top.',
  ht_feet_far: 'Your feet may be too far away, which moves the work to your hamstrings. Bring them in until your shins are upright at the top.',
  ht_feet_close: 'Your feet may be too close, which moves the work to your quads. Slide them out a little.',
  ht_lockout: 'You may not be squeezing your glutes at the top. Pause for one second with your hips fully up.',
  // Push-up
  pu_depth: 'You may be stopping where it gets hard. Chest to a fist from the floor; use your knees or an incline to keep the range.',
  pu_hands: 'Your hands may be too wide or too far forward, which loads the shoulders. Hands under your shoulders.',
  pu_sag: 'You may not be bracing your core or squeezing your glutes. Make your body one plank before each rep.',
  pu_pike: 'You may be lifting your hips to make it easier. Squeeze your glutes and keep a straight line.',
  // Deadlift and Romanian deadlift
  rdl_bar: 'You may not be using your lats to keep the bar close. Squeeze your armpits and drag the bar along your legs.',
  rdl_arms: 'You may be pulling with your arms. Keep them long; your hips and hamstrings do the lifting.',
  rdl_locked: 'Your knees may be locked, which takes your hamstrings and glutes out of it. Keep them soft.',
  rdl_squat: 'You may be bending your knees too much and turning it into a squat. Push your hips back and feel your hamstrings stretch.',
  rdl_short: 'You may be stopping before your hamstrings stretch. Go down until you feel them, with a flat back.',
  dl_hips_first: 'You may not be driving with your legs off the floor. Push the floor away and keep your chest up.',
  rdl_lockout: 'You may not be finishing with your glutes. Squeeze them and stand tall without leaning back.',
  // Lunge
  lu_stride: 'Your step may be too short or too long. Aim for both knees at about 90 degrees at the bottom.',
  lu_front_shin: 'Your front foot may be too close to the bench. Move it out until your knee stays over your foot at the bottom.',
  lu_valgus: 'You may not be using the outside of your hip to hold the front knee out. Keep the knee over your middle toes.',
  lu_torso: 'You may not be bracing your core. Stay tall, ribs over hips.',
  lu_depth: 'You may be stopping short. Lower until your back knee is just above the floor.',
  // Curl
  cu_squeeze: 'You may be stopping before your biceps fully shorten. Squeeze hard at the top for a moment.',
  cu_extend: 'You may not be lowering all the way. Straighten your arms each rep to work the full muscle.',
  cu_body: 'You may be leaning back to move the weight. Go lighter, or stand against a wall.',
  cu_swing: 'You may be using momentum, not your biceps. Elbows pinned to your sides, slow on the way down.',
  // Overhead press
  pr_stack: 'The bar may be travelling in front of you. Move your head through and finish with it over your shoulders and mid-foot.',
  pr_even: 'One arm may be doing more. Press both hands up at the same speed; dumbbells help even it out.',
  pr_lockout: 'You may not be finishing with your triceps and shoulders. Straighten your arms and shrug up slightly at the top.',
  pr_lean: 'You may not be bracing your core or squeezing your glutes, so your back arches. Ribs down, glutes tight.',
  // Row
  row_angle: 'Your torso may be too upright, which turns the row into a shrug. Hinge forward and hold it.',
  row_body: 'You may be using your back and hips to heave the weight. Stay still and pull with your elbows.',
  row_short: 'You may be stopping before your shoulder blades squeeze. Pull your elbows past your ribs and pause.',
  row_reach: 'You may not be letting your arms go long at the bottom. Reach fully to stretch your lats.',
  // Pull-up and pulldown
  vp_short: 'You may be pulling with your arms and stopping early. Drive your elbows down to your ribs and lift your chest.',
  vp_even: 'One side may be pulling harder. Think about both elbows moving together.',
  vp_hang: 'You may not be going back to a full hang. Straighten your arms each rep to use your lats through the whole range.',
  // Bench press
  bp_legs: 'You may not be using your legs. Plant your feet and push the floor away as you press.',
  rdl_head: 'You may be looking up as you hinge. Keep your head in line with your back.',
  pu_head: 'Your head may be dropping. Keep it in line with your body.',
  pl_head: 'Your head may be dropping or craning up. Keep it in line with your body.',
  tri_elbow: 'Your elbows may be moving. Keep your upper arms still and let only your forearms move.',
  oly_hips_low: 'Your hips may be starting below your knees. Set up like a deadlift: hips a little higher.',
  oly_shoulders: 'Your shoulders may be behind the bar at the start. Bring them over it.',
  oly_arms: 'Your arms may be bent at the start. Keep them long and straight.',
  oly_hips_first: 'Your hips may be rising before your chest off the floor. Keep the back angle until the bar passes your knees.',
  oly_bar_away: 'The bar may be swinging away from you. Keep it brushing your thighs.',
  oly_early_arms: 'You may be pulling with your arms too early. Let the hips finish first.',
  oly_extension: 'You may be dropping under before you fully extend. Stand all the way tall first.',
  bp_head: 'Your head may be lifting, which loosens your upper back. Keep it on the bench.',
  bp_depth: 'You may be stopping short of your chest. Lighter weight, touch every rep.',
  bp_butt: 'You may be lifting your hips to finish the rep. Keep them down and drive your feet into the floor.',
  bp_seat: 'You may be lifting off the seat to push. Keep your hips down and your back on the pad, and lighten the weight if needed.',
  bp_seat_head: 'Your head may be pushing forward. Keep it back against the pad and your chest up.',
  bp_scap: 'You may be letting your shoulder blades slide forward. Pin them back and down and keep your chest high.',
  bp_lockout: 'You may not be finishing with your triceps. Straighten your arms fully at the top.',
  // Dip
  dip_depth: 'You may be stopping high. Lower until your upper arms are level with the floor.',
  dip_deep: 'You may be going deeper than your shoulders like. Stop at upper arms level.',
  dip_lockout: 'You may not be finishing with your triceps. Straighten your arms at the top.',
  // Fly
  fly_bend: 'Your elbows may be bending and turning it into a press. Keep a soft, fixed bend and feel your chest stretch.',
  // Triceps extension
  tri_lockout: 'You may not be straightening your arms, so the triceps never fully shorten. Lock out and squeeze.',
  tri_body: 'You may be using your shoulders or body. Keep your upper arms still; only the forearms move.',
  // Lateral and front raise
  raise_low: 'You may be stopping low. Lift until your arms are level with your shoulders.',
  raise_high: 'You may be lifting too high, which brings in your traps. Stop at shoulder height.',
  raise_body: 'You may be leaning or shrugging to lift it. Go lighter and keep your shoulders down.',
  raise_swing: 'You may be swinging the weights. Slow down; lead with your elbows.',
  rr_low: 'You may be stopping short of the range you have. Lift a little higher if it stays comfortable; don\'t push into sharp pain.',
  rr_lean: 'You may be leaning your body to get the arm higher. Stand tall and lift only as high as the shoulder goes.',
  rr_body: 'You may be rocking your body to lift the arm. Slow down and keep your body still.',
  rr_elbow: 'You may be bending the elbow as the arm goes up. Keep the arm long, thumb pointing up.',
  // Calf raise, crunch, leg raise
  calf_high: 'You may not be rising all the way onto your toes. Pause at the top and squeeze your calves.',
  cr_short: 'You may be pulling with your neck or stopping early. Curl your ribs towards your hips and breathe out.',
  lr_high: 'You may be using your hip flexors and swinging. Press your lower back down and lift slowly with your abs.',
  // Machines
  ke_lockout: 'You may not be straightening your knees. Squeeze your quads at the top for a moment.',
  kf_short: 'You may be stopping short. Bring your heels all the way in and squeeze your hamstrings.',
  kf_extend: 'You may be letting the weight drop. Lower slowly to a full stretch.',
  // Plank
  pl_sag: 'You may not be bracing your core or squeezing your glutes. Tuck your tail slightly and pull your ribs down.',
  pl_pike: 'You may be lifting your hips to rest. Lower them until shoulders, hips and heels are in one line.',
});
export const GOOD_SET = Object.freeze(['Good set. Nothing to change.', 'Clean reps. Keep doing exactly that.', 'That looked right. Same again next set.']);

/**
 * One coaching tip from a set on any camera-checked exercise, or null when the set was fine.
 * A fault counts when it showed in at least 30% of the reps (and at least 2 reps).
 * @param rules [{ id, cue }] the exercise's rules; faults { id: count }
 */
export function tipFor(rules, faults, reps) {
  if (!(reps > 0)) return null;
  const top = Object.entries(faults || {}).filter(([id, n]) => n >= 2 && n / reps >= 0.3 && MAYBE[id]).sort((a, b) => b[1] - a[1])[0];
  if (!top) return null;
  const rule = (rules || []).find(r => r.id === top[0]);
  return { id: top[0], seen: `${top[1]} of ${reps} reps`, cue: rule?.cue || '', maybe: MAYBE[top[0]] };
}
