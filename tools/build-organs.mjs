// Builds models/skeleton/organs-<lod>.glb from BodyParts3D 4.0 (part-of set, CC BY 4.0) — organ layer, 17 Dec 2026.
//
//   node tools/build-organs.mjs <dir of FJ*.obj> <meshoptimizer index.js> [outDir] [lod high|medium|low]
//
// Same format as tools/build-muscles.mjs, so js/skeleton3d.js draws organs with the muscle shader:
//   1. keeps only the element files in js/organs3d.js ORGAN_MESHES (outer surfaces; duplicate shells, vessels and ducts
//      inside an organ are left out) and joins each organ's files into one mesh (two for the kidneys and the arteries);
//   2. checks every file labelled left or right against its geometry (+X is the body's left) and stops if one is on the
//      wrong side (17 Dec 2026: the muscle parts list had one wrong label);
//   3. converts BodyParts3D axes to the viewer's, exactly as tools/build-skeleton.mjs does, so organs sit in the bones;
//   4. joins repeated seam vertices, simplifies with meshoptimizer, recomputes smooth normals;
//   5. gives every vertex two rig segment slots and a blend weight (nearest bone of each segment the organ follows:
//      torso, lumbar, pelvis, neck), as build-muscles does, written as _SEGS / _WEIGHT with extras.segs;
//   6. writes one GLB and records it in models/skeleton/manifest.json under "organs".
// The raw download is not kept in the repo (~/shredbyqk-assets/bodyparts3d-partof-4.0/, SHA256SUMS there).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ORGAN_MESHES } from '../js/organs3d.js';

const [objDir, meshoptPath, outDir = 'models/skeleton', lod = 'high'] = process.argv.slice(2);
if (!objDir || !meshoptPath) { console.error('usage: node tools/build-organs.mjs <objDir> <meshoptimizer/index.js> [outDir] [high|medium|low]'); process.exit(2); }
// [J] triangles per organ mesh, scaled by its source size (sqrt), and the simplifier's target error. Chosen so the high
// level stays under the 1.5 MB budget [J] with the liver and intestines still reading as their own shapes.
const BUDGET = { high: 42000, medium: 24000, low: 13000 }[lod];
const ERR = { high: 0.05, medium: 0.12, low: 0.25 }[lod];
const MIN_TRIS = { high: 900, medium: 500, low: 280 }[lod];
if (!BUDGET) { console.error('lod must be high, medium or low'); process.exit(2); }
const SIDE_MM = 5; // a labelled file's centre must sit at least this far (mm) on its side of the midline
const { MeshoptSimplifier } = await import(pathToFileURL(path.resolve(meshoptPath)).href);
await MeshoptSimplifier.ready;

function readObj(file) { // BodyParts3D mm, +x body left, -y front, +z up → metres, +X body left, +Y up, +Z front
  const pos = [], idx = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (line.startsWith('v ')) { const [, x, y, z] = line.trim().split(/\s+/).map(Number); pos.push(x / 1000, z / 1000, -y / 1000); }
    else if (line.startsWith('f ')) { const vs = line.trim().split(/\s+/).slice(1).map(t => parseInt(t, 10) - 1); for (let i = 1; i + 1 < vs.length; i++) idx.push(vs[0], vs[i], vs[i + 1]); }
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}
function weld(m) {
  const key = new Map(), remap = new Uint32Array(m.pos.length / 3), pos = [];
  for (let v = 0; v < remap.length; v++) {
    const k = `${Math.round(m.pos[3 * v] * 1e6)},${Math.round(m.pos[3 * v + 1] * 1e6)},${Math.round(m.pos[3 * v + 2] * 1e6)}`;
    if (!key.has(k)) { key.set(k, pos.length / 3); pos.push(m.pos[3 * v], m.pos[3 * v + 1], m.pos[3 * v + 2]); }
    remap[v] = key.get(k);
  }
  const idx = []; for (let i = 0; i < m.idx.length; i += 3) { const a = remap[m.idx[i]], b = remap[m.idx[i + 1]], c = remap[m.idx[i + 2]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}
function join(ms) {
  let nv = 0; const pos = [], idx = [];
  for (const m of ms) { for (const p of m.pos) pos.push(p); for (const i of m.idx) idx.push(i + nv); nv += m.pos.length / 3; }
  return weld({ pos: new Float32Array(pos), idx: new Uint32Array(idx) });
}
function simplify(m, maxTris) {
  const target = Math.floor(maxTris) * 3;
  let idx = m.idx;
  if (target < m.idx.length) [idx] = MeshoptSimplifier.simplify(m.idx, m.pos, 3, target, ERR, []);
  const remap = new Int32Array(m.pos.length / 3).fill(-1), pos = [], out = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (remap[v] < 0) { remap[v] = pos.length / 3; pos.push(m.pos[3 * v], m.pos[3 * v + 1], m.pos[3 * v + 2]); } out[i] = remap[v]; }
  return { pos: new Float32Array(pos), idx: out };
}
function normals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] += nx; n[k + 1] += ny; n[k + 2] += nz; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}
const centreX = pos => { let s = 0; for (let i = 0; i < pos.length; i += 3) s += pos[i]; return s / (pos.length / 3); };

/* ---------- Bones (model space), for the segment weights; same lookup as build-muscles ---------- */
function readGlbPositions(file) {
  const buf = fs.readFileSync(file), jl = buf.readUInt32LE(12), json = JSON.parse(buf.subarray(20, 20 + jl).toString()), bin = 20 + jl + 8, out = {};
  for (const n of json.nodes) {
    const a = json.accessors[json.meshes[n.mesh].primitives[0].attributes.POSITION], v = json.bufferViews[a.bufferView];
    out[n.name] = new Float32Array(buf.buffer.slice(buf.byteOffset + bin + (v.byteOffset || 0), buf.byteOffset + bin + (v.byteOffset || 0) + a.count * 12));
  }
  return out;
}
const BONE_SAMPLES = 2500;
const thin = p => { const n = p.length / 3, step = Math.max(1, Math.floor(n / BONE_SAMPLES)), o = []; for (let i = 0; i < n; i += step) o.push(p[3 * i], p[3 * i + 1], p[3 * i + 2]); return new Float32Array(o); };
const bones = Object.fromEntries(Object.entries(readGlbPositions(path.join(outDir, 'skeleton.glb'))).map(([k, p]) => [k, thin(p)]));
const nearest = (b, x, y, z) => { let d = Infinity; for (let i = 0; i < b.length; i += 3) { const dx = b[i] - x, dy = b[i + 1] - y, dz = b[i + 2] - z, e = dx * dx + dy * dy + dz * dz; if (e < d) d = e; } return Math.sqrt(d); };
function skinWeights(pos, idx, segs) {
  const nv = pos.length / 3, k = segs.length, W = new Float32Array(nv * k);
  for (let v = 0; v < nv; v++) {
    let sum = 0;
    for (let s = 0; s < k; s++) { const d = Math.max(0.004, nearest(bones[segs[s]], pos[3 * v], pos[3 * v + 1], pos[3 * v + 2])); const w = 1 / d ** 4; W[v * k + s] = w; sum += w; }
    for (let s = 0; s < k; s++) W[v * k + s] /= sum;
  }
  if (k > 1) {
    const nb = Array.from({ length: nv }, () => new Set());
    for (let i = 0; i < idx.length; i += 3) for (const [a, b] of [[idx[i], idx[i + 1]], [idx[i + 1], idx[i + 2]], [idx[i + 2], idx[i]]]) { nb[a].add(b); nb[b].add(a); }
    for (let pass = 0; pass < 3; pass++) {
      const N = new Float32Array(W);
      for (let v = 0; v < nv; v++) { if (!nb[v].size) continue; for (let s = 0; s < k; s++) { let t = W[v * k + s]; for (const u of nb[v]) t += W[u * k + s]; N[v * k + s] = t / (nb[v].size + 1); } }
      W.set(N);
    }
  }
  const slots = new Float32Array(nv * 2), wt = new Float32Array(nv);
  for (let v = 0; v < nv; v++) {
    const order = [...Array(k).keys()].sort((a, b) => W[v * k + b] - W[v * k + a]), a = order[0], b = order[1] ?? a;
    const wa = W[v * k + a], wb = b === a ? 0 : W[v * k + b];
    slots[2 * v] = a; slots[2 * v + 1] = b; wt[v] = wa / (wa + wb || 1);
  }
  return { slots, wt };
}

/* ---------- Build ---------- */
const raws = ORGAN_MESHES.map(o => {
  const files = o.fj.map(f => path.join(objDir, `${f}.obj`));
  for (const f of files) if (!fs.existsSync(f)) throw new Error(`missing ${f} (${o.mesh})`);
  const each = o.fj.map((f, i) => ({ f, m: readObj(files[i]) }));
  for (const { f, m } of each) { // side check by geometry
    const want = o.side?.[f]; if (!want) continue;
    const x = centreX(m.pos) * 1000;
    if (want === 'L' ? x < SIDE_MM : x > -SIDE_MM) throw new Error(`side check: ${f} (${o.mesh}) is labelled ${want} but its centre is at x = ${x.toFixed(1)} mm`);
  }
  return { o, raw: join(each.map(e => e.m)) };
});
const total = raws.reduce((s, r) => s + Math.sqrt(r.raw.idx.length / 3), 0);
const parts = []; let origTris = 0, outTris = 0;
for (const { o, raw } of raws) {
  const n = raw.idx.length / 3; origTris += n;
  const cap = Math.max(MIN_TRIS, BUDGET * Math.sqrt(n) / total);
  const m = simplify(raw, cap);
  for (const s of o.segs) if (!bones[s]) throw new Error(`no bone segment ${s} for ${o.mesh}`);
  const { slots, wt } = skinWeights(m.pos, m.idx, o.segs);
  const idx = m.pos.length / 3 > 65535 ? m.idx : new Uint16Array(m.idx);
  outTris += idx.length / 3;
  parts.push({ name: o.mesh, segs: o.segs, pos: m.pos, nrm: normals(m.pos, m.idx), idx, slots, wt, src: n });
}

const chunks = []; let off = 0; const bufferViews = [], accessors = [], meshes = [], nodes = [];
const put = (arr, target) => { const pad = (4 - (arr.byteLength % 4)) % 4; bufferViews.push({ buffer: 0, byteOffset: off, byteLength: arr.byteLength, target }); chunks.push(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), Buffer.alloc(pad)); off += arr.byteLength + pad; return bufferViews.length - 1; };
for (const m of parts) {
  const n = m.pos.length / 3, mn = [0, 1, 2].map(k => { let v = Infinity; for (let i = 0; i < n; i++) v = Math.min(v, m.pos[3 * i + k]); return v; }), mx = [0, 1, 2].map(k => { let v = -Infinity; for (let i = 0; i < n; i++) v = Math.max(v, m.pos[3 * i + k]); return v; });
  accessors.push({ bufferView: put(m.pos, 34962), componentType: 5126, count: n, type: 'VEC3', min: mn, max: mx });
  accessors.push({ bufferView: put(m.nrm, 34962), componentType: 5126, count: n, type: 'VEC3' });
  accessors.push({ bufferView: put(m.slots, 34962), componentType: 5126, count: n, type: 'VEC2' });
  accessors.push({ bufferView: put(m.wt, 34962), componentType: 5126, count: n, type: 'SCALAR' });
  accessors.push({ bufferView: put(m.idx, 34963), componentType: m.idx instanceof Uint32Array ? 5125 : 5123, count: m.idx.length, type: 'SCALAR' });
  const a = accessors.length;
  meshes.push({ name: m.name, primitives: [{ attributes: { POSITION: a - 5, NORMAL: a - 4, _SEGS: a - 3, _WEIGHT: a - 2 }, indices: a - 1, mode: 4 }] });
  nodes.push({ name: m.name, mesh: meshes.length - 1, extras: { segs: m.segs } });
}
const ATTRIBUTION = 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International';
const gltf = { asset: { version: '2.0', generator: 'Shred tools/build-organs.mjs', copyright: ATTRIBUTION }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors, bufferViews, buffers: [{ byteLength: off }] };
let json = Buffer.from(JSON.stringify(gltf)); json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const bin = Buffer.concat(chunks);
const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
const out = path.join(outDir, `organs-${lod}.glb`);
fs.writeFileSync(out, Buffer.concat([header, ch(json.length, 0x4e4f534a), json, ch(bin.length, 0x004e4942), bin]));
const mf = path.join(outDir, 'manifest.json'), man = JSON.parse(fs.readFileSync(mf, 'utf8'));
man.organs = { ...(man.organs || {}), source: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/ (partof_BP3D_4.0_obj_99.zip, 64,785,437 bytes, downloaded 15 Dec 2026, kept 17 Dec 2026 with SHA256SUMS)',
  [lod]: { file: `models/skeleton/organs-${lod}.glb`, meshes: parts.length, triangles: outTris, bytes: fs.statSync(out).size, budget: BUDGET, error: ERR } };
fs.writeFileSync(mf, JSON.stringify(man, null, 1));
for (const p of parts) console.log(`  ${p.name.padEnd(18)} ${String(p.src).padStart(6)} → ${p.idx.length / 3}`);
console.log(`organs ${lod}: ${parts.length} meshes, triangles ${origTris} → ${outTris}, ${(fs.statSync(out).size / 1e6).toFixed(2)} MB`);
