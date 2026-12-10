// Apple 3D pose maths (js/body3d.js) on synthetic 3D skeletons with known angles: a squatting athlete "seen" by a
// virtual camera (side-on or front-on, tilted down), in Apple's 17 joints, camera-relative metres. Checks the angles
// come back, noise is smoothed, gaps are handled, bones keep their length, limits hold, and confidence behaves.
import { process as run3d, oneEuro, smoothZeroLag, fillGaps, normalise, chooseUp, fixBones, toLandmarks, engineLine, SINGLE_CAMERA_KEYS, APPLE_JOINTS } from '../js/body3d.js';
import { report, measure } from '../js/lab3d.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const rad = d => (d * Math.PI) / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => a.map(v => v * k), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

/** Truth at time t: knee bend 5→105° (2.5 s per rep), hip bend and trunk lean follow. Body frame: X left, Y up, Z forward. */
function truthAt(t, { valgus = 0, lean = 0.35 } = {}) {
  const k = 5 + 50 * (1 - Math.cos((2 * Math.PI * t) / 2.5)); // 5..105
  const s = 0.4 * k, th = 0.6 * k, tau = lean * k; // shank forward, thigh back, trunk forward
  return { k, s, th, tau, hip: tau + th, valgus };
}
function bodyAt(t, o = {}) {
  const T = truthAt(t, o), Ls = 0.43, Lt = 0.45, Ltr = 0.5, J = {};
  for (const [side, x] of [['left', 0.11], ['right', -0.11]]) {
    const A = [x, 0.08, 0];
    // Valgus: the knee drifts towards the midline in the frontal plane, more the deeper the squat.
    const v = rad(T.valgus * (T.k / 105)) * (side === 'left' ? -1 : 1);
    const K = add(A, mul([Math.sin(v), Math.cos(rad(T.s)) * Math.cos(v), Math.sin(rad(T.s))], Ls));
    const H = add(K, mul([0, Math.cos(rad(T.th)), -Math.sin(rad(T.th))], Lt));
    J[`${side}Ankle`] = A; J[`${side}Knee`] = K; J[`${side}Hip`] = [x, H[1], H[2]];
  }
  const root = mul(add(J.leftHip, J.rightHip), 0.5), up = [0, Math.cos(rad(T.tau)), Math.sin(rad(T.tau))];
  J.root = root; J.centerShoulder = add(root, mul(up, Ltr)); J.spine = add(root, mul(up, Ltr / 2));
  J.centerHead = add(J.centerShoulder, mul(up, 0.2)); J.topHead = add(J.centerHead, mul(up, 0.12));
  for (const [side, x] of [['left', 0.18], ['right', -0.18]]) {
    const S = add(J.centerShoulder, [x, 0, 0]); J[`${side}Shoulder`] = S;
    J[`${side}Elbow`] = add(S, [0, -0.28, 0.05]); J[`${side}Wrist`] = add(J[`${side}Elbow`], [0, -0.05, 0.26]);
  }
  return { J, T };
}
/** A camera: 'side' stands on the athlete's right, 'front' in front; 3.5 m away, lens 1.1 m high, tilted down. */
function camera(where = 'side', tiltDeg = 12) {
  const C = where === 'side' ? [-3.5, 1.1, 0.2] : [0.1, 1.1, 3.5];
  const look0 = where === 'side' ? [1, 0, 0] : [0, 0, -1], tl = rad(tiltDeg);
  const look = [look0[0] * Math.cos(tl), -Math.sin(tl), look0[2] * Math.cos(tl)];
  const right = [-look0[2], 0, look0[0]]; // horizontal, to the camera's right
  const upc = [right[1] * look[2] - right[2] * look[1], right[2] * look[0] - right[0] * look[2], right[0] * look[1] - right[1] * look[0]];
  const zc = mul(look, -1); // camera looks along -z (y up, z back)
  return { C, axes: [right, upc, zc] };
}
const toCam = (p, cam) => { const d = sub(p, cam.C); return cam.axes.map(a => dot(d, a)); };
/** The plugin's result for a clip. opts: noise (m), drop (fn(i, joint) → missing), flip (y-down camera), gravity. */
function clip({ where = 'side', tilt = 12, secs = 5, fps = 30, noise = 0, drop = null, flip = false, gravity = true, valgus = 0, depthFrames = null, glitch = null } = {}) {
  const cam = camera(where, tilt), frames = [], truth = [];
  for (let i = 0; i < secs * fps; i++) {
    const t = i / fps, { J, T } = bodyAt(t, { valgus }), j = {};
    T.hipM = measure(toLandmarks(J)).hipR; // hip bend by the app's own definition (shoulder centre – hip – knee)
    for (const n of APPLE_JOINTS) {
      if (drop && drop(i, n)) continue;
      let p = toCam(J[n], cam);
      if (noise) p = p.map(v => v + noise * gauss());
      if (glitch && glitch(i, n)) p = p.map(v => v * 1.25);
      j[n] = flip ? [p[0], -p[1], -p[2]] : p;
    }
    frames.push({ t: 10 + t, c: 0.9, j }); truth.push(T);
  }
  const g = toCam(add(cam.C, [0, -1, 0]), cam); // gravity (down) in camera axes
  return { raw: { frames, gravity: gravity ? g : null, depthFrames: depthFrames ?? frames.length, lidar: true, heightMeasured: true, tiltDeg: tilt }, truth };
}
const mae = (a, b) => { const d = a.map((v, i) => Math.abs(v - b[i])).filter(Number.isFinite); return d.reduce((x, y) => x + y, 0) / d.length; };
const series = (out, k) => out.series.map(m => m[k]);

// 1. Clean side-on clip, camera tilted 12° down: angles recovered, gravity used, tilt removed.
{
  const { raw, truth } = clip();
  const out = run3d(raw);
  check('clean: processed', out.ok, out.reason);
  const ek = mae(series(out, 'kneeL'), truth.map(T => T.k)), eh = mae(series(out, 'hipR'), truth.map(T => T.hipM)), et = mae(series(out, 'trunkLean'), truth.map(T => T.tau));
  check(`clean: knee bend within 1.5° (mean error ${ek.toFixed(2)}°)`, ek < 1.5);
  check(`clean: hip bend within 1.5° (${eh.toFixed(2)}°)`, eh < 1.5);
  check(`clean: trunk lean within 1.5° with a tilted camera (${et.toFixed(2)}°)`, et < 1.5);
  check('clean: up came from the gravity sensor', out.info.gravityKnown && out.info.up === 'gravity', out.info.up);
  check(`clean: side-on view found (${out.info.viewDeg}°)`, out.info.viewDeg > 75);
  check('clean: knee bend has higher confidence side-on', out.angles.kneeL.level === 'higher', JSON.stringify(out.angles.kneeL));
  check('clean: front-view knee angle is an estimate, lower confidence', out.angles.valgusL.estimate && out.angles.valgusL.level === 'lower' && out.angles.valgusL.confidence <= 0.45);
  check('clean: rotations are not reported', out.series.every(m => Number.isNaN(m.separation) && Number.isNaN(m.pelvisRot)));
  check('clean: every app landmark slot is filled for the main joints', out.frames[0].P.length === 33 && out.frames[0].P[25].v === 1 && out.frames[0].P[11].v === 1);
  check('clean: frame rate kept', out.info.hz === 30 && out.frames[0].t === 0);
  check('engine line names Apple 3D pose and no accuracy claim', /Apple 3D pose/.test(engineLine(out)) && /LiDAR/.test(engineLine(out)) && !/accura|validat/i.test(engineLine(out)));
  // Works with the 3D Lab report.
  const rep = report(out.rec, { preset: 'squat', series: out.series, keys: SINGLE_CAMERA_KEYS });
  check('lab report: deepest point near 105° knee bend', rep.key?.label === 'Deepest point' && Math.abs(rep.rows.find(r => r.key === 'kneeL').at - 105) < 3, JSON.stringify(rep.rows.find(r => r.key === 'kneeL')));
  check('lab report: no rotation rows from one camera', !rep.rows.some(r => /separation|Rot|sideBend/.test(r.key)));
  check('lab report: straight knees not flagged', !rep.flags.some(f => /Knees moving in/.test(f)), JSON.stringify(rep.flags));
  const bow = report(out.rec, { preset: 'bowling', series: out.series, keys: SINGLE_CAMERA_KEYS });
  check('lab report, bowling, one camera: no counter-rotation or side-bend claim', !bow.flags.some(f => /counter-rotation|side-bend/i.test(f)));
}

// 2. Noise: 1.5 cm jitter on every joint. Smoothing beats the raw angles.
{
  const { raw, truth } = clip({ noise: 0.015 });
  const out = run3d(raw), k = truth.map(T => T.k);
  const rawOnly = normalise(raw); // raw knee bend straight from the noisy joints
  const rawK = rawOnly.map(f => { const P = toLandmarks(f.J); const u = sub([P[23].x, P[23].y, P[23].z], [P[25].x, P[25].y, P[25].z]), w = sub([P[27].x, P[27].y, P[27].z], [P[25].x, P[25].y, P[25].z]); return 180 - (Math.acos(dot(u, w) / Math.hypot(...u) / Math.hypot(...w)) * 180) / Math.PI; });
  const eRaw = mae(rawK, k), eOut = mae(series(out, 'kneeL'), k);
  check(`noise: smoothed knee error ${eOut.toFixed(2)}° < raw ${eRaw.toFixed(2)}°, and under 3°`, eOut < eRaw && eOut < 3);
  check(`noise: trunk lean within 3° (${mae(series(out, 'trunkLean'), truth.map(T => T.tau)).toFixed(2)}°)`, mae(series(out, 'trunkLean'), truth.map(T => T.tau)) < 3);
  const shin = out.frames.map(f => Math.hypot(f.P[27].x - f.P[25].x, f.P[27].y - f.P[25].y, f.P[27].z - f.P[25].z));
  const sd = Math.sqrt(shin.reduce((a, b) => a + (b - shin[0]) ** 2, 0) / shin.length);
  check(`bones: shin length fixed for the clip (spread ${(sd * 1000).toFixed(2)} mm, length ${(shin[0] * 100).toFixed(1)} cm)`, sd < 1e-6 && Math.abs(shin[0] - 0.43) < 0.01);
  const clean = run3d(clip().raw);
  check('noise: confidence lower than the clean clip', out.angles.kneeL.confidence <= clean.angles.kneeL.confidence);
}

// 3. Missing joints: short gaps are filled; a long gap leaves those frames empty and lowers confidence.
{
  const short = clip({ drop: (i, n) => n === 'leftKnee' && i % 10 >= 4 && i % 10 < 7 });
  const o1 = run3d(short.raw);
  check(`short gaps filled: knee error ${mae(series(o1, 'kneeL'), short.truth.map(T => T.k)).toFixed(2)}°, no empty frames`, series(o1, 'kneeL').every(Number.isFinite) && mae(series(o1, 'kneeL'), short.truth.map(T => T.k)) < 2);
  const long = clip({ drop: (i, n) => n === 'rightKnee' && i >= 40 && i < 80 });
  const o2 = run3d(long.raw), r = series(o2, 'kneeR');
  check('long gap: no angle invented there', r.slice(40, 80).every(Number.isNaN) && Number.isFinite(r[10]));
  check('long gap: right knee confidence lower than left', o2.angles.kneeR.confidence < o2.angles.kneeL.confidence, `${o2.angles.kneeR.confidence} vs ${o2.angles.kneeL.confidence}`);
  const fg = fillGaps(normalise(long.raw));
  check('gap fill reports what was really seen', Math.abs(fg.present.rightKnee - 110 / 150) < 1e-9);
  const none = clip({ drop: (i, n) => /Ankle/.test(n) });
  check('no ankles at all: refuses with a plain message', run3d(none.raw).ok === false && /whole body/.test(run3d(none.raw).reason));
}

// 4. Joint limits: a run of impossible knee readings is clamped and counted against confidence.
{
  const { raw } = clip();
  // Fold the left ankle back past the thigh for 20 frames (knee bend ≈ 175°).
  for (let i = 60; i < 80; i++) { const f = raw.frames[i], K = f.j.leftKnee, H = f.j.leftHip; f.j.leftAnkle = add(K, mul(sub(H, K), 0.95)).map((v, a) => v + (a === 0 ? 0.01 : 0)); }
  const out = run3d(raw, { smooth: { minCutoff: 50, beta: 0 } }); // hardly smoothed, so the fold survives
  const k = series(out, 'kneeL');
  check(`limits: knee bend never above 165° (max ${Math.max(...k.filter(Number.isFinite)).toFixed(1)}°)`, Math.max(...k.filter(Number.isFinite)) <= 165 + 1e-9);
  check(`limits: clamped frames counted (${out.angles.kneeL.clamped}) and confidence lowered`, out.angles.kneeL.clamped > 0 && out.angles.kneeL.confidence < out.angles.kneeR.confidence);
}

// 5. The front-view knee angle: seen front-on it shows up, still labelled an estimate.
{
  const v = clip({ where: 'front', valgus: 12 }), o = run3d(v.raw);
  const at = o.series.reduce((b, m, i) => (m.hipHeight < o.series[b].hipHeight ? i : b), 0);
  check(`valgus: knees moving in seen at the bottom (${o.series[at].valgusL.toFixed(1)}° / ${o.series[at].valgusR.toFixed(1)}°)`, o.series[at].valgusL > 6 && o.series[at].valgusR > 6);
  check('valgus: still an estimate, lower confidence', o.angles.valgusL.estimate && o.angles.valgusL.level === 'lower');
  check(`front-on view found (${o.info.viewDeg}°)`, o.info.viewDeg < 15);
  const side = run3d(clip().raw);
  check('knee bend: side-on gets more confidence than front-on', side.angles.kneeL.confidence > o.angles.kneeL.confidence, `${side.angles.kneeL.confidence} vs ${o.angles.kneeL.confidence}`);
  check('front-view angle: front-on gets more confidence than side-on (still capped)', o.angles.valgusL.confidence >= side.angles.valgusL.confidence);
  const rep = report(o.rec, { preset: 'squat', series: o.series, keys: SINGLE_CAMERA_KEYS });
  check('valgus flag says it is a rough one-camera estimate', rep.flags.some(f => /Knees moving in/.test(f) && /rough estimate/.test(f)), JSON.stringify(rep.flags));
}

// 6. Which way is up: a camera using the other convention, and no gravity reading at all.
{
  const f = clip({ flip: true }), of = run3d(f.raw);
  check(`flipped camera axes: gravity still used (${of.info.up}), trunk lean within 1.5°`, of.info.up === 'gravity-flipped' && mae(series(of, 'trunkLean'), f.truth.map(T => T.tau)) < 1.5, of.info.up);
  const ng = clip({ gravity: false, tilt: 0 }), on = run3d(ng.raw);
  check(`no gravity: up from the standing body, trunk lean within 2° (${mae(series(on, 'trunkLean'), ng.truth.map(T => T.tau)).toFixed(2)}°)`, on.info.up === 'body' && mae(series(on, 'trunkLean'), ng.truth.map(T => T.tau)) < 2);
  check('no gravity: trunk lean confidence lower', on.angles.trunkLean.confidence < run3d(clip({ tilt: 0 }).raw).angles.trunkLean.confidence);
  check('no gravity: the engine line says so', /standing tall/.test(engineLine(on)));
  check('chooseUp: no gravity, no standing frames → the camera axis', chooseUp(null, null).source === 'camera');
  const nd = run3d(clip({ depthFrames: 0 }).raw);
  check('no depth: lower confidence, engine line says without depth', nd.angles.kneeL.confidence < run3d(clip().raw).angles.kneeL.confidence && /without depth/.test(engineLine(nd)));
}

// 7. Bone glitches (a joint jumping 25% away) count against confidence.
{
  const g = clip({ glitch: (i, n) => n === 'leftKnee' && i % 15 === 0 }), o = run3d(g.raw);
  check(`glitches: left knee confidence below right (${o.angles.kneeL.confidence} vs ${o.angles.kneeR.confidence})`, o.angles.kneeL.confidence < o.angles.kneeR.confidence);
  const fb = fixBones(normalise(g.raw));
  check('glitches: counted per joint', fb.glitches.leftKnee >= 9 && fb.glitches.rightKnee === 0, JSON.stringify(fb.glitches));
}

// 8. One-Euro filter.
{
  const ts = Array.from({ length: 200 }, (_, i) => i / 60), flat = ts.map(() => 1 + 0.01 * gauss());
  const sm = smoothZeroLag(flat, ts), m = sm.reduce((a, b) => a + b, 0) / sm.length;
  const sdIn = Math.sqrt(flat.reduce((a, b) => a + (b - 1) ** 2, 0) / flat.length), sdOut = Math.sqrt(sm.reduce((a, b) => a + (b - 1) ** 2, 0) / sm.length);
  check(`one-euro: steady signal not biased (mean ${m.toFixed(4)}) and quieter (${sdOut.toFixed(4)} < ${sdIn.toFixed(4)})`, Math.abs(m - 1) < 0.005 && sdOut < sdIn / 2);
  const step = ts.map(t => (t < 1.5 ? 0 : 1)), fw = oneEuro(step, ts), zl = smoothZeroLag(step, ts);
  const cross = a => ts[a.findIndex(v => v >= 0.5)];
  check(`one-euro: forward pass lags a step, zero-lag pass doesn't (${cross(fw).toFixed(3)} s vs ${cross(zl).toFixed(3)} s)`, cross(fw) > 1.5 && Math.abs(cross(zl) - 1.5) <= 1 / 60 + 1e-9);
  check('one-euro: settles on the new value', Math.abs(fw[fw.length - 1] - 1) < 0.01);
}

// 9. Bad input.
check('empty input: not ok', run3d({ frames: [] }).ok === false && run3d(null).ok === false);
check('garbage joints ignored', normalise({ frames: [{ t: 0, j: { leftKnee: [NaN, 1, 2], rightKnee: 'x' } }] })[0].J.leftKnee === null);

console.log(fail ? `\nApple 3D pose maths: ${fail} failed` : '\nApple 3D pose maths: all passed');
process.exitCode = fail ? 1 : 0;
