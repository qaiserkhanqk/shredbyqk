// Builds models/skeleton/muscles-<lod>.glb from BodyParts3D 4.0 (is-a set, CC BY 4.0) — anatomy brief, 15 Dec 2026.
//
//   node tools/build-muscles.mjs <dir of FJ*.obj> <meshoptimizer index.js> [outDir] [lod high|medium|low]
//
// What it does (MODIFICATIONS.md item 9 lists the same steps):
//   1. keeps only the muscles in js/muscles3d.js MUSCLE_PARTS, both sides (the left is BodyParts3D's own mirrored file,
//      FJ…M), and drops everything else in the download;
//   2. converts BodyParts3D axes to the viewer's, exactly as tools/build-skeleton.mjs does, so muscles sit on the bones;
//   3. joins vertices repeated along seams, simplifies each muscle with meshoptimizer and recomputes smooth normals;
//   4. gives every vertex the two rig segments it follows and a blend weight: the nearest bone of each segment the
//      muscle may follow (MUSCLE_PARTS segs), weighted by inverse distance to the 4th power, smoothed over the mesh,
//      top two kept. Bone positions come from models/skeleton/skeleton.glb (same model space);
//   5. writes one GLB: one mesh per muscle and side, POSITION, NORMAL, indices and two custom attributes, _SEGS (the
//      two local segment slots, as floats) and _WEIGHT (weight of the first). The node's extras.segs names the slots.
// The raw download is not kept in the repo.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { MUSCLE_PARTS, sideSegs, meshName } from '../js/muscles3d.js';

const [objDir, meshoptPath, outDir = 'models/skeleton', lod = 'high'] = process.argv.slice(2);
if (!objDir || !meshoptPath) { console.error('usage: node tools/build-muscles.mjs <objDir> <meshoptimizer/index.js> [outDir] [high|medium|low]'); process.exit(2); }
const CAP = { high: 1100, medium: 600, low: 330 }[lod]; // [J] triangles per muscle (× capScale for small hand and foot muscles); loaded only when switched on
const ERR = { high: 0.08, medium: 0.2, low: 0.35 }[lod]; // [J] meshoptimizer target error (fraction of each muscle's size)
if (!CAP) { console.error('lod must be high, medium or low'); process.exit(2); }
const { MeshoptSimplifier } = await import(pathToFileURL(path.resolve(meshoptPath)).href);
await MeshoptSimplifier.ready;

function readObj(file) { // BodyParts3D mm, +x body left, -y front, +z up → metres, +X body left, +Y up, +Z front
  const pos = [], idx = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (line.startsWith('v ')) { const [, x, y, z] = line.trim().split(/\s+/).map(Number); pos.push(x / 1000, z / 1000, -y / 1000); }
    else if (line.startsWith('f ')) { const vs = line.trim().split(/\s+/).slice(1).map(t => parseInt(t, 10) - 1); for (let i = 1; i + 1 < vs.length; i++) idx.push(vs[0], vs[i], vs[i + 1]); }
  }
  return weld({ pos: new Float32Array(pos), idx: new Uint32Array(idx) });
}
// BodyParts3D muscle files repeat vertices along seams (same position, new index); join them so the simplifier can
// collapse across the seam and normals stay smooth.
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
  if (ms.length === 1) return ms[0];
  let nv = 0; const pos = [], idx = [];
  for (const m of ms) { pos.push(...m.pos); for (const i of m.idx) idx.push(i + nv); nv += m.pos.length / 3; }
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

/* ---------- Bones (model space) from the full skeleton, thinned for distance lookups ---------- */
function readGlbPositions(file) {
  const buf = fs.readFileSync(file), jl = buf.readUInt32LE(12), json = JSON.parse(buf.subarray(20, 20 + jl).toString()), bin = 20 + jl + 8, out = {};
  for (const n of json.nodes) {
    const a = json.accessors[json.meshes[n.mesh].primitives[0].attributes.POSITION], v = json.bufferViews[a.bufferView];
    out[n.name] = new Float32Array(buf.buffer.slice(buf.byteOffset + bin + (v.byteOffset || 0), buf.byteOffset + bin + (v.byteOffset || 0) + a.count * 12));
  }
  return out;
}
const bonePos = readGlbPositions(path.join(outDir, 'skeleton.glb'));
const BONE_SAMPLES = 2500;
const thin = p => { const n = p.length / 3, step = Math.max(1, Math.floor(n / BONE_SAMPLES)), o = []; for (let i = 0; i < n; i += step) o.push(p[3 * i], p[3 * i + 1], p[3 * i + 2]); return new Float32Array(o); };
const bones = Object.fromEntries(Object.entries(bonePos).map(([k, p]) => [k, thin(p)]));
const nearest = (b, x, y, z) => { let d = Infinity; for (let i = 0; i < b.length; i += 3) { const dx = b[i] - x, dy = b[i + 1] - y, dz = b[i + 2] - z, e = dx * dx + dy * dy + dz * dz; if (e < d) d = e; } return Math.sqrt(d); };

/** Per-vertex [slotA, slotB] and weight of slotA, over the muscle's local segment list. */
function skinWeights(pos, idx, segs, boneOf) {
  const nv = pos.length / 3, k = segs.length, W = new Float32Array(nv * k);
  for (let v = 0; v < nv; v++) {
    let sum = 0;
    for (let s = 0; s < k; s++) { const d = Math.max(0.004, nearest(boneOf(segs[s]), pos[3 * v], pos[3 * v + 1], pos[3 * v + 2])); const w = 1 / d ** 4; W[v * k + s] = w; sum += w; }
    for (let s = 0; s < k; s++) W[v * k + s] /= sum;
  }
  if (k > 1) { // smooth over the mesh (3 passes) so neighbouring vertices don't jump between bones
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
const parts = [];
let origTris = 0, outTris = 0;
for (const [muscle, p] of Object.entries(MUSCLE_PARTS)) for (const side of ['R', 'L']) {
  // fj: the right side's element file(s); the left is the same id + 'M' unless fjL names it (17 Dec 2026: the neck
  // muscles ship a separate left file). A muscle in
  // two files (two heads, e.g. pronator teres) is joined into one mesh.
  const ids = side === 'R' ? [].concat(p.fj) : p.fjL ? [].concat(p.fjL) : [].concat(p.fj).map(f => f + 'M');
  const files = ids.map(f => path.join(objDir, `${f}.obj`));
  for (const file of files) if (!fs.existsSync(file)) throw new Error(`missing ${file} (${muscle}, ${side})`);
  const raw = join(files.map(readObj)); origTris += raw.idx.length / 3;
  const m = simplify(raw, CAP * (p.capScale || 1)), segs = sideSegs(p.segs, side);
  for (const s of segs) if (!bones[s]) throw new Error(`no bone segment ${s} for ${muscle}`);
  const { slots, wt } = skinWeights(m.pos, m.idx, segs, s => bones[s]);
  const idx = m.pos.length / 3 > 65535 ? m.idx : new Uint16Array(m.idx);
  outTris += idx.length / 3;
  parts.push({ name: meshName(muscle, side), segs, pos: m.pos, nrm: normals(m.pos, m.idx), idx, slots, wt });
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
const gltf = { asset: { version: '2.0', generator: 'Shred tools/build-muscles.mjs', copyright: ATTRIBUTION }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors, bufferViews, buffers: [{ byteLength: off }] };
let json = Buffer.from(JSON.stringify(gltf)); json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const bin = Buffer.concat(chunks);
const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
const out = path.join(outDir, `muscles-${lod}.glb`);
fs.writeFileSync(out, Buffer.concat([header, ch(json.length, 0x4e4f534a), json, ch(bin.length, 0x004e4942), bin]));
const mf = path.join(outDir, 'manifest.json'), man = JSON.parse(fs.readFileSync(mf, 'utf8'));
man.muscles = { ...(man.muscles || {}), source: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/ (isa_BP3D_4.0_obj_99.zip, downloaded 15 Dec 2026; again 17 Dec 2026, same archive, for the added muscles)',
  [lod]: { file: `models/skeleton/muscles-${lod}.glb`, meshes: parts.length, triangles: outTris, bytes: fs.statSync(out).size, cap: CAP, error: ERR } };
fs.writeFileSync(mf, JSON.stringify(man, null, 1));
console.log(`muscles ${lod}: ${parts.length} meshes, triangles ${origTris} → ${outTris}, ${(fs.statSync(out).size / 1e6).toFixed(2)} MB`);
