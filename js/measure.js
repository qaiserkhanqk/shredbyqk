// Shared measurement helpers: real-world scale, frame rate, and recording-quality checks.
// Pure functions (no DOM) so they can be unit-tested and reused by every test.
import { dist, mid } from './angles.js';
import { poseQuality } from './measure-quality.js';

export const G = 9.80665; // m/s², standard gravity
export const OLYMPIC_PLATE_M = 0.45; // standard bumper/competition plate diameter (450 mm)

/**
 * Metres per pixel from the plate: the user taps the top and bottom edge of a 45 cm plate.
 * This is the most accurate single-camera scale reference available in a gym.
 */
export function scaleFromPlate(p1, p2, diameterM = OLYMPIC_PLATE_M) {
  const px = dist(p1, p2);
  return px > 5 ? diameterM / px : null;
}

/**
 * Fallback scale from body height. Shoulder-to-ankle is ~0.779 of standing height
 * (Drillis & Contini segment proportions: shoulder 0.818 H, ankle 0.039 H). Estimate only: ±5% person to person.
 * Uses the median over standing frames to reject jitter.
 */
export function scaleFromHeight(frames, heightM) {
  if (!heightM || !frames.length) return null;
  const spans = frames.map(f => {
    const sh = mid(f.px[11], f.px[12]), an = mid(f.px[27], f.px[28]);
    return Math.abs(an.y - sh.y);
  }).filter(v => v > 20).sort((a, b) => a - b);
  if (!spans.length) return null;
  const median = spans[Math.floor(spans.length / 2)];
  return (0.779 * heightM) / median;
}

/** Effective frame rate from timestamps (ms). Uses the median interval so a dropped frame doesn't skew it. */
export function measuredFps(times) {
  if (times.length < 3) return 0;
  const d = []; for (let i = 1; i < times.length; i++) d.push(times[i] - times[i - 1]);
  d.sort((a, b) => a - b);
  const m = d[Math.floor(d.length / 2)];
  return m > 0 ? 1000 / m : 0;
}

/**
 * For a side-on recording: the given joints (written for the left side) on whichever side the camera saw best over
 * the whole recording. Side-on, the far side is hidden behind the body and gets low confidence, so a quality check
 * that asks for both sides rejects clear recordings (QK's phone, 2026-12-06).
 */
export function nearSideJoints(frames, leftJoints) {
  const mirror = i => (i >= 11 && i % 2 === 1 ? i + 1 : i);
  const sum = m => frames.reduce((s, f) => s + leftJoints.reduce((a, i) => a + (f.px[m ? mirror(i) : i]?.v || 0), 0), 0);
  return sum(false) >= sum(true) ? leftJoints : leftJoints.map(mirror);
}

/** 'side' or 'front': the view in most frames. */
export function majorityView(frames, viewOf) {
  let side = 0; for (const f of frames) if (viewOf(f.px) === 'side') side++;
  return side * 2 >= frames.length ? 'side' : 'front';
}

/**
 * Timing precision of an event-timed result at a frame rate. Each of the two events (take-off and landing, say) is
 * found to within about ±½ frame, so the time between them is known to about ±1 frame: ±33 ms at 30 fps, ±17 ms at
 * 60, ±8 ms at 120, ±4 ms at 240. For a jump, height h = g·t²/8, so dh = g·t·dt/4.
 * @returns { frameMs, cm } cm: the jump-height uncertainty for that flight time (null without one).
 */
export function timingPrecision(fps, flightMs = null) {
  if (!(fps > 0)) return { frameMs: null, cm: null };
  const dt = 1 / fps;
  return { frameMs: Math.round(dt * 1000), cm: flightMs > 0 ? +((G * (flightMs / 1000) * dt) / 4 * 100).toFixed(1) : null };
}

// Below this, events can't be timed at all (a 0.4 s jump would be 4 frames). Above it, a lower frame rate than a test
// prefers only makes the result less precise, so it's stated with the result instead of blocking it.
export const FPS_FLOOR = 12;

/** Shoulder to ankle under this share of the picture's height is too far away to read well. [J] */
export const SMALL_IN_PICTURE = 0.3;

/**
 * Recording quality gate — run before any test result is shown. Returns { ok, score 0–100, issues[], notes[], fps }.
 * Each issue is plain-language advice the client can act on.
 * Frame rate is not part of the score above FPS_FLOOR: a 30 fps phone video of a jump still times it, to about ±4 cm,
 * and the result says so (notes). Before 2026-12-09 a frame rate under the test's preferred one cut the score by 40%
 * and its warning became the reason for "quality too low", so 30 fps jump and landing videos were refused outright
 * (QK's iPhone 12, 8 tries), while the jump analysis itself warned about the frame rate a second time.
 * @param frames [{t, px}] px: 33 landmarks in pixels with visibility v
 * @param opts {w, h, joints: indices that must be visible, minFps: the frame rate the test prefers, view: expected
 *   'side'|'front'|null, viewOf}
 */
export function assessQuality(frames, { w, h, joints = [11, 12, 23, 24, 25, 26, 27, 28], minFps = 25, minFrames = 30, view = null, viewOf = null, file = false, read = 0 } = {}) { // read: pictures looked at, with or without a person in them
  const issues = [], notes = [];
  if (!frames.length && file) issues.push('Nobody could be seen in this video. Film closer, with the whole body in view.');
  else if (frames.length < minFrames && read >= minFrames) issues.push(file ? 'The person could only be seen for a moment. Film closer, with the whole body in view all the way.' : 'I could only see you for a moment. Come closer and stay in view, head to feet.');
  else if (frames.length < minFrames) issues.push('Recording is too short. Record for longer.');
  const fps = measuredFps(frames.map(f => f.t));
  const tooSlow = fps && fps < Math.min(minFps, FPS_FLOOR);
  if (tooSlow) issues.push(`Only ${Math.round(fps)} frames a second reached the app, too few to time the movement. Use the back camera in good light, or film in slow-motion and upload it.`);
  else if (fps && fps < minFps) notes.push(`Filmed at ${Math.round(fps)} fps, below the ${minFps}+ this test prefers, so the result is less precise. The back camera at 60 fps, or slow-motion, is more precise.`);
  let visOk = 0, inFrame = 0, viewMatch = 0, hidden = 0, cutOff = 0;
  const gone = p => !p || p.x <= w * 0.01 || p.x >= w * 0.99 || p.y <= h * 0.01 || p.y >= h * 0.99;
  for (const f of frames) {
    if (joints.every(i => f.px[i] && f.px[i].v >= 0.6)) visOk++; else { hidden++; if (w && h && joints.some(i => !(f.px[i]?.v >= 0.6) && gone(f.px[i]))) cutOff++; }
    if (w && h && joints.every(i => f.px[i] && f.px[i].x > w * 0.01 && f.px[i].x < w * 0.99 && f.px[i].y > h * 0.01 && f.px[i].y < h * 0.99)) inFrame++;
    if (view && viewOf && viewOf(f.px) === view) viewMatch++;
  }
  const n = frames.length || 1;
  // The wrong side first: it is usually why the joints were hidden (real jump clip, 30 Dec 2026).
  if (view && viewOf && viewMatch / n < 0.7) issues.push(view === 'side' ? 'Turn side-on to the camera.' : 'Face the camera straight on.');
  const seen = visOk / n < 0.8 ? ['Some joints were hard to see. Wear fitted clothing and improve the lighting.'] : [];
  const framed = w && h && inFrame / n < 0.9 ? [file ? 'Part of the body left the picture. Film from further back.' : 'Part of your body left the frame. Step back so you stay fully in view.'] : [];
  // A small, distant person's points wander, which looks like leaving the picture or bad light (a real older man far down a
  // street was told to film from further back, 31 Dec 2026). Words only: it never decides whether there is a result.
  const tall = frames.map(f => { if (![27, 28].some(i => f.px[i]?.v >= 0.5 && !gone(f.px[i]))) return null; const y = joints.map(i => f.px[i]).filter(p => p?.v >= 0.5).map(p => p.y); return y.length > 3 ? (Math.max(...y) - Math.min(...y)) / h : null; }).filter(Number.isFinite).sort((a, b) => a - b);
  const far = h && tall.length * 3 >= frames.length && tall.length && tall[tall.length >> 1] < SMALL_IN_PICTURE && (framed.length || seen.length) ? [file ? 'Too small in the picture. Film from closer, with the whole body in view.' : 'You are too far away. Come closer, with your whole body in view.'] : [];
  // Hidden mostly because they were outside the picture: that reason first, not clothing and light (31 Dec 2026).
  if (far.length) issues.push(...far); else issues.push(...(framed.length && cutOff * 2 >= hidden ? [...framed, ...seen] : [...seen, ...framed]));
  const score = Math.round(100 * Math.min(1, frames.length / minFrames) * (visOk / n) * (w && h ? inFrame / n : 1) * (view && viewOf ? Math.max(0.3, viewMatch / n) : 1) * (tooSlow ? 0.6 : 1));
  // good / fair / poor for this recording (14 Dec 2026 5/5 work (measurement)): js/measure-quality.js. The score above
  // still decides "too low to show"; the label says whether a shown result is a trackable number or practice feedback.
  const confidence = frames.length ? poseQuality(frames, { joints, kind: minFps >= 50 ? 'timing' : 'angle', fps }) : null;
  return { ok: issues.length === 0, score, issues, notes, fps: Math.round(fps), confidence };
}

/** Linear regression y = a + b·x. Returns {a, b, r2}. */
export function linearFit(xs, ys) {
  const n = xs.length; if (n < 2) return null;
  const mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  if (sxx === 0) return null;
  const b = sxy / sxx, a = my - b * mx;
  return { a, b, r2: syy ? (sxy * sxy) / (sxx * syy) : 1 };
}
