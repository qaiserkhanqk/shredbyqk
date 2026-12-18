// Tests for the 3D skin and scalp block (js/skin3d.js). Run: node tests/skin3d.test.mjs
import { readFileSync } from 'node:fs';
import { PARTS, PART_ID, ANATOMY_BADGE, SPEC, buildTissue, layers, cyclePhase, HAIR_CYCLE, LABELS, layoutLabels, tube, rng, flatSVG, TISSUE_LABEL, TISSUE_CREDIT, TONES } from '../js/skin3d.js';
import { PROTO_FLAGS, readProtoFlags } from '../js/proto-flags.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const research = readFileSync(new URL('../docs/research/skin3d-sources-2026-12-18.md', import.meta.url), 'utf8');
const src = readFileSync(new URL('../js/skin3d.js', import.meta.url), 'utf8');

// Flag: off by default
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"). Was: off by default.
ok(PROTO_FLAGS.skinTissue3D && PROTO_FLAGS.skinTissue3D.default === true, 'skinTissue3D flag exists and is ON by default');
ok(readProtoFlags({ getItem: () => null }).skinTissue3D === true, 'a new phone reads the flag as on');

// Every number in SPEC carries a source tag or a judgement tag, and every source tag is in the research file
const specBlock = src.slice(src.indexOf('export const SPEC'), src.indexOf('/** Hair growth cycle'));
const numLines = specBlock.split('\n').filter(l => /:\s*[\d.]+[,\s]|Object\.freeze\(\{ (amp|superficial|at)|unit:/.test(l));
ok(numLines.length >= 30 && numLines.every(l => /\[(S\d+|J)\]/.test(l)), `every SPEC figure is tagged [S..] or [J] (${numLines.length} lines)`);
const tags = new Set([...src.matchAll(/\[S(\d+)\]/g)].map(m => m[1]));
ok([...tags].every(t => new RegExp(`\\bS${t}\\b`).test(research)), `every source tag (${[...tags].map(t => 'S' + t).join(' ')}) is listed in docs/research`);
ok(/judgement/i.test(research) && /PMID/.test(research), 'research file lists PMIDs and the judgement calls');

// Anatomy: layers in order; bulbs in the fat on the scalp, in the dermis on the face; density follows the spec
for (const kind of ['scalp', 'face']) {
  const s = SPEC[kind], L = layers(s), t = buildTissue(kind);
  ok(L.epidermis[1] > L.papillary[1] && L.papillary[1] > L.reticular[1] && L.reticular[1] > L.fat[1], `${kind}: epidermis above dermis above fat`);
  ok(s.epidermis >= 0.05 && s.epidermis <= 0.1 && s.corneum < s.epidermis, `${kind}: epidermis 0.05–0.1 mm, corneum thinner`);
  const want = s.hairPerMm2 * s.block * s.block;
  ok(Math.abs(t.counts.hairs - want) <= Math.max(2, want * 0.1), `${kind}: ${t.counts.hairs} hairs for ${s.hairPerMm2}/mm² over ${s.block}×${s.block} mm`);
  const d = t.demo, bulbY = d.top[1] + d.dir[1] * d.length;
  if (kind === 'scalp') ok(bulbY < L.reticular[1] && bulbY > L.bottom, `scalp: growing bulb sits in the fat (${bulbY.toFixed(2)} mm)`);
  else ok(bulbY > L.reticular[1], `face: fine-hair bulb stays in the dermis (${bulbY.toFixed(2)} mm)`);
  const bulbXZ = [d.top[0] + d.dir[0] * d.length, d.top[2] + d.dir[2] * d.length];
  ok(d.top[0] > 0 && d.top[2] > 0 && bulbXZ[0] > 0 && bulbXZ[1] > 0, `${kind}: the shown follicle lies wholly in the cut-away corner`);
  ok(d.dir[1] < 0 && Math.abs(Math.asin(-d.dir[1]) * 180 / Math.PI - s.angleDeg) < 10, `${kind}: follicle slants at about ${s.angleDeg}°`);
  ok(d.bulge / d.length > 0.2 && d.bulge / d.length < 0.45, `${kind}: hair muscle inserts about a third of the way down`);
  const tris = Object.values(t.meshes).reduce((a, m) => a + m.idx.length / 3, 0);
  ok(tris < 90000, `${kind}: phone budget, ${tris} triangles`);
  for (const [k, m] of Object.entries(t.meshes)) if (!(m.pos.length === m.nrm.length && m.ext.length === m.pos.length / 3 * 4 && Math.max(...m.idx) < m.pos.length / 3 && m.pos.every(Number.isFinite))) ok(false, `${kind}: mesh ${k} is well formed`);
  ok(t.anchors.length === 10 && t.anchors.every(a => LABELS[a.id] && a.p.every(Number.isFinite)), `${kind}: 10 label points, all named`);
  const again = buildTissue(kind); ok(again.meshes.shaft.pos.length === t.meshes.shaft.pos.length && again.meshes.shaft.pos[100] === t.meshes.shaft.pos[100], `${kind}: same block every time (seeded)`);
  ok(/<svg[^>]+role="img"/.test(flatSVG(kind)), `${kind}: flat fallback drawing`);
}
ok(SPEC.face.sebaceous.size > SPEC.scalp.sebaceous.size && SPEC.face.shaftR < SPEC.scalp.shaftR / 2, 'face: bigger oil glands and much finer hairs than the scalp');

// Hair cycle loop: order anagen → catagen → telogen → new anagen; follicle shortens then regrows
const ph = [0, 3000, 7500, 10000, 14000, 15999].map(cyclePhase);
ok(ph.map(p => p.phase).join() === 'anagen,anagen,catagen,telogen,anagen,anagen', 'cycle phases in order');
ok(ph[0].k === 1 && ph[2].k < 1 && ph[3].k === HAIR_CYCLE.clubK && ph[4].k > HAIR_CYCLE.clubK, 'follicle shrinks in catagen, rests short in telogen, regrows');
ok(Math.abs(cyclePhase(HAIR_CYCLE.loopMs - 1).k - cyclePhase(0).k) < 0.01, 'loop joins without a jump');
ok(ph[4].hairK < ph[1].hairK, 'the new hair starts short after the old one is shed');
ok(/2–7/.test(ph[0].caption) && /9 in 10/.test(ph[0].caption) && /2–3 weeks/.test(ph[2].caption) && /3 months/.test(ph[3].caption), 'captions give the real durations and shares');

// Geometry helpers and labels
const tb = tube([[0, 0, 0], [0, 1, 0], [0, 2, 0]], 0.5, 6);
ok(tb.pos.length / 3 === 3 * 6 + 2 * 7 && tb.idx.length === 2 * 6 * 6 + 2 * 6 * 3, 'tube: rings plus capped ends');
ok(tb.pos.every((v, i) => i % 3 !== 1 || (v >= 0 && v <= 2)), 'tube: stays along its path');
const r1 = rng(3), r2 = rng(3); ok(r1() === r2() && r1() < 1, 'seeded random numbers repeat');
const lay = layoutLabels([...Array(8)].map((_, i) => ({ x: i % 2 ? 0.7 : 0.3, y: 0.5 + i * 0.001, facing: true })).concat([{ x: 0.5, y: 0.5, facing: false }]), { w: 360, h: 360 });
ok(lay.length === 8, 'labels turned away from the viewer are hidden');
for (const side of ['left', 'right']) { const ys = lay.filter(l => l.side === side).map(l => l.ty).sort((a, b) => a - b); ok(ys.every((y, i) => !i || y - ys[i - 1] >= 16.9), `${side} labels never overlap`); }
ok(Object.values(TONES).length === 3, 'three skin tones to choose from');

// QK brief 18 Dec 2026 ("Explore layers"): four selectable parts and a fixed "Anatomy example" badge
ok(Object.values(PARTS).map(p => p[0]).join('|') === 'Epidermis|Dermis|Subcutaneous tissue|Hair follicle', 'selectable parts: epidermis, dermis, subcutaneous tissue, hair follicle');
ok(Object.keys(PARTS).every(k => PART_ID[k] >= 0 && PARTS[k][2].every(id => LABELS[id])), 'each part maps to the shader and to real labels');
ok(ANATOMY_BADGE === 'Anatomy example' && /t3-badge[^`]*\$\{ANATOMY_BADGE\}/.test(src), 'the badge is drawn on the stage, in 3D and in the flat drawing');
ok(/webglcontextlost/.test(readFileSync(new URL('../js/skin3d-worker.js', import.meta.url), 'utf8')), 'a lost WebGL context falls back to the flat drawing');
ok(/ArrowLeft/.test(src) && /tabindex="0"/.test(src), 'the block turns with the keyboard');

// Words: an illustration, never a medical claim
const words = [TISSUE_LABEL, TISSUE_CREDIT, ANATOMY_BADGE, ...Object.values(LABELS).flat(), ...Object.values(PARTS).map(p => p[0] + ' ' + p[1]), ...ph.map(p => p.caption)].join(' ');
ok(/not a picture of yours/.test(TISSUE_LABEL), 'label says it is not a picture of the user');
ok(!/\b(diagnos\w*|treat\w*|cure\w*|accurate|validated)\b/i.test(words), 'no diagnose / treat / cure / accurate / validated');
ok(/skin3d\.js/.test(readFileSync(new URL('../sw.js', import.meta.url), 'utf8')), 'offline cache lists the 3D skin files');

console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
