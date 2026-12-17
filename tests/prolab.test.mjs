// Pro view maths (js/prolab.js). Run: node tests/prolab.test.mjs
import { handSpeed, kneeDiff, jointAngles, project, relSpeed } from '../js/prolab.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const P = (x, y, v = 1) => ({ x, y, v });
const body = () => Array.from({ length: 33 }, () => P(0, 0));
// Hands move 0.1 m in 0.1 s → 1 m/s.
const a = body(), b = body(); b[15] = { x: 0.1, y: 0, z: 0 }; b[16] = { x: 0, y: -0.1, z: 0 };
check('bar speed: 0.1 m in 0.1 s = 1.0 m/s', Math.abs(handSpeed(a, b, 0.1) - 1) < 1e-9, handSpeed(a, b, 0.1));
check('bar speed: no time passed → no number', handSpeed(a, b, 0) === null);
check('live readout: hand speed shown as % of best, never m/s', relSpeed(0.5, 1) === '50% of best' && relSpeed(1.2, 1) === '100% of best' && relSpeed(null, 1) === '–' && relSpeed(0.5, 0) === '–');
// A standing leg (straight) and a bent leg (90°): difference 90°.
const px = body();
px[23] = P(100, 100); px[25] = P(100, 200); px[27] = P(100, 300);   // left: straight
px[24] = P(200, 100); px[26] = P(200, 200); px[28] = P(300, 200);   // right: 90°
check('knee L/R difference: straight vs 90° = 90°', Math.round(kneeDiff(px)) === 90, kneeDiff(px));
px[28].v = 0.1; check('knee L/R: a hidden ankle gives no number (not a guess)', kneeDiff(px) === null);
// A side-on squat: hip 90°, knee 90°.
const sq = body(); for (const i of [11, 23, 25, 27, 13, 15]) sq[i] = P(0, 0, 1); for (const i of [12, 24, 26, 28, 14, 16]) sq[i] = P(0, 0, 0.1);
sq[11] = P(100, 0); sq[23] = P(100, 100); sq[25] = P(200, 100); sq[27] = P(200, 200); sq[13] = P(150, 50); sq[15] = P(200, 50);
const ang = Object.fromEntries(jointAngles(sq).map(j => [j.label, j.value]));
check('joint arcs: knee 90°, hip 90°, trunk 0° (upright)', ang.Knee === 90 && ang.Hip === 90 && ang.Trunk === 0, JSON.stringify(ang));
check('3D view: a quarter turn moves a point from the side to the front', (() => { const p = project({ x: 1, y: 0, z: 0 }, Math.PI / 2, 0, 0, 100); return Math.abs(p.x) < 1e-9 && Math.abs(p.z - 1) < 1e-9; })());
console.log(fails ? `${fails} FAILED` : 'prolab: all pass'); if (fails) process.exit(1);
