// Safety and activation brief (27 Dec 2026), phases 2, 3, 4 and 8: what counts as a finished rehab session, when it
// happened, and how many training days there were. Synthetic people only.
// Run: TZ=Asia/Dubai node tests/sa-activity-credit.test.mjs   (also Asia/Karachi, UTC, America/New_York)
import { runner } from './lib/ir-qa.mjs';
import * as EV from '../js/evidence.js';
import * as FA from '../js/firstaction.js';
import * as USE from '../js/usage.js';
import * as ACQ from '../js/acquisition.js';
import { activatedWithin24h, cohortReport } from '../js/cohort.js';
import { dayWins } from '../js/wins.js';
import { lastVerified } from '../js/membership.js';
import { proposeAwards } from '../js/awards.js';
import { activeDays } from '../js/store.js';
import { weekReport } from '../js/weekly.js';
import { weekScore } from '../js/leaderboard.js';
import { eventsFromState } from '../js/rehab-period.js';
const { ok, done } = runner();
const H = 3600e3, MIN = 60e3, DAY = 864e5, at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const START = at(21, 12), OBS = at(22, 10), DONE = at(22, 14), NOW = at(22, 15), hr = t => (t - START) / H;
const person = (checkins, over = {}) => ({ profile: {}, measure: { milestones: { first_start: START } }, rehab: { active: { cond: 'kneeOA', startedAt: at(20, 9), phase: 0, checkins } }, ...over });
const rehabHours = (S, now = NOW) => FA.eligibleActions(S, { now }).filter(a => a.kind === 'rehab').map(a => hr(a.at));
const member = (S, now = NOW) => USE.cohortMember(S, { now });
const real = { at: DONE, during: 2, after: 2, nextMorning: null };

// ---------- Phase 2: the four cases in the brief ----------
const CASES = [['a symptom note', [{ at: OBS, during: null, symptomOnly: true }, real]], ['a deleted check-in', [{ at: OBS, during: 8, deleted: true }, real]], ['nothing earlier', [real]]];
for (const [n, k] of CASES) { const S = person(k);
  ok(`2 ${n}, then a real session: one action, at hour 26`, rehabHours(S).join() === '26', rehabHours(S));
  ok(`2 ${n}: not active within 24 hours`, activatedWithin24h(member(S)) === false, member(S)); }
{ const S = person([{ at: OBS, during: 1, after: 1 }, real]); ok('2 an earlier session that was really done: hour 22, active within 24 hours', rehabHours(S)[0] === 22 && activatedWithin24h(member(S)) === true, rehabHours(S)); }
for (const [n, k] of [['deleted by time stamp', { during: 3, deletedAt: DONE }], ['deleted by status', { during: 3, status: 'deleted' }], ['a draft', { during: 3, draft: true }], ['with no pain answer', { after: 3 }], ['with a blank answer', { during: '' }], ['a demo', { during: 3, demo: true }]])
  ok(`2 an earlier record that is ${n} is not a session`, rehabHours(person([{ at: OBS, ...k }, real])).join() === '26', rehabHours(person([{ at: OBS, ...k }, real])));
ok('2 the same check-in synced twice is one action', rehabHours(person([real, { ...real }])).join() === '26');
ok('2 a finished programme kept in history as well as active is counted once', (() => { const S = person([real]); S.rehab.history = [structuredClone(S.rehab.active)]; return rehabHours(S).join() === '26'; })());
ok('2 a finished programme on its own still counts', (() => { const S = person([]); S.rehab.history = [{ ...S.rehab.active, startedAt: at(1, 9), checkins: [real] }]; S.rehab.active = null; return rehabHours(S).join() === '26'; })());
ok('2 two injuries on one day: each session has its own time', (() => { const S = person([real]); S.rehab.history = [{ cond: 'lbp', startedAt: at(2, 9), checkins: [{ at: OBS, during: 1 }] }]; return rehabHours(S).join() === '22,26'; })());
ok('2 one injury\'s note does not borrow the other one\'s session', (() => { const S = person([real]); S.rehab.history = [{ cond: 'lbp', startedAt: at(2, 9), checkins: [{ at: OBS, during: null, symptomOnly: true }] }]; return rehabHours(S).join() === '26'; })());
ok('2 a correction made offline moves the credit with it', (() => { const S = person([{ at: OBS, during: 8 }, real]), a = rehabHours(S).join(); S.rehab.active.checkins[0].deleted = true; return a === '22,26' && rehabHours(S).join() === '26'; })());
ok('2 a session from before the start (a late import) is never the first action', FA.firstEligibleAction(person([{ at: at(20, 10), during: 1 }, real]), { since: START, now: NOW }).at === DONE);
ok('2 a session dated later than now does not count', rehabHours(person([{ at: at(23, 9), during: 1 }])).length === 0);
for (const [n, t, want] of [['23:59:59', DAY - 1000, true], ['exactly 24:00:00', DAY, true], ['24:00:01', DAY + 1000, false]])
  ok(`2 the 24-hour line: ${n} after the start is ${want ? 'inside' : 'outside'}`, activatedWithin24h(member(person([{ at: START + t, during: 1 }]), START + 2 * DAY)) === want);
{ const young = member(person([]), START + 5 * H), rep = cohortReport([young], { now: START + 5 * H }), txt = JSON.stringify(rep);
  ok('2 someone still inside their first day is not a failure', !(activatedWithin24h(young) === false && /"activated[^}]*"n":1/.test(txt)), txt.slice(0, 400)); }
ok('2 days in use agree with the actions', FA.actionDays(person(CASES[0][1]), { now: NOW }).join() === USE.meaningfulDays(person(CASES[0][1]), { now: NOW }).join() && EV.activeDays(person([{ at: OBS, during: null, symptomOnly: true }]), { now: NOW }).length === 0);
ok('2 a symptom note alone gives no win, no "training done" and no rehab day', (() => { const S = person([{ at: OBS, during: null, symptomOnly: true }]), k = EV.keyOf(OBS), e = EV.dayEvidence(S, k, { now: NOW }).training; return !dayWins(S, { now: NOW, key: k }).some(w => ['rehab', 'training'].includes(w.cat)) && !e.rehab && !e.met && EV.rehabOn(S, k, { now: NOW }) === 'symptom-check'; })());

// An acquisition success already recorded for a note: corrected in the open, the first count left as written
{ const S = person(CASES[0][1]); ACQ.begin(S, START); ACQ.success(S, { kind: 'rehab', at: OBS }, { now: OBS + MIN });
  const days = JSON.stringify(S.acq.days), was = ACQ.summary(S), n = Object.entries(was).filter(([k]) => k.startsWith('success|')).reduce((a, [, v]) => a + v, 0);
  const did = ACQ.correctSuccess(S, a => EV.rehabRecordAt(S, a.at, { now: NOW }) === 'not-a-session', { now: NOW });
  const net = Object.entries(ACQ.summary(S)).filter(([k]) => k.startsWith('success|')).reduce((a, [, v]) => a + v, 0);
  ok('2 a wrong success is corrected: the old count stays on record, a dated correction sits beside it, the total is right', n === 1 && did && JSON.stringify(S.acq.days) === days && S.acq.fixes.length === 1 && S.acq.fixes[0].why === 'not-a-session' && net === 0, S.acq);
  ok('2 the correction runs once', !ACQ.correctSuccess(S, () => true, { now: NOW }) && S.acq.fixes.length === 1);
  ok('2 the real session is then the one success', ACQ.success(S, FA.firstEligibleAction(S, { since: START, now: NOW }), { now: NOW }) && Object.entries(ACQ.summary(S)).filter(([k]) => k.startsWith('success|')).reduce((a, [, v]) => a + v, 0) === 1); }
{ const S = person([real]); ACQ.begin(S, START); ACQ.success(S, { kind: 'rehab', at: DONE - MIN }, { now: NOW });
  ok('2 a success whose record cannot be found any more is left alone (a check-in can be updated later the same day)', EV.rehabRecordAt(S, DONE - MIN, { now: NOW }) === null && !ACQ.correctSuccess(S, a => EV.rehabRecordAt(S, a.at, { now: NOW }) === 'not-a-session', { now: NOW }));
  ok('2 a correct success is never corrected', EV.rehabRecordAt(S, DONE, { now: NOW }) === 'session'); }

// ---------- Phase 3: the workout's own outcome decides ----------
const SET = (over = {}) => ({ ex: 'squat', kg: 40, reps: 6, at: at(22, 10), workoutId: 'w1', workoutDay: '2026-12-22', rehab: true, ...over });
const OPPS = status => [{ id: 'o1', workoutId: 'w1', day: '2026-12-22', status, at: at(22, 11), rev: 1, slot: 'am', kind: 'strength' }];
const shape = (status, rehab, over = {}) => ({ profile: {}, sessions: [SET(rehab ? {} : { rehab: undefined })], opportunities: OPPS(status), ...over });
const kinds = S => FA.eligibleActions(S, { now: NOW }).map(a => a.kind), cats = S => dayWins(S, { now: NOW, key: '2026-12-22' }).map(w => w.cat);
ok('3 the synthetic outcome is read by the app', EV.sessionIndex(shape('safety-stop', true), '2026-12-22', '2026-12-22', { now: NOW })['2026-12-22'][0].outcome === 'safety-stop');
for (const rehab of [true, false]) {
  const w = rehab ? 'rehab' : 'training', del = shape('deleted', rehab), stop = shape('safety-stop', rehab), fin = shape('completed', rehab);
  ok(`3 ${w} deleted: no action, no win, not a day`, !kinds(del).length && !cats(del).some(c => ['rehab', 'training'].includes(c)) && !EV.activeDays(del, { now: NOW }).length && EV.rehabOn(del, '2026-12-22', { now: NOW }) === null, [kinds(del), cats(del)]);
  ok(`3 ${w} stopped for safety: no action, no "completed" win`, !kinds(stop).length && !cats(stop).includes('rehab') && !dayWins(stop, { now: NOW, key: '2026-12-22' }).some(x => /completed|did today/i.test(x.title)), [kinds(stop), dayWins(stop, { now: NOW, key: '2026-12-22' })]);
  ok(`3 ${w} stopped for safety: the kind words about stopping stay`, dayWins(stop, { now: NOW, key: '2026-12-22' }).some(x => /right call/.test(x.why)));
  ok(`3 ${w} finished: one action and one win, of the right kind`, kinds(fin).join() === (rehab ? 'rehab' : 'workout') && cats(fin).filter(c => ['rehab', 'training'].includes(c)).join() === w, [kinds(fin), cats(fin)]);
}
{ const S = shape('completed', true, { rehab: { active: { cond: 'kneeOA', startedAt: at(20, 9), checkins: [{ at: at(22, 11), during: 2 }] } } });
  ok('3 one session known by its sets and its check-in: one action, one win', kinds(S).join() === 'rehab' && cats(S).filter(c => ['rehab', 'training'].includes(c)).join() === 'rehab', [kinds(S), cats(S)]);
  ok('3 the action keeps the time it was done', FA.eligibleActions(S, { now: NOW })[0].at === at(22, 10));
  const two = structuredClone(S); two.rehab.active.checkins.push({ at: at(22, 14), during: 1 });
  ok('3 a second check-in later that day is its own session', kinds(two).join() === 'rehab,rehab');
  const off = shape('safety-stop', true, { rehab: S.rehab });
  ok('3 a check-in after a safety stop does not turn the stop into a finish', !kinds(off).length && !cats(off).includes('rehab'), [kinds(off), cats(off)]);
  const early = shape('safety-stop', true, { rehab: { active: { ...S.rehab.active, checkins: [{ at: at(22, 8), during: 2 }] } } });
  ok('3 a session finished earlier that day still counts', kinds(early).join() === 'rehab'); }
ok('3 a rehab workout ended part way is work done, not a finished rehab session', (() => { const S = shape('partial', true); return kinds(S).join() === 'workout' && !cats(S).includes('rehab'); })(), [kinds(shape('partial', true)), cats(shape('partial', true))]);
ok('3 a workout with ordinary and rehab sets, finished: one of each kind at most, never two for one set', (() => { const S = shape('completed', true); S.sessions.push(SET({ ex: 'bench', at: at(22, 10, 20), rehab: undefined })); const k = kinds(S); return k.filter(x => x === 'rehab').length === 1 && k.filter(x => x === 'workout').length === 1; })());
{ const S = { ...shape('safety-stop', true), rehab: { active: { cond: 'kneeOA', startedAt: at(20, 9), phase: 0, checkins: [{ at: at(22, 16), during: 3 }] } } }, done = eventsFromState(S, { zone: Intl.DateTimeFormat().resolvedOptions().timeZone }).filter(e => e.kind === 'session');
  ok('3 the report does not turn a check-in after a safety stop into a finished session', done.length === 0, done); }
ok('3 the rehab report leaves the stopped and deleted ones out of "completed"', ['deleted', 'safety-stop'].every(s => { const S = shape(s, true, { rehab: { active: { cond: 'kneeOA', startedAt: at(20, 9), checkins: [] } } }); return !eventsFromState(S, { zone: Intl.DateTimeFormat().resolvedOptions().timeZone }).some(e => e.kind === 'session' && e.status === 'completed'); }));
// Phase 8: no prize advantage
for (const rule of ['v1', 'v2']) { const none = weekScore({ profile: {}, plan: { days: [1, 3, 5] }, sessions: [], opportunities: OPPS('deleted') }, null, NOW, { rule }).trainDays, d = s => weekScore({ ...shape(s, true), plan: { days: [1, 3, 5] } }, null, NOW, { rule }).trainDays;
  ok(`8 ${rule}: a deleted rehab workout gives no competition day`, d('deleted') === none, [d('deleted'), none]);
  ok(`8 ${rule}: a finished one gives one`, d('completed') === none + 1, [d('completed'), none]);
  if (rule === 'v2') ok('8 v2: a safety-stopped rehab workout gives no competition day', d('safety-stop') === none, [d('safety-stop'), none]); }

// The monthly prize: extra rehab that was deleted or stopped for safety must not break a tie in anyone's favour
for (const status of ['deleted', 'safety-stop', 'completed']) {
  const base = [{ at: at(21, 9), ex: 'squat', weight: 40, kg: 40, reps: 6, workoutId: 'w0', workoutDay: '2026-12-21' }], pl = { plan: { days: [1, 2, 3, 5] } }, op0 = { id: 'o0', workoutId: 'w0', day: '2026-12-21', slot: 'am', status: 'completed', at: at(21, 10), rev: 1, kind: 'strength' }, extra = status === 'completed';
  const of = S => { const r = weekScore(S, null, NOW, { rule: 'v2' }); return { r, days: r.trainDays }; };
  const a = of({ profile: {}, ...pl, sessions: base, opportunities: [op0] }), b = of({ ...shape(status, true), ...pl, sessions: [...base, ...shape(status, true).sessions], opportunities: [op0, ...OPPS(status)] });
  ok(`8 ${status} rehab: ${extra ? 'one more qualifying day' : 'no extra qualifying day'}`, a.days === 1 && b.days === (extra ? 2 : 1), [a.days, b.days]);
  const rows = [['a', a], ['b', b]].map(([client_id, x]) => ({ client_id, score: x.days * 10, exact: x.days * 10, weeks: 1, planShare: 25 }));
  const m = { a: { role: 'client', optedIn: true, joinedKey: '2026-11-01', activeWeeks: 5 }, b: { role: 'client', optedIn: true, joinedKey: '2026-11-01', activeWeeks: 5 } }, p = proposeAwards(rows, m, 'LM2026-12');
  ok(`8 ${status} rehab: ${extra ? 'the member who did more comes first' : 'the two stay level and it is left to the coach'}`, extra ? p.slots[0]?.client_id === 'b' : p.slots[0]?.state === 'tie', p);
}

// ---------- Phase 4: training days in the summary ----------
const lift = (t, over = {}) => ({ ex: 'squat', kg: 40, reps: 6, at: t, ...over }), n28 = (S, now = NOW) => lastVerified(S, now)?.days28 ?? 0, cohortDays = (S, now = NOW) => FA.actionDays(S, { now }).length;
const same = (n, S, want, now) => ok(`4 ${n}: ${want} day${want === 1 ? '' : 's'}, the same in the cohort`, n28(S, now) === want && cohortDays(S, now) === want, [n28(S, now), cohortDays(S, now)]);
const w = (id, day, ...ts) => ts.map(t => lift(t, { workoutId: id, workoutDay: day }));
same('a workout that crosses midnight', { sessions: w('w1', '2026-12-21', at(21, 23, 58), at(22, 0, 2)) }, 1);
ok('4 …and the summary names the day it was planned for', /21/.test(lastVerified({ sessions: w('w1', '2026-12-21', at(21, 23, 58), at(22, 0, 2)) }, NOW).text), lastVerified({ sessions: w('w1', '2026-12-21', at(21, 23, 58), at(22, 0, 2)) }, NOW));
same('five sets in one workout', { sessions: w('w1', '2026-12-21', ...[0, 5, 10, 15, 20].map(m => at(21, 18, m))) }, 1);
same('two workouts on one day', { sessions: [...w('w1', '2026-12-21', at(21, 8)), ...w('w2', '2026-12-21', at(21, 18))] }, 1);
same('two workouts on two days', { sessions: [...w('w1', '2026-12-20', at(20, 8)), ...w('w2', '2026-12-21', at(21, 18))] }, 2);
same('phone and watch copies of one workout', { sessions: [...w('w1', '2026-12-21', at(21, 23, 58)), lift(at(22, 0, 3), { workoutId: 'x9', sameWorkoutAs: 'w1', device: 'watch', workoutDay: '2026-12-22' })] }, 1);
{ const S = { sessions: [...w('w1', '2026-12-22', at(22, 9)), ...w('w2', '2026-12-20', at(20, 9))], opportunities: OPPS('deleted') };
  same('one workout deleted through its record', S, 1);
  const T = structuredClone(S); for (const o of T.opportunities) Object.assign(o, { status: 'completed', rev: 2 }); same('…and put back by a later correction', T, 2);
  ok('4 only deleted workouts: nothing is claimed', lastVerified({ sessions: w('w1', '2026-12-22', at(22, 9)), opportunities: OPPS('deleted') }, NOW) === null); }
same('a restored backup beside the live copy', { sessions: [...w('w1', '2026-12-21', at(21, 18)), ...w('w1', '2026-12-21', at(21, 18))] }, 1);
same('a workout moved to an earlier plan day', { sessions: [...w('w1', '2026-12-19', at(21, 18)), ...w('w2', '2026-12-21', at(21, 20))] }, 2);
same('a workout started in another time zone', { sessions: w('w1', '2026-12-21', at(21, 20), at(22, 3)).map(s => ({ ...s, workoutZone: 'America/New_York' })) }, 1);
same('older sets with no workout id, two days', { sessions: [lift(at(20, 9)), lift(at(21, 9)), lift(at(21, 9, 30))] }, 2);
{ const t = (m, d, h, mi = 0) => new Date(2026, m, d, h, mi).getTime(), S = { sessions: [...[t(2, 8, 1, 50), t(2, 8, 3, 10)].map(x => lift(x, { workoutId: 'd1', workoutDay: '2026-03-08' })), lift(t(2, 29, 1, 30), { workoutId: 'd2', workoutDay: '2026-03-29' }), lift(t(2, 29, 3, 30), { workoutId: 'd2', workoutDay: '2026-03-29' })] };
  same('workouts across a clock change (8 and 29 March)', S, 2, t(2, 30, 12)); }
// The other places that say how many days you trained: Home's week, the weekly food report
{ const now = at(23, 12), S = { profile: {}, sessions: [...w('w1', '2026-12-21', at(21, 23, 58), at(22, 0, 2)), ...w('w2', '2026-12-20', at(20, 9))] }, D = { ...S, opportunities: [{ id: 'o2', workoutId: 'w2', day: '2026-12-20', slot: 'am', status: 'deleted', at: at(20, 10), rev: 1 }] };
  const report = x => weekReport({ log: [], sessions: x.sessions, opportunities: x.opportunities, profile: {}, now }).trained;
  ok('4 Home\'s active days count the midnight workout once', [...activeDays(S, now)].sort().join() === '2026-12-20,2026-12-21', [...activeDays(S, now)]);
  ok('4 the weekly report says the same', report(S) === 2 && report(D) === 1, [report(S), report(D)]);
  ok('4 a deleted workout is not an active day', [...activeDays(D, now)].join() === '2026-12-21'); }
ok('4 a workout 29 days ago is outside the 4 weeks', n28({ sessions: [lift(NOW - 29 * DAY), lift(NOW - DAY)] }) === 1);
// ---------- the readers found in the last sweep (27 Dec 2026) ----------
{ const { loadEntries } = await import('../js/loadone.js'), { combinedLoad } = await import('../js/ir-load.js'), { rehabOn, keyOf } = await import('../js/evidence.js'), fs = await import('node:fs');
  const T = new Date(2026, 11, 22, 16).getTime(), P = k => ({ profile: {}, sessions: [], rehab: { active: { cond: 'kneeOA', startedAt: T - 9 * 864e5, phase: 0, checkins: [{ at: T, ...k }] } } }), o = { now: T + 3600e3 };
  const note = { during: null, after: 6, symptomOnly: true }, real = { during: 2 };
  ok('4 a pain note is not training load', loadEntries(P(note), o).length === 0 && loadEntries(P(real), o).length === 1, loadEntries(P(note), o));
  ok('4 nor a rehab bout in the combined load', !JSON.stringify(combinedLoad(P(note), { from: T - 864e5, to: o.now })).includes('"source":"rehab"') && JSON.stringify(combinedLoad(P(real), { from: T - 864e5, to: o.now })).includes('"source":"rehab"'));
  ok('4 today\'s rehab is done by a session, not by a note', rehabOn(P(note), keyOf(T), o) !== 'completed' && rehabOn(P(real), keyOf(T), o) === 'completed');
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), home = fs.readFileSync(new URL('../js/studio-home.js', import.meta.url), 'utf8');
  ok('4 no screen marks rehab done from any check-in at all', !/doneToday[:=] ?p\.checkins\.some/.test(app.replace(/doneToday = /g, 'doneToday=')) && !/kind: 'rehab', title: c\.name, done: \(a\.checkins/.test(app));
  ok('4 Home does not tick rehab because the morning check-in was done', !/rehab\?\.active \? \{ done: \(s\.checkins/.test(home)); }
// Found by tools/safety-sim.mjs (27 Dec 2026): stopped before midnight, checked in after it
{ const { rehabEvents } = await import('../js/evidence.js'), t = new Date(2026, 11, 21, 23, 20).getTime(), now = new Date(2026, 11, 22, 20).getTime();
  const S = (status, gap) => ({ profile: {}, sessions: [{ at: t, ex: 'quadSet', reps: 8, weight: 5, rehab: true, workoutId: 'w', workoutDay: '2026-12-21' }], opportunities: [{ id: 'o', workoutId: 'w', day: '2026-12-21', slot: 'am', status, at: t + 5 * 60e3, rev: 1 }], rehab: { active: { cond: 'kneeOA', startedAt: t - 9 * 864e5, phase: 0, checkins: [{ at: t + gap * 3600e3, during: 3 }] } } });
  ok('3 a check-in soon after a safety stop is about that stop, even past midnight', rehabEvents(S('safety-stop', 1), { now }).length === 0, rehabEvents(S('safety-stop', 1), { now }));
  ok('3 after a finished workout it is the same one session, not a second day', rehabEvents(S('completed', 1), { now }).map(e => e.day).join() === '2026-12-21', rehabEvents(S('completed', 1), { now }));
  ok('3 a session done the next morning still counts', rehabEvents(S('safety-stop', 10), { now }).map(e => e.day).join() === '2026-12-22', rehabEvents(S('safety-stop', 10), { now })); }
done();
