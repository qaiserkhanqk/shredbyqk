// Measurement envelope (js/measure-envelope.js) and its hook in the Performance Lab report (js/perflab.js
// buildReport). Run: node tests/measure-envelope.test.mjs
import * as E from '../js/measure-envelope.js';
import * as P from '../js/perflab.js';
import * as D from '../js/deep.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const NEVER = /\baccura|\bvalidat(ed|ion) (result|measure)|\bdiagnos|\btreat|\bcure\b/i;

// ---- Envelope basics ----
const e0 = E.envelope({});
check('version stamped', e0.version === 'measure-envelope/1');
check('missing value stays null (never 0)', e0.estimate.value === null && e0.validity.state === 'withheld');
check('every block present', ['metric', 'source', 'trial', 'versions', 'visibility', 'timing', 'effectiveRate', 'calibration', 'estimate', 'uncertainty', 'validity', 'use', 'review'].every(k => k in e0));
check('unknown timing is "unknown", not fine', e0.timing.quality === 'unknown' && e0.effectiveRate === null);
check('review defaults to unreviewed', e0.review.status === 'unreviewed');

const est = E.envelope({ key: 'kneeL', value: 92.4, unit: 'deg', source: 'deep-two-phone', uncertainty: { sd: 5, basis: 'published-study prior' } });
check('a shown number is estimated, not valid', est.validity.state === 'estimated');
check('uncertainty labelled uncalibrated', est.uncertainty.method === 'uncalibrated' && est.uncertainty.sd === 5);
check('estimated may show and feed rules', est.use.display && est.use.rules);
check('no progression or change claim from an estimate', !est.use.progression && !est.use.changeClaim);

const conf = E.envelope({ key: 'kneeL', value: 90, uncertainty: { sd: 0.93, basis: 'landmark confidence' }, visibility: { landmarkConfidence: 0.93 } });
check('landmark confidence refused as error in degrees', conf.uncertainty.sd === null && /tracking score/.test(conf.uncertainty.note));
check('landmark confidence kept as visibility only', conf.visibility.landmarkConfidence === 0.93);

const fakeCal = E.envelope({ value: 90, uncertainty: { method: 'calibrated', sd: 3 } });
check('"calibrated" without interval and coverage stays uncalibrated', fakeCal.uncertainty.method === 'uncalibrated');
// 26 Dec 2026 (audit M14): "validated" now has to name the evidence it rests on, so these two carry a made-up id.
const realCal = E.envelope({ value: 90, validated: true, evidence: 'synthetic-study-1', mdc: 6, uncertainty: { method: 'calibrated', interval: [85, 95], coverage: 0.95 } });
check('valid needs calibrated uncertainty + validation evidence', realCal.validity.state === 'valid' && realCal.use.progression && realCal.use.changeClaim);
const noMdc = E.envelope({ value: 90, validated: true, evidence: 'synthetic-study-1', uncertainty: { method: 'calibrated', interval: [85, 95], coverage: 0.95 } });
check('no change claim without a detectable-change figure', noMdc.validity.state === 'valid' && !noMdc.use.changeClaim);

check('all five states reachable', ['failed', 'unsupported', 'withheld'].every(s => E.envelope({ value: 1, [s === 'withheld' ? 'hidden' : s]: true }).validity.state === s)
  && est.validity.state === 'estimated' && realCal.validity.state === 'valid');
const tw = E.envelope({ value: 120, timingWithheld: true, reason: 'Fine timing needs 120.' });
check('timing-withheld value removed and reason kept', tw.estimate.value === null && tw.validity.reason === 'Fine timing needs 120.' && !tw.use.display);

const L = E.envelope({ key: 'kneeL', value: 95, unit: 'deg' }), Rh = E.envelope({ key: 'kneeR', value: 80, hidden: true });
const bi = E.bilateral(L, Rh);
check('no left/right result with one side unseen', bi.validity.state === 'withheld' && bi.estimate.value === null);
const bi2 = E.bilateral(L, E.envelope({ key: 'kneeR', value: 90, unit: 'deg' }));
check('left/right difference when both seen', bi2.estimate.value === 5 && bi2.validity.state === 'estimated');

// ---- Deep server result -> envelopes ----
const timingGood = { version: 'deep-timing/2', fineTiming: true, truncated: false, views: [{ verifiedHz: 240, nominalHz: 240, fineTiming: { ok: true, requiredHz: 120 } }] };
const timingBad = { version: 'deep-timing/2', fineTiming: false, truncated: true, views: [{ verifiedHz: 30, nominalHz: 240, truncated: true, truncationReason: 'Only the first 1200 frames…', fineTiming: { ok: false, requiredHz: 120, reason: 'Fine timing needs at least 120 real pictures a second; this clip has about 30, so contact and flight times are withheld.' } }] };
const result = (timing, running) => ({
  engine: { name: 'Deep analysis: Two phones' },
  summary: { rows: [{ k: 'kneeL', name: 'Knee bend, left', min: 5, max: 110, range: 105, at: 104, sd: 5, level: 'good' }], asym: [], flags: [], notes: [] },
  series: { t: [0, 0.1], kneeL: [5, 110] },
  info: { frames: 120, duration: 4, trackedFraction: 0.97, ...(timing ? { timing } : {}) },
  deep: { method: 'two-camera', methodText: 'Two phones', reliability: { kneeL: { sd: 5, level: 'good', shown: true, plane: 'sagittal', sources: ['A'] }, hipRotL: { sd: 12, level: 'low', shown: false, plane: 'transverse', sources: ['B'], name: 'Hip turn, left' } },
    hidden: ['hipRotL'], events: { reps: [], running, jump: { takeoff: 1, landing: 1.4, flightS: 0.4, jumpHeightCm: 19.6, frameMs: 4.2 } } },
});
const good = E.fromDeepResult(result(timingGood, { available: true, contactMs: 118, overstrideCm: 9, shinDeg: 4 }));
check('timing summary read from info.timing', good.timing.quality === 'fine' && good.timing.effectiveHz === 240 && good.timing.version === 'deep-timing/2');
const knee = good.metrics.find(m => m.metric.key === 'kneeL');
check('row envelope: estimated, deg, two-phone, sd kept, uncalibrated', knee.validity.state === 'estimated' && knee.metric.unit === 'deg' && knee.source.kind === 'deep-two-phone' && knee.uncertainty.sd === 5 && knee.uncertainty.method === 'uncalibrated');
const turn = good.metrics.find(m => m.metric.key === 'hipRotL');
check('one-camera turning angle unsupported', turn.validity.state === 'unsupported' && turn.estimate.value === null);
const contact = good.metrics.find(m => m.metric.key === 'contactMs');
check('real 240 contact time estimated with 4.2 ms frame', contact.validity.state === 'estimated' && contact.timing.frameMs === 4.2);
const jh = good.metrics.find(m => m.metric.key === 'jumpHeightCm');
check('jump height says flight-time definition', /g t² \/ 8/.test(jh.metric.definition));

const bad = E.fromDeepResult(result(timingBad, { available: false, withheld: true, reason: timingBad.views[0].fineTiming.reason }));
const c2 = bad.metrics.find(m => m.metric.key === 'contactMs');
check('upsampled clip: contact withheld with reason, never 240', c2.validity.state === 'withheld' && /120/.test(c2.validity.reason) && bad.timing.effectiveHz === 30);
check('truncation surfaced', bad.timing.truncated === true && /part of the clip/.test(E.timingNote(bad.timing)));

const old = E.fromDeepResult(result(null, undefined));
check('older server (no timing record): unknown, not fine', old.timing.quality === 'unknown' && old.metrics.every(m => m.timing.quality !== 'fine'));
check('not a Deep result -> null', E.fromDeepResult({ summary: { rows: [] } }) === null);
check('envelopes are JSON-safe', JSON.parse(JSON.stringify(good)).metrics.length === good.metrics.length);

// ---- Wired into the Performance Lab report (additive) ----
const rep = P.buildReport(result(timingGood, { available: true, contactMs: 118, overstrideCm: 9, shinDeg: 4 }), { preset: 'sprint' });
check('report carries measurement envelopes', rep.measurement?.version === 'measure-envelope/1' && rep.measurement.metrics.length >= 3);
check('report keeps its old fields', rep.rows.some(r => r.k === 'kneeL') && rep.deep.method === 'two-camera' && rep.rows.some(r => r.k === 'contactMs'));
const repBad = P.buildReport(result(timingBad, { available: false, withheld: true, reason: 'x' }), { preset: 'sprint' });
check('withheld running never becomes a rule row', !repBad.rows.some(r => r.k === 'contactMs'));
const body3d = P.buildReport({ summary: { rows: [{ k: 'kneeL', name: 'Knee', min: 1, max: 2, range: 1 }] } });
check('non-Deep (body3d) report unchanged: no envelope', !('measurement' in body3d));

// ---- Shown to the coach ----
const ev = D.deepEvents({ info: { timing: timingBad }, deep: { events: { reps: [], jumpWithheld: { reason: 'Frames are missing between take-off and landing, so the flight time is withheld.' }, clippedReps: [{}] } } });
check('withheld jump explained', ev.some(x => x.k === 'jumpWithheld' && /missing/.test(x.text)));
check('cut-off reps and truncation explained', ev.some(x => x.k === 'clippedReps') && ev.some(x => x.k === 'truncated'));
check('no accuracy or medical wording in envelope text', !NEVER.test(JSON.stringify(good) + JSON.stringify(bad) + ev.map(x => x.text).join(' ')));

console.log(fail ? `\n${fail} FAILED` : '\nall passed');
process.exit(fail ? 1 : 0);
