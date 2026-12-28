// Depth scan for food portions (QK, 18 Dec 2026): "when they take the picture, the camera scans the food and tells the
// calories, the depth of the bowl or food."
//
// QK, 18 Dec 2026: "I don't want an additional step for my clients ... I wanted it when they turn on the camera to take
// a picture of their food." So there is no separate screen and no setting: on an iPhone with LiDAR the normal Snap
// button opens the depth camera (js/foodcam-ui.js), and one tap gives the photo AND the depth. Other phones keep the
// normal camera.
//
// Two switches, so nothing unchecked reaches anyone's calories:
//   • depthCapture (ON): the depth is measured with every snap on a LiDAR phone and kept on the log entry beside the
//     photo's own estimate. The review card says what was measured; it changes no amount.
//   • depthPortion (OFF): the depth decides the portion. It goes on only when the photo-versus-depth comparison
//     (compareStudy in js/calibrate.js, run from weighed meals) shows depth beats the photo; "if we can accurately
//     guess the calories by scanning the depth ... then I want this feature" (QK). The criteria are in
//     docs/food/depth-scan-validation.md.
// How it works. iPhones with LiDAR (12 Pro and later Pro models, recent iPad Pros) give a depth map of the scene.
// The native plugin (native/ios/FoodDepthPlugin.swift) finds the table with ARKit, then turns several depth frames
// into a height map: a square grid around the food, each cell holding the height above the table in millimetres
// (the median of the frames) and how sure the sensor was. Everything below is plain maths on that grid, so it can be
// tested without a phone:
//   • plate or flat dish: the food's volume is the space between the food's top surface and the plate's surface;
//   • a saved bowl or katori (js/bowl.js): the food's top surface gives the fill height inside the bowl, and the bowl's
//     own fill marks or size turn that into millilitres. The bowl is scanned empty once so the app knows how high its
//     inside floor sits above the table (the part of a bowl's height that holds no food).
// Millilitres become grams only with a documented density (bowl.js gramsFrom abstains without one), and grams become
// calories through the dish the photo recognised (js/nutrition.js). Every step can say "can't tell" instead of guessing.
import { fillVolume } from './bowl.js';

// 19 Dec 2026 (QK final brief §6, validation gate): v304 had both switches on although no weighed-meal check had run.
// Capture stays on (it is stored beside the photo estimate and shown as a measurement, never as calories). Depth-driven
// portion changes are OFF until the exact production method (reviewedPortion below) beats photo-only estimates on
// held-out weighed meals, as set out in docs/food/depth-scan-validation.md. Not a phone switch: a code change after the
// study, so an old saved flag cannot turn it on.
// 21 Dec 2026, QK: "switch on each and every feature". depthPortion is ON, but reviewedPortion below still changes an
// amount only after THIS person's own weighed meals give compareStudy's verdict 'depth-better', for one food, with a
// measured volume and a density from 3+ weighings. Until then the photo's amount stands.
export const DEPTH_FLAGS = Object.freeze({ depthCapture: true, depthPortion: true });
export const DEPTH_VERSION = 'depth-1';
export const DEPTH_VALIDATION = 'not yet checked against weighed meals';
// [J] judgement thresholds, to be confirmed by the weighed-meal check:
export const LIMITS = Object.freeze({
  minFoodMm: 4,        // a cell counts as food when it stands this far above the plate surface (sensor noise is ~1–2 mm at 30 cm)
  minCoverage: 0.7,    // at least 70% of the food area must have confident depth
  maxSpread: 0.15,     // frames must agree within 15% on the volume, or the scan is repeated
  minDistMm: 200, maxDistMm: 600, // LiDAR is steadiest at 20–60 cm from the food
  maxTiltDeg: 35,      // phone no more than 35° from looking straight down
  minFrames: 6,        // [J] at least half of the 12 requested depth frames reached the grid
  maxMotionMm: 25,     // [J] the phone moved no more than 25 mm during the frames (FoodDepthPlugin motionMm)
  maxTiltSpreadDeg: 6, // [J] and turned no more than 6° (tiltSpreadDeg)
  arcs: 12,            // the rim must be seen all the way round: 12 of 12 30° arcs
  minWidthMm: 60, maxWidthMm: 360, // [J] a katori to a big thaal; anything else is not one dish
});

/** The depth camera replaces the normal one in the iPhone app on a phone with LiDAR. */
export const canScan = (dev = {}, flags = DEPTH_FLAGS) => !!(flags.depthCapture && dev.native && dev.lidar);

const ok = v => Number.isFinite(v);
const median = a => { const s = a.filter(ok).sort((x, y) => x - y); if (!s.length) return NaN; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const at = (g, i, j) => g.heights[j * g.w + i];
const confAt = (g, i, j) => (g.conf ? g.conf[j * g.w + i] : 2);

/** Checks that apply to any scan: distance, tilt, and enough confident cells. Returns null or the reason to rescan. */
export function scanProblem(g) {
  if (!g || !g.w || !g.h || !g.heights || g.heights.length !== g.w * g.h || !(g.cellMm > 0)) return 'The scan came back empty. Try again.';
  if (ok(g.distMm) && (g.distMm < LIMITS.minDistMm || g.distMm > LIMITS.maxDistMm)) return g.distMm < LIMITS.minDistMm ? 'Hold the phone a little further away (about 30 cm).' : 'Hold the phone closer to the food (about 30 cm).';
  if (ok(g.tiltDeg) && g.tiltDeg > LIMITS.maxTiltDeg) return 'Hold the phone more directly above the food.';
  if (g.planeFound === false) return 'The table was not found. Put the plate on a flat surface and move the phone slowly.';
  return null;
}

/**
 * The native capture contract (19 Dec 2026, ported and tightened from QK's reference patch 28bc5749): every field the
 * plugin promises must be present and plausible, the phone must have held still, and the whole rim must be seen with
 * some table around it. Anything else means Retake, or the photo alone labelled as a photo estimate. Returns null when
 * the scan can be used, otherwise one short cue. Missing metadata is a problem, never a default.
 */
export function captureProblem(g) {
  if (!g || g.planeFound !== true) return 'Move slowly until the table is found.';
  const why = scanProblem(g);
  if (why) return why;
  if (!ok(g.cellMm) || g.cellMm < 2 || g.cellMm > 10 || !ok(g.distMm) || !ok(g.tiltDeg) || g.tiltDeg < 0 ||
      !Number.isInteger(g.frames) || !g.conf || g.conf.length !== g.heights.length) return 'Some depth data was missing. Try again.';
  if (g.frames < LIMITS.minFrames) return 'Too few depth frames. Hold still and try again.';
  if (!ok(g.motionMm) || !ok(g.tiltSpreadDeg)) return 'Some depth data was missing. Try again.';
  if (g.motionMm > LIMITS.maxMotionMm || g.tiltSpreadDeg > LIMITS.maxTiltSpreadDeg) return 'The phone moved. Hold still and try again.';
  const shape = shapeOf(g);
  if (!shape) return 'Put one plate or bowl in the circle.';
  const { ci, cj } = shape, radius = shape.rimRadiusMm || shape.edgeMm;
  const border = Math.min(ci, cj, g.w - 1 - ci, g.h - 1 - cj) * g.cellMm;
  if (!(2 * radius >= LIMITS.minWidthMm && 2 * radius <= LIMITS.maxWidthMm)) return 'Put one plate or bowl in the circle.';
  if (radius > border - 2 * g.cellMm) return 'Fit the whole rim and some table in the circle.';
  const area = disc(g, radius, ci, cj);
  let seen = 0; const arcs = new Set();
  for (const [i, j] of area) {
    const z = at(g, i, j);
    if (!ok(z) || confAt(g, i, j) < 1) continue;
    seen++;
    if (Math.hypot(i - ci, j - cj) * g.cellMm >= radius - 12 && z >= (shape.kind === 'bowl' ? shape.rimMm * 0.8 : 3))
      arcs.add(Math.floor((Math.atan2(j - cj, i - ci) + Math.PI) * LIMITS.arcs / (2 * Math.PI)) % LIMITS.arcs);
  }
  if (seen < area.length * LIMITS.minCoverage) return 'Too much was hidden from the sensor. Try again from straight above.';
  if (arcs.size < LIMITS.arcs) return 'Rim unclear. Centre the dish and try again.';
  return null;
}

/** Cells within radius rMm of the grid centre (or of centre [ci, cj] in cells). */
function disc(g, rMm, ci = (g.w - 1) / 2, cj = (g.h - 1) / 2) {
  const r = rMm / g.cellMm, out = [];
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if ((i - ci) ** 2 + (j - cj) ** 2 <= r * r) out.push([i, j]);
  return out;
}

/** The dish's own centre: the middle of everything standing 3 mm above the table, so a dish set off-centre in the guide
 * circle is still measured from its middle. Falls back to the circle's centre. */
function centreOf(g) {
  let si = 0, sj = 0, n = 0;
  for (const [i, j] of disc(g, 150)) { const z = at(g, i, j); if (ok(z) && confAt(g, i, j) >= 1 && z >= 3) { si += i; sj += j; n++; } }
  return n ? { ci: si / n, cj: sj / n } : { ci: (g.w - 1) / 2, cj: (g.h - 1) / 2 };
}

/**
 * Plate or flat dish. The plate surface is the median height of a ring just inside the plate's rim (where no food
 * sits), so a plate's own thickness is never counted as food. Food = cells standing minFoodMm above that surface.
 * plate: { diameterMm }: the saved plate size, or the plate's edge as measured in this scan. 19 Dec 2026: there is no
 * default; a typical 260 mm plate was assumed before, silently, whenever the size was unknown.
 */
export function heapVolume(g, { diameterMm = null } = {}) {
  const bad = scanProblem(g); if (bad) return { ml: null, why: bad };
  if (!(ok(diameterMm) && diameterMm > 0)) return { ml: null, why: 'The plate\'s size was not measured. Snap again with the whole plate in the circle.' };
  const { ci, cj } = centreOf(g);
  const R = diameterMm / 2, inner = disc(g, R * 0.92, ci, cj), ringIn = R * 0.8;
  const ring = inner.filter(([i, j]) => Math.hypot(i - ci, j - cj) * g.cellMm >= ringIn);
  const surface = median(ring.filter(([i, j]) => confAt(g, i, j) >= 1).map(([i, j]) => at(g, i, j)));
  if (!ok(surface)) return { ml: null, why: 'The plate\'s edge was not visible. Keep the whole plate in the frame.' };
  let mm3 = 0, food = 0, sure = 0, top = 0;
  for (const [i, j] of inner) {
    const z = at(g, i, j);
    if (!ok(z) || z - surface < LIMITS.minFoodMm) continue;
    food++; if (confAt(g, i, j) >= 1) { sure++; mm3 += (z - surface) * g.cellMm * g.cellMm; if (z - surface > top) top = z - surface; }
  }
  if (!food) return { ml: null, why: 'No food stood above the plate. Is the plate empty, or the food very flat (like roti)?' };
  const coverage = sure / food;
  if (coverage < LIMITS.minCoverage) return { ml: null, why: 'Too much of the food was hidden or shiny for the sensor. Try again from straight above.', coverage };
  // Cells the sensor was unsure of are filled at the average height of the sure ones (said as the biggest uncertainty).
  const ml = (mm3 / sure) * food / 1000;
  return { ml, method: 'depth-heap', label: 'measured with the depth sensor', coverage, surfaceMm: surface, maxHeightMm: top, unknowns: coverage < 0.95 ? ['part of the food was hidden from the sensor'] : [] };
}

/**
 * Calibrate a saved bowl or katori: scan it EMPTY once. Returns { floorMm, rimMm } (heights above the table) to keep on
 * the vessel as vessel.depthCal; the fill height of a later scan is the food's top surface minus floorMm.
 */
export function calibrateEmpty(g, vessel) {
  const bad = scanProblem(g); if (bad) return { cal: null, why: bad };
  const rim = vessel?.dims?.rimMm || g.rimMm; if (!(rim > 0)) return { cal: null, why: 'Add the bowl\'s width across the top first.' };
  const floor = median(disc(g, rim / 2 * 0.25).filter(([i, j]) => confAt(g, i, j) >= 1).map(([i, j]) => at(g, i, j)));
  const c = (g.w - 1) / 2, edge = disc(g, rim / 2 * 1.05).filter(([i, j]) => Math.hypot(i - c, j - c) * g.cellMm >= rim / 2 * 0.85);
  const top = Math.max(...edge.map(([i, j]) => at(g, i, j)).filter(ok));
  if (!ok(floor) || !ok(top) || top - floor < 10) return { cal: null, why: 'The bowl\'s inside was not clear. Scan it empty from straight above.' };
  return { cal: { floorMm: floor, rimMm: top, at: g.at || null, version: DEPTH_VERSION } };
}

/**
 * Food in a saved, calibrated bowl: the median height of the food's surface in the middle of the bowl, minus the bowl's
 * floor, is the fill height; bowl.js turns that into millilitres from the person's own fill marks or the bowl's size.
 */
export function bowlFill(g, vessel) {
  const bad = scanProblem(g); if (bad) return { ml: null, why: bad };
  const cal = vessel?.depthCal; if (!cal) return { ml: null, why: 'Scan this bowl empty once first, so the app knows how deep it is.' };
  const rim = vessel.dims?.rimMm; if (!(rim > 0)) return { ml: null, why: 'Add the bowl\'s width across the top first.' };
  const mid = disc(g, rim / 2 * 0.6), sure = mid.filter(([i, j]) => confAt(g, i, j) >= 1 && ok(at(g, i, j)));
  if (sure.length < mid.length * LIMITS.minCoverage) return { ml: null, why: 'The food\'s surface was not clear to the sensor. Try again from straight above.' };
  const surf = median(sure.map(([i, j]) => at(g, i, j)));
  const heightMm = surf - cal.floorMm;
  if (heightMm < 2) return { ml: null, why: 'The bowl looks empty.' };
  if (surf > cal.rimMm + 5) return { ml: null, why: 'Heaped above the rim: the depth can\'t see inside the heap. Enter grams or a household measure.' };
  const v = fillVolume(vessel, { heightMm });
  if (v.ml == null) return { ml: null, why: v.why };
  return { ml: v.ml, heightMm, method: v.method === 'marks' ? 'depth-marks' : 'depth-shape', label: `fill height measured with the depth sensor, ${v.label}`, unknowns: v.method === 'marks' ? [] : ['the bowl\'s shape is estimated from its size'] };
}

/** Several frames' volumes → one answer, or a request to scan again when they disagree. */
export function agree(vols) {
  const v = vols.filter(x => ok(x) && x > 0); if (v.length < 3) return { ml: null, why: 'Too few good frames. Hold still for two seconds.' };
  const m = median(v), spread = (Math.max(...v) - Math.min(...v)) / m;
  return spread > LIMITS.maxSpread ? { ml: null, why: 'The readings did not agree. Hold the phone still and try again.', spread } : { ml: m, spread };
}

/** Calories from a depth volume: only with a documented density and the dish's kcal per gram; otherwise abstain. */
export function kcalFrom(ml, { density = null, kcalPerG = null } = {}) {
  if (!ok(ml) || !(ml > 0)) return { kcal: null, why: 'No volume.' };
  if (!ok(density?.gPerMl) || density.gPerMl <= 0 || !density.source) return { kcal: null, g: null, why: 'No documented density for this dish yet, so the volume can\'t become grams. Pick a household measure instead.' };
  const g = ml * density.gPerMl;
  if (!ok(kcalPerG) || !(kcalPerG > 0)) return { kcal: null, g, why: 'Pick the dish so calories can be worked out.' };
  return { g, kcal: g * kcalPerG, label: `from volume × density (${density.source})` };
}

/** The native plugin's answer (plain arrays, null where unseen) → the grid the maths above uses. */
export function fromNative(r = {}) {
  const n = (r.w || 0) * (r.h || 0);
  if (!Number.isInteger(r.w) || !Number.isInteger(r.h) || r.w < 1 || r.h < 1 || n > 65536 || !Array.isArray(r.heights) || r.heights.length !== n) return { w: 0, h: 0, heights: null, cellMm: 0, planeFound: r.planeFound, jpeg: typeof r.jpeg === 'string' ? r.jpeg : null };
  // 19 Dec 2026: a missing confidence map means "unsure" (0), not "sure" (2); the capture check then asks for a retake.
  return { w: r.w, h: r.h, cellMm: r.cellMm, heights: Float32Array.from(r.heights, v => (v == null || !ok(+v) ? NaN : +v)),
    conf: r.conf?.length === n ? Uint8Array.from(r.conf, x => (x === 1 || x === 2 ? x : 0)) : null, distMm: r.distMm, tiltDeg: r.tiltDeg, planeFound: r.planeFound, frames: r.frames,
    motionMm: r.motionMm, tiltSpreadDeg: r.tiltSpreadDeg, jpeg: typeof r.jpeg === 'string' ? r.jpeg : null };
}

/** Call the phone: start the camera in a rectangle, scan around the tapped point, stop. Null outside the native app. */
export function native(cap = globalThis.Capacitor) {
  const P = cap?.isNativePlatform?.() ? cap.Plugins?.FoodDepth : null;
  if (!P) return null;
  return {
    supported: () => P.isSupported(),
    start: rect => P.start(rect),
    scan: async ({ u = 0.5, v = 0.5, frames = 12 } = {}) => fromNative(await P.scan({ u, v, frames, sizeMm: 320, cellMm: 4 })),
    stop: () => P.stop(),
  };
}

/**
 * Before and after: the same dish scanned empty, then with the food in. The food is what was added between the two
 * scans, so a bowl's or box's own depth and wall thickness cancel out without knowing its shape. The phone will have
 * moved a little between the scans, so the second height map is first lined up with the first: every small shift
 * (up to maxShiftMm each way) is tried and the one where the two maps differ least wins. The food changes only a small
 * part of the 32 cm grid, so the table and the dish's rim decide the fit. [J] maxShiftMm 32, a median fit within 3 mm.
 */
export function diffVolume(empty, full, { maxShiftMm = 32, radiusMm = 150 } = {}) {
  const bad = scanProblem(empty) || scanProblem(full); if (bad) return { ml: null, why: bad };
  if (empty.w !== full.w || empty.h !== full.h || empty.cellMm !== full.cellMm) return { ml: null, why: 'The two scans were different sizes. Scan the empty dish again.' };
  const { w, h, cellMm: c } = empty, k = Math.round(maxShiftMm / c);
  let best = { dx: 0, dy: 0, score: Infinity, fit: Infinity };
  for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) {
    const d = [];
    for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) {
      const i2 = i + dx, j2 = j + dy; if (i2 < 0 || j2 < 0 || i2 >= w || j2 >= h) continue;
      const a = at(empty, i, j), b = at(full, i2, j2); if (ok(a) && ok(b)) d.push(Math.abs(b - a));
    }
    if (d.length < w * h / 16) continue;
    // Each cell's difference is capped at 20 mm, so the food (which differs at every shift) can't outweigh the dish's rim
    // and edges lining up; the smaller shift wins a tie.
    const score = d.reduce((t, x) => t + Math.min(x, 20), 0) / d.length + Math.hypot(dx, dy) * 1e-6;
    if (score < best.score) best = { dx, dy, score, fit: median(d) };
  }
  if (!(best.fit <= 3)) return { ml: null, why: 'The two scans did not line up. Keep the dish in the circle, don\'t move it, and scan again.' };
  let mm3 = 0, food = 0, sure = 0, gone = 0, top = 0, n = 0;
  for (const [i, j] of disc(empty, radiusMm)) {
    const i2 = i + best.dx, j2 = j + best.dy; if (i2 < 0 || j2 < 0 || i2 >= w || j2 >= h) continue;
    const a = at(empty, i, j), b = at(full, i2, j2); if (!ok(a) || !ok(b)) continue;
    n++; const d = b - a;
    if (d <= -LIMITS.minFoodMm) { gone++; continue; }
    if (d < LIMITS.minFoodMm) continue;
    food++;
    if (confAt(empty, i, j) >= 1 && confAt(full, i2, j2) >= 1) { sure++; mm3 += d * c * c; if (d > top) top = d; }
  }
  if (n && gone / n > 0.05) return { ml: null, why: 'The dish seems to have moved between the scans. Scan it empty again.' };
  if (!food) return { ml: null, why: 'Nothing was added between the two scans.' };
  const coverage = sure / food;
  if (coverage < LIMITS.minCoverage) return { ml: null, why: 'Too much of the food was hidden or shiny for the sensor. Try again from straight above.', coverage };
  return { ml: (mm3 / sure) * food / 1000, method: 'depth-diff', label: 'measured with the depth sensor (empty, then with food)', coverage, maxHeightMm: top,
    shiftMm: [best.dx * c, best.dy * c], fitMm: best.fit, unknowns: coverage < 0.95 ? ['part of the food was hidden from the sensor'] : [] };
}

/**
 * One snap, no questions: is the food on a plate or in a bowl? The rim decides. A plate's surface sits a few mm above
 * the table; a bowl's rim stands 25 mm or more ([J]) above it with the food lower in the middle.
 */
export function shapeOf(g) {
  if (scanProblem(g)) return null;
  const { ci, cj } = centreOf(g), cells = [];
  for (const [i, j] of disc(g, 150, ci, cj)) { const z = at(g, i, j); if (ok(z) && confAt(g, i, j) >= 1) cells.push({ r: Math.hypot(i - ci, j - cj) * g.cellMm, z }); }
  // The dish's outer edge: the furthest point standing 3 mm above the table. The rim is the highest point within 15 mm
  // inside that edge, so food heaped in the middle of a plate is never taken for a bowl's rim.
  const dish = cells.filter(x => x.z >= 3); if (!dish.length) return null;
  const edge = Math.max(...dish.map(x => x.r));
  const ring = dish.filter(x => x.r >= edge - 15);
  const top = Math.max(...ring.map(x => x.z));
  if (top < 25) return { kind: 'plate', edgeMm: edge, ci, cj };
  const rimR = Math.max(...ring.filter(x => x.z >= top * 0.8).map(x => x.r));
  return { kind: 'bowl', rimMm: top, rimRadiusMm: rimR, ci, cj };
}

/**
 * Food in a bowl seen once, from above (no empty scan): the inside is taken as a round-bottomed bowl as deep as the rim
 * stands above the table, less 5 mm for the base ([J], said as the biggest unknown). The food's surface in the middle
 * gives the fill height; food heaped above the rim is added as a dome.
 */
export function bowlGuess(g, shape = shapeOf(g)) {
  const bad = scanProblem(g); if (bad) return { ml: null, why: bad };
  if (shape?.kind !== 'bowl') return { ml: null, why: 'Not a bowl.' };
  const a = shape.rimRadiusMm * 0.95, D = shape.rimMm - 5; if (!(a > 20 && D > 10)) return { ml: null, why: 'The bowl was not clear. Snap again from straight above.' };
  const { ci = (g.w - 1) / 2, cj = (g.h - 1) / 2 } = shape, mid = disc(g, a * 0.6, ci, cj), sure = mid.filter(([i, j]) => confAt(g, i, j) >= 1 && ok(at(g, i, j)));
  if (sure.length < mid.length * LIMITS.minCoverage) return { ml: null, why: 'The food\'s surface was not clear to the sensor. Snap again from straight above.' };
  const surf = median(sure.map(([i, j]) => at(g, i, j))), f = Math.min(D, surf - 5);
  // Food settles flat; an empty bowl's floor dips in the middle. A centre 3 mm or more below the area around it ([J])
  // is the bowl's own floor, not food.
  const centre = median(disc(g, 15, ci, cj).map(([i, j]) => at(g, i, j)));
  if (f < 3 || (ok(centre) && surf - centre >= 3)) return { ml: null, why: 'The bowl looks empty.' };
  const R = (a * a + D * D) / (2 * D); // sphere through the rim and the bottom
  let mm3 = Math.PI * f * f * (3 * R - f) / 3;
  const over = surf - shape.rimMm; if (over > 3) mm3 += Math.PI * over * (3 * (a * 0.8) ** 2 + over * over) / 6; // heap above the rim
  return { ml: mm3 / 1000, method: 'depth-bowl', coverage: sure.length / mid.length, label: 'fill height measured with the depth sensor; the bowl\'s inside shape is estimated', maxHeightMm: surf, unknowns: ['the bowl\'s inside shape is estimated from its rim'] };
}

/**
 * Learn my dishes. An empty bowl seen from straight above shows its whole inside, so one snap of it records the floor's
 * height at each distance from the centre (5 mm rings). Kept on the phone; null for a plate or a bowl with food in it.
 */
const RING_MM = 5;
export function dishProfile(g, shape = shapeOf(g)) {
  if (scanProblem(g) || shape?.kind !== 'bowl' || !/empty/.test(bowlGuess(g, shape).why || '')) return null;
  const { ci, cj } = shape, rings = [];
  for (const [i, j] of disc(g, shape.rimRadiusMm, ci, cj)) {
    const z = at(g, i, j); if (!ok(z) || confAt(g, i, j) < 1) continue;
    const k = Math.floor(Math.hypot(i - ci, j - cj) * g.cellMm / RING_MM); (rings[k] ||= []).push(z);
  }
  const floor = Array.from(rings, a => (a ? +median(a).toFixed(1) : null));
  // A ring the sensor did not see takes the ring inside it, so the profile has no holes.
  for (let k = 0; k < floor.length; k++) if (floor[k] == null) floor[k] = k ? floor[k - 1] : null;
  if (floor[0] == null || floor.length < 6) return null;
  return { id: 'dish-' + Math.round(shape.rimMm) + '-' + Math.round(shape.rimRadiusMm), rimMm: +shape.rimMm.toFixed(1), rimRadiusMm: +shape.rimRadiusMm.toFixed(1), ringMm: RING_MM, floor };
}

/** The learned dish this bowl is, by its rim: within 4 mm of height and 8 mm of radius [J]. Closest wins. */
export function matchDish(shape, dishes = []) {
  if (shape?.kind !== 'bowl') return null;
  let best = null, bestD = Infinity;
  for (const d of dishes || []) {
    const dh = Math.abs(d.rimMm - shape.rimMm), dr = Math.abs(d.rimRadiusMm - shape.rimRadiusMm);
    if (dh <= 4 && dr <= 8 && dh + dr < bestD) { best = d; bestD = dh + dr; }
  }
  return best;
}

/** The learned floor at a distance from the centre: read between ring middles, since walls rise steeply within a ring. */
function floorAt(dish, rMm) {
  const f = dish.floor, x = rMm / dish.ringMm - 0.5, k = Math.floor(x);
  if (k < 0) return f[0]; if (k >= f.length - 1) return f[f.length - 1];
  return f[k] + (f[k + 1] - f[k]) * (x - k);
}

/** Food in a learned dish: the food's surface minus the dish's own floor, point by point. Under 1.5 mm is sensor noise [J]. */
export function bowlKnown(g, dish, shape = shapeOf(g)) {
  const bad = scanProblem(g); if (bad) return { ml: null, why: bad };
  const { ci, cj } = shape || centreOf(g), area = g.cellMm * g.cellMm, reach = dish.rimRadiusMm * 0.97;
  let mm3 = 0, seen = 0, all = 0, top = -Infinity;
  for (const [i, j] of disc(g, reach, ci, cj)) {
    all++; const z = at(g, i, j); if (!ok(z) || confAt(g, i, j) < 1) continue; seen++;
    const d = z - floorAt(dish, Math.hypot(i - ci, j - cj) * g.cellMm); if (d > 1.5) { mm3 += d * area; top = Math.max(top, z); }
  }
  if (seen < all * LIMITS.minCoverage) return { ml: null, why: 'The food\'s surface was not clear to the sensor. Snap again from straight above.' };
  if (mm3 / 1000 < 15) return { ml: null, why: 'The bowl looks empty.' }; // under a tablespoon: sensor noise, not a meal [J]
  return { ml: mm3 / 1000, method: 'depth-bowl-known', coverage: seen / all, label: 'fill measured against this dish\'s own shape, learned from an empty snap', maxHeightMm: top, dishId: dish.id, unknowns: [] };
}

/** The meal's food volume from one snap: plate or bowl, whichever it is. A learned dish replaces the bowl guess. */
export function mealVolume(g, { plateMm = null, dishes = [] } = {}) {
  const sh = shapeOf(g);
  if (!sh) return { ml: null, why: scanProblem(g) || 'The scan came back empty.' };
  const known = matchDish(sh, dishes);
  // A plate: its saved size, else the edge measured in this scan (never an assumed 260 mm).
  const r = sh.kind === 'bowl' ? (known ? bowlKnown(g, known, sh) : bowlGuess(g, sh)) : heapVolume(g, { diameterMm: plateMm || 2 * sh.edgeMm });
  // What was measured, kept apart from what was estimated: the width across the rim is seen; a filled bowl hides its
  // floor, so its inside depth is known only from a saved empty profile of the same bowl.
  const widthMm = 2 * (sh.rimRadiusMm || sh.edgeMm);
  const insideDepthMm = known ? +(known.rimMm - known.floor[0]).toFixed(1) : null;
  return { ...r, shape: sh.kind, widthMm, insideDepthMm, profile: known ? known.id : null };
}

/**
 * Depth → grams for each dish of a meal (used only with depthPortion on). The photo names the dishes and splits the
 * amounts; depth measures the total. One dish: its grams are the volume × its density. Several: the photo's grams are
 * scaled together so their total volume matches what depth measured. density(kind) → { gPerMl, source } or null;
 * without a density for every dish the photo's own grams stand.
 */
export function depthPortion(items, ml, density) {
  if (!ok(ml) || !(ml > 0) || !items?.length || items.some(i => !ok(i.photoG) || i.photoG <= 0)) return null;
  const ds = items.map(i => density(i.kind));
  if (ds.some(d => !ok(d?.gPerMl) || !(d.gPerMl > 0) || !d.source)) return null;
  const photoMl = items.reduce((t, i, k) => t + i.photoG / ds[k].gPerMl, 0);
  if (!(photoMl > 0)) return null;
  const f = ml / photoMl;
  return items.map((i, k) => ({ ...i, grams: i.photoG * f, scale: f, source: ds[k].source }));
}

/**
 * The production gate (19 Dec 2026, from QK's reference patch, with the switch OFF): the only way a depth volume may
 * change an amount in the diary. All of these must hold, or the photo's amount stands:
 *   • DEPTH_FLAGS.depthPortion is on (it is off until the weighed-meal study passes);
 *   • compareStudy's verdict is 'depth-better' on actual weighed meals;
 *   • one food only: a single volume is never spread across several foods;
 *   • a measured volume: a plate, or a bowl with its saved empty profile (a filled bowl's hidden floor is never guessed);
 *   • 95% of the food seen by the sensor, a clear photo, and a density learned from 3 or more weighings of the same
 *     prepared dish.
 */
export function reviewedPortion({ volume, verdict, item, itemCount, density, clear, flags = DEPTH_FLAGS }) {
  if (!flags.depthPortion || !clear || verdict !== 'depth-better' || itemCount !== 1 ||
      !['depth-bowl-known', 'depth-heap'].includes(volume?.method) ||
      !(volume.coverage >= 0.95) || !(density?.n >= 3) || !item) return null;
  const result = depthPortion([item], volume.ml, () => density)?.[0];
  if (!result || !ok(result.grams) || result.grams < 1 || result.grams > 5000) return null;
  return result;
}
