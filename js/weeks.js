// The same programme written for 5, 4 and 3 days a week (QK, 29 Dec 2026: "All these workouts should be minimum of 5 days
// a week ... if they can train 4 days a week, 3 days a week, the plan changes accordingly, like the volume changes").
// Data only. js/frequency.js uses a week from here first; plans not listed are re-packed there, or already have that week.
//
// Why these shapes. Weekly sets matter more than the number of days: strength rose with more days, but not once weekly
// sets were equal (Grgic 2018, PMID 29470825, doi 10.1007/s40279-018-0872-x, 22 studies). Three lifting days in a row did
// as well as three spread out over 12 weeks (Yang 2018, PMID 29967584, doi 10.3389/fphys.2018.00725, 30 young men).
// So Monday to Friday is a sound week, and fewer days work too. The rest is coaching judgement [J]:
//   - Beginners on 5 days lift on four (lower, upper, lower, upper) with an easy day in the middle, never five hard days.
//   - A heavy squat and a heavy deadlift are never on neighbouring days.
//   - Fewer days means fewer weekly sets, not the whole week packed into long sessions.
// An item is "id sets reps rest note"; a day is [name, focus, items, kind?]. A number means that day of the plan itself.

const parse = s => s.split('; ').map(t => { const [id, sets, reps, rest, ...note] = t.split(' '); return [id, +sets, reps.replace(/_/g, ' '), +rest, ...(note.length ? [note.join(' ')] : [])]; });
const EASY = 'Easy effort: you can talk in full sentences.';
const BIKE = ['Easy cardio', 'Easy bike, row or walk', `bikeEasy 1 30_min 0 ${EASY}`, 'aerobic'];
const WALK = ['Easy walk', 'Easy walk', `walk 1 30_min 0 ${EASY}`, 'walk'];
const L = 'Each leg';

const RAW = {
  // ---------- Beginners ----------
  gainsEngine: {
    5: [['Lower A', 'Squat first', 'squat 3 5 180; lyingLegCurl 3 10-12 60; calfRaise 2 10-15 60'],
      ['Upper A', 'Bench and row', 'benchPress 3 5 180; bentRow 3 8 120; lateralRaise 2 12-15 60'], BIKE,
      ['Lower B', 'Deadlift, then legs', 'deadlift 2 5 180; legPress 3 8-10 120; plank 3 30s 60'],
      ['Upper B', 'Press and pull down', 'press 3 5 180; latPulldown 3 10 90; dbBench 2 8-10 90; facePull 2 15 60']],
    4: [['Lower A', 'Squat first', 'squat 3 5 180; lyingLegCurl 3 10-12 60; calfRaise 2 10-15 60'],
      ['Upper A', 'Bench and row', 'benchPress 3 5 180; bentRow 3 8 120; lateralRaise 2 12-15 60'],
      ['Lower B', 'Deadlift, then legs', 'deadlift 2 5 180; legPress 3 8-10 120; plank 3 30s 60'],
      ['Upper B', 'Press and pull down', 'press 3 5 180; latPulldown 3 10 90; dbBench 2 8-10 90; facePull 2 15 60']],
  },
  bandStrong: {
    5: [['Lower A', 'Squat and hips', 'xBandedSquat 4 12-15 60; xBandedHipThrust 4 12-15 60; xBandedCalfRaise 3 20 30'],
      ['Upper A', 'Push and pull apart', 'pushUp 4 8-15 60; bandPullApart 4 15-20 45; xBandedLateralRaise 3 15 45'], WALK,
      ['Lower B', 'Hinge and lunge', 'xBandGoodMorning 4 12-15 60; bandSplitSquat 3 10/side 60; bandedWalk 3 15/side 30'],
      ['Upper B', 'Press and back', 'xBandedShoulderPress 4 10-15 60; bandPulldown 4 12-15 60; superman 3 12 30; plank 2 30s 30']],
    4: [['Lower A', 'Squat and hips', 'xBandedSquat 4 12-15 60; xBandedHipThrust 4 12-15 60; xBandedCalfRaise 3 20 30'],
      ['Upper A', 'Push and pull apart', 'pushUp 4 8-15 60; bandPullApart 4 15-20 45; xBandedLateralRaise 3 15 45'],
      ['Lower B', 'Hinge and lunge', 'xBandGoodMorning 4 12-15 60; bandSplitSquat 3 10/side 60; bandedWalk 3 15/side 30'],
      ['Upper B', 'Press and back', 'xBandedShoulderPress 4 10-15 60; bandPulldown 4 12-15 60; superman 3 12 30; plank 2 30s 30']],
  },
  firstThreeLifts: {
    5: [['Squat', 'Squat, then legs', `squat 3 5-8 180; xDumbbellSplitSquat 2 8-10 90 ${L}; lyingLegCurl 2 10-12 75`],
      ['Bench', 'Bench and row', 'benchPress 3 5-8 180; cableRow 3 8-10 90; dbShoulderPress 2 8-10 90'], BIKE,
      ['Deadlift', 'Deadlift, then lighter legs', 'deadlift 3 4-6 180; legPress 3 8-10 120; backExt 2 10-12 60'],
      ['Bench 2', 'Lighter bench, back', 'benchPress 3 6-8 150; latPulldown 3 8-10 90; dbRow 2 8-10 90; facePull 2 12-15 60']],
    4: [['Squat', 'Squat, then legs', `squat 3 5-8 180; xDumbbellSplitSquat 2 8-10 90 ${L}; lyingLegCurl 3 10-12 75`],
      ['Bench', 'Bench and row', 'benchPress 3 5-8 180; cableRow 3 8-10 90; dbShoulderPress 3 8-10 90'],
      ['Deadlift', 'Deadlift, then lighter legs', 'deadlift 3 4-6 180; legPress 3 8-10 120; backExt 2 10-12 60'],
      ['Bench 2', 'Lighter bench, back', 'benchPress 3 6-8 150; latPulldown 3 8-10 90; dbRow 2 8-10 90; facePull 2 12-15 60']],
  },
  liftSchool: {
    5: [['Clean', 'Hang clean and front squat', 'yHangPowerClean 4 3 120 Stick or empty bar first; frontSquat 3 5-8 120; dbRow 3 8-10 90'],
      ['Snatch', 'Muscle snatch, light', 'yMuscleSnatch 4 3 90 Stick or empty bar first; yOverheadSquat 3 5 120 Only as deep as you stay balanced; latPulldown 3 8-10 90'], BIKE,
      ['Clean + pull', 'Power clean and pulls', 'yPowerClean 4 3 120 Light and crisp; yCleanDeadlift 3 5 120 Slow and tight off the floor; backExt 2 10-12 60'],
      ['Overhead', 'Push press and squat', 'yPushPress 4 4 120 Dip and drive with the legs; squat 3 5-8 150; cableRow 2 8-10 90']],
    4: [['Clean', 'Hang clean and front squat', 'yHangPowerClean 4 3 120 Stick or empty bar first; frontSquat 3 5-8 120; dbRow 3 8-10 90'],
      ['Snatch', 'Muscle snatch, light', 'yMuscleSnatch 4 3 90 Stick or empty bar first; yOverheadSquat 3 5 120 Only as deep as you stay balanced; latPulldown 3 8-10 90'],
      ['Clean + pull', 'Power clean and pulls', 'yPowerClean 4 3 120 Light and crisp; yCleanDeadlift 3 5 120 Slow and tight off the floor; backExt 2 10-12 60'],
      ['Overhead', 'Push press and squat', 'yPushPress 4 4 120 Dip and drive with the legs; squat 3 5-8 150; cableRow 2 8-10 90']],
  },
  strengthFirst: {
    5: [['Lower A', 'Squat first', 'squat 3 5-8 150; reverseLunge 2 8/side 75; lyingLegCurl 2 10-12 60'],
      ['Upper A', 'Bench and pull down', 'benchPress 3 5-8 150; latPulldown 3 8-10 90; lateralRaise 2 12-15 60'], BIKE,
      ['Lower B', 'Hinge first', 'rdl 3 6-8 150; legPress 3 8-10 120; calfRaise 2 10-15 60'],
      ['Upper B', 'Press and row', 'press 3 5-8 120; cableRow 3 8-10 90; dbBench 2 8-10 90']],
    4: [['Lower A', 'Squat first', 'squat 3 5-8 150; reverseLunge 2 8/side 75; lyingLegCurl 3 10-12 60'],
      ['Upper A', 'Bench and pull down', 'benchPress 3 5-8 150; latPulldown 3 8-10 90; lateralRaise 2 12-15 60'],
      ['Lower B', 'Hinge first', 'rdl 3 6-8 150; legPress 3 8-10 120; calfRaise 2 10-15 60'],
      ['Upper B', 'Press and row', 'press 3 5-8 120; cableRow 3 8-10 90; dbBench 2 8-10 90']],
  },
  foundation: {
    5: [['Lower A', 'Squat and legs', 'gobletSquat 3 8-10 90; lyingLegCurl 2 10-12 60; calfRaise 2 10-15 60'],
      ['Upper A', 'Press and pull down', 'dbBench 3 8-10 90; latPulldown 3 8-12 90; lateralRaise 2 12-15 60'], BIKE,
      ['Lower B', 'Hinge and legs', 'rdl 3 8-10 120; legPress 2 10-12 120; backExt 2 10-12 60'],
      ['Upper B', 'Press up and row', 'dbShoulderPress 3 8-10 90; cableRow 3 10-12 75; pushdown 2 10-15 60']],
    4: [['Lower A', 'Squat and legs', 'gobletSquat 3 8-10 90; lyingLegCurl 2 10-12 60; calfRaise 2 10-15 60'],
      ['Upper A', 'Press and pull down', 'dbBench 3 8-10 90; latPulldown 3 8-12 90; lateralRaise 2 12-15 60'],
      ['Lower B', 'Hinge and legs', 'rdl 3 8-10 120; legPress 2 10-12 120; backExt 2 10-12 60'],
      ['Upper B', 'Press up and row', 'dbShoulderPress 3 8-10 90; cableRow 3 10-12 75; pushdown 2 10-15 60']],
    3: [['Full body A', 'Squat, press, pull down', 'gobletSquat 3 8-10 90; dbBench 3 8-10 90; latPulldown 3 8-12 90'],
      ['Full body B', 'Hinge, press up, row', 'rdl 3 8-10 120; dbShoulderPress 3 8-10 90; cableRow 3 10-12 75'],
      ['Full body C', 'Legs, press, row', 'legPress 2 10-12 120; machinePress 2 10-12 75; dbRow 2 10-12 75; lyingLegCurl 2 10-12 60']],
  },
  firstSteps: {
    5: [['Lower A', 'Squat and bridge', 'gobletSquat 3 10-12 90; gluteBridge 2 12-15 60; xStandingDumbbellCalfRaise 2 12-15 45'],
      ['Upper A', 'Push and pull', 'inclinePushUp 3 8-12 75; dbRow 3 10-12 75; curl 2 10-12 60'], WALK,
      ['Lower B', 'Hinge and lunge', 'xStiffLeggedDumbbellDeadlift 3 10-12 90; reverseLunge 2 8/side 75; singleLegBridge 2 8-10 60'],
      ['Upper B', 'Press and row', 'xStandingDumbbellShoulderPress 3 10-12 75; xBentOverDumbbellRow 3 10-12 75; lateralRaise 2 12-15 45']],
    4: [['Lower A', 'Squat and bridge', 'gobletSquat 3 10-12 90; gluteBridge 2 12-15 60; xStandingDumbbellCalfRaise 2 12-15 45'],
      ['Upper A', 'Push and pull', 'inclinePushUp 3 8-12 75; dbRow 3 10-12 75; curl 2 10-12 60'],
      ['Lower B', 'Hinge and lunge', 'xStiffLeggedDumbbellDeadlift 3 10-12 90; reverseLunge 2 8/side 75; singleLegBridge 2 8-10 60'],
      ['Upper B', 'Press and row', 'xStandingDumbbellShoulderPress 3 10-12 75; xBentOverDumbbellRow 3 10-12 75; lateralRaise 2 12-15 45']],
    3: [['Full body A', 'Squat, push, pull', 'gobletSquat 2 10-12 90; inclinePushUp 2 8-12 75; dbRow 2 10-12 75; gluteBridge 2 12-15 60'],
      ['Full body B', 'Hinge, press, lunge', 'xStiffLeggedDumbbellDeadlift 2 10-12 90; xStandingDumbbellShoulderPress 2 10-12 75; reverseLunge 2 8/side 75; curl 2 10-12 60'],
      ['Full body C', 'Squat, floor press, row', 'xDumbbellSquat 2 10-12 90; xDumbbellFloorPress 2 10-12 75; xBentOverDumbbellRow 2 10-12 75; lateralRaise 2 12-15 45']],
  },
  homeStart: {
    5: [['Legs A', 'Squat and bridge', 'xBodyweightSquat 3 10-15 60; gluteBridge 3 12-15 60; singleCalf 2 10-15 45 Each leg'],
      ['Upper A', 'Push and row', 'inclinePushUp 3 6-12 75; towelRow 3 8-12 60; superman 2 10-12 45'], WALK,
      ['Legs B', 'Lunge and hamstrings', `xBodyweightWalkingLunge 2 6-10 75 ${L}; singleLegBridge 3 6-10 60 ${L}; wallSit 2 30s 60`],
      ['Upper B', 'Push and row again', 'xWideInclinePushUp 3 6-12 75; tableRow 3 5-10 90 Knees bent makes it easier. Check the table is solid; xCloseGripInclinePushUp 2 6-12 75']],
    4: [['Legs A', 'Squat and bridge', 'xBodyweightSquat 3 10-15 60; gluteBridge 3 12-15 60; singleCalf 2 10-15 45 Each leg'],
      ['Upper A', 'Push and row', 'inclinePushUp 3 6-12 75; towelRow 3 8-12 60; superman 2 10-12 45'],
      ['Legs B', 'Lunge and hamstrings', `xBodyweightWalkingLunge 2 6-10 75 ${L}; singleLegBridge 3 6-10 60 ${L}; wallSit 2 30s 60`],
      ['Upper B', 'Push and row again', 'xWideInclinePushUp 3 6-12 75; tableRow 3 5-10 90 Knees bent makes it easier. Check the table is solid; xCloseGripInclinePushUp 2 6-12 75']],
  },
  dumbbellStart: {
    5: [['Lower A', 'Squat and bridge', 'gobletSquat 3 8-12 90; gluteBridge 3 12-15 60; xStandingDumbbellCalfRaise 2 12-15 45'],
      ['Upper A', 'Press and row', 'xDumbbellFloorPress 3 8-12 90; dbRow 3 8-12 75; curl 2 10-12 60'], WALK,
      ['Lower B', 'Hinge and lunge', `xStiffLeggedDumbbellDeadlift 3 8-12 90; xDumbbellSplitSquat 3 8-10 75 ${L}; singleLegBridge 2 8-12 60 ${L}`],
      ['Upper B', 'Shoulders and row', 'xStandingDumbbellShoulderPress 3 8-12 75; xBentOverDumbbellRow 3 10-12 75; inclinePushUp 2 8-12 75']],
    4: [['Lower A', 'Squat and bridge', 'gobletSquat 3 8-12 90; gluteBridge 3 12-15 60; xStandingDumbbellCalfRaise 2 12-15 45'],
      ['Upper A', 'Press and row', 'xDumbbellFloorPress 3 8-12 90; dbRow 3 8-12 75; curl 2 10-12 60'],
      ['Lower B', 'Hinge and lunge', `xStiffLeggedDumbbellDeadlift 3 8-12 90; xDumbbellSplitSquat 3 8-10 75 ${L}; singleLegBridge 2 8-12 60 ${L}`],
      ['Upper B', 'Shoulders and row', 'xStandingDumbbellShoulderPress 3 8-12 75; xBentOverDumbbellRow 3 10-12 75; inclinePushUp 2 8-12 75']],
  },
  // ---------- Fat loss and recomposition ----------
  liftWalk: { 4: [0, 1, 2, 4], 3: [0, 2, 4] },
  strengthBase: { 4: [0, 1, 2, 4], 3: [0, 2, 4] },
  threeDayBalance: {
    5: [['Squat day', 'Squat and legs', 'squat 3 6-8 150; lyingLegCurl 3 10-12 60; calfRaise 2 10-15 60'],
      ['Push + pull A', 'Bench and row', 'benchPress 3 6-8 150; cableRow 3 10-12 75; lateralRaise 2 12-15 45'], BIKE,
      ['Hinge day', 'Hinge and split squat', 'rdl 3 8-10 120; bulgarian 3 8/side 90; hipThrust 2 8-12 90'],
      ['Push + pull B', 'Press and pull down', 'press 3 6-8 120; latPulldown 3 8-12 90; inclinePress 2 8-12 90; hammerCurl 2 10-12 45']],
    4: [['Squat day', 'Squat and legs', 'squat 3 6-8 150; lyingLegCurl 3 10-12 60; calfRaise 2 10-15 60'],
      ['Push + pull A', 'Bench and row', 'benchPress 3 6-8 150; cableRow 3 10-12 75; lateralRaise 2 12-15 45'],
      ['Hinge day', 'Hinge and split squat', 'rdl 3 8-10 120; bulgarian 3 8/side 90; hipThrust 2 8-12 90'],
      ['Push + pull B', 'Press and pull down', 'press 3 6-8 120; latPulldown 3 8-12 90; inclinePress 2 8-12 90; hammerCurl 2 10-12 45']],
  },
  homeProgression: {
    5: [['Lower A', 'Squat and bridge', `gobletSquat 3 10-15 75; singleLegBridge 3 10-15 60 ${L}; xStandingDumbbellCalfRaise 2 12-20 45`],
      ['Upper A', 'Floor press and row', 'xDumbbellFloorPress 3 8-15 75; xBentOverDumbbellRow 3 10-15 75; curl 2 10-15 60'], WALK,
      ['Lower B', 'Hinge and split squat', `xStiffLeggedDumbbellDeadlift 3 10-15 90; xDumbbellSplitSquat 3 8-12 75 ${L}; gluteBridge 2 12-15 60`],
      ['Upper B', 'Shoulders, row, push-up', 'xStandingDumbbellShoulderPress 3 8-15 75; dbRow 3 10-15 60; pushUp 2 8-20 60']],
    4: [['Lower A', 'Squat and bridge', `gobletSquat 3 10-15 75; singleLegBridge 3 10-15 60 ${L}; xStandingDumbbellCalfRaise 2 12-20 45`],
      ['Upper A', 'Floor press and row', 'xDumbbellFloorPress 3 8-15 75; xBentOverDumbbellRow 3 10-15 75; curl 2 10-15 60'],
      ['Lower B', 'Hinge and split squat', `xStiffLeggedDumbbellDeadlift 3 10-15 90; xDumbbellSplitSquat 3 8-12 75 ${L}; gluteBridge 2 12-15 60`],
      ['Upper B', 'Shoulders, row, push-up', 'xStandingDumbbellShoulderPress 3 8-15 75; dbRow 3 10-15 60; pushUp 2 8-20 60']],
  },
  upperLower: {
    5: [0, 1, 2, 3, ['Upper C', 'Arms, shoulders, back', 'cableRow 3 10-12 90; machinePress 3 10-12 90; cableCurl 3 10-15 60; pushdown 3 10-15 60']],
    3: [['Upper', 'Bench, row, press', 'benchPress 3 6-8 150; bentRow 3 6-8 120; dbShoulderPress 3 8-10 90'],
      ['Lower', 'Squat, hinge, calves', 'squat 3 6-8 180; rdl 3 8-10 120; calfRaise 3 10-15 45'],
      ['Full body', 'Lighter: everything once', 'legPress 3 10-12 120; inclinePress 3 8-12 90; latPulldown 3 8-12 90; hipThrust 2 8-12 90; lateralRaise 2 12-15 45']],
  },
  leanPushPullLegs: { 4: [0, 1, 2, 4], 3: [0, 1, 2].map((_, i) => [
    ['Full body A', 'Squat, bench, row', 'squat 4 5-8 180; benchPress 4 5-8 150; chestRow 3 8-10 90; lateralRaise 3 12-15 60'],
    ['Full body B', 'Hinge, press, pull-up', 'rdl 4 6-10 120; dbShoulderPress 3 8-12 90; pullUp 4 5-8 120; seatedLegCurl 3 10-15 60; pushdown 2 10-15 60'],
    ['Full body C', 'Legs, incline, back', 'legPress 4 10-12 120; inclinePress 4 8-10 120; latPulldown 3 10-12 90; hipThrust 3 8-10 90; xEzBarCurl 2 8-12 60']][i]) },
  // ---------- Build muscle ----------
  bodySplit: {
    4: [['Chest + triceps', 'Upper chest first', 'xInclineBarbellBenchPress 4 6-10 150; dbBench 3 8-12 120; pecDeck 3 10-15 90; xOverheadCableTricepsExtension 3 10-12 75; pushdown 3 10-15 60'],
      ['Back + biceps', 'Width, then thickness', 'latPulldown 4 8-12 120; chestRow 4 8-12 120; cableRow 3 10-12 90; xInclineDumbbellCurl 3 8-12 60; xRopeHammerCurl 3 10-15 60'],
      ['Legs', 'Quads, hamstrings, calves', 'hackSquat 4 8-12 150; rdl 4 8-10 150; legPress 3 10-15 120; seatedLegCurl 4 10-15 75; seatedCalf 4 12-15 60'],
      ['Shoulders', 'Shoulders, with a little chest', 'dbShoulderPress 4 8-12 120; machinePress 3 10-12 90; cableLateral 4 12-15 60; rearDeltFly 4 12-15 60']],
    3: [['Chest + shoulders', 'Press first, then sides', 'xInclineBarbellBenchPress 4 6-10 150; dbBench 3 8-12 120; dbShoulderPress 3 8-12 90; cableLateral 4 12-15 60; pushdown 3 10-15 60'],
      ['Back + arms', 'Pull first, then arms', 'latPulldown 4 8-12 120; chestRow 4 8-12 120; rearDeltFly 3 12-15 60; xInclineDumbbellCurl 3 8-12 60; xOverheadCableTricepsExtension 3 10-12 75'],
      ['Legs', 'Quads, hamstrings, calves', 'hackSquat 4 8-12 150; rdl 4 8-10 150; legPress 3 10-15 120; seatedLegCurl 4 10-15 75; seatedCalf 4 12-15 60']],
  },
  pushPullLegs: {
    5: [0, 1, 2, ['Upper', 'Shoulders, chest, back', 'press 3 6-8 150; machinePress 3 8-12 90; latPulldown 4 8-12 90; chestRow 3 10-12 90; cableLateral 3 12-15 60; hammerCurl 2 10-12 60; pushdown 2 10-15 60'], 5],
    4: [['Upper A', 'Heavier: chest and back', 'benchPress 4 6-8 150; bentRow 4 6-8 120; dbShoulderPress 3 8-12 90; pullUp 3 6-10 120; xOverheadCableTricepsExtension 3 10-15 60; barbellCurl 3 8-12 60'], 2,
      ['Upper B', 'Lighter: shoulders and arms', 'inclinePress 4 8-10 120; latPulldown 4 8-12 90; machinePress 3 8-12 90; chestRow 3 10-12 90; lateralRaise 4 12-15 60; hammerCurl 2 10-12 60; pushdown 2 10-15 60'], 5],
    3: [['Push', 'Chest, shoulders, triceps', 'benchPress 4 6-8 150; inclinePress 4 8-10 120; dbShoulderPress 3 8-12 90; lateralRaise 4 12-15 60; pushdown 4 10-15 60'],
      ['Pull', 'Back, rear shoulders, biceps', 'pullUp 4 6-10 120; bentRow 4 6-8 120; chestRow 3 10-12 90; facePull 3 12-15 60; barbellCurl 4 8-12 60'],
      ['Legs', 'Quads, hamstrings, calves', 'squat 4 6-8 180; rdl 4 8-10 120; legPress 4 10-12 120; seatedLegCurl 3 10-15 60; calfRaise 4 10-15 60']],
  },
  dumbbellHard: {
    5: [0, 1, 2, 3, ['Arms + shoulders', 'Shorter: arms and side shoulders', 'xStandingDumbbellShoulderPress 3 10-15 75; xWidePushUp 2 10-20 60; lateralRaise 4 12-20 45; curl 3 10-15 45; xLyingDumbbellTricepsExtension 3 10-15 45']],
    3: [['Full body A', 'Press, row, split squat', `xDumbbellFloorPress 5 6-10 120; xBentOverDumbbellRow 5 6-10 120; xDumbbellSplitSquat 4 8-12 90 ${L}; xStandingDumbbellCalfRaise 3 12-20 60; curl 3 8-12 60`],
      ['Full body B', 'Hinge, shoulders, row', 'xStiffLeggedDumbbellDeadlift 4 8-12 120; xStandingDumbbellShoulderPress 4 8-12 90; dbRow 4 8-12 75; gobletSquat 4 12-20 90; xLyingDumbbellTricepsExtension 3 10-12 60'],
      ['Full body C', 'Push-up, one-leg work, row', `deficitPushUp 4 8-15 90; chairBulgarian 4 8-12 90 ${L}; xNeutralGripDumbbellRow 4 10-12 75; slidingLegCurl 4 8-12 75; rearDeltFly 3 12-15 60`]],
  },
  inferno: { 5: [0, BIKE, 1, BIKE, 2], 4: [0, 1, BIKE, 2] },
  // ---------- Powerlifting and power building ----------
  bigThreeBuilder: {
    5: [0, 1, ['Back + legs', 'Lighter: back and single leg', `chestRow 3 8-12 90; bulgarian 2 8-10 90 ${L}; latPulldown 3 10-12 90; calfRaise 3 10-15 60`], 2, 3],
    3: [['Squat + bench', 'Heavy squat, lighter bench', 'squat 4 4 210; benchPress 4 6 150; cableRow 3 8-10 90; lyingLegCurl 3 8-10 75'],
      ['Bench', 'Heavy bench and press', 'benchPress 5 4 210; press 3 6 120; pullUp 3 6-8 120; pushdown 2 10-15 60; facePull 2 12-15 60'],
      ['Deadlift', 'Heavy pull, lighter squat', 'deadlift 4 3 240; squat 3 6 180; dbRow 3 8-10 90; backExt 2 10-12 60']],
  },
  heavyThree: {
    5: [['Squat', 'Heavy squat and legs', 'squat 4 4-6 180; legPress 3 8-12 120; lyingLegCurl 4 10-12 60; calfRaise 3 10-15 60'],
      ['Bench', 'Heavy bench and row', 'benchPress 5 4-6 180; chestRow 4 8-12 90; lateralRaise 3 12-15 60; pushdown 3 10-15 60'],
      ['Arms + back', 'Lighter: pull and arms', 'pullUp 4 6-8 120; facePull 3 12-15 60; curl 3 10-12 60; xOverheadCableTricepsExtension 3 10-15 60'],
      ['Deadlift', 'Heavy pull and legs', 'deadlift 3 3-5 210; hackSquat 3 8-12 120; seatedLegCurl 3 10-15 60'],
      ['Press', 'Overhead, incline, row', 'press 4 4-6 150; inclinePress 4 6-10 120; cableRow 4 10-12 90; hammerCurl 3 10-12 60']],
    4: [['Squat', 'Heavy squat and legs', 'squat 4 4-6 180; legPress 3 8-12 120; lyingLegCurl 4 10-12 60; calfRaise 3 10-15 60'],
      ['Bench', 'Heavy bench and row', 'benchPress 5 4-6 180; chestRow 4 8-12 90; lateralRaise 3 12-15 60; pushdown 3 10-15 60; curl 3 10-12 60'],
      ['Deadlift', 'Heavy pull and legs', 'deadlift 3 3-5 210; hackSquat 3 8-12 120; hipThrust 3 6-8 120; seatedLegCurl 3 10-15 60'],
      ['Press', 'Overhead, incline, back', 'press 4 4-6 150; inclinePress 4 6-10 120; pullUp 4 6-8 120; cableRow 3 10-12 90; hammerCurl 3 10-12 60']],
  },
  heavyFive: {
    4: [['Heavy lower', 'Squat and hamstrings', 'squat 5 3-5 210; legPress 3 8-10 120; seatedLegCurl 4 10-15 60; calfRaise 4 10-15 60'],
      ['Heavy upper', 'Bench, row, press', 'benchPress 5 3-5 210; chestRow 4 6-8 120; press 3 5-8 120; chinUp 3 6-8 120; lateralRaise 3 12-15 60'],
      ['Pull + legs', 'Deadlift, then size', 'deadlift 3 3-5 240; hackSquat 4 8-12 120; hipThrust 3 8-10 120; barbellCurl 3 8-12 60'],
      ['Push + back', 'Chest, shoulders, back', 'inclinePress 4 8-12 90; latPulldown 4 8-12 90; cableFly 3 12-15 60; rearDeltFly 3 12-15 60; xOverheadCableTricepsExtension 4 10-15 60']],
    3: [['Squat + bench', 'Heavy legs and chest', 'squat 5 3-5 210; benchPress 5 3-5 210; chestRow 4 6-8 120; seatedLegCurl 3 10-15 60'],
      ['Press + pull', 'Shoulders, back, arms', 'press 4 5-8 120; chinUp 4 6-8 120; inclinePress 4 8-12 90; lateralRaise 4 12-15 60; barbellCurl 3 8-12 60; xOverheadCableTricepsExtension 3 10-15 60'],
      ['Deadlift + legs', 'Heavy pull, then legs', 'deadlift 3 3-5 240; hackSquat 4 8-12 120; latPulldown 4 8-12 90; hipThrust 3 8-10 120; calfRaise 3 10-15 60']],
  },
  // ---------- Olympic lifting and power ----------
  barSpeed: {
    5: [['Snatch', 'Snatch and overhead squat', 'yPowerSnatch 5 2 120; yOverheadSquat 3 3 120; pullUp 3 6 90'],
      ['Clean', 'Clean and front squat', 'yHangClean 5 2 120; frontSquat 3 3 150; backExt 3 10 60'],
      ['Press + back', 'Lighter: overhead and rows', 'yPushPress 4 3 120; press 3 5 120; dbRow 3 8-10 90'],
      ['Pulls', 'Snatch and clean pulls', 'ySnatchDeadlift 3 3 120; yCleanPull 3 3 120; backExt 2 10 60'],
      ['Full lifts', 'Both lifts, singles', 'ySnatch 6 1 120; yCleanAndJerk 6 1 150']],
    4: [['Snatch', 'Snatch and overhead squat', 'yPowerSnatch 5 2 120; yOverheadSquat 3 3 120; ySnatchDeadlift 3 3 120'],
      ['Clean', 'Clean and front squat', 'yHangClean 5 2 120; frontSquat 4 3 150; backExt 3 10 60'],
      ['Press + back', 'Lighter: overhead and pull', 'yPushPress 4 3 120; pullUp 3 6 90; dbRow 3 8-10 90'],
      ['Full lifts', 'Both lifts, then pulls', 'ySnatch 6 1 120; yCleanAndJerk 6 1 150; yCleanPull 3 3 120']],
  },
  fullLifts: {
    5: [0, 1, ['Upper strength', 'Lighter: press and back', 'press 4 5 120; pullUp 3 6-8 90; dbRow 3 8-10 90; facePull 2 12-15 60'],
      ['Power day', 'Lighter and faster', 'yPowerSnatch 5 2 120; yPowerClean 5 2 120; yPushPress 3 4 120'],
      ['Both lifts', 'Singles, then front squat', 'yCleanAndJerk 6 1 180; yHangSnatch 5 1 150; frontSquat 4 3 180']],
    3: [['Snatch', 'Snatch, pull, squat', 'ySnatch 6 2 150; ySnatchDeadlift 3 3 150; squat 4 4 180; pullUp 3 6-8 90'],
      ['Clean & jerk', 'Clean, jerk, pull', 'yClean 5 2 180; ySplitJerk 4 2 150; yCleanPull 3 3 150; press 3 5 120'],
      ['Both lifts', 'Singles, then front squat', 'yCleanAndJerk 6 1 180; yHangSnatch 5 1 150; frontSquat 4 3 180; dbRow 3 8-10 90']],
  },
  athleteMode: {
    5: [0, 1, BIKE, 2, ['Upper strength', 'Shorter: press and row', 'press 3 5 120; dbRow 3 6-8 90; chinUp 3 6 90; facePull 2 15 60']],
    4: [0, 1, 2, ['Upper strength', 'Shorter: press and row', 'press 3 5 120; dbRow 3 6-8 90; chinUp 3 6 90; facePull 2 15 60']],
  },
  powerStrength: {
    5: [0, 1, BIKE, 2, ['Speed + strength', 'Snatch, press, row', "yPowerSnatch 4 2 150 Light and fast: technique before load; press 3 5 150; dbRow 3 8 90; deadBug 3 10/side 45"]],
    3: [0, 1, 2],
  },
  springLoaded: {
    5: [0, ['Upper strength', 'Bench, row, press', 'benchPress 3 5 150; bentRow 3 6 120; press 3 6 120; facePull 2 15 60'], BIKE, 1,
      ['Lower strength', 'Squat and hamstrings', 'squat 3 5 180; rdl 3 6 120; lyingLegCurl 2 10 60']],
    4: [0, ['Upper strength', 'Bench, row, press', 'benchPress 3 5 150; bentRow 3 6 120; press 3 6 120; facePull 2 15 60'], 1,
      ['Lower strength', 'Squat and hamstrings', 'squat 3 5 180; rdl 3 6 120; lyingLegCurl 2 10 60']],
    3: [0, ['Strength', 'Squat, bench, row', 'squat 3 5 180; benchPress 3 5 150; bentRow 3 6 120; rdl 2 6 120'], 1],
  },
  engineIron: { 4: [0, 3, 2, 4], 3: [0, 2, 4] },
};

// Saturday, when someone picks 6 days: short and light, for muscles that lag (QK, 29 Dec 2026: "Saturday is optional ...
// work on their weak muscles ... their arms or anything"). The month's own weak points are added to the shortest session
// (js/personal.js addWeak), which is usually this one. About 25 minutes [J].
const SATURDAY = {
  gym: 'cableCurl 3 10-15 60; pushdown 3 10-15 60; lateralRaise 3 12-15 60; facePull 2 12-15 60',
  dumbbells: 'curl 3 10-15 60; xLyingDumbbellTricepsExtension 3 10-15 60; lateralRaise 3 12-15 45; rearDeltFly 2 12-15 45',
  bands: 'bandPullApart 3 15-20 45; xBandedLateralRaise 3 15-20 45; pushUp 2 8-15 60; bandPulldown 2 12-15 60',
  none: 'towelCurl 3 8-12 60; xCloseGripInclinePushUp 3 8-15 60; superman 2 12-15 45; singleCalf 2 12-20 45 Each leg',
};
export const saturday = (kit = 'gym') => ({ name: 'Weak muscles', focus: 'Optional: arms, shoulders and back', items: parse(SATURDAY[kit] || SATURDAY.gym), optional: true });

/** Days a week written by hand for a programme, or []. Six is the 5-day week plus the optional Saturday. */
export const writtenDays = id => (RAW[id] ? [...Object.keys(RAW[id]).map(Number), ...(id === 'pushPullLegs' ? [] : [6])] : []);
/** That programme's sessions at `n` days a week, or null. `own`: its own sessions, for days a week shares with it. */
export function writtenWeek(id, n, own = [], kit = 'gym') {
  if (n === 6 && writtenDays(id).includes(6)) { const five = writtenWeek(id, 5, own) || (own.length === 5 ? own : null); return five && [...five, saturday(kit)]; }
  const w = RAW[id]?.[n]; if (!w) return null;
  const out = w.map(d => (typeof d === 'number' ? own[d] : { name: d[0], focus: d[1], items: parse(d[2]), ...(d[3] ? { kind: d[3] } : {}) }));
  if (out.some(d => !d)) return null;
  const seen = {}; // two easy days in a week read "Easy cardio 1" and "2"
  return out.map(d => { const same = out.filter(x => x.name === d.name).length; if (same < 2) return d; seen[d.name] = (seen[d.name] || 0) + 1; return { ...d, name: `${d.name} ${seen[d.name]}` }; });
}
