// 14 Dec 2026 5/5 work (measurement): camera and fingertip measurement fixes that code alone can make, and an honest
// good / fair / poor label on every camera result, so a weak recording is "practice feedback" and never changes a plan.
// Each block names the fix it guards; each fails on the code before the fix. Run: node tests/measure-5of5.test.mjs
import { levelFrom, poseQuality, jitterOf, levelOf, setLevel, canDrive, practiceNote, worst } from '../js/measure-quality.js';
import { assessQuality } from '../js/measure.js';
import { runRomTest } from '../js/rom.js';
import { analyseJumps } from '../js/jump.js';
import { analyseGait, simulateWalker } from '../js/gait.js';
import { analyseSingleLegSquat } from '../js/kneetest.js';
import { fitCorrection, ppgHrv, rmssd, hrvConfidence } from '../js/hr.js';
import { BarTracker, estimate1RM, speedLabel } from '../js/vbt.js';
import * as WL from '../js/weaklinks.js';
import { LIB } from '../js/library.js';
import { readFileSync } from 'node:fs';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const G = 9.80665;
const BANNED = /accurate|validated|diagnos/i;

// ---------- 1. The label itself
check('label: all facts fine → good', levelFrom({ fps: 60, frames: 300, visibility: 0.95, clearShare: 1, jitter: 0.005 }).level === 'good');
check('label: joints hard to see → poor, with a plain reason', (q => q.level === 'poor' && /hard to see/.test(q.reasons.join())) (levelFrom({ fps: 60, frames: 300, visibility: 0.5, clearShare: 0.4 })));
check('label: partly seen → fair', levelFrom({ fps: 60, frames: 300, visibility: 0.7, clearShare: 0.95 }).level === 'fair');
check('label: timing at 30 fps → poor; 60 fps → fair; 120 fps → good', ['poor', 'fair', 'good'].every((l, i) => levelFrom({ fps: [30, 60, 120][i], frames: 300 }, 'timing').level === l));
check('label: angles at 30 fps are fine (angles need no fast frames)', levelFrom({ fps: 30, frames: 300 }, 'angle').level === 'good');
check('label: jumpy landmarks → poor', levelFrom({ jitter: 0.05 }).level === 'poor' && levelFrom({ jitter: 0.02 }).level === 'fair');
check('label: worst of several', worst('good', 'fair', 'good') === 'fair' && worst('fair', 'poor') === 'poor');
check('saved values: 0–100 recording score maps 80+/50+/under', levelOf(85) === 'good' && levelOf(60) === 'fair' && levelOf(30) === 'poor' && levelOf(null) === null && levelOf({ level: 'fair' }) === 'fair');
check('saved sets: from visibility and unjudged reps; none → unknown', setLevel({ vis: 0.92, reps: 8, unsure: 0 }) === 'good' && setLevel({ vis: 0.55, reps: 8 }) === 'poor' && setLevel({ vis: 0.9, reps: 8, unsure: 3 }) === 'fair' && setLevel({ reps: 8 }) === null);
check('only good (or unknown old data) may change a plan', canDrive('good') && canDrive(null) && !canDrive('fair') && !canDrive('poor') && !canDrive(45));
{
  const pf = practiceNote({ level: 'fair', reasons: ['some joints were only partly seen'] }), pp = practiceNote('poor');
  check('practice wording for fair and poor, none for good', /Practice feedback/.test(pf) && /partly seen/.test(pf) && /won't change your plan/.test(pf) && /Practice feedback only/.test(pp) && practiceNote('good') === '' && practiceNote(null) === '');
  check('practice wording avoids accurate / validated / diagnose', !BANNED.test(pf + pp));
}

// ---------- 2. Jitter is measured from the landmarks, not guessed
function bendFrames({ v = 0.95, noisePx = 0, n = 360 } = {}) {
  const frames = [];
  for (let i = 0; i < n; i++) {
    const t = i * (12000 / n), r = 80 * Math.max(0, Math.sin((i / n) * Math.PI * 6)) * Math.PI / 180;
    const hip = { x: 300, y: 500 }, sh = { x: 300 + 250 * Math.sin(r), y: 500 - 250 * Math.cos(r) };
    const px = Array.from({ length: 33 }, () => ({ x: 300, y: 300, v: 0.3 }));
    const L = { 11: sh, 13: { x: sh.x + 40 * Math.sin(r), y: sh.y + 120 }, 15: { x: sh.x + 60 * Math.sin(r), y: sh.y + 230 }, 23: hip, 25: { x: 300, y: 700 }, 27: { x: 300, y: 900 }, 29: { x: 285, y: 915 }, 31: { x: 340, y: 915 } };
    for (const [k, p] of Object.entries(L)) { px[+k] = { x: p.x + noisePx * gauss(), y: p.y + noisePx * gauss(), v }; px[+k + 1] = { x: p.x + 6, y: p.y + 2, v: 0.3 }; }
    frames.push({ t, px });
  }
  return frames;
}
{
  const clean = jitterOf(bendFrames(), [11, 23]), noisy = jitterOf(bendFrames({ noisePx: 8 }), [11, 23]);
  // 8 px on a 250 px torso = 3.2%; the estimate should land near it, and a clean recording near 0 despite the movement.
  check('jitter: smooth movement reads near zero', clean < 0.005, clean.toFixed(4));
  check('jitter: 8 px noise on a 250 px torso reads about 3%', noisy > 0.022 && noisy < 0.045, noisy.toFixed(4));
}

// ---------- 3. Every camera result carries the label
{
  const good = await runRomTest('trunkFlexion', bendFrames()), dim = await runRomTest('trunkFlexion', bendFrames({ v: 0.55 })), shaky = await runRomTest('trunkFlexion', bendFrames({ noisePx: 12 }));
  check('range test: clear recording → good', good.ok && good.quality?.level === 'good', JSON.stringify(good.quality));
  // dim joints (0.55) fail the 0.6 gate in the test itself, so no number at all; when there is one, it is labelled.
  check('range test: dim joints → no result, or a poor label', !dim.ok || dim.quality?.level === 'poor', JSON.stringify(dim.quality || dim.issues));
  check('range test: jittery landmarks → not good', shaky.ok && shaky.quality?.level !== 'good', JSON.stringify(shaky.quality));
  const aq = assessQuality(bendFrames(), { joints: [11, 23], minFps: 20 });
  check('recording check (assessQuality) also returns the label', aq.confidence?.level === 'good', JSON.stringify(aq.confidence));
}
function jumpFrames({ heightM = 0.40, fps = 120, mPerPx = 0.002, noisePx = 0 }) {
  const frames = []; let t = 0; const v0 = Math.sqrt(2 * G * heightM), T = 2 * v0 / G;
  const push = (dyM, crouchM = 0) => {
    const px = Array.from({ length: 33 }, () => ({ x: 360, y: 300, v: 0.95 })), lift = dyM / mPerPx, c = crouchM / mPerPx;
    px[11].y = px[12].y = 100 + c - lift; px[23].y = px[24].y = 300 + c - lift; px[25].y = px[26].y = 430 - lift; px[27].y = px[28].y = 540 - lift;
    for (const i of [29, 30, 31, 32]) px[i].y = 560 - lift;
    for (const i of [23, 24, 25, 26, 27, 28, 29, 30, 31, 32]) { px[i].y += noisePx * gauss(); px[i].x += noisePx * gauss(); }
    frames.push({ t, px }); t += 1000 / fps;
  };
  for (let i = 0; i < fps * 0.6; i++) push(0);
  for (let i = 0; i < fps * 0.5; i++) push(0, 0.25 * Math.sin(Math.PI * i / (fps * 0.5)));
  for (let i = 0; i * (1000 / fps) < T * 1000; i++) { const s = i / fps; push(v0 * s - 0.5 * G * s * s); }
  for (let i = 0; i < fps * 0.8; i++) push(0);
  return frames;
}
{
  const q = fps => analyseJumps(jumpFrames({ fps }), { mPerPx: 0.002 }).quality?.level;
  check('jump: 240 fps → good, 60 fps → fair, 30 fps → poor (timed to a frame)', q(240) === 'good' && q(60) === 'fair' && q(30) === 'poor', `${q(240)} ${q(60)} ${q(30)}`);
  const noScale = analyseJumps(jumpFrames({ fps: 120 }), {});
  check('jump without a scale (Combine, audit B3): still about 40 cm', noScale.ok && Math.abs(noScale.best.heightCm - 40) <= 1.5, `${noScale.best?.heightCm} cm`);
}
{
  const walk = fps => { const fr = []; for (let t = 0; t < 8; t += 1 / fps) fr.push({ t: t * 1000, px: simulateWalker(t, { asym: false }) }); return fr; };
  const g60 = analyseGait(walk(60)), g20 = analyseGait(walk(20));
  check('gait: result carries the label; 60 fps side-on → good', g60.ok && g60.quality?.level === 'good', JSON.stringify(g60.quality));
  check('gait: 20 fps → poor', !g20.ok || g20.quality?.level === 'poor', JSON.stringify(g20.quality || g20.reason));
}
// 25 Dec 2026 (Digital Twin brief, requirement 12): in this fixture the standing foot used to move down with the hip
// (ankle = hip + 330 px at every depth), so the leg never bent: the hip sank through the floor. The squat counter now
// needs the standing leg to shorten, so the foot stays planted at y 590. The assertion below is unchanged.
function slsFrames({ fps = 60, max = 14 } = {}) {
  const frames = []; let t = 0; const W = 720;
  const leg = (px, side, depth, deg) => {
    const [h, k, a] = side === 'L' ? [23, 25, 27] : [24, 26, 28], hip = { x: side === 'L' ? W * 0.56 : W * 0.44, y: 260 + 80 * depth }, toMid = side === 'L' ? -1 : 1, half = deg / 2 * Math.PI / 180;
    const knee = { x: hip.x + toMid * 170 * Math.tan(half), y: (hip.y + 590) / 2 }, ank = { x: knee.x - toMid * 160 * Math.tan(half), y: 590 };
    px[h] = { ...hip, v: 0.95 }; px[k] = { ...knee, v: 0.95 }; px[a] = { ...ank, v: 0.95 };
  };
  for (const side of ['L', 'R']) for (let r = 0; r < 4; r++) for (let i = 0; i < fps * 2; i++, t += 1000 / fps) {
    const d = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (fps * 2)), px = Array.from({ length: 33 }, () => ({ x: 360, y: 300, v: 0.95 }));
    px[11] = { x: W * 0.6, y: 120, v: 0.95 }; px[12] = { x: W * 0.4, y: 120, v: 0.95 };
    leg(px, side, d, max * d); const free = side === 'L' ? 'R' : 'L'; leg(px, free, 0, 0);
    const fi = free === 'L' ? [23, 25, 27] : [24, 26, 28]; px[fi[0]].y = px[side === 'L' ? 23 : 24].y; px[fi[1]].y = px[fi[0]].y + 120; px[fi[2]].y = px[fi[1]].y + 60;
    frames.push({ t, px });
  }
  return frames;
}
{
  const k = analyseSingleLegSquat(slsFrames());
  check('knee check: result carries the label', k.ok && LEVEL(k.quality), JSON.stringify(k.quality));
}
function LEVEL(q) { return !!q && ['good', 'fair', 'poor'].includes(q.level) && Array.isArray(q.reasons); }

// ---------- 4. Wording that named a cause or a verdict from one camera (audit 3.1 / 3.2)
{
  const src = ['js/gait.js', 'js/kneetest.js', 'js/lab3d.js'].map(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
  // Only user-facing strings matter; the checks look for the exact phrases the audit asked to remove.
  check('gait/knee: no "Trendelenburg sign" or "weak glute medius" cause in findings', !/title: `Hip drop[^`]*Trendelenburg/.test(src) && !/weak glute medius|glute medius weakness/.test(src));
  check('gait: no "incomplete rehab" verdict', !/incomplete rehab/.test(src));
  check('3D Lab bowling: no "within the 15° the ICC allows" verdict', !/Within the 15° the ICC allows/.test(src));
  const lines = src.split('\n').filter(l => /findings\.push|flags\.push|why:|issues\.push|notes\.push/.test(l));
  check('these files\' result text never says accurate / validated / diagnose', !lines.some(l => BANNED.test(l.replace(/not a diagnosis/g, ''))), lines.filter(l => BANNED.test(l)).join(' | ').slice(0, 200));
}

// ---------- 5. Fingertip HRV
// Audit B7: the "after correction" error is measured on pairs the fit didn't see (leave-one-out).
{
  const pairs = Array.from({ length: 12 }, (_, i) => { const ref = 20 + i * 4; return { cam: Math.round((ref * 1.1 + 4 + 6 * gauss()) * 10) / 10, ref }; });
  const f = fitCorrection(pairs);
  check('HRV correction: error reported is held out (not smaller than the in-sample fit)', f.ok && f.heldOut && f.maeAfter >= f.maeFit, `held-out ${f.maeAfter} ms vs in-sample ${f.maeFit} ms`);
  // Hand check of the held-out error on a tiny case: drop each pair, refit, correct it.
  const exact = Array.from({ length: 10 }, (_, i) => ({ cam: 30 + 3 * i, ref: 30 + 3 * i }));
  check('HRV correction: a perfect phone needs no correction (held-out error 0)', fitCorrection(exact).maeAfter === 0);
}
function ppgBeats(rrMs, noise = 0.15, fps = 60) {
  const beats = []; let tb = 0.5; for (const r of rrMs) { beats.push(tb); tb += r / 1000; }
  const out = []; let t = 0;
  while (t < tb) {
    let v = 200 + 3 * t / tb + noise * gauss();
    for (const b of beats) { const d = t - b; if (d > -0.3 && d < 0.6) v -= 2.2 * Math.exp(-((d - 0.08) ** 2) / 0.006) + 0.9 * Math.exp(-((d - 0.33) ** 2) / 0.012); }
    out.push({ t, v }); t += (1 / fps) * (0.85 + 0.3 * rnd());
  }
  return out;
}
{
  const series = amp => Array.from({ length: 80 }, (_, i) => 850 + amp * Math.sin(i / 2.2) + amp * 0.3 * gauss());
  const big = ppgHrv(ppgBeats(series(60), 0.1, 120)), small = ppgHrv(ppgBeats(series(10), 0.3, 60));
  check('HRV: each reading carries a timing-noise floor and a label', big.ok && big.floorMs > 0 && LEVEL(big.confidence), JSON.stringify({ f: big.floorMs, c: big.confidence }));
  check('HRV: a large HRV at 120 fps → good', big.confidence?.level === 'good', `${big.rmssd} ms, floor ${big.floorMs}`);
  // 28 Dec 2026: stricter. This was shown with the label "poor", but a true 5 ms read 12 to 13. Now there is no HRV, only the heart rate.
  check('HRV: a small HRV in noisy light at 60 fps → heart rate only (noise is a big share)', !small.ok && small.hrOnly && Math.abs(small.bpm - 71) <= 3, `${small.bpm} bpm, ${small.reason}`);
  check('HRV: the number itself is not adjusted (label only)', (() => { const t = series(40), r = ppgHrv(ppgBeats(t, 0.15, 60)); return r.ok && Math.abs(r.rmssd - rmssd(t)) / rmssd(t) < 0.25; })());
  check('HRV: floor share rules', hrvConfidence(40, 1, 120).confidence.level === 'good' && hrvConfidence(20, 3, 120).confidence.level === 'fair' && hrvConfidence(10, 3, 120).confidence.level === 'poor' && hrvConfidence(80, 1, 60).confidence.level === 'fair');
  const r30 = ppgHrv(ppgBeats(series(40), 0.15, 30));
  check('HRV at 30 fps is still refused (audit B8), heart rate given', !r30.ok && r30.lowFps && r30.bpm > 0);
}

// ---------- 6. "Bar speed" is bar speed only when the plate is followed (audit B4)
function barReps(source, fps = 60) {
  const bar = new BarTracker(); let t = 0; const ease = x => 0.5 - 0.5 * Math.cos(Math.PI * x), out = [];
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 0.4 * fps; i++, t += 1000 / fps) bar.push(t, 200, 0.002, source);
    for (let i = 1; i <= fps; i++, t += 1000 / fps) bar.push(t, 200 + ease(i / fps) * 250, 0.002, source);
    for (let i = 1; i <= 0.8 * fps; i++, t += 1000 / fps) bar.push(t, 200 + (1 - ease(i / (0.8 * fps))) * 250, 0.002, source);
    for (let i = 0; i < 0.3 * fps; i++, t += 1000 / fps) bar.push(t, 200, 0.002, source);
    out.push(bar.closeRep());
  }
  return out;
}
{
  const w = barReps('wrist'), p = barReps('plate'), u = barReps(undefined);
  check('wrist-followed rep is named hand speed, not bar speed', w.every(r => r && r.label === 'Hand speed (estimate)' && !r.barSpeed));
  check('plate-followed rep is bar speed', p.every(r => r && r.label === 'Bar speed' && r.barSpeed));
  check('no source given → a body point, never "Bar speed"', u.every(r => r && r.source === 'body' && r.label !== 'Bar speed'));
  check('speed labels never say accurate / validated', !BANNED.test(['plate', 'wrist', 'shoulder', 'body'].map(speedLabel).join()));
  const line = l => ({ loadKg: l, mcv: 1.3 - 0.0075 * l });
  const wristSets = [60, 80, 100].map(l => ({ ...line(l), source: 'wrist' })), plateSets = [60, 80, 100].map(l => ({ ...line(l), source: 'plate' }));
  check('1-rep max: none from wrist-speed sets', estimate1RM(wristSets, 'bench') === null);
  check('1-rep max: still from plate sets, and from older sets with no source', estimate1RM(plateSets, 'bench') && estimate1RM(wristSets.map(({ source, ...s }) => s), 'bench'));
}

// ---------- 7. Weak links: only good camera results add or clear a corrective
{
  const DAY = 864e5, NOW = Date.UTC(2026, 11, 14, 9);
  const set = (ago, extra = {}) => ({ at: NOW - ago * DAY, ex: 'bulgarian', name: LIB.bulgarian.name, reps: 8, good: 4, faults: { lu_torso: 4 }, ...extra });
  const conf = S => !!WL.confirmed(WL.collect(S, LIB, NOW), 'pelvicTilt', { now: NOW });
  check('two clear sets showing the pattern → weak link (unchanged)', conf({ profile: {}, sessions: [set(3, { vis: 0.93, unsure: 0 }), set(1, { vis: 0.9, unsure: 0 })] }));
  check('two sets the camera saw poorly → no weak link (practice feedback only)', !conf({ profile: {}, sessions: [set(3, { vis: 0.5 }), set(1, { vis: 0.55 })] }));
  check('two sets with many unjudged reps → no weak link', !conf({ profile: {}, sessions: [set(3, { vis: 0.9, unsure: 4 }), set(1, { vis: 0.9, unsure: 3 })] }));
  check('older sets with no label keep the old rule', conf({ profile: {}, sessions: [set(3), set(1)] }));
  const S = { profile: {}, sessions: [set(3, { vis: 0.5 }), set(1, { vis: 0.5 })] }; const u = WL.update(S, LIB, { nextIndex: 1, planLen: 4 }, NOW);
  check('…and nothing is added to the plan from them', !u.added?.length && !Object.keys(S.weakLinks.active).length, JSON.stringify(u.added));
  const knee = q => !!WL.confirmed(WL.collect({ profile: {}, sessions: [], knees: [{ at: NOW - DAY, L: 14, R: 6, quality: q }] }, LIB, NOW), 'kneeValgus', { now: NOW });
  check('knee check: recording score 80 drives it, 45 does not', knee(80) && !knee(45));
  const kneeL = (quality, level) => !!WL.confirmed(WL.collect({ profile: {}, sessions: [], knees: [{ at: NOW - DAY, L: 14, R: 6, quality, level }] }, LIB, NOW), 'kneeValgus', { now: NOW });
  check('knee check: a good score with a fair label does not drive it (both must allow)', kneeL(90, 'good') && !kneeL(90, 'fair'));
  const range = q => !!WL.confirmed(WL.collect({ profile: {}, sessions: [], rehab: { active: { tests: [{ at: NOW - DAY, test: 'ankleDorsiflexion', value: 20, quality: q, method: 'camera' }] } } }, LIB, NOW), 'ankleDF', { now: NOW });
  check('range test: good label drives it, poor does not', range({ level: 'good' }) && !range({ level: 'poor' }) && !range('fair'));
  const sensor = !!WL.confirmed(WL.collect({ profile: {}, sessions: [], rehab: { active: { tests: [{ at: NOW - DAY, test: 'ankleDorsiflexion', value: 20, method: 'sensor' }] } } }, LIB, NOW), 'ankleDF', { now: NOW });
  check('phone-on-limb results are not camera results: unchanged', sensor);
  const S2 = { profile: {}, sessions: [] }; WL.recordFinding(S2, { kind: 'kneeValgus', quality: 'poor', at: NOW - DAY });
  check('a finding recorded with a poor label is kept but does not drive a weak link', S2.weakLinks.findings[0].quality === 'poor' && !WL.confirmed(WL.collect(S2, LIB, NOW), 'kneeValgus', { now: NOW }));
  const S3 = { profile: {}, sessions: [], combine: { results: { slHop: { L: 20, R: 12, at: NOW - DAY, quality: 'poor' } } } };
  check('Combine single-leg jump labelled poor: no hop-gap weak link', !WL.confirmed(WL.collect(S3, LIB, NOW), 'hopAsym', { now: NOW }));
}

console.log(`\nmeasure-5of5: ${n - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
