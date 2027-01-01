// Loads MediaPipe Pose Landmarker. Runs fully on-device: no video leaves the phone.
//
// Three model sizes, same 33 landmarks:
//   lite  (~6 MB)  fastest — live coaching on older phones
//   full  (~9 MB)  more precise — default for live sessions on modern phones
//   heavy (~31 MB) most precise, slowest — used for uploaded videos and tests (gait, jump, knee test),
//                  where accuracy matters more than real-time speed.
import { PoseLandmarker, FilesetResolver } from '../vendor/vision_bundle.mjs';
import { SKELETON } from './angles.js';
import { col, rgba } from './theme.js';

const cache = {};
let fileset;

function preferredLiveModel() {
  try { const s = localStorage.getItem('qk_precision'); if (s) return s; } catch {}
  // Heuristic: phones with ≥6 logical cores handle "full" in real time comfortably.
  return (navigator.hardwareConcurrency || 4) >= 6 ? 'full' : 'lite';
}

/** True when this browser can create a WebGL context (needed by MediaPipe's GPU delegate). */
export function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

async function create(mode, model, masks = false) {
  fileset ||= await FilesetResolver.forVisionTasks(new URL('../vendor/wasm', import.meta.url).href);
  const opts = delegate => ({
    baseOptions: { modelAssetPath: new URL(`../models/pose_landmarker_${model}.task`, import.meta.url).href, delegate },
    runningMode: mode, numPoses: 1, outputSegmentationMasks: masks,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  // MediaPipe's web tasks need WebGL even with the CPU delegate: without it, creation still "succeeds" and the first
  // detect() throws "GLctx is undefined" (found in headless Firefox, 2026-11-25). Fail early with a clear reason so
  // the app can say what is wrong instead of "that file couldn't be read".
  if (!hasWebGL()) throw new Error('webgl_unavailable');
  try { return await PoseLandmarker.createFromOptions(fileset, opts('GPU')); }
  catch { return await PoseLandmarker.createFromOptions(fileset, opts('CPU')); }
}

/** @param {'lite'|'full'|'heavy'} [model] defaults to the device-appropriate live model
 *  @param masks also return the person's outline (One Scan draws its lines inside it). A tracker of its own: close it with closeLandmarker. */
export function getVideoLandmarker(model = preferredLiveModel(), { masks = false } = {}) {
  // Browser tests only (tests/video-upload.cjs): a stand-in pose model set on the page before the test runs.
  if (globalThis.__qkFakePose) return Promise.resolve(globalThis.__qkFakePose);
  const key = 'VIDEO:' + model + (masks ? ':mask' : '');
  return (cache[key] ||= create('VIDEO', model, masks).then(lm => { if (masks) keyOf.set(lm, key); return lm; }).catch(e => { delete cache[key]; throw e; }));
}
/** A tracker that has failed stays failed: every later frame throws "Graph has errors" (seen 31 Dec 2026, after one empty
 *  picture; each video after it said nobody was there until the app was restarted). Forget it, so the next one is made new. */
export async function dropLandmarker(lm) { for (const k of Object.keys(cache)) if (await Promise.resolve(cache[k]).catch(() => null) === lm) delete cache[k]; }
/** @param masks also return a person-outline mask (the posture scan reads the back's outline from it). */
export function getImageLandmarker(model = 'heavy', { masks = false } = {}) {
  const key = 'IMAGE:' + model + (masks ? ':mask' : '');
  return (cache[key] ||= create('IMAGE', model, masks).catch(e => { delete cache[key]; throw e; }));
}
/** Forget a tracker and free its memory, for one only a single screen uses. Forgotten at once: a new start in the same moment
 *  must not be handed the one being closed. */
const keyOf = new WeakMap();
export function closeLandmarker(lm) { const k = lm && keyOf.get(lm); if (!k) return; delete cache[k]; keyOf.delete(lm); try { lm.close(); } catch { /* already gone */ } }
export const liveModelName = () => preferredLiveModel();

export function drawPose(ctx, px, opts = {}) {
  const { good = col('accent'), color = good, labels = [] } = opts;
  ctx.lineWidth = Math.max(3, ctx.canvas.width / 220);
  ctx.strokeStyle = color; ctx.lineCap = 'round';
  for (const [a, b] of SKELETON) {
    if (px[a].v < 0.4 || px[b].v < 0.4) continue;
    ctx.beginPath(); ctx.moveTo(px[a].x, px[a].y); ctx.lineTo(px[b].x, px[b].y); ctx.stroke();
  }
  ctx.fillStyle = col('text');
  for (let i = 11; i < 33; i++) {
    if (px[i].v < 0.4) continue;
    ctx.beginPath(); ctx.arc(px[i].x, px[i].y, ctx.lineWidth * 1.3, 0, Math.PI * 2); ctx.fill();
  }
  const fs = Math.max(14, ctx.canvas.width / 40);
  ctx.font = `700 ${fs}px "IBM Plex Mono", ui-monospace, monospace`;
  for (const l of labels) {
    if (!l.at || l.value == null || Number.isNaN(l.value)) continue;
    const txt = l.text ?? `${Math.round(l.value)}°`;
    const w = ctx.measureText(txt).width + 12;
    ctx.fillStyle = l.bad ? rgba('bad', .92) : rgba('ink', .78);
    ctx.fillRect(l.at.x + 10, l.at.y - fs, w, fs * 1.35);
    ctx.fillStyle = l.bad ? col('on-accent') : col('text');
    ctx.fillText(txt, l.at.x + 16, l.at.y + fs * 0.1);
  }
}
