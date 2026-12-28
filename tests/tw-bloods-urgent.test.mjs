// 25 Dec 2026 (Digital Twin brief 07.01): blood results and urgency.
//   Potassium 6.5 mmol/L or more is urgent (it was "above 6.5", so exactly 6.5 raised nothing) and closes exercise.
//   Glucose under 54 mg/dL (3.0 mmol/L) is urgent for everyone; 54 to 69 with diabetes or a glucose-lowering medicine
//   asks for a review. An old urgent result with a newer usable one is dated history, never a fresh emergency and
//   never erased. Unconfirmed and conflicting values ask for a check and never open the hold.
// Sources in js/bloods.js: UK Kidney Association hyperkalaemia guideline; ADA Standards of Care, section 6.
import assert from 'node:assert/strict';
import * as B from '../js/bloods.js';
import * as BP from '../js/bloodsplan.js';
import { alertModel, alertsHTML } from '../js/bloodalerts-ui.js';
import { activityGate } from '../js/activity-gate.js';
import { urgentOpen, clearByDoctor } from '../js/exercise-safety.js';

let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const now = Date.parse('2026-12-25T08:00:00Z'), D = 864e5;
const profile = { age: 31, sex: 'female', heightCm: 165, weightKg: 60, trainDays: 4, healthConfirmedNone: true };
const make = (bloods = [], extra = {}) => ({ profile: { ...profile, ...extra }, longevity: { bloods }, food: { log: [] } });
const lab = (id, value, unit, lo, hi, ago = 0, more = {}) => {
  const r = B.readResult({ id, value, unit, labLow: lo, labHigh: hi, at: now - ago * D });
  assert.ok(r.ok, r.error); return { ...r.entry, confirmed: true, ...more };
};
const K = (v, ago = 0, more = {}, unit = 'mmol/L') => lab('k', v, unit, 3.5, 5.1, ago, more);
const G = (v, ago = 0, unit = 'mg/dL') => lab('glucose', v, unit, unit === 'mg/dL' ? 70 : 3.9, unit === 'mg/dL' ? 99 : 5.5, ago);
const diabetic = { healthConfirmedNone: false, healthFlags: ['diabetes', 'insulin'] };
const state = S => { BP.update(S, now); const g = activityGate(S, { now }); return { hold: urgentOpen(S).includes('bloods'), exercise: g.exercise, steps: g.steps, alerts: alertModel(S, { now }) }; };
const level = (e, ctx) => B.assess(e, 'female', ctx).level;

/* ---------- potassium ---------- */
t('potassium 6.4: review, no urgent alert, exercise stays open', () => {
  const S = make([K(6.4)]), s = state(S);
  assert.equal(level(K(6.4)), 'review'); assert.equal(s.hold, false); assert.equal(s.exercise, true);
  assert.equal(BP.urgentFindings(S, now).length, 0);
  assert.match(B.assess(K(6.4), 'female').text, /doctor/i);
});
t('potassium 6.5 (the boundary): urgent, alert, exercise and steps closed', () => {
  const S = make([K(6.5)]), s = state(S);
  assert.equal(level(K(6.5)), 'urgent'); assert.equal(s.hold, true); assert.equal(s.exercise, false); assert.equal(s.steps, false);
  assert.ok(alertsHTML(S, { now }).length > 0); assert.equal(BP.holdActive(S.bloodPlan, now), true);
});
t('potassium 6.6: urgent and exercise closed (it alerted before, but exercise stayed open)', () => {
  const s = state(make([K(6.6)])); assert.equal(s.hold, true); assert.equal(s.exercise, false);
});
t('potassium in mEq/L reads the same as mmol/L', () => {
  assert.equal(level(K(6.5, 0, {}, 'mEq/L')), 'urgent'); assert.equal(level(K(6.4, 0, {}, 'mEq/L')), 'review');
  assert.equal(state(make([K(6.5, 0, {}, 'mEq/L')])).exercise, false);
});
t('potassium with no lab range still reaches the urgent line', () => {
  const r = B.readResult({ id: 'k', value: 6.5, unit: 'mmol/L', at: now }); assert.ok(r.ok);
  const e = { ...r.entry, confirmed: true }; assert.equal(level(e), 'urgent'); assert.equal(state(make([e])).exercise, false);
});
t('positive controls: a normal potassium and a mildly high one open nothing', () => {
  assert.ok(['within', 'optimal'].includes(level(K(4.2)))); assert.equal(state(make([K(4.2)])).exercise, true);
  assert.equal(level(K(5.6)), 'outside'); assert.equal(state(make([K(5.6)])).exercise, true);
  assert.equal(level(K(2.4)), 'urgent'); // the low line is unchanged
});
t('the gate record holds no marker, value or symptom', () => {
  const S = make([K(6.8)]); state(S);
  assert.deepEqual(Object.keys(S.profile.exSafety.urgent.bloods).sort(), ['at', 'level']);
  assert.ok(!/potassium|6\.8|mmol/i.test(JSON.stringify(S.profile.exSafety)));
  assert.ok(!/potassium|glucose|blood/i.test(activityGate(S, { now }).text));
});

/* ---------- an unconfirmed value, a conflict, a duplicate, a correction ---------- */
t('an unconfirmed 6.8 asks for a check and opens no hold', () => {
  const S = make([K(6.8, 0, { confirmed: false, source: 'scan' })]), s = state(S);
  const a = BP.safetyAlertsFor(S, now);
  assert.equal(a.length, 1); assert.equal(a[0].kind, 'verify'); assert.equal(a[0].reason, 'unconfirmed'); assert.match(a[0].text, /Check this Potassium value against your report/);
  assert.equal(BP.urgentFindings(S, now).length, 0); assert.equal(s.hold, false); assert.equal(s.exercise, true);
});
t('two different values for one sample are a conflict: check, not an emergency, no hold', () => {
  const a = K(6.8), b = { ...K(4.4), at: a.at }; const S = make([a, b]), s = state(S);
  const al = BP.safetyAlertsFor(S, now);
  assert.ok(al.every(x => x.kind !== 'urgent')); assert.ok(al.some(x => x.kind === 'verify' && x.reason === 'conflict'));
  assert.equal(s.hold, false);
});
t('the same value saved twice is one urgent finding, not two holds', () => {
  const a = K(6.8), S = make([a, { ...a }]); const s = state(S);
  assert.equal(s.hold, true); assert.equal(urgentOpen(S).filter(x => x === 'bloods').length, 1);
});
t('a correction from 6.8 to 4.8 lifts the hold and keeps the old value as superseded history', () => {
  const old = K(6.8), S = make([old]); assert.equal(state(S).exercise, false);
  S.longevity.bloods = B.correctEntry(S.longevity.bloods, old, K(4.8), now);
  const s = state(S); assert.equal(s.hold, false); assert.equal(s.exercise, true);
  assert.equal(S.longevity.bloods.length, 2); assert.ok(S.longevity.bloods.some(e => e.value === 6.8 && e.superseded));
});

/* ---------- history: dated and reconciled, never a fresh emergency, never erased ---------- */
t('a 400-day-old 6.8 with a newer 4.2: history with both dates, no emergency wording, no hold, nothing erased', () => {
  const S = make([K(6.8, 400), K(4.2)]), s = state(S), al = BP.safetyAlertsFor(S, now);
  assert.equal(al.length, 1); assert.equal(al[0].kind, 'history'); assert.equal(al[0].newer.value, 4.2); assert.ok(['within', 'optimal'].includes(al[0].newerLevel));
  assert.match(al[0].text, /20 Nov 2025/); assert.match(al[0].text, /25 Dec 2026/); assert.match(al[0].text, /kept as history/);
  const html = alertsHTML(S, { now });
  assert.ok(!/emergency department today|ambulance|998|1122/i.test(html)); assert.match(html, /Earlier result, kept as history/); assert.match(html, /6\.8/); assert.match(html, /4\.2/);
  assert.equal(s.hold, false); assert.equal(s.exercise, true);
  assert.equal(S.longevity.bloods.length, 2); assert.ok(S.longevity.bloods.every(e => !e.superseded));
  assert.equal(alertsHTML(S, { now, where: 'today' }), '', 'history is not a Today banner');
});
t('a newer result that is still urgent keeps the hold; the older one is its history', () => {
  const S = make([K(6.8, 30), K(6.6)]), s = state(S), al = BP.safetyAlertsFor(S, now);
  assert.deepEqual(al.map(a => a.kind), ['urgent', 'history']); assert.equal(al[0].entry.value, 6.6); assert.equal(s.exercise, false);
});
t('an old urgent result with NO newer one is dated, not worded as today, and still holds', () => {
  const S = make([K(6.8, 400)]), s = state(S), a = BP.urgentFindings(S, now)[0];
  assert.equal(a.recent, false); assert.match(a.text, /is from 20 Nov 2025 and no newer one is saved/);
  assert.ok(!/go to an emergency department today/i.test(a.text)); assert.match(a.text, /If you feel unwell now/);
  assert.equal(s.exercise, false);
});
t('a result from this fortnight is worded as current; day 14 is in, day 15 is dated', () => {
  assert.equal(BP.urgentFindings(make([K(6.8, 14)]), now)[0].recent, true);
  assert.equal(BP.urgentFindings(make([K(6.8, 15)]), now)[0].recent, false);
  assert.equal(B.URGENT_RECENT_DAYS, 14);
});
t('a newer normal result clears a hold that was open', () => {
  const S = make([K(6.8, 3)]); assert.equal(state(S).exercise, false);
  S.longevity.bloods.push(K(4.4)); const s = state(S);
  assert.equal(s.hold, false); assert.equal(s.exercise, true); assert.equal(BP.safetyAlertsFor(S, now)[0].kind, 'history');
});
t('a newer UNCONFIRMED normal value does not clear the hold', () => {
  const S = make([K(6.8, 3), K(4.4, 0, { confirmed: false, source: 'scan' })]); assert.equal(state(S).exercise, false);
});

/* ---------- the doctor's clearance and the startup sync ---------- */
t('a doctor clearance is not re-opened by the same result; a new urgent result opens it again', () => {
  const S = make([K(6.8, 2)]); assert.equal(state(S).exercise, false);
  assert.equal(clearByDoctor(S, now, '2026-12-25'), true); assert.equal(activityGate(S, { now }).exercise, true);
  assert.equal(BP.syncBloodsUrgent(S, now).open, false); assert.equal(state(S).exercise, true, 'same result, still cleared');
  S.longevity.bloods.push(K(6.9)); assert.equal(state(S).exercise, false, 'a new urgent result');
});
t('syncBloodsUrgent re-derives the hold from stored results alone (startup), and is idempotent', () => {
  const S = make([K(6.7)]); assert.deepEqual(BP.syncBloodsUrgent(S, now), { open: true, findings: 1 });
  assert.deepEqual(BP.syncBloodsUrgent(S, now), { open: true, findings: 1 }); assert.equal(activityGate(S, { now }).exercise, false);
  const none = make([K(4.2)]); assert.equal(BP.syncBloodsUrgent(none, now).open, false); assert.equal(none.profile.exSafety, undefined);
});
t('results that are not loaded never lift or set a hold', () => {
  const S = make([K(6.7)]); BP.syncBloodsUrgent(S, now); delete S.longevity;
  assert.equal(BP.syncBloodsUrgent(S, now).open, true); assert.equal(activityGate(S, { now }).exercise, false);
  assert.equal(BP.syncBloodsUrgent({ profile: {} }, now).open, false);
});

/* ---------- glucose ---------- */
t('glucose 50 to 53 mg/dL: urgent with diabetes, alert, exercise closed (51 to 53 raised nothing before)', () => {
  for (const v of [50, 51, 52, 53]) {
    const S = make([G(v)], diabetic), s = state(S);
    assert.equal(level(G(v), { diabetes: true }), 'urgent', `${v}`); assert.equal(s.exercise, false, `${v}`); assert.ok(alertsHTML(S, { now }).length > 0, `${v}`);
  }
});
t('glucose under 54 mg/dL is urgent with no diabetes declared too', () => {
  for (const v of [50, 53]) { assert.equal(level(G(v)), 'urgent'); assert.equal(state(make([G(v)])).exercise, false); }
});
t('glucose 54 mg/dL (the boundary): not urgent; with diabetes it asks for a review', () => {
  assert.equal(level(G(54), { diabetes: true }), 'review'); assert.notEqual(level(G(54)), 'urgent');
  const S = make([G(54)], diabetic), s = state(S); assert.equal(s.hold, false); assert.equal(s.exercise, true);
  assert.equal(B.assess(G(54), 'female', { diabetes: true }).text, B.LOW_GLUCOSE_1_TEXT);
});
t('glucose 69 and 70 mg/dL with diabetes: 69 is a review, 70 is not', () => {
  assert.equal(level(G(69), { diabetes: true }), 'review'); assert.notEqual(level(G(70), { diabetes: true }), 'review'); assert.notEqual(level(G(70), { diabetes: true }), 'urgent');
  assert.notEqual(level(G(69)), 'review', 'without diabetes 69 keeps its ordinary reading');
});
t('glucose in mmol/L: 2.9 urgent, 3.0 not urgent, 3.8 a review with diabetes, 3.9 not', () => {
  assert.equal(level(G(2.9, 0, 'mmol/L')), 'urgent'); assert.notEqual(level(G(3.0, 0, 'mmol/L')), 'urgent');
  assert.equal(level(G(3.0, 0, 'mmol/L'), { diabetes: true }), 'review'); assert.equal(level(G(3.8, 0, 'mmol/L'), { diabetes: true }), 'review');
  assert.notEqual(level(G(3.9, 0, 'mmol/L'), { diabetes: true }), 'review');
  assert.equal(state(make([G(2.9, 0, 'mmol/L')], diabetic)).exercise, false);
});
t('the diabetes context comes from the health profile, on either screen it was told', () => {
  assert.equal(B.resultContext(make([], diabetic)).diabetes, true);
  assert.equal(B.resultContext(make([], { healthConfirmedNone: false, health: { diabetes: true } })).diabetes, true);
  assert.equal(B.resultContext(make([])).diabetes, false); assert.equal(B.resultContext(null).diabetes, false);
});
t('an old low glucose with a newer normal one is history: no hold, no emergency wording', () => {
  const S = make([G(50, 90), G(92)], diabetic), s = state(S), al = BP.safetyAlertsFor(S, now);
  assert.equal(al[0].kind, 'history'); assert.equal(s.exercise, true); assert.ok(!/998|1122|emergency/i.test(alertsHTML(S, { now })));
});
t('the urgent wording names only the two ambulance numbers and no forbidden word', () => {
  const txt = [B.LOW_GLUCOSE_2_TEXT, B.LOW_GLUCOSE_1_TEXT, B.HIGH_K_REVIEW_TEXT, B.HIGH_K_OUTSIDE_TEXT, B.assess(K(6.5), 'female').text, BP.urgentFindings(make([K(6.8, 400)]), now)[0].text].join(' ');
  assert.ok(!/\b(accurate|validated|diagnose|treat|cure)\b/i.test(txt), txt);
  assert.deepEqual([...new Set(txt.match(/\b\d{3,4}\b/g) || [])].filter(x => !/^(998|1122|2025|2026)$/.test(x)), []);
});
console.log(`tw-bloods-urgent: all ${n} pass`);
