// The programmes added so every goal has a plan for each level that should have one, in the gym and at home
// (QK, 28 Dec 2026). Waiting for QK's coaching review: docs/programmes-map.md and docs/programmes-evidence.md.
// Data only; js/programs.js adds these to PROGRAMS. The warm-up, McGill's Big Three, abs and the closing stretch are
// added when a session is built (js/routines.js, js/corework.js), so they are not written into a day here.
//
// Where the numbers come from. Abstracts read on PubMed on 28 Dec 2026. [J] = our judgement, for QK to decide.
//   Heavy work  about 80% of one-rep max or more, 2–3 or more sets, first in the session, twice a week or more:
//               ACSM position stand 2026, PMID 41843416, doi 10.1249/MSS.0000000000003897.
//   Size work   10 or more sets a week per muscle (same stand); more sets help with shrinking returns, and a set that
//               trains a muscle second-hand counts about half: Pelland 2026, PMID 41343037, doi 10.1007/s40279-025-02344-w.
//   Split       with equal weekly sets, a split and full-body days give the same result: Ramos-Campo 2024, PMID 38595233,
//               doi 10.1519/JSC.0000000000004774. So the split follows the days someone has [J].
//   Rest        over 60 s is a little better for size, little gained past 90 s: Singer 2024, PMID 39205815,
//               doi 10.3389/fspor.2024.1429789. 2–5 min on heavy lifts: NSCA (Pearson 2000, Strength Cond J 22(4):14–27).
//   Effort      size improves closer to failure, strength does not need it: Robinson 2024, PMID 38970765,
//               doi 10.1007/s40279-024-02069-2. The exact reps in reserve are [J].
//   Fat loss    eating less slows muscle gain but not strength: Murphy & Koehler 2022, PMID 34623696,
//               doi 10.1111/sms.14075. Do not cut sets just because food is lower: Roth 2022, PMID 35146569,
//               doi 10.1007/s00421-022-04896-5 (its authors call the evidence limited).
//   Olympic     technique first, then load, in blocks: NSCA position statement, Comfort 2023, PMID 36952649,
//               doi 10.1519/JSC.0000000000004476. 24 reps or fewer per lift for power: ACSM 2026.
//   Home        bands gave similar strength gains to weights (Lopes 2019, strength only) and push-ups similar size to a
//               light bench press over 8 weeks in a small trial (Kikuchi 2017): Lopes PMID 30815258,
//               doi 10.1177/2050312119831116; Kikuchi 2017, PMID 29541130, doi 10.1016/j.jesf.2017.06.003.
//   Lighter week  why is agreed, when is not: Bell 2023, PMID 37730925, doi 10.1186/s40798-023-00633-0. Week 4 of each month [J].

/** The three lifts a powerlifting or power building plan is built on. Used by the review PDF (tools/programmes/pdf.mjs) and the tests. */
export const MAIN_LIFTS = Object.freeze(['squat', 'benchPress', 'deadlift']);
/**
 * Share of the best single for a main lift, from its reps: { lo, hi } in %, or null for a timed set. Worked out from the
 * reps (Epley: 1 / (1 + reps / 30)) with 2–3 good reps left, so it stays right when a month changes the reps [J].
 * 4-6 reps gives 77–83%, near the 80% the ACSM 2026 stand asks for. For the review PDF only: the app's own weights come from js/progression.js.
 */
export function mainLoad(reps, rir = [2, 3]) {
  const m = /^(\d+)(?:-(\d+))?$/.exec(String(reps ?? '').trim()); if (!m) return null;
  const pct = n => Math.round(100 / (1 + n / 30)); return { lo: pct(+(m[2] || m[1]) + rir[1]), hi: pct(+m[1] + rir[0]) };
}

const d = (name, focus, items, extra = {}) => ({ name, focus, items, ...extra });
const absence = { after: 14, note: 'Back after 2 weeks or more off: carry on with the next session in the rotation. The first 2 to 4 sessions start at 75–90% of your old weights and build back up.' };
const recovery = { every: 4, sets: 0.67, note: 'Every 4th week is lighter: about two thirds of your sets at the same weights.' };
const RIR = (lo, hi) => `Stop each working set with ${lo}–${hi} good reps still in the tank. Never train to failure on the main lifts.`;
const EACH = 'Each leg', EASY = 'Easy effort: you can talk in full sentences. Bike, rower or a brisk walk all count.';

// Like-for-like swaps, by exercise. A home plan keeps only the ones its kit covers.
const SWAPS = {
  squat: ['hackSquat', 'legPress', 'gobletSquat'], frontSquat: ['gobletSquat', 'hackSquat'], benchPress: ['dbBench', 'machinePress'],
  deadlift: ['trapBarDeadlift', 'rdl'], bentRow: ['chestRow', 'dbRow'], press: ['dbShoulderPress', 'landminePress'], rdl: ['xStiffLeggedDumbbellDeadlift', 'hipThrust'],
  inclinePress: ['xNeutralGripInclineDumbbellPress', 'machinePress'], pullUp: ['latPulldown', 'chinUp'], chinUp: ['latPulldown', 'pullUp'], latPulldown: ['chinUp', 'pullUp'],
  cableRow: ['dbRow', 'chestRow'], chestRow: ['dbRow', 'cableRow'], dbRow: ['cableRow', 'chestRow', 'xBentOverDumbbellRow'], legPress: ['hackSquat', 'gobletSquat'], hackSquat: ['legPress', 'gobletSquat'],
  hipThrust: ['xBarbellGluteBridge', 'singleLegBridge'], bulgarian: ['xDumbbellSplitSquat', 'reverseLunge', 'chairBulgarian'], machinePress: ['dbBench', 'pushUp'], dbShoulderPress: ['xStandingDumbbellShoulderPress', 'landminePress'],
  closeGrip: ['pushdown', 'chestDip'], yClean: ['yPowerClean', 'yHangClean'], ySnatch: ['yPowerSnatch', 'yHangSnatch'], yPowerClean: ['yHangPowerClean', 'dbHangPowerClean'], yHangPowerClean: ['dbHangPowerClean'],
  yMuscleSnatch: ['dbSnatch'], yPowerSnatch: ['yHangSnatch', 'dbSnatch'], yOverheadSquat: ['frontSquat', 'gobletSquat'], ySplitJerk: ['yPowerJerk', 'yPushPress'], yPushPress: ['dbPushPress', 'press'],
  gobletSquat: ['xDumbbellSquat', 'xBodyweightSquat'], xDumbbellFloorPress: ['pushUp', 'deficitPushUp'], xBentOverDumbbellRow: ['dbRow', 'tableRow'], xStiffLeggedDumbbellDeadlift: ['singleLegRdl', 'singleLegBridge'],
  xStandingDumbbellShoulderPress: ['arnoldPress', 'pikePushUp'], xDumbbellSplitSquat: ['reverseLunge', 'chairBulgarian'], singleLegRdl: ['xStiffLeggedDumbbellDeadlift'], deficitPushUp: ['pushUp', 'xDumbbellFloorPress'],
  inclinePushUp: ['pushUp', 'xWideInclinePushUp'], tableRow: ['towelRow'], towelRow: ['tableRow', 'superman'], xBodyweightSquat: ['assistedPistol', 'wallSit'], archerPushUp: ['pushUp', 'xDeclinePushUp'],
  pseudoPlanchePushUp: ['pushUp', 'xDeclinePushUp'], elevatedPikePushUp: ['pikePushUp'], shrimpSquat: ['assistedPistol', 'chairBulgarian'], assistedPistol: ['chairBulgarian', 'xBodyweightSquat'], nordic: ['slidingLegCurl'], slidingLegCurl: ['singleLegBridge'],
};
const GYM_ONLY = new Set(['cableRow', 'chestRow', 'reverseLunge']);
const swapsFor = p => Object.fromEntries([...new Set(p.plan.flatMap(x => x.items.map(it => it[0])))].filter(id => SWAPS[id])
  .map(id => [id, SWAPS[id].filter(to => !(p.home && GYM_ONLY.has(to)) || (p.home === 'dumbbells' && to === 'reverseLunge'))]).filter(([, to]) => to.length));

const RANGE = 'Reach the top of the rep range on every set, then go up one small step and start again at the bottom.';
const REGULAR = ['returning', 'regular', 'advanced'];

const RAW = [
  // ---------- Build muscle ----------
  {
    id: 'pushPullLegs', name: 'Push Pull Legs', goal: 'Muscle building', goals: ['muscle'], level: 'Advanced', days: 6, weeks: 12,
    tagline: 'Push, pull and legs. High volume for experienced lifters.',
    method: 'High weekly volume, split so no single day gets too long. Heavier days come first in the week, lighter days later.',
    sets: 91, minutes: 55,
    experience: ['advanced'], effort: RIR(1, 2), progress: RANGE,
    plan: [
      d('Push A', 'Heavier: chest first', [['benchPress', 4, '6-8', 150], ['inclinePress', 3, '8-10', 120], ['dbShoulderPress', 3, '8-12', 90], ['lateralRaise', 3, '12-15', 60], ['xOverheadCableTricepsExtension', 3, '10-15', 60]]),
      d('Pull A', 'Heavier: back first', [['pullUp', 4, '6-10', 120], ['bentRow', 3, '6-8', 120], ['xChestSupportedTBarRow', 3, '10-12', 90], ['facePull', 2, '12-15', 60], ['barbellCurl', 3, '8-12', 60]]),
      d('Legs A', 'Heavier: squat first', [['squat', 4, '6-8', 180], ['rdl', 3, '8-10', 120], ['legPress', 3, '10-12', 120], ['lyingLegCurl', 3, '10-12', 75], ['calfRaise', 3, '10-15', 60]]),
      d('Push B', 'Lighter: shoulders first', [['press', 3, '6-8', 150], ['machinePress', 3, '8-12', 90], ['cableFly', 3, '12-15', 60], ['cableLateral', 3, '12-15', 60], ['pushdown', 3, '10-15', 60]]),
      d('Pull B', 'Lighter: width and arms', [['latPulldown', 4, '8-12', 90], ['chestRow', 3, '10-12', 90], ['rearDeltFly', 3, '12-15', 60], ['hammerCurl', 3, '10-12', 60]]),
      d('Legs B', 'Lighter: glutes and hamstrings', [['hipThrust', 4, '8-10', 120], ['hackSquat', 3, '10-12', 120], ['seatedLegCurl', 3, '10-15', 60], ['legExtension', 3, '12-15', 60], ['seatedCalf', 3, '12-15', 60]]),
    ],
  },
  {
    // 29 Dec 2026 (QK: "there should be a bodybuilding split as well"). A split and full-body training build the same
    // muscle at the same weekly sets [E] PMID 38595233, so this is a choice, not an upgrade. Each big muscle still gets
    // about 10 or more sets a week, counting work from other lifts as half [E] 41343037.
    id: 'bodySplit', name: 'Bodybuilding Split', goal: 'Muscle building', goals: ['muscle'], level: 'Intermediate', days: 5, weeks: 12,
    tagline: 'Chest, back, legs, shoulders, arms. One focus each day.',
    method: 'Each session starts with the biggest lift for that muscle, then moves to machines and cables. Slow lowering, rest-pause and drop sets come in on set weeks to save time and add variety.',
    sets: 79, minutes: 65,
    experience: REGULAR, effort: RIR(1, 3), progress: RANGE,
    plan: [
      d('Chest', 'Upper chest first', [['xInclineBarbellBenchPress', 4, '6-10', 150], ['dbBench', 3, '8-12', 120], ['pecDeck', 3, '10-15', 90], ['cableFly', 2, '12-15', 60]]),
      d('Back', 'Width, then thickness', [['latPulldown', 4, '8-12', 120], ['chestRow', 3, '8-12', 120], ['cableRow', 3, '10-12', 90], ['straightArmPulldown', 2, '12-15', 60]]),
      d('Legs', 'Quads and hamstrings', [['hackSquat', 4, '8-12', 150], ['rdl', 4, '8-10', 150], ['legPress', 3, '10-15', 120], ['legExtension', 3, '12-15', 75], ['seatedLegCurl', 4, '10-15', 75]]),
      d('Shoulders + calves', 'Side and rear shoulders', [['dbShoulderPress', 3, '8-12', 120], ['cableLateral', 4, '12-15', 60], ['rearDeltFly', 3, '12-15', 60], ['facePull', 2, '12-15', 60], ['seatedCalf', 4, '12-15', 60]]),
      d('Arms + glutes', 'Hip thrust, then biceps and triceps', [['hipThrust', 5, '8-12', 120], ['xInclineDumbbellCurl', 4, '8-12', 60, '', 'A'], ['xOverheadCableTricepsExtension', 4, '10-12', 75, '', 'A'], ['xRopeHammerCurl', 3, '10-15', 75], ['pushdown', 3, '10-15', 75], ['calfRaise', 2, '10-15', 60]]),
    ],
  },
  // ---------- Lose fat ----------
  {
    id: 'leanUpperLower', name: 'Lean Upper Lower', goal: 'Fat loss', goals: ['lose'], level: 'Intermediate', days: 4, weeks: 10,
    tagline: 'Upper and lower body days. Keep your muscle while you lose fat.',
    method: 'The weights stay heavy and the weekly sets stay up while you eat a little less. Fat loss comes from food and daily movement, not from lighter lifting.',
    sets: 62, minutes: 50,
    experience: ['regular', 'advanced'], effort: RIR(1, 3), progress: 'Go up a small step when every set reaches the top of its range. In a hard week, keeping the weight is a win.',
    plan: [
      d('Upper A', 'Heavier: bench and row', [['benchPress', 3, '5-8', 150], ['bentRow', 3, '6-8', 120], ['dbShoulderPress', 3, '8-12', 90], ['latPulldown', 3, '8-12', 90], ['cableCurl', 2, '10-15', 60], ['pushdown', 2, '10-15', 60]]),
      d('Lower A', 'Heavier: squat and hinge', [['squat', 3, '5-8', 180], ['rdl', 3, '6-10', 120], ['legExtension', 3, '12-15', 60], ['seatedLegCurl', 3, '10-15', 60], ['calfRaise', 3, '10-15', 60]]),
      d('Upper B', 'Lighter: incline and pull-up', [['inclinePress', 4, '8-12', 90], ['pullUp', 3, '6-10', 120], ['machinePress', 3, '10-12', 90], ['cableRow', 3, '10-12', 90], ['lateralRaise', 3, '12-15', 60]]),
      d('Lower B', 'Lighter: legs and glutes', [['legPress', 3, '10-12', 120], ['hipThrust', 4, '8-12', 90], ['bulgarian', 2, '8-12', 90, EACH], ['lyingLegCurl', 3, '10-12', 60], ['seatedCalf', 3, '12-15', 60]]),
    ],
  },
  {
    id: 'leanPushPullLegs', name: 'Lean Push Pull Legs', goal: 'Fat loss', goals: ['lose'], level: 'Advanced', days: 5, weeks: 10,
    tagline: 'Push, pull and legs, with heavy weights kept in while you lose fat.',
    method: 'The weights stay heavy while you eat a little less. On five days, one is easy cardio, which adds movement without tiring your legs for lifting.',
    sets: 66, minutes: 60,
    experience: ['advanced'], effort: RIR(1, 2), progress: 'Go up a small step when every set reaches the top of its range. In a hard week, keeping the weight is a win.',
    plan: [
      d('Push', 'Chest, shoulders, triceps', [['benchPress', 4, '5-8', 150], ['inclinePress', 3, '8-10', 120], ['dbShoulderPress', 3, '8-12', 90], ['lateralRaise', 3, '12-15', 60], ['pushdown', 3, '10-15', 60]], { kind: 'gym' }),
      d('Pull', 'Back, rear shoulders, biceps', [['pullUp', 4, '5-8', 120], ['chestRow', 4, '8-10', 90], ['latPulldown', 2, '10-12', 90], ['facePull', 3, '12-15', 60], ['xEzBarCurl', 3, '8-12', 60]], { kind: 'gym' }),
      d('Legs', 'Quads, hamstrings, calves', [['squat', 4, '5-8', 180], ['rdl', 4, '6-10', 120], ['legPress', 3, '10-12', 120], ['seatedLegCurl', 4, '10-15', 60], ['calfRaise', 3, '10-15', 60]], { kind: 'gym' }),
      d('Easy cardio', 'Easy bike, row or walk', [['bikeEasy', 1, '35 min', 0, EASY]], { kind: 'aerobic' }),
      d('Full body', 'Everything once more', [['frontSquat', 3, '6-8', 150], ['machinePress', 3, '8-12', 90], ['cableRow', 3, '8-12', 90], ['hipThrust', 4, '8-10', 90], ['cableLateral', 3, '12-15', 60]], { kind: 'gym' }),
    ],
  },
  // ---------- Powerlifting ----------
  {
    id: 'firstThreeLifts', name: 'First Three Lifts', goal: 'Powerlifting', goals: ['powerlifting'], level: 'Beginner', days: 3, weeks: 12,
    tagline: 'Learn the squat, bench and deadlift, one step at a time.',
    method: 'The three lifts, with enough back and leg work to support them. Rep ranges, not maximum attempts, while the technique settles.',
    sets: 38, minutes: 45,
    experience: ['starting', 'returning'], effort: RIR(2, 4), progress: RANGE,
    plan: [
      d('Squat + bench', 'Learn both lifts', [['squat', 3, '5-8', 180], ['benchPress', 3, '5-8', 180], ['cableRow', 3, '8-10', 90], ['lyingLegCurl', 3, '10-12', 75]]),
      d('Deadlift', 'Pull, then press', [['deadlift', 3, '4-6', 180], ['dbShoulderPress', 3, '8-10', 90], ['latPulldown', 3, '8-10', 90], ['xDumbbellSplitSquat', 3, '8-10', 90, EACH]]),
      d('Squat + bench 2', 'Lighter, same lifts', [['squat', 3, '6-8', 150], ['benchPress', 3, '6-8', 150], ['dbRow', 3, '8-10', 90], ['backExt', 3, '10-12', 60], ['facePull', 2, '12-15', 60]]),
    ],
  },
  {
    id: 'bigThreeBuilder', name: 'Big Three Builder', goal: 'Powerlifting', goals: ['powerlifting'], level: 'Intermediate', days: 4, weeks: 12,
    tagline: 'Heavy squat, bench and deadlift, each on its own day.',
    method: 'The heavy days open with one competition lift for crisp sets. A second lift builds it, then back work keeps the shoulders strong.',
    sets: 54, minutes: 50,
    experience: REGULAR, effort: RIR(2, 3), progress: 'The three lifts follow a four-week wave: build for three weeks, then a lighter week. Everything else goes up when you reach the top of its range.',
    plan: [
      d('Squat', 'Heavy squat', [['squat', 4, '4', 210], ['frontSquat', 3, '5', 150], ['lyingLegCurl', 3, '8-10', 75], ['cableRow', 3, '8-10', 90]]),
      d('Bench', 'Heavy bench', [['benchPress', 5, '4', 210], ['closeGrip', 3, '6', 150], ['dbRow', 4, '8-10', 90], ['lateralRaise', 3, '12-15', 60]]),
      d('Deadlift', 'Heavy pull, lighter squat', [['deadlift', 4, '3', 240], ['squat', 3, '6', 180], ['latPulldown', 3, '8-10', 90], ['backExt', 2, '10-12', 60]]),
      d('Bench 2', 'More bench, then press', [['benchPress', 4, '6', 150], ['press', 3, '6', 120], ['pullUp', 3, '6-8', 120], ['pushdown', 2, '10-15', 60], ['facePull', 2, '12-15', 60]]),
    ],
  },
  // ---------- Power building ----------
  {
    id: 'heavyThree', name: 'Heavy Three', goal: 'Power building', goals: ['powerbuild'], level: 'Intermediate', days: 3, weeks: 10,
    tagline: 'Heavy lifts first, then size work.',
    method: 'The main sessions start with heavy compounds, then move to 8–15 reps for size.',
    sets: 60, minutes: 70,
    experience: REGULAR, effort: RIR(1, 3), progress: RANGE,
    plan: [
      d('Squat + bench', 'Heavy legs and chest', [['squat', 4, '4-6', 180], ['benchPress', 5, '4-6', 180], ['chestRow', 4, '8-12', 90], ['lyingLegCurl', 4, '10-12', 60], ['lateralRaise', 3, '12-15', 60], ['curl', 2, '10-12', 60]]),
      d('Deadlift + press', 'Heavy pull and shoulders', [['deadlift', 3, '3-5', 210], ['press', 4, '4-6', 150], ['pullUp', 4, '6-8', 120], ['legPress', 3, '8-12', 120], ['pushdown', 3, '10-15', 60]]),
      d('Volume', 'More reps, same muscles', [['hipThrust', 4, '6-8', 120], ['inclinePress', 5, '6-10', 120], ['cableRow', 3, '10-12', 90], ['hackSquat', 3, '8-12', 120], ['seatedLegCurl', 3, '10-15', 60], ['hammerCurl', 3, '10-12', 60]]),
    ],
  },
  {
    id: 'heavyFive', name: 'Heavy Five', goal: 'Power building', goals: ['powerbuild'], level: 'Advanced', days: 5, weeks: 12,
    tagline: 'Heavy days first in the week, then size work.',
    method: 'Strength work early in the week while you are fresh, then size days. The deadlift opens its own day so it gets full effort.',
    sets: 81, minutes: 55,
    experience: ['advanced'], effort: RIR(1, 2), progress: RANGE,
    plan: [
      d('Heavy lower', 'Squat and hinge', [['squat', 5, '3-5', 210], ['rdl', 3, '6-8', 150], ['legPress', 3, '8-10', 120], ['calfRaise', 4, '10-15', 60]]),
      d('Heavy upper', 'Bench, row, press', [['benchPress', 5, '3-5', 210], ['chestRow', 4, '6-8', 120], ['press', 3, '5-8', 120], ['chinUp', 3, '6-8', 120]]),
      d('Pull', 'Deadlift, back, biceps', [['deadlift', 3, '3-5', 240], ['latPulldown', 4, '8-12', 90], ['bentRow', 3, '8-10', 120], ['rearDeltFly', 3, '12-15', 60], ['barbellCurl', 3, '8-12', 60]]),
      d('Push', 'Chest, shoulders, triceps', [['inclinePress', 4, '8-12', 90], ['dbShoulderPress', 3, '8-12', 90], ['cableFly', 3, '12-15', 60], ['lateralRaise', 4, '12-15', 60], ['xOverheadCableTricepsExtension', 4, '10-15', 60]]),
      d('Legs', 'Quads, glutes, hamstrings', [['hackSquat', 4, '8-12', 120], ['hipThrust', 4, '8-10', 120], ['bulgarian', 2, '8-10', 90, EACH], ['seatedLegCurl', 4, '10-15', 60], ['seatedCalf', 3, '12-15', 60]]),
    ],
  },
  // ---------- Olympic lifting ----------
  {
    id: 'liftSchool', name: 'Lift School', goal: 'Olympic lifting', goals: ['olympic'], level: 'Beginner', days: 3, weeks: 12,
    tagline: 'Learn the snatch and clean step by step. Have a coach for your first sessions.',
    method: 'Short sets with a stick or an empty bar until every rep looks the same, then small jumps. Strength comes from squats and pulls.',
    sets: 41, minutes: 45,
    experience: ['starting', 'returning'], effort: 'The fast lifts stay light: stop the set when a rep slows down or a position slips. Squats and rows: 2–4 good reps left.',
    progress: 'Add weight to the fast lifts only when every rep of every set is clean. Squats and rows go up when you reach the top of the range.',
    plan: [
      d('Clean', 'Hang clean and front squat', [['yHangPowerClean', 5, '3', 120, 'Stick or empty bar first'], ['yCleanDeadlift', 3, '5', 120, 'Slow and tight off the floor'], ['frontSquat', 3, '5-8', 120], ['dbRow', 3, '8-10', 90]]),
      d('Snatch', 'Muscle snatch and overhead squat', [['yMuscleSnatch', 5, '3', 90, 'Stick or empty bar first'], ['yOverheadSquat', 3, '5', 120, 'Only as deep as you stay balanced'], ['ySnatchDeadlift', 3, '5', 120], ['latPulldown', 3, '8-10', 90]]),
      d('Clean + press', 'Power clean, push press, squat', [['yPowerClean', 4, '3', 120, 'Light and crisp'], ['yPushPress', 4, '4', 120, 'Dip and drive with the legs'], ['squat', 3, '5-8', 150], ['backExt', 2, '10-12', 60]]),
    ],
  },
  {
    id: 'fullLifts', name: 'Full Lifts', goal: 'Olympic lifting', goals: ['olympic'], level: 'Advanced', days: 4, weeks: 12,
    tagline: 'The full snatch and clean & jerk, with heavy squats.',
    method: 'Full lifts while fresh, then pulls and squats. With four days or more, one uses the lighter power versions, so there is a fast day between the heavy ones.',
    sets: 68, minutes: 65,
    experience: ['advanced'], effort: 'Fast lifts: never grind. Two misses at a weight and you go down. Squats and pulls: 1–3 good reps left.',
    progress: 'Add weight to the snatch and clean & jerk when every rep is made with clean form. Squats go up when all the sets are done.',
    plan: [
      d('Snatch', 'Snatch, pull, squat', [['ySnatch', 6, '2', 150], ['ySnatchDeadlift', 4, '3', 150], ['squat', 4, '4', 180], ['pullUp', 3, '6-8', 90]]),
      d('Clean & jerk', 'Clean, jerk, pull', [['yClean', 5, '2', 180], ['ySplitJerk', 5, '2', 150], ['yCleanPull', 4, '3', 150], ['backExt', 3, '10', 60]]),
      d('Power day', 'Lighter and faster', [['yPowerSnatch', 5, '2', 120], ['yPowerClean', 5, '2', 120], ['yPushPress', 3, '4', 120], ['press', 3, '5', 120]]),
      d('Both lifts', 'Singles, then front squat', [['yCleanAndJerk', 6, '1', 180], ['yHangSnatch', 5, '1', 150], ['frontSquat', 4, '3', 180], ['dbRow', 3, '8-10', 90]]),
    ],
  },
  // ---------- At home ----------
  {
    id: 'homeStart', name: 'Home Start', goal: 'Full body · home', goals: ['home'], level: 'Beginner', days: 3, weeks: 8, home: 'none',
    tagline: 'Short sessions at home. No kit, just a table, a chair and a towel.',
    method: 'Every session has a squat, a push, a pull and a hip exercise. Raised hands make the push-ups easier; lower them as you get stronger.',
    sets: 31, minutes: 30,
    experience: ['starting', 'returning'], effort: RIR(2, 4), progress: 'Add reps until every set reaches the top of the range. Then make it harder: lower hands, a slower lowering, or a longer pause.',
    plan: [
      d('Full body A', 'Squat, push, row, bridge', [['xBodyweightSquat', 3, '10-15', 60], ['inclinePushUp', 3, '6-12', 75], ['towelRow', 3, '8-12', 60], ['gluteBridge', 2, '12-15', 60]]),
      d('Full body B', 'Lunge, push, row, hamstrings', [['xBodyweightWalkingLunge', 2, '6-10', 75, EACH], ['xWideInclinePushUp', 3, '6-12', 75], ['tableRow', 3, '5-10', 90, 'Knees bent makes it easier. Check the table is solid'], ['singleLegBridge', 3, '6-10', 60, EACH]]),
      d('Full body C', 'Squat, push, back, calves', [['xBodyweightSquat', 2, '12-20', 60, 'Pause for 2 seconds at the bottom'], ['xCloseGripInclinePushUp', 3, '6-12', 75], ['superman', 2, '10-12', 45], ['singleCalf', 2, '10-15', 45, EACH]]),
    ],
  },
  {
    id: 'bodyweightHard', name: 'Bodyweight Hard', goal: 'Muscle · home', goals: ['muscle'], level: 'Advanced', days: 4, weeks: 10, home: 'none',
    tagline: 'One-leg squats, archer push-ups and rows. Hard work with no kit.',
    method: 'Harder versions of simple moves keep the reps low enough to build muscle.',
    sets: 72, minutes: 55,
    experience: ['advanced'], effort: RIR(1, 2), progress: 'Add reps to the top of the range, then slow the lowering to 4 seconds, then move to a harder version.',
    plan: [
      d('Upper A', 'Archer push-up, row, shoulders', [['archerPushUp', 4, '5-10', 120, 'Each side'], ['tableRow', 5, '8-15', 90, 'Feet on a chair. Check the table is solid'], ['elevatedPikePushUp', 3, '5-10', 120], ['xCloseGripDiamondPushUp', 3, '8-15', 75], ['towelCurl', 4, '8-12', 60]]),
      d('Lower A', 'One-leg squat and hamstrings', [['assistedPistol', 4, '5-10', 120, EACH], ['nordic', 3, '3-6', 120, 'Heels held down by something heavy. Lower slowly'], ['chairBulgarian', 3, '10-15', 90, EACH], ['singleLegBridge', 4, '10-15', 60, EACH], ['singleCalf', 3, '12-20', 60, EACH]]),
      d('Upper B', 'Lean push-up, row, dips', [['pseudoPlanchePushUp', 4, '6-10', 120], ['towelRow', 5, '10-15', 75], ['pikePushUp', 3, '8-12', 90], ['chairDip', 2, '10-15', 75], ['tableRow', 4, '6-10', 90, 'Pause at the top. Check the table is solid'], ['superman', 2, '12-15', 45], ['towelCurl', 2, '10-15', 60]]),
      d('Lower B', 'Shrimp squat and glutes', [['shrimpSquat', 4, '4-8', 120, EACH], ['slidingLegCurl', 4, '6-12', 90], ['xBodyweightWalkingLunge', 3, '12-20', 75, EACH], ['gluteBridgeHold', 3, '40s', 45]]),
    ],
  },
  {
    id: 'dumbbellStart', name: 'Dumbbell Start', goal: 'Full body · home', goals: ['homeDb'], level: 'Beginner', days: 3, weeks: 8, home: 'dumbbells',
    tagline: 'Light dumbbells at home. Learn the moves, then add weight.',
    method: 'Every session has a squat or lunge, a press, a row and a hinge, so each move is practised often. Start light and add reps first.',
    sets: 33, minutes: 35,
    experience: ['starting', 'returning'], effort: RIR(2, 4), progress: 'Add reps until every set reaches the top of the range, then use the next dumbbell. No heavier pair? Lower for 3 seconds.',
    plan: [
      d('Full body A', 'Squat, press, row, hinge', [['gobletSquat', 3, '8-12', 90], ['xDumbbellFloorPress', 3, '8-12', 90], ['dbRow', 3, '8-12', 75], ['xStiffLeggedDumbbellDeadlift', 2, '10-12', 90]]),
      d('Full body B', 'Hinge, shoulders, row, lunge', [['xStiffLeggedDumbbellDeadlift', 3, '8-12', 90], ['xStandingDumbbellShoulderPress', 3, '8-12', 75], ['xBentOverDumbbellRow', 3, '10-12', 75], ['xDumbbellSplitSquat', 2, '8-10', 75, EACH]]),
      d('Full body C', 'Squat, push-up, row, bridge', [['gobletSquat', 3, '10-15', 90], ['inclinePushUp', 3, '8-12', 75], ['xNeutralGripDumbbellRow', 2, '10-12', 75], ['gluteBridge', 3, '12-15', 60]]),
    ],
  },
  {
    id: 'dumbbellHard', name: 'Dumbbell Hard', goal: 'Muscle · home', goals: ['muscle'], level: 'Advanced', days: 4, weeks: 10, home: 'dumbbells',
    tagline: 'For experienced lifters. More sets, more one-leg work.',
    method: 'One-leg and one-arm work makes a limited pair of dumbbells feel heavy. Enough weekly sets for every main muscle.',
    sets: 77, minutes: 60,
    experience: ['advanced'], effort: RIR(1, 2), progress: 'Add reps to the top of the range, then use a heavier pair. No heavier pair? Lower for 4 seconds or pause at the bottom.',
    plan: [
      d('Upper A', 'Press and row', [['xDumbbellFloorPress', 5, '6-10', 120], ['xBentOverDumbbellRow', 5, '6-10', 120], ['xStandingDumbbellShoulderPress', 4, '8-12', 90], ['xWidePushUp', 2, '10-20', 60], ['xLyingDumbbellTricepsExtension', 3, '10-12', 60], ['curl', 3, '8-12', 60]]),
      d('Lower A', 'Split squat and hinge', [['xDumbbellSplitSquat', 4, '8-12', 90, EACH], ['xStiffLeggedDumbbellDeadlift', 4, '8-12', 120], ['gobletSquat', 3, '12-20', 90], ['slidingLegCurl', 3, '8-12', 75], ['xStandingDumbbellCalfRaise', 4, '12-20', 60]]),
      d('Upper B', 'Push-up, one-arm row, arms', [['deficitPushUp', 5, '8-15', 90], ['dbRow', 5, '8-12', 75], ['arnoldPress', 3, '8-12', 90], ['xNeutralGripDumbbellRow', 3, '10-12', 75], ['rearDeltFly', 3, '12-15', 60], ['hammerCurl', 3, '10-12', 60]]),
      d('Lower B', 'One-leg hinge and squat', [['singleLegRdl', 4, '8-12', 90, EACH], ['chairBulgarian', 4, '8-12', 90, 'Each leg. Hold the dumbbells'], ['singleLegBridge', 4, '10-15', 60, EACH], ['singleCalf', 3, '12-20', 60, EACH]]),
    ],
  },
];
/** sets: lifting sets a week; minutes: the longest lifting day, before the core work and stretch. Both are checked by validateProgram. */
export const GOAL_PLANS = RAW.map(p => ({ ...p, recovery, absence, swaps: swapsFor(p) }));
