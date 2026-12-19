// Muscle overlay (anatomy brief, 15 Dec 2026): which muscles are drawn for an exercise, what the viewer says, and the
// built muscle files (models/skeleton/muscles-<lod>.glb) — counts, sizes, skin weights and that they sit on the bones.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MUSCLE_GROUPS, MUSCLE_PARTS, NOT_IN_MODEL, musclesFor, muscleNote, sideSegs, meshName, MUSCLES_URL, loadMuscles } from '../js/muscles3d.js';
import { parseGLB } from '../js/skeleton3d.js';
import { MUSCLES, LIBRARY, LIB } from '../js/library.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, fails = 0;
const check = (name, ok, extra = '') => { n++; if (!ok) { fails++; console.log('FAIL', name, extra); } };

/* ---------- Groups and parts ---------- */
for (const g of MUSCLES.filter(x => x !== 'Full body')) check(`library group ${g} has muscles to draw`, (MUSCLE_GROUPS[g] || []).length > 0);
for (const [g, ms] of Object.entries(MUSCLE_GROUPS)) for (const m of ms) check(`${g}: ${m} has a mesh entry`, !!MUSCLE_PARTS[m]);
const manifest = JSON.parse(readFileSync(join(ROOT, 'models/skeleton/manifest.json'), 'utf8'));
const SEGS = new Set(manifest.segments.map(s => s.name));
for (const [m, p] of Object.entries(MUSCLE_PARTS)) {
  // 17 Dec 2026: a muscle may span two element files (two heads) and name its left file (fjL); every id is still checked.
  check(`${m}: BodyParts3D element id`, [...[].concat(p.fj), ...[].concat(p.fjL || [])].every(f => /^FJ\d{4}M?$/.test(f)), p.fj);
  for (const side of ['L', 'R']) check(`${m} ${side}: follows real rig segments`, sideSegs(p.segs, side).every(s => SEGS.has(s)), sideSegs(p.segs, side).join(','));
}
const allIds = Object.values(MUSCLE_PARTS).flatMap(p => [...[].concat(p.fj), ...[].concat(p.fjL || [])]); // 17 Dec 2026: arrays and fjL
check('ids are unique', new Set(allIds).size === allIds.length);
check('sideSegs keeps midline segments', sideSegs(['pelvis', 'femur', 'shank'], 'L').join() === 'pelvis,femurL,shankL');
check('mesh names carry the side', meshName('soleus', 'R') === 'soleus|R');
// Every exercise in the library resolves to groups the overlay knows (no typo'd group silently drawing nothing).
const unknown = LIBRARY.flatMap(x => (x.muscles || []).filter(g => g !== 'Full body' && !MUSCLE_GROUPS[g]).map(g => `${x.id}:${g}`));
check('every library muscle group is known to the overlay', !unknown.length, unknown.slice(0, 5).join(' '));
check('the preview demo uses the library\'s Back Squat list', JSON.stringify(LIB.squat.muscles) === JSON.stringify(['Quads', 'Glutes', 'Core']));

/* ---------- Picking ---------- */
const sq = musclesFor(['Quads', 'Glutes', 'Core']);
check('squat: Quads are the main target', JSON.stringify(sq.groups) === JSON.stringify({ main: ['Quads'], also: ['Glutes', 'Core'] }), JSON.stringify(sq.groups));
// 17 Dec 2026: vastus intermedius added to Quads (now in the bundled file), so 4 quad muscles × 2 sides.
check('squat: both sides of each quad muscle', sq.main.length === 8 && sq.main.includes('vastus intermedius|L') && sq.main.includes('rectus femoris|L') && sq.main.includes('vastus medialis|R'), sq.main.join());
check('squat: glutes and the external oblique drawn as "also"', sq.also.includes('gluteus maximus|L') && sq.also.includes('external oblique|R') && !sq.also.some(x => sq.main.includes(x)));
check('squat: Core says what the model lacks', sq.missing.includes('rectus abdominis'), sq.missing.join());
const row = musclesFor(['Back', 'Biceps']);
check('row: latissimus dorsi named as not in the model', row.missing.includes('latissimus dorsi'));
const full = musclesFor(['Full body']);
check('Full body: every group is main', full.groups.main.length === Object.keys(MUSCLE_GROUPS).length && !full.also.length);
check('unknown or empty lists draw nothing', musclesFor([]).main.length === 0 && musclesFor(['Nope']).main.length === 0 && musclesFor().main.length === 0);
check('a single string works', musclesFor('Calves').main.length === 6);

/* ---------- Words ---------- */
const note = muscleNote(sq);
check('note: main and also in words (not colour only)', /^Main: Quads\. Also: Glutes, Core\./.test(note), note);
check('note: "muscles this exercise usually works", from the library, not measured', /muscles this exercise usually works, from the exercise library\. Not measured from your set\./.test(note));
check('note: names what is not drawn', /Not drawn \(not in the 3D model\): rectus abdominis, internal oblique, transversus abdominis\./.test(note), note);
check('note: empty pick gives no note', muscleNote(musclesFor([])) === '' && muscleNote(null) === '');
const BANNED = /\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|activation|EMG)\b/i;
for (const g of [['Quads'], ['Back'], ['Full body'], ['Chest', 'Triceps', 'Shoulders']]) check(`note words for ${g}`, !BANNED.test(muscleNote(musclesFor(g))), muscleNote(musclesFor(g)));
check('NOT_IN_MODEL only lists groups the overlay has', Object.keys(NOT_IN_MODEL).every(g => MUSCLE_GROUPS[g]));

/* ---------- Loader ---------- */
check('URL per level', MUSCLES_URL('low') === 'models/skeleton/muscles-low.glb' && MUSCLES_URL() === 'models/skeleton/muscles-high.glb');
{
  let asked = null; const glb = await loadMuscles({ lod: 'medium', base: 'x/', fetchFn: async u => { asked = u; return { ok: true, arrayBuffer: async () => 'BUF' }; }, parse: b => ({ parsed: b }) });
  check('loader fetches only the chosen level and parses it', asked === 'x/models/skeleton/muscles-medium.glb' && glb.parsed === 'BUF');
  let threw = false; try { await loadMuscles({ fetchFn: async () => ({ ok: false, status: 404 }), parse: x => x }); } catch (e) { threw = /404/.test(e.message); }
  check('loader reports a missing file', threw);
}

/* ---------- Built files ---------- */
const CAPS = { high: 1100, medium: 600, low: 330 }, MB = { high: 3.5, medium: 2.1, low: 1.25 }; // tools/build-muscles.mjs caps
// 17 Dec 2026: 42 → 99 muscles. High budget 3.5 MB is the one docs/anatomy/asset-register.md set for adding muscles;
// medium and low scaled by the same factor [J]. The new muscles use reduced capScale to fit (js/muscles3d.js).
const bones = parseGLB(readFileSync(join(ROOT, 'models/skeleton/skeleton.glb')).buffer.slice(0));
const bbox = p => { const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[i + k]); mx[k] = Math.max(mx[k], p[i + k]); } return { mn, mx }; };
const centre = p => { const c = [0, 0, 0]; for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) c[k] += p[i + k]; return c.map(v => v / (p.length / 3)); };
for (const lod of ['high', 'medium', 'low']) {
  const f = join(ROOT, `models/skeleton/muscles-${lod}.glb`);
  check(`${lod}: muscle file built`, existsSync(f)); if (!existsSync(f)) continue;
  const raw = readFileSync(f), glb = parseGLB(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), names = Object.keys(glb.segments);
  check(`${lod}: one mesh per muscle and side`, names.length === Object.keys(MUSCLE_PARTS).length * 2, names.length);
  check(`${lod}: carries the CC BY attribution`, /BodyParts3D, © The Database Center for Life Science/.test(glb.copyright));
  check(`${lod}: size budget`, statSync(f).size < MB[lod] * 1e6, (statSync(f).size / 1e6).toFixed(2) + ' MB');
  check(`${lod}: listed in the manifest`, manifest.muscles?.[lod]?.meshes === names.length && manifest.muscles[lod].bytes === statSync(f).size);
  let bad = [];
  for (const [name, m] of Object.entries(glb.segments)) {
    const nv = m.pos.length / 3, k = m.segs.length;
    if (m.idx.length / 3 > CAPS[lod]) bad.push(`${name} tris ${m.idx.length / 3}`);
    if (!m.slots || m.slots.length !== nv * 2 || m.wt.length !== nv) { bad.push(`${name} attrs`); continue; }
    for (let v = 0; v < nv; v++) { if (!(m.wt[v] >= 0.5 - 1e-6 && m.wt[v] <= 1 + 1e-6) || m.slots[2 * v] >= k || m.slots[2 * v + 1] >= k) { bad.push(`${name} v${v}`); break; } }
    const [mus, side] = name.split('|');
    if (m.segs.join() !== sideSegs(MUSCLE_PARTS[mus].segs, side).join()) bad.push(`${name} segs ${m.segs}`);
  }
  check(`${lod}: triangle caps, weights in range (first slot the heavier), slots valid`, !bad.length, bad.slice(0, 4).join('; '));
  // Each muscle sits on its own side and near the bones it follows (same model space as the skeleton, no refit).
  const far = [];
  for (const [name, m] of Object.entries(glb.segments)) {
    const c = centre(m.pos), side = name.split('|')[1];
    if (Math.abs(c[0]) > 0.02 && Math.sign(c[0]) !== (side === 'L' ? 1 : -1)) far.push(`${name} wrong side x=${c[0].toFixed(3)}`);
    const boxes = m.segs.map(s => bbox(bones.segments[s].pos));
    const inside = boxes.some(b => [0, 1, 2].every(k => c[k] > b.mn[k] - 0.06 && c[k] < b.mx[k] + 0.06));
    if (!inside) far.push(`${name} centre ${c.map(v => v.toFixed(3))}`);
  }
  check(`${lod}: every muscle sits on its side, near its bones`, !far.length, far.slice(0, 4).join('; '));
  // Weights: the middle of the thigh follows the femur; the top of the calf blends femur and shank near the knee.
  const rf = glb.segments['vastus lateralis|L'], kneeY = manifest.joints.kneeL[1], hipY = manifest.joints.hipL[1];
  let mid = 0, midFemur = 0;
  for (let v = 0; v < rf.pos.length / 3; v++) { const y = rf.pos[3 * v + 1]; if (Math.abs(y - (kneeY + hipY) / 2) < 0.04) { mid++; if (rf.segs[rf.slots[2 * v]] === 'femurL' && rf.wt[v] > 0.9) midFemur++; } }
  check(`${lod}: mid-thigh of vastus lateralis follows the femur`, mid > 5 && midFemur / mid > 0.9, `${midFemur}/${mid}`);
}

if (fails) { console.log(`muscles3d: ${fails} of ${n} FAILED`); process.exit(1); }
console.log(`muscles3d: ${n} checks passed`);
