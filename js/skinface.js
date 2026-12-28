// Skin check providers. A provider turns a photo into zone readings. This version has ONE provider, "on-device":
// MediaPipe Face Landmarker (model hosted in models/, like the pose model; runs in WASM on the phone; the photo never
// leaves the device) plus the pixel scores in js/skincheck.js.
//
// Adapter interface (so a cloud provider such as Perfect Corp's skin API can be added later behind the same calls):
//   provider = {
//     id, label,
//     onDevice: boolean,               // false → the UI must ask for consent before any photo is sent
//     landmarks(source, mode) → Promise<478 landmarks | null>   // 'VIDEO' (live guidance) or 'IMAGE'
//     analyse(imageData, landmarks) → Promise<{ zones, polygons, light }>   // same shape as skincheck.analyseFace
//   }
//   A cloud provider maps its own outputs onto ZONES/SIGNS ids (unknown signs are dropped) and must not return a
//   "skin age", hydration figure or condition name: the UI does not show those.
import { analyseFace } from './skincheck.js';

let landmarker = { VIDEO: null, IMAGE: null }, fileset = null, override = null;

async function create(mode) {
  const { FaceLandmarker, FilesetResolver } = await import('../vendor/vision_bundle.mjs');
  fileset ||= await FilesetResolver.forVisionTasks(new URL('../vendor/wasm', import.meta.url).href);
  const opts = delegate => ({ baseOptions: { modelAssetPath: new URL('../models/face_landmarker.task', import.meta.url).href, delegate }, runningMode: mode, numFaces: 1, minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  try { return await FaceLandmarker.createFromOptions(fileset, opts('GPU')); } catch { return await FaceLandmarker.createFromOptions(fileset, opts('CPU')); }
}
const get = mode => (landmarker[mode] ||= create(mode).catch(e => { landmarker[mode] = null; throw e; }));

export const onDevice = {
  id: 'on-device', label: 'On this phone', onDevice: true,
  async landmarks(source, mode = 'IMAGE', t = performance.now()) {
    if (override) return override(source, mode);
    const L = await get(mode), r = mode === 'VIDEO' ? L.detectForVideo(source, t) : L.detect(source);
    return r?.faceLandmarks?.[0] || null;
  },
  async analyse(imageData, lm, opts) { return analyseFace(imageData, lm, opts); },
};

let current = onDevice;
export const provider = () => current;
/** Swap the provider (a future cloud adapter). Pass null to go back to on-device. */
export function setProvider(p) { current = p || onDevice; }
/** Tests only: replace the face model with a function (source, mode) → landmarks. */
export function useLandmarker(fn) { override = fn; }
