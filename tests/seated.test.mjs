// QK's phone, 2026-11-30: sitting on a chair, raising the arms and straightening up was counted as a power clean.
// Real body points (33 landmarks, like the camera gives) go through the same metrics and counter the app uses.
// Run: node tests/seated.test.mjs
import { RepEngine, notStanding } from '../js/exercises.js';
import { exFor } from '../js/library.js';
import { proportions } from '../js/lockon.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const L = { ear: 7, sh: 11, el: 13, wr: 15, hip: 23, kn: 25, an: 27, he: 29, ft: 31 };
// Side view facing right: both sides at the same spot (the far side hidden behind the near one).
function pose(k, v = 0.9) {
  const px = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.2 }));
  for (const [name, i] of Object.entries(L)) for (const j of [i, i + 1]) px[j] = { x: k[name][0], y: k[name][1], v: k.v?.[name] ?? v };
  px[0] = { x: k.ear[0] + 15, y: k.ear[1], v };
  return px;
}
const mix = (a, b, f) => Object.fromEntries(Object.keys(a).filter(n => n !== 'v').map(n => [n, [a[n][0] + (b[n][0] - a[n][0]) * f, a[n][1] + (b[n][1] - a[n][1]) * f]]));
const STAND = { ear: [305, 250], sh: [300, 300], el: [300, 410], wr: [300, 520], hip: [300, 520], kn: [300, 720], an: [300, 900], he: [285, 915], ft: [345, 915] };
const FLOOR = { ear: [380, 520], sh: [360, 560], el: [352, 665], wr: [345, 770], hip: [250, 700], kn: [330, 760], an: [300, 900], he: [285, 915], ft: [345, 915] };
const CATCH = { ear: [320, 350], sh: [310, 390], el: [380, 400], wr: [330, 380], hip: [270, 600], kn: [340, 700], an: [300, 900], he: [285, 915], ft: [345, 915] };
// Seated side-on, then arms up and leaning back while the tracker guesses the hidden legs as straight down.
const SIT = { ear: [295, 330], sh: [290, 380], el: [295, 490], wr: [300, 600], hip: [300, 600], kn: [480, 610], an: [480, 800], he: [465, 815], ft: [525, 815] };
const ARMS_UP = { ear: [270, 340], sh: [265, 390], el: [250, 290], wr: [240, 190], hip: [300, 600], kn: [302, 800], an: [304, 980], he: [290, 995], ft: [350, 995] };
function run(ex, keys, { standRef } = {}) {
  const eng = new RepEngine(ex, 'side'); if (standRef) eng.standRef = standRef;
  let t = 0; const ev = [];
  for (const [a, b, n] of keys) for (let i = 0; i < n; i++) ev.push(...eng.update(ex.metrics(pose(mix(a, b, i / (n - 1 || 1))), 'side'), t += 33));
  return { reps: eng.reps, standing: ev.some(e => e.type === 'posture' && e.need === 'standing') };
}
const pc = exFor('yPowerClean'), ref = proportions(pose(STAND)).standH;
check('mapped standing height is about 1.6 torso lengths', ref > 1.5 && ref < 1.8, ref);
// A real power clean: stand, set up at the floor, pull to full extension, catch, stand. x3.
const lift = [[FLOOR, FLOOR, 10], [FLOOR, STAND, 12], [STAND, CATCH, 6], [CATCH, STAND, 20], [STAND, STAND, 60], [STAND, FLOOR, 25]];
const real = run(pc, [[STAND, STAND, 20], [STAND, FLOOR, 25], ...lift, ...lift, ...lift], { standRef: ref });
check('real power cleans from the floor: 3 lifts = 3 reps', real.reps === 3, JSON.stringify(real));
// Seated, the arms go up and come down 3 times; the tracker guesses straight legs while the arms are up.
const seat = [[SIT, SIT, 30], ...[0, 1, 2].flatMap(() => [[SIT, ARMS_UP, 20], [ARMS_UP, ARMS_UP, 20], [ARMS_UP, SIT, 20], [SIT, SIT, 30]])];
const sat = run(pc, seat, { standRef: ref });
check('seated, arms raised and back straightened 3 times: 0 reps', sat.reps === 0, JSON.stringify(sat));
const satNoMap = run(pc, seat);
check('same, before any body map: 0 reps', satNoMap.reps === 0, JSON.stringify(satNoMap));
// Sitting upright, arms raised, then standing up from the chair (hips rise for real): not a clean either.
const STOOD = { ...STAND, el: [300, 300], wr: [300, 190] };
const SIT_ARMS = { ...SIT, el: [295, 290], wr: [300, 190] };
const up = run(pc, [[SIT, SIT, 30], [SIT, SIT_ARMS, 15], [SIT_ARMS, STOOD, 25], [STOOD, STOOD, 40]], { standRef: ref });
check('seated, arms up, then standing up from the chair: 0 reps', up.reps === 0, JSON.stringify(up));
// Facing the camera on a chair the thigh points at the lens: knee only a little below the hip, ankles a shin below.
const T = 230, m = (kneeDrop, ankle) => ({ thighDrop: kneeDrop / T, standH: ankle / T });
check('front view, seated (knee looks low, hips a shin above the ankles): not standing', notStanding(m(120, 250), pc, ref));
check('front view, standing: standing', !notStanding(m(190, 390), pc, ref));
check('legs blurred at the top: counted, not judged (the hip-rise check still guards cleans)', !notStanding({ thighDrop: null, standH: null }, pc, ref));
console.log(fails ? `${fails} FAILED` : 'seated: all pass'); if (fails) process.exit(1);
