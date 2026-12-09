// Synthetic face for the skin-check tests: a skin-coloured oval with eyes, brows and lips, and 478 landmarks placed
// where MediaPipe's Face Landmarker would put the points the skin check uses. No real person; licence-free.
// Works in Node and in the browser. Options: { w, h, skin:[r,g,b], noise (sd, 0–255), seed, paint(set, w, h) }.
import { LM } from '../../js/skincheck.js';

export function faceLandmarks(w = 480, h = 640) {
  const cx = 240 * w / 480, sx = w / 480, sy = h / 640, pt = (x, y) => ({ x: x * sx / w, y: y * sy / h, z: 0 });
  const lm = Array.from({ length: 478 }, () => pt(240, 300));
  const ring = (ids, x0, y0, rx, ry, start = -Math.PI / 2, dir = 1) => ids.forEach((id, k) => { const t = start + dir * 2 * Math.PI * k / ids.length; lm[id] = pt(x0 + rx * Math.cos(t), y0 + ry * Math.sin(t)); });
  ring(LM.oval, 240, 300, 150, 200); // 10 at the top, clockwise
  ring(LM.eyeA, 175, 250, 30, 10, Math.PI, -1); lm[33] = pt(145, 250); lm[133] = pt(205, 250); lm[145] = pt(175, 260); lm[159] = pt(175, 240);
  ring(LM.eyeB, 305, 250, 30, 10, 0, 1); lm[263] = pt(335, 250); lm[362] = pt(275, 250); lm[374] = pt(305, 260); lm[386] = pt(305, 240);
  ring(LM.browA, 178, 215, 40, 6); ring(LM.browB, 302, 215, 40, 6);
  ring(LM.lips, 240, 395, 55, 18, Math.PI, -1); lm[61] = pt(190, 390); lm[291] = pt(290, 390); lm[0] = pt(240, 377); lm[17] = pt(240, 410);
  lm[1] = pt(240, 345); lm[4] = pt(240, 340); lm[152] = pt(240, 500); lm[10] = pt(240, 100);
  void cx; return lm;
}

export function faceImage({ w = 480, h = 640, skin = [200, 150, 130], noise = 0, seed = 7, paint = null } = {}) {
  const data = new Uint8ClampedArray(w * h * 4); let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const set = (x, y, rgb) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; data[i + 3] = 255; };
  const k = w / 480, inE = (x, y, cx, cy, rx, ry) => ((x - cx * k) / (rx * k)) ** 2 + ((y - cy * k) / (ry * k)) ** 2 <= 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c = [40, 40, 45];
    if (inE(x, y, 240, 300, 150, 200)) { const n = noise ? gauss() * noise : 0; c = skin.map(v => v + n); }
    if (inE(x, y, 175, 250, 30, 10) || inE(x, y, 305, 250, 30, 10)) c = [60, 45, 40];
    if (inE(x, y, 178, 215, 40, 6) || inE(x, y, 302, 215, 40, 6)) c = [70, 50, 40];
    if (inE(x, y, 240, 395, 55, 18)) c = [170, 80, 80];
    set(x, y, c);
  }
  if (paint) paint(set, w, h);
  return { data, width: w, height: h };
}
/** Paints a filled circle. */
export const disc = (set, cx, cy, r, rgb) => { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) set(x, y, rgb); };
