// Exercise library: every exercise maps to a movement pattern in exercises.js.
//  - pattern set  → QK checks form with the camera (rep counting, joint angles, cues, tempo, fatigue).
//  - pattern null → QK guides tempo by voice (no camera). Used where a phone camera can't measure the
//    movement reliably (rotation, carries, small wrist movements), so we never fake a form score.
// Muscles: first entry is the main target.
import { EXERCISES } from './exercises.js';
import { EXTRA } from './library-extra.js';
import { MORE } from './library-more.js';
import { ATHLETE } from './library-athlete.js';
import { LIB_ENTRIES as RUN_DRILLS } from './rundrills.js';
import { BODY_EXERCISES } from './bodybuild.js';
import { HOWTO } from './library-howto.js';
import { EX_IMG, IMG_DIR } from './library-img.js';
import { GAPS } from './library-gaps.js';
import { readProtoFlags } from './proto-flags.js';

// Training types shown as extra filters next to the muscle groups.
export const KINDS = { Plyometrics: 'plyo', Olympic: 'olympic', Stretching: 'stretch', Cardio: 'cardio', Running: 'run', HYROX: 'hyrox', Pilates: 'pilates' };

export const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Full body'];

const X = (id, name, muscles, equipment, pattern, extra = {}) => ({ id, name, muscles, equipment, pattern, ...extra });

// Only in a browser (node tests run without storage unless a test supplies one).
function gapsOn() { try { return typeof window !== 'undefined' && !!readProtoFlags().libraryGaps; } catch { return false; } }

export const LIBRARY = [
  // Chest
  X('benchPress', 'Barbell Bench Press', ['Chest', 'Triceps', 'Shoulders'], 'Barbell', 'bench', { bench: 'feet' }),
  X('dbBench', 'Dumbbell Bench Press', ['Chest', 'Triceps', 'Shoulders'], 'Dumbbells', 'bench', { bench: 'feet' }),
  X('inclinePress', 'Incline Dumbbell Press', ['Chest', 'Shoulders', 'Triceps'], 'Dumbbells', 'bench', { bench: 'feet' }),
  X('declinePress', 'Decline Bench Press', ['Chest', 'Triceps'], 'Barbell', 'bench', { bench: 'scap' }),
  X('machinePress', 'Machine Chest Press', ['Chest', 'Triceps'], 'Machine', 'bench', { setup: 'Side-on, camera at chest height, arms in frame.' }),
  X('pushUp', 'Push-up', ['Chest', 'Triceps', 'Core'], 'Bodyweight', 'pushUp'),
  X('inclinePushUp', 'Incline Push-up', ['Chest', 'Triceps'], 'Bench', 'pushUp'),
  X('chestDip', 'Chest Dip', ['Chest', 'Triceps', 'Shoulders'], 'Dip bars', 'dip'),
  X('cableFly', 'Cable Fly', ['Chest'], 'Cable', 'fly'),
  X('dbFly', 'Dumbbell Fly', ['Chest'], 'Dumbbells', 'fly', { setup: 'Camera above or at the end of the bench, both arms in frame.' }),
  X('pecDeck', 'Pec Deck', ['Chest'], 'Machine', 'fly'),

  // Back
  X('deadlift', 'Deadlift', ['Back', 'Glutes', 'Hamstrings'], 'Barbell', 'rdl', { skipRules: ['rdl_squat'], setup: 'Side-on, camera at hip height, bar and whole body in frame.' }),
  X('bentRow', 'Barbell Bent-over Row', ['Back', 'Biceps'], 'Barbell', 'row'),
  X('dbRow', 'One-arm Dumbbell Row', ['Back', 'Biceps'], 'Dumbbell', 'row'),
  X('cableRow', 'Seated Cable Row', ['Back', 'Biceps'], 'Cable', 'row'),
  X('chestRow', 'Chest-supported Row', ['Back', 'Biceps'], 'Machine', 'row'),
  X('pullUp', 'Pull-up', ['Back', 'Biceps'], 'Pull-up bar', 'vPull'),
  X('chinUp', 'Chin-up', ['Back', 'Biceps'], 'Pull-up bar', 'vPull'),
  X('latPulldown', 'Lat Pulldown', ['Back', 'Biceps'], 'Cable', 'vPull'),
  X('facePull', 'Face Pull', ['Shoulders', 'Back'], 'Cable', 'row'),
  X('backExt', 'Back Extension', ['Back', 'Glutes', 'Hamstrings'], 'Hyperextension bench', 'rdl', { setup: 'Side-on to the camera, whole body in frame.' }),
  X('superman', 'Superman Hold', ['Back', 'Glutes'], 'Bodyweight', null, { hold: 30, guide: 'Lift arms and legs a hand-width off the floor. Squeeze your glutes and keep your neck long.' }),

  // Shoulders
  X('press', 'Overhead Press', ['Shoulders', 'Triceps'], 'Barbell', 'press'),
  X('dbShoulderPress', 'Seated Dumbbell Press', ['Shoulders', 'Triceps'], 'Dumbbells', 'press'),
  X('arnoldPress', 'Arnold Press', ['Shoulders', 'Triceps'], 'Dumbbells', 'press'),
  X('lateralRaise', 'Lateral Raise', ['Shoulders'], 'Dumbbells', 'raise', { setup: 'Facing the camera, arms fully in frame.' }),
  X('cableLateral', 'Cable Lateral Raise', ['Shoulders'], 'Cable', 'raise', { setup: 'Facing the camera, arms fully in frame.' }),
  X('frontRaise', 'Front Raise', ['Shoulders'], 'Dumbbells', 'raise', { setup: 'Side-on to the camera, arm fully in frame.' }),
  X('rearDeltFly', 'Rear Delt Fly', ['Shoulders', 'Back'], 'Dumbbells', 'raise', { setup: 'Facing the camera while bent over, arms in frame.' }),
  X('uprightRow', 'Upright Row', ['Shoulders'], 'Barbell', null, { guide: 'Pull to lower-chest height with elbows leading. Stop if your shoulders pinch.' }),
  X('shrug', 'Shrug', ['Shoulders', 'Back'], 'Dumbbells', null, { guide: 'Lift your shoulders straight up to your ears, pause for one second, lower slowly.' }),

  // Biceps / Triceps / Forearms
  X('curl', 'Dumbbell Curl', ['Biceps', 'Forearms'], 'Dumbbells', 'curl'),
  X('barbellCurl', 'Barbell Curl', ['Biceps', 'Forearms'], 'Barbell', 'curl'),
  X('hammerCurl', 'Hammer Curl', ['Biceps', 'Forearms'], 'Dumbbells', 'curl'),
  X('preacherCurl', 'Preacher Curl', ['Biceps'], 'EZ bar', 'curl', { skipRules: ['cu_swing'] }), // arm rests on the pad at an angle
  X('cableCurl', 'Cable Curl', ['Biceps'], 'Cable', 'curl'),
  X('pushdown', 'Triceps Pushdown', ['Triceps'], 'Cable', 'triExt'),
  X('ohExtension', 'Overhead Triceps Extension', ['Triceps'], 'Dumbbell', 'triExt'),
  X('skullCrusher', 'Skull Crusher', ['Triceps'], 'EZ bar', 'triExt', { setup: 'Side-on, camera at bench height.' }),
  X('benchDip', 'Bench Dip', ['Triceps', 'Chest'], 'Bench', 'dip'),
  X('closeGrip', 'Close-grip Bench Press', ['Triceps', 'Chest'], 'Barbell', 'bench', { bench: 'feet' }),
  X('wristCurl', 'Wrist Curl', ['Forearms'], 'Dumbbells', null, { guide: 'Forearms on your thighs. Curl the weight with your wrists only, full range, slow on the way down.' }),
  X('farmerCarry', 'Farmer\'s Carry', ['Forearms', 'Core', 'Full body'], 'Dumbbells', null, { hold: 40, guide: 'Heavy weights, stand tall, short quick steps, shoulders down and back.' }),

  // Quads
  X('squat', 'Back Squat', ['Quads', 'Glutes', 'Core'], 'Barbell', 'squat', { free: true }),
  X('frontSquat', 'Front Squat', ['Quads', 'Glutes', 'Core'], 'Barbell', 'squat', { free: true }),
  X('gobletSquat', 'Goblet Squat', ['Quads', 'Glutes'], 'Dumbbell', 'squat', { free: true }),
  X('legPress', 'Leg Press', ['Quads', 'Glutes'], 'Machine', 'squat', { setup: 'Side-on to the machine, hips, knees and ankles in frame.' }),
  X('hackSquat', 'Hack Squat', ['Quads', 'Glutes'], 'Machine', 'squat'),
  X('lunge', 'Walking Lunge', ['Quads', 'Glutes'], 'Dumbbells', 'lunge'),
  X('reverseLunge', 'Reverse Lunge', ['Quads', 'Glutes'], 'Dumbbells', 'lunge'),
  X('bulgarian', 'Bulgarian Split Squat', ['Quads', 'Glutes'], 'Bench', 'lunge'),
  X('stepUp', 'Step-up', ['Quads', 'Glutes'], 'Box', 'lunge'),
  X('legExtension', 'Leg Extension', ['Quads'], 'Machine', 'kneeExt'),
  X('wallSit', 'Wall Sit', ['Quads'], 'Wall', null, { hold: 45, guide: 'Back flat on the wall, thighs parallel to the floor, knees over ankles.' }),

  // Hamstrings
  X('rdl', 'Romanian Deadlift', ['Hamstrings', 'Glutes', 'Back'], 'Barbell', 'rdl'),
  X('singleLegRdl', 'Single-leg RDL', ['Hamstrings', 'Glutes'], 'Dumbbell', 'rdl'),
  X('goodMorning', 'Good Morning', ['Hamstrings', 'Back'], 'Barbell', 'rdl'),
  X('lyingLegCurl', 'Lying Leg Curl', ['Hamstrings'], 'Machine', 'kneeFlex'),
  X('seatedLegCurl', 'Seated Leg Curl', ['Hamstrings'], 'Machine', 'kneeFlex'),
  X('nordic', 'Nordic Curl', ['Hamstrings'], 'Bodyweight', null, { guide: 'Lower yourself as slowly as you can, about five seconds. Catch yourself with your hands, then push back up.' }),

  // Glutes
  X('hipThrust', 'Hip Thrust', ['Glutes', 'Hamstrings'], 'Barbell', 'hipThrust'),
  X('gluteBridge', 'Glute Bridge', ['Glutes', 'Hamstrings'], 'Bodyweight', 'hipThrust', { setup: 'Lying side-on to the camera, camera on the floor about two metres away.' }),
  X('singleLegBridge', 'Single-leg Glute Bridge', ['Glutes'], 'Bodyweight', 'hipThrust', { setup: 'Lying side-on to the camera, working leg nearest the camera.' }),
  X('kbSwing', 'Kettlebell Swing', ['Glutes', 'Hamstrings', 'Full body'], 'Kettlebell', 'rdl', { skipRules: ['rdl_squat'], setup: 'Side-on, camera at hip height, whole body in frame.' }),
  X('cableKickback', 'Cable Kickback', ['Glutes'], 'Cable', null, { guide: 'Brace your core and drive your heel back without arching your lower back. Squeeze for a second.' }),
  X('hipAbduction', 'Hip Abduction', ['Glutes'], 'Machine', null, { guide: 'Push your knees out, pause for a second, and control the way back in.' }),
  X('bandedWalk', 'Banded Lateral Walk', ['Glutes'], 'Band', null, { guide: 'Stay in a half squat. Step wide, keep tension on the band, toes forward.' }),

  // Calves
  X('calfRaise', 'Standing Calf Raise', ['Calves'], 'Machine', 'calf'),
  X('singleCalf', 'Single-leg Calf Raise', ['Calves'], 'Step', 'calf'),
  X('seatedCalf', 'Seated Calf Raise', ['Calves'], 'Machine', null, { guide: 'Full stretch at the bottom, pause at the top. Slow and controlled, no bouncing.' }),

  // Core
  X('plank', 'Plank', ['Core'], 'Bodyweight', 'plank'),
  X('sidePlank', 'Side Plank', ['Core'], 'Bodyweight', null, { hold: 30, guide: 'Stack your feet, lift your hips into a straight line from head to heels. Switch sides halfway.' }),
  X('crunch', 'Crunch', ['Core'], 'Bodyweight', 'torsoCurl'),
  X('situp', 'Sit-up', ['Core'], 'Bodyweight', 'torsoCurl'),
  X('legRaise', 'Lying Leg Raise', ['Core'], 'Bodyweight', 'legRaise'),
  X('hangingRaise', 'Hanging Leg Raise', ['Core'], 'Pull-up bar', 'legRaise'),
  X('deadBug', 'Dead Bug', ['Core'], 'Bodyweight', null, { guide: 'Lower back pressed into the floor. Reach opposite arm and leg away slowly, then switch.' }),
  X('russianTwist', 'Russian Twist', ['Core'], 'Plate', null, { guide: 'Lean back slightly with a tall chest. Rotate from your ribs, not just your arms.' }),
  X('abWheel', 'Ab Wheel Rollout', ['Core', 'Shoulders'], 'Ab wheel', null, { guide: 'Roll out only as far as you can keep your lower back flat. Pull back with your abs.' }),
  X('pallof', 'Pallof Press', ['Core'], 'Cable', null, { guide: 'Press straight out and hold for two seconds. Don\'t let the cable turn you.' }),
  X('mountainClimber', 'Mountain Climbers', ['Core', 'Full body'], 'Bodyweight', null, { hold: 30, guide: 'Hands under shoulders, hips level, drive your knees to your chest quickly.' }),

  // Full body
  X('thruster', 'Thruster', ['Full body', 'Quads', 'Shoulders'], 'Dumbbells', 'squat', { free: true }),
  X('burpee', 'Burpee', ['Full body'], 'Bodyweight', null, { guide: 'Chest to the floor, jump your feet in, explode up. Land softly.' }),
  X('jumpSquat', 'Jump Squat', ['Full body', 'Quads', 'Glutes'], 'Bodyweight', 'squat'),
  // ---- Rehab & prehab exercises (used by the Rehab clinic programmes; rehab: true keeps them grouped) ----
  // Spine & neck
  X('catCamel', 'Cat-Camel', ['Core', 'Back'], 'Bodyweight', null, { rehab: true, guide: 'On hands and knees, slowly round your back up, then let it dip. Move gently, only as far as is comfortable.' }),
  X('birdDog', 'Bird Dog', ['Core', 'Glutes'], 'Bodyweight', null, { rehab: true, guide: 'On hands and knees, reach one arm and the opposite leg out long. Keep your back still, like balancing a cup on it. Hold for 5 seconds.' }),
  X('mcgillCurlUp', 'McGill Curl-up', ['Core'], 'Bodyweight', null, { rehab: true, guide: 'Lie down, one knee bent, hands under your lower back. Lift your head and shoulders a few centimetres, keeping your neck still. Hold 8–10 seconds.' }),
  X('hipHingeDowel', 'Hip Hinge with Dowel', ['Hamstrings', 'Glutes', 'Back'], 'Dowel', 'rdl', { rehab: true, setup: 'Side-on, a broomstick held along your back touching head, upper back and tailbone.' }),
  X('walk', 'Brisk Walk', ['Full body'], 'None', null, { rehab: true, hold: 600, guide: 'Walk at a pace where you can talk but not sing. Back pain guidelines recommend staying active, and walking is an easy way to do it.' }),
  X('chinTuck', 'Chin Tuck', ['Back'], 'Bodyweight', null, { rehab: true, guide: 'Sit tall. Glide your chin straight back, making a double chin, without tipping your head. Hold 5 seconds.' }),
  X('neckIso', 'Neck Isometrics', ['Back'], 'Bodyweight', null, { rehab: true, guide: 'Press your hand gently against your forehead, then the side and back of your head, without letting your head move. Hold each for 10 seconds at about 30% effort.' }),
  X('thoracicExt', 'Thoracic Extension on Roller', ['Back'], 'Foam roller', null, { rehab: true, guide: 'Lie with the roller across your upper back, hands supporting your head. Gently extend over it, then move it up a few centimetres.' }),
  X('bandPullApart', 'Band Pull-apart', ['Shoulders', 'Back'], 'Band', 'raise', { rehab: true, setup: 'Facing the camera, arms straight out in front holding the band.' }),
  // Shoulder
  X('pendulum', 'Pendulum Swings', ['Shoulders'], 'Bodyweight', null, { rehab: true, guide: 'Lean on a table with your good arm. Let the painful arm hang loose and swing it in small circles. Relax your shoulder completely.' }),
  X('tableSlide', 'Table Slide', ['Shoulders'], 'Table', null, { rehab: true, guide: 'Sit by a table, hand on a towel. Slide your hand forward as you lean your body forward, then back. Stay within mild discomfort.' }),
  X('wallSlide', 'Wall Slide', ['Shoulders'], 'Wall', 'raise', { rehab: true, setup: 'Side-on to the camera, facing a wall, forearms on the wall.' }),
  X('crossBody', 'Cross-body Stretch', ['Shoulders'], 'Bodyweight', null, { rehab: true, hold: 30, guide: 'Bring your arm across your chest and gently hold it with the other hand. Mild stretch only, never sharp pain.' }),
  X('towelBehindBack', 'Towel Stretch Behind Back', ['Shoulders'], 'Towel', null, { rehab: true, hold: 30, guide: 'Hold a towel behind your back, top hand over the shoulder. Gently pull the lower hand up with the top hand.' }),
  X('isoER', 'External Rotation Isometric', ['Shoulders'], 'Wall', null, { rehab: true, hold: 30, guide: 'Elbow bent to 90° at your side, back of the hand against a door frame. Push outward at about 30–50% effort without moving. 5 holds.' }),
  // Full-range rehab raises (EXERCISES.rehabRaise): no "stop at shoulder height" rule, unlike the gym raises above.
  X('shoulderFlexRaise', 'Shoulder Forward Raise (rehab)', ['Shoulders'], 'Bodyweight', 'rehabRaise', { rehab: true, setup: 'Side-on to the camera, whole arm in frame. Arm long, thumb up; lift forwards as high as is comfortable.' }),
  X('shoulderAbdRaise', 'Shoulder Side Raise (rehab)', ['Shoulders'], 'Bodyweight', 'rehabRaise', { rehab: true, setup: 'Facing the camera, whole arm in frame. Arm long, thumb up; lift out to the side as high as is comfortable.' }),
  X('shoulderScapRaise', 'Shoulder Scaption Raise (rehab)', ['Shoulders'], 'Bodyweight', 'rehabRaise', { rehab: true, setup: 'Facing the camera, whole arm in frame. Arm long, thumb up, about a hand\'s width forward of the side; lift to shoulder height or as high as is comfortable.' }),
  X('isoAbd', 'Abduction Isometric', ['Shoulders'], 'Wall', null, { rehab: true, hold: 30, guide: 'Stand side-on to a wall, elbow bent, press the outside of your elbow into the wall at 30–50% effort. 5 holds.' }),
  X('bandER', 'Band External Rotation', ['Shoulders'], 'Band', null, { rehab: true, guide: 'Elbow at your side bent to 90°, a towel under the elbow. Rotate your forearm outward against the band, slowly back. 3 seconds each way.' }),
  // Elbow & wrist
  X('isoWristExt', 'Wrist Extension Isometric', ['Forearms'], 'Dumbbell', null, { rehab: true, hold: 45, guide: 'Forearm on a table, palm down. Hold a light weight with the wrist level, or push up into your other hand. 5 holds; mild pain up to 5/10 is OK.' }),
  X('eccWristExt', 'Eccentric Wrist Extension', ['Forearms'], 'Dumbbell', null, { rehab: true, guide: 'Palm down, use your other hand to lift the weight up, then lower it with the sore wrist over 4 seconds. 3×15.' }),
  X('isoWristFlex', 'Wrist Flexion Isometric', ['Forearms'], 'Dumbbell', null, { rehab: true, hold: 45, guide: 'Forearm on a table, palm up. Hold a light weight with the wrist level. 5 holds.' }),
  X('eccWristFlex', 'Eccentric Wrist Flexion', ['Forearms'], 'Dumbbell', null, { rehab: true, guide: 'Palm up, lift with the other hand, lower slowly over 4 seconds with the sore wrist. 3×15.' }),
  X('gripSqueeze', 'Grip Squeeze', ['Forearms'], 'Ball', null, { rehab: true, guide: 'Squeeze a soft ball or rolled towel for 5 seconds, relax. Stay at a comfortable effort.' }),
  // Hip
  X('clamshell', 'Clamshell', ['Glutes'], 'Band', null, { rehab: true, guide: 'Lie on your side, knees bent, feet together. Lift the top knee without rolling your hips back. Slow, 3 seconds up and down.' }),
  X('sideLyingAbd', 'Side-lying Hip Abduction', ['Glutes'], 'Bodyweight', null, { rehab: true, guide: 'Lie on your side, bottom knee bent. Lift the straight top leg slightly behind you, toes forward. Lower over 3 seconds.' }),
  X('isoHipAbd', 'Standing Hip Abduction Isometric', ['Glutes'], 'Wall', null, { rehab: true, hold: 45, guide: 'Stand side-on to a wall, press the outside of your knee into a folded towel against the wall. Keep hips level. 5 holds.' }),
  X('sitToStand', 'Sit to Stand', ['Quads', 'Glutes'], 'Chair', 'squat', { rehab: true, setup: 'Side-on to the camera, sitting on a firm chair.' }),
  // Knee
  X('quadSet', 'Quad Set', ['Quads'], 'Towel', null, { rehab: true, guide: 'Sit with your leg straight, a rolled towel under the knee. Tighten your thigh to push the knee down. Hold 5 seconds. Aim for full straightening.' }),
  X('straightLegRaise', 'Straight Leg Raise', ['Quads'], 'Bodyweight', 'legRaise', { rehab: true, setup: 'Lying side-on to the camera, the working leg nearest the camera.' }),
  X('heelSlide', 'Heel Slide', ['Quads', 'Hamstrings'], 'Bodyweight', 'kneeFlex', { rehab: true, setup: 'Lying or sitting side-on to the camera, the working leg nearest the camera.' }),
  X('terminalKneeExt', 'Terminal Knee Extension', ['Quads'], 'Band', null, { rehab: true, guide: 'Band behind your knee anchored in front. Bend the knee slightly, then straighten it fully against the band and squeeze 2 seconds.' }),
  X('spanishSquat', 'Spanish Squat Hold', ['Quads'], 'Band', null, { rehab: true, hold: 45, guide: 'Strong band behind both knees anchored in front. Sit back, shins vertical, to a pain-free depth and hold. Mild pain up to 5/10 is OK for tendon pain.' }),
  X('stepDown', 'Step-down', ['Quads', 'Glutes'], 'Step', 'lunge', { rehab: true, setup: 'Facing the camera on a low step. Lower one heel to the floor slowly, knee over the middle toes.' }),
  X('declineSquat', 'Single-leg Decline Squat', ['Quads'], 'Slant board', 'squat', { rehab: true, setup: 'Side-on to the camera, standing on a 25° slant board or a plate under your heel.' }),
  X('singleLegBalance', 'Single-leg Balance', ['Calves', 'Core'], 'Bodyweight', null, { rehab: true, hold: 30, guide: 'Stand on one leg, knee soft. When easy, close your eyes or stand on a cushion. Switch legs.' }),
  X('hopDrill', 'Hop Drill (low level)', ['Quads', 'Calves', 'Full body'], 'Bodyweight', null, { rehab: true, guide: 'Small hops on the spot on two legs, then one leg, landing softly with the knee over the toes. Stop if pain rises above 3/10.' }),
  // Hamstring
  X('hamIso', 'Hamstring Bridge Isometric', ['Hamstrings', 'Glutes'], 'Bodyweight', null, { rehab: true, hold: 30, guide: 'Lie on your back, heel on a bench, knee slightly bent. Lift your hips and hold. Pain-free effort only in the early phase.' }),
  X('extender', 'Askling Extender', ['Hamstrings'], 'Bodyweight', null, { rehab: true, guide: 'Lie on your back holding your thigh at 90°. Slowly straighten the knee as far as comfortable, then lower. No pain allowed.' }),
  X('diver', 'Askling Diver', ['Hamstrings', 'Glutes'], 'Bodyweight', null, { rehab: true, guide: 'Stand on one leg and tip forward like a dive, arms reaching ahead, the back leg lifting, standing knee slightly bent.' }),
  X('glider', 'Askling Glider', ['Hamstrings'], 'Bodyweight', null, { rehab: true, guide: 'Feet hip-width, one foot on a towel. Slide it back slowly into a long stride, then pull back with your arms helping on a rail.' }),
  // Ankle & foot
  X('ankleAlphabet', 'Ankle Alphabet', ['Calves'], 'Bodyweight', null, { rehab: true, guide: 'Sit with your foot off the floor and trace the letters A to Z with your big toe. Gentle, pain-free movement.' }),
  X('isoCalf', 'Calf Isometric', ['Calves'], 'Bodyweight', null, { rehab: true, hold: 45, guide: 'Rise halfway onto your toes (or push against a wall) and hold. 5 holds; mild tendon pain up to 5/10 is OK if it settles by the next morning.' }),
  X('heelDrop', 'Eccentric Heel Drop', ['Calves'], 'Step', 'calf', { rehab: true, setup: 'Side-on to the camera on a step edge. Rise on both feet, lower slowly on one.' }),
  X('calfStretch', 'Calf Stretch', ['Calves'], 'Wall', null, { rehab: true, hold: 30, guide: 'Hands on a wall, the back leg straight with the heel down. Lean in until you feel a stretch. Then repeat with the back knee bent.' }),
  X('plantarStretch', 'Plantar Fascia Stretch', ['Calves'], 'Bodyweight', null, { rehab: true, hold: 30, guide: 'Sit, cross the foot over your knee, pull your toes back towards you until you feel a stretch under the arch. First thing in the morning helps most.' }),
  X('towelHeelRaise', 'High-load Heel Raise (towel under toes)', ['Calves'], 'Step', 'calf', { rehab: true, setup: 'Side-on to the camera, toes on a rolled towel on a step. 3 seconds up, 2 at the top, 3 down.' }),
  // ---- Rehab exercises added with the full-body programmes (2026-11-29). Voice-guided: a phone camera can't check
  // these small or slow movements reliably. Wording: Physio-approved, signed off by QK 12 Dec 2026. ----
  X('neckRotAROM', 'Neck Turns', ['Back'], 'Bodyweight', null, { rehab: true, guide: 'Sit tall. Turn your head slowly to look over one shoulder, then the other. Go only as far as is comfortable. Do not force the end of the movement.' }),
  X('deepNeckFlexHold', 'Chin-tuck Head Lift', ['Back'], 'Bodyweight', null, { rehab: true, hold: 10, guide: 'Lie on your back. Tuck your chin gently, then lift your head 2 cm off the floor and hold. Keep the chin tucked. Rest when the chin pokes forward.' }),
  X('craniocervicalFlexion', 'Gentle Nod Hold', ['Back'], 'Bodyweight', null, { rehab: true, hold: 10, guide: 'Lie on your back with your head on the floor. Nod slowly as if saying a small "yes", so the back of your neck lengthens. Hold 10 seconds at an easy effort. The big muscles at the front of the neck stay relaxed.' }),
  X('neckIsoBand', 'Band Neck Holds', ['Back'], 'Band', null, { rehab: true, guide: 'Loop a light band around your head and hold the ends in front. Keep your head still as you press gently into the band. Do the front, the back and each side. Slow and steady.' }),
  X('scapSetting', 'Shoulder Blade Setting', ['Back', 'Shoulders'], 'Bodyweight', null, { rehab: true, guide: 'Sit or stand tall. Draw your shoulder blades gently back and down, as if sliding them into your back pockets. Hold 5 seconds, then relax. Keep your neck loose.' }),
  X('openBook', 'Open Book Rotation', ['Back', 'Core'], 'Bodyweight', null, { rehab: true, guide: 'Lie on your side, knees bent, arms straight out in front. Lift the top arm up and over to open your chest towards the ceiling. Follow your hand with your eyes. Come back slowly.' }),
  X('proneThoracicExt', 'Prone Upper-back Lift', ['Back'], 'Bodyweight', null, { rehab: true, guide: 'Lie face down, hands by your sides, forehead on a towel. Lift your chest a few centimetres, squeezing your shoulder blades together. Keep your chin tucked. Hold 3 seconds, then lower.' }),
  X('sciaticSlider', 'Seated Leg Nerve Slider', ['Hamstrings'], 'Chair', null, { rehab: true, guide: 'Sit on a chair. Straighten one knee as you look up, then bend the knee as you look down. Move gently and smoothly. Stop short of tingling. This is a glide, not a stretch.' }),
  X('pronePressUp', 'Prone Press-up', ['Back', 'Core'], 'Bodyweight', null, { rehab: true, guide: 'Lie face down, hands under your shoulders. Press your chest up while your hips stay on the floor, then lower. Only do this if it eases your leg pain or moves it up towards your back. Stop if the leg pain spreads further down.' }),
  X('kneeToChest', 'Knee to Chest', ['Back', 'Glutes'], 'Bodyweight', null, { rehab: true, hold: 30, guide: 'Lie on your back. Bring one or both knees towards your chest with your hands and hold. Breathe slowly. This bent-forward position often eases the legs.' }),
  X('seatedFlexion', 'Seated Forward Bend', ['Back'], 'Chair', null, { rehab: true, guide: 'Sit on a chair, feet apart. Let your hands slide down towards the floor between your knees, then come back up slowly. Go only as far as is comfortable.' }),
  X('posteriorPelvicTilt', 'Pelvic Tilt', ['Core'], 'Bodyweight', null, { rehab: true, guide: 'Lie on your back, knees bent. Flatten your lower back gently into the floor by tightening your tummy, hold 5 seconds, then relax.' }),
  X('backExtSupported', 'Supported Back Extension', ['Back', 'Glutes'], 'Bench', null, { rehab: true, guide: 'Lie face down over a bench or a firm cushion at your hips. Lift your chest until your body is in a straight line, no higher. Keep your back straight, never rounded. Lower slowly.' }),
  X('serratusPunch', 'Serratus Punch', ['Shoulders', 'Chest'], 'Band', null, { rehab: true, guide: 'Lie on your back holding a light weight or band straight up. Reach the hand towards the ceiling so your shoulder blade slides forward, then lower the shoulder back. The elbow stays straight.' }),
  X('isoIR', 'Internal Rotation Isometric', ['Shoulders'], 'Wall', null, { rehab: true, hold: 20, guide: 'Elbow bent to 90° at your side, palm against a door frame. Push inward at about 30–50% effort without moving. 5 holds.' }),
  X('bandIR', 'Band Internal Rotation', ['Shoulders'], 'Band', null, { rehab: true, guide: 'Elbow at your side bent to 90°, a towel under the elbow. Pull the band in across your tummy, then let it back slowly. 3 seconds each way.' }),
  X('bandER90', 'Band External Rotation at 90°', ['Shoulders'], 'Band', null, { rehab: true, guide: 'Arm out to the side at shoulder height, elbow bent to 90°. Rotate your forearm up and back against the band, then lower slowly. Only do this when you have been cleared for this position.' }),
  X('plyoBallWall', 'Ball Wall Taps', ['Shoulders'], 'Ball', null, { rehab: true, guide: 'Stand close to a wall with a light ball at shoulder height. Tap the ball quickly against the wall with small throws and catches. Keep the shoulder feeling steady. Stop if it feels like it could slip.' }),
  X('isoElbowFlex', 'Elbow Bend Isometric', ['Biceps'], 'Table', null, { rehab: true, hold: 45, guide: 'Stand with your elbow bent to 90°, palm up under a table edge or held by your other hand. Push up at about 30–50% effort without moving. Hold.' }),
  X('elbowWristHandAROM', 'Elbow, Wrist and Hand Movement', ['Forearms'], 'Bodyweight', null, { rehab: true, guide: 'With your arm supported as your surgeon has told you, bend and straighten the elbow, move the wrist up and down, and open and close the hand. Gentle, easy movement to keep these joints from stiffening.' }),
  X('wristAROM', 'Wrist Movement', ['Forearms'], 'Bodyweight', null, { rehab: true, guide: 'Rest your forearm on a table with the hand over the edge. Move the wrist slowly up, down and side to side, then turn the palm up and down. Stay in a comfortable range.' }),
  X('tendonGlides', 'Tendon Glides', ['Forearms'], 'Bodyweight', null, { rehab: true, guide: 'Start with fingers straight. Move through 5 positions: hook fist, full fist, flat fist, tabletop, then straight again. Slow and easy. This is for comfort and movement.' }),
  X('medianNerveGlide', 'Arm Nerve Glide', ['Forearms'], 'Bodyweight', null, { rehab: true, guide: 'Start with your elbow bent and palm facing you. Slowly straighten the elbow and open the hand as you tilt your head towards that arm, then return. Very gentle. Stop if tingling increases.' }),
  X('reverseWristCurl', 'Reverse Wrist Curl', ['Forearms'], 'Dumbbell', null, { rehab: true, guide: 'Forearm on a table, palm down, a light weight in your hand. Lift the back of the hand up, then lower over 3 seconds.' }),
  X('wristRadialDev', 'Wrist Side Lift with Hammer', ['Forearms'], 'Hammer', null, { rehab: true, guide: 'Hold a hammer by the handle with your arm at your side, thumb forward. Lift the hammer head up by tilting the wrist towards the thumb, then lower slowly.' }),
  X('wallPushWristExt', 'Wall Lean on Hands', ['Forearms', 'Chest'], 'Wall', null, { rehab: true, guide: 'Place your palms flat on a wall at chest height. Lean your weight in, then push back. Step your feet further away over time to put more weight through the wrists.' }),
  X('quadrupedRock', 'Hands-and-knees Rock', ['Forearms', 'Core'], 'Bodyweight', null, { rehab: true, guide: 'On hands and knees, palms flat. Rock your weight slowly forward over your hands, then back. Go only as far as the wrists stay comfortable.' }),
  X('thumbExtBand', 'Band Thumb Lift', ['Forearms'], 'Band', null, { rehab: true, guide: 'Put a light rubber band around your fingers and thumb. Move the thumb away from the fingers against the band, then return slowly.' }),
  X('pronationBand', 'Forearm Turn with Band', ['Forearms'], 'Band', null, { rehab: true, guide: 'Elbow bent at your side, holding a band or a hammer. Turn your palm down against the resistance, then turn back slowly.' }),
  X('thumbCircles', 'Thumb Circles', ['Forearms'], 'Bodyweight', null, { rehab: true, guide: 'Rest your hand on a table. Draw slow, small circles with your thumb, both ways. Stay in a comfortable range.' }),
  X('thumbOpposition', 'Thumb to Fingertips', ['Forearms'], 'Bodyweight', null, { rehab: true, guide: 'Touch your thumb to the tip of each finger in turn, making a round "O" shape each time. Do not press hard.' }),
  X('thumbAbductionBand', 'Band Thumb Open', ['Forearms'], 'Band', null, { rehab: true, guide: 'Put a light rubber band around your thumb and index finger. Open the thumb away from the palm against the band, then return slowly.' }),
  X('firstDorsalInterosseousIso', 'Index Finger Push Hold', ['Forearms'], 'Bodyweight', null, { rehab: true, hold: 10, guide: 'Rest your hand on a table, palm down. Push your index finger sideways towards the thumb against a finger of your other hand, without moving. Hold at an easy effort.' }),
  X('hipFlexorIso', 'Hip Flexor Isometric', ['Core', 'Quads'], 'Chair', null, { rehab: true, hold: 20, guide: 'Sit tall on a chair. Lift one knee a little and press it up into your hand without moving. Hold at an effort that stays within your pain limit.' }),
  X('standingKneeDriveBand', 'Standing Band Knee Drive', ['Core', 'Quads'], 'Band', null, { rehab: true, guide: 'Loop a band around both feet, or anchor it behind you at ankle height. Stand on one leg and drive the other knee up to hip height, then lower slowly. Hold a wall for balance.' }),
  X('hangingKneeRaise', 'Hanging Knee Raise', ['Core'], 'Pull-up bar', null, { rehab: true, guide: 'Hang from a bar. Lift both knees to hip height without swinging, then lower slowly. Use a captain\'s chair or do it lying down if hanging is too hard.' }),
  X('aSkip', 'A-skip Drill', ['Full body', 'Quads'], 'No equipment', null, { rehab: true, guide: 'Skip forward, driving one knee up to hip height with each step, landing on the ball of the foot. Stay tall and rhythmic. Easy effort first.' }),
  X('kickProgression', 'Graded Kicking', ['Quads', 'Core'], 'Ball', null, { rehab: true, guide: 'Start with short, soft passes at about 30% effort. Add distance and power a little each session, to full kicks last. Stay within your pain limit.' }),
  X('adductorSqueeze', 'Ball Squeeze Between Knees', ['Glutes', 'Core'], 'Ball', null, { rehab: true, hold: 30, guide: 'Lie on your back, knees bent, a ball or cushion between your knees. Squeeze the ball and hold. Use an effort that stays within your pain limit.' }),
  X('copenhagenShort', 'Copenhagen Side Plank (short lever)', ['Core', 'Glutes'], 'Bench', null, { rehab: true, guide: 'Lie on your side with your top knee resting on a bench. Lift your hips so your body is straight, the lower leg hanging. Hold briefly, then lower. Progress to resting the ankle on the bench.' }),
  X('sidePlankAbd', 'Side Plank with Leg Lift', ['Core', 'Glutes'], 'Bodyweight', null, { rehab: true, guide: 'Hold a side plank on your elbow, from the knees or the feet. Lift the top leg a little and lower it with control. Keep your hips level.' }),
  X('bridgeLongLever', 'Long-lever Bridge', ['Hamstrings', 'Glutes'], 'Bodyweight', null, { rehab: true, guide: 'Lie on your back with your heels on the floor and your knees only slightly bent. Lift your hips slowly, hold 2 seconds, and lower over 3 seconds.' }),
  X('splitSquatSupported', 'Supported Split Squat', ['Quads', 'Glutes'], 'Chair', null, { rehab: true, guide: 'Stand in a short stride, holding a chair for support. Lower the back knee towards the floor, then stand. Keep the stride narrow and comfortable.' }),
  X('pelvicFloorActivation', 'Pelvic Floor Squeeze', ['Core'], 'Bodyweight', null, { rehab: true, guide: 'Sit or lie comfortably. Gently squeeze and lift the muscles you would use to stop passing wind and urine. Hold 5 seconds while breathing normally, then fully relax.' }),
  // Easy cardio after the weights (QK, 2026-12-02): fat loss 20 min, recomposition 15, muscle building 10. Cardio after
  // lifting doesn't reduce muscle growth (Schumann 2022, 43 studies), cycling and walking interfere least (Wilson 2012),
  // and every 30 min a week adds about −0.5 kg and −0.6 cm waist (Jayedi 2024, 116 RCTs). Heart health: WHO 150–300 min.
  X('cardio20', 'Easy Cardio · 20 min', ['Full body'], 'None', null, { hold: 1200, finisher: true, guide: 'Incline walk or easy bike after your weights, at a pace where you can talk but not sing (about 5–6 out of 10 effort). Lift first, then this. Walking or cycling, not running, so it does not take from your strength.' }),
  X('cardio15', 'Easy Cardio · 15 min', ['Full body'], 'None', null, { hold: 900, finisher: true, guide: 'Incline walk or easy bike after your weights, at a pace where you can talk but not sing (about 5–6 out of 10 effort). Lift first, then this. Walking or cycling, not running, so it does not take from your strength.' }),
  X('cardio10', 'Easy Cardio · 10 min', ['Full body'], 'None', null, { hold: 600, finisher: true, guide: 'Incline walk or easy bike after your weights, at a pace where you can talk but not sing (about 5–6 out of 10 effort). Lift first, then this. Walking or cycling, not running, so it does not take from your strength.' }),
  X('bikeEasy', 'Easy Stationary Bike', ['Quads', 'Full body'], 'Exercise bike', null, { rehab: true, hold: 600, guide: 'Pedal at an easy effort where you can talk. Set the seat high enough that the knee and hip stay comfortable. Stop if pain goes above your limit.' }),
  X('cuttingDrill', 'Cutting Drill', ['Quads', 'Glutes', 'Full body'], 'No equipment', null, { rehab: true, guide: 'Jog forward, plant the outside foot and push off at 45° to change direction. Start at walking pace, with the knee over the toes and the chest low. Add speed only when it feels steady.' }),
  X('perturbationBalance', 'Balance with Nudges', ['Calves', 'Core'], 'Cushion', null, { rehab: true, hold: 30, guide: 'Stand on one leg on a cushion or folded towel, near a wall. Throw and catch a ball, or have someone nudge you gently. Keep the knee soft and steady.' }),
  X('kneeHangExtension', 'Heel-prop Knee Straightening', ['Quads', 'Hamstrings'], 'Towel', null, { rehab: true, hold: 300, guide: 'Sit or lie with your heel on a rolled towel or stool so the knee hangs straight with nothing under it. Relax and let the knee straighten. Follow the time your hospital sheet gives.' }),
  X('kneeToWallMob', 'Knee-to-wall Ankle Bend', ['Calves'], 'Wall', null, { rehab: true, guide: 'Face a wall, one foot a few centimetres back. Bend the knee towards the wall with the heel staying down, then return. Move the foot back as it gets easier.' }),
  X('bandedEversion', 'Band Ankle Turn-out', ['Calves'], 'Band', null, { rehab: true, guide: 'Sit with a band around both feet. Turn the sole of one foot outward against the band, then return slowly. The shin stays still.' }),
  X('bandInversion', 'Band Ankle Turn-in', ['Calves'], 'Band', null, { rehab: true, guide: 'Sit with a band around your foot, anchored to the side. Turn the sole inward against the band, then return slowly. The shin stays still.' }),
  X('eccInversion', 'Slow-lowering Ankle Turn-in', ['Calves'], 'Band', null, { rehab: true, guide: 'With the band anchored to the side, use your hand to help turn the foot inward, then let it back out slowly over 4 seconds against the band.' }),
  X('isoInversion', 'Ankle Turn-in Isometric', ['Calves'], 'Wall', null, { rehab: true, hold: 30, guide: 'Sit with the inside of your foot against a table leg or wall. Press the foot inward without moving. Hold at an effort that stays within your pain limit.' }),
  X('shortFoot', 'Short Foot', ['Calves'], 'Bodyweight', null, { rehab: true, guide: 'Sit with your foot flat. Draw the ball of the foot towards the heel to lift the arch, without curling your toes. Hold 5 seconds, then relax.' }),
  X('toeSpread', 'Toe Spread', ['Calves'], 'Bodyweight', null, { rehab: true, guide: 'With your foot flat, spread all your toes apart as far as they go, hold 3 seconds, then relax.' }),
  X('toeYoga', 'Toe Lifts', ['Calves'], 'Bodyweight', null, { rehab: true, guide: 'With your foot flat, lift the big toe while the other toes stay down. Then lift the other toes while the big toe stays down.' }),
  X('halluxAbductionIso', 'Big Toe Out Hold', ['Calves'], 'Bodyweight', null, { rehab: true, hold: 10, guide: 'With your foot flat, move the big toe away from the other toes, or press it gently against a finger. Hold at an easy effort.' }),
  X('sideHopDrill', 'Side Hop Drill', ['Calves', 'Quads'], 'No equipment', null, { rehab: true, guide: 'Hop side to side over a line, first on two feet, then on one. Land softly with the knee over the toes. Stop if the ankle feels unsteady.' }),
  X('figure8HopDrill', 'Figure-of-8 Hop Drill', ['Calves', 'Quads'], 'No equipment', null, { rehab: true, guide: 'Put two markers 3 to 5 metres apart. Jog, then hop, a figure of 8 around them. Start slowly and keep landings soft and steady.' }),
  X('starReachDrill', 'Balance Reach Drill', ['Calves', 'Glutes'], 'Bodyweight', null, { rehab: true, guide: 'Stand on one leg. Reach the other foot forward, to the side and behind, touching the floor lightly each time, and return to the middle. Keep the standing knee over the toes.' }),
  X('heelDropImpact', 'Heel Drops (impact)', ['Calves'], 'Bodyweight', null, { rehab: true, guide: 'Rise onto your toes, then drop onto your heels with a firm, comfortable thud. Skip this if you have had a spine fracture, or if your clinician has told you to avoid impact.' }),
  X('wallPushUp', 'Wall Push-up', ['Chest', 'Triceps'], 'Wall', null, { rehab: true, guide: 'Hands on a wall at chest height, feet a step back. Bend your elbows to bring your chest to the wall, then push away. Keep your body straight.' }),
  X('gentleMobilityFlow', 'Gentle Mobility Flow', ['Full body'], 'Bodyweight', null, { rehab: true, hold: 300, guide: '5 to 10 minutes of easy movement: shoulder rolls, gentle trunk turns, knee lifts and ankle circles. Stay well within comfort. The aim is to move, not to push.' }),
  // ---- Back and neck exercises added with the 2026-12-06 programme upgrade (docs/rehab-back-neck-evidence-2026-12-06.md).
  // Voice-guided. Wording: Physio-approved, signed off by QK 12 Dec 2026. ----
  X('kneeRolls', 'Knee Rolls', ['Back', 'Core'], 'Bodyweight', null, { rehab: true, guide: 'Lie on your back, knees bent and together, arms out to the sides. Let both knees fall slowly to one side, keeping your shoulders on the floor, then bring them back and go the other way. Only as far as is comfortable.' }),
  X('sidePlankKnee', 'Side Plank from the Knees', ['Core', 'Glutes'], 'Bodyweight', null, { rehab: true, hold: 15, guide: 'Lie on your side, propped on your elbow under your shoulder, knees bent behind you. Lift your hips so your body is straight from head to knees. Breathe normally. Switch sides.' }),
  X('pallofBand', 'Band Pallof Press', ['Core'], 'Band', null, { rehab: true, guide: 'Anchor a band at chest height to your side. Hold it at your chest, then press your hands straight out and hold 2 seconds. Don\'t let the band turn you. Bring your hands back slowly.' }),
  X('standingKneeRaise', 'Standing Knee Raise', ['Core', 'Quads'], 'Bodyweight', null, { rehab: true, guide: 'Stand tall, hands on your hips. Lift one knee to hip height, pause 2 seconds, then lower slowly. Keep your back still and your hips level. Hold a wall if you need to.' }),
  X('woodChop', 'Wood Chop (light weight)', ['Core', 'Shoulders'], 'Dumbbell', null, { rehab: true, guide: 'Hold a light weight with both hands by one hip. Lift it diagonally across your body to above the opposite shoulder, turning through your hips and upper back, then lower with control. Start very light.' }),
  X('bandRow', 'Band Row', ['Back', 'Biceps'], 'Band', null, { rehab: true, guide: 'Anchor a band at chest height. Stand or sit tall and pull your elbows back, squeezing your shoulder blades together. Keep your shoulders down away from your ears. Return slowly.' }),
  X('seatedThoracicRot', 'Seated Upper-back Turn', ['Back', 'Core'], 'Chair', null, { rehab: true, guide: 'Sit tall on a chair, arms crossed over your chest. Turn your upper body slowly to one side, keeping your hips still, then turn to the other side. Go only as far as is comfortable.' }),
  X('quadNeckExt', 'Neck Extension on Hands and Knees', ['Back'], 'Bodyweight', null, { rehab: true, guide: 'On your hands and knees, neck in line with your back. Keeping a small chin tuck, slowly look down towards the floor, then return to level. Do not tip your head back past level. Small, slow movements.' }),
  X('neckSideBendAROM', 'Neck Side Bends', ['Back'], 'Bodyweight', null, { rehab: true, guide: 'Sit tall. Slowly tip your ear towards one shoulder, keeping the shoulders still, then the other side. Go only as far as is comfortable and do not force the end of the movement.' }),
  X('calmBreathing', 'Slow Breathing', ['Core'], 'Bodyweight', null, { rehab: true, hold: 300, guide: 'Sit or lie comfortably. Breathe in through your nose for about 4 seconds and out for about 6. Let your shoulders drop. You can also use Sukoon for a guided session.' }),
  // ---- Running (hand-written). Timers and intervals; treadmill runs link to the running-form check. ----
  X('runEasy', 'Easy Run', ['Full body', 'Quads', 'Calves'], 'No equipment', null, { kind: 'run', coach: 'timer', mins: 30, guide: 'Conversational pace: you can talk in full sentences (zone 2). Relaxed shoulders, quick light steps.' }),
  X('runTempo', 'Tempo Run', ['Full body', 'Quads', 'Calves'], 'No equipment', null, { kind: 'run', coach: 'timer', mins: 20, guide: 'Comfortably hard: you can say a few words, not full sentences. Warm up with 10 minutes of easy running first.' }),
  X('runIntervals', 'Interval Run (6 × 2 min)', ['Full body', 'Quads', 'Calves'], 'No equipment', null, { kind: 'run', coach: 'intervals', work: 120, rest: 90, rounds: 6, guide: 'Hard but even: run every rep at the same pace. Walk or jog slowly during the rest.' }),
  X('runSprints', 'Sprints (8 × 20 s)', ['Full body', 'Quads', 'Hamstrings'], 'No equipment', null, { kind: 'run', coach: 'intervals', work: 20, rest: 100, rounds: 8, guide: 'Close to full speed with a relaxed face and hands. Rest fully so every sprint stays fast. Warm up well first.' }),
  X('runLong', 'Long Run', ['Full body', 'Quads', 'Calves'], 'No equipment', null, { kind: 'run', coach: 'timer', mins: 60, guide: 'Easy, steady pace the whole way. Sip water every 15 to 20 minutes on warm days.' }),
  X('runTreadmill', 'Treadmill Run', ['Full body', 'Quads', 'Calves'], 'Treadmill', null, { kind: 'run', coach: 'timer', mins: 20, formTest: 'run', guide: 'Steady pace. Use "Check my running form" first to see your cadence, stride and knee angle on camera.' }),
  // ---- HYROX (hand-written). Race order: 8 × (1 km run + station). Distances from the race format;
  // weights depend on division, so the guides point to hyrox.com rather than quoting them. ----
  X('hyroxRun', 'HYROX Run', ['Full body', 'Quads', 'Calves'], 'No equipment', null, { kind: 'hyrox', coach: 'stopwatch', guide: 'Run 1 km at race pace. Settle your breathing in the first 200 metres; races are won on the runs between stations. In a race: 1 km.' }),
  X('hyroxSki', 'SkiErg', ['Back', 'Shoulders', 'Core'], 'SkiErg', null, { kind: 'hyrox', coach: 'stopwatch', guide: 'Station 1. Hinge at the hips and drive the handles down with your lats and core, not just your arms. Long, powerful pulls. In a race: 1000 m.' }),
  X('hyroxSledPush', 'Sled Push', ['Quads', 'Glutes', 'Calves'], 'Sled', null, { kind: 'hyrox', coach: 'stopwatch', guide: 'Station 2. Low body angle, arms locked, short powerful steps through the balls of your feet. Weight depends on your division: check hyrox.com. In a race: 4 × 12.5 m.' }),
  X('hyroxSledPull', 'Sled Pull', ['Back', 'Biceps', 'Hamstrings'], 'Sled', null, { kind: 'hyrox', coach: 'stopwatch', guide: 'Station 3. Sit back into a low stance and pull hand over hand, using your legs as well as your arms. Weight depends on your division: check hyrox.com. In a race: 4 × 12.5 m.' }),
  X('hyroxBurpeeBJ', 'Burpee Broad Jump', ['Full body', 'Quads', 'Chest'], 'Bodyweight', null, { kind: 'hyrox', coach: 'stopwatch', guide: 'Station 4. Chest to the floor, then jump forward with both feet. Find a steady rhythm you can hold for the whole 80 metres. In a race: 80 m.' }),
  X('hyroxRow', 'Rowing', ['Back', 'Quads', 'Full body'], 'Rower', null, { kind: 'hyrox', coach: 'stopwatch', guide: 'Station 5. Legs, then body, then arms; reverse on the way back. Strong, steady strokes rather than fast, short ones. In a race: 1000 m.' }),
  X('hyroxFarmers', 'HYROX Farmer\'s Carry', ['Forearms', 'Core', 'Full body'], 'Kettlebells', null, { kind: 'hyrox', coach: 'stopwatch', guide: 'Station 6. Tall posture, shoulders down, quick steps. Grip hard and try not to put the kettlebells down. Weight depends on your division: check hyrox.com. In a race: 200 m.' }),
  X('hyroxLunges', 'Sandbag Lunges', ['Quads', 'Glutes', 'Core'], 'Sandbag', 'lunge', { kind: 'hyrox', setup: 'Side-on to the camera. QK checks your lunge depth and torso while you lunge on the spot; the race version travels 100 m.', guide: 'Station 7. Back knee touches the floor each step, torso tall. Weight depends on your division: check hyrox.com. In a race: 100 m.' }),
  X('hyroxWallBalls', 'Wall Balls', ['Quads', 'Glutes', 'Shoulders'], 'Medicine ball', 'squat', { kind: 'hyrox', free: true, setup: 'Side-on to the camera, a step back from the wall, whole body in frame. QK counts your reps and checks your squat depth.', guide: 'Station 8. Full squat to below parallel, then drive up and throw in one smooth movement. Break the 100 reps into sets you can hold. Ball weight and target height depend on your division: check hyrox.com. In a race: 100 reps.' }),
  // ---- Pilates (hand-written). The classical mat sequence from Joseph Pilates' Return to Life Through
  // Contrology (1945), plus two modern staples. Guides are the app's own; three use the camera checks. ----
  X('pilHundred', 'The Hundred', ['Core'], 'Mat', null, { kind: 'pilates', coach: 'hold', hold: 100, level: 'beginner', guide: 'Head and shoulders lifted, legs in tabletop or extended. Pump your straight arms by your sides: breathe in for five pumps, out for five. Ten breaths make a hundred.' }),
  X('pilRollUp', 'Roll Up', ['Core', 'Hamstrings'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 6, gap: 6, level: 'beginner', guide: 'Peel up off the mat one vertebra at a time, reach for your toes, then roll back down just as slowly. Bend your knees if you need to.' }),
  X('pilRollOver', 'Roll Over', ['Core', 'Back'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 5, gap: 7, level: 'advanced', guide: 'Advanced: it loads the neck. Lift your legs over your head with control, then roll down one vertebra at a time. Skip it if you have neck or back problems.' }),
  X('pilLegCircle', 'One Leg Circle', ['Core', 'Glutes'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 10, gap: 3, level: 'beginner', guide: 'One leg to the ceiling, the other long on the mat. Draw small circles with the raised leg while your pelvis stays completely still. Five each way, then switch legs.' }),
  X('pilRolling', 'Rolling Like a Ball', ['Core', 'Back'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 8, gap: 3, level: 'beginner', guide: 'Sit in a tight ball, balance just behind your sit bones, roll back to your shoulder blades (not your neck) and roll up to balance again.' }),
  X('pilOneLegStretch', 'One Leg Stretch', ['Core'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 10, gap: 2, level: 'beginner', guide: 'Head and shoulders lifted, hug one knee in while the other leg reaches long. Switch with control, keeping your lower back on the mat.' }),
  X('pilDoubleLegStretch', 'Double Leg Stretch', ['Core'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 8, gap: 4, level: 'beginner', guide: 'From a tight curl, reach your arms and legs away at the same time, circle your arms round and hug back in. Keep your lower back down.' }),
  X('pilSpineStretch', 'Spine Stretch Forward', ['Back', 'Hamstrings'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 5, gap: 6, level: 'beginner', guide: 'Sit tall, legs a little wider than your hips. Breathe out and round forward as if over a beach ball, then stack back up to sitting tall.' }),
  X('pilOpenRocker', 'Rocker with Open Legs', ['Core', 'Hamstrings'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 6, gap: 4, level: 'intermediate', guide: 'Balance holding your ankles with your legs in a V. Roll back to your shoulder blades and back up to balance without dropping your legs.' }),
  X('pilCorkscrew', 'Corkscrew', ['Core'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 6, gap: 5, level: 'advanced', guide: 'Legs together to the ceiling, circle them to one side, down and round, keeping your shoulders heavy on the mat. Make the circle only as big as you can control.' }),
  X('pilSaw', 'The Saw', ['Back', 'Hamstrings'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 6, gap: 5, level: 'beginner', guide: 'Sit tall with legs wide and arms out. Twist, then reach your hand past the opposite little toe as if sawing it off. Stack back up and twist the other way.' }),
  X('pilSwan', 'Swan Dive', ['Back', 'Glutes'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 5, gap: 5, level: 'intermediate', guide: 'Lying face down, press up through your hands into a long arch, lengthening rather than crunching your lower back. Beginners stop at the press-up.' }),
  X('pilOneLegKick', 'One Leg Kick', ['Hamstrings', 'Glutes'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 10, gap: 2, level: 'beginner', guide: 'Prop on your forearms, belly lifted. Kick one heel towards your seat twice, then switch, keeping your hips pressed into the mat.' }),
  X('pilDoubleKick', 'Double Kick', ['Hamstrings', 'Back'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 6, gap: 5, level: 'intermediate', guide: 'Face down, hands clasped on your back. Kick both heels in three times, then stretch the legs long and lift your chest as your arms reach back.' }),
  X('pilNeckPull', 'Neck Pull', ['Core', 'Back'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 5, gap: 7, level: 'intermediate', guide: 'Hands lightly behind your head, never pulling. Roll up with your abs, hinge back with a flat back, then roll down slowly.' }),
  X('pilScissors', 'Scissors', ['Core', 'Hamstrings'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 10, gap: 2, level: 'advanced', guide: 'Hips supported, legs to the ceiling. Split the legs like scissors, one towards you and one away, switching smoothly. Keep your neck free.' }),
  X('pilBicycle', 'Bicycle', ['Core', 'Glutes'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 10, gap: 3, level: 'advanced', guide: 'From the scissors position, pedal your legs in long, slow bicycle strides. Keep the weight on your shoulders, not your neck.' }),
  X('pilShoulderBridge', 'Shoulder Bridge', ['Glutes', 'Hamstrings', 'Core'], 'Mat', 'hipThrust', { kind: 'pilates', level: 'beginner', setup: 'Lying side-on to the camera, camera on the floor about two metres away.', guide: 'Feet hip-width, peel your spine up into a bridge and lower it one vertebra at a time. QK checks your hip lift on camera.' }),
  X('pilSpineTwist', 'Spine Twist', ['Core', 'Back'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 6, gap: 4, level: 'beginner', guide: 'Sit tall, legs together, arms out. Breathe out to twist from your waist, keeping your hips still, then return to centre growing taller.' }),
  X('pilJackKnife', 'Jack Knife', ['Core', 'Back'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 4, gap: 8, level: 'advanced', guide: 'Advanced: it loads the neck. Roll your legs over, then shoot them up to the ceiling and roll down slowly. Skip it if you have neck problems.' }),
  X('pilSideKick', 'Side Kick', ['Glutes', 'Core'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 10, gap: 2, level: 'beginner', guide: 'Lying on your side in a straight line, swing the top leg forward twice and back once, keeping your torso completely still. Switch sides.' }),
  X('pilTeaser', 'Teaser', ['Core'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 5, gap: 6, level: 'intermediate', guide: 'Roll up into a V, balancing on your sit bones with arms reaching parallel to your legs. Roll down with control. Bend your knees to make it easier.' }),
  X('pilHipTwist', 'Hip Twist', ['Core'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 6, gap: 5, level: 'advanced', guide: 'Sit leaning back on your hands, legs lifted together. Circle the legs to one side and round, keeping your chest open and steady.' }),
  X('pilSwimming', 'Swimming', ['Back', 'Glutes'], 'Mat', null, { kind: 'pilates', coach: 'hold', hold: 30, level: 'beginner', guide: 'Face down, lift your arms, chest and legs. Flutter opposite arm and leg quickly and lightly, breathing in for five and out for five.' }),
  X('pilLegPullFront', 'Leg Pull Front', ['Core', 'Shoulders', 'Glutes'], 'Mat', 'plank', { kind: 'pilates', level: 'intermediate', guide: 'Hold a straight plank on your hands, then lift one leg at a time without letting your hips sag or rock. QK checks your body line on camera.' }),
  X('pilLegPullBack', 'Leg Pull Back', ['Glutes', 'Hamstrings', 'Shoulders'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 6, gap: 4, level: 'intermediate', guide: 'Reverse plank on your hands, body in one straight line. Kick one leg up and lower it without dropping your hips.' }),
  X('pilKneelingSideKick', 'Kneeling Side Kick', ['Glutes', 'Core'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 8, gap: 3, level: 'intermediate', guide: 'Kneel and place one hand on the mat. Lift the top leg to hip height and swing it forward and back, keeping your body in one plane.' }),
  X('pilSideBend', 'Side Bend', ['Core', 'Shoulders'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 5, gap: 5, level: 'intermediate', guide: 'From a side sit, press up into a side plank and arc your top arm over your head, then lower with control. Switch sides.' }),
  X('pilBoomerang', 'Boomerang', ['Core', 'Hamstrings'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 4, gap: 9, level: 'advanced', guide: 'Advanced: it loads the neck. Roll over with crossed legs, switch the cross, roll up into a teaser, then lower with your arms reaching back.' }),
  X('pilSeal', 'The Seal', ['Core'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 8, gap: 3, level: 'beginner', guide: 'Hold your ankles from inside your knees, clap your feet three times, roll back to your shoulder blades and roll up to balance and clap again.' }),
  X('pilCrab', 'The Crab', ['Core'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 5, gap: 5, level: 'advanced', guide: 'Like the seal with crossed legs: roll back, switch the cross, then roll forward onto your knees with control. Protect your neck.' }),
  X('pilRocking', 'Rocking', ['Back', 'Glutes'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 5, gap: 3, level: 'advanced', guide: 'Face down holding your ankles, lift into a bow and rock forward and back on your belly. Stop if your lower back pinches.' }),
  X('pilControlBalance', 'Control Balance', ['Core', 'Hamstrings'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 4, gap: 7, level: 'advanced', guide: 'Advanced: it loads the neck. From a roll over, hold one foot and lift the other leg to the ceiling, switching with control.' }),
  X('pilPushUp', 'Pilates Push Up', ['Chest', 'Triceps', 'Core'], 'Mat', 'pushUp', { kind: 'pilates', level: 'intermediate', setup: 'Side-on to the camera, camera on the floor about two metres away.', guide: 'Roll down to the mat, walk your hands into a plank, do three slow push-ups with elbows close to your ribs, then walk back and roll up. QK checks each push-up on camera.' }),
  X('pilChestLift', 'Chest Lift', ['Core'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 10, gap: 4, level: 'beginner', guide: 'Knees bent, hands behind your head. Breathe out to curl your head and shoulders up, keeping your lower back on the mat, then lower slowly.' }),
  X('pilCrissCross', 'Criss-Cross', ['Core'], 'Mat', null, { kind: 'pilates', coach: 'mobility', reps: 12, gap: 2, level: 'intermediate', guide: 'Head and shoulders lifted, rotate your ribs towards the opposite knee as the other leg reaches long. Turn from your waist, not your elbows.' }),
  // ---- Common bodyweight, mobility and balance moves the library lacked (QK, 2026-12-12; list from
  // docs/repdb-integration-2026-12-11.md, section b). Voice-guided. Wording is the app's own, not RepDB's.
  // The four balance moves are general training, not rehab-programme items: they are not marked `rehab`. ----
  // Core
  X('hollowHold', 'Hollow Body Hold', ['Core'], 'Bodyweight', null, { coach: 'hold', hold: 20, level: 'intermediate', guide: 'Lie on your back and press your lower back into the floor. Lift your shoulders and straight legs a little off the ground, arms by your ears. If your back lifts, bend your knees or raise your legs higher.' }),
  X('reverseCrunch', 'Reverse Crunch', ['Core'], 'Bodyweight', null, { level: 'beginner', guide: 'On your back, knees bent over your hips. Curl your hips off the floor towards your ribs, then lower them slowly. No swinging: your abs do the lifting, not your legs.' }),
  X('flutterKicks', 'Flutter Kicks', ['Core', 'Quads'], 'Bodyweight', null, { coach: 'hold', hold: 30, level: 'intermediate', guide: 'On your back, hands under your hips, legs straight and just off the floor. Kick up and down in small, quick beats. Keep your lower back down; lift your legs higher if it starts to arch.' }),
  X('deadBugHold', 'Dead Bug Hold', ['Core'], 'Bodyweight', null, { coach: 'hold', hold: 20, level: 'beginner', guide: 'On your back, arms straight up, knees bent over your hips. Press your lower back into the floor and hold it there. Breathe normally: if you can\'t talk, you\'re bracing too hard.' }),
  X('bearCrawl', 'Bear Crawl', ['Core', 'Shoulders', 'Quads'], 'Bodyweight', null, { coach: 'hold', hold: 30, level: 'beginner', guide: 'Hands under shoulders, knees under hips and hovering a few centimetres up. Crawl with opposite hand and foot, small steps. Keep your back flat enough to carry a cup of chai.' }),
  X('vUp', 'V-up', ['Core'], 'Bodyweight', null, { level: 'intermediate', guide: 'Lie flat, arms overhead. Lift your straight legs and your chest together and reach for your toes, folding into a V. Lower with control. Too tough today? Bend your knees and tuck instead.' }),
  // Glutes and hips
  X('fireHydrant', 'Fire Hydrant', ['Glutes'], 'Bodyweight', null, { level: 'beginner', guide: 'On hands and knees. Keeping the knee bent, lift one leg out to the side as high as you can without your hips tipping. Pause a second, lower slowly. Add a mini band above the knees to make it harder.' }),
  X('gluteKickback', 'Quadruped Glute Kickback', ['Glutes', 'Hamstrings'], 'Bodyweight', null, { level: 'beginner', guide: 'On hands and knees, core braced. Push one heel up towards the ceiling with the knee bent, until your thigh lines up with your back. Squeeze, lower slowly. Your lower back stays still.' }),
  X('gluteBridgeHold', 'Glute Bridge Hold', ['Glutes', 'Hamstrings'], 'Bodyweight', null, { coach: 'hold', hold: 30, level: 'beginner', guide: 'On your back, knees bent, feet flat. Push through your heels and lift your hips until knees, hips and shoulders line up. Hold and keep squeezing your glutes. Ribs down, no arching.' }),
  X('sideLyingAdduction', 'Side-lying Hip Adduction', ['Glutes', 'Quads'], 'Bodyweight', null, { level: 'beginner', guide: 'Lie on your side, top foot planted on the floor in front of you. Lift the bottom leg straight up, inner thigh doing the work, pause, then lower slowly. Small lift, no rocking back.' }),
  X('hipSwitch9090', '90/90 Hip Switch', ['Glutes'], 'Bodyweight', null, { kind: 'stretch', coach: 'mobility', reps: 8, gap: 4, level: 'intermediate', guide: 'Sit with both knees bent to 90°, one leg in front, one to the side. Keeping your heels planted, swing both knees over to the other side and sit tall. Lean on your hands behind you if you need to.' }),
  X('deepSquatHold', 'Deep Squat Hold', ['Quads', 'Glutes'], 'Bodyweight', null, { kind: 'stretch', coach: 'hold', hold: 30, level: 'beginner', guide: 'Feet a little wider than your hips, toes turned out slightly. Sink as low as feels comfortable with your heels down, chest up. Push your knees out with your elbows. Hold a door frame if you tip back.' }),
  // Balance
  X('tandemStance', 'Tandem Stance', ['Calves', 'Core'], 'Bodyweight', null, { coach: 'hold', hold: 30, level: 'beginner', guide: 'Stand with one foot directly in front of the other, heel touching toe, near a wall or worktop. Stand tall, eyes on a spot ahead. Switch which foot leads each round.' }),
  X('heelToeWalk', 'Heel-to-toe Walk', ['Calves', 'Core'], 'Bodyweight', null, { coach: 'mobility', reps: 10, gap: 3, level: 'beginner', guide: 'Walk along a straight line, placing each heel right against the toes of the other foot. Slow steps, eyes ahead, not on your feet. Walk beside a wall so you can steady yourself.' }),
  X('stepUpBalance', 'Step-up to Balance', ['Quads', 'Glutes', 'Core'], 'Step', null, { level: 'beginner', guide: 'Step onto a low step and stand tall on that leg, lifting the other knee to hip height. Pause 2 seconds, then step down slowly with the same leg. Have a rail or wall within reach.' }),
  X('supportedLegStand', 'Supported Single-leg Stand', ['Calves', 'Glutes'], 'Chair', null, { coach: 'hold', hold: 30, level: 'beginner', guide: 'Hold the back of a sturdy chair. Lift one foot off the floor and stand tall on the other leg, knee soft. As it gets easier, go to fingertips, then one finger, then let go.' }),
  // Mobility
  X('threadNeedle', 'Thread the Needle', ['Back', 'Shoulders'], 'Bodyweight', null, { kind: 'stretch', coach: 'mobility', reps: 8, gap: 4, level: 'beginner', guide: 'On hands and knees. Slide one arm under your body, palm up, until that shoulder rests near the floor. Then open the same arm up to the ceiling and follow it with your eyes. Hips stay over knees.' }),
  X('pigeonStretch', 'Pigeon Stretch', ['Glutes'], 'Bodyweight', null, { kind: 'stretch', coach: 'hold', hold: 30, level: 'beginner', guide: 'From hands and knees, bring one knee forward behind your wrist and slide the other leg straight back. Keep your hips square and fold forward until you feel the outer hip. Knee unhappy? Do it lying on your back instead.' }),
  X('downwardDog', 'Downward Dog', ['Hamstrings', 'Calves', 'Shoulders'], 'Bodyweight', null, { kind: 'stretch', coach: 'hold', hold: 30, level: 'beginner', guide: 'From hands and knees, lift your hips up and back into an upside-down V. Push the floor away and lengthen your back first; bend your knees as much as you need. Heels reach towards the floor.' }),
  X('doorwayChestStretch', 'Doorway Chest Stretch', ['Chest', 'Shoulders'], 'Wall', null, { kind: 'stretch', coach: 'hold', hold: 30, level: 'beginner', guide: 'Forearm on a door frame, elbow at shoulder height. Step through with the same-side foot and turn your chest away until you feel a gentle stretch across the front. Shoulder stays down, away from your ear.' }),
  X('sphinx', 'Sphinx', ['Back', 'Core'], 'Bodyweight', null, { kind: 'stretch', coach: 'hold', hold: 30, level: 'beginner', guide: 'Lie face down and prop yourself on your forearms, elbows under your shoulders. Lift your chest, let your hips stay heavy on the floor and breathe slowly. Ease out of it if your lower back pinches.' }),
  X('lizardStretch', 'Lizard Stretch', ['Glutes', 'Quads', 'Hamstrings'], 'Bodyweight', null, { kind: 'stretch', coach: 'hold', hold: 30, level: 'beginner', guide: 'Step one foot to the outside of your hands in a long lunge and lower the back knee. Sink your hips forward and down. Stay on your hands, or drop to your forearms for more.' }),
  X('legSwingFront', 'Leg Swings (front to back)', ['Hamstrings', 'Glutes', 'Quads'], 'Wall', null, { kind: 'stretch', coach: 'mobility', reps: 10, gap: 2, level: 'beginner', guide: 'Stand side-on to a wall, one hand on it. Swing the outside leg forward and back like a pendulum, a little higher each time. Stay tall: the leg moves, your back doesn\'t.' }),
  X('legSwingSide', 'Leg Swings (side to side)', ['Glutes', 'Quads'], 'Wall', null, { kind: 'stretch', coach: 'mobility', reps: 10, gap: 2, level: 'beginner', guide: 'Face a wall, both hands on it. Swing one leg across in front of you and then out to the side, loose and rhythmic. Toes point forward and your hips stay facing the wall.' }),
  // Conditioning
  X('jumpingJacks', 'Jumping Jacks', ['Full body', 'Calves'], 'Bodyweight', null, { coach: 'hold', hold: 30, level: 'beginner', guide: 'Jump your feet wide as your arms go overhead, then jump back in. Stay light on the balls of your feet and keep a rhythm you could hum along to. Low-impact option: step out one side at a time.' }),
  X('heelFlicks', 'Heel Flicks', ['Hamstrings', 'Calves'], 'Bodyweight', null, { coach: 'hold', hold: 30, level: 'beginner', guide: 'Jog on the spot, flicking each heel up towards your seat. Quick, light feet, knees pointing down, arms pumping. Stay tall rather than leaning forward.' }),
  X('plyoLunge', 'Plyo Lunge', ['Quads', 'Glutes', 'Hamstrings'], 'Bodyweight', null, { kind: 'plyo', coach: 'explosive', reps: 6, gap: 5, level: 'intermediate', guide: 'From a lunge, jump and switch legs in the air, landing softly in a lunge on the other side. Front knee tracks over your toes. Own the normal lunge first, and stop when your landings get loud.' }),
  // ---- From free-exercise-db (public domain), each hand-matched to a camera-checked pattern ----
  ...EXTRA.map(([id, name, muscles, equipment, pattern, extra]) => X(id, name, muscles, equipment, pattern, extra)),
  // ---- Plyometrics, Olympic lifts, stretching/mobility and cardio from free-exercise-db ----
  ...MORE.map(([id, name, muscles, equipment, pattern, extra]) => X(id, name, muscles, equipment, pattern, extra)),
  ...ATHLETE.map(([id, name, muscles, equipment, pattern, extra]) => X(id, name, muscles, equipment, pattern, extra)),
  ...BODY_EXERCISES.map(([id, name, muscles, equipment, pattern, extra]) => X(id, name, muscles, equipment, pattern, extra)), // home muscle building (js/bodybuild.js)
  ...RUN_DRILLS.map(d => ({ ...d })), // running drills not already in the library (js/rundrills.js)
  // Gaps found 17 Dec 2026 (js/library-gaps.js), only when the libraryGaps flag is on (OFF until QK reviews the guides).
  ...(gapsOn() ? GAPS : []).map(([id, name, muscles, equipment, pattern, extra]) => X(id, name, muscles, equipment, pattern, extra)),
];

// Flags that decide which NSCA-based rules apply to an exercise (see exercises.js):
//   rack      bar or bells held in the front rack, so the elbows must stay up (front squat)
//   dl        conventional pull from the floor: knees bend, hips and chest rise together
//   softKnee  Romanian / stiff-leg hinge: knees stay slightly bent, never locked
//   barOnBack hinge with the load on the back (good morning) or none in the hands, so no bar-path rules
//   swing     the weight swings away from the legs by design (kettlebell swing, pull-through)
//   bentOver  free bent-over row, torso near parallel to the floor
//   step      step-ups and step-downs (no stride-length rule)
const FLAGS = {
  frontSquat: { rack: true }, xDoubleKettlebellFrontSquat: { rack: true },
  deadlift: { dl: true }, yCleanDeadlift: { dl: true }, ySnatchDeadlift: { dl: true },
  rdl: { softKnee: true }, singleLegRdl: { softKnee: true }, xStiffLeggedBarbellDeadlift: { softKnee: true }, xStiffLeggedDumbbellDeadlift: { softKnee: true },
  xSmithMachineStiffLeggedDeadlift: { softKnee: true }, yRomanianDeadliftFromDeficit: { softKnee: true }, yWideStanceStiffLegs: { softKnee: true }, goodMorning: { softKnee: true, barOnBack: true },
  xBandGoodMorning: { barOnBack: true }, xStiffLegGoodMorning: { barOnBack: true }, backExt: { barOnBack: true }, hipHingeDowel: { barOnBack: true },
  kbSwing: { swing: true }, xCablePullThrough: { swing: true },
  bentRow: { bentOver: true }, xBentOverDumbbellRow: { bentOver: true }, xNeutralGripDumbbellRow: { bentOver: true }, xSmithMachineRow: { bentOver: true },
  stepUp: { step: true }, xBarbellStepUp: { step: true }, xStepUpWithKneeRaise: { step: true }, stepDown: { step: true },
};
for (const x of LIBRARY) Object.assign(x, FLAGS[x.id]);
// Muscle corrections (QK, 2026-12-12; docs/repdb-integration-2026-12-11.md). free-exercise-db lists "Calves" second
// for these lunges, squats and split squats, and "Forearms" for the barbell hack squat. The working muscles are
// the glutes and hamstrings (the app has no separate adductor group). The first muscle, the one that counts in
// weekly sets, is unchanged. Done here, not in the generated library-extra.js / library-more.js, so a re-import
// keeps the fix.
const QGH = ['Quads', 'Glutes', 'Hamstrings'], QCG = ['Quads', 'Core', 'Glutes'];
export const MUSCLE_FIX = {
  xBarbellLunge: QGH, xBarbellStepUp: QGH, xBarbellWalkingLunge: QGH, xBodyweightWalkingLunge: QGH, xDumbbellForwardLunge: QGH,
  xSmithMachineSplitSquat: QGH, xSuspendedSplitSquat: QGH, xBarbellHackSquatBarBehindLegs: QGH, xBoxSquat: QGH,
  xDumbbellSquat: QGH, xDoubleKettlebellFrontSquat: QGH, xNarrowStanceSquat: QGH, xOneArmOverheadKettlebellSquat: QGH,
  xPliDumbbellSquat: ['Quads', 'Glutes', 'Core'], xSmithMachineSquat: QGH, xBandedSquat: QGH, xWideStanceBarbellSquat: QGH,
  xZercherSquat: QGH, yOlympicSquat: QGH, yFrankensteinSquat: QCG, yOverheadSquat: QCG, ySplitSquats: ['Hamstrings', 'Glutes', 'Quads'],
};
for (const x of LIBRARY) if (MUSCLE_FIX[x.id]) x.muscles = [...MUSCLE_FIX[x.id]];
// "How to do it" for camera lifts that had no guide (js/library-howto.js), and RepDB pictures (js/library-img.js).
// An exercise's own guide always wins. img: picture paths, start pose first.
for (const x of LIBRARY) {
  if (!x.guide && HOWTO[x.id]) x.guide = HOWTO[x.id];
  if (EX_IMG[x.id]) x.img = EX_IMG[x.id].map(f => `${IMG_DIR}${f}.webp`);
}

export const LIB = Object.fromEntries(LIBRARY.map(x => [x.id, x]));

// Engine definition for a library exercise: the movement pattern with this exercise's name and setup.
export function exFor(id) {
  const item = LIB[id]; if (!item?.pattern) return null;
  const base = EXERCISES[item.pattern];
  // Only a press done lying on a bench is "lying": a machine or cable chest press is done seated or standing (QK's
  // phone, 2026-11-30: a seated machine press counted nothing).
  return { ...base, lying: base.lying && !!item.bench, name: item.name, setup: item.setup || base.setup, patternKey: item.pattern, libId: id, free: item.free, bench: item.bench, skipRules: item.skipRules, kind: item.kind,
    rack: item.rack, dl: item.dl, softKnee: item.softKnee, barOnBack: item.barOnBack, swing: item.swing, bentOver: item.bentOver, step: item.step, rehab: item.rehab };
}

export const tracked = id => !!LIB[id]?.pattern;
