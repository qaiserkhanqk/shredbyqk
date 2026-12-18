// Depth scan for food portions (QK, 18 Dec 2026): "when they take the picture, the camera scans the food and tells the
// calories, the depth of the bowl or food."
//
// SWITCHED OFF (DEPTH_FLAGS.depthScan = false, and it also needs BOWL_FLAGS.myBowl). It stays off until the
// weighed-meal check in docs/food/depth-scan-validation.md passes: a depth number that looks exact but is not checked
// is worse than the photo guess it replaces. The photo path (js/foodphoto.js) is unchanged and stays the default.
//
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
import { BOWL_FLAGS, fillVolume } from './bowl.js';

export const DEPTH_FLAGS = Object.freeze({ depthScan: false });
export const DEPTH_VERSION = 'depth-1';
export const DEPTH_VALIDATION = 'not yet checked against weighed meals';
// [J] judgement thresholds, to be confirmed by the weighed-meal check:
export const LIMITS = Object.freeze({
  minFoodMm: 4,        // a cell counts as food when it stands this far above the plate surface (sensor noise is ~1–2 mm at 30 cm)
  minCoverage: 0.7,    // at least 70% of the food area must have confident depth
  maxSpread: 0.15,     // frames must agree within 15% on the volume, or the scan is repeated
  minDistMm: 200, maxDistMm: 600, // LiDAR is steadiest at 20–60 cm from the food
  maxTiltDeg: 35,      // phone no more than 35° from looking straight down
});

export const canScan = (dev = {}, flags = { ...DEPTH_FLAGS, ...BOWL_FLAGS }) => !!(flags.depthScan && flags.myBowl && dev.native && dev.lidar);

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

/** Cells within radius rMm of the grid centre (or of centre [ci, cj] in cells). */
function disc(g, rMm, ci = (g.w - 1) / 2, cj = (g.h - 1) / 2) {
  const r = rMm / g.cellMm, out = [];
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if ((i - ci) ** 2 + (j - cj) ** 2 <= r * r) out.push([i, j]);
  return out;
}

/**
 * Plate or flat dish. The plate surface is the median height of a ring just inside the plate's rim (where no food
 * sits), so a plate's own thickness is never counted as food. Food = cells standing minFoodMm above that surface.
 * plate: { diameterMm } (saved vessel dims.rimMm, or a typical 260 mm dinner plate if unknown, said as a limit).
 */
export function heapVolume(g, { diameterMm = 260 } = {}) {
  const bad = scanProblem(g); if (bad) return { ml: null, why: bad };
  const R = diameterMm / 2, inner = disc(g, R * 0.92), ringIn = R * 0.8;
  const c = (g.w - 1) / 2, ring = inner.filter(([i, j]) => Math.hypot(i - c, j - c) * g.cellMm >= ringIn);
  const surface = median(ring.filter(([i, j]) => confAt(g, i, j) >= 1).map(([i, j]) => at(g, i, j)));
  if (!ok(surface)) return { ml: null, why: 'The plate\'s edge was not visible. Keep the whole plate in the frame.' };
  let mm3 = 0, food = 0, sure = 0;
  for (const [i, j] of inner) {
    const z = at(g, i, j);
    if (!ok(z) || z - surface < LIMITS.minFoodMm) continue;
    food++; if (confAt(g, i, j) >= 1) { sure++; mm3 += (z - surface) * g.cellMm * g.cellMm; }
  }
  if (!food) return { ml: null, why: 'No food stood above the plate. Is the plate empty, or the food very flat (like roti)?' };
  const coverage = sure / food;
  if (coverage < LIMITS.minCoverage) return { ml: null, why: 'Too much of the food was hidden or shiny for the sensor. Try again from straight above.', coverage };
  // Cells the sensor was unsure of are filled at the average height of the sure ones (said as the biggest uncertainty).
  const ml = (mm3 / sure) * food / 1000;
  return { ml, method: 'depth-heap', label: 'measured with the depth sensor', coverage, surfaceMm: surface, unknowns: coverage < 0.95 ? ['part of the food was hidden from the sensor'] : [] };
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
  if (!(ml > 0)) return { kcal: null, why: 'No volume.' };
  if (!density?.gPerMl || !density.source) return { kcal: null, g: null, why: 'No documented density for this dish yet, so the volume can\'t become grams. Pick a household measure instead.' };
  const g = ml * density.gPerMl;
  if (!(kcalPerG > 0)) return { kcal: null, g, why: 'Pick the dish so calories can be worked out.' };
  return { g, kcal: g * kcalPerG, label: `from volume × density (${density.source})` };
}

/** The native plugin's answer (plain arrays, null where unseen) → the grid the maths above uses. */
export function fromNative(r = {}) {
  const n = (r.w || 0) * (r.h || 0);
  if (!n || !Array.isArray(r.heights) || r.heights.length !== n) return { w: 0, h: 0, heights: null, cellMm: 0, planeFound: r.planeFound };
  return { w: r.w, h: r.h, cellMm: r.cellMm, heights: Float32Array.from(r.heights, v => (v == null ? NaN : v)),
    conf: Uint8Array.from(r.conf?.length === n ? r.conf : new Array(n).fill(2)), distMm: r.distMm, tiltDeg: r.tiltDeg, planeFound: r.planeFound, frames: r.frames };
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
