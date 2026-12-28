// Rehab range tests: angle error against the true (synthetic) angle.
//  - Camera range tests (js/rom.js runRomTest) on synthetic recordings: the joint goes to a known peak 3 times.
//  - Phone-on-the-limb (js/limb.js): synthetic gravity traces at known angles, through steadyReading and the test's
//    own compute / sensorResult, with hand tremor, slow sway, sensor noise and the phone re-placed between readings.
// Conditions are named, so the error per joint and per condition can go into docs/motion-accuracy.md. A synthetic
// angle error is a floor, not a claim: real skin, clothing, the pose model and the person all add to it.
import { makeRangeTest, gravityTrace, BODIES, rng } from './motion-synth.mjs';
import { ROM_TESTS, runRomTest } from '../../js/rom.js';
import { SENSOR_TESTS, steadyReading, sensorResult } from '../../js/limb.js';

// truth(peak, rest): the value the test should report for a recording that reaches `peak` (generator units).
const CAMERA = [
  { id: 'shoulderFlexion', peaks: [120, 150, 170], yaw: 90, side: 'L', truth: p => p },
  { id: 'trunkFlexion', peaks: [50, 80, 105], yaw: 90, truth: p => p },
  { id: 'hipFlexion', peaks: [70, 90, 110], yaw: 90, side: 'L', truth: p => p },
  { id: 'ankleDorsiflexion', peaks: [25, 35, 45], yaw: 90, side: 'L', truth: p => p },
  { id: 'kneeFlexion', peaks: [90, 115, 135], yaw: 90, side: 'L', truth: p => p, cam: { height: 0.4 } },
  { id: 'hipInternalRotation', test: 'hipIR', peaks: [20, 32, 45], yaw: 0, side: 'L', truth: p => p, cam: { height: 0.7 }, both: true },
  { id: 'thoracicRotation', test: 'thoracicRot', peaks: [25, 40, 55], yaw: 0, side: 'L', truth: p => p, cam: { height: 0.45, dist: 2.2 }, both: true },
];
const CAM_CONDITIONS = [
  { name: 'ideal', dYaw: 0, noise: { jitter: 0.003 }, body: 'average', dist: 3 },
  { name: 'camera 15° off', dYaw: 15, noise: { jitter: 0.003 }, body: 'average', dist: 3 },
  { name: 'camera 30° off', dYaw: 30, noise: { jitter: 0.003 }, body: 'tall', dist: 3 },
  { name: 'noisy pose', dYaw: 0, noise: { jitter: 0.009, vis: 0.06 }, body: 'short', dist: 3 },
  { name: 'far (5 m)', dYaw: 0, noise: { jitter: 0.004 }, body: 'tall', dist: 5 },
];

const r1 = x => (Number.isFinite(x) ? Math.round(x * 10) / 10 : null);
const stats = errs => {
  const e = errs.filter(Number.isFinite), a = e.map(Math.abs).sort((x, y) => x - y);
  if (!e.length) return { n: 0 };
  return { n: e.length, bias: r1(e.reduce((s, x) => s + x, 0) / e.length), mae: r1(a.reduce((s, x) => s + x, 0) / a.length), p95: r1(a[Math.min(a.length - 1, Math.floor(0.95 * a.length))]) };
};

export async function evalRomAsync({ quick = false } = {}) {
  const rows = [], detail = [];
  let seed = 100;
  for (const c of CAMERA) {
    if (!ROM_TESTS[c.id]) { rows.push({ test: c.id, condition: 'all', n: 0, bias: null, mae: null, p95: null, rejected: null, note: 'no camera test' }); continue; }
    for (const cond of quick ? CAM_CONDITIONS.slice(0, 2) : CAM_CONDITIONS) {
      const errs = []; let rejected = 0, n = 0;
      for (const peak of c.peaks) for (const sgn of quick ? [1] : [1, -1]) {
        const frames = makeRangeTest({ test: c.test || c.id, peak, body: BODIES[cond.body], cam: { yaw: c.yaw + sgn * cond.dYaw, dist: cond.dist, height: 1.0, ...c.cam }, noise: cond.noise, seed: seed++, side: c.side || 'L' });
        const r = await runRomTest(c.id, frames.map(f => ({ t: f.t, px: f.px })), { side: c.both ? null : c.side });
        n++;
        if (!r.ok) { rejected++; continue; }
        const got = c.both ? (c.side === 'R' ? r.R : r.L) : r.value;
        errs.push(got - c.truth(peak));
        detail.push({ test: c.id, cond: cond.name, peak, got });
      }
      rows.push({ test: c.id, condition: cond.name, ...stats(errs), rejected: `${rejected}/${n}` });
    }
  }
  return { rows, detail };
}

// Sensor tests: positions → angles in the plane of the movement (a = angle of the phone's long edge about its x axis).
const SENSOR = [
  { id: 'shoulderFlexion', peaks: [120, 150, 170], pos: p => [0, p] },
  { id: 'shoulderAbduction', peaks: [120, 150, 170], pos: p => [0, p] },
  { id: 'kneeFlexion', peaks: [90, 115, 135], pos: p => [40, 40 + p] },
  { id: 'kneeExtension', peaks: [0, 5, 12], pos: p => [-80, -80 + p] },
  { id: 'ankleDorsiflexion', peaks: [25, 35, 45], pos: p => [180 - p] },
  { id: 'wristFlexion', peaks: [50, 65, 80], pos: p => [90, 90 + p] },
  { id: 'shoulderER', peaks: [60, 80, 95], pos: p => [180, 180 - p] },
  { id: 'hipInternalRotation', peaks: [20, 32, 45], pos: p => [0, p] },
];
const SENSOR_CONDITIONS = [
  { name: 'steady, phone placed the same', tremor: 0.15, sway: 0.2, placement: 0, noise: 0.02 },
  { name: 'hand tremor', tremor: 0.6, sway: 0.4, placement: 0, noise: 0.03 },
  { name: 'phone re-placed ±5°', tremor: 0.15, sway: 0.2, placement: 5, noise: 0.02 },
  { name: 'phone re-placed ±10°', tremor: 0.15, sway: 0.2, placement: 10, noise: 0.02 },
  { name: 'noisy sensor', tremor: 0.2, sway: 0.3, placement: 0, noise: 0.08, bias: 0.05 },
];

/** One sensor reading the way the app takes it: samples arrive, steadyReading() decides when the limb is still. */
function takeReading(angle, cond, R, seed) {
  const placement = (R.next() * 2 - 1) * cond.placement;
  const twist = (R.next() * 2 - 1) * cond.placement;
  const s = gravityTrace({ angle, placement, twist, tremor: cond.tremor, sway: cond.sway, noise: cond.noise, bias: cond.bias, ms: 3000, move: 8, seed });
  for (let i = 10; i < s.length; i++) { const g = steadyReading(s.slice(0, i + 1)); if (g) return g; }
  return null;
}

export function evalSensor({ quick = false } = {}) {
  const rows = [];
  let seed = 500;
  for (const c of SENSOR) {
    const t = SENSOR_TESTS[c.id];
    if (!t) { rows.push({ test: c.id, condition: 'all', n: 0, bias: null, mae: null, p95: null, noReading: null, note: 'no sensor test' }); continue; }
    for (const cond of quick ? SENSOR_CONDITIONS.slice(0, 2) : SENSOR_CONDITIONS) {
      const errs = []; let none = 0, n = 0;
      for (const peak of c.peaks) for (let rep = 0; rep < (quick ? 2 : 6); rep++) {
        const R = rng(seed++), tries = [];
        for (let k = 0; k < 3; k++) {
          const readings = c.pos(peak).map(a => takeReading(a, cond, R, seed++));
          if (readings.every(Boolean)) tries.push(readings);
        }
        n++;
        if (!tries.length) { none++; continue; }
        const res = sensorResult(c.id, tries);
        if (!res.ok) { none++; continue; }
        errs.push(res.value - peak);
      }
      rows.push({ test: c.id, condition: cond.name, ...stats(errs), noReading: `${none}/${n}` });
    }
  }
  return { rows };
}

