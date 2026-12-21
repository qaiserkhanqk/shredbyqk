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

// 18 Dec 2026 (QK: depth in the normal Snap, no setting): capture is on for LiDAR iPhones; using depth for the portion
// stays off until the photo-versus-depth comparison passes (js/calibrate.js compareStudy).
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"). Was: off by default.
// 19 Dec 2026, deliberate change back (QK final brief §6, validation gate): capture stays on; depth-driven portion
// changes are OFF until the production method beats photo-only on held-out weighed meals (docs/food/depth-scan-validation.md).
// 21 Dec 2026, QK "switch on each and every feature": depthPortion ships on; the person's own weighed-meal verdict still gates it (below).
check('depth capture on for LiDAR iPhones only; the depth-portion switch is on', D.DEPTH_FLAGS.depthCapture === true && D.DEPTH_FLAGS.depthPortion === true && D.canScan({ native: true, lidar: true }) && !D.canScan({ native: true, lidar: false }) && !D.canScan({ native: false, lidar: true }) && !D.canScan({ native: true, lidar: true }, { depthCapture: false }));

// ---- Plate: a 260 mm plate 12 mm thick with a dome of rice, radius 60 mm, 40 mm high. Dome (spherical cap) volume.
const capMl = (a, hh) => Math.PI * hh * (3 * a * a + hh * hh) / 6 / 1000;
const plate = (x, y, z0 = 12) => { const r = Math.hypot(x, y); if (r > 130) return 0; const a = 60, hh = 40, R = (a * a + hh * hh) / (2 * hh);
  return r < a ? z0 + Math.sqrt(R * R - r * r) - (R - hh) : z0; };
// 19 Dec 2026: heapVolume has no 260 mm default any more; the plate's size is passed as measured or saved.
const P260 = { diameterMm: 260 };
let r = D.heapVolume(grid(plate), P260);
check('plate: dome of rice measured within 5%', near(r.ml, capMl(60, 40), 0.05), { got: r.ml, want: capMl(60, 40) });
check('plate: the plate\'s own thickness is not counted', near(r.surfaceMm, 12, 0.02), r.surfaceMm);
check('plate: method and label say depth sensor', r.method === 'depth-heap' && /depth sensor/.test(r.label));
// Sensor noise ±1.5 mm (deterministic).
const noisy = (x, y) => plate(x, y) + 1.5 * Math.sin(x * 12.9898 + y * 78.233);
r = D.heapVolume(grid(noisy), P260);
check('plate: noise of ±1.5 mm keeps it within 10%', near(r.ml, capMl(60, 40), 0.10), r.ml);
check('empty plate: says so, no volume', D.heapVolume(grid((x, y) => (Math.hypot(x, y) <= 130 ? 12 : 0)), P260).ml === null);
// Shiny curry: 40% of the food area unsure → abstain.
r = D.heapVolume(grid(plate, { conf: (x, y) => (Math.hypot(x, y) < 60 && x > 10 ? 0 : 2) }), P260);
check('plate: too much unsure depth → asks to rescan', r.ml === null && /hidden or shiny/.test(r.why), r);
r = D.heapVolume(grid(plate, { conf: (x, y) => (Math.hypot(x, y) < 60 && x > 30 ? 0 : 2) }), P260);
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

// ---- One snap, no questions: plate or bowl from the shape (18 Dec 2026)
check('a plate is seen as a plate', D.shapeOf(grid(plate)).kind === 'plate');
// A round-bottomed katori: rim 75 mm across the inside radius, 45 mm deep inside on a 5 mm base, 3 mm walls; daal
// filled to 30 mm. Real bowls vary (flatter floors, straighter walls): the weighed comparison is what judges that.
const RS = (75 * 75 + 45 * 45) / (2 * 45);
const skat = (fill = 0) => (x, y) => { const r = Math.hypot(x, y); if (r > 78) return 0; if (r > 75) return 50; const floor = 5 + RS - Math.sqrt(RS * RS - r * r); return fill ? Math.max(floor, 5 + fill) : floor; };
const sDaal = Math.PI * 30 * 30 * (3 * RS - 30) / 3 / 1000;
const B4 = grid(skat(30), { cell: 4 });
const sh = D.shapeOf(B4);
check('a katori is seen as a bowl, with its rim height and radius', sh.kind === 'bowl' && near(sh.rimMm, 50, 0.02) && sh.rimRadiusMm > 70 && sh.rimRadiusMm <= 80, sh);
const kg = D.bowlGuess(B4);
check('daal in a round katori from one snap: within 15% (inside shape estimated, said so)', near(kg.ml, sDaal, 0.15) && kg.unknowns.length === 1 && /estimated/.test(kg.label), { got: kg.ml, want: sDaal });
check('an empty katori is said to be empty', /empty/.test(D.bowlGuess(grid(skat(), { cell: 4 })).why));
check('mealVolume picks the bowl method for a bowl and the plate method for a plate', D.mealVolume(B4).shape === 'bowl' && D.mealVolume(B4).method === 'depth-bowl' && D.mealVolume(grid(plate)).method === 'depth-heap');
check('mealVolume uses the saved plate width', near(D.mealVolume(grid(plate), { plateMm: 260 }).ml, capMl(60, 40), 0.05));
// ---- Learn my dishes: one empty snap records the dish's real inside; meals in it are measured against that, not a guess.
// A steel katori with a flat bottom and steep walls (not the round bowl the one-snap guess assumes).
const steelFloor = r => r < 55 ? 3 : 3 + (r - 55) ** 2 * 42 / 400;
const steel = (fill = 0) => (x, y) => { const r = Math.hypot(x, y); if (r > 78) return 0; if (r > 75) return 45; const f = steelFloor(r); return fill ? Math.max(f, 3 + fill) : f; };
const trueMl = fill => { let s = 0; for (let x = -75; x <= 75; x += 0.5) for (let y = -75; y <= 75; y += 0.5) { const r = Math.hypot(x, y); if (r <= 75) s += Math.max(0, 3 + fill - steelFloor(r)) * 0.25; } return s / 1000; };
const emptySteel = grid(steel(), { cell: 4 });
const prof = D.dishProfile(emptySteel);
check('an empty bowl gives its inside shape (rim, radius and floor by distance from the centre)', prof && near(prof.rimMm, 45, 0.03) && prof.rimRadiusMm > 70 && prof.floor.length > 10 && Math.abs(prof.floor[0] - 3) < 1.5, prof && { rim: prof.rimMm, r: prof.rimRadiusMm, f0: prof.floor[0] });
check('a dish with food in it is not learned as empty', D.dishProfile(grid(steel(25), { cell: 4 })) === null);
check('a plate is not learned (only bowls need their inside shape)', D.dishProfile(grid(plate)) === null);
const full = grid(steel(25), { cell: 4 }), want = trueMl(25);
const guessed = D.bowlGuess(full), known = D.mealVolume(full, { dishes: [prof] });
check('the one-snap guess misses a flat-bottomed katori by more than 15% (why learning helps)', !near(guessed.ml, want, 0.15), { guess: guessed.ml, want });
check('with the dish learned, the same meal is within 5%', near(known.ml, want, 0.05) && known.method === 'depth-bowl-known' && !known.unknowns?.length, { got: known.ml, want });
check('a learned dish is matched only when its rim fits (a bigger bowl falls back to the guess)', D.matchDish({ kind: 'bowl', rimMm: 45, rimRadiusMm: 74 }, [prof]) === prof && D.matchDish({ kind: 'bowl', rimMm: 60, rimRadiusMm: 74 }, [prof]) === null && D.matchDish({ kind: 'bowl', rimMm: 45, rimRadiusMm: 95 }, [prof]) === null);
check('mealVolume without learned dishes still guesses, and says the shape is estimated', D.mealVolume(full).method === 'depth-bowl');
check('learned dish, empty again: said to be empty, not a meal', /empty/.test(D.mealVolume(emptySteel, { dishes: [prof] }).why || ''));
// Real scans are noisy (about ±1.5 mm) and a dish is never set exactly in the middle of the circle.
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const jitter = (fn, s = 1.5) => (x, y) => fn(x, y) + (rnd() + rnd() + rnd() - 1.5) * s;
const profN = D.dishProfile(grid(jitter(steel()), { cell: 4 }));
check('learned from a noisy empty snap, a noisy meal is still within 5%', profN && near(D.mealVolume(grid(jitter(steel(25)), { cell: 4 }), { dishes: [profN] }).ml, want, 0.05));
check('noise alone in a learned empty dish is not a meal', /empty/.test(D.mealVolume(grid(jitter(steel()), { cell: 4 }), { dishes: [profN] }).why || ''));
const off = D.mealVolume(grid(jitter((x, y) => steel(25)(x - 16, y)), { cell: 4 }), { dishes: [profN] });
check('a dish set 16 mm off-centre is measured from its own middle (within 5%)', off.method === 'depth-bowl-known' && near(off.ml, want, 0.05), { got: off.ml, want });
check('native photo is kept with the depth', D.fromNative({ w: 1, h: 1, cellMm: 4, heights: [1], jpeg: 'data:image/jpeg;base64,AA' }).jpeg === 'data:image/jpeg;base64,AA');

// ---- Photo names and splits, depth measures the total (used only with depthPortion on)
const dens = { rice: { gPerMl: 0.8, source: 't' }, curry: { gPerMl: 1.0, source: 't' } };
const split = D.depthPortion([{ kind: 'rice', photoG: 160 }, { kind: 'curry', photoG: 200 }], 600, k => dens[k]);
// photo volume = 200 + 200 = 400 ml; depth 600 ml → everything ×1.5
check('two dishes: the photo\'s split is kept and scaled to the depth total', near(split[0].grams, 240, 0.001) && near(split[1].grams, 300, 0.001) && split[0].scale === 1.5);
check('no density for a dish → depth is not used', D.depthPortion([{ kind: 'rice', photoG: 160 }, { kind: 'bread', photoG: 80 }], 600, k => dens[k]) === null);
check('no volume → not used', D.depthPortion([{ kind: 'rice', photoG: 160 }], null, k => dens[k]) === null);

// ---- 19 Dec 2026 (QK final brief §6): the capture contract, no silent 260 mm plate, and the production gate.
{
  const still = { motionMm: 4, tiltSpreadDeg: 1, frames: 12 };
  const goodBowl = grid(skat(30), { cell: 4, ...still });
  check('capture: a steady, complete scan of a katori passes', D.captureProblem(goodBowl) === null, D.captureProblem(goodBowl));
  check('capture: no table plane → retake', /table/.test(D.captureProblem({ ...goodBowl, planeFound: false })));
  check('capture: missing confidence map → retake (never assumed sure)', /missing/.test(D.captureProblem({ ...goodBowl, conf: null })));
  check('capture: missing motion metadata → retake', /missing/.test(D.captureProblem({ ...goodBowl, motionMm: undefined })));
  check('capture: too few frames → retake', /frames/.test(D.captureProblem({ ...goodBowl, frames: 3 })));
  check('capture: the phone moved → retake', /moved/.test(D.captureProblem({ ...goodBowl, motionMm: 60 })) && /moved/.test(D.captureProblem({ ...goodBowl, tiltSpreadDeg: 15 })));
  check('capture: tilted / too close / too far → the same cues as before', /directly above/.test(D.captureProblem({ ...goodBowl, tiltDeg: 60 })) && /further away/.test(D.captureProblem({ ...goodBowl, distMm: 120 })) && /closer/.test(D.captureProblem({ ...goodBowl, distMm: 800 })));
  // The katori pushed off to one side so part of the rim is outside the grid.
  const cut = grid((x, y) => skat(30)(x - 110, y), { cell: 4, ...still });
  check('capture: rim not fully in view → retake', D.captureProblem(cut) !== null, D.captureProblem(cut));
  const shiny = grid(skat(30), { cell: 4, ...still, conf: (x, y) => (Math.hypot(x, y) < 70 && x > -20 ? 0 : 2) });
  check('capture: most of the food unsure (shiny gravy) → retake', D.captureProblem(shiny) !== null);
  // A plate whose size is unknown: measured from its own edge, never an assumed 260 mm.
  const small = (x, y) => { const r = Math.hypot(x, y); if (r > 100) return 0; const a = 50, hh = 30, R = (a * a + hh * hh) / (2 * hh); return r < a ? 12 + Math.sqrt(R * R - r * r) - (R - hh) : 12; };
  check('heapVolume without a plate size says so (no 260 mm default)', D.heapVolume(grid(small)).ml === null && /size was not measured/.test(D.heapVolume(grid(small)).why));
  const mv = D.mealVolume(grid(small));
  check('mealVolume on a 200 mm plate uses its measured edge, not 260 mm', mv.method === 'depth-heap' && near(mv.ml, capMl(50, 30), 0.08) && mv.widthMm > 180 && mv.widthMm < 215, { ml: mv.ml, want: capMl(50, 30), w: mv.widthMm });
  const bv = D.mealVolume(B4);
  check('mealVolume keeps what was measured apart: width seen; a filled bowl\'s inside depth unknown without a profile', bv.widthMm > 140 && bv.insideDepthMm === null && bv.profile === null);
  // One volume never spread across several foods, and nothing changes while the switch is off.
  const dens = { gPerMl: 1.05, source: 'weighed', n: 5 };
  const vol = { method: 'depth-bowl-known', ml: 220, coverage: 0.98 };
  const item = { kind: 'curry', photoG: 200 };
  const on = { depthCapture: true, depthPortion: true };
  check('gate: switch off → no depth portion', D.reviewedPortion({ volume: vol, verdict: 'depth-better', item, itemCount: 1, density: dens, clear: true, flags: { depthCapture: true, depthPortion: false } }) === null);
  check('gate: shipped switch on, but this person\'s weighed meals have not shown depth-better → no depth portion', D.reviewedPortion({ volume: vol, verdict: 'not-enough', item, itemCount: 1, density: dens, clear: true }) === null);
  check('gate: two foods on the plate → no depth portion', D.reviewedPortion({ volume: vol, verdict: 'depth-better', item, itemCount: 2, density: dens, clear: true, flags: on }) === null);
  check('gate: study not passed → no depth portion', D.reviewedPortion({ volume: vol, verdict: 'not-enough', item, itemCount: 1, density: dens, clear: true, flags: on }) === null);
  check('gate: a guessed bowl floor → no depth portion', D.reviewedPortion({ volume: { ...vol, method: 'depth-bowl' }, verdict: 'depth-better', item, itemCount: 1, density: dens, clear: true, flags: on }) === null);
  check('gate: under 95% seen, or density from fewer than 3 weighings → no depth portion', D.reviewedPortion({ volume: { ...vol, coverage: 0.9 }, verdict: 'depth-better', item, itemCount: 1, density: dens, clear: true, flags: on }) === null && D.reviewedPortion({ volume: vol, verdict: 'depth-better', item, itemCount: 1, density: { ...dens, n: 2 }, clear: true, flags: on }) === null);
  const ok1 = D.reviewedPortion({ volume: vol, verdict: 'depth-better', item, itemCount: 1, density: dens, clear: true, flags: on });
  check('gate: every condition met (switch on in a test only) → grams from volume × density', ok1 && Math.abs(ok1.grams - 231) < 1, ok1);
  check('depthPortion refuses a missing photo amount or an unsourced density', D.depthPortion([{ kind: 'curry', photoG: NaN }], 200, () => dens) === null && D.depthPortion([item], 200, () => ({ gPerMl: 1 })) === null);
  check('fromNative passes the motion metadata through and keeps a missing confidence map missing', (() => { const n = D.fromNative({ w: 1, h: 1, cellMm: 4, heights: [1], motionMm: 3, tiltSpreadDeg: 1 }); return n.motionMm === 3 && n.tiltSpreadDeg === 1 && n.conf === null; })());
}

// ---- Wording
const fsx = await import('node:fs'), src = ['../js/fooddepth.js', '../js/foodcam-ui.js'].map(f => fsx.readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
const strings = [...src.matchAll(/(['`])((?:(?!\1).){12,})\1/g)].map(m => m[2]);
check('no claim words in user text', !strings.some(t => /\b(accurate|validated|exact|precise|diagnos\w*|unlock\w*|elevate\w*)\b/i.test(t)), strings.filter(t => /\b(accurate|validated|exact|precise)\b/i.test(t)));

console.log(`fooddepth: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
