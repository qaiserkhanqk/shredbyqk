// Body proportions for the 3D skeleton (display only): a long femur draws a longer thigh and a more forward squat.
import { readFileSync } from 'node:fs';
import { parseGLB, solvePose, measureProportions, PROPORTION_LIMITS } from '../js/skeleton3d.js';
import { sampleSquat3d } from '../js/move-preview.js';

let n = 0, fails = 0;
const check = (name, ok, extra = '') => { n++; if (!ok) { fails++; console.log('FAIL', name, extra); } };
const manifest = JSON.parse(readFileSync(new URL('../models/skeleton/manifest.json', import.meta.url)));
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const J = manifest.joints, modelThigh = len(J.hipL, J.kneeL), modelShin = len(J.kneeL, J.ankleL);

const avg = sampleSquat3d({ thigh: 0.43, shin: 0.42 }), long = sampleSquat3d({ thigh: 0.50, shin: 0.40 }), short = sampleSquat3d({ thigh: 0.38, shin: 0.44 });
const pa = measureProportions(manifest, avg), pl = measureProportions(manifest, long), ps = measureProportions(manifest, short);
check('proportions measured from enough frames', pa && pl && ps && pl.frames >= PROPORTION_LIMITS.minFrames);
check('long femur → thigh scaled up more than average', pl.scale.thigh > pa.scale.thigh + 0.05, JSON.stringify([pl.scale, pa.scale]));
check('short femur → thigh scaled down', ps.scale.thigh < pa.scale.thigh - 0.04, JSON.stringify(ps.scale));
check('scales stay inside the display clamp', [pa, pl, ps].every(p => Object.values(p.scale).every(v => v >= PROPORTION_LIMITS.min && v <= PROPORTION_LIMITS.max)));
check('note says it is for the picture only', /picture only/.test(pl.note));

// Solved bones: lengths follow the scale exactly; the long-femur squat sits hips further back with more trunk lean.
const deep = 30, sl = solvePose(manifest, long[deep], null, { scale: pl.scale }), sa = solvePose(manifest, avg[deep], null, { scale: pa.scale });
const thighOf = sol => len(solvePose.length ? sol.joints.kneeL : 0, sol.joints.kneeL); // placeholder kept simple below
const hipL = sol => { const p = sol.W.femurL; return p; };
check('drawn thigh length = model × scale', Math.abs(len(hipL(sl), sl.joints.kneeL) - modelThigh * pl.scale.thigh) < 1e-6, `${len(hipL(sl), sl.joints.kneeL)} vs ${modelThigh * pl.scale.thigh}`);
check('drawn shin length = model × scale', Math.abs(len(sl.joints.kneeL, sl.joints.ankleL) - modelShin * pl.scale.shin) < 1e-6);
const trunkLean = sol => { const d = [sol.W.head[0] - sol.W.pelvis[0], sol.W.head[1] - sol.W.pelvis[1], sol.W.head[2] - sol.W.pelvis[2]]; return Math.atan2(Math.hypot(d[0], d[2]), d[1]) * 180 / Math.PI; };
check('long femur squat leans further forward than an average one', trunkLean(sl) > trunkLean(sa) + 5, `${trunkLean(sl).toFixed(1)} vs ${trunkLean(sa).toFixed(1)}`);
check('feet stay on the ground with scaled bones', Math.abs(Math.min(sl.joints.ankleL[1], sl.joints.ankleR[1])) < 0.2);
check('no scale = reference model (unchanged behaviour)', Math.abs(len(solvePose(manifest, avg[deep]).W.femurL, solvePose(manifest, avg[deep]).joints.kneeL) - modelThigh) < 1e-6);
check('too few frames → no proportions (reference model)', measureProportions(manifest, long.slice(0, 5)) === null);
check('2D-only frames → no proportions', measureProportions(manifest, long.map(f => ({ t: f.t, px: f.px }))) === null);
// Measurement isolation: measuring proportions never changes the recorded frames.
const snap = JSON.stringify(long); measureProportions(manifest, long); solvePose(manifest, long[deep], null, { scale: pl.scale });
check('frames are not modified (display stays separate from measurement)', JSON.stringify(long) === snap);
void thighOf; void parseGLB;
if (fails) { console.log(`proportions: ${fails} of ${n} FAILED`); process.exit(1); }
console.log(`proportions: ${n} checks passed`);
