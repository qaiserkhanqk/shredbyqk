// The skeleton on its own (QK, 31 Dec 2026): no old lines before or beside it, and the joint angles written on it.
import { readFileSync } from 'fs';
import * as P from '../js/prolab.js';
let bad = 0; const ok = (n, c, x = '') => { if (!c) { bad++; console.log('FAIL', n, x); } };
const rd = f => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'), app = rd('app.js'), ui = rd('live-skeleton-ui.js'), tr = rd('test-replay.js');
// a canvas that only writes down what it is asked to draw
const rec = () => { const log = { stroke: 0, text: [] }; const g = { canvas: { width: 720, height: 1280 }, log, measureText: t => ({ width: t.length * 8 }) };
  return new Proxy(g, { get: (o, k) => (k in o ? o[k] : k === 'stroke' ? () => { log.stroke++; } : k === 'fillText' ? t => { log.text.push(String(t)); } : typeof k === 'string' ? () => {} : undefined), set: (o, k, v) => { o[k] = v; return true; } }); };
const body = (dx = 0) => { const px = Array.from({ length: 33 }, () => ({ x: 360, y: 100, z: 0, v: 0.9 })); const at = (i, x, y) => { px[i] = { x: x + dx, y, z: 0, v: 0.9 }; px[i + 1] = { x: x + 12 + dx, y, z: 0, v: 0.9 }; };
  at(11, 360, 300); at(13, 390, 420); at(15, 440, 520); at(23, 350, 620); at(25, 420, 820); at(27, 360, 1040); at(29, 350, 1060); at(31, 400, 1070); return px; };
ok('the foot trails are gone', !/footTrails/.test(app));
ok('plain lines wait while the skeleton is on its way or on', /skel\?\.active \|\| skelComing\(\)/.test(app));
ok('they come back when it is off, cannot run, or has not come after 3 seconds', /get coming\(\) \{ return !dead && !failed && layer !== 'off' && !\(waitFrom/.test(ui));
ok('Pro view is told the same thing', (app.match(/body: skelOn\(\)/g) || []).length === 2 && !/body: !!skel\?\.active/.test(app));
ok('an uploaded clip shows no lines while its bones load', /linesOnly/.test(tr) && /if \(!out\.bones && linesOnly/.test(tr));
{ const v = new P.ProView(), g = rec(); for (let i = 0; i < 5; i++) v.draw(g, body(), i * 33, { value: 120, name: 'knee', body: true, test: true, panels: false });
  const deg = g.log.text.filter(t => /^\d+°$/.test(t)); ok('angles are written on the skeleton', deg.length >= 3, g.log.text.slice(0, 6)); ok('…as numbers only: no trail or arc behind them', !g.log.text.some(t => /3D/.test(t))); }
{ const v = new P.ProView(), seen = new Set(); for (let i = 0; i < 60; i++) { const g = rec(); v.draw(g, body(i % 2 ? 1.2 : 0).map((p, k) => (k === 25 ? { ...p, x: p.x + (i % 2) } : p)), i * 33, { value: 120, body: true, panels: false }); seen.add(g.log.text.filter(t => /°$/.test(t)).join()); } ok('a person standing still has steady numbers', seen.size === 1, [...seen]); }
{ const s = new P.SteadyNumbers(); ok('a real change shows at once', s.at('Knee', 90) === 90 && s.at('Knee', 91) === 90 && s.at('Knee', 95) === 95 && s.at('Hip', 40) === 40); }
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
