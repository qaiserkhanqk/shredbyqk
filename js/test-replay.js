// The member's own uploaded clip on the result page, with the skeleton moving on it (QK, 30 Dec 2026: "Skeleton should be
// added everywhere, no matter if it's a live video or an uploaded video"). Walking, running, jumps and the other camera
// tests. Drawing only: the points are the ones the test already read; the clip and the points stay in memory and go with
// the page. Where the bones are not clear enough nothing is drawn; plain lines only when this
// phone cannot draw bones at all (QK, 31 Dec 2026). Tests: tests/test-replay.test.mjs.
import { createTracker } from './live-skeleton.js';
import { createLiveRenderer } from './live-skeleton-gl.js';
import { loadSkeleton } from './skeleton3d.js';

const HOLE_MS = 250; // [J] nothing is drawn across a longer gap in what was read
/** The index of the last frame at or before T, or -1 when T is outside what was read. */
export function indexAt(frames, T) {
  let lo = 0, hi = frames.length - 1, i = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (frames[m].t <= T) { i = m; lo = m + 1; } else hi = m - 1; }
  return i >= 0 && T - frames[i].t <= HOLE_MS ? i : -1;
}
/** Reads forward through the frames as the clip plays; starts again after a jump back or a long jump ahead. */
export function createReader(manifest, frames, size, path = 'running') {
  let tr = null, at = -1, last = null;
  return T => {
    const i = indexAt(frames, T); if (i < 0) return { i, bones: null };
    if (!tr || i < at || i - at > 90) { tr = createTracker(manifest, { path }); at = Math.max(-1, i - 60); last = null; }
    for (; at < i;) { at++; const f = tr.push(frames[at].px, frames[at].t, size); if (f) last = f; }
    return { i, bones: last?.ok ? last : null };
  };
}
/** host: where it goes. file: the clip. frames: [{ t, px }] in real milliseconds. scale: how many times slowed the file plays. */
export function mountTestReplay(host, { file, frames, size, scale = 1, path = 'running', drawLines = null, label = 'Your video with the skeleton', load = loadSkeleton, make = createLiveRenderer }) {
  const doc = host.ownerDocument, url = URL.createObjectURL(file); let R = null, read = null, linesOnly = false, dead = false, raf = 0, wait = 0;
  host.innerHTML = '<div class="card stack"><b></b><div class="tr-stage"><video playsinline muted loop controls preload="auto"></video><canvas class="tr-bones" aria-hidden="true"></canvas><canvas class="tr-lines" aria-hidden="true"></canvas></div></div>';
  host.querySelector('b').textContent = label;
  const video = host.querySelector('video'), bones = host.querySelector('.tr-bones'), lines = host.querySelector('.tr-lines'), g = lines.getContext('2d');
  video.src = url; lines.width = bones.width = size.w; lines.height = bones.height = size.h;
  load({ lod: 'medium' }).then(s => { if (dead) return; read = createReader(s.manifest, frames, size, path); R = make(bones, s.glb, { onLost: () => { R = null; linesOnly = true; } }); if (!R) linesOnly = true; }).catch(e => { linesOnly = true; console.warn('[test replay] lines only', e?.message || e); });
  const api = { destroy() { if (dead) return; dead = true; cancelAnimationFrame(raf); clearTimeout(wait); video.pause(); video.removeAttribute('src'); URL.revokeObjectURL(url); try { R?.destroy(); } catch {} host.innerHTML = ''; host.hidden = true; } };
  const draw = () => {
    const T = video.currentTime * 1000 / (scale || 1), out = R && read ? read(T) : { i: indexAt(frames, T), bones: null };
    bones.style.visibility = out.bones ? 'visible' : 'hidden'; if (out.bones) R.draw(out.bones, size);
    g.clearRect(0, 0, size.w, size.h); if (!out.bones && linesOnly && out.i >= 0 && drawLines) drawLines(g, frames[out.i].px);
  };
  const tick = () => { if (dead) return; if (host.previousElementSibling?.hidden) return api.destroy(); // its result is gone: so is the clip
    if (!host.offsetParent) { video.pause(); wait = setTimeout(tick, 500); return; } // another page is open
    if (!video.paused || video.seeking) try { draw(); } catch (e) { console.warn('[test replay]', e?.message || e); } raf = requestAnimationFrame(tick); };
  video.addEventListener('seeked', draw); video.addEventListener('loadeddata', draw); tick();
  return api;
}
