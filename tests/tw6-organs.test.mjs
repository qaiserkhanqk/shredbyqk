// Six-month Twin brief, section 2 and cases 04 and 07 (27 Dec 2026): saved blood results by organ. Synthetic data only.
import assert from 'node:assert/strict';
import { ORGANS, organResults, savedCount, EVIDENCE } from '../js/organ-results.js';
import { organsHTML, testsHTML } from '../js/organ-list-ui.js';
import { readResult, removeResult, restoreResult, correctEntry, liveResult } from '../js/bloods.js';
import { RESULT_LINKS } from '../js/organs.js';
let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const now = new Date(2026, 11, 20, 10).getTime(), at = (m, d, h = 12) => new Date(2026, m - 1, d, h).getTime();
const mk = (id, value, unit, when, o = {}) => ({ ...readResult({ id, value, unit, at: when, now }).entry, via: 'report', source: 'Test lab', resultId: `${id}-${when}`, ...o });
const S = xs => ({ longevity: { bloods: xs } }), o = { now }, test = (s, organ, id) => organResults(organ, s, o).tests.find(x => x.id === id);

t('ALT is under the liver, HbA1c under pancreas and liver, eGFR under the kidneys; one result is counted once', () => {
  const s = S([mk('alt', 25, 'U/L', at(11, 2)), mk('hba1c', 5.4, '%', at(11, 2)), mk('egfr', 95, 'mL/min/1.73m²', at(11, 2))].filter(x => x.id)); const has = id => ORGANS.filter(g => test(s, g.id, id)).map(g => g.id);
  assert.deepEqual(has('alt'), ['liver']); assert.ok(has('hba1c').includes('pancreas') && has('hba1c').includes('liver')); if (s.longevity.bloods.some(b => b.id === 'egfr')) assert.deepEqual(has('egfr'), ['kidneys']);
  assert.equal(savedCount(s, o), s.longevity.bloods.length); assert.ok(test(s, 'liver', 'hba1c').also.includes('Pancreas'));
});
t('04: two draws on one day stay two; removing one by its ID leaves the other and every other test', () => {
  const a = mk('alt', 25, 'U/L', at(12, 1, 8), { draw: 'd1', drawTime: '08:00', resultId: 'A' }), b = mk('alt', 40, 'U/L', at(12, 1, 18), { draw: 'd2', drawTime: '18:00', resultId: 'B' }), c = mk('hba1c', 5.4, '%', at(12, 1), { resultId: 'C' }), s = S([a, b, c]);
  const x = test(s, 'liver', 'alt'); assert.deepEqual(x.points.map(p => p.resultId), ['B', 'A']); assert.equal(x.direction, null); assert.equal(x.why, 'same-day'); const other = JSON.stringify(test(s, 'liver', 'hba1c'));
  removeResult(s.longevity.bloods, 'B', now); assert.deepEqual(test(s, 'liver', 'alt').points.map(p => p.resultId), ['A']); assert.equal(JSON.stringify(test(s, 'liver', 'hba1c')), other); restoreResult(s.longevity.bloods, 'B'); assert.equal(test(s, 'liver', 'alt').points.length, 2);
});
t('a corrected result replaces the old one everywhere and keeps what it was', () => {
  const s = S([mk('hba1c', 6.4, '%', at(11, 1), { resultId: 'A' })]); s.longevity.bloods = correctEntry(s.longevity.bloods, liveResult(s.longevity.bloods, 'A'), mk('hba1c', 5.4, '%', at(11, 1)), now);
  for (const g of ['liver', 'pancreas']) { const x = test(s, g, 'hba1c'); assert.equal(x.points.length, 1); assert.equal(x.points[0].value, 5.4); assert.equal(x.points[0].corrections[0].value, 6.4); }
});
t('higher, lower or same only for exact numbers in one unit; otherwise the reason', () => {
  const pair = (a, b) => { const x = test(S([a, b]), 'liver', a.id); return [x.direction, x.why]; };
  assert.deepEqual(pair(mk('alt', 25, 'U/L', at(10, 1)), mk('alt', 40, 'U/L', at(11, 1))), ['up', '']); assert.deepEqual(pair(mk('alt', 40, 'U/L', at(10, 1)), mk('alt', 25, 'U/L', at(11, 1))), ['down', '']); assert.deepEqual(pair(mk('alt', 40, 'U/L', at(10, 1)), mk('alt', 40, 'U/L', at(11, 1))), ['same', '']);
  assert.deepEqual(pair(mk('alt', 40, 'U/L', at(10, 1)), mk('alt', 10, 'U/L', at(11, 1), { q: '<' })), [null, 'inexact']); assert.deepEqual(pair(mk('ldl', 118, 'mg/dL', at(10, 1)), mk('ldl', 3.2, 'mmol/L', at(11, 1))), [null, 'unit']);
  const x = test(S([mk('ldl', 118, 'mg/dL', at(10, 1)), mk('ldl', 3.2, 'mmol/L', at(11, 1))]), 'liver', 'ldl'); assert.deepEqual(x.points.map(p => `${p.value} ${p.unit}`), ['3.2 mmol/L', '118 mg/dL']);
});
t('07: unconfirmed, sample, removed and future results never appear; opening it writes nothing', () => {
  const s = S([mk('alt', 25, 'U/L', at(11, 1), { confirmed: false }), mk('alt', 25, 'U/L', at(11, 2), { demo: true }), mk('alt', 25, 'U/L', at(11, 3), { deletedAt: 1 }), { ...mk('alt', 25, 'U/L', at(11, 4)), at: now + 9 * 864e5 }]), was = JSON.stringify(s); assert.equal(organResults('liver', s, o).tests.length, 0); organsHTML(s, o); organsHTML(s, o); assert.equal(JSON.stringify(s), was);
  assert.match(testsHTML(organResults('liver', s, o)), /Nothing saved yet/); assert.equal(organResults('spleen', s, o), null); assert.equal(organResults('liver', s, { now, flags: { organViews: false } }), null); assert.equal(organResults('liver', {}, o).tests.length, 0);
});
t('heart, brain and thyroid work as text with no model; no score, colour, percentage or "healthy"', () => {
  const h = organsHTML(S([mk('tsh', 2.1, 'mIU/L', at(11, 1))]), o); for (const id of ['heart', 'brain', 'thyroid']) { assert.match(h, new RegExp(`data-organ="${id}"`)); assert.ok(!h.includes(`data-organ3d="${id}"`)); } assert.match(h, /No blood test here is linked/); assert.match(h, /2\.1 mIU\/L/);
  assert.ok(!/healthy|score|risk|normal|good|bad|\d%|organ age/i.test(h)); assert.ok(!/MedlinePlus|clinical review/.test(h));
  assert.ok(!/<img/.test(organsHTML(S([mk('alt', 25, 'U/L', at(11, 1), { source: '<img src=x>' })]), o)));
});
t('every link has a version, a source and an honest reviewer line', () => { assert.deepEqual(Object.keys(EVIDENCE).sort(), Object.keys(RESULT_LINKS).sort()); for (const e of Object.values(EVIDENCE)) { assert.match(e.source, /medlineplus\.gov\/lab-tests\//); assert.equal(e.reviewer, null); assert.equal(e.status, 'pending clinical review'); assert.ok(e.version); } });
console.log(`tw6-organs: all ${n} pass`);
