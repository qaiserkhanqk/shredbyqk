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

async function create(mode, model) {
  fileset ||= await FilesetResolver.forVisionTasks(new URL('../vendor/wasm', import.meta.url).href);
  const opts = delegate => ({
    baseOptions: { modelAssetPath: new URL(`../models/pose_landmarker_${model}.task`, import.meta.url).href, delegate },
    runningMode: mode, numPoses: 1,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  // MediaPipe's web tasks need WebGL even with the CPU delegate: without it, creation still "succeeds" and the first
  // detect() throws "GLctx is undefined" (found in headless Firefox, 2026-11-25). Fail early with a clear reason so
  // the app can say what is wrong instead of "that file couldn't be read".
  if (!hasWebGL()) throw new Error('webgl_unavailable');
  if (await gpuFindsPeople()) {
    try { return await PoseLandmarker.createFromOptions(fileset, opts('GPU')); } catch {}
  }
  return await PoseLandmarker.createFromOptions(fileset, opts('CPU'));
}

// Android only. Android phones have many GPU makers and drivers; on some, MediaPipe's GPU delegate starts without an
// error and then finds nobody, so the form check would never see the user (seen on the Android emulator, 2026-12-04:
// GPU found 0 people in tests/pose.jpg, CPU found the person). Once per phone and WebView version, read a small photo
// of a person (data/pose-probe.jpg) with the GPU; if it finds no one, this phone uses the CPU. iPhone and the website
// skip this and keep the GPU, as before.
let gpuCheck;
function gpuFindsPeople() {
  const C = globalThis.Capacitor;
  if (!(C && C.getPlatform && C.getPlatform() === 'android')) return Promise.resolve(true);
  const key = 'qk_pose_gpu:' + navigator.userAgent;
  try { const v = localStorage.getItem(key); if (v) return Promise.resolve(v === '1'); } catch {}
  return (gpuCheck ||= (async () => {
    const img = new Image();
    img.src = new URL('../data/pose-probe.jpg', import.meta.url).href;
    try { await img.decode(); } catch { return true; } // no probe photo: nothing learned, keep the GPU and don't remember
    let ok;
    try {
      const probe = await PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: new URL('../models/pose_landmarker_lite.task', import.meta.url).href, delegate: 'GPU' },
        runningMode: 'IMAGE', numPoses: 1,
      });
      try { ok = probe.detect(img).landmarks.length > 0; } finally { probe.close(); }
    } catch { ok = false; }
    try { localStorage.setItem(key, ok ? '1' : '0'); } catch {}
    return ok;
  })());
}

/** @param {'lite'|'full'|'heavy'} [model] defaults to the device-appropriate live model */
export function getVideoLandmarker(model = preferredLiveModel()) {
  const key = 'VIDEO:' + model;
  return (cache[key] ||= create('VIDEO', model).catch(e => { delete cache[key]; throw e; }));
}
export function getImageLandmarker(model = 'heavy') {
  const key = 'IMAGE:' + model;
  return (cache[key] ||= create('IMAGE', model).catch(e => { delete cache[key]; throw e; }));
}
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
