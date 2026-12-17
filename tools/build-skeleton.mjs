// Builds models/skeleton/ from BodyParts3D (Database Center for Life Science, CC BY 4.0) — movement brief, 15 Dec 2026.
//
//   node tools/build-skeleton.mjs <dir of FJ*.obj> <bones.tsv: "FJ id<TAB>English name"> <meshoptimizer index.js>
//
// What it does (the modification record in models/skeleton/MODIFICATIONS.md lists the same steps):
//   1. keeps bone meshes only (no cartilage-free claims: costal cartilages and discs are kept because they are part of
//      the skeleton's shape), drops everything else;
//   2. converts BodyParts3D axes (mm; +x body's left, -y front, +z up) to the viewer's (metres; +X body's left, +Y up,
//      +Z front);
//   3. simplifies each bone with meshoptimizer (shape-preserving edge collapse), then recomputes smooth normals;
//   4. groups bones into the rig segments the pose drives (each bone keeps its real shape and size; segments only
//      rotate at joints) and measures joint centres from the bones themselves;
//   5. writes one GLB (one mesh per segment, standard glTF 2.0, no extensions) and manifest.json.
// The raw download is not kept in the repo.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [objDir, tsv, meshoptPath, outDir = 'models/skeleton', cap = '2600', lodName = '', lodScale = '1'] = process.argv.slice(2);
// Levels of detail (anatomy brief, 15 Dec 2026): with lodName, every cap is multiplied by lodScale and only
// skeleton-<lodName>.glb is written. The segments, pivots and joint centres are those of the full model's
// manifest.json (rigid segments, same model space), so one manifest drives every level.
const LOD = lodName ? Math.max(0.05, Math.min(1, +lodScale)) : 1;
if (!objDir || !tsv || !meshoptPath) { console.error('usage: node tools/build-skeleton.mjs <objDir> <bones.tsv> <meshoptimizer/index.js> [outDir] [max triangles per bone]'); process.exit(2); }
const { MeshoptSimplifier } = await import(pathToFileURL(path.resolve(meshoptPath)).href);
await MeshoptSimplifier.ready;

/* ---------- Which segment each bone belongs to ---------- */
const side = n => (/\bleft\b/.test(n) ? 'L' : /\bright\b/.test(n) ? 'R' : '');
function segmentOf(n) {
  const s = side(n);
  if (/cervical vertebra|^atlas$|^axis$|intervertebral disk of axis|cervical vertebra$|of (third|fourth|fifth|sixth|seventh) cervical/.test(n)) return 'neck';
  if (/frontal|parietal|temporal|occipital|sphenoid|ethmoid|maxilla|zygomatic|nasal bone|lacrimal|palatine|vomer|mandible|basicranium|skeleton of mouth|hyoid/.test(n)) return 'head';
  if (/lumbar vertebra|lumbar intervertebral|of (first|second|third|fourth|fifth) lumbar/.test(n)) return 'lumbar';
  if (/hip bone|sacrum|coccyx|bony pelvis/.test(n)) return 'pelvis';
  if (/thoracic vertebra|thoracic intervertebral|\brib$|costal cartilage|sternum|manubrium|xiphoid|intervertebral|clavicle|scapula/.test(n)) return 'torso';
  if (/humerus/.test(n)) return 'humerus' + s;
  if (/radius|ulna/.test(n)) return 'forearm' + s;
  if (/scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate|metacarpal|finger|thumb/.test(n)) return 'hand' + s;
  if (/femur|patella/.test(n)) return 'femur' + s;
  if (/tibia|fibula/.test(n)) return 'shank' + s;
  if (/calcaneus|talus|navicular|cuboid|cuneiform|metatarsal|toe/.test(n)) return 'foot' + s;
  return null;
}

/* ---------- OBJ → indexed mesh in viewer axes (metres) ---------- */
function readObj(file) {
  const pos = [], idx = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (line.startsWith('v ')) { const [, x, y, z] = line.trim().split(/\s+/).map(Number); pos.push(x / 1000, z / 1000, -y / 1000); }
    else if (line.startsWith('f ')) {
      const vs = line.trim().split(/\s+/).slice(1).map(t => parseInt(t, 10) - 1);
      for (let i = 1; i + 1 < vs.length; i++) idx.push(vs[0], vs[i], vs[i + 1]);
    }
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}

// Per-bone triangle cap: big flat bones (ribs, scapulae, skull plates) are simplified; long bones are already light in
// the source and keep every triangle. Bones hidden inside the skull, and the discs, get a lower cap.
const HIDDEN = /ethmoid|vomer|sphenoid|palatine|lacrimal|intervertebral|basicranium|hyoid/;
const capFor = (name, cap) => LOD * (HIDDEN.test(name) ? Math.min(cap, 700) : /costal cartilage/.test(name) ? Math.min(cap, 500)
  : /\brib$|vertebra|^atlas$|^axis$|phalanx|metacarpal|metatarsal/.test(name) ? Math.min(cap, 1100) : Math.min(cap, LOD < 1 ? 2600 : Infinity));
function simplify(m, maxTris) {
  const target = Math.floor(maxTris) * 3;
  if (target >= m.idx.length) return m;
  const [idx] = MeshoptSimplifier.simplify(m.idx, m.pos, 3, target, 0.05, []);
  // compact unused vertices
  const remap = new Int32Array(m.pos.length / 3).fill(-1), pos = [];
  const out = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) {
    const v = idx[i];
    if (remap[v] < 0) { remap[v] = pos.length / 3; pos.push(m.pos[3 * v], m.pos[3 * v + 1], m.pos[3 * v + 2]); }
    out[i] = remap[v];
  }
  return { pos: new Float32Array(pos), idx: out };
}

function normals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; // area-weighted
    for (const k of [a, b, c]) { n[k] += nx; n[k + 1] += ny; n[k + 2] += nz; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}

/* ---------- Load ---------- */
const bones = fs.readFileSync(tsv, 'utf8').trim().split('\n').map(l => l.split('\t')).map(([id, name]) => ({ id, name, seg: segmentOf(name) }));
const skipped = bones.filter(b => !b.seg).map(b => b.name);
const used = bones.filter(b => b.seg);
let origTris = 0;
for (const b of used) { b.mesh = readObj(path.join(objDir, `${b.id}.obj`)); origTris += b.mesh.idx.length / 3; }

/* ---------- Joint centres, measured on the full-resolution bones ---------- */
const byName = n => used.find(b => b.name === n)?.mesh;
const pts = m => { const o = []; for (let i = 0; i < m.pos.length; i += 3) o.push([m.pos[i], m.pos[i + 1], m.pos[i + 2]]); return o; };
const mean = ps => ps.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]).map(v => v / Math.max(1, ps.length));
const centroid = n => mean(pts(byName(n)));
const band = (n, axis, from, depth) => { const ps = pts(byName(n)); const ext = from === 'max' ? Math.max(...ps.map(p => p[axis])) : Math.min(...ps.map(p => p[axis])); return ps.filter(p => Math.abs(p[axis] - ext) <= depth); };
const medialHead = (n, s) => { const top = band(n, 1, 'max', 0.05), mx = mean(top)[0]; return mean(top.filter(p => (s === 'L' ? p[0] <= mx : p[0] >= mx))); };
const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
const J = {};
for (const s of ['L', 'R']) {
  const w = s === 'L' ? 'left' : 'right';
  J['hip' + s] = medialHead(`${w} femur`, s);
  J['knee' + s] = mid(mean(band(`${w} femur`, 1, 'min', 0.03)), mean(band(`${w} tibia`, 1, 'max', 0.03)));
  J['ankle' + s] = centroid(`${w} talus`);
  J['heel' + s] = (() => { const ps = pts(byName(`${w} calcaneus`)); const zmin = Math.min(...ps.map(p => p[2])); return mean(ps.filter(p => p[2] - zmin < 0.012)); })();
  J['toe' + s] = mid(centroid(`distal phalanx of ${w} big toe`), centroid(`distal phalanx of ${w} second toe`));
  J['shoulder' + s] = medialHead(`${w} humerus`, s);
  J['elbow' + s] = mid(mean(band(`${w} humerus`, 1, 'min', 0.025)), mean(band(`${w} ulna`, 1, 'max', 0.025)));
  J['wrist' + s] = centroid(`${w} lunate`);
  J['index' + s] = mean(band(`${w} second metacarpal bone`, 1, 'min', 0.01));
  J['pinky' + s] = mean(band(`${w} fifth metacarpal bone`, 1, 'min', 0.01));
  J['ear' + s] = centroid(`${w} temporal bone`);
}
J.nose = mid(centroid('left nasal bone'), centroid('right nasal bone'));
J.L5 = centroid('fifth lumbar vertebra'); J.L1 = centroid('first lumbar vertebra');
J.C7 = centroid('seventh cervical vertebra'); J.C1 = centroid('atlas');

/* ---------- Segments: pivot, parent, how the pose drives it ---------- */
const SEGMENTS = [
  { name: 'pelvis', parent: null, pivot: mid(J.hipL, J.hipR), drive: 'pelvis' },
  { name: 'lumbar', parent: 'pelvis', pivot: J.L5, drive: 'blend', blend: ['pelvis', 'torso', 0.5] },
  { name: 'torso', parent: 'lumbar', pivot: J.L1, drive: 'torso' },
  { name: 'neck', parent: 'torso', pivot: J.C7, drive: 'blend', blend: ['torso', 'head', 0.5] },
  { name: 'head', parent: 'neck', pivot: J.C1, drive: 'head' },
  ...['L', 'R'].flatMap(s => [
    { name: 'humerus' + s, parent: 'torso', pivot: J['shoulder' + s], drive: 'limb', to: J['elbow' + s], lm: s === 'L' ? [11, 13] : [12, 14] },
    { name: 'forearm' + s, parent: 'humerus' + s, pivot: J['elbow' + s], drive: 'limb', to: J['wrist' + s], lm: s === 'L' ? [13, 15] : [14, 16] },
    { name: 'hand' + s, parent: 'forearm' + s, pivot: J['wrist' + s], drive: 'limb', to: mid(J['index' + s], J['pinky' + s]), lm: s === 'L' ? [15, 'mid:17,19'] : [16, 'mid:18,20'] },
    { name: 'femur' + s, parent: 'pelvis', pivot: J['hip' + s], drive: 'limb', to: J['knee' + s], lm: s === 'L' ? [23, 25] : [24, 26] },
    { name: 'shank' + s, parent: 'femur' + s, pivot: J['knee' + s], drive: 'limb', to: J['ankle' + s], lm: s === 'L' ? [25, 27] : [26, 28] },
    { name: 'foot' + s, parent: 'shank' + s, pivot: J['ankle' + s], drive: 'limb', to: J['toe' + s], lm: s === 'L' ? [29, 31] : [30, 32], restFrom: J['heel' + s] },
  ]),
];

/* ---------- Simplify, merge per segment, write GLB ---------- */
let outTris = 0;
const segMeshes = SEGMENTS.map(seg => {
  const parts = used.filter(b => b.seg === seg.name).map(b => simplify(b.mesh, capFor(b.name, +cap)));
  let nv = 0; const P = [], I = [];
  for (const m of parts) { for (const v of m.pos) P.push(v); for (const i of m.idx) I.push(i + nv); nv += m.pos.length / 3; }
  const pos = new Float32Array(P), idx = nv > 65535 ? new Uint32Array(I) : new Uint16Array(I);
  outTris += idx.length / 3;
  return { seg, pos, nrm: normals(pos, idx), idx, bones: used.filter(b => b.seg === seg.name).map(b => b.name) };
});

const chunks = []; let off = 0; const bufferViews = [], accessors = [], meshes = [], nodes = [];
const add = (arr, target) => { const pad = (4 - (arr.byteLength % 4)) % 4; bufferViews.push({ buffer: 0, byteOffset: off, byteLength: arr.byteLength, target }); chunks.push(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), Buffer.alloc(pad)); off += arr.byteLength + pad; return bufferViews.length - 1; };
for (const m of segMeshes) {
  const mn = [0, 1, 2].map(k => Math.min(...Array.from({ length: m.pos.length / 3 }, (_, i) => m.pos[3 * i + k])));
  const mx = [0, 1, 2].map(k => Math.max(...Array.from({ length: m.pos.length / 3 }, (_, i) => m.pos[3 * i + k])));
  accessors.push({ bufferView: add(m.pos, 34962), componentType: 5126, count: m.pos.length / 3, type: 'VEC3', min: mn, max: mx });
  accessors.push({ bufferView: add(m.nrm, 34962), componentType: 5126, count: m.nrm.length / 3, type: 'VEC3' });
  accessors.push({ bufferView: add(m.idx, 34963), componentType: m.idx instanceof Uint32Array ? 5125 : 5123, count: m.idx.length, type: 'SCALAR' });
  const a = accessors.length;
  meshes.push({ name: m.seg.name, primitives: [{ attributes: { POSITION: a - 3, NORMAL: a - 2 }, indices: a - 1, mode: 4 }] });
  nodes.push({ name: m.seg.name, mesh: meshes.length - 1 });
}
const ATTRIBUTION = 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International';
const gltf = { asset: { version: '2.0', generator: 'Shred tools/build-skeleton.mjs', copyright: ATTRIBUTION }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors, bufferViews, buffers: [{ byteLength: off }] };
let json = Buffer.from(JSON.stringify(gltf)); json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const bin = Buffer.concat(chunks);
const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
fs.mkdirSync(outDir, { recursive: true });
const glbName = lodName ? `skeleton-${lodName}.glb` : 'skeleton.glb';
fs.writeFileSync(path.join(outDir, glbName), Buffer.concat([header, ch(json.length, 0x4e4f534a), json, ch(bin.length, 0x004e4942), bin]));
if (lodName) { // a lighter level: list it in the full model's manifest and stop (segments and joints stay the full model's)
  const mf = path.join(outDir, 'manifest.json'), m = JSON.parse(fs.readFileSync(mf, 'utf8'));
  m.lods = { ...(m.lods || {}), [lodName]: { file: `models/skeleton/${glbName}`, triangles: outTris, bytes: fs.statSync(path.join(outDir, glbName)).size, capScale: LOD } };
  fs.writeFileSync(mf, JSON.stringify(m, null, 1));
  console.log(`lod ${lodName}: triangles ${origTris} → ${outTris}, ${(fs.statSync(path.join(outDir, glbName)).size / 1e6).toFixed(2)} MB`);
  process.exit(0);
}

const r4 = v => v.map(x => Math.round(x * 1e4) / 1e4);
const manifest = {
  name: 'BodyParts3D anatomical skeleton (simplified for mobile)', file: 'models/skeleton/skeleton.glb',
  source: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/ (partof_BP3D_4.0_obj_99.zip, downloaded 15 Dec 2026)',
  license: 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)', licenseUrl: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html',
  attribution: ATTRIBUTION, modifications: 'models/skeleton/MODIFICATIONS.md', commercialUse: true, redistributable: true, illustrative: true,
  units: 'metres; +X body left, +Y up, +Z front', triangles: { original: origTris, kept: outTris },
  joints: Object.fromEntries(Object.entries(J).map(([k, v]) => [k, r4(v)])),
  segments: SEGMENTS.map(s => ({ ...s, pivot: r4(s.pivot), ...(s.to ? { to: r4(s.to) } : {}), ...(s.restFrom ? { restFrom: r4(s.restFrom) } : {}), bones: segMeshes.find(m => m.seg === s).bones })),
  skipped,
};
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`bones ${used.length}, skipped ${skipped.length} (${skipped.join('; ')}), triangles ${origTris} → ${outTris}, glb ${(fs.statSync(path.join(outDir, 'skeleton.glb')).size / 1e6).toFixed(2)} MB`);
for (const m of segMeshes) console.log(`  ${m.seg.name.padEnd(9)} ${String(m.bones.length).padStart(3)} bones ${String(m.idx.length / 3).padStart(6)} tris`);
