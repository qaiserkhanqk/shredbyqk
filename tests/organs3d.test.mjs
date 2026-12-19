// Organ layer for the anatomy viewer (17 Dec 2026): the bundled organ GLBs, their sides and placement in the skeleton,
// the wiring to js/organs.js, and that everything stays behind the organViews switch.
// Run: NODE_PATH=... TZ=Asia/Dubai node tests/organs3d.test.mjs
import { readFileSync, statSync } from 'node:fs';
import { parseGLB, ATTRIBUTION } from '../js/skeleton3d.js';
import { ORGAN_MESHES, ORGAN_COLORS, BUILT_ORGANS, organOf, organColour, ORGANS_URL, loadOrgans, MUSCLE_ALPHA_WITH_ORGANS } from '../js/organs3d.js';
import { ORGAN_FLAGS, ORGAN_ASSETS, canShow } from '../js/organs.js';
import { MUSCLE_COLORS, COLORS } from '../js/skeleton3d.js';

let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const ROOT = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, ROOT));
const glb = f => { const b = read(f); return parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const BANNED = /\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*)\b/i;

// ---- Switch and wiring
// 18 Dec 2026 (QK: "turn it on"): switched on; off is checked by passing it off explicitly.
check('organ views are on (QK, 18 Dec 2026)', ORGAN_FLAGS.organViews === true);
check('nothing can be shown with the switch off', BUILT_ORGANS.every(o => !canShow(o, { organViews: false })));
check('every built organ is in the asset list and marked available', BUILT_ORGANS.every(o => ORGAN_ASSETS[o]?.available === true), BUILT_ORGANS.filter(o => !ORGAN_ASSETS[o]?.available));
check('every available organ (apart from muscle) is built', Object.entries(ORGAN_ASSETS).filter(([k, a]) => a.available && k !== 'muscle').every(([k]) => BUILT_ORGANS.includes(k)));
check('the eight organs of the brief are built', ['kidneys', 'liver', 'pancreas', 'stomach', 'gallbladder', 'small intestine', 'large intestine', 'arteries'].every(o => BUILT_ORGANS.includes(o)), BUILT_ORGANS);
check('thyroid and heart stay unavailable (not in BodyParts3D 4.0 / other branch)', !ORGAN_ASSETS.thyroid.available && !ORGAN_ASSETS.heart.available && !BUILT_ORGANS.includes('heart'));
check('switched on, a built organ can be shown', canShow('liver', { organViews: true }) && !canShow('thyroid', { organViews: true }));
check('organOf strips the part', organOf('kidneys|L') === 'kidneys' && organOf('arteries|chest') === 'arteries' && organOf('liver') === 'liver');
check('each organ has its own colour, unlike bone and muscle', BUILT_ORGANS.every(o => ORGAN_COLORS[o]) && new Set(Object.values(ORGAN_COLORS).map(String)).size === Object.keys(ORGAN_COLORS).length
  && Object.values(ORGAN_COLORS).every(c => ![COLORS.bone, ...Object.values(MUSCLE_COLORS)].some(m => String(m) === String(c))));
check('organColour follows the organ', String(organColour('kidneys|R')) === String(ORGAN_COLORS.kidneys));
check('muscles go see-through with organs', MUSCLE_ALPHA_WITH_ORGANS > 0 && MUSCLE_ALPHA_WITH_ORGANS <= 0.35);
const sw = read('sw.js').toString();
check('sw.js lists js/organs3d.js', sw.includes("'js/organs3d.js'"));
check('no banned words in the organ files', !BANNED.test(read('js/organs3d.js').toString()) && !BANNED.test(read('js/organs.js').toString()));
const ui = read('js/anatomy-viewer-ui.js').toString();
check('the viewer only offers organs through canShow and the flags', /canShow\(o, flags\)/.test(ui) && /flags = ORGAN_FLAGS/.test(ui) && /organsOn \? `<button[^`]*data-av="organs"/.test(ui)); // 18 Dec 2026: template string (the button starts pressed for the gut view)
check('the viewer fetches organs only when they can be shown', /if \(organsOn\) \{[^}]*loadOrgans/.test(ui));
check('no banned words in the viewer', !BANNED.test(ui));

// ---- loadOrgans
{
  let asked = null; const fake = async u => { asked = u; return { ok: true, arrayBuffer: async () => 'buf' } };
  const r = await loadOrgans({ fetchFn: fake, lod: 'low', parse: b => ({ parsed: b }) });
  check('loadOrgans fetches the level asked for', asked === 'models/skeleton/organs-low.glb' && r.parsed === 'buf');
  let threw = false; try { await loadOrgans({ fetchFn: async () => ({ ok: false, status: 404 }), parse: x => x }); } catch { threw = true; }
  check('loadOrgans fails plainly when the file is missing', threw);
  check('default level is high', ORGANS_URL() === 'models/skeleton/organs-high.glb');
}

// ---- The files
const man = JSON.parse(read('models/skeleton/manifest.json'));
const sizes = {};
for (const lod of ['high', 'medium', 'low']) {
  const f = `models/skeleton/organs-${lod}.glb`, g = glb(f), names = Object.keys(g.segments);
  sizes[lod] = statSync(new URL(f, ROOT)).size;
  check(`${lod}: one mesh per ORGAN_MESHES entry, same names`, names.join() === ORGAN_MESHES.map(m => m.mesh).join(), names);
  check(`${lod}: CC BY attribution in the file`, g.copyright === ATTRIBUTION);
  check(`${lod}: manifest records it`, man.organs?.[lod]?.bytes === sizes[lod] && man.organs[lod].meshes === names.length);
  let ok = true, why = '';
  for (const [n, m] of Object.entries(g.segments)) {
    const spec = ORGAN_MESHES.find(x => x.mesh === n), nv = m.pos.length / 3;
    if (!m.slots || !m.wt || String(m.segs) !== String(spec.segs)) { ok = false; why = `${n}: segment data`; break; }
    if (m.slots.length !== 2 * nv || m.wt.length !== nv || m.nrm.length !== m.pos.length) { ok = false; why = `${n}: lengths`; break; }
    if ([...m.slots].some(s => s < 0 || s >= spec.segs.length || s !== Math.round(s)) || [...m.wt].some(w => !(w >= 0 && w <= 1))) { ok = false; why = `${n}: slot or weight out of range`; break; }
    if ([...m.idx].some(i => i >= nv)) { ok = false; why = `${n}: index out of range`; break; }
    if (spec.segs.some(s => !['torso', 'lumbar', 'pelvis', 'neck'].includes(s))) { ok = false; why = `${n}: follows a limb`; break; }
  }
  check(`${lod}: every vertex follows trunk segments with a valid weight`, ok, why);
}
check('high level under the 1.5 MB budget [J]', sizes.high < 1.5e6, sizes.high);
check('lighter levels are lighter', sizes.medium < sizes.high && sizes.low < sizes.medium, sizes);

// ---- Placement against the bundled skeleton (same model space; metres, +X body's left, +Y up, +Z front)
const sk = glb('models/skeleton/skeleton.glb').segments, org = glb('models/skeleton/organs-high.glb').segments;
const box = pos => { const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i + k]); mx[k] = Math.max(mx[k], pos[i + k]); } return { mn, mx }; };
const centre = pos => { const c = [0, 0, 0], n = pos.length / 3; for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) c[k] += pos[i + k] / n; return c; };
const inside = (p, b, pad = 0) => [0, 1, 2].every(k => p[k] >= b.mn[k] - pad && p[k] <= b.mx[k] + pad);
const ribs = box(sk.torso.pos), pelvis = box(sk.pelvis.pos), lumbar = box(sk.lumbar.pos);
const C = Object.fromEntries(Object.entries(org).map(([n, m]) => [n, centre(m.pos)]));
// Upper abdomen sits under the lower ribs: inside the rib cage's box (x and z) and between the pelvis top and the rib cage top.
for (const n of ['liver', 'stomach', 'gallbladder', 'pancreas', 'kidneys|L', 'kidneys|R']) check(`${n} sits inside the rib cage's outline`, inside(C[n], ribs) , [C[n], ribs]);
for (const n of ['small intestine', 'large intestine']) check(`${n} sits between the lower ribs and the pelvis`, C[n][1] > pelvis.mn[1] && C[n][1] < ribs.mx[1] && Math.abs(C[n][0]) < (pelvis.mx[0] - pelvis.mn[0]) / 2 && C[n][2] > lumbar.mn[2], [C[n], pelvis]);
check('the bowel reaches into the pelvis (rectum)', box(org['large intestine'].pos).mn[1] < pelvis.mx[1] - 0.05);
check('the iliac arteries reach into the pelvis', box(org['arteries|abdomen'].pos).mn[1] < pelvis.mx[1] - 0.05);
check('the arteries run from the neck to the pelvis', box(org['arteries|chest'].pos).mx[1] > ribs.mx[1] - 0.02 && box(org['arteries|abdomen'].pos).mn[1] < pelvis.mx[1]);
check('the descending aorta lies in front of the spine', C['arteries|abdomen'][2] > lumbar.mn[2]);
// Sides by geometry (+X is the body's left); the build stops on a mislabelled file, this checks the result.
check('left kidney on the body\'s left, right on the right', C['kidneys|L'][0] > 0.02 && C['kidneys|R'][0] < -0.02, [C['kidneys|L'], C['kidneys|R']]);
check('the kidneys mirror each other within 3 cm', Math.abs(C['kidneys|L'][0] + C['kidneys|R'][0]) < 0.03 && Math.abs(C['kidneys|L'][1] - C['kidneys|R'][1]) < 0.03);
check('liver and gallbladder on the body\'s right, stomach on the left', C.liver[0] < 0 && C.gallbladder[0] < 0 && C.stomach[0] > 0);
for (const n of ['arteries|chest', 'arteries|abdomen']) {
  const p = org[n].pos; let l = 0, r = 0; for (let i = 0; i < p.length; i += 3) { if (p[i] > 0.03) l++; if (p[i] < -0.03) r++; }
  check(`${n}: branches on both sides`, l > 20 && r > 20, [l, r]);
}

console.log(`organs3d: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
