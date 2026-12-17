// "Map me first" (QK, 2026-11-30): sitting on a chair and moving it was counted as reps. Before any set on the real
// camera, the person stands in front of it, whole body in view, for ~1.5 s. That map (their proportions) is then used to
// ignore frames where the "skeleton" doesn't match them (a chair, a shadow, someone walking past).
// Pure functions; tests/lockon.test.mjs.
import { viewOf } from './angles.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) });
export const LOCK_FRAMES = 45, LOCK_VIS = 0.6, MISMATCH = 0.4;
const KEY = [0, 11, 12, 23, 24, 25, 26, 27, 28];
const NEAR = { left: [0, 11, 23, 25, 27], right: [0, 12, 24, 26, 28] };

/** Whole body in view (head to ankles, inside the picture) and standing up straight. */
export function standingInView(px, w = Infinity, h = Infinity) {
  if (!px?.length) return { ok: false, why: 'none' };
  const inside = p => p.x >= 0 && p.y >= 0 && p.x <= w && p.y <= h;
  const seen = ids => ids.every(i => px[i] && px[i].v >= LOCK_VIS && inside(px[i]));
  // Side-on (the set-up most exercises ask for), the far side is hidden behind the body and gets low visibility, so it
  // never locked (audit 2026-12-06). Side-on, the side facing the camera is enough; facing the camera, both sides.
  let sh, hip, kn, an;
  if (seen(KEY)) { sh = mid(px[11], px[12]); hip = mid(px[23], px[24]); kn = mid(px[25], px[26]); an = mid(px[27], px[28]); }
  else {
    const near = Object.values(NEAR).find(ids => seen(ids));
    if (!near || viewOf(px) !== 'side') return { ok: false, why: 'view' };
    [, sh, hip, kn, an] = near.map(i => px[i]);
  }
  const T = dist(sh, hip) || 1;
  // Standing: head above shoulders above hips above knees above ankles, and knees well below the hips.
  const ordered = px[0].y < sh.y && sh.y < hip.y && hip.y < kn.y && kn.y < an.y;
  if (!ordered || (kn.y - hip.y) / T < 0.6) return { ok: false, why: 'stand' };
  return { ok: true };
}

/**
 * One frame of the map-me-first count. A frame that isn't clear takes a few frames off instead of starting again, so a
 * flicker of low confidence on one joint doesn't restart the 1.5 s (synthetic check 2026-12-10, side-on with ordinary
 * pose noise: mapping took up to 18 s because any single unclear frame reset it). Walking away still empties it fast.
 */
export const LOCK_MISS = 4;
export const lockStep = (n, ok) => (ok ? n + 1 : Math.max(0, n - LOCK_MISS));

/** This person's proportions, as multiples of their torso length (side or front view). */
export function proportions(px) {
  const T = dist(mid(px[11], px[12]), mid(px[23], px[24])) || 1;
  const side = (a, b) => Math.max(dist(px[a], px[b]), dist(px[a + 1], px[b + 1])) / T;
  // standH: hips above the ankles when standing, in torso lengths. A rep of a standing lift has to get back near this.
  const hip = mid(px[23], px[24]), an = mid(px[27], px[28]);
  return { thigh: side(23, 25), shin: side(25, 27), upperArm: side(11, 13), standH: (an.y - hip.y) / T };
}

/** A frame worth counting from: no segment more than 40% longer than the mapped body (shorter is just foreshortening). */
export function plausible(ref, px) {
  if (!ref) return true;
  const T = dist(mid(px[11], px[12]), mid(px[23], px[24])) || 1;
  const too = (k, a, b) => [[a, b], [a + 1, b + 1]].some(([i, j]) => px[i]?.v >= 0.5 && px[j]?.v >= 0.5 && dist(px[i], px[j]) / T > ref[k] * (1 + MISMATCH));
  return !(too('thigh', 23, 25) || too('shin', 25, 27) || too('upperArm', 11, 13));
}
