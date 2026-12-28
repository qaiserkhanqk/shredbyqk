// Ties face points to the mesh: node tools/twin-body/landmarks.mjs <mark.json>. mark.json holds { lm, vp }: the 478
// points the app's own face finder saw on a straight-on picture of the neutral twin (square), and that picture's camera.
// Writes js/twin-face-points.js. Run it again after person.mjs whenever the mesh changes.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseBody, pointsFor, shapeFor } from '../../js/twin-body.js';
const { lm, vp } = JSON.parse(readFileSync(process.argv[2], 'utf8')), f = readFileSync('models/twin/person.bin'), body = parseBody(f.buffer.slice(f.byteOffset, f.byteOffset + f.length)), { pos } = pointsFor(body, shapeFor(body, {}));
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146, 13, 14, 78, 308], EYE_R = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], EYE_L = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];
const BROW_R = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46], BROW_L = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276], NOSE = [168, 6, 197, 195, 5, 4, 1, 2, 98, 327, 129, 358, 48, 278, 64, 294], CHEEK = [50, 280, 205, 425, 117, 346, 151, 9, 199];
const use = [...new Set([...OVAL, ...LIPS, ...EYE_R, ...EYE_L, ...BROW_R, ...BROW_L, ...NOSE, ...CHEEK])], part = id => body.parts.find(p => p.id === id), proj = i => { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w + 1) / 2, (1 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w) / 2, w]; };
const S = part('skinM'), T = []; for (let t = S.i[0]; t < S.i[0] + S.i[1]; t += 3) { const v = [body.idx[t], body.idx[t + 1], body.idx[t + 2]]; if (v.every(i => pos[i * 3 + 1] > 1.35 && Math.abs(pos[i * 3]) < 0.12)) T.push([v, v.map(proj)]); }
const rows = []; for (const n of use) { const p = lm[n]; let best = null; for (const [v, q] of T) { const [a, b, c] = q, d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-12) continue; const u = ((b[1] - c[1]) * (p.x - c[0]) + (c[0] - b[0]) * (p.y - c[1])) / d, w = ((c[1] - a[1]) * (p.x - c[0]) + (a[0] - c[0]) * (p.y - c[1])) / d; if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue; const z = u * a[2] + w * b[2] + (1 - u - w) * c[2]; if (!best || z < best.z) best = { z, v, u, w }; }
  if (!best) { let d0 = 1e9; for (const [v, q] of T) v.forEach((i, k) => { const d = (q[k][0] - p.x) ** 2 + (q[k][1] - p.y) ** 2; if (d < d0 && pos[i * 3 + 2] > 0) { d0 = d; best = { v: [i, i, i], u: 1, w: 0 }; } }); } // on the outline: the nearest front point
  rows.push([n, ...best.v, +best.u.toFixed(3), +best.w.toFixed(3)]); }
writeFileSync('js/twin-face-points.js', `// Made by tools/twin-body/landmarks.mjs. Do not edit. Face point → the mesh triangle it sits on [id, a, b, c, share of a, share of b].
export const TIES = Object.freeze(${JSON.stringify(rows)});
export const OVAL = Object.freeze(${JSON.stringify(OVAL)});
export const BROWS = Object.freeze(${JSON.stringify([BROW_R, BROW_L])});
export const LIDS = Object.freeze(${JSON.stringify([EYE_R, EYE_L])});
export const LIPS = Object.freeze(${JSON.stringify(LIPS)});
`); console.log(rows.length, 'face points tied');
