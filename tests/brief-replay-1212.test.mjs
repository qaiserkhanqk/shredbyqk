// The 12 Dec 2026 review replay (QK-Health-Claude-Code.md section 7), turned into assertions for the intended behaviour.
// Run in both zones: TZ=Asia/Dubai node tests/brief-replay-1212.test.mjs ; TZ=Asia/Karachi node ...
import * as A from '../js/personal-model-app.js';
import * as B from '../js/bloods.js';
import * as P from '../js/bloodsplan.js';
import * as C from '../js/connections.js';
import * as S from '../js/brain-signals.js';
import * as T from '../js/brain-today.js';
import * as F from '../js/fitnessage.js';
import * as R from '../js/family.js';
import * as WL from '../js/worklog.js';
import { tiles } from '../js/biology.js';
import { normalise } from '../js/outside.js';
import * as LL from '../js/lifelog.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const day = '2026-12-12', D = 864e5, at = hm => Date.parse(`${day}T${hm}:00`), now = at('09:00'), profile = { age: 34, sex: 'female' };

// A. Ferritin 18 / 40 / 65 against the same printed range: flag only at 18, privately; nothing reaches the planner or coach.
for (const si of [18, 40, 65]) {
  const r = { id: 'ferritin', si, unit: B.marker('ferritin').units[0], lo: 30, hi: 400, at: now - 3 * D };
  const x = { profile: { ...profile }, longevity: { bloods: [r] } };
  P.update(x, now);
  S.setProviders({ getBloodsSignals: () => S.bloodsForBrain(P.getBloodsSignals(x, now), x.profile.sex) });
  const d = T.decideToday(x, { now, bloods: await S.readBloods(x) }), c = C.ferritin(x, now), sync = JSON.stringify(T.forSync(x, d) || {});
  ok(`ferritin ${si}: private flag only when outside the printed range`, !!c?.flagged === (si < 30), c);
  ok(`ferritin ${si}: no planner change, no plan change, nothing about ferritin in the coach copy`, !d.changes.some(z => /ferritin|iron/.test(z.rule)) && T.planAdjust(d) == null && !/ferritin|iron/i.test(sync), { ch: d.changes.map(z => z.rule), sync });
  ok(`ferritin ${si}: the preferred target is not treated as a lab flag`, si !== 40 || !c?.flagged);
}

// B. Two workouts on one day stay two.
const A1 = { start: at('07:30') }; WL.workoutStamp(A1);
const B1 = { start: at('19:30') }; WL.workoutStamp(B1);
const sets = [{ at: at('07:31'), ex: 'squat', kg: 40, reps: 8, workoutId: A1.identity.workoutId }];
const rowsB = WL.exerciseRows(WL.forWorkout(sets, B1, at('19:30')), 'squat', { sets: 1, kg: 40, reps: 8 }, { now: at('19:30') });
ok('evening workout starts empty (the morning squat is not counted)', rowsB.doneCount === 0 && !rowsB.complete, rowsB);
const rowsA = WL.exerciseRows(WL.forWorkout(sets, A1, at('07:40')), 'squat', { sets: 1, kg: 40, reps: 8 }, { now: at('07:40') });
ok('the morning workout still shows its own set', rowsA.doneCount === 1, rowsA);
const sets2 = [...sets, { at: at('19:35'), ex: 'squat', kg: 45, reps: 6, workoutId: B1.identity.workoutId }];
sets2[1].kg = 50;
ok('editing B leaves A intact', WL.forWorkout(sets2, A1, at('20:00')).filter(s => s.at >= at('00:00')).every(s => s.kg === 40));
const count = x => (A.opportunities(x, day, day)[day] || []).filter(o => o.status === 'completed').length;
// 21 Dec 2026 (QK 4.7 brief B1-3): a workout counts as completed only with a finish record (js/evidence.js sessionIndex:
// "sets logged, no finish recorded: never guessed as complete"; a record without reps is not a set). The personal model
// now follows that shared rule. These fixtures had bare { at, ex } records, so each now has reps and weight, and the
// finish record a real "Finish" tap writes. The assertions are unchanged; unfinished sets are covered by
// tests/workout-done-b13.test.mjs.
const fin = (wid, hm) => ({ id: 'o-' + wid, workoutId: wid, day, slot: 'pm', status: 'completed', at: at(hm), rev: 1 });
ok('two workouts 45 minutes apart with their own ids count as two', count({ sessions: [{ at: at('17:00'), ex: 'squat', workoutId: 'w-aaaaaaaaaaaaaaaa', reps: 8, kg: 40 }, { at: at('17:45'), ex: 'squat', workoutId: 'w-bbbbbbbbbbbbbbbb', reps: 8, kg: 40 }],
  opportunities: [fin('w-aaaaaaaaaaaaaaaa', '17:30'), fin('w-bbbbbbbbbbbbbbbb', '18:15')] }) === 2);
const watch = { start: at('17:00'), end: at('17:35'), id: 'same-activity' };
ok('the same watch workout imported twice counts once through the normal importer', count({ outside: normalise([watch, { ...watch }], { now: at('18:00') }) }) === 1);

// B2. One rating per workout: a second workout the same day keeps its own rating.
{ const F = []; WL.rateWorkout(F, 'good', { at: at('07:40'), workoutId: A1.identity.workoutId }); WL.rateWorkout(F, 'hard', { at: at('20:00'), workoutId: B1.identity.workoutId });
  WL.rateWorkout(F, 'ok', { at: at('20:05'), workoutId: B1.identity.workoutId });
  ok('two workouts, two ratings; changing B leaves A', F.length === 2 && F[0].rating === 'good' && F[1].rating === 'ok', F);
  const L = []; WL.rateWorkout(L, 'good', { at: at('07:40') }); WL.rateWorkout(L, 'hard', { at: at('20:00') });
  ok('no workout id (older data): one rating per day, as before', L.length === 1 && L[0].rating === 'hard', L); }

// C. Learning model: an explicit removal is forgotten; a missing (unloaded) source is not a removal.
const old = '2026-11-21', x = { profile: { ...profile }, moodLog: [{ day, energy: 2, at: now }], sessions: [{ at: now - 21 * D, ex: 'squat' }] };
A.update(x, null, now); x.sessions = []; A.update(x, null, now);
ok('an old session deleted by the person leaves no completed row behind', !(x.pmodel.rows[old]?.opps || []).some(o => o.status === 'completed'), x.pmodel.rows[old]);
const y = { profile: { ...profile }, sessions: [{ at: at('08:00'), ex: 'squat', workoutId: 'w-yyyyyyyyyyyyyyyy', reps: 8, kg: 40 }], opportunities: [{ ...fin('w-yyyyyyyyyyyyyyyy', '08:30'), slot: 'am' }] }; // finish record: see 21 Dec note above
A.update(y, null, now); delete y.sessions; A.update(y, null, now);
ok('a recent session survives when the sessions list was simply not loaded', (y.pmodel.rows[day]?.opps || []).some(o => o.status === 'completed'), y.pmodel.rows[day]);

// D. Fitness age: silence never changes it.
const p = { age: 40, sex: 'male', waistCm: 90, rhr: 65, active: true }, test = { ...p, waist: p.waistCm, at: now, ...F.fitnessAge(p) };
const saved = tiles({ fitage: [test] }).find(t => t.id === 'fitage')?.value;
// 23 Dec 2026: deliberate change (audit 04 finding 8, one Fitness Age method). The tile shows the nearest age group,
// not a whole year, so the check compares groups, and still checks that the year itself does not move with silence.
for (const n of [13, 14, 30, 60, 90]) { const live = F.liveFitAge([test], [{ at: now }], now + n * D); ok(`fitness age day ${n}: tile and detail agree, unchanged`, F.bandShort(F.bandOf(live)) === String(saved) && live?.fitnessAge === test.fitnessAge, { saved, live: live?.fitnessAge }); }

{ const oldTest = { ...test, at: now - 200 * D }, t = tiles({ fitage: [oldTest], sessions: [] }).find(x => x.id === 'fitage');
  // 23 Dec 2026: deliberate change (one Fitness Age method): the tile shows the saved estimate's age group.
  ok('fitness age tile: same value, with its date, and "update due" when old (never a new number)', t.value === F.bandShort(F.bandOf(oldTest)) && t.at === oldTest.at && /update due/.test(t.sub), t); }

// D2. An edit or deletion to last month's session reaches the month summary (item 21).
{ const L = { profile: {}, sessions: [{ at: now - 40 * D, ex: 'squat', kg: 60, reps: 5 }, { at: now - 38 * D, ex: 'squat', kg: 62.5, reps: 5 }] }, mk = LL.monthKey(now - 40 * D);
  LL.keep(L, { now }); const k0 = L.life.months[mk].kg; L.sessions[1].kg = 80; LL.keep(L, { now });
  ok('editing last month\'s session updates that month (volume)', L.life.months[mk].kg !== k0 && L.life.months[mk].kg === 700, L.life.months[mk]);
  L.sessions.splice(1, 1); LL.keep(L, { now });
  ok('deleting it updates that month too (1 day, 1 set)', L.life.months[mk].days === 1 && L.life.months[mk].sets === 1, L.life.months[mk]); }

// E. Family history: one mother with two conditions is not two people.
const z = { profile: { ...profile } };
R.save(z, 'reported', [{ who: 'mother', k: 'bp' }, { who: 'mother', k: 'diabetes' }], { kept: true, now });
const ft = R.tile(z);
ok('one mother, two conditions: counts entries, never "2 relatives"', ft.value === '2' && /entr/.test(ft.unit) && !/relative/.test(ft.unit), ft);
console.log(fail ? `brief-replay-1212: ${fail} of ${pass + fail} FAILED` : `brief-replay-1212: all ${pass} pass`);
process.exit(fail ? 1 : 0);
