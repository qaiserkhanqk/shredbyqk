// V300 audit, Phase 3 (18 Dec 2026): acquisition, onboarding, referral links and privacy. One shared "first eligible
// action" (js/firstaction.js) read by acquisition success, the lifecycle, meaningful days and the cohort report.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/firstaction.test.mjs
import * as FA from '../js/firstaction.js';
import * as ACQ from '../js/acquisition.js';
import * as USE from '../js/usage.js';
import * as EL from '../js/entry-links.js';
import { dayWins } from '../js/wins.js';
import { cohortReport } from '../js/cohort.js';

let fails = 0, n = 0;
const ok = (name, cond, detail) => { n++; if (!cond) fails++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${!cond && detail !== undefined ? '  — ' + JSON.stringify(detail) : ''}`); };
const TZ = 'Asia/Dubai';
const NOW = Date.parse('2026-12-17T10:00:00+04:00'), MIN = 60e3, HOUR = 3600e3, DAY = 864e5;
const LATER = NOW + 6 * HOUR;
const meal = (at, x = {}) => ({ id: 'm' + at, at, meal: 'Lunch', source: 'search', ref: { t: 'dish', i: 4 }, kcal: 520, ...x });
const set = (at, x = {}) => ({ at, ex: 'squat', reps: 8, ...x });
const successes = S => Object.entries(ACQ.summary(S)).filter(([k]) => k.startsWith('success|')).reduce((a, [, v]) => a + v, 0);
const D = t => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));

// What js/entry-ui.js now does when a start is chosen ("Log one meal instead", a quick-start choice, a link route):
// the shared lifecycle start (js/usage.js quickStart) plus, with links on, the acquisition route event.
function chooseRoute(S, route, now, { owner = null } = {}) {
  const k = FA.ROUTE_QUICK[route]; if (k) USE.quickStart(S, k, now);
  ACQ.begin(S, now, { owner }); ACQ.record(S, 'route', { value: route, now, tz: TZ });
}
// What js/entry-ui.js scan() now does after a tap or when the app returns.
function scan(S, { owner = null, role = 'guest', now = LATER, visitStart = 0 } = {}) {
  const act = FA.firstEligibleAction(S, { since: S.acq?.arrived ?? Infinity, now, tz: TZ });
  return act && ACQ.success(S, act, { owner, role, now, tz: TZ, visitStart }) ? act : null;
}

/* ---------- 1. The guest meal shortcut (the reproduced defect) ---------- */
{
  const S = { profile: {} };
  chooseRoute(S, 'meal', NOW);
  // Choosing is a start, not an activation.
  let L = USE.lifecycle(S, { now: NOW + MIN, tz: TZ });
  ok('1a "Log one meal instead" is a start: first_start and quick_start are set at the choice', L.first_start === NOW && L.quick_start === NOW && S.measure.quickStart.meal === NOW, L);
  ok('1b choosing (or opening Nutrition) is not an activation: no first_action, no meaningful day, no success', L.first_action === null && USE.meaningfulDays(S, { now: NOW + MIN, tz: TZ }).length === 0 && scan(S, { now: NOW + MIN }) === null && successes(S) === 0);
  S.food = { log: [meal(NOW + 20 * MIN)] };
  L = USE.lifecycle(S, { now: LATER, tz: TZ });
  const act = scan(S);
  const mem = USE.cohortMember(S, { now: LATER, tz: TZ });
  ok('1c a genuine guest meal creates one eligible activation (first_action = the meal)', L.first_action === NOW + 20 * MIN && act?.kind === 'meal' && act.at === NOW + 20 * MIN, { L, act });
  ok('1d …counted once as acquisition success, and again never', successes(S) === 1 && scan(S) === null && successes(S) === 1);
  ok('1e …and the guest is a cohort member with the same first action and day', !!mem && mem.startAt === NOW && mem.firstActionAt === NOW + 20 * MIN && mem.days.join() === D(NOW), mem);
  // Every valid quick start goes through the same lifecycle start.
  for (const [route, kind] of Object.entries(FA.ROUTE_QUICK)) {
    const T = {}; chooseRoute(T, route, NOW);
    ok(`1f route ${route}: first_start and quick_start (${kind}) recorded; nothing counted as done`, T.measure.milestones.first_start === NOW && T.measure.milestones.quick_start === NOW && T.measure.quickStart[kind] === NOW && USE.lifecycle(T, { now: LATER, tz: TZ }).first_action === null);
  }
  ok('1g "try" and "plan" alone are not quick starts (plan is the sign-up milestone)', !FA.ROUTE_QUICK.try && !FA.ROUTE_QUICK.plan);
}

/* ---------- 2. One selector, every completed kind; nothing that was not completed ---------- */
{
  const S = {
    sessions: [set(NOW + 10 * MIN)],
    classes: [{ at: NOW + 20 * MIN, id: 'yoga' }],
    easyMoves: [{ at: NOW + 30 * MIN, minutes: 10, kind: 'easy', via: 'quickstart', counting: 'timer' }],
    calm: [{ at: NOW + 40 * MIN, minutes: 5, planned: 5 }],
    food: { log: [meal(NOW + 50 * MIN)] },
  };
  const kinds = FA.eligibleActions(S, { now: LATER, tz: TZ }).map(a => a.kind);
  ok('2a strength, a class, easy movement, a quiet break and a meal are each an eligible action', kinds.join() === 'workout,class,move,calm,meal', kinds);
  const X = {
    sessions: [set(NOW + 1 * MIN, { aborted: true }), set(NOW + 2 * MIN, { demo: true }), set(NOW + 3 * MIN, { preview: true }), set(NOW + 4 * MIN, { reps: 0 }),
      set(NOW + 5 * MIN, { deleted: true }), set(NOW + 6 * MIN, { type: 'W' }), set(NOW + DAY * 3)],
    calm: [{ at: NOW + 7 * MIN, minutes: 2, early: true }, { at: NOW + 8 * MIN, minutes: 0 }, { at: NOW + 9 * MIN, minutes: 5, aborted: true }],
    food: { log: [meal(NOW + 10 * MIN, { demo: true }), meal(NOW + 11 * MIN, { deleted: true }), meal(NOW + 12 * MIN, { deletedAt: NOW }), meal(NOW + 13 * MIN, { ref: undefined }), meal(NOW + 14 * MIN, { status: 'deleted' })] },
    easyMoves: [{ at: NOW + 15 * MIN, minutes: 0 }, { at: NOW + 16 * MIN, minutes: 10, demo: true }],
  };
  ok('2b aborted, demo, preview, empty, deleted, warm-up and future sets; unfinished breaks; demo, deleted and food-less meals; unfinished movement: no action',
    FA.eligibleActions(X, { now: LATER, tz: TZ }).length === 0, FA.eligibleActions(X, { now: LATER, tz: TZ }));
  // A whole session deleted through its outcome record, and a safety-stopped session.
  const W = { sessions: [set(NOW + MIN, { workoutId: 'w1', workoutDay: D(NOW) }), set(NOW + 2 * MIN, { workoutId: 'w2', workoutDay: D(NOW) })],
    opportunities: [{ id: 'o1', day: D(NOW), slot: 'am', status: 'deleted', at: NOW + 3 * MIN, rev: 1, workoutId: 'w1' }, { id: 'o2', day: D(NOW), slot: 'am', status: 'safety-stop', at: NOW + 3 * MIN, rev: 1, workoutId: 'w2' }] };
  ok('2c a deleted session and a safety-stopped session [J] are not actions', FA.eligibleActions(W, { now: LATER, tz: TZ }).length === 0, FA.eligibleActions(W, { now: LATER, tz: TZ }));
  // An ordinary stop with real sets still counts (the work happened).
  const P = { sessions: [set(NOW + MIN, { workoutId: 'w3', workoutDay: D(NOW) })], opportunities: [{ id: 'o3', day: D(NOW), slot: 'am', status: 'stopped', at: NOW + 3 * MIN, rev: 1, workoutId: 'w3' }] };
  ok('2d an ordinary stop with real sets is still an action', FA.firstEligibleAction(P, { now: LATER, tz: TZ })?.kind === 'workout');
  // Choosing easy movement and stopping early writes no record (js/quickstart.js moveRecord), so nothing counts.
  ok('2e a self-report ("did you train?" yes) alone is not an action', FA.eligibleActions({ checkins: [{ at: NOW + MIN }] }, { now: LATER, tz: TZ }).length === 0);
}

/* ---------- 3. Aborted activity cannot produce acquisition success; everything reconciles ---------- */
{
  const S = {}; chooseRoute(S, 'strength', NOW);
  S.sessions = [set(NOW + MIN, { aborted: true }), set(NOW + 2 * MIN, { demo: true }), set(NOW + 3 * MIN, { deleted: true })];
  S.calm = [{ at: NOW + 4 * MIN, minutes: 1, early: true, aborted: true }];
  S.food = { log: [meal(NOW + 5 * MIN, { demo: true }), meal(NOW + 6 * MIN, { demo: true })] };
  const wins = dayWins(S, { now: LATER, tz: TZ, key: D(NOW) });
  ok('3a aborted workout, unfinished break, deleted set and demo meals: no acquisition success', scan(S) === null && successes(S) === 0);
  ok('3b …no first_action, no meaningful day, no cohort activation', USE.lifecycle(S, { now: LATER, tz: TZ }).first_action === null && USE.meaningfulDays(S, { now: LATER, tz: TZ }).length === 0 && USE.cohortMember(S, { now: LATER, tz: TZ }).firstActionAt === null);
  ok('3c …and no daily win for them either', !wins.some(w => ['training', 'mind', 'nutrition', 'best'].includes(w.cat)), wins.map(w => w.cat));
  // Now genuine work: every view agrees on the same action and day.
  S.sessions.push(set(NOW + 2 * HOUR));
  const act = scan(S), L = USE.lifecycle(S, { now: LATER, tz: TZ }), mem = USE.cohortMember(S, { now: LATER, tz: TZ });
  const w2 = dayWins(S, { now: LATER, tz: TZ, key: D(NOW) });
  ok('3d one genuine set: acquisition success, first_action, meaningful day, cohort member and a training win agree',
    act?.at === NOW + 2 * HOUR && L.first_action === act.at && mem.firstActionAt === act.at && USE.meaningfulDays(S, { now: LATER, tz: TZ }).join() === D(NOW) && w2.some(w => w.cat === 'training') && successes(S) === 1, { act, L, w2: w2.map(w => w.cat) });
  // Ten such members: the cohort report counts the activation once each.
  const members = Array.from({ length: 10 }, () => mem);
  const r = cohortReport(members, { now: NOW + 3 * DAY, tz: TZ, minCohort: 10 });
  ok('3e the cohort report reads the same activation (10 of 10 within 24 h)', r.activation24h.status === 'final' && r.activation24h.num === 10, r.activation24h);
}

/* ---------- 4. Guest to member, account changes, shared phones, restores, late sync, offline sign-up ---------- */
{
  // Guest logs a meal, then signs up in the same visit: one success, now the member's.
  const S = {}; chooseRoute(S, 'meal', NOW); S.food = { log: [meal(NOW + 10 * MIN)] };
  scan(S, { now: NOW + 11 * MIN });
  const again = scan(S, { owner: 'uid-A', role: 'member', now: NOW + 30 * MIN, visitStart: NOW - MIN });
  S.food.log.push(meal(NOW + 40 * MIN));
  const third = scan(S, { owner: 'uid-A', role: 'member', now: NOW + 45 * MIN, visitStart: NOW - MIN });
  ok('4a guest-to-member in the same visit: the guest meal is not counted again, nor is a second meal', again === null && third === null && successes(S) === 1 && S.acq.done[ACQ.ownerTag(S, 'uid-A')] && !S.acq.done.guest, S.acq.done);
  // Another account signs in later on the same phone: never credited, and no source moves to them.
  ACQ.consent(S, { channel: 'video', status: 'ok' }, true, { owner: 'uid-A', now: NOW + 46 * MIN });
  S.food.log.push(meal(NOW + 3 * HOUR));
  ok('4b shared phone: a different account is never credited a success or the source', scan(S, { owner: 'uid-B', role: 'member', now: NOW + 4 * HOUR, visitStart: NOW + 3.5 * HOUR }) === null && successes(S) === 1 && ACQ.sourceFor(S, 'uid-B', NOW + 4 * HOUR) === null);
  ok('4c signed out, the account\'s funnel is not credited to whoever holds the phone', scan(S, { owner: null, now: NOW + 5 * HOUR }) === null && successes(S) === 1);

  // A guest arrives, and someone signs in on a LATER visit: not the guest's success, not credited at all.
  const G = {}; chooseRoute(G, 'calm', NOW); G.calm = [{ at: NOW + DAY + HOUR, minutes: 5 }];
  ok('4d a sign-in on a later visit does not inherit a guest\'s funnel', scan(G, { owner: 'uid-C', role: 'member', now: NOW + DAY + 2 * HOUR, visitStart: NOW + DAY }) === null && successes(G) === 0);

  // A link opened by a signed-in member: only that member's actions count.
  const M = {}; ACQ.arrive(M, { code: 'v-squat01', channel: 'video' }, { owner: 'uid-A', now: NOW, tz: TZ });
  M.sessions = [set(NOW + HOUR)];
  ok('4e account change: member B on the phone A arrived on is not credited; A is', scan(M, { owner: 'uid-B', role: 'member' }) === null && scan(M, { owner: 'uid-A', role: 'member' })?.kind === 'workout' && successes(M) === 1);

  // Restore: a backup brings old meals (before arrival): not a first action, not a success.
  const R = {}; chooseRoute(R, 'meal', NOW); R.food = { log: [meal(NOW - 30 * DAY), meal(NOW - 2 * DAY)] };
  ok('4f restored history dated before the start is never the first action or a success', scan(R) === null && USE.lifecycle(R, { now: LATER, tz: TZ }).first_action === null && USE.meaningfulDays(R, { now: LATER, tz: TZ }).length === 2);

  // Late sync: a meal logged offline after the start arrives on this phone hours later, with its own time.
  const Y = {}; chooseRoute(Y, 'meal', NOW); scan(Y, { now: NOW + HOUR });
  Y.food = { log: [meal(NOW + 15 * MIN, { id: 'same' })] };
  const first = scan(Y, { now: NOW + 5 * HOUR });
  Y.food.log.push(meal(NOW + 15 * MIN, { id: 'same' })); // the same entry synced twice
  ok('4g late sync: the late meal is the first action at its own time, counted once even if it syncs twice', first?.at === NOW + 15 * MIN && scan(Y, { now: NOW + 6 * HOUR }) === null && successes(Y) === 1 && USE.lifecycle(Y, { now: NOW + 6 * HOUR, tz: TZ }).first_action === NOW + 15 * MIN);
  // A record dated in the future (a wrong clock) is not an action until its time has passed.
  const F = {}; chooseRoute(F, 'meal', NOW); F.food = { log: [meal(NOW + 3 * DAY)] };
  ok('4h a future-dated record is not an action yet', scan(F, { now: LATER }) === null);

  // Offline registration: guest logs offline, creates the account in the same visit once back online.
  const O = {}; chooseRoute(O, 'strength', NOW); O.sessions = [set(NOW + 20 * MIN)];
  const off = scan(O, { now: NOW + 25 * MIN });
  const on = scan(O, { owner: 'uid-D', role: 'member', now: NOW + 2 * HOUR, visitStart: NOW - MIN });
  ok('4i offline registration: one success, carried to the new account, not counted twice', !!off && on === null && successes(O) === 1 && !!O.acq.done[ACQ.ownerTag(O, 'uid-D')]); // 26 Dec 2026: the owner is kept as an opaque tag, never the account id
}

/* ---------- 5. Referral links: configuration, cooldown, declined codes, expiry, repeats ---------- */
{
  for (const bad of ['', null, undefined, 'http://shred.example.com', 'https://localhost', 'https://localhost:8443/app', 'https://app.localhost', 'https://shred.local', 'capacitor://localhost',
    'ionic://localhost', 'file:///index.html', 'https://127.0.0.1', 'https://10.0.0.5', 'https://192.168.1.20', 'https://[::1]', 'https://shred', 'https://u:p@shred.example.com', 'https://shred.test', 'https://shred.internal', 'https://shred.home.arpa', 'not a url'])
    ok(`5a not a public base: ${JSON.stringify(bad)}`, EL.publicBase(bad) === null);
  ok('5b a public https name is accepted, without query or fragment', EL.publicBase('https://shred.example.com/app/index.html?x=1#y') === 'https://shred.example.com/app/index.html');
  ok('5c ENTRY.publicBase is not invented: empty, so invitations stay off', EL.ENTRY.publicBase === '' && EL.publicBase(EL.ENTRY.publicBase) === null);
  ok('5d CAMPAIGNS stays empty (no invented campaign codes)', EL.CAMPAIGNS.length === 0);
  let threw = 0; for (const b of ['http://localhost:8080/index.html', 'capacitor://localhost', 'https://shred.local']) { try { EL.buildLink({ base: b, dest: 'try' }); } catch { threw++; } }
  ok('5e buildLink refuses localhost, capacitor and device-only bases', threw === 3);

  const code = 'v-squat01', v = { code, channel: 'video', status: 'ok', dest: 'strength' };
  const A = {}; ACQ.arrive(A, v, { now: NOW, tz: TZ }); ACQ.consent(A, v, false, { now: NOW, tz: TZ });
  ok('5f declined: no raw referral code anywhere in storage, no source', !JSON.stringify(A).includes('squat01') && A.acq.src === null, A.acq);
  const B = {}; ACQ.arrive(B, v, { now: NOW, tz: TZ }); ACQ.consent(B, v, true, { now: NOW, tz: TZ });
  ok('5g accepted: only the channel is kept, never the code', !JSON.stringify(B).includes('squat01') && B.acq.src.channel === 'video');
  ok('5h the repeat record is a salted hash: another phone gets a different one', ACQ.codeHash(code, 'a') !== ACQ.codeHash(code, 'b') && Object.keys(A.acq.seen)[0] !== Object.keys(B.acq.seen)[0]);
  // Repeats and expiry.
  const C = {};
  const r1 = ACQ.arrive(C, v, { now: NOW, tz: TZ }), r2 = ACQ.arrive(C, v, { now: NOW + 10 * DAY, tz: TZ }), r3 = ACQ.arrive(C, v, { now: NOW + 100 * DAY, tz: TZ });
  ok('5i repeated link: counted once; after the 90-day record expires it is pruned first, so it counts as new', r1 === 'new' && r2 === 'repeat' && r3 === 'new' && Object.keys(C.acq.seen).length === 1, [r1, r2, r3]);
  const exp = EL.parseEntry('?go=try&c=m' + Math.floor((NOW - 70 * DAY) / DAY).toString(36) + '-abcdef', { now: NOW });
  const E = {}; const e1 = ACQ.arrive(E, exp, { now: NOW, tz: TZ }), e2 = ACQ.arrive(E, exp, { now: NOW + MIN, tz: TZ }); ACQ.consent(E, exp, true, { now: NOW, tz: TZ });
  ok('5j an expired invitation opens, is counted once like any link, and is never remembered even with a yes', exp.status === 'expired' && e1 === 'new' && e2 === 'repeat' && E.acq.src === null);
  // Records from before this change (raw codes) are removed on the next arrival.
  const Old = { acq: { v: 1, days: {}, src: null, seen: { 'v-squat01': D(NOW) }, done: {} } };
  ACQ.arrive(Old, { code: 'qr-other1', channel: 'partner' }, { now: NOW + MIN, tz: TZ });
  ok('5k older raw-code repeat records are dropped, not kept', !JSON.stringify(Old).includes('squat01'));
  // Consent withdrawal.
  ok('5l consent withdrawn: the source and repeat records go; anonymous counts stay', ACQ.withdraw(B) === true && B.acq.src === null && !Object.keys(B.acq.seen).length && ACQ.summary(B)['exposure|-|video|guest'] === 1);
  // Payment.
  ok('5m payment stays unknown without confirmed billing evidence', ACQ.paymentStatus(null) === 'unknown' && ACQ.paymentStatus({ source: 'fixture', status: 'active' }) === 'unknown' && ACQ.paymentStatus({ source: 'billing', status: 'lapsed' }) === 'unknown' && ACQ.paymentStatus({ source: 'billing', status: 'active' }) === 'confirmed');
}

console.log(fails ? `firstaction: ${fails} FAILED of ${n}` : `firstaction: all ${n} pass`);
process.exit(fails ? 1 : 0);
