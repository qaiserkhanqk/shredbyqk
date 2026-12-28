// QK, 28 Dec 2026: blood results already saved for Biological Age were asked for again by Metabolic Health ("you add
// information on one thing, and it connects to all the departments"). Made-up results.
import assert from 'node:assert/strict';
import { lgModel, metTreat } from '../js/lg-model.js';
import { readResult } from '../js/bloods.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ', name); };
const tz = 'Asia/Dubai', now = Date.parse('2026-12-28T12:00:00+04:00'), M = S => lgModel(S, { now, tz });
const row = (id, value, unit, day = '2026-10-06', x = {}) => { const at = Date.parse(`${day}T08:15:00+04:00`), r = readResult({ id, value, unit, at, now }); assert.ok(r.ok, r.error); return { ...r.entry, at, drawDate: day, draw: 'r1', drawConfirmed: false, confirmed: true, via: 'report', ...x }; };
const LIPIDS = [['tg', 110, 'mg/dL'], ['hdl', 50, 'mg/dL'], ['glucose', 90, 'mg/dL']];
const who = (rows, p = {}) => ({ profile: { sex: 'male', age: 30, ...p }, lg: {}, longevity: { bloods: rows } });
const by = S => Object.fromEntries(Object.entries(M(S).met.detail.criteria).map(([k, v]) => [k, `${v.status}/${v.by}`]));
t('an uploaded report is read straight away: no second "one blood test" question', () => { const m = M(who(LIPIDS.map(r => row(...r)))); assert.deepEqual(Object.keys(m.metLabs).sort(), ['glucose', 'hdl', 'tg']); assert.equal(m.metLabs.tg.value, 110); assert.equal(m.metLabs.tg.date, '2026-10-06'); });
t('results waiting only for the medicine answer are never called "no data"', () => { const r = M(who(LIPIDS.map(x => row(...x)))).met; assert.equal(r.status, 'needs-confirmation'); assert.equal(r.reason, 'medicine'); });
t('"no conditions, no regular medicines" from sign-up is not asked again', () => { const c = by(who(LIPIDS.map(x => row(...x)), { healthConfirmedNone: true })); assert.equal(c.tg, 'clear/value'); assert.equal(c.hdl, 'clear/value'); assert.equal(c.glucose, 'clear/value'); });
t('a skipped health question stays unknown, never "no"', () => assert.equal(metTreat(who([])).tg, undefined));
t('a declared medicine beats an old "none", and only its own check is counted from it', () => { const T = metTreat(who([], { healthConfirmedNone: true, healthFlags: ['bpMeds'] })); assert.equal(T.bp, true); assert.equal(T.tg, undefined); assert.equal(T.glucose, undefined); });
t('an answer saved on the page wins', () => assert.equal(metTreat(who([], { healthConfirmedNone: true }), { tg: true }).tg, true));
t('a high result is flagged whatever the medicine answer', () => assert.equal(by(who([row('tg', 200, 'mg/dL')])).tg, 'flagged/value'));
t('results from two reports are joined, the newest of each', () => { const m = M(who([row('tg', 110, 'mg/dL'), row('hdl', 50, 'mg/dL', '2026-10-20', { draw: 'r2' }), row('tg', 120, 'mg/dL', '2026-10-20', { draw: 'r2' })])); assert.equal(m.metLabs.tg.value, 120); assert.equal(m.metLabs.hdl.value, 50); });
t('a result more than 30 days older than the newest is left out', () => { const m = M(who([row('tg', 110, 'mg/dL', '2026-08-01', { draw: 'old' }), row('hdl', 50, 'mg/dL')])); assert.equal(m.metLabs.tg, undefined); assert.ok(m.metLabs.hdl); });
t('a value the member has not checked against the report is still never used', () => assert.equal(M(who([row('tg', 200, 'mg/dL', '2026-10-06', { confirmed: false })])).metLabs.tg, undefined));
t('two different values for one sample are still never used', () => assert.equal(M(who([row('tg', 200, 'mg/dL'), row('tg', 100, 'mg/dL')])).metLabs.tg, undefined));
t('a waist or blood pressure far from the blood test is said to be, not silently ignored', () => { const S = who(LIPIDS.map(x => row(...x)), { healthConfirmedNone: true }); S.lg.metab = { region: 'south-asian', waistCm: 85, waistDate: '2026-12-28', treat: {}, bp: { sys: 118, dia: 76, setting: 'home-protocol', date: '2026-12-28' } }; const m = M(S); assert.deepEqual(m.metFar, { waist: true, bp: true }); assert.equal(m.met.detail.criteria.waist.status, 'unknown'); });
console.log(`met-shared-bloods: ${n} passed`);
