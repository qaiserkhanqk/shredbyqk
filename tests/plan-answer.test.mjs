// "Not training today?" (js/app.js #planAns → js/personal-model-app.js answerPlan): the person's own answer about
// today's planned session, kept in S.oppLog for the learning model. "Another day" is never a miss; "Skipping today"
// is a real miss; training later the same day still wins; Undo takes the answer back. Run: node tests/plan-answer.test.mjs
process.env.TZ = 'Asia/Karachi';
import * as PM from '../js/personal-model.js';
import * as PMA from '../js/personal-model-app.js';

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + JSON.stringify(detail) : ''}`); };
const at = (k, hm) => new Date(`${k}T${hm}:00`).getTime();
const DAY = 864e5, key = (start, i) => new Date(Date.parse(`${start}T12:00:00Z`) + i * DAY).toISOString().slice(0, 10);
const mon = '2026-11-02'; // a Monday
const person = () => ({ profile: { age: 30 }, plan: { days: [1, 3, 5], time: '18:30' }, sessions: [], loads: [] });
// 22 Dec 2026 (QK's decision: a planned workout counts as done only when finished): sessions that were trained to the end
// now carry what the app really saves: reps, weight, a workout id and the Finish record. Assertions unchanged.
const train = (S, k, hm, end) => { const id = k; S.sessions.push({ at: at(k, hm), ex: 'squat', kg: 40, reps: 8, workoutId: 'w-' + id, opportunityId: 'o-' + id });
  (S.opportunities ||= []).push({ id: 'o-' + id, workoutId: 'w-' + id, day: k, slot: 'pm', status: 'completed', at: at(k, end), rev: 1, kind: 'strength' }); };
const status = (S, k) => PMA.opportunities(S, k, k)[k]?.[0]?.status;

{
  const S = person(), t = at(mon, '08:00');
  check('no answer: the planned day stays unknown (silence is never a miss)', status(S, mon) === 'unknown');
  PMA.answerPlan(S, 'rescheduled', t);
  check('"Another day" → rescheduled, saved with day and time', status(S, mon) === 'rescheduled' && S.oppLog[0].day === mon && S.oppLog[0].at === t, S.oppLog);
  check('…which is not an outcome (never a miss)', PM.daySummary(PM.cleanRow({ opps: PMA.opportunities(S, mon, mon)[mon] })).done === null);
  PMA.answerPlan(S, 'missed', t + 60e3);
  check('"Skipping today" replaces it (one answer per day) → missed', status(S, mon) === 'missed' && S.oppLog.length === 1);
  check('…which is a real miss', PM.daySummary(PM.cleanRow({ opps: PMA.opportunities(S, mon, mon)[mon] })).done === 0);
  check('planAnswer reads today\'s answer', PMA.planAnswer(S, t) === 'missed' && PMA.planAnswer(S, t + DAY) === null);
  train(S, mon, '19:00', '19:40');
  check('trained later the same day anyway → completed (what happened wins)', status(S, mon) === 'completed');
  S.sessions = []; S.opportunities = [];
  PMA.answerPlan(S, null, t);
  check('Undo takes the answer back → unknown again', status(S, mon) === 'unknown' && !S.oppLog.length);
  check('only real answers are accepted', PMA.answerPlan(S, 'banana', t) === undefined && PMA.answerPlan(S, 'unknown', t) === undefined && !S.oppLog.length);
  for (let i = 0; i < 250; i++) PMA.answerPlan(S, 'missed', t + i * DAY);
  check('the log keeps the last 200 answers', S.oppLog.length === 200 && S.oppLog[199].day === key(mon, 249), S.oppLog.length);
}

// Through the model: three weeks, Mondays trained, Wednesdays "Another day", Fridays "Skipping today".
{
  const S = person();
  for (let w = 0; w < 3; w++) {
    train(S, key(mon, 7 * w), '18:40', '19:20');
    PMA.answerPlan(S, 'rescheduled', at(key(mon, 7 * w + 2), '08:00'));
    PMA.answerPlan(S, 'missed', at(key(mon, 7 * w + 4), '08:00'));
  }
  const end = at(key(mon, 20), '22:00'); PMA.update(S, null, end);
  const rows = S.pmodel.rows, sum = k => PM.daySummary(rows[k] || {}).done;
  check('model: Mondays done', [0, 7, 14].every(i => sum(key(mon, i)) === 1));
  check('model: Wednesdays ("another day") carry no label', [2, 9, 16].every(i => sum(key(mon, i)) === null), [2, 9, 16].map(i => rows[key(mon, i)]));
  check('model: Fridays ("skipping today") are misses', [4, 11, 18].every(i => sum(key(mon, i)) === 0));
  const before = JSON.stringify(S.pmodel.pred);
  PMA.answerPlan(S, null, at(key(mon, 18), '09:00')); PMA.update(S, null, end + 60e3);
  check('Undo on the last Friday: the model re-learns without that miss', sum(key(mon, 18)) === null && JSON.stringify(S.pmodel.pred) !== before);
}

console.log(fail ? `plan-answer: ${fail} of ${pass + fail} FAILED` : `plan-answer: all ${pass} pass`);
process.exit(fail ? 1 : 0);
