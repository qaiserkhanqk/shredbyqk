// Camera release rules for the live coach and solo tests (QK one-phone brief §6, 22 Dec 2026: "release the camera on
// exit or interruption"). Pure helpers used by js/app.js so the rules can be tested without a browser.
//  - A camera granted after the person already left (a late answer to the permission prompt) is stopped at once.
//  - When the app goes to the background the camera is released, not just paused; coming back opens it again.
//  - Video files and the demo feed have no camera to release.
export function stopStream(s) {
  try { s?.getTracks?.().forEach(t => { try { t.stop(); } catch { /* already stopped */ } }); } catch { /* not a stream */ }
  return null;
}
/**
 * Open the camera the person chose (by exact facing first, then gently), unless they have left meanwhile.
 * @param media navigator.mediaDevices  @param isCurrent () => boolean, false once the session ended or was replaced
 * @returns the stream, or null when the session was no longer current (the stream is stopped before returning)
 */
export async function openCamera(media, want, facing, isCurrent = () => true) {
  if (!media?.getUserMedia) throw new Error('nocam');
  let s;
  try { s = await media.getUserMedia({ video: { ...want, facingMode: { exact: facing } }, audio: false }); }
  catch { if (!isCurrent()) return null; s = await media.getUserMedia({ video: { ...want, facingMode: facing }, audio: false }); }
  if (!isCurrent()) { stopStream(s); return null; }
  return s;
}
/** Should the camera be released now? Only a real camera session that is hidden and still holds a stream. */
export const releaseOnHide = ({ hidden, source, hasStream, done }) => !!hidden && source === 'camera' && !!hasStream && !done;
/** Does the camera need opening again on return? When it was released, ended by the system, or is muted. */
export function needsReopen(stream) {
  const tr = stream?.getVideoTracks?.()[0];
  return !tr || tr.readyState === 'ended' || !!tr.muted;
}

/* ---------- Light check before a set (one-phone brief §6: "framing and light checks", "low light") ---------- */
// [J] Judgement, no published source: a frame counts as too dark for pose tracking when its average brightness is under
// 45 of 255 AND at least 70% of its pixels are under 50. Both must hold, so a person in dark clothes in a lit room, or a
// dark wall behind them, is not called dark. The person is never shown these numbers, only "turn on a light".
export const LIGHT = Object.freeze({ meanMax: 45, darkPx: 50, darkShare: 0.7, label: '[J]' });
/** @param rgba Uint8ClampedArray of a small frame (RGBA). @returns { mean, darkShare, issue: 'dark' | null } or null when there is no picture. */
export function frameLight(rgba) {
  if (!rgba || rgba.length < 4) return null;
  let sum = 0, dark = 0, n = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) { const y = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]; sum += y; if (y < LIGHT.darkPx) dark++; n++; }
  const mean = sum / n, darkShare = dark / n;
  return { mean: Math.round(mean * 10) / 10, darkShare: Math.round(darkShare * 100) / 100, issue: mean < LIGHT.meanMax && darkShare >= LIGHT.darkShare ? 'dark' : null };
}
/** The current video frame as 32 × 18 RGBA pixels, or null. Read, used and dropped: nothing is kept. */
export function smallFrame(video, doc = globalThis.document) {
  try {
    if (!video?.videoWidth || !doc?.createElement) return null;
    const c = doc.createElement('canvas'); c.width = 32; c.height = 18;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(video, 0, 0, 32, 18);
    const d = g.getImageData(0, 0, 32, 18).data; c.width = 0; c.height = 0;
    return d;
  } catch { return null; }
}
/** Reads a small copy of the current video frame. Returns null (never throws) when the frame can't be read. */
export function videoLight(video, doc = globalThis.document) {
  try {
    if (!video?.videoWidth || !doc?.createElement) return null;
    const c = doc.createElement('canvas'); c.width = 32; c.height = 18;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(video, 0, 0, 32, 18);
    const out = frameLight(g.getImageData(0, 0, 32, 18).data); c.width = 0; c.height = 0; // free the pixels; nothing is kept
    return out;
  } catch { return null; }
}
