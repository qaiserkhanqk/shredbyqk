// The movement replay checked department by department (V300 audit, phase 5, 18 Dec 2026): Everyday gym, Injury
// rehab and Performance Lab each get their own block, so a failure names the department. Pure parts only; the browser
// side is tests/replay-gap.cjs. Synthetic data only. Run: node tests/replay-departments.test.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { solvePose, solveFromAngles, angleFrames, heldWords, lighterLod, slowFrames, pickLod } from '../js/skeleton3d.js';
import { poseTimeline, compareCheck, coverage, HOLD_MS } from '../js/replay-pose.js';
import { ReplayClock, anglesTable, keyWords, romInspect, romInspectWhy } from '../js/move-ui.js';
import { dataTypeOf, DATA_TYPES, unsureFrames, bendSeries, squatPhases } from '../js/anatomy-4d.js';
import { musclesFor, muscleNote } from '../js/muscles3d.js';
import { sampleSquat3d } from '../js/move-preview.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(ROOT, 'models/skeleton/manifest.json'), 'utf8'));
let n = 0, fails = 0;
const check = (dept, name, ok, extra = '') => { n++; if (!ok) { fails++; console.log('FAIL', `[${dept}]`, name, extra); } else console.log('ok  ', `[${dept}]`, name); };
const BANNED = /\b(accurate|validated|diagnos\w*|treat|cure|unlock|elevate)\b/i;
const SAW_INSIDE = /\b(your (bones|skeleton|muscles?) (were|was|is|are) (seen|captured|scanned|measured)|muscle activation was|scan of your)\b/i;

/* ------------------------------ Everyday gym ------------------------------ */
{
  const D = 'Everyday gym', F = sampleSquat3d({ thigh: 0.5, shin: 0.4 });
  check(D, 'single camera: labelled "One camera, estimated depth"', dataTypeOf(F) === 'estimated' && DATA_TYPES.estimated === 'One camera, estimated depth');
  const k = keyWords('estimated');
  check(D, 'key: reference anatomy, measured points, estimated depth, not measured kept apart', /reference model, the same for everyone, not your own/.test(k) && /Measured: the joint points the camera tracked/.test(k) && /Estimated: depth and the turned views/.test(k) && /Not measured: your own bones, what your muscles were doing, and anything under the skin/.test(k));
  check(D, 'key: no banned words and never implies the phone saw inside the body', !BANNED.test(k) && !SAW_INSIDE.test(k));
  // Confidence labels: a joint not seen is dimmed and named; an impossible angle is flagged "tracking unsure".
  const hid = F.map((f, i) => (i > 10 && i < 14 ? { ...f, px: f.px.map((p, j) => (p && (j === 26 || j === 28) ? { ...p, visibility: 0.05 } : p)) } : f));
  const tl = poseTimeline(manifest, hid, { solve: solvePose }), p = tl.at(12);
  check(D, 'confidence: an unseen shin is dimmed and named in plain words', p.estimated.has('shankR') && heldWords(p).includes('shins'));
  const wild = F.map((f, i) => (i === 5 ? { ...f, a: { kneeL: 230 } } : f));
  check(D, 'confidence: an angle past what a body can do is flagged, not drawn as fact', unsureFrames(wild).flags[5] === true);
  const pick = musclesFor(['Quads', 'Glutes']), note = muscleNote(pick);
  check(D, 'muscle emphasis: from the exercise library, "Not measured from your set"', pick.groups.main.length === 1 && /from the exercise library/.test(note) && /Not measured from your set/.test(note));
  // Replay: a stretch with no recording is reported, never shown as the earlier pose; timestamps kept.
  const gappy = [...F.slice(0, 30), ...F.slice(30).map(f => ({ ...f, t: f.t + 5000 }))];
  const c = new ReplayClock(gappy.map(f => f.t)); c.seekTime(gappy[29].t + 2000);
  check(D, 'replay: 2 s into an unrecorded stretch the clock says so, with the original times', c.gap?.from === gappy[29].t && c.gap?.to === gappy[30].t && c.t === gappy[29].t + 2000);
  check(D, 'replay: skip lands on the next recorded frame', c.skipGap() === 30 && !c.gap);
  // Personal progress: comparing two sets is refused when part of one was not recorded.
  const curves = (n, gapAt = -1) => { const t = []; for (let i = 0; i < n; i++) t.push(+(i * 0.04 + (gapAt >= 0 && i >= gapAt ? 3 : 0)).toFixed(3)); return { t, kneeL: t.map((_, i) => 10 + 100 * Math.sin(Math.PI * i / (n - 1))) }; };
  const T = (cv, extra = {}) => ({ preset: 'squat', athleteId: 'a', report: { engine: 'E', deep: { method: 'two-camera' }, curves: cv }, ...extra });
  check(D, 'progress: two complete matching recordings may be compared', compareCheck(T(curves(40)), T(curves(40))).ok);
  check(D, 'progress: a recording with a missing stretch is not compared, and the reason is given', /was not recorded/.test(compareCheck(T(curves(40, 20)), T(curves(40))).reasons.join(' ')));
  // Low-device fallback: slow frames step down a level; the lightest level stops there; weak phones start low.
  check(D, 'low device: high → medium → low → stop', lighterLod('high') === 'medium' && lighterLod('medium') === 'low' && lighterLod('low') === null);
  check(D, 'low device: a slow median frame time is detected, a fast one is not', slowFrames(Array(30).fill(40)) && !slowFrames(Array(30).fill(16)));
  check(D, 'low device: 2 GB or 2 cores starts on the lightest skeleton', pickLod({ memoryGB: 2 }) === 'low' && pickLod({ cores: 2 }) === 'low' && pickLod({ cores: 8, memoryGB: 8 }) === 'high');
  // Text alternative: recorded frames only, gap rows, no interpolation.
  const tbl = anglesTable(gappy, { dtype: 'estimated' });
  check(D, 'table: time-indexed, says "estimated from the camera\'s points", a row for the unrecorded stretch', /<caption>Joint bend over time \(0° = straight\), estimated from the camera(&#39;|')s points/.test(tbl) && /No recording here \(5\.\d\d s\)/.test(tbl));
  const times = [...tbl.matchAll(/<tr data-t="(\d+)"/g)].map(m => +m[1]);
  check(D, 'table: every row is a recorded frame time (nothing interpolated)', times.length > 10 && times.every(t => gappy.some(f => f.t === t)));
}

/* ------------------------------ Injury rehab ------------------------------ */
{
  const D = 'Injury rehab', FR = sampleSquat3d({ thigh: 0.5, shin: 0.4 }), REC = { units: '°', level: 'good', method: 'camera' };
  const k = romInspect('kneeFlexion', { ...REC, value: 112, side: 'L' }, { frames: FR });
  check(D, 'measured ROM only: the check\'s own number is shown, labelled an estimate', k.lo === 68 && /about 112°/.test(k.label) && /estimates, not clinical measurements/.test(k.text));
  check(D, 'measured ROM only: a phone-on-limb or untagged number is never drawn on the camera replay', romInspect('kneeFlexion', { ...REC, value: 90, side: 'L', method: 'sensor' }, { frames: FR }) === null && romInspectWhy('kneeFlexion', { ...REC, value: 90, method: undefined }, { frames: FR }) === 'not a camera recording');
  check(D, 'correct side: never guessed (the viewer withholds the line without a confirmed side)', romInspect('kneeFlexion', { ...REC, value: 90 }, { frames: FR }).requireSide === true && romInspect('kneeFlexion', { ...REC, value: 90 }, { frames: FR }).side === undefined && romInspect('kneeFlexion', { ...REC, value: 90, side: 'right' }, { frames: FR }).side === undefined);
  check(D, 'quality withholding: poor or unknown recording quality draws nothing', romInspectWhy('kneeFlexion', { ...REC, value: 90, level: 'poor' }, { frames: FR }) === 'recording quality too low' && romInspectWhy('kneeFlexion', { ...REC, value: 90, level: undefined }, { frames: FR }) === 'recording quality unknown');
  // Comparison eligibility: different movement, different person, different camera set-up, missing stretch.
  const cv = { t: Array.from({ length: 40 }, (_, i) => i * 0.04), kneeL: Array.from({ length: 40 }, (_, i) => 10 + 90 * Math.sin(Math.PI * i / 39)) };
  const T = x => ({ preset: 'kneeFlexion', athleteId: 'p', report: { engine: 'E', deep: { method: 'camera' }, curves: cv }, ...x });
  check(D, 'comparison: a different movement or a different person is refused', !compareCheck(T(), T({ preset: 'hipFlexion' })).ok && !compareCheck(T(), T({ athleteId: 'q' })).ok);
  // Pauses: the person stops and steps out of view for 4 s during a check. Nothing is held across it, nothing measured.
  const paused = [...FR.slice(0, 20), ...FR.slice(20).map(f => ({ ...f, t: f.t + 4000 }))];
  const tl = poseTimeline(manifest, paused, { solve: solvePose }), after = tl.at(20);
  check(D, 'pause: the first frame after it carries nothing over (no held parts)', after.gapBefore > HOLD_MS && !Object.keys(after.held).length);
  const c = new ReplayClock(paused.map(f => f.t)); c.seekTime(paused[19].t + 1500);
  check(D, 'pause: during it the replay reports no recording rather than the last pose', !!c.gap && c.gap.ms > 4000);
  check(D, 'pause: the angle trace breaks there (series marks the gap)', coverage(paused).gaps.length === 1 && coverage(paused).gaps[0].at === 20);
}

/* ------------------------------ Performance Lab ------------------------------ */
{
  const D = 'Performance Lab', n = 50, t = Array.from({ length: n }, (_, i) => +(i * 0.04).toFixed(3));
  const curves = { t, kneeL: t.map((_, i) => 10 + 100 * Math.sin(Math.PI * i / (n - 1))), kneeR: t.map((_, i) => 12 + 95 * Math.sin(Math.PI * i / (n - 1))), hipL: t.map(() => 30), hipR: t.map(() => 30), hipRotL: t.map(() => 5) };
  const F = angleFrames(curves, ['hipRotL', 'kneeR']);
  check(D, 'server angles: labelled an angle-driven illustration', dataTypeOf(F) === 'angles' && DATA_TYPES.angles === 'Angle-driven illustration');
  const k = keyWords('angles');
  check(D, 'key: "Measured: the joint angles the server worked out from the video", not measured kept apart', /Measured: the joint angles the server worked out from the video/.test(k) && /Angles it did not send are dimmed and not measured/.test(k) && /Not measured: your own bones/.test(k) && !BANNED.test(k) && !SAW_INSIDE.test(k));
  const p = solveFromAngles(manifest, F[10]);
  check(D, 'hidden angles: a hidden knee angle is not used (shin dimmed), even though the curve has values', p.estimated.has('shankR') && !p.estimated.has('shankL'));
  check(D, 'hidden angles: the table says "not measured" for the hidden side', (() => { const tb = anglesTable(F, { dtype: 'angles' }); return /angles sent by the server/.test(tb) && /Right knee bend/.test(tb) === false && /Left knee bend/.test(tb); })());
  check(D, 'neck: no neck angle is sent, so head and neck are drawn dimmed (estimated)', p.estimated.has('neck') && p.estimated.has('head'));
  check(D, 'arms: no shoulder angle, so the upper arms are illustrative', p.illustrative.has('humerusL') && p.illustrative.has('humerusR'));
  const T = (x = {}, cv = curves) => ({ preset: 'squat', athleteId: 'a', report: { engine: 'OpenSim', deep: { method: 'two-camera' }, curves: cv }, ...x });
  const phasesOf = x => squatPhases(bendSeries(angleFrames(x.report.curves), 'knee', 'L'));
  check(D, 'matched protocol: same movement, athlete, timing, camera set-up and phases: comparable', compareCheck(T(), T(), { phasesOf }).ok, compareCheck(T(), T(), { phasesOf }).reasons.join(' '));
  check(D, 'camera compatibility: a different camera set-up is refused', /different camera set-up/.test(compareCheck(T(), { ...T(), report: { ...T().report, deep: { method: 'one-camera' } } }).reasons.join(' ')));
  check(D, 'matched protocol: a different movement is refused', /different movements/.test(compareCheck(T(), T({ preset: 'cmj' })).reasons.join(' ')));
  const half = { t, kneeL: t.map(() => 5) }; // the knee hardly bends: no complete rep
  check(D, 'phase comparison: a squat without a complete rep in both cannot be matched', /phases cannot be matched/.test(compareCheck(T(), T({}, half), { phasesOf }).reasons.join(' ')));
  const holed = { ...curves, t: t.map((x, i) => (i >= 25 ? +(x + 2).toFixed(3) : x)) };
  check(D, 'phase comparison: a trial with an unrecorded stretch is not matched', /was not recorded/.test(compareCheck(T(), T({}, holed), { phasesOf }).reasons.join(' ')));
  // Confidence: the viewer's text for server angles says they are estimates; the table states its source.
  check(D, 'confidence: data type text and the table source are explicit', /server/.test(anglesTable(F, { dtype: 'angles' })) && !/accurate|validated/i.test(anglesTable(F, { dtype: 'angles' })));
}

if (fails) { console.log(`replay-departments: ${fails} of ${n} FAILED`); process.exit(1); }
console.log(`replay-departments: ${n} checks passed`);
