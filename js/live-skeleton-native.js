// The live skeleton over the slow-motion camera inside the iPhone app. Runs in its own small see-through page, made by
// native/ios/LiveSkeletonOverlay.swift, which sends joint positions only: liveFrame(t, w, h, points, world). Same tracker
// and renderer as the live camera (js/live-skeleton.js, js/live-skeleton-gl.js). Display only; nothing is sent back but
// "ready" and "off".
import { createTracker, createPace, isStale } from './live-skeleton.js';
import { createLiveRenderer } from './live-skeleton-gl.js';
import { loadSkeleton } from './skeleton3d.js';

const cv = document.getElementById('c'), label = document.getElementById('l');
const say = m => globalThis.webkit?.messageHandlers?.live?.postMessage(m);
let R = null, tracker = null, at = null, off = false; const pace = createPace();
const clear = () => { cv.style.visibility = 'hidden'; label.hidden = true; };
const stop = () => { if (off) return; off = true; clear(); try { R?.destroy(); } catch {} say('off'); };
window.liveFrame = (t, w, h, pts, world = null) => {
  if (off || !R) return;
  if (!pts) return clear();
  try {
    const px = pts.map(p => p || undefined); if (world) px.world = world.map(p => p || undefined);
    const f = tracker.push(px, t, { w, h }); if (!f) return;
    const now = performance.now(), gap = at == null ? NaN : now - at; at = now; if (!f.ok) return clear();
    const k = Math.min(devicePixelRatio || 1, 2), cw = Math.round(innerWidth * k), ch = Math.round(innerHeight * k);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    R.draw(f, { w, h }); if (R.lost) return stop();
    if (pace.push(gap, performance.now() - now) === 'off') return stop(); // this phone cannot keep up: film without it
    cv.style.visibility = 'visible'; label.hidden = false;
  } catch (e) { console.warn('[live skeleton]', e); stop(); }
};
setInterval(() => { if (at != null && isStale(performance.now(), at)) { at = null; clear(); } }, 80); // a frozen camera clears the bones too
clear();
loadSkeleton({ base: '/', lod: 'medium' }).then(s => { tracker = createTracker(s.manifest, { path: 'native' }); R = createLiveRenderer(cv, s.glb, { onLost: stop }); if (!R) return stop(); say('ready'); }).catch(stop);
