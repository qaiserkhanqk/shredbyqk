// 25 Dec 2026 (Digital Twin brief, section 04): a department's urgent finding closes exercise and step promotion
// through the one activity gate, gives no private detail away, and is cleared only by that department or by the
// member's record of a doctor's clearance.
import assert from 'node:assert/strict';
import { setUrgent, clearUrgent, urgentOpen, doctorHold, clearByDoctor, HOLD_TEXT, cleared } from '../js/exercise-safety.js';
import { activityGate } from '../js/activity-gate.js';
let n = 0; const t = (name, f) => { f(); n++; };
const now = Date.UTC(2026, 11, 25, 8);
t('no record, no hold', () => { const S = {}; assert.equal(doctorHold(S), false); assert.equal(activityGate(S, { now }).exercise, true); });
t('an urgent blood finding closes exercise and steps', () => {
  const S = {}; assert.equal(setUrgent(S, 'bloods', { now }), true); assert.equal(setUrgent(S, 'bloods', { now }), false);
  const g = activityGate(S, { now }); assert.equal(g.exercise, false); assert.equal(g.steps, false); assert.equal(g.reason, 'doctor'); assert.equal(g.text, HOLD_TEXT);
});
t('the general line names no marker, value or department', () => {
  const S = {}; setUrgent(S, 'bloods', { now }); const g = activityGate(S, { now });
  assert.ok(!/blood|potassium|glucose|pressure|pregnan/i.test(g.text));
  assert.deepEqual(Object.keys(S.profile.exSafety.urgent.bloods).sort(), ['at', 'level']);
});
t('an unknown department cannot open a hold', () => { const S = {}; assert.equal(setUrgent(S, 'anything', { now }), false); assert.equal(doctorHold(S), false); });
t('one department clearing leaves another open', () => {
  const S = {}; setUrgent(S, 'bloods', { now }); setUrgent(S, 'bp', { now, level: 'emergency' });
  assert.equal(clearUrgent(S, 'bloods', now), true); assert.deepEqual(urgentOpen(S), ['bp']); assert.equal(doctorHold(S), true);
  assert.equal(clearUrgent(S, 'bp', now), true); assert.equal(doctorHold(S), false); assert.equal(clearUrgent(S, 'bp', now), false);
});
t('a new urgent finding ends an earlier clearance; a doctor clearance lifts it', () => {
  const S = { profile: { healthFlags: ['exerciseCleared'], exSafety: { clearedAt: 1 } } };
  setUrgent(S, 'bp', { now }); assert.equal(cleared(S), false); assert.equal(S.profile.exSafety.clearedAt, undefined);
  assert.equal(clearByDoctor(S, now, '2026-12-25'), true); assert.equal(doctorHold(S), false); assert.equal(cleared(S), true);
});
console.log(`urgent-sources: all ${n} pass`);
