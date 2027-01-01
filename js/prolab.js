// Pro view: the live analysis layer pro-team motion software shows, drawn on the camera canvas (so it's also in
// recordings). QK's ask (2026-11-30): "map out the person immediately", with visuals like the software professional
// teams use. All from the single phone camera:
//  - joint angle arcs with degrees (knee, hip, elbow, trunk) on the side facing the camera;
//  - movement paths: the hands (bar) and hips over the last 3 s, coloured by speed;
//  - a telemetry strip: the main joint angle over the last 6 s with the rep limits marked;
//  - a live 3D skeleton from MediaPipe's world landmarks (metres, hip-centred), slowly turning, on a floor grid;
//  - live numbers: hand speed as a share of the session's best (not a bar speed in m/s) and the left/right knee difference.
// Kinematics only (movement). Forces and muscle loads need several cameras and a musculoskeletal model (OpenCap /
// OpenSim): not done here. The maths functions are exported and unit tested (tests/prolab.test.mjs).
import { angle, fromVertical, bestSide, SKELETON } from './angles.js';
import { col as tc, rgba as trgba } from './theme.js';

// Theme colours (css/styles.css via js/theme.js), read when drawn.
const C = { get line() { return tc('accent'); }, get good() { return tc('good'); }, get warn() { return tc('warn'); }, get bad() { return tc('bad'); }, get text() { return tc('text'); },
  get glass() { return trgba('ink', 0.62); }, get grid() { return trgba('accent', 0.18); }, get side() { return trgba('info', 0.9); } };
const TRAIL_S = 3, STRIP_S = 6;
// The front camera's picture is mirrored with CSS, which would mirror canvas text too: text is drawn flipped back.
let MIRROR = false;
function text(ctx, str, x, y) {
  if (!MIRROR) return ctx.fillText(str, x, y);
  const al = ctx.textAlign; ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1);
  ctx.textAlign = al === 'left' ? 'right' : al === 'right' ? 'left' : al; ctx.fillText(str, 0, 0); ctx.restore();
}

/** Hand (bar) speed in m/s from world landmarks: wrist displacement over time, averaged over both wrists. */
export function handSpeed(prev, cur, dt) {
  if (!prev || !cur || !(dt > 0)) return null;
  const d = i => Math.hypot(cur[i].x - prev[i].x, cur[i].y - prev[i].y, (cur[i].z || 0) - (prev[i].z || 0));
  return (d(15) + d(16)) / 2 / dt;
}
/** Hand speed as a share of this session's fastest, for the live readout ("–" until there is a best to compare). */
export function relSpeed(speed, peak) {
  if (speed == null || !(peak > 0)) return '–';
  return `${Math.round(Math.min(1, speed / peak) * 100)}% of best`;
}
/** Left/right knee angle difference in degrees (front or side), or null when a leg isn't seen. */
export function kneeDiff(px) {
  if ([23, 24, 25, 26, 27, 28].some(i => !px[i] || px[i].v < 0.5)) return null;
  return Math.abs(angle(px[23], px[25], px[27]) - angle(px[24], px[26], px[28]));
}
/** Joint angles on the side facing the camera, with where to draw each arc. */
export function jointAngles(px) {
  const s = bestSide(px);
  const out = [];
  const add = (label, a, b, c, value) => { if (a?.v >= 0.5 && b?.v >= 0.5 && c?.v >= 0.5 && Number.isFinite(value)) out.push({ label, at: b, a, c, value: Math.round(value) }); };
  add('Knee', s.hip, s.kn, s.an, angle(s.hip, s.kn, s.an));
  add('Hip', s.sh, s.hip, s.kn, angle(s.sh, s.hip, s.kn));
  add('Elbow', s.sh, s.el, s.wr, angle(s.sh, s.el, s.wr));
  // Trunk lean only when upright-ish: lying down it sits on top of the hip arc and says nothing useful.
  if (s.sh?.v >= 0.5 && s.hip?.v >= 0.5 && fromVertical(s.hip, s.sh) < 70) out.push({ label: 'Trunk', at: s.hip, a: s.sh, c: { x: s.hip.x, y: s.hip.y - 100, v: 1 }, value: Math.round(fromVertical(s.hip, s.sh)), trunk: true });
  return out;
}
/** Rotate a hip-centred world point (metres) about the vertical axis and project it to a panel. */
export function project(p, yaw, cx, cy, scale) {
  const c = Math.cos(yaw), s = Math.sin(yaw), x = p.x * c - (p.z || 0) * s, z = p.x * s + (p.z || 0) * c;
  const k = 1 / (1 + z * 0.25); // a little perspective
  return { x: cx + x * scale * k, y: cy + p.y * scale * k, z };
}
// A speed (m/s) as a colour: slow green → fast amber → very fast red, like velocity-coded bar paths.
const speedColour = v => (v == null ? C.line : v < 0.5 ? C.good : v < 1.2 ? C.warn : C.bad);

/** A written angle holds until it has really changed, so a still joint does not flicker between two numbers. STEP is judgement [J]. */
export class SteadyNumbers {
  constructor(step = 3) { this.step = step; this.v = {}; }
  at(k, v) { const was = this.v[k]; return (this.v[k] = was == null || Math.abs(v - was) >= this.step ? v : was); }
}
export class ProView {
  constructor() { this.reset(); }
  reset() { this.nums = new SteadyNumbers(); this.trail = []; this.strip = []; this.lastWorld = null; this.lastT = null; this.speed = null; this.peak = 0; }

  /** One frame. ctx: the overlay canvas; px: pixel landmarks (px.world = world landmarks, if any); t: ms;
   *  o: { primary, value, downT, upT, name } for the telemetry strip. body: the live skeleton is on the person, so the
   *  angle arcs and the small turning figure, which show the same limbs again, are left out. */
  draw(ctx, px, t, o = {}) {
    if (!px?.[0]) return;
    MIRROR = !!o.mirror;
    const W = ctx.canvas.width, H = ctx.canvas.height, u = Math.max(1, W / 720, o.unit || 0); // o.unit: words stay readable when a wide video is shown small (js/follow-view.js)
    const panels = o.panels !== false; // false: the picture is enlarged, so panels fixed to its corners would be cut off
    const world = px.world || pseudoWorld(px);
    if (this.lastWorld && this.lastT != null) {
      const v = handSpeed(this.lastWorld, world, (t - this.lastT) / 1000);
      if (v != null && v < 6) { this.speed = this.speed == null ? v : this.speed * 0.6 + v * 0.4; this.peak = Math.max(this.peak * 0.995, this.speed); }
    }
    this.lastWorld = world; this.lastT = t;

    // 1. Paths: hands (bar) and hips, last 3 s, coloured by speed.
    const s = bestSide(px);
    this.trail.push({ t, wr: { x: (px[15].x + px[16].x) / 2, y: (px[15].y + px[16].y) / 2 }, hip: { x: s.hip.x, y: s.hip.y }, v: this.speed });
    while (this.trail.length && t - this.trail[0].t > TRAIL_S * 1000) this.trail.shift();
    ctx.save(); ctx.lineCap = 'round';
    if (!o.body) for (const key of ['wr', 'hip']) for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1], b = this.trail[i], age = (t - b.t) / (TRAIL_S * 1000);
      ctx.globalAlpha = 0.85 * (1 - age); ctx.strokeStyle = key === 'wr' ? speedColour(b.v) : C.side; ctx.lineWidth = (key === 'wr' ? 4 : 2.5) * u;
      ctx.beginPath(); ctx.moveTo(a[key].x, a[key].y); ctx.lineTo(b[key].x, b[key].y); ctx.stroke();
    }
    ctx.restore();

    // 2. Joint angle arcs with degrees.
    // On the skeleton: the numbers alone, beside each joint (QK, 31 Dec 2026).
    for (const j of jointAngles(px)) if (!o.body) arc(ctx, j, u); else if (!j.trunk) angleTag(ctx, { ...j, value: this.nums.at(j.label, j.value) }, u);

    // 3. Telemetry strip: the main joint angle over the last 6 s, with the rep limits.
    if (Number.isFinite(o.value)) { this.strip.push({ t, v: o.value }); while (this.strip.length && t - this.strip[0].t > STRIP_S * 1000) this.strip.shift(); }
    // On a wide video the strip lies over the legs, so it is left out there when the skeleton is on (30 Dec 2026).
    if (panels && (!o.body || H > W)) strip(ctx, this.strip, t, o, W, H, u);

    // 4. 3D skeleton panel, turning slowly; 5. live numbers.
    if (panels && !o.body) skeleton3d(ctx, world, t, W, u);
    if (panels) numbers(ctx, { speed: this.speed, peak: this.peak, knee: kneeDiff(px), fromCamera: !px.world, top: o.body, test: o.test }, W, u);
  }
}

// When the pose model gives no world landmarks (the demo athlete): a flat stand-in from the pixels, hip-centred.
function pseudoWorld(px) {
  const hx = (px[23].x + px[24].x) / 2, hy = (px[23].y + px[24].y) / 2, T = Math.hypot(px[11].x - px[23].x, px[11].y - px[23].y) || 1, k = 0.5 / T;
  return px.map(p => ({ x: (p.x - hx) * k, y: (p.y - hy) * k, z: 0, v: p.v }));
}
function glass(ctx, x, y, w, h, r) {
  ctx.fillStyle = C.glass; ctx.strokeStyle = trgba('hi', 0.12); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke();
}
/** Middle of a label kept far enough from the edge that all of it shows (31 Dec 2026: "179", "75°" and "2°" on a real film). */
const inside = (v, half, max) => (max > 2 * half ? Math.min(max - half, Math.max(half, v)) : max / 2);
const offPicture = (ctx, p) => p.x < 0 || p.y < 0 || p.x > ctx.canvas.width || p.y > ctx.canvas.height;
/** One angle beside its joint, on the outside of the bend so it does not cover the bones. */
function angleTag(ctx, j, u) {
  if (offPicture(ctx, j.at)) return; // a guessed joint outside the picture: no number
  const a = Math.atan2((j.a.y + j.c.y) / 2 - j.at.y, (j.a.x + j.c.x) / 2 - j.at.x), side = Math.cos(a) >= 0 ? -1 : 1, txt = `${j.value}°`;
  ctx.save(); ctx.font = `700 ${14 * u}px Archivo, system-ui, sans-serif`;
  const w = ctx.measureText(txt).width + 12 * u, x = inside(j.at.x + side * (30 * u + w / 2), w / 2 + 4 * u, ctx.canvas.width), y = inside(j.at.y, 15 * u, ctx.canvas.height);
  glass(ctx, x - w / 2, y - 11 * u, w, 22 * u, 6 * u); ctx.fillStyle = C.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; text(ctx, txt, x, y + 1); ctx.restore();
}
function arc(ctx, j, u) {
  if (offPicture(ctx, j.at)) return;
  const r = 26 * u, a1 = Math.atan2(j.a.y - j.at.y, j.a.x - j.at.x), a2 = Math.atan2(j.c.y - j.at.y, j.c.x - j.at.x);
  let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  ctx.save();
  ctx.strokeStyle = j.trunk ? trgba('info', 0.95) : C.line; ctx.lineWidth = 3 * u; ctx.globalAlpha = 0.95;
  ctx.beginPath(); ctx.arc(j.at.x, j.at.y, r, a1, a1 + d, d < 0); ctx.stroke();
  const txt = `${j.value}°`; ctx.font = `700 ${14 * u}px Archivo, system-ui, sans-serif`;
  const w = ctx.measureText(txt).width + 12 * u;
  const mid = a1 + d / 2, lx = inside(j.at.x + Math.cos(mid) * (r + 22 * u), w / 2 + 4 * u, ctx.canvas.width), ly = inside(j.at.y + Math.sin(mid) * (r + 22 * u), 26 * u, ctx.canvas.height);
  glass(ctx, lx - w / 2, ly - 11 * u, w, 22 * u, 6 * u);
  ctx.fillStyle = C.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; text(ctx, txt, lx, ly + 1);
  ctx.font = `600 ${9 * u}px Figtree, system-ui, sans-serif`; ctx.fillStyle = trgba('text', 0.7); text(ctx, j.label.toUpperCase(), lx, ly - 17 * u);
  ctx.restore();
}
function strip(ctx, pts, t, o, W, H, u) {
  const h = 70 * u, y0 = H - h - 12 * u, x0 = 12 * u, w = W - 24 * u;
  glass(ctx, x0, y0, w, h, 10 * u);
  const lo = 40, hi = 190, Y = v => y0 + h - 10 * u - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * (h - 20 * u), X = tt => x0 + w - (t - tt) / (STRIP_S * 1000) * w;
  ctx.save();
  for (const [v, col] of [[o.downT, C.warn], [o.upT, C.good]]) if (Number.isFinite(v) && v > 0 && v < 400) {
    ctx.strokeStyle = col; ctx.globalAlpha = 0.5; ctx.setLineDash([5 * u, 5 * u]); ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.moveTo(x0 + 8 * u, Y(v)); ctx.lineTo(x0 + w - 8 * u, Y(v)); ctx.stroke();
  }
  ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.strokeStyle = C.line; ctx.lineWidth = 2.5 * u; ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(X(p.t), Y(p.v)) : ctx.moveTo(X(p.t), Y(p.v)))); ctx.stroke();
  const last = pts[pts.length - 1];
  if (last) { ctx.fillStyle = C.text; ctx.beginPath(); ctx.arc(X(last.t), Y(last.v), 4 * u, 0, Math.PI * 2); ctx.fill(); }
  ctx.font = `700 ${11 * u}px Figtree, system-ui, sans-serif`; ctx.fillStyle = trgba('text', 0.85); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  text(ctx, `${(o.name || 'Main joint').toUpperCase()} · ${last ? Math.round(last.v) + '°' : '–'}`, x0 + 10 * u, y0 + 7 * u);
  ctx.restore();
}
function skeleton3d(ctx, world, t, W, u) {
  // Swings gently around a three-quarter view (never edge-on), and the figure is scaled to fill the panel.
  const pw = 150 * u, ph = 190 * u, x0 = W - pw - 12 * u, y0 = 60 * u, yaw = -0.7 + 0.45 * Math.sin(t / 1600);
  const vis = world.filter((p, i) => i >= 11 && (p?.v ?? 1) >= 0.4), raw = vis.map(p => project(p, yaw, 0, 0, 1));
  const minX = Math.min(...raw.map(p => p.x)), maxX = Math.max(...raw.map(p => p.x)), minY = Math.min(...raw.map(p => p.y)), maxY = Math.max(...raw.map(p => p.y));
  const sc = Math.min((pw * 0.78) / Math.max(0.3, maxX - minX), (ph * 0.7) / Math.max(0.3, maxY - minY));
  const cx = x0 + pw / 2 - ((minX + maxX) / 2) * sc, cy = y0 + ph * 0.52 - ((minY + maxY) / 2) * sc;
  glass(ctx, x0, y0, pw, ph, 12 * u);
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, pw, ph); ctx.clip();
  // Floor grid under the feet.
  const feetY = Math.max(world[27]?.y ?? 0.9, world[28]?.y ?? 0.9);
  ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
  for (let g = -2; g <= 2; g++) for (const [a, b] of [[{ x: g * 0.25, y: feetY, z: -0.5 }, { x: g * 0.25, y: feetY, z: 0.5 }], [{ x: -0.5, y: feetY, z: g * 0.25 }, { x: 0.5, y: feetY, z: g * 0.25 }]]) {
    const p = project(a, yaw, cx, cy, sc), q = project(b, yaw, cx, cy, sc); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
  }
  const P = world.map(p => project(p, yaw, cx, cy, sc));
  ctx.lineCap = 'round'; ctx.lineWidth = 3 * u;
  for (const [a, b] of SKELETON) {
    if ((world[a]?.v ?? 1) < 0.4 || (world[b]?.v ?? 1) < 0.4) continue;
    ctx.strokeStyle = a % 2 ? trgba('accent', 0.95) : trgba('info', 0.95); // left side accent, right side blue
    ctx.beginPath(); ctx.moveTo(P[a].x, P[a].y); ctx.lineTo(P[b].x, P[b].y); ctx.stroke();
  }
  ctx.fillStyle = C.text; for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) if ((world[i]?.v ?? 1) >= 0.4) { ctx.beginPath(); ctx.arc(P[i].x, P[i].y, 2.6 * u, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  ctx.font = `700 ${9 * u}px Figtree, system-ui, sans-serif`; ctx.fillStyle = trgba('text', 0.7); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  text(ctx, '3D · LIVE', x0 + 10 * u, y0 + 8 * u);
}
function numbers(ctx, n, W, u) {
  const all = [
    // Accuracy audit (2026-12-03): wrist speed from one camera's estimated 3D points is not a measured bar speed, and
    // a number in m/s invites comparison with velocity-trainer zones. Show it only relative to this session's best.
    ['HAND SPEED', relSpeed(n.speed, n.peak)],
    ['KNEE L/R', n.knee == null ? '–' : `${Math.round(n.knee)}°`],
  ], items = n.test ? all.slice(1) : all; // hand speed says nothing in a walk, run or jump test
  const w = 150 * u, h = 22 * u, x0 = W - w - 12 * u; let y = 60 * u + (n.top ? 0 : 200 * u);
  ctx.save();
  for (const [k, v] of items) {
    glass(ctx, x0, y, w, h, 7 * u);
    ctx.font = `600 ${9 * u}px Figtree, system-ui, sans-serif`; ctx.fillStyle = trgba('text', 0.7); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; text(ctx, k, x0 + 9 * u, y + h / 2);
    ctx.font = `700 ${12 * u}px Archivo, system-ui, sans-serif`; ctx.fillStyle = C.text; ctx.textAlign = 'right'; text(ctx, v, x0 + w - 9 * u, y + h / 2);
    y += h + 6 * u;
  }
  if (n.fromCamera && !n.test) { ctx.font = `500 ${8.5 * u}px Figtree, system-ui, sans-serif`; ctx.fillStyle = trgba('text', 0.55); ctx.textAlign = 'right'; ctx.textBaseline = 'top'; text(ctx, 'speed estimated from the picture', x0 + w, y); }
  ctx.restore();
}
