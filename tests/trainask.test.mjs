// "Did you train today?" (js/personal-model-app.js trainAsk / askLater, js/trainask-ui.js): when it is asked, when it
// is not, what each answer records, and that "Not now" never makes a miss. Run: node tests/trainask.test.mjs
process.env.TZ = 'Asia/Karachi';
import * as PM from '../js/personal-model.js';
import * as PMA from '../js/personal-model-app.js';
import { askHTML } from '../js/trainask-ui.js';

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + JSON.stringify(detail) : ''}`); };
const at = (k, hm) => new Date(`${k}T${hm}:00`).getTime();
const mon = '2026-11-02', tue = '2026-11-03'; // Monday is a planned day, Tuesday is not
const person = (time = '18:30') => ({ profile: {}, plan: { days: [1, 3, 5], time }, sessions: [], loads: [] });

{
  const S = person();
  check('planned day, 18:00: not yet', PMA.trainAsk(S, at(mon, '18:00')) === null);
  check('planned day, 20:00 (planned 18:30, so from 20:30): not yet', PMA.trainAsk(S, at(mon, '20:00')) === null);
  check('planned day, 20:45, nothing logged: asked about today', JSON.stringify(PMA.trainAsk(S, at(mon, '20:45'))) === JSON.stringify({ day: mon, yesterday: false }));
  check('no planned time: asked from 19:00', JSON.stringify(PMA.trainAsk(person(''), at(mon, '19:05'))) === JSON.stringify({ day: mon, yesterday: false }));
  check('next morning before noon: asked about yesterday', JSON.stringify(PMA.trainAsk(S, at(tue, '08:00'))) === JSON.stringify({ day: mon, yesterday: true }));
  check('next day after noon: not asked any more', PMA.trainAsk(S, at(tue, '13:00')) === null);
  check('not a planned day: never asked', PMA.trainAsk(S, at(tue, '21:00')) === null);
  // 21 Dec 2026 (QK 4.7 B1-3 follow-up): a logged set has reps and weight (a bare { at, ex } is not a set under the shared
  // rule, js/evidence.js); no Finish tapped, which is the case this check is about. Assertion unchanged.
  const L = person(); L.sessions.push({ at: at(mon, '18:40'), ex: 'squat', reps: 8, kg: 40 });
  check('trained and logged: not asked', PMA.trainAsk(L, at(mon, '21:00')) === null);
  const I = person(); I.dayBrain = { days: { [mon]: { ill: true } } };
  check('held for illness: not asked', PMA.trainAsk(I, at(mon, '21:00')) === null);
  const A = person(); PMA.answerPlan(A, 'rescheduled', at(mon, '09:00'));
  check('already answered "Not training today?": not asked', PMA.trainAsk(A, at(mon, '21:00')) === null);
}
{
  const S = person();
  PMA.askLater(S, mon, at(mon, '21:00'));
  check('"Not now": not asked again that day or the next morning', PMA.trainAsk(S, at(mon, '22:00')) === null && PMA.trainAsk(S, at(tue, '08:00')) === null);
  check('…and the day stays unknown, never a miss', PMA.opportunities(S, mon, mon)[mon][0].status === 'unknown');
  PMA.askLater(S, '2026-12-01', at('2026-12-01', '21:00'));
  check('"Not now" entries older than two weeks are dropped', !(mon in S.trainAsk));
}
for (const [v, label, y] of [['completed', 'Yes, I trained', 1], ['rescheduled', 'Moved it', null], ['missed', 'Skipped it', 0]]) {
  const S = person(), q = PMA.trainAsk(S, at(tue, '08:00'));
  PMA.answerPlan(S, v, at(tue, '08:00'), q.day);
  const o = PMA.opportunities(S, mon, mon)[mon][0];
  check(`"${label}" the next morning is saved for yesterday → ${v}`, o.status === v && S.oppLog[0].day === mon, S.oppLog);
  check(`…the model reads it as ${y === null ? 'no label' : y ? 'done' : 'a miss'}`, PM.daySummary(PM.cleanRow({ opps: [o] })).done === y);
  check('…and the question is gone', PMA.trainAsk(S, at(tue, '08:05')) === null);
}
{
  const h = askHTML({ day: mon, yesterday: false }), y = askHTML({ day: mon, yesterday: true });
  check('card: "Did you train today?" with four choices', /Did you train today\?/.test(h) && ['completed', 'rescheduled', 'missed', 'later'].every(v => h.includes(`data-trask="${v}"`)));
  check('card: "yesterday" in the morning', /Did you train yesterday\?/.test(y));
  check('card: nothing when not asked', askHTML(null) === '');
}
console.log(fail ? `trainask: ${fail} of ${pass + fail} FAILED` : `trainask: all ${pass} pass`);
process.exit(fail ? 1 : 0);
