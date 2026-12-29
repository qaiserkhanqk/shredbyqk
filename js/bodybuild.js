// Muscle building with no equipment, or with resistance bands only (fx-workoutgaps, 11 Dec 2026). Pure data and two small
// helpers; tested by tests/bodybuild.test.mjs and the 1,000-profile run (tests/domaintrain-training.test.mjs).
//
// Why: someone who wants to build muscle at home with nothing (or only bands) used to get Anywhere Burn (a fat-loss
// circuit) or Band Strong (three easy full-body days): 2–3 hard sets a week for chest or back. Muscle grows across a
// wide range of loads and reps when sets are taken close to failure (Schoenfeld 2017, doi:10.1519/JSC.0000000000002200;
// Lasevicius 2018, doi:10.1080/17461391.2018.1450898), and push-ups can match a bench press for chest growth when the
// effort is matched (Kikuchi & Nakazato 2017, doi:10.1016/j.jesf.2017.06.003). So bodyweight work keeps growing muscle
// as long as each set stays hard. Ways to keep it hard without a weight, used below:
//   - slower lowering (3 s down) and a pause at the hardest point;
//   - 1.5 reps (all the way down, half way up, down again, then all the way up = one rep);
//   - sets ending 1–2 reps short of failure (under 18: 2–3 short, see js/youth.js);
//   - harder versions: push-up → deficit, archer, pseudo-planche; split squat → rear foot raised (chair) → shrimp and
//     assisted pistol; table and towel rows; Nordic lowering; pike → feet-raised pike.
// Weekly hard sets per main muscle: 10 to 17 (chest, back, quads), well above the app's minimum of 4 and below the
// 20-set month-one limit for new lifters (tools/domaintrain/training.mjs LANDMARKS) [J].
//
// People new to training (and anyone the app starts gently: 50+, joints carrying more load) get the easier version of each harder move
// in month one (`easier` below, applied by personal.startItems).

/** New exercises, in library.js tuple form: [id, name, muscles, equipment, cameraPattern | null, extra]. A camera
 *  pattern only where an existing check fits the movement (same joints, same view); the rest are voice-guided. */
export const BODY_EXERCISES = [
  // Chest
  ['deficitPushUp', 'Deficit Push-up', ['Chest', 'Triceps', 'Shoulders'], 'Bodyweight', 'pushUp', { easier: 'pushUp', setup: 'Side-on to the camera, phone on the floor about two metres away.', guide: 'Hands on two sturdy books or yoga blocks so your chest can go lower than your hands. Lower for 3 seconds, chest between the books, then press up.' }],
  ['archerPushUp', 'Archer Push-up', ['Chest', 'Triceps', 'Shoulders'], 'Bodyweight', null, { easier: 'xWidePushUp', guide: 'Hands very wide. Lower towards one hand while the other arm stays almost straight, then press back up. Alternate sides.' }],
  ['pseudoPlanchePushUp', 'Pseudo-planche Push-up', ['Chest', 'Shoulders', 'Triceps'], 'Bodyweight', null, { easier: 'xWidePushUp', guide: 'Hands by your lower ribs, fingers turned out, shoulders leaning forward past your hands. Keep the lean as you lower and press. Hard on the wrists: warm them up first.' }],
  ['bandPushUp', 'Banded Push-up', ['Chest', 'Triceps', 'Shoulders'], 'Band', 'pushUp', { setup: 'Side-on to the camera, phone on the floor about two metres away.', guide: 'Band across your upper back, one end under each hand. Push up against the band, lower for 3 seconds.' }],
  ['bandChestPress', 'Band Chest Press', ['Chest', 'Triceps', 'Shoulders'], 'Band', null, { guide: 'Band anchored behind you at chest height. Step forward until it pulls, then press both hands straight out and squeeze your chest. Return slowly.' }],
  // Back
  ['tableRow', 'Table Row', ['Back', 'Biceps'], 'Table', 'row', { setup: 'Side-on to the camera, whole body in frame.', guide: 'Lie under a sturdy table and hold its edge. Body straight, pull your chest to the table, lower for 3 seconds. Check the table can hold your weight first. Feet further forward makes it harder.' }],
  ['towelRow', 'Towel Door Row', ['Back', 'Biceps'], 'Towel', null, { guide: 'Loop a towel round both handles of a closed, sturdy door (or a post). Lean back with straight arms, then pull your chest to your hands. Walk your feet closer to the door to make it harder.' }],
  ['bandSeatedRow', 'Band Seated Row', ['Back', 'Biceps'], 'Band', 'row', { setup: 'Side-on to the camera, sitting, arms and torso in frame.', guide: 'Sit with legs straight, band round your feet. Pull your elbows back past your ribs, squeeze your shoulder blades, return slowly.' }],
  ['bandPulldown', 'Band Lat Pulldown', ['Back', 'Biceps'], 'Band', null, { guide: 'Band anchored high (top of a door). Kneel, arms up, then pull your elbows down to your sides and squeeze. Return slowly.' }],
  // Shoulders and arms
  ['elevatedPikePushUp', 'Feet-raised Pike Push-up', ['Shoulders', 'Triceps'], 'Chair', null, { easier: 'pikePushUp', guide: 'Feet on a chair, hands on the floor, hips high so your body makes an upside-down L. Lower the top of your head towards the floor between your hands, then press up.' }],
  ['chairDip', 'Chair Dip', ['Triceps', 'Chest'], 'Chair', 'dip', { setup: 'Side-on to the camera, whole body in frame.', guide: 'Hands on the edge of a sturdy chair behind you. Lower until your upper arms are level with the floor, then press up. Bend your knees to make it easier.' }],
  ['bandPushdown', 'Band Triceps Pushdown', ['Triceps'], 'Band', null, { guide: 'Band anchored high. Elbows pinned to your sides, push your hands down until your arms are straight, then return slowly.' }],
  // Legs
  ['chairBulgarian', 'Rear-foot-raised Split Squat (chair)', ['Quads', 'Glutes'], 'Chair', 'lunge', { setup: 'Side-on to the camera, whole body in frame.', guide: 'Back foot on a chair or sofa behind you. Lower straight down until the back knee nearly touches the floor, front heel down, then drive up.' }],
  ['bandSplitSquat', 'Banded Split Squat', ['Quads', 'Glutes'], 'Band', 'lunge', { setup: 'Side-on to the camera, whole body in frame.', guide: 'Stand on the band with your front foot, ends at your shoulders. Lower until the back knee nearly touches the floor, then drive up through the front heel.' }],
  ['shrimpSquat', 'Shrimp Squat', ['Quads', 'Glutes'], 'Bodyweight', null, { easier: 'xBodyweightWalkingLunge', guide: 'Stand on one leg, hold the other foot behind you. Lower until that knee touches the floor (a cushion helps), then stand up. Hold a door frame for balance at first.' }],
  ['assistedPistol', 'Assisted Pistol Squat', ['Quads', 'Glutes'], 'Chair', null, { easier: 'xBodyweightWalkingLunge', guide: 'One leg out in front, the other foot flat. Sit down slowly onto a chair, then stand back up on the one leg. Use a lower chair as it gets easier.' }],
  ['slidingLegCurl', 'Towel Slide Leg Curl', ['Hamstrings', 'Glutes'], 'Towel', null, { guide: 'Lie on your back, heels on a towel on a smooth floor, hips lifted. Slide your heels towards you, then slowly back out without dropping your hips.' }],
];

/** Harder version to move on to once the top of the range is easy (shown by personal.bwTarget via reprange HARDER). */
export const BODY_HARDER = {
  deficitPushUp: 'Archer Push-ups, or Pseudo-planche Push-ups',
  xWidePushUp: 'Archer Push-ups',
  pikePushUp: 'Feet-raised Pike Push-ups',
  chairBulgarian: 'Shrimp Squats, or Assisted Pistol Squats from a lower chair',
  xBodyweightSquat: 'Rear-foot-raised Split Squats on a chair',
  xBodyweightWalkingLunge: 'Rear-foot-raised Split Squats on a chair',
  tableRow: 'Table Rows with your feet further forward, or one arm at a time',
  towelRow: 'Table Rows',
  chairDip: 'Chair Dips with your legs straight',
};

const d = (name, focus, items) => ({ name, focus, items });
const SLOW = 'Lower for 3 seconds, pause 1 second at the bottom. Stop 1–2 reps short of failure.';
const HALF = '1.5 reps: down, half way up, down again, then all the way up = one rep. Stop 1–2 reps short of failure.';
const NEAR = 'Stop 1–2 reps short of failure.';
const SQUEEZE = 'Pause 1 second at the top and squeeze. Stop 1–2 reps short of failure.';
const NORDIC = 'Lowering only: as slowly as you can, catch yourself with your hands, push back up.';

export const BODY_PROGRAMS = [
  {
    id: 'bodyBuild', name: 'Bodyweight Builder', goal: 'Muscle · home', level: 'All levels', days: 4, weeks: 8, home: 'none',
    tagline: 'No equipment, real muscle work. Every set kept hard.',
    method: 'Upper/lower split with bodyweight only: slow lowering, pauses, 1.5 reps and sets close to failure, then harder versions (deficit, archer and pseudo-planche push-ups; chair split squats, shrimp and pistol squats; table rows; Nordic lowering).',
    plan: [
      d('Upper A', 'Push and pull', [['deficitPushUp', 4, '6-12', 90, SLOW], ['tableRow', 4, '8-12', 90, SQUEEZE], ['elevatedPikePushUp', 3, '6-10', 90, NEAR], ['towelRow', 3, '10-15', 60, HALF], ['archerPushUp', 2, '5-8/side', 75, NEAR], ['chairDip', 3, '8-15', 60, SLOW], ['towelCurl', 2, '10-15', 45, SQUEEZE]]),
      d('Lower A', 'Single leg and hamstrings', [['chairBulgarian', 4, '8-12/side', 90, SLOW], ['shrimpSquat', 3, '5-8/side', 90, NEAR], ['nordic', 3, '3-6', 120, NORDIC], ['singleLegBridge', 3, '12-15/side', 45, SQUEEZE], ['slidingLegCurl', 3, '8-12', 60, SLOW]]),
      d('Upper B', 'Lean, press and row', [['pseudoPlanchePushUp', 4, '6-10', 90, SLOW], ['tableRow', 4, '6-10', 90, 'Feet further forward than on Upper A. ' + SQUEEZE], ['pushUp', 3, '8-15', 75, HALF], ['towelRow', 3, '10-15', 60, SQUEEZE], ['pikePushUp', 3, '8-12', 75, SLOW], ['xCloseGripDiamondPushUp', 2, '8-15', 60, NEAR]]),
      d('Lower B', 'Squat deep and slow', [['assistedPistol', 4, '5-8/side', 120, SLOW], ['chairBulgarian', 3, '10-15/side', 75, HALF], ['xBodyweightSquat', 3, '20-30', 60, 'Slow: 3 seconds down, 3 seconds up, no rest at the top.'], ['nordic', 3, '3-6', 120, NORDIC], ['singleLegBridge', 3, '15-20/side', 45, SQUEEZE], ['sidePlank', 2, '30s', 30]]),
    ],
  },
  {
    id: 'bandBuild', name: 'Band Builder', goal: 'Muscle · home', level: 'All levels', days: 4, weeks: 8, home: 'bands',
    tagline: 'Bands and bodyweight, built for muscle. Hard sets at home.',
    method: 'Upper/lower split with resistance bands and bodyweight: band presses, rows and pulldowns with a squeeze at full stretch, slow lowering, 1.5 reps and harder bodyweight versions, sets close to failure. Move to a stronger band when the top of the range is easy.',
    plan: [
      d('Upper A', 'Press and pull', [['bandPushUp', 4, '8-12', 90, SLOW], ['bandSeatedRow', 4, '10-15', 75, SQUEEZE], ['xBandedShoulderPress', 3, '10-15', 75, NEAR], ['bandPulldown', 3, '12-15', 60, SQUEEZE], ['deficitPushUp', 2, '6-12', 75, SLOW], ['bandPushdown', 2, '12-20', 45, SQUEEZE], ['bandCurl', 2, '12-20', 45, SQUEEZE]]),
      d('Lower A', 'Squat and hinge', [['bandSplitSquat', 4, '8-12/side', 90, SLOW], ['xBandedSquat', 3, '12-20', 75, HALF], ['xBandGoodMorning', 3, '12-15', 75, SQUEEZE], ['nordic', 3, '3-6', 120, NORDIC], ['xBandedHipThrust', 3, '12-20', 60, SQUEEZE], ['xBandedCalfRaise', 2, '15-20', 30]]),
      d('Upper B', 'Lean, press and row', [['pseudoPlanchePushUp', 3, '6-10', 90, SLOW], ['tableRow', 4, '8-12', 90, SQUEEZE], ['bandChestPress', 3, '10-15', 75, HALF], ['bandSeatedRow', 3, '12-15', 60, HALF], ['xBandedLateralRaise', 3, '12-20', 45, SQUEEZE], ['towelRow', 2, '10-15', 60, NEAR]]),
      d('Lower B', 'Single leg and hamstrings', [['assistedPistol', 3, '5-8/side', 120, SLOW], ['chairBulgarian', 3, '10-15/side', 75, HALF], ['xBandedSquat', 3, '15-20', 60, 'Pause 2 seconds at the bottom.'], ['slidingLegCurl', 3, '8-12', 60, SLOW], ['xBandedHipThrust', 3, '15-20', 60, SQUEEZE], ['sidePlank', 2, '30s', 30]]),
    ],
  },
];

/** Sign-up goals that are about building muscle (programs.js GOALS keys). */
export const MUSCLE_GOALS = ['muscle', 'mass', 'physique', 'recomp', 'powerbuild', 'homeDb'];
const HOME = { none: 'anywhereBurn', dumbbells: 'dumbbellDen', bands: 'bandStrong' };
const HOME_START = { none: 'homeStart', dumbbells: 'dumbbellStart', bands: 'bandStrong' };
const HOME_HARD = { none: 'bodyweightHard', dumbbells: 'dumbbellHard' };
const HOME_MUSCLE = { none: 'bodyBuild', bands: 'bandBuild' };
/** The home programme for where someone trains and what they want: muscle goals at home with nothing or with bands
 *  get the muscle programmes above; everyone else the usual home programme. null for a gym.
 *  With a training age (28 Dec 2026): someone starting out or coming back gets the gentle full-body plan, an advanced lifter with a
 *  muscle goal the harder one, and recomposition with dumbbells its own plan. Without one, the answer is as before. */
export function homeProgramFor(place, goal, experience = null) {
  if (!HOME[place]) return null;
  if (['starting', 'returning'].includes(experience) && HOME_START[place]) return HOME_START[place];
  if (experience === 'advanced' && MUSCLE_GOALS.includes(goal) && goal !== 'recomp' && HOME_HARD[place]) return HOME_HARD[place];
  if (experience && place === 'dumbbells' && goal === 'recomp' && experience !== 'advanced') return 'homeProgression';
  return (MUSCLE_GOALS.includes(goal) && HOME_MUSCLE[place]) || HOME[place];
}
