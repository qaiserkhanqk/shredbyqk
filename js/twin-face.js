// The member's own face on their twin (twin on Home, QK 27 Dec 2026). Everything here runs on the phone: nothing is sent
// anywhere, and this file imports no network, sync or AI module (tests/twin-look.test.mjs). From one front photo:
//   1. the face finder (js/skinface.js, on the phone) gives face points;
//   2. fit() lays them over the mesh, bends the head to match within limits, and says where each head point falls in the
//      picture; 3. the picture is cropped to the face, evened out and blended into matching skin.
// Only that small crop is kept (js/twin-store.js), never the photo itself. A likeness, not a scan.
import { TIES, OVAL, BROWS, LIDS, LIPS } from './twin-face-points.js';
export const TEX = 768, ROOM = 1.75, BEND = 0.026, RIM = 0.006, ROUND = 0.026; // the picture kept, in pixels; how much wider than the face it is, so the hair is in it [J]; the furthest a head point may move, in metres [J]; how far inside the jaw line the photo is trusted, and how far past it that is carried [J]

/** Where the tied face points are on this body: Map id → [x, y, z] in metres. */
export const meshPoints = pos => new Map(TIES.map(([id, a, b, c, u, w]) => [id, [0, 1, 2].map(k => pos[a * 3 + k] * u + pos[b * 3 + k] * w + pos[c * 3 + k] * (1 - u - w))]));
/** The turn, size and shift that best lay points a over points b: [p, q, tx, ty] with x' = p·x − q·y + tx, y' = q·x + p·y + ty. */
export function lay(a, b) {
  const n = a.length, m = p => [p.reduce((s, v) => s + v[0], 0) / n, p.reduce((s, v) => s + v[1], 0) / n], A = m(a), B = m(b); let s = 0, c = 0, d = 0;
  a.forEach((p, i) => { const x = p[0] - A[0], y = p[1] - A[1], X = b[i][0] - B[0], Y = b[i][1] - B[1]; s += x * X + y * Y; c += x * Y - y * X; d += x * x + y * y; });
  const p = s / d, q = c / d; return [p, q, B[0] - p * A[0] + q * A[1], B[1] - q * A[0] - p * A[1]];
}
/** A smooth field through known moves at known points (biharmonic spline, r). */
function field(pts, moves) {
  const n = pts.length, M = pts.map((p, i) => [...pts.map((q, j) => Math.hypot(p[0] - q[0], p[1] - q[1]) + (i === j ? 1e-5 : 0)), ...moves[i]]);
  for (let i = 0; i < n; i++) { let b = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[b][i])) b = r; [M[i], M[b]] = [M[b], M[i]]; const d = M[i][i] || 1e-12; for (let r = 0; r < n; r++) if (r !== i) { const k = M[r][i] / d; if (k) for (let c = i; c < n + 2; c++) M[r][c] -= k * M[i][c]; } }
  const w = M.map((r, i) => [r[n] / r[i], r[n + 1] / r[i]]); return (x, y) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const d = Math.hypot(x - pts[i][0], y - pts[i][1]); a += w[i][0] * d; b += w[i][1] * d; } return [a, b]; };
}
const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How far inside an outline a point is (negative outside), and the nearest place on the outline. */
function inside(poly, x, y) { let hit = false, d = Infinity, at = null; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i], [bx, by] = poly[j]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit; const l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0; const h = Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)); if (h < d) { d = h; at = [ax + t * (bx - ax), ay + t * (by - ay)]; } } return [hit ? d : -d, at]; }
/**
 * Lay a picture's face points over a body. at: { id: [x, y] } in picture units, 0 to 1, y down.
 * → { pos (head bent to match), uv: (u, v, how much) for each point } ; the body's other points are untouched.
 */
export function fit(body, { pos, joints }, at, { ownHair = false, swept = false } = {}) { // swept: the short hair combed up and back [J: 3 cm]
  // ownHair: no drawn hair on top, so let the photo run on into the member's own
  const mesh = meshPoints(pos), ids = TIES.map(t => t[0]).filter(i => at[i]), pic = ids.map(i => [at[i][0], -at[i][1]]), flat = ids.map(i => mesh.get(i).slice(0, 2)), L = lay(pic, flat);
  const put = ([x, y]) => [L[0] * x - L[1] * y + L[2], L[1] * x + L[0] * y + L[3]], want = pic.map(put), f = field(flat, want.map((w, i) => [w[0] - flat[i][0], w[1] - flat[i][1]]));
  const k = L[0] ** 2 + L[1] ** 2, back = (X, Y) => { const x = X - L[2], y = Y - L[3]; return [(L[0] * x + L[1] * y) / k, -(-L[1] * x + L[0] * y) / k]; };
  const oval = OVAL.map(i => mesh.get(i).slice(0, 2)), out = Float32Array.from(pos), uv = new Float32Array(body.points * 3), z0 = joints.head[2] + 0.005, cx = joints.eyeL[0] + joints.eyeR[0], ey = joints.eyeL[1];
  const bend = (id, paint) => { const p = body.parts.find(x => x.id === id); if (!p) return; for (let i = p.v[0]; i < p.v[0] + p.v[1]; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (y < ey - 0.16 || Math.abs(x - cx) > 0.13) continue; const m = f(x, y), front = ease(z0 - 0.07, z0 + 0.03, z), low = ease(ey - 0.158, ey - 0.112, y), high = 1 - ease(ey + 0.07, ey + 0.115, y), len = Math.hypot(...m), cap = len > BEND ? BEND / len : 1, g = front * low * high * cap;
    out[i * 3] += m[0] * g; out[i * 3 + 1] += m[1] * g; if (!paint) continue; 
    // Past the edge of the face the photo shows hair or background, so the last bit of the member's own skin or beard is mirrored round and fades out, but never over the ears.
    const [d, edge] = inside(oval, x, y), q = [x, y]; if (d < RIM) { const a = cx / 2 - edge[0], b = ey - 0.045 - edge[1], l = Math.hypot(a, b) || 1, in2 = RIM + (RIM - d) * 0.7; q[0] = edge[0] + a / l * in2; q[1] = edge[1] + b / l * in2; } const n = d < RIM ? f(q[0], q[1]) : m, nl = Math.hypot(...n), far = nl > 0.02 ? 0.02 / nl : 1, [u, v] = back(q[0] + n[0] * far, q[1] + n[1] * far), top = ease(ey - 0.004, ey + 0.024, y), ear = ease(ey - 0.085, ey - 0.05, y) * (1 - ease(ey + 0.02, ey + 0.05, y)), own = ease(-ROUND + (ROUND - 0.007) * ear, -0.002, d) * ease(z0 - 0.05 + 0.035 * ear, z0 - 0.015 + 0.025 * ear, z), hair = top * ease(z0 - 0.045, z0 + 0.012, z) * ease(0.085, 0.066, Math.abs(x - cx)); uv[i * 3] = u; uv[i * 3 + 1] = v; uv[i * 3 + 2] = Math.max(own, ownHair ? hair : 0) * (u > 0.01 && u < 0.99 && v > 0.01 && v < 0.99 ? 1 : 0); } }; // above the brows the photo runs on into the member's own hair
  bend(body.parts.some(p => p.id === 'skinM') ? 'skinM' : 'skin', true); for (const id of ['brows', 'lashes', 'hairShort', 'hairTied', 'hairLong', 'scarf']) bend(id, false); { const p = swept && body.parts.find(x => x.id === 'hairShort'); if (p) for (let i = p.v[0]; i < p.v[0] + p.v[1]; i++) { const g = ease(ey + 0.055, ey + 0.115, pos[i * 3 + 1]) * ease(z0 - 0.09, z0 + 0.045, pos[i * 3 + 2]); out[i * 3 + 1] += 0.030 * g; out[i * 3 + 2] += 0.006 * g; } }
  // the eyeballs stay round: they only move with their sockets
  const eyes = body.parts.find(p => p.id === 'eyes'), J = { ...joints }; for (const [side, sg] of [['eyeL', 1], ['eyeR', -1]]) { const e = joints[side], m = f(e[0], e[1]), len = Math.hypot(...m), c = len > BEND ? BEND / len : 1; for (let i = eyes.v[0]; i < eyes.v[0] + eyes.v[1]; i++) if (pos[i * 3] * sg > 0) { out[i * 3] += m[0] * c; out[i * 3 + 1] += m[1] * c; const [u, v] = back(pos[i * 3] + m[0], pos[i * 3 + 1] + m[1]); uv[i * 3] = u; uv[i * 3 + 1] = v; uv[i * 3 + 2] = 1; } J[side] = [e[0] + m[0] * c, e[1] + m[1] * c, e[2]]; }
  return { pos: out, joints: J, uv };
}
/* ---------- The picture ---------- */
const rgb = c => `rgb(${c.map(v => Math.round(v * 255)).join(',')})`, shade = (c, k) => c.map(v => Math.max(0, Math.min(1, v * k)));
const trace = (g, pts, close = true) => { g.beginPath(); pts.forEach(([x, y], i) => { const n = pts[(i + 1) % pts.length]; if (!i) g.moveTo((x + (close ? pts.at(-1)[0] : x)) / 2, (y + (close ? pts.at(-1)[1] : y)) / 2); g.quadraticCurveTo(x, y, (x + n[0]) / 2, (y + n[1]) / 2); }); if (close) g.closePath(); };
/** Brows, lashes and lips for the twin without a photo. at: face points on a TEX × TEX picture. */
export function paintNeutral(g, at, { skin = [0.72, 0.56, 0.46], hair = [0.10, 0.08, 0.07], brow = 0.8, lip = 0.55, beard = 0 } = {}) {
  const P = i => at[i], soft = (n, f) => { g.save(); g.filter = `blur(${n}px)`; f(); g.restore(); }; g.fillStyle = rgb(skin); g.fillRect(0, 0, TEX, TEX);
  soft(16, () => { g.fillStyle = rgb([Math.min(1, skin[0] * 1.03), skin[1] * 0.86, skin[2] * 0.84]); g.globalAlpha = 0.35; for (const i of [205, 425]) { g.beginPath(); g.ellipse(P(i)[0], P(i)[1] - 10, 38, 26, 0, 0, 7); g.fill(); } });
  if (beard) soft(9, () => { g.globalAlpha = beard; g.fillStyle = rgb(hair); g.beginPath(); [132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361].forEach((i, n) => (n ? g.lineTo(...P(i)) : g.moveTo(...P(i)))); [425, 327, 2, 98, 205].forEach(i => g.lineTo(...P(i))); g.fill(); });
  soft(2.2, () => { g.globalAlpha = lip; g.fillStyle = rgb([skin[0] * 0.86, skin[1] * 0.60, skin[2] * 0.60]); trace(g, LIPS.slice(0, 20).map(P)); g.fill(); });
  soft(1, () => { g.globalAlpha = 0.45; g.strokeStyle = rgb(shade(skin, 0.38)); g.lineWidth = 2.4; g.beginPath(); [78, 13, 308].forEach((i, n) => (n ? g.lineTo(...P(i)) : g.moveTo(...P(i)))); g.stroke(); });
  for (const b of BROWS) soft(2.4, () => { g.globalAlpha = brow; g.fillStyle = rgb(shade(hair, 1.25)); trace(g, b.map(P)); g.fill(); });
  for (const e of LIDS) soft(1.3, () => { g.globalAlpha = 0.8; g.strokeStyle = rgb(shade(hair, 0.8)); g.lineWidth = 4.5; const top = [e[0], ...e.slice(9).reverse(), e[8]]; g.beginPath(); top.forEach((i, n) => (n ? g.lineTo(...P(i)) : g.moveTo(...P(i)))); g.stroke(); g.globalAlpha = 0.25; g.lineWidth = 3; g.beginPath(); e.slice(0, 9).forEach((i, n) => (n ? g.lineTo(...P(i)) : g.moveTo(...P(i)))); g.stroke(); });
}
/** The box round a face with some room: { x, y, s } in the picture's pixels. points: 478 of { x, y }, 0 to 1. */
export function boxOf(points, w, h) { const o = OVAL.map(i => [points[i].x * w, points[i].y * h]), xs = o.map(p => p[0]), ys = o.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys), s = Math.max(b - a, d - c) * ROOM; return { x: (a + b) / 2 - s / 2, y: (c + d) / 2 - s * 0.57, s }; }
/** Is this photo good enough? '' or why not: 'none', 'small', 'turned'. */
export function problem(points, w, h) { if (!points || points.length < 468) return 'none'; const b = boxOf(points, w, h); if (b.s < 127 * ROOM) return 'small'; const n = points[1], l = points[454], r = points[234], k = (n.x - r.x) / ((l.x - r.x) || 1e-9); return k < 0.34 || k > 0.66 ? 'turned' : ''; } // [J] 0.5 is straight on
const near = (d, x, y, r = 5) => { const t = [0, 0, 0]; let n = 0; for (let j = Math.round(y - r); j <= y + r; j++) for (let i = Math.round(x - r); i <= x + r; i++) if (i >= 0 && j >= 0 && i < TEX && j < TEX) { const k = (j * TEX + i) * 4; for (let c = 0; c < 3; c++) t[c] += d[k + c] / 255; n++; } return n ? t.map(v => v / n) : null; };
/** Where to look for a face: the whole photo, then closer squares, middle and upper parts first. A tall phone screenshot or a
 *  full-body photo leaves the face too small for the finder to see at once. [x, y, w, h] in photo pixels. */
export function windows(w, h) {
  const out = [[0, 0, w, h]], m = Math.min(w, h);
  for (const k of [1, 0.6, 0.36]) { const s = Math.round(m * k), row = (len, at) => { const n = Math.ceil((len - s) / (s / 2)) + 1; return Array.from({ length: Math.max(1, n) }, (_, i) => (n > 1 ? Math.round((len - s) * i / (n - 1)) : 0)).sort((a, b) => Math.abs(a + s / 2 - at) - Math.abs(b + s / 2 - at)); }; if (k === 1 && w === h) continue; for (const y of row(h, h * 0.36)) for (const x of row(w, w / 2)) out.push([x, y, s, s]); }
  return out.slice(0, 30);
}
/** Finds the face, then looks once more at just that part in full detail. draw([x, y, w, h]) gives a canvas; find(canvas) its points. */
export async function locate(w, h, draw, find) {
  for (const at of windows(w, h)) { const c = draw(at), pts = await find(c); if (!pts) continue; const kx = at[2] / c.width, ky = at[3] / c.height, b = boxOf(pts, c.width, c.height), s = Math.min(b.s * kx * 1.3, w, h), mid = [at[0] + (b.x + b.s / 2) * kx, at[1] + (b.y + b.s / 2) * ky];
    const near = [Math.max(0, Math.min(w - s, mid[0] - s / 2)), Math.max(0, Math.min(h - s, mid[1] - s / 2)), s, s].map(Math.round), n = draw(near), again = await find(n); return again ? { canvas: n, points: again } : { canvas: c, points: pts }; }
  return null;
}
/** The kept picture from a photo: { canvas, at, look }. The photo itself is not kept. make(w, h) gives a canvas. */
export function crop(photo, points, w, h, make) {
  const b = boxOf(points, w, h), c = make(TEX, TEX), g = c.getContext('2d', { willReadFrequently: true }), at = {}; g.drawImage(photo, b.x, b.y, b.s, b.s, 0, 0, TEX, TEX);
  for (const i of new Set([...TIES.map(t => t[0]), 468, 473])) if (points[i]) at[i] = [(points[i].x * w - b.x) / b.s, (points[i].y * h - b.y) / b.s];
  const d = g.getImageData(0, 0, TEX, TEX), px = i => at[i].map(v => v * TEX), mid = l => { const s = l.filter(Boolean).sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2]); return s[s.length >> 1]; }, skin = mid([50, 280, 205, 425, 151].map(i => near(d.data, ...px(i), 9)));
  // Even out the room's light a little, so one bright side of the photo does not stay bright as the twin turns.
  const t = make(12, 12), tg = t.getContext('2d', { willReadFrequently: true }); tg.drawImage(c, 0, 0, 12, 12); const s = make(TEX, TEX), sg = s.getContext('2d', { willReadFrequently: true }); sg.imageSmoothingQuality = 'high'; sg.drawImage(t, 0, 0, TEX, TEX); const low = sg.getImageData(0, 0, TEX, TEX).data;
  for (let i = 0; i < low.length; i += 4) { const l = (low[i] + low[i + 1] + low[i + 2]) / 3, k = Math.max(0.75, Math.min(1.35, ((skin[0] + skin[1] + skin[2]) * 85) / (l || 1))) ** 0.6; for (let q = 0; q < 3; q++) d.data[i + q] = Math.min(255, d.data[i + q] * k); } g.putImageData(d, 0, 0);
  // Hair colour: straight up from the forehead. The hair starts above point 10, never at it. When most of these places are still
  // the skin's own colour there is little or no hair, and none is guessed [J: how far apart the two colours must be, 0.16].
  const up = [0.10, 0.12, 0.14, 0.16].map(k => near(d.data, at[10][0] * TEX, (at[10][1] - k) * TEX, 7)).filter(c => c && Math.hypot(...c.map((v, i) => v - skin[i])) > 0.16), hair = up.length > 2 ? up.sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2])[0] : null;
  const iris = at[468] ? near(d.data, ...px(468), 2) : null; return { canvas: c, at, look: { skin, ...(hair ? { hair } : {}), ...(iris ? { iris: iris.map(v => v * 0.8) } : {}) } };
}
/** The no-photo face: a painted picture laid straight on the neutral head. */
export function neutral(body, points, look, make) {
  const m = meshPoints(points.pos), o = OVAL.map(i => m.get(i)), xs = o.map(p => p[0]), ys = o.map(p => p[1]), s = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1.18, x = (Math.max(...xs) + Math.min(...xs)) / 2 - s / 2, y = (Math.max(...ys) + Math.min(...ys)) / 2 + s / 2, at = {}, px = {};
  for (const [i, p] of m) { at[i] = [(p[0] - x) / s, (y - p[1]) / s]; px[i] = at[i].map(v => v * TEX); } const c = make(TEX, TEX); paintNeutral(c.getContext('2d'), px, look); return { canvas: c, at };
}
