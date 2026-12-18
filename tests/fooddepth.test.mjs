// Depth scan maths (js/fooddepth.js), 18 Dec 2026: synthetic height maps with known volumes. These prove the maths,
// not the sensor; the sensor is checked against weighed meals (docs/food/depth-scan-validation.md) before switch-on.
import * as D from '../js/fooddepth.js';
import { frustumMl } from '../js/bowl.js';

let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const near = (a, b, tol) => Number.isFinite(a) && Math.abs(a - b) <= tol * b;

// A 320 mm square grid at 2 mm cells, centred on the dish.
const grid = (fn, { cell = 2, size = 320, conf = null, ...extra } = {}) => {
  const w = Math.round(size / cell), h = w, heights = new Float32Array(w * h), c = new Uint8Array(w * h).fill(2);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i - (w - 1) / 2) * cell, y = (j - (h - 1) / 2) * cell; heights[j * w + i] = fn(x, y); if (conf) c[j * w + i] = conf(x, y); }
  return { w, h, cellMm: cell, heights, conf: c, distMm: 300, tiltDeg: 5, planeFound: true, ...extra };
};

check('switched off: both flags must be on, plus a native phone with LiDAR', D.DEPTH_FLAGS.depthScan === false && !D.canScan({ native: true, lidar: true }) && D.canScan({ native: true, lidar: true }, { depthScan: true, myBowl: true }) && !D.canScan({ native: true, lidar: false }, { depthScan: true, myBowl: true }));

// ---- Plate: a 260 mm plate 12 mm thick with a dome of rice, radius 60 mm, 40 mm high. Dome (spherical cap) volume.
const capMl = (a, hh) => Math.PI * hh * (3 * a * a + hh * hh) / 6 / 1000;
const plate = (x, y, z0 = 12) => { const r = Math.hypot(x, y); if (r > 130) return 0; const a = 60, hh = 40, R = (a * a + hh * hh) / (2 * hh);
  return r < a ? z0 + Math.sqrt(R * R - r * r) - (R - hh) : z0; };
let r = D.heapVolume(grid(plate));
check('plate: dome of rice measured within 5%', near(r.ml, capMl(60, 40), 0.05), { got: r.ml, want: capMl(60, 40) });
check('plate: the plate\'s own thickness is not counted', near(r.surfaceMm, 12, 0.02), r.surfaceMm);
check('plate: method and label say depth sensor', r.method === 'depth-heap' && /depth sensor/.test(r.label));
// Sensor noise ±1.5 mm (deterministic).
const noisy = (x, y) => plate(x, y) + 1.5 * Math.sin(x * 12.9898 + y * 78.233);
r = D.heapVolume(grid(noisy));
check('plate: noise of ±1.5 mm keeps it within 10%', near(r.ml, capMl(60, 40), 0.10), r.ml);
check('empty plate: says so, no volume', D.heapVolume(grid((x, y) => (Math.hypot(x, y) <= 130 ? 12 : 0))).ml === null);
// Shiny curry: 40% of the food area unsure → abstain.
r = D.heapVolume(grid(plate, { conf: (x, y) => (Math.hypot(x, y) < 60 && x > 10 ? 0 : 2) }));
check('plate: too much unsure depth → asks to rescan', r.ml === null && /hidden or shiny/.test(r.why), r);
r = D.heapVolume(grid(plate, { conf: (x, y) => (Math.hypot(x, y) < 60 && x > 30 ? 0 : 2) }));
check('plate: a little unsure depth → measured, and says part was hidden', r.ml > 0 && r.unknowns.length === 1, r);

// ---- Scan checks
check('too close → hold further away', /further away/.test(D.heapVolume(grid(plate, { distMm: 120 })).why));
check('too far → hold closer', /closer/.test(D.heapVolume(grid(plate, { distMm: 800 })).why));
check('tilted → hold above', /directly above/.test(D.heapVolume(grid(plate, { tiltDeg: 60 })).why));
check('no table found → says so', /table was not found/.test(D.heapVolume(grid(plate, { planeFound: false })).why));
check('a broken scan → empty message', /empty/.test(D.heapVolume({}).why));

// ---- Bowl: rim 150 mm, base 70 mm, depth 60 mm, 8 mm floor above the table (foot), filled to 35 mm with flat daal.
const dims = { rimMm: 150, baseMm: 70, depthMm: 60 }, FLOOR = 8;
const bowlShape = fillMm => (x, y) => { const r = Math.hypot(x, y); if (r > 76) return 0; if (r > 73) return FLOOR + 60;
  const wallH = r <= 35 ? 0 : (r - 35) / (75 - 35) * 60; return FLOOR + Math.max(wallH, fillMm || 0); };
const vessel = { id: 'v1', nickname: 'Ammi\'s katori', kind: 'bowl', dims, marks: null, rev: 1 };
const cal = D.calibrateEmpty(grid(bowlShape(0)), vessel);
check('calibrate: empty bowl gives its floor and rim heights', near(cal.cal?.floorMm, FLOOR, 0.05) && near(cal.cal?.rimMm, FLOOR + 60, 0.05), cal);
check('bowl: not calibrated → asks for an empty scan first', /empty once/.test(D.bowlFill(grid(bowlShape(35)), vessel).why));
const vc = { ...vessel, depthCal: cal.cal };
r = D.bowlFill(grid(bowlShape(35)), vc);
check('bowl: fill height measured', near(r.heightMm, 35, 0.05), r);
check('bowl: volume matches the bowl shape at that height', near(r.ml, frustumMl(dims, 35), 0.06), { got: r.ml, want: frustumMl(dims, 35) });
check('bowl: says the shape is estimated from its size', r.method === 'depth-shape' && r.unknowns.length === 1);
const marked = { ...vc, marks: [{ heightMm: 20, ml: 160 }, { heightMm: 40, ml: 380 }, { heightMm: 60, ml: 650 }] };
r = D.bowlFill(grid(bowlShape(35)), marked);
check('bowl with fill marks: uses the person\'s own marks', r.method === 'depth-marks' && near(r.ml, 160 + (380 - 160) * 15 / 20, 0.06), r);
check('bowl heaped above the rim → abstains', /Heaped above the rim/.test(D.bowlFill(grid((x, y) => (Math.hypot(x, y) < 70 ? FLOOR + 80 : bowlShape(0)(x, y))), vc).why));
check('bowl looks empty → says so', /empty/.test(D.bowlFill(grid(bowlShape(0)), vc).why));

// ---- Frames must agree
check('frames agree → median', D.agree([200, 205, 198, 210]).ml === 202.5);
check('frames disagree → rescan', D.agree([150, 210, 260]).ml === null);
check('too few frames → hold still', /Too few/.test(D.agree([200, 201]).why));

// ---- Calories only with a documented density
check('no density → no calories, says why', D.kcalFrom(300, { kcalPerG: 1.3 }).kcal === null);
const k = D.kcalFrom(300, { density: { gPerMl: 0.8, source: 'test source' }, kcalPerG: 1.3 });
check('density and dish → grams and calories', near(k.g, 240, 1e-9) && near(k.kcal, 312, 1e-9));

// ---- From the phone: nulls (unseen cells) become NaN, and a short answer is refused
const nat = D.fromNative({ w: 2, h: 2, cellMm: 4, heights: [1, null, 3, 4], conf: [2, 0, 1, 2], distMm: 300, tiltDeg: 3, planeFound: true });
check('native scan: null cells become unknown', Number.isNaN(nat.heights[1]) && nat.heights[3] === 4 && nat.conf[1] === 0);
check('native scan: wrong size is refused as empty', /empty/.test(D.heapVolume(D.fromNative({ w: 3, h: 3, heights: [1] })).why));
check('native scan: no table → no grid', D.fromNative({ planeFound: false, w: 0, h: 0 }).planeFound === false);

check('outside the native app there is no depth scanner', D.native({ isNativePlatform: () => false }) === null && D.native(undefined) === null);

// ---- Before and after (18 Dec 2026): a 150 mm katori 50 mm deep, scanned empty, then with 30 mm of daal in it, with the
// phone moved 8 mm right and 4 mm down between the scans. Real-world grid: 4 mm cells like the phone sends.
const kat = (fill = 0) => (x, y) => { const r = Math.hypot(x, y); if (r > 80) return 0; if (r > 75) return 50; const floor = 5 + (r / 75) ** 2 * 10; return fill ? Math.max(floor, 5 + fill) : floor; };
const shifted = (fn, sx, sy) => (x, y) => fn(x + sx, y + sy);
const daalMl = (() => { let v = 0; for (let y = -80; y < 80; y += 0.5) for (let x = -80; x < 80; x += 0.5) v += (kat(30)(x, y) - kat()(x, y)) * 0.25; return v / 1000; })();
const E4 = grid(kat(), { cell: 4 }), F4 = grid(shifted(kat(30), 8, -4), { cell: 4 });
r = D.diffVolume(E4, F4);
check('before/after: daal in a katori within 8%', near(r.ml, daalMl, 0.08), { got: r.ml, want: daalMl });
check('before/after: the phone moving between scans is lined up', Math.abs(r.shiftMm[0] + 8) <= 4 && Math.abs(r.shiftMm[1] - 4) <= 4, r.shiftMm);
check('before/after: says how high the food stands', r.maxHeightMm > 20 && r.method === 'depth-diff');
check('before/after: nothing added → says so', /Nothing was added/.test(D.diffVolume(E4, grid(kat(), { cell: 4 })).why));
check('before/after: dish taken away → moved', D.diffVolume(E4, grid(() => 0, { cell: 4 })).ml === null);
check('before/after: different grid sizes refused', /different sizes/.test(D.diffVolume(E4, grid(kat(30), { cell: 2 })).why));

// ---- Owner test switch: off by default, this phone only, and the shipped switch stays off
const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const ls = mem();
check('test switch: off by default', D.depthTestOn(ls) === false && !D.canTestScan({ native: true, lidar: true }, ls));
D.setDepthTest(true, ls);
check('test switch: on reaches the test screen only in the app on a LiDAR phone', D.canTestScan({ native: true, lidar: true }, ls) && !D.canTestScan({ native: false, lidar: true }, ls) && !D.canTestScan({ native: true, lidar: false }, ls));
check('test switch: does not switch the real scan on', D.DEPTH_FLAGS.depthScan === false && !D.canScan({ native: true, lidar: true }));
D.setDepthTest(false, ls);
check('test switch: off again', D.depthTestOn(ls) === false);
const row = D.testRow({ dish: ' Daal ', mode: 'diff', scaleG: '182', scans: [170, 176, 173], at: Date.UTC(2026, 11, 18, 10) });
check('test row: median volume, spread and grams per ml', row.ml === 173 && row.dish === 'Daal' && row.scaleG === 182 && row.gPerMl === 1.05 && row.spread === 0.035, row);
check('test row: scans that disagree keep no volume and say why', D.testRow({ scans: [100, 140, 120], scaleG: 100 }).ml === null);
D.saveTestRow(row, ls);
check('test rows: kept on this phone', D.readTestRows(ls).length === 1);
const csv = D.testCsv(D.readTestRows(ls));
check('test rows: CSV has a header and one line, no calories', csv.split('\n').length === 2 && /^date,dish,mode,scale_g/.test(csv) && !/kcal|calor/i.test(csv), csv);
check('test rows: delete', D.clearTestRows(ls).length === 0 && D.readTestRows(ls).length === 0);
const ui = (await import('node:fs')).readFileSync(new URL('../js/fooddepth-ui.js', import.meta.url), 'utf8');
check('test screen never shows calories', !/kcal|calorie/i.test(ui.replace(/^\s*\/\/.*$/gm, '')));

// ---- Wording
const src = (await import('node:fs')).readFileSync(new URL('../js/fooddepth.js', import.meta.url), 'utf8');
const strings = [...src.matchAll(/(['`])((?:(?!\1).){12,})\1/g)].map(m => m[2]);
check('no claim words in user text', !strings.some(t => /\b(accurate|validated|exact|precise|diagnos\w*|unlock\w*|elevate\w*)\b/i.test(t)), strings.filter(t => /\b(accurate|validated|exact|precise)\b/i.test(t)));

console.log(`fooddepth: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
