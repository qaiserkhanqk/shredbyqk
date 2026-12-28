// Client retention brief, 27 Dec 2026, phases 2, 3 and 7: the week counts real work, once, on the day it was meant for.
// Reproduced on 6f8b8663: aborted, preview, warm-up, invalid and zero-rep sets, and sets of a deleted or safety-stopped
// workout, each completed a one-session week; a workout from 23:58 to 00:02 was two days.
// Run in Asia/Karachi, Asia/Dubai, UTC, Europe/London (clock changes). Synthetic member only.
import * as M from '../js/motivate.js';
import * as FA from '../js/firstaction.js';
import * as EV from '../js/evidence.js';
import * as W from '../js/wins.js';
import * as OPP from '../js/opportunity.js';
let fails = 0, n = 0; const ok = (name, c, d) => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
const L = (m, d, h = 12, min = 0, y = 2026) => new Date(y, m - 1, d, h, min).getTime(), DAY = 864e5, NOW = L(12, 27, 13);
const set = (at, x = {}) => ({ at, ex: 'squat', kg: 40, reps: 6, workoutId: 'w1', workoutDay: OPP.todayKey(at), ...x });
const one = (x, more = {}) => ({ profile: { weeklyGoal: 1 }, sessions: [set(L(12, 27, 10), x)], ...more });
const done = (S, now = NOW) => M.weekStatus(S, now).done;
const opp = (status, x = {}) => [{ id: 'o', day: '2026-12-27', workoutId: 'w1', status, at: L(12, 27, 11), rev: 1, slot: 'am', ...x }];

ok('a real working set counts', done(one({})) === 1);
for (const [w, x] of Object.entries({ aborted: { aborted: true }, preview: { preview: true }, 'warm-up': { type: 'W' }, invalid: { reps: null, kg: null }, 'marked invalid': { invalid: true }, 'zero reps': { reps: 0 },
  demo: { demo: true }, deleted: { deleted: true }, deletedAt: { deletedAt: NOW }, draft: { draft: true } })) {
  const S = one(x); ok(`${w}: not counted, and the first-action rule agrees`, done(S) === 0 && !FA.eligibleActions(S, { now: NOW }).length && M.weekStatus(S, NOW).state !== 'kept' && M.trainedDays(S, NOW).length === 0, M.weekStatus(S, NOW));
  const last = { ...S, sessions: S.sessions.map(s => ({ ...s, at: L(12, 16), workoutDay: '2026-12-16' })) }; ok(`${w} last week: that week is not kept`, M.weeksKept(last, NOW) === 0); }
for (const st of ['deleted', 'safety-stop']) for (const rehab of [false, true]) { const S = one({ rehab }, { opportunities: opp(st) }); ok(`${st} workout${rehab ? ' (rehab)' : ''}: not counted`, done(S) === 0 && !FA.eligibleActions(S, { now: NOW }).length); }
ok('completed workout counts', done(one({}, { opportunities: opp('completed') })) === 1);
ok('stopped early with real sets: the work is not erased', done(one({}, { opportunities: opp('partial') })) === 1);
ok('a finished class, a planned run and a recorded run count', [{ classes: [{ at: L(12, 27, 9), minutes: 20 }] }, { run: { log: [{ at: L(12, 27, 9) }] } }, { runs: [{ at: L(12, 27, 9), distM: 5000 }] }].every(x => done({ profile: { weeklyGoal: 1 }, ...x }) === 1));
ok('a class ended early or deleted does not', [{ early: true }, { deleted: true }].every(x => done({ profile: { weeklyGoal: 1 }, classes: [{ at: L(12, 27, 9), minutes: 20, ...x }] }) === 0));
ok('her own "yes, I trained" counts, as on the calendar', done({ profile: { weeklyGoal: 1 }, checkins: [{ at: L(12, 27, 9) }] }) === 1);
ok('phone and watch copies are one', done({ profile: { weeklyGoal: 1 }, sessions: [set(L(12, 27, 10), { setId: 's' }), set(L(12, 27, 10), { setId: 's', device: 'watch', sameWorkoutAs: 'w1', workoutId: 'x9' })] }) === 1);
/* Two workouts on one date: one day, two sessions. */
{ const S = { profile: {}, sessions: Array.from({ length: 6 }, (_, i) => set(L(12, 10 + i, 9), { workoutId: 'a' + i })).concat(set(L(12, 10, 18), { workoutId: 'b' })) };
  ok('two workouts on a date: one training day, both sessions kept', M.trainedDays(S, NOW).length === 6 && M.trainedSessions(S, NOW).length === 7 && /You have 7 sessions behind you/.test(M.comeback(S, NOW)?.text || ''), [M.trainedDays(S, NOW).length, M.comeback(S, NOW)]); }
/* Across midnight. */
{ const mid = (y, m, d) => ({ profile: { weeklyGoal: 1 }, sessions: [set(new Date(y, m - 1, d, 23, 58).getTime(), { workoutDay: OPP.todayKey(new Date(y, m - 1, d, 12).getTime()) }), set(new Date(y, m - 1, d + 1, 0, 2).getTime(), { workoutDay: OPP.todayKey(new Date(y, m - 1, d, 12).getTime()) })] });
  const S = mid(2026, 12, 21); ok('23:58 to 00:02: one day everywhere', M.trainedDays(S, NOW).length === 1 && M.activeDays(S, NOW).length === 1 && new Set(FA.actionDays(S, { now: NOW })).size === 1 && EV.sessionDays(S, { now: NOW }).join() === '2026-12-21', M.trainedDays(S, NOW).map(t => OPP.todayKey(t)));
  const sun = mid(2026, 12, 20); ok('Sunday to Monday: counts in the week it was meant for', done(sun) === 0 && M.weekStatus(sun, L(12, 20, 23, 59)).done === 1 && M.weeksKept(sun, NOW) === 1, [done(sun), M.weeksKept(sun, NOW)]);
  const nov = mid(2026, 11, 30); ok('month end: one day, in November', M.trainedDays(nov, NOW).map(t => OPP.todayKey(t)).join() === '2026-11-30');
  const late = { ...S, sessions: [...S.sessions, set(L(12, 21, 23, 50), { workoutDay: '2026-12-21', syncedAt: NOW })] }; ok('a set that syncs late joins its workout', M.trainedDays(late, NOW).length === 1); }
/* The start zone is kept after travel: a workout meant for 21 Dec stays there, whatever today's zone calls it. */
{ const S = { profile: {}, sessions: [set(L(12, 22, 0, 30), { workoutDay: '2026-12-21', workoutZone: 'Asia/Karachi' })] }; ok('travel: the intended day is kept', OPP.todayKey(M.trainedDays(S, NOW)[0]) === '2026-12-21'); }
/* Clock changes: a week is Monday to Sunday, not 168 hours (London: 29 March and 25 October 2026). */
{ const wk = (m, d) => Array.from({ length: 5 }, (_, i) => { const t = new Date(2026, m - 1, d + 7 * i, 0, 30).getTime(); return set(t, { workoutId: 'k' + i, workoutDay: OPP.todayKey(t) }); });
  for (const [name, m, d, now] of [['spring', 3, 9, new Date(2026, 3, 15, 12).getTime()], ['autumn', 10, 5, new Date(2026, 10, 11, 12).getTime()]]) {
    const S = { profile: { weeklyGoal: 1 }, sessions: wk(m, d) }; ok(`clock change (${name}): five Mondays are five weeks kept, one each`, M.weeksKept(S, now) === 5 && S.sessions.every(s => M.weekStatus(S, s.at + 6 * DAY).done === 1), [M.weeksKept(S, now), S.sessions.map(s => M.weekStatus(S, s.at + 6 * DAY).done)]); } }
/* Weeks with an agreed break are neither kept nor broken. */
{ const S = { profile: { weeklyGoal: 1 }, sessions: [set(L(12, 1), { workoutId: 'p' }), set(L(12, 15), { workoutId: 'q' })], opps: { v: 1, revs: [], ex: {}, felt: {}, pause: { kind: 'pause', from: '2026-12-07', until: '2026-12-13', at: L(12, 7) } } };
  ok('a week on an agreed break does not break the run, and is not counted', M.weeksKept(S, NOW) === 2, M.weeksKept(S, NOW));
  ok('the coach is not told she missed a week she had off', M.coachFlag({ ...S, sessions: [set(L(12, 26))], commit: { '2026-12-14': 2, '2026-12-07': 2 } }, NOW) === null); }
/* A lighter week they chose, and a plan that changed later. */
ok('a lighter week they set counts by its own number', M.weeksKept({ profile: { weeklyGoal: 3 }, commit: { '2026-12-14': 1 }, sessions: [set(L(12, 15))] }, NOW) === 1);
{ const S = { profile: { weeklyGoal: 2 }, plan: { days: [1, 3] }, sessions: [set(L(12, 14), { workoutId: 'a' }), set(L(12, 16), { workoutId: 'b' })], opps: { v: 1, ex: {}, felt: {}, pause: null, revs: [{ rev: 1, from: '2026-11-01', days: [1, 2, 3, 5] }, { rev: 2, from: '2026-12-21', days: [1, 3] }] } };
  ok('a past week is judged by the plan it had then', M.weeksKept(S, NOW) === 0, M.weeksKept(S, NOW)); }
/* No push when training is held today. */
{ const S = { profile: { weeklyGoal: 3 }, sessions: [set(L(12, 21))], dayBrain: { days: { '2026-12-27': { ill: true } } } }, w = M.weekStatus(S, NOW);
  ok('ill on Sunday with 2 to go: the count stays, the push goes', w.done === 1 && w.state === 'held' && !/to go|still fit|do th|Today is one|left/i.test(w.text), w); }
ok('nothing recorded is not called a miss', M.coachFlag({ profile: { weeklyGoal: 3 } }, NOW) === null && !/miss/i.test(M.weekStatus({}, NOW).text));
/* A safety stop is acknowledged, not credited. */
{ const S = one({ rehab: true }, { opportunities: opp('safety-stop'), plan: { days: [0] } }), w = W.dayWins(S, { now: NOW, key: '2026-12-27' }), l = W.winsLine(w, { suggestion: 'Do your workout.' });
  ok('safety stop: the kind words stay', w.some(x => /right call/.test(x.why)));
  ok('safety stop: not one of today\'s wins, no push to do more', l.count === 0 && !/win|step counts|workout/i.test(l.line) && /right call/.test(l.line), l);
  ok('safety stop: never celebrated', W.toCelebrate(w, [], { now: NOW }) === null);
  const both = W.winsLine([...w, { id: 'x', day: '2026-12-27', cat: 'mind', title: 'You took time for a calm practice', why: '' }]); ok('a real win beside it is still one win', both.count === 1 && /1 win today · You took time/.test(both.line), both); }
console.log(fails ? `${fails} of ${n} FAILED` : `cr-weekly-count: ALL PASS (${n})`); process.exit(fails ? 1 : 0);
