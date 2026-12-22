// The pre-exercise safety check (js/exercise-safety.js) and its holds in the one activity gate, 23 Dec 2026.
// Synthetic data only. Run: TZ=Asia/Dubai node tests/exercise-safety.test.mjs
process.env.TZ = 'Asia/Dubai';
import * as XS from '../js/exercise-safety.js';
import { activityGate, GATE_TEXT } from '../js/activity-gate.js';
import { lgModel } from '../js/lg-model.js';
import { primaryAction } from '../js/studio-home-model.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)}`}`); };
const DAY1 = '2026-12-23', DAY2 = '2026-12-24', at = (k, hm = '10:00') => new Date(`${k}T${hm}:00+04:00`).getTime();
const NOW = at(DAY1), fresh = () => ({ profile: { age: 30, startedAt: at('2026-11-01') }, plan: { days: [1, 2, 3, 4, 5], time: '18:00' }, sessions: [] });
const gate = (S, now = NOW) => activityGate(S, { now, tz: 'Asia/Dubai' });

{ const S = fresh();
  ok('nothing answered: no hold, exercise may be suggested', !XS.doctorHold(S) && gate(S).exercise === true && !XS.safetyAnswered(S));
  XS.skipSafety(S, NOW);
  ok('a skip is not an answer and holds nothing', !XS.safetyAnswered(S) && gate(S).exercise === true);
  const r = XS.answerSafety(S, [], NOW, DAY1);
  ok('"None of these": answered, no hold, no Longevity record made', r.hold === null && XS.safetyAnswered(S) && gate(S).restricted === false && S.lg === undefined); }

for (const id of ['doctorNo', 'exertional']) {
  const S = fresh(), r = XS.answerSafety(S, [id], NOW, DAY1), g = gate(S);
  ok(`${id}: exercise and step challenges are held through the one gate`, r.hold === 'doctor' && r.newHold && g.reason === 'doctor' && g.exercise === false && g.steps === false, g);
  ok(`${id}: the wording says see a doctor before training`, /see a doctor before training/i.test(g.text) && g.text === GATE_TEXT.doctor);
  ok(`${id}: still held days later`, gate(S, at('2027-01-20')).reason === 'doctor');
  XS.answerSafety(S, [], at(DAY2), DAY2);
  ok(`${id}: "None of these" later does not lift it`, XS.doctorHold(S) && gate(S, at(DAY2)).reason === 'doctor');
  ok(`${id}: un-ticking is not a way to clear`, XS.picksOf(S, DAY2).includes(id));
  ok(`${id}: only the member's record of a doctor's clearance lifts it`, XS.clearByDoctor(S, at(DAY2, '11:00'), DAY2) === true && !XS.doctorHold(S) && gate(S, at(DAY2, '12:00')).exercise === true && S.profile.exSafety.clearedAt === at(DAY2, '11:00'));
  ok(`${id}: the clearance is written to the record`, S.profile.exSafety.log.some(l => /doctor clearance recorded by the member/.test(l.what)));
  ok(`${id}: a new "yes" after clearance holds again`, XS.answerSafety(S, [id], at('2026-12-30'), '2026-12-30').newHold && gate(S, at('2026-12-30')).reason === 'doctor' && !S.profile.exSafety.clearedAt);
}
{ const S = fresh();
  ok('clearByDoctor with no hold does nothing', XS.clearByDoctor(S, NOW, DAY1) === false); }

/* Longevity flags from the same answers. */
{ const S = fresh(); XS.answerSafety(S, ['exertional'], NOW, DAY1);
  ok('chest pain or fainting sets Longevity\'s exertionalSymptom', S.lg.exertionalSymptom === true);
  const m = lgModel(S, { now: NOW, tz: 'Asia/Dubai' });
  ok('Longevity\'s next step becomes "Get checked before exercising"', m.next?.label === 'Get checked before exercising', m.next);
  XS.clearByDoctor(S, NOW + 1, DAY1);
  ok('clearance resets the flag this check set', S.lg.exertionalSymptom === false); }
{ const S = fresh(); S.lg = { exertionalSymptom: true }; // set by another screen
  ok('a Longevity symptom flag set elsewhere holds exercise too (cross map fix 1)', gate(S).reason === 'doctor');
  ok('this check cannot clear a flag it did not set', XS.clearByDoctor(S, NOW, DAY1) === false && gate(S).reason === 'doctor');
  const U = fresh(); U.lg = { urgentSymptom: true };
  ok('urgentSymptom holds exercise', gate(U).exercise === false && gate(U).reason === 'doctor'); }
{ const S = fresh(); XS.answerSafety(S, ['doctorNo'], NOW, DAY1);
  ok('"a doctor said no" sets no symptom flag', !S.lg?.exertionalSymptom && !S.lg?.urgentSymptom); }

/* Fever: the existing ill-day hold, for that day. */
{ const S = fresh(), r = XS.answerSafety(S, ['fever'], NOW, DAY1), g = gate(S);
  ok('fever: today is an ill day in the gate', r.hold === 'ill' && g.reason === 'ill' && g.exercise === false && g.text === GATE_TEXT.ill);
  ok('fever: Longevity\'s acuteIllness is on today', S.lg.acuteIllness === true);
  ok('fever: tomorrow is not held by it', gate(S, at(DAY2)).restricted === false);
  XS.syncLongevity(S, DAY2);
  ok('fever: the Longevity flag is taken off the next day', S.lg.acuteIllness === false);
  const T = fresh(); XS.answerSafety(T, ['fever'], NOW, DAY1); XS.answerSafety(T, [], NOW + 5, DAY1);
  ok('fever can be un-ticked the same day, like any ill day', gate(T).restricted === false && T.lg.acuteIllness === false);
  const B = fresh(); XS.answerSafety(B, ['fever', 'doctorNo'], NOW, DAY1);
  ok('doctor hold outranks the ill day', gate(B).reason === 'doctor' && gate(B).reasons.includes('ill')); }

/* The hold outranks everything else and Studio's Home button opens the health profile. */
{ const S = fresh(); XS.answerSafety(S, ['doctorNo'], NOW, DAY1); S.holdDays = [DAY1];
  ok('doctor is the first reason', gate(S).reasons[0] === 'doctor');
  const a = primaryAction({ gate: gate(S), inProgress: { done: 2, total: 9 } });
  ok('Studio Home: safety first, never "Resume workout"', a.tier === 'safety' && a.act === 'health' && /doctor/i.test(a.title), a); }

/* Wording. */
/* The clearance record also stores the shared flag exerciseCleared (read by training), and only it does. */
{ const S = fresh(); S.profile.healthFlags = ['bp', 'heart'];
  ok('nothing recorded: no flag; the card may offer the record because a condition is declared', !XS.cleared(S) && XS.canRecordClearance(S));
  ok('no condition and no hold: the record is not offered', !XS.canRecordClearance(fresh()));
  XS.answerSafety(S, [], NOW, DAY1);
  ok('"None of these" never sets the flag', !XS.cleared(S));
  ok('recording with no hold on stores the flag and the date', XS.recordClearance(S, NOW, DAY1) === true && XS.cleared(S) && S.profile.healthFlags.includes('exerciseCleared') && S.profile.exSafety.clearedAt === NOW && S.profile.healthFlags.includes('bp'));
  ok('…and it is not offered twice', !XS.canRecordClearance(S));
  XS.withdrawClearance(S, NOW + 1);
  ok('the member can take it back: flag and date gone, conditions kept', !XS.cleared(S) && !S.profile.exSafety.clearedAt && S.profile.healthFlags.join() === 'bp,heart');
  const H = fresh(); XS.answerSafety(H, ['exertional'], NOW, DAY1);
  ok('a hold: no flag while held; un-ticking does not set it', XS.doctorHold(H) && !XS.cleared(H) && (XS.answerSafety(H, [], NOW + 1, DAY1), XS.doctorHold(H) && !XS.cleared(H)));
  ok('lifting the hold by the doctor record sets the flag', XS.recordClearance(H, NOW + 2, DAY1) === true && !XS.doctorHold(H) && XS.cleared(H));
  XS.answerSafety(H, ['doctorNo'], NOW + 3, DAY1);
  ok('a new "yes" afterwards ends the clearance: hold on, flag gone', XS.doctorHold(H) && !XS.cleared(H));
  const L = fresh(); L.lg = { urgentSymptom: true };
  ok('a hold from another screen: nothing is recorded', XS.recordClearance(L, NOW, DAY1) === false && !XS.cleared(L)); }
const BANNED = /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i;
const texts = [...XS.SAFETY_ITEMS.map(i => i.label), XS.HOLD_TEXT, XS.CLEAR_LABEL, XS.CLEAR_CONFIRM, XS.summary(fresh(), DAY1)];
ok('no banned words', !texts.some(t => BANNED.test(t)), texts.find(t => BANNED.test(t)));
ok('three items, each with a hold', XS.SAFETY_ITEMS.length === 3 && XS.SAFETY_ITEMS.every(i => ['doctor', 'ill'].includes(i.holds)));
ok('the three labels fit the 40-word step with the heading and buttons', XS.SAFETY_ITEMS.map(i => i.label).join(' ').split(/\s+/).length <= 22);

console.log(fail ? `exercise-safety: ${fail} of ${pass + fail} FAILED` : `exercise-safety: all ${pass} pass`);
process.exit(fail ? 1 : 0);
