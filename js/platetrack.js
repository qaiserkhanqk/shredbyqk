// True bar tracking: follow the barbell PLATE in the video, not a body point.
//
// Why: the old live readout followed the wrist or shoulder, which only approximates the bar (the audit found the
// "bar speed" was really hand speed relative to the hips). Bar-tracking apps that follow the plate reach about
// ±0.03–0.05 m/s against a linear position transducer (accuracy audit, section 3.1).
//
// How: the user taps the top and bottom edge of the plate once (filmed side-on). That gives the plate's centre and
// radius, and the scale: a standard plate is 45 cm across (js/measure.js OLYMPIC_PLATE_M). Each later frame, the
// patch around the plate's hub is found again by normalised cross-correlation (brightness- and contrast-proof) in a
// window around its last position, refined to a fraction of a pixel. A weak match is reported as lost instead of
// guessed.
// Pure: works on grey pixel arrays, no DOM, so it is unit tested with synthetic video of known speed.
import { OLYMPIC_PLATE_M } from './measure.js';

export const PLATE_MIN_SCORE = 0.55;

/** Grey levels (0–255) from RGBA image data, optionally scaled down by an integer factor (box average). */
export function toGray(rgba, w, h, f = 1) {
  const W = Math.floor(w / f), H = Math.floor(h / f), g = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0;
    for (let dy = 0; dy < f; dy++) for (let dx = 0; dx < f; dx++) { const i = ((y * f + dy) * w + (x * f + dx)) * 4; s += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]; }
    g[y * W + x] = s / (f * f);
  }
  return { g, w: W, h: H };
}

/** Centre, radius and metres-per-pixel from two taps on the plate's top and bottom edge. */
export function plateFromTaps(top, bottom, diameterM = OLYMPIC_PLATE_M) {
  const r = Math.hypot(bottom.x - top.x, bottom.y - top.y) / 2;
  if (!(r > 6)) return null;
  return { x: (top.x + bottom.x) / 2, y: (top.y + bottom.y) / 2, r, mPerPx: diameterM / (2 * r) };
}

export class PlateTracker {
  /**
   * @param img { g, w, h } grey image of the frame the user tapped on
   * @param plate { x, y, r } in that image's pixels (plateFromTaps)
   */
  constructor(img, plate, { maxMoveFrac = 0.6 } = {}) {
    // Template: a square on the hub, 0.9 of the radius each side of centre (the hub and its lettering), under a
    // circular mask so the background around the plate doesn't count.
    this.half = Math.max(4, Math.round(plate.r * 0.9));
    this.maxMove = Math.max(3, Math.round(plate.r * maxMoveFrac));
    this.x = plate.x; this.y = plate.y; this.r = plate.r; this.lost = 0;
    const n = 2 * this.half + 1;
    this.mask = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) this.mask[j * n + i] = (i - this.half) ** 2 + (j - this.half) ** 2 <= this.half ** 2 ? 1 : 0;
    this.tpl = this.#patch(img, Math.round(plate.x), Math.round(plate.y));
  }

  #patch(img, cx, cy) {
    const n = 2 * this.half + 1, p = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = Math.min(img.w - 1, Math.max(0, cx - this.half + i)), y = Math.min(img.h - 1, Math.max(0, cy - this.half + j));
      p[j * n + i] = img.g[y * img.w + x];
    }
    return p;
  }

  /** Normalised cross-correlation of the template with the image around (cx, cy). −1…1. */
  #ncc(img, cx, cy) {
    const n = 2 * this.half + 1, T = this.tpl, M = this.mask;
    if (cx - this.half < 0 || cy - this.half < 0 || cx + this.half >= img.w || cy + this.half >= img.h) return -1;
    let st = 0, si = 0, k = 0;
    for (let j = 0; j < n; j++) { const row = (cy - this.half + j) * img.w + cx - this.half; for (let i = 0; i < n; i++) if (M[j * n + i]) { st += T[j * n + i]; si += img.g[row + i]; k++; } }
    const mt = st / k, mi = si / k; let sti = 0, stt = 0, sii = 0;
    for (let j = 0; j < n; j++) { const row = (cy - this.half + j) * img.w + cx - this.half; for (let i = 0; i < n; i++) if (M[j * n + i]) { const a = T[j * n + i] - mt, b = img.g[row + i] - mi; sti += a * b; stt += a * a; sii += b * b; } }
    return stt > 0 && sii > 0 ? sti / Math.sqrt(stt * sii) : -1;
  }

  /**
   * Find the plate in the next frame. Returns { x, y, score, ok }; ok false = lost (weak match), position unchanged.
   */
  track(img) {
    const x0 = Math.round(this.x), y0 = Math.round(this.y), R = this.maxMove;
    let best = { s: -2, x: x0, y: y0 };
    // Coarse grid (every 2 px), then every pixel around the best.
    for (let dy = -R; dy <= R; dy += 2) for (let dx = -R; dx <= R; dx += 2) { const s = this.#ncc(img, x0 + dx, y0 + dy); if (s > best.s) best = { s, x: x0 + dx, y: y0 + dy }; }
    const c = best;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const s = this.#ncc(img, c.x + dx, c.y + dy); if (s > best.s) best = { s, x: c.x + dx, y: c.y + dy }; }
    if (best.s < PLATE_MIN_SCORE) { this.lost++; return { x: this.x, y: this.y, score: best.s, ok: false }; }
    // Sub-pixel: a parabola through the scores either side of the peak, on each axis.
    const sub = (a, b, c2) => { const d = a - 2 * b + c2; return d < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (a - c2) / d)) : 0; };
    const fx = sub(this.#ncc(img, best.x - 1, best.y), best.s, this.#ncc(img, best.x + 1, best.y));
    const fy = sub(this.#ncc(img, best.x, best.y - 1), best.s, this.#ncc(img, best.x, best.y + 1));
    this.x = best.x + fx; this.y = best.y + fy; this.lost = 0;
    // The template is never updated: updates taken at whole-pixel positions added up to 3–4 px of drift over a slow set.
    // The match itself ignores brightness and contrast, which covers changing light.
    return { x: this.x, y: this.y, score: best.s, ok: true };
  }
}
