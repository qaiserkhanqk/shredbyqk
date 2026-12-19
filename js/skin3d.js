// 3D cross-section of skin and scalp for Longevity → Skin and Hair (prototype, OFF unless the skinTissue3D flag is on).
//
// What it is: a block of tissue a few millimetres across, built here in code (procedural), lit and drawn by a small
// WebGL renderer in a Web Worker (js/skin3d-worker.js), the same way as the pulse-check heart (js/heart3d.js). One corner
// of the block is cut away so the hair follicles, oil glands, hair muscles, sweat glands and blood vessels can be seen.
// Two versions: 'scalp' (thick terminal hairs) and 'face' (thinner skin, fine vellus hairs, large oil glands).
// What it is not: a picture of the user's skin or scalp. It is a textbook illustration with real proportions; the
// label says so (TISSUE_LABEL).
//
// Why procedural: no openly licensed (CC0 / CC BY) 3D model of skin microanatomy was good enough. BodyParts3D (used for the
// heart) is organ-scale and has no skin layers or follicles; Z-Anatomy is CC BY-SA with NC parts; the Sketchfab and NIH 3D
// candidates were cartoon-level or under other licences. Search notes: docs/research/skin3d-sources-2026-12-18.md.
//
// Every size, count, angle and time below comes from docs/research/skin3d-sources-2026-12-18.md, keyed by the [S..]
// tags there. Values marked [J] are drawing choices (judgement), listed in the same file.

export const TISSUE_LABEL = 'An illustration of typical skin, not a picture of yours. Sizes follow published measurements.';
export const TISSUE_CREDIT = 'Built in Shred from published measurements (sources in the app notes). No third-party 3D model is used.';

/**
 * Sizes in millimetres. 'shown' depths are how much of a layer the block shows; real ranges are in the research file.
 * Densities are per mm² (1 mm² = 1/100 cm²).
 */
export const SPEC = Object.freeze({
  scalp: Object.freeze({
    name: 'Scalp',
    block: 5.0,                    // [J] block edge: big enough for several follicular units and one whole slanted follicle
    corneum: 0.015,                // [S2] stratum corneum 11–18 µm (histology, body sites; no scalp figure)
    epidermis: 0.07,               // [S1] epidermis 57–82 µm on histology (body sites); [J] no scalp histology figure found
    papillary: 0.25,               // [J] thin top part of the dermis (no measured ratio found) [S4]
    dermis: 1.55,                  // [S3] scalp epidermis + dermis 1.61 mm at the vertex (ultrasound)
    fatShown: 1.5,                 // [J] tissue below the dermis is ~4 mm incl. galea [S5]; the block shows enough for the bulbs
    rete: Object.freeze({ amp: 0.03, period: 0.12 }), // [J] rete ridge size [S15: they flatten with age]
    hairPerMm2: 2.1,               // [S6] 190–227 hairs/cm² (African, Caucasian; phototrichogram)
    unit: Object.freeze([2, 2, 3, 2, 3, 2, 1, 3, 2, 3]), // [S6] ~21 hairs in ~9 follicular units per 4 mm biopsy (mean 2.3)
    shaftR: 0.035,                 // [J] terminal hair ~70 µm across (no primary measurement checked) [S7]
    hairAbove: 2.2,                // [J] hair cut short above the surface so the block stays readable
    angleDeg: 35,                  // [S10] 28–39° at the back of the scalp (transplant patients); [J] no vertex value
    bulbDepth: 2.4,                // [S9] anagen bulbs sit in the fat below the dermis; [J] depth in mm
    sheathK: 2.6,                  // [J] outer follicle width relative to the shaft
    bulgeAt: 0.30,                 // [J] arrector pili inserts at the bulge, about a third of the way down [S12]
    sebaceous: Object.freeze({ at: 0.16, size: 0.16, lobes: 3 }), // [J] gland opens above the muscle [S12]
    sweatPerMm2: 1.95,             // [S13] scalp 195 glands/cm² (only the cut-away corner shows them)
    coilDepth: 1.45,               // [S13] coils in the dermis, perhaps reaching the fat, within 3 mm of the surface
    vessels: Object.freeze({ superficial: 1.0, deep: 1.6 }), // [S14] one plexus 1–1.5 mm down, one at the dermis–fat border
    hairCycle: true,
  }),
  face: Object.freeze({
    name: 'Face',
    block: 3.0,                    // [J]
    corneum: 0.012,                // [S2]
    epidermis: 0.07,               // [S1] histology range; face ultrasound (~116 µm) overstates it
    papillary: 0.2,                // [J] [S4]
    dermis: 1.75,                  // [S3] forehead 1.72 mm, cheek 1.80 mm dermis (ultrasound, Chinese adults)
    fatShown: 0.8,                 // [J]
    rete: Object.freeze({ amp: 0.02, period: 0.12 }), // [J] [S15]
    hairPerMm2: 2.85,              // [S8] forehead 285 follicles/cm², almost all fine (vellus) hairs
    unit: Object.freeze([1]),      // [J] fine hairs drawn one per opening
    shaftR: 0.012,                 // [J] vellus hair <30 µm across [S7]
    hairAbove: 0.5,                // [J]
    angleDeg: 35,                  // [J]
    bulbDepth: 0.9,                // [J] vellus follicles are short and stay in the dermis [S9]
    sheathK: 3.2,                  // [J]
    bulgeAt: 0.35,                 // [J] [S12]
    sebaceous: Object.freeze({ at: 0.22, size: 0.22, lobes: 5 }), // [J] facial oil glands are large next to the tiny hair [S12]
    sweatPerMm2: 1.55,             // [S13] forehead 155 glands/cm²
    coilDepth: 1.4,                // [S13]
    vessels: Object.freeze({ superficial: 1.0, deep: 1.82 }), // [S14]
    hairCycle: false,              // [J] face vellus cycle timings are not drawn
  }),
});

/** Hair growth cycle on the scalp, real durations [S11], and the 16 s loop it is squeezed into [J]. */
export const HAIR_CYCLE = Object.freeze({
  real: Object.freeze({ anagen: 'years (often 2–7)', catagen: 'about 2–3 weeks', telogen: 'about 3 months' }),
  share: Object.freeze({ anagen: 'about 9 in 10', telogen: 'about 1 in 10' }), // [S11] 91–92% anagen, 8–18% telogen
  loopMs: 16000,
  // [J] seconds in the loop: growing 0–6.5, changing 6.5–9, resting 9–13, new growth 13–16 (then growing again)
  marks: Object.freeze({ catagen: 6500, telogen: 9000, newAnagen: 13000 }),
  clubK: 0.45,                     // [S9] telogen follicle sits up in the dermis; [J] its length
});

/** Where the hair cycle loop is at `ms`: { phase, k (follicle length 0..1), hairK (hair length above skin 0..1), caption }. */
export function cyclePhase(ms) {
  const L = HAIR_CYCLE.loopMs, m = ((ms % L) + L) % L, { catagen, telogen, newAnagen } = HAIR_CYCLE.marks, c = HAIR_CYCLE.clubK;
  const ease = x => x * x * (3 - 2 * x), sh = HAIR_CYCLE.share, real = HAIR_CYCLE.real;
  if (m < catagen) return { phase: 'anagen', k: 1, hairK: 0.25 + 0.75 * (m / catagen), caption: `Growing (anagen): lasts ${real.anagen}. ${sh.anagen[0].toUpperCase() + sh.anagen.slice(1)} scalp hairs are growing at any time.` };
  if (m < telogen) return { phase: 'catagen', k: 1 - (1 - c) * ease((m - catagen) / (telogen - catagen)), hairK: 1, caption: `Changing (catagen): lasts ${real.catagen}. The lower follicle shrinks upwards.` };
  if (m < newAnagen) return { phase: 'telogen', k: c, hairK: 1, caption: `Resting (telogen): lasts ${real.telogen}. ${sh.telogen[0].toUpperCase() + sh.telogen.slice(1)} scalp hairs are resting.` };
  const x = (m - newAnagen) / (L - newAnagen);
  return { phase: 'anagen', k: c + (1 - c) * ease(x), hairK: 0.25 * x, caption: 'New growth: the resting hair is shed as a new hair grows up the same follicle.' };
}

/** Labels: id → [short text on the drawing, longer text in the legend]. */
export const LABELS = Object.freeze({
  epidermis: ['Epidermis', 'Epidermis: the outer layer. Its top, the stratum corneum, is a few dead cell layers thick.'],
  dermis: ['Dermis', 'Dermis: collagen and elastic fibres, with a looser top part (papillary) and a dense lower part (reticular).'],
  fat: ['Fat layer', 'Subcutaneous fat: lobules of fat cells divided by thin walls.'],
  shaft: ['Hair shaft', 'Hair shaft: the visible hair, made of keratin.'],
  follicle: ['Follicle', 'Hair follicle: the sheath the hair grows from, set at an angle to the skin.'],
  bulb: ['Hair bulb', 'Hair bulb: the growing base, wrapped round a small knot of dermis (the papilla) that feeds it.'],
  sebaceous: ['Oil gland', 'Sebaceous (oil) gland: opens into the follicle and makes sebum.'],
  arrector: ['Hair muscle', 'Arrector pili: the tiny muscle that makes goose bumps by pulling the hair upright.'],
  sweat: ['Sweat gland', 'Eccrine sweat gland: a coiled tube deep in the dermis with a duct to the surface.'],
  artery: ['Artery', 'Small arteries (red) and veins (blue) form two flat networks joined by upright vessels.'],
  vein: ['Vein', ''],
});

// ---------------------------------------------------------------- deterministic random numbers (same block every time)
export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---------------------------------------------------------------- small vector helpers
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Mesh builder: positions, normals, a 4-float extra per vertex (u along, tangent xyz), indices. */
function mesh() { return { pos: [], nrm: [], ext: [], idx: [] }; }
function pack(m) { return { pos: new Float32Array(m.pos), nrm: new Float32Array(m.nrm), ext: new Float32Array(m.ext), idx: (m.pos.length / 3 > 65535 ? Uint32Array : Uint16Array).from(m.idx) }; }
function merge(into, m) { const o = into.pos.length / 3; into.pos.push(...m.pos); into.nrm.push(...m.nrm); into.ext.push(...m.ext); for (const i of m.idx) into.idx.push(i + o); }

/**
 * Tube along `pts` with radius `r(i)` (array or function), `seg` sides, closed ends. ext = [u 0..1 along, tangent].
 * The frame is carried along the path (parallel transport) so tubes don't twist.
 */
export function tube(pts, r, seg = 10, { capStart = true, capEnd = true } = {}) {
  const m = mesh(), n = pts.length, R = typeof r === 'function' ? r : i => r[i] ?? r;
  const T = pts.map((p, i) => norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
  let N = norm(cross(T[0], Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  let len = 0; const cum = [0]; for (let i = 1; i < n; i++) { len += Math.hypot(...sub(pts[i], pts[i - 1])); cum.push(len); }
  for (let i = 0; i < n; i++) {
    if (i) { N = norm(sub(N, mul(T[i], dot(N, T[i])))); }
    const B = cross(T[i], N), u = len ? cum[i] / len : 0, ri = R(i);
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2, d = add(mul(N, Math.cos(a)), mul(B, Math.sin(a)));
      m.pos.push(...add(pts[i], mul(d, ri))); m.nrm.push(...d); m.ext.push(u, ...T[i]);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < seg; s++) {
    const a = i * seg + s, b = i * seg + (s + 1) % seg, c = a + seg, d = b + seg; m.idx.push(a, c, b, b, c, d);
  }
  const cap = (i, dir) => { const c = m.pos.length / 3; m.pos.push(...pts[i]); m.nrm.push(...mul(T[i], dir)); m.ext.push(i ? 1 : 0, ...T[i]);
    const ring = m.pos.length / 3; for (let s = 0; s < seg; s++) { m.pos.push(m.pos[3 * (i * seg + s)], m.pos[3 * (i * seg + s) + 1], m.pos[3 * (i * seg + s) + 2]); m.nrm.push(...mul(T[i], dir)); m.ext.push(i ? 1 : 0, ...T[i]); }
    for (let s = 0; s < seg; s++) dir > 0 ? m.idx.push(c, ring + s, ring + (s + 1) % seg) : m.idx.push(c, ring + (s + 1) % seg, ring + s); };
  if (capStart) cap(0, -1); if (capEnd) cap(n - 1, 1);
  return m;
}

/** Ellipsoid blob (for gland lobules and the dermal papilla). */
export function blob(c, rx, ry, rz, seg = 10, bump = 0, rand = Math.random) {
  const m = mesh(), rings = Math.max(4, Math.round(seg * 0.6)), wob = [...Array(8)].map(() => rand());
  for (let i = 0; i <= rings; i++) { const th = (i / rings) * Math.PI;
    for (let s = 0; s < seg; s++) { const ph = (s / seg) * Math.PI * 2, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      const k = 1 + bump * (Math.sin(3 * th + wob[0] * 6) * Math.cos(2 * ph + wob[1] * 6) * 0.6 + Math.sin(5 * ph + wob[2] * 6) * 0.4);
      m.pos.push(c[0] + d[0] * rx * k, c[1] + d[1] * ry * k, c[2] + d[2] * rz * k); m.nrm.push(...norm([d[0] / rx, d[1] / ry, d[2] / rz])); m.ext.push(i / rings, 0, 1, 0); } }
  for (let i = 0; i < rings; i++) for (let s = 0; s < seg; s++) { const a = i * seg + s, b = i * seg + (s + 1) % seg; m.idx.push(a, b, a + seg, b, b + seg, a + seg); }
  return m;
}

/** Box from min to max corners, outward normals, ext.u = 0. */
function box(min, max) {
  const m = mesh(), [x0, y0, z0] = min, [x1, y1, z1] = max;
  const F = [[[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0]],
    [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]], [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0]],
    [[x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1], [0, 0, 1]], [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1]]];
  for (const [a, b, c, d, n] of F) { const o = m.pos.length / 3; for (const p of [a, b, c, d]) { m.pos.push(...p); m.nrm.push(...n); m.ext.push(0, 0, 0, 0); } m.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  return m;
}

/** Layer depths (y, surface = 0, negative downwards) for a spec. */
export function layers(spec) {
  const e = spec.epidermis, p = e + spec.papillary, d = e + spec.dermis, f = d + spec.fatShown;
  return { epidermis: [0, -e], papillary: [-e, -p], reticular: [-p, -d], fat: [-d, -f], bottom: -f };
}

/**
 * The cut-away block: each layer as an L-shaped slab (the quarter x>0, z>0 removed) so the layers can be pulled apart.
 * Returns { name: mesh } plus 'ghost' boxes for the removed quarter (drawn faint).
 */
function slabs(spec) {
  const h = spec.block / 2, L = layers(spec), out = {};
  for (const k of ['epidermis', 'papillary', 'reticular', 'fat']) {
    const [top, bot] = L[k], m = mesh();
    merge(m, box([-h, bot, -h], [h, top, 0]));          // back half
    merge(m, box([-h, bot, 0], [0, top, h]));           // front-left quarter
    out[k] = m;
  }
  return out;
}

/** Follicle centre-line from the surface point `top`, going down at `angle` (rad from the surface) towards azimuth `az`. */
function follicleAxis(top, angle, az) { return norm([Math.cos(az) * Math.cos(angle), -Math.sin(angle), Math.sin(az) * Math.cos(angle)]); }

/**
 * Builds the whole block for 'scalp' or 'face'. Returns { meshes: { name: {pos,nrm,ext,idx} }, anchors, demo, spec, counts }.
 * - meshes: epidermis, papillary, reticular, fat (L-shaped slabs), shaft, sheath, bulb, papilla, sebaceous, arrector,
 *   sweat, artery, vein, pore.
 * - anchors: label points { id, p:[x,y,z], n:[x,y,z] } (n says which way the point faces, to hide it when turned away).
 * - demo: the follicle the hair-cycle animation plays on: { top, dir, length, bulge }.
 */
export function buildTissue(kind = 'scalp', seed = 7) {
  const spec = SPEC[kind]; if (!spec) throw new Error('unknown tissue ' + kind);
  const R = rng(seed), h = spec.block / 2, L = layers(spec), M = {};
  for (const k of ['shaft', 'sheath', 'bulb', 'papilla', 'sebaceous', 'arrector', 'sweat', 'artery', 'vein', 'pore']) M[k] = mesh();
  Object.assign(M, slabs(spec));
  // Demo follicle parts (the hair-cycle animation moves only these): marked with ext.y = 9 by the worker via separate meshes.
  for (const k of ['dShaft', 'dSheath', 'dBulb', 'dPapilla']) M[k] = mesh();

  // --- follicular units on a jittered grid: count follows the density [S6]/[S8]
  const hairsWanted = Math.round(spec.hairPerMm2 * spec.block * spec.block);
  const meanUnit = spec.unit.reduce((a, b) => a + b, 0) / spec.unit.length;
  const units = Math.max(1, Math.round(hairsWanted / meanUnit)), grid = Math.ceil(Math.sqrt(units)), cell = spec.block / grid;
  const angle = spec.angleDeg * Math.PI / 180, az0 = Math.PI * 0.25; // [J] follicles run down towards the cut-away corner, so hairs lean away from it
  const len = spec.bulbDepth / Math.sin(angle), sheathR = spec.shaftR * spec.sheathK;
  let hairs = 0, demo = null;
  const cells = []; for (let i = 0; i < grid; i++) for (let j = 0; j < grid; j++) cells.push([i, j]);
  // Demo follicle: its whole lower part should lie in the cut-away quarter; its top starts near the front-right.
  const dAng = angle + 0.1, dLen = spec.bulbDepth / Math.sin(dAng), run = dLen * Math.cos(dAng) / Math.SQRT2, demoTop = [Math.max(0.12, h - run - 0.3), 0, Math.max(0.12, h - run - 0.3)];
  for (let c = 0; c < units && c < cells.length; c++) {
    const [i, j] = cells[(c * 7 + 3) % cells.length];
    const ux = -h + (i + 0.2 + 0.6 * R()) * cell, uz = -h + (j + 0.2 + 0.6 * R()) * cell;
    const n = spec.unit[c % spec.unit.length];
    for (let k = 0; k < n && hairs < hairsWanted; k++, hairs++) {
      const top = [ux + (R() - 0.5) * 0.12, 0, uz + (R() - 0.5) * 0.12];
      addFollicle(M, spec, top, angle + (R() - 0.5) * 0.12, az0 + (R() - 0.5) * 0.25, len * (0.9 + 0.2 * R()), sheathR, R, false);
    }
  }
  { // one clearly visible follicle in the cut-away quarter (also used for labels)
    demo = addFollicle(M, spec, demoTop, dAng, az0, dLen, sheathR, R, true); // [J] a little steeper so it fits the corner
  }

  // --- sweat glands: real density, but only the cut-away quarter is visible, so only those are built [S13]
  const nSweat = Math.max(2, Math.round(spec.sweatPerMm2 * h * h));
  for (let s = 0; s < nSweat; s++) {
    const cx = h * (0.2 + 0.65 * ((s + 0.5) / nSweat)), cz = h * (0.25 + 0.6 * R()), cy = -spec.coilDepth;
    addSweat(M.sweat, [cx, cy, cz], spec, R);
  }

  // --- blood vessels: deep and superficial plexus, joined by upright vessels [S14]
  addVessels(M, spec, R);

  // --- anchors for labels (in the cut-away quarter or on the front cut faces)
  const mid = (a, b) => (a + b) / 2;
  const anchors = [
    { id: 'epidermis', p: [-h * 0.5, -spec.epidermis / 2, h], n: [0, 0, 1] },
    { id: 'dermis', p: [-h * 0.55, mid(L.papillary[0], L.reticular[1]), h], n: [0, 0, 1] },
    { id: 'fat', p: [-h * 0.5, mid(L.fat[0], L.fat[1]), h], n: [0, 0, 1] },
    { id: 'shaft', p: add(demo.top, mul(demo.up, Math.min(spec.hairAbove * 0.6, 1.2))), n: [0, 1, 0] },
    { id: 'follicle', p: add(demo.top, mul(demo.dir, demo.length * 0.5)), n: [0.7, 0, 0.7] },
    { id: 'bulb', p: add(demo.top, mul(demo.dir, demo.length * 0.97)), n: [0.7, 0, 0.7] },
    { id: 'sebaceous', p: demo.gland, n: [0.7, 0, 0.7] },
    { id: 'arrector', p: demo.muscle, n: [0.7, 0, 0.7] },
    { id: 'sweat', p: M._sweatAnchor || [h * 0.5, -spec.coilDepth, h * 0.5], n: [0.7, 0, 0.7] },
    { id: 'artery', p: M._arteryAnchor, n: [0.7, 0, 0.7] },
  ];
  delete M._sweatAnchor; delete M._arteryAnchor;
  const meshes = {}; for (const [k, m] of Object.entries(M)) if (m.pos.length) meshes[k] = pack(m);
  return { meshes, anchors, demo, spec, kind, counts: { hairs: hairs + 1, units, sweat: nSweat } };
}

function addFollicle(M, spec, top, angle, az, length, sheathR, R, isDemo) {
  const dir = follicleAxis(top, angle, az), up = norm([-dir[0], -dir[1] * 1.7, -dir[2]]); // hair leaves the skin on the follicle's line, a little steeper [J]
  const steps = 14, pts = []; const bend = (R() - 0.5) * 0.15;
  for (let i = 0; i <= steps; i++) { const t = i / steps; pts.push(add(add(top, mul(dir, length * t)), [0, 0, bend * Math.sin(Math.PI * t) * length * 0.1])); }
  // Only the cut-away quarter (x>0, z>0) shows what is under the skin; elsewhere the opaque faces hide it, so hidden
  // follicles get just their hair and pore (saves about half the triangles).
  const seen = isDemo || pts.some(p => p[0] > -0.2 && p[2] > -0.2);
  const sh = isDemo ? M.dSheath : M.sheath, bl = isDemo ? M.dBulb : M.bulb, pa = isDemo ? M.dPapilla : M.papilla, hs = isDemo ? M.dShaft : M.shaft;
  // Outer root sheath: slightly wider near the infundibulum and at the bulb [J]
  if (!seen) { const out = [top]; for (let i = 1; i <= 8; i++) { const t = i / 8; out.push(add(add(top, mul(up, spec.hairAbove * t)), [0, -0.12 * spec.hairAbove * t * t, 0])); }
    merge(M.shaft, tube([add(top, mul(dir, 0.05)), ...out], spec.shaftR, 7, { capStart: false }));
    const rg = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2; rg.push([top[0] + Math.cos(a) * sheathR * 1.3, 0.0015, top[2] + Math.sin(a) * sheathR * 1.3]); }
    merge(M.pore, tube(rg, spec.shaftR * 0.5, 3, { capStart: false, capEnd: false }));
    return null; }
  merge(sh, tube(pts.slice(0, steps - 1), i => sheathR * (i < 2 ? 1.25 : 1), 10, { capStart: false, capEnd: false }));
  // Bulb: an onion shape at the base, open below round the dermal papilla
  const base = pts[steps], bR = sheathR * 1.7, bulbPts = [], br = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; bulbPts.push(add(pts[steps - 2], mul(dir, (length / steps) * 2.4 * t))); br.push(sheathR + (bR - sheathR) * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.75)); }
  merge(bl, tube(bulbPts, br, 10, { capStart: false, capEnd: false }));
  merge(pa, blob(add(base, mul(dir, -sheathR * 0.2)), sheathR * 0.9, sheathR * 0.9, sheathR * 0.9, 7, 0.08, R));
  // Hair shaft: from the bulb up through the follicle and out of the skin, with a blunt cut end
  const shaft = [];
  for (const i of [steps - 1, steps - 4, Math.round(steps / 2), 3, 0]) shaft.push(pts[i]); // inside the sheath it is hidden: few rings
  const outSteps = 10; for (let i = 1; i <= outSteps; i++) { const t = i / outSteps; shaft.push(add(add(top, mul(up, spec.hairAbove * t)), [0, -0.12 * spec.hairAbove * t * t, 0])); }
  merge(hs, tube(shaft, spec.shaftR, 6, { capStart: false }));
  // Pore: a darker ring at the opening
  const ring = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; ring.push([top[0] + Math.cos(a) * sheathR * 1.3, 0.0015, top[2] + Math.sin(a) * sheathR * 1.3]); }
  merge(M.pore, tube(ring, spec.shaftR * 0.5, 3, { capStart: false, capEnd: false }));
  // Side vector: the obtuse side of the follicle (towards the way the hair lies), where gland and muscle sit [S12]
  const side = norm([dir[0], 0, dir[2]]); const sideUp = norm(cross(cross(dir, side), dir)); // perpendicular to dir, pointing up-and-towards
  const outSide = mul(sideUp, -1); // the obtuse angle is on the side away from the hair's slope
  // Sebaceous gland: a few lobules next to the follicle, opening above the muscle
  const gAt = add(top, mul(dir, length * spec.sebaceous.at + spec.sebaceous.size)), gl = M.sebaceous;
  for (let l = 0; l < spec.sebaceous.lobes; l++) {
    const off = add(mul(outSide, sheathR + spec.sebaceous.size * (0.6 + 0.3 * R())), mul(dir, (l - (spec.sebaceous.lobes - 1) / 2) * spec.sebaceous.size * 0.7));
    const z = [(R() - 0.5) * spec.sebaceous.size * 0.6, 0, (R() - 0.5) * spec.sebaceous.size * 0.6];
    merge(gl, blob(add(add(gAt, off), z), spec.sebaceous.size * (0.55 + 0.2 * R()), spec.sebaceous.size * (0.45 + 0.15 * R()), spec.sebaceous.size * (0.55 + 0.2 * R()), 8, 0.12, R));
  }
  // Arrector pili: from the bulge up to just under the epidermis, on the gland's side
  const bulge = add(top, mul(dir, length * spec.bulgeAt));
  const end = add(add(top, mul(outSide, length * 0.32)), [0, -(spec.epidermis + spec.papillary * 0.5), 0]); end[1] = -(spec.epidermis + spec.papillary * 0.5);
  const mp = []; for (let i = 0; i <= 10; i++) { const t = i / 10; const p = add(add(bulge, mul(sub(end, bulge), t)), mul(outSide, Math.sin(Math.PI * t) * sheathR * 1.5)); mp.push(p); }
  merge(M.arrector, tube(mp, i => spec.shaftR * (0.9 + 0.5 * Math.sin(Math.PI * i / 10)), 6));
  return { top, dir, up, length, bulge: length * spec.bulgeAt, gland: add(gAt, mul(outSide, sheathR + spec.sebaceous.size)), muscle: mp[5] };
}

function addSweat(m, c, spec, R) {
  // Secretory coil: a tangled tube in a ball ~0.3 mm across [J], then a duct that rises to the surface, spiralling in
  // the epidermis [S13].
  const pts = [], turns = 34, rr = 0.11 + 0.04 * R(), ph = [R() * 6, R() * 6, R() * 6];
  for (let i = 0; i <= turns * 3; i++) { const t = i / 3; pts.push([c[0] + rr * Math.sin(t * 0.9 + ph[0]) * Math.cos(t * 0.37), c[1] + rr * 0.7 * Math.sin(t * 0.53 + ph[1]), c[2] + rr * Math.cos(t * 0.71 + ph[2]) * Math.sin(t * 0.29 + 1)]); }
  const last = pts[pts.length - 1];
  for (let i = 1; i <= 40; i++) { const t = i / 40, y = last[1] + (0 - last[1]) * t; const sp = t > 0.9 ? 0.03 : 0.012; pts.push([last[0] + Math.sin(t * 30) * sp, y, last[2] + Math.cos(t * 30) * sp]); }
  merge(m, tube(pts, 0.022, 5));
}

function addVessels(M, spec, R) {
  const h = spec.block / 2, d = -spec.vessels.deep, s = -spec.vessels.superficial;
  const wavy = (y, z, r, amp) => { const p = []; for (let i = 0; i <= 30; i++) { const x = -h + spec.block * i / 30; p.push([x, y + Math.sin(i * 0.7 + z * 9) * amp * 0.3, z + Math.sin(i * 0.45 + z * 3) * amp]); } return p; };
  // Deep plexus: arteries and their paired veins along x, at the dermis–fat border
  for (const z of [-h * 0.55, h * 0.1, h * 0.65]) { merge(M.artery, tube(wavy(d, z, 0, 0.12), 0.045, 9)); merge(M.vein, tube(wavy(d - 0.06, z + 0.13, 0, 0.12), 0.06, 9)); }
  // Superficial plexus: finer, just under the papillary dermis
  for (const z of [-h * 0.7, -h * 0.2, h * 0.3, h * 0.75]) { merge(M.artery, tube(wavy(s, z, 0, 0.08), 0.018, 6)); merge(M.vein, tube(wavy(s - 0.03, z + 0.06, 0, 0.08), 0.022, 6)); }
  // Upright vessels joining them, and capillary loops up into the papillae
  let anchor = null;
  for (let k = 0; k < 7; k++) { const x = -h + spec.block * (k + 0.5) / 7, z = (R() - 0.3) * h * 1.4;
    const p = []; for (let i = 0; i <= 8; i++) { const t = i / 8; p.push([x + Math.sin(t * 5 + k) * 0.04, d + (s - d) * t, z + Math.cos(t * 4 + k) * 0.04]); }
    merge(k % 2 ? M.vein : M.artery, tube(p, 0.016, 6));
    if (!anchor && x > h * 0.2 && z > 0) anchor = p[4]; }
  for (let k = 0; k < 18; k++) { const x = h * (0.08 + 0.85 * R()), z = h * (0.08 + 0.85 * R()), top = -(spec.epidermis + 0.02);
    const p = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; p.push([x + Math.cos(a) * 0.015, s + (top - s) * Math.sin(a), z]); }
    merge(M.artery, tube(p, 0.006, 4)); }
  M._arteryAnchor = anchor || [h * 0.5, (d + s) / 2, h * 0.5];
  M._sweatAnchor = null;
}

// ---------------------------------------------------------------- shaders (WebGL 1, shared with the worker)
// Materials: 0 tissue slab (colour by layer), 1 hair shaft, 2 follicle sheath, 3 bulb, 4 papilla, 5 oil gland,
// 6 hair muscle, 7 sweat gland, 8 artery, 9 vein, 10 pore.
export const MAT = Object.freeze({ epidermis: 0, papillary: 0, reticular: 0, fat: 0, shaft: 1, dShaft: 1, sheath: 2, dSheath: 2, bulb: 3, dBulb: 3, papilla: 4, dPapilla: 4, sebaceous: 5, arrector: 6, sweat: 7, artery: 8, vein: 9, pore: 10 });
export const LAYER_ID = Object.freeze({ epidermis: 0, papillary: 1, reticular: 2, fat: 3 });

/** Skin tones for the epidermis [J]: a lighter, medium and deeper melanin level (the hair stays dark brown). */
export const TONES = Object.freeze({ lighter: [0.86, 0.68, 0.58], medium: [0.66, 0.45, 0.32], deeper: [0.38, 0.24, 0.16] });

export const VS = `
attribute vec3 aPos; attribute vec3 aNrm; attribute vec4 aExt;
uniform mat4 uProj; uniform mat3 uRot; uniform vec3 uC; uniform vec4 uLift; uniform mediump vec4 uDepth; uniform mediump float uLayer; // shared with the fragment shader: same precision
uniform float uDemo; uniform vec3 uFolTop; uniform vec3 uFolDir; uniform vec3 uFolUp; uniform vec3 uGrow;
varying vec3 vN; varying vec3 vP; varying vec3 vObj; varying vec4 vExt;
float liftAt(float y) {
  // Layers pulled apart: each layer moves by its own lift; things that cross layers stretch smoothly between them.
  if (uLayer >= 0.0) return uLayer < 0.5 ? uLift.x : uLayer < 1.5 ? uLift.y : uLayer < 2.5 ? uLift.z : uLift.w;
  float a = smoothstep(uDepth.x - 0.02, uDepth.x + 0.02, -y), b = smoothstep(uDepth.y - 0.04, uDepth.y + 0.04, -y), c = smoothstep(uDepth.z - 0.05, uDepth.z + 0.05, -y);
  return mix(mix(mix(uLift.x, uLift.y, a), uLift.z, b), uLift.w, c);
}
void main() {
  vec3 p = aPos, n = aNrm;
  if (uDemo > 0.5) {
    vec3 r = aPos - uFolTop; float along = dot(r, uFolDir);
    if (along > uGrow.y) {               // below the bulge: shortened by uGrow.x (catagen/telogen), thinner club [J]
      vec3 rad = r - along * uFolDir; float na = uGrow.y + (along - uGrow.y) * uGrow.x;
      p = uFolTop + uFolDir * na + rad * mix(0.6, 1.0, uGrow.x);
    } else if (along < 0.0 && aPos.y > 0.0) { // above the skin: hair length uGrow.z
      p = uFolTop + r * uGrow.z;
    }
  }
  p.y += liftAt(aPos.y);
  vec3 wp = uRot * (p - uC); vP = wp; vN = uRot * n; vObj = aPos; vExt = vec4(aExt.x, uRot * aExt.yzw);
  gl_Position = uProj * vec4(wp, 1.0);
}`;

export const FS = `
precision mediump float;
uniform float uMat; uniform float uLayer; uniform float uEye; uniform float uFocus; uniform float uAlpha; uniform vec3 uTone; uniform vec4 uDepth; uniform vec3 uBlock; uniform vec2 uRete;
varying vec3 vN; varying vec3 vP; varying vec3 vObj; varying vec4 vExt;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
vec2 vor(vec2 p) { vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec2 o = vec2(h2(i + g), h2(i + g + 17.0));
    float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return vec2(d1, d2); }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 tissue(vec3 N) {
  // Colour by layer on the slab faces. Coordinates on the face plane (mm).
  vec3 an = abs(N); vec2 q = an.x > 0.5 ? vObj.zy : an.z > 0.5 ? vObj.xy : vObj.xz;
  float y = vObj.y;
  if (an.y > 0.5 && N.y > 0.0 && uLayer < 0.5) {                     // skin surface: tone, fine furrows, slight sheen
    vec2 w = vObj.xz + 0.12 * vec2(n2(vObj.xz * 3.0), n2(vObj.xz * 3.0 + 7.0));  // fine furrows in an irregular net
    float fur = smoothstep(0.03, 0.0, abs(fract(dot(w, vec2(2.1, 1.3))) - 0.5) * 0.25) + smoothstep(0.025, 0.0, abs(fract(dot(w, vec2(-1.2, 2.4))) - 0.5) * 0.25);
    return lin(uTone) * (0.88 + 0.16 * n2(vObj.xz * 40.0) + 0.06 * n2(vObj.xz * 200.0)) * (1.0 - 0.1 * clamp(fur, 0.0, 1.0));
  }
  if (uLayer < 0.5) {                                               // epidermis: corneum on top, pigmented base, rete ridges
    float dej = -uDepth.x + uRete.x * (0.5 + 0.5 * sin(q.x * 6.2832 / uRete.y) * sin(q.x * 3.1 / uRete.y + 1.3));
    if (y < dej) return lin(vec3(0.86, 0.6, 0.58)) * (0.9 + 0.1 * n2(q * 90.0));      // papilla showing between ridges
    float sc = smoothstep(-uBlock.y - 0.004, -uBlock.y + 0.004, y);              // stratum corneum band
    float basal = smoothstep(dej + 0.018, dej, y);
    vec3 cell = lin(mix(vec3(0.93, 0.8, 0.72), uTone, 0.35)) * (0.85 + 0.25 * n2(q * 160.0));
    vec3 c = mix(cell, lin(uTone) * 0.75, basal * 0.85);
    return mix(c, lin(vec3(0.95, 0.88, 0.78)) * (0.9 + 0.15 * n2(vec2(q.x * 30.0, y * 900.0))), sc);
  }
  if (uLayer < 1.5) {                                               // papillary dermis: loose, pale pink
    float f = n2(q * vec2(60.0, 120.0)) * 0.6 + n2(q * 200.0) * 0.4;
    return lin(vec3(0.93, 0.70, 0.68)) * (0.85 + 0.2 * f);
  }
  if (uLayer < 2.5) {                                               // reticular dermis: dense wavy collagen bundles
    float w = sin(q.y * 70.0 + 3.0 * n2(q * vec2(6.0, 20.0)) + q.x * 4.0);
    float f = smoothstep(-0.2, 0.9, w) * 0.5 + n2(q * vec2(25.0, 90.0)) * 0.5;
    return lin(vec3(0.92, 0.74, 0.70)) * (0.72 + 0.32 * f);
  }
  vec2 v = vor(q * 9.0), vb = vor(q * 1.3 + 3.0);                  // fat: cells (~0.1 mm) in lobules (~1 mm) with pink septa
  float edge = smoothstep(0.0, 0.07, v.y - v.x), big = smoothstep(0.0, 0.06, vb.y - vb.x);
  vec3 fat = lin(vec3(0.98, 0.84, 0.45)) * (0.82 + 0.25 * (1.0 - v.x));
  return mix(lin(vec3(0.85, 0.5, 0.45)), fat, edge * big);
}
void main() {
  if (uMat > 0.5 && vObj.y < 0.0 && (abs(vObj.x) > uBlock.x || abs(vObj.z) > uBlock.x || vObj.y < uBlock.z)) discard; // cut at the block's sides
  vec3 N = normalize(vN); bool back = !gl_FrontFacing; if (back) N = -N;
  vec3 V = normalize(vec3(0.0, 0.0, uEye) - vP);
  vec3 L1 = normalize(vec3(-0.45, 0.8, 0.55)), L2 = normalize(vec3(0.8, 0.1, 0.5)), L3 = normalize(vec3(0.2, 0.5, -0.9));
  vec3 base; float wet = 0.25, wrap = 0.3, shin = 60.0;
  float m = uMat;
  if (m < 0.5) { base = tissue(normalize(vN)); wet = uLayer > 2.5 ? 0.5 : 0.2; }
  else if (m < 1.5) { base = lin(vec3(0.16, 0.10, 0.07)); wet = 0.0; }
  else if (m < 2.5) { base = lin(vec3(0.93, 0.82, 0.74)) * (0.9 + 0.1 * n2(vec2(vExt.x * 60.0, vObj.y * 40.0))); wet = 0.35; }
  else if (m < 3.5) { base = mix(lin(vec3(0.55, 0.36, 0.26)), lin(vec3(0.9, 0.75, 0.66)), smoothstep(0.2, 0.9, vExt.x)); wet = 0.35; }
  else if (m < 4.5) { base = lin(vec3(0.86, 0.48, 0.5)); wet = 0.4; }
  else if (m < 5.5) { base = lin(vec3(0.98, 0.9, 0.62)) * (0.85 + 0.2 * n2(vObj.xz * 120.0)); wet = 0.55; wrap = 0.5; }
  else if (m < 6.5) { base = lin(vec3(0.72, 0.30, 0.30)) * (0.85 + 0.2 * sin(vExt.x * 90.0)); wet = 0.3; }
  else if (m < 7.5) { base = lin(vec3(0.9, 0.66, 0.62)); wet = 0.45; }
  else if (m < 8.5) { base = lin(vec3(0.78, 0.08, 0.07)); wet = 0.6; }
  else if (m < 9.5) { base = lin(vec3(0.20, 0.20, 0.55)); wet = 0.6; }
  else { base = lin(uTone) * 0.45; wet = 0.0; }
  if (back) base *= 0.55;                                          // inside of a cut tube reads as a cut
  float d1 = max((dot(N, L1) + wrap) / (1.0 + wrap), 0.0), d2 = max(dot(N, L2), 0.0) * 0.35;
  float ndv = max(dot(N, V), 0.0), fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
  vec3 c = base * (0.16 + d1 * 1.15 + d2);
  if (m > 0.5 && m < 1.5) {                                        // hair: Kajiya-Kay highlights along the fibre
    vec3 T = normalize(vExt.yzw); vec3 H = normalize(L1 + V);
    float th = dot(T, H), s1 = pow(sqrt(max(0.0, 1.0 - th * th)), 80.0), s2 = pow(sqrt(max(0.0, 1.0 - (th + 0.15) * (th + 0.15))), 20.0);
    float lit = 0.25 + 0.9 * max(dot(N, L1), 0.0);
    c = base * lit + (lin(vec3(0.55, 0.42, 0.32)) * s1 * 0.3 + lin(vec3(0.45, 0.3, 0.2)) * s2 * 0.25) * lit; // warm, not white: hair is pigmented
  } else {
    float spec = pow(max(dot(N, normalize(L1 + V)), 0.0), shin) * 1.2 + pow(max(dot(N, normalize(L2 + V)), 0.0), 30.0) * 0.3;
    c += vec3(spec * wet * (0.5 + 3.0 * fres));
    if (m > 1.5) c += lin(vec3(0.6, 0.15, 0.1)) * pow(1.0 - ndv, 2.5) * 0.25;  // soft tissue: light through the edges
  }
  if (m < 0.5 || m > 1.5) c += vec3(0.9, 0.85, 0.8) * pow(max(dot(N, L3), 0.0), 2.0) * pow(1.0 - ndv, 3.0) * 0.35; // rim light: not on thin hair, where it greys it
  // A selected part (epidermis 0, dermis 1, fat 2, follicle with its gland and muscle 3) stays in colour; the rest dims.
  float part = m < 0.5 ? (uLayer < 0.5 ? 0.0 : uLayer < 2.5 ? 1.0 : 2.0) : m < 6.5 ? 3.0 : -2.0;
  if (uFocus > -0.5 && abs(part - uFocus) > 0.1) { float g = dot(c, vec3(0.3, 0.5, 0.2)); c = mix(vec3(g), c, 0.25) * 0.3; }
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);       // filmic tone curve (ACES fit)
  gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)) * uAlpha, uAlpha);
}`;

// ---------------------------------------------------------------- camera maths (shared with the worker)
export function persp(fovY, aspect, near, far) { const f = 1 / Math.tan(fovY / 2), nf = 1 / (near - far); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]); }
/** Turn by yaw (about the vertical) then tilt (towards the viewer); column-major 3×3. */
export function rot(yaw, tilt) { const c = Math.cos(yaw), s = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
  return new Float32Array([c, s * st, -s * ct, 0, ct, st, s, -c * st, c * ct]); }
/** 3×3 (column-major) times vector. */
export function mul3(m, v) { return [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]]; }
/** Screen position (0..1, y down) of an object point, and whether its face is turned to the viewer. */
export function project(p, R, proj, eye, n = null, lift = 0) {
  const w = mul3(R, [p[0], p[1] + lift, p[2]]), z = w[2] - eye;           // camera at (0,0,eye) looking down -z
  const x = proj[0] * w[0] / -z, y = proj[5] * w[1] / -z;
  const facing = !n || (() => { const wn = mul3(R, n), toEye = [-w[0], -w[1], eye - w[2]]; return dot(wn, toEye) > 0; })();
  return { x: 0.5 + x / 2, y: 0.5 - y / 2, facing };
}

/** Label layout [J]: labels in a left and a right column, spread so they never overlap, each with a leader line. */
export function layoutLabels(pts, { w = 360, h = 360, gap = 17, pad = 10 } = {}) {
  const side = { left: [], right: [] };
  for (const p of pts) if (p.facing && p.x > -0.1 && p.x < 1.1 && p.y > 0 && p.y < 1) (p.x < 0.5 ? side.left : side.right).push({ ...p, ty: p.y * h });
  for (const k of ['left', 'right']) { const col = side[k].sort((a, b) => a.ty - b.ty);
    for (let it = 0; it < 30; it++) { let moved = false;
      for (let i = 1; i < col.length; i++) { const d = col[i].ty - col[i - 1].ty; if (d < gap) { const s = (gap - d) / 2; col[i].ty += s; col[i - 1].ty -= s; moved = true; } }
      for (const c of col) c.ty = Math.max(pad, Math.min(h - pad, c.ty)); if (!moved) break; }
    for (const c of col) { c.tx = k === 'left' ? 4 : w - 4; c.side = k; } }
  return [...side.left, ...side.right];
}

/** CSS size of the drawing [J]: the card width, at most 400 px. */
export function tissueSize(viewW = globalThis.innerWidth || 390) { return Math.max(260, Math.min(400, Math.round(viewW - 48))); }

/** A flat side view in SVG, for phones that can't draw 3D in a worker (no OffscreenCanvas or WebGL). */
export function flatSVG(kind = 'scalp', w = 320) {
  const spec = SPEC[kind], L = layers(spec), depth = -L.bottom, top = 0.25 * depth, H = Math.round(w * (depth + top) / spec.block);
  const sx = x => ((x + spec.block / 2) / spec.block) * w, sy = y => ((top - y) / (depth + top)) * H;
  const band = (k, fill) => `<rect x="0" y="${sy(L[k][0]).toFixed(1)}" width="${w}" height="${(sy(L[k][1]) - sy(L[k][0])).toFixed(1)}" fill="${fill}"/>`;
  const a = spec.angleDeg * Math.PI / 180, len = spec.bulbDepth / Math.sin(a), hs = [];
  const run = len * Math.cos(a), x0s = [0, 1, 2, 3].map(i => -spec.block / 2 + run + 0.15 + (spec.block - run - 0.3) * i / 3);
  for (const x0 of x0s) { const x1 = x0 - run, y1 = -spec.bulbDepth;
    hs.push(`<line x1="${sx(x0)}" y1="${sy(0)}" x2="${sx(x1)}" y2="${sy(y1)}" stroke="#efd9c9" stroke-width="${Math.max(2, spec.shaftR * spec.sheathK * 2 * w / spec.block)}" stroke-linecap="round"/>`
      + `<line x1="${sx(x0)}" y1="${sy(0)}" x2="${sx(x1)}" y2="${sy(y1)}" stroke="#2a1a10" stroke-width="${Math.max(1, spec.shaftR * 2 * w / spec.block)}"/>`
      + `<line x1="${sx(x0)}" y1="${sy(0)}" x2="${sx(x0 + spec.hairAbove * 0.5)}" y2="${sy(spec.hairAbove * 0.8)}" stroke="#2a1a10" stroke-width="${Math.max(1, spec.shaftR * 2 * w / spec.block)}"/>`
      + `<circle cx="${sx(x1)}" cy="${sy(y1)}" r="${Math.max(3, spec.shaftR * spec.sheathK * 1.7 * w / spec.block)}" fill="#8a5a40"/>`
      + `<ellipse cx="${sx(x0 - len * Math.cos(a) * spec.sebaceous.at) + 6}" cy="${sy(-len * Math.sin(a) * spec.sebaceous.at) + 5}" rx="${Math.max(4, spec.sebaceous.size * w / spec.block)}" ry="${Math.max(3, spec.sebaceous.size * 0.7 * w / spec.block)}" fill="#f6e3a0"/>`); }
  return `<svg class="t3-flat" viewBox="0 0 ${w} ${H}" width="${w}" height="${H}" role="img" aria-label="Side view of ${spec.name.toLowerCase()} skin layers with hair follicles">${band('epidermis', '#d9a88a')}${band('papillary', '#eeb7b1')}${band('reticular', '#e6bdb3')}${band('fat', '#f6d77a')}${hs.join('')}</svg>`;
}

/** Parts the person can select (QK brief 18 Dec 2026, "Explore layers"): id → [name, one line, label ids it keeps]. */
export const PARTS = Object.freeze({
  epidermis: ['Epidermis', 'The thin outer layer. Its surface, the stratum corneum, is a few layers of flat dead cells.', ['epidermis']],
  dermis: ['Dermis', 'The thick middle layer of collagen and elastic fibres, with blood vessels, glands and the hair follicles.', ['dermis', 'sweat', 'artery']],
  fat: ['Subcutaneous tissue', 'Fat in lobules under the dermis. On the scalp the growing hair bulbs sit here.', ['fat', 'bulb']],
  follicle: ['Hair follicle', 'The sheath a hair grows from, set at a slant, with its oil gland and the small muscle that lifts the hair.', ['shaft', 'follicle', 'bulb', 'sebaceous', 'arrector']],
});
/** Part number used by the shader for a part id (−1 = nothing selected). */
export const PART_ID = Object.freeze({ epidermis: 0, dermis: 1, fat: 2, follicle: 3 });
export const ANATOMY_BADGE = 'Anatomy example';

/**
 * Mounts "Explore layers" in `el`: a closed row first (one tap away, QK brief 18 Dec 2026), and the 3D block once tapped.
 * Returns { open(), ready: Promise<boolean> (after open), stats(), stop(), mode(m), tone(t), select(part) }.
 * - kind 'scalp' (Hair page) or 'face' (Skin page).
 * - The "Anatomy example" badge stays on the drawing whatever is turned, opened or selected; it is never drawn over or
 *   under a photo of the person.
 * - Parts: tap Epidermis, Dermis, Subcutaneous tissue or Hair follicle to pick it out (the rest dims).
 * - Views: 'block', 'apart' (layers pulled apart), 'cycle' (hair growth cycle, scalp only).
 * - Drawing runs in js/skin3d-worker.js and only when something changes, so a still block costs nothing. It pauses off
 *   screen or while the app is hidden, turns with arrow keys as well as a finger, and falls back to flatSVG when 3D
 *   can't run or the WebGL context is lost.
 */
export function mountTissue3D(el, { kind = 'scalp', reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches, size = tissueSize(), open = false } = {}) {
  const none = { open() {}, ready: Promise.resolve(false), stats: () => null, stop() {}, mode() {}, tone() {}, select() {} };
  if (!el) return none;
  const spec = SPEC[kind];
  let api = null, stopped = false, readyOk; const ready = new Promise(r => { readyOk = r; });
  el.innerHTML = `<button type="button" class="t3-open row" aria-expanded="false" style="width:100%;justify-content:space-between;background:none;border:0;color:inherit;padding:0;text-align:left;cursor:pointer;min-height:44px">
      <span><b>Explore layers</b><br><span class="muted small">${ANATOMY_BADGE} · ${spec.name.toLowerCase()} in 3D</span></span><span aria-hidden="true">›</span></button>`;
  el.hidden = false;
  const doOpen = () => { if (api || stopped) return; api = build(); api.ready.then(readyOk); };
  el.querySelector('.t3-open').addEventListener('click', doOpen);
  if (open) doOpen();
  const call = k => (...a) => api?.[k]?.(...a);
  return { open: doOpen, ready, stats: () => api?.stats() ?? null, mode: call('mode'), tone: call('tone'), select: call('select'), labels: call('labels'), camera: call('camera'),
    stop() { stopped = true; api?.stop(); el.hidden = true; el.innerHTML = ''; } };

  function build() {
  const H = Math.round(size * 1.05);
  const modes = [['block', 'Together'], ['apart', 'Layers apart'], ...(spec.hairCycle ? [['cycle', 'Hair cycle']] : [])];
  const legendIds = ['epidermis', 'dermis', 'fat', 'shaft', 'follicle', 'bulb', 'sebaceous', 'arrector', 'sweat', 'artery'];
  el.innerHTML = `<div class="card-head"><b>Explore layers</b><span class="muted small">drag or use arrow keys to turn</span></div>
    <div class="t3-stage" style="position:relative;width:${size}px;max-width:100%;height:${H}px;margin:0 auto">
      <canvas class="t3-3d" tabindex="0" style="width:${size}px;height:${H}px;display:block;touch-action:pan-y;border-radius:12px" role="img" aria-label="Anatomy example: 3D cut-away block of ${spec.name.toLowerCase()} skin showing its layers, hair follicles, oil and sweat glands and blood vessels. Drag or use the arrow keys to turn it."></canvas>
      <svg class="t3-labels" width="${size}" height="${H}" style="position:absolute;inset:0;pointer-events:none;overflow:visible" aria-hidden="true"></svg>
      <span class="t3-badge" style="position:absolute;left:8px;top:8px;padding:3px 9px;border-radius:999px;background:rgba(0,0,0,.6);color:#fff;font:600 .72rem var(--f-body,system-ui);pointer-events:none">${ANATOMY_BADGE}</span>
    </div>
    <p class="t3-phase small" aria-live="polite" style="margin:0;min-height:2.6em;line-height:1.3"></p>
    <div class="t3-cycle" hidden style="display:flex;gap:8px;align-items:center;margin-top:6px"><button type="button" class="ghost t3-play">Pause</button><input type="range" class="t3-scrub" min="0" max="1000" value="0" aria-label="Move through the hair growth cycle" style="flex:1"></div>
    <ul class="t3-parts" style="list-style:none;margin:0;padding:0">${Object.entries(PARTS).map(([k, [name, line]]) => `<li style="border-bottom:1px solid var(--line,rgba(255,255,255,.12))"><button type="button" class="t3-part row" data-t3part="${k}" aria-pressed="false" style="width:100%;justify-content:space-between;background:none;border:0;color:inherit;padding:10px 2px;min-height:44px;cursor:pointer;text-align:left"><span>${name}</span><span aria-hidden="true">›</span></button><p class="small t3-partline" data-t3line="${k}" hidden style="margin:0 2px 10px">${line}</p></li>`).join('')}</ul>
    <div class="row t3-modes" role="group" aria-label="View" style="gap:6px;flex-wrap:wrap">${modes.map(([k, t], i) => `<button type="button" class="chip t3-mode${i ? '' : ' on'}" data-t3mode="${k}" aria-pressed="${i ? 'false' : 'true'}">${t}</button>`).join('')}</div>
    <div class="row" role="group" aria-label="Skin tone" style="gap:6px;flex-wrap:wrap"><span class="muted small">Skin tone</span>${Object.keys(TONES).map(t => `<button type="button" class="chip t3-tone${t === 'medium' ? ' on' : ''}" data-t3tone="${t}" aria-pressed="${t === 'medium'}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    <details class="t3-legend"><summary>Every labelled part</summary><ul class="sk-list">${legendIds.map(id => `<li class="small" data-t3legend="${id}">${LABELS[id][1]}</li>`).join('')}</ul></details>
    <p class="t3-label muted small" style="margin:0">${TISSUE_LABEL}</p><p class="t3-credit muted small" style="margin:0">${TISSUE_CREDIT}</p>`;
  const canvas = el.querySelector('.t3-3d'), svg = el.querySelector('.t3-labels'), phaseEl = el.querySelector('.t3-phase');
  const cyc = el.querySelector('.t3-cycle'), scrub = el.querySelector('.t3-scrub'), play = el.querySelector('.t3-play');
  const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
  let worker = null, stats = null, readyOk, flat = false, showLabels = true, scrubbing = false, playing = !reducedMotion, focus = null, lastPts = null;
  const ready = new Promise(r => { readyOk = r; });
  const send = m => worker?.postMessage(m);
  const toFlat = () => { if (stopped || flat) return; flat = true; worker?.terminate(); worker = null;
    el.querySelector('.t3-stage').innerHTML = `${flatSVG(kind, Math.min(size, 340))}<span class="t3-badge" style="position:absolute;left:8px;top:8px;padding:3px 9px;border-radius:999px;background:rgba(0,0,0,.6);color:#fff;font:600 .72rem var(--f-body,system-ui)">${ANATOMY_BADGE}</span>`;
    el.querySelector('.t3-stage').style.height = 'auto'; el.querySelectorAll('.t3-modes,.t3-cycle').forEach(x => { x.hidden = true; }); readyOk(false); };
  const drawLabels = pts => {
    lastPts = pts || lastPts;
    if (!showLabels || !lastPts) { svg.innerHTML = ''; return; }
    const keep = focus ? new Set(PARTS[focus][2]) : null;
    const lay = layoutLabels(lastPts.map((p, i) => ({ ...p, id: legendIds[i] })).filter(p => !keep || keep.has(p.id)), { w: size, h: H });
    svg.innerHTML = lay.map(l => { const ax = l.x * size, ay = l.y * H, tx = l.tx, end = l.side === 'left' ? tx + 64 : tx - 64;
      return `<g data-t3label="${l.id}"><line x1="${end}" y1="${l.ty}" x2="${ax}" y2="${ay}" stroke="rgba(255,255,255,.75)" stroke-width="1"/><circle cx="${ax}" cy="${ay}" r="2.2" fill="#fff"/>`
        + `<text x="${tx}" y="${l.ty + 4}" text-anchor="${l.side === 'left' ? 'start' : 'end'}" font-size="11" font-weight="600" fill="#fff" stroke="rgba(0,0,0,.65)" stroke-width="3" paint-order="stroke">${LABELS[l.id][0]}</text></g>`; }).join('');
  };
  const offscreen = typeof canvas.transferControlToOffscreen === 'function' && typeof Worker === 'function';
  if (!offscreen) toFlat();
  else try {
    worker = new Worker(new URL('./skin3d-worker.js', import.meta.url), { type: 'module' });
    canvas.width = Math.round(size * dpr); canvas.height = Math.round(H * dpr);
    const oc = canvas.transferControlToOffscreen();
    worker.onmessage = ({ data: m }) => {
      if (m.type === 'ready') { if (m.ok) readyOk(true); else { if (m.err) console.warn('skin 3D:', m.err); toFlat(); } }
      else if (m.type === 'flat') { stats = m.stats; console.info('skin 3D: flat drawing instead', m.why || Math.round(m.stats?.load)); toFlat(); }
      else if (m.type === 'frame') { stats = m.stats; drawLabels(m.labels);
        if (m.caption != null && phaseEl.textContent !== m.caption) phaseEl.textContent = m.caption;
        if (m.scrub != null && !scrubbing) scrub.value = String(m.scrub); }
    };
    worker.onerror = e => { console.warn('skin 3D worker:', e?.message || 'error', e?.filename?.split('/').pop(), e?.lineno, e?.colno); toFlat(); };
    worker.postMessage({ type: 'init', canvas: oc, kind, w: size, h: H, dpr, reducedMotion }, [oc]);
  } catch { toFlat(); }

  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; send({ type: 'turn', dx: e.clientX - drag.x, dy: e.clientY - drag.y }); drag = { x: e.clientX, y: e.clientY }; });
  const up = () => { drag = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key]; if (!k) return; e.preventDefault(); send({ type: 'turn', dx: k[0], dy: k[1] }); });
  const setMode = k => { el.querySelectorAll('.t3-mode').forEach(b => { const on = b.dataset.t3mode === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    cyc.hidden = k !== 'cycle'; if (k !== 'cycle') phaseEl.textContent = k === 'apart' ? 'Layers pulled apart: epidermis on top, then dermis, then fat.' : '';
    send({ type: 'mode', mode: k, playing }); };
  const setTone = t => { el.querySelectorAll('.t3-tone').forEach(b => { const on = b.dataset.t3tone === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); send({ type: 'tone', tone: TONES[t] }); };
  const select = k => { focus = k && k !== focus ? k : null;
    el.querySelectorAll('.t3-part').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t3part === focus)));
    el.querySelectorAll('.t3-partline').forEach(p => { p.hidden = p.dataset.t3line !== focus; });
    send({ type: 'focus', part: focus ? PART_ID[focus] : -1 }); drawLabels(null); };
  el.addEventListener('click', e => { const m = e.target.closest('[data-t3mode]'); if (m) setMode(m.dataset.t3mode); const t = e.target.closest('[data-t3tone]'); if (t) setTone(t.dataset.t3tone);
    const p = e.target.closest('[data-t3part]'); if (p) select(p.dataset.t3part); });
  play.textContent = playing ? 'Pause' : 'Play';
  play.onclick = () => { playing = !playing; play.textContent = playing ? 'Pause' : 'Play'; send({ type: 'play', on: playing }); };
  scrub.oninput = () => { scrubbing = true; send({ type: 'scrub', f: Number(scrub.value) / 1000 }); clearTimeout(scrub._t); scrub._t = setTimeout(() => { scrubbing = false; }, 300); };
  // Pause while off screen (another page is open) or while the app is hidden.
  let seen = true; const vis = () => send({ type: 'pause', on: !!document.hidden || !seen });
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => { seen = es.some(x => x.isIntersecting); vis(); }) : null; io?.observe(canvas);
  document.addEventListener('visibilitychange', vis);
  return {
    ready, stats: () => stats, mode: setMode, tone: setTone, select,
    labels(on) { showLabels = !!on; drawLabels(null); },
    /** Camera guard (see camPace in js/heart3d.js), for any future use during a camera measurement. */
    camera(ratio) { send({ type: 'cam', ratio }); },
    stop() { io?.disconnect(); document.removeEventListener('visibilitychange', vis); send({ type: 'stop' }); worker?.terminate(); },
  };
  }
}
