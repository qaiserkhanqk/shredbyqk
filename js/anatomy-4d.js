// Time ("4D") helpers for the anatomy replay (QK master brief rev 3, 17 Dec 2026). Pure functions, no drawing, no DOM.
// Display only: they read recorded frames and the numbers the measuring code already produced. Nothing here feeds a
// rep count, a score, a rehab rule or a plan (tests/anatomy-isolation.test.mjs keeps measuring code from importing it).
//
//  • One wording for joint angles everywhere (gym, rehab, Performance Lab): "Knee bend: 112° (0° = straight)".
//  • An angle trace for the small linked chart under the viewer (from the frames' own points, or the server's angles).
//  • Squat phases (descent, bottom, ascent) found in that trace, per rep.
//  • "Tracking unsure here": frames whose bone lengths jump or whose joints bend past what a body can do.
//  • The data-type label: full 3D, two cameras, one camera with estimated depth, angle-driven illustration, flat, demo.

/** Words for each data type. Never promote an estimate to "recorded". */
export const DATA_TYPES = Object.freeze({
  full3d: 'Full 3D tracking',
  twoView: 'Two cameras, calibrated 3D',
  estimated: 'One camera, estimated depth',
  angles: 'Angle-driven illustration',
  flat: 'One camera, flat picture (no depth)',
  demo: 'Demo: made-up movement',
});
/** Which data type a set of frames is. opts.dataType wins when the caller knows better (e.g. 'twoView', 'demo'). */
export function dataTypeOf(frames, { dataType = null } = {}) {
  if (dataType && DATA_TYPES[dataType]) return dataType;
  if (frames?.some(f => f?.a)) return 'angles';
  if (frames?.some(f => Array.isArray(f?.w))) return 'estimated';
  return 'flat';
}

/* ---------------- One wording for joint angles ---------------- */
export const JOINT_NAMES = Object.freeze({ knee: 'Knee', hip: 'Hip', elbow: 'Elbow', ankle: 'Ankle' });
/** Joint angle (180° = straight, as the rep counter and rom.js measure it) → bend from straight (0° = straight). */
export const bendFromJoint = deg => (Number.isFinite(deg) ? 180 - deg : null);
const r0 = v => Math.round(v);
/**
 * The one label used in gym, rehab and the lab. bend values are degrees from straight (0° = straight).
 * { at } → "Knee bend: 112° (0° = straight)"; { lo, hi } → "Knee bend: 4° to 146° (0° = straight)".
 * about: true adds "about" (camera estimates). when: optional words after the joint ("this set", "at this moment").
 */
export function bendLabel(joint, { at = null, lo = null, hi = null, about = false, when = '' } = {}) {
  const name = JOINT_NAMES[joint] || joint, a = about ? 'about ' : '', w = when ? ` ${when}` : '';
  if (Number.isFinite(at)) return `${name} bend${w}: ${a}${r0(at)}° (0° = straight)`;
  if (Number.isFinite(lo) && Number.isFinite(hi)) { const [l, h] = lo <= hi ? [lo, hi] : [hi, lo]; return `${name} bend${w}: ${a}${r0(l)}° to ${r0(h)}° (0° = straight)`; }
  return '';
}

/* ---------------- Angle trace ---------------- */
const PTS = { knee: { L: [23, 25, 27], R: [24, 26, 28] }, hip: { L: [11, 23, 25], R: [12, 24, 26] }, elbow: { L: [11, 13, 15], R: [12, 14, 16] } };
const VIS = 0.5; // [J] same gate as move-contract VIS_OK
function pt(f, i) {
  const p = f?.px?.[i], v = p ? (p.visibility ?? p.v ?? 1) : 1;
  if (Array.isArray(f?.w?.[i])) return v >= VIS ? f.w[i] : null;
  if (p && Number.isFinite(p.x)) return v >= VIS ? [p.x, p.y, p.z ?? 0] : null;
  return null;
}
const angleAt = (a, b, c) => {
  const u = a.map((x, k) => x - b[k]), v = c.map((x, k) => x - b[k]), d = u.reduce((s, x, k) => s + x * v[k], 0), m = Math.hypot(...u) * Math.hypot(...v);
  return m > 1e-9 ? Math.acos(Math.max(-1, Math.min(1, d / m))) * 180 / Math.PI : null;
};
/**
 * Bend from straight at one joint on every frame: [{ t, v }] (v null when a point wasn't seen). Angle frames
 * (frame.a, the Performance Lab server) use the server's own number; point frames use the hip-knee-ankle (etc.) angle.
 * Picture only: the rep counter's number is the one in the readout.
 */
export function bendSeries(frames, joint, side) {
  const ids = PTS[joint]?.[side];
  return (frames || []).map(f => {
    if (f?.a) { const v = f.a[joint + side]; return { t: f.t, v: Number.isFinite(v) && !(f.hidden || []).includes(joint + side) ? v : null }; }
    if (!ids) return { t: f.t, v: null };
    const [a, b, c] = ids.map(i => pt(f, i));
    const ang = a && b && c ? angleAt(a, b, c) : null;
    return { t: f.t, v: ang == null ? null : 180 - ang };
  });
}
/** The side to trace when none is confirmed: the one seen on more frames (ties → left). */
export function tracedSide(frames, joint) {
  const n = s => bendSeries(frames, joint, s).filter(p => p.v != null).length;
  return n('R') > n('L') ? 'R' : 'L';
}

/* ---------------- Squat phases ---------------- */
export const PHASE_WORDS = Object.freeze({ descent: 'Descent', bottom: 'Bottom', ascent: 'Ascent' });
export const PHASE_LIMITS = Object.freeze({ minRange: 25, bottomBand: 0.12, smooth: 2 }); // [J] degrees; share of the rep's depth; frames each side
/**
 * Descent, bottom and ascent of each rep, from a bend series (0° = straight). A rep is a rise from a low point to a
 * peak and back. bottom: the frames within 12% of the rep's depth of its deepest point [J]. Returns
 * { reps: [{ rep, from, to, peak, phases: { descent: [t0, t1], bottom: [t0, t1], ascent: [t0, t1] } }], reason }.
 * Times are the frames' own timestamps. No reps (and a reason) when the movement is too small or too gappy.
 */
export function squatPhases(series) {
  const s = (series || []).filter(p => Number.isFinite(p?.t));
  const known = s.filter(p => p.v != null);
  if (known.length < 8) return { reps: [], reason: 'Too few measured frames to find the phases.' };
  // A gap in the recording (p.gap: frames dropped or not recorded just before this one) is a boundary: smoothing never
  // reaches across it and no rep may span it (17 Dec 2026, brief §6). Nothing is filled in.
  const seg = []; s.forEach((p, i) => seg.push(i && p.gap ? seg[i - 1] + 1 : (seg[i - 1] ?? 0)));
  const k = PHASE_LIMITS.smooth, v = s.map((p, i) => { const w = []; for (let j = Math.max(0, i - k); j <= Math.min(s.length - 1, i + k); j++) if (seg[j] === seg[i] && s[j].v != null) w.push(s[j].v); return w.length ? w.reduce((a, b) => a + b, 0) / w.length : null; });
  const vals = v.filter(x => x != null), lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < PHASE_LIMITS.minRange) return { reps: [], reason: 'The movement is too small to split into phases.' };
  const high = lo + 0.6 * (hi - lo), low = lo + 0.3 * (hi - lo);
  // Walk the series: a rep is an excursion above `high` bracketed by dips below `low` (or the ends).
  const reps = []; let i = 0;
  while (i < v.length) {
    while (i < v.length && !(v[i] != null && v[i] >= high)) i++;
    if (i >= v.length) break;
    let a = i; while (a > 0 && !(v[a] != null && v[a] <= low) && !(reps.length && a <= reps.at(-1).end)) a--;
    let b = i; while (b < v.length - 1 && !(v[b] != null && v[b] <= low && v[b] < high)) b++;
    let pk = a; for (let j = a; j <= b; j++) if (v[j] != null && (v[pk] == null || v[j] > v[pk])) pk = j;
    // start and end at the straightest frame on each side
    let st = a; for (let j = a; j <= pk; j++) if (v[j] != null && (v[st] == null || v[j] < v[st])) st = j;
    let en = b; for (let j = pk; j <= b; j++) if (v[j] != null && (v[en] == null || v[j] <= v[en])) en = j;
    const thr = v[pk] - PHASE_LIMITS.bottomBand * (v[pk] - Math.min(v[st], v[en]));
    let b0 = pk; while (b0 > st && v[b0 - 1] != null && v[b0 - 1] >= thr) b0--;
    let b1 = pk; while (b1 < en && v[b1 + 1] != null && v[b1 + 1] >= thr) b1++;
    if (seg[st] !== seg[en]) { i = Math.max(b, i + 1); continue; } // spans a gap: not a rep we saw
    reps.push({ start: st, end: en, rep: reps.length + 1, from: s[st].t, to: s[en].t, peak: s[pk].t,
      phases: { descent: [s[st].t, s[b0].t], bottom: [s[b0].t, s[b1].t], ascent: [s[b1].t, s[en].t] } });
    i = Math.max(b, i + 1);
  }
  return reps.length ? { reps: reps.map(({ start, end, ...r }) => r), reason: '' } : { reps: [], reason: 'No complete rep was found.' };
}
/** Which rep a time falls in (index), or -1. */
export const repAt = (reps, t) => reps.findIndex(r => t >= r.from && t <= r.to);

/* ---------------- Tracking unsure ---------------- */
const BONES = { thighL: [23, 25], thighR: [24, 26], shinL: [25, 27], shinR: [26, 28], upperArmL: [11, 13], upperArmR: [12, 14], forearmL: [13, 15], forearmR: [14, 16] };
export const UNSURE_LIMITS = Object.freeze({ lenLo: 0.65, lenHi: 1.5, jump: 0.3, kneeMax: 165, elbowMax: 165, hipMax: 150, hyper: -15, ankleAbs: 60 }); // [J]
/**
 * Frames that can't be a real body: a bone (thigh, shin, upper arm, forearm) much longer or shorter than its own
 * median over the recording, a bone length that jumps between frames, or (3D points and angle frames only) a joint
 * bent past what a body can do. Returns { flags: [bool per frame], reasons: [string|null], spans: [[i0, i1]] }.
 * These frames are drawn greyed and labelled "Tracking unsure here", never as fact.
 */
export function unsureFrames(frames) {
  const F = frames || [], flags = F.map(() => false), reasons = F.map(() => null), L = UNSURE_LIMITS;
  const flag = (i, why) => { if (!flags[i]) { flags[i] = true; reasons[i] = why; } };
  const isAng = F.some(f => f?.a);
  if (isAng) {
    F.forEach((f, i) => {
      const a = f?.a || {}, bad = (k, max) => ['L', 'R'].some(s => Number.isFinite(a[k + s]) && (a[k + s] > max || a[k + s] < L.hyper));
      if (bad('knee', L.kneeMax) || bad('elbow', L.elbowMax) || ['L', 'R'].some(s => Number.isFinite(a['hip' + s]) && (a['hip' + s] > L.hipMax || a['hip' + s] < -45))
        || ['L', 'R'].some(s => Number.isFinite(a['ankle' + s]) && Math.abs(a['ankle' + s]) > L.ankleAbs)) flag(i, 'a joint angle past what a body can do');
    });
  } else {
    const len = (f, [a, b]) => { const p = pt(f, a), q = pt(f, b); return p && q ? Math.hypot(...p.map((x, k) => x - q[k])) : null; };
    for (const [name, pair] of Object.entries(BONES)) {
      const ls = F.map(f => len(f, pair)), ok = ls.filter(x => x != null).sort((x, y) => x - y);
      if (ok.length < 5) continue;
      const med = ok[ok.length >> 1]; if (!(med > 0)) continue;
      ls.forEach((l, i) => {
        if (l == null) return;
        if (l / med < L.lenLo || l / med > L.lenHi) flag(i, `${name.replace(/[LR]$/, '')} length jumps`);
        const pl = i > 0 ? ls[i - 1] : null; if (pl != null && Math.abs(l - pl) / med > L.jump) flag(i, `${name.replace(/[LR]$/, '')} length jumps`);
      });
    }
    if (F.some(f => Array.isArray(f?.w))) for (const [joint, max] of [['knee', L.kneeMax], ['elbow', L.elbowMax]]) for (const s of ['L', 'R'])
      bendSeries(F, joint, s).forEach((p, i) => { if (p.v != null && p.v > max) flag(i, `${joint} bent past what a body can do`); });
  }
  const spans = []; flags.forEach((x, i) => { if (!x) return; if (spans.length && spans.at(-1)[1] === i - 1) spans.at(-1)[1] = i; else spans.push([i, i]); });
  return { flags, reasons, spans };
}

/** Elapsed time words: "1.23 s of 4.00 s" (true elapsed time from the first frame, never normalised). */
export const elapsedWords = (t, t0, t1) => `${((t - t0) / 1000).toFixed(2)} s of ${((t1 - t0) / 1000).toFixed(2)} s`;
