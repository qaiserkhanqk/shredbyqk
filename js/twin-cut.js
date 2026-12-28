// The member's own photo, cut out from its background (QK, 27 Dec 2026: "Yes, the real me"). Pure helpers, no page, no network.
// Their pixels are never redrawn, reshaped, smoothed or recoloured: only what is NOT them is removed. The person mask and the
// 33 body points come from the pose model already in the app (js/pose.js), on the phone.
//   problem(points, w, h, light)  what is wrong with a photo, or ''; HARD ones cannot be used
//   cleanMask(mask, w, h)         one person, no loose islands
//   sharpen(mask, rgba, w, h)     the soft mask pulled to the real edges in the photo (guided filter, He et al. 2010)
//   boxOf(mask, w, h)             where the person is
//   jointsOf(points)              the places js/twin-look.js lights, from their own body points
export const TALL = 1280; // the tallest picture kept, in pixels [J]
export const MONTH = 28 * 864e5; // when a new photo is offered [J]
export const HARD = Object.freeze(['none', 'dark']); // nothing usable; the others can be kept if the member wants
const SEEN = 0.5; // [J] how sure the model must be that a point is there
const at = (p, i) => p[i] && (p[i].visibility ?? 1) >= SEEN && p[i].x > 0 && p[i].x < 1 && p[i].y > 0 && p[i].y < 1;

/** points: 33 of { x, y (0 to 1), visibility }; light: mean brightness of the person, 0 to 1. */
export function problem(points, w, h, light = 0.5) {
  if (!points || points.length < 33) return 'none'; if (light < 0.10) return 'dark'; // [J]
  const p = points, body = [11, 12, 23, 24].filter(i => at(p, i)); if (body.length < 2 || !(at(p, 11) || at(p, 12))) return 'none';
  const top = Math.min(...[0, 2, 5, 7, 8].map(i => p[i].y)), ear = Math.abs(p[7].x - p[8].x) * w; if (top < 0.01 || !at(p, 0)) return 'head';
  if (!(at(p, 27) && at(p, 28)) || Math.max(p[31]?.y ?? 0, p[32]?.y ?? 0) > 0.995) return 'feet';
  if ([15, 16].some(i => p[i].x < 0.005 || p[i].x > 0.995)) return 'sides';
  const tall = (Math.max(p[27].y, p[28].y) - top) * h; if (tall < h * 0.45) return 'far'; // [J]
  const wide = Math.abs(p[11].x - p[12].x) * w; if (wide < tall * 0.13 || ear < 1) return 'turned'; // [J]
  return '';
}
/** What to say, plainly, and what to do about it. */
export const SAY = Object.freeze({ none: 'I cannot see you. Step into the picture.', dark: 'Too dark. Turn on a light or face a window.', head: 'Your head is cut off. Step back.', feet: 'Your feet are cut off. Step back.', sides: 'Your arms are cut off. Step back.', far: 'Too far away. Come closer.', turned: 'Face the camera.', '': 'Good. Stand still.' });

/** Mean brightness of the person, 0 to 1. */
export function lightOf(rgba, mask) { let s = 0, n = 0; for (let i = 0; i < mask.length; i += 7) if (mask[i] > 0.6) { s += rgba[i * 4] * 0.299 + rgba[i * 4 + 1] * 0.587 + rgba[i * 4 + 2] * 0.114; n++; } return n ? s / n / 255 : 0; }

/** Keeps the largest connected person and anything touching it. mask: Float32Array 0 to 1. */
export function cleanMask(mask, w, h, cut = 0.35) {
  const id = new Int32Array(w * h), stack = new Int32Array(w * h); let best = 0, size = 0, n = 0;
  for (let s = 0; s < mask.length; s++) { if (id[s] || mask[s] < cut) continue; n++; let top = 0, c = 0; stack[top++] = s; id[s] = n; while (top) { const i = stack[--top], x = i % w; c++; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < mask.length && !id[j] && mask[j] >= cut) { id[j] = n; stack[top++] = j; } } if (c > size) { size = c; best = n; } }
  const out = Float32Array.from(mask); for (let i = 0; i < out.length; i++) if (id[i] && id[i] !== best) out[i] = 0; return out;
}
/** Mean over a square around each point, in constant time a point. */
function blur(a, w, h, r) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) { let s = 0; const k = y * w; for (let x = -r; x < w; x++) { if (x + r < w) s += a[k + x + r]; if (x - r - 1 >= 0) s -= a[k + x - r - 1]; if (x >= 0) t[k + x] = s / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1); } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { if (y + r < h) s += t[(y + r) * w + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * w + x]; if (y >= 0) o[y * w + x] = s / (Math.min(h - 1, y + r) - Math.max(0, y - r) + 1); } }
  return o;
}
/** The model's mask is soft (it works at 256 pixels). This moves its edge to the edge the photo really has. */
export function sharpen(mask, rgba, w, h, r = Math.max(3, Math.round(Math.max(w, h) / 110)), eps = 0.0008) {
  const n = w * h, g = new Float32Array(n), gg = new Float32Array(n), gm = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = (rgba[i * 4] * 0.299 + rgba[i * 4 + 1] * 0.587 + rgba[i * 4 + 2] * 0.114) / 255; g[i] = v; gg[i] = v * v; gm[i] = v * mask[i]; }
  const G = blur(g, w, h, r), M = blur(mask, w, h, r), A = blur(gm, w, h, r), V = blur(gg, w, h, r), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = (A[i] - G[i] * M[i]) / (V[i] - G[i] * G[i] + eps); A[i] = a; b[i] = M[i] - a * G[i]; }
  const a2 = blur(A, w, h, r), b2 = blur(b, w, h, r), out = new Float32Array(n);
  // Only the uncertain rim may move: deep inside stays solid and far outside stays empty, whatever the background looks like.
  for (let i = 0; i < n; i++) { const m = M[i]; const q = m > 0.97 ? 1 : m < 0.03 ? 0 : a2[i] * g[i] + b2[i], t = Math.max(0, Math.min(1, (q - 0.38) / 0.34)); out[i] = t * t * (3 - 2 * t); }
  return out;
}
/** → { x, y, w, h, cut: the person runs out of the bottom of the photo } in pixels, or null. */
export function boxOf(mask, w, h, pad = 0.015) {
  let a = w, b = -1, c = h, d = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x] > 0.4) { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; }
  if (b < 0) return null; const p = Math.round(Math.max(w, h) * pad), x = Math.max(0, a - p), y = Math.max(0, c - p); return { x, y, w: Math.min(w, b + p + 1) - x, h: Math.min(h, d + p + 1) - y, cut: d >= h - 3 };
}
/** The member's points moved into the cut-out: [x, y, seen] with x and y 0 to 1. flip: the photo was a mirror picture. */
export const pointsIn = (points, w, h, box, flip = false) => { const swap = i => (i < 1 ? i : i < 7 ? (i < 4 ? i + 3 : i - 3) : i % 2 ? i + 1 : i - 1); return points.map((_, i) => { const p = points[flip ? swap(i) : i], x = (p.x * w - box.x) / box.w; return [+(flip ? 1 - x : x).toFixed(4), +((p.y * h - box.y) / box.h).toFixed(4), at(points, flip ? swap(i) : i) ? 1 : 0]; }); };
const mid = (a, b, t = 0.5) => a.map((v, i) => (i === 3 ? Math.min(v, b[3]) : v + (b[i] - v) * t));
/**
 * Named places for js/twin-look.js, in metres-like units (x to the viewer's right, y up), so its sizes fit any photo.
 * → { J: name → [x, y, z, seen], unit: how many picture heights one metre is, ratio }
 */
export function jointsOf(pts, w, h) {
  const r = w / h, P = i => [pts[i][0] * r, 1 - pts[i][1], 0, pts[i][2]], two = (a, b) => mid(P(a), P(b)), sh = two(11, 12), hip = two(23, 24), torso = Math.hypot(sh[0] - hip[0], sh[1] - hip[1]) || 0.3, unit = torso / 0.50; // [J] shoulder to hip is about half a metre
  const J = {}, put = (n, v) => { J[n] = [v[0] / unit, v[1] / unit, 0, v[3]]; }; for (const [n, l, q] of [['shoulder', 11, 12], ['elbow', 13, 14], ['hand', 15, 16], ['hip', 23, 24], ['knee', 25, 26], ['ankle', 27, 28]]) { put(n + 'L', P(l)); put(n + 'R', P(q)); }
  put('head', P(0)); put('neck', mid(sh, P(0), 0.35)); put('chest', mid(sh, hip, 0.24)); put('upper', mid(sh, hip, 0.3)); put('belly', mid(sh, hip, 0.72)); return { J, unit, ratio: r };
}
/** Where a signal sits on the picture: [{ x, y (0 to 1), r (share of the height), seen }]. */
export const spotsOn = (sig, body, placeOf) => sig.spots.map(([n, r, , up = 0]) => { const p = placeOf(body.J, n); return { x: p[0] * body.unit / body.ratio, y: 1 - (p[1] + up) * body.unit, r: r * body.unit * 0.8, seen: p[3] === undefined || p[3] > 0.5 }; });
/** First and newest photo at least two weeks apart, or null. Two real photos only; nothing in between is made up. */
export const thenNow = list => { const l = [...list].sort((a, b) => a.at - b.at); return l.length > 1 && l.at(-1).at - l[0].at >= 14 * 864e5 ? { then: l[0], now: l.at(-1) } : null; };
export const due = (list, now = Date.now()) => list.length > 0 && now - Math.max(...list.map(x => x.at)) >= MONTH;
/** Around the edge a photo pixel is part person, part wall. Those rim pixels take the nearest colour of the person, and the wall itself is wiped, so no room, face or paper behind the member is kept. Pixels inside the member are untouched. */
export function wipe(rgba, alpha, w, h) {
  const n = w * h, solid = new Float32Array(n); for (let i = 0; i < n; i++) solid[i] = alpha[i] > 0.97 ? 1 : 0; const r = Math.max(2, Math.round(Math.max(w, h) / 220)), S = blur(solid, w, h, r), c = new Float32Array(n);
  for (let k = 0; k < 3; k++) { for (let i = 0; i < n; i++) c[i] = solid[i] * rgba[i * 4 + k]; const C = blur(c, w, h, r); for (let i = 0; i < n; i++) if (!solid[i]) rgba[i * 4 + k] = S[i] > 0.004 ? C[i] / S[i] : alpha[i] > 0.02 ? rgba[i * 4 + k] : 24; }
  for (let i = 0; i < n; i++) rgba[i * 4 + 3] = 255; return rgba;
}
