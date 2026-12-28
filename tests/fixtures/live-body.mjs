// A made-up moving body with known joints, seen by a made-up phone camera (tests only; not a person, not a measurement).
// World: x to the picture's right, y up, z towards the camera, metres, floor at y = 0. body(): joints for a pose;
// film(): the 33 landmarks a pose model would give (pixels, v, px.world hip-centred with y down and z away).
const R = Math.PI / 180;
export const SIZE = { thigh: 0.43, shin: 0.41, upperArm: 0.29, forearm: 0.25, trunk: 0.5, shoulders: 0.34, hips: 0.2 };
const add = (a, b) => a.map((v, i) => v + b[i]), scl = (a, k) => a.map(v => v * k);
/**
 * Angles in degrees. lean: trunk forward; hipL/R thigh forward from straight down; kneeL/R bend; shL/R upper arm forward;
 * abL/R upper arm out to the side; elL/R elbow bend; yaw 0 faces the camera, 90 faces the picture's right.
 * at: [x, hip height or null for feet on the floor, z]. roll: the whole body tipped sideways (90 = lying).
 */
export function body(o = {}) {
  const L = { ...SIZE, ...o.size }, g = k => (o[k] ?? 0) * R;
  const down = (f, out, sx) => [Math.sin(out) * sx, -Math.cos(out) * Math.cos(f), Math.cos(out) * Math.sin(f)]; // local: x body left, z front
  const J = {}, lean = g('lean'), tr = [0, Math.cos(lean), Math.sin(lean)];
  J.hipM = [0, 0, 0]; J.shM = scl(tr, L.trunk); J.nose = add(J.shM, [0, 0.2, 0.09]); J.earL = add(J.shM, [0.075, 0.2, 0]); J.earR = add(J.shM, [-0.075, 0.2, 0]);
  for (const [s, x] of [['L', 1], ['R', -1]]) {
    J['hip' + s] = [x * L.hips / 2, 0, 0]; J['shoulder' + s] = add(J.shM, [x * L.shoulders / 2, 0, 0]);
    const th = g('hip' + s), kn = g('knee' + s);
    J['knee' + s] = add(J['hip' + s], scl(down(th, (o['wide' + s] ?? 2) * R, x), L.thigh));
    J['ankle' + s] = add(J['knee' + s], scl(down(th - kn, 0, x), L.shin));
    J['heel' + s] = add(J['ankle' + s], [0, -0.05, -0.05]); J['toe' + s] = add(J['ankle' + s], [0.05 * x, -0.06, 0.145]);
    const sh = g('sh' + s), ab = (o['ab' + s] ?? 8) * R, el = g('el' + s);
    J['elbow' + s] = add(J['shoulder' + s], scl(down(sh, ab, x), L.upperArm));
    J['wrist' + s] = add(J['elbow' + s], scl(down(sh + el, ab, x), L.forearm));
    const palm = add(J['wrist' + s], scl(down(sh + el, ab, x), 0.075)); J['index' + s] = add(palm, [x * 0.025, 0, 0]); J['pinky' + s] = add(palm, [-x * 0.025, 0, 0]);
  }
  const ro = g('roll'), ya = g('yaw');
  for (const k in J) { let [x, y, z] = J[k]; [x, y] = [x * Math.cos(ro) - y * Math.sin(ro), x * Math.sin(ro) + y * Math.cos(ro)]; J[k] = [x * Math.cos(ya) + z * Math.sin(ya), y, -x * Math.sin(ya) + z * Math.cos(ya)]; }
  const [ax = 0, ay = null, az = 0] = o.at || [], low = Math.min(...['heelL', 'heelR', 'toeL', 'toeR'].map(k => J[k][1]));
  const off = [ax, ay == null ? -low + (o.air || 0) : ay, az];
  for (const k in J) J[k] = add(J[k], off);
  return J;
}
const ID = { nose: 0, earL: 7, earR: 8, shoulderL: 11, shoulderR: 12, elbowL: 13, elbowR: 14, wristL: 15, wristR: 16, pinkyL: 17, pinkyR: 18, indexL: 19, indexR: 20, hipL: 23, hipR: 24, kneeL: 25, kneeR: 26, ankleL: 27, ankleR: 28, heelL: 29, heelR: 30, toeL: 31, toeR: 32 };
export const KEY = Object.fromEntries(Object.entries(ID).map(([k, i]) => [i, k]));
let seed = 7; export const setSeed = s => { seed = s; };
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
/** cam: { w, h, f (focal length in picture heights), dist, high }. noise in pixels, worldNoise in metres. vis: { id: v }. */
export function film(J, { w = 720, h = 1280, f = 1.0, dist = 3.6, high = 0.95, noise = 0, worldNoise = 0, vis = {} } = {}) {
  const px = Array.from({ length: 33 }, () => ({ x: w / 2, y: h / 2, z: 0, v: 0.1 })), world = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0.1 }));
  const hm = scl(add(J.hipL, J.hipR), 0.5);
  for (const [k, i] of Object.entries(ID)) {
    const p = J[k], d = dist - p[2], v = vis[i] ?? 0.97;
    px[i] = { x: w / 2 + f * h * p[0] / d + rnd() * noise, y: h / 2 - f * h * (p[1] - high) / d + rnd() * noise, z: 0, v };
    world[i] = { x: p[0] - hm[0] + rnd() * worldNoise, y: -(p[1] - hm[1]) + rnd() * worldNoise, z: -(p[2] - hm[2]) + rnd() * worldNoise, visibility: v };
  }
  px.world = world; return px;
}
/** Poses by name; k is seconds. */
export const MOVES = {
  squat: (k, o = {}) => { const d = (1 - Math.cos(k * Math.PI)) / 2; return body({ lean: 40 * d, hipL: 95 * d, hipR: 95 * d, kneeL: 115 * d, kneeR: 115 * d, shL: 75 * d, shR: 75 * d, ...o }); },
  splitSquat: (k, o = {}) => { const d = (1 - Math.cos(k * Math.PI)) / 2; return body({ lean: 6, hipL: 25 + 55 * d, kneeL: 25 + 65 * d, hipR: -22 + 10 * d, kneeR: 20 + 75 * d, ...o }); },
  landing: (k, o = {}) => { const T = 0.5, u = k % 1.6, air = u < T ? 1.3 * u * (1 - u / T) * 1.2 : 0, d = u >= T ? Math.exp(-(u - T) * 5) * Math.min(1, (u - T) * 14) : 0; return body({ air, lean: 25 * d, hipL: 60 * d, hipR: 60 * d, kneeL: 80 * d, kneeR: 80 * d, ...o }); },
  raiseR: (k, o = {}) => { const d = (1 - Math.cos(k * Math.PI)) / 2; return body({ abR: 8 + 150 * d, ...o }); },
  run: (k, o = {}) => { const a = k * 2 * Math.PI * 1.45, s = Math.sin(a), c = Math.sin(a + Math.PI); return body({ lean: 10, hipL: 15 + 42 * s, kneeL: 35 + 45 * Math.max(0, Math.cos(a)) + 10, hipR: 15 + 42 * c, kneeR: 35 + 45 * Math.max(0, Math.cos(a + Math.PI)) + 10, shL: 40 * c, shR: 40 * s, elL: 85, elR: 85, yaw: 90, ...o }); },
  curl: (k, o = {}) => { const d = (1 - Math.cos(k * Math.PI)) / 2; return body({ elL: 130 * d, elR: 130 * d, ...o }); },
  sit: (k, o = {}) => body({ hipL: 88, hipR: 88, kneeL: 88 - 60 * (1 - Math.cos(k * Math.PI)) / 2, kneeR: 88, yaw: 60, ...o }),
};
