// A wide uploaded video fills the box and follows the person (31 Dec 2026). Drawing only.
import { readFileSync } from 'node:fs';
import { follow, screenUnit } from '../js/follow-view.js';
let bad = 0; const check = (n, ok, x = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : ' ' + JSON.stringify(x)}`); if (!ok) bad++; };
const person = (cx, cy, h, w = h * 0.3) => Array.from({ length: 33 }, (_, i) => ({ x: cx + ((i % 3) - 1) * w / 2, y: cy - h / 2 + h * i / 32, v: 0.9 }));
const box = { W: 1280, H: 720, vw: 362, vh: 546 }, r = 362 / 1280;
const on = (f, p) => ({ x: box.vw / 2 + (p.x - 640) * r * f.z + f.x, y: box.vh / 2 + (p.y - 360) * r * f.z + f.y });
for (const [n, cx] of [['in the middle', 640], ['near the left edge', 150], ['near the right edge', 1150]]) {
  const P = person(cx, 360, 560), f = follow(P, box);
  check(`a walker ${n} is shown at least twice as large`, f.z > 2, f);
  check(`…and is whole inside the box`, P.every(p => { const s = on(f, p); return s.x >= -1 && s.x <= 363 && s.y >= -1 && s.y <= 547; }), f);
  check(`…with no empty side`, on(f, { x: 0, y: 0 }).x <= 1 && on(f, { x: 1280, y: 0 }).x >= 361, f);
}
const lying = follow(person(640, 500, 160, 1100), box);
check('a person lying across the picture is not cut off', lying.z <= 1.1, lying);
check('an upright video is left alone', follow(person(360, 640, 900), { W: 720, H: 1280, vw: 362, vh: 546 }) === null);
check('nobody seen: the last view is kept, or the whole picture is shown', follow([], box).z === 1 && follow([], { ...box, prev: { z: 2, x: 5, y: 0 } }).z === 2);
{ let p = null; const a = follow(person(200, 360, 500), box); p = a; const b = follow(person(1100, 360, 500), { ...box, prev: p }); check('it moves smoothly, not in jumps', Math.abs(b.x - a.x) < 80, [a, b]); }
check('no size yet: nothing', follow(person(640, 360, 500), { W: 0, H: 0, vw: 1, vh: 1 }) === null && screenUnit({}) === 1);
check('words keep their screen size', Math.abs(screenUnit(box) - 1280 / 362) < 0.01 && Math.abs(screenUnit({ ...box, z: 2 }) - 640 / 362) < 0.01);
const app = readFileSync('js/app.js', 'utf8');
check('uploads only, and the view is put back afterwards', /live\.source !== 'camera' && live\.source !== 'demo'/.test(app) && /resetFollow\(\)/.test(app));
console.log(bad ? `${bad} FAILED` : 'follow-view: all pass'); process.exit(bad ? 1 : 0);
