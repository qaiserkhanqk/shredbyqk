// Lifecycle and retention rules, rechecked (follow-up brief 19 Dec 2026, Phase 7). Each rule in the brief has its own
// block; a block that reproduced a defect says so in its comment. Synthetic people only, no real data.
// Run: TZ=Asia/Dubai node tests/lifecycle-1219.test.mjs   (and TZ=Asia/Karachi: every case is zone-independent)
import * as M from '../js/motivate.js';
import * as D from '../js/dash.js';
import * as U from '../js/usage.js';
import * as GR from '../js/goalrecord.js';
import * as BR from '../js/barrier.js';
import * as OPP from '../js/opportunity.js';
import * as C from '../js/confirm.js';
import { plan as pushPlan } from '../tools/push-checkins.mjs';
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d).slice(0, 300) : ''}`); };
const DAY = 864e5;
// Local wall-clock times on the device running the test, so every case means the same in Dubai and Karachi.
const L = (d, h = 9, m = 0) => new Date(2026, 11, d, h, m).getTime(); // December 2026
const key = t => OPP.todayKey(t);
const gym = d => ({ ex: 'squat', at: L(d, 18), kg: 60, reps: 5 });
const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');

/* ---------- 1. Synchronisation is not opening the app ---------- */
{
  // Reproduced (before): js/dash.js clientCard took lastSeen from opens, sets, check-ins AND profiles.last_seen, which
  // js/sync.js writes on every sync; the coach page showed it as "Last opened the app" and counted "opened the app
  // today" from it, and the "Hasn't opened the app" broadcast group read the same value.
  const now = L(18, 12), p = { id: 'c1', name: 'A', last_seen: new Date(L(18, 11)).toISOString() };
  const synced = D.clientCard(p, [], [], [], { now });
  ok('a background sync today alone is not an app open today', synced.openedToday === false && synced.lastOpened == null, { openedToday: synced.openedToday, lastOpened: synced.lastOpened });
  ok('…but the sync still counts as data received (no "no recent data")', synced.lastSeen === L(18, 11) && synced.status !== 'no recent data');
  const opened = D.clientCard(p, [], [{ at: new Date(L(18, 8)).toISOString(), kind: 'open' }], [], { now });
  ok('an app-open event today is an open today', opened.openedToday === true && opened.lastOpened === L(18, 8));
  const other = D.clientCard(p, [], [{ at: new Date(L(18, 8)).toISOString(), kind: 'broadcast_read' }], [], { now });
  ok('an event of another kind is not an app open', other.openedToday === false);
  const setsOnly = D.clientCard(p, [{ ex: 'squat', at: L(18, 7), reps: 5 }], [], [], { now });
  ok('sets that arrived by sync are not an app open either', setsOnly.openedToday === false);
  ok('overview counts opens only', D.overview([synced, opened, setsOnly]).openedToday === 1);
  ok('the coach page labels: "Last opened the app" reads lastOpened; the broadcast group reads lastOpened',
    /Last opened the app<\/span><span>\$\{c\.lastOpened == null \? 'not in the last 10 weeks' : ago\(c\.lastOpened\)\}/.test(src('coach-page.js')) && /c\.lastOpened/.test(src('coach-extra.js')) && !/state\.cards\.filter\(c => c\.lastSeen\)/.test(src('coach-extra.js')));
}

/* ---------- 2. Opening the app is not meaningful progress ---------- */
{
  const S = { ownerUid: 'u1', profile: {}, sessions: [], measure: { milestones: { first_start: L(1) } } };
  for (let d = 2; d <= 18; d++) U.homeVisit(S, { now: L(d, 9) });
  ok('home visits on 17 days make no meaningful day', U.meaningfulDays(S, { now: L(18, 12) }).length === 0);
  ok('…no first action, no return gap', U.lifecycle(S, { now: L(18, 12) }).first_action == null && U.returnGap(S, { now: L(18, 12) }) == null);
  ok('…and the member is "inactive, reason unknown", not active', U.memberState(S, { now: L(18, 12) }).state === 'inactive-unknown');
}

/* ---------- 3. Recent training prevents a wrong comeback message ---------- */
{
  // Reproduced (before): js/motivate.js comeback read gym sets, classes and ticked plan runs only. A recorded run
  // (S.runs), an outdoor workout (S.outside) or an easy-movement timer yesterday still gave "A week off".
  const now = L(18, 10), base = () => ({ sessions: [gym(8)], plan: { days: [1, 3, 5] } });
  ok('control: 10 days with nothing at all gives the week-off message', M.comeback(base(), now)?.level === 2);
  ok('a recorded run yesterday: no comeback message', M.comeback({ ...base(), runs: [{ at: L(17, 7), distM: 5000, movingSec: 1800 }] }, now) === null);
  ok('an outdoor workout yesterday: no comeback message', M.comeback({ ...base(), outside: [{ start: L(17, 7), end: L(17, 8) }] }, now) === null);
  ok('an easy-movement timer finished yesterday: no comeback message', M.comeback({ ...base(), easyMoves: [{ at: L(17, 7), minutes: 10 }] }, now) === null);
  ok('a deleted set does not count as training', M.comeback({ ...base(), sessions: [gym(8), { ...gym(17), deleted: true }] }, now)?.level === 2);
  // Reproduced (before): someone training exactly to a Monday/Thursday plan got "3 days since your last session" on
  // Sunday, a planned rest day.
  const plan2 = { days: [1, 4] }, thu = L(17, 18), sun = L(20, 10); // Thu 17 Dec trained, Sunday 20 Dec
  ok('trained on the last planned day, only rest days since: no comeback message', M.comeback({ sessions: [{ ex: 'squat', at: thu, reps: 5 }], plan: plan2 }, sun) === null);
  ok('…a planned day passed without training does give the short message', M.comeback({ sessions: [{ ex: 'squat', at: L(14, 18), reps: 5 }], plan: plan2 }, L(18, 10))?.level === 1);
}

/* ---------- 4. Approved pauses generate no inactivity outreach ---------- */
{
  // Reproduced (before): the Home comeback card, the coach's "Hasn't trained / opened / quiet" broadcast groups and
  // the closed-app food nudge all ignored a chosen pause.
  const now = L(28, 10), S = { sessions: [gym(1)], plan: { days: [1, 3, 5] } };
  ok('control: 27 days off gives the weeks-away message', M.comeback(S, now)?.level === 3);
  const P = { ...S }; OPP.setPause(P, { kind: 'pause', from: key(L(5)), until: key(L(31)), now: L(5) });
  ok('during a chosen pause: no comeback message', M.comeback(P, now) === null);
  const F = { ...S }; OPP.setPause(F, { kind: 'finished', now: L(5) });
  ok('after finishing by choice: no comeback message', M.comeback(F, now) === null);
  ok('membership paused (billing): no comeback message', M.comeback({ ...S, membership: { status: 'paused', source: 'billing' } }, now) === null);
  ok('a pause that has ended no longer holds it back', M.comeback({ ...S, opps: { pause: { kind: 'pause', from: key(L(2)), until: key(L(10)) } } }, now)?.level === 3);
  const clients = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], lastTrain = new Map([['a', L(1)], ['b', L(1)]]);
  const held = D.outreachHeld([{ id: 'a', status: 'paused', care: { paused: { kind: 'pause', until: key(L(31)) } } }, { id: 'b', status: 'no recent data' }], { now });
  for (const aud of ['notrain', 'quiet', 'noopen']) ok(`broadcast "${aud}" leaves out the paused client`, D.audienceOf(clients, aud, { lastTrain, now, held }).map(c => c.id).join() === 'b');
  ok('"Everyone" still reaches the paused client (not an inactivity message)', D.audienceOf(clients, 'all', { lastTrain, now, held }).length === 2);
  ok('a pause whose end date has passed is not held', D.outreachHeld([{ id: 'a', status: 'paused', care: { paused: { kind: 'pause', until: key(L(10)) } } }], { now }).size === 0);
  const day = key(now), subs = [{ client_id: 'a', endpoint: 'x' }, { client_id: 'b', endpoint: 'y' }];
  const profiles = [{ id: 'a', name: 'A', notify: 'normal', last_food: key(L(20)), care: { paused: { kind: 'pause', until: key(L(31)) } } }, { id: 'b', name: 'B', notify: 'normal', last_food: key(L(20)) }];
  const jobs = pushPlan({ profiles, subs, plans: [], day });
  ok('closed-app quiet-days nudge: not sent to the paused client, still sent to the other', !jobs.some(j => j.client === 'a') && jobs.some(j => j.client === 'b' && j.kind === 'nudge'), jobs.map(j => [j.client, j.kind]));
  ok('push job asks the server for the care column it reads', /last_train,lapse_sent,care/.test(readFileSync(new URL('../tools/push-checkins.mjs', import.meta.url), 'utf8')));
  ok('BR.due asks nothing while paused (kept)', BR.due({ ...P, barrier: {} }, now) === null);
}

/* ---------- 5. A maintenance choice persists ---------- */
const TZ = 'Asia/Dubai', T = (d, h = 9) => Date.UTC(2026, 11, d, h - 4);
const liftGoal = (S, d = 1) => GR.createGoal(S, { kind: 'strength', ex: 'squat', baseline: 90, target: 100, reps: 5, repMax: 8, units: 'kg', direction: 'up', start: `2026-12-${String(d).padStart(2, '0')}`, deadline: '2027-01-31', tz: TZ, source: 'client' }, T(d));
const lift = (d, kg = 100) => ({ ex: 'squat', at: T(d, 18), kg, reps: 5 });
{
  const S = { ownerUid: 'u1', profile: {}, sessions: [lift(10)], runs: [], food: { weights: [] } }, g = liftGoal(S);
  GR.setNext(S, g.id, 'keep', T(12), { tz: TZ });
  const st = U.memberState(S, { now: T(14), tz: TZ });
  ok('keep my routine: reported as maintenance', st.state === 'maintenance', st);
  const reload = JSON.parse(JSON.stringify(S));
  ok('…after a reload', U.memberState(reload, { now: T(20), tz: TZ }).state === 'maintenance');
  const other = { ...JSON.parse(JSON.stringify(S)), goalRecords: GR.merge(S.goalRecords, JSON.parse(JSON.stringify(S.goalRecords))) };
  ok('…after a two-device merge', U.memberState(other, { now: T(20), tz: TZ }).state === 'maintenance');
  ok('…and the goal card does not ask again', GR.cardGoal(S, { now: T(20), tz: TZ }) === null);
  S.sessions.push(lift(22)); ok('…training on in maintenance stays maintenance (not "returning" or "active")', U.memberState(S, { now: T(22, 20), tz: TZ }).state === 'maintenance');
}

/* ---------- 6. An old finish cannot override a new explicit goal ---------- */
{
  // Reproduced (before): js/usage.js memberFacts took the most recent next-choice of ANY goal record, and the finished
  // pause in S.opps never lapsed, so a member who finished one goal and later set a new one stayed "Graduated" and
  // every planned day stayed void.
  const S = { ownerUid: 'u1', profile: {}, sessions: [lift(5)], runs: [], food: { weights: [] }, plan: { days: [1, 3, 5] } }, g = liftGoal(S);
  BR.goalChoice(S, 'finish', T(6)); GR.setNext(S, g.id, 'finish', T(6), { tz: TZ });
  ok('control: finished by choice is graduated', U.memberState(S, { now: T(7), tz: TZ }).state === 'graduated');
  GR.createGoal(S, { kind: 'strength', ex: 'squat', baseline: 100, target: 110, reps: 5, units: 'kg', direction: 'up', start: '2026-12-10', deadline: '2027-02-28', tz: TZ, source: 'client' }, T(10));
  S.sessions.push(lift(11, 102));
  const st = U.memberState(S, { now: T(12), tz: TZ });
  ok('a new goal set after the finish: no longer graduated or stopped', !['graduated', 'programme-stopped'].includes(st.state), st);
  ok('…the finished pause no longer voids planned days', OPP.pauseOn(S, '2026-12-14') === null);
  ok('…and the comeback logic is no longer held back by it', M.outreachHold(S, T(30)) === null);
  const S2 = { ownerUid: 'u1', profile: {}, sessions: [lift(5)], runs: [], food: { weights: [] }, goalNext: { choice: 'finish', at: T(6) } };
  GR.createGoal(S2, { kind: 'strength', ex: 'squat', baseline: 100, target: 110, reps: 5, units: 'kg', direction: 'up', start: '2026-12-10', tz: TZ, source: 'client' }, T(10));
  ok('an older "finish" from the memory goal does not override a newer goal record', U.memberFacts(S2, { now: T(12), tz: TZ }).goalChoice === null);
  const S3 = { ownerUid: 'u1', profile: {}, sessions: [lift(5)], runs: [], food: { weights: [] } }; liftGoal(S3);
  S3.goalNext = { choice: 'finish', at: T(8) };
  ok('a finish chosen AFTER the goal still counts', U.memberFacts(S3, { now: T(12), tz: TZ }).goalChoice === 'finish');
  const S4 = { ownerUid: 'u1', profile: {}, sessions: [lift(5)], runs: [], food: { weights: [] } }; const g4 = liftGoal(S4);
  BR.goalChoice(S4, 'finish', T(6)); GR.withdraw(S4, g4.id, T(9));
  ok('withdrawing the old goal is not a new goal: the finish stands', OPP.pauseOn(S4, '2026-12-14')?.kind === 'finished');
}

/* ---------- 7. No artificial missed-session debt on return ---------- */
{
  for (const gap of [10, 30, 90]) {
    const now = L(18, 10) + (gap > 17 ? 0 : 0), last = now - gap * DAY;
    const S = { sessions: [{ ex: 'squat', at: last, reps: 5 }], plan: { days: [1, 3, 5] }, opps: { v: 1, revs: [], ex: {}, felt: {}, pause: null } };
    const back = M.comeback(S, now), wb = BR.welcomeBack(S, now);
    ok(`back after ${gap} days: no missed count, no catch-up wording`, BR.missedDays(S, now).length === 0 && BR.due(S, now) === null && !/missed|catch|make up|behind|owe/i.test(`${back?.text} ${back?.title} ${wb?.line || ''}`), { back, wb });
    const w = M.weekStatus({ ...S, sessions: [...S.sessions, { ex: 'squat', at: now, reps: 5 }] }, now);
    ok(`back after ${gap} days: this week counts this week only`, w.done === 1);
  }
}

/* ---------- 8. Negative feedback is kept ---------- */
{
  // Reproduced (before): js/usage.js answer() kept the last 20 answers of any kind, so 20 later "skip" taps pushed a
  // "not useful, score looks wrong" answer out of the record.
  const S = { feedback: { answers: [] }, measure: { v: 4, days: {}, sent: {} } };
  U.answer(S, 'home_score', 'no', { now: L(1), reason: 'Score looks wrong', note: 'wrong week' });
  for (let i = 0; i < 25; i++) U.answer(S, 'home_score', 'skip', { now: L(1) + (i + 1) * 15 * DAY });
  ok('a "not useful" answer survives 25 later skips', S.feedback.answers.some(a => a.ans === 'no' && a.reason === 'Score looks wrong'), S.feedback.answers.length);
  ok('…and is still counted', U.summary(S, { now: L(1) + 400 * DAY }).notUseful === 1);
  U.answer(S, 'home_score', 'never', { now: L(1) + 400 * DAY });
  ok('"Don\'t ask again" keeps earlier answers', S.feedback.never === true && S.feedback.answers.some(a => a.ans === 'no'));
  ok('history stays bounded', S.feedback.answers.length <= 40);
}

/* ---------- 9. A request for help overrides routine encouragement ---------- */
{
  // Reproduced (before): with "Let QK know" sent and not yet answered, Home still showed "A week off… Do 10 minutes
  // today" and the "What got in the way?" question.
  const now = L(18, 10), S = { sessions: [gym(8)], plan: { days: [1, 3, 5] } };
  ok('control: the week-off message without a request', M.comeback(S, now)?.level === 2);
  for (const st of ['pending', 'delivered', 'acknowledged']) {
    const ms = { at: L(17, 20), answer: 'struggling', ...(st !== 'pending' ? { deliveredAt: L(17, 21) } : {}), ...(st === 'acknowledged' ? { ack: true, ackAt: L(18, 8) } : {}) };
    ok(`support request ${st}: no comeback encouragement`, M.comeback({ ...S, mindShare: ms }, now) === null);
  }
  ok('a withdrawn request no longer holds it back', M.comeback({ ...S, mindShare: { at: L(17, 20), answer: 'struggling', withdrawnAt: L(17, 22) } }, now)?.level === 2);
  ok('a request older than 7 days no longer holds it back', M.comeback({ ...S, mindShare: { at: L(10), answer: 'struggling' } }, now)?.level === 2);
  const Q = { plan: { days: [1, 2, 3, 4, 5] }, sessions: [], barrier: {}, profile: { startedAt: L(1) }, opps: { v: 1, revs: [], ex: {}, felt: {}, pause: null },
    oppLog: [14, 15].map(d => ({ day: key(L(d)), id: 'plan', status: 'missed', at: L(d) })) };
  ok('control: two confirmed skips ask "What got in the way?"', BR.due(Q, now)?.missed === 2);
  Q.mindShare = { at: L(17, 20), answer: 'struggling' };
  ok('…and "What got in the way?" waits while the request is open', BR.due(Q, now) === null);
}

/* ---------- 10. Action confirmations: true words only ---------- */
{
  ok('not connected: "Saved on this phone."', C.saveLine({}, { online: true }) === 'Saved on this phone.');
  ok('connected, offline: waiting to sync', C.saveLine({ cloud: { session: 'x', coach: 'QK' } }, { online: false }) === 'Saved on this phone. Waiting to sync.');
  ok('connected, online: still "waiting to sync" until the server confirms', C.saveLine({ cloud: { session: 'x', coach: 'QK' } }, { online: true }) === 'Saved on this phone. Waiting to sync.');
  const q = C.pending(); q.add(L(18, 10));
  ok('"Updated everywhere." only after a confirmed sync, soon after the save', q.synced(L(18, 10) + 20e3) === 'Updated everywhere.' && q.synced(L(18, 10) + 30e3) === null);
  const q2 = C.pending(); q2.add(L(18, 10));
  ok('…a sync long after the save says nothing (no late notification)', q2.synced(L(18, 10) + 10 * 60e3) === null);
  ok('the request lines: waiting to send, and seen only with a real acknowledgement', C.requestLine('pending', { online: false }) === 'Request waiting to send.' && C.requestLine('acknowledged') === 'Your coach has seen your request.' && C.requestLine('delivered') === 'Sent to your coach.' && C.requestLine(null) === null);
  ok('no banned words in any confirmation', !/accurate|validated|diagnos|treat|cure|unlock|elevate|revolution|game-changer/i.test(JSON.stringify(C.LINES)));
}

/* ---------- 11. The confirmation experiment exists and is OFF ---------- */
{
  ok('experiment switched off by default', C.EXPERIMENT.on === false);
  ok('off: everyone gets the standard experience', ['u1', 'u2', 'u3', 'abc'].every(u => C.armOf({ ownerUid: u }) === 'standard'));
  ok('when switched on (test only): assignment is stable per member and only standard/light', (() => { const a = C.armOf({ ownerUid: 'u1' }, { on: true }); return ['standard', 'light'].includes(a) && C.armOf({ ownerUid: 'u1' }, { on: true }) === a; })());
  ok('…roughly half and half over 2,000 synthetic ids', (() => { let n = 0; for (let i = 0; i < 2000; i++) if (C.armOf({ ownerUid: 'm' + i }, { on: true }) === 'light') n++; return n > 900 && n < 1100; })());
  ok('…no member id: standard (never randomised on a shared or signed-out phone)', C.armOf({}, { on: true }) === 'standard');
}

console.log(`\nlifecycle-1219: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
