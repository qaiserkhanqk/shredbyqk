// "Every planned set logged = done" (QK, 22 Dec 2026, refining the finish rule): when every planned set of every exercise
// in the workout is logged, the app writes the finish record itself; no Finish tap, no question. js/workout-evidence.js
// allPlannedLogged / autoOutcome. Synthetic person; Monday 14 Dec 2026 is planned.
// Run: TZ=Asia/Dubai (and Asia/Karachi) node tests/autofinish.test.mjs
import * as WEV from '../js/workout-evidence.js';
import * as PMA from '../js/personal-model-app.js';
import * as OPP from '../js/opportunity.js';
import { dayWins } from '../js/wins.js';
let pass = 0, fail = 0;
const check = (n, ok, d = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(), MON = '2026-12-14';
const ID = { workoutId: 'w-a', opportunityId: 'o-a', workoutStart: at(14, 18), workoutDay: MON, workoutSlot: 'pm' };
const PLAN = { squat: 3, bench: 2 };
const base = () => ({ profile: { planAcceptedAt: at(1, 9) }, plan: { days: [1, 3, 5] }, sessions: [], checkins: [], opportunities: [], oppLog: [],
  wl: { identity: { ...ID }, day: new Date(at(14, 18)).toDateString(), start: at(14, 18), ids: ['squat', 'bench'] } });
let n = 0;
const log = (S, ex, extra = {}) => { const t = at(14, 18, 5) + 60e3 * n++; S.sessions.push({ ...ID, at: t, ex, reps: 5, kg: 60, setId: 's' + n, ...extra }); return t; };
const counts = S => Object.fromEntries(S.wl.ids.map(k => [k, S.sessions.filter(s => s.workoutId === ID.workoutId && s.ex === k && s.type !== 'W' && !s.deleted).length]));
const sync = (S, now = at(14, 19)) => WEV.autoOutcome(S, S.wl, { counts: counts(S), planned: PLAN }, now);
const status = S => OPP.range(S, MON, MON, at(15, 10))[0].status;
const win = S => dayWins(S, { key: MON, now: at(15, 10) }).find(x => /:training$/.test(x.id));

check('rule: every exercise at its planned sets', WEV.allPlannedLogged(['a', 'b'], { a: 3, b: 2 }, { a: 3, b: 2 }) && WEV.allPlannedLogged(['a'], { a: 4 }, { a: 3 }));
check('rule: one set short, or one exercise untouched → not all', !WEV.allPlannedLogged(['a', 'b'], { a: 3, b: 1 }, { a: 3, b: 2 }) && !WEV.allPlannedLogged(['a', 'b'], { a: 3 }, { a: 3, b: 2 }));
check('rule: an exercise with no planned number needs at least one set', WEV.allPlannedLogged(['a'], { a: 1 }, {}) && !WEV.allPlannedLogged(['a'], {}, {}));
check('rule: an empty workout is never "all done"', !WEV.allPlannedLogged([], {}, {}));
{ const S = base(); for (let i = 0; i < 3; i++) log(S, 'squat'); log(S, 'bench');
  check('one set short: nothing recorded, still started', sync(S) === null && !S.opportunities.length && status(S) === 'unknown');
  check('…and the question is asked later', PMA.finishAsk(S, at(14, 21))?.workoutId === 'w-a');
  log(S, 'bench'); const r = sync(S);
  check('last planned set logged: finish record written, no tap', r?.status === 'completed' && r.workoutId === 'w-a' && S.opportunities.length === 1, S.opportunities);
  check('calendar and Home: completed', status(S) === 'completed');
  check('learning model: completed', PMA.opportunities(S, MON, MON)[MON].find(o => o.id === 'plan').status === 'completed');
  check('reward: completed planned session', win(S)?.title === 'You completed your planned session', win(S));
  check('no question: "Did you finish?" and "Did you train?" both stay away', PMA.finishAsk(S, at(14, 21)) === null && PMA.trainAsk(S, at(14, 21)) === null);
  check('running it again writes nothing more', sync(S) === null && S.opportunities.length === 1);
  log(S, 'squat'); check('an extra set changes nothing', sync(S) === null && status(S) === 'completed');
  S.sessions = S.sessions.filter(s => !(s.ex === 'bench')).concat(); log(S, 'bench');
  const u = sync(S);
  check('a set undone afterwards: back to started, not done', u?.status === 'unknown' && status(S) === 'unknown' && OPP.range(S, MON, MON, at(15, 10))[0].started === true, S.opportunities);
  log(S, 'bench'); check('logged again: done again', sync(S)?.status === 'completed' && status(S) === 'completed'); }
{ const S = base(); log(S, 'squat', { type: 'W' }); log(S, 'squat', { type: 'W' }); log(S, 'squat', { type: 'W' }); log(S, 'bench', { type: 'W' }); log(S, 'bench', { type: 'W' });
  check('warm-ups never count toward the planned sets', sync(S) === null && status(S) !== 'completed'); }
{ const S = base(); for (let i = 0; i < 3; i++) log(S, 'squat'); log(S, 'bench'); log(S, 'bench');
  S.wl.ids = ['squat', 'bench', 'curl']; check('an exercise added and not done: not all done', sync(S) === null);
  S.wl.ids = ['squat', 'bench']; sync(S); S.wl.ids = ['squat', 'bench', 'curl'];
  check('an exercise added after it was done: back to started', sync(S)?.status === 'unknown' && status(S) === 'unknown'); }
{ const S = base(); for (let i = 0; i < 3; i++) log(S, 'squat'); log(S, 'bench'); log(S, 'bench');
  S.opportunities.push({ id: 'o-a', workoutId: 'w-a', day: MON, slot: 'pm', status: 'safety-stop', at: at(14, 18, 30), rev: 1, kind: 'strength' });
  check('a safety stop is never overwritten', sync(S) === null && S.opportunities.length === 1);
  const T = base(); for (let i = 0; i < 3; i++) log(T, 'squat'); log(T, 'bench'); log(T, 'bench');
  T.opportunities.push({ id: 'o-a', workoutId: 'w-a', day: MON, slot: 'pm', status: 'completed', at: at(14, 18, 50), rev: 1, kind: 'strength' });
  T.sessions.pop(); check('a Finish the person tapped is never taken back', sync(T) === null && T.opportunities.length === 1 && status(T) === 'completed'); }
{ const S = base(); delete S.wl.identity; check('no workout id: nothing written', sync(S) === null);
  const R = base(); R.wl.review = true; for (let i = 0; i < 3; i++) log(R, 'squat'); log(R, 'bench'); log(R, 'bench'); check('editing an old workout: nothing written', sync(R) === null && !R.opportunities.length); }
console.log(`autofinish: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
