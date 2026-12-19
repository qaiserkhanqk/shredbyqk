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
 * Opens the camera. Resolves { file, depth } after the shutter (depth may be null when the table wasn't found: the
 * photo still counts); 'opened' when the person tapped Normal camera and onNormal opened it; 'normal' when the depth
 * camera could not start or snap (the caller opens the normal one); null on Cancel.
 */
export function openFoodCam({ doc = document, cap = globalThis.Capacitor, onNormal = null } = {}) {
  const N = D.native(cap);
  if (!N) return Promise.resolve('normal');
  doc.getElementById('fcSheet')?.remove();
  const box = doc.createElement('div');
  box.id = 'fcSheet'; box.className = 'fc-sheet'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Food camera');
  box.innerHTML = `
    <div id="fcCam" class="fc-cam"><span class="fc-ring" aria-hidden="true"></span></div>
    <p class="fc-tip" id="fcTip" role="status">Hold the phone about 30 cm above the food, looking straight down. Keep the plate or bowl inside the circle. Snap a katori or bowl empty once and the app learns its shape.</p>
    <div class="fc-bar">
      <button type="button" class="ghost" data-fc="cancel">Cancel</button>
      <button type="button" class="fc-shutter" data-fc="snap" aria-label="Take the photo"></button>
      <button type="button" class="ghost" data-fc="normal">Normal camera</button>
    </div>`;
  doc.body.appendChild(box);
  let started = false, busy = false;
  const stop = async () => { doc.documentElement.classList.remove('fc-live'); if (started) { started = false; try { await N.stop(); } catch {} } };
  return new Promise(resolve => {
    const done = async v => { doc.removeEventListener('keydown', onKey); await stop(); box.remove(); resolve(v); };
    const onKey = e => { if (e.key === 'Escape') done(null); };
    doc.addEventListener('keydown', onKey);
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-fc]'); if (!b || busy) return;
      if (b.dataset.fc === 'cancel') return done(null);
      // Opened right in the tap: a file picker only opens from the tap itself, not after the camera has stopped.
      if (b.dataset.fc === 'normal') { onNormal?.(); return done(onNormal ? 'opened' : 'normal'); }
      busy = true; b.disabled = true; doc.getElementById('fcTip').textContent = 'Hold still…';
      try {
        const g = await N.scan({ u: 0.5, v: 0.5, frames: 12 });
        if (!g?.jpeg) return done('normal');
        const usable = g.heights && !D.scanProblem(g);
        done({ file: fileFrom(g.jpeg), depth: usable ? g : null, depthWhy: usable ? null : (D.scanProblem(g) || 'no depth') });
      } catch { done('normal'); }
    });
    // Start the camera inside the box once it is laid out.
    (async () => {
      const el = doc.getElementById('fcCam'), r = el.getBoundingClientRect();
      try { doc.documentElement.classList.add('fc-live'); await N.start({ x: r.left, y: r.top, width: r.width, height: r.height }); started = true; }
      catch { done('normal'); }
    })();
    box.querySelector('[data-fc="snap"]').focus();
  });
}
