// Hold to compare (live skeleton brief v2, 26 Dec 2026): on the set summary, holding a button pauses the set's own
// recording and lays the bones over that same picture; letting go shows it without them. Drawing only, in memory only.
// The points are the ones already kept for "Watch replay" (js/move-contract.js, about 15 a second; of the face only the
// nose and ears are kept). Between two kept moments they are blended, so the bones match the paused picture and not the nearest one.
// Tests: tests/live-skeleton-ui.test.mjs, tests/live-skeleton-ui.cjs.
import { createTracker } from './live-skeleton.js';
import { createLiveRenderer } from './live-skeleton-gl.js';
import { loadSkeleton } from './skeleton3d.js';
import { POSE_KEEP, BIG_JOINTS as JOINTS, trunkOf } from './move-contract.js';

const BLEND_MS = 150, LEAD = 60; // [J] never blend across a longer hole; how many earlier moments settle the tracker
// 28 Dec 2026 (audit, part 4): a long set is kept at about 5 a second after its first 20 s, and those frames carry an
// `every` mark (js/move-contract.js POSE_KEEP). That spacing is the app's own thinning, not a hole, so it is blended up to
// the longest step thinning can leave. Before, the bones went missing at half the pauses of an 80 s set.
// NEAR_MS [J]: beside a hole, or at the end of the set, a kept moment may stand for the picture up to one kept step away.
// MISS [J]: and only when the body has not moved further than this share of the trunk; the same limit for a joint that
// turns too sharply between two thinned moments. Past it the app says the moment is not clear, and draws nothing.
const NEAR_MS = 1000 / POSE_KEEP.hz, MISS = 0.07;
const px = f => { const p = f.px.map(q => (q ? { x: q.x, y: q.y, v: q.visibility } : null)); if (f.w) p.world = f.w.map(q => (q ? { x: q[0], y: q[1], z: q[2] } : null)); return p; };
const mix = (a, b, k) => (a && b ? Object.fromEntries(Object.keys(a).map(i => [i, i === 'v' ? Math.min(a.v, b.v) : a[i] + (b[i] - a[i]) * k])) : null);
/** A joint's speed from frame u to the next one, v (pixels a ms), or null across a hole or when it was not kept. */
const speed = (u, v, j) => (u && v && !v.gapBefore && v.t - u.t <= POSE_KEEP.thinMaxMs && u.px[j] && v.px[j] ? ['x', 'y'].map(k => (v.px[j][k] - u.px[j][k]) / (v.t - u.t)) : null);
/** How far a straight line between frames i and i + 1 may miss a joint, as a share of the trunk: what was measured when the
 *  frames between them were thinned out (js/move-contract.js miss), or else worked out from the frames around them. */
function bend(F, i) {
  if (Number.isFinite(F[i + 1].miss)) return F[i + 1].miss; if (F[i + 1].miss != null) return Infinity;
  const [o, a, b, c] = [F[i - 1], F[i], F[i + 1], F[i + 2]], h = b.t - a.t;
  const turn = (u, v, w, j) => { const p = speed(u, v, j), q = speed(v, w, j); return p && q ? Math.hypot(q[0] - p[0], q[1] - p[1]) * h * h / (4 * (w.t - u.t)) : 0; };
  return Math.max(...JOINTS.map(j => Math.max(turn(o, a, b, j), turn(a, b, c, j)))) / trunkOf(a.px);
}
/** May frame i stand for the picture `off` ms away from it? */
function stands(F, i, off) {
  if (off === 0) return true; if (!(off <= NEAR_MS) || F[i].miss > MISS || F[i + 1]?.miss > MISS) return false;
  const v = JOINTS.flatMap(j => [speed(F[i - 1], F[i], j), speed(F[i], F[i + 1], j)]).filter(Boolean).map(q => Math.hypot(...q));
  return v.length > 0 && Math.max(...v) * off <= MISS * trunkOf(F[i].px);
}
/** The body's points at time T (ms), or null when nothing was kept near it. t: the moment they belong to; i: the frame at or before it. */
export function pointsAt(frames, T) {
  let i = -1; for (let j = 0; j < frames.length && frames[j].t <= T; j++) i = j;
  const a = frames[i], b = frames[i + 1], hole = a && b ? b.t - a.t : Infinity;
  if (hole <= (b?.every ? POSE_KEEP.thinMaxMs : BLEND_MS) && !b.gapBefore && (hole <= BLEND_MS || bend(frames, i) <= MISS)) {
    const k = (T - a.t) / hole, A = px(a), B = px(b), out = A.map((p, j) => mix(p, B[j], k));
    if (A.world && B.world) out.world = A.world.map((p, j) => mix(p, B.world[j], k)); return { i, t: T, px: out };
  }
  // Beside a hole, and at the end of the set: the kept moment itself, when it still is this picture.
  const near = a && stands(frames, i, T - a.t) ? i : b && stands(frames, i + 1, b.t - T) ? i + 1 : -1;
  return near < 0 ? null : { i: near, t: frames[near].t, px: px(frames[near]) };
}
/** The drawing for time T, through the same checks as the live one. Null: not clear enough to draw. */
export function frameAt(manifest, frames, T, size) {
  const at = pointsAt(frames, T); if (!at) return null;
  const tr = createTracker(manifest, { path: 'workout' }); let last = null;
  for (const f of frames.slice(Math.max(0, at.i - LEAD), at.i + 1)) if (f.t < at.t) last = tr.push(px(f), f.t, size) || last;
  const f = tr.push(at.px, at.t, size) || last; if (!f?.ok) return null; // no answer: the body has not moved since the last one
  for (const s of Object.values(f.segs)) s.alpha = 1; return f; // a still picture: nothing to fade in
}

const TAP_MS = 250; // [J] shorter than this is a tap, not a hold: the bones stay until the next press
/** video: the recording. button: held to show the bones, or tapped (finger, key, screen reader) to keep them, for anyone who cannot hold. rec: { t0, w, h } the recording's start and the picture's size. */
export function createCompare({ video, button, note, frames, rec, mirrored = false, unclear = '', load = loadSkeleton, make = createLiveRenderer }) {
  const doc = video.ownerDocument, canvas = doc.createElement('canvas'); let R = null, sk = null, held = false, kept = false, downAt = null, dead = false, busy = null;
  canvas.className = 'cmp-bones'; canvas.setAttribute('aria-hidden', 'true'); canvas.style.visibility = 'hidden'; if (mirrored) canvas.style.transform = 'scaleX(-1)'; video.after(canvas);
  const ready = () => (busy ||= load({ lod: 'medium' }).then(s => { if (dead) return; sk = s; R = make(canvas, s.glb, { onLost: () => { R = null; hide(); } }); }).catch(e => console.warn('[live skeleton] compare', e?.message || e)));
  const hide = () => { held = kept = false; canvas.style.visibility = 'hidden'; button.setAttribute('aria-pressed', 'false'); };
  async function show() {
    if (held || dead) return; held = true; button.setAttribute('aria-pressed', 'true'); note.textContent = ''; video.pause(); await ready();
    if (!held || dead) return; // let go while the bones were loading
    const f = R && frameAt(sk.manifest, frames, rec.t0 + video.currentTime * 1000, rec); if (!f) { hide(); note.textContent = unclear; return; }
    const k = Math.min(globalThis.devicePixelRatio || 1, 2), w = video.offsetWidth, h = video.offsetHeight; canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    Object.assign(canvas.style, { left: video.offsetLeft + 'px', top: video.offsetTop + 'px', width: w + 'px', height: h + 'px' });
    // Then moved by whatever is left between the two boxes: which ancestor it is placed against depends on the page's styles.
    const a = video.getBoundingClientRect(), b = canvas.getBoundingClientRect(); canvas.style.left = video.offsetLeft + a.left - b.left + 'px'; canvas.style.top = video.offsetTop + a.top - b.top + 'px';
    R.draw(f, rec); canvas.style.visibility = 'visible';
  }
  const press = e => { if (kept) { downAt = null; return hide(); } downAt = e?.timeStamp ?? null; return show(); };
  const release = e => { if (held && downAt != null && e?.timeStamp - downAt < TAP_MS) kept = true; else hide(); };
  const away = () => { if (!kept) hide(); }; // a finger lifted after a tap also "leaves" the button
  const key = e => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) return e.type === 'keydown' ? press(e) : release(e); };
  let touched = -Infinity; const finger = e => { touched = e?.timeStamp ?? -Infinity; return press(e); };
  const reader = e => { if (e.detail !== 0 || e.timeStamp - touched < 700) return; if (held) return hide(); kept = true; return show(); }; // a screen reader's press: a click with no finger
  const on = [['pointerdown', finger], ['pointerup', release], ['pointercancel', hide], ['pointerleave', away], ['blur', away], ['contextmenu', e => e.preventDefault()], ['keydown', key], ['keyup', key], ['click', reader]];
  // Kept bones belong to one picture: they go when it plays, moves or changes size.
  const film = [[video, 'play'], [video, 'seeking'], [globalThis, 'resize']].filter(([x]) => x.addEventListener);
  on.forEach(([k, f]) => button.addEventListener(k, f)); film.forEach(([x, k]) => x.addEventListener(k, hide));
  return { get shown() { return canvas.style.visibility === 'visible'; }, destroy() { if (dead) return; hide(); dead = true; on.forEach(([k, f]) => button.removeEventListener(k, f)); film.forEach(([x, k]) => x.removeEventListener(k, hide)); try { R?.destroy(); } catch {} canvas.remove(); } };
}
