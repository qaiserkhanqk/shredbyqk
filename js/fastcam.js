// The app picks the frame rate, not the athlete (QK, 15 Dec 2026: "If it's slow mo, the app should be able to switch it
// slow mo. App shouldn't rely on me to switch it").
//  - iPhone app: timed tests film through the native camera (native/ios/FastCameraPlugin.swift) in the camera's fastest
//    mode (240 fps on an iPhone 12) and save a file that plays at real speed. Uploads come through the native picker,
//    which copies the ORIGINAL file from Photos: for a slow-motion video, the real-speed high-frame-rate original.
//    Both arrive as a File named REAL_SPEED_PREFIX…, so the timing code knows no slow-down factor applies and never asks.
//  - Browser: the web camera is raised to the fastest rate it offers (most give 60). Uploads are read at their own frame
//    rate (js/videostep.js resolveSlow: an original high-frame-rate file is used as is). A slowed-down export can't be
//    told apart from a normal clip by its file alone, so the browser keeps an optional "it plays slowed down" choice,
//    and the jump tests also check the clock against gravity (js/jump.js).
// Pure helpers are unit tested (tests/fastcam.test.mjs).

export const REAL_SPEED_PREFIX = 'shred-realspeed-';
export const MAX_FPS = 240;

/** Modes that film fast movement and so use the fastest camera mode. Form checks, the body map and range-of-motion
 *  readings are slow movements: they keep the live camera with its voice coaching. */
export const fastMode = (mode, auto = false) => !auto && !!mode && !['form', 'bodymap', 'rom'].includes(mode);

/** True for a file the native camera or picker produced at real speed. */
export const isRealSpeed = file => typeof file?.name === 'string' && file.name.startsWith(REAL_SPEED_PREFIX);

/**
 * Slow-down factor to divide a file's media time by. A real-speed file (native camera or original from Photos) is 1,
 * whatever the optional browser choice says; otherwise the choice (1 = normal speed, 4, 8), and form checks are 1.
 */
export function uploadTimeScale(file, chosen, mode) {
  if (mode === 'form' || isRealSpeed(file)) return 1;
  const k = +chosen;
  return k === 4 || k === 8 ? k : 1;
}

/** The frame rate to ask a web camera for: its own maximum (capped at 240), or null when it doesn't say or offers ≤60. */
export function bestWebFps(caps) {
  const max = caps?.frameRate?.max;
  return Number.isFinite(max) && max > 60 ? Math.min(MAX_FPS, Math.floor(max)) : null;
}

/**
 * Same choice as the native fastestFormat(): the highest frame rate (up to 240) at 720p or more; on a tie, the size
 * closest to 1920 wide. formats: [{ width, height, maxFps }]. Returns { width, height, fps } or null.
 */
export function bestFormat(formats = []) {
  let best = null;
  for (const f of formats) {
    const w = Math.max(f.width, f.height), h = Math.min(f.width, f.height);
    if (!(h >= 720)) continue;
    const fps = Math.min(MAX_FPS, f.maxFps || 0);
    if (fps < 30) continue;
    const dist = Math.abs(w - 1920);
    if (!best || fps > best.fps + 0.5 || (Math.abs(fps - best.fps) <= 0.5 && dist < best.dist)) best = { width: f.width, height: f.height, fps, dist };
  }
  return best && { width: best.width, height: best.height, fps: best.fps };
}

/** The native plugin, inside the iPhone app only. */
export const nativeFast = () => (globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.FastCamera) || null;

/** A native result → a File the upload path reads like any other, named so isRealSpeed() knows it plays at real speed. */
async function toFile(r, fetcher = fetch) {
  const src = r.webPath || globalThis.Capacitor?.convertFileSrc?.(r.path);
  let blob; try { blob = await (await fetcher(src)).blob(); } finally { try { Promise.resolve(nativeFast()?.discard?.({ path: r.path })).catch(() => {}); } catch { /* an older build has no discard; the file is cleared at the next start */ } } // no copy of the video stays behind
  return new File([blob], `${REAL_SPEED_PREFIX}${Math.round(r.fps || 0)}fps.mov`, { type: blob.type || 'video/quicktime' });
}

/** Film with the native camera in its fastest mode. liveSkeleton draws bones over the preview only (js/live-skeleton-flags.js). Resolves a File, or rejects ('cancelled', 'camera-denied', …). */
export async function recordFast({ seconds = 10, facing = 'environment', title = '', liveSkeleton = false, label = '' } = {}) {
  const p = nativeFast(); if (!p) throw new Error('unavailable');
  return toFile(await p.record({ seconds, facing, title, ...(liveSkeleton ? { liveSkeleton: true, label } : {}) }));
}

/** Choose a video from Photos (the original file). original:false means the phone only gave the edited copy: the
 *  file then isn't marked real speed, and the usual timing checks apply. */
export async function pickFast() {
  const p = nativeFast(); if (!p) throw new Error('unavailable');
  const r = await p.pickVideo();
  if (r.original === false) {
    const f = await toFile(r);
    return new File([f], 'shred-picked.mov', { type: f.type });
  }
  return toFile(r);
}

/**
 * In the iPhone app, a tap on a video upload input opens the native picker instead, and the chosen file is handed to the
 * input's own change handler, so every existing upload flow keeps working unchanged. Inputs drawn later (sheets, cards)
 * are caught too: the listener sits on document.
 */
export const isVideoInput = el => el?.type === 'file' && /video/.test(el.accept || '');
export function routeUploads(doc = globalThis.document) {
  if (!doc || !nativeFast()) return false;
  doc.addEventListener('click', ev => {
    const input = ev.target?.closest?.('input[type=file]');
    if (!isVideoInput(input)) return;
    ev.preventDefault();
    pickFast().then(file => {
      const dt = new DataTransfer(); dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, err => { if (String(err?.message || err) !== 'cancelled') console.warn('[fastcam] pick', err); });
  }, true);
  return true;
}
