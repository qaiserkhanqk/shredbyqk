// Weak-link rules: a movement pattern the app keeps noticing → a few corrective exercises from the app's own library,
// with sets, reps or time, days a week and where in the session. General population only (the club Performance Lab
// has its own sport drills). Used by js/weaklinks.js; documented in docs/weaklinks-rules.md.
// EVERY rule here is [J]: coaching judgement that needs QK's sign-off. They are patterns to train, never a diagnosis.
//
// camera: form-rule id (js/exercises.js) → the LIB pattern a re-check set must be (e.g. lu_torso → 'lunge').
// test:   how a deliberate assessment shows it (read in js/weaklinks.js collect()); text for the notice.
// areas:  pain areas (js/personal.js PAIN keys) where the rule stands down: the pain plan already covers that area.
// rehab:  rehab areas (js/rehab.js CONDITIONS[].area) where an active rehab programme owns it instead.
// add:    candidates in order; the first that suits the person (equipment, pain, skips) is used. where: 'warmup'
//         (activation, at the start) or 'accessory' (at the end). perSession: how many of them go into one session.

export const MAX_PER_SESSION = 3;     // corrective exercises in one session, all weak links together
export const CONFIRM_SETS = 2;        // camera: seen in this many sets (any sessions) before acting
export const CONFIRM_WINDOW_DAYS = 28;
export const FAULT_MIN_REPS = 2, FAULT_MIN_SHARE = 0.3; // a set "shows" a fault only on 2+ reps and 30%+ of reps
export const RETEST_CLEAN = 2;        // camera re-check: this many clean sets of the movement after the retest date
export const UNDO_WEEKS = 8, NOT_NOW_WEEKS = 2;

const x = (id, sets, reps, where = 'warmup') => ({ id, sets, reps, where });

export const RULES = Object.freeze([
  { id: 'kneeValgus', priority: 1, label: 'your knees moving inwards', short: 'Knees moving in',
    camera: { sq_valgus: 'squat', lu_valgus: 'lunge' }, test: 'your knee check',
    add: [x('bandedWalk', 2, '12/side'), x('sideLyingAbd', 2, '12/side'), x('stepDown', 2, '8/side', 'accessory'), x('singleLegBridge', 2, '10/side', 'accessory')],
    perSession: 2, perWeek: 3, retestWeeks: 3, areas: ['knee', 'hip'], rehab: ['Knee', 'Hip'] },
  { id: 'pelvicTilt', priority: 2, label: 'your lower back arching or your trunk tipping forward', short: 'Lower back arching',
    // lu_torso is the cue QK's camera coach gave in his Bulgarian split squats (its "possibly" line is core bracing).
    camera: { lu_torso: 'lunge', ht_arch: 'hipThrust', rdl_arch: 'rdl', pr_lean: 'press', pl_sag: 'plank', pu_sag: 'pushUp' },
    add: [x('deadBug', 2, '8/side'), x('birdDog', 2, '8/side'), x('yKneelingHipFlexor', 2, '30s/side'), x('plank', 2, '30s', 'accessory')],
    // goesWith (14 Dec 2026, QK's push-ups: "connect it to an area, like the split squats"): one plain line on what the
    // pattern often goes with. [J] coaching judgement; "often goes with", never a cause or a diagnosis.
    goesWith: 'A lower back that arches or hips that drop often go with the trunk (core) not holding the body line when it tires.',
    perSession: 2, perWeek: 3, retestWeeks: 3, areas: ['back'], rehab: ['Lower back'] },
  // Hips held too high in a push-up or plank (QK's phone, 14 Dec 2026). The piked shape shortens the lever, so it is
  // often how the body makes the hold easier when the trunk or shoulders tire. [J].
  { id: 'bodyLine', priority: 3, label: 'your hips lifting high instead of one straight line from shoulders to heels', short: 'Hips too high',
    camera: { pu_pike: 'pushUp', pl_pike: 'plank' },
    add: [x('deadBug', 2, '8/side'), x('birdDog', 2, '8/side'), x('plank', 2, '20-30s, hips level with your shoulders', 'accessory'), x('inclinePushUp', 2, '8, one straight line', 'accessory')],
    goesWith: 'Hips lifting high often goes with the trunk (core) or shoulders tiring: the higher shape makes the hold easier.',
    perSession: 2, perWeek: 3, retestWeeks: 3, areas: ['back'], rehab: ['Lower back'] },
  // Butt wink (QK, 2026-12-11): the lower back rounding at the bottom of a squat or in a hinge. Read from the iPhone's
  // 3D tracking only (js/exercises.js roundedBack needs ARKit's spine joint), so the web camera never fires it.
  { id: 'backRound', priority: 2, label: 'your lower back rounding at the bottom of a squat or during a hinge', short: 'Lower back rounding',
    camera: { sq_round: 'squat', rdl_round: 'rdl' }, needs3d: true,
    add: [x('hipHingeDowel', 2, '8'), x('kneeToWallMob', 2, '10/side'), x('deadBug', 2, '8/side'), x('gobletSquat', 2, '8, only as deep as your back stays still', 'accessory')],
    perSession: 2, perWeek: 3, retestWeeks: 3, areas: ['back'], rehab: ['Lower back'] },
  { id: 'asymmetry', priority: 2, label: 'one side doing more of the work', short: 'One side working harder',
    camera: { sq_shift: 'squat', pr_even: 'press', vp_even: 'vPull' }, test: 'your left and right knee check',
    add: [x('xDumbbellSplitSquat', 2, '8/side', 'accessory'), x('singleLegRdl', 2, '8/side', 'accessory'), x('stepDown', 2, '8/side', 'accessory')],
    perSession: 1, perWeek: 2, retestWeeks: 4, areas: [], rehab: [], note: 'Weaker side first' },
  { id: 'hopAsym', priority: 2, label: 'a gap between your left and right single-leg jump', short: 'Left-right jump gap',
    test: 'your single-leg jump test',
    add: [x('singleLegBalance', 2, '30s/side'), x('stepDown', 2, '8/side', 'accessory'), x('singleLegBridge', 2, '10/side', 'accessory')],
    perSession: 2, perWeek: 2, retestWeeks: 4, areas: ['knee'], rehab: ['Knee', 'Ankle & foot'], note: 'Weaker side first' },
  { id: 'ankleDF', priority: 3, label: 'your heels lifting or your ankles not bending much', short: 'Heels lifting',
    camera: { sq_heels: 'squat' }, test: 'your ankle bend check',
    add: [x('kneeToWallMob', 2, '10/side'), x('calfStretch', 2, '30s/side'), x('yCalfStretchHandsAgainstWall', 2, '30s/side')],
    perSession: 2, perWeek: 3, retestWeeks: 3, areas: [], rehab: ['Ankle & foot'] },
  { id: 'trunkLean', priority: 3, label: 'your chest dropping forward', short: 'Chest dropping',
    // 23 Dec 2026 (build 2): the same pattern in a deadlift or an Olympic pull (hips rising before the chest) joins this rule. [J]
    camera: { sq_chest: 'squat', sq_hips_first: 'squat', dl_hips_first: 'rdl', oly_hips_first: 'olyPull' },
    add: [x('thoracicExt', 2, '8'), x('gobletSquat', 2, '8', 'accessory'), x('plank', 2, '30s', 'accessory')],
    perSession: 2, perWeek: 2, retestWeeks: 3, areas: ['back'], rehab: ['Lower back', 'Upper back'] },
  { id: 'shoulderFlex', priority: 3, label: 'your arms not reaching fully overhead', short: 'Limited overhead reach',
    test: 'your overhead reach check',
    add: [x('wallSlide', 2, '10'), x('thoracicExt', 2, '8'), x('serratusPunch', 2, '12')],
    perSession: 2, perWeek: 3, retestWeeks: 4, areas: ['shoulder'], rehab: ['Shoulder', 'Upper back', 'Neck'] },
  { id: 'thoracicRot', priority: 4, label: 'your upper back not turning much', short: 'Limited upper-back turn',
    test: 'your rotation check',
    add: [x('openBook', 2, '8/side'), x('thoracicExt', 2, '8')],
    perSession: 1, perWeek: 3, retestWeeks: 4, areas: ['back'], rehab: ['Upper back', 'Lower back', 'Neck'] },
  { id: 'hipIR', priority: 4, label: 'your hips not turning in much', short: 'Limited hip turn-in',
    test: 'your hip rotation check',
    add: [x('yHipCirclesProne', 2, '8/side'), x('yStandingHipCircles', 2, '8/side')],
    perSession: 1, perWeek: 3, retestWeeks: 4, areas: ['hip'], rehab: ['Hip'] },
]);
export const RULE = Object.freeze(Object.fromEntries(RULES.map(r => [r.id, r])));

/** Which weak link a camera form-rule id belongs to, or null. */
export const kindOfFault = id => RULES.find(r => r.camera && id in r.camera)?.id || null;

/* ---------- Every camera cue has a route (build 2, 23 Dec 2026) ----------
   QK's standing rule: a detected form fault adds correctives automatically, with a notice. The camera has 87 cues
   (js/exercises.js). 20 are movement patterns a corrective exercise can work on: they map to a rule above. The rest
   are technique cues: how deep, how far, where the feet or hands go, swinging the weight. Those are fixed by the cue
   itself on the next rep, not by an added exercise, so they are listed here with the reason, on purpose.
   tests/fault-routes.test.mjs fails if a cue is added to the camera without a route, so none can be dropped silently.
   All [J]: which cue is a pattern and which is technique is a coach's judgement (QK to confirm the list). */
export const CUE_REASON = Object.freeze({
  range: 'How far the rep goes. The cue fixes it on the next rep.',
  setup: 'Where the feet, hands or seat are. Set up again and it is gone.',
  momentum: 'Swinging the weight. The cue, or a lighter weight, fixes it.',
  head: 'Head position. A cue, not an exercise.',
  path: 'The path of the bar or the order of the pull. Coached with the cue and practice sets.',
});
export const CUE_ONLY = Object.freeze({
  range: ['sq_depth', 'sq_lockout', 'ht_lockout', 'pu_depth', 'rdl_short', 'rdl_lockout', 'oly_extension', 'lu_depth', 'cu_squeeze', 'cu_extend', 'pr_lockout', 'row_short', 'row_reach', 'vp_short', 'vp_hang',
    'bp_depth', 'bp_lockout', 'dip_depth', 'dip_deep', 'dip_lockout', 'tri_lockout', 'raise_low', 'raise_high', 'rr_low', 'calf_high', 'cr_short', 'lr_high', 'ke_lockout', 'kf_short', 'kf_extend'],
  setup: ['sq_feet', 'fsq_elbows', 'ht_feet_far', 'ht_feet_close', 'pu_hands', 'oly_hips_low', 'oly_shoulders', 'lu_stride', 'lu_front_shin', 'pr_stack', 'row_angle', 'bp_legs', 'bp_butt', 'bp_seat', 'bp_scap', 'fly_bend'],
  momentum: ['cu_body', 'cu_swing', 'row_body', 'tri_elbow', 'tri_body', 'raise_body', 'raise_swing', 'rr_lean', 'rr_tilt'],
  head: ['pu_head', 'rdl_head', 'bp_head', 'bp_seat_head', 'pl_head'],
  path: ['rdl_bar', 'rdl_arms', 'rdl_locked', 'rdl_squat', 'oly_arms', 'oly_bar_away', 'oly_early_arms'],
});
const CUE_OF = Object.freeze(Object.fromEntries(Object.entries(CUE_ONLY).flatMap(([why, ids]) => ids.map(id => [id, why]))));
/** Where a camera cue goes: { route: 'corrective', rule, needs3d } | { route: 'cue', why, reason } | null (unknown id). */
export function faultRoute(id) {
  const k = kindOfFault(id);
  if (k) return { route: 'corrective', rule: k, needs3d: !!RULE[k].needs3d };
  return CUE_OF[id] ? { route: 'cue', why: CUE_OF[id], reason: CUE_REASON[CUE_OF[id]] } : null;
}
/** Said wherever the lower-back rule is shown: this one is never read from an ordinary camera. */
export const NEEDS_3D_LINE = 'Lower-back rounding is only read with the iPhone\'s 3D tracking. A normal camera cannot see it, so no result does not mean no rounding.';

// Assessment thresholds (deliberate tests: one result is enough). [J] all.
export const TEST_LIMITS = Object.freeze({
  kneeFppaDeg: 10,      // knee check (js/kneetest.js): knee angle in from the hip–ankle line, valgusFlagDeg
  kneeSideGapDeg: 5,    // knee check: left vs right difference, asymFlagDeg
  hopGapPct: 15,        // Combine single-leg jump, left vs right (js/combine/combine.js flags > 15%)
  ankleDeg: 25,         // rehab range test, ankle bend (js/rehab-range.js limitedBelow)
  ankleLsi: 80,         //   or the weaker side under 80% of the other
  shoulderFlexDeg: 150, // rehab range test, shoulder forward raise (partialBelow)
  bodyMapReachDeg: 160, // body map overhead reach (js/bodymap.js explainBodyMap)
  hipIRDeg: 30,         // range test, seated hip turn-in (rom.js hipInternalRotation / limb.js): either side under this
  thoracicRotDeg: 40,   // range test, kneeling upper-back turn (rom.js thoracicRotation): either side under this
  rotSideGapDeg: 10,    //   or the two sides more than this apart
});
