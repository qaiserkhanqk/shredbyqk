// The older problems found during the audit of 28 Dec 2026 (QK, 29 Dec 2026: "Fix all the problems, older, newer, all").
// Each was reproduced here before its fix. Synthetic records only.
// Run: TZ=Asia/Dubai node tests/audit28-older-problems.test.mjs   (and TZ=Asia/Karachi)
const [RU, FA, EV, OWN, OPP, GATE, ST, GO, LB, REM, LO, TODAY, { eventsFromState }] = await Promise.all(['run-ui', 'firstaction', 'evidence', 'owner', 'opportunity', 'activity-gate', 'store', 'goals', 'leaderboard', 'remember', 'loadone', 'today', 'rehab-period'].map(f => import(`../js/${f}.js`)));
let n = 0, fails = 0; const ok = (name, c, info) => { n++; if (!c) { fails++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } };
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(), NOW = at(23, 20), H = 3600e3;

/* ---------- 1. Deleting a run ---------- */
const run = (id, t, over = {}) => ({ id, at: t, source: 'gps', distM: 5000, movingSec: 1800, elapsedSec: 1800, ...over });
const sess = (id, t, over = {}) => ({ at: t, ex: 'run', name: 'Run', reps: 0, secs: 1800, guided: true, kind: 'run', km: 5, workoutId: id, setId: id, runId: id, ...over });
const S1 = () => ({ profile: {}, runs: [run('r1', at(21, 7)), run('r2', at(22, 7))], sessions: [sess('r1', at(21, 7)), sess('r2', at(22, 7)), { at: at(22, 18), ex: 'bench', kg: 50, reps: 5, workoutId: 'w1' }],
  loads: [{ at: at(21, 7), rpe: 5, minutes: 30, kind: 'run' }, { at: at(22, 7), rpe: 5, minutes: 30, kind: 'run' }, { at: at(22, 18), rpe: 6, minutes: 40 }], run: { test: null, plan: { id: 'p', startedAt: at(20, 9) }, done: {}, log: [] } });
{ const S = S1(); RU.runDone(S, '0-1', { linkRunId: 'r2', now: at(22, 9) }); RU.runDone(S, '0-0', { km: 3, source: 'actual', now: at(21, 12) });
  const before = FA.eligibleActions(S, { now: NOW }).length;
  RU.runDelete?.(S, 'r2');
  ok('1 the deleted run is gone', S.runs.map(r => r.id).join() === 'r1');
  ok('1 its training goes with it', !S.sessions.some(s => s.runId === 'r2') && FA.eligibleActions(S, { now: NOW }).length === before - 1, S.sessions);
  ok('1 its load goes with it', LO.loadEntries(S, { now: NOW }).filter(l => l.at === at(22, 7)).length === 0, S.loads);
  ok('1 the plan session it ticked is open again', !S.run.done['0-1'] && !S.run.log.some(l => l.key === '0-1'), S.run);
  ok('1 the other run, the lifting and the other tick stay', S.sessions.some(s => s.runId === 'r1') && S.sessions.some(s => s.ex === 'bench') && !!S.run.done['0-0'] && S.run.log.length === 1 && S.loads.some(l => l.at === at(22, 18)) && S.loads.some(l => l.at === at(21, 7)));
  const same = JSON.stringify(S); RU.runDelete?.(S, 'r2'); RU.runDelete?.(S, 'nope'); RU.runDelete?.(S, null); ok('1 a second tap, or no such run, changes nothing', JSON.stringify(S) === same && S.runs.length === 1); }
{ const S = S1(); for (const s of S.sessions) delete s.runId, s.ex === 'run' && (delete s.workoutId, delete s.setId); RU.runDelete?.(S, 'r2');
  ok('1 a run saved before runs had ids on their session: matched by its exact time', S.sessions.filter(s => s.ex === 'run').map(s => s.at).join() === String(at(21, 7)), S.sessions); }
{ const S = { runs: [run('r9', at(22, 7))] }; RU.runDelete?.(S, 'r9'); ok('1 a run with nothing else recorded', S.runs.length === 0); }

/* ---------- 2. Account deleted, then a new one on the same phone ---------- */
const member = () => ({ ...ST.blank(), profile: { ...ST.blank().profile, name: 'Synthetic' }, ownerUid: 'old', cloud: {}, sessions: [{ at: at(20, 9), ex: 'bench', kg: 50, reps: 5 }] });
const left = () => ({ ...member(), serviceExit: { at: at(22, 9) } });
ok('2 an owner who only signed out still protects the phone', OWN.check(member(), 'new') === 'other' && OWN.check(member(), 'new', { mine: true }) === 'other');
{ const S = left();
  ok('2 after deleting the account a new sign-in is asked, not refused', OWN.check(S, 'new') === 'ask' && OWN.earlierEntries(S) === true, OWN.check(S, 'new'));
  ok('2 until answered nothing is taken', OWN.claim(S, 'new') === 'ask' && S.ownerUid === 'old');
  ok('2 "mine": the phone joins the new account', OWN.claim(S, 'new', { mine: true }) === 'ok' && S.ownerUid === 'new' && S.sessions.length === 1);
  ok('2 from then on it is protected again', OWN.check(S, 'third', { mine: true }) === 'other' && OPP.exitState(S, NOW) !== 'left', S.serviceExit);
  ok('2 the exit stays on record', S.serviceExit?.at === at(22, 9)); }
{ const S = left(), m = new Map(), ls = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } };
  ok('2 "not mine": set aside, and the new person starts empty', OWN.setAside(S, { ls, now: NOW }) === true && !S.sessions && OWN.asideCount(ls) === 1 && OWN.claim(S, 'new') === 'ok');
  ok('2 a phone in use cannot be set aside', OWN.setAside(member(), { ls, now: NOW }) === false); }
{ const S = { ...left(), serviceExit: { at: at(22, 9), returnedAt: at(22, 12) } }; ok('2 someone who came back is protected as before', OWN.check(S, 'new', { mine: true }) === 'other'); }
{ const S = left(), key = Object.keys(S).length; REM.get(S, 'x'); const M = Object.entries(S).find(([, v]) => v && typeof v === 'object' && Array.isArray(v.records))?.[1];
  M.records.push({ id: 'a', account: 'old', status: 'active' }, { id: 'b', account: 'someone', status: 'active' });
  OWN.claim(S, 'new', { mine: true }); ok('2 what the app was asked to remember comes along, and nobody else\'s', !!REM.get(S, 'a') && !REM.get(S, 'b'), M.records); }

/* ---------- 3. A stopped rehab session, then the check-in the app asks for ---------- */
const reh = (over = {}, S = {}) => ({ profile: {}, sessions: [], plan: { days: [1, 2, 3, 4, 5] }, ...S, rehab: { active: { cond: 'kneeOA', startedAt: at(1, 9), phase: 0, checkins: [], ...over } } });
const day = '2026-12-23', stop = { at: at(23, 10), answered: 0 }, ck = (t, over = {}) => ({ at: t, during: 3, ...over });
{ const S = reh({ stops: [stop], checkins: [ck(at(23, 10, 10))] });
  ok('3 it is not a finished session', EV.rehabEvents(S, { now: NOW }).length === 0 && EV.rehabOn(S, day, { now: NOW }) === 'stopped', EV.rehabOn(S, day, { now: NOW }));
  ok('3 no first action, no "rehab done" day', !FA.eligibleActions(S, { now: NOW }).some(a => a.kind === 'rehab') && EV.dayEvidence(S, day, { now: NOW }).training.rehab === false);
  const g = GATE.activityGate(S, { now: NOW }); ok('3 a stop with no warning sign holds nothing else back', g.reason === 'rehab' && g.exercise === true, g);
  ok('3 once checked in, rehab is not offered again that day', EV.rehabClosed(S, day, { now: NOW }) && !EV.rehabClosed(S, '2026-12-24', { now: NOW + 864e5 }));
  ok('3 before the check-in it still leads to it', !EV.rehabClosed(reh({ stops: [stop] }), day, { now: NOW }));
  const step = r => TODAY.nextStep({ hour: 20, weekday: 3, plan: { days: [] }, focus: 'recover', rehabOnly: true, rehab: { name: 'Knee', phase: 0, phases: 3, ...r } });
  ok('3 Home says rest, not done', step({ doneToday: true, stoppedToday: true }).title === 'Rest today' && step({ doneToday: true, stoppedToday: false }).title === "Today's rehab is done." && step({ doneToday: false }).kind === 'rehab', step({ doneToday: true, stoppedToday: true }));
  const signs = reh({ stops: [stop], paused: { at: at(23, 10, 5), where: 'Session stopped', level: 'urgent' }, checkins: [ck(at(23, 10, 10))] });
  ok('3 a stop for a warning sign still holds exercise', EV.rehabOn(signs, day, { now: NOW }) === 'safety-stop' && GATE.activityGate(signs, { now: NOW }).exercise === false);
  const score = r => LB.weekScore(S, null, NOW, { rule: r }).trainDays, none = r => LB.weekScore(reh(), null, NOW, { rule: r }).trainDays;
  ok('3 the live competition score never read rehab check-ins, and still does not', score('v1') === none('v1')); ok('3 the proposed rule (off) gives no day either', score('v2') === none('v2'), score('v2')); }
{ const S = reh({ checkins: [ck(at(23, 10, 10))] }); ok('3 a finished one counts as before', EV.rehabOn(S, day, { now: NOW }) === 'completed' && EV.dayEvidence(S, day, { now: NOW }).training.rehab === true && LB.weekScore(S, null, NOW, { rule: 'v2' }).trainDays === 1); }
{ const S = reh({ stops: [{ at: at(23, 8) }], checkins: [ck(at(23, 19))] }); ok('3 a session done much later that day counts', EV.rehabOn(S, day, { now: NOW }) === 'completed'); }
{ const S = reh({ stops: [{ at: at(23, 18) }], checkins: [ck(at(23, 9))] }); ok('3 one finished and checked in before the stop counts', EV.rehabOn(S, day, { now: NOW }) === 'completed'); }
{ const S = reh({ stops: [{ at: at(23, 10, 20) }], checkins: [] }, { sessions: [{ at: at(23, 10), ex: 'quadSet', reps: 8, rehab: true, workoutId: 'w', workoutDay: day }] });
  ok('3 sets done before the stop are not a finished session', EV.rehabEvents(S, { now: NOW }).length === 0, EV.rehabEvents(S, { now: NOW })); }
{ const S = reh({ stops: [{ at: NOW + H }], checkins: [ck(at(23, 10))] }); ok('3 a stop dated in the future is ignored', EV.rehabOn(S, day, { now: NOW }) === 'completed'); }
{ const S = reh({ stops: [{ at: at(22, 23, 30) }], checkins: [ck(at(23, 0, 20))] }); ok('3 stopped before midnight, checked in after it', EV.rehabOn(S, day, { now: NOW }) !== 'completed' && EV.rehabOn(S, '2026-12-22', { now: NOW }) === 'stopped'); }
{ const S = reh({ stops: [{ at: at(23, 18) }], checkins: [ck(at(23, 18, 10), { doneAt: at(23, 9) })] }), sets = { sessions: [{ at: at(23, 8, 50), ex: 'quadSet', reps: 8, rehab: true, workoutId: 'w', workoutDay: day }] };
  ok('3 finished in the morning, stopped in the evening, one record updated: the morning still counts, once', EV.rehabEvents(S, { now: NOW }).map(e => e.at).join() === String(at(23, 9)) && EV.rehabEvents({ ...S, ...sets }, { now: NOW }).length === 1, EV.rehabEvents({ ...S, ...sets }, { now: NOW })); }
{ const goal = S => GO.plan({ goal: 'lose', also: ['rehab'] }, S, NOW).today.find(t => t.id === 'rehab');
  ok('3 the "rehab" extra goal ticks when rehab is done, and not before', goal(reh({ checkins: [ck(at(23, 10))] }))?.done === true && goal(reh())?.done === false, [goal(reh({ checkins: [ck(at(23, 10))] })), goal(reh())]); }

/* ---------- Found by the independent review of the first fix (29 Dec 2026) ---------- */
const box = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } }; };
for (const exit of [{ at: at(22, 9), uid: 'old' }, { at: at(22, 9) }]) { const S = { ...left(), serviceExit: { ...exit } }, ls = box(); REM.get(S, 'x'); S.remember.records.push({ id: 'a', account: 'old', status: 'active' });
  OWN.setAside(S, { ls, now: NOW }); OWN.claim(S, 'new'); const back = OWN.bringBack(S, { merge: ST.merge3, base: ST.blank(), ls });
  ok('R1 "not mine", then added after all: the phone stays protected', back.ownerUid === 'new' && back.sessions.length === 1 && OWN.check(back, 'third') === 'other' && OWN.claim(back, 'third', { mine: true }) === 'other', [OWN.check(back, 'third'), back.serviceExit]);
  ok('R1 …and what it was asked to remember comes back too', !!REM.get(back, 'a')); }
for (const uid of ['old', undefined]) { const S = { ...left(), serviceExit: { at: Date.now() + H, uid } }; OWN.claim(S, 'new', { mine: true }); OPP.noteReturn(S, Date.now()); ok('R2 the phone clock moved back: still protected', OWN.check(S, 'third', { mine: true }) === 'other', S.serviceExit); }
{ const S = { ...member(), serviceExit: { at: at(22, 9), uid: 'someone-earlier' } }; ok('R2 an exit of another account opens nothing', OWN.check(S, 'new', { mine: true }) === 'other'); }
{ const S = { ...left(), food: { log: [], sentDays: { '2026-12-20': 'x' } } }; OWN.claim(S, 'new', { mine: true }); ok('R9 days sent to the deleted account are not taken as sent to the new one', !S.food.sentDays); }
{ const S = { ...left(), serviceExit: { at: at(22, 9), uid: 'old' } }, file = member(); OWN.keepExit?.(S, file); const other = { ...member(), ownerUid: 'x' }; OWN.keepExit?.(S, other);
  ok('R9 a backup from before the deletion does not lock the phone again', OWN.check(file, 'new') === 'ask' && !other.serviceExit); }
{ const S = reh({ stops: [{ at: at(22, 23, 30) }], checkins: [ck(at(23, 0, 20))] }), o = { now: at(23, 0, 21) }; ok('R3 stopped before midnight, checked in after it: not offered again', EV.rehabClosed(S, day, o) && EV.rehabOn(S, day, o) !== 'completed'); }
const quad = (...ts) => ({ sessions: ts.map(t => ({ at: t, ex: 'quadSet', reps: 8, rehab: true })) });
{ const S = reh({ stops: [{ at: at(23, 14) }] }, quad(at(23, 9), at(23, 9, 30))); ok('R3 a stop hours after the morning\'s sets does not undo them', EV.rehabOn(S, day, { now: NOW }) === 'completed' && EV.rehabClosed(S, day, { now: NOW })); }
for (const [name, x] of [['stamped', { sessions: [{ at: at(23, 18), ex: 'quadSet', reps: 8, rehab: true, workoutId: 'e', workoutDay: day }] }], ['unstamped', quad(at(23, 8, 50), at(23, 18))]]) {
  const S = reh({ stops: [{ at: at(23, 18, 5) }], checkins: [ck(at(23, 18, 10), { doneAt: at(23, 9) })] }, x);
  ok(`R4 the morning session counts beside a stopped evening one, ${name} sets`, EV.rehabEvents(S, { now: NOW }).length === 1 && EV.rehabOn(S, day, { now: NOW }) === 'completed', EV.rehabEvents(S, { now: NOW })); }
{ const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, S = reh({ stops: [{ at: at(23, 18) }], checkins: [ck(at(23, 18, 10), { doneAt: at(23, 9) })] }), done = eventsFromState(S, { zone }).filter(e => e.kind === 'session' && e.status === 'completed');
  ok('R5 the rehab report keeps the morning session, at its own time', done.length === 1 && done[0].at === at(23, 9), done); }
{ const S = reh({ stops: [stop], checkins: [ck(at(23, 10, 10))] }), t = GO.plan({ goal: 'lose', also: ['rehab'] }, S, NOW).today.find(x => x.id === 'rehab'); ok('R6 stopped: the extra goal is neither ticked nor offered', !t, t); }
{ const p = { stops: [stop], checkins: [] }, save = t => { const had = p.checkins[0], stamp = EV.checkinTimes?.(p, had, t); if (had) Object.assign(had, stamp); else p.checkins.push({ during: 3, ...stamp }); };
  save(at(23, 10, 10)); save(at(23, 17)); ok('R7 changing the pain score hours later does not turn a stop into a finish', EV.rehabOn(reh(p), day, { now: NOW }) === 'stopped' && EV.rehabClosed(reh(p), day, { now: NOW }), p.checkins); }
{ const p = { stops: [{ at: at(23, 18) }], checkins: [ck(at(23, 9))] }; Object.assign(p.checkins[0], EV.checkinTimes?.(p, p.checkins[0], at(23, 18, 10))); Object.assign(p.checkins[0], EV.checkinTimes?.(p, p.checkins[0], at(23, 18, 20)));
  ok('R7 a morning session keeps its time through later updates', EV.rehabEvents(reh(p), { now: NOW }).map(e => e.at).join() === String(at(23, 9)), p.checkins); }
{ const S = S1(); RU.runDone(S, '0-1', { linkRunId: 'r2', now: at(22, 9) }); S.run.done = {}; RU.runDelete(S, 'r2'); ok('R8 a run linked in an earlier plan leaves no load behind', !S.run.log.length && LO.loadEntries(S, { now: NOW }).length === 2, S.run.log); }
// Joining 347 (29 Dec 2026): its preview works the result out first and must leave the phone as it was.
{ const m = new Map(), ls = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
  const old = { ...ST.blank(), sessions: [{ at: NOW - 9e8, ex: 'squat', reps: 5 }] }; OWN.setAside(old, { ls, now: NOW });
  const S = { ...ST.blank(), ownerUid: 'new', remember: { records: [{ id: 'a', account: 'local', text: 'x' }] } }, was = JSON.stringify(S), kept = ls.getItem([...m.keys()][0]);
  const out = OWN.bringBack(S, { merge: ST.merge3, base: ST.blank(), ls, dry: true });
  ok('J1 the preview of bringing entries back changes nothing on the phone', JSON.stringify(S) === was && ls.getItem([...m.keys()][0]) === kept, S.remember);
  ok('J2 ...and its result files them under the new account', out?.sessions?.length === 1 && out.remember.records[0].account === 'new', out?.remember); }

console.log(`audit28-older-problems: ${n - fails} of ${n} checks passed (${process.env.TZ || 'local'})`); process.exit(fails ? 1 : 0);
