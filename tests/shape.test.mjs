// Not counting a different exercise: curls done on the bench were counted as chest presses (QK's phone, 2026-11-30).
// Each rep must look like the chosen exercise: a press ends with the arm away from the body, a curl with the arm by
// the side. Run: node tests/shape.test.mjs
import { RepEngine } from '../js/exercises.js';
import { exFor } from '../js/library.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
// One movement: the elbow bends and straightens; armOut is where the upper arm points when straight / bent.
const PRESS = { straight: 95, bent: 40 }, CURL = { straight: 15, bent: 25 }, OVERHEAD = { straight: 165, bent: 60 };
function run(libId, mv, { reps = 6, lying = false, jitter = 0 } = {}) {
  const ex = exFor(libId), eng = new RepEngine(ex, ex.view === 'either' ? 'side' : ex.view), ev = []; let t = 0, seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  const curl = ex.patternKey === 'curl';
  // Held still at the start for a moment first (counting starts after a steady start, like on the phone).
  for (let r = -1; r < reps; r++) for (let i = 0; i <= 60; i++) {
    if (r < 0 && i > 20) break;
    const f = r < 0 ? 0 : Math.sin(Math.PI * i / 60); // 0 straight → 1 bent → 0
    const elbow = curl ? 165 - 125 * f : 175 - 95 * f;
    const armOut = mv.straight + (mv.bent - mv.straight) * f + jitter * rnd();
    const m = { elbow, armOut, knee: 90, torsoLean: lying ? 85 : 5, torso: 100, upperArm: 60, shY: 300, hipY: 300, headY: 300, headX: 100, feetUp: false, wristDiff: 0, stack: 0, upperArmSwing: 5 };
    for (const e of eng.update(m, t += 33)) ev.push(e.type === 'posture' ? `posture:${e.need}` : e.type);
  }
  return { reps: eng.reps, said: ev.filter(e => e.startsWith('posture')) };
}
const benchPress = run('benchPress', PRESS, { lying: true });
check('bench press done right: 6 reps', benchPress.reps === 6, JSON.stringify(benchPress));
const curlsOnBench = run('benchPress', CURL, { lying: true });
check('curls done lying on the bench while set for bench press: 0 reps, and it says so once', curlsOnBench.reps === 0 && curlsOnBench.said.filter(x => x === 'posture:shape').length === 1, JSON.stringify(curlsOnBench));
check('curls while set for the seated machine chest press: 0 reps', run('machinePress', CURL).reps === 0);
check('seated machine chest press done right: 6 reps', run('machinePress', PRESS).reps === 6);
const curl = run('curl', CURL);
check('dumbbell curls done right: 6 reps', curl.reps === 6, JSON.stringify(curl));
check('presses while set for curls: 0 reps', run('curl', PRESS).reps === 0);
check('overhead press done right: 6 reps', run('press', OVERHEAD).reps === 6);
check('curls while set for overhead press: 0 reps', run('press', CURL).reps === 0);
check('preacher curl (arm forward on the pad) is still counted', run('preacherCurl', { straight: 60, bent: 60 }).reps === 6);
check('incline curl (arm hangs behind the body) is still counted', run('xInclineDumbbellCurl', { straight: 48, bent: 40 }).reps === 6);
check('incline bench press (arm up from a reclined body) is counted', run('inclinePress', { straight: 130, bent: 70 }, { lying: true }).reps === 6);
check('a shaky camera (±10° on the arm) doesn\'t lose real reps', run('benchPress', PRESS, { lying: true, jitter: 10 }).reps === 6 && run('curl', CURL, { jitter: 10 }).reps === 6);
// Lower body: a squat while set for RDLs (hips AND knees bend) isn't counted; RDLs with soft knees are.
function hinge(libId, kneeBottom) {
  const ex = exFor(libId), eng = new RepEngine(ex, 'side'); let t = 0;
  for (let r = 0; r < 5; r++) for (let i = 0; i <= 60; i++) {
    const f = Math.sin(Math.PI * i / 60);
    eng.update({ hip: 175 - 85 * f, knee: 170 - (170 - kneeBottom) * f, torsoLean: 5 + 60 * f, barOff: 0.1, armOut: 10, neck: 165, elbow: 175 }, t += 33);
  }
  return eng.reps;
}
check('RDL with soft knees (150° at the bottom): 5 reps', hinge('rdl', 150) === 5);
check('squats while set for RDL (knees 80°): 0 reps', hinge('rdl', 80) === 0);
check('deadlift from the floor (knees bend, 95°) is still counted', hinge('deadlift', 95) === 5);
check('clean deadlift from the floor is still counted', hinge('yCleanDeadlift', 95) === 5);
console.log(fails ? `${fails} FAILED` : 'shape: all pass'); if (fails) process.exit(1);
