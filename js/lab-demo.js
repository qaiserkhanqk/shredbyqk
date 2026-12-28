// A synthetic athlete for the 3D Lab demo and tests: known 3D angles, "filmed" by two virtual cameras.
// Squats (knee bend 0→100° every 2.5 s); options add knees moving in (valgus) or shoulders twisting over the hips.
export const LM = { nose: 0, lEar: 7, rEar: 8, lSh: 11, rSh: 12, lEl: 13, rEl: 14, lWr: 15, rWr: 16, lHip: 23, rHip: 24, lKn: 25, rKn: 26, lAn: 27, rAn: 28, lFt: 31, rFt: 32 };
const R = d => (d * Math.PI) / 180;

/** World pose (metres; X = athlete's left, Y up, Z forward) at time t, and the true knee bend. */
// still: seconds of standing still at the start, arms slightly out (the 3D Lab's calibration pose), then squats.
// toeOut: each foot turned out this many degrees (people rarely stand with feet exactly parallel).
export function pose(t, { valgus = 0, twist = 0, still = 0, toeOut = 0 } = {}) {
  const calm = t < still; t = Math.max(0, t - still);
  const L = LM, k = calm ? 0 : 50 + 50 * Math.sin(2 * Math.PI * t / 2.5 - Math.PI / 2);
  const s = R(0.45 * k), th = R(0.45 * k - k), lean = R(0.4 * k), P = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
  const leg = (side, an, kn, hp, ft) => {
    const x0 = 0.15 * side, a = { x: x0, y: 0.08, z: 0 };
    const knee = { x: x0 - side * valgus * Math.sin(R(k)) * 0.06, y: a.y + 0.43 * Math.cos(s), z: a.z + 0.43 * Math.sin(s) };
    const hip = { x: 0.11 * side, y: knee.y + 0.43 * Math.cos(th), z: knee.z + 0.43 * Math.sin(th) };
    const to = R(toeOut) * side; // left foot turns towards +X
    P[an] = a; P[kn] = knee; P[hp] = hip; P[ft] = { x: x0 + 0.15 * Math.sin(to), y: 0.02, z: 0.15 * Math.cos(to) }; P[ft - 2] = { x: x0 - 0.05 * Math.sin(to), y: 0.03, z: -0.05 * Math.cos(to) };
  };
  leg(1, L.lAn, L.lKn, L.lHip, L.lFt); leg(-1, L.rAn, L.rKn, L.rHip, L.rFt);
  const hip = { x: 0, y: (P[L.lHip].y + P[L.rHip].y) / 2, z: (P[L.lHip].z + P[L.rHip].z) / 2 };
  const sh = { x: 0, y: hip.y + 0.5 * Math.cos(lean), z: hip.z + 0.5 * Math.sin(lean) };
  const rot = calm ? 0 : R(twist * Math.sin(2 * Math.PI * t / 2.5));
  P[L.lSh] = { x: sh.x + 0.2 * Math.cos(rot), y: sh.y, z: sh.z + 0.2 * Math.sin(rot) };
  P[L.rSh] = { x: sh.x - 0.2 * Math.cos(rot), y: sh.y, z: sh.z - 0.2 * Math.sin(rot) };
  for (const [s1, e, w, sd] of [[L.lSh, L.lEl, L.lWr, 1], [L.rSh, L.rEl, L.rWr, -1]]) {
    if (calm) { const ab = R(25); P[e] = { x: P[s1].x + sd * 0.3 * Math.sin(ab), y: P[s1].y - 0.3 * Math.cos(ab), z: P[s1].z }; P[w] = { x: P[e].x + sd * 0.25 * Math.sin(ab), y: P[e].y - 0.25 * Math.cos(ab), z: P[e].z }; continue; }
    P[e] = { ...P[s1], y: P[s1].y - 0.3, z: P[s1].z + 0.05 }; P[w] = { ...P[e], y: P[e].y - 0.05, z: P[e].z + 0.25 };
  }
  const head = { x: 0, y: sh.y + 0.22, z: sh.z + 0.05 };
  P[L.nose] = { ...head, z: head.z + 0.1 }; P[L.lEar] = { ...head, x: 0.07 }; P[L.rEar] = { ...head, x: -0.07 };
  return { P, k };
}

/**
 * Project to a camera. kind: 'side' / 'sideR' (on the athlete's right, sees Z, Y), 'sideL' (on the left, mirrored),
 * 'front' (sees X, Y), 'back' (mirrored). t0: this camera started t0 seconds late.
 * occlude: a side camera can't see the far-side limbs well, so they get extra noise and low visibility.
 */
export function film(kind, { t0 = 0, dur = 6, fps = 30, W, H, ppm, cx = 0.5, cy = 0.55, jitter = 1.5, opts, seed = 7, occlude = false } = {}) {
  let sd = seed; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647 - 0.5);
  const far = i => (kind === 'sideL' ? i >= 12 && i % 2 === 0 : (kind === 'side' || kind === 'sideR') ? i >= 11 && i % 2 === 1 : false);
  const frames = [];
  for (let t = 0; t < dur; t += 1 / fps) {
    const { P } = pose(t, opts);
    frames.push({ t: t - t0, lm: P.map((p, i) => {
      const u = kind === 'sideL' ? -p.z : kind === 'back' ? -p.x : /^side/.test(kind) ? p.z : p.x;
      const hidden = occlude && far(i), j = hidden ? 45 : jitter;
      return { x: cx + (u * ppm + rnd() * j) / W, y: cy - (p.y * ppm + rnd() * j) / H + 0.3, v: hidden ? 0.35 : 0.99 };
    }) });
  }
  return frames;
}

/** Four cameras round the demo athlete, each started at a different moment, far-side limbs partly hidden. */
export const demoVideos4 = (opts = { valgus: 1, twist: 15 }) => [
  { pos: 'sideR', frames: film('sideR', { W: 1920, H: 1080, ppm: 420, opts, occlude: true, seed: 3 }), w: 1920, h: 1080 },
  { pos: 'front', frames: film('front', { W: 1080, H: 1920, ppm: 600, t0: 0.5, opts, seed: 5 }), w: 1080, h: 1920 },
  { pos: 'sideL', frames: film('sideL', { W: 1920, H: 1080, ppm: 380, t0: 1.2, opts, occlude: true, seed: 11 }), w: 1920, h: 1080 },
  { pos: 'back', frames: film('back', { W: 1080, H: 1920, ppm: 560, t0: 0.8, opts, seed: 13 }), w: 1080, h: 1920 },
];

/** Two "videos" of the demo athlete (front camera started 0.5 s late), ready for the Lab. */
export const demoVideos = (opts = { valgus: 1, twist: 15 }) => ({
  side: { frames: film('side', { W: 1920, H: 1080, ppm: 420, opts }), w: 1920, h: 1080 },
  front: { frames: film('front', { W: 1080, H: 1920, ppm: 600, t0: 0.5, opts }), w: 1080, h: 1920 },
});

/**
 * A real (pinhole) camera anywhere round the athlete, for testing the Lab's calibration honestly: perspective, any
 * angle, tilt and roll. az: where the camera stands, degrees about the vertical (0 = in front, -90 = the athlete's
 * right side, 180 = behind). pitch: tilted down (degrees); roll: turned clockwise as seen from behind the camera.
 * dist: metres from the athlete; camH: lens height. Focal length: 0.75 × the long side (an iPhone main camera).
 * Returns frames like film(), plus tilt: what the phone's gravity sensor would report ({ tiltDeg, rollDeg }).
 */
export function filmCam({ az = -90, pitch = 0, roll = 0, dist = 4, camH = 1.0, W = 1080, H = 1920, t0 = 0, dur = 8, fps = 30, jitter = 1.5, opts, seed = 7, occlude = false, kind = 'sideR' } = {}) {
  let sd = seed; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647 - 0.5);
  const cam = camera({ az, pitch, roll, dist, camH, W, H });
  const far = i => (kind === 'sideL' ? i >= 12 && i % 2 === 0 : /^side/.test(kind) ? i >= 11 && i % 2 === 1 : false);
  const frames = [];
  for (let t = 0; t < dur; t += 1 / fps) {
    const { P } = pose(t, opts);
    frames.push({ t: t - t0, lm: P.map((p, i) => {
      const q = cam.project(p), hidden = occlude && far(i), j = hidden ? 45 : jitter;
      return { x: (q.u + rnd() * j) / W, y: (q.v + rnd() * j) / H, v: hidden ? 0.35 : 0.99 };
    }) });
  }
  return { frames, w: W, h: H, tilt: { tiltDeg: -pitch, rollDeg: roll }, cam };
}

/** The pinhole camera behind filmCam: project({x,y,z}) → { u, v } pixels (v down), and ray(u, v) → { o, d }. */
export function camera({ az = -90, pitch = 0, roll = 0, dist = 4, camH = 1.0, W = 1080, H = 1920 } = {}) {
  const a = R(az), C = { x: dist * Math.sin(a), y: camH, z: dist * Math.cos(a) };
  const f0 = { x: -Math.sin(a), y: 0, z: -Math.cos(a) }, r0 = { x: -f0.z, y: 0, z: f0.x }; // r0 = f0 × up
  const th = R(pitch), ph = R(roll);
  const f = { x: Math.cos(th) * f0.x, y: -Math.sin(th), z: Math.cos(th) * f0.z }, u1 = { x: Math.sin(th) * f0.x, y: Math.cos(th), z: Math.sin(th) * f0.z };
  const up = { x: Math.cos(ph) * u1.x + Math.sin(ph) * r0.x, y: Math.cos(ph) * u1.y + Math.sin(ph) * r0.y, z: Math.cos(ph) * u1.z + Math.sin(ph) * r0.z };
  const rt = { x: Math.cos(ph) * r0.x - Math.sin(ph) * u1.x, y: Math.cos(ph) * r0.y - Math.sin(ph) * u1.y, z: Math.cos(ph) * r0.z - Math.sin(ph) * u1.z };
  const dot = (p, q) => p.x * q.x + p.y * q.y + p.z * q.z, F = 0.75 * Math.max(W, H);
  return {
    C, W, H, F,
    project: p => { const d = { x: p.x - C.x, y: p.y - C.y, z: p.z - C.z }, z = dot(d, f); return { u: W / 2 + F * dot(d, rt) / z, v: H / 2 - F * dot(d, up) / z }; },
    ray: (u, v) => { const x = (u - W / 2) / F, y = (H / 2 - v) / F; return { o: C, d: { x: f.x + x * rt.x + y * up.x, y: f.y + x * rt.y + y * up.y, z: f.z + x * rt.z + y * up.z } }; },
  };
}

/**
 * The printed calibration board (8 × 6 squares of 3 cm), upright, centred at c, its face turned to yawDeg (the
 * direction it faces, same convention as camera az). Returns { corners(cam) → 35 inner corners in pixels (detectBoard
 * order), render(cam) → greyscale image (Uint8Array) with the board on a plain background }.
 */
export function board({ c = { x: 0, y: 1.2, z: 0 }, yawDeg = -135, square = 0.03 } = {}) {
  const a = R(yawDeg), n = { x: Math.sin(a), y: 0, z: Math.cos(a) }, xb = { x: Math.cos(a), y: 0, z: -Math.sin(a) }; // x along the board, as seen from its front
  const at = (bx, by) => ({ x: c.x + xb.x * bx, y: c.y + by, z: c.z + xb.z * bx });
  return {
    corners: cam => { const out = []; for (let r = 0; r < 5; r++) for (let k = 0; k < 7; k++) out.push(cam.project(at((k - 3) * square, (2 - r) * square))); return out.map(p => ({ x: p.u, y: p.v })); },
    render: (cam, { noise = 3, seed = 9 } = {}) => {
      let sd = seed; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647 - 0.5);
      const { W, H } = cam, img = new Uint8Array(W * H);
      const shade = (u, v) => {
        const { o, d } = cam.ray(u, v), den = d.x * n.x + d.y * n.y + d.z * n.z; if (Math.abs(den) < 1e-9) return 110;
        const tt = ((c.x - o.x) * n.x + (c.y - o.y) * n.y + (c.z - o.z) * n.z) / den; if (tt <= 0) return 110;
        const p = { x: o.x + d.x * tt - c.x, y: o.y + d.y * tt - c.y, z: o.z + d.z * tt - c.z };
        const bx = p.x * xb.x + p.z * xb.z, by = p.y, i = Math.floor(bx / square + 4), j = Math.floor(-by / square + 3);
        if (i < -1 || i > 8 || j < -1 || j > 6) return 110;             // background
        if (i < 0 || i > 7 || j < 0 || j > 5) return 235;               // white paper margin
        return (i + j) % 2 ? 235 : 25;
      };
      for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
        const g = (shade(u + 0.25, v + 0.25) + shade(u + 0.75, v + 0.25) + shade(u + 0.25, v + 0.75) + shade(u + 0.75, v + 0.75)) / 4;
        img[v * W + u] = Math.max(0, Math.min(255, Math.round(g + rnd() * noise * 2)));
      }
      return img;
    },
  };
}
