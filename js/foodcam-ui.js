// The food camera on an iPhone with LiDAR (QK, 18 Dec 2026): the same Snap button, no setting. One tap takes the
// photo and the depth together (native/ios/FoodDepthPlugin.swift): the photo goes to the usual dish recognition
// (js/foodphoto.js) and the depth measures how much food is on the plate or in the bowl (js/fooddepth.js).
// The camera runs behind the page; the page is see-through inside the camera box (html.fc-live), like the ARKit live
// view. "Use the normal camera" is always there, and any failure falls back to it.
import * as D from './fooddepth.js';

let support = null; // checked once per app start
/** True on the iPhone app with a LiDAR sensor (and the capture switch on). */
export async function depthCameraReady(cap = globalThis.Capacitor) {
  if (support !== null) return support;
  const N = D.native(cap); if (!N) return (support = false);
  try { const r = await N.supported(); support = D.canScan({ native: true, lidar: !!(r?.supported && r?.lidar) }); } catch { support = false; }
  return support;
}

/** Data URL → File, so the photo goes through the same path as a camera or gallery photo. */
export function fileFrom(dataUrl, at = Date.now()) {
  const [head, b64] = String(dataUrl).split(','), type = /data:([^;]+)/.exec(head)?.[1] || 'image/jpeg';
  const bin = atob(b64 || ''), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new File([u], 'meal.jpg', { type, lastModified: at });
}

/**
 * Opens the camera. Resolves { file, depth, depthWhy } after the shutter; 'opened' when the person tapped Normal
 * camera and onNormal opened it; 'normal' when the depth camera could not start or snap (the caller opens the normal
 * one); 'busy' when a camera sheet is already open (a second tap); null on Cancel or when the app goes to the background.
 *
 * 19 Dec 2026 (QK final brief §6, capture): the shutter works only once the camera has started (8 s limit [J], then the
 * normal camera); every scan goes through captureProblem (js/fooddepth.js: plane, frames, motion, tilt, distance,
 * confidence, whole rim with table round it). A problem is never dropped silently: the person picks Retake, or
 * "Photo only", which goes on as a photo estimate with the reason kept (depthWhy). Cancel before the camera permission
 * answers stops the camera the moment it starts.
 */
export const START_TIMEOUT_MS = 8000; // [J] long enough for the iOS camera permission prompt to be answered
export function openFoodCam({ doc = document, cap = globalThis.Capacitor, onNormal = null } = {}) {
  const N = D.native(cap);
  if (!N) return Promise.resolve('normal');
  if (doc.getElementById('fcSheet')) return Promise.resolve('busy'); // never two cameras from a double tap
  const opener = doc.activeElement;
  const box = doc.createElement('div');
  box.id = 'fcSheet'; box.className = 'fc-sheet'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Food camera');
  box.innerHTML = `
    <div id="fcCam" class="fc-cam"><span class="fc-ring" aria-hidden="true"></span></div>
    <p class="fc-tip" id="fcTip" role="status">Hold the phone about 30 cm above the food, looking straight down. Fit the whole plate or bowl, and a little table round it, inside the circle.</p>
    <div class="fc-bar" id="fcBar">
      <button type="button" class="ghost" data-fc="cancel">Cancel</button>
      <button type="button" class="fc-shutter" data-fc="snap" aria-label="Take the photo" disabled></button>
      <button type="button" class="ghost" data-fc="normal">Normal camera</button>
    </div>`;
  doc.body.appendChild(box);
  let started = false, closed = false, busy = false, last = null;
  const tip = t => { const el = doc.getElementById('fcTip'); if (el) el.textContent = t; };
  const shutter = () => box.querySelector('[data-fc="snap"]');
  const stop = async () => { doc.documentElement.classList.remove('fc-live'); if (started) { started = false; try { await N.stop(); } catch {} } };
  return new Promise(resolve => {
    const done = async v => {
      if (closed) return; closed = true;
      doc.removeEventListener('keydown', onKey); doc.removeEventListener('visibilitychange', onHide);
      await stop(); box.remove(); try { opener?.focus?.(); } catch {}
      resolve(v);
    };
    const onKey = e => { if (e.key === 'Escape') done(null); };
    const onHide = () => { if (doc.visibilityState === 'hidden') done(null); };
    doc.addEventListener('keydown', onKey); doc.addEventListener('visibilitychange', onHide);
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-fc]'); if (!b || closed) return;
      if (b.dataset.fc === 'cancel') return done(null);
      // Opened right in the tap: a file picker only opens from the tap itself, not after the camera has stopped.
      if (b.dataset.fc === 'normal') { onNormal?.(); return done(onNormal ? 'opened' : 'normal'); }
      if (b.dataset.fc === 'photo' && last) return done({ file: fileFrom(last.jpeg), depth: null, depthWhy: last.why });
      if (b.dataset.fc === 'retake') { last = null; doc.getElementById('fcRetry')?.remove(); shutter().hidden = false; shutter().disabled = false; tip('Hold still, then tap the shutter.'); return; }
      if (b.dataset.fc !== 'snap' || busy || !started) return;
      busy = true; b.disabled = true; tip('Hold still…');
      try {
        const g = await N.scan({ u: 0.5, v: 0.5, frames: 12 });
        if (closed) return;
        if (!g?.jpeg) return done('normal');
        const why = D.captureProblem(g);
        if (!why) return done({ file: fileFrom(g.jpeg), depth: g, depthWhy: null });
        // Unusable geometry or missing metadata: say why, and let the person choose.
        last = { jpeg: g.jpeg, why }; busy = false; tip(why);
        shutter().hidden = true;
        doc.getElementById('fcBar').insertAdjacentHTML('beforebegin', `<div class="btn-row" id="fcRetry"><button type="button" class="cta" data-fc="retake">Retake</button><button type="button" class="ghost" data-fc="photo">Photo only</button></div>`);
      } catch { done('normal'); }
    });
    // Start the camera inside the box once it is laid out. If it has not started in 8 s, the normal camera instead.
    (async () => {
      const el = doc.getElementById('fcCam'), r = el.getBoundingClientRect();
      const timer = setTimeout(() => { if (!started && !closed) done('normal'); }, START_TIMEOUT_MS);
      try {
        doc.documentElement.classList.add('fc-live');
        await N.start({ x: r.left, y: r.top, width: r.width, height: r.height });
        if (closed) { try { await N.stop(); } catch {} return; } // cancelled while the permission prompt was up
        started = true; const s = shutter(); if (s) { s.disabled = false; s.focus(); }
      } catch { done('normal'); } finally { clearTimeout(timer); }
    })();
    box.querySelector('[data-fc="cancel"]').focus();
  });
}
