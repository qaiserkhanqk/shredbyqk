// Skin check: visible-sign scores from one selfie, computed on the phone. Pure functions (no DOM); tested by
// tests/skincheck.test.mjs. The face landmarks come from js/skinface.js; the screen is js/skincheck-ui.js.
//
// WHAT THIS IS: a cosmetic record of what a photo shows, for comparing your own photos over time in similar light.
// WHAT IT IS NOT: a measurement of skin health. It does not find, name or rule out any skin condition, it does not
// measure hydration, oil or "skin age", and it has NOT been validated against a dermatologist or any instrument.
// Research note (docs: .claude/worktrees/RESEARCH-ANSWERS-2026-12-09.md §6): grading of visible signs from selfies
// has some evidence when lighting is controlled (Flament et al. 2022, J Eur Acad Dermatol Venereol, doi
// 10.1111/jdv.18073); hydration from a selfie does not (Soh et al., arXiv 2509.06282, R² about 0.2).
//
// ─── How the numbers are made (NOT VALIDATED: thresholds were set by hand on synthetic images) ───────────────────
// 0. Scale. The photo is resized so the outer eye corners are SCALE_PX (160) pixels apart, so every distance below
//    means the same on any camera.
// 1. Zones. From the face landmarks (MediaPipe Face Landmarker, 478 points) a face frame is built: u runs from the
//    outer corner of the eye on the left of the picture (u=0) to the one on the right (u=1); v runs from the eye line
//    (v=0) to the mouth line (v=1). Each zone is a quadrilateral in (u,v), clipped to the face outline. Eyes, brows
//    and lips are cut out (their outlines, enlarged), and a skin gate drops pixels much darker than the zone's own
//    median (hair, brows, nostrils, deep shadow): L* < median − 30.
// 2. Light normalisation (white balance by the face's own median). In linear RGB, each channel is divided by the
//    face's median for that channel, then all three are scaled so the face median has luminance Y = 0.30
//    (L* ≈ 62). So the face's own average colour becomes neutral grey: every colour number below is RELATIVE to the
//    person's own face in that photo, not an absolute skin colour.
// 3. CIELAB (D65) is computed per pixel. Box means use an integral image over valid pixels only.
// 4. Scores, each 0–100, higher = the sign is more visible in this photo:
//    tone     (uneven tone)  s = √(0.25·var(L̃) + var(ã) + var(b̃)), where L̃ ã b̃ are 7×7 box means (texture removed;
//                            L* is down-weighted because shading changes it).  score = (s − 1) / 5 · 100
//    redness                 mean of max(0, a* − median_face(a*) − 2) over the zone.  score = mean / 6 · 100
//    shine                   fraction of pixels with L* > median_face(L*) + 14 and L* > median_zone(L*) + 8
//                            (bright, specular).  score = fraction / 0.10 · 100
//    texture (visible        high-frequency energy hf = mean |L* − 3×3 box mean of L*|.  score = (hf − 0.3) / 2.2 · 100
//             texture/pores)
//    Dark blobs: pixels with L* < 17×17 box mean − 4 AND L* < median_zone(L*) − 3 (and not redder than their
//    surroundings: a* < box mean of a* + 4, so red spots aren't double-counted), grouped into connected blobs
//    (8-neighbour). At SCALE_PX one pixel is about 0.4 mm on an average face.
//    spots    (dark spots)   blobs of 13–400 px (about 1.5–8 mm across).  score = their area / zone area / 0.06 · 100
//    pores    (blackheads /  blobs of 1–12 px that are also clearly dark (L* < box mean − 8), on forehead, nose and chin
//              clogged pores) only. Counted.  score = count / 25 · 100
//    breakouts (visible      red blobs: a* > 17×17 box mean of a* + 6 and a* > median_face(a*) + 4, 8–200 px (about
//              spots)        1–6 mm). Counted.  score = count / 6 · 100. These are "visible spots" in a photo; the app
//                            never says what they are.
//    underEye (under-eye     ΔL = median L* of the cheek on the same side − median L* under the eye.
//              darkness)     score = (ΔL − 2) / 12 · 100
//    Every score is clamped to 0–100 and rounded. A zone with fewer than MIN_PIXELS skin pixels gets no scores.
//    On a face that was darker than L* 55 in the raw photo, texture, redness and the dark-blob thresholds are
//    corrected for the camera noise the normalisation amplifies (noiseExcess, below).
// 5. Light check (raw photo, before normalisation): lost shadow detail (> 10% of pixels at 12/255 or below, or L* < 20)
//    is too dark; > 4% clipped or L* > 95 is too bright; the left-half vs right-half difference, as a light ratio
//    (> 10 L* at a face of L* 62), is uneven light. Two checks are "taken in similar light" when brightness and side
//    differences, as light ratios, are within 10 and 8, and the warm/cool cast (median b*) within 8. These no longer
//    depend on how light or dark the skin is (see lightCheck).
// ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

import { scoreOf } from './skinheld.js';
export const SCALE_PX = 160, MIN_PIXELS = 150;

export const SIGNS = Object.freeze([
  { id: 'tone', label: 'Uneven tone', what: 'how much the colour varies across the area' },
  { id: 'redness', label: 'Redness', what: 'how much redder parts look than your face\'s own average' },
  { id: 'shine', label: 'Visible shine', what: 'bright, light-reflecting patches on the surface (not a measure of oil)' }, // 19 Dec 2026: was "Shine"
  { id: 'texture', label: 'Visible texture', what: 'fine detail such as pores and lines, as the camera sees it' },
  { id: 'spots', label: 'Dark spots', what: 'small patches darker than the skin around them' },
  { id: 'underEye', label: 'Under-eye darkness', what: 'how much darker under the eye looks than the cheek' },
  { id: 'pores', label: 'Small dark dots', what: 'tiny dark dots, counted on the forehead, nose and chin. The camera can\'t tell what they are', counted: true },
  { id: 'breakouts', label: 'Small red spots', what: 'small red spots, counted', counted: true },
]);
export const ZONES = Object.freeze([
  { id: 'forehead', label: 'Forehead' },
  { id: 'cheekL', label: 'Cheek (left of photo)' },
  { id: 'cheekR', label: 'Cheek (right of photo)' },
  { id: 'nose', label: 'Nose' },
  { id: 'chin', label: 'Chin' },
  { id: 'underEyeL', label: 'Under the eye (left of photo)' },
  { id: 'underEyeR', label: 'Under the eye (right of photo)' },
]);
const UNDER = new Set(['underEyeL', 'underEyeR']);
/** Which signs are scored in which zone. */
const TZONE = new Set(['forehead', 'nose', 'chin']);
export const signsFor = zone => UNDER.has(zone) ? ['underEye', 'redness', 'texture'] : ['tone', 'redness', 'shine', 'texture', 'spots', ...(TZONE.has(zone) ? ['pores'] : []), 'breakouts'];

/** Plain label for a 0–100 score. */
export function level(score) {
  if (score == null) return 'Not enough skin seen';
  return score < 25 ? 'Barely visible' : score < 50 ? 'Slight' : score < 75 ? 'Noticeable' : 'Very noticeable';
}

/* ---------- Face landmark indices (MediaPipe Face Mesh topology) ---------- */
export const LM = Object.freeze({
  oval: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109],
  eyeA: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], // eye on the left of the picture
  eyeB: [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466],
  browA: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],
  browB: [300, 293, 334, 296, 336, 285, 295, 282, 283, 276],
  lips: [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185],
  eyeOuterA: 33, eyeOuterB: 263, mouthA: 61, mouthB: 291, noseTip: 1, lowerLip: 17, chin: 152, top: 10, lidA: 145, lidB: 374,
});

/* ---------- Colour ---------- */
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) LIN[i] = lin(i);
const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
/** Linear RGB (0–1) to CIELAB (D65). */
export function labFromLinear(r, g, b) {
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
/** sRGB bytes (0–255) to CIELAB. */
export const lab = (r, g, b) => labFromLinear(LIN[r], LIN[g], LIN[b]);

/* ---------- Geometry ---------- */
const P = (lm, i, w, h) => ({ x: lm[i].x * w, y: lm[i].y * h });
/** Ray-casting point-in-polygon. */
export function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
const grow = (poly, k) => { const c = poly.reduce((s, p) => ({ x: s.x + p.x / poly.length, y: s.y + p.y / poly.length }), { x: 0, y: 0 }); return poly.map(p => ({ x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k })); };
const median = xs => { if (!xs.length) return null; const s = Float32Array.from(xs).sort(); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const clamp = v => Math.max(0, Math.min(100, Math.round(v)));

/** The face frame: maps (u, v) to picture pixels and back. lm: normalised landmarks (0–1); w, h: picture size. */
export function faceFrame(lm, w, h) {
  const A = P(lm, LM.eyeOuterA, w, h), B = P(lm, LM.eyeOuterB, w, h), mA = P(lm, LM.mouthA, w, h), mB = P(lm, LM.mouthB, w, h);
  const ux = { x: B.x - A.x, y: B.y - A.y }, vy = { x: (mA.x + mB.x) / 2 - (A.x + B.x) / 2, y: (mA.y + mB.y) / 2 - (A.y + B.y) / 2 };
  const det = ux.x * vy.y - ux.y * vy.x;
  const to = (u, v) => ({ x: A.x + u * ux.x + v * vy.x, y: A.y + u * ux.y + v * vy.y });
  const from = p => { const dx = p.x - A.x, dy = p.y - A.y; return { u: (dx * vy.y - dy * vy.x) / det, v: (ux.x * dy - ux.y * dx) / det }; };
  return { to, from, eyeSpan: Math.hypot(ux.x, ux.y), rollDeg: Math.atan2(ux.y, ux.x) * 180 / Math.PI };
}

/** Zone outlines in picture pixels, plus the parts cut out. */
export function zonePolygons(lm, w, h) {
  const F = faceFrame(lm, w, h), uv = i => F.from(P(lm, i, w, h)), quad = (u0, u1, v0, v1) => [F.to(u0, v0), F.to(u1, v0), F.to(u1, v1), F.to(u0, v1)];
  const browV = Math.min(...[...LM.browA, ...LM.browB].map(i => uv(i).v));
  const lidV = Math.max(uv(LM.lidA).v, uv(LM.lidB).v), tipV = uv(LM.noseTip).v, lipV = uv(LM.lowerLip).v, chinV = uv(LM.chin).v;
  const zones = {
    forehead: quad(0.1, 0.9, browV - 0.6, browV - 0.08),
    underEyeL: quad(0.04, 0.32, lidV + 0.06, lidV + 0.26),
    underEyeR: quad(0.68, 0.96, lidV + 0.06, lidV + 0.26),
    cheekL: quad(-0.02, 0.3, 0.42, 0.85),
    cheekR: quad(0.7, 1.02, 0.42, 0.85),
    nose: quad(0.41, 0.59, 0.2, Math.min(0.65, tipV - 0.02)),
    chin: quad(0.36, 0.64, lipV + 0.1, chinV - 0.1),
  };
  const poly = ids => ids.map(i => P(lm, i, w, h));
  return { zones, oval: poly(LM.oval), cut: [grow(poly(LM.eyeA), 1.35), grow(poly(LM.eyeB), 1.35), grow(poly(LM.browA), 1.3), grow(poly(LM.browB), 1.3), grow(poly(LM.lips), 1.15)], frame: F };
}

/* ---------- Light and pose checks (live guidance and chosen photos) ---------- */
/** Raw light statistics of the face (before any normalisation). img: { data, width, height } RGBA. */
export function lightStats(img, lm) {
  const { data, width: w, height: h } = img, oval = LM.oval.map(i => P(lm, i, w, h));
  const xs = oval.map(p => p.x), ys = oval.map(p => p.y), x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(w - 1, Math.ceil(Math.max(...xs)));
  const y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(h - 1, Math.ceil(Math.max(...ys))), mid = (x0 + x1) / 2;
  const step = Math.max(1, Math.round((x1 - x0) / 80));
  let n = 0, sumL = 0, clip = 0, crush = 0, nl = 0, nr = 0, sl = 0, sr = 0; const bs = [], as = [], half = [[[], []], [[], []]];
  for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
    if (!inPoly(x, y, oval)) continue;
    const i = (y * w + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2], [L, A, B] = lab(r, g, b);
    n++; sumL += L; bs.push(B); as.push(A); { const q = half[x < mid ? 0 : 1]; q[0].push(A); q[1].push(B); } if (r >= 250 || g >= 250 || b >= 250) clip++; if (Math.max(r, g, b) <= 12) crush++;
    if (x < mid) { nl++; sl += L; } else { nr++; sr += L; }
  }
  if (!n) return null;
  return { L: Math.round(sumL / n), clipped: +(clip / n).toFixed(3), crushed: +(crush / n).toFixed(3), side: Math.round((sl / (nl || 1)) - (sr / (nr || 1))), warm: Math.round(median(bs)), tint: Math.round(median(as)), mix: half.every(q => q[0].length) ? Math.round(Math.hypot(median(half[0][0]) - median(half[1][0]), median(half[0][1]) - median(half[1][1]))) : 0 };
}
// Skin-tone fairness (2026-12-11, docs/skin-tone-fairness-2026-12-11.md): the light check used to judge the face's
// own brightness (L* 38–82), so a well-lit face with deep skin (Monk 8–10, L* about 14–30) was "too dark" and a very
// fair face (Monk 1–4, L* about 87–94) "too bright", and those checks were left out of every comparison. Now:
//   dark   = the picture has lost detail in the shadows: more than 10% of face pixels at 12 of 255 or below, or
//            L* under 20 (very dim for any skin)                                            10%, 12, 20: Signed off by QK, 12 Dec 2026
//   bright = more than 4% of face pixels clipped, or L* over 95                              95: Signed off by QK, 12 Dec 2026
//   side   = the left/right difference measured as a light RATIO, not in L* units: the same lamp to one side makes
//            a smaller L* gap on darker skin. Converted so a face at L* 62 keeps the old limit of 10.
// Older saved checks have no "crushed" value; they are judged on L* alone.
const sideRatio = st => Math.abs(st.side) * 78 / Math.max(20, st.L + 16);
/** Is the light good enough? Returns { ok, issues: [{ id, text }] }. */
export function lightCheck(st) {
  if (!st) return { ok: false, issues: [{ id: 'noface', text: 'No face found. Hold the phone at arm\'s length, facing you.' }] };
  const issues = [];
  if (st.L < 20 || (st.crushed ?? 0) > 0.10) issues.push({ id: 'dark', text: 'Too dark. Face a window or a soft light.' });
  else if (st.L > 95 || st.clipped > 0.04) issues.push({ id: 'bright', text: 'Too bright. Move out of direct light or step back from the lamp.' });
  // Coloured and mixed light (27 Dec 2026). a* and b* shrink with brightness by the same cube root as L*, so they are
  // scaled to a face at L* 62 before the test and mean the same on every skin tone. All ten Monk colours sit inside the
  // box in neutral light with room to spare. The box and the 9 are judgements [J]. Older saved checks have no figures.
  const k = 78 / Math.max(20, st.L + 16), a = (st.tint ?? 8) * k, b = (st.warm ?? 15) * k;
  if (Number.isFinite(st.tint) && (a < -4 || b < 3 || (a > 10 && b < a * 0.5) || a > 30 || b > 42)) issues.push({ id: 'coloured', text: 'The light is coloured. Use daylight or a white light.' });
  else if ((st.mix ?? 0) * k > 9) issues.push({ id: 'mixed', text: 'Two kinds of light on your face. Use only daylight or only one lamp.' });
  if (sideRatio(st) > 10) issues.push({ id: 'uneven', text: `Light is coming from one side (your face is brighter on the ${st.side > 0 ? 'left' : 'right'} of the picture). Turn to face the light.` });
  return { ok: !issues.length, issues };
}
/** Is the face centred, at a good distance and facing the camera? lm: normalised landmarks. */
export function poseCheck(lm, w, h) {
  if (!lm || lm.length < 468) return { ok: false, issues: [{ id: 'noface', text: 'No face found. Hold the phone at arm\'s length, facing you.' }] };
  const issues = [], oval = LM.oval.map(i => P(lm, i, w, h)), xs = oval.map(p => p.x), ys = oval.map(p => p.y);
  const fw = (Math.max(...xs) - Math.min(...xs)) / w, cx = (Math.max(...xs) + Math.min(...xs)) / 2 / w, cy = (Math.max(...ys) + Math.min(...ys)) / 2 / h;
  if (fw < 0.35) issues.push({ id: 'far', text: 'Come a little closer.' });
  else if (fw > 0.8) issues.push({ id: 'close', text: 'Move the phone a little further away.' });
  if (Math.abs(cx - 0.5) > 0.15 || Math.abs(cy - 0.5) > 0.18) issues.push({ id: 'centre', text: 'Centre your face in the oval.' });
  const F = faceFrame(lm, w, h), tip = F.from(P(lm, LM.noseTip, w, h));
  if (Math.abs(F.rollDeg) > 8) issues.push({ id: 'tilt', text: 'Keep your head level.' });
  if (Math.abs(tip.u - 0.5) > 0.07) issues.push({ id: 'turn', text: 'Look straight at the camera (your head is turned).' });
  if (tip.v < 0.4 || tip.v > 0.9) issues.push({ id: 'pitch', text: tip.v < 0.4 ? 'Lower your chin a little.' : 'Raise your chin a little.' });
  return { ok: !issues.length, issues };
}
/** Two checks were taken in similar light (so a comparison means something). Brightness and side differences are
 * compared as light ratios (scaled to L* at 62), so darker and lighter skin get the same tolerance. Signed off by QK, 12 Dec 2026. */
export const similarLight = (a, b) => {
  if (!a || !b) return false;
  const k = 78 / Math.max(20, (a.L + b.L) / 2 + 16);
  return Math.abs(a.L - b.L) * k <= 10 && Math.abs(a.side - b.side) * k <= 8 && Math.abs((a.warm ?? 0) - (b.warm ?? 0)) <= 8;
};

/* ---------- Pixel analysis ---------- */
/** Resizes RGBA pixels by nearest neighbour (enough here: we work at about 160 px between the eyes). */
export function resize(img, scale) {
  if (Math.abs(scale - 1) < 0.02) return img;
  const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale)), out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) { const sy = Math.min(img.height - 1, Math.floor(y / scale)); for (let x = 0; x < w; x++) { const sx = Math.min(img.width - 1, Math.floor(x / scale)), s = (sy * img.width + sx) * 4, d = (y * w + x) * 4; out[d] = img.data[s]; out[d + 1] = img.data[s + 1]; out[d + 2] = img.data[s + 2]; out[d + 3] = 255; } }
  return { data: out, width: w, height: h };
}
// Box mean over valid pixels via integral images. map: Float32Array (NaN = not skin).
function boxMean(map, valid, w, h, r) {
  const W = w + 1, S = new Float64Array(W * (h + 1)), N = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, v = valid[i] ? map[i] : 0, c = valid[i] ? 1 : 0, k = (y + 1) * W + x + 1; S[k] = v + S[k - 1] + S[k - W] - S[k - W - 1]; N[k] = c + N[k - 1] + N[k - W] - N[k - W - 1]; }
  const out = new Float32Array(w * h), full = new Uint8Array(w * h), area = (2 * r + 1) ** 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    const s = S[y1 * W + x1] - S[y0 * W + x1] - S[y1 * W + x0] + S[y0 * W + x0], n = N[y1 * W + x1] - N[y0 * W + x1] - N[y1 * W + x0] + N[y0 * W + x0];
    out[y * w + x] = n ? s / n : NaN; full[y * w + x] = n === area ? 1 : 0;
  }
  return { mean: out, full };
}

// Connected blobs (8-neighbour) of marked pixels, limited to the given pixel list. Returns arrays of pixel indices.
function components(mark, px, w, h) {
  const seen = new Uint8Array(w * h), out = [];
  for (const s0 of px) {
    if (!mark[s0] || seen[s0]) continue;
    const blob = [], stack = [s0]; seen[s0] = 1;
    while (stack.length) {
      const i = stack.pop(); blob.push(i); if (blob.length > 2000) continue;
      const x = i % w, y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy, j = yy * w + xx; if ((dx || dy) && xx >= 0 && yy >= 0 && xx < w && yy < h && mark[j] && !seen[j]) { seen[j] = 1; stack.push(j); } }
    }
    out.push(blob);
  }
  return out;
}

/* ---------- Camera noise on darker or dimmer photos (skin-tone fairness, 2026-12-11) ---------- */
// Step 2 brings every face to the same grey, so a face that was darker in the raw photo is brightened more, and the
// camera's own noise (about the same number of code values on any skin) is brightened with it. Without a correction
// that noise reads as extra "visible texture" and "redness" on darker skin (docs/skin-tone-fairness-2026-12-11.md).
// noiseExcess returns how much more noise, in L* and a* units after normalisation, this photo carries than a face
// whose raw median is at L* 55, the exposure the thresholds were set on. That much is taken off texture and redness,
// and added to the dark-dot thresholds, so a darker raw face isn't scored higher for the camera's noise. Faces at or
// above that exposure are unchanged.
// PROVISIONAL [J]: NOISE_SD = 1.5 (camera noise in 8-bit code values, after the phone's own noise reduction) is an
// assumption, not measured on QK's iPhone. Keep it at 1.5 until QK takes a grey-card photo (a plain grey card in dim
// light); then replace it with the measured value and re-run tests/skincheck.test.mjs.
export const NOISE_SD = 1.5, REF_Y = 0.23;
const encode = v => { v = Math.max(0, Math.min(1, v)); return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); };
function noiseSd(mr, mg, mb) {
  const mY = 0.2126 * mr + 0.7152 * mg + 0.0722 * mb, k = 0.30 / Math.max(1e-3, mY), K3 = [k * mY / mr, k * mY / mg, k * mY / mb], m = [mr, mg, mb];
  const at = c => labFromLinear(...c.map((v, j) => Math.min(1, lin(Math.max(0, Math.min(255, v))) * K3[j])));
  const c0 = m.map(encode), p0 = at(c0), one = at(c0.map(v => v + 1));
  // Phone pictures carry mostly brightness noise (the same on all three channels; the phone removes most colour noise).
  const sh = { L: Math.abs(one[0] - p0[0]), a: Math.abs(one[1] - p0[1]) };
  return { L: NOISE_SD * sh.L, a: NOISE_SD * sh.a };
}
/**
 * Noise of a photo whose face median is (mr, mg, mb) in linear RGB, compared with the reference exposure.
 * Returns { L2, a }: L2 = extra noise variance in L* over the reference's; a = extra a* SD. Both are 0 for a face at or
 * above the reference exposure (nothing is ever added, so a clean photo never gains texture).
 */
export function noiseExcess(mr, mg, mb) {
  const mY = 0.2126 * mr + 0.7152 * mg + 0.0722 * mb;
  if (!(mY > 0) || mY >= REF_Y) return { L2: 0, a: 0 };
  const s = REF_Y / mY, now = noiseSd(mr, mg, mb), ref = noiseSd(mr * s, mg * s, mb * s);
  return { L2: Math.max(0, now.L ** 2 - ref.L ** 2), a: Math.sqrt(Math.max(0, now.a ** 2 - ref.a ** 2)) };
}

/* ---------- Grain: is this picture steady enough to read fine detail? (25 Dec 2026, Digital Twin brief, requirement 16) ----------
 * Auditor's replay: the same synthetic face with brightness noise of SD 0, 1.5, 3, 6, 10 and 14 (of 255) went from
 * forehead texture 0 to 100 and from 0 to 252 "small dark dots", while the light check passed and the photos counted as
 * "taken in similar light". Texture and the dot count are pixel-to-pixel differences, and so is camera grain (dim
 * rooms, digital zoom, heavy compression): from one picture the two cannot be told apart, and three looks at the same
 * grainy picture agree with each other, so the look-to-look check in js/skinscan.js does not catch it.
 * grainOf() measures the picture's own grain where the scores are made (L* after the light normalisation, so it is in
 * the scores' own units and a face that had to be brightened more is judged on the noise it really carries): the
 * median size of a 3×3 second-difference (Immerkær 1996, "Fast noise variance estimation", Comput Vis Image Underst
 * 64:300) over skin pixels. The median ignores sparse real detail (a pore, a line, a spot edge) and follows what is
 * everywhere, which is grain.
 *   GRAIN.fine  = the grain that by itself moves "visible texture" by 16 points, two of the 8-point steps the app
 *                 already calls "about the same" (trend(), below) [J]. The figure follows from the texture formula
 *                 (a 3×3 box leaves 0.752 of the noise SD in |L − mean|, and the formula allows 0.3 before scoring);
 *                 the 16 is a judgement: the camera noise the scores were set on (NOISE_SD at the reference exposure,
 *                 grain about 0.65) must stay readable with room to spare, and the auditor's SD 3 must not.
 *                 Above it, texture and the small-dot count are NOT read for that zone (null, listed in `unread`):
 *                 unknown, never zero and never "clear".
 *   GRAIN.heavy = twice that [J]. Nothing is read from the zone, and a picture at this level is refused
 *                 (js/skinscan.js aggregate: retake in better light), so nothing is saved, compared or acted on.
 *   Below GRAIN.fine two pictures can still differ in grain. grainAllowance() gives the texture points that difference
 *   explains; a change is only called once it is larger than the usual 8 points plus that allowance.
 * These gate what is shown; they say nothing about skin. Photography conditions decide what a skin photo can show, on
 * every skin tone (Grinnell et al., dermatology photography and diverse populations, PubMed 40238107, sources.csv 26). */
const TEX_BAND = 16, TEX_GAIN = Math.sqrt(8 / 9) * Math.sqrt(2 / Math.PI); // mean |x − 3×3 mean| of white noise = 0.752 SD
export const GRAIN = Object.freeze({ fine: +((0.3 + TEX_BAND / 100 * 2.2) / TEX_GAIN).toFixed(3), heavy: +(2 * (0.3 + TEX_BAND / 100 * 2.2) / TEX_GAIN).toFixed(3), signs: Object.freeze(['texture', 'pores']) });
/** Texture points (0–100) that grain g explains by itself. */
export const grainPoints = g => Math.max(0, (TEX_GAIN * g - 0.3) / 2.2 * 100);
/** Grain SD (L* units) over the given pixels: median |3×3 second difference| / (6 × 0.6745). NaN when too few pixels. */
export function grainOf(Lm, valid, w, h, px) {
  const v = [];
  for (const i of px) {
    const x = i % w, y = (i - x) / w; if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
    let ok = 1; for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (!valid[i + dy * w + dx]) { ok = 0; break; }
    if (!ok) continue;
    v.push(Math.abs(Lm[i - w - 1] - 2 * Lm[i - w] + Lm[i - w + 1] - 2 * Lm[i - 1] + 4 * Lm[i] - 2 * Lm[i + 1] + Lm[i + w - 1] - 2 * Lm[i + w] + Lm[i + w + 1]));
  }
  return v.length >= 50 ? median(v) / (6 * 0.6745) : NaN;
}
export const grainLevel = g => (!Number.isFinite(g) ? 'unknown' : g > GRAIN.heavy ? 'heavy' : g > GRAIN.fine ? 'grainy' : 'ok');
/** One picture's grain from its scored zones: the median zone (one shadowed zone does not decide it). A picture whose
 *  zones carry no grain figure (saved before 25 Dec 2026) is 'unknown', which is never treated as 'ok' or as 'heavy'. */
export function pictureGrain(zones) {
  const gs = Object.values(zones || {}).filter(z => z?.scores).map(z => z.grain).filter(Number.isFinite);
  const grain = gs.length ? +median(gs).toFixed(3) : null;
  return { grain, level: grainLevel(grain ?? NaN) };
}
/** Signs that were not read in at least one zone of a check. A face-level figure for such a sign would be the largest of
 *  fewer zones than last time, which is not the same measurement, so it is not given (faceScores, faceCounts). */
export const unreadSigns = zones => [...new Set(Object.values(zones || {}).flatMap(z => z?.unread || []))];
/**
 * Extra points a texture change must clear before it is called a change, for two checks' zones: the points their grain
 * difference explains. A check with no grain figure (saved before 25 Dec 2026) gets the largest allowance a readable
 * picture can need, so an old photo is never the reason a change is announced.
 */
export function grainAllowance(zonesA, zonesB) {
  const a = pictureGrain(zonesA).grain, b = pictureGrain(zonesB).grain;
  if (a == null || b == null) return Math.ceil(grainPoints(GRAIN.fine));
  return Math.ceil(Math.abs(grainPoints(a) - grainPoints(b)));
}
/** May this sign be compared between two checks? Fine-detail signs need a grain figure on both: a scan saved before
 *  25 Dec 2026 was never checked for grain, so its texture and dot figures are kept as a record but not compared. */
export const signComparable = (signId, zonesA, zonesB) => !GRAIN.signs.includes(signId) || (pictureGrain(zonesA).grain != null && pictureGrain(zonesB).grain != null);
/** 'less visible' | 'more visible' | 'about the same' for one sign between two checks' zones (d = now − before). */
export function changeWord(signId, d, zonesA, zonesB) {
  const band = 8 + (signId === 'texture' ? grainAllowance(zonesA, zonesB) : 0);
  return d <= -band ? 'less visible' : d >= band ? 'more visible' : 'about the same';
}
/* ---------- Which readings hold on every skin tone, in this light (27 Dec 2026, docs/skin-scanner/) ----------
 * Step 2 divides the face by its own median. That is fair for anything that MULTIPLIES the light (pigment, redness).
 * Surface gloss ADDS about the same light to every skin, so after the division it looks larger on deeper skin: it reads
 * as extra texture, dots and shine. On 452 openly licensed photos (SCIN) at matched brightness, texture read 9-10 on
 * Monk 1-4 and 19-23 on Monk 5-8, and shine 0-2 against 26-54. Three changes, all on the raw brightness of the face,
 * so a face at or above L* 55 (REF_Y) keeps the readings it had:
 *   shine    a highlight must also add as much light to the raw picture as one that counts on the reference face;
 *   spots    found on a 3x3 average when the face is darker than the reference, so the noise allowance no longer hides
 *            them (Monk 9 in dim light read 7 for the same painted spots that read 27 on Monk 5);
 *   READ_L   below these raw face L* values the sign is NOT read (null, listed in `unread`, why 'light'): unknown, never
 *            zero. 55 for fine detail is the reference exposure; 45 for redness because melanin hides redness and a dim
 *            or deep face would read "no redness" when there is some; 28 for spots, below which painted spots are lost.
 * The cut-offs are judgements [J] from synthetic faces and SCIN; none is checked on real faces across tones. */
export const READ_L = Object.freeze({ texture: 55, pores: 55, redness: 45, breakouts: 45, spots: 28 });
const SHINE_ABS = 0.643 * REF_Y; // linear light: L* +14 over the median at the reference exposure
/** Signs this raw face brightness cannot support. rawL: median L* of the face before any normalisation. */
export const tooDimFor = rawL => Object.keys(READ_L).filter(k => rawL < READ_L[k] - 0.5);

export const GRAIN_TEXT = Object.freeze({
  retake: 'The picture is too grainy to read. Move to brighter, even light and try again.',
  fine: 'Fine detail (visible texture and small dark dots) is not shown: this picture is too grainy to read it. Nothing is assumed about it. Retake in brighter, even light to see it.',
  zone: 'Fine detail here could not be read: the picture was too grainy.',
});

/** The signs that have their own live view (js/skinfx.js). */
export const LAYER_SIGNS = Object.freeze(['redness', 'spots', 'shine', 'texture']);
const rawY = (data, i) => { const d = i * 4; return 0.2126 * LIN[data[d]] + 0.7152 * LIN[data[d + 1]] + 0.0722 * LIN[data[d + 2]]; };
/** A dark-spot pixel on a face darker than the reference: L is the 3x3 average, which carries a third of the noise. */
const isSpot = (L, around, zoneL, a, aAround, nx) => L < around - 4 - 2 * Math.sqrt(nx.L2) / 3 && L < zoneL - 3 && a < aAround + 4;

/**
 * The pixel maths after the zones are known (steps 2–4 above). Exported so the skin-tone fairness check
 * (docs/skin-tone-fairness-2026-12-11.md) runs exactly this code on skin patches without face landmarks.
 * im: { data, width, height } at the analysis scale; zoneOf: Int8Array (zone index per pixel, -1 = none);
 * ids: zone ids in index order. maps: pass {} to also get, per sign, a Uint8 picture (0-255) of exactly the pixels the
 * score counted, for the live view: { redness, spots, shine, texture }. Returns { [zoneId]: { pixels, scores, counts, medL } } (medL is removed later).
 */
export function scoreZones(im, zoneOf, ids, maps = null) {
  const { data, width: w, height: h } = im;
  // Light normalisation: divide by the face median per channel (linear RGB), then set the median luminance to 0.30.
  const R = [], G = [], B = [];
  for (let i = 0; i < w * h; i++) if (zoneOf[i] >= 0) { const d = i * 4; R.push(LIN[data[d]]); G.push(LIN[data[d + 1]]); B.push(LIN[data[d + 2]]); }
  const mr = median(R) || 1e-3, mg = median(G) || 1e-3, mb = median(B) || 1e-3, mY = 0.2126 * mr + 0.7152 * mg + 0.0722 * mb;
  const k = 0.30 / Math.max(1e-3, mY), kr = k * mY / mr, kg = k * mY / mg, kb = k * mY / mb;
  const nx = noiseExcess(mr, mg, mb), rawL = 116 * f(mY) - 16, dim = tooDimFor(rawL);
  const Lm = new Float32Array(w * h).fill(NaN), Am = new Float32Array(w * h).fill(NaN), Bm = new Float32Array(w * h).fill(NaN);
  for (let i = 0; i < w * h; i++) if (zoneOf[i] >= 0) { const d = i * 4, [L, a, b] = labFromLinear(Math.min(1, LIN[data[d]] * kr), Math.min(1, LIN[data[d + 1]] * kg), Math.min(1, LIN[data[d + 2]] * kb)); Lm[i] = L; Am[i] = a; Bm[i] = b; }
  // Skin gate per zone: drop pixels much darker than the zone median (hair, brows, nostrils, deep shadow).
  const valid = new Uint8Array(w * h);
  ids.forEach((id, k2) => { const xs = []; for (let i = 0; i < w * h; i++) if (zoneOf[i] === k2) xs.push(Lm[i]); const m = median(xs); for (let i = 0; i < w * h; i++) if (zoneOf[i] === k2 && Lm[i] >= m - 30) valid[i] = 1; });
  const faceL = [], faceA = []; for (let i = 0; i < w * h; i++) if (valid[i]) { faceL.push(Lm[i]); faceA.push(Am[i]); }
  const medL = median(faceL), medA = median(faceA);
  const b1 = boxMean(Lm, valid, w, h, 1), b3L = boxMean(Lm, valid, w, h, 3), b3A = boxMean(Am, valid, w, h, 3), b3B = boxMean(Bm, valid, w, h, 3), b8 = boxMean(Lm, valid, w, h, 8), b8A = boxMean(Am, valid, w, h, 8);
  const out = {}, put = maps ? k => (maps[k] ||= new Uint8Array(w * h)) : null;
  if (maps) for (const k of LAYER_SIGNS) put(k);
  const fineMap = maps && !dim.includes('texture') ? boxMean(Lm.map((v, i) => Math.abs(v - b1.mean[i])), valid, w, h, 3).mean : null;
  ids.forEach((id, k2) => {
    const px = []; for (let i = 0; i < w * h; i++) if (zoneOf[i] === k2 && valid[i]) px.push(i);
    if (px.length < MIN_PIXELS) { out[id] = { pixels: px.length, scores: null }; return; }
    const zL = median(px.map(i => Lm[i])), want = signsFor(id), sc = {}, counts = {};
    if (want.includes('tone')) { const v = arr => { const m = arr.reduce((a, b) => a + b, 0) / arr.length; return arr.reduce((a, b) => a + (b - m) ** 2, 0) / arr.length; }; const pick = (M) => px.map(i => M.mean[i]).filter(Number.isFinite); const s = Math.sqrt(0.25 * v(pick(b3L)) + v(pick(b3A)) + v(pick(b3B))); sc.tone = clamp((s - 1) / 5 * 100); }
    if (want.includes('redness')) { let s = 0; for (const i of px) { const v = Math.max(0, Am[i] - medA - 2 - 2 * nx.a); s += v; if (maps) maps.redness[i] = Math.min(255, Math.max(0, b3A.mean[i] - medA - 2 - 2 * nx.a) / 8 * 255); } sc.redness = clamp(s / px.length / 6 * 100); }
    if (want.includes('shine')) { let n = 0; for (const i of px) if (Lm[i] > medL + 14 && Lm[i] > zL + 8 && rawY(data, i) - mY >= SHINE_ABS) { n++; if (maps) maps.shine[i] = 255; } sc.shine = clamp(n / px.length / 0.10 * 100); }
    if (want.includes('texture')) { let s = 0, n = 0; for (const i of px) if (b1.full[i]) { s += Math.abs(Lm[i] - b1.mean[i]); n++; if (fineMap) maps.texture[i] = Math.max(0, Math.min(255, (fineMap[i] - 0.6) / 2.2 * 255)); } const hf = n ? Math.sqrt(Math.max(0, (s / n) ** 2 - (16 / (9 * Math.PI)) * nx.L2)) : 0; sc.texture = n ? clamp((hf - 0.3) / 2.2 * 100) : 0; }
    if (want.includes('spots') || want.includes('pores')) {
      const nd = 2 * Math.sqrt(Math.max(0, nx.L2)), dark = new Uint8Array(w * h); for (const i of px) if (Lm[i] < b8.mean[i] - 4 - nd && Lm[i] < zL - 3 && Am[i] < b8A.mean[i] + 4) dark[i] = 1; // red spots are counted as breakouts, not dark spots
      const blobs = components(dark, px, w, h);
      let marks = blobs;
      if (nx.L2 > 0 && want.includes('spots')) { const m = new Uint8Array(w * h); for (const i of px) if (isSpot(b1.mean[i], b8.mean[i], zL, Am[i], b8A.mean[i], nx)) m[i] = 1; const g = m.slice(); for (const i of px) if (!m[i] && Lm[i] < b8.mean[i] - 4 && Lm[i] < zL - 3 && [1, -1, w, -w].some(d => m[i + d])) g[i] = 1; marks = components(g, px, w, h); } // the average shrinks a spot by its rim: give the rim back
      if (maps && want.includes('spots')) for (const b of marks) if (b.length >= 13 && b.length <= 400) for (const i of b) maps.spots[i] = 255;
      if (want.includes('spots')) sc.spots = clamp(marks.filter(b => b.length >= 13 && b.length <= 400).reduce((a, b) => a + b.length, 0) / px.length / 0.06 * 100);
      if (want.includes('pores')) { const n = blobs.filter(b => b.length <= 12 && b.some(i => Lm[i] < b8.mean[i] - 8 - nd)).length; counts.pores = n; sc.pores = clamp(n / 25 * 100); }
    }
    if (want.includes('breakouts')) {
      const red = new Uint8Array(w * h); for (const i of px) if (Am[i] > b8A.mean[i] + 6 && Am[i] > medA + 4) red[i] = 1;
      const n = components(red, px, w, h).filter(b => b.length >= 8 && b.length <= 200).length; counts.breakouts = n; sc.breakouts = clamp(n / 6 * 100);
    }
    // Grain gate (requirement 16): fine-detail signs are not read from a grainy zone. Unknown, not zero.
    // The grain a darker raw face is expected to carry (noiseExcess, already taken off texture and the dot thresholds
    // above) is taken off here too, so the same camera is not judged grainier on darker skin.
    const raw = grainOf(Lm, valid, w, h, px), grain = Number.isFinite(raw) ? Math.sqrt(Math.max(0, raw * raw - nx.L2)) : NaN, gl = grainLevel(grain), unread = [];
    for (const sgn of dim) if (sc[sgn] != null) { sc[sgn] = null; if (sgn in counts) counts[sgn] = null; unread.push(sgn); }
    // Heavy grain (or grain that could not be measured): nothing from this zone is a reading. Grainy: fine detail is not.
    if (gl !== 'ok') for (const sgn of Object.keys(sc)) if (gl !== 'grainy' || GRAIN.signs.includes(sgn)) { sc[sgn] = null; if (sgn in counts) counts[sgn] = null; if (!unread.includes(sgn)) unread.push(sgn); }
    if (maps) for (const k of LAYER_SIGNS) if (sc[k] == null) for (const i of px) maps[k][i] = 0; // not read = not lit
    // A dark spot is colour, not roughness: it is not lit a second time as texture.
    if (maps) for (const i of px) if (maps.spots[i]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const q = i + y * w + x; if (q >= 0 && q < w * h) maps.texture[q] = 0; }
    out[id] = { pixels: px.length, scores: sc, counts, medL: zL, grain: Number.isFinite(grain) ? +grain.toFixed(3) : null, ...(unread.length ? { unread } : {}), ...(dim.some(k => k in sc) ? { dim: dim.filter(k => k in sc) } : {}), ...(gl !== 'ok' && gl !== 'grainy' ? { noRead: true } : {}) };
  });
  return out;
}

/**
 * Scores every zone of one face photo.
 * @param img { data: RGBA bytes, width, height } the photo as taken (not mirrored)
 * @param lm  478 normalised landmarks { x, y } from the face landmarker (0–1 of width/height)
 * @returns { zones: { [zoneId]: { pixels, scores: { [signId]: 0–100 } } }, polygons (in img pixels), light, scale }
 */
export function analyseFace(img, lm, { maps = false } = {}) {
  const F0 = faceFrame(lm, img.width, img.height), scale = SCALE_PX / Math.max(1, F0.eyeSpan);
  const im = resize(img, scale), { data, width: w, height: h } = im;
  const { zones, oval, cut } = zonePolygons(lm, w, h);
  // Which pixels belong to which zone (before the skin gate).
  const zoneOf = new Int8Array(w * h).fill(-1), ids = Object.keys(zones);
  ids.forEach((id, k) => {
    const pg = zones[id], xs = pg.map(p => p.x), ys = pg.map(p => p.y);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(h - 1, Math.ceil(Math.max(...ys))); y++)
      for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(w - 1, Math.ceil(Math.max(...xs))); x++) {
        const i = y * w + x; if (zoneOf[i] !== -1) continue;
        if (inPoly(x + 0.5, y + 0.5, pg) && inPoly(x + 0.5, y + 0.5, oval) && !cut.some(c => inPoly(x + 0.5, y + 0.5, c))) zoneOf[i] = k;
      }
  });
  const lit = maps ? {} : null, out = scoreZones(im, zoneOf, ids, lit);
  for (const [ue, ch] of [['underEyeL', 'cheekL'], ['underEyeR', 'cheekR']]) {
    if (out[ue]?.scores && out[ch]?.scores) out[ue].scores.underEye = clamp((out[ch].medL - out[ue].medL - 2) / 12 * 100);
    else if (out[ue]?.scores) out[ue].scores.underEye = null;
  }
  for (const z of Object.values(out)) { if (z.noRead && z.scores && 'underEye' in z.scores) { z.scores.underEye = null; z.unread.push('underEye'); } delete z.medL; delete z.noRead; }
  // Outlines back in the caller's picture pixels (for the overlay).
  const back = pg => pg.map(p => ({ x: p.x / scale, y: p.y / scale }));
  const pg = pictureGrain(out);
  // A heavily grainy picture is refused as a whole: no zone of it gives a reading, whatever that zone's own figure.
  if (pg.level === 'heavy') for (const z of Object.values(out)) if (z.scores) { for (const k of Object.keys(z.scores)) z.scores[k] = null; for (const k of Object.keys(z.counts || {})) z.counts[k] = null; z.unread = Object.keys(z.scores); }
  return { zones: out, polygons: Object.fromEntries(ids.map(id => [id, back(zones[id])])), light: lightStats(img, lm), scale, grain: pg.grain, grainLevel: pg.level, ...(lit ? { maps: { w, h, scale, layers: lit, zoneOf, ids } } : {}) };
}

/* ---------- Summary and trend ---------- */
/** Face-level score for each sign: the zone where it is most visible (a sign on one cheek is not averaged away). */
export function faceScores(zones) {
  const o = {};
  const un = unreadSigns(zones);
  for (const s of SIGNS) { const v = Object.values(zones || {}).map(z => scoreOf(z, s.id)).filter(x => x != null); o[s.id] = v.length && !un.includes(s.id) ? Math.max(...v) : null; }
  return o;
}
/** Total counted blobs over the face for counted signs (pores, breakouts). */
export function faceCounts(zones) {
  const o = {}, un = unreadSigns(zones); for (const s of SIGNS.filter(x => x.counted)) { const v = Object.values(zones || {}).map(z => z.counts?.[s.id]).filter(x => x != null); o[s.id] = v.length && !un.includes(s.id) ? v.reduce((a, b) => a + b, 0) : null; }
  return o;
}
/** What a phone photo can and can't show (said in the report, every time). */
export const CAN_SEE = Object.freeze({
  can: ['Shine and bright patches on the surface', 'Redness you can see', 'Fine surface detail such as pores and lines, at the camera\'s resolution', 'Small dark dots and small red spots you could see in a mirror'],
  cant: ['Anything under the surface. Clinic skin analysers use UV and polarised light to show sun damage, deeper pigment and bacteria; a phone camera has neither', 'Hydration, oil level, skin age, or how healthy your skin is', 'Dark spots or uneven tone: a phone picture could not tell these apart well enough, so no result is given', 'What a spot or patch is. Only a doctor who examines your skin can say that', 'Make-up, filters, beauty mode and different light all change the numbers'],
  tips: ['Use the back camera if you can (it has more detail): flash off, someone else holds the phone or prop it up and use the timer', 'Face a window in daylight, no direct sun, no lamp to one side', 'Clean face, no make-up, hair off your forehead, glasses off', 'Same spot and time of day each time, so checks compare fairly'],
});
/** The 2–3 most noticeable visible signs, with where they show most. */
export function summary(zones) {
  const fs = faceScores(zones), top = SIGNS.filter(s => fs[s.id] != null && fs[s.id] >= 25).sort((a, b) => fs[b.id] - fs[a.id]).slice(0, 3);
  if (!top.length) return [{ id: null, text: unreadSigns(zones).length ? GRAIN_TEXT.fine : 'No visible sign stood out in this photo.' }];
  return top.map(s => {
    const where = ZONES.filter(z => zones[z.id]?.scores?.[s.id] >= 25).sort((a, b) => zones[b.id].scores[s.id] - zones[a.id].scores[s.id]).slice(0, 2).map(z => z.label.replace(/ \(.*\)/, '').toLowerCase());
    const n = s.counted ? faceCounts(zones)[s.id] : null;
    return { id: s.id, score: fs[s.id], text: `${s.label}: ${s.counted ? `about ${n} counted` : level(fs[s.id]).toLowerCase()} in this photo, most on the ${[...new Set(where)].join(' and ')}.` };
  });
}
/** Change since the last check taken in similar light. Differences under 8 points are treated as no change. */
export function trend(checks) {
  const xs = [...(checks || [])].filter(c => c.lightOk !== false).sort((a, b) => a.at - b.at), cur = xs[xs.length - 1];
  if (!cur) return null;
  const prev = [...xs.slice(0, -1)].reverse().find(c => similarLight(c.light, cur.light));
  if (!prev) return { prev: null, rows: [], note: xs.length > 1 ? 'Your earlier checks were taken in different light, so they can\'t be compared fairly. Use the same spot and time of day.' : null };
  const a = faceScores(prev.zones), b = faceScores(cur.zones);
  const rows = SIGNS.filter(s => a[s.id] != null && b[s.id] != null && signComparable(s.id, prev.zones, cur.zones)).map(s => { const d = b[s.id] - a[s.id]; return { id: s.id, label: s.label, before: a[s.id], now: b[s.id], change: d, word: changeWord(s.id, d, prev.zones, cur.zones) }; });
  return { prev, rows, note: 'Light, angle and camera move these numbers too. A change under 8 points is shown as "about the same".' };
}

/* ---------- Long-term history (QK, 2026-12-10: "where I started, and where I am now") ---------- */
/**
 * Keeps a long history inside a size limit without losing the start: the first and the latest checks always stay,
 * and when over `max` the check closest in time to the one before it goes, so a year of checks stays spread out
 * instead of the oldest months disappearing. Returns the checks removed (so their photos can be deleted).
 */
export function thin(checks, max) {
  const dropped = [];
  while (checks.length > max && checks.length > 2) {
    let best = 1, gap = Infinity;
    for (let i = 1; i < checks.length - 1; i++) { const g = checks[i].at - checks[i - 1].at; if (g < gap) { gap = g; best = i; } }
    dropped.push(...checks.splice(best, 1));
  }
  return dropped;
}
/**
 * From the first check to now. The start is the earliest check in light similar to the latest one (fair to compare);
 * if none was, the earliest check, with a note. `series` has one line per scored sign across every usable check.
 */
export function sinceStart(checks) {
  const xs = [...(checks || [])].filter(c => c.lightOk !== false).sort((a, b) => a.at - b.at), cur = xs[xs.length - 1];
  if (xs.length < 2) return null;
  const fair = xs.slice(0, -1).find(c => similarLight(c.light, cur.light)), base = fair || xs[0];
  const a = faceScores(base.zones), b = faceScores(cur.zones), days = Math.round((cur.at - base.at) / 864e5);
  // The lines only join checks taken in light similar to today's (15 Dec 2026 audit: a line through photos in different
  // light draws a change the light made). Other checks stay as dated photos, not as points on the line.
  const same = xs.filter(c => c === cur || similarLight(c.light, cur.light));
  const series = SIGNS.filter(s => !s.counted).map(s => ({ id: s.id, label: s.label, points: same.filter(c => signComparable(s.id, c.zones, cur.zones)).map(c => ({ at: c.at, v: faceScores(c.zones)[s.id] })).filter(p => p.v != null) })).filter(x => x.points.length >= 2);
  // No check in similar light: nothing is compared, so no "more" or "less visible" here either (13 Dec 2026 review,
  // skin-genetics.md P1 photography). The photos stay as dated references.
  const rows = !fair ? [] : SIGNS.filter(s => !s.counted && a[s.id] != null && b[s.id] != null && signComparable(s.id, base.zones, cur.zones)).map(s => { const d = b[s.id] - a[s.id]; return { id: s.id, label: s.label, start: a[s.id], now: b[s.id], change: d, word: changeWord(s.id, d, base.zones, cur.zones) }; });
  return { base, cur, days, count: xs.length, sameLight: same.length, fairLight: !!fair, rows, series,
    note: fair ? 'Compared with your first check in similar light. Light, angle and camera move these numbers too.' : 'Your earlier checks were taken in different light, so they are not compared. Retake in the same spot and time of day, or keep them as dated references.' };
}
