// Performance Lab rule table: finding → plain-English line → corrective programme. DATA ONLY, so QK can review and
// tune it without touching code (docs/perflab-rules.md lists every rule; each one is marked "[J] needs QK sign-off").
// The engine that reads this table is js/perflab.js (draftFor). Tests: tests/perflab.test.mjs.
//
// How a rule works:
//   when:      which movements it applies to ('squat', 'sprint', 'bowling', 'kick', 'other'); empty = all
//   metric:    the measurement it reads (js/lab3d.js / server body3d field names). Several = first one present.
//              Special: 'asym:Knee bend' / 'asym:Hip bend' read the left/right difference from the report.
//   moment:    'key' = the value at the key moment (deepest point / ball release), else 'max' or 'min' over the clip,
//              or 'knee60' = at about 60° of knee bend on the way down (same side's knee, from the stored curves)
//   test:      { gt } or { lt }: the threshold in degrees. For asymmetry also { pct } (both must be met).
//   side:      'L' | 'R' when the rule is about one side (the text gets "left"/"right").
//   priority:  1 = most important. Findings are ordered by this, then by how far past the threshold.
//   athlete:   false = coach only (shown as a flag to the coach, never put in the athlete's version).
//   text:      the athlete line. {side} = left/right, {v} = the number (whole degrees, "about").
//   drills:    by movement ('default' when no movement-specific list): { id (js/library.js), sets, reps, perWeek }.
//   swap:      other library exercises the coach can swap in.
// Wording rules: coaching and screening estimates only. Never diagnose, never promise a result or a timeframe.

export const RULES_VERSION = 1;

/** Days to the retest: normal, and sooner when a priority-1 finding is in the draft. [J] */
export const RETEST = { days: 42, soonerDays: 28 };

/** Fewest and most findings in a draft. */
export const FINDINGS = { min: 3, max: 5 };

const D = (id, sets, reps, perWeek) => ({ id, sets, reps, perWeek });

export const RULES = [
  {
    // Bowling and kicking are one-sided on purpose, so left/right differences are only judged in squats and sprints.
    id: 'asymKnee', when: ['squat', 'sprint', 'other'], metric: 'asym:Knee bend', test: { gt: 10, pct: 10 }, priority: 1,
    text: 'Your {weak} knee bent about {v}° less than your {strong} knee. The plan below works each leg on its own.',
    drills: {
      default: [D('bulgarian', 3, '6–8 each leg', 2), D('singleLegBridge', 3, '10 each leg', 2), D('stepUp', 2, '8 each leg', 2)],
      sprint: [D('bulgarian', 3, '6 each leg', 2), D('ySingleLegPushOff', 3, '5 each leg', 2), D('singleLegRdl', 2, '8 each leg', 2)],
    },
    swap: ['xDumbbellSplitSquat', 'splitSquatSupported', 'reverseLunge'],
  },
  {
    id: 'asymHip', when: ['squat', 'sprint', 'other'], metric: 'asym:Hip bend', test: { gt: 10, pct: 10 }, priority: 1,
    text: 'Your {weak} hip bent about {v}° less than your {strong} hip. The plan below works each side on its own.',
    drills: {
      default: [D('singleLegRdl', 3, '8 each leg', 2), D('reverseLunge', 3, '8 each leg', 2), D('yKneelingHipFlexor', 2, '30 s each side', 4)],
      sprint: [D('singleLegRdl', 3, '6 each leg', 2), D('aSkip', 3, '20 m', 2), D('yKneelingHipFlexor', 2, '30 s each side', 4)],
    },
    swap: ['hipHingeDowel', 'xDeficitReverseLunge', 'yIntermediateHipFlexorAndQuadStretch'],
  },
  // Knee in: judged at about 60° of knee bend, not at the deepest point, where the 3D angle mostly tracks depth
  // (AddBiomechanics lab squats). Signed off by QK, 11 Dec 2026; docs/norms-addbiomechanics-2026-12-11.md.
  {
    id: 'kneeInL', when: ['squat', 'kick', 'other'], metric: ['valgusL', 'hipAddL'], moment: 'knee60', side: 'L', test: { gt: 10 }, priority: 2,
    text: 'Your {side} knee moved in on the way down (about {v}°). The plan below trains the hip to keep the knee in line with the toes.',
    drills: { default: [D('bandedWalk', 3, '12 steps each way', 3), D('clamshell', 2, '15 each side', 3), D('gobletSquat', 3, '8, slow down', 2)] },
    swap: ['hipAbduction', 'isoHipAbd', 'xBandedSquat', 'sidePlankAbd'],
  },
  {
    id: 'kneeInR', when: ['squat', 'kick', 'other'], metric: ['valgusR', 'hipAddR'], moment: 'knee60', side: 'R', test: { gt: 10 }, priority: 2,
    text: 'Your {side} knee moved in on the way down (about {v}°). The plan below trains the hip to keep the knee in line with the toes.',
    drills: { default: [D('bandedWalk', 3, '12 steps each way', 3), D('clamshell', 2, '15 each side', 3), D('gobletSquat', 3, '8, slow down', 2)] },
    swap: ['hipAbduction', 'isoHipAbd', 'xBandedSquat', 'sidePlankAbd'],
  },
  // Ankle 18° (was 25°) and trunk lean 65° (was 45°): the old lines flagged 5 and 9 of 10 healthy lab squatters
  // (AddBiomechanics). Signed off by QK, 11 Dec 2026; docs/norms-addbiomechanics-2026-12-11.md.
  {
    id: 'ankleL', when: ['squat'], metric: 'ankleL', moment: 'key', side: 'L', test: { lt: 18 }, priority: 2,
    text: 'Your {side} ankle bent forward only about {v}° at the bottom. Ankle mobility work may help you sit deeper.',
    drills: { default: [D('kneeToWallMob', 2, '10 each side', 5), D('yCalfStretchHandsAgainstWall', 2, '30 s each side', 5), D('gobletSquat', 2, '5 with a 3 s pause', 2)] },
    swap: ['yAnkleCircles', 'ankleAlphabet', 'yCalfStretchElbowsAgainstWall'],
  },
  {
    id: 'ankleR', when: ['squat'], metric: 'ankleR', moment: 'key', side: 'R', test: { lt: 18 }, priority: 2,
    text: 'Your {side} ankle bent forward only about {v}° at the bottom. Ankle mobility work may help you sit deeper.',
    drills: { default: [D('kneeToWallMob', 2, '10 each side', 5), D('yCalfStretchHandsAgainstWall', 2, '30 s each side', 5), D('gobletSquat', 2, '5 with a 3 s pause', 2)] },
    swap: ['yAnkleCircles', 'ankleAlphabet', 'yCalfStretchElbowsAgainstWall'],
  },
  {
    id: 'trunkLeanSquat', when: ['squat'], metric: 'trunkLean', moment: 'key', test: { gt: 65 }, priority: 3,
    text: 'You leaned forward a lot at the bottom (about {v}° from upright). The plan below builds a more upright squat.',
    drills: { default: [D('gobletSquat', 3, '8, chest tall', 2), D('deadBug', 3, '8 each side', 3), D('thoracicExt', 2, '10', 4)] },
    swap: ['xBoxSquat', 'wallSit', 'birdDog'],
  },
  {
    id: 'shallowSquat', when: ['squat'], metric: ['kneeL', 'kneeR'], moment: 'key', test: { lt: 80 }, priority: 3,
    text: 'Your squat reached about {v}° of knee bend. If your coach wants more depth, the plan below works on it step by step.',
    drills: { default: [D('xBoxSquat', 3, '8 to a low box', 2), D('gobletSquat', 2, '5 with a 3 s pause', 2), D('kneeToWallMob', 2, '10 each side', 4)] },
    swap: ['wallSit', 'splitSquatSupported'],
  },
  {
    id: 'sideBendBowling', when: ['bowling'], metric: 'sideBend', moment: 'key', test: { gt: 40 }, priority: 2, absolute: true,
    text: 'Your trunk bent sideways a lot at ball release (about {v}°). The plan below builds side-on trunk strength for bowling.',
    drills: { default: [D('sidePlank', 3, '30 s each side', 3), D('pallof', 3, '10 each side', 2), D('copenhagenShort', 2, '20 s each side', 2)] },
    swap: ['sidePlankKnee', 'pallofBand', 'yStandingLateralStretch'],
  },
  {
    id: 'separationLow', when: ['bowling', 'kick'], metric: 'separation', moment: 'max', test: { lt: 20 }, priority: 3, absolute: true,
    text: 'Your hips and shoulders turned together, with about {v}° between them. The plan below works on turning the upper back on its own.',
    drills: {
      default: [D('seatedThoracicRot', 2, '8 each side', 4), D('landmineRotation', 3, '8 each side', 2), D('woodChop', 2, '10 each side', 2)],
      kick: [D('seatedThoracicRot', 2, '8 each side', 4), D('pallof', 3, '10 each side', 2), D('yTorsoRotation', 2, '10 each side', 4)],
    },
    swap: ['yTorsoRotation', 'pilHipTwist', 'landminePunch'],
  },
  {
    id: 'kneeDriveSprint', when: ['sprint'], metric: ['hipL', 'hipR'], moment: 'max', test: { lt: 70 }, priority: 2,
    text: 'Your knee drive reached about {v}° of hip bend. The plan below works on lifting the knee higher in each stride.',
    drills: { default: [D('aSkip', 3, '20 m', 2), D('yLinearAccelerationWallDrill', 3, '10 each leg', 2), D('standingKneeDriveBand', 2, '10 each leg', 3)] },
    swap: ['run_bSkip', 'hipFlexorIso', 'yFastSkipping'],
  },
  {
    id: 'trunkUprightSprint', when: ['sprint'], metric: 'trunkLean', moment: 'max', test: { lt: 15 }, priority: 3,
    text: 'You stayed quite upright in the first steps (about {v}° of forward lean). The plan below practises a stronger forward push.',
    drills: { default: [D('yLinearAccelerationWallDrill', 3, '10 each leg', 2), D('ySingleLegPushOff', 3, '5 each leg', 2), D('plank', 2, '30 s', 3)] },
    swap: ['aSkip', 'yLateralBound'],
  },
  {
    // Deep analysis only (needs a slow-motion side-on clip: server/deep events.running). Limits set 12 Dec 2026 from the
    // AddBiomechanics check (docs/norms-addbiomechanics-2026-12-11.md on claude/fx-norms): overstride 30 cm kept (0 of 16
    // runners flagged); shin at strike raised 12° -> 15° (8 of 10 normal runners passed 12° at 5 m/s).
    id: 'overstrideSprint', when: ['sprint'], metric: 'overstrideCm', moment: 'key', test: { gt: 30 }, priority: 2, unit: ' cm',
    text: 'Your foot landed about {v} cm ahead of your hips. The plan below practises landing closer under your body.',
    drills: { default: [D('aSkip', 3, '20 m', 2), D('run_bSkip', 3, '20 m', 2), D('pogoJumps', 3, '10', 2)] },
    swap: ['yFastSkipping', 'yLinearAccelerationWallDrill'],
  },
  {
    id: 'shinStrikeSprint', when: ['sprint'], metric: 'shinStrikeDeg', moment: 'key', test: { gt: 15 }, priority: 3,
    text: 'At each landing your ankle was ahead of your knee, with the shin about {v}° off upright. The plan below works on landing with the shin closer to upright and a quicker, stiffer contact.',
    drills: { default: [D('pogoJumps', 3, '10', 2), D('aSkip', 3, '20 m', 2), D('calfRaise', 3, '12', 3)] },
    swap: ['yFastSkipping', 'run_bSkip'],
  },
  {
    // Coach only: one camera can't judge a bowling action. Never written into the athlete's version.
    id: 'bowlingElbow', when: ['bowling'], flagMatch: /^Bowling elbow/, priority: 1, athlete: false,
    text: 'Bowling arm straightened about {v}° before release (screening estimate only; official tests use accredited labs).',
    drills: { default: [] }, swap: [],
  },
];

/**
 * Which everyday weak link (js/correctives-rules.js) each Performance Lab finding is the same fault as. While the
 * coach's approved programme for that fault is running, the app's own correctives for it stand down, so one fault
 * never gets two different sets of drills (js/weaklinks.js blocked(), reason 'perflab'). [J]
 */
export const WEAK_LINK = Object.freeze({
  asymKnee: 'asymmetry', asymHip: 'asymmetry', kneeInL: 'kneeValgus', kneeInR: 'kneeValgus',
  ankleL: 'ankleDF', ankleR: 'ankleDF', trunkLeanSquat: 'trunkLean', separationLow: 'thoracicRot',
});
/**
 * "Why it matters" line shown under each approved finding (athlete's plain-English card). Coaching reasons, worded
 * as "can" and "often", never as a medical claim. [J] needs QK sign-off
 */
export const MATTERS = Object.freeze({
  asymKnee: 'A big left/right gap means one leg does more of the work, which can limit power and make training uneven.',
  asymHip: 'When one hip moves less, the other side often makes up for it, which can make training uneven.',
  kneeInL: 'Knees that move in under load often point to hips that aren’t yet strong enough to hold the line.',
  kneeInR: 'Knees that move in under load often point to hips that aren’t yet strong enough to hold the line.',
  ankleL: 'Stiff ankles can stop you squatting deep without your heels lifting or your trunk tipping forward.',
  ankleR: 'Stiff ankles can stop you squatting deep without your heels lifting or your trunk tipping forward.',
  trunkLeanSquat: 'A lot of forward lean shifts load to the lower back and hips.',
  shallowSquat: 'More depth trains the legs through a bigger range, if your sport or coach needs it.',
  sideBendBowling: 'A lot of side-bend at release puts extra load on the trunk with every delivery.',
  separationLow: 'Turning the hips before the shoulders is one of the ways the body builds speed for throwing and kicking.',
  kneeDriveSprint: 'Higher knee drive gives each stride more room to push the ground back.',
  trunkUprightSprint: 'Leaning forward in the first steps helps you push back, not up.',
  overstrideSprint: 'Landing far ahead of the hips acts like a brake at every step.',
  shinStrikeSprint: 'Landing with the ankle well ahead of the knee often goes with a braking contact rather than a push.',
});

/** Days after the coach's retest date that the coach's programme still owns those faults. */
export const COVER_GRACE_DAYS = 14;

/** True statements used to reach the minimum number of findings when few rules fire. No drills. [J] */
export const GOOD_LINES = {
  noAsym: 'Your left and right sides moved about the same. Keep it that way.',
  depthOk: 'Your squat depth looked good for training (about {v}° of knee bend).',
  trunkOk: 'Your trunk stayed fairly upright (about {v}° from upright).',
  steady: 'The test was filmed clearly enough to compare with your next one.',
  // Added 2026-12-10 so a clean sprint, bowling or other test also reaches FINDINGS.min with true lines, not faults.
  kneeDriveOk: 'Good knee drive: your thigh came up to about {v}° of hip bend.',
  trunkSprintOk: 'Your trunk leaned forward about {v}° at its most, which suits fast running.',
  sideBendOk: 'Your trunk side-bend at release stayed moderate (about {v}°).',
  separationOk: 'Your hips and shoulders separated well (about {v}° at the most).',
  maintain: 'Nothing here needs changing now. Keep your usual training and repeat this test in about {d} weeks to see the trend.',
};

/** Words the athlete version must never contain (UAE health-advertising wording rules). */
export const BANNED = /\b(diagnos\w*|cure[sd]?|curing|treat(s|ed|ing|ment)?|heal(s|ed|ing)?|prevent\w*|injur(y|ies)\s+free|accura\w+|validated|guarantee\w*|clinical\w*|disorder)\b/i;
