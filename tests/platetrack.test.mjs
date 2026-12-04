// True bar tracking (js/platetrack.js) on SYNTHETIC side-on video with a KNOWN bar path: a textured 45 cm plate moving
// through squat reps, over a noisy background with a moving "body" beside it, light changing and a little plate
// rotation. Bar speed is then computed by the app's own rep analysis (js/vbt.js BarTracker).
// Target from bar-tracking apps vs a linear position transducer: within about 0.05 m/s. Run: node tests/platetrack.test.mjs
import { PlateTracker, plateFromTaps, toGray } from '../js/platetrack.js';
import { BarTracker } from '../js/vbt.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const W = 360, H = 640, FPS = 30, R = 40;          // plate 80 px across → 0.45/80 m per px
const mPerPxTrue = 0.45 / (2 * R);
// Bar height (m above its bottom position) over time: 4 reps; down 1.2 s, pause 0.3 s, up `up` s, hold 0.6 s.
function barPath(up) {
  const seq = []; let t = 0, h = 0.55; const ROM = 0.55;
  for (let rep = 0; rep < 4; rep++) {
    for (let k = 0; k < 1.2 * FPS; k++, t += 1 / FPS) seq.push({ t, h: ROM * (1 - (1 - Math.cos(Math.PI * k / (1.2 * FPS))) / 2) });
    for (let k = 0; k < 0.3 * FPS; k++, t += 1 / FPS) seq.push({ t, h: 0 });
    for (let k = 0; k < up * FPS; k++, t += 1 / FPS) seq.push({ t, h: ROM * (1 - Math.cos(Math.PI * k / (up * FPS))) / 2 });
    for (let k = 0; k < 0.6 * FPS; k++, t += 1 / FPS) seq.push({ t, h: ROM });
  }
  return { seq, mcv: ROM / up };
}
// Render one frame: noisy textured background, a moving dark "body" blob, the plate (dark rim, lettered hub).
function frame(h, t, { light = 1, rot = 0 } = {}) {
  const cx = 180, cy = 520 - h / mPerPxTrue, g = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 120 + 25 * Math.sin(x / 9) * Math.cos(y / 13) + 18 * (rnd() - 0.5);
    const bx = 120 + 10 * Math.sin(t), by = cy - 60; if ((x - bx) ** 2 / 900 + (y - by) ** 2 / 14000 < 1) v = 70 + 10 * (rnd() - 0.5); // body
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
    if (d <= R) {
      const a = Math.atan2(dy, dx) + rot;
      v = d > 0.8 * R ? 40 : d < 0.18 * R ? 200 : 90 + 60 * (Math.sin(6 * a) > 0.3 && d > 0.35 * R && d < 0.65 * R ? 1 : 0) + 25 * Math.sin(d / 3);
    }
    g[y * W + x] = Math.min(255, v * light);
  }
  return { g, w: W, h: H };
}
function run(up, opts = () => ({})) {
  const { seq, mcv } = barPath(up);
  const f0 = frame(seq[0].h, 0, opts(0));
  const top = { x: 180, y: 520 - seq[0].h / mPerPxTrue - R }, bottom = { x: 180, y: 520 - seq[0].h / mPerPxTrue + R };
  const plate = plateFromTaps({ x: top.x + 1, y: top.y - 1 }, { x: bottom.x - 1, y: bottom.y + 1 }); // taps a pixel off
  const tr = new PlateTracker(f0, plate), bar = new BarTracker();
  let maxErr = 0, lostFrames = 0; const reps = [];
  for (let i = 1; i < seq.length; i++) {
    const r = tr.track(frame(seq[i].h, seq[i].t, opts(i)));
    if (!r.ok) lostFrames++;
    maxErr = Math.max(maxErr, Math.abs(r.y - (520 - seq[i].h / mPerPxTrue)));
    bar.push(seq[i].t * 1000, r.y, plate.mPerPx);
    // Close a rep at the end of each lockout hold.
    if (seq[i].h === 0.55 && seq[i + 1] && seq[i + 1].h < 0.55 && seq[i - 1].h === 0.55) { const v = bar.closeRep(); if (v) reps.push(v); }
  }
  const last = bar.closeRep(); if (last) reps.push(last);
  return { mcv, reps, maxErr, lostFrames, mPerPx: plate.mPerPx };
}

for (const up of [0.6, 1.0, 2.0]) {
  const r = run(up), errs = r.reps.map(x => Math.abs(x.mcv - r.mcv));
  check(`plate followed to within 2 px every frame (rep up in ${up} s)`, r.maxErr < 2 && r.lostFrames === 0, `max ${r.maxErr.toFixed(2)} px, lost ${r.lostFrames}`);
  check(`4 reps found, bar speed within 0.05 m/s of the true ${r.mcv.toFixed(2)} m/s`, r.reps.length === 4 && Math.max(...errs) < 0.05, `${r.reps.map(x => x.mcv.toFixed(3)).join(', ')}`);
}
{
  const r = run(1.0, i => ({ light: 1 - 0.3 * Math.sin(i / 40) ** 2, rot: 0.08 * Math.sin(i / 25) }));
  check('light changing ±30% and the plate turning a little: still followed', r.lostFrames === 0 && r.maxErr < 3 && r.reps.length === 4 && r.reps.every(x => Math.abs(x.mcv - r.mcv) < 0.06), `max ${r.maxErr.toFixed(2)} px, ${r.reps.map(x => x.mcv.toFixed(3)).join(', ')}`);
}
{
  // Plate covered (the lifter's hand or another person walks past): reported as lost, not guessed.
  const { seq } = barPath(1.0), f0 = frame(seq[0].h, 0), plate = plateFromTaps({ x: 180, y: 520 - seq[0].h / mPerPxTrue - R }, { x: 180, y: 520 - seq[0].h / mPerPxTrue + R });
  const tr = new PlateTracker(f0, plate), blank = { g: new Float32Array(W * H).map(() => 120 + 18 * (rnd() - 0.5)), w: W, h: H };
  check('plate hidden: lost, not guessed', !tr.track(blank).ok);
}
check('scale from the taps: 45 cm plate', Math.abs(plateFromTaps({ x: 0, y: 0 }, { x: 0, y: 90 }).mPerPx - 0.005) < 1e-9);
check('a tap pair too close together: no plate', plateFromTaps({ x: 0, y: 0 }, { x: 0, y: 8 }) === null);
{ const rgba = new Uint8ClampedArray(4 * 4 * 4).fill(255); const g = toGray(rgba, 4, 4, 2); check('grey conversion with 2× downscale', g.w === 2 && g.h === 2 && Math.abs(g.g[0] - 255) < 1e-3); }

console.log(fails ? `platetrack: ${fails} FAILED` : 'platetrack: all pass');
process.exitCode = fails ? 1 : 0;
