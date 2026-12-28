// Drawing for the live face scanner (js/skincheck-ui.js): the mesh that follows the face, the scan line, and one coloured
// layer per sign. Draws only: it takes the readings js/skincheck.js made and never makes one. A layer that was not read
// in this light is empty in `maps`, so nothing here can light up something that was not measured. 27 Dec 2026.
import { LM, faceFrame } from './skincheck.js';
import { SCAN } from './theme.js';

/** One colour per view, chosen to stand out on light and deep skin alike [J]. None is blue: blue is the mesh. */
const MESH = SCAN;
export const TINT = Object.freeze({ redness: [255, 72, 96], spots: [255, 190, 40], shine: [150, 255, 120], texture: [190, 130, 255] });

/** Triangle-like mesh: each landmark joined to its nearest neighbours, in face units so it is worked out once. */
export function buildMesh(lm, near = 3) {
  const n = Math.min(lm?.length || 0, 468), F = n ? faceFrame(lm, 1, 1) : null, P = []; const seen = new Set(), edges = [];
  for (let i = 0; i < n; i++) P.push(F.from(lm[i]));
  for (let i = 0; i < n; i++) {
    const best = [];
    for (let j = 0; j < n; j++) { if (i === j) continue; const d = (P[i].u - P[j].u) ** 2 + (P[i].v - P[j].v) ** 2; if (d < 1e-8) continue; if (best.length < near || d < best[best.length - 1][0]) { best.push([d, j]); best.sort((a, b) => a[0] - b[0]); if (best.length > near) best.pop(); } }
    for (const [d, j] of best) { if (d > 0.09) continue; const k = i < j ? i * 1000 + j : j * 1000 + i; if (!seen.has(k)) { seen.add(k); edges.push([i, j]); } }
  }
  return edges;
}

/** How a video of vw × vh fills a box of W × H (object-fit: cover). */
export const cover = (vw, vh, W, H) => { const k = Math.max(W / vw, H / vh); return { k, x: (W - vw * k) / 2, y: (H - vh * k) / 2 }; };

/** 0-1 for every pixel: how far inside the measured skin it is, so colour fades out at the edge instead of stopping in a line. */
function inside(maps, R = 7) {
  if (maps.inside) return maps.inside;
  const { w, h, zoneOf } = maps, on = Float32Array.from(zoneOf, z => (z >= 0 && z !== 255 ? 1 : 0)), tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  const pass = (src, dst, n, m, step, jump) => { for (let a = 0; a < m; a++) { let sum = 0; const o = a * jump; for (let k = -R; k < n; k++) { if (k + R < n) sum += src[o + (k + R) * step]; if (k - R - 1 >= 0) sum -= src[o + (k - R - 1) * step]; if (k >= 0) dst[o + k * step] = sum / (2 * R + 1); } } };
  pass(on, tmp, w, h, 1, w); pass(tmp, out, h, w, w, 1);
  for (let i = 0; i < out.length; i++) out[i] = on[i] ? Math.max(0, Math.min(1, (out[i] - 0.45) * 2.2)) : 0;
  return (maps.inside = out);
}
/** One layer as a small see-through picture. maps: { w, h, layers, zoneOf }. Dark spots keep their full size at the edge. */
export function tintLayer(maps, id, doc = globalThis.document) {
  const src = maps?.layers?.[id], c = doc.createElement('canvas'); c.width = maps.w; c.height = maps.h; if (!src) return c;
  const g = c.getContext('2d'), im = g.createImageData(maps.w, maps.h), [r, gg, b] = TINT[id], soft = id === 'spots' ? null : inside(maps);
  for (let i = 0, d = 0; i < src.length; i++, d += 4) if (src[i]) { im.data[d] = r; im.data[d + 1] = gg; im.data[d + 2] = b; im.data[d + 3] = Math.min(215, 60 + src[i] * 0.65) * Math.min(1, src[i] / 60) * (soft ? soft[i] : 1); }
  g.putImageData(im, 0, 0); return c;
}

/**
 * Places a layer picture on the face as it is NOW. rect: where the analysed crop sat in the frame (0-1); was, now:
 * landmarks then and now. Three face points fix the move, turn and size, so the colour rides on the skin between readings.
 */
function placeLayer(g, pic, rect, was, now, vw, vh, C) {
  const A = faceFrame(was, vw, vh), B = faceFrame(now, vw, vh);
  const at = (x, y) => { const q = A.from({ x: (rect.x + x / pic.width * rect.w) * vw, y: (rect.y + y / pic.height * rect.h) * vh }), p = B.to(q.u, q.v); return { x: C.x + p.x * C.k, y: C.y + p.y * C.k }; };
  const o = at(0, 0), i = at(1, 0), j = at(0, 1);
  g.save(); g.transform(i.x - o.x, i.y - o.y, j.x - o.x, j.y - o.y, o.x, o.y); g.imageSmoothingEnabled = true; g.drawImage(pic, 0, 0); g.restore();
}

/** One live frame over the video. s: { W, H, vw, vh, lm, mesh, layer: { pic, rect, lm } | null, t (ms), good, still } */
export function drawLive(g, s) {
  const { W, H, vw, vh, lm } = s; g.clearRect(0, 0, W, H);
  if (!lm) { // no face yet: the oval the instruction talks about
    g.save(); g.beginPath(); g.ellipse(W / 2, H * 0.47, W * 0.33, Math.min(H * 0.3, W * 0.45), 0, 0, 7); g.rect(W, 0, -W, H); g.fillStyle = 'rgba(6,7,8,.55)'; g.fill('evenodd'); g.restore();
    g.setLineDash([W / 40, W / 60]); g.lineWidth = W / 200; g.strokeStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(W / 2, H * 0.47, W * 0.33, Math.min(H * 0.3, W * 0.45), 0, 0, 7); g.stroke(); g.setLineDash([]); return;
  }
  const C = cover(vw, vh, W, H), at = i => ({ x: C.x + lm[i].x * vw * C.k, y: C.y + lm[i].y * vh * C.k }), oval = LM.oval.map(at);
  const path = () => { g.beginPath(); oval.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); g.closePath(); };
  // Everything but the face steps back.
  g.save(); path(); g.rect(W, 0, -W, H); g.fillStyle = 'rgba(6,7,8,.55)'; g.fill('evenodd'); g.restore();
  g.save(); path(); g.fillStyle = 'rgba(4,16,30,.2)'; g.fill(); g.restore();
  if (s.layer) { g.save(); path(); g.clip(); placeLayer(g, s.layer.pic, s.layer.rect, s.layer.lm, lm, vw, vh, C); g.restore(); }
  const ys = oval.map(p => p.y), top = Math.min(...ys), bot = Math.max(...ys), f = s.still ? 0.5 : 0.5 - 0.5 * Math.cos(s.t / 1100 * Math.PI), y = top + (bot - top) * f, band = (bot - top) * 0.16;
  const base = s.good ? 0.72 : 0.35, u = Math.max(1, W / 390);
  g.lineWidth = 1.05 * u;
  // Five brightness steps, one path each: a single stroke per line was the slowest part of the whole screen.
  const steps = [[], [], [], [], []];
  for (const [i, j] of s.mesh || []) { const a = at(i), b = at(j), n = Math.max(0, 1 - Math.abs((a.y + b.y) / 2 - y) / band); steps[Math.round(n * 4)].push(a, b); }
  // A soft dark edge under every line, so the blue shows on light skin as well as deep skin.
  g.save(); g.strokeStyle = `rgba(0,28,56,${s.good ? 0.5 : 0.25})`; g.lineWidth = 2.6 * u; g.beginPath(); for (const L of steps) for (let k = 0; k < L.length; k += 2) { g.moveTo(L[k].x, L[k].y); g.lineTo(L[k + 1].x, L[k + 1].y); } g.stroke(); g.restore();
  steps.forEach((L, n) => { if (!L.length) return; g.strokeStyle = `rgba(${MESH},${Math.min(1, base + n * 0.08).toFixed(2)})`; g.beginPath(); for (let k = 0; k < L.length; k += 2) { g.moveTo(L[k].x, L[k].y); g.lineTo(L[k + 1].x, L[k + 1].y); } g.stroke(); });
  // A dot on every second tracked point: real landmarks, never decoration placed by eye.
  g.fillStyle = `rgba(190,240,255,${s.good ? 0.95 : 0.5})`; g.beginPath(); for (let i = 0; i < Math.min(lm.length, 468); i += 2) { const p = at(i); g.rect(p.x - 1.1 * u, p.y - 1.1 * u, 2.2 * u, 2.2 * u); } g.fill();
  g.strokeStyle = s.good ? `rgba(${MESH},.95)` : 'rgba(255,255,255,.7)'; g.lineWidth = 1.8 * u; path(); g.stroke();
  if (!s.still) { // the scan line, clipped to the face
    g.save(); path(); g.clip(); const G = g.createLinearGradient(0, y - band, 0, y + band * 0.15); G.addColorStop(0, `rgba(${MESH},0)`); G.addColorStop(1, `rgba(${MESH},.3)`);
    g.fillStyle = G; g.fillRect(0, y - band, W, band); g.fillStyle = 'rgba(205,243,255,.95)'; g.fillRect(0, y, W, 1.6 * u); g.restore();
  }
}

/** The finished picture: the member's own frame, a little darker when a layer is on, with that layer and the picked areas. */
export function drawStill(g, { img, W, H, layers = [], rect, outline = [] }) {
  const k = W / img.width; g.clearRect(0, 0, W, H); g.drawImage(img, 0, 0, W, H);
  if (layers.length) { g.fillStyle = 'rgba(6,7,8,.28)'; g.fillRect(0, 0, W, H); }
  for (const p of layers) g.drawImage(p, rect.x * W, rect.y * H, rect.w * W, rect.h * H);
  g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineJoin = 'round';
  for (const pg of outline) { g.beginPath(); pg.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x * k, p.y * k)); g.closePath(); g.stroke(); }
}
