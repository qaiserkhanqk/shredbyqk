// Blue mesh over the standing body in One Scan (js/onescan-ui.js), 31 Dec 2026. The body's version of the face mesh in
// js/skinfx.js: same colour, same scan line, the person stays in natural colour.
// It is a DRAWING. The lines are laid inside the person's outline from the pose model and curved so they look wrapped
// round the body. Nothing here measures a surface, a size or a posture, and it must never be described as if it did. It
// returns nothing to the scan. Numbers marked [J] are our judgement for the look. Tests: tests/bodymesh.test.mjs.
import { SCAN } from './theme.js';

export const MESH = Object.freeze({
  cols: 144,      // [J] the outline is kept this many cells across: enough for fingers-wide edges, cheap to go through
  mix: 0.55,      // [J] share of the newest outline in the kept one, so its edge doesn't shimmer
  cell: 1 / 13,   // [J] distance between lines, as a share of the trunk's length
  bulge: 0.16,    // [J] how far a row dips in the middle, as a share of its half-width
  staleMs: 400,   // [J] lines are gone this long after the last outline
  on: 0.5,
});

/** The outline from the pose model (0-1 per pixel, w × h) as a small grid, mixed with the one before. */
export function toGrid(data, w, h, prev = null, cols = MESH.cols) {
  const gw = Math.min(cols, w), gh = Math.max(2, Math.round(h * gw / w)), a = new Float32Array(gw * gh), keep = prev && prev.w === gw && prev.h === gh ? prev.a : null;
  for (let y = 0; y < gh; y++) { const row = Math.min(h - 1, Math.floor((y + 0.5) * h / gh)) * w; for (let x = 0; x < gw; x++) { const v = data[row + Math.min(w - 1, Math.floor((x + 0.5) * w / gw))], i = y * gw + x; a[i] = keep ? keep[i] + (v - keep[i]) * MESH.mix : v; } }
  return { a, w: gw, h: gh };
}
/** Where the person is along one row of the picture: [[from, to], …] in picture pixels, edges read between cells. */
export function spansAt(grid, y, W, H, least = 0) {
  const { a, w, h } = grid, gy = y / H * h - 0.5, y0 = Math.floor(gy), f = gy - y0; if (y0 < 0 || y0 + 1 >= h) return [];
  const at = x => a[y0 * w + x] * (1 - f) + a[(y0 + 1) * w + x] * f, px = x => (x + 0.5) * W / w, out = []; let from = null, was = 0;
  for (let x = 0; x < w; x++) {
    const v = at(x);
    if (v >= MESH.on && from == null) from = x === 0 ? 0 : px(x - 1 + (MESH.on - was) / (v - was));
    else if (v < MESH.on && from != null) { const to = px(x - 1 + (was - MESH.on) / (was - v)); if (to - from >= least) out.push([from, to]); from = null; }
    was = v;
  }
  if (from != null && W - from >= least) out.push([from, W]);
  return out;
}
/** The outline without anything that is not joined to the person: a chair, a second person further off. null: nobody there. */
export function personOnly(grid, x, y, W, H) {
  const { a, w, h } = grid, out = new Float32Array(w * h), cx = Math.floor(x / W * w), cy = Math.floor(y / H * h), todo = [];
  // Start from the middle of the trunk, or the nearest part of the outline on that row (a side view leans).
  for (let d = 0; d < w / 8 && !todo.length; d++) for (const c of [cx - d, cx + d]) if (c >= 0 && c < w && cy >= 0 && cy < h && a[cy * w + c] >= MESH.on) { todo.push(cy * w + c); break; }
  if (!todo.length) return null; const seen = new Uint8Array(w * h); seen[todo[0]] = 1;
  while (todo.length) { const i = todo.pop(), c = i % w; out[i] = a[i]; if (a[i] < MESH.on) continue; // the soft edge is kept, and stops there
    for (const [yes, j] of [[c > 0, i - 1], [c < w - 1, i + 1], [i >= w, i - w], [i < w * (h - 1), i + w]]) if (yes && !seen[j]) { seen[j] = 1; todo.push(j); } }
  return { a: out, w, h };
}
/** The edge of the outline as short lines [x1, y1, x2, y2, …] in picture pixels (marching squares, every second cell). */
export function outlineOf(grid, W, H, by = 2) {
  const { a, w, h } = grid, out = [], X = x => (x + 0.5) * W / w, Y = y => (y + 0.5) * H / h, cut = (p, q) => (MESH.on - p) / (q - p);
  for (let y = 0; y + by < h; y += by) for (let x = 0; x + by < w; x += by) {
    const A = a[y * w + x], B = a[y * w + x + by], C = a[(y + by) * w + x + by], D = a[(y + by) * w + x], on = v => v >= MESH.on, p = [];
    if (on(A) !== on(B)) p.push([x + by * cut(A, B), y]); if (on(B) !== on(C)) p.push([x + by, y + by * cut(B, C)]);
    if (on(D) !== on(C)) p.push([x + by * cut(D, C), y + by]); if (on(A) !== on(D)) p.push([x, y + by * cut(A, D)]);
    for (let i = 0; i + 1 < p.length; i += 2) out.push(X(p[i][0]), Y(p[i][1]), X(p[i + 1][0]), Y(p[i + 1][1]));
  }
  return out;
}
const ok = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
/**
 * The mesh for one frame, or null when there is no outline or no trunk to size it by.
 * → { lines: [x1, y1, x2, y2, …], edge: the same for the outline, dots: [x, y, …], top, bottom } in picture pixels.
 * px: the pose points; only the shoulders and hips are used, to set the spacing and to make the lines travel with the body.
 */
export function buildBodyMesh(grid, px, W, H) {
  if (!grid || ![11, 12, 23, 24].every(i => ok(px?.[i]))) return null;
  const sx = (px[11].x + px[12].x) / 2, sy = (px[11].y + px[12].y) / 2, trunk = Math.hypot(sx - (px[23].x + px[24].x) / 2, sy - (px[23].y + px[24].y) / 2);
  if (!(trunk > H * 0.05)) return null;
  grid = personOnly(grid, sx + ((px[23].x + px[24].x) / 2 - sx) / 2, sy + ((px[23].y + px[24].y) / 2 - sy) / 2, W, H); if (!grid) return null;
  const cell = trunk * MESH.cell, step = cell * 0.87, first = Math.ceil(-sy / step), last = Math.floor((H - sy) / step), lines = [], dots = []; let above = [], top = Infinity, bottom = -Infinity;
  for (let r = first; r <= last; r++) {
    const y = sy + r * step, row = spansAt(grid, y, W, H, cell * 0.35).map(([a, b]) => {
      const half = (b - a) / 2, m = (a + b) / 2, n = Math.max(1, Math.round(2 * half * 1.25 / cell)), pts = [], odd = Math.abs(r) % 2;
      // Even steps round a tube, seen from the front: close together at the sides, wide in the middle. Every second row is
      // moved half a step, which is what turns squares into triangles.
      const put = u => { const s = Math.sin(u * Math.PI / 2); pts.push({ x: m + half * s, y: y + half * MESH.bulge * (1 - s * s) }); };
      put(-1); for (let k = odd ? 0.5 : 1; k < n; k++) put(2 * k / n - 1); put(1);
      return { a, b, pts };
    });
    for (const s of row) {
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      s.pts.forEach((p, i) => { if (i) lines.push(s.pts[i - 1].x, s.pts[i - 1].y, p.x, p.y); if (i && i < s.pts.length - 1) dots.push(p.x, p.y); });
      for (const q of above) {
        if (Math.min(q.b, s.b) - Math.max(q.a, s.a) <= 0) continue; // another limb
        for (const p of s.pts.slice(1, -1)) { // joined to the two nearest points in the row above
          const near = q.pts.map(z => [Math.abs(z.x - p.x), z]).sort((i, j) => i[0] - j[0]).slice(0, 2);
          for (const [d, z] of near) if (d < cell * 1.6) lines.push(z.x, z.y, p.x, p.y);
        }
      }
    }
    above = row;
  }
  return lines.length ? { lines, edge: outlineOf(grid, W, H), dots, top, bottom } : null;
}

/** Draws one frame. s: { W, H, t (ms), good: the set-up is right, still: no movement wanted }. Same look as the face mesh. */
export function drawBodyMesh(g, mesh, { W, H, t = 0, good = false, still = false }) {
  if (!mesh) return;
  const { lines, edge, dots, top, bottom } = mesh, tall = bottom - top, y = top + tall * (still ? 0.5 : 0.5 - 0.5 * Math.cos(t / 1600 * Math.PI)), band = tall * 0.12, u = Math.max(1, Math.max(W, H) / 1000), base = good ? 0.5 : 0.24;
  const run = a => { for (let i = 0; i < a.length; i += 4) { g.moveTo(a[i], a[i + 1]); g.lineTo(a[i + 2], a[i + 3]); } };
  g.save(); g.lineCap = 'round';
  // A soft dark edge under the lines, so the blue shows on light clothes as well as dark ones.
  g.strokeStyle = `rgba(0,28,56,${good ? 0.34 : 0.18})`; g.lineWidth = 2.4 * u; g.beginPath(); run(lines); run(edge); g.stroke();
  const steps = [[], [], [], [], []]; // one stroke per brightness: a stroke per line was the slowest part of the face mesh
  for (let i = 0; i < lines.length; i += 4) { const n = still ? 0 : Math.max(0, 1 - Math.abs((lines[i + 1] + lines[i + 3]) / 2 - y) / band); steps[Math.round(n * 4)].push(lines[i], lines[i + 1], lines[i + 2], lines[i + 3]); }
  g.lineWidth = 1.05 * u;
  steps.forEach((a, n) => { if (!a.length) return; g.strokeStyle = `rgba(${SCAN},${Math.min(1, base + n * 0.12).toFixed(2)})`; g.beginPath(); run(a); g.stroke(); });
  g.fillStyle = `rgba(190,240,255,${good ? 0.8 : 0.4})`; g.beginPath(); for (let i = 0; i < dots.length; i += 2) g.rect(dots[i] - 0.9 * u, dots[i + 1] - 0.9 * u, 1.8 * u, 1.8 * u); g.fill();
  g.strokeStyle = good ? `rgba(${SCAN},.95)` : 'rgba(255,255,255,.6)'; g.lineWidth = 1.8 * u; g.beginPath(); run(edge); g.stroke();
  g.restore();
}
