// 25 Dec 2026 (Digital Twin brief 07.03): prescribed supplements.
//   A prescribed supplement, pregnancy, breastfeeding, a regular medicine, a declared condition and an age under 18
//   all reach a review route BEFORE any start, stop or dose wording, on every branch of a blood-result card (low, back
//   in range, high). The app never says "stop". The result itself stays on the card. Pregnancy week 8 with prescribed
//   folic acid and a folate of 55 nmol/L (range 7 to 45) used to reach "stop one if you take it".
// Sources: NICE NG247 (folic acid in pregnancy is the clinician's decision, 400 µg or 5 mg by risk); WHO folic acid.
import assert from 'node:assert/strict';
import * as B from '../js/bloods.js';
import * as BP from '../js/bloodsplan.js';
import * as BU from '../js/bloodsplan-ui.js';
import * as SU from '../js/supplements.js';

let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const now = Date.parse('2026-12-25T08:00:00Z'), D = 864e5, realNow = Date.now;
Date.now = () => now; // the card reads "today" for freshness; pinned so the test is the same every day
const profile = { age: 31, sex: 'female', heightCm: 165, weightKg: 60, trainDays: 4, healthConfirmedNone: true };
const make = (bloods = [], extra = {}) => ({ profile: { ...profile, ...extra }, longevity: { bloods }, food: { log: [] } });
const lab = (id, value, unit, lo, hi, ago = 0) => { const r = B.readResult({ id, value, unit, labLow: lo, labHigh: hi, at: now - ago * D }); assert.ok(r.ok, r.error); return { ...r.entry, confirmed: true }; };
const folate = (v, ago = 0) => lab('folate', v, 'nmol/L', 7, 45, ago);
const card = (S, marker = 'folate') => BU.suppCards(S).find(c => c.marker === marker);
const words = c => JSON.stringify(c);
const STOP = /\bstop (one|it|taking)|stop one if you take it|you should stop|stop your\b/i;
const preg = { pregnant: true, healthFlags: ['pregnant', 'meds'], healthConfirmedNone: false, dueDate: '2027-08-06', meds: 'prescribed folic acid' };

t('pregnancy week 8, prescribed folic acid, folate 55 (above 7 to 45): review route, no stop, value kept', () => {
  const c = card(make([folate(55)], preg));
  assert.ok(c, 'a card is shown'); assert.equal(c.supplement, null); assert.equal(c.restricted, true); assert.equal(c.gate, 'lifeStage');
  assert.equal(c.reviewBy, 'your doctor or midwife');
  assert.match(c.line, /above the range/); assert.match(c.line, /your doctor or midwife decides/); assert.match(c.line, /Keep taking your folic acid as prescribed/);
  assert.match(c.line, /The app gives no start, stop or dose advice here/);
  assert.ok(!STOP.test(c.line), c.line); assert.match(c.why, /55/); assert.match(c.why, /nmol\/L/);
});
t('the same member with a LOW folate of 5: the same review route, no dose', () => {
  const c = card(make([folate(5)], preg));
  assert.ok(c); assert.equal(c.supplement, null); assert.equal(c.gate, 'lifeStage'); assert.equal(c.reviewBy, 'your doctor or midwife');
  assert.match(c.line, /your doctor or midwife decides/); assert.match(c.line, /Keep taking your folic acid as prescribed/);
  assert.ok(!STOP.test(words(c))); assert.ok(!/\d\s?(µg|mcg|mg|IU)\b/.test(c.line), 'no dose in the line'); assert.match(c.why, /Folate 5 nmol\/L/);
});
t('back in range after a low result, nothing declared: ask the pharmacist or doctor, no dose, no stop', () => {
  const c = card(make([folate(5, 80), folate(20)]));
  assert.ok(c); assert.equal(c.kind, 'stepdown'); assert.equal(c.supplement, null); assert.match(c.line, /ask your pharmacist or doctor whether to keep taking it/); assert.ok(!STOP.test(c.line));
});
t('back in range after a low result, pregnant with prescribed folic acid: the route again', () => {
  const c = card(make([folate(5, 80), folate(20)], preg));
  assert.ok(c); assert.equal(c.kind, 'stepdown'); assert.equal(c.gate, 'lifeStage'); assert.match(c.line, /Keep taking your folic acid as prescribed/); assert.ok(!STOP.test(c.line));
});
t('pregnant with nothing typed in medicines: still the midwife route, "anything they prescribed or advised"', () => {
  for (const v of [5, 55]) {
    const c = card(make([folate(v)], { pregnant: true, healthFlags: ['pregnant'], healthConfirmedNone: false }));
    assert.equal(c.gate, 'lifeStage'); assert.equal(c.supplement, null); assert.match(c.line, /Keep taking anything they prescribed or advised/); assert.ok(!STOP.test(c.line));
  }
});
t('breastfeeding and trying for a baby reach the same route', () => {
  for (const flag of ['breastfeeding', 'trying']) {
    const c = card(make([folate(55)], { healthFlags: [flag], healthConfirmedNone: false }));
    assert.equal(c.gate, 'lifeStage', flag); assert.equal(c.reviewBy, 'your doctor or midwife'); assert.equal(c.supplement, null);
  }
});
t('not pregnant, folic acid named as a medicine: the prescriber or pharmacist, high and low', () => {
  for (const v of [5, 55]) {
    const c = card(make([folate(v)], { healthFlags: ['meds'], healthConfirmedNone: false, meds: 'Folic acid 5 mg, from my GP' }));
    assert.ok(['prescribed', 'meds'].includes(c.gate), `${v}: ${c.gate}`); assert.equal(c.supplement, null); // the low branch keeps the shared gate's own reason; the line and reviewer are the prescriber's assert.equal(c.reviewBy, 'the doctor who prescribed it, or your pharmacist');
    assert.match(c.line, /Keep taking it as prescribed/); assert.ok(!STOP.test(c.line));
  }
});
t('a named supplement in the medicines box counts even when the "regular medicine" box was not ticked', () => {
  const c = card(make([folate(5)], { meds: 'folic acid', healthConfirmedNone: true }));
  assert.equal(c.supplement, null); assert.ok(['prescribed', 'meds'].includes(c.gate), c.gate); assert.match(c.line, /Keep taking it as prescribed/); assert.equal(c.reviewBy, 'the doctor who prescribed it, or your pharmacist');
});
t('prescribedIn reads ids only, and only supplements it knows', () => {
  assert.deepEqual(SU.prescribedIn('prescribed folic acid'), { folate: true });
  assert.deepEqual(SU.prescribedIn(''), {}); assert.deepEqual(SU.prescribedIn(null), {}); assert.deepEqual(SU.prescribedIn('amlodipine 5 mg'), {});
  assert.equal(SU.prescribedIn(['Vitamin D3 1000 IU', 'metformin']).vitd, true);
});
t('a regular medicine (not a supplement): pharmacist route on a high result, no "stop"', () => {
  const c = card(make([folate(55)], { healthFlags: ['meds'], healthConfirmedNone: false, meds: 'levothyroxine' }));
  assert.equal(c.gate, 'meds'); assert.match(c.line, /do not start, stop or change a supplement on your own/); assert.match(c.line, /pharmacist or doctor/);
  assert.equal(c.supplement, null);
});
t('a declared condition: no dose on a low result, pharmacist or doctor named', () => {
  const c = card(make([folate(5)], { healthFlags: ['kidney'], healthConfirmedNone: false }));
  assert.equal(c.supplement, null); assert.equal(c.restricted, true); assert.match(c.line, /pharmacist or doctor/);
});
t('under 18: a parent and the doctor, no dose, on low and high', () => {
  for (const v of [5, 55]) {
    const c = card(make([folate(v)], { age: 16 }));
    assert.equal(c.supplement, null); assert.match(c.line, /Under 18|a parent/); assert.ok(!STOP.test(c.line));
  }
});
t('positive control: an adult with nothing declared and a high folate gets the plain line, with no "stop"', () => {
  const c = card(make([folate(55)]));
  assert.equal(c.restricted, undefined); assert.match(c.line, /The app suggests no folic acid supplement for it/);
  assert.match(c.line, /ask your pharmacist or doctor whether to carry on; do not change it on your own/); assert.ok(!STOP.test(c.line));
});
t('positive control: an adult with nothing declared and a low folate still gets the food-first card with a dose', () => {
  const c = card(make([folate(5)]));
  assert.equal(c.kind, 'topup'); assert.ok(c.food.length > 0); assert.ok(c.supplement && c.supplement.dose, 'the dose route still works when nothing is declared');
  assert.equal(c.restricted, undefined); assert.equal(c.allergy, undefined);
});
t('a declared food allergy adds the ingredients line beside a dose, and nothing when there is no dose', () => {
  const S = make([folate(5)]); S.food.restrict = { avoid: ['soy'] };
  assert.deepEqual(SU.contextOf(S).allergies, ['soy']);
  const c = card(S); assert.ok(c.supplement); assert.equal(c.allergy, SU.ALLERGY_LINE); assert.match(c.allergy, /Check the ingredients of any supplement with your pharmacist/);
  const direct = SU.fromBloods(BP.getBloodsSignals(make([folate(5)])), { age: 31, flags: [], confirmedNone: true, allergies: ['soy'] }).find(c => c.marker === 'folate');
  assert.equal(direct.allergy, SU.ALLERGY_LINE);
  const gated = SU.fromBloods(BP.getBloodsSignals(make([folate(5)])), { age: 31, flags: ['pregnant'], allergies: ['soy'] }).find(c => c.marker === 'folate');
  assert.equal(gated.supplement, null); assert.equal(gated.allergy, undefined);
});
t('reviewRoute order: age, then life stage, then prescribed, then kidney result, then medicines, then condition', () => {
  const T = { name: 'Folic acid', supp: 'folate' };
  assert.equal(SU.reviewRoute({ age: 16, flags: ['pregnant'] }, T).why, 'age');
  assert.equal(SU.reviewRoute({ age: 30, flags: ['pregnant', 'meds'], prescribed: { folate: true } }, T).why, 'lifeStage');
  assert.equal(SU.reviewRoute({ age: 30, flags: ['meds'], prescribed: { folate: true }, renalReview: true }, T).why, 'prescribed');
  assert.equal(SU.reviewRoute({ age: 30, flags: ['meds'], renalReview: true, confirmedNone: true }, T).why, 'labReview');
  assert.equal(SU.reviewRoute({ age: 30, flags: ['meds'] }, T).why, 'meds');
  assert.equal(SU.reviewRoute({ age: 30, flags: ['kidney'] }, T).why, 'condition');
  assert.equal(SU.reviewRoute({ age: 30, flags: [], confirmedNone: true }, T), null);
});
t('no card on any branch tells anyone to stop, across markers and members', () => {
  const members = [{}, preg, { healthFlags: ['meds'], healthConfirmedNone: false, meds: 'vitamin d' }, { age: 16 }, { healthFlags: ['breastfeeding'], healthConfirmedNone: false }];
  const sets = [[folate(55)], [folate(5)], [lab('vitd', 300, 'nmol/L', 50, 125)], [lab('vitd', 33, 'nmol/L', 50, 125)], [lab('b12', 1500, 'pmol/L', 150, 700)], [lab('b12', 90, 'pmol/L', 150, 700)]];
  let seen = 0;
  for (const m of members) for (const s of sets) for (const c of BU.suppCards(make(s, m))) { seen++; assert.ok(!STOP.test(words(c)), words(c)); assert.ok(!/\b(diagnose|treat|cure|accurate|validated)\b/i.test(words(c)), words(c)); }
  assert.ok(seen >= 20, `cards seen: ${seen}`);
});
Date.now = realNow;
console.log(`tw-supplements-rx: all ${n} pass`);
