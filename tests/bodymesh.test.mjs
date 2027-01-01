// The blue lines over the standing body (js/bodymesh.js): inside the person, gone when the person is, and never part of a
// reading. The outlines here are made-up shapes, so this checks the drawing rules, not how it looks. node tests/bodymesh.test.mjs
import { readFileSync } from 'node:fs';
import { MESH, toGrid, spansAt, personOnly, outlineOf, buildBodyMesh, drawBodyMesh } from '../js/bodymesh.js';
import { analyse } from '../js/bodyscan.js';
let n = 0, fails = 0; const check = (name, ok, d = '') => { n++; if (!ok) { fails++; console.log('FAIL', name, d); } };
const W = 720, H = 1280, w = 360, h = 640;
/** A standing shape: head, trunk, two arms hanging free, two legs. extra adds something else in the room. */
const inside = (x, y) => Math.hypot(x - 360, (y - 200) * 0.8) < 60 || (y > 240 && y < 320 && Math.abs(x - 360) < 34) || (y >= 300 && y < 700 && Math.abs(x - 360) < 110) || (y >= 320 && y < 720 && Math.abs(Math.abs(x - 360) - 165) < 26) || (y >= 310 && y < 350 && Math.abs(x - 360) < 185) || (y >= 700 && y < 1180 && Math.abs(Math.abs(x - 360) - 60) < 42);
const mask = f => { const d = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = f(x * 2 + 1, y * 2 + 1) ? 1 : 0; return d; };
const px = Array.from({ length: 33 }, () => ({ x: 360, y: 200, v: 0.95 })); for (const [i, y, d] of [[11, 330, 100], [13, 500, 165], [15, 690, 165], [23, 690, 60], [25, 930, 60], [27, 1160, 60], [29, 1170, 60], [31, 1175, 70]]) for (const k of [0, 1]) px[i + k] = { x: 360 + (k ? -d : d), y, v: 0.95 };
const body = mask(inside), grid = toGrid(body, w, h), m = buildBodyMesh(grid, px, W, H);

check('a standing person gets lines, an edge and dots', m && m.lines.length / 4 > 300 && m.edge.length / 4 > 100 && m.dots.length > 200, m && [m.lines.length / 4, m.edge.length / 4].join());
{ // every point sits on the person (a row dips a little in the middle, so a few pixels of room)
  const near = (x, y, r = 16) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [0, -r * 2]].some(([a, b]) => inside(x + a, y + b)); let out = 0; for (let i = 0; i < m.lines.length; i += 2) if (!near(m.lines[i], m.lines[i + 1])) out++;
  check('the lines stay on the person', out === 0, out);
  let mids = 0; for (let i = 0; i < m.lines.length; i += 4) if (!near((m.lines[i] + m.lines[i + 2]) / 2, (m.lines[i + 1] + m.lines[i + 3]) / 2)) mids++;
  check('no line jumps from an arm to the body or across the legs', mids === 0, mids);
}
check('an arm held away from the body is a part of its own', spansAt(grid, 550, W, H).length === 3 && spansAt(grid, 950, W, H).length === 2 && spansAt(grid, 60, W, H).length === 0);
{ const chair = mask((x, y) => inside(x, y) || (x > 620 && y > 800 && y < 1100)), c = buildBodyMesh(toGrid(chair, w, h), px, W, H), far = a => { for (let i = 0; i < a.length; i += 2) if (a[i] > 600) return true; return false; };
  check('a chair beside the person gets no lines', !far(c.lines) && !far(c.edge)); }
check('no outline, no lines', buildBodyMesh(null, px, W, H) === null && buildBodyMesh(toGrid(new Float32Array(w * h), w, h), px, W, H) === null);
check('no trunk to size it by, no lines', buildBodyMesh(grid, null, W, H) === null && buildBodyMesh(grid, px.map((p, i) => (i === 23 ? { x: NaN, y: 0 } : p)), W, H) === null && buildBodyMesh(grid, px.map(() => ({ x: 5, y: 5, v: 1 })), W, H) === null);
{ const all = buildBodyMesh(toGrid(mask(() => true), w, h), px, W, H); check('a person filling the picture does not break it', all && all.lines.every(Number.isFinite) && all.edge.every(Number.isFinite)); }
{ const one = personOnly(grid, 360, 510, W, H); check('the person is kept whole', one && spansAt(one, 550, W, H).length === 3); check('the edge closes over the head', outlineOf(grid, W, H).some((v, i) => i % 2 && v < 135)); }
{ const other = toGrid(new Float32Array(w * h), w, h, grid); check('a new outline is mixed with the last one, so the edge does not shimmer', Math.abs(Math.max(...other.a) - (1 - MESH.mix)) < 1e-6); check('a turned phone starts a new outline', Math.max(...toGrid(new Float32Array(w * h), h, w, grid).a) === 0); }
{ // drawing leaves what it is given alone, and the posture reading is the same with it and without it
  const calls = { stroke: 0, fill: 0 }, g = { save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, rect() {}, stroke() { calls.stroke++; }, fill() { calls.fill++; } }, was = JSON.stringify(px), sum = body.reduce((a, b) => a + b, 0), r0 = JSON.stringify(analyse(px, 'front', { data: body, w, h }, W, H));
  drawBodyMesh(g, buildBodyMesh(toGrid(body, w, h), px, W, H), { W, H, t: 500, good: true }); const few = calls.stroke; drawBodyMesh(g, null, { W, H });
  check('drawn in a few strokes, and nothing at all without a mesh', few > 0 && few <= 8 && calls.stroke === few, few);
  check('joints and outline are not changed', JSON.stringify(px) === was && body.reduce((a, b) => a + b, 0) === sum);
  check('the posture reading is the same', JSON.stringify(analyse(px, 'front', { data: body, w, h }, W, H)) === r0);
}
{ const big = new Float32Array(960 * 1280).map((_, i) => (inside((i % 960) * 0.75, Math.floor(i / 960)) ? 1 : 0)), ts = []; for (let i = 0; i < 25; i++) { const t = performance.now(); buildBodyMesh(toGrid(big, 960, 1280), px, W, H); ts.push(performance.now() - t); } ts.sort((a, b) => a - b); console.log(`mesh worked out in ${ts[12].toFixed(1)} ms (middle of 25, this computer)`); check('worked out well inside one frame', ts[12] < 40, ts[12]); }
{ const src = readFileSync(new URL('../js/bodymesh.js', import.meta.url), 'utf8'); check('the file says it is a drawing', /It is a DRAWING/.test(src)); }
console.log(`bodymesh: ${n - fails} of ${n} passed`); process.exit(fails ? 1 : 0);
