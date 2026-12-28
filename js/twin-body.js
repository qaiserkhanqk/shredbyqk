// The member's own body shape (twin on Home, QK 27 Dec 2026). Pure: no DOM, no storage, no clock. Reads the packed mesh
// (models/twin/person.bin, built by tools/twin-body/person.mjs from CC0 MakeHuman data) and turns saved measurements into
// a shape. Used by Home's twin and by "then and now". It draws what was saved and never an "ideal" beside it.
//   • Weight and height choose the body whose measured volume matches; a saved waist then adjusts the middle.
//   • Nothing saved, or the member should not be shown a size (js/twin-look.js decides): the neutral starting body.
export const DENSITY = 1.01; // [J] kilograms in a litre of body, for matching a weight to the mesh's volume
export const LIMIT = Object.freeze({ low: -1, high: 1.5, waist: 1.6, old: 0.9 }); // [J] past these the mesh stops looking like a person

export function parseBody(buf) {
  const len = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), at = 4 + len; if (h.v !== 2) throw new Error('unknown body file');
  const shapes = {}; for (const s of h.shapes) shapes[s.name] = { scale: s.scale, d: s.bits === 16 ? new Int16Array(buf.slice(at + s.off, at + s.off + s.n * 2)) : new Int8Array(buf, at + s.off, s.n) };
  const idx = new Uint16Array(buf.slice(at + h.index.off, at + h.index.off + h.index.n * 2));
  return { ...h, shapes, idx, uv: new Uint16Array(buf.slice(at + h.uv.off, at + h.uv.off + h.points * 4)), weld: new Uint16Array(buf.slice(at + h.weld.off, at + h.weld.off + h.points * 2)) };
}
/** Where y falls between the measured steps (rising lists), carried on past the ends and then limited. */
function solve(xs, ys, y, lo, hi) {
  let i = 0; while (i < ys.length - 2 && ys[i + 1] < y) i++;
  return Math.max(lo, Math.min(hi, xs[i] + (y - ys[i]) / ((ys[i + 1] - ys[i]) || 1) * (xs[i + 1] - xs[i])));
}
const lerpAt = (xs, ys, x) => { let i = 0; while (i < xs.length - 2 && xs[i + 1] < x) i++; return ys[i] + (x - xs[i]) / (xs[i + 1] - xs[i]) * (ys[i + 1] - ys[i]); };
const ok = (v, a, b) => (Number.isFinite(v) && v >= a && v <= b ? v : null);
/**
 * Which shape. m: { sex: 'female' | 'male' | null, age, heightCm, weightKg, waistCm }. Unknown values stay neutral.
 * → { women: 0 to 1, size, waist, old, from: which saved values were used, limited: a value was past what the mesh can show }
 */
export function shapeFor(body, m = {}) {
  const women = m.sex === 'female' ? 1 : m.sex === 'male' ? 0 : 0.5, from = []; if (women !== 0.5) from.push('sex');
  const F = body.measure.f, M = body.measure.m, mid = k => F[k].map((v, i) => v * women + M[k][i] * (1 - women)), H = F.height * women + M.height * (1 - women);
  const h = ok(m.heightCm, 120, 220), w = ok(m.weightKg, 30, 250), waist = ok(m.waistCm, 45, 200), age = ok(m.age, 18, 100); let size = 0, belt = 0, limited = false;
  if (h) from.push('height');
  if (h && w) { const litres = w / DENSITY / (h / H) ** 3, free = solve(F.steps, mid('litres'), litres, -9, 9); size = Math.max(LIMIT.low, Math.min(LIMIT.high, free)); limited = Math.abs(free - size) > 0.05; from.push('weight'); }
  if (h && waist) { const want = waist / (h / H), diff = want - lerpAt(F.steps, mid('waist'), size), per = diff > 0 ? F.waistUp * women + M.waistUp * (1 - women) : F.waistDown * women + M.waistDown * (1 - women), free = diff / per; belt = Math.max(-LIMIT.waist, Math.min(LIMIT.waist, free)); limited ||= Math.abs(free - belt) > 0.05; from.push('waist'); }
  const old = age == null ? 0 : Math.max(0, Math.min(LIMIT.old, (age - 30) / 55)); if (age != null) from.push('age');
  return { women, size, waist: belt, old, from, limited };
}
/** The points of a shape: { pos: Float32Array (metres, feet at 0), joints: { name: [x, y, z] } }. */
export function pointsFor(body, s) {
  const n = body.shapes.f.d.length, o = new Float32Array(n), add = (name, k) => { if (!k) return; const { d, scale } = body.shapes[name], q = scale * k; for (let i = 0; i < n; i++) o[i] += d[i] * q; };
  for (const [k, w] of [['f', s.women], ['m', 1 - s.women]]) { add(k, w); add(`${k}.${s.size < 0 ? 'light' : 'heavy'}`, w * Math.abs(s.size)); add(`${k}.old`, w * s.old); add(`${k}.muscle`, w * (s.muscle || 0)); }
  add(s.waist < 0 ? 'waistDown' : 'waistUp', Math.abs(s.waist));
  let lo = Infinity; const P = body.points * 3; for (let i = 1; i < P; i += 3) if (o[i] < lo) lo = o[i];
  for (let i = 0; i < n; i++) o[i] = (o[i] - (i % 3 === 1 ? lo : 0)) / 10;
  const joints = {}; body.joints.forEach((k, i) => { joints[k] = [o[P + i * 3], o[P + i * 3 + 1], o[P + i * 3 + 2]]; });
  return { pos: o.subarray(0, P), joints };
}
/** Smooth normals. weld: points that are one point on the body, split only because the picture has a seam there. */
export function normalsOf(pos, idx, weld = null) {
  if (weld) { const w = Uint32Array.from(idx, i => weld[i]); let m = 0; for (const i of w) if (i > m) m = i; const p = new Float32Array((m + 1) * 3); for (let i = 0; i < weld.length; i++) for (let a = 0; a < 3; a++) p[weld[i] * 3 + a] = pos[i * 3 + a]; const q = normalsOf(p, w), o = new Float32Array(pos.length); for (let i = 0; i < weld.length; i++) for (let a = 0; a < 3; a++) o[i * 3 + a] = q[weld[i] * 3 + a]; return o; }
  const n = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { n[i] += x; n[i + 1] += y; n[i + 2] += z; } }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}
