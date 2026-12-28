// Builds models/twin/body.bin from the MakeHuman base mesh and shape targets (both CC0 1.0; see models/twin/LICENCE.md).
// Usage: node tools/twin-body/build.mjs <folder holding makehuman/data files>. Only CC0 data is read; no MakeHuman code.
//   1. Keep the head, neck and hands of the body, and the smooth clothing layer as a fitted training suit.
//   2. Two starting bodies (women, men), young, mean of the three regional shapes; shape changes stored as offsets.
//   3. Lower the arms. The step is linear in the points, so offsets are posed exactly like the body.
//   4. Measure the closed body at each weight step: volume and waist, so the app can match a saved weight and waist.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const D = process.argv[2], rd = f => readFileSync(join(D, f), 'utf8');
const V = [], G = {}; let g = '';
for (const l of rd('3dobjs/base.obj').split('\n')) { const t = l.trim().split(/\s+/); if (t[0] === 'v') V.push(t.slice(1, 4).map(Number)); else if (t[0] === 'g') g = t[1]; else if (t[0] === 'f') (G[g] ||= []).push(t.slice(1).map(x => +x.split('/')[0] - 1)); }
const N = V.length, zero = () => new Float64Array(N * 3), base = Float64Array.from(V.flat());
const target = f => { const o = zero(); for (const l of rd('targets/' + f + '.target').split('\n')) { if (!l || l[0] === '#') continue; const [i, x, y, z] = l.trim().split(/\s+/).map(Number); o[i * 3] += x; o[i * 3 + 1] += y; o[i * 3 + 2] += z; } return o; };
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), mean3 = f => ['caucasian', 'african', 'asian'].map(r => target(`macrodetails/${r}-${f}`)).reduce((a, b) => add(a, b, 1 / 3), zero());
const S = {};
for (const [k, n] of [['f', 'female'], ['m', 'male']]) {
  const young = mean3(`${n}-young`); S[k] = { base: add(base, young) }; const u = w => target(`macrodetails/universal-${n}-young-${w}`);
  S[k].d = { heavy: u('minmuscle-maxweight'), light: u('averagemuscle-minweight'), muscle: u('maxmuscle-averageweight'), old: add(mean3(`${n}-old`), young, -1) };
}
const shared = { waistUp: target('measure/measure-waist-circ-incr'), waistDown: target('measure/measure-waist-circ-decr'), hipsUp: target('measure/measure-hips-circ-incr'), hipsDown: target('measure/measure-hips-circ-decr') };

// A softer resting mouth than the source's stern one.
{ const t = target('mouth/mouth-angles-up'); for (const k of ['f', 'm']) S[k].base = add(S[k].base, t, 0.55); }
/* ---- pose: arms down, elbows a little bent ---- */
const sk = JSON.parse(rd('rigs/default.mhskel')), W = JSON.parse(rd('rigs/default_weights.mhw')).weights;
const kids = n => [n, ...Object.keys(sk.bones).filter(b => sk.bones[b].parent === n).flatMap(kids)];
const jointOf = (P, n) => { const vs = sk.joints[n], c = [0, 0, 0]; vs.forEach(i => { for (let a = 0; a < 3; a++) c[a] += P[i * 3 + a] / vs.length; }); return c; };
const rz = a => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]], rx = a => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
const mv = (M, p) => M.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);
const steps = [];
for (const [s, sg] of [['L', 1], ['R', -1]]) { // child first, so each step carries the ones before it
  steps.push({ joint: sk.bones[`lowerarm01.${s}`].head, R: rx(-14 * Math.PI / 180), bones: kids(`lowerarm01.${s}`) });
  steps.push({ joint: sk.bones[`upperarm01.${s}`].head, R: rz(-sg * 30 * Math.PI / 180), bones: kids(`upperarm01.${s}`) });
  steps.push({ joint: sk.bones[`shoulder01.${s}`].head, R: rz(-sg * 5 * Math.PI / 180), bones: kids(`shoulder01.${s}`) });
}
for (const s of steps) { s.w = new Float64Array(N); for (const b of s.bones) for (const [i, w] of W[b] || []) s.w[i] += w; for (let i = 0; i < N; i++) s.w[i] = Math.min(1, s.w[i]); }
// The source has no joint weights for the clothing layer: each of its points takes those of the three nearest skin points.
{ const near = i => { const b = []; for (let j = 0; j < 13380; j++) { const d = (V[i][0] - V[j][0]) ** 2 + (V[i][1] - V[j][1]) ** 2 + (V[i][2] - V[j][2]) ** 2; if (b.length < 3 || d < b[2][1]) { b.push([j, d]); b.sort((x, y) => x[1] - y[1]); b.length = Math.min(3, b.length); } } return b; };
  for (const i of new Set(G['helper-tights'].flat())) { const b = near(i), t = b.reduce((q, x) => q + 1 / (x[1] + 1e-4), 0); for (const st of steps) st.w[i] = b.reduce((q, x) => q + st.w[x[0]] / (x[1] + 1e-4) / t, 0); } }
const pose = P => { const o = Float64Array.from(P); for (const s of steps) { const j = jointOf(P === o ? o : o, s.joint); for (let i = 0; i < N; i++) { const w = s.w[i]; if (!w) continue; const p = [o[i * 3] - j[0], o[i * 3 + 1] - j[1], o[i * 3 + 2] - j[2]], q = mv(s.R, p); for (let a = 0; a < 3; a++) o[i * 3 + a] += w * (q[a] - p[a]); } } return o; };

/* ---- measuring ---- */
const bodyF = G.body, vol = P => { let v = 0; for (const f of bodyF) for (let k = 1; k + 1 < f.length; k++) { const [a, b, c] = [f[0], f[k], f[k + 1]].map(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return Math.abs(v); }; // cubic decimetres = litres
const span = P => { let lo = 1e9, hi = -1e9; for (let i = 0; i < 13380; i++) { lo = Math.min(lo, P[i * 3 + 1]); hi = Math.max(hi, P[i * 3 + 1]); } return [lo, hi]; };
const hull = pts => { pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = r => { const s = []; for (const p of r) { while (s.length > 1 && c(s.at(-2), s.at(-1), p) <= 0) s.pop(); s.push(p); } s.pop(); return s; }; return [...h(pts), ...h([...pts].reverse())]; };
const girth = (P, frac) => { const [lo, hi] = span(P), y = lo + (hi - lo) * frac, pts = []; for (const f of bodyF) for (let k = 0; k < f.length; k++) { const a = f[k], b = f[(k + 1) % f.length], ya = P[a * 3 + 1], yb = P[b * 3 + 1]; if ((ya - y) * (yb - y) > 0 || ya === yb) continue; const t = (y - ya) / (yb - ya), x = P[a * 3] + t * (P[b * 3] - P[a * 3]); if (Math.abs(x) > 2.6) continue; pts.push([x, P[a * 3 + 2] + t * (P[b * 3 + 2] - P[a * 3 + 2])]); } const h = hull(pts); return h.reduce((s, p, i) => s + Math.hypot(p[0] - h[(i + 1) % h.length][0], p[1] - h[(i + 1) % h.length][1]), 0) * 10; }; // centimetres
const WAIST = 0.6; // height of the tape as a share of standing height [J], about the navel
const STEPS = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1, 1.25, 1.5], measure = {};
for (const k of ['f', 'm']) { const at = (w, x) => { let P = add(S[k].base, w < 0 ? S[k].d.light : S[k].d.heavy, Math.abs(w)); if (x) P = add(P, x > 0 ? shared.waistUp : shared.waistDown, Math.abs(x)); return P; };
  const [lo, hi] = span(S[k].base); measure[k] = { height: +((hi - lo) * 10).toFixed(2), steps: STEPS, litres: STEPS.map(w => +vol(at(w)).toFixed(2)), waist: STEPS.map(w => +girth(at(w), WAIST).toFixed(1)), waistUp: +(girth(at(0, 1), WAIST) - girth(at(0), WAIST)).toFixed(1), waistDown: +(girth(at(0), WAIST) - girth(at(0, -1), WAIST)).toFixed(1) }; }

/* ---- what is drawn: suit once smoothed, head and hands, eyes ---- */
const by = base, cen = (f, a) => f.reduce((s, i) => s + by[i * 3 + a], 0) / f.length;
const skin = bodyF.filter(f => (cen(f, 1) > 5.95 && Math.abs(cen(f, 0)) < 1.2) || Math.abs(cen(f, 0)) > 3.95); // tucked under the suit edge
const parts = [{ id: 'suit', faces: G['helper-tights'], smooth: true }, { id: 'skin', faces: skin }, { id: 'eyes', faces: [...G['helper-l-eye'], ...G['helper-r-eye']] }];
// Every drawn point is a weighted sum of source points, so one table turns any source shape into the drawn shape.
const comb = [], outParts = [], tris = [], strand = new Map(); pose.f = pose(S.f.base);
const push = m => (comb.push(m), comb.length - 1), mix = (list) => { const o = new Map(); for (const [m, k] of list) for (const [i, w] of m) o.set(i, (o.get(i) || 0) + w * k); return o; };
for (const p of parts) {
  const start = comb.length, t0 = tris.length; let F = p.faces.map(f => f.slice()), src = new Map(), pts = []; F = F.map(f => f.map(i => { if (!src.has(i)) { src.set(i, pts.length); pts.push(new Map([[i, 1]])); } return src.get(i); }));
  if (p.smooth) { // one Catmull-Clark step; open edges keep their line
    const E = new Map(), key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`), fp = F.map(f => mix(f.map(i => [pts[i], 1 / f.length]))), vf = pts.map(() => []), ve = pts.map(() => new Set());
    F.forEach((f, n) => f.forEach((a, k) => { const b = f[(k + 1) % f.length], e = key(a, b); if (!E.has(e)) E.set(e, { a, b, f: [] }); E.get(e).f.push(n); vf[a].push(n); ve[a].add(e); ve[b].add(e); }));
    const out = [], ei = new Map(); pts.forEach((m, i) => { const es = [...ve[i]].map(e => E.get(e)), open = es.filter(e => e.f.length < 2), n = es.length;
      if (open.length) out.push(open.length === 2 ? mix([[m, 0.75], ...open.map(e => [pts[e.a === i ? e.b : e.a], 0.125])]) : m);
      else out.push(mix([[m, (n - 3) / n], ...vf[i].map(f => [fp[f], 1 / (n * vf[i].length)]), ...es.flatMap(e => [[pts[e.a], 1 / (n * n)], [pts[e.b], 1 / (n * n)]])])); });
    const fi = fp.map(m => (out.push(m), out.length - 1)); for (const [k, e] of E) { ei.set(k, out.length); out.push(e.f.length < 2 ? mix([[pts[e.a], 0.5], [pts[e.b], 0.5]]) : mix([[pts[e.a], 0.25], [pts[e.b], 0.25], ...e.f.map(f => [fp[f], 0.25])])); }
    F = F.flatMap((f, n) => f.map((a, k) => [a, ei.get(key(a, f[(k + 1) % f.length])), fi[n], ei.get(key(f[(k + f.length - 1) % f.length], a))])); pts = out;
  }
  pts.forEach(push); for (const f of F) for (let k = 1; k + 1 < f.length; k++) tris.push(start + f[0], start + f[k], start + f[k + 1]);
  outParts.push({ id: p.id, v: [start, comb.length - start], i: [t0, tris.length - t0] });
}
/* ---- hair and headscarf: drawn here, not from the source. A grid swept down over the head, tied to the nearest skin. ---- */
const fixed = new Map(), HB = pose(S.m.base).map((v, i) => (v + pose.f[i]) / 2);
{ const eyeV = [...new Set(G['joint-l-eye'].flat())], eye = [0, 1, 2].map(a => eyeV.reduce((q, i) => q + HB[i * 3 + a], 0) / eyeV.length), top = Math.max(...Array.from({ length: 13380 }, (_, i) => HB[i * 3 + 1])), C = [0.004, eye[1] + 0.12, eye[2] - 1.02], headF = bodyF.filter(f => f.every(i => HB[i * 3 + 1] > eye[1] - 2.2 && Math.abs(HB[i * 3]) < 1.4));
  const T3 = headF.flatMap(f => f.slice(2).map((_, k) => [f[0], f[k + 1], f[k + 2]].map(i => [HB[i * 3], HB[i * 3 + 1], HB[i * 3 + 2]]))), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((q, v, i) => q + v * b[i], 0), cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const far = (o, d) => { let m = 0; for (const [a, b, c] of T3) { const e = sub(b, a), g = sub(c, a), h = cr(d, g), q = dot(e, h); if (Math.abs(q) < 1e-9) continue; const s = sub(o, a), u = dot(s, h) / q; if (u < -1e-5 || u > 1 + 1e-5) continue; const w = cr(s, e), v = dot(d, w) / q; if (v < -1e-5 || u + v > 1 + 1e-5) continue; const t = dot(g, w) / q; if (t > m) m = t; } return m; };
  const skinPts = [...new Set(headF.flat())], tie = p => { let b = 0, bd = 1e9; for (const i of skinPts) { const d = (HB[i * 3] - p[0]) ** 2 + (HB[i * 3 + 1] - p[1]) ** 2 + (HB[i * 3 + 2] - p[2]) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, NA = 72, cache = new Map();
  const surf = (az, el) => { const d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], r = far(C, d) || 0.9; return [d, r]; }; // az 0 is the face
  const grid = (id, NR, at) => { const start = comb.length, t0 = tris.length; for (let r = 0; r <= NR; r++) for (let c = 0; c <= NA; c++) { const p = at(r / NR, (c / NA) * 2 * Math.PI - Math.PI), i = tie(p); fixed.set(comb.length, [0, 1, 2].map(a => p[a] - HB[i * 3 + a])); strand.set(comb.length, [c / NA, r / NR]); push(new Map([[i, 1]])); }
    for (let r = 0; r < NR; r++) for (let c = 0; c < NA; c++) { const a = start + r * (NA + 1) + c, b = a + 1, d = a + NA + 1; tris.push(a, d, b, b, d, d + 1); } outParts.push({ id, v: [start, comb.length - start], i: [t0, tris.length - t0] }); };
  const line = az => { const a = Math.abs(az) * 180 / Math.PI; return (30 - 8 * sm(14, 40, a) - 30 * sm(44, 60, a) + 12 * sm(74, 88, a) - 40 * sm(102, 132, a)) * Math.PI / 180; }; // where the hair starts: forehead, temple, over the ear, nape
  const on = (az, el, out) => { const [d, r] = surf(az, el); return [0, 1, 2].map(k => C[k] + d[k] * (r + out)); };
  grid('short', 16, (v, az) => { const L = line(az), el = Math.PI / 2 + (L - Math.PI / 2) * v; return on(az, el, 0.115 * (1 - v ** 9) + 0.09 * Math.max(0, Math.sin(el)) ** 2 - 0.012 * v ** 14); });
  const fall = 2.75; grid('long', 26, (v, az) => { const a = Math.abs(az) * 180 / Math.PI, L = Math.max(line(az), -4 * Math.PI / 180), side = sm(66, 92, a), cut = 0.52, k = Math.min(1, v / cut), el = Math.PI / 2 + (L - Math.PI / 2) * k, p = on(az, el, 0.16 * (1 - (side ? 0.15 : 1) * k ** 9) + 0.09 * Math.max(0, Math.sin(el)) ** 2); if (v <= cut || !side) return p; const t = (v - cut) / (1 - cut); return [p[0] * (1 + 0.10 * t) , p[1] - fall * side * t, p[2] - 0.10 * t + (p[2] > C[2] ? -0.25 : 0.12) * t * t]; });
  grid('scarf', 26, (v, az) => { const a = Math.abs(az) * 180 / Math.PI, open = 1 - sm(38, 74, a), L = (40 * open - 40 * (1 - open)) * Math.PI / 180, cut = 0.55, k = Math.min(1, v / cut), el = Math.PI / 2 + (L - Math.PI / 2) * k, p = on(az, el, 0.13); if (v <= cut) return p; const t = (v - cut) / (1 - cut); if (open > 0.02 && t < 0.001) return p; const ne = [Math.sin(az) * (0.95 + 0.55 * t), eye[1] - 1.42 - 1.35 * t, C[2] + 0.18 + Math.cos(az) * (0.92 + 0.35 * t)]; const j = sm(0, 0.3, t); return [0, 1, 2].map(q => p[q] * (1 - j) + ne[q] * j); });
}
const draw = P => { const o = new Float64Array(comb.length * 3); comb.forEach((m, n) => { for (const [i, w] of m) for (let a = 0; a < 3; a++) o[n * 3 + a] += P[i * 3 + a] * w; }); return o; };
// joints in the drawn, posed body: where a glow sits
const JO = { head: 'joint-head', neck: 'joint-neck', eyeL: 'joint-l-eye', eyeR: 'joint-r-eye', shoulderL: 'joint-l-shoulder', shoulderR: 'joint-r-shoulder', elbowL: 'joint-l-elbow', elbowR: 'joint-r-elbow', handL: 'joint-l-hand', handR: 'joint-r-hand', hipL: 'joint-l-upper-leg', hipR: 'joint-r-upper-leg', kneeL: 'joint-l-knee', kneeR: 'joint-r-knee', ankleL: 'joint-l-ankle', ankleR: 'joint-r-ankle', chest: 'joint-spine-1', upper: 'joint-spine-2', belly: 'joint-spine-3', pelvis: 'joint-pelvis', ground: 'joint-ground' };
const jv = P => Object.keys(JO).flatMap(k => { const vs = [...new Set(G[JO[k]].flat())]; return [0, 1, 2].map(a => vs.reduce((s, i) => s + P[i * 3 + a], 0) / vs.length); });
const chunks = [], shapes = []; let off = 0;
const put = (name, P, bits) => { const D0 = draw(P); if (bits === 16) for (const [n, o] of fixed) for (let a = 0; a < 3; a++) D0[n * 3 + a] += o[a]; const d = [...D0, ...jv(P)], mx = d.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6), q = (bits === 16 ? 32767 : 127) / mx, A = bits === 16 ? Int16Array.from(d, v => Math.round(v * q)) : Int8Array.from(d, v => Math.round(v * q)); const b = Buffer.from(A.buffer); shapes.push({ name, bits, scale: 1 / q, off, n: d.length }); chunks.push(b); off += b.length; if (off & 1) { chunks.push(Buffer.alloc(1)); off++; } };
for (const k of ['f', 'm']) { const P = pose(S[k].base); put(k, P, 16); for (const [n, d] of Object.entries(S[k].d)) put(`${k}.${n}`, add(pose(add(S[k].base, d)), P, -1), 8); }
{ const P = pose(S.f.base); for (const [n, d] of Object.entries(shared)) put(n, add(pose(add(S.f.base, d)), P, -1), 8); }
// Two extra numbers a point: along the hair, or how much a suit point belongs to an arm (the waistband skips the arms).
const armW = i => Math.max(steps[1].w[i], steps[4].w[i]);
const so = off, sb = Buffer.from(Uint8Array.from(comb.flatMap((m, n) => (strand.get(n) || [n < outParts[0].v[1] ? [...m].reduce((q, [i, w]) => q + w * armW(i), 0) : 0, 0]).map(v => Math.round(Math.max(0, Math.min(1, v)) * 255))))); chunks.push(sb); off += sb.length;
const idx = Buffer.from(Uint16Array.from(tris).buffer), io = off; chunks.push(idx); off += idx.length;
if (comb.length > 65535) throw new Error('too many points');
const head = { v: 1, points: comb.length, joints: Object.keys(JO), parts: outParts, shapes, strands: { off: so, n: comb.length }, index: { off: io, n: tris.length }, measure, waistAt: WAIST, source: 'MakeHuman base mesh and targets, commit a8bc2d54, CC0 1.0' };
let h = Buffer.from(JSON.stringify(head)); h = Buffer.concat([h, Buffer.alloc((4 - (h.length % 4)) % 4, 32)]); const len = Buffer.alloc(4); len.writeUInt32LE(h.length);
writeFileSync('models/twin/body.bin', Buffer.concat([len, h, ...chunks]));
console.log(comb.length, 'points', tris.length / 3, 'triangles', ((off + h.length) / 1024).toFixed(0), 'KB'); console.log(JSON.stringify(outParts)); console.log(JSON.stringify(measure, null, 0));
