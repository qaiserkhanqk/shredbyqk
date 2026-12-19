// Sports-performance camera checks: timing, near-side legs, single-leg jumps, sprint gates, Nordic, bowling.
// Audit 2026-12-06 (scripts in scratchpad/audit-perf): take-off/landing read early/late at 30 fps, the hidden
// far foot used for the jump, no check of which leg a single-leg jump used, the first cone crossing used for a
// flying sprint, the Nordic angle taken knee→shoulder, the Nordic break read late, and side-on bowling needing
// both hips. Every check uses synthetic frames with a known true answer.
// Run: node tests/perf-camera.test.mjs
import { analyseJumps, fitFlight, nearSide } from '../js/jump.js';
import { analyseHops, analyseFlyingSprint, analyseShuttle, analyseNordic } from '../js/combine/tests.js';
import { TESTS } from '../js/combine/combine.js';
import { SCREENS, ANALYSE } from '../js/combine/screens.js';
import { analyseBowling } from '../js/sportsbio.js';
import { slHopPair } from '../js/combine/ui.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const G = 9.80665, mPerPx = 0.45 / 200, GROUND = 1000;
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const stats = a => ({ mean: a.reduce((s, v) => s + v, 0) / a.length, min: Math.min(...a), max: Math.max(...a) });
const fmt = s => `mean ${s.mean.toFixed(2)} min ${s.min.toFixed(2)} max ${s.max.toFixed(2)}`;

// Side-on athlete facing +x. near = the leg nearest the camera (seen, v .95); the far leg is hidden (v farV, noisy).
// stand: for a single-leg jump, the leg on the floor; the other foot is held 80 px up.
function pose(liftPx, { near = 'L', farV = 0.5, farNoise = 0, stand = null, hipX = 500 } = {}) {
  const px = Array.from({ length: 33 }, () => ({ x: hipX, y: 500, v: 0.95 }));
  const y0 = GROUND - liftPx, farPar = near === "L" ? 0 : 1; // left = odd indices, so a near left leg leaves the even (right) side hidden
  const set = (i, dx, dy) => { const isFar = i >= 11 && (i % 2 === farPar); px[i] = { x: hipX + dx, y: y0 - dy, v: isFar ? farV : 0.95 }; };
  set(0, 20, 760); set(11, 0, 640); set(12, 5, 640);
  set(23, 0, 400); set(24, 5, 400); set(25, 20, 200); set(26, 25, 200);
  set(27, 0, 15); set(28, 5, 15); set(29, -15, 2); set(30, -10, 2); set(31, 40, 0); set(32, 45, 0);
  if (stand) for (const i of stand === 'L' ? [26, 28, 30, 32] : [25, 27, 29, 31]) px[i].y -= i <= 26 ? 40 : 80;
  for (let i = 11; i < 33; i++) if (i % 2 === farPar) px[i].y += farNoise * gauss();
  return px;
}
function cmj(hM, fps, phase, o = {}) {
  const T = Math.sqrt(8 * hM / G), v = G * T / 2, t0 = 1000, frames = [];
  for (let t = phase; t < 3000; t += 1000 / fps) {
    const s = (t - t0) / 1000, lift = s > 0 && s < T ? (v * s - G * s * s / 2) / mPerPx : 0;
    frames.push({ t, px: pose(lift, o) });
  }
  return frames;
}
function hops(contact, flight, fps, phase, o = {}) {
  const v = G * flight / 2, ev = []; let t = 600;
  for (let k = 0; k < 10; k++) { ev.push([t, t + flight * 1000]); t += (flight + contact) * 1000; }
  const frames = [];
  for (let tt = phase; tt < t + 600; tt += 1000 / fps) {
    let lift = 0; for (const [a, b] of ev) if (tt > a && tt < b) { const s = (tt - a) / 1000; lift = (v * s - G * s * s / 2) / mPerPx; }
    frames.push({ t: tt, px: pose(lift, o) });
  }
  return frames;
}

// ---------------- 1. take-off and landing timing at 30 fps (parabola through the airborne samples)
{
  const ns = [], sc = [];
  for (let k = 0; k < 40; k++) {
    const f = cmj(0.40, 30, k / 40 * 1000 / 30);
    const a = analyseJumps(f), b = analyseJumps(f, { mPerPx });
    if (a.best) ns.push(a.best.heightCm - 40); if (b.best) sc.push(b.best.heightCm - 40);
  }
  const s1 = stats(ns), s2 = stats(sc);
  check('timing: 40 cm jump at 30 fps, no scale, no upward bias (|mean| ≤ 0.3 cm, all within ±1 cm)', ns.length === 40 && Math.abs(s1.mean) <= 0.3 && s1.min >= -1 && s1.max <= 1, fmt(s1));
  check('timing: same with a scale', sc.length === 40 && Math.abs(s2.mean) <= 0.3 && s2.min >= -1 && s2.max <= 1, fmt(s2));
  const trueRsi = (G * 0.45 * 0.45 / 8) / 0.2, errs = [];
  for (let k = 0; k < 20; k++) { const r = analyseHops(hops(0.2, 0.45, 30, k / 20 * 1000 / 30)); errs.push(r.ok ? (r.rsi / trueRsi - 1) * 100 : 999); }
  const s3 = stats(errs);
  check('timing: hops at 30 fps, RSI within ±5% of the truth at every frame phase', s3.min >= -5 && s3.max <= 5, fmt(s3) + ' %');
  const ok60 = []; for (let k = 0; k < 20; k++) { const r = analyseHops(hops(0.2, 0.45, 60, k / 20 * 1000 / 60)); ok60.push(r.ok ? Math.abs(r.contactMs - 200) : 999); }
  check('timing: hops at 60 fps, contact within ±5 ms', Math.max(...ok60) <= 5, ok60.join(' '));
  // The helper itself: refuses too few samples and a shape that isn't a fall under gravity.
  const ts = [0, 33, 67, 100, 133, 167, 200], up = [0, 2, 6, 3, 9, 1, 0];
  check('timing: fit refuses fewer than 4 samples above 2× the threshold', fitFlight(ts, [0, 10, 25, 30, 25, 10, 0], 1, 6, 10, 20, 180) === null);
  check('timing: fit refuses a curve that opens upward', fitFlight(ts, [0, 40, 25, 20, 25, 40, 0], 1, 6, 10, 20, 180) === null && fitFlight(ts, up, 1, 6, 1, 20, 180) === null);
}

// ---------------- 2. near-side legs only for two-footed jumps and hops
{
  for (const near of ['L', 'R']) {
    const hs = []; for (let k = 0; k < 20; k++) { seed = k + 7; const r = analyseJumps(cmj(0.40, 60, k / 20 * 16.7, { near, farNoise: 8 })); hs.push(r.best ? r.best.heightCm : NaN); }
    const s = stats(hs);
    check(`near side ${near}: hidden far foot with 8 px noise doesn't move a 40 cm jump (all 39–41 cm)`, s.min >= 39 && s.max <= 41, fmt(s));
  }
  check('near side: picked from visibility of hip, knee, ankle, heel and toe', nearSide(cmj(0.4, 60, 0, { near: 'R' })) === 'R' && nearSide(cmj(0.4, 60, 0, { near: 'L' })) === 'L');
  seed = 3; const r = analyseHops(hops(0.2, 0.45, 120, 0, { near: 'R', farNoise: 8 }));
  check('near side: hops with a noisy far foot still read RSI 1.20–1.30', r.ok && r.rsi >= 1.2 && r.rsi <= 1.3, String(r.rsi));
}

// ---------------- 3. single-leg jump: measure the standing leg, and it must be the near one
{
  const good = analyseJumps(cmj(0.25, 120, 0, { near: 'L', stand: 'L', farNoise: 6 }), { singleLeg: true, side: 'L' });
  check('single leg: left leg near the camera, jumping on it → measured, about 25 cm', good.ok && good.side === 'L' && Math.abs(good.best.heightCm - 25) <= 1, JSON.stringify({ ok: good.ok, side: good.side, h: good.best?.heightCm, i: good.issues }));
  // 2026-12-10 (QK's phone: "Quality 22/100, turn side-on", no result): a far standing leg or a leg-label mix-up now
  // gives a lower-precision result with a note, measured from the lowest foot, instead of nothing.
  const far = analyseJumps(cmj(0.25, 120, 0, { near: 'L', stand: 'R' }), { singleLeg: true, side: 'R' });
  check('single leg: jumping on the far leg → still measured (about 25 cm), with a note to keep it nearest the phone', far.ok && far.side === 'R' && Math.abs(far.best.heightCm - 25) <= 1.5 && far.notes.some(n => /far side from the phone/.test(n)), JSON.stringify({ ok: far.ok, h: far.best?.heightCm, n: far.notes }));
  const wrong = analyseJumps(cmj(0.25, 120, 0, { near: 'L', stand: 'L' }), { singleLeg: true, side: 'R' });
  check('single leg: the leg named isn\'t the one on the floor → result kept for the leg named, with a check-your-leg note', wrong.ok && wrong.side === 'R' && wrong.notes.some(n => /saw your left foot on the floor, not your right/.test(n)), JSON.stringify(wrong.notes));
  const unknown = analyseJumps(cmj(0.25, 120, 0, { near: 'R', stand: 'L' }), { singleLeg: true });
  check('single leg, side not given: the standing leg is the one reported', unknown.ok && unknown.side === 'L', JSON.stringify({ ok: unknown.ok, side: unknown.side }));
  // Facing the phone at 30 fps (both legs visible, the free foot held up): a reasonable hop registers.
  const frontPose = (lift, stand) => { const px = pose(lift, { near: 'L', farV: 0.9, stand }); px[11].x = 420; px[12].x = 580; px[23].x = 460; px[24].x = 540; return px; };
  const fr = []; { const T = Math.sqrt(8 * 0.15 / G), v = G * T / 2; for (let t = 0; t < 3000; t += 1000 / 30) { const s = (t - 1000) / 1000; fr.push({ t, px: frontPose(s > 0 && s < T ? (v * s - G * s * s / 2) / mPerPx : 0, 'R') }); } }
  const front = analyseJumps(fr, { singleLeg: true, side: 'R' });
  check('single leg: facing the phone at 30 fps, a 15 cm hop registers within ±2 cm, marked lower precision', front.ok && front.lowPrecision && Math.abs(front.best.heightCm - 15) <= 2 && !front.notes.some(n => /far side/.test(n)), JSON.stringify({ ok: front.ok, h: front.best?.heightCm, i: front.issues, n: front.notes }));
  // Moving at the start (not standing still): the floor comes from the whole clip, so the jump isn't cut short.
  const mv = cmj(0.30, 30, 0).map((f, i) => i < 15 ? { ...f, px: pose(12, {}) } : f);
  const rmv = analyseJumps(mv);
  check('timing: feet off the floor during the first half second → floor from the whole clip, 30 cm jump reads 29–31 cm', rmv.ok && Math.abs(rmv.best.heightCm - 30) <= 1, JSON.stringify({ h: rmv.best?.heightCm }));
  const day = 24 * 3600 * 1000, t0 = new Date(2026, 11, 6, 10).getTime();
  const p1 = slHopPair(null, 'L', 30, t0);
  const same = slHopPair(p1, 'R', 27, t0 + 3600 * 1000);
  check('single leg: left and right on the same day are paired', same.L === 30 && same.R === 27 && same.paired, JSON.stringify(same));
  const later = slHopPair(p1, 'R', 27, t0 + day);
  check('single leg: other leg from another day is not paired; only the new side is kept', later.R === 27 && later.L == null && !later.paired && later.needs === 'L', JSON.stringify(later));
  const old = slHopPair({ L: 30, R: 28 }, 'R', 27, t0);
  check('single leg: old results with no date are not paired', old.L == null && !old.paired, JSON.stringify(old));
  check('single leg: steps say to keep the jumping leg nearest the camera', TESTS.slHop.how.some(s => /jumping leg nearest the camera/.test(s)));
}

// ---------------- 4. flying sprint and 5-0-5 gates
{
  const run = (fps, walkBack = true) => {
    const frames = [];
    for (let t = 0; t < 14000; t += 1000 / fps) {
      let x;
      if (t < 6000) x = walkBack ? 1700 - (t / 6000) * 1600 : 100; else if (t < 9000) x = 100; else x = 100 + (t - 9000) / 1000 * 1080;
      frames.push({ t, px: pose(0, { hipX: x }) });
    }
    return frames;
  };
  const r = analyseFlyingSprint(run(120), { gateA: 300, gateB: 1500 });
  check('fly10: walking back past the cones, then a 9 m/s sprint → 32.4 km/h', r.ok && Math.abs(r.kmh - 32.4) <= 0.3, `${r.kmh} km/h`);
  const rev = analyseFlyingSprint(run(120), { gateA: 1500, gateB: 300 });
  check('fly10: cones tapped in either order', rev.ok && Math.abs(rev.kmh - 32.4) <= 0.3, `${rev.kmh} km/h`);
  const walkOnly = analyseFlyingSprint(run(120).slice(0, 120 * 6), { gateA: 300, gateB: 1500 });
  check('fly10: only a walk past the cones → no result', !walkOnly.ok, JSON.stringify(walkOnly.issues));
  // 20 m version: same window scaled (1.4–5 s), 9 m/s → 2.22 s.
  const long = []; for (let t = 0; t < 6000; t += 1000 / 120) long.push({ t, px: pose(0, { hipX: 100 + t / 1000 * 1080 }) });
  const r20 = analyseFlyingSprint(long, { gateA: 300, gateB: 2700, distanceM: 20 });
  check('fly10: other distances scale the time window', r20.ok && Math.abs(r20.kmh - 32.4) <= 0.3, `${r20.kmh}`);
  // 5-0-5: walk out over the line and stand, walk back 6.5 s later (not a test), then the real out-and-back (2.4 s).
  const sh = [];
  for (let t = 0; t < 16000; t += 1000 / 120) {
    let x;
    if (t < 1000) x = 400 + t / 1000 * 400;                  // over the line at 600 (t = 500)
    else if (t < 6000) x = 800;
    else if (t < 8000) x = 800 - (t - 6000) / 2000 * 600;    // back over it (t = 7000)
    else if (t < 10000) x = 200;
    else if (t < 11200) x = 200 + (t - 10000) / 1200 * 800;  // sprint out (t = 10600)
    else if (t < 12400) x = 1000;                            // turn
    else if (t < 13600) x = 1000 - (t - 12400) / 1200 * 800; // sprint back (t = 13000)
    else x = 200;
    sh.push({ t, px: pose(0, { hipX: x }) });
  }
  const s505 = analyseShuttle(sh, { gate: 600 });
  check('5-0-5: a slow pass first doesn\'t block the real out-and-back', s505.ok && Math.abs(s505.timeS - 2.4) <= 0.05, JSON.stringify({ ok: s505.ok, t: s505.timeS, i: s505.issues }));
  check('fly10: steps say cones on your running line, 15 m or more back', TESTS.fly10.how.some(s => /line you run/.test(s)) && TESTS.fly10.how.some(s => /15 m or more/.test(s)));
}

// ---------------- 5–6. Nordic: thigh line, hips straight, break read at the right frame
{
  const D = Math.PI / 180;
  const frame = (thighDeg, hipFlex, t) => {
    const K = { x: 300, y: 900 }, th = 220, tr = 250;
    const H = { x: K.x + th * Math.sin(thighDeg * D), y: K.y - th * Math.cos(thighDeg * D) };
    const a = (thighDeg + hipFlex) * D, S = { x: H.x + tr * Math.sin(a), y: H.y - tr * Math.cos(a) };
    const px = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.9 }));
    for (const [i, p] of [[25, K], [23, H], [11, S]]) px[i] = { ...p, v: 0.95 };
    for (const [i, p] of [[26, K], [24, H], [12, S]]) px[i] = { ...p, v: 0.5 };
    return { t, px };
  };
  const rec = (fps, breakAt, hipFlex = 0) => {
    const fr = []; let ang = 0;
    for (let t = 0; t < 8000; t += 1000 / fps) {
      const s = t / 1000;
      if (s < 1) ang = 0; else if (ang < breakAt) ang = (s - 1) * 12; else ang = Math.min(90, ang + 250 / fps);
      fr.push(frame(ang, hipFlex * Math.min(1, ang / 20), t));
    }
    return fr;
  };
  const p = analyseNordic(rec(60, 35, 35));
  check('nordic: thigh at 35° with 35° hip bend reads about 35°, not 56°', p.ok && Math.abs(p.breakDeg - 35) <= 3, String(p.breakDeg));
  check('nordic: hip bend near the break → "keep your hips straight"', p.issues.includes('Keep your hips straight; bending at the hips makes the lower look easier'), JSON.stringify(p.issues));
  const straight = analyseNordic(rec(60, 50));
  check('nordic: straight hips → no hip issue', straight.ok && !straight.issues.some(s => /hips straight/.test(s)), JSON.stringify(straight.issues));
  for (const fps of [30, 60]) for (const b of [35, 50, 65]) {
    const r = analyseNordic(rec(fps, b));
    check(`nordic: break at ${b}° filmed at ${fps} fps reads within ±2°`, r.ok && Math.abs(r.breakDeg - b) <= 2, String(r.breakDeg));
  }
}

// ---------------- 8. bowling side-on: only the bowling arm and front leg need to be seen
{
  const P = (x, y, v = 1) => ({ x, y, v });
  const blank = () => Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.1 }));
  // Right-arm bowler, filmed from the front-leg (left) side: the right hip, knee and ankle are hidden (v 0.3).
  const bowler = ({ kneeAt, fps = 240, dur = 400, farV = 0.3 }) => {
    const frames = [];
    for (let i = 0; i * 1000 / fps <= dur; i++) {
      const t = i * 1000 / fps, px = blank();
      const hip = P(300, 300); px[23] = hip; px[24] = P(305, 300, farV);
      px[11] = P(300, 160); px[12] = P(305, 160);
      const land = Math.min(1, t / 150), kneeDeg = kneeAt(t) * Math.PI / 180;
      const knee = P(hip.x + 60, hip.y + 105 * land + 20 * (1 - land));
      const thighA = Math.atan2(knee.y - hip.y, knee.x - hip.x), shinA = thighA + (Math.PI - kneeDeg);
      px[25] = knee; px[27] = P(knee.x + 115 * Math.cos(shinA), Math.max(knee.y + 115 * Math.sin(shinA), 0));
      px[26] = P(260, 420, farV); px[28] = P(240, 520, farV);
      const ph = (t - 250) / 120; px[16] = P(320, 160 - 120 * Math.exp(-ph * ph)); px[15] = P(280, 260);
      frames.push({ t, px });
    }
    return frames;
  };
  const r = analyseBowling(bowler({ kneeAt: t => (t < 150 ? 170 : 165 + (t - 150) / 100 * 10) }), { arm: 'R' });
  check('bowling (Test how you move): far hip hidden side-on → still analysed', r.ok && ['braced', 'straightening'].includes(r.frontLeg), JSON.stringify(r.issues));
  const back = analyseBowling(bowler({ kneeAt: () => 170, farV: 0.3 }), { arm: 'R', view: 'back' });
  check('bowling from behind still needs both hips (side-bend uses them)', !back.ok);
}
{
  // Combine side-on bowling screen (same synthetic bowler as tests/combine-screens.test.mjs).
  const P = (x, y, v = 1) => ({ x, y, v });
  function figure({ hip, kneeL, ankleL, kneeR, ankleR, wristR, wristL }) {
    const px = Array.from({ length: 33 }, () => P(hip[0], hip[1] - 100));
    const [hx, hy] = hip; px[23] = P(hx - 1, hy); px[24] = P(hx + 1, hy);
    const s = [hx, hy - 110]; px[11] = P(s[0] - 1, s[1]); px[12] = P(s[0] + 1, s[1]); px[0] = P(s[0], s[1] - 40);
    px[25] = P(...kneeL); px[27] = P(...ankleL); px[26] = P(...kneeR); px[28] = P(...ankleR);
    px[29] = P(ankleL[0] - 6, ankleL[1] + 6); px[31] = P(ankleL[0] + 14, ankleL[1] + 6);
    px[30] = P(ankleR[0] - 6, ankleR[1] + 6); px[32] = P(ankleR[0] + 14, ankleR[1] + 6);
    px[15] = wristL ? P(...wristL) : P(s[0] - 20, s[1] + 90); px[16] = P(...wristR);
    return px;
  }
  function kneeFor(h, a, deg) {
    const dx = a[0] - h[0], dy = a[1] - h[1], L = Math.hypot(dx, dy) / 2;
    const seg = Math.max(L, L / Math.sin(deg * Math.PI / 360)), off = Math.sqrt(Math.max(0, seg * seg - L * L));
    const mx = (h[0] + a[0]) / 2, my = (h[1] + a[1]) / 2, nx = -dy / (2 * L), ny = dx / (2 * L);
    return [mx + Math.abs(nx) * off * Math.sign(nx || 1), my + ny * off * Math.sign(nx || 1)];
  }
  const bowler = ({ decoy = false, hideKneeAtRelease = false } = {}) => {
    const fps = 240, frames = []; let hx = 100; const bfcT = 0.3, ffcT = 0.5, relT = 0.62;
    for (let t = 0; t < 0.8; t += 1 / fps) {
      if (t < ffcT) hx += 6; else if (t < relT) hx += 1.5;
      const hip = [hx, 400], frontA = t < ffcT ? [hx + 120, 590] : [100 + ffcT * fps * 6 + 120, 590];
      const backA = t < bfcT ? [hx + 40, 590] : [100 + bfcT * fps * 6 - 20, 590];
      const kd = t < ffcT ? 170 : 170 - 35 * Math.min(1, (t - ffcT) / (relT - ffcT));
      // Decoy: the non-bowling (left) arm flung up high early in the run-up.
      const wristL = decoy && t > 0.1 && t < 0.14 ? [hx, 150] : null;
      const px = figure({ hip, ankleL: frontA, kneeL: kneeFor(hip, frontA, kd), ankleR: backA, kneeR: kneeFor(hip, backA, 160), wristL, wristR: [hx, t < relT ? 200 + (relT - t) * 400 : 200 + (t - relT) * 900] });
      if (hideKneeAtRelease && Math.abs(t - relT) < 0.02) px[25].v = 0.3;
      frames.push({ t: t * 1000, px });
    }
    return frames;
  };
  const ref = ANALYSE.bowlSide(bowler());
  const known = ANALYSE.bowlSide(bowler({ decoy: true }), { arm: 'R' });
  const kRel = r => r.metrics?.find(m => m.label === 'Front knee at release')?.value;
  check('bowling screen: bowling arm known → release from that wrist only', ref.ok && known.ok && kRel(known) === kRel(ref), JSON.stringify({ ref: kRel(ref), known: kRel(known), i: known.issues }));
  const hidden = ANALYSE.bowlSide(bowler({ hideKneeAtRelease: true }));
  check('bowling screen: front knee not seen at release → clear issue', !hidden.ok && /front leg/i.test(hidden.issues[0]), JSON.stringify(hidden.issues));
  check('bowling screen: steps say to film from the front-leg side', SCREENS.bowlSide.how.some(s => /front-leg side/.test(s)));
}

// ---------------- user-facing wording
{
  const words = /\b(accurate|validated|diagnos\w*|treat\w*)\b/i;
  const texts = [...TESTS.fly10.how, ...TESTS.slHop.how, ...SCREENS.bowlSide.how,
    'Keep your right leg nearest the camera and jump on it.', 'Keep your hips straight; bending at the hips makes the lower look easier'];
  check('new wording avoids "accurate", "validated", "diagnose", "treat"', texts.every(s => !words.test(s)), texts.filter(s => words.test(s)).join(' | '));
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
