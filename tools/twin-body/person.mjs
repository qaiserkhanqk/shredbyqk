// Builds models/twin/person.bin: a realistic man and woman, dressed, from MakeHuman data (all CC0 1.0; models/twin/LICENCE.md).
// Usage: node tools/twin-body/person.mjs <makehuman/data folder> <unpacked asset packs folder>. No MakeHuman code is used.
//   Clothes, hair, eyes, lashes and brows are tied to the body by the source (three body points and an offset), so they are
//   refitted to every shape. Skin that the clothes cover is left out of the file.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const D = process.argv[2], A = process.argv[3], rd = f => readFileSync(join(D, f), 'utf8');
const V = [], VT = [], G = {}, GT = {}; let g = '';
for (const l of rd('3dobjs/base.obj').split('\n')) { const t = l.trim().split(/\s+/); if (t[0] === 'v') V.push(t.slice(1, 4).map(Number)); else if (t[0] === 'vt') VT.push(t.slice(1, 3).map(Number)); else if (t[0] === 'g') g = t[1]; else if (t[0] === 'f') { (G[g] ||= []).push(t.slice(1).map(x => +x.split('/')[0] - 1)); (GT[g] ||= []).push(t.slice(1).map(x => +x.split('/')[1] - 1)); } }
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
/* ---- pose: standing tall, arms relaxed at the sides ---- */
const sk = JSON.parse(rd('rigs/default.mhskel')), W = JSON.parse(rd('rigs/default_weights.mhw')).weights;
const kids = n => [n, ...Object.keys(sk.bones).filter(b => sk.bones[b].parent === n).flatMap(kids)];
const jointOf = (P, n) => { const vs = sk.joints[n], c = [0, 0, 0]; vs.forEach(i => { for (let a = 0; a < 3; a++) c[a] += P[i * 3 + a] / vs.length; }); return c; };
const rz = a => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]], rx = a => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
const mv = (M, p) => M.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);
const about = ([x, y, z], a) => { const c = Math.cos(a), q = Math.sin(a), t = 1 - c; return [[t * x * x + c, t * x * y - q * z, t * x * z + q * y], [t * x * y + q * z, t * y * y + c, t * y * z - q * x], [t * x * z - q * y, t * y * z + q * x, t * z * z + c]]; }, steps = [];
for (const [s, sg] of [['L', 1], ['R', -1]]) { // child first, so each step carries the ones before it
  for (const [b, deg] of [[`lowerarm02.${s}`, 13], [`wrist.${s}`, 13]]) steps.push({ joint: sk.bones[b].head, along: [sk.bones[`lowerarm01.${s}`].head, sk.bones[`wrist.${s}`].head], deg: -sg * deg, bones: kids(b) }); // palms to the thighs
  steps.push({ joint: sk.bones[`lowerarm01.${s}`].head, R: rx(30 * Math.PI / 180), bones: kids(`lowerarm01.${s}`) });
  steps.push({ joint: sk.bones[`upperarm01.${s}`].head, R: rz(-sg * 27 * Math.PI / 180), bones: kids(`upperarm01.${s}`) });
  steps.push({ joint: sk.bones[`shoulder01.${s}`].head, R: rz(-sg * 5 * Math.PI / 180), bones: kids(`shoulder01.${s}`) });
}
for (const s of steps) { s.w = new Float64Array(N); for (const b of s.bones) for (const [i, w] of W[b] || []) s.w[i] += w; for (let i = 0; i < N; i++) s.w[i] = Math.min(1, s.w[i]); }

/* ---- things worn: read from the packs ---- */
const asset = (kind, id) => { const t = readFileSync(join(A, kind, id, `${id}.mhclo`), 'utf8').split('\n'), o = { id, ref: [], drop: new Set(), scale: {}, v: [], vt: [], f: [], ft: [] }; let mode = '';
  for (const raw of t) { const l = raw.trim(), q = l.split(/\s+/); if (!l || l[0] === '#') continue; if (/^[xyz]_scale/.test(l)) { o.scale[l[0]] = q.slice(1).map(Number); continue; } if (q[0] === 'verts') { mode = 'v'; continue; } if (q[0] === 'delete_verts') { mode = 'd'; continue; } if (/^[a-z]/i.test(l)) { continue; }
    if (mode === 'v') { const n = q.map(Number); o.ref.push(n.length < 6 ? [n[0], n[0], n[0], 1, 0, 0, 0, 0, 0] : [...n, 0, 0, 0].slice(0, 9)); } else if (mode === 'd') { for (let i = 0; i < q.length; i++) if (q[i + 1] === '-') { for (let k = +q[i]; k <= +q[i + 2]; k++) o.drop.add(k); i += 2; } else o.drop.add(+q[i]); } }
  for (const l of readFileSync(join(A, kind, id, `${id}.obj`), 'utf8').split('\n')) { const q = l.trim().split(/\s+/); if (q[0] === 'v') o.v.push(q.slice(1, 4).map(Number)); else if (q[0] === 'vt') o.vt.push(q.slice(1, 3).map(Number)); else if (q[0] === 'f') { o.f.push(q.slice(1).map(x => +x.split('/')[0] - 1)); o.ft.push(q.slice(1).map(x => +x.split('/')[1] - 1)); } }
  if (o.ref.length !== o.v.length) throw new Error(`${id}: ${o.ref.length} ties for ${o.v.length} points`); return o; };
const WORN = [['mens', 'clothes', 'male_casualsuit06'], ['womens', 'clothes', 'female_casualsuit01'], ['shoes', 'clothes', 'shoes06'], ['eyes', 'eyes', 'high-poly'], ['lashes', 'eyelashes', 'eyelashes01'], ['brows', 'eyebrows', 'eyebrow001'], ['hairShort', 'hair', 'short04'], ['hairTied', 'hair', 'ponytail01'], ['hairLong', 'hair', 'long01']].map(([part, kind, id]) => ({ part, ...asset(kind, id) }));
/* The headscarf is drawn here, not from the source: a grid swept down over the head, tied to the nearest skin. */
{ const HB = S.m.base.map((v, i) => (v + S.f.base[i]) / 2), eyeV = [...new Set(G['joint-l-eye'].flat())], eye = [0, 1, 2].map(a => eyeV.reduce((q, i) => q + HB[i * 3 + a], 0) / eyeV.length), C = [0.004, eye[1] + 0.12, eye[2] - 1.02], headF = G.body.filter(f => f.every(i => HB[i * 3 + 1] > eye[1] - 2.2 && Math.abs(HB[i * 3]) < 1.4));
  const T3 = headF.flatMap(f => f.slice(2).map((_, k) => [f[0], f[k + 1], f[k + 2]].map(i => [HB[i * 3], HB[i * 3 + 1], HB[i * 3 + 2]]))), sub3 = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((q, v, i) => q + v * b[i], 0), cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const far = (o, d, T = T3, ok = () => true) => { let m = 0; for (const [a, b, c] of T) { const e = sub3(b, a), g = sub3(c, a), h = cr(d, g), q = dot(e, h); if (Math.abs(q) < 1e-9) continue; const s = sub3(o, a), u = dot(s, h) / q; if (u < -1e-5 || u > 1 + 1e-5) continue; const w = cr(s, e), v = dot(d, w) / q; if (v < -1e-5 || u + v > 1 + 1e-5) continue; const t = dot(g, w) / q; if (t > m && ok(o[1] + d[1] * t)) m = t; } return m; };
  const chestF = G.body.filter(f => f.every(i => HB[i * 3 + 1] > eye[1] - 4.4 && HB[i * 3 + 1] < eye[1] - 1.2 && Math.abs(HB[i * 3]) < 2.6)), tri = (F, P) => F.flatMap(f => f.slice(2).map((_, k) => [f[0], f[k + 1], f[k + 2]].map(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]])));
  const cloth = WORN.filter(w => /^mens|^womens/.test(w.part)).flatMap(c => { const k = ['x', 'y', 'z'].map((x, a) => { const q = c.scale[x]; return q ? Math.abs(HB[q[0] * 3 + a] - HB[q[1] * 3 + a]) / q[2] : 1; }), P = c.ref.flatMap(e => [0, 1, 2].map(a => HB[e[0] * 3 + a] * e[3] + HB[e[1] * 3 + a] * e[4] + HB[e[2] * 3 + a] * e[5] + e[6 + a] * k[a])); return tri(c.f.filter(f => f.every(i => P[i * 3 + 1] > eye[1] - 4.4 && Math.abs(P[i * 3]) < 2.6)), P); });
  // How far out the head (from C) and the shoulders with a shirt on (from O) reach, every 5 degrees, with ears and folds bridged as cloth would.
  const O = [0, eye[1] - 3.1, C[2] + 0.05], dirOf = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], RD = Math.PI / 180, T4 = [...tri(chestF, HB), ...cloth];
  const table = (o, T, ok, reach, drop) => { const raw = Array.from({ length: 37 }, (_, e) => Array.from({ length: 72 }, (_, a) => far(o, dirOf(a * 5 * RD, (e * 5 - 90) * RD), T, ok))), out = raw.map((row, e) => row.map((v, a) => { let m = v; for (let de = -reach; de <= reach; de++) for (let da = -reach; da <= reach; da++) { const x = raw[e + de]?.[(a + da + 72) % 72]; if (x) m = Math.max(m, x - drop * (de * de + (da * Math.cos((e * 5 - 90) * RD)) ** 2)); } return m; }));
    return (az, el) => { const x = (((az / RD) % 360 + 360) % 360) / 5, y = Math.max(0, Math.min(35.999, (el / RD + 90) / 5)), a = Math.floor(x), e = Math.floor(y), u = x - a, v = y - e, g = (i, j) => out[i][j % 72]; return (g(e, a) * (1 - u) + g(e, a + 1) * u) * (1 - v) + (g(e + 1, a) * (1 - u) + g(e + 1, a + 1) * u) * v; }; };
  const headR = table(C, T3, y => y > eye[1] - 1.25, 6, 0.005), chestR = table(O, T4, y => y < eye[1] - 1.35, 3, 0.02);
  const skinPts = [...new Set([...headF, ...chestF].flat())], tie = p => { let b = 0, bd = 1e9; for (const i of skinPts) { const d = (HB[i * 3] - p[0]) ** 2 + (HB[i * 3 + 1] - p[1]) ** 2 + (HB[i * 3 + 2] - p[2]) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, on = (az, el, out) => { const d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], q = (far(C, d) || 0.9) + out; return [0, 1, 2].map(k => C[k] + d[k] * q); }, NA = 72, NR = 30;
  const over = (az, el, a) => { const near = on(az, el, 0.1), d = dirOf(az, el), q = headR(az, el) + 0.1, k = sm(45, 80, a); return [0, 1, 2].map(i => near[i] * (1 - k) + (C[i] + d[i] * q) * k); };
  const at = (v, az) => { const a = Math.abs(az) / RD, open = 1 - sm(38, 74, a), L = (34 * open - 40 * (1 - open)) * RD, cut = 0.55, k = Math.min(1, v / cut), p = over(az, Math.PI / 2 + (L - Math.PI / 2) * k, a); if (v <= cut) return p;
    const t = (v - cut) / (1 - cut), hem = 12 + 14 * Math.sin(az) ** 2, el = (66 + (hem - 66) * t) * RD, d = dirOf(az, el), q = chestR(az, el) + 0.09 + 0.035 * t * Math.sin(az * 11 + t * 4), ne = [0, 1, 2].map(i => O[i] + d[i] * q), j = sm(0, 0.4, t); return [0, 1, 2].map(i => p[i] * (1 - j) + ne[i] * j); };
  const w = { part: 'scarf', id: 'scarf', ref: [], drop: new Set(), scale: {}, v: [], vt: [[0.5, 0.985]], f: [], ft: [] }; for (let q = 0; q <= NR; q++) for (let c = 0; c < NA; c++) { const p = at(q / NR, (c / NA) * 2 * Math.PI - Math.PI), i = tie(p); w.v.push(p); w.ref.push([i, i, i, 1, 0, 0, ...[0, 1, 2].map(a => p[a] - HB[i * 3 + a])]); }
  for (let q = 0; q < NR; q++) for (let c = 0; c < NA; c++) { const a = q * NA + c, b = q * NA + (c + 1) % NA; w.f.push([a, a + NA, b + NA, b]); w.ft.push([0, 0, 0, 0]); } WORN.push(w); }
let M = N; for (const w of WORN) { w.at = M; M += w.ref.length; }
// Arm movement of the worn points: that of the body points they are tied to; outer layers take it from the nearest skin.
{ const used = new Set(WORN.flatMap(w => w.ref.flatMap(r => r.slice(0, 3)))), hair = w => /^hair|eyes|lashes|brows|scarf/.test(w.part);
  for (const i of used) { if (i < 13380) continue; let b = [[0, 1e9], [0, 1e9], [0, 1e9]]; for (let j = 0; j < 13380; j++) { const d = (V[i][0] - V[j][0]) ** 2 + (V[i][1] - V[j][1]) ** 2 + (V[i][2] - V[j][2]) ** 2; if (d < b[2][1]) { b[2] = [j, d]; b.sort((x, y) => x[1] - y[1]); } } const t = b.reduce((q, x) => q + 1 / (x[1] + 1e-4), 0); for (const s of steps) s.w[i] = b.reduce((q, x) => q + s.w[x[0]] / (x[1] + 1e-4) / t, 0); }
  for (const s of steps) { const w = new Float64Array(M); w.set(s.w); for (const c of WORN) if (!hair(c) || c.part === 'scarf') c.ref.forEach((r, n) => { w[c.at + n] = Math.max(0, Math.min(1, s.w[r[0]] * r[3] + s.w[r[1]] * r[4] + s.w[r[2]] * r[5])); }); s.w = w; } }
const dress = P => { const o = new Float64Array(M * 3); o.set(P); for (const c of WORN) { const k = ['x', 'y', 'z'].map((x, a) => { const s = c.scale[x]; return s ? Math.abs(P[s[0] * 3 + a] - P[s[1] * 3 + a]) / s[2] : 1; }); c.ref.forEach((r, n) => { for (let a = 0; a < 3; a++) o[(c.at + n) * 3 + a] = P[r[0] * 3 + a] * r[3] + P[r[1] * 3 + a] * r[4] + P[r[2] * 3 + a] * r[5] + r[6 + a] * k[a]; }); } return o; };
const pose = P0 => { const o = dress(P0); for (const s of steps) { const j = jointOf(o, s.joint); if (s.along) { const [u, v] = s.along.map(n => jointOf(o, n)), d = v.map((x, i) => x - u[i]), l = Math.hypot(...d); s.R = about(d.map(x => x / l), s.deg * Math.PI / 180); } for (let i = 0; i < M; i++) { const w = s.w[i]; if (!w) continue; const p = [o[i * 3] - j[0], o[i * 3 + 1] - j[1], o[i * 3 + 2] - j[2]], q = mv(s.R, p); for (let a = 0; a < 3; a++) o[i * 3 + a] += w * (q[a] - p[a]); } } return o; };

/* ---- what is drawn ---- */
const pts = [], uvs = [], tris = [], outParts = [], seen = new Map();
const add2 = (id, F, FT, T, at) => { const v0 = pts.length, i0 = tris.length; F.forEach((f, n) => { const q = f.map((i, k) => { const key = `${id.replace(/[A-Z].*$/, '')}|${i + at}|${FT[n][k]}`; if (!seen.has(key)) { seen.set(key, pts.length); pts.push(i + at); const t = T[FT[n][k]]; uvs.push(t[0], 1 - t[1]); } return seen.get(key); }); for (let k = 1; k + 1 < q.length; k++) tris.push(q[0], q[k], q[k + 1]); }); outParts.push({ id, v: [v0, pts.length - v0], i: [i0, tris.length - i0] }); };
const by = n => WORN.find(w => w.part === n);
for (const [id, wears] of [['skinM', ['mens', 'shoes']], ['skinW', ['womens', 'shoes']]]) { const gone = new Set(wears.flatMap(w => [...by(w).drop])), keep = G.body.map((f, n) => n).filter(n => !G.body[n].some(i => gone.has(i))); add2(id, keep.map(n => G.body[n]), keep.map(n => GT.body[n]), VT, 0); console.log(id, keep.length, 'of', G.body.length, 'faces'); }
for (const w of WORN) { // a suit is split into its loose pieces: what sits high is the top, what sits low the bottoms
  const up = Array.from({ length: w.v.length }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; w.f.forEach(f => f.forEach(i => { up[root(i)] = root(f[0]); }));
  if (w.part === 'shoes') { const lo = Math.min(...w.v.map(v => v[1])), low = w.f.map((f, n) => n).filter(n => w.f[n].every(i => w.v[i][1] < lo + 1.02)); add2(w.part, low.map(n => w.f[n]), low.map(n => w.ft[n]), w.vt, w.at); continue; } // no sock above the hem
  if (!/ns$|mens$/.test(w.part)) { add2(w.part, w.f, w.ft, w.vt, w.at); continue; }
  const groups = {}; w.f.forEach((f, n) => (groups[root(f[0])] ||= []).push(n)); const info = Object.values(groups).map(l => ({ l, y: l.reduce((s, n) => s + w.v[w.f[n][0]][1], 0) / l.length })); console.log(w.part, info.map(x => [x.l.length, +x.y.toFixed(1)]).join(' | '));
  for (const [suffix, f] of [['Top', x => x.y > 1], ['Bottom', x => x.y <= 1]]) { const l = info.filter(f).flatMap(x => x.l); add2(w.part + suffix, l.map(n => w.f[n]), l.map(n => w.ft[n]), w.vt, w.at); }
}
if (pts.length > 65535) throw new Error('too many points');
const draw = P => { const o = new Float64Array(pts.length * 3); pts.forEach((i, n) => { for (let a = 0; a < 3; a++) o[n * 3 + a] = P[i * 3 + a]; }); return o; };
/* ---- measuring ---- */
const bodyF = G.body, vol = P => { let v = 0; for (const f of bodyF) for (let k = 1; k + 1 < f.length; k++) { const [a, b, c] = [f[0], f[k], f[k + 1]].map(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return Math.abs(v); }; // cubic decimetres = litres
const span = P => { let lo = 1e9, hi = -1e9; for (let i = 0; i < 13380; i++) { lo = Math.min(lo, P[i * 3 + 1]); hi = Math.max(hi, P[i * 3 + 1]); } return [lo, hi]; };
const hull = pts => { pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = r => { const s = []; for (const p of r) { while (s.length > 1 && c(s.at(-2), s.at(-1), p) <= 0) s.pop(); s.push(p); } s.pop(); return s; }; return [...h(pts), ...h([...pts].reverse())]; };
const girth = (P, frac) => { const [lo, hi] = span(P), y = lo + (hi - lo) * frac, pts = []; for (const f of bodyF) for (let k = 0; k < f.length; k++) { const a = f[k], b = f[(k + 1) % f.length], ya = P[a * 3 + 1], yb = P[b * 3 + 1]; if ((ya - y) * (yb - y) > 0 || ya === yb) continue; const t = (y - ya) / (yb - ya), x = P[a * 3] + t * (P[b * 3] - P[a * 3]); if (Math.abs(x) > 2.6) continue; pts.push([x, P[a * 3 + 2] + t * (P[b * 3 + 2] - P[a * 3 + 2])]); } const h = hull(pts); return h.reduce((s, p, i) => s + Math.hypot(p[0] - h[(i + 1) % h.length][0], p[1] - h[(i + 1) % h.length][1]), 0) * 10; }; // centimetres
const WAIST = 0.6; // height of the tape as a share of standing height [J], about the navel
const STEPS = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1, 1.25, 1.5], measure = {};
for (const k of ['f', 'm']) { const at = (w, x) => { let P = add(S[k].base, w < 0 ? S[k].d.light : S[k].d.heavy, Math.abs(w)); if (x) P = add(P, x > 0 ? shared.waistUp : shared.waistDown, Math.abs(x)); return P; };
  const [lo, hi] = span(S[k].base); measure[k] = { height: +((hi - lo) * 10).toFixed(2), steps: STEPS, litres: STEPS.map(w => +vol(at(w)).toFixed(2)), waist: STEPS.map(w => +girth(at(w), WAIST).toFixed(1)), waistUp: +(girth(at(0, 1), WAIST) - girth(at(0), WAIST)).toFixed(1), waistDown: +(girth(at(0), WAIST) - girth(at(0, -1), WAIST)).toFixed(1) }; }

const JO = { head: 'joint-head', neck: 'joint-neck', eyeL: 'joint-l-eye', eyeR: 'joint-r-eye', shoulderL: 'joint-l-shoulder', shoulderR: 'joint-r-shoulder', elbowL: 'joint-l-elbow', elbowR: 'joint-r-elbow', handL: 'joint-l-hand', handR: 'joint-r-hand', hipL: 'joint-l-upper-leg', hipR: 'joint-r-upper-leg', kneeL: 'joint-l-knee', kneeR: 'joint-r-knee', ankleL: 'joint-l-ankle', ankleR: 'joint-r-ankle', chest: 'joint-spine-1', upper: 'joint-spine-2', belly: 'joint-spine-3', pelvis: 'joint-pelvis', ground: 'joint-ground' };
const TIP = { tipL: 'finger3-3.L____tail', tipR: 'finger3-3.R____tail', thumbL: 'finger1-3.L____tail', thumbR: 'finger1-3.R____tail', toeL: 'toe3-3.L____tail', toeR: 'toe3-3.R____tail' }, NAMES = [...Object.keys(JO), ...Object.keys(TIP)];
const jv = P => NAMES.flatMap(k => { const vs = TIP[k] ? sk.joints[TIP[k]] : [...new Set(G[JO[k]].flat())]; return [0, 1, 2].map(a => vs.reduce((s, i) => s + P[i * 3 + a], 0) / vs.length); });
const chunks = [], shapes = []; let off = 0; const block = b => { const o = off; chunks.push(b); off += b.length; while (off & 1) { chunks.push(Buffer.alloc(1)); off++; } return o; };
const put = (name, P, bits) => { const d = [...draw(P), ...jv(P)], mx = d.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6), q = (bits === 16 ? 32767 : 127) / mx, B = bits === 16 ? Int16Array.from(d, v => Math.round(v * q)) : Int8Array.from(d, v => Math.round(v * q)); shapes.push({ name, bits, scale: 1 / q, off: block(Buffer.from(B.buffer)), n: d.length }); };
const sub = (a, b) => a.map((v, i) => v - b[i]);
for (const k of ['f', 'm']) { const P = pose(S[k].base); put(k, P, 16); for (const [n, d] of Object.entries(S[k].d)) put(`${k}.${n}`, sub(pose(add(S[k].base, d)), P), 8); }
{ const P = pose(S.f.base); for (const [n, d] of Object.entries(shared)) put(n, sub(pose(add(S.f.base, d)), P), 8); }
const uv = block(Buffer.from(Uint16Array.from(uvs, v => Math.round(Math.max(0, Math.min(1, v)) * 65535)).buffer));
const ids = [...new Set(pts)], slot = new Map(ids.map((v, i) => [v, i])), weld = block(Buffer.from(Uint16Array.from(pts, i => slot.get(i)).buffer)), index = block(Buffer.from(Uint16Array.from(tris).buffer));
const headJ = { v: 2, points: pts.length, joints: NAMES, parts: outParts, shapes, uv: { off: uv }, weld: { off: weld, n: ids.length }, index: { off: index, n: tris.length }, measure, waistAt: WAIST, source: 'MakeHuman base mesh and targets (commit a8bc2d54) and system assets pack, CC0 1.0' };
let h = Buffer.from(JSON.stringify(headJ)); h = Buffer.concat([h, Buffer.alloc((4 - (h.length % 4)) % 4, 32)]); const len = Buffer.alloc(4); len.writeUInt32LE(h.length);
writeFileSync('models/twin/person.bin', Buffer.concat([len, h, ...chunks]));
console.log(pts.length, 'points', tris.length / 3, 'triangles', ((off + h.length) / 1024).toFixed(0), 'KB'); console.log(JSON.stringify(outParts));
// The face finder's ties (js/twin-face-points.js) were made for the first body file; print them again for this one.
if (process.argv[4]) { const old = readFileSync(process.argv[4]), n = old.readUInt32LE(0), sk0 = JSON.parse(old.subarray(4, 4 + n)).parts.find(p => p.id === 'skin').v[0], cen = (f, a) => f.reduce((s, i) => s + base[i * 3 + a], 0) / f.length, order = []; const had = new Set(); for (const f of bodyF.filter(f => (cen(f, 1) > 5.95 && Math.abs(cen(f, 0)) < 1.2) || Math.abs(cen(f, 0)) > 3.95)) for (const i of f) if (!had.has(i)) { had.add(i); order.push(i); } const first = new Map(); pts.forEach((i, k) => { if (!first.has(i)) first.set(i, k); }); writeFileSync(process.argv[5], JSON.stringify(order.map(i => first.get(i) ?? -1).reduce((o, v, k) => (o[sk0 + k] = v, o), {}))); }
