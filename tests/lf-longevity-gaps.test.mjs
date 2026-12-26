// 26 Dec 2026, two safety gaps found by the Longevity review (both fixes only make the app more careful; no new limit):
//  1. an adult held for a very high reading lost the hold by recording a pregnancy or a birth, because the app does not
//     judge blood pressure in those stages and "not judged" was read as "nothing open";
//  2. a member who skipped the chest-pain and fainting questions could still start a physical test.
// Run: node tests/lf-longevity-gaps.test.mjs
import assert from 'node:assert/strict';
import * as H from '../js/lg-history.js';
import { syncBpUrgent } from '../js/lg-model.js';
import { urgentOpen, clearUrgent, safetyAnswered } from '../js/exercise-safety.js';
import { activityGate } from '../js/activity-gate.js';
import * as P from '../js/lg-physical.js';
const now = Date.parse('2026-12-26T10:00:00Z'), tz = 'Asia/Karachi', day = '2026-12-26';
const adult = () => ({ profile: { sex: 'female', gender: 'woman', age: 34, exSafety: { answeredAt: now - 1e6 } }, sessions: [] });
const read = (S, sys, dia, at = now, date = day) => { H.saveMetab(S, { region: null, waistCm: null, waistDate: null, treat: {}, bp: { sys, dia, setting: null, date } }, { now: at, tz }); syncBpUrgent(S, { now: at, tz }); };
const held = S => urgentOpen(S).includes('bp');
{ const S = adult(); read(S, 195, 125); assert.ok(held(S), 'held as an adult');
  S.profile.pregnant = true; syncBpUrgent(S, { now: now + 6e4, tz }); assert.ok(held(S), 'recording a pregnancy does not lift the hold'); assert.equal(activityGate(S, { now: now + 6e4, tz }).exercise, false);
  read(S, 200, 126, now + 12e4); assert.ok(held(S), 'another very high reading keeps it');
  read(S, 118, 76, now + 18e4); assert.ok(held(S), 'in pregnancy a lower reading does not end it either (Longevity chat, 26 Dec: the app does not judge readings there)');
  clearUrgent(S, 'bp', now + 24e4); syncBpUrgent(S, { now: now + 25e4, tz }); assert.ok(!held(S), 'a doctor\'s clearance does'); }
{ const S = adult(); read(S, 195, 125); clearUrgent(S, 'bp', now + 1e4); syncBpUrgent(S, { now: now + 2e4, tz }); assert.ok(!held(S), 'cleared by a doctor');
  S.profile.pregnant = true; syncBpUrgent(S, { now: now + 6e4, tz }); assert.ok(!held(S), 'a doctor\'s clearance of the same reading still counts');
  delete S.profile.pregnant; syncBpUrgent(S, { now: now + 9e4, tz }); assert.ok(!held(S), '…and after the stage changes back'); }
{ const S = adult(); S.profile.pregnant = true; read(S, 195, 125); assert.ok(!held(S), 'unchanged and waiting for a clinician: a first reading in pregnancy shows the note, not a hold'); }
{ const ok = { steady: true }, S = adult(); assert.ok(safetyAnswered(S)); assert.notEqual(P.mayStart(S, { now, tz }).why, 'safety-check', 'control: answered');
  S.profile.exSafety = { skippedAt: now }; const r = P.mayStart(S, { now, tz }); assert.equal(r.ok, false); assert.equal(r.why, 'safety-check'); assert.match(r.text, /health profile/);
  delete S.profile.exSafety; assert.equal(P.mayStart(S, { now, tz }).ok, false, 'never asked is not permission'); }
console.log('lf-longevity-gaps: all pass');
