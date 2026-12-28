// 28 Dec 2026: the lab range printed beside a saved result is in that result's own unit (it was in the stored unit, so a
// normal haemoglobin of 14.6 g/dL stood beside "130–170"). Every test in the app, in every unit it accepts.
//   node tests/blood-range-unit.test.mjs
import assert from 'node:assert/strict';
import { MARKERS, readResult, show } from '../js/bloods.js';
import { bloodRow } from '../js/studio-health-data.js';
import { answer, askRef } from '../js/askqk.js';
import { organResults } from '../js/organ-results.js';
import { ORGAN_FLAGS } from '../js/organs.js';
const at = Date.parse('2026-10-06T08:00:00Z'), now = Date.parse('2026-12-28T06:00:00Z');
const row = (id, value, unit, labLow, labHigh) => { const r = readResult({ id, value: String(value), unit, labLow, labHigh, at, now }); assert.ok(r.ok, `${id} ${unit}: ${r.error}`); return bloodRow({ ...r.entry, via: 'report', confirmed: true }, { now, sex: 'male' }); };
assert.equal(row('hb', 14.6, 'g/dL', 13, 17).ref, '13–17 (your lab)');
assert.equal(row('creat', 0.98, 'mg/dL', 0.7, 1.3).ref, '0.7–1.3 (your lab)');
assert.equal(row('ldl', 138, 'mg/dL', '', 100).ref, 'up to 100 (your lab)');
assert.equal(row('hdl', 48, 'mg/dL', 40, '').ref, '40 and above (your lab)');
assert.equal(row('glucose', 104, 'mg/dL', 70, 99).ref, '70–99 (your lab)'); assert.equal(row('glucose', 104, 'mg/dL', 70, 99).where, 'above');
// The Organs list prints the same limits.
{ const r = readResult({ id: 'creat', value: '0.98', unit: 'mg/dL', labLow: 0.7, labHigh: 1.3, at, now }); const S = { profile: { sex: 'male' }, longevity: { bloods: [{ ...r.entry, resultId: 'x1', via: 'report', confirmed: true }] } };
  const p = organResults('kidneys', S, { now, flags: { ...ORGAN_FLAGS, organViews: true } }).tests[0].points[0]; assert.equal(p.value, 0.98); assert.equal(`${p.range.lo}–${p.range.hi}`, '0.7–1.3'); }
// Muhammad's answer about a result: every number in the unit on the report.
{ const r = readResult({ id: 'hdl', value: '42', unit: 'mg/dL', labLow: 40, at, now }), e = { ...r.entry, resultId: 'h1', via: 'report', confirmed: true }, S = { profile: { sex: 'male' }, longevity: { bloods: [e] } };
  const a = answer(S, askRef('result', 'h1'), { now, allowSensitive: true }), all = JSON.stringify(a); assert.ok(/40 and above mg\/dL/.test(all) && /38\.7 \(men\)/.test(all) && !/mmol/.test(all), all.slice(0, 700)); }
let n = 0;
for (const m of MARKERS) for (const u of m.units) {
  const [a, b] = m.plausible.map(x => show(m, u, x)), lo = +(Math.min(a, b) + Math.abs(b - a) * 0.2).toPrecision(2), hi = +(Math.min(a, b) + Math.abs(b - a) * 0.6).toPrecision(2), v = +(Math.min(a, b) + Math.abs(b - a) * 0.4).toPrecision(2);
  if (!(lo < v && v < hi)) continue; const r = row(m.id, v, u, lo, hi), [x, y] = r.ref.replace(' (your lab)', '').split('–').map(Number);
  assert.ok(Math.abs(x - lo) <= Math.max(0.51, lo * 0.05) && Math.abs(y - hi) <= Math.max(0.51, hi * 0.05), `${m.id} ${u}: printed ${lo}–${hi}, shown ${r.ref}`); assert.ok(!/\d\.\d{3,}/.test(r.ref), `${m.id} ${u}: ${r.ref}`); assert.equal(r.where, 'within'); n++;
}
console.log(`blood-range-unit: all pass (${n} test and unit pairs)`);
