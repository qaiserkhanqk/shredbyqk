// QK programs: original training plans, each built for one goal with its own volume, rep ranges and
// exercises. They draw on publicly documented training methods (named in `method`), not on any
// coach's paid programme. The rep targets feed the progression engine, so QK still picks the weight.
//
// Item: [exerciseId, sets, reps, restSeconds, note?]
//   reps: '5' fixed · '8-12' range (double progression) · '30s' time · '400m' distance · '10/side'
// Volume is summarised per program as working sets per week, so programs can be compared.

import { areaKeys } from './train-guard.js';
import { BODY_PROGRAMS } from './bodybuild.js';
import { GOAL_PLANS } from './goalplans.js';
import { mommyById } from './mommyplans.js';
import { canAdapt, adapt, nearestDays, MIN_DAYS } from './frequency.js';
import { dayMinutes } from './warmup.js';
import { liftClass } from './progression.js';
import { hurts, PAIN } from './personal.js';

const d = (name, focus, items) => ({ name, focus, items });

export const PROGRAMS = [
  {
    id: 'gainsEngine', name: 'Gains Engine', goal: 'Gains', level: 'Beginner', days: 3, weeks: 8,
    tagline: 'Simple big lifts. Add a little weight almost every session.',
    method: 'Novice linear progression: a few big lifts, low volume, small jumps every session.',
    plan: [
      d('Day A', 'Squat · bench · row', [['squat', 3, '5', 180], ['benchPress', 3, '5', 180], ['bentRow', 3, '8', 120], ['plank', 3, '30s', 60]]),
      d('Day B', 'Deadlift · press · pull', [['deadlift', 2, '5', 180], ['press', 3, '5', 180], ['latPulldown', 3, '10', 90], ['legRaise', 3, '10', 60]]),
      d('Day C', 'Squat · bench · hinge', [['squat', 3, '5', 180], ['benchPress', 3, '5', 180], ['rdl', 3, '8', 120], ['facePull', 2, '15', 60]]),
    ],
  },
  {
    id: 'powerPump', name: 'Power & Pump', goal: 'Power building', level: 'Intermediate', days: 4, weeks: 10,
    tagline: 'Heavy first, then chase the pump. Strength and size together.',
    method: 'Power-hypertrophy split: each day opens with a heavy compound (4–6 reps) then moves to 8–15 rep bodybuilding work.',
    plan: [
      d('Upper power', 'Heavy bench and rows', [['benchPress', 4, '4-6', 180], ['bentRow', 4, '4-6', 180], ['press', 3, '6-8', 120], ['pullUp', 3, '6-10', 120], ['skullCrusher', 3, '8-12', 75], ['barbellCurl', 3, '8-12', 75]]),
      d('Lower power', 'Heavy squats and pulls', [['squat', 4, '4-6', 180], ['deadlift', 3, '3-5', 210], ['legPress', 3, '8-12', 120], ['lyingLegCurl', 3, '10-12', 75], ['calfRaise', 4, '10-15', 60]]),
      d('Upper pump', 'Volume for chest, back, arms', [['inclinePress', 4, '8-12', 90], ['cableRow', 4, '10-12', 90], ['dbShoulderPress', 3, '10-12', 90], ['cableFly', 3, '12-15', 60], ['lateralRaise', 4, '12-15', 45], ['pushdown', 3, '12-15', 45, '', 'A'], ['hammerCurl', 3, '12-15', 45, '', 'A']]),
      d('Lower pump', 'Volume for legs and glutes', [['hackSquat', 4, '8-12', 120], ['rdl', 3, '8-12', 120], ['bulgarian', 3, '10-12', 90], ['legExtension', 3, '12-15', 60], ['seatedLegCurl', 3, '12-15', 60], ['hipThrust', 3, '10-12', 90]]),
    ],
  },
  {
    id: 'hypertrophyLab', name: 'Hypertrophy Lab', goal: 'Muscle building', level: 'Intermediate', days: 5, weeks: 12,
    tagline: 'Every muscle about twice a week, with plenty of hard sets.',
    method: 'Research-led hypertrophy: 10–20 weekly sets per muscle, 8–15 reps taken close to failure, each muscle trained twice a week.',
    plan: [
      d('Push', 'Chest, shoulders, triceps', [['dbBench', 4, '8-12', 90], ['inclinePress', 3, '8-12', 90], ['dbShoulderPress', 3, '10-12', 90], ['cableFly', 3, '12-15', 60], ['lateralRaise', 4, '12-20', 45, '', 'A'], ['ohExtension', 3, '10-15', 60, '', 'A']]),
      d('Pull', 'Back, rear delts, biceps', [['latPulldown', 4, '8-12', 90], ['chestRow', 4, '8-12', 90], ['dbRow', 3, '10-12', 75], ['rearDeltFly', 3, '12-20', 45], ['preacherCurl', 3, '10-12', 60], ['hammerCurl', 3, '12-15', 60]]),
      d('Legs', 'Quads, hamstrings, calves', [['hackSquat', 4, '8-12', 120], ['rdl', 4, '8-12', 120], ['legExtension', 3, '12-15', 60], ['lyingLegCurl', 3, '10-15', 60], ['seatedCalf', 4, '12-20', 45]]),
      d('Upper', 'Chest, back, arms', [['benchPress', 3, '6-10', 120], ['cableRow', 3, '10-12', 90], ['xMachineShoulderPress', 3, '10-12', 75], ['pecDeck', 3, '12-15', 60], ['cableCurl', 3, '12-15', 45], ['pushdown', 3, '12-15', 45]]),
      d('Lower', 'Glutes, quads, hamstrings', [['legPress', 4, '10-15', 120], ['hipThrust', 4, '8-12', 90], ['bulgarian', 3, '10-12', 75], ['seatedLegCurl', 3, '12-15', 60], ['calfRaise', 4, '12-20', 45]]),
    ],
  },
  {
    id: 'platformPrep', name: 'Platform Prep', goal: 'Powerlifting', level: 'Advanced', days: 4, weeks: 12,
    tagline: 'Squat, bench, deadlift. Heavy triples, bench three times a week.',
    method: 'Powerlifting frequency and wave loading: competition lifts trained often with low reps (1–5), plus close variations to fix weak points.',
    plan: [
      d('Squat + bench', 'Heavy squat, volume bench', [['squat', 5, '3', 240], ['benchPress', 5, '5', 180], ['xBoxSquat', 3, '3', 180], ['dbRow', 4, '8-10', 90]]),
      d('Deadlift', 'Heavy pull, posterior chain', [['deadlift', 4, '2', 270], ['goodMorning', 3, '6', 150], ['latPulldown', 4, '8-10', 90], ['abWheel', 3, '10', 60]]),
      d('Bench', 'Heavy bench, triceps', [['benchPress', 6, '3', 210], ['closeGrip', 4, '5', 150], ['press', 3, '6', 120], ['pushdown', 3, '10-15', 60]]),
      d('Squat + bench', 'Volume squat, paused bench', [['squat', 4, '5', 210], ['benchPress', 4, '4', 180], ['rdl', 3, '6', 150], ['facePull', 3, '15', 45]]),
    ],
  },
  {
    id: 'shredCircuit', name: 'Shred Circuit', goal: 'Fat loss', level: 'All levels', days: 4, weeks: 8,
    tagline: 'Fast circuits, short rest, and a hard finisher to end each session.',
    method: 'Metabolic resistance training: big-muscle moves in circuits of 12–15 reps with 30–45 s rest, then a short conditioning finisher.',
    plan: [
      d('Full body A', 'Squat-push-pull circuit', [['gobletSquat', 4, '12-15', 30], ['pushUp', 4, '10-15', 30], ['dbRow', 4, '12-15', 30], ['kbSwing', 4, '15', 45], ['burpee', 3, '30s', 30, 'Finisher']]),
      d('Full body B', 'Hinge-press-lunge circuit', [['rdl', 4, '12-15', 30], ['dbShoulderPress', 4, '12', 30], ['reverseLunge', 4, '10/side', 30], ['mountainClimber', 4, '30s', 30], ['yRowingStationary', 1, '500m', 0, 'Row it hard']]),
      d('Conditioning', 'Intervals', [['runIntervals', 1, '6 rounds', 0], ['plank', 3, '45s', 30], ['russianTwist', 3, '20', 30]]),
      d('Full body C', 'Total-body burn', [['thruster', 4, '12', 45], ['latPulldown', 4, '12-15', 30], ['stepUp', 4, '10/side', 30], ['farmerCarry', 4, '40m', 45], ['yRopeJumping', 5, '40s', 20, 'Finisher']]),
    ],
  },
  {
    // 28 Dec 2026: advanced only, one 4-week block (3 hard weeks and the lighter one), then the same lifts at 5 sets.
    // Ten sets built no more muscle or strength than five over 6 weeks (Amirthalingam 2017, PMID 27941492, 19 men), and
    // over 12 weeks leg lean mass fell after week 6 (Hackett 2018, PMID 29910312, 12 men). The method itself is Poliquin's
    // coaching practice, not a trial result. `days` said 4 but the plan has 3 sessions, so a lift came round too soon.
    id: 'inferno', name: '10×10 Inferno', goal: 'Muscle building', level: 'Advanced', days: 3, weeks: 4, after: { block: 2, maxSets: 5 },
    tagline: 'Ten sets of ten for one month. A short, hard block for experienced lifters.',
    method: 'German Volume Training, made popular by the coach Charles Poliquin: 10 × 10 at about 60% of your best with 60–90 s rest. After the first month the same lifts drop to 5 sets.',
    plan: [
      d('Chest + back', '10 × 10 pair', [['dbBench', 10, '10', 90, 'Same weight all 10 sets'], ['chestRow', 10, '10', 90], ['inclinePress', 3, '10-12', 60], ['cableRow', 3, '10-12', 60]]),
      d('Legs + abs', '10 × 10 squat', [['squat', 10, '10', 90, 'Start at ~60% of your max'], ['lyingLegCurl', 10, '10', 90], ['calfRaise', 3, '15-20', 60], ['hangingRaise', 3, '10-15', 60]]),
      d('Off', 'Rest', []),
      d('Arms + shoulders', '10 × 10 arms', [['closeGrip', 10, '10', 90], ['barbellCurl', 10, '10', 90], ['lateralRaise', 3, '12-15', 60], ['rearDeltFly', 3, '12-15', 60]]),
    ].filter(x => x.items.length),
  },
  {
    id: 'athleteMode', name: 'Athlete Mode', goal: 'Strength & conditioning', level: 'Intermediate', days: 3, weeks: 8,
    tagline: 'Lift heavy, then jump. Strength that turns into speed.',
    method: 'Contrast training: a heavy lift (3 reps) paired with an explosive jump or throw, plus sprints. Builds force and the speed to use it.',
    plan: [
      d('Lower power', 'Squat contrast + sprints', [['squat', 4, '3', 150], ['yFrontBoxJump', 4, '5', 90, 'Right after each squat set'], ['bulgarian', 3, '6/side', 90], ['runSprints', 1, '6 × 20 s', 0]]),
      d('Upper power', 'Press contrast + throws', [['benchPress', 4, '3', 150], ['yMedicineBallChestPass', 4, '6', 90, 'Right after each bench set'], ['pullUp', 4, '5', 120], ['yOverheadSlam', 3, '8', 60]]),
      d('Total athlete', 'Clean, hinge, carry', [['yHangClean', 5, '3', 150], ['rdl', 3, '5', 150], ['yLateralBound', 3, '5/side', 90], ['farmerCarry', 4, '30m', 90], ['pallof', 3, '10/side', 45]]),
    ],
  },
  {
    // NSCA programming (Essentials of Strength Training and Conditioning, 4th ed., ch. 17): power exercises first,
    // while fresh, then core multi-joint strength lifts, then assistance. Power: 3–5 reps (multiple-effort) at ~75–90%
    // of 1RM; strength: ≤6 reps at ≥85%; 2–5 min rest on the main lifts.
    id: 'powerStrength', name: 'Power & Strength', goal: 'Athletic power', level: 'Intermediate', days: 4, weeks: 8,
    tagline: 'Cleans, snatches and jumps first. Then squat, deadlift, press, pull.',
    method: 'Each day starts with an explosive lift while you are fresh (3 fast reps, never to failure), then a heavy compound lift (4–6 reps), then assistance work. Long rests on the main lifts so every rep is fast and clean. The camera checks your clean and snatch positions.',
    plan: [
      d('Lower power', 'Power clean, jump, squat', [['yPowerClean', 5, '3', 180, 'Power first, while fresh. Fast and crisp, stop before it gets slow'], ['yFrontBoxJump', 3, '3', 120, 'Step down, don\'t jump down'], ['squat', 4, '4', 180], ['rdl', 3, '6', 120], ['pallof', 3, '10/side', 45]]),
      d('Upper power', 'Push press, throw, bench, row', [['yPushPress', 5, '3', 150, 'Dip and drive with the legs'], ['yMedicineBallChestPass', 3, '5', 90, 'Throw it as fast as you can'], ['benchPress', 4, '4', 180], ['bentRow', 4, '6', 120], ['pullUp', 3, '6', 120]]),
      d('Total power', 'Hang clean, bound, deadlift', [['yHangPowerClean', 4, '3', 150], ['yLateralBound', 3, '4/side', 90, 'Stick each landing for a second'], ['deadlift', 4, '3', 210], ['frontSquat', 3, '5', 150], ['farmerCarry', 3, '30m', 90]]),
      d('Speed + strength', 'Snatch, pull, single leg, press', [['yPowerSnatch', 4, '2', 150, 'Light and fast: technique before load'], ['yCleanPull', 3, '3', 150, 'A little heavier than your clean'], ['bulgarian', 3, '6/side', 120], ['press', 3, '5', 150], ['deadBug', 3, '10/side', 45]]),
    ],
  },
  {
    id: 'springLoaded', name: 'Spring Loaded', goal: 'Plyometrics', level: 'Intermediate', days: 2, weeks: 6,
    tagline: 'Jump higher, run faster. Low reps, full rest, every rep fast.',
    method: 'Progressive plyometrics: foot contacts build from about 80 to 120 per session, from low-intensity hops to bounds and depth jumps, with full recovery.',
    plan: [
      d('Vertical', 'Jumps and hops', [['yKneeTuckJump', 3, '5', 60], ['yFrontBoxJump', 4, '5', 90], ['yHurdleHops', 4, '6', 90], ['yLinearDepthJump', 3, '4', 120, 'Step off, land, jump straight up'], ['singleCalf', 3, '12/side', 45]]),
      d('Horizontal', 'Bounds and throws', [['yLateralBound', 4, '5/side', 90], ['ySingleLegHopProgression', 3, '4/side', 90], ['yMedicineBallChestPass', 4, '6', 60], ['yPlyoPushUp', 3, '6', 90], ['runSprints', 1, '6 × 20 s', 0]]),
    ],
  },
  {
    id: 'raceReady', name: 'Race Ready', goal: 'HYROX', level: 'All levels', days: 4, weeks: 10,
    tagline: 'Run, station, run. Train the race the way it\'s raced.',
    method: 'HYROX-specific training: 8 × 1 km runs, each followed by a functional station. Builds running under fatigue ("compromised running").',
    plan: [
      d('Engine', 'Intervals + stations', [['runIntervals', 1, '6 rounds', 0], ['hyroxSki', 4, '250m', 60], ['hyroxWallBalls', 4, '20', 60]]),
      d('Strength', 'Race strength', [['squat', 4, '6', 150], ['deadlift', 3, '5', 180], ['hyroxSledPush', 4, '20m', 90], ['hyroxSledPull', 4, '20m', 90], ['hyroxFarmers', 3, '50m', 60]]),
      { ...d('Compromised run', 'Run between stations', [['hyroxRun', 4, '1 km', 0, 'Straight into the station'], ['hyroxBurpeeBJ', 4, '20m', 0], ['hyroxRow', 4, '500m', 0], ['hyroxLunges', 4, '20m', 0]]), key: true }, // the race itself: kept first when a day is missed
      d('Long run', 'Aerobic base', [['runLong', 1, '50 min', 0], ['plank', 3, '45s', 45]]),
    ],
  },
  {
    id: 'engineIron', name: 'Engine & Iron', goal: 'Hybrid', level: 'Intermediate', days: 5, weeks: 12,
    tagline: 'Strong and fit at the same time. Heavy lifting and running in one week.',
    method: 'Concurrent (hybrid) training: heavy, low-volume lifting kept apart from mostly easy running, so strength and endurance both improve.',
    plan: [
      d('Lift: lower', 'Heavy legs', [['squat', 4, '5', 180], ['deadlift', 3, '3', 210], ['bulgarian', 3, '8/side', 90], ['sidePlank', 4, '30s', 30]]),
      d('Run: easy', 'Zone 2', [['runEasy', 1, '40 min', 0]]),
      d('Lift: upper', 'Heavy push and pull', [['benchPress', 4, '5', 180], ['pullUp', 4, '6-8', 120], ['press', 3, '6-8', 120], ['dbRow', 3, '8-10', 90], ['farmerCarry', 3, '40m', 60]]),
      d('Run: quality', 'Tempo', [['runTempo', 1, '25 min', 0], ['singleCalf', 3, '12/side', 45]]),
      d('Run: long', 'Long and easy', [['runLong', 1, '60 min', 0]]),
    ],
  },
  {
    id: 'barSpeed', name: 'Bar Speed', goal: 'Olympic lifting', level: 'Intermediate', days: 3, weeks: 8,
    tagline: 'Snatch, clean & jerk. Technique first, then load.',
    method: 'Classic weightlifting cycle: competition lifts in doubles and triples, pulls slightly heavier than the lifts, and front and overhead squats for position.',
    plan: [
      d('Snatch', 'Snatch + squat', [['yPowerSnatch', 5, '2', 120], ['ySnatchDeadlift', 4, '3', 120], ['yOverheadSquat', 4, '3', 120], ['backExt', 3, '10', 60]]),
      d('Clean & jerk', 'Clean, jerk, front squat', [['yHangClean', 5, '2', 120], ['yPushPress', 4, '3', 120], ['frontSquat', 4, '3', 150], ['pullUp', 3, '6', 90]]),
      d('Full lifts', 'Both lifts, then pulls', [['ySnatch', 6, '1', 120], ['yCleanAndJerk', 6, '1', 150], ['yCleanPull', 3, '3', 120], ['deadBug', 3, '10/side', 45]]),
    ],
  },
  {
    id: 'strengthBuilder', name: 'Strength Builder', goal: 'Strength', level: 'Intermediate', days: 4, weeks: 10,
    tagline: 'One heavy main lift each day. Stronger every week.',
    method: 'Upper/lower strength split: each day opens with one main lift for 4–5 sets of 3–6, then a second compound and 2–3 accessories for weak points.',
    plan: [
      d('Heavy squat', 'Squat, then single-leg and hamstrings', [['squat', 5, '3-5', 210], ['xBoxSquat', 3, '5', 150], ['bulgarian', 3, '8', 90], ['lyingLegCurl', 3, '8-10', 75], ['abWheel', 3, '8-12', 60]]),
      d('Heavy bench', 'Bench, then rows and triceps', [['benchPress', 5, '3-5', 210], ['bentRow', 4, '6-8', 120], ['closeGrip', 3, '6-8', 120], ['chinUp', 3, '6-10', 90], ['facePull', 3, '15', 45]]),
      d('Heavy deadlift', 'Deadlift, then the posterior chain', [['deadlift', 4, '3-5', 240], ['frontSquat', 3, '5', 150], ['goodMorning', 3, '8', 120], ['backExt', 3, '10-12', 60], ['plank', 3, '45s', 45]]),
      d('Heavy press', 'Overhead press, then pulling', [['press', 5, '3-5', 180], ['pullUp', 4, '5-8', 120], ['dbBench', 3, '8-10', 90], ['dbRow', 3, '8-10', 75], ['shrug', 3, '10-12', 60]]),
    ],
  },
  {
    id: 'massMonster', name: 'Mass Monster', goal: 'Muscle building', level: 'Intermediate', days: 4, weeks: 10,
    tagline: 'Heavy compounds, high volume, big pumps. Built to add size.',
    method: 'Mass-gain upper/lower: heavy compounds for 6–10 reps, then high-volume accessories, about 15–20 hard weekly sets for the big muscles.',
    plan: [
      d('Upper mass', 'Chest and back, heavy', [['benchPress', 4, '6-8', 150], ['bentRow', 4, '6-8', 150], ['inclinePress', 3, '8-10', 120], ['latPulldown', 3, '8-10', 90], ['chestDip', 3, '8-12', 90], ['barbellCurl', 3, '8-10', 60, '', 'A'], ['skullCrusher', 3, '8-10', 60, '', 'A']]),
      d('Lower mass', 'Squat-led legs', [['squat', 4, '6-8', 180], ['rdl', 4, '8-10', 150], ['legPress', 3, '10-15', 120], ['legExtension', 3, '12-15', 60], ['seatedLegCurl', 3, '10-12', 60], ['calfRaise', 4, '10-15', 45]]),
      d('Upper volume', 'Shoulders, back, arms', [['dbShoulderPress', 4, '8-12', 90], ['cableRow', 4, '10-12', 90], ['dbFly', 3, '12-15', 60], ['xChestSupportedTBarRow', 3, '10-12', 75], ['lateralRaise', 4, '12-15', 45], ['xEzBarCurl', 3, '10-12', 45, '', 'A'], ['pushdown', 3, '10-12', 45, '', 'A']]),
      d('Lower volume', 'Hinge-led legs and glutes', [['deadlift', 3, '5-6', 210], ['hackSquat', 4, '10-12', 120], ['hipThrust', 3, '8-12', 90], ['xDumbbellSplitSquat', 3, '10-12', 75], ['lyingLegCurl', 3, '12-15', 60], ['seatedCalf', 4, '12-20', 45]]),
    ],
  },
  {
    id: 'elitePhysique', name: 'Elite Physique', goal: 'Physique', level: 'Intermediate', days: 5, weeks: 12,
    tagline: 'Wide shoulders, full chest, wide back, sharp arms. The V-taper plan.',
    method: 'Physique emphasis: extra volume for side delts, upper chest, lats and arms to build the V-taper, 8–20 reps taken close to failure, legs trained twice a week.',
    plan: [
      d('Chest + back', 'Upper chest and lat width', [['xInclineBarbellBenchPress', 4, '6-10', 120], ['xWideGripLatPulldown', 4, '8-12', 90], ['xInclineDumbbellFly', 3, '10-15', 60], ['xMachineHighRow', 3, '10-12', 75], ['straightArmPulldown', 3, '12-15', 45], ['cableLateral', 3, '15-20', 30]]),
      d('Legs', 'Quads and hamstrings', [['hackSquat', 4, '8-12', 120], ['rdl', 3, '8-10', 120], ['legExtension', 3, '12-15', 60, '', 'A'], ['seatedLegCurl', 3, '12-15', 60, '', 'A'], ['seatedCalf', 4, '15-20', 30], ['hangingRaise', 3, '10-15', 45]]),
      d('Shoulders + arms', 'Side delts, biceps, triceps', [['xSeatedBarbellPress', 3, '8-10', 120], ['lateralRaise', 4, '12-20', 45], ['rearDeltFly', 3, '15-20', 45], ['xInclineDumbbellCurl', 3, '10-12', 45, '', 'A'], ['xOverheadCableTricepsExtension', 3, '10-12', 45, '', 'A'], ['xRopeHammerCurl', 3, '12-15', 45, '', 'B'], ['pushdown', 3, '12-15', 45, '', 'B']]),
      d('Back + chest', 'Back thickness and chest', [['pullUp', 4, '6-10', 120], ['chestRow', 3, '8-12', 90], ['xNeutralGripInclineDumbbellPress', 3, '8-12', 90], ['xLowToHighCableFly', 3, '12-15', 60], ['facePull', 3, '15-20', 45], ['xSeatedLateralRaise', 3, '12-15', 45]]),
      d('Glutes + legs', 'Glutes, hamstrings, waist', [['hipThrust', 4, '8-12', 90], ['bulgarian', 3, '10-12', 75], ['lyingLegCurl', 3, '10-15', 60], ['legPress', 3, '12-15', 90], ['calfRaise', 3, '12-15', 30], ['abWheel', 3, '8-12', 45]]),
    ],
  },
  {
    id: 'gluteLab', name: 'Glute Lab', goal: 'Glutes', level: 'All levels', days: 3, weeks: 10,
    tagline: 'Build the glutes from every angle: thrust, hinge, lunge, abduct.',
    method: 'Glute-focused training: hip thrusts and bridges for the top of the movement, hinges and lunges for the stretch, abduction for the upper glutes.',
    plan: [
      d('Thrust day', 'Heavy hip thrusts', [['hipThrust', 4, '6-10', 120], ['rdl', 3, '8-10', 120], ['bulgarian', 3, '10/side', 90], ['hipAbduction', 3, '15-20', 45], ['bandedWalk', 2, '20/side', 30]]),
      d('Squat day', 'Deep squats and lunges', [['gobletSquat', 4, '8-12', 90], ['reverseLunge', 3, '10/side', 75], ['xCablePullThrough', 3, '12-15', 60], ['cableKickback', 3, '12-15/side', 45], ['singleLegBridge', 2, '12/side', 45]]),
      d('Pump day', 'High reps, short rest', [['xBarbellGluteBridge', 4, '12-15', 60], ['stepUp', 3, '12/side', 60], ['backExt', 3, '15', 45], ['hipAbduction', 4, '20', 30], ['clamshell', 2, '20/side', 30]]),
    ],
  },
  {
    id: 'coreControl', name: 'Core Control', goal: 'Pilates & mobility', level: 'All levels', days: 3, weeks: 6,
    tagline: 'A strong, steady core and hips that move freely.',
    method: 'Pilates mat work (controlled breathing, precise reps) combined with mobility drills for the hips, spine and shoulders.',
    plan: [
      d('Core flow', 'Classic mat series', [['pilHundred', 1, '100 beats', 30], ['pilRollUp', 2, '6', 30], ['pilOneLegStretch', 2, '10/side', 30], ['pilDoubleLegStretch', 2, '8', 30], ['pilCrissCross', 2, '10/side', 30], ['pilShoulderBridge', 2, '8', 30]]),
      d('Mobility', 'Hips, spine, shoulders', [['yInchworm', 2, '6', 30], ['yKneelingHipFlexor', 2, '45s/side', 15], ['y9090Hamstring', 2, '45s/side', 15], ['catCamel', 2, '10', 15], ['thoracicExt', 2, '10', 15], ['wallSlide', 2, '10', 30]]),
      d('Control', 'Balance and anti-rotation', [['pilSwimming', 3, '20', 30], ['pilSideKick', 2, '10/side', 30], ['deadBug', 3, '10/side', 30], ['birdDog', 3, '8/side', 30], ['sidePlank', 3, '30s', 30], ['pilTeaser', 3, '5', 45]]),
    ],
  },
  {
    id: 'anywhereBurn', name: 'Anywhere Burn', goal: 'Fat loss · home', level: 'All levels', days: 4, weeks: 6, home: 'none',
    tagline: 'No equipment, no excuses. Twenty-five minutes anywhere.',
    method: 'Bodyweight conditioning: timed rounds of full-body moves with short rest, getting harder each week by adding rounds or reps.',
    plan: [
      d('Legs + lungs', 'Squats, lunges, jumps', [['xBodyweightSquat', 4, '20', 30], ['xBodyweightWalkingLunge', 4, '12/side', 30], ['jumpSquat', 4, '10', 45], ['wallSit', 3, '45s', 30], ['burpee', 3, '10', 45]]),
      d('Upper + core', 'Push-ups and planks', [['pushUp', 4, '10-20', 45], ['benchDip', 4, '12-15', 45], ['superman', 3, '12', 30], ['mountainClimber', 4, '30s', 30], ['plank', 3, '45s', 30]]),
      d('Cardio', 'Easy run or walk', [['runEasy', 1, '25 min', 0]]),
      d('Total body', 'Everything, fast', [['burpee', 5, '10', 30], ['reverseLunge', 4, '10/side', 30], ['xWidePushUp', 4, '12', 30], ['singleLegBridge', 3, '12/side', 30], ['yKneeTuckJump', 3, '8', 45]]),
    ],
  },
  {
    id: 'dumbbellDen', name: 'Dumbbell Den', goal: 'Muscle · home', level: 'All levels', days: 4, weeks: 8, home: 'dumbbells',
    tagline: 'A pair of dumbbells and a floor. Real muscle-building at home.',
    method: 'Upper/lower split with dumbbells only: floor presses, rows, goblet squats and split squats in 8–15 reps, with slow lowering to make lighter weights work harder.',
    plan: [
      d('Upper A', 'Press and pull', [['xDumbbellFloorPress', 4, '8-12', 90], ['xBentOverDumbbellRow', 4, '8-12', 90], ['xStandingDumbbellShoulderPress', 3, '10-12', 75], ['lateralRaise', 3, '12-15', 45], ['hammerCurl', 3, '10-12', 45]]),
      d('Lower A', 'Squat and hinge', [['gobletSquat', 4, '10-15', 90], ['xStiffLeggedDumbbellDeadlift', 4, '8-12', 90], ['xDumbbellSplitSquat', 3, '10/side', 75], ['singleLegBridge', 3, '12/side', 45], ['xStandingDumbbellCalfRaise', 3, '15-20', 45]]),
      d('Upper B', 'Volume', [['pushUp', 4, '10-20', 60], ['dbRow', 4, '10-12', 75], ['xLyingDumbbellTricepsExtension', 3, '10-12', 60], ['curl', 3, '10-12', 45], ['xBandedLateralRaise', 2, '15-20', 30]]),
      d('Lower B', 'Single leg and glutes', [['reverseLunge', 4, '10/side', 75], ['xPliDumbbellSquat', 3, '12-15', 75], ['xStiffLeggedDumbbellDeadlift', 3, '12', 75], ['deadBug', 3, '10/side', 30], ['sidePlank', 2, '30s', 30]]),
    ],
  },
  {
    id: 'bandStrong', name: 'Band Strong', goal: 'Strength · home', level: 'Beginner', days: 3, weeks: 6, home: 'bands',
    tagline: 'Resistance bands and bodyweight. Stronger anywhere, kind on the joints.',
    method: 'Full-body sessions with bands and bodyweight: controlled reps, a pause at the hardest point, then progress to a stronger band or more reps.',
    plan: [
      d('Full body A', 'Squat, push, pull', [['xBandedSquat', 3, '12-15', 60], ['pushUp', 3, '8-15', 60], ['bandPullApart', 3, '15-20', 45], ['xBandedHipThrust', 3, '12-15', 60], ['plank', 3, '30s', 30]]),
      d('Full body B', 'Hinge, press, glutes', [['xBandGoodMorning', 3, '12-15', 60], ['xBandedShoulderPress', 3, '10-15', 60], ['reverseLunge', 3, '10/side', 60], ['bandedWalk', 3, '15/side', 30], ['superman', 3, '12', 30]]),
      d('Full body C', 'Legs and core', [['xBandedSquat', 3, '15', 60], ['singleLegBridge', 3, '12/side', 45], ['xBandedLateralRaise', 3, '15', 45], ['xBandedCalfRaise', 3, '20', 30], ['deadBug', 3, '10/side', 30]]),
    ],
  },
  ...BODY_PROGRAMS, // muscle building at home with nothing or with bands (js/bodybuild.js)
  ...GOAL_PLANS, // a plan for each goal and level, gym and home (js/goalplans.js, QK 28 Dec 2026)
  ...CATALOGUE_ADDITIONS(), // fat loss and recomposition options (QK brief 13 Dec 2026, section 3), defined below
];

/** Reps text → numeric scheme for the progression engine, or null for time / distance work. */
// 14 Dec 2026: core work (McGill Big 3 + one abs exercise) is added to every gym day when the session is built, not
// written into each programme here: js/corework.js, used by js/app.js dayItemsRaw(). Programme set counts stay as stated.

export function scheme(sets, reps) {
  const m = /^(\d+)(?:-(\d+))?$/.exec(String(reps).trim());
  return m ? { sets, lo: +m[1], hi: +(m[2] || m[1]) } : null;
}

/** Working sets per week (for comparing volume). */
export const weeklySets = p => p.plan.reduce((a, day) => a + day.items.reduce((b, it) => b + it[1], 0), 0) * p.days / p.plan.length;

/** The day a lifter is on: rotates through the plan each time a training day is logged. */
export function currentDay(prog, active) {
  if (!prog || !active) return null;
  // After the days a week change, the rotation restarts at session 1 (log entries before `restartAt` are history).
  const log = (active.log || []).slice(active.restartAt || 0), today = new Date().toDateString();
  const last = log[log.length - 1];
  // A session picked from the week (QK, 2026-12-04: any session can be started) runs today until it is logged.
  const pk = active.pick;
  if (pk && new Date(pk.at).toDateString() === today && !(last && last.at > pk.at) && prog.plan[pk.day]) return { index: pk.day, day: prog.plan[pk.day], doneToday: false, n: log.length, picked: true };
  if (last && new Date(last.at).toDateString() === today) { const i = last.day % prog.plan.length; return { index: i, day: prog.plan[i], doneToday: true, n: log.length }; }
  // A rescued day (today plus the next session's main lifts) moves the rotation past both.
  // A session dropped after a missed day (missedSwap below) is skipped too.
  let index = log.length ? ((last.dropped ?? last.merged ?? last.day) + 1) % prog.plan.length : 0;
  // The optional Saturday session (js/weeks.js) comes up on a Saturday only; skipped, the week simply starts again.
  if (prog.plan[index]?.optional && new Date().getDay() !== 6) index = (index + 1) % prog.plan.length;
  return { index, day: prog.plan[index], doneToday: false, n: log.length };
}

/** Sessions a week that count as the plan: an optional Saturday is never owed. */
export const plannedDays = p => (p?.days || 0) - (p?.plan || []).filter(d => d.optional).length;

const day0 = t => new Date(t).setHours(0, 0, 0, 0);
/**
 * A missed training day (QK, 2026-12-09: "if a day is missed, the important workout should replace the next one").
 * Before, the missed session just stayed due and the whole week slid back a day. Now the missed session and the next
 * one are compared: the more important runs today, the other is left out this week, so later sessions keep their days.
 * Important = a day marked `key` in the programme, else `rank(i)` (the caller weighs main lifts); a tie keeps the
 * missed one, as before.
 * @param weekdays the training weekdays the person chose (0 = Sunday); none chosen → no swap
 * @returns null or { index, dropped, missedIndex, missedDays: [weekday] }
 */
export function missedSwap(prog, active, { weekdays = [], now = Date.now(), rank = () => 0 } = {}) {
  const len = prog?.plan?.length || 0; if (len < 2 || !active || !weekdays.length) return null;
  const cur = currentDay(prog, active); if (!cur || cur.doneToday || cur.picked) return null;
  const log = (active.log || []).slice(active.restartAt || 0), last = log[log.length - 1], wd = new Set(weekdays);
  const today = day0(now), missedDays = [];
  // Planned days after the last session (or the programme start) and before today that have no session.
  const from = last ? day0(last.at) + 864e5 : day0(active.daysSince || active.start || now);
  for (let t = from; t < today; t = new Date(t).setDate(new Date(t).getDate() + 1)) if (wd.has(new Date(t).getDay())) missedDays.push(new Date(t).getDay());
  if (prog.plan.some(d => d.optional)) for (let i; (i = missedDays.indexOf(6)) >= 0;) missedDays.splice(i, 1); // a skipped optional Saturday is not a missed day
  if (!missedDays.length) return null;
  const a = cur.index, b = (a + 1) % len, score = i => (prog.plan[i].key ? 1e6 : 0) + (rank(i) || 0);
  const keepA = score(a) >= score(b);
  return { index: keepA ? a : b, dropped: keepA ? b : a, missedIndex: a, missedDays };
}

export const byId = id => PROGRAMS.find(p => p.id === id) || mommyById(id) || undefined; // the pregnancy plans are kept out of every list (js/mommyplans.js)

/**
 * How the Train tab groups programs. Each program sits in one collection, except where a collection lists it under
 * `shared` too (Anywhere Burn is a fat-loss option as well as an at-home one: brief section 3).
 * A program's `desc` (optional) is the longer description shown on its card and page; until it is
 * written, the tagline is shown instead.
 * Lose fat, Build muscle and Recomposition each list five real options (QK brief 13 Dec 2026, section 3); before,
 * Lose fat held only Shred Circuit and recomposition started the same programmes as Build muscle.
 */
export const COLLECTIONS = [
  { key: 'muscle', name: 'Build muscle', sub: 'Size, shape and definition', ids: ['massMonster', 'elitePhysique', 'hypertrophyLab', 'bodySplit', 'inferno', 'gainsEngine', 'pushPullLegs'] },
  { key: 'recomp', name: 'Recomposition', sub: 'Lose fat and build muscle', ids: ['threeDayBalance', 'foundation', 'homeProgression', 'upperLower', 'strengthBase'] },
  { key: 'strength', name: 'Get strong', sub: 'Heavier every week', ids: ['strengthBuilder', 'powerPump', 'heavyThree', 'heavyFive', 'firstThreeLifts', 'bigThreeBuilder', 'platformPrep'] },
  { key: 'lean', name: 'Lose fat', sub: 'Lose fat, keep your muscle', ids: ['shredCircuit', 'strengthFirst', 'liftWalk', 'firstSteps', 'leanUpperLower', 'leanPushPullLegs', 'anywhereBurn'], shared: ['anywhereBurn'] },
  { key: 'athletic', name: 'Athletic', sub: 'Power, speed and spring', ids: ['powerStrength', 'athleteMode', 'springLoaded', 'liftSchool', 'barSpeed', 'fullLifts'] },
  { key: 'engine', name: 'Fitness & races', sub: 'HYROX and hybrid', ids: ['raceReady', 'engineIron'] },
  { key: 'shape', name: 'Shape & mobility', sub: 'Glutes, core and hips', ids: ['gluteLab', 'coreControl'] },
  { key: 'home', name: 'At home', sub: 'No gym needed', ids: ['homeStart', 'dumbbellStart', 'anywhereBurn', 'dumbbellDen', 'bandStrong', 'bodyBuild', 'bandBuild', 'bodyweightHard', 'dumbbellHard'] },
];
/** The collection a program belongs to (its home collection when it is also shared into another). */
export const collectionOf = id => COLLECTIONS.find(c => c.ids.includes(id) && !(c.shared || []).includes(id)) || COLLECTIONS.find(c => c.ids.includes(id)) || null;

/** Sign-up goals and the program each one starts. `beginner` is used for people new to lifting. */
export const GOALS = [
  { key: 'lose', label: 'Lose fat', sub: 'Gym circuits that burn', program: 'shredCircuit', levels: { starting: ['strengthFirst', 'firstSteps'], returning: ['strengthFirst', 'firstSteps'], regular: ['leanUpperLower', 'shredCircuit'], advanced: ['leanPushPullLegs', 'leanUpperLower'] } },
  // Section 3: recomposition starts its own programmes, no longer the Build muscle ones (was hypertrophyLab / gainsEngine).
  { key: 'recomp', label: 'Lose fat and build muscle', sub: 'Body recomposition', program: 'threeDayBalance', beginner: 'foundation' },
  { key: 'muscle', label: 'Build muscle', sub: 'Size, shape and definition', program: 'hypertrophyLab', beginner: 'gainsEngine', levels: { advanced: ['pushPullLegs', 'hypertrophyLab', 'bodySplit', 'massMonster'] } },
  { key: 'powerbuild', label: 'Strong and muscular', sub: 'Power building', program: 'powerPump', beginner: 'gainsEngine', levels: { regular: ['powerPump', 'heavyThree'], advanced: ['heavyFive', 'powerPump', 'heavyThree'] } },
  { key: 'strength', label: 'Get stronger', sub: 'Heavy squat, bench, deadlift and press', program: 'strengthBuilder', beginner: 'gainsEngine' },
  { key: 'powerlifting', label: 'Compete in powerlifting', sub: 'Squat, bench, deadlift for a meet', program: 'platformPrep', beginner: 'firstThreeLifts', levels: { returning: ['firstThreeLifts'], regular: ['bigThreeBuilder'], advanced: ['platformPrep'] } },
  { key: 'mass', label: 'Get bigger, fast', sub: 'Heavy, high-volume mass training', program: 'massMonster', beginner: 'gainsEngine' },
  { key: 'physique', label: 'Aesthetic physique', sub: 'Shoulders, chest, back and arms: the V-taper', program: 'elitePhysique', beginner: 'gainsEngine' },
  { key: 'athlete', label: 'Perform better at my sport', sub: 'Cricket, football, MMA, boxing, padel and more', program: 'athleteMode' },
  { key: 'power', label: 'Explosive power', sub: 'Cleans, snatches, jumps and heavy compounds', program: 'powerStrength' },
  { key: 'hyrox', label: 'Race HYROX', sub: 'Running and stations', program: 'raceReady' },
  { key: 'hybrid', label: 'Strong and fit', sub: 'Lifting and running together', program: 'engineIron' },
  { key: 'glutes', label: 'Build my glutes', sub: 'Glute-focused training', program: 'gluteLab' },
  { key: 'olympic', label: 'Olympic lifting', sub: 'Snatch and clean & jerk', program: 'barSpeed', beginner: 'liftSchool', levels: { returning: ['liftSchool'], regular: ['barSpeed'], advanced: ['fullLifts', 'barSpeed'] } },
  { key: 'jump', label: 'Jump higher, run faster', sub: 'Plyometrics', program: 'springLoaded' },
  { key: 'core', label: 'Core and mobility', sub: 'Pilates and stretching', program: 'coreControl' },
  { key: 'home', label: 'Train at home, no equipment', sub: 'Bodyweight workouts', program: 'anywhereBurn' },
  { key: 'homeDb', label: 'Build muscle at home', sub: 'With a pair of dumbbells', program: 'dumbbellDen' },
  { key: 'homeBand', label: 'Get stronger at home', sub: 'With resistance bands', program: 'bandStrong' },
];
/**
 * The program for a goal; people new to lifting get the beginner program where one exists.
 * With a training age (28 Dec 2026), the goal's `levels` list decides: the first plan that fits the days they have, else
 * the one with the fewest days. A training age with no list of its own gets the beginner plan if starting or returning.
 */
/** The small beginner step for this lift: true for a beginner, 'lift' for anyone learning an Olympic lift on a Beginner plan
 *  (Lift School is for people returning too, and its own text says small steps; 29 Dec 2026) [J]. */
export const smallSteps = (beginner, plan, lift) => !!beginner || (plan?.level === 'Beginner' && lift?.kind === 'olympic' ? 'lift' : false);
// 29 Dec 2026, QK: under 18, Olympic lifting is Lift School only, whatever their training age. The other two plans use heavy
// or very low-rep fast lifts, which the youth guidance in js/youth.js keeps for coached teenagers.
export const YOUTH_OLYMPIC = 'liftSchool', ADULT_ONLY = Object.freeze(['fullLifts', 'barSpeed']);
/** Offer Lift School once to someone we know is under 18 and is already on one of those plans (QK, 29 Dec 2026). Not when the
 *  coach set the plan, and not when no age is on file: they may be an adult. It never changes the plan by itself. */
export const offerYouthPlan = (program, profile) => ADULT_ONLY.includes(program?.id) && !program.byCoach && !program.youthKept
  && (+profile?.age > 0 ? +profile.age < 18 : profile?.ageBand === 'under18');
export function pickProgram(goalKey, isNew = false, { experience = null, days = null, minor = false } = {}) {
  const g = GOALS.find(x => x.key === goalKey); if (!g) return null;
  if (minor && ADULT_ONLY.includes(g.program)) return YOUTH_OLYMPIC;
  if (!EXPERIENCE.includes(experience)) return isNew && g.beginner ? g.beginner : g.program;
  const list = (g.levels?.[experience] || []).map(byId).filter(Boolean);
  if (list.length) return (list.find(p => !(days > 0) || p.days <= days) || [...list].sort((a, b) => a.days - b.days)[0]).id;
  return ['starting', 'returning'].includes(experience) && g.beginner ? g.beginner : g.program;
}
// The collection each goal belongs to, so the Change programme page can open with it.
const GOAL_COLLECTION = { lose: 'lean', recomp: 'recomp', muscle: 'muscle', mass: 'muscle', physique: 'muscle', powerbuild: 'strength', strength: 'strength', powerlifting: 'strength', olympic: 'athletic', athlete: 'athletic', power: 'athletic', jump: 'athletic', glutes: 'shape', core: 'shape', home: 'home', homeDb: 'home', homeBand: 'home' };
/**
 * The Change programme page (28 Dec 2026): the recommended plan's group first with that plan on top, then their goal's
 * group. Plans above their training age are left out; with no training age on file everything shows. The plan they are on
 * is never listed. @returns [{ key, name, sub, list: [programme] }]
 */
export function pickerGroups({ goal = null, place = null, experience = null, recId = null, currentId = null, minor = false } = {}) {
  const exp = EXPERIENCE.includes(experience) ? experience : null, home = ['none', 'dumbbells', 'bands'].includes(place);
  const first = g => (recId && g.list[0]?.id === recId ? 3 : home && g.key === 'home' ? 2 : g.key === GOAL_COLLECTION[goal] ? 1 : 0);
  return COLLECTIONS.filter(c => c.key !== 'engine')
    .map(c => ({ ...c, list: c.ids.map(byId).filter(p => p && p.id !== currentId && !(minor && ADULT_ONLY.includes(p.id)) && (p.id === recId || (minor && p.id === YOUTH_OLYMPIC) || suitsExperience(p, exp))).sort((a, b) => (b.id === recId) - (a.id === recId)) }))
    .filter(g => g.list.length).map((g, i) => [g, i]).sort((a, b) => first(b[0]) - first(a[0]) || a[1] - b[1]).map(([g]) => g);
}
/** Default training days for a program, if the lifter hasn't picked any: spread through the week. */
export const defaultDays = n => ({ 1: [3], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] }[n] || [1, 3, 5]);

/* ---------- Choosing a programme: one best fit plus a fair comparison (QK brief 13 Dec 2026, section 3) ----------
   Pure: recommend() reads the catalogue and the exercise library and nothing else, so onboarding can preview it.
   It never fills a list with plans that don't fit and never repeats one: if the filters leave two, it returns two
   and says which filter did it. */

/** The three goal catalogues, from the collections above. */
export const CATALOGUE = Object.freeze({
  lose: COLLECTIONS.find(c => c.key === 'lean').ids,
  muscle: COLLECTIONS.find(c => c.key === 'muscle').ids,
  recomp: COLLECTIONS.find(c => c.key === 'recomp').ids,
});
/** At-home programmes that also serve a goal for someone training at home (they live in the At home collection). */
const AT_HOME_ALSO = { lose: [], muscle: ['dumbbellDen', 'bodyBuild', 'bandBuild', 'bodyweightHard', 'dumbbellHard'], recomp: [] };
const GOAL_ALIAS = { lose: 'lose', fat: 'lose', fatloss: 'lose', 'fat loss': 'lose', lean: 'lose', muscle: 'muscle', build: 'muscle', gain: 'muscle', mass: 'muscle', recomp: 'recomp', recomposition: 'recomp', 'body recomposition': 'recomp' };
export const goalKey = g => GOAL_ALIAS[String(g || '').trim().toLowerCase()] || null;
export const RECOMP_HINT = 'Body recomposition may fit both goals.';
const RECOMP_WHY = 'Recomposition aims to lose some fat while building muscle: progress on each is slower than chasing one goal at a time, but you work towards both. It is a suggestion; you can keep the goal you picked.';

/** Where someone trains → which programme settings they can use. A gym has dumbbells and bands too. */
export const SETTINGS = Object.freeze(['gym', 'dumbbells', 'bands', 'none']);
const CAN_USE = { gym: ['gym', 'dumbbells', 'bands', 'none'], dumbbells: ['dumbbells', 'none'], bands: ['bands', 'none'], none: ['none'] };
/** The setting a programme needs: its `home` kit, or a gym. */
export const equipmentOf = p => (p?.home && CAN_USE[p.home] ? p.home : 'gym');
// Library equipment each home setting covers (things found in most homes count as nothing extra).
const HOUSEHOLD = ['Bodyweight', 'None', 'No equipment', 'Mat', 'Chair', 'Towel', 'Table', 'Wall', 'Bench', 'Step', 'Cushion'];
const KIT = { none: HOUSEHOLD, dumbbells: [...HOUSEHOLD, 'Dumbbell', 'Dumbbells'], bands: [...HOUSEHOLD, 'Band'] };
export const exerciseFits = (lib, id, setting) => setting === 'gym' || !!(lib?.[id] && KIT[setting]?.includes(lib[id].equipment));

/** Training age, from the sign-up answer (starting / returning / regular / advanced). */
export const EXPERIENCE = Object.freeze(['starting', 'returning', 'regular', 'advanced']);
const LEVEL_SUITS = { Beginner: EXPERIENCE, 'All levels': EXPERIENCE, Intermediate: ['returning', 'regular', 'advanced'], Advanced: ['advanced'] };
/** Specialist blocks: shown to experienced lifters who compare plans, never picked as anyone's default. */
export const SPECIALIST = Object.freeze(['inferno']);
export const suitsExperience = (p, exp) => !exp || (p.experience || LEVEL_SUITS[p.level] || EXPERIENCE).includes(exp);

const AEROBIC_DAY = new Set(['walk', 'aerobic', 'run', 'conditioning']);
const aerobicItem = (lib, id) => { const x = lib?.[id]; return !!x && (x.kind === 'run' || x.kind === 'cardio' || ['walk', 'bikeEasy'].includes(id)); };
const liftingDays = p => (p.plan || []).filter(d => !AEROBIC_DAY.has(d.kind));
/** Working sets a week from lifting: easy walks and aerobic days are logged separately and not counted. */
export function liftSets(p, lib) {
  const per = p.days / p.plan.length;
  return liftingDays(p).reduce((a, d) => a + d.items.reduce((b, it) => b + (aerobicItem(lib, it[0]) ? 0 : it[1]), 0), 0) * per;
}
/** Working sets a week per main muscle (the exercise's first muscle), lifting days only. */
export function setsPerMuscle(p, lib) {
  const per = p.days / p.plan.length, out = {};
  for (const d of liftingDays(p)) for (const it of d.items) { if (aerobicItem(lib, it[0])) continue; const m = lib?.[it[0]]?.muscles?.[0] || 'Other'; out[m] = (out[m] || 0) + it[1] * per; }
  return out;
}
const warmupsOf = (lib, items) => items.reduce((a, it) => { const c = lib?.[it[0]] ? liftClass(lib[it[0]]) || '' : ''; return a + (c.startsWith('big') ? 3 : c === 'mid' ? 1 : 0); }, 0);
/** Minutes for each session (warm-up included), and the longest one. */
export function sessionMinutes(p, lib) {
  const each = (p.plan || []).map(d => dayMinutes(d.items, warmupsOf(lib, d.items), lib));
  return { each, longest: Math.max(0, ...each) };
}

/**
 * What is wrong with a programme record, if anything: [] when it is valid.
 * Checks blank days, repeated exercises in a day, unknown exercise ids, a renamed copy of another programme, kit the
 * programme's setting doesn't have, a level that doesn't match the training ages it claims, an implausible session
 * length, and (for records that declare them) the weekly set count and the days.
 */
export function validateProgram(p, lib, all = PROGRAMS) {
  const bad = [];
  if (!p?.id || !p.name) bad.push('identity: needs an id and a name');
  if (!Array.isArray(p?.plan) || !p.plan.length) return [...bad, 'days: no sessions'];
  if (!Number.isInteger(p.days) || p.days < 1 || p.days > 7) bad.push(`days: ${p.days} is not 1–7`);
  if (p.goals && p.days !== p.plan.length) bad.push(`days: says ${p.days} but plans ${p.plan.length}`);
  const setting = equipmentOf(p);
  p.plan.forEach((d, i) => {
    if (!d.items?.length) bad.push(`blank day: session ${i + 1} (${d.name || 'unnamed'}) has no exercises`);
    const seen = new Set();
    for (const it of d.items || []) {
      if (!Array.isArray(it) || !(it[1] > 0)) bad.push(`item: ${JSON.stringify(it)} in ${d.name}`);
      if (seen.has(it[0])) bad.push(`duplicate: ${it[0]} twice in ${d.name}`); seen.add(it[0]);
      if (lib && !lib[it[0]]) bad.push(`unknown exercise: ${it[0]}`);
      else if (lib && !exerciseFits(lib, it[0], setting)) bad.push(`equipment: ${it[0]} needs ${lib[it[0]].equipment}, not available with ${setting}`);
    }
  });
  const sig = q => (q.plan || []).map(d => (d.items || []).map(it => `${it[0]}×${it[1]}`).join(',')).join('|');
  const twin = all.find(q => q !== p && q.id !== p.id && sig(q) === sig(p));
  if (twin) bad.push(`duplicate programme: same sessions as ${twin.id}`);
  if (all.some(q => q !== p && q.id === p.id)) bad.push(`duplicate id: ${p.id}`);
  if (!LEVEL_SUITS[p.level]) bad.push(`level: ${p.level} is not Beginner, Intermediate, Advanced or All levels`);
  else if (p.experience && p.experience.some(e => !LEVEL_SUITS[p.level].includes(e))) bad.push(`level: ${p.level} does not suit ${p.experience.filter(e => !LEVEL_SUITS[p.level].includes(e)).join(', ')}`);
  if (p.experience && p.experience.some(e => !EXPERIENCE.includes(e))) bad.push('level: unknown training age');
  if (lib) {
    const { each } = sessionMinutes(p, lib);
    const lifts = p.plan.map((d, i) => [d, each[i]]).filter(([d]) => !AEROBIC_DAY.has(d.kind)).map(([, m]) => m);
    if (lifts.some(m => m < 15 || m > 90)) bad.push(`duration: sessions of ${lifts.join(', ')} min (15–90 is plausible)`);
    if (p.minutes != null && Math.abs(Math.max(0, ...lifts) - p.minutes) > 15) bad.push(`duration: says ${p.minutes} min, sessions take about ${Math.max(0, ...lifts)}`);
    if (p.sets != null && Math.abs(liftSets(p, lib) - p.sets) > 0.01) bad.push(`sets: says ${p.sets} a week, plans ${liftSets(p, lib)}`);
  }
  if (p.goals) for (const k of ['effort', 'progress', 'recovery', 'absence', 'swaps', 'experience', 'minutes', 'sets']) if (p[k] == null) bad.push(`missing: ${k}`);
  if (p.swaps && lib) for (const [from, tos] of Object.entries(p.swaps)) for (const to of tos) if (!lib[to]) bad.push(`swap: ${from} → unknown ${to}`);
  return bad;
}

const MAX_OPTIONS = 5;
const LIMITS = {
  equipment: s => `your equipment (${s === 'none' ? 'no equipment' : s === 'gym' ? 'a gym' : s})`,
  days: n => `${n} day${n === 1 ? '' : 's'} a week`,
  minutes: m => `${m} minutes a session`,
  experience: e => `your training experience (${e})`,
  injuries: a => `the areas you asked us to protect (${a.join(', ')})`,
};

/**
 * One best programme for a goal, plus the others that genuinely fit, for "Compare plans".
 * @param q { goal: 'lose'|'muscle'|'recomp' (or a list of two, e.g. ['lose','muscle']), equipment: 'gym'|'dumbbells'|'bands'|'none',
 *            days: sessions a week available, minutes: per session, experience: 'starting'|'returning'|'regular'|'advanced',
 *            injuries: ['knee', ...] (js/personal.js PAIN keys) }
 * @param o { lib } the exercise library (session minutes, injury checks and re-packing days need it)
 * @returns { goal, best, options, limitedBy: [{ filter, removed, text }], note, suggest? }
 *   best / options entries: { id, name, days, minutes, sets, equipment, level, why, adapted?, swaps? }
 */
export function recommend(q = {}, { lib } = {}) {
  const asked = (Array.isArray(q.goal) ? q.goal : q.goals || [q.goal]).map(goalKey).filter(Boolean);
  const both = asked.includes('lose') && asked.includes('muscle');
  const goal = asked[0] || null;
  const out = { goal, best: null, options: [], limitedBy: [], note: '' };
  // Wanting to lose fat and build muscle: suggest recomposition, don't force it.
  if (both) out.suggest = { goal: 'recomp', text: RECOMP_HINT, why: RECOMP_WHY };
  if (!goal) { out.note = 'Pick a goal first: fat loss, build muscle or body recomposition.'; return out; }
  const setting = CAN_USE[q.equipment] ? q.equipment : 'gym';
  const days = q.days == null ? null : Math.max(0, Math.round(+q.days));
  const minutes = q.minutes == null ? null : +q.minutes;
  const exp = EXPERIENCE.includes(q.experience) ? q.experience : null;
  // 23 Dec 2026: sign-up stores labels ("Knee", "Lower back"); areaKeys maps them to the builder's keys, so the answer is no longer dropped.
  const injuries = [...new Set((q.injuries || []).flatMap(a => (PAIN[a] ? [a] : areaKeys(a))))].filter(a => PAIN[a]);
  const pool = [...new Set([...(CATALOGUE[goal] || []), ...(setting === 'gym' ? [] : AT_HOME_ALSO[goal] || [])])].map(byId).filter(Boolean);
  const removed = { equipment: 0, days: 0, minutes: 0, experience: 0, injuries: 0 };
  const fits = [];
  for (const p0 of pool) {
    if (!CAN_USE[setting].includes(equipmentOf(p0))) { removed.equipment++; continue; }
    if (!suitsExperience(p0, exp) || (SPECIALIST.includes(p0.id) && ['starting', 'returning'].includes(exp))) { removed.experience++; continue; }
    let p = p0;
    if (days != null) {
      // The programme's own week for the days they have, more or fewer (js/weeks.js, js/frequency.js; 29 Dec 2026).
      if (lib && canAdapt(p) && days >= MIN_DAYS) p = adapt(p, nearestDays(p, days), lib);
      if (p.days > days) { removed.days++; continue; }
    }
    const mins = lib ? sessionMinutes({ ...p, plan: liftingDays(p) }, lib).longest : p.minutes || null;
    if (minutes != null && mins != null && mins > minutes + 5) { removed.minutes++; continue; }
    let swaps = [];
    if (injuries.length && lib) {
      const items = liftingDays(p).flatMap(d => d.items).filter(it => !aerobicItem(lib, it[0]));
      const sore = items.filter(it => hurts(lib, it[0], injuries));
      // Mostly built from moves that load a protected area: not a fair option. A few: the usual swaps handle them.
      if (sore.length > items.length / 2) { removed.injuries++; continue; }
      swaps = [...new Set(sore.map(it => it[0]))].map(id => ({ id, to: (p.swaps?.[id] || []).find(x => lib[x] && !hurts(lib, x, injuries)) || null }));
    }
    fits.push({ p, mins, swaps });
  }
  // Best fit: suits their training age exactly, uses the days they have without going over, their own kit, then
  // catalogue order. Specialist blocks never come first.
  const levelScore = p => (exp === 'starting' || exp === 'returning' ? { Beginner: 3, 'All levels': 2 }[p.level] || 0 : exp === 'advanced' ? { Advanced: 3, Intermediate: 2, 'All levels': 1 }[p.level] || 0 : { Intermediate: 2, 'All levels': 2, Beginner: 1 }[p.level] || 0);
  const score = ({ p, swaps }) => levelScore(p) * 4 - (days != null ? Math.abs(days - p.days) : 0) * 2 + (equipmentOf(p) === setting ? 1 : 0) - (SPECIALIST.includes(p.id) ? 100 : 0) - swaps.length;
  const order = id => (CATALOGUE[goal] || []).indexOf(id) === -1 ? 99 : CATALOGUE[goal].indexOf(id);
  fits.sort((a, b) => score(b) - score(a) || order(a.p.id) - order(b.p.id));
  const card = ({ p, mins, swaps }) => ({
    id: p.id, name: p.name, days: p.days, minutes: mins, sets: lib ? liftSets(p, lib) : weeklySets(p), equipment: equipmentOf(p), level: p.level,
    why: whyLine(p, { setting, days, exp }), ...(p.adapted ? { adapted: p.adapted } : {}), ...(swaps.length ? { swaps } : {}),
  });
  // Five is plenty to compare (28 Dec 2026: the catalogues grew past five). A specialist block keeps the last place.
  const special = fits.filter(f => SPECIALIST.includes(f.p.id)), usual = fits.filter(f => !SPECIALIST.includes(f.p.id));
  out.options = [...usual.slice(0, MAX_OPTIONS - special.length), ...special].map(card);
  out.best = out.options.find(o => !SPECIALIST.includes(o.id)) || null;
  if (out.best) out.options = [out.best, ...out.options.filter(o => o !== out.best)];
  const value = { equipment: setting, days, minutes, experience: exp, injuries };
  out.limitedBy = Object.entries(removed).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([filter, n]) => ({ filter, removed: n, text: LIMITS[filter](value[filter]) }));
  const n = out.options.length;
  out.note = !n ? `No plan for this goal fits ${out.limitedBy.map(l => l.text).join(' and ') || 'these answers'}. Changing one of those would open up options.`
    : n < 5 && out.limitedBy.length ? `${n} plan${n === 1 ? ' fits' : 's fit'}: ${out.limitedBy[0].text} ruled out ${out.limitedBy[0].removed}${out.limitedBy.length > 1 ? `, and ${out.limitedBy.slice(1).map(l => `${l.text} ${l.removed}`).join(', ')}` : ''}.`
    : '';
  return out;
}
const whyLine = (p, { exp }) => [
  `${p.days} day${p.days === 1 ? '' : 's'} a week`,
  equipmentOf(p) === 'gym' ? 'gym' : equipmentOf(p) === 'none' ? 'no equipment' : `${equipmentOf(p)} at home`,
  p.level === 'Beginner' && (exp === 'starting' || exp === 'returning') ? 'built for starting out' : p.level.toLowerCase(),
].join(' · ');

/* ---------- Section 3 catalogue: the new fat-loss and recomposition programmes (QK brief, 13 Dec 2026) ----------
   Every older programme keeps its id and data. Each new record carries, besides the usual fields:
     goals       sign-up goal keys it serves ('lose', 'recomp')
     sets        working sets a week from lifting (walks and easy aerobic days are logged separately, not counted)
     minutes     planned minutes for the longest lifting session, warm-up included (checked against warmup.dayMinutes)
     experience  training ages it suits: 'starting' | 'returning' | 'regular' | 'advanced'
     effort      how hard each working set should be (reps in reserve); rest is on every item, as elsewhere
     progress    how the load or reps go up (the rep ranges feed js/progression.js: a range = double progression)
     recovery    the lighter week: { every: weeks, sets: share of sets kept, note }
     absence     what happens after time off (the welcome-back ramp in js/personal.js)
     swaps       substitutions for kit or comfort: { exerciseId: [real library ids] }
   Days with kind 'walk' or 'aerobic' are easy sessions logged on their own date, never stacked on a lifting day.
   Design targets for QK's coaching review (brief section 3); the set counts match the brief's table. A function
   declaration so PROGRAMS (above) can include it. */
function CATALOGUE_ADDITIONS() {
  const d = (name, focus, items, extra = {}) => ({ name, focus, items, ...extra });
  const recovery = every => ({ every, sets: 0.6, note: `Every ${every}th week is lighter: about 60% of your sets at the same weights, so the work turns into progress.` });
  const absence = { after: 14, note: 'Back after 2 weeks or more off: carry on with the next session in the rotation. The first 2 to 4 sessions start at 75–90% of your old weights and build back up.' };
  const RIR = (lo, hi) => `Stop each working set with ${lo}–${hi} good reps still in the tank. Never train to failure on the main lifts.`;
  const WALK = 'Easy pace: you can talk in full sentences. Logged as its own session.';
  const EASY = 'Easy effort: you can talk in full sentences. Bike, rower, brisk walk or an easy jog all count. Logged as its own session.';
  return [
    {
      id: 'firstSteps', name: 'First Steps', goal: 'Fat loss', goals: ['lose'], level: 'Beginner', days: 2, weeks: 8, home: 'dumbbells',
      tagline: 'Short, simple sessions with a pair of dumbbells.',
      method: 'A squat, a hinge, a push and a pull, 8–12 controlled reps. Low volume, so the habit sticks and you are not too sore for the next day.',
      sets: 16, minutes: 25, experience: ['starting', 'returning'],
      effort: RIR(3, 4), progress: 'When you reach the top of the rep range on every set, the next session goes up one dumbbell step and back to the bottom of the range.',
      recovery: recovery(6), absence,
      optional: [['walk', 1, '30 min', 0, 'Optional, on any non-lifting day. ' + WALK]],
      swaps: { gobletSquat: ['xDumbbellSquat', 'xBodyweightSquat'], inclinePushUp: ['pushUp', 'xDumbbellFloorPress'], dbRow: ['xBentOverDumbbellRow', 'towelRow'], xStiffLeggedDumbbellDeadlift: ['singleLegBridge', 'singleLegRdl'], reverseLunge: ['xDumbbellSplitSquat', 'stepUp'], xStandingDumbbellShoulderPress: ['pikePushUp', 'xBandedShoulderPress'], deadBug: ['birdDog', 'plank'], plank: ['deadBug', 'sidePlank'] },
      plan: [
        d('Full body A', 'Squat, push, pull, trunk', [['gobletSquat', 2, '10-12', 90], ['inclinePushUp', 2, '8-12', 75], ['dbRow', 2, '10-12', 75], ['deadBug', 2, '8/side', 45]]),
        d('Full body B', 'Hinge, lunge, press, plank', [['xStiffLeggedDumbbellDeadlift', 2, '10-12', 90], ['reverseLunge', 2, '8/side', 75], ['xStandingDumbbellShoulderPress', 2, '10-12', 75], ['plank', 2, '30s', 45]]),
      ],
    },
    {
      id: 'strengthFirst', name: 'Strength First', goal: 'Fat loss', goals: ['lose'], level: 'Beginner', days: 3, weeks: 10,
      tagline: 'Get stronger while you lose fat. No finisher required.',
      method: 'Built on the main lifts in 5–10 reps. Keeping heavy work while eating less helps hold on to muscle; there is no conditioning finisher, so the effort goes into lifting well.',
      sets: 30, minutes: 40, experience: ['starting', 'returning', 'regular'],
      effort: RIR(2, 3), progress: 'Main lifts go up a small step whenever every set reaches the top of its range; accessories use the same double progression.',
      recovery: recovery(5), absence,
      swaps: { squat: ['gobletSquat', 'legPress'], benchPress: ['dbBench', 'machinePress'], latPulldown: ['chinUp', 'bandPulldown'], rdl: ['xStiffLeggedDumbbellDeadlift', 'hipThrust'], press: ['dbShoulderPress', 'landminePress'], cableRow: ['dbRow', 'chestRow'], reverseLunge: ['xDumbbellSplitSquat', 'stepUp'], legPress: ['gobletSquat', 'hackSquat'], dbBench: ['machinePress', 'pushUp'], dbRow: ['chestRow', 'cableRow'], pallof: ['deadBug', 'sidePlank'], plank: ['deadBug', 'sidePlank'] },
      plan: [
        d('Full body A', 'Squat and bench', [['squat', 3, '5-8', 150], ['benchPress', 3, '5-8', 150], ['latPulldown', 2, '8-10', 90], ['plank', 2, '30s', 45]]),
        d('Full body B', 'Hinge and press', [['rdl', 3, '6-8', 150], ['press', 3, '5-8', 120], ['cableRow', 2, '8-10', 90], ['reverseLunge', 2, '8/side', 75]]),
        d('Full body C', 'Legs, push and pull', [['legPress', 3, '8-10', 120], ['dbBench', 2, '8-10', 90], ['dbRow', 3, '8-10', 75], ['pallof', 2, '10/side', 45]]),
      ],
    },
    {
      id: 'liftWalk', name: 'Lift & Walk', goal: 'Fat loss', goals: ['lose'], level: 'All levels', days: 5, weeks: 8,
      tagline: 'Three lifting days, with easy walks on days of their own.',
      method: 'Three full-body lifting sessions of 8 working sets, plus easy 30-minute walks logged as separate sessions. Walking adds movement with little extra fatigue, so the lifting stays good.',
      sets: 24, minutes: 35, experience: ['starting', 'returning', 'regular', 'advanced'],
      effort: RIR(2, 3), progress: 'Lifts use double progression: top of the range on every set, then a small step up. Walks can grow to 45 minutes once 30 feels easy.',
      recovery: recovery(6), absence,
      swaps: { gobletSquat: ['xDumbbellSquat', 'legPress'], dbBench: ['pushUp', 'machinePress'], cableRow: ['dbRow', 'chestRow'], rdl: ['xStiffLeggedDumbbellDeadlift', 'hipThrust'], latPulldown: ['chinUp', 'bandPulldown'], dbShoulderPress: ['xStandingDumbbellShoulderPress', 'landminePress'], legPress: ['gobletSquat', 'hackSquat'], machinePress: ['dbBench', 'pushUp'], dbRow: ['chestRow', 'cableRow'], walk: ['yWalkingTreadmill', 'bikeEasy'] },
      plan: [
        d('Lift A', 'Squat, push, pull', [['gobletSquat', 3, '8-12', 90], ['dbBench', 3, '8-12', 90], ['cableRow', 2, '10-12', 75]], { kind: 'gym' }),
        d('Walk 1', 'Easy walk', [['walk', 1, '30 min', 0, WALK]], { kind: 'walk' }),
        d('Lift B', 'Hinge, pull, press', [['rdl', 3, '8-10', 120], ['latPulldown', 3, '8-12', 90], ['dbShoulderPress', 2, '10-12', 75]], { kind: 'gym' }),
        d('Walk 2', 'Easy walk', [['walk', 1, '30 min', 0, WALK]], { kind: 'walk' }),
        d('Lift C', 'Legs, push, row', [['legPress', 3, '10-12', 120], ['machinePress', 3, '10-12', 75], ['dbRow', 2, '10-12', 75]], { kind: 'gym' }),
      ],
    },
    {
      id: 'foundation', name: 'Foundation', goal: 'Body recomposition', goals: ['recomp'], level: 'Beginner', days: 2, weeks: 8,
      tagline: 'Learn the lifts and add weight steadily.',
      method: 'The same sessions every week. Repeating them builds skill on each lift, and steady load increases drive both muscle gain and fat loss for people new to lifting.',
      sets: 18, minutes: 30, experience: ['starting', 'returning'],
      effort: RIR(2, 3), progress: 'Each lift goes up a small step once every set reaches the top of its range; the movements stay the same so the skill keeps improving.',
      recovery: recovery(6), absence,
      swaps: { gobletSquat: ['legPress', 'xDumbbellSquat'], dbBench: ['machinePress', 'pushUp'], latPulldown: ['chinUp', 'bandPulldown'], rdl: ['xStiffLeggedDumbbellDeadlift', 'hipThrust'], dbShoulderPress: ['xStandingDumbbellShoulderPress', 'landminePress'], cableRow: ['dbRow', 'chestRow'] },
      plan: [
        d('Full body A', 'Squat, press, pull down', [['gobletSquat', 3, '8-10', 90], ['dbBench', 3, '8-10', 90], ['latPulldown', 3, '8-12', 90]]),
        d('Full body B', 'Hinge, press up, row', [['rdl', 3, '8-10', 120], ['dbShoulderPress', 3, '8-10', 90], ['cableRow', 3, '10-12', 75]]),
      ],
    },
    {
      id: 'threeDayBalance', name: 'Three-Day Balance', goal: 'Body recomposition', goals: ['recomp'], level: 'All levels', days: 3, weeks: 10,
      tagline: 'A different main lift each day, the whole body each week.',
      method: 'The main lift changes from day to day: squat, bench, hinge, press. Every main muscle is trained each week at moderate volume.',
      sets: 30, minutes: 40, experience: ['starting', 'returning', 'regular'],
      effort: RIR(1, 3), progress: 'Main lifts: a small step up when every set reaches the top of its range. Accessories: add reps first, then load.',
      recovery: recovery(5), absence,
      swaps: { squat: ['gobletSquat', 'legPress'], benchPress: ['dbBench', 'machinePress'], cableRow: ['dbRow', 'chestRow'], lateralRaise: ['cableLateral', 'xSeatedLateralRaise'], rdl: ['xStiffLeggedDumbbellDeadlift', 'hipThrust'], latPulldown: ['chinUp', 'bandPulldown'], inclinePress: ['xNeutralGripInclineDumbbellPress', 'pushUp'], hammerCurl: ['curl', 'cableCurl'], bulgarian: ['reverseLunge', 'xDumbbellSplitSquat'], press: ['dbShoulderPress', 'landminePress'], chestRow: ['dbRow', 'cableRow'], hipThrust: ['singleLegBridge', 'xBarbellGluteBridge'] },
      plan: [
        d('Squat day', 'Squat, bench, row', [['squat', 3, '6-8', 150], ['benchPress', 3, '6-8', 150], ['cableRow', 2, '10-12', 75], ['lateralRaise', 2, '12-15', 45]]),
        d('Hinge day', 'Hinge, pull down, incline', [['rdl', 3, '8-10', 120], ['latPulldown', 3, '8-12', 90], ['inclinePress', 2, '8-12', 90], ['hammerCurl', 2, '10-12', 45]]),
        d('Single-leg day', 'Split squat, press, glutes', [['bulgarian', 3, '8/side', 90], ['press', 3, '6-8', 120], ['chestRow', 2, '10-12', 75], ['hipThrust', 2, '8-12', 90]]),
      ],
    },
    {
      id: 'homeProgression', name: 'Home Progression', goal: 'Body recomposition', goals: ['recomp'], level: 'All levels', days: 3, weeks: 10, home: 'dumbbells',
      tagline: 'Dumbbells at home. More reps first, then heavier dumbbells.',
      method: 'With a fixed pair of dumbbells, progress comes from reps: work up through a wide range (8–15), then slow the lowering or move to the next dumbbell.',
      sets: 24, minutes: 30, experience: ['starting', 'returning', 'regular'],
      effort: RIR(1, 3), progress: 'Add reps each week until every set reaches the top of the range, then use a heavier dumbbell or a 3-second lowering and start again at the bottom.',
      recovery: recovery(5), absence,
      swaps: { gobletSquat: ['xDumbbellSquat', 'xBodyweightSquat'], xDumbbellFloorPress: ['pushUp', 'deficitPushUp'], xBentOverDumbbellRow: ['dbRow', 'tableRow'], xStiffLeggedDumbbellDeadlift: ['singleLegRdl', 'singleLegBridge'], xStandingDumbbellShoulderPress: ['pikePushUp', 'xBandedShoulderPress'], dbRow: ['xNeutralGripDumbbellRow', 'towelRow'], xDumbbellSplitSquat: ['reverseLunge', 'chairBulgarian'], pushUp: ['inclinePushUp', 'xDumbbellFloorPress'], xNeutralGripDumbbellRow: ['dbRow', 'tableRow'] },
      plan: [
        d('Full body A', 'Squat, floor press, row', [['gobletSquat', 3, '10-15', 75], ['xDumbbellFloorPress', 3, '8-15', 75], ['xBentOverDumbbellRow', 2, '10-15', 75]]),
        d('Full body B', 'Hinge, overhead press, one-arm row', [['xStiffLeggedDumbbellDeadlift', 3, '10-15', 90], ['xStandingDumbbellShoulderPress', 3, '8-15', 75], ['dbRow', 2, '10-15', 60]]),
        d('Full body C', 'Split squat, push-up, row', [['xDumbbellSplitSquat', 3, '8-12', 75, 'Each leg'], ['pushUp', 3, '8-20', 60], ['xNeutralGripDumbbellRow', 2, '10-15', 60]]),
      ],
    },
    {
      id: 'upperLower', name: 'Upper / Lower', goal: 'Body recomposition', goals: ['recomp'], level: 'Intermediate', days: 4, weeks: 10,
      tagline: 'Upper and lower body days, some heavier and some lighter.',
      method: 'An upper and lower split with heavier and lighter days, so each half of the body has time to recover in between.',
      sets: 36, minutes: 35, experience: ['regular', 'advanced'],
      effort: RIR(1, 2), progress: 'Heavier days (6–8 reps) go up a small step when every set reaches 8; lighter days add reps up to the top of the range first.',
      recovery: recovery(5), absence,
      swaps: { benchPress: ['dbBench', 'machinePress'], bentRow: ['chestRow', 'dbRow'], dbShoulderPress: ['press', 'landminePress'], squat: ['hackSquat', 'legPress'], rdl: ['xStiffLeggedDumbbellDeadlift', 'hipThrust'], calfRaise: ['seatedCalf', 'singleCalf'], inclinePress: ['xNeutralGripInclineDumbbellPress', 'pushUp'], latPulldown: ['chinUp', 'pullUp'], lateralRaise: ['cableLateral', 'xSeatedLateralRaise'], legPress: ['hackSquat', 'gobletSquat'], hipThrust: ['xBarbellGluteBridge', 'singleLegBridge'], lyingLegCurl: ['seatedLegCurl', 'slidingLegCurl'] },
      plan: [
        d('Upper A', 'Heavier: bench, row, press', [['benchPress', 3, '6-8', 150], ['bentRow', 3, '6-8', 120], ['dbShoulderPress', 3, '8-10', 90]]),
        d('Lower A', 'Heavier: squat, hinge, calves', [['squat', 3, '6-8', 180], ['rdl', 3, '8-10', 120], ['calfRaise', 3, '10-15', 45]]),
        d('Upper B', 'Lighter: incline, pull down, shoulders', [['inclinePress', 3, '8-12', 90], ['latPulldown', 3, '8-12', 90], ['lateralRaise', 3, '12-15', 45]]),
        d('Lower B', 'Lighter: legs and glutes', [['legPress', 3, '10-12', 120], ['hipThrust', 3, '8-12', 90], ['lyingLegCurl', 3, '10-12', 60]]),
      ],
    },
    {
      id: 'strengthBase', name: 'Strength & Base', goal: 'Body recomposition', goals: ['recomp'], level: 'Intermediate', days: 5, weeks: 10,
      tagline: 'Three strength days, with easy cardio on days of its own.',
      method: 'Three full-body strength sessions of 11 working sets (heavy 3–5 rep main lifts, then 8–10 rep accessories) and easy 30-minute cardio on separate days. The easy work builds fitness without taking much away from the lifting.',
      sets: 33, minutes: 45, experience: ['regular', 'advanced'],
      effort: RIR(1, 2), progress: 'Main lifts go up a small step when every set of 5 is done with 1–2 reps to spare; accessories use double progression. Aerobic sessions can grow to 40 minutes.',
      recovery: recovery(5), absence,
      swaps: { squat: ['frontSquat', 'hackSquat'], benchPress: ['dbBench', 'machinePress'], cableRow: ['dbRow', 'chestRow'], deadlift: ['trapBarDeadlift', 'rdl'], press: ['dbShoulderPress', 'landminePress'], pullUp: ['latPulldown', 'chinUp'], bulgarian: ['reverseLunge', 'xDumbbellSplitSquat'], dbBench: ['inclinePress', 'pushUp'], chestRow: ['dbRow', 'cableRow'], plank: ['deadBug', 'sidePlank'], bikeEasy: ['walk', 'yRowingStationary', 'runEasy'], yRowingStationary: ['bikeEasy', 'walk', 'runEasy'] },
      plan: [
        d('Strength A', 'Squat, bench, row', [['squat', 4, '5', 180], ['benchPress', 4, '5', 150], ['cableRow', 3, '8-10', 90]], { kind: 'gym' }),
        d('Easy aerobic 1', 'Easy bike or walk', [['bikeEasy', 1, '30 min', 0, EASY]], { kind: 'aerobic' }),
        d('Strength B', 'Deadlift, press, pull-up', [['deadlift', 3, '3-5', 210], ['press', 4, '5', 150], ['pullUp', 4, '5-8', 120]], { kind: 'gym' }),
        d('Easy aerobic 2', 'Easy row or jog', [['yRowingStationary', 1, '30 min', 0, EASY]], { kind: 'aerobic' }),
        d('Strength C', 'Single leg, press, row, trunk', [['bulgarian', 3, '8/side', 90], ['dbBench', 3, '8-10', 90], ['chestRow', 3, '8-10', 90], ['plank', 2, '45s', 45]], { kind: 'gym' }),
      ],
    },
  ];
}
