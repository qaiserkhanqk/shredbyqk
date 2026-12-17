// Builds models/heart/heart.glb from BodyParts3D 4.0 (part-of set, CC BY 4.0) for the pulse-check heart (js/heart3d.js).
//
//   node tools/build-heart.mjs <dir of FJ*.obj> <partof_element_parts.txt> <meshoptimizer index.js> [outDir]
//
// What it does (models/heart/MODIFICATIONS.md lists the same steps):
//   1. names every heart file by its most specific BodyParts3D part (the concept with the fewest files that holds it),
//      keeps the outside of the heart and drops what sits inside the chambers (valve cusps and leaflets, papillary
//      muscles), which nobody can see and would only cost triangles;
//   2. converts BodyParts3D axes to the viewer's, exactly as tools/build-skeleton.mjs does, then centres the heart;
//   3. BodyParts3D models the ventricles as their cavities (the blood space), not the muscle wall. To read as a heart
//      from outside, each ventricle surface is pushed out along its normals by a typical wall thickness (INFLATE: right
//      3 mm, left 8 mm). This is a display approximation, stated in MODIFICATIONS.md, not a measurement;
//   4. joins repeated seam vertices, simplifies each part with meshoptimizer and recomputes smooth normals;
//   5. gives every vertex two beat weights, _BEAT = [ventricle, atrium], from its distance to the nearest ventricle and
//      atrium surface, so coronary vessels ride on the muscle and the great vessels move only near their roots;
//   5b. tints the muscle towards yellow fat along the coronary grooves (_FAT, 0..1);
//   5c. bakes how open each point is to light (ambient occlusion, _AO, 0..1) so creases read as creases;
//   6. writes one GLB with one mesh per tissue (muscle, artery, pulmonary, vein, coronaryArtery, coronaryVein).
// The raw download is not kept in the repo.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [objDir, partsTxt, meshoptPath, outDir = 'models/heart'] = process.argv.slice(2);
if (!objDir || !partsTxt || !meshoptPath) { console.error('usage: node tools/build-heart.mjs <objDir> <partof_element_parts.txt> <meshoptimizer/index.js> [outDir]'); process.exit(2); }
// Ventricle wall thickness used to turn each cavity into an outer surface. Normal adult end-diastolic walls: right
// ventricle under 5 mm, left ventricle about 6-10 mm (Lang et al. 2015, J Am Soc Echocardiogr 28:1,
// doi:10.1016/j.echo.2014.10.003). We use 3 mm and 8 mm [J: inside those ranges, and thin enough on the right that the
// model's own coronary vessels stay on the surface].
const INFLATE = { 'cavity of right ventricle': 0.003, 'cavity of left ventricle': 0.008 };
const { MeshoptSimplifier } = await import(pathToFileURL(path.resolve(meshoptPath)).href);
await MeshoptSimplifier.ready;

/* ---------- Which file is what ---------- */
const rows = fs.readFileSync(partsTxt, 'utf8').trim().split('\n').slice(1).map(l => l.split('\t'));
const filesOf = {};
for (const [, name, fj] of rows) (filesOf[name] ??= new Set()).add(fj);
const heartFiles = [...filesOf.heart, ...['ascending aorta', 'arch of aorta', 'pulmonary trunk', 'superior vena cava'].flatMap(n => [...filesOf[n]])];
const nameOf = fj => { let best = null; for (const [n, s] of Object.entries(filesOf)) if (s.has(fj) && (!best || s.size < filesOf[best].size)) best = n; return best; };

/** Tissue of one part, or null to leave it out. Caps are triangles per part [J: phone budget, about 30k in all]. */
function tissue(name) {
  if (/valve|leaflet|cusp|papillary|^cavity of (left|right) atrium$/.test(name)) return null; // atrial cavities sit inside the atrial walls
  if (/^cavity of (left|right) ventricle$/.test(name)) return { group: 'muscle', role: 'V', cap: 6000 };
  if (/^wall of (left|right) atrium$/.test(name)) return { group: 'muscle', role: 'A', cap: 4000 };
  if (/aorta/.test(name)) return { group: 'artery', role: 'X', cap: 1200 };
  if (name === 'pulmonary trunk') return { group: 'pulmonary', role: 'X', cap: 1200 };
  if (name === 'superior vena cava') return { group: 'vein', role: 'X', cap: 800 };
  if (/vein|sinus/.test(name)) return { group: 'coronaryVein', role: 'X', cap: 160 };
  if (/artery|branch/.test(name)) return { group: 'coronaryArtery', role: 'X', cap: 160 };
  throw new Error(`unclassified heart part: ${name}`);
}

/* ---------- Mesh helpers (same conventions as tools/build-muscles.mjs) ---------- */
function readObj(file) { // BodyParts3D mm, +x body left, -y front, +z up → metres, +X body left, +Y up, +Z front
  const pos = [], idx = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (line.startsWith('v ')) { const [, x, y, z] = line.trim().split(/\s+/).map(Number); pos.push(x / 1000, z / 1000, -y / 1000); }
    else if (line.startsWith('f ')) { const vs = line.trim().split(/\s+/).slice(1).map(t => parseInt(t, 10) - 1); for (let i = 1; i + 1 < vs.length; i++) idx.push(vs[0], vs[i], vs[i + 1]); }
  }
  return weld({ pos: new Float32Array(pos), idx: new Uint32Array(idx) });
}
function weld(m) {
  const key = new Map(), remap = new Uint32Array(m.pos.length / 3), pos = [];
  for (let i = 0; i < remap.length; i++) {
    const k = `${m.pos[3 * i].toFixed(6)},${m.pos[3 * i + 1].toFixed(6)},${m.pos[3 * i + 2].toFixed(6)}`;
    let j = key.get(k); if (j == null) { j = pos.length / 3; key.set(k, j); pos.push(m.pos[3 * i], m.pos[3 * i + 1], m.pos[3 * i + 2]); }
    remap[i] = j;
  }
  return { pos: new Float32Array(pos), idx: m.idx.map(v => remap[v]) };
}
function simplify(m, maxTris) {
  const target = Math.floor(maxTris) * 3;
  let idx = m.idx;
  if (target < m.idx.length) [idx] = MeshoptSimplifier.simplify(m.idx, m.pos, 3, target, 0.05, []);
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
function inflate(m, d) { // push each vertex out along its smooth normal (step 3)
  const n = normals(m.pos, m.idx), pos = new Float32Array(m.pos);
  for (let i = 0; i < pos.length; i++) pos[i] += n[i] * d;
  return { pos, idx: m.idx };
}

/* ---------- Load, classify, simplify ---------- */
const parts = [], kept = [], dropped = [];
let origTris = 0;
for (const fj of heartFiles) {
  const name = nameOf(fj), t = tissue(name);
  if (!t) { dropped.push(`${fj} ${name}`); continue; }
  let m = readObj(path.join(objDir, `${fj}.obj`)); origTris += m.idx.length / 3;
  m = simplify(m, t.cap);
  if (t.role === 'V') m = inflate(m, INFLATE[name]);
  parts.push({ fj, name, ...t, ...m }); kept.push(`${fj} ${name}`);
}

/* ---------- Centre ---------- */
const all = parts.filter(p => p.group === 'muscle');
let c = [0, 0, 0], cnt = 0;
for (const p of all) for (let i = 0; i < p.pos.length; i += 3) { c[0] += p.pos[i]; c[1] += p.pos[i + 1]; c[2] += p.pos[i + 2]; cnt++; }
c = c.map(v => v / cnt);
for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) for (let k = 0; k < 3; k++) p.pos[i + k] -= c[k];

/* ---------- Beat weights (step 5) ---------- */
const sample = role => { const o = []; for (const p of parts.filter(q => q.role === role)) for (let i = 0; i < p.pos.length; i += 9) o.push(p.pos[i], p.pos[i + 1], p.pos[i + 2]); return new Float32Array(o); };
const SV = sample('V'), SA = sample('A');
const nearest = (b, x, y, z) => { let d = Infinity; for (let i = 0; i < b.length; i += 3) { const dx = b[i] - x, dy = b[i + 1] - y, dz = b[i + 2] - z, e = dx * dx + dy * dy + dz * dz; if (e < d) d = e; } return Math.sqrt(d); };
const REACH = 0.012; // [J] metres: vessels further than this from the muscle stop following the beat
for (const p of parts) {
  const nv = p.pos.length / 3, beat = new Float32Array(nv * 2);
  for (let v = 0; v < nv; v++) {
    if (p.role === 'V') { beat[2 * v] = 1; continue; }
    if (p.role === 'A') { beat[2 * v + 1] = 1; continue; }
    const x = p.pos[3 * v], y = p.pos[3 * v + 1], z = p.pos[3 * v + 2];
    const dv = Math.max(0.002, nearest(SV, x, y, z)), da = Math.max(0.002, nearest(SA, x, y, z));
    const wv = 1 / dv ** 4, wa = 1 / da ** 4, near = Math.exp(-Math.min(dv, da) / REACH);
    beat[2 * v] = near * wv / (wv + wa); beat[2 * v + 1] = near * wa / (wv + wa);
  }
  p.beat = beat;
}

/* ---------- Groove fat (step 5b) ---------- */
// Real hearts carry yellow fat along the grooves where the coronary vessels run (epicardial fat). The muscle is tinted
// towards fat by distance to the vessels that run in the grooves: the atrioventricular groove (right coronary trunk,
// circumflex, coronary sinus, great and small cardiac veins) and the two interventricular grooves [J: 6 mm fall-off;
// was 4 mm, widened 17 Dec 2026 because photos of adult hearts show broad fat bands, not thin lines].
const FAT_MM = 0.006;
const GROOVE = /^(trunk of (left|right) coronary artery|circumflex branch of left coronary artery|trunk of anterior interventricular branch of left coronary artery|posterior interventricular branch of right coronary artery|coronary sinus|great cardiac vein|small cardiac vein)$/;
const SC = (() => { const o = []; for (const p of parts.filter(q => GROOVE.test(q.name))) for (let i = 0; i < p.pos.length; i += 3) o.push(p.pos[i], p.pos[i + 1], p.pos[i + 2]); return new Float32Array(o); })();
for (const p of parts) { const nv = p.pos.length / 3; p.fat = new Float32Array(nv); if (p.group !== 'muscle') continue; for (let v = 0; v < nv; v++) p.fat[v] = Math.exp(-nearest(SC, p.pos[3 * v], p.pos[3 * v + 1], p.pos[3 * v + 2]) / FAT_MM); }

/* ---------- Baked shadows: ambient occlusion (step 5c) ---------- */
// Creases and grooves get less light than open surfaces. Each vertex stores how open it is (_AO, 0 = closed in,
// 1 = open), so the phone can shade crevices without any extra work. Method: the whole heart is drawn into a 1 mm voxel
// grid; from each vertex 32 rays go out over the half of the sky its normal faces, each marched up to 25 mm; the share
// of rays that escape is its openness [J: grid size, ray count and reach]. BodyParts3D normals do not all face outwards,
// so both halves of the sky are tried and the more open one is kept.
{
  const VOX = 0.001, R = 0.025, NR = 32; let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p.pos[i + k]); mx[k] = Math.max(mx[k], p.pos[i + k]); }
  mn = mn.map(v => v - R); const dim = [0, 1, 2].map(k => Math.ceil((mx[k] + R - mn[k]) / VOX) + 1), grid = new Uint8Array(dim[0] * dim[1] * dim[2]);
  const cell = (x, y, z) => { const i = Math.floor((x - mn[0]) / VOX), j = Math.floor((y - mn[1]) / VOX), k = Math.floor((z - mn[2]) / VOX); return i < 0 || j < 0 || k < 0 || i >= dim[0] || j >= dim[1] || k >= dim[2] ? -1 : i + dim[0] * (j + dim[1] * k); };
  for (const p of parts) for (let t = 0; t < p.idx.length; t += 3) { // draw every triangle into the grid
    const a = p.idx[t] * 3, b = p.idx[t + 1] * 3, c = p.idx[t + 2] * 3, P = p.pos;
    const L = Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2]), Math.hypot(P[b] - P[c], P[b + 1] - P[c + 1], P[b + 2] - P[c + 2]));
    const n = Math.max(1, Math.ceil(L / (VOX * 0.5)));
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const w = n - u - v; const q = [0, 1, 2].map(k => (P[a + k] * u + P[b + k] * v + P[c + k] * w) / n); const ci = cell(q[0], q[1], q[2]); if (ci >= 0) grid[ci] = 1; }
  }
  const dirs = []; for (let i = 0; i < NR; i++) { const y = 1 - (i + 0.5) / NR, r = Math.sqrt(1 - y * y), ph = i * 2.399963; dirs.push([Math.cos(ph) * r, y, Math.sin(ph) * r]); } // Fibonacci half-sphere around +Y
  const open = (x, y, z, nx, ny, nz) => { // share of rays that escape in the half-sphere around n
    const up = Math.abs(ny) < 0.9 ? [0, 1, 0] : [1, 0, 0], tx = [ny * up[2] - nz * up[1], nz * up[0] - nx * up[2], nx * up[1] - ny * up[0]], tl = Math.hypot(...tx), T = tx.map(v => v / tl), B = [ny * T[2] - nz * T[1], nz * T[0] - nx * T[2], nx * T[1] - ny * T[0]];
    let esc = 0;
    for (const d of dirs) { const rx = T[0] * d[0] + nx * d[1] + B[0] * d[2], ry = T[1] * d[0] + ny * d[1] + B[1] * d[2], rz = T[2] * d[0] + nz * d[1] + B[2] * d[2]; let hit = false;
      for (let s2 = 0.0025; s2 <= R; s2 += VOX) { const ci = cell(x + rx * s2, y + ry * s2, z + rz * s2); if (ci >= 0 && grid[ci]) { hit = true; break; } }
      if (!hit) esc++; }
    return esc / NR;
  };
  for (const p of parts) { const nv = p.pos.length / 3, N = normals(p.pos, p.idx); p.ao = new Float32Array(nv);
    for (let v = 0; v < nv; v++) { const x = p.pos[3 * v], y = p.pos[3 * v + 1], z = p.pos[3 * v + 2], nx = N[3 * v], ny = N[3 * v + 1], nz = N[3 * v + 2];
      p.ao[v] = (Math.hypot(nx, ny, nz) < 0.5) ? 1 : Math.max(open(x, y, z, nx, ny, nz), open(x, y, z, -nx, -ny, -nz)); } }
}

/* ---------- Merge per tissue and write ---------- */
const GROUPS = ['muscle', 'artery', 'pulmonary', 'vein', 'coronaryArtery', 'coronaryVein'];
const merged = GROUPS.map(g => {
  const ps = parts.filter(p => p.group === g); let nv = 0;
  const pos = [], beat = [], idx = [], nrm = [], fat = [], ao = [];
  for (const p of ps) { pos.push(...p.pos); beat.push(...p.beat); fat.push(...p.fat); ao.push(...p.ao); nrm.push(...normals(p.pos, p.idx)); for (const i of p.idx) idx.push(i + nv); nv += p.pos.length / 3; }
  return { name: g, pos: new Float32Array(pos), nrm: new Float32Array(nrm), beat: new Float32Array(beat), fat: new Float32Array(fat), ao: new Float32Array(ao), idx: nv > 65535 ? new Uint32Array(idx) : new Uint16Array(idx) };
}).filter(m => m.idx.length);

const chunks = []; let off = 0; const bufferViews = [], accessors = [], meshes = [], nodes = [];
const put = (arr, target) => { const pad = (4 - (arr.byteLength % 4)) % 4; bufferViews.push({ buffer: 0, byteOffset: off, byteLength: arr.byteLength, target }); chunks.push(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), Buffer.alloc(pad)); off += arr.byteLength + pad; return bufferViews.length - 1; };
let outTris = 0;
for (const m of merged) {
  const n = m.pos.length / 3, mn = [0, 1, 2].map(k => { let v = Infinity; for (let i = 0; i < n; i++) v = Math.min(v, m.pos[3 * i + k]); return v; }), mx = [0, 1, 2].map(k => { let v = -Infinity; for (let i = 0; i < n; i++) v = Math.max(v, m.pos[3 * i + k]); return v; });
  accessors.push({ bufferView: put(m.pos, 34962), componentType: 5126, count: n, type: 'VEC3', min: mn, max: mx });
  accessors.push({ bufferView: put(m.nrm, 34962), componentType: 5126, count: n, type: 'VEC3' });
  accessors.push({ bufferView: put(m.beat, 34962), componentType: 5126, count: n, type: 'VEC2' });
  accessors.push({ bufferView: put(m.fat, 34962), componentType: 5126, count: n, type: 'SCALAR' });
  accessors.push({ bufferView: put(m.ao, 34962), componentType: 5126, count: n, type: 'SCALAR' });
  accessors.push({ bufferView: put(m.idx, 34963), componentType: m.idx instanceof Uint32Array ? 5125 : 5123, count: m.idx.length, type: 'SCALAR' });
  const a = accessors.length; outTris += m.idx.length / 3;
  meshes.push({ name: m.name, primitives: [{ attributes: { POSITION: a - 6, NORMAL: a - 5, _BEAT: a - 4, _FAT: a - 3, _AO: a - 2 }, indices: a - 1, mode: 4 }] });
  nodes.push({ name: m.name, mesh: meshes.length - 1 });
}
const ATTRIBUTION = 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International';
const gltf = { asset: { version: '2.0', generator: 'Shred tools/build-heart.mjs', copyright: ATTRIBUTION }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors, bufferViews, buffers: [{ byteLength: off }] };
let json = Buffer.from(JSON.stringify(gltf)); json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const bin = Buffer.concat(chunks);
const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(json.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'heart.glb'), Buffer.concat([head, jh, json, bh, bin]));
fs.writeFileSync(path.join(outDir, 'parts.txt'), `# kept (${kept.length})\n${kept.join('\n')}\n\n# left out: inside the chambers (${dropped.length})\n${dropped.join('\n')}\n`);
console.log(`heart.glb: ${kept.length} parts kept, ${dropped.length} left out, ${origTris} → ${outTris} triangles, ${(off / 1e6).toFixed(2)} MB, walls RV ${INFLATE['cavity of right ventricle'] * 1000} mm, LV ${INFLATE['cavity of left ventricle'] * 1000} mm`);
