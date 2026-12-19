// The phone-on-limb vs mocap comparison tool (tools/eval-limb-mocap.mjs) on a made-up trial with known angles, so the
// numbers in docs/rehab-sensor-vs-mocap-2026-12-11.md come from a tool that is itself checked. Run: node tests/limb-mocap-eval.test.mjs
import { agreement, shinTiltMocap, steadyWindows, threeTries, evaluate } from '../tools/eval-limb-mocap.mjs';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const g = 9.81, rad = d => d * Math.PI / 180;

// A sensor flat on the front of a segment that leans `deg` forward from vertical (top of the sensor pointing down the
// leg, as the app's steps ask): gravity turns about the sensor's x axis.
const grav = deg => [0, g * Math.cos(rad(deg)), g * Math.sin(rad(deg))];
// Thigh leans forward `th`°, shin leans back `sh`°: knee bend th + sh. Mocap: knee and ankle markers to match.
function trial({ subject = 'user01', cond = 'quiet_sit', th = 80, sh = 5, secs = 8, moKnee = 85, noise = 0 } = {}) {
  const t_acc = [], acc = {}, t_mo = [], angles = [], K = [], A = [];
  for (const k of [1, 2, 3, 4]) { acc['RF' + k] = []; acc['TA' + k] = []; }
  for (let i = 0; i < secs * 100; i++) {
    t_acc.push(i / 100);
    const j = () => (noise ? (Math.sin(i * 1.7) * noise) : 0);
    for (const k of [1, 2, 3, 4]) { acc['RF' + k].push(grav(-th + j())); acc['TA' + k].push(grav(sh + j())); } // signs: a bend comes out positive in the app's convention
  }
  for (let i = 0; i < secs * 90; i++) {
    t_mo.push(i / 90); angles.push([0, moKnee, 90, 90]);
    K.push([400 * Math.sin(rad(sh)), 0, 450]); A.push([0, 0, 450 - 400 * Math.cos(rad(sh))]);
  }
  return { subject, cond, rep: 'A1', t_acc, acc, t_mo, angles, markers: { 'L.Knee': K, 'L.Ankle': A } };
}

// agreement: bias, MAE and limits
const ag = agreement([1, -1, 3, -3]);
check('agreement gives bias 0, MAE 2 and symmetric 95% limits', ag.n === 4 && ag.bias === 0 && ag.mae === 2 && Math.abs(ag.lo + ag.hi) < 1e-9, JSON.stringify(ag));
check('agreement of nothing is n 0', agreement([NaN]).n === 0);

// shin lean from markers, mocap Z up
check('shin lean from markers: vertical 0°, 30° lean 30°', Math.abs(shinTiltMocap([0, 0, 400], [0, 0, 0])) < 1e-9 && Math.abs(shinTiltMocap([200, 0, 346.41], [0, 0, 0]) - 30) < 0.01);
check('a missing marker gives no shin lean, not a wrong one', Number.isNaN(shinTiltMocap([null, 0, 400], [0, 0, 0])));

// steady windows run through the app's own steadyReading and signedKneeBend
const ws = steadyWindows(trial(), 1);
check('a still sitting trial gives a steady window every second after the first', ws.length >= 6, String(ws.length));
check('the sensor knee bend is thigh lean + shin lean (85°)', ws.every(w => Math.abs(Math.abs(w.kneeRaw) - 85) < 0.01), String(ws[0]?.kneeRaw));
check('shin lean matches the markers', ws.every(w => Math.abs(w.tilt - 5) < 0.01 && Math.abs(w.tiltMo - 5) < 0.1));
check('a shaking limb gives no steady window', steadyWindows(trial({ noise: 8 }), 1).length === 0);
check('three tries are picked across the steady windows', threeTries(ws).length === 3 && threeTries(ws.slice(0, 2)).length === 2);

// end to end: the app's result agrees with mocap when they really agree, and the error shows when they don't
const res = evaluate([trial(), trial({ subject: 'user02', moKnee: 75 }), trial({ subject: 'user01', cond: 'quiet_stand', th: 2, sh: 2, moKnee: 4 }), trial({ subject: 'user02', cond: 'quiet_stand', th: 2, sh: 2, moKnee: 4 })]);
const sit = res.pairs[1].quiet_sit.knee;
check('sitting: app reads 85° for both; mocap 85° and 75° → bias +5°, MAE 5°', sit.n === 2 && Math.abs(sit.bias - 5) < 0.01 && Math.abs(sit.mae - 5) < 0.01, JSON.stringify(sit));
check('standing is scored as the knee-straightening test', res.pairs[1].quiet_stand.kneeTest === 'kneeExtension' && res.pairs[1].quiet_sit.kneeTest === 'kneeFlexion');
check('standing: 4° bent both ways, no "past straight"', Math.abs(res.pairs[1].quiet_stand.knee.bias) < 0.01 && res.pairs[1].quiet_stand.pastStraightShare === 0, JSON.stringify(res.pairs[1].quiet_stand.knee));
check('pooled numbers cover all four sensor pairs', res.pooled.quiet_sit.knee.n === 8);

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
