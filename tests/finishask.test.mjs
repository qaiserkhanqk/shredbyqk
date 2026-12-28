// "Did you finish this workout?" (QK, 22 Dec 2026: a workout counts as done only when finished, and the app asks when
// real sets were logged with no Finish). js/personal-model-app.js finishAsk / answerFinish, js/trainask-ui.js.
// Synthetic person; Monday 14 Dec 2026 is planned. Run: TZ=Asia/Dubai (and Asia/Karachi) node tests/finishask.test.mjs
import * as PMA from '../js/personal-model-app.js';
import * as OPP from '../js/opportunity.js';
import { finishHTML, current } from '../js/trainask-ui.js';
import { dayWins } from '../js/wins.js';
let pass = 0, fail = 0;
const check = (n, ok, d = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(), MON = '2026-12-14', TUE = '2026-12-15';
const base = () => ({ profile: { planAcceptedAt: at(1, 9) }, plan: { days: [1, 3, 5] }, sessions: [], checkins: [], opportunities: [], oppLog: [] });
const W = (id, d, h) => ({ workoutId: 'w-' + id, opportunityId: 'o-' + id, workoutStart: at(d, h), workoutDay: `2026-12-${String(d).padStart(2, '0')}`, workoutSlot: h < 12 ? 'am' : 'pm' });
const set = (w, t, extra = {}) => ({ ...w, at: t, ex: 'squat', reps: 5, kg: 60, setId: `${w.workoutId}-${t}`, ...extra });
const left = () => { const S = base(), w = W('a', 14, 18); S.sessions.push(set(w, at(14, 18, 10)), set(w, at(14, 18, 20))); S.wl = { identity: { ...w }, day: new Date(at(14, 18)).toDateString(), ids: ['squat'] }; return S; };
const reward = S => dayWins(S, { key: MON, now: at(15, 10) }).find(x => /:training$/.test(x.id));
const status = (S, now = at(15, 10)) => OPP.range(S, MON, MON, now)[0].status;

{ const S = left();
  check('still training (20 min after the last set): not asked', PMA.finishAsk(S, at(14, 18, 40)) === null);
  check('89 minutes after the last set: not asked', PMA.finishAsk(S, at(14, 19, 49)) === null);
  const q = PMA.finishAsk(S, at(14, 19, 50));
  check('90 minutes after the last set: asked, about today', q?.workoutId === 'w-a' && q.day === MON && q.yesterday === false && q.sets === 2, q);
  check('next day: asked about yesterday, afternoon too', PMA.finishAsk(S, at(15, 15))?.yesterday === true);
  check('two days later: not asked any more', PMA.finishAsk(S, at(16, 9)) === null);
  check('"Did you train?" is not asked as well', PMA.trainAsk(S, at(14, 21)) === null); }
{ const S = left(), now = at(14, 21), q = PMA.finishAsk(S, now);
  check('before the answer: not done', status(S) === 'unknown' && reward(S)?.title === 'You logged 2 sets today' && /isn't marked as finished/.test(reward(S).why), reward(S));
  PMA.answerFinish(S, q, true, now);
  check('Yes: calendar and Home say completed', status(S) === 'completed', OPP.range(S, MON, MON, at(15, 10))[0]);
  check('Yes: the learning model says completed', PMA.opportunities(S, MON, MON)[MON].find(o => o.id === 'plan').status === 'completed');
  check('Yes: the reward counts it too', reward(S)?.title === 'You completed your planned session', reward(S));
  check('Yes: Home stops offering Resume', S.wl.done === true);
  check('Yes: one finish record, question gone', S.opportunities.length === 1 && PMA.finishAsk(S, now) === null); }
{ const S = left(), now = at(14, 21);
  PMA.answerFinish(S, PMA.finishAsk(S, now), false, now);
  check('No: stays started, nothing recorded as done', status(S) === 'unknown' && OPP.range(S, MON, MON, at(15, 10))[0].started === true && !S.opportunities.length);
  check('No: can still resume, and is not asked again', !S.wl.done && PMA.finishAsk(S, now) === null && PMA.finishAsk(S, at(15, 9)) === null); }
{ const S = base(), w = W('w', 14, 18); S.sessions.push(set(w, at(14, 18, 5), { kg: 20, type: 'W' }));
  check('warm-up alone: never asked', PMA.finishAsk(S, at(14, 21)) === null); }
for (const st of ['completed', 'stopped', 'safety-stop', 'partial', 'deleted']) { const S = left();
  S.opportunities.push({ id: 'o-a', workoutId: 'w-a', day: MON, slot: 'pm', status: st, at: at(14, 18, 30), rev: 1, kind: 'strength' });
  check(`already ended as "${st}": not asked`, PMA.finishAsk(S, at(14, 21)) === null); }
{ const S = base(), w = W('r', 14, 18); S.sessions.push(set(w, at(14, 18, 5), { ex: 'run', kind: 'run', guided: true, km: 5, reps: 0, secs: 1800 }));
  check('a finished run: not asked', PMA.finishAsk(S, at(14, 21)) === null); }
{ const S = base(), w = W('t', 15, 7); S.sessions.push(set(w, at(15, 7, 10)));
  check('an unplanned day with real sets: asked too', PMA.finishAsk(S, at(15, 12))?.day === TUE); }
{ const S = left(); PMA.answerPlan(S, 'completed', at(14, 20), MON);
  check('already said "I trained": not asked', PMA.finishAsk(S, at(14, 21)) === null); }
{ const S = left(), now = at(14, 21);
  S.askLog = [{ topic: 'later:diet', day: MON, at: at(14, 9) }];
  check('another question used this week\'s turn: still asked (it completes a record they started)', current(S, now)?.kind === 'finish');
  S.prefs = { askNone: true }; check('"no questions" switched on: respected', current(S, now) === null);
  S.prefs = { listenUntil: now + 1 }; check('"just listen" today: respected', current(S, now) === null); }
{ const h = finishHTML({ day: MON, yesterday: false, sets: 2 }), y = finishHTML({ day: MON, yesterday: true, sets: 1 });
  check('card: the question, Yes and No', /Did you finish this workout\?/.test(h) && /data-trfin="yes"/.test(h) && /data-trfin="no"/.test(h) && /2 sets/.test(h));
  check('card: says yesterday, and "1 set"', /yesterday/.test(y) && /1 set\b/.test(y)); }
console.log(`finishask: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
