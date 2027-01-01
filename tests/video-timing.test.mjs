// Timing maths for uploaded and slow-motion videos (QK's iPhone 12, 2026-12-09: jump and landing uploads refused as
// "needs 50 fps" / "quality too low", slow-motion setting not registering, slow-mo clips not read).
// Synthetic side-on jumps with a KNOWN height, sampled the way each kind of file reaches the app: real-speed files at
// 30/60/120/240 fps, and slowed-down slow-motion files (120 fps slowed ×4 or 240 fps slowed ×8, stored at 30 fps of
// playback), read with the right setting, the wrong one, or none.
// Run: node tests/video-timing.test.mjs
import { analyseJumps, clockFactor } from '../js/jump.js';
import { assessQuality, measuredFps, timingPrecision, G } from '../js/measure.js';
import { poseStamp, clipStamps, medianInterval, resolveSlow, stepPlan, snapInterval, MAX_REAL_FPS, formMaxFrames } from '../js/videostep.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());

// A 1.75 m athlete, 400 px a metre (shoulder to ankle 0.779 × height, as scaleFromHeight assumes), left side nearest.
const HEIGHT = 1.75, PXM = 400, GROUND = 900;
function body(liftM, crouchM, noise) {
  const px = Array.from({ length: 33 }, () => ({ x: 400, y: 500, v: 0.3 }));
  const lift = liftM * PXM, c = crouchM * PXM, ankle = GROUND - 20 - lift, sh = ankle - 0.779 * HEIGHT * PXM + c;
  const put = (i, x, y) => { px[i] = { x: x + noise * gauss(), y: y + noise * gauss(), v: 0.95 }; px[i + 1] = { x: x + 4, y: y + 2, v: 0.3 }; };
  put(11, 400, sh); put(13, 405, sh + 110); put(15, 410, sh + 200); put(23, 400, sh + 230); put(25, 420, ankle - 180 + c * 0.3); put(27, 400, ankle);
  put(29, 385, GROUND - lift); put(31, 440, GROUND - lift);
  return px;
}
/** Real-time jump sampled at fileFps frames per real second; slow = how many times the file is slowed down. Each frame
 *  carries the time the app gives it: (time in the file ÷ timeScale). */
function clip({ heightM = 0.40, fileFps = 30, slow = 1, timeScale = 1, noise = 0, jumps = 2 } = {}) {
  const v0 = Math.sqrt(2 * G * heightM), T = 2 * v0 / G, realFps = fileFps * slow, frames = [];
  let k = 0;
  const push = (lift, crouch = 0) => { const real = k / realFps, media = real * slow; frames.push({ t: media * 1000 / timeScale, px: body(lift, crouch, noise) }); k++; };
  for (let i = 0; i < realFps * 0.6; i++) push(0);
  for (let j = 0; j < jumps; j++) {
    for (let i = 0; i < realFps * 0.5; i++) push(0, 0.25 * Math.sin(Math.PI * i / (realFps * 0.5)));
    for (let i = 0; i / realFps < T; i++) { const s = i / realFps; push(v0 * s - 0.5 * G * s * s); }
    for (let i = 0; i < realFps * 0.8; i++) push(0);
  }
  return frames;
}

// 1. Real-speed files at every phone frame rate: a result at each, with the precision stated (±1 frame of flight time).
for (const [fps, tol, cm] of [[30, 5, 4.7], [60, 2.5, 2.3], [120, 1.5, 1.2], [240, 1, 0.6]]) {
  const fr = clip({ fileFps: fps }), r = analyseJumps(fr, { heightM: HEIGHT });
  check(`real-speed ${fps} fps: 40 cm jump measured within ±${tol} cm`, r.ok && Math.abs(r.best.heightCm - 40) <= tol, JSON.stringify({ h: r.best?.heightCm, i: r.issues }));
  check(`real-speed ${fps} fps: precision ±${Math.round(1000 / fps)} ms a frame ≈ ±${cm} cm, ${fps < 50 ? 'labelled lower precision' : 'not labelled low'}`, r.frameMs === Math.round(1000 / fps) && Math.abs(r.precisionCm - cm) <= 0.15 && r.lowPrecision === fps < 50, JSON.stringify({ ms: r.frameMs, cm: r.precisionCm }));
  check(`real-speed ${fps} fps: no clock correction`, !r.clockFactor);
  const q = assessQuality(fr, { w: 800, h: 1000, minFps: 50, joints: [23, 25, 27, 29, 31] });
  check(`real-speed ${fps} fps: the quality gate passes (frame rate is a note, not a fail)`, q.ok && q.score >= 90, JSON.stringify(q));
}
check('timingPrecision: 30 fps = ±33 ms a frame, a 0.57 s flight ±4.7 cm', (p => p.frameMs === 33 && Math.abs(p.cm - 4.7) < 0.1)(timingPrecision(30, 571)));

// 2. Slow-motion files, slowed down and stored at 30 fps of playback.
for (const slow of [4, 8]) {
  const right = analyseJumps(clip({ slow, timeScale: slow }), { heightM: HEIGHT });
  check(`${30 * slow} fps slow-mo (slowed ×${slow}) with the matching setting: 40 cm within ±1.5 cm, read at ${30 * slow} fps`, right.ok && Math.abs(right.best.heightCm - 40) <= 1.5 && Math.abs(right.fps - 30 * slow) <= 1 && !right.clockFactor, JSON.stringify({ h: right.best?.heightCm, fps: right.fps }));
  const none = analyseJumps(clip({ slow, timeScale: 1 }), { heightM: HEIGHT });
  check(`${30 * slow} fps slow-mo read at normal speed (setting forgotten): gravity corrects the clock ×${slow}, 40 cm within ±1.5 cm`, none.ok && none.clockFactor === slow && Math.abs(none.best.heightCm - 40) <= 1.5 && /clock/.test(none.notes[0]), JSON.stringify({ h: none.best?.heightCm, k: none.clockFactor, i: none.issues }));
}
{
  // 240 fps slowed ×8 read with the ×4 setting: twice too slow → corrected ×2.
  const half = analyseJumps(clip({ slow: 8, timeScale: 4 }), { heightM: HEIGHT });
  check('240 fps slow-mo read with the 120 fps setting: corrected ×2, 40 cm within ±1.5 cm', half.ok && half.clockFactor === 2 && Math.abs(half.best.heightCm - 40) <= 1.5, JSON.stringify({ h: half.best?.heightCm, k: half.clockFactor }));
  // A real-speed 60 fps file read with the ×4 setting (60 × 4 = 240 is possible, so the file check lets it through):
  // the jump looks 4× too fast, and gravity puts it back.
  const fast = analyseJumps(clip({ fileFps: 60, timeScale: 4 }), { heightM: HEIGHT });
  check('real-speed 60 fps file with the ×4 setting: corrected back (×¼), 40 cm within ±2.5 cm', fast.ok && fast.clockFactor === 0.25 && Math.abs(fast.best.heightCm - 40) <= 2.5, JSON.stringify({ h: fast.best?.heightCm, k: fast.clockFactor, i: fast.issues }));
}

// 3. The clock check never fires on a real-speed clip: noisy landmarks, any height, with or without the right height.
{
  let wrong = 0, n = 0;
  for (const fps of [30, 60, 120, 240]) for (const h of [0.2, 0.35, 0.5]) for (const hm of [HEIGHT, 1.5, 2.0, null]) {
    const r = analyseJumps(clip({ fileFps: fps, heightM: h, noise: 1.5 }), { heightM: hm }); n++;
    if (r.clockFactor) wrong++;
  }
  check(`real-speed clips with 1.5 px noise, heights 20–50 cm, stated height 1.5–2.0 m or none: no false clock correction (${n} clips)`, wrong === 0, `${wrong} corrected`);
  check('clockFactor: about 1 → no change; about 4 → 4; 2.8 (between) → no change', clockFactor([G / 0.0025], 0.0025).factor === 1 && clockFactor([G / 0.0025 / 16], 0.0025).factor === 4 && clockFactor([G / 0.0025 / 7.84], 0.0025).factor === 1);
}

// 4. Reading a file frame by frame (js/videostep.js).
check('medianInterval: 30 fps frame times → 1/30 s; repeats ignored', Math.abs(medianInterval([0, 1 / 30, 1 / 30, 2 / 30, 3 / 30, 4 / 30]) - 1 / 30) < 1e-9);
check('snapInterval: 17 ms (a 60 fps file stored to the ms) → 60 fps; 4 ms → 240 fps; 37 ms (27 fps) unchanged', Math.abs(1 / snapInterval(0.017) - 60) < 1e-9 && Math.abs(1 / snapInterval(0.004) - 240) < 1e-9 && snapInterval(0.037) === 0.037);
check('medianInterval: too few frames → null', medianInterval([0, 0.1]) === null);
check('resolveSlow: 30 fps playback ×8 = 240 fps real: setting kept', (r => r.timeScale === 8 && r.realFps === 240 && !r.note)(resolveSlow(8, 30)));
check('resolveSlow: 30 fps playback ×4 = 120 fps real: setting kept', (r => r.timeScale === 4 && r.realFps === 120)(resolveSlow(4, 30)));
check(`resolveSlow: a 120 fps file with the ×4 setting would be 480 fps (over ${MAX_REAL_FPS}): it plays at real speed, setting not used, and says so`, (r => r.timeScale === 1 && r.realFps === 120 && /real speed/.test(r.note))(resolveSlow(4, 120)));
check('resolveSlow: unknown file rate → the setting as chosen', resolveSlow(4, null).timeScale === 4 && resolveSlow(1, null).timeScale === 1);
{
  const p = stepPlan(3, 1 / 30);
  check('stepPlan: 3 s at 30 fps → 90 reads at the middle of each frame, none at the very end', p.times.length === 90 && Math.abs(p.times[0] - 1 / 60) < 1e-6 && p.times[89] < 3 && p.every === 1, `${p.times.length} ${p.times[0]} ${p.times.at(-1)}`);
  // Uploaded sets (30 Dec 2026): short ones frame by frame, long ones often enough to count reps.
  const set = (d, f) => { const q = stepPlan(d, 1 / f, { maxFrames: formMaxFrames(d) }); return { every: q.every, fps: q.times.length / d }; };
  check('uploaded set: at 30 a second every frame is read, short or long (31 Dec 2026: 15 a second lost real reps)', [7, 15, 40, 51, 300].every(d => set(d, 30).every === 1 && set(d, 29.97).every === 1 && set(d, 30.01).every === 1));
  check('uploaded set: never under the 20 a second the counter needs, up to five minutes, at any rate a phone films', [24, 25, 30, 50, 60, 120, 240].every(f => [16, 51, 300].every(d => set(d, f).fps > 20)), [24, 25, 30, 50, 60, 120, 240].map(f => set(300, f).fps.toFixed(1)).join());
  const long = stepPlan(20, 1 / 240, { maxFrames: 1500 });
  check('stepPlan: 20 s at 240 fps is capped near 1500 reads (every 4th frame)', long.every === 4 && long.times.length <= 1500 && long.times.length > 1150, `${long.every} ${long.times.length}`);
  // A long walk (30 Dec 2026: 52 s was read at 15 a second): every frame of its middle, not every second frame of all of it.
  const walk = stepPlan(52, 1 / 30, { maxFrames: 1500, steady: true, realFps: 30 }), slow = stepPlan(52, 1 / 30, { maxFrames: 1500, steady: true, realFps: 240 });
  check('a 52 s walk: every frame of the middle 50 s', walk.every === 1 && walk.times.length === 1500 && Math.abs(walk.middle - 50) < 0.1 && Math.abs((walk.times[0] + walk.times.at(-1)) / 2 - 26) < 0.1, JSON.stringify([walk.every, walk.times.length, walk.middle]));
  check('a long slow-motion walk keeps the whole clip, still over 50 real frames a second', slow.every === 2 && slow.middle === undefined && slow.times.at(-1) > 51, JSON.stringify([slow.every, slow.middle]));
  check('a short walk is read as before', JSON.stringify(stepPlan(8, 1 / 30, { maxFrames: 1500, steady: true })) === JSON.stringify(stepPlan(8, 1 / 30, { maxFrames: 1500 })));
  // The tracker is told the clip's own time, however long each frame took to read, and never a time that goes back.
  const a = clipStamps(1000), one = [0, 33.3, 66.7, 100].map(a), b = clipStamps(1200), two = [0, 33.3, 66.7, 100].map(b), gaps = x => x.slice(1).map((v, i) => (v - x[i]).toFixed(3)).join();
  check('the same clip gets the same steps in time on every read', gaps(one) === gaps(two) && gaps(one).startsWith('33.300'), gaps(one) + ' / ' + gaps(two));
  check('a new clip starts well after the last, and the live camera after that never goes back', two[0] - one[3] >= 1000 && poseStamp(1300) > two[3]);
  // Read frame times → measured fps: every frame of a 60 fps file gives 60 fps, not the model's reading rate.
  const t60 = stepPlan(2, 1 / 60).times.map(t => t * 1000);
  check('stepped frame times of a 60 fps file measure 60 fps', Math.round(measuredFps(t60)) === 60);
  const t30x8 = stepPlan(2, 1 / 30).times.map(t => t * 1000 / resolveSlow(8, 30).timeScale);
  check('stepped frame times of a slowed 240 fps clip (×8 setting) measure 240 fps', Math.round(measuredFps(t30x8)) === 240);
}

console.log(fails ? `${fails} FAILED` : 'video-timing: all pass'); process.exit(fails ? 1 : 0);
