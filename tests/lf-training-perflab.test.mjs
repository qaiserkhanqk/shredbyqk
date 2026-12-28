// 26 Dec 2026, launch fixes, Team C (audit M12 M13 M14, and the skin page's activity check from A06). Synthetic data only.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { profile } from '../js/combine/combine.js';
import { nextStep, jumpCheck } from '../js/combine/flow.js';
import * as PF from '../js/perflab.js';
import * as ME from '../js/measure-envelope.js';
let n = 0; const t = (name, fn) => { fn(); n++; };
const NOW = Date.parse('2026-12-26T09:00:00Z');

/* ---------- M12 ---------- */
const jumper = age => ({ sport: 'football', age, sex: 'm', results: { cmj: { value: 30, at: NOW } } });
t('ages 15, 16 and 17: no adult score, band, limiter or extra work, and the words say under 18', () => {
  for (const age of [15, 16, 17, 17.9]) {
    const c = jumper(age), r = nextStep(c, 'cmj'), p = profile(c);
    assert.equal(r.score, null); assert.equal(r.band, null); assert.equal(r.offer, null); assert.equal(r.limiterLine, ''); assert.match(r.meaning, /\(under 18\)/); assert.ok(!/under 16/.test(r.meaning));
    assert.ok(p.youth && p.qualities.every(q => q.score == null) && !p.limiter && !p.strengths.length); // what the result card and both exports read
  }
});
t('control: at 18 the adult guide band still shows', () => { const r = nextStep(jumper(18), 'cmj'); assert.ok(r.score != null && r.band); assert.ok(!/under 18/.test(r.meaning)); });
t('the export and copy text name a band only from that same empty score', () => {
  const ui = readFileSync(new URL('../js/combine/ui.js', import.meta.url), 'utf8');
  assert.ok(!/scoreTest/.test(ui)); assert.match(ui, /q\?\.score != null \? e\(bandName\(q\.score\)\) : '–'/); assert.match(ui, /q\.score != null \? ` \(\$\{bandName\(q\.score\)\}\)` : ''/);
});
t('a very low jump at 16 or 17 is still sent back for a retest, without the word adult', () => { assert.match(jumpCheck('cmj', 6.7, { age: 17 }), /hasn't been saved/); assert.ok(!/adult/.test(jumpCheck('cmj', 6.7, { age: 17 }))); assert.match(jumpCheck('cmj', 6.7, { age: 30 }), /adult/); });

/* ---------- M13 ---------- */
const row = (k, name, at, x = {}) => ({ k, name, min: 5, max: at + 5, range: at, at, ...x });
const result = x => ({ summary: { key: { label: 'Deepest point', t: 1 }, rows: [row('kneeL', 'Left knee', 32, x), row('kneeR', 'Right knee', 95), row('trunkLean', 'Trunk lean', 30)], asym: [{ name: 'Knee bend', left: 32, right: 95, diff: 63, pct: 66 }] },
  series: { t: [0, 1, 2], kneeL: [5, 32, 5], kneeR: [5, 95, 5], valgusL: [1, 2, 3] }, deep: { method: 'one-camera', reliability: {}, hidden: [] } });
t('a row marked not measured keeps the mark and loses its number everywhere', () => {
  const r = PF.buildReport(result({ measured: false }), { preset: 'squat' }), k = r.rows[0];
  assert.equal(k.measured, false); assert.deepEqual([k.min, k.max, k.range, k.at], [null, null, null, null]);
  assert.equal(PF.usable(r, 'kneeL'), false); assert.equal(PF.metricValue(r, 'kneeL'), null); assert.ok(!PF.keyNumbers(r).some(x => x.k === 'kneeL'));
  assert.equal(r.sides.length, 0); assert.equal(r.curves.kneeL, undefined); assert.equal(PF.atKneeBend(r, 'valgusL'), null);
  const d = PF.draftFor(r); assert.ok(d.unusable.includes('kneeL')); assert.ok(!d.findings.some(f => /shallow|asym/i.test(f.rule) || /32/.test(f.text + f.why)));
  assert.equal(r.measurement.metrics.find(m => m.metric.key === 'kneeL').use.display, false);
  assert.equal(PF.usable(JSON.parse(JSON.stringify(r)), 'kneeL'), false); // saved and read back
});
t('only one row, not measured: a retake, no drills', () => { const r = PF.buildReport({ summary: { rows: [row('kneeL', 'Left knee', 32, { measured: false })] } }, { preset: 'squat' }), d = PF.draftFor(r); assert.ok(d.retake && !d.findings.length && !PF.keyNumbers(r).length); });
t('control: the same clip without the mark keeps its numbers, comparison and drills', () => { const r = PF.buildReport(result({}), { preset: 'squat' }); assert.equal(PF.metricValue(r, 'kneeL'), 32); assert.equal(r.sides.length, 1); assert.ok(PF.draftFor(r).findings.some(f => f.drills.length)); assert.ok(!('measured' in r.rows[0])); });
t('a bowling elbow flag rests on the bowling arm: gone when that elbow was not measured', () => {
  const b = m => PF.buildReport({ summary: { rows: [row('elbowR', 'Right elbow', 20, m)], flags: ['Bowling elbow opens about 20 degrees', 'Other'] } }, { preset: 'bowling', arm: 'R' }).flags;
  assert.deepEqual(b({ measured: false }), ['Other']); assert.equal(b({}).length, 2);
});

/* ---------- M14 ---------- */
const good = { value: 90, validated: true, evidence: 'synthetic-study-1', mdc: 6, uncertainty: { method: 'calibrated', interval: [85, 95], coverage: 0.95 } };
t('malformed calibration never unlocks progression or a change claim', () => {
  const un = u => ({ ...good, uncertainty: { ...good.uncertainty, ...u } });
  const bad = [un({ interval: [] }), un({ interval: [85] }), un({ interval: [85, 90, 95] }), un({ interval: [95, 85] }), un({ interval: [90, 90] }), un({ interval: [85, Infinity] }), un({ interval: null }), un({ coverage: 2 }), un({ coverage: 95 }), un({ coverage: 0 }), un({ coverage: 1 }), un({ coverage: -0.9 }), un({ coverage: NaN }),
    { ...good, mdc: -2 }, { ...good, mdc: 0 }, { ...good, mdc: null }, { ...good, evidence: undefined }, { ...good, evidence: ' ' }, { ...good, evidence: {} }, { ...good, validated: 'yes' }];
  for (const b of bad) { const e = ME.envelope(b); assert.ok(!e.use.progression && !e.use.changeClaim, JSON.stringify(b)); assert.ok(e.use.display); }
  assert.equal(ME.envelope(bad[0]).validity.state, 'estimated'); assert.equal(ME.envelope(bad[0]).uncertainty.method, 'uncalibrated');
});
t('control: a complete record still opens both', () => { for (const evidence of ['synthetic-study-1', { id: 'synthetic-study-1' }]) { const e = ME.envelope({ ...good, evidence }); assert.ok(e.validity.state === 'valid' && e.use.progression && e.use.changeClaim); } });

t('the skin page is given today\'s activity check, like the scalp, heart and gut pages', () => { const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'); for (const f of ['initSkinCheck', 'initScalp', 'initVitals', 'initGut']) { const i = app.indexOf(f + '({'); assert.ok(i > 0, f); assert.match(app.slice(i, i + 1500), /gate: \(\) => gateNow\(\)/, f); } });
console.log(`lf-training-perflab: ${n} checks passed`);
