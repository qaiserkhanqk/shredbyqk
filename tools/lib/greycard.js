// Grey-card camera calibration (launch brief §08, 15 Dec 2026). Pure maths on RGBA pixels; no DOM, no network.
// Purpose: measure how much frame-to-frame noise QK's iPhone camera leaves after its own noise reduction, to replace
// the provisional NOISE_SD = 1.5 in js/skincheck.js. This file NEVER changes NOISE_SD: a person reviews the report and
// changes it in a commit (docs/skin/greycard-calibration.md, "Rollback").
// One device, one card, one person = a PRELIMINARY single-device estimate. It is not validation of skin results,
// fairness or other phones: each visible skin claim needs its own reference standard (brief §08 item 2).
export const VERSION = 'greycard 1.0.0 (2026-12-15)';

// Quality limits [J] (our judgement, to be confirmed on the first real series): a capture that fails one gets a
// specific retake reason and is left out. Nothing is silently replaced.
export const QC = Object.freeze({
  clipHigh: 250, clipLow: 5, clipShare: 0.005,   // more than 0.5% of card pixels at the ends of the range → clipped
  glareOver: 40, glareShare: 0.005,              // more than 0.5% of pixels 40+ code values above the median → reflection
  meanMin: 40, meanMax: 215,                     // card too dark or too bright to measure noise on
  gradientMax: 12,                               // light changes by more than 12 code values across the card → uneven
  blurMin: 0.45,                                 // the card edge's 1-pixel step is under 45% of its 4-pixel step → blurred
  minCaptures: 3,                                // repeat noise needs at least 3 accepted captures of the same scene
  bootstrap: 200,
});

const luma = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; // in 8-bit code values, like NOISE_SD

/** Pixels of the region of interest as luma values. roi = { x, y, w, h } in pixels. */
export function roiLuma(rgba, width, roi) {
  const out = new Float64Array(roi.w * roi.h);
  for (let y = 0; y < roi.h; y++) for (let x = 0; x < roi.w; x++) out[y * roi.w + x] = luma(rgba, ((roi.y + y) * width + roi.x + x) * 4);
  return out;
}

/** Least-squares plane z = a + bx + cy over a w×h grid. Returns { a, b, c, fit(x, y), range } (range = max−min of the plane). */
export function planeFit(v, w, h) {
  let n = 0, sx = 0, sy = 0, sz = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const z = v[y * w + x]; n++; sx += x; sy += y; sz += z; sxx += x * x; syy += y * y; sxy += x * y; sxz += x * z; syz += y * z; }
  const mx = sx / n, my = sy / n, mz = sz / n;
  const cxx = sxx / n - mx * mx, cyy = syy / n - my * my, cxy = sxy / n - mx * my, cxz = sxz / n - mx * mz, cyz = syz / n - my * mz;
  const det = cxx * cyy - cxy * cxy || 1e-9, b = (cxz * cyy - cyz * cxy) / det, c = (cyz * cxx - cxz * cxy) / det, a = mz - b * mx - c * my;
  const corners = [a, a + b * (w - 1), a + c * (h - 1), a + b * (w - 1) + c * (h - 1)];
  return { a, b, c, fit: (x, y) => a + b * x + c * y, range: Math.max(...corners) - Math.min(...corners) };
}

/** How sharp the card's edge is: the step across the border over 1 pixel, as a share of the step over 4 pixels.
 *  About 1 for a sharp edge, small for a blurred one. Noise averages out along the border. null when the edge
 *  isn't visible against the background (less than 15 code values of contrast): sharpness then isn't judged. */
export function borderSharpness(rgba, width, height, roi) {
  const at = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? null : luma(rgba, (y * width + x) * 4));
  let near = 0, far = 0, n = 0;
  const add = (inA, outA, inB, outB) => { if ([inA, outA, inB, outB].some(v => v == null)) return; near += Math.abs(inA - outA); far += Math.abs(inB - outB); n++; };
  for (let x = roi.x + 4; x < roi.x + roi.w - 4; x++) {
    add(at(x, roi.y), at(x, roi.y - 1), at(x, roi.y + 3), at(x, roi.y - 4));
    add(at(x, roi.y + roi.h - 1), at(x, roi.y + roi.h), at(x, roi.y + roi.h - 4), at(x, roi.y + roi.h + 3));
  }
  for (let y = roi.y + 4; y < roi.y + roi.h - 4; y++) {
    add(at(roi.x, y), at(roi.x - 1, y), at(roi.x + 3, y), at(roi.x - 4, y));
    add(at(roi.x + roi.w - 1, y), at(roi.x + roi.w, y), at(roi.x + roi.w - 4, y), at(roi.x + roi.w + 3, y));
  }
  if (!n || far / n < 15) return null;
  return near / far;
}

/** Quality check of one capture. Returns { ok, reasons: [plain-English retake reasons], stats }. */
export function checkCapture({ rgba, width, height, roi, checkBlur = true }) {
  const v = roiLuma(rgba, width, roi), n = v.length, sorted = Float64Array.from(v).sort(), med = sorted[n >> 1];
  let mean = 0; for (const z of v) mean += z; mean /= n;
  let hi = 0, lo = 0, glare = 0; for (const z of v) { if (z >= QC.clipHigh) hi++; if (z <= QC.clipLow) lo++; if (z > med + QC.glareOver) glare++; }
  const plane = planeFit(v, roi.w, roi.h), sharp = checkBlur ? borderSharpness(rgba, width, height, roi) : null;
  const reasons = [];
  if (hi / n > QC.clipShare) reasons.push('Too bright: part of the card is pure white. Move away from the light or lower the exposure.');
  if (lo / n > QC.clipShare) reasons.push('Too dark: part of the card is pure black. Add a little light.');
  if (glare / n > QC.glareShare) reasons.push('Reflection on the card. Tilt the card or the phone slightly so no shine shows.');
  if (mean < QC.meanMin) reasons.push('The card is too dark to measure. Use a little more light.');
  if (mean > QC.meanMax) reasons.push('The card is too bright to measure. Use a little less light.');
  if (plane.range > QC.gradientMax) reasons.push('Uneven light across the card. Face the card towards the light so it is evenly lit.');
  if (checkBlur && sharp != null && sharp < QC.blurMin) reasons.push('Blurred: the edge of the card is not sharp. Hold still and tap to focus on the card.');
  return { ok: !reasons.length, reasons, stats: { mean: +mean.toFixed(2), median: +med.toFixed(2), gradient: +plane.range.toFixed(2), sharpness: sharp == null ? null : +sharp.toFixed(2), clippedShare: +((hi + lo) / n).toFixed(4) } };
}

// Deterministic random numbers for the bootstrap (same input → same report).
const rng = seed => () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9 >>> 0) / 4294967296);

/**
 * One series: repeated captures of the same card, same position, same light. Separates three things:
 *   repeat noise   per-pixel spread across captures after removing each capture's overall brightness (what NOISE_SD means)
 *   light gradient the plane fitted across the card (a lighting property, not noise)
 *   texture        fixed spatial pattern of the card itself (spatial spread after the plane, minus repeat noise)
 * Returns the estimate with a 95% bootstrap interval, or { ok: false, reason } when there are too few good captures.
 */
export function analyseSeries(captures, { condition = 'unknown', seed = 1 } = {}) {
  const checked = captures.map(c => ({ c, q: checkCapture(c) }));
  const good = checked.filter(x => x.q.ok), rejected = checked.filter(x => !x.q.ok).map((x, i) => ({ id: x.c.id ?? i, reasons: x.q.reasons }));
  const base = { condition, captures: captures.length, accepted: good.length, rejected };
  if (good.length < QC.minCaptures) return { ...base, ok: false, reason: `Needs at least ${QC.minCaptures} good captures of the same scene; ${good.length} passed.` };
  const roi = good[0].c.roi, w = roi.w, h = roi.h, N = w * h;
  if (good.some(x => x.c.roi.w !== w || x.c.roi.h !== h)) return { ...base, ok: false, reason: 'The card region changed size between captures. Keep the phone and card in the same place for a series.' };
  // Each capture minus its own mean: brightness flicker between frames is not pixel noise.
  const frames = good.map(x => { const v = roiLuma(x.c.rgba, x.c.width, x.c.roi); let m = 0; for (const z of v) m += z; m /= N; return { v, m }; });
  const K = frames.length, perPixelVar = new Float64Array(N), meanImg = new Float64Array(N);
  for (let i = 0; i < N; i++) { let s = 0; for (const f of frames) s += f.v[i] - f.m; const mu = s / K; meanImg[i] = mu; let ss = 0; for (const f of frames) ss += (f.v[i] - f.m - mu) ** 2; perPixelVar[i] = ss / (K - 1); }
  const meanVar = a => { let s = 0; for (const x of a) s += x; return s / a.length; };
  const noise = Math.sqrt(meanVar(perPixelVar));
  // Bootstrap over 8×8 blocks of pixels (neighbouring pixels share noise after the phone's processing).
  const B = 8, blocks = [];
  for (let by = 0; by + B <= h; by += B) for (let bx = 0; bx + B <= w; bx += B) { let s = 0; for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) s += perPixelVar[(by + y) * w + bx + x]; blocks.push(s / (B * B)); }
  const r = rng(seed), boots = [];
  for (let k = 0; k < QC.bootstrap && blocks.length; k++) { let s = 0; for (let j = 0; j < blocks.length; j++) s += blocks[Math.floor(r() * blocks.length)]; boots.push(Math.sqrt(s / blocks.length)); }
  boots.sort((a, b) => a - b);
  const plane = planeFit(meanImg, w, h);
  let rs = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rs += (meanImg[y * w + x] - plane.fit(x, y)) ** 2;
  const spatialSd = Math.sqrt(rs / N), texture = Math.sqrt(Math.max(0, spatialSd ** 2 - noise ** 2 / K)); // the mean image still holds noise/√K
  const meanLevel = frames.reduce((s, f) => s + f.m, 0) / K;
  return { ...base, ok: true, meanLevel: +meanLevel.toFixed(1), repeatNoiseSd: +noise.toFixed(3),
    ci95: boots.length ? [+boots[Math.floor(0.025 * boots.length)].toFixed(3), +boots[Math.ceil(0.975 * boots.length) - 1].toFixed(3)] : null,
    lightGradient: +(planeFit(frames[0].v, w, h).range).toFixed(2), textureSd: +texture.toFixed(3) };
}

/** Report across conditions (dim, ordinary, bright). The dim series is the one NOISE_SD is meant for (darker photos
 *  are where the correction matters). Never claims more than a single-device, preliminary estimate. */
export function summarise(seriesResults, meta = {}) {
  const ok = seriesResults.filter(s => s.ok), dim = ok.find(s => s.condition === 'dim');
  return {
    version: VERSION, meta, preliminary: true, singleDevice: new Set((meta.devices || [meta.device]).filter(Boolean)).size <= 1,
    series: seriesResults,
    suggestedNoiseSd: dim ? { value: dim.repeatNoiseSd, ci95: dim.ci95, from: 'dim series' } : null,
    currentNoiseSd: 1.5,
    note: dim ? 'A person must review this before NOISE_SD in js/skincheck.js changes. It is one phone and one card: not validation of skin results, fairness or other phones.'
      : 'No usable dim series yet: NOISE_SD stays at its provisional 1.5.',
  };
}

/** Synthetic test capture: a flat card at `level` with known pixel noise `sd`, optional gradient and glare, on a darker
 *  background so the border is sharp. For tests only. */
export function synthCapture({ w = 96, h = 72, level = 120, sd = 2, gradient = 0, glare = 0, seed = 1, texture = null, blur = false } = {}) {
  const r = rng(seed), g = () => { let s = 0; for (let k = 0; k < 6; k++) s += r(); return (s - 3) * Math.SQRT2; }; // ≈ N(0,1)
  const rgba = new Uint8ClampedArray(w * h * 4), roi = { x: 16, y: 12, w: w - 32, h: h - 24 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const inCard = x >= roi.x && x < roi.x + roi.w && y >= roi.y && y < roi.y + roi.h;
    // Distance outside the card (0 inside); a blurred capture ramps from card to background over 8 pixels.
    const dOut = Math.max(roi.x - x, x - (roi.x + roi.w - 1), roi.y - y, y - (roi.y + roi.h - 1), 0);
    const dIn = Math.min(x - roi.x, roi.x + roi.w - 1 - x, y - roi.y, roi.y + roi.h - 1 - y);
    const t = blur ? Math.max(0, Math.min(1, (dIn + 0.5 + 4) / 8)) * (inCard ? 1 : Math.max(0, 1 - dOut / 4)) : (inCard ? 1 : 0);
    let v = 30 + (level - 30) * t + (inCard ? gradient * (x - roi.x) / roi.w + (texture ? texture[(y - roi.y) * roi.w + (x - roi.x)] : 0) + sd * g() : 0);
    if (inCard && glare && x < roi.x + 6 && y < roi.y + 6) v = Math.min(255, level + glare);
    const i = (y * w + x) * 4; rgba[i] = rgba[i + 1] = rgba[i + 2] = v; rgba[i + 3] = 255;
  }
  return { rgba, width: w, height: h, roi };
}
