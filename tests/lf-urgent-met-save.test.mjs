/**
 * Launch fixes, Team A (26 Dec 2026): N5. Every Metabolic Health save logged a "met history" TypeError, from a block that
 * called helpers js/lg-history.js had replaced. Synthetic record. Run in Asia/Dubai and Asia/Karachi.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as LG from '../js/lg-model.js';
import * as LUI from '../js/lg-ui.js';
import * as H from '../js/lg-history.js';
import { activityGate } from '../js/activity-gate.js';
import { localDate } from '../js/lg-core.js';
let n = 0, bad = 0; const t = (name, fn) => { try { fn(); n++; console.log('ok', name); } catch (e) { bad++; console.log('FAIL', name, '·', e.message.split('\n')[0]); } };
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone, now = Date.now(), day = localDate(now, tz);
const form = { '#lg4Region': 'south-asian', '#lg4MWaist': '92', '#lg4MWaistD': day, '#lg4Sys': '195', '#lg4Dia': '125', '#lg4BpSet': 'clinic', '#lg4BpD': day };
function saveOnce(S, input = form) {
  const h = { innerHTML: '', querySelector: k => (k in input ? { value: input[k] } : null) }, warned = [], held = [], real = console.warn;
  console.warn = (...a) => warned.push(a.map(String).join(' '));
  try { LUI._resetView(); LUI.renderLgFour(h, { S, now, tz, save: () => held.push(activityGate(S, { now }).exercise === false) }); h.onclick({ target: { closest: k => (k === 'button' ? { dataset: { lg4met: '1' } } : null) } }); } finally { console.warn = real; }
  return { warned, held };
}
const person = () => ({ profile: { age: 35, sex: 'male' }, food: { log: [] }, longevity: { bloods: [] } });
t('a save logs no warning', () => assert.deepEqual(saveOnce(person()).warned, []));
t('a save keeps exactly one dated reading and one dated count; saving the same again adds nothing', () => {
  const S = person(); for (let i = 0; i < 2; i++) {
    saveOnce(S); const bp = H.bpHistory(S, { now: Date.now(), tz }); assert.equal(bp.length, 1); assert.equal(bp[0].date, day); assert.equal(bp[0].sys, 195); assert.equal(bp[0].dia, 125);
    const rows = H.metEarlier(S, (X, o) => LG.lgModel(X, o).met, { now: Date.now(), tz }); assert.equal(rows.length, 1); assert.equal(rows[0].date, day); assert.ok(rows[0].n > 0);
  } });
t('the urgent check runs before the save: exercise is already held when the record is written', () => assert.deepEqual(saveOnce(person()).held, [true]));
t('an ordinary reading is saved the same way and holds nothing', () => { const S = person(), r = saveOnce(S, { ...form, '#lg4Sys': '118', '#lg4Dia': '76' }); assert.deepEqual(r, { warned: [], held: [false] }); assert.equal(H.bpHistory(S, { now: Date.now(), tz }).length, 1); });
t('no call to a helper that js/lg-core.js no longer has', () => { const ui = readFileSync(new URL('../js/lg-ui.js', import.meta.url), 'utf8'); assert.ok(!/L\.(bpRow|keepDated|repeatsLast)|lg4fituse/.test(ui)); });
console.log(`lf-urgent-met-save: ${n} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
