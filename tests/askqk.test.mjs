// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// "Ask Muhammad" from an item (js/askqk.js, QK Wellness Lab brief §11 and the §13 Coach journey, 20 Dec 2026).
// Synthetic records only. Checks: only a reference is passed; the record is read at answer time, so a correction changes
// the answer and a deletion is disclosed; another account's reference opens nothing; sensitive records need permission
// on every retrieval; every personal line carries a date and a source; missing evidence is said, never filled in; the
// three sections stay separate; no diagnosis or dose words.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/askqk.test.mjs   (also TZ=Asia/Karachi)
import * as A from '../js/askqk.js';

let fails = 0, n = 0;
const check = (name, ok, d = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && d ? '  — ' + String(d).slice(0, 300) : ''}`); };
const NOW = Date.parse('2026-12-20T13:00:00+04:00'), H = 36e5, D = 864e5;
const UID = 'user-a', OTHER = 'user-b';
const profile = { name: 'Test', sex: 'female', age: 31, weightKg: 62, heightCm: 165, activity: 'moderate', goal: 'maintain' };
const S0 = () => ({
  profile: { ...profile },
  food: { log: [
    { id: 'm1', at: NOW - 3 * H, meal: 'Lunch', source: 'search', name: 'Chicken biryani', label: '1 plate', kcal: 650, protein: 32, carbs: 80, fat: 20 },
    { id: 'm2', at: NOW - 6 * H, meal: 'Breakfast', source: 'search', name: 'Karak chai', label: '2 cups', kcal: 180, protein: 6, carbs: 24, fat: 6 },
    { id: 'm3', at: NOW - 5 * H, meal: 'Snack', source: 'search', name: 'Homemade dish', label: '1 bowl', kcal: null, unknown: ['homemade dish'] },
  ] },
  sessions: [
    { at: NOW - 7 * D, ex: 'squat', name: 'Back squat', reps: 5, kg: 60, manual: true },
    { at: NOW - 2 * H, ex: 'squat', name: 'Back squat', reps: 5, kg: 62.5, manual: true },
  ],
  longevity: { bloods: [{ id: 'hba1c', si: 5.4, unit: '%', value: 5.4, at: NOW - 10 * D, lo: 4, hi: 5.7 }] },
  moodLog: [{ day: '2026-12-15', at: NOW - 5 * D, mood: 2 }, { day: '2026-12-20', at: NOW - H, mood: 4 }],
});
const text = a => JSON.stringify(a);
const ctx = (o = {}) => ({ uid: UID, now: NOW, ...o });

/* ---------- References carry no values ---------- */
const ref = A.askRef('meal', 'm1', UID);
check('a reference holds only kind, id and account', JSON.stringify(Object.keys(ref).sort()) === '["account","id","kind"]', text(ref));
check('unknown kinds and empty ids make no reference', A.askRef('diary', 'x', UID) === null && A.askRef('meal', '', UID) === null);
check('data-askqk attribute parses', JSON.stringify(A.parseAsk('result:hba1c@123')) === '{"kind":"result","id":"hba1c@123"}' && A.parseAsk('notes:1') === null);

/* ---------- Meal: arithmetic, sections, missing values ---------- */
let S = S0();
let a = A.answer(S, ref, ctx());
check('meal: answered', a.status === 'ok', a.status);
check('meal: three separate sections', a.sections.record.length && a.sections.calc.length && a.sections.research.length, text(a.sections));
check('meal: every personal line is dated and sourced', A.traced(a), text(a.sections.record));
const target = a.sections.calc.find(l => /target is/.test(l)) || '';
check('meal: the day total counts known calories only (650 + 180)', a.sections.calc.some(l => /add up to 830 kcal \(plus 1 without calorie values\)/.test(l)), text(a.sections.calc));
check('meal: remaining shown as arithmetic', /\d[\d,]* − 830 = [\d,]+ kcal (left|over)/.test(target), target);
check('meal: an entry without calories is disclosed, not zeroed', a.missing.some(m => /only the known part/.test(m)), text(a.missing));
check('meal: written by the app and says so', /not by a person/i.test(a.automated));
check('meal: research has a source', a.sections.research.some(r => r.source), text(a.sections.research));

/* ---------- A correction changes the answer; a deletion is disclosed ---------- */
S.food.log[0].kcal = 450;
const a2 = A.answer(S, ref, ctx());
check('correction: editing the meal changes the record line', /450 kcal/.test(a2.sections.record[0].text) && !/650 kcal/.test(a2.sections.record[0].text), a2.sections.record[0].text);
check('correction: and the arithmetic', a2.sections.calc.some(l => /add up to 630 kcal/.test(l)), text(a2.sections.calc));
S.food.log = S.food.log.filter(e => e.id !== 'm1');
const a3 = A.answer(S, ref, ctx());
check('deletion: the answer says the record is gone, with nothing invented', a3.status === 'gone' && !a3.sections.record.length && /no longer in your records/.test(a3.missing[0]), text(a3));

/* ---------- Missing target ---------- */
S = S0(); S.profile = { name: 'New' };
const a4 = A.answer(S, ref, ctx());
check('no target: an entry without calories is still disclosed', a4.missing.some(m => /only the known part/.test(m)), text(a4.missing));
check('no target: said plainly, no remaining number invented', a4.missing.some(m => /No calorie target yet/.test(m)) && !a4.sections.calc.some(l => /left|over the target/.test(l)), text(a4));

/* ---------- No cross-profile access ---------- */
S = S0();
const b = A.answer(S, A.askRef('meal', 'm1', OTHER), ctx());
check('another account\'s reference opens nothing', b.status === 'other-account' && !b.sections.record.length && !/biryani/i.test(text(b)), text(b));
const signedOut = A.answer(S, ref, ctx({ uid: null }));
check('a reference made while signed in opens nothing after sign-out', signedOut.status === 'other-account', signedOut.status);

/* ---------- Sensitive records ask every time ---------- */
const rr = A.askRef('result', `hba1c@${NOW - 10 * D}`, UID);
const p1 = A.answer(S, rr, ctx());
check('blood result: needs permission first, reads nothing', p1.status === 'needs-permission' && !p1.sections.record.length && !/5\.4/.test(text(p1)), text(p1));
const p2 = A.answer(S, rr, ctx({ allowSensitive: true }));
check('blood result: with permission, the value, unit and date', p2.status === 'ok' && /HbA1c.*5\.4 %/.test(p2.sections.record[0].text) && A.traced(p2), text(p2.sections.record));
check('blood result: compared with the lab\'s own range only', p2.sections.calc.some(l => /Your lab printed a range/.test(l)), text(p2.sections.calc));
check('blood result: confirmed-by-you is labelled', /Confirmed by you/.test(p2.sections.record[0].source));
const p3 = A.answer(S, rr, ctx());
check('blood result: permission is not remembered for the next question', p3.status === 'needs-permission');
const ck = A.answer(S, A.askRef('checkin', '2026-12-20', UID), ctx({ allowSensitive: true }));
check('check-in: own ratings compared, never a brain measurement', ck.status === 'ok' && ck.sections.calc.some(l => /mood 2 on .* and 4 on/.test(l) && /not a measurement of your brain/.test(l)), text(ck));

/* ---------- Exercise ---------- */
const ex = A.answer(S, A.askRef('exercise', `${NOW - 2 * H}|squat`, UID), ctx());
check('exercise: the set and the set before, dated', ex.status === 'ok' && ex.sections.record.length === 2 && A.traced(ex), text(ex.sections.record));
check('exercise: the change is arithmetic', ex.sections.calc.some(l => /62\.5 kg − 60 kg = \+2\.5 kg/.test(l)), text(ex.sections.calc));
const first = A.answer({ ...S, sessions: [S.sessions[1]] }, A.askRef('exercise', `${NOW - 2 * H}|squat`, UID), ctx());
check('exercise: nothing earlier is disclosed as missing', first.missing.some(m => /nothing to compare/.test(m)), text(first.missing));

/* ---------- Words the app never uses ---------- */
const all = text([a, a2, p2, ck, ex]);
check('no diagnosis, cure, dose or banned words', !/\b(diagnos(is|e)\b(?! of)|you have (diabetes|prediabetes)|cure|treat(ment)?\b|validated|accurate|unlock|elevate|mg a day|take \d)/i.test(all.replace(/not a diagnosis/g, '')), all.match(/diagnos\w*|cure|treat\w*|validated|accurate/gi));

/* ---------- Form snapshot ---------- */
const snap = A.snapshotFields([{ key: '#q', value: 'roti' }, { key: '#c', type: 'checkbox', checked: true }, { value: 'x' }]);
check('form snapshot keeps keyed text and ticks only', JSON.stringify(snap) === '[{"key":"#q","value":"roti"},{"key":"#c","value":true}]', JSON.stringify(snap));

console.log(`\n${n - fails}/${n} passed`);
if (fails) process.exit(1);
