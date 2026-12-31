// Live 3D body tracking with Apple ARKit (native plugin ios/App/App/ARBodyLivePlugin.swift), fed into the SAME
// landmark shape the live coach already uses, so rep counting, squat depth, cues and the tests run unchanged.
//
// - pickTracker(): the one place every camera screen asks "ARKit or standard?". It reads js/tracker-table.js (per
//   exercise / per screen) and then the device rules: unsupported phone, front camera, a file or demo, a hot phone, or
//   the Settings switch "Use standard tracking" → standard.
// - toLandmarks(): ARKit joints → MediaPipe's 33 slots in pixels (x right, y down, visibility v), plus px.world in
//   MediaPipe's world convention (metres, hips at the origin, y down, smaller z = nearer the camera) and px.a3 (3D
//   joint angles, testing only).
// - fallbackReason(): when to give up on ARKit and carry on with the standard tracker (no body for >1 s after it had
//   one, nothing at all for 8 s, a session error, or the phone getting hot).
// - Leg length: measured once on a LiDAR iPhone (thigh, shank, metres) and kept on the profile; it scales the
//   skeleton for distance-based numbers (bar speed). Angles don't depend on it.
// - CompareLog: the side-by-side test (Settings → App health): the same set seen by both trackers, kept as JSON.
// Nothing here claims the numbers are accurate: ARKit's body tracking has not been tested against lab equipment here.
import { tableEntry } from './tracker-table.js';
import { standingFor } from './exercises.js';

export const JOINT_NAMES = ['hips', 'spine', 'neck', 'head', 'lShoulder', 'rShoulder', 'lElbow', 'rElbow', 'lWrist', 'rWrist',
  'lHip', 'rHip', 'lKnee', 'rKnee', 'lAnkle', 'rAnkle', 'lToe', 'rToe'];
/** ARKit joint → MediaPipe BlazePose slots (0–32). Face points take the head; hand points the wrist; heel the ankle. */
export const SLOTS = {
  head: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], lShoulder: [11], rShoulder: [12], lElbow: [13], rElbow: [14],
  lWrist: [15, 17, 19, 21], rWrist: [16, 18, 20, 22], lHip: [23], rHip: [24], lKnee: [25], rKnee: [26],
  lAnkle: [27, 29], rAnkle: [28, 30], lToe: [31], rToe: [32],
};
export const LOST_MS = 1000, NOBODY_MS = 8000;
export const HOT = new Set(['serious', 'critical']);
/** The one short line shown when the app switches back to the standard tracker. */
export const FALLBACK_LINE = {
  lost: 'Lost you in 3D, so I switched to standard tracking.',
  nobody: 'Couldn\'t find you in 3D, so I switched to standard tracking.',
  failed: '3D tracking stopped, so I switched to standard tracking.',
  hot: 'Phone is getting warm, so I switched to standard tracking.',
};

/* ---------- which tracker ---------- */
/**
 * @param o.mode camera mode ('form', 'jump', 'rom', 'c_cmj'…, or a screen with o.screen)
 * @param o.ex the exercise (form mode): { id, patternKey, name }
 * @param o.support { supported, thermal } from the plugin (null = not an ARKit phone / not native)
 * @param o.prefs S.prefs: standardTracking = the Settings switch
 * @returns { tracker: 'arkit' | 'standard', reason }
 */
export function pickTracker({ mode = null, screen = null, ex = null, romId = null, source = 'camera', facing = 'environment', support = null, prefs = {} } = {}) {
  const std = reason => ({ tracker: 'standard', reason });
  let want = tableEntry({ mode, screen, exId: ex?.id, pattern: ex?.patternKey, romId });
  if (want === 'arkit-standing') want = ex && standingFor(ex) ? 'arkit' : 'standard';
  if (want !== 'arkit') return std('table');
  if (prefs?.standardTracking) return std('setting');
  if (!support?.supported) return std('unsupported');
  if (source !== 'camera') return std('not-camera');
  if (facing === 'user') return std('front-camera');
  if (HOT.has(support.thermal)) return std('hot');
  return { tracker: 'arkit', reason: 'default' };
}

/* ---------- joints → landmarks ---------- */
const v3 = a => (Array.isArray(a) ? { x: a[0], y: a[1], z: a[2] } : a);
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = a => Math.hypot(a.x, a.y, a.z);
/** Interior angle at b (degrees, 180 = straight), 3D. */
export function angle3(a, b, c) {
  const u = sub(a, b), w = sub(c, b), m = len(u) * len(w);
  return m ? Math.acos(Math.max(-1, Math.min(1, (u.x * w.x + u.y * w.y + u.z * w.z) / m))) * 180 / Math.PI : NaN;
}
/** Interior angle at b, 2D pixels. */
export function angle2(a, b, c) {
  const ux = a.x - b.x, uy = a.y - b.y, wx = c.x - b.x, wy = c.y - b.y, m = Math.hypot(ux, uy) * Math.hypot(wx, wy);
  return m ? Math.acos(Math.max(-1, Math.min(1, (ux * wx + uy * wy) / m))) * 180 / Math.PI : NaN;
}
const r1 = x => (Number.isFinite(x) ? Math.round(x * 10) / 10 : null);
/** Knee, hip and elbow interior angles from ARKit's 3D joints (camera space, metres). */
export function angles3d(j) {
  const J = k => j[k] && v3(j[k]), A = (a, b, c) => (J(a) && J(b) && J(c) ? r1(angle3(J(a), J(b), J(c))) : null);
  return { kneeL: A('lHip', 'lKnee', 'lAnkle'), kneeR: A('rHip', 'rKnee', 'rAnkle'), hipL: A('lShoulder', 'lHip', 'lKnee'),
    hipR: A('rShoulder', 'rHip', 'rKnee'), elbowL: A('lShoulder', 'lElbow', 'lWrist'), elbowR: A('rShoulder', 'rElbow', 'rWrist') };
}
/** The same angles from 33 pixel landmarks (either tracker), so both can be compared like for like. */
export function angles2d(px) {
  const A = (a, b, c) => (px?.[a] && px[b] && px[c] ? r1(angle2(px[a], px[b], px[c])) : null);
  return { kneeL: A(23, 25, 27), kneeR: A(24, 26, 28), hipL: A(11, 23, 25), hipR: A(12, 24, 26), elbowL: A(11, 13, 15), elbowR: A(12, 14, 16) };
}

/**
 * One ARKit frame → the live coach's landmarks.
 * frame: { t, j: { name: [x,y,z] }, p: { name: [u,v] }, tr: { name: bool } }; w, h: the overlay canvas in pixels.
 * Untracked joints keep ARKit's estimate but get a low visibility, so the joint-visibility gate treats them as unsure.
 */
export function toLandmarks(frame, w, h) {
  const hip = frame.j?.hips ? v3(frame.j.hips) : null;
  const px = Array.from({ length: 33 }, () => ({ x: NaN, y: NaN, z: 0, v: 0 }));
  const world = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  for (const [name, slots] of Object.entries(SLOTS)) {
    const p = frame.p?.[name], j = frame.j?.[name];
    if (!p || !j) continue;
    const c = v3(j), vis = frame.tr?.[name] === false ? 0.3 : 0.95;
    const wp = hip ? { x: c.x - hip.x, y: -(c.y - hip.y), z: -(c.z - hip.z) } : { x: c.x, y: -c.y, z: -c.z };
    for (const s of slots) { px[s] = { x: p[0] * w, y: p[1] * h, z: wp.z, v: vis }; world[s] = { ...wp, visibility: vis }; }
  }
  // Anything ARKit didn't send sits on the hips, invisible, so no code reads a missing point.
  const anchor = px[23].v ? px[23] : px[24];
  for (let i = 0; i < 33; i++) if (!Number.isFinite(px[i].x)) px[i] = { x: anchor.x || 0, y: anchor.y || 0, z: 0, v: 0 };
  px.world = world; px.arkit = true; px.a3 = angles3d(frame.j || {});
  const sb = spineBend3d(frame.j || {}); if (sb != null) px.spineBend = sb;
  return px;
}

/**
 * Lower-back bend from ARKit's 3D joints, degrees: the turn from the hips→spine segment to the spine→neck segment,
 * + = rounding forward (flexion), − = arching back. Forward is the way the toes point. null without those joints.
 * ARKit's "spine" is spine_4_joint (ios/App/App/ARBodyLivePlugin.swift). Not compared with lab measures here.
 */
export function spineBend3d(j) {
  const J = k => (j[k] ? v3(j[k]) : null), hips = J('hips'), sp = J('spine'), nk = J('neck');
  if (!hips || !sp || !nk) return null;
  const u = sub(sp, hips), w = sub(nk, sp), lu = len(u), lw = len(w);
  if (!lu || !lw) return null;
  const toe = J('lToe') && J('lAnkle') ? sub(J('lToe'), J('lAnkle')) : J('rToe') && J('rAnkle') ? sub(J('rToe'), J('rAnkle')) : null;
  const a = angle3(hips, sp, nk); if (!Number.isFinite(a)) return null;
  const bend = 180 - a;
  if (!toe) return r1(bend);
  // Part of w across u: does the upper segment tip towards the toes (rounding) or away (arching)?
  const k = (u.x * w.x + u.y * w.y + u.z * w.z) / (lu * lu), perp = { x: w.x - k * u.x, y: w.y - k * u.y, z: w.z - k * u.z };
  return r1((Math.sign(perp.x * toe.x + perp.y * toe.y + perp.z * toe.z) || 1) * bend);
}

/* ---------- leg length ---------- */
const dist3 = (a, b) => len(sub(v3(a), v3(b)));
/** Thigh + shank (metres) in one ARKit frame, the mean of both sides (null if a joint is missing). */
export function legLength(j) {
  const s = (h, k, a) => (j[h] && j[k] && j[a] ? dist3(j[h], j[k]) + dist3(j[k], j[a]) : null);
  const L = s('lHip', 'lKnee', 'lAnkle'), R = s('rHip', 'rKnee', 'rAnkle');
  return L && R ? (L + R) / 2 : L || R || null;
}
/** A measurement worth keeping: plausible adult/teen bone lengths, measured with LiDAR depth. */
export function validLegs(m) {
  return !!(m && m.lidar && m.thigh > 0.25 && m.thigh < 0.65 && m.shank > 0.25 && m.shank < 0.65);
}
export const legsRecord = (m, now = Date.now()) => ({ thigh: +m.thigh.toFixed(3), shank: +m.shank.toFixed(3), at: now, source: 'lidar' });
/** Skeleton → real size, from the stored legs (1 when there are none, clamped to a modest correction). */
export function legScale(stored, j) {
  const cur = legLength(j || {});
  if (!stored?.thigh || !stored?.shank || !cur) return 1;
  return Math.max(0.8, Math.min(1.25, (stored.thigh + stored.shank) / cur));
}
/** Metres per pixel from the legs: real leg length ÷ the leg's length in the picture (side-on, the clearer side). */
export function metresPerPixel(px, j, stored) {
  const lm = legLength(j || {}); if (!lm) return null;
  const leg = (a, b, c) => Math.hypot(px[a].x - px[b].x, px[a].y - px[b].y) + Math.hypot(px[b].x - px[c].x, px[b].y - px[c].y);
  const L = px[25].v >= px[26].v ? leg(23, 25, 27) : leg(24, 26, 28);
  if (!(L > 40)) return null;
  return (lm * legScale(stored, j)) / L;
}

/* ---------- fallback ---------- */
/**
 * s: { startedAt, lastFrameAt (null until a body is seen), failed, thermal, hidden } → reason or null.
 * Time away from the app (hidden) never counts as lost.
 */
export function fallbackReason(s, now) {
  if (s.failed) return 'failed';
  if (HOT.has(s.thermal)) return 'hot';
  if (s.hidden) return null;
  if (s.lastFrameAt == null) return now - s.startedAt > NOBODY_MS ? 'nobody' : null;
  return now - s.lastFrameAt > LOST_MS ? 'lost' : null;
}

/* ---------- side-by-side comparison (testing only) ---------- */
export class CompareLog {
  constructor(meta = {}, count = null) { this.meta = { ...meta, at: Date.now() }; this.ar = []; this.std = []; this.count = count; } // count: { arkit, standard } rep counters (js/trackertest.js)
  pushAr(t, px) { this.ar.push({ t: Math.round(t), a2: angles2d(px), a3: px.a3 || null }); this.count?.arkit.push(t, px); }
  pushStd(t, px) { this.std.push({ t: Math.round(t), a2: angles2d(px) }); this.count?.standard.push(t, px); }
  /** Each standard reading paired with the nearest ARKit one within maxMs. */
  pairs(maxMs = 70) {
    const out = []; let i = 0;
    for (const s of this.std) {
      while (i + 1 < this.ar.length && Math.abs(this.ar[i + 1].t - s.t) <= Math.abs(this.ar[i].t - s.t)) i++;
      const a = this.ar[i];
      if (a && Math.abs(a.t - s.t) <= maxMs) out.push({ t: s.t, dt: a.t - s.t, arkit2d: a.a2, arkit3d: a.a3, standard2d: s.a2 });
    }
    return out;
  }
  /** Mean absolute difference (degrees) per angle between the standard and ARKit 3D readings. No verdict. */
  summary() {
    const P = this.pairs(), keys = ['kneeL', 'kneeR', 'hipL', 'hipR', 'elbowL', 'elbowR'], d = {};
    for (const k of keys) {
      const v = P.map(p => (p.standard2d[k] != null && p.arkit3d?.[k] != null ? Math.abs(p.standard2d[k] - p.arkit3d[k]) : null)).filter(x => x != null);
      d[k] = v.length ? { n: v.length, meanAbsDiff: r1(v.reduce((a, b) => a + b, 0) / v.length) } : null;
    }
    return { pairs: P.length, diff: d };
  }
  toJSON() { return { meta: this.meta, summary: this.summary(), pairs: this.pairs(), arkit: this.ar, standard: this.std }; }
}
export const COMPARE_KEY = 'qk_trackcompare_log';
/** Keep the last few comparison sets on the phone. */
export function saveCompare(log, storage = globalThis.localStorage, keep = 5) {
  try { const all = JSON.parse(storage.getItem(COMPARE_KEY) || '[]'); all.push(log.toJSON()); storage.setItem(COMPARE_KEY, JSON.stringify(all.slice(-keep))); return true; } catch { return false; }
}
export const compareOn = (storage = globalThis.localStorage) => { try { return storage.getItem('qk_trackcompare') === '1'; } catch { return false; } };

/* ---------- the native session ---------- */
export const arPlugin = () => (globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.ARBodyLive) || null;
let supportP = null;
/** { supported, lidar, lowPower, thermal }; cached (the thermal state is refreshed by each session). */
export function arSupport() {
  const p = arPlugin();
  if (!p) return Promise.resolve({ supported: false });
  return (supportP ||= p.isSupported().catch(() => ({ supported: false })));
}

/** One ARKit session behind the live viewport. The drawing loop calls take() each frame. */
export class ArSession {
  constructor(plugin = arPlugin(), clock = () => performance.now()) {
    this.p = plugin; this.clock = clock; this.frame = null; this.fresh = false; this.off = null; this.handles = [];
    this.st = { startedAt: clock(), lastFrameAt: null, failed: false, thermal: 'nominal', hidden: false };
    this.onImage = null; this.thermalLog = [];
  }
  async start(rect, { rate = 30, images = false, imageRate = null } = {}) {
    const on = async (ev, fn) => { const h = await this.p.addListener(ev, fn); this.handles.push(h); };
    await on('frame', f => this.push(f));
    await on('lost', () => {});
    await on('state', s => this.state(s));
    await on('error', e => { this.st.failed = true; console.warn('[arlive]', e?.message); });
    await on('image', im => this.onImage?.(im));
    const r = await this.p.start({ ...rect, rate, images, ...(imageRate ? { imageRate } : {}) });
    this.st.startedAt = this.clock();
    return r;
  }
  /** Native time (ms since boot) → this page's clock; the spacing between frames is kept exactly. */
  push(f) {
    const now = this.clock();
    if (this.off == null || Math.abs(f.t + this.off - now) > 500) this.off = now - f.t;
    this.frame = { ...f, t: f.t + this.off }; this.fresh = true; this.st.lastFrameAt = now;
    if (f.thermal && f.thermal !== this.st.thermal) this.state(f);
  }
  state(s) {
    if (s.thermal && s.thermal !== this.st.thermal) { this.thermalLog.push({ t: Math.round(this.clock()), thermal: s.thermal }); this.st.thermal = s.thermal; console.log(`[arlive] thermal ${s.thermal}`); }
    if (s.interrupted === true) this.st.hidden = true;
    if (s.interrupted === false) { this.st.hidden = false; this.st.lastFrameAt = this.st.lastFrameAt == null ? null : this.clock(); }
  }
  /** Back in the app: restart the lost clock. */
  visible(v) { this.st.hidden = !v; if (v && this.st.lastFrameAt != null) this.st.lastFrameAt = this.clock(); if (v) this.st.startedAt = Math.max(this.st.startedAt, this.clock() - 1); }
  take() { if (!this.fresh) return null; this.fresh = false; return this.frame; }
  fallbackReason(now = this.clock()) { return fallbackReason(this.st, now); }
  setRect(rect) { return this.p.setRect(rect).catch(() => {}); }
  measureLegs(frames = 45) { return this.p.measureLegs({ frames }); }
  async stop() {
    for (const h of this.handles) { try { await h.remove(); } catch {} }
    this.handles = [];
    try { await this.p.stop(); } catch {}
  }
}
/** The viewport rectangle in CSS pixels, as the plugin wants it. */
export const rectOf = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; };
