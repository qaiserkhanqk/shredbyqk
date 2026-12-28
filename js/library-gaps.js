// Library gaps found on 17 Dec 2026 (docs/sources-research-2026-12-17.md): common gym exercises the library did not
// have. Behind the `libraryGaps` flag, OFF by default, until QK reviews the guides.
//
// Source of the exercise NAMES, equipment and level: free-exercise-db (https://github.com/yuhonas/free-exercise-db),
// public domain under the Unlicense, the same source as js/library-extra.js and js/library-more.js. `src` is the
// database id. Muscles are mapped onto the app's 12 groups (the app has no adductor, abductor or trap group, so those
// map to the nearest group, as js/library.js already does for side-lying adduction). The spoken guides are written
// for Shred, not copied from the database (its instructions contain errors, SCIENCE.md) or from ExRx (all rights
// reserved). All guides are voice-guided (no camera form check): none of these maps onto a camera pattern yet.
//
// Left out on purpose: Muscle-up (needs a strength prerequisite we have no cited threshold for), Thigh Abductor
// (same as the existing "Hip Abduction"), Natural Glute-Ham Raise (same as the existing "Nordic Curl"),
// Reverse Flyes (same as "Rear Delt Fly").
export const GAPS = [
  ['gDumbbellPullover', 'Dumbbell Pullover', ['Back', 'Chest', 'Triceps'], 'Dumbbells', null, { level: 'intermediate', src: 'Straight-Arm_Dumbbell_Pullover',
    guide: 'Lie on a bench holding one dumbbell over your chest with both hands, elbows slightly bent. Lower it back behind your head only as far as your shoulders move without pain, then pull it back over your chest. Keep your ribs down and your lower back on the bench.' }],
  ['gGluteHamRaise', 'Glute-Ham Raise', ['Hamstrings', 'Glutes'], 'Machine', null, { level: 'intermediate', src: 'Glute_Ham_Raise',
    guide: 'Knees just behind the pad, feet locked in. Keeping your hips straight, lower your body forward slowly, then curl yourself back up using your hamstrings. If you cannot control the way down, use a band or push off with your hands.' }],
  ['gReverseHyper', 'Reverse Hyperextension', ['Glutes', 'Hamstrings', 'Back'], 'Machine', null, { level: 'intermediate', src: 'Reverse_Hyperextension',
    guide: 'Lie face down with your hips at the edge of the pad and hold the handles. Lift your legs until they line up with your body, squeezing your glutes, without arching your lower back further. Lower under control; do not let the weight swing you.' }],
  ['gRackPull', 'Rack Pull', ['Back', 'Glutes', 'Hamstrings'], 'Barbell', null, { level: 'intermediate', src: 'Rack_Pulls',
    guide: 'Set the bar on the safety pins at about knee height. Brace, then stand up by driving your hips forward, keeping the bar close and your back flat. Lower it back to the pins under control.' }],
  ['gMonsterWalk', 'Monster Walk', ['Glutes'], 'Band', null, { level: 'beginner', src: 'Monster_Walk',
    guide: 'Band around your legs just above the knees, knees slightly bent. Take small steps forwards and out to the side, keeping the band tight and your knees from caving in.' }],
  ['gHipAdductionMachine', 'Machine Hip Adduction', ['Glutes', 'Quads'], 'Machine', null, { level: 'beginner', src: 'Thigh_Adductor',
    guide: 'Sit tall with the pads on the inside of your knees. Squeeze your legs together, pause for a second, then let them open slowly only as far as is comfortable.' }],
  ['gScapularPullUp', 'Scapular Pull-up', ['Back', 'Shoulders'], 'Pull-up bar', null, { level: 'beginner', src: 'Scapular_Pull-Up',
    guide: 'Hang from the bar with straight arms. Without bending your elbows, pull your shoulder blades down and back so your body rises a few centimetres. Pause, then lower slowly back to a full hang.' }],
  ['gSissySquat', 'Sissy Squat', ['Quads'], 'Bodyweight', null, { level: 'intermediate', src: 'Weighted_Sissy_Squat',
    guide: 'Hold a rack or wall for balance. Rise onto your toes and lean back as your knees travel forwards, keeping a straight line from your knees to your shoulders. Go only as low as your knees allow without pain, then drive back up. Start without extra weight.' }],
  ['gForearmRotation', 'Forearm Rotation (pronation and supination)', ['Forearms'], 'Dumbbells', null, { level: 'beginner', src: 'Dumbbell_Lying_Pronation',
    guide: 'Rest your forearm on a bench or your thigh, holding a light dumbbell by one end. Slowly turn your palm down, then up, moving only your forearm. To make it easier, hold the dumbbell nearer the heavy end.' }],
  ['gCubanPress', 'Cuban Press', ['Shoulders', 'Back'], 'Dumbbells', null, { level: 'intermediate', src: 'Cuban_Press',
    guide: 'Use light dumbbells. Pull them up until your elbows are at shoulder height, turn your forearms up until they point to the ceiling, then press overhead. Reverse each step slowly. Keep it light: this is for the small shoulder muscles.' }],
];
