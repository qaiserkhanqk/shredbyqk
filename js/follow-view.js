// A wide uploaded video on an upright phone (31 Dec 2026): it sat as a small strip in a tall black box. The picture is
// enlarged until it fills the box, as far as the whole person still fits, and moves with them. Drawing only: the
// tracker reads the video itself, never what is shown. Pure; app.js applies the answer to the picture's own layer.
export const SEEN = 0.3, EASE = 0.12, FIT = 0.92; // [J]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** px: landmarks in video pixels ({x, y, v}); W, H: video size; vw, vh: box size on screen; prev: the last answer.
 *  → { z, x, y } for "translate(x px, y px) scale(z)" about the centre, or null when nothing needs enlarging. */
export function follow(px, { W, H, vw, vh, prev = null } = {}) {
  if (!(W > 0 && H > 0 && vw > 0 && vh > 0)) return null;
  const r = Math.min(vw / W, vh / H), max = Math.min(vw / (W * r), 1) * vh / (H * r); // enlarge until the height is filled
  if (!(W > H) || max < 1.15) return null;
  const on = (px || []).filter(p => p && p.v >= SEEN && p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H);
  if (on.length < 6) return prev || { z: 1, x: 0, y: 0 };
  const xs = on.map(p => p.x), ys = on.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = (y1 - y0) * 0.12;
  const z = clamp(Math.min(FIT * vw / ((x1 - x0 + 2 * pad) * r), FIT * vh / ((y1 - y0 + 2 * pad) * r)), 1, max);
  // Where the person's middle is from the picture's middle, on screen; never past the picture's own edge.
  const lim = (size, box) => Math.max(0, (size * r * z - box) / 2), to = { z, x: clamp(-((x0 + x1) / 2 - W / 2) * r * z, -lim(W, vw), lim(W, vw)), y: clamp(-((y0 + y1) / 2 - H / 2) * r * z, -lim(H, vh), lim(H, vh)) };
  if (!prev) return to;
  const e = k => prev[k] + (to[k] - prev[k]) * EASE; return { z: e('z'), x: e('x'), y: e('y') };
}
/** Size unit for words drawn on the picture: 1 = one screen pixel's worth of canvas, so 14 units read as about 14 px. */
export const screenUnit = ({ W, H, vw, vh, z = 1 }) => (W > 0 && H > 0 && vw > 0 && vh > 0 ? 1 / (Math.min(vw / W, vh / H) * z) : 1);
