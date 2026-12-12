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
  S.sessions.push({ at: at(mon, '19:00'), ex: 'squat' });
  check('trained later the same day anyway → completed (what happened wins)', status(S, mon) === 'completed');
  S.sessions = [];
  PMA.answerPlan(S, null, t);
  check('Undo takes the answer back → unknown again', status(S, mon) === 'unknown' && !S.oppLog.length);
  check('only the two answers are accepted', PMA.answerPlan(S, 'completed', t) === undefined && PMA.answerPlan(S, 'banana', t) === undefined && !S.oppLog.length);
  for (let i = 0; i < 250; i++) PMA.answerPlan(S, 'missed', t + i * DAY);
  check('the log keeps the last 200 answers', S.oppLog.length === 200 && S.oppLog[199].day === key(mon, 249), S.oppLog.length);
}

// Through the model: three weeks, Mondays trained, Wednesdays "Another day", Fridays "Skipping today".
{
  const S = person();
  for (let w = 0; w < 3; w++) {
    S.sessions.push({ at: at(key(mon, 7 * w), '18:40'), ex: 'squat' });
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
