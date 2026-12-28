// Sprint form check from a side-on phone video (30–60 fps; slow motion when the phone has it).
// From the pose landmarks of each frame it finds when each foot is on the ground, then measures:
//   ground contact time, flight time, step length and step rate (and speed from them), trunk angle at each touchdown
//   (first steps vs later steps), front-side mechanics (swing thigh angle when the other foot leaves the ground),
//   heel recovery (how far the knee folds in swing) and where the foot lands relative to the hips.
// Findings map to drills in js/rundrills.js (via js/gaitplan.js). Honest precision: one video frame at 30 fps is
// 33 ms, about a third of an elite sprinter's ground contact, so contact and flight times are only shown as a rough
// guide below 100 fps. Thresholds are coaching judgement calls [J] in docs/running.md, not norms from one study.
// Pure, unit tested on synthetic landmark data (tests/sprint.test.mjs).
import { mid } from './angles.js';

// Top-speed lines shared with the combine sprint screen (js/combine/screens.js), so both screens judge the same way.
// Signed off by QK, 11 Dec 2026 (docs/norms-addbiomechanics-2026-12-11.md): trunk lean over 20° (15° flagged half the
// healthy lab runners) and foot ahead of the hips at touch-down over 0.35 leg lengths.
export const SPRINT_LEAN_DEG = 20, SPRINT_FOOT_AHEAD = 0.35;

const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const mean = a => { const s = a.filter(Number.isFinite); return s.length ? s.reduce((x, y) => x + y, 0) / s.length : NaN; };
const pct = (a, q) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.round(q * (s.length - 1)))] : NaN; };
const r0 = v => (Number.isFinite(v) ? Math.round(v) : null), r2 = v => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);
const LEG = { L: { hip: 23, knee: 25, ankle: 27, heel: 29, toe: 31 }, R: { hip: 24, knee: 26, ankle: 28, heel: 30, toe: 32 } };

/** How to film it. Shown before the camera opens. */
export const FILMING = Object.freeze([
  'Phone side-on to the lane, on a tripod or something steady, at hip height. Landscape.',
  'Stand the phone 8–10 m back from the lane, so about 10 m of track fits in the picture and the whole body is always in view.',
  'Acceleration: put the phone level with the 5 m mark and film the first 10 m from your start. Top speed: film the 20–40 m zone after a 20–30 m run-up.',
  'Use slow motion (120 or 240 fps) if your phone has it. At normal video (30 fps) ground contact is only a rough guide.',
  'Bright light, fitted clothes, nothing else moving in the background. Warm up fully first.',
]);

/** What the frame rate allows: honest wording for each number. */
export function precision(fps) {
  const ms = fps > 0 ? Math.round(1000 / fps) : null;
  if (!ms) return { ms: null, contactOk: false, text: 'Frame rate unknown, so timing is not shown.' };
  return { ms, contactOk: fps >= 100,
    text: fps >= 100 ? `Filmed at about ${Math.round(fps)} fps: each frame is ${ms} ms, so contact and flight times are a fair guide (about ±${ms} ms).`
      : `Filmed at about ${Math.round(fps)} fps: each frame is ${ms} ms, and a sprint contact lasts about 80–130 ms, so contact and flight times are a rough guide only (about ±${ms} ms). Step length, step rate and body angles are more dependable. Film in slow motion for timing.` };
}

/**
 * frames: [{ t: ms, px: 33 landmarks in pixels {x,y,v} }], side-on.
 * o.phase: 'accel' (first steps from a start) | 'maxv' (flying, at speed) | 'auto' (from how speed changes)
 * o.heightM: runner height for metres; without it lengths are in leg lengths only.
 */
export function analyseSprint(frames, { phase = 'auto', heightM = null } = {}) {
  frames = (frames || []).filter(f => f.px && [23, 24, 11, 12].every(i => f.px[i]) && [27, 28].every(i => f.px[i]?.v > 0.3));
  if (frames.length < 12) return { ok: false, reason: 'I need about a second of sprinting with your whole body in view. Film side-on from further back.' };
  const T = frames.map(f => f.t / 1000), fps = (frames.length - 1) / (T.at(-1) - T[0]);
  const hipX = frames.map(f => mid(f.px[23], f.px[24]).x), dir = Math.sign(hipX.at(-1) - hipX[0]) || 1;
  const legLen = pct(frames.map(f => (Math.hypot(f.px[23].x - f.px[27].x, f.px[23].y - f.px[27].y) + Math.hypot(f.px[24].x - f.px[28].x, f.px[24].y - f.px[28].y)) / 2), 0.9);
  const footY = (f, s) => Math.max(f.px[s.ankle].y, f.px[s.heel]?.y ?? -Infinity, f.px[s.toe]?.y ?? -Infinity);
  const ground = pct(frames.flatMap(f => [footY(f, LEG.L), footY(f, LEG.R)]), 0.95), tol = 0.035 * legLen;
  const hipV = frames.map((f, i) => i ? Math.abs(hipX[i] - hipX[i - 1]) / (T[i] - T[i - 1]) : NaN); hipV[0] = hipV[1];
  // A foot is on the ground when it is at ground level and hardly moving forwards (a swinging foot passes low but fast).
  const contacts = [];
  for (const [k, s] of Object.entries(LEG)) {
    let start = null;
    const on = frames.map((f, i) => {
      const j = Math.max(1, i), vx = Math.abs(frames[j].px[s.ankle].x - frames[j - 1].px[s.ankle].x) / (T[j] - T[j - 1]);
      return footY(f, s) >= ground - tol && vx < 0.5 * Math.max(1, hipV[i]);
    });
    for (let i = 0; i <= on.length; i++) {
      if (on[i] && start == null) start = i;
      if (!on[i] && start != null) { if (start > 0 && i < on.length) contacts.push({ leg: k, s: start, e: i - 1 }); start = null; } // clipped contacts at the edges are dropped
    }
  }
  // A foot passing low just before touchdown can look like a short extra contact: same-leg contacts closer than 60 ms merge.
  contacts.sort((a, b) => a.s - b.s);
  for (let i = contacts.length - 1; i > 0; i--) { const c = contacts[i], p = contacts.slice(0, i).reverse().find(x => x.leg === c.leg); if (p && T[c.s] - T[p.e] < 0.06) { p.e = c.e; contacts.splice(i, 1); } }
  for (let i = contacts.length - 1; i >= 0; i--) if (contacts[i].e === contacts[i].s && fps >= 90) contacts.splice(i, 1); // one frame at high fps is noise
  if (contacts.length < 3) return { ok: false, reason: 'I couldn\'t pick out at least three foot contacts. Film side-on with the phone still, and run through the whole picture.' };
  const dt = 1 / fps;
  // Contact time counts the frames on the ground (each frame stands for one frame interval).
  const steps = contacts.map((c, n) => {
    const f0 = frames[c.s], f1 = frames[c.e], s = LEG[c.leg], o = LEG[c.leg === 'L' ? 'R' : 'L'];
    const hip0 = mid(f0.px[23], f0.px[24]), sh0 = mid(f0.px[11], f0.px[12]);
    const trunk = Math.atan2(dir * (sh0.x - hip0.x), hip0.y - sh0.y) * 180 / Math.PI; // + = leaning forward
    const ahead = dir * (f0.px[s.ankle].x - hip0.x) / legLen;                          // + = foot lands in front of the hips
    const hip1 = f1.px[o.hip], kn1 = f1.px[o.knee];
    const thigh = Math.atan2(dir * (kn1.x - hip1.x), kn1.y - hip1.y) * 180 / Math.PI;   // swing thigh at toe-off, from vertical
    const next = contacts[n + 1];
    return { leg: c.leg, at: T[c.s], contact: (c.e - c.s + 1) * dt, flight: next ? Math.max(0, T[next.s] - T[c.e] - dt) : NaN,
      stepLenPx: next ? Math.abs(frames[next.s].px[LEG[next.leg].ankle].x - f0.px[s.ankle].x) : NaN, stepTime: next ? T[next.s] - T[c.s] : NaN, trunk, ahead, thigh };
  });
  // Heel recovery: the most the knee folds during each swing (180 = fully folded).
  const kneeFold = k => { const s = LEG[k]; return frames.map(f => { const a = f.px[s.hip], b = f.px[s.knee], c = f.px[s.ankle]; const v1 = [a.x - b.x, a.y - b.y], v2 = [c.x - b.x, c.y - b.y]; return 180 - Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1)))) * 180 / Math.PI; }); };
  const heelFold = Math.max(pct(kneeFold('L'), 0.95), pct(kneeFold('R'), 0.95));
  const shoulderY = median(frames.map(f => mid(f.px[11], f.px[12]).y));
  const mPerPx = heightM > 0 ? (0.779 * heightM) / Math.max(1, ground - shoulderY) : null;
  const stepTimes = steps.map(s => s.stepTime).filter(Number.isFinite), stepRate = stepTimes.length ? 1 / median(stepTimes) : NaN;
  const stepLenLeg = median(steps.map(s => s.stepLenPx / legLen)), stepLenM = mPerPx ? median(steps.map(s => s.stepLenPx)) * mPerPx : null;
  const early = steps.slice(0, Math.min(3, Math.ceil(steps.length / 2))), late = steps.slice(-Math.min(3, Math.floor(steps.length / 2) || 1));
  const speedUp = (median(late.map(s => s.stepLenPx)) - median(early.map(s => s.stepLenPx))) / (median(early.map(s => s.stepLenPx)) || 1);
  const ph = phase === 'auto' ? (speedUp > 0.15 || mean(early.map(s => s.trunk)) > 25 ? 'accel' : 'maxv') : phase;
  const m = {
    contactMs: r0(median(steps.map(s => s.contact)) * 1000), flightMs: r0(median(steps.map(s => s.flight)) * 1000), stepRate: r2(stepRate),
    stepLenLeg: r2(stepLenLeg), stepLenM: r2(stepLenM), speed: stepLenM && stepRate ? r2(stepLenM * stepRate) : null,
    trunkEarly: r0(mean(early.map(s => s.trunk))), trunkLate: r0(mean(late.map(s => s.trunk))), thighAtToeOff: r0(median(steps.map(s => s.thigh))),
    heelFold: r0(heelFold), footAhead: r2(median((ph === 'accel' ? late : steps).map(s => s.ahead))), steps: steps.length,
  };
  const P = precision(fps), findings = [];
  // Thresholds [J]: coaching ranges, deliberately loose because angles from one phone camera are about ±5–8°.
  if (ph === 'accel' && m.trunkEarly < 25) findings.push({ id: 'accelUpright', title: 'Upright too soon in the first steps', why: `Your trunk was about ${m.trunkEarly}° from upright in the first steps. In acceleration most coaches look for a clear forward lean in a straight line from head to heel, rising gradually over 10–20 m.`, fix: ['Wall drill', 'Push the ground back, not down', 'Let the lean come from the ankles, not the waist'] });
  if (ph === 'maxv' && m.trunkLate > SPRINT_LEAN_DEG) findings.push({ id: 'trunkLean', title: 'Leaning forward at top speed', why: `You leaned about ${m.trunkLate}° forward once you were up to speed. Most sprinters run close to upright at top speed.`, fix: ['Run tall: "head to the sky"', 'Hip-flexor stretch and glute work'] });
  if (Number.isFinite(m.thighAtToeOff) && m.thighAtToeOff < (ph === 'accel' ? 40 : 50)) findings.push({ id: 'frontSide', title: 'Front thigh stays low at toe-off', why: `When one foot leaves the ground the other thigh was about ${m.thighAtToeOff}° in front of vertical. Getting the knee up in front sooner gives the leg more room to strike down under the hips.`, fix: ['A-skips', 'High knees', 'Wickets'] });
  if (ph === 'maxv' && Number.isFinite(m.heelFold) && m.heelFold < 100) findings.push({ id: 'heelRecovery', title: 'Heel stays low as the leg comes through', why: `Your knee folded to about ${m.heelFold}° in swing. A tighter fold brings the leg through faster at top speed.`, fix: ['Butt kicks', 'Nordic curls for hamstring strength'] });
  if (ph === 'maxv' && m.footAhead > SPRINT_FOOT_AHEAD) findings.push({ id: 'footAhead', title: 'Foot lands ahead of the hips at speed', why: 'At top speed the foot touched down well in front of your hips, which tends to brake each step.', fix: ['B-skips', 'Straight-leg bounds', 'Ankling'] });
  if (P.contactOk && ph === 'maxv' && m.contactMs > 140) findings.push({ id: 'longContact', title: 'Long ground contacts', why: `About ${m.contactMs} ms on the ground per step at top speed. Quicker, stiffer contacts come with practice and strength.`, fix: ['Pogo hops', 'Ankling', 'Calf strength'] });
  if (!findings.length) findings.push({ ok: true, title: 'Nothing stands out', why: 'Nothing here is outside the ranges coaches usually look for. Keep the drills in your warm-up.', fix: [] });
  return { ok: true, phase: ph, fps: Math.round(fps), precision: P, metrics: m, findings, steps };
}

/* ---------- Synthetic sprinter (tests and demo) ---------- */
/**
 * Landmarks for a side-on sprinter at time t (s). Known contact, flight, step length, lean, front-side thigh angle,
 * heel fold and foot-ahead, so the analysis can be checked against them.
 */
export function simulateSprinter(t, { contact = 0.11, flight = 0.12, stepPx = 420, lean = 8, thighPeak = 70, kneeFold = 120, aheadFrac = 0.2, legPx = 240, w = 4000, h = 700 } = {}) {
  const T = legPx * 0.52, S = legPx * 0.48, stride = 2 * (contact + flight), v = stepPx / (contact + flight), ground = h * 0.9, hipY = ground - legPx * 0.9;
  const hipX = t2 => 100 + v * t2, cf = contact / stride;
  const leg = off => {
    let p = (t / stride + off) % 1; if (p < 0) p += 1;
    const tTD = t - p * stride, xTD = hipX(tTD) + aheadFrac * legPx, H = { x: hipX(t), y: hipY };
    if (p < cf) { // stance: foot pinned, knee from a two-link solve
      const A = { x: xTD, y: ground }, d = Math.min(T + S - 0.01, Math.hypot(A.x - H.x, A.y - H.y)), a = Math.acos(Math.max(-1, Math.min(1, (T * T + d * d - S * S) / (2 * T * d)))), base = Math.atan2(A.x - H.x, A.y - H.y);
      return { K: { x: H.x + T * Math.sin(base + a), y: H.y + T * Math.cos(base + a) }, A };
    }
    const s = (p - cf) / (1 - cf), peakAt = 0.62;
    const thigh = s <= peakAt ? -25 + (thighPeak + 25) * Math.sin(Math.PI / 2 * s / peakAt) : thighPeak - (thighPeak - 25) * (s - peakAt) / (1 - peakAt);
    const fold = kneeFold * Math.sin(Math.PI * Math.min(1, s / 0.8)) ** 0.7;
    const th = thigh * Math.PI / 180, sh = (thigh - fold) * Math.PI / 180, K = { x: H.x + T * Math.sin(th), y: H.y + T * Math.cos(th) };
    // The last part of the swing blends into the next touchdown point, so the foot arrives where it lands.
    const nextTD = hipX(tTD + stride / 2 * 2) + aheadFrac * legPx, fx = K.x + S * Math.sin(sh), bl = Math.max(0, (s - 0.8) / 0.2);
    return { K, A: { x: fx + (nextTD - fx) * bl * bl, y: Math.min(ground - 0.12 * legPx * Math.sqrt(Math.sin(Math.PI * s)), K.y + S * Math.cos(sh)) } };
  };
  const L = leg(0), R = leg(0.5), H = { x: hipX(t), y: hipY }, la = lean * Math.PI / 180, Sh = { x: H.x + legPx * 0.62 * Math.sin(la), y: H.y - legPx * 0.62 * Math.cos(la) };
  const pt = (o, vis = 1) => ({ x: o.x, y: o.y, v: vis }), px = Array.from({ length: 33 }, () => pt(H, 0.2));
  px[0] = pt({ x: Sh.x + 20, y: Sh.y - 50 }); px[11] = pt(Sh); px[12] = pt({ x: Sh.x + 2, y: Sh.y }); px[23] = pt(H); px[24] = pt({ x: H.x + 2, y: H.y });
  for (const [g, i] of [[L, 0], [R, 1]]) { px[25 + i] = pt(g.K); px[27 + i] = pt(g.A); px[29 + i] = pt({ x: g.A.x - 10, y: g.A.y }); px[31 + i] = pt({ x: g.A.x + 18, y: g.A.y }); }
  return px;
}
