// Regression tests for the 13 Dec 2026 movement review (movement.md): stationary gait, per-side step events, the stance
// label, missing 3D joints, Performance Lab eligibility, rehab range on the injured side and stale urgent
// acknowledgements. Synthetic fixtures only; they test how supplied inputs are handled, not human accuracy.
process.env.TZ = 'Asia/Dubai';
import { analyseGait, simulateWalker, NOT_WALKING } from '../js/gait.js';
import * as Lab from '../js/lab3d.js';
import * as Cal from '../js/lab3d-calib.js';
import * as Demo from '../js/lab-demo.js';
import * as Perf from '../js/perflab.js';
import { rangeProfile, adaptExercises } from '../js/rehab-range.js';
import { answersCheck } from '../js/rehab-flow.js';

let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info).slice(0, 400)); } };
const seq = (fn, n = 300) => Array.from({ length: n }, (_, i) => ({ t: i * 1000 / 30, px: fn(i / 30) }));
const titles = r => (r.findings || []).map(f => f.title).join(' | ');

/* ---- 1. Gait: a person standing still gets no result ---- */
{
  const still = () => {
    const p = Array.from({ length: 33 }, () => ({ x: 360, y: 280, v: 1 }));
    for (const [i, x, y] of [[11, 300, 130], [12, 420, 130], [23, 320, 280], [24, 400, 280], [25, 323, 400], [26, 397, 400], [27, 326, 520], [28, 394, 520]]) p[i] = { x, y, v: 1 };
    return p;
  };
  const front = analyseGait(seq(still), { mode: 'walk' });
  ok('front view, 300 identical frames: no result', front.ok === false && front.reason === NOT_WALKING, front);
  ok('front view, standing still: no steps, cadence or "well aligned"', front.steps == null && front.cadence == null && !/well aligned/.test(JSON.stringify(front)));
  ok('the abstain message says plainly that we could not see walking', /couldn't see you walking/.test(front.reason) && /Try again/.test(front.reason));
  const side = analyseGait(seq(() => simulateWalker(0.3, { asym: false })), { mode: 'walk' });
  ok('side view, one frame held for 10 s: no result', side.ok === false && /walking/.test(side.reason), side);
  const run = analyseGait(seq(still), { mode: 'run' });
  ok('running mode, standing still: no result', run.ok === false);
  // Every second frame duplicated (a 15 fps clip saved at 30 fps): still a real walk, so it is still measured.
  const dup = analyseGait(Array.from({ length: 300 }, (_, i) => ({ t: i * 1000 / 30, px: simulateWalker(Math.floor(i / 2) * 2 / 30, { asym: false }) })), { mode: 'walk' });
  ok('duplicated frames of a real walk: still measured, cadence near 109', dup.ok && Math.abs(dup.cadence - 109) < 8, dup.ok ? dup.cadence : dup.reason);
  // Front-on walking control (the alternating ankle pattern from tests/live-camera.test.mjs): still measured.
  const fw = Array.from({ length: 240 }, (_, i) => {
    const t = i / 30, p = Array.from({ length: 33 }, () => ({ x: 360, y: 280, v: 1 }));
    for (const [j, x, y] of [[11, 300, 130], [12, 420, 130], [23, 320, 280], [24, 400, 280], [25, 323, 400], [26, 397, 400], [27, 326, 520], [28, 394, 520], [29, 326, 530], [30, 394, 530], [31, 330, 535], [32, 390, 535]]) p[j] = { x, y, v: 1 };
    const s = Math.sin(2 * Math.PI * t / 1.1) * 25; for (const j of [27, 29, 31]) p[j].y += s; for (const j of [28, 30, 32]) p[j].y -= s;
    return { t: t * 1000, px: p };
  });
  const fr = analyseGait(fw, { mode: 'walk' });
  ok('front-on walking control: measured, cadence plausible (about 109)', fr.ok && fr.view === 'front' && Math.abs(fr.cadence - 109) < 10, fr.ok ? fr.cadence : fr.reason);
  ok('front-on: cadence is judged against its reference, not always true', fr.metrics.find(m => /Cadence/.test(m.label)).ok === (fr.cadence >= 100 && fr.cadence <= 125));
}

/* ---- 2. Gait: a clearly seen leg with no steps of its own gets no numbers ---- */
{
  const r = analyseGait(seq(t => { const p = simulateWalker(t, { asym: false, cycle: 0.55 }), still = simulateWalker(0.05, { asym: false }); for (const i of [24, 26, 28, 30, 32]) p[i] = still[i]; return p; }), { mode: 'walk' });
  const sl = r.metrics.find(m => m.label === 'Step length');
  ok('far leg visible but never steps: step length not marked acceptable', r.ok && sl.ok !== true && /^– \/ –$/.test(sl.value), sl);
  ok('far leg visible but never steps: says no steps were found for it', /No steps found for your right leg/.test(titles(r)), titles(r));
  ok('far leg visible but never steps: no left/right comparison, no all-clear', !r.metrics.some(m => m.si > 0) && !/Balanced|well matched/.test(JSON.stringify(r.findings)) && r.legs === 'L');
  // Control: both legs walking normally keep both sides.
  const both = analyseGait(seq(t => simulateWalker(t, { asym: true })), { mode: 'walk' });
  ok('both legs walking: both sides measured and compared', both.legs === 'both' && /Uneven steps/.test(titles(both)));
}

/* ---- 6. Gait: the stance label and the verdict agree ---- */
{
  const r = analyseGait(Array.from({ length: 240 }, (_, i) => ({ t: i / 30 * 1000, px: simulateWalker(i / 30, { asym: false, farVis: 1 }) })), { mode: 'walk' });
  const st = r.metrics.find(m => m.label === 'Stance time'), [lo, hi] = st.norm.match(/(\d+)–(\d+)%/).slice(1).map(Number);
  const vals = st.value.split(' / ').map(Number), avg = (vals[0] + vals[1]) / 2;
  ok('a stance value outside the shown reference is never marked in range', !(avg < lo || avg > hi) || st.ok !== true, st);
  ok('outside the shown reference: no "Balanced, efficient gait" beside it', !(avg < lo || avg > hi) || !/Balanced, efficient/.test(titles(r)), titles(r));
  ok('inside the camera margin: says so plainly', !(avg > hi && avg <= hi + 3) || /within the camera margin/.test(titles(r)), titles(r));
  ok('the label states the camera margin that is applied', /margin/.test(st.norm), st.norm);
}

/* ---- 3. Two-camera lab: a joint no camera saw is not measured ---- */
for (const mode of ['multi', 'calibration']) {
  const run = hide => {
    const pair = Demo.demoVideos({ valgus: 0, twist: 0 });
    if (hide) for (const f of pair.front.frames) f.lm[25].v = 0;
    const rec = (mode === 'multi' ? Lab.reconstructMulti : Cal.reconstructCalibrated)([{ ...pair.side, pos: 'side', lag: 0 }, { ...pair.front, pos: 'front', lag: 0.5 }]);
    return { rec, rep: Lab.report(rec, { preset: 'squat' }) };
  };
  const c = run(false), h = run(true), row = (rep, k) => rep.rows.find(r => r.key === k);
  ok(`${mode}: control squat still measures the left knee`, row(c.rep, 'kneeL').measured && row(c.rep, 'kneeL').max > 80 && !c.rep.flags.length, c.rep.flags);
  ok(`${mode}: hidden front left knee has no coordinates (not 0)`, h.rec.frames.every(f => !Number.isFinite(f.P[25].x) && f.P[25].v === 0));
  ok(`${mode}: hidden left knee is "not measured", with no angle`, row(h.rep, 'kneeL').measured === false && row(h.rep, 'kneeL').max == null && row(h.rep, 'valgusL').measured === false);
  ok(`${mode}: no left/right difference or knees-in number from the hidden knee`, !h.rep.flags.some(f => /Knee alignment|Knee bend|Knees moving in/.test(f)) && !h.rep.asym.some(a => /Knee/.test(a.name)), h.rep.flags);
  ok(`${mode}: the right knee is still measured`, row(h.rep, 'kneeR').measured === true);
  ok(`${mode}: the report lists what wasn't measured`, h.rep.notMeasured.includes('Knee bend, left'));
  const sum = Lab.summary(h.rep, {}), csv = Lab.toCSV(h.rec, h.rep);
  ok(`${mode}: history keeps "not measured", not 0`, sum.rows.find(r => r.k === 'kneeL').max === null && sum.notMeasured?.length > 0);
  ok(`${mode}: CSV leaves unknown cells empty (no 0, no NaN)`, !/NaN/.test(csv));
}

// Calibrated path proper (the camera angles still solve from the body): the left knee drops out of the front view for
// the last 70% of the clip. Frames with only one camera on it have no coordinates, and the knee is not measured.
{
  const pair = Demo.demoVideos({ valgus: 0, twist: 0 }), n = pair.front.frames.length;
  pair.front.frames.forEach((f, i) => { if (i >= n * 0.3) f.lm[25].v = 0; });
  const rec = Cal.reconstructCalibrated([{ ...pair.side, pos: 'side', lag: 0 }, { ...pair.front, pos: 'front', lag: 0.5 }]), rep = Lab.report(rec, { preset: 'squat' });
  const seen = rec.frames.filter(f => Number.isFinite(f.P[25].x)).length;
  ok('calibrated cameras: still calibrated from the body', rec.info.calib.method === 'body', rec.info.calib);
  ok('calibrated cameras: frames with one camera on the knee have no coordinates', seen > 0 && seen < rec.frames.length * 0.5 && rec.frames.filter(f => !Number.isFinite(f.P[25].x)).every(f => f.P[25].v === 0), seen);
  ok('calibrated cameras: knee seen in under half the clip is not measured', rep.rows.find(r => r.key === 'kneeL').measured === false && !rep.flags.some(f => /Knee/.test(f)), rep.rows.find(r => r.key === 'kneeL'));
}

/* ---- 4. Performance Lab: one eligibility check for headlines, drills and release ---- */
{
  const now = Date.parse('2026-12-01T12:00:00Z'), row = { k: 'kneeL', name: 'Left knee', max: 55, min: 20, at: 55 };
  const go = result => { const report = Perf.buildReport(result), draft = Perf.draftFor(report, { now }); return { heads: Perf.keyNumbers(report), draft, errs: Perf.checkDraft(draft) }; };
  const empty = go({ summary: { rows: [] }, info: { trackedFraction: 0 } });
  ok('empty rows, nothing tracked: no positive lines, no drills', empty.draft.findings.length === 0 && empty.draft.retake === true, empty.draft);
  ok('empty rows: the release check refuses it', empty.errs.some(e => /retake/.test(e)), empty.errs);
  const hidden = go({ summary: { rows: [row] }, deep: { hidden: ['kneeL'], reliability: { kneeL: { shown: false } } } });
  ok('hidden knee row: no headline number', hidden.heads.length === 0, hidden.heads);
  ok('hidden knee row: no finding or drills, release refused', hidden.draft.findings.length === 0 && hidden.errs.length > 0, hidden.draft);
  const noKey = go({ summary: { rows: [{ ...row, at: null }] } });
  ok('missing key moment: the maximum is not used in its place', noKey.heads.length === 0 && !noKey.draft.findings.some(f => f.rule === 'shallowSquat'), noKey);
  ok('missing key moment: no positive lines, release refused', noKey.draft.findings.length === 0 && noKey.errs.some(e => /key moment/.test(e)), noKey.errs);
  // A finding a coach keeps that rests on a hidden measurement is caught by the release check.
  const bad = { findings: [{ rule: 'shallowSquat', text: 'Squat deeper.', drills: [], metrics: ['kneeL'] }], retestAt: now + 1, unusable: ['kneeL'] };
  ok('release check catches a finding built on a hidden measurement', Perf.checkDraft(bad).some(e => /reliable enough/.test(e)));
  // Eligible control: a usable shallow squat still gets its finding and drills.
  const good = go({ summary: { key: { label: 'Deepest point', t: 1 }, rows: [row, { ...row, k: 'kneeR', name: 'Right knee' }] } });
  ok('eligible control: headline and shallow-squat finding with drills', good.heads.length === 2 && good.draft.findings.some(f => f.rule === 'shallowSquat' && f.drills.length > 0) && !good.errs.length, good);
}

/* ---- 5. Rehab: never inherit the injured side's range from the other side ---- */
{
  const cond = { tests: ['kneeFlexion'] };
  const prof = (tests, injured, skipped = []) => rangeProfile(cond, tests, { injured, skipped })[0];
  const first = p => adaptExercises([['squat', 'sample']], [p]).list[0][0];
  const rOnly = prof([{ test: 'kneeFlexion', side: 'R', value: 135 }], 'L');
  ok('injured left, only a right reading: left stays not measured, cautious', !rOnly.measured && rOnly.level === 'limited' && rOnly.value == null && first(rOnly) === 'sitToStand', rOnly);
  const lOnly = prof([{ test: 'kneeFlexion', side: 'L', value: 135 }], 'R');
  ok('mirrored: injured right, only a left reading: right stays not measured', !lOnly.measured && lOnly.level === 'limited', lOnly);
  const skip = prof([{ test: 'kneeFlexion', side: 'L', value: 135 }, { test: 'kneeFlexion', side: 'L', skipped: true }], 'L', ['kneeFlexion']);
  ok('a later skipped left test does not reuse the earlier reading', !skip.measured && skip.level === 'limited' && skip.skipped === true, skip);
  const skipR = prof([{ test: 'kneeFlexion', side: 'R', value: 135 }, { test: 'kneeFlexion', side: 'L', skipped: true }], 'L');
  ok('a later skipped left test does not reuse an earlier right reading', !skipR.measured && skipR.level === 'limited', skipR);
  const skipNoList = prof([{ test: 'kneeFlexion', side: 'L', value: 135 }, { test: 'kneeFlexion', side: 'L', skipped: true }], 'L');
  ok('a skip record alone (no skipped list) still supersedes the earlier reading', !skipNoList.measured, skipNoList);
  const low = prof([{ test: 'kneeFlexion', side: 'L', value: 45 }], 'L');
  ok('control: a low left reading stays limited', low.measured && low.level === 'limited' && low.value === 45);
  const both = prof([{ test: 'kneeFlexion', side: 'L', value: 130 }, { test: 'kneeFlexion', side: 'R', value: 135 }], 'L');
  ok('control: both sides measured, the injured side sets the level and the % compares them', both.measured && both.side === 'L' && both.value === 130 && both.lsi === 96, both);
  const later = prof([{ test: 'kneeFlexion', side: 'L', skipped: true }, { test: 'kneeFlexion', side: 'L', value: 130 }], 'L');
  ok('control: a new reading after a skip counts again', later.measured && later.value === 130, later);
}

/* ---- 5b. An urgent acknowledgement from an earlier day is asked again ---- */
{
  const at = Date.parse('2026-12-01T12:00:00Z'), rec = level => ({ at, info: { flagAck: { at, level, hits: ['synthetic warning'] } } });
  ok('urgent "I understand" from yesterday: asked again', answersCheck(rec('urgent'), { now: at + 864e5 }).ask === true);
  ok('emergency "I understand" from yesterday: asked again', answersCheck(rec('emergency'), { now: at + 864e5 }).ask === true);
  ok('urgent "I understand" earlier the same day: not re-asked within that day', answersCheck(rec('urgent'), { now: at + 3600e3 }).ask === false);
  ok('no warning sign, answered yesterday: still fresh (unchanged)', answersCheck({ at, info: {} }, { now: at + 864e5 }).ask === false);
}

console.log(`review-move-1213: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
