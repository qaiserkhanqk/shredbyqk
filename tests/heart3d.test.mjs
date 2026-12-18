// Tests for the anatomical pulse-check heart (js/heart3d.js, models/heart/heart.glb). Run: node tests/heart3d.test.mjs
import { readFileSync } from 'node:fs';
import { parseHeartGLB, heartFrame, cycle, deform, SHORTEN, PR_MS, HEART_ATTRIBUTION, phaseAt, beatTicks, replayAt, heartSize, framePace, camPace, CAM_MAX_SLOW } from '../js/heart3d.js';
import { PROTO_FLAGS, readProtoFlags, setProtoFlag } from '../js/proto-flags.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const file = readFileSync(new URL('../models/heart/heart.glb', import.meta.url));
const { meshes, copyright } = parseHeartGLB(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));

// Licence and size
ok(copyright === HEART_ATTRIBUTION && /CC Attribution 4\.0/.test(copyright), 'GLB carries the BodyParts3D CC BY 4.0 attribution');
ok(/creditsLine[^\n]*pulse-check heart: BodyParts3D/.test(readFileSync(new URL('../index.html', import.meta.url), 'utf8')), 'credits line names the heart');
for (const f of ['LICENCE.md', 'MODIFICATIONS.md', 'parts.txt']) ok(readFileSync(new URL(`../models/heart/${f}`, import.meta.url), 'utf8').length > 100, `models/heart/${f} present`);
const tris = Object.values(meshes).reduce((s, m) => s + m.idx.length / 3, 0);
ok(tris < 30000 && file.byteLength < 1e6, `phone budget: ${tris} triangles, ${(file.byteLength / 1e6).toFixed(2)} MB`);
ok(['muscle', 'artery', 'pulmonary', 'vein', 'coronaryArtery', 'coronaryVein'].every(n => meshes[n]), 'six tissue meshes');
ok(!/valve|leaflet|cusp|papillary/.test(readFileSync(new URL('../models/heart/parts.txt', import.meta.url), 'utf8').split('# left out')[0]), 'nothing from inside the chambers is kept');

// Anatomy sanity: model is heart-sized, apex below and to the body's left of the atria
const f = heartFrame(meshes.muscle);
ok(f.length > 0.07 && f.length < 0.16, `apex-to-atria length ${(f.length * 100).toFixed(1)} cm is heart-sized`);
ok(f.axis[1] > 0.3, 'long axis points up from the apex');
ok(f.apex[0] > f.atrium[0], 'apex sits to the body\'s left (+X) of the atria');

// One cycle: atria first, then ventricles, finished before the next beat, at 40-180 bpm
for (const bpm of [40, 60, 100, 180]) {
  const gap = 60000 / bpm, aPeak = [...Array(400).keys()].reduce((b, t) => cycle(t, gap).a > cycle(b, gap).a ? t : b, 0);
  const vStart = [...Array(Math.ceil(gap)).keys()].find(t => cycle(t, gap).v > 0);
  ok(aPeak < vStart && vStart <= PR_MS + 1, `${bpm} bpm: atria peak (${aPeak} ms) before ventricles start (${vStart} ms)`);
  ok(cycle(gap - 1, gap).v === 0 && cycle(gap - 1, gap).a === 0, `${bpm} bpm: relaxed again before the next beat`);
}

// Motion: ventricles shorten, atria shrink, far-away vessels stay put
const at = (m, i) => [m.pos[3 * i], m.pos[3 * i + 1], m.pos[3 * i + 2]], wt = (m, i) => [m.beat[2 * i], m.beat[2 * i + 1]];
const vi = [...Array(meshes.muscle.pos.length / 3).keys()].find(i => meshes.muscle.beat[2 * i] > 0.99 && at(meshes.muscle, i)[1] > f.apex[1] + 0.03);
const p0 = at(meshes.muscle, vi), p1 = deform(p0, wt(meshes.muscle, vi), { a: 0, v: 1 }, f);
const alongOf = p => (p[0] - f.apex[0]) * f.axis[0] + (p[1] - f.apex[1]) * f.axis[1] + (p[2] - f.apex[2]) * f.axis[2];
ok(Math.abs(alongOf(p1) / alongOf(p0) - (1 - SHORTEN.length)) < 1e-6, 'ventricle shortens by SHORTEN.length along its axis');
ok(SHORTEN.length < 0.197, 'drawn shortening is below real healthy strain (about 19.7%), so it never reads as a measurement');
const top = meshes.artery; let hi = 0; for (let i = 0; i < top.pos.length / 3; i++) if (top.pos[3 * i + 1] > top.pos[3 * hi + 1]) hi = i;
const q0 = at(top, hi), q1 = deform(q0, wt(top, hi), { a: 1, v: 1 }, f);
ok(Math.hypot(q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]) < 0.002, 'top of the aortic arch barely moves');
ok(Object.values(meshes).every(m => m.ao && m.ao.length === m.pos.length / 3 && Math.min(...m.ao) >= 0 && Math.max(...m.ao) <= 1), 'every tissue has baked shadows (_AO, 0..1)');
{ const ao = [...meshes.muscle.ao].sort((x, y) => x - y); ok(ao[Math.floor(ao.length * 0.9)] > 0.6 && ao[Math.floor(ao.length * 0.05)] < 0.15, 'shadows: open surfaces stay light, creases go dark'); }
ok(meshes.muscle.fat && Math.max(...meshes.muscle.fat) > 0.8 && meshes.muscle.fat.reduce((s, x) => s + (x > 0.5), 0) / meshes.muscle.fat.length < 0.25, 'groove fat covers the grooves, not the whole heart');

// Time ("4D"): phase words follow the cycle, the beat strip, replay of recorded beats, size
for (const bpm of [45, 72, 150]) { const g = 60000 / bpm;
  ok(phaseAt(10, g) === 'Top chambers squeeze' && cycle(10, g).a > 0, `${bpm} bpm: starts with the top chambers`);
  const mid = [...Array(Math.ceil(g)).keys()].find(t => phaseAt(t, g) === 'Main chambers squeeze');
  ok(mid != null && cycle(mid + 5, g).v > 0, `${bpm} bpm: main chambers squeeze while the ventricles move`);
  ok(phaseAt(g - 1, g) === 'Relax and refill', `${bpm} bpm: ends relaxed`); }
ok(JSON.stringify(beatTicks([1000, 5000, 9000, 12000], 10000, 10000).map(x => +x.toFixed(3))) === JSON.stringify([0.1, 0.5, 0.9]), 'strip: only past beats in the window, newest on the right');
const rec = [0, 800, 1650, 2400];
ok(replayAt(rec, 900).index === 1 && replayAt(rec, 900).ms === 100 && replayAt(rec, 900).gap === 850, 'replay: last beat, time since it and the real gap to the next');
ok(replayAt(rec, 2500).gap === 750 && replayAt([], 5).index === -1, 'replay: last beat keeps the previous gap; empty recording is safe');
ok(heartSize(428) === 280 && heartSize(428, 340) === 308 && heartSize(200) === 150, 'size: about 72% of the screen width, 150 to 280 px live');

// Wording, flag, offline shell
const src = readFileSync(new URL('../js/heart3d.js', import.meta.url), 'utf8');
ok(!/\b(diagnos|treat|cure|accurate|validated)/i.test(src.replace(/^\/\/.*$/gm, '')), 'no banned words in app strings');
ok(/HEART_LABEL/.test(src) && /BodyParts3D, © DBCLS, CC BY 4\.0/.test(src), 'label and on-screen credit shown with the heart');
// 17 Dec 2026, QK: "turn on the heart illustration". ON for everyone; a phone can still switch it off.
{ const mem = { v: null, getItem() { return this.v; }, setItem(k, x) { this.v = x; } };
  ok(PROTO_FLAGS.heartIllustration.default === true && readProtoFlags(mem).heartIllustration === true, 'heartIllustration is ON by default');
  setProtoFlag('heartIllustration', false, mem); ok(readProtoFlags(mem).heartIllustration === false, 'a phone can still switch the heart off, and it stays off'); }
ok(!/prototype/i.test(PROTO_FLAGS.heartIllustration.label), 'label no longer says prototype');
// Pacing: the heart must never take time from the pulse reading. Drawing runs in a worker (js/heart3d-worker.js), and
// frames are spaced by their measured cost so a hot or slow phone does less.
ok(framePace(1).interval >= 1000 / 30 - 0.01 && framePace(1).scale === 1 && !framePace(1).flat, 'pacing: at most 30 fps when drawing is cheap');
ok(framePace(10).interval >= 80 && framePace(10).scale === 0.5 && framePace(200).interval === 1000, 'pacing: slower and half resolution as drawing gets heavy, never under 1 fps');
ok([1, 4, 7, 9, 12, 19, 30, 59].every(l => l / framePace(l).interval <= 0.125 + 1e-9 || framePace(l).interval === 1000 / 30), 'pacing: 3D frames use at most an eighth of the drawing thread');
ok(framePace(61).flat && !framePace(59).flat, 'pacing: a device too slow for 3D gets the flat drawing');
// Camera guard: the camera's own frame rate steers the heart (17 Dec 2026: the 3D heart cut the browser camera to 198 frames in 30 s from 707).
{ const run = rs => rs.reduce((st, r) => camPace(st, r), undefined);
  ok(run([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]).slow === 1, 'camera guard: starts cautious and reaches full speed while the camera keeps up');
  ok(run([0.8]).slow > camPace(undefined, NaN).slow && run([0.22]).slow > run([0.8]).slow, 'camera guard: a camera falling behind slows the heart, faster the worse it is');
  ok(run([0.22, 0.3, 0.5]).slow === CAM_MAX_SLOW && (1000 / 30) * CAM_MAX_SLOW >= 999, 'camera guard: slowest is once a second');
  ok(run([0.5, 0.5, 0.5, 0.98, 0.98, 0.98]).slow < CAM_MAX_SLOW, 'camera guard: speeds up again after three good seconds');
  ok(run([0.5, 0.5, 0.5, 0.5, 0.5, 0.5]).slow === CAM_MAX_SLOW, 'camera guard: a camera that stays behind keeps the heart at once a second (no flat switch: it costs the camera the same)');
  ok(run([NaN, undefined]).slow === camPace(undefined, NaN).slow, 'camera guard: no reading changes nothing'); }
const workerSrc = readFileSync(new URL('../js/heart3d-worker.js', import.meta.url), 'utf8'), vitalsSrc = readFileSync(new URL('../js/vitals.js', import.meta.url), 'utf8');
ok(/case 'cam':[^\n]*camPace/.test(workerSrc) && /pace\.cam\.slow/.test(workerSrc), 'camera guard: the worker obeys it');
ok(/heart\.camera\?\.\(/.test(vitalsSrc), 'camera guard: the pulse check reports the camera rate');
{ const w = readFileSync(new URL('../js/heart3d-worker.js', import.meta.url), 'utf8'), m = readFileSync(new URL('../js/heart3d.js', import.meta.url), 'utf8');
  ok(/transferControlToOffscreen/.test(m) && /new Worker\(new URL\('\.\/heart3d-worker\.js'/.test(m) && /getContext\('webgl'/.test(w) && !/getContext\('webgl'/.test(m), 'all WebGL drawing happens in the worker, none on the main thread');
  ok(/'js\/heart3d-worker\.js'/.test(readFileSync(new URL('../sw.js', import.meta.url), 'utf8')), 'the drawing worker is in the offline shell'); }
ok(/'js\/heart3d\.js'/.test(readFileSync(new URL('../sw.js', import.meta.url), 'utf8')), 'js/heart3d.js is in the offline shell');

console.log(fails ? `\n${fails} FAILED` : '\nall heart3d tests passed'); process.exit(fails ? 1 : 0);
