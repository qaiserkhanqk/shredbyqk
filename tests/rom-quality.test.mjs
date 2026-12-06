// Side-on camera checks must only demand the joints the test uses, on the side facing the camera.
// QK's phone, 2026-12-06: the rehab forward bend failed 4 times out of 4 with "Some joints were hard to see. Wear fitted
// clothing", shirtless and in good light. The quality gate wanted both shoulders, hips, knees and ankles; side-on, the
// far side is hidden behind the body, so the pose model gives it low confidence and the gate always failed.
// Run: node tests/rom-quality.test.mjs
import { assessQuality } from '../js/measure.js';
import { viewOf } from '../js/angles.js';
import { ROM_TESTS, qualityJoints, runRomTest } from '../js/rom.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

// A side-on forward bend, left side to the camera: hip fixed, shoulder swings from upright to 80° forward and back, 3 times.
// The near (left, odd-index) side is seen clearly (v 0.95); the far side is hidden behind it (v 0.3), as BlazePose reports.
function bendFrames({ near = 'left', farV = 0.3, n = 360 } = {}) {
  const frames = [];
  for (let i = 0; i < n; i++) {
    const t = i * (12000 / n), deg = 80 * Math.max(0, Math.sin((i / n) * Math.PI * 6)), r = deg * Math.PI / 180;
    const hip = { x: 300, y: 500 }, sh = { x: 300 + 250 * Math.sin(r), y: 500 - 250 * Math.cos(r) };
    const px = Array.from({ length: 33 }, () => ({ x: 300, y: 300, v: 0.95 }));
    const put = (l, p, extra = {}) => { px[l] = { ...p, v: 0.95, ...extra }; };
    // left-side indices: 11 shoulder, 13 elbow, 15 wrist, 23 hip, 25 knee, 27 ankle, 29 heel, 31 foot
    const L = { 11: sh, 13: { x: sh.x + 40 * Math.sin(r), y: sh.y + 120 }, 15: { x: sh.x + 60 * Math.sin(r), y: sh.y + 230 }, 23: hip, 25: { x: 300, y: 700 }, 27: { x: 300, y: 900 }, 29: { x: 285, y: 915 }, 31: { x: 340, y: 915 } };
    for (const [k, p] of Object.entries(L)) {
      const ni = near === 'left' ? +k : +k + 1, fi = near === 'left' ? +k + 1 : +k;
      put(ni, p); put(fi, { x: p.x + 6, y: p.y + 2 }, { v: farV }); // far side sits just behind, low confidence
    }
    frames.push({ t, px });
  }
  return frames;
}

const opts = { w: 600, h: 1000, minFps: 20, view: 'side', viewOf };

const frames = bendFrames();
const oldGate = assessQuality(frames, opts);
check('reproduces the bug: the old gate (both sides, 8 joints) rejects a clear side-on bend', !oldGate.ok && oldGate.score < 40, `score ${oldGate.score}`);

const j = qualityJoints('trunkFlexion', frames);
check('forward bend asks only for the near-side shoulder and hip', JSON.stringify(j) === JSON.stringify([11, 23]), JSON.stringify(j));
const newGate = assessQuality(frames, { ...opts, joints: j });
check('the side-on gate passes the same clear recording', newGate.ok && newGate.score >= 90, `score ${newGate.score} ${newGate.issues.join(' ')}`);

const right = bendFrames({ near: 'right' });
check('right side to the camera: asks for the right shoulder and hip', JSON.stringify(qualityJoints('trunkFlexion', right)) === JSON.stringify([12, 24]));
check('right side to the camera passes too', assessQuality(right, { ...opts, joints: qualityJoints('trunkFlexion', right) }).ok);

const r = await runRomTest('trunkFlexion', frames);
check('and the forward bend is measured (about 80°)', r.ok && Math.abs(r.value - 80) <= 3, JSON.stringify({ ok: r.ok, value: r.value }));

// The gate must still reject a recording where the joints the test needs are not seen.
const blurry = bendFrames().map(f => ({ ...f, px: f.px.map((p, i) => (i === 11 || i === 23 ? { ...p, v: 0.3 } : p)) }));
check('still rejects when the near shoulder and hip are not seen', !assessQuality(blurry, { ...opts, joints: qualityJoints('trunkFlexion', blurry) }).ok);

// Every camera test says which joints it needs; side-on ones name one side, front-on ones both.
for (const [id, t] of Object.entries(ROM_TESTS)) {
  if (t.sensorOnly) continue;
  const jj = qualityJoints(id, frames);
  check(`${id}: declares its joints`, Array.isArray(t.joints) && t.joints.length > 0 && jj.length > 0);
  if (t.view === 'side') check(`${id}: side-on, so one side only`, jj.every(i => i < 11 || i % 2 === 1) || jj.every(i => i < 11 || i % 2 === 0), JSON.stringify(jj));
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
