// When is a PLANNED training day done? (21 Dec 2026, QK 4.7 brief Batch 1 item 3). One rule, js/evidence.js
// planDayFacts (built on sessionIndex), read by the calendar/Home day status (js/opportunity.js range, summary) and the
// personal model (js/personal-model-app.js opportunities). Rewards (js/wins.js) already used the shared rule and are
// checked separately below. Reproduced on 2b12b641: one 20 kg x 5 warm-up on a planned Monday made the day "completed".
// Synthetic person; Monday 14 Dec 2026 is planned (plan days Mon/Wed/Fri); "now" is Thursday 17 Dec 2026 10:00 local.
import * as OPP from '../js/opportunity.js';
import * as EV from '../js/evidence.js';
import { opportunities, trainAsk } from '../js/personal-model-app.js';
import { dayWins } from '../js/wins.js';
let pass = 0, fail = 0; const check = (n, c, x = '') => { if (c) { pass++; console.log('ok  ', n); } else { fail++; console.log('FAIL', n, x); } };
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const NOW = at(17, 10), MON = '2026-12-14';
const base = () => ({ profile: { planAcceptedAt: at(1, 9), name: 'Bilal' }, plan: { days: [1, 3, 5] }, sessions: [], checkins: [], opportunities: [], oppLog: [] });
const W = (id, d, h) => ({ workoutId: id, opportunityId: 'o-' + id, workoutStart: at(d, h), workoutDay: `2026-12-${String(d).padStart(2, '0')}`, workoutSlot: h < 12 ? 'am' : 'pm' });
const set = (w, d, h, m, extra = {}) => ({ ...w, at: at(d, h, m), ex: 'squat', reps: 5, kg: 60, setId: `${w.workoutId}-${h}${m}`, ...extra });
const day = S => OPP.range(S, MON, MON, NOW)[0];
const done = S => OPP.summary(S, MON, MON, NOW).completed;
const pm = S => (opportunities(S, MON, MON)[MON] || []).find(o => o.src === 'plan')?.status;

// 1. The audited case: one warm-up set (20 kg x 5, type W) and nothing else.
{ const S = base(), w = W('a1', 14, 7); S.sessions.push(set(w, 14, 7, 5, { kg: 20, type: 'W' }));
  check('warm-up only: zero completed sessions', done(S) === 0, JSON.stringify(day(S)));
  check('warm-up only: day not completed, nothing recorded as done', day(S).status !== 'completed' && day(S).done === null, JSON.stringify(day(S)));
  check('warm-up only: personal model does not call the plan done', pm(S) !== 'completed', pm(S));
  check('warm-up only: no training win (rewards, checked separately)', !dayWins(S, { key: MON, now: NOW }).some(x => /:training$/.test(x.id)), JSON.stringify(dayWins(S, { key: MON, now: NOW }).map(x => x.id))); }
// 2. A working set, no finish: started, neither done nor missed.
{ const S = base(), w = W('a2', 14, 7); S.sessions.push(set(w, 14, 7, 10));
  check('working set without finish: not completed', done(S) === 0 && day(S).status === 'unknown' && day(S).started === true, JSON.stringify(day(S)));
  check('working set without finish: personal model not completed', pm(S) !== 'completed', pm(S)); }
// 3. Finished: completed.
{ const S = base(), w = W('a3', 14, 7); S.sessions.push(set(w, 14, 7, 10), set(w, 14, 7, 15)); S.opportunities.push({ id: w.opportunityId, workoutId: w.workoutId, day: MON, slot: 'am', status: 'completed', at: at(14, 8), rev: 1 });
  check('finished session: completed, recorded in the app', done(S) === 1 && day(S).done === 'app', JSON.stringify(day(S)));
  check('finished session: personal model completed', pm(S) === 'completed', pm(S)); }
// 4. Explicit partial.
{ const S = base(), w = W('a4', 14, 7); S.sessions.push(set(w, 14, 7, 10)); S.opportunities.push({ id: w.opportunityId, workoutId: w.workoutId, day: MON, slot: 'am', status: 'partial', at: at(14, 8), rev: 1 });
  check('explicit partial: partial, not completed', day(S).status === 'partial' && done(S) === 0, JSON.stringify(day(S)));
  check('explicit partial: personal model partial', pm(S) === 'partial', pm(S)); }
// 5. Adjusted completion: the lighter version finished.
{ const S = base(), w = W('a5', 14, 7); S.sessions.push(set(w, 14, 7, 10)); S.opportunities.push({ id: w.opportunityId, workoutId: w.workoutId, day: MON, slot: 'am', status: 'completed', adjusted: true, at: at(14, 8), rev: 1 });
  check('adjusted completion: completed and marked adjusted (never "same work")', day(S).status === 'completed' && day(S).adjustment?.kind === 'lighter' && day(S).equivalence === 'unknown', JSON.stringify(day(S))); }
// 6. Safety stop: never completed, never a miss.
{ const S = base(), w = W('a6', 14, 7); S.sessions.push(set(w, 14, 7, 10)); S.opportunities.push({ id: w.opportunityId, workoutId: w.workoutId, day: MON, slot: 'am', status: 'safety-stop', at: at(14, 7, 20), rev: 1 });
  check('safety stop: held, not completed, not missed', day(S).status === 'held' && done(S) === 0, JSON.stringify(day(S)));
  check('safety stop: personal model blocked', pm(S) === 'blocked', pm(S)); }
// 7. Moved to Tuesday: Monday deferred.
{ const S = base(); S.planChange = { changes: { c1: { choice: 'move', before: { date: MON }, after: { date: '2026-12-15' } } } };
  check('moved: Monday deferred, not missed', day(S).status === 'deferred', JSON.stringify(day(S))); }
// 8. Undo / delete: a deleted session is gone everywhere.
{ const S = base(), w = W('a8', 14, 7); S.sessions.push(set(w, 14, 7, 10)); S.opportunities.push({ id: w.opportunityId, workoutId: w.workoutId, day: MON, slot: 'am', status: 'completed', at: at(14, 8), rev: 1 }, { id: w.opportunityId, workoutId: w.workoutId, day: MON, slot: 'am', status: 'deleted', at: at(14, 9), rev: 2 });
  check('deleted after finishing: not completed', done(S) === 0, JSON.stringify(day(S)));
  const S2 = base(), w2 = W('a8b', 14, 7); S2.sessions.push(set(w2, 14, 7, 10, { deleted: true }));
  check('deleted set: not even started', !day(S2).started && done(S2) === 0, JSON.stringify(day(S2))); }
// 9. Self-report: kept apart from a recorded session.
{ const S = base(); S.checkins.push({ at: at(14, 20), trained: true });
  check('self-report: completed by the person\'s word, source "you"', day(S).status === 'completed' && day(S).done === 'you', JSON.stringify(day(S))); }
// 10. An unrelated run on a strength day.
{ const S = base(); S.sessions.push({ at: at(14, 18), ex: 'run', name: 'Run', reps: 0, secs: 1800, good: 0, guided: true, kind: 'run', km: 5, workoutId: 'r10', setId: 'r10' });
  check('unrelated run: strength day not completed, run listed as other', done(S) === 0 && (day(S).other || []).includes('run'), JSON.stringify(day(S)));
  check('unrelated run: personal model plan not completed', pm(S) !== 'completed', pm(S));
  const R = base(); R.run = { plan: { id: '5k', startedAt: at(1, 9) } }; R.sessions = S.sessions;
  check('a run on a running plan does complete the day', done(R) === 1, JSON.stringify(day(R)));
  const Wt = base(); Wt.outside = [{ id: 'running|1', activity: 'running', start: at(14, 18), end: at(14, 18, 40), mins: 40 }];
  check('unrelated watch run: not completed', done(Wt) === 0 && (day(Wt).other || []).includes('running'), JSON.stringify(day(Wt))); }
// 11. Midnight: a session started 23:40 Monday and finished 00:20 Tuesday stays on Monday.
{ const S = base(), w = W('a11', 14, 23); S.sessions.push(set(w, 14, 23, 45), set(w, 15, 0, 15)); S.opportunities.push({ id: w.opportunityId, workoutId: w.workoutId, day: MON, slot: 'pm', status: 'completed', at: at(15, 0, 20), rev: 1 });
  check('across midnight: Monday completed once', done(S) === 1 && OPP.range(S, '2026-12-15', '2026-12-15', NOW).length === 0, JSON.stringify(day(S))); }
// 12. Duplicate watch import: the same strength workout from the watch, overlapping the app session, counts once.
{ const S = base(), w = W('a12', 14, 7); S.sessions.push(set(w, 14, 7, 10)); S.opportunities.push({ id: w.opportunityId, workoutId: w.workoutId, day: MON, slot: 'am', status: 'completed', at: at(14, 8), rev: 1 });
  S.outside = [{ id: 'strength|a', activity: 'strength', start: at(14, 7), end: at(14, 8), mins: 60 }, { id: 'strength|a', activity: 'strength', start: at(14, 7), end: at(14, 8), mins: 60 }];
  check('duplicate watch import: one session, source app', done(S) === 1 && day(S).sessions === 1 && day(S).done === 'app', JSON.stringify(day(S)));
  const O = base(); O.outside = [{ id: 'strength|b', activity: 'strength', start: at(14, 17), end: at(14, 18), mins: 60 }];
  check('a strength workout recorded on the watch alone completes the day (source watch)', done(O) === 1 && day(O).done === 'watch', JSON.stringify(day(O))); }
// 13. Two distinct sessions on one day stay two.
{ const S = base(), a = W('a13', 14, 7), b = W('b13', 14, 18);
  S.sessions.push(set(a, 14, 7, 10), set(b, 14, 18, 10));
  S.opportunities.push({ id: a.opportunityId, workoutId: a.workoutId, day: MON, slot: 'am', status: 'completed', at: at(14, 8), rev: 1 }, { id: b.opportunityId, workoutId: b.workoutId, day: MON, slot: 'pm', status: 'completed', at: at(14, 19), rev: 1 });
  check('two sessions one day: two kept, plan completed once', day(S).sessions === 2 && done(S) === 1, JSON.stringify(day(S)));
  const ix = EV.sessionIndex(S, MON, MON, { now: NOW })[MON];
  check('two sessions one day: evidence index has both', ix.length === 2 && ix.every(x => EV.isDone(x.outcome)));
  const list = opportunities(S, MON, MON)[MON] || [];
  check('two sessions one day: personal model has the plan plus one extra, both completed', list.length === 2 && list.every(o => o.status === 'completed'), JSON.stringify(list)); }
// 14. Today, warm-up done and left: still planned, Resume offered (started), not completed.
{ const S = base(), T = at(16, 7), w = { ...W('a14', 16, 7) }; S.sessions.push(set(w, 16, 7, 10));
  const r = OPP.range(S, '2026-12-16', '2026-12-16', at(16, 9))[0];
  check('today, sets but no finish: planned with started (offer Resume)', r.status === 'planned' && r.started === true, JSON.stringify(r)); }
// 21 Dec 2026 (found by the full unit suite, trainask "trained and logged: not asked"): working sets logged with no
// Finish are "started"; the evening "Did you train?" question must not ask someone who visibly trained (the app offers
// Resume instead). A warm-up alone still gets the question.
{ const S = base(), w = W('a20', 14, 18); S.sessions.push(set(w, 14, 18, 10), set(w, 14, 18, 15));
  check('working sets, no finish: not asked "Did you train?"', trainAsk(S, at(14, 21)) === null, JSON.stringify(trainAsk(S, at(14, 21)))); }
{ const S = base(), w = W('a21', 14, 18); S.sessions.push(set(w, 14, 18, 5, { kg: 20, type: 'W' }));
  check('warm-up only: still asked "Did you train?"', JSON.stringify(trainAsk(S, at(14, 21))) === JSON.stringify({ day: MON, yesterday: false }), JSON.stringify(trainAsk(S, at(14, 21)))); }
// 22 Dec 2026 (QK: all planned sets, or Finish): a guided hold inside a lifting workout (same workout id; js/app.js saves it
// with guided: true) used to mark the WHOLE workout completed (reproduced on 361c2abe: one bench set + one side plank =
// "completed"). A guided entry finishes only itself; a workout that is nothing but guided entries is still complete.
{ const S = base(), w = W('a30', 14, 18); S.sessions.push(set(w, 14, 18, 10), { ...w, at: at(14, 18, 20), ex: 'sidePlank', reps: 30, good: 0, guided: true, kind: 'gym', setId: 'a30-hold' });
  check('one lift set + a guided hold, no finish: not completed', done(S) === 0 && day(S).status === 'unknown' && day(S).started === true, JSON.stringify(day(S)));
  const H = base(), h = W('a31', 14, 18); H.sessions.push({ ...h, at: at(14, 18, 5), ex: 'sidePlank', reps: 30, good: 0, guided: true, kind: 'gym', setId: 'a31-hold' }, set(h, 14, 18, 10));
  H.opportunities.push({ id: h.opportunityId, workoutId: h.workoutId, day: MON, slot: 'pm', status: 'completed', at: at(14, 19), rev: 1 });
  check('hold first, then lifts, finished: counts for the strength plan', done(H) === 1 && day(H).done === 'app', JSON.stringify(day(H)));
  const G = base(); G.run = { plan: { id: '5k', startedAt: at(1, 9) } }; G.sessions.push({ at: at(14, 18), ex: 'run', name: 'Run', reps: 0, secs: 1800, good: 0, guided: true, kind: 'run', km: 5, workoutId: 'r30', setId: 'r30' });
  check('a guided run on its own is still complete when saved', done(G) === 1, JSON.stringify(day(G))); }
console.log(`workout-done-b13: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
