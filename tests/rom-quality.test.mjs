// Side-on camera checks must only demand the joints the test uses, on the side facing the camera.
// QK's phone, 2026-12-06: the rehab forward bend failed 4 times out of 4 with "Some joints were hard to see. Wear fitted
// clothing", shirtless and in good light. The quality gate wanted both shoulders, hips, knees and ankles; side-on, the
// far side is hidden behind the body, so the pose model gives it low confidence and the gate always failed.
// Run: node tests/rom-quality.test.mjs
import { assessQuality, nearSideJoints, majorityView } from '../js/measure.js';
import { viewOf } from '../js/angles.js';
import { ROM_TESTS, qualityJoints, runRomTest, repPeaks } from '../js/rom.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

// A side-on forward bend, left side to the camera: hip fixed, shoulder swings from upright to 80° forward and back, 3 times.
// The near (left, odd-index) side is seen clearly (v 0.95); the far side is hidden behind it (v 0.3), as BlazePose reports.
function bendFrames({ near = 'left', farV = 0.3, n = 360, maxDeg = 80, face = 1 } = {}) {
  const frames = [];
  for (let i = 0; i < n; i++) {
    const t = i * (12000 / n), deg = maxDeg * Math.max(0, Math.sin((i / n) * Math.PI * 6)), r = deg * Math.PI / 180;
    const hip = { x: 300, y: 500 }, sh = { x: 300 + face * 250 * Math.sin(r), y: 500 - 250 * Math.cos(r) };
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

// Audit fixes, 2026-12-06.
for (const [deg, face] of [[110, 1], [130, 1], [130, -1]]) {
  const rr = await runRomTest('trunkFlexion', bendFrames({ maxDeg: deg, face }));
  check(`forward bend past horizontal keeps counting: ${deg}° facing ${face > 0 ? 'right' : 'left'}`, rr.ok && Math.abs(rr.value - deg) <= 4, String(rr.value));
}
// Knee straightening, seated side-on, left side to the camera, facing +x (toes right of heel). hyper > 0 = past straight.
function kneeFrames(hyper, n = 300) {
  const frames = [];
  for (let i = 0; i < n; i++) {
    const r = hyper * Math.PI / 180, hip = { x: 100, y: 500 }, kn = { x: 400, y: 500 };
    const an = { x: kn.x + 280 * Math.cos(r), y: kn.y - 280 * Math.sin(r) }; // shin in line with the thigh, lifted when hyper > 0
    const px = Array.from({ length: 33 }, () => ({ x: 300, y: 300, v: 0.3 }));
    const put = (k, p) => { px[k] = { ...p, v: 0.95 }; };
    put(11, { x: 100, y: 200 }); put(23, hip); put(25, kn); put(27, an); put(29, { x: an.x - 10, y: an.y + 10 }); put(31, { x: an.x + 10, y: an.y - 60 });
    frames.push({ t: i * 33, px });
  }
  return frames;
}
// Toes point up when seated with the leg straight, so set the foot to point along +x for facing: heel behind the toe.
for (const [hyper, want] of [[0, 0], [5, 0], [10, 0]]) {
  const fr = kneeFrames(hyper).map(f => { const px = f.px.map(p => ({ ...p })); px[29] = { x: px[27].x - 20, y: px[27].y, v: 0.95 }; px[31] = { x: px[27].x + 40, y: px[27].y, v: 0.95 }; return { ...f, px }; });
  const rr = await runRomTest('kneeExtension', fr);
  check(`knee ${hyper}° past straight reads ${want} short of straight, not ${hyper}`, rr.ok && rr.value === want, JSON.stringify({ ok: rr.ok, v: rr.value, i: rr.issues }));
}
// Seated, toes pointing up (no usable foot direction): a knee that starts bent and straightens to 20° short still reads 20.
{
  const fr = [];
  for (let i = 0; i < 300; i++) {
    const bend = 20 + 40 * Math.max(0, Math.cos(i / 300 * Math.PI)), r = -bend * Math.PI / 180, kn = { x: 400, y: 500 };
    const an = { x: kn.x + 280 * Math.cos(r), y: kn.y - 280 * Math.sin(r) };
    const px = Array.from({ length: 33 }, () => ({ x: 300, y: 300, v: 0.3 })), put = (k, p) => { px[k] = { ...p, v: 0.95 }; };
    put(11, { x: 100, y: 200 }); put(23, { x: 100, y: 500 }); put(25, kn); put(27, an); put(29, { x: an.x + 3, y: an.y }); put(31, { x: an.x, y: an.y - 60 });
    fr.push({ t: i * 33, px });
  }
  const rr = await runRomTest('kneeExtension', fr);
  check('seated, foot pointing up: a knee 20° short of straight reads 20', rr.ok && Math.abs(rr.value - 20) <= 2, String(rr.value));
}
// The named side must be the side the camera sees.
const leftSeen = bendFrames();
const wrong = await runRomTest('shoulderFlexion', leftSeen, { side: 'R' });
check('testing the right arm while the camera sees the left: rejected with a turn-around hint', !wrong.ok && wrong.wrongSide && /right side/.test(wrong.issues[0]), wrong.issues?.[0]);
const rightOk = await runRomTest('shoulderFlexion', leftSeen, { side: 'L' });
check('named side matches the side seen: measured and labelled that side', rightOk.ok && rightOk.side === 'L', JSON.stringify(rightOk));
check('forward bend is a midline test: no side check, even when a side is set', (await runRomTest('trunkFlexion', leftSeen, { side: 'R' })).ok);
check('quality check follows the named side', JSON.stringify(qualityJoints('kneeFlexion', leftSeen, 'R')) === JSON.stringify([24, 26, 28]));
// A short tracking drop inside a try doesn't split it into two tries.
const sig = []; for (let rep = 0; rep < 3; rep++) { for (let k = 0; k < 20; k++) sig.push(10); for (let k = 0; k < 20; k++) sig.push(130); }
sig.splice(50, 4, NaN, NaN, NaN, NaN);
check('3 tries with a 4-frame tracking gap still count as 3', repPeaks(sig).length === 3, String(repPeaks(sig).length));

// Shared helpers for the other side-on tests (jumps, gait, Nordic, bowling, Performance lab checks).
check('nearSideJoints: left side seen best keeps the left joints', JSON.stringify(nearSideJoints(bendFrames(), [23, 25, 27, 29, 31])) === '[23,25,27,29,31]');
check('nearSideJoints: right side seen best mirrors to the right', JSON.stringify(nearSideJoints(bendFrames({ near: 'right' }), [23, 25, 27, 29, 31])) === '[24,26,28,30,32]');
{
  const fr = bendFrames(), j = nearSideJoints(fr, [23, 25, 27, 29, 31]);
  check('a clear side-on jump recording passes when only the near leg is asked for', assessQuality(fr, { ...opts, joints: j }).ok && !assessQuality(fr, { ...opts, joints: [23, 24, 25, 26, 27, 28, 29, 30, 31, 32] }).ok);
}
check('majorityView: a side-on recording reads as side', majorityView(bendFrames(), viewOf) === 'side');

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
