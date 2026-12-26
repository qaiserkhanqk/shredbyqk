// One rule for "about the same" across the blood screens (five-star roadmap, Longevity gap 9, 25 Dec 2026).
// Before: an arrow said "same" within 2% while "How your results are moving" and the day plan said "steady" within 5%,
// so a 3% move was "up" on one card and "steady" on the next. Now every reader uses js/bloods.js SAME_SHARE (5%, [J]).
// Run: TZ=Asia/Dubai node tests/bloods-same.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as B from '../js/bloods.js';
import * as BP from '../js/bloodsplan.js';
import { reportModel } from '../js/bloodreport.js';
import { summaryModel, SAME } from '../js/doctor-summary.js';

let n = 0, fail = 0;
const t = (name, f) => { try { f(); n++; console.log(`ok   ${name}`); } catch (e) { fail++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n')[0]}`); } };
const now = Date.parse('2026-12-25T08:00:00Z'), D = 864e5;
const lab = (id, value, unit, lo, hi, ago = 0) => { const r = B.readResult({ id, value, unit, labLow: lo, labHigh: hi, at: now - ago * D }); assert.ok(r.ok, r.error); return { ...r.entry, confirmed: true }; };
const pair = (a, b) => ({ profile: { sex: 'male', age: 40 }, longevity: { bloods: [lab('ldl', a, 'mmol/L', 0, 3, 120), lab('ldl', b, 'mmol/L', 0, 3, 5)] } });
const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const code = f => src(f).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');

t('the one line is 5% of the earlier value', () => { assert.equal(B.SAME_SHARE, 0.05); });
t('sameAs: inside the line is the same, the line itself is the same, beyond it is not', () => {
  assert.equal(B.sameAs(4.0, 4.12), true); assert.equal(B.sameAs(4.0, 3.88), true);
  assert.equal(B.sameAs(100, 105), true); assert.equal(B.sameAs(100, 95), true);
  assert.equal(B.sameAs(100, 105.1), false); assert.equal(B.sameAs(100, 94.9), false);
});
t('moveDir: same, up, down; it never says better or worse', () => {
  assert.equal(B.moveDir(4.0, 4.1), 'same'); assert.equal(B.moveDir(4.0, 4.5), 'up'); assert.equal(B.moveDir(4.0, 3.5), 'down');
  assert.equal(B.moveDir(0, 0), 'same'); assert.equal(B.moveDir(0, 1), 'up'); assert.equal(B.moveDir(-2, -2.05), 'same');
});

/* A 3% rise (4.00 → 4.12): the case the two old rules disagreed on. */
t('3% up: "Changed since your last report" says about the same', () => {
  const ch = B.changesSinceLast(pair(4.0, 4.12).longevity.bloods, 'male'); assert.equal(ch.items[0].dir, 'same');
});
t('3% up: the report for the sample says about the same', () => {
  const S = pair(4.0, 4.12), m = reportModel(S, null, { now }); assert.equal(m.rows.find(r => r.id === 'ldl').direction, 'same');
});
t('3% up: the one page for the doctor says about the same', () => {
  const dm = summaryModel(pair(4.0, 4.12), { now }), row = [...dm.flagged, ...dm.within, ...dm.noRange].find(r => r.id === 'ldl'); assert.equal(row.direction, 'about the same');
});
t('3% up: "How your results are moving" says steady', () => { assert.equal(BP.trajectory(pair(4.0, 4.12).longevity.bloods, 'ldl', 'male').dir, 'steady'); });
t('3% up: the day plan\'s blood signal says flat', () => { assert.equal(BP.getBloodsSignals(pair(4.0, 4.12), now).find(x => x.id === 'ldl').trend, 'flat'); });

/* A 10% rise: every reader says it moved. */
t('10% up: every reader says up (or worsening against the lab\'s range)', () => {
  const S = pair(4.0, 4.4);
  assert.equal(B.changesSinceLast(S.longevity.bloods, 'male').items[0].dir, 'up');
  assert.equal(reportModel(S, null, { now }).rows.find(r => r.id === 'ldl').direction, 'up');
  const dm = summaryModel(S, { now }); assert.equal([...dm.flagged, ...dm.within, ...dm.noRange].find(r => r.id === 'ldl').direction, 'up');
  assert.equal(BP.trajectory(S.longevity.bloods, 'ldl', 'male').dir, 'worsening');
  assert.equal(BP.getBloodsSignals(S, now).find(x => x.id === 'ldl').trend, 'up');
});
t('10% down: every reader says down', () => {
  const S = pair(4.0, 3.6);
  assert.equal(B.changesSinceLast(S.longevity.bloods, 'male').items[0].dir, 'down');
  assert.equal(reportModel(S, null, { now }).rows.find(r => r.id === 'ldl').direction, 'down');
  assert.equal(BP.getBloodsSignals(S, now).find(x => x.id === 'ldl').trend, 'down');
});

/* No second line anywhere. */
t('the trend constant and the doctor-summary constant are the shared one', () => { assert.equal(BP.TRAJ.steady, B.SAME_SHARE); assert.equal(SAME, B.SAME_SHARE); });
t('no blood file keeps its own 2% line', () => {
  for (const f of ['bloods.js', 'bloods-ui.js', 'bloodreport.js', 'doctor-summary.js', 'bloodsplan.js', 'bloodsplan-ui.js', 'bloodreport-ui.js', 'bloodchart.js', 'hormones-ui.js'])
    assert.ok(!/\*\s*0\.02\b|<\s*0\.02\b|=\s*0\.02\b/.test(code(f)), f);
});
t('the two arrows on the Bloods page use the shared rule', () => { assert.equal((code('bloods-ui.js').match(/B\.moveDir\(prev\.si, r\.entry\.si\)/g) || []).length, 2); });
t('the rule is labelled as our judgement, with the source for the idea and the date it was opened', () => {
  const s = src('bloods.js'), at = s.indexOf('export const SAME_SHARE'), note = s.slice(at - 1600, at);
  assert.match(note, /\[J\] OUR JUDGEMENT/); assert.match(note, /PMID 21958344/); assert.match(note, /10\.1515\/CCLM\.2011\.733/); assert.match(note, /25 Dec 2026/);
  assert.match(note, /never decides a band, an alert or a plan change/);
});
t('the rule does not touch an urgent line: a 3% move past the urgent limit is still urgent', () => {
  const S = { profile: { sex: 'male', age: 40 }, longevity: { bloods: [lab('k', 6.4, 'mmol/L', 3.5, 5.1, 30), lab('k', 6.5, 'mmol/L', 3.5, 5.1, 1)] } };
  assert.equal(B.moveDir(6.4, 6.5), 'same'); assert.equal(BP.urgentFindings(S, now).length, 1);
});

console.log(`bloods-same: ${n} passed, ${fail} failed`); if (fail) process.exit(1);
