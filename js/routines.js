// Warm-up drills, post-workout stretches and recovery routines that QK runs by voice.
// Built on the class engine (classes.js): a routine is a class whose block is a "flow" of timed moves.
// One-sided stretches get both sides, with QK saying "switch sides".
//  - Pre-workout drills: dynamic moves for what today's workout trains (lower, upper, full body, run).
//  - Post-workout stretch: static holds for the muscles trained today, finishing with slow breathing.
//  - Recovery routines: rest-day mobility, foam rolling, tight hips, desk back and neck, runner's
//    recovery and a bedtime stretch.
// Pure, unit tested. Static stretching is kept for after training; before training, dynamic drills
// (static holds over ~60 s right before lifting can briefly reduce strength; Behm et al. 2016).

export const MOVES = {
  // Dynamic drills
  legSwings: { name: 'Leg swings', cue: 'Hold something for balance, swing front to back, nice and loose.', lib: 'yFrontLegRaises', sides: true },
  hipOpeners: { name: 'Hip circles', cue: 'Knee up and open it out to the side, then reverse.', lib: 'yStandingHipCircles', sides: true },
  worldsGreatest: { name: 'World\'s greatest stretch', cue: 'Lunge, elbow to the instep, then rotate and reach up.', lib: 'yWorldSGreatestStretch', sides: true },
  walkouts: { name: 'Inchworm walkouts', cue: 'Walk the hands out to a plank, then walk back up.', lib: 'yInchworm' },
  airSquats: { name: 'Bodyweight squats', cue: 'Slow and deep, chest up. Wake the legs up.', lib: 'xBodyweightSquat' },
  bridgesD: { name: 'Glute bridges', cue: 'Squeeze at the top for a second.', lib: 'gluteBridge' },
  lungeTwist: { name: 'Lunge with a twist', cue: 'Step into a lunge, turn your chest over the front knee.', lib: 'yCrossoverReverseLunge' },
  armCirclesD: { name: 'Arm circles', cue: 'Small to big, forwards then backwards.', lib: 'yArmCircles' },
  pullAparts: { name: 'Band pull-aparts', cue: 'Arms straight, pull the band to your chest. No band? Squeeze the shoulder blades.', lib: 'bandPullApart' },
  catCow: { name: 'Cat-cow', cue: 'Round the back up, then let it sag. Move with your breath.', lib: 'catCamel' },
  torsoTwist: { name: 'Torso rotations', cue: 'Turn from the ribs, hips facing forward.', lib: 'yTorsoRotation' },
  shoulderRolls: { name: 'Shoulder circles', cue: 'Big slow circles, both ways.', lib: 'yShoulderCircles' },
  ankleCircles: { name: 'Ankle circles', cue: 'Draw big circles with your toes.', lib: 'yAnkleCircles', sides: true },
  skips: { name: 'A-skips', cue: 'Knee up, quick light steps, arms driving.' },
  pushUpPlus: { name: 'Easy push-ups', cue: 'A few smooth reps to warm the chest and shoulders.', lib: 'pushUp' },
  // Static stretches
  quadStretch: { name: 'Standing quad stretch', cue: 'Heel to your glute, knees together, hips forward.', lib: 'yQuadStretch', sides: true, muscles: ['Quads'] },
  hipFlexor: { name: 'Kneeling hip flexor stretch', cue: 'Back knee down, squeeze that glute, shift forward.', lib: 'yKneelingHipFlexor', sides: true, muscles: ['Quads', 'Glutes'] },
  hamStretch: { name: 'Seated hamstring stretch', cue: 'Long back, reach for your toes, don\'t bounce.', lib: 'ySeatedHamstring', muscles: ['Hamstrings', 'Calves'] },
  runnerStretch: { name: 'Runner\'s stretch', cue: 'Front leg straight, toes up, hinge forward.', lib: 'yRunnerSStretch', sides: true, muscles: ['Hamstrings', 'Calves'] },
  figure4: { name: 'Figure-four glute stretch', cue: 'Ankle over the opposite knee, pull the leg towards you.', lib: 'yAnkleOnTheKnee', sides: true, muscles: ['Glutes'] },
  calfWall: { name: 'Calf stretch on the wall', cue: 'Back heel down, lean into the wall.', lib: 'yCalfStretchHandsAgainstWall', sides: true, muscles: ['Calves'] },
  chestDoor: { name: 'Chest and shoulder stretch', cue: 'Arm on a wall or door frame, turn your body away.', lib: 'yChestAndFrontOfShoulderStretch', sides: true, muscles: ['Chest', 'Shoulders'] },
  crossBody: { name: 'Cross-body shoulder stretch', cue: 'Pull the arm across your chest, shoulder down.', lib: 'yShoulderStretch', sides: true, muscles: ['Shoulders', 'Back'] },
  latStretch: { name: 'Overhead lat stretch', cue: 'Reach up and over, feel the side of your back open.', lib: 'yOverheadLat', sides: true, muscles: ['Back', 'Triceps'] },
  tricepsStretch: { name: 'Triceps stretch', cue: 'Hand behind your head, gently press the elbow.', lib: 'yTricepsStretch', sides: true, muscles: ['Triceps'] },
  bicepsStretch: { name: 'Biceps stretch', cue: 'Arms behind you, thumbs down, open the chest.', lib: 'yStandingBicepsStretch', muscles: ['Biceps', 'Forearms'] },
  sideBend: { name: 'Standing side bend', cue: 'Reach long over to the side, don\'t lean forward.', lib: 'yStandingLateralStretch', sides: true, muscles: ['Core'] },
  cobra: { name: 'Cobra stretch', cue: 'Hips down, press up gently, open the front of your body.', lib: 'yUpwardStretch', muscles: ['Core', 'Chest'] },
  butterfly: { name: 'Butterfly stretch', cue: 'Soles together, let the knees drop.', lib: 'yLyingBentLegGroin', muscles: ['Quads'] },
  childPose: { name: 'Child\'s pose', cue: 'Sit back on your heels, arms long, breathe into your back.', lib: 'yChildSPose', muscles: ['Back', 'Glutes'] },
  neckSide: { name: 'Side neck stretch', cue: 'Ear towards your shoulder, the other shoulder down.', lib: 'ySideNeckStretch', sides: true, muscles: ['Neck'] },
  wristStretch: { name: 'Wrist stretch', cue: 'Arm straight, gently pull the fingers back.', lib: 'yKneelingForearmStretch', muscles: ['Forearms'] },
  kneesToChest: { name: 'Knees to chest', cue: 'Hug the knees in, rock gently side to side.', lib: 'yHugKneesToChest', muscles: ['Back'] },
  spinalTwist: { name: 'Lying spinal twist', cue: 'Knees fall to one side, look the other way.', lib: 'yLyingCrossover', sides: true, muscles: ['Back', 'Glutes'] },
  // Foam rolling
  rollQuads: { name: 'Foam roll quads', cue: 'Slow rolls, pause on tight spots and breathe.', lib: 'yQuadricepsSmr' },
  rollCalves: { name: 'Foam roll calves', cue: 'Roll from ankle to knee, turn the foot in and out.', lib: 'yCalvesSmr' },
  rollIT: { name: 'Foam roll outer thigh', cue: 'Side of the thigh, top leg helps take the weight.', lib: 'yIliotibialTractSmr', sides: true },
  rollGlutes: { name: 'Foam roll glutes', cue: 'Sit on the roller, ankle over the knee, lean into the hip.', lib: 'yPiriformisSmr', sides: true },
  rollUpperBack: { name: 'Foam roll upper back', cue: 'Hands behind your head, roll between the shoulder blades.', lib: 'yRhomboidsSmr' },
  rollLats: { name: 'Foam roll lats', cue: 'On your side, arm overhead, small rolls.', lib: 'yLatissimusDorsiSmr', sides: true },
  breathe: { name: 'Slow breathing', cue: 'In through the nose for four, out through the mouth for six.' },
};

const R = (id, name, tagline, moves, extra = {}) => ({ id, name, tagline, level: 'All levels', equipment: 'none', routine: true, warmup: [], cooldown: [], blocks: [{ type: 'flow', name, moves }], ...extra });

// Pilates mat moves (classical order; cues are short versions of the library guides). All done on a mat at home.
Object.assign(MOVES, {
  pHundred: { name: 'The Hundred', cue: 'Head and shoulders up, legs in tabletop. Pump your arms: in for five, out for five.', lib: 'pilHundred' },
  pRollUp: { name: 'Roll up', cue: 'Peel up one bone at a time, reach for your toes, roll down just as slowly. Bend your knees if you need to.', lib: 'pilRollUp' },
  pLegCircle: { name: 'One leg circle', cue: 'One leg to the ceiling. Small circles, hips completely still.', lib: 'pilLegCircle', sides: true },
  pRolling: { name: 'Rolling like a ball', cue: 'Tight ball. Roll back to your shoulder blades, not your neck, and up to balance.', lib: 'pilRolling' },
  pOneLeg: { name: 'One leg stretch', cue: 'Hug one knee in, the other leg long. Switch with control, lower back on the mat.', lib: 'pilOneLegStretch' },
  pDoubleLeg: { name: 'Double leg stretch', cue: 'Reach arms and legs away together, circle the arms and hug back in.', lib: 'pilDoubleLegStretch' },
  pSpineStretch: { name: 'Spine stretch forward', cue: 'Sit tall. Breathe out and round forward as if over a beach ball, then stack back up.', lib: 'pilSpineStretch' },
  pSaw: { name: 'The saw', cue: 'Legs wide, arms out. Twist, reach past the opposite little toe, stack up, other side.', lib: 'pilSaw' },
  pSwan: { name: 'Swan', cue: 'Face down. Press up into a long arch. Lengthen, don\'t crunch your lower back.', lib: 'pilSwan' },
  pOneLegKick: { name: 'One leg kick', cue: 'On your forearms, belly lifted. Kick one heel in twice, then switch.', lib: 'pilOneLegKick' },
  pDoubleKick: { name: 'Double kick', cue: 'Hands clasped on your back. Kick both heels in three times, then stretch long and lift your chest.', lib: 'pilDoubleKick' },
  pNeckPull: { name: 'Neck pull', cue: 'Hands light behind your head, never pulling. Roll up, hinge back flat, roll down slowly.', lib: 'pilNeckPull' },
  pBridge: { name: 'Shoulder bridge', cue: 'Peel your spine up into a bridge, lower it one bone at a time.', lib: 'pilShoulderBridge' },
  pSpineTwist: { name: 'Spine twist', cue: 'Sit tall, arms out. Breathe out to twist from the waist, hips still.', lib: 'pilSpineTwist' },
  pSideKick: { name: 'Side kick', cue: 'On your side in a straight line. Top leg forward twice, back once. Body still.', lib: 'pilSideKick', sides: true },
  pTeaser: { name: 'Teaser', cue: 'Roll up into a V on your sit bones, arms reaching. Roll down with control. Bend your knees to make it easier.', lib: 'pilTeaser' },
  pSwimming: { name: 'Swimming', cue: 'Face down, lift arms, chest and legs. Flutter opposite arm and leg, light and quick.', lib: 'pilSwimming' },
  pLegPullFront: { name: 'Leg pull front', cue: 'Straight plank. Lift one leg at a time, hips level.', lib: 'pilLegPullFront' },
  pLegPullBack: { name: 'Leg pull back', cue: 'Reverse plank, one straight line. Kick one leg up, hips high.', lib: 'pilLegPullBack' },
  pSideBend: { name: 'Side bend', cue: 'From a side sit, press up to a side plank and arc your top arm over.', lib: 'pilSideBend', sides: true },
  pSeal: { name: 'The seal', cue: 'Hold your ankles, clap your feet three times, roll back and up to balance.', lib: 'pilSeal' },
  pPushUp: { name: 'Pilates push-up', cue: 'Roll down, walk out to a plank, three slow push-ups with elbows close, walk back and roll up.', lib: 'pilPushUp' },
  pChestLift: { name: 'Chest lift', cue: 'Knees bent, hands behind your head. Breathe out to curl up, lower back stays down.', lib: 'pilChestLift' },
  pCrissCross: { name: 'Criss-cross', cue: 'Ribs turn towards the opposite knee as the other leg reaches long. Turn from the waist.', lib: 'pilCrissCross' },
});

/** Pilates at home: mat only, no equipment. QK talks you through each move. */
export const PILATES = [
  R('pilStart12', 'Pilates Start', 'New to Pilates: the basics, slowly, in about twelve minutes.', [['pHundred', 60], ['pRollUp', 60], ['pLegCircle', 40], ['pRolling', 45], ['pOneLeg', 60], ['pSpineStretch', 60], ['pBridge', 60], ['pSwimming', 45], ['pChestLift', 45], ['pSeal', 45], ['childPose', 60]], { kind: 'pilates', level: 'Beginner', equipment: 'mat' }),
  R('pilCore20', 'Pilates Core', 'Twenty minutes for a strong middle: abs, waist and lower back.', [['pHundred', 100], ['pRollUp', 90], ['pOneLeg', 80], ['pDoubleLeg', 80], ['pCrissCross', 80], ['pChestLift', 70], ['pTeaser', 80], ['pLegPullFront', 70], ['pSideKick', 60], ['pSwimming', 80], ['pSpineTwist', 80], ['pBridge', 90], ['pSeal', 60], ['childPose', 80]], { kind: 'pilates', level: 'All levels', equipment: 'mat' }),
  R('pilPosture15', 'Pilates for Posture', 'For desk backs: open the chest, wake up the upper back, lengthen the spine.', [['pSpineStretch', 80], ['pSaw', 80], ['pSwan', 75], ['pOneLegKick', 75], ['pDoubleKick', 75], ['pSwimming', 75], ['pBridge', 90], ['pSpineTwist', 80], ['pSideBend', 50], ['catCow', 75], ['childPose', 75]], { kind: 'pilates', level: 'All levels', equipment: 'mat' }),
  R('pilClassic30', 'Classical Mat', 'The classical mat order, thirty minutes, for when the basics feel easy.', [['pHundred', 100], ['pRollUp', 75], ['pLegCircle', 45], ['pRolling', 45], ['pOneLeg', 60], ['pDoubleLeg', 60], ['pSpineStretch', 60], ['pSaw', 60], ['pSwan', 60], ['pOneLegKick', 60], ['pDoubleKick', 60], ['pNeckPull', 75], ['pBridge', 75], ['pSpineTwist', 60], ['pSideKick', 50], ['pTeaser', 75], ['pSwimming', 60], ['pLegPullFront', 60], ['pLegPullBack', 60], ['pSideBend', 45], ['pSeal', 60], ['pPushUp', 90]], { kind: 'pilates', level: 'Intermediate', equipment: 'mat' }),
];

/** Recovery routines for rest days. */
export const ROUTINES = [
  R('restDay15', 'Rest-Day Mobility', 'Fifteen easy minutes to loosen everything up on a rest day.', [['catCow', 60], ['worldsGreatest', 45], ['hipOpeners', 40], ['figure4', 45], ['hipFlexor', 45], ['hamStretch', 60], ['latStretch', 40], ['chestDoor', 40], ['spinalTwist', 45], ['childPose', 60], ['breathe', 60]], { kind: 'recovery' }),
  R('foamRoll10', 'Foam Roll 10', 'Ten minutes on the foam roller for sore legs and a tight back.', [['rollCalves', 60], ['rollQuads', 75], ['rollIT', 45], ['rollGlutes', 45], ['rollUpperBack', 60], ['rollLats', 40], ['breathe', 45]], { kind: 'recovery', equipment: 'foam roller' }),
  R('tightHips', 'Tight Hips', 'Sitting all day? Open the hips back up in eight minutes.', [['hipOpeners', 40], ['hipFlexor', 60], ['figure4', 60], ['butterfly', 60], ['worldsGreatest', 40], ['spinalTwist', 45], ['breathe', 45]], { kind: 'recovery' }),
  R('deskReset', 'Desk Back & Neck', 'For desk days: neck, upper back and shoulders, seven minutes.', [['shoulderRolls', 40], ['neckSide', 30], ['chestDoor', 40], ['crossBody', 35], ['catCow', 60], ['latStretch', 35], ['childPose', 60], ['breathe', 40]], { kind: 'recovery' }),
  R('runnerRecovery', 'Runner\'s Recovery', 'After a run: calves, hamstrings, hips and quads.', [['calfWall', 45], ['runnerStretch', 45], ['quadStretch', 40], ['hipFlexor', 45], ['figure4', 45], ['kneesToChest', 45], ['breathe', 45]], { kind: 'recovery' }),
  R('bedtime', 'Bedtime Stretch', 'Slow, quiet stretches to switch off before sleep.', [['childPose', 60], ['kneesToChest', 60], ['spinalTwist', 50], ['figure4', 45], ['butterfly', 60], ['breathe', 90]], { kind: 'recovery', calm: true }),
  ...PILATES,
];

const LOWER = ['Quads', 'Hamstrings', 'Glutes', 'Calves'];
const UPPER = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms'];

/** Muscles worked by a list of library ids, most-worked first. */
export function musclesOf(ids, lib) {
  const n = {}; for (const id of ids) (lib[id]?.muscles || []).forEach((m, i) => { n[m] = (n[m] || 0) + (i === 0 ? 2 : 1); });
  return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([m]) => m);
}

/** What kind of session: 'run', 'lower', 'upper' or 'full'. */
export function sessionType(ids, lib) {
  if (ids.length && ids.every(id => ['run', 'hyrox', 'cardio'].includes(lib[id]?.kind))) return 'run';
  // By each exercise's main muscle, so a deadlift's lower back doesn't make leg day look like upper body.
  const m = ids.map(id => lib[id]?.muscles?.[0]).filter(Boolean), lo = m.filter(x => LOWER.includes(x)).length, up = m.filter(x => UPPER.includes(x)).length;
  return lo && !up ? 'lower' : up && !lo ? 'upper' : 'full';
}

const DRILLS = {
  lower: [['ankleCircles', 20], ['legSwings', 25], ['hipOpeners', 25], ['worldsGreatest', 30], ['airSquats', 40], ['bridgesD', 30], ['lungeTwist', 40]],
  upper: [['armCirclesD', 30], ['shoulderRolls', 30], ['pullAparts', 40], ['catCow', 40], ['torsoTwist', 30], ['walkouts', 40], ['pushUpPlus', 30]],
  full: [['armCirclesD', 30], ['legSwings', 20], ['hipOpeners', 20], ['worldsGreatest', 30], ['walkouts', 40], ['airSquats', 30], ['pullAparts', 30]],
  run: [['ankleCircles', 20], ['legSwings', 25], ['hipOpeners', 20], ['lungeTwist', 40], ['skips', 40], ['airSquats', 30]],
};

/** Pre-workout drills for today's exercises (about 5 minutes). */
export function warmupFor(ids, lib) {
  const t = sessionType(ids, lib);
  const label = { lower: 'Leg-day', upper: 'Upper-body', full: 'Full-body', run: 'Run' }[t];
  return R('drills-' + t, `${label} warm-up drills`, 'Dynamic moves to get you ready. QK keeps the static stretching for after.', DRILLS[t], { kind: 'drills', for: t });
}

/** Post-workout stretch for the muscles trained (about 6–8 minutes). */
export function stretchFor(ids, lib, { hold = 40, max = 7 } = {}) {
  const want = musclesOf(ids, lib), picked = [], covered = new Set();
  for (const m of want) {
    if (picked.length >= max) break;
    if (covered.has(m)) continue;
    const s = Object.entries(MOVES).find(([k, mv]) => mv.muscles?.includes(m) && !picked.some(p => p[0] === k));
    if (s) { picked.push([s[0], hold]); s[1].muscles.forEach(x => covered.add(x)); }
  }
  if (!picked.length) picked.push(['hamStretch', hold], ['chestDoor', hold], ['figure4', hold]);
  picked.push(['childPose', 45], ['breathe', 45]);
  return R('stretch-' + want.slice(0, 3).join('-').toLowerCase(), 'Cool-down stretch', `Stretches for what you trained: ${want.slice(0, 3).join(', ').toLowerCase() || 'full body'}.`, picked, { kind: 'stretch' });
}
