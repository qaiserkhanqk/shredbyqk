// Hold to compare (live skeleton brief v2, 26 Dec 2026): on the set summary, holding a button pauses the set's own
// recording and lays the bones over that same picture; letting go shows it without them. Drawing only, in memory only.
// The points are the ones already kept for "Watch replay" (js/move-contract.js, about 15 a second; of the face only the
// nose and ears are kept). Between two kept moments they are blended, so the bones match the paused picture and not the nearest one.
// Tests: tests/live-skeleton-ui.test.mjs, tests/live-skeleton-ui.cjs.
import { createTracker } from './live-skeleton.js';
import { createLiveRenderer } from './live-skeleton-gl.js';
import { loadSkeleton } from './skeleton3d.js';

const BLEND_MS = 150, LEAD = 60; // [J] never blend across a longer hole; how many earlier moments settle the tracker
const px = f => { const p = f.px.map(q => (q ? { x: q.x, y: q.y, v: q.visibility } : null)); if (f.w) p.world = f.w.map(q => (q ? { x: q[0], y: q[1], z: q[2] } : null)); return p; };
const mix = (a, b, k) => (a && b ? Object.fromEntries(Object.keys(a).map(i => [i, i === 'v' ? Math.min(a.v, b.v) : a[i] + (b[i] - a[i]) * k])) : null);
/** The body's points at time T (ms), or null when nothing was kept near it. */
export function pointsAt(frames, T) {
  let i = -1; for (let j = 0; j < frames.length && frames[j].t <= T; j++) i = j;
  const a = frames[i], b = frames[i + 1]; if (!a || !b || b.t - a.t > BLEND_MS || b.gapBefore) return null;
  const k = (T - a.t) / (b.t - a.t), A = px(a), B = px(b), out = A.map((p, j) => mix(p, B[j], k));
  if (A.world && B.world) out.world = A.world.map((p, j) => mix(p, B.world[j], k)); return { i, px: out };
}
/** The drawing for time T, through the same checks as the live one. Null: not clear enough to draw. */
export function frameAt(manifest, frames, T, size) {
  const at = pointsAt(frames, T); if (!at) return null;
  const tr = createTracker(manifest, { path: 'workout' });
  for (const f of frames.slice(Math.max(0, at.i - LEAD), at.i + 1)) if (f.t < T) tr.push(px(f), f.t, size);
  const f = tr.push(at.px, T, size); if (!f?.ok) return null;
  for (const s of Object.values(f.segs)) s.alpha = 1; return f; // a still picture: nothing to fade in
}

/** video: the recording. button: held to show the bones. rec: { t0, w, h } the recording's start and the picture's size. */
export function createCompare({ video, button, note, frames, rec, mirrored = false, unclear = '', load = loadSkeleton, make = createLiveRenderer }) {
  const doc = video.ownerDocument, canvas = doc.createElement('canvas'); let R = null, sk = null, held = false, dead = false, busy = null;
  canvas.className = 'cmp-bones'; canvas.setAttribute('aria-hidden', 'true'); canvas.style.visibility = 'hidden'; if (mirrored) canvas.style.transform = 'scaleX(-1)'; video.after(canvas);
  const ready = () => (busy ||= load({ lod: 'medium' }).then(s => { if (dead) return; sk = s; R = make(canvas, s.glb, { onLost: () => { R = null; hide(); } }); }).catch(e => console.warn('[live skeleton] compare', e?.message || e)));
  const hide = () => { held = false; canvas.style.visibility = 'hidden'; button.setAttribute('aria-pressed', 'false'); };
  async function show() {
    if (held || dead) return; held = true; button.setAttribute('aria-pressed', 'true'); note.textContent = ''; video.pause(); await ready();
    if (!held || dead) return; // let go while the bones were loading
    const f = R && frameAt(sk.manifest, frames, rec.t0 + video.currentTime * 1000, rec); if (!f) { note.textContent = unclear; return; }
    const k = Math.min(globalThis.devicePixelRatio || 1, 2), w = video.offsetWidth, h = video.offsetHeight; canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    Object.assign(canvas.style, { left: video.offsetLeft + 'px', top: video.offsetTop + 'px', width: w + 'px', height: h + 'px' });
    // Then moved by whatever is left between the two boxes: which ancestor it is placed against depends on the page's styles.
    const a = video.getBoundingClientRect(), b = canvas.getBoundingClientRect(); canvas.style.left = video.offsetLeft + a.left - b.left + 'px'; canvas.style.top = video.offsetTop + a.top - b.top + 'px';
    R.draw(f, rec); canvas.style.visibility = 'visible';
  }
  const key = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) e.type === 'keydown' ? show() : hide(); } };
  const on = [['pointerdown', show], ['pointerup', hide], ['pointercancel', hide], ['pointerleave', hide], ['blur', hide], ['contextmenu', e => e.preventDefault()], ['keydown', key], ['keyup', key]];
  on.forEach(([k, f]) => button.addEventListener(k, f)); video.addEventListener('play', hide);
  return { get shown() { return canvas.style.visibility === 'visible'; }, destroy() { if (dead) return; hide(); dead = true; on.forEach(([k, f]) => button.removeEventListener(k, f)); video.removeEventListener('play', hide); try { R?.destroy(); } catch {} canvas.remove(); } };
}
