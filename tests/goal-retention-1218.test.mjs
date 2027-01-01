// Goal recognition and client retention (owner's audit brief, Phase 4, 18 Dec 2026). The acceptance tests in the brief,
// automated: presentation, once per revision, corrections, declining, maintenance, returns after 7/14/30/90 days,
// graduation apart from churn, the reporting states, and the "what happens next" line. The browser half (a hidden
// Training render) is tests/goal-present-1218.cjs. Synthetic data only.
// Run: TZ=Asia/Dubai node tests/goal-retention-1218.test.mjs
import * as GR from '../js/goalrecord.js';
import * as BR from '../js/barrier.js';
import * as U from '../js/usage.js';
import * as HCX from '../js/homecontext.js';
import { cohortReport } from '../js/cohort.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d).slice(0, 400) : ''}`); };
const TZ = 'Asia/Dubai', DAY = 864e5;
const T = (d, h = 9) => Date.UTC(2026, 11, d, h - 4); // Dubai local, December 2026
const base = () => ({ ownerUid: 'u1', profile: {}, sessions: [], runs: [], food: { weights: [] }, opportunities: [] });
const liftGoal = S => GR.createGoal(S, { kind: 'strength', ex: 'squat', baseline: 90, target: 100, reps: 5, repMax: 8, units: 'kg', direction: 'up', start: '2026-12-01', deadline: '2026-12-31', tz: TZ, source: 'client' }, T(1));
const set = (d, kg = 100, reps = 5) => ({ ex: 'squat', at: T(d, 18), kg, reps });

// A fake screen for js/usage.js presenceGate: visible/shown switches and a manual clock for the 600 ms dwell.
function screen() {
  const env = { vis: false, on: false, q: [], visible: () => env.vis, shown: () => env.on, later: (fn, ms) => { const h = { fn, ms }; env.q.push(h); return h; }, cancel: h => { env.q = env.q.filter(x => x !== h); } };
  env.tick = () => { const q = env.q; env.q = []; q.forEach(h => h.fn()); };
  return env;
}
// What js/barrier-ui.js does on a render: offer the card under its key; presented() writes only when it fires.
const render = (gate, S, id, now) => { const key = GR.presentKey(S, id, { now }); if (!key || GR.ignoredPrompt(S, id)) { gate.drop(); return null; } gate.offer(key, () => GR.presented(S, id, key, { now })); return key; };

/* ---------- Presentation ---------- */
{
  const S = base(), g = liftGoal(S); S.sessions.push(set(10));
  const env = screen(), gate = U.presenceGate(env);
  render(gate, S, g.id, T(11)); env.tick();
  gate.drop(); render(gate, S, g.id, T(12)); env.tick();
  const r = S.goalRecords[0];
  ok('two hidden renders on separate days consume zero goal exposures', !r.recognised && !(r.prompts?.shown || []).length && !GR.ignoredPrompt(S, g.id), r.prompts);
  ok('…and the card is still offered (not suppressed as ignored)', render(gate, S, g.id, T(13)) !== null);
  env.vis = true; env.on = true; gate.nudge(); env.tick();
  ok('the first actual presentation celebrates it: recognised, first time', r.recognised?.['1']?.at === T(13) && GR.goalStatus(S, g.id, { now: T(13) }).recognisedAt === T(13));
  ok('…one prompt day counted, one audit entry', r.prompts.shown.length === 1 && r.audit.filter(a => a.event === 'recognised').length === 1);
  render(gate, S, g.id, T(13, 12)); env.tick(); render(gate, S, g.id, T(14)); env.tick();
  ok('recognition occurs once per valid revision (re-renders, the next day)', r.audit.filter(a => a.event === 'recognised').length === 1 && Object.keys(r.recognised).join() === '1');
  ok('…presented on a second day with no answer: now it counts as ignored, from presentations only', GR.ignoredPrompt(S, g.id) && r.prompts.shown.length === 2);
  GR.revise(S, g.id, { target: 100, deadline: '2027-01-31' }, T(15)); S.sessions.push(set(16));
  const k2 = GR.presentKey(S, g.id, { now: T(16, 20) });
  ok('a new revision has a new key', k2 && k2.split('|')[2] === '2');
  ok('a stale key (revision 1) writes nothing', GR.presented(S, g.id, `u1|${g.id}|1|0|${T(10, 18)}`, { now: T(16, 20) }).reason === 'stale' && !r.recognised['2']);
  ok('the new revision is recognised once when presented', GR.presented(S, g.id, k2, { now: T(16, 20) }).first === true && GR.presented(S, g.id, k2, { now: T(16, 21) }).first === false);
}
{
  // Navigation, backgrounding and account change cancel a pending recognition.
  const S = base(), g = liftGoal(S); S.sessions.push(set(10));
  const env = screen(), gate = U.presenceGate(env); env.vis = true; env.on = true;
  render(gate, S, g.id, T(11)); env.on = false; gate.nudge(); env.tick();
  ok('navigation away during the dwell: not recognised', !S.goalRecords[0].recognised);
  env.on = true; render(gate, S, g.id, T(11)); env.vis = false; gate.nudge(); env.tick();
  ok('backgrounding during the dwell: not recognised', !S.goalRecords[0].recognised);
  env.vis = true; const key = render(gate, S, g.id, T(11)); S.ownerUid = 'u2'; env.tick();
  ok('account change during the dwell: the old key is stale, nothing written', !S.goalRecords[0].recognised && GR.presentKey(S, g.id, { now: T(11) }) !== key);
}

/* ---------- Corrections ---------- */
{
  const S = base(), g = liftGoal(S), s = set(10); S.sessions.push(s);
  const key = GR.presentKey(S, g.id, { now: T(11) });
  GR.presented(S, g.id, key, { now: T(11) });
  GR.correct(S, g.id, { exclude: [GR.evidenceId('set', s)], note: 'logged twice' }, T(12));
  const st = GR.goalStatus(S, g.id, { now: T(12) }), wn = GR.winAndNext(S, g.id, { now: T(12) });
  ok('achievement corrections remove unsupported claims: no longer achieved, no "reached" line, no card', st.state !== 'achieved' && !/reached/i.test(wn.win || '') && GR.cardGoal(S, { now: T(12) }) === null && GR.presentKey(S, g.id, { now: T(12) }) === null, { st: st.state, wn });
  ok('…the correction, the earlier recognition and the audit trail are all kept', S.goalRecords[0].corrections.length === 1 && S.goalRecords[0].recognised['1'] && S.goalRecords[0].audit.some(a => a.event === 'corrected') && S.goalRecords[0].audit.some(a => a.event === 'recognised'));
  ok('…a pending presentation under the old key is refused', GR.presented(S, g.id, key, { now: T(12) }).reason === 'stale');
}

/* ---------- Declining, maintenance, goal choices ---------- */
{
  const S = { ...base(), plan: { days: [1, 3, 5], minutes: 45 } }, before = JSON.stringify(S.plan);
  const p = BR.proposal(S, 'energy', { scope: 'forward', now: T(14) });
  if (p.kind === 'change') BR.review(S, p, T(14));
  S.barrier = { ...S.barrier, pending: null }; // "Keep my plan"
  ok('declining a suggestion preserves the plan', JSON.stringify(S.plan) === before && !S.barrier.pending);
  const P = (id, scope = 'today') => BR.proposal(S, id, { scope, now: T(14) });
  ok('the optional barrier flow still offers a shorter session, fewer days, an equipment change, recovery and coach support',
    P('time').kind === 'exception' && /minute version/.test(P('time').line) && P('energy', 'forward').field === 'days' && P('place', 'forward').go === 'equipment'
    && /rest day|easier/.test(P('energy').line) && P('pain').go === 'pain' && P('motivation').go === 'coach', BR.OPTIONS.map(o => [o.id, P(o.id).kind, P(o.id).go]));
  ok('a weekly change needs acceptance: a preview alone changes nothing, Undo is kept after Accept', (() => {
    const S2 = { ...base(), plan: { days: [1, 3, 5], minutes: 45 } }, p2 = BR.proposal(S2, 'energy', { scope: 'forward', now: T(14) });
    BR.review(S2, p2, T(14)); const untouched = JSON.stringify(S2.plan.days) === '[1,3,5]';
    const c = BR.commit(S2, S2.barrier.pending, T(14, 10)); const changed = c.ok && S2.plan.days.length === 2;
    const u = BR.undo(S2, T(14, 11)); return untouched && changed && u.ok && JSON.stringify(S2.plan.days) === '[1,3,5]';
  })());
  ok('goal reached: maintain, new goal, reduced schedule and finish are offered', ['routine', 'new', 'less', 'finish'].every(id => BR.GOAL_DONE.options.some(o => o.id === id)) && ['keep', 'new', 'less', 'finish'].every(id => GR.NEXT.some(o => o.id === id)));
}
{
  const S = base(), g = liftGoal(S); S.sessions.push(set(10), set(12, 95, 6));
  GR.presented(S, g.id, GR.presentKey(S, g.id, { now: T(13) }), { now: T(13) });
  const sessions = JSON.stringify(S.sessions);
  GR.setNext(S, g.id, 'keep', T(13, 10));
  const st = U.memberState(S, { now: T(14), tz: TZ });
  ok('maintenance preserves progress and history: sessions, recognition and audit unchanged; reported as maintenance', JSON.stringify(S.sessions) === sessions && S.goalRecords[0].recognised['1'] && S.goalRecords[0].audit.some(a => a.event === 'next') && st.state === 'maintenance', st);
  ok('…the goal still reads as achieved (progress is not reset)', GR.goalStatus(S, g.id, { now: T(14) }).state === 'achieved');
}

/* ---------- Returning after 7, 14, 30 and 90 days ---------- */
for (const gap of [7, 14, 30, 90]) {
  const now = T(18, 14), S = { ...base(), plan: { days: [1, 3, 5] }, sessions: [{ ex: 'squat', at: now - gap * DAY, kg: 60, reps: 5 }] };
  const wb = BR.welcomeBack(S, now);
  const due = BR.due(S, now);
  // 23 Dec 2026, deliberate change (audit 2026-12-22, journey finding 9): the "What fits this week?" card now uses the
  // one shared gap of 7 days (js/return-rule.js), the same as Home's line below and Mind's card. It was 14 here, so a
  // member back after 7 to 13 days got Home's "Welcome back" but not this card. What is guaranteed is unchanged: no
  // catch-up, no count, no "missed" prompt from silence. Under 7 days there is still no card (checked after the loop).
  if (gap >= 7) ok(`back after ${gap} days (before training): welcome back with supportive choices (same, fewer days, talk to QK), no backlog or count`, wb && ['same', 'fewer', 'coach'].every(id => wb.options.some(o => o.id === id)) && !/\d|missed|behind/i.test(wb.line) && due === null, { wb, due });
  else ok(`back after ${gap} days: no catch-up, no "missed" prompt from silence`, due === null && wb === null, { wb, due });
  S.sessions.push({ ex: 'squat', at: now - 2 * 3600e3, kg: 60, reps: 5 });
  const st = U.memberState(S, { now, tz: TZ });
  const line = HCX.nextAfterWin({ ctx: HCX.homeContext({ now, tz: TZ, plan: { days: [1, 3, 5] } }), returnedAfterDays: U.returnGap(S, { now, tz: TZ }) });
  ok(`back after ${gap} days and trained today: reported as returning, and Home says the previous progress is still here`, st.state === 'returning' && line === 'Welcome back. Your previous progress is still here.', { st, line });
}
{ const now = T(18, 14), S = { ...base(), plan: { days: [1, 3, 5] }, sessions: [{ ex: 'squat', at: now - 6 * DAY, kg: 60, reps: 5 }] };
  ok('back after 6 days: no welcome card, no "missed" prompt from silence', BR.welcomeBack(S, now) === null && BR.due(S, now) === null); }

/* ---------- Reporting states: every state, silence never a cancellation, graduation apart from churn ---------- */
{
  const now = T(18), R = f => U.reportState({ now, ...f }).state;
  const seen = new Set([
    R({ lastActiveDays: 1 }), R({ goalAchieved: true, goalChoice: 'keep', lastActiveDays: 1 }), R({ pause: { kind: 'pause' } }), R({ returnedAfterDays: 10, returnedDaysAgo: 0, lastActiveDays: 0 }),
    R({ programmeStopped: true }), R({ goalAchieved: true, lastActiveDays: 1 }), R({ goalAchieved: true, pause: { kind: 'finished' } }), R({ membership: 'cancelled' }),
    R({ serviceExitAt: now - DAY }), R({ lastActiveDays: 40 }), R({ lastActiveDays: 40, sync: { expected: true, lastAt: now - 10 * DAY } }),
    // 20 Dec 2026: QK decision A added two after-goal states (reactivated, new-goal); the count below went 11 → 13 and
    // still requires every state to be reachable and distinct (no assertion was relaxed).
    R({ goalChoice: 'finish', pause: { kind: 'finished' }, goalAchieved: true, activeAfterFinishDays: 2, lastActiveDays: 1 }), R({ newGoalDaysAgo: 3, lastActiveDays: 1 }),
    // 28 Dec 2026 (audit, part 2): 'membership-ended' added (it read as active coaching), so 13 → 14. Nothing relaxed.
    R({ membership: 'ended', lastActiveDays: 0 }),
  ]);
  ok('all fourteen reporting states are distinct and reachable', U.REPORT_STATES.every(s => seen.has(s)) && seen.size === 14, [...seen]);
  ok('silence alone (200 days, nothing recorded) is "inactive, reason unknown", never cancelled or left', R({ lastActiveDays: 200 }) === 'inactive-unknown' && R({ lastActiveDays: null }) === 'inactive-unknown');
  ok('quiet with data not arriving is "sync missing or late", not inactive', R({ lastActiveDays: 9, sync: { expected: true, lastAt: null } }) === 'sync-missing');
  ok('recent activity with a late sync is still active coaching (the phone has the records)', R({ lastActiveDays: 0, sync: { expected: true, lastAt: now - 9 * DAY } }) === 'active-coaching');
  ok('cancellation only from a billing record; an approved pause is not churn', R({ membership: 'cancelled' }) === 'membership-cancelled' && !U.CHURN_STATES.includes('approved-pause') && !U.CHURN_STATES.includes('inactive-unknown'));
  // 28 Dec 2026 (audit, part 2): graduation now needs goal evidence, so the case states it; without it: stopped.
  ok('finishing without goal evidence is not graduation', R({ goalChoice: 'finish', pause: { kind: 'finished' } }) === 'programme-stopped');
  ok('graduation is not churn', R({ goalChoice: 'finish', pause: { kind: 'finished' }, goalAchieved: true }) === 'graduated' && !U.CHURN_STATES.includes('graduated'));
  ok('a programme stopped without a goal is "programme stopped", not graduated', R({ pause: { kind: 'finished' } }) === 'programme-stopped');
  // From the phone's records: a reached goal, "Finish with a plan I can keep".
  const S = base(), g = liftGoal(S); S.sessions.push(set(10));
  U.milestone(S, 'first_start', T(1));
  BR.goalChoice(S, 'finish', T(12)); GR.setNext(S, g.id, 'finish', T(12));
  ok('from the records: goal reached and finished by choice is graduated', U.memberState(S, { now: T(14), tz: TZ }).state === 'graduated');
  // Cohort report: 12 graduated, 12 cancelled, 12 inactive. Graduated is counted apart from churn.
  const mem = (state, i) => ({ start: '2026-11-02', startAt: Date.UTC(2026, 10, 2, 6) + i, firstActionAt: null, days: [], route: 'physical', onboarded: true, state });
  const ms = [...Array(12)].flatMap((_, i) => [mem('graduated', i), mem('membership-cancelled', i), mem('inactive-unknown', i)]);
  const rep = cohortReport(ms, { now: T(18), minCohort: 10 });
  ok('cohort report: graduated counted separately, churn = cancelled + left only', rep.states.graduated === 12 && rep.states.churn === 12 && rep.states.byState['inactive-unknown'] === 12 && /not churn/i.test(rep.definitions.churn), rep.states);
  const small = cohortReport([...ms, mem('service-exit', 99)], { now: T(18), minCohort: 10 });
  ok('cohort report: a state of 1 person is suppressed (with secondary suppression), churn withheld', small.states.byState['service-exit'] === null && small.states.churn === null && small.states.otherStates >= 10, small.states);
  ok('cohortMember carries the state', U.cohortMember(S, { now: T(14), tz: TZ }).state === 'graduated');
}

/* ---------- What happens next, after a win ---------- */
{
  const now = T(16, 14), ctx = x => HCX.homeContext({ now, tz: TZ, plan: { days: [1, 3, 5] }, ...x }); // Wednesday 16 Dec
  ok('both planned sessions done: "You completed both planned sessions this week. Your next session is Friday."', HCX.nextAfterWin({ ctx: ctx({ trainedToday: true }), week: { planned: 2, completed: 2, remaining: 0 }, nextKey: '2026-12-18' }) === 'You completed both planned sessions this week. Your next session is Friday.');
  ok('a low check-in: "Today is your rest day."', HCX.nextAfterWin({ ctx: ctx({ readiness: 'recover' }), nextKey: '2026-12-18' }) === 'Today is your rest day.'); // 1 Jan 2027 (QK): "just write rest day"
  ok('a safety hold or active rehab: nothing (no exercise suggestion here)', HCX.nextAfterWin({ ctx: ctx({ hold: 'Paused for safety' }), nextKey: '2026-12-18' }) === '' && HCX.nextAfterWin({ ctx: ctx({ rehab: { name: 'Knee' } }), nextKey: '2026-12-18', returnedAfterDays: 30 }) === '');
  ok('a training day not yet trained: nothing extra (today\'s session is the next step)', HCX.nextAfterWin({ ctx: ctx({}), week: { planned: 2, completed: 1, remaining: 1 }, nextKey: '2026-12-18' }) === '');
  ok('trained today, more to come: the next session day only, no invented progress', HCX.nextAfterWin({ ctx: ctx({ trainedToday: true }), week: { planned: 3, completed: 2, remaining: 1 }, nextKey: '2026-12-18' }) === 'Your next session is Friday.');
  ok('no plan and no records: nothing', HCX.nextAfterWin({ ctx: HCX.homeContext({ now, tz: TZ }) }) === '');
  ok('dates: tomorrow, a weekday, then a date', HCX.whenText('2026-12-17', '2026-12-16') === 'tomorrow' && HCX.whenText('2026-12-21', '2026-12-16') === 'Monday' && HCX.whenText('2026-12-25', '2026-12-16') === 'Friday 25 Dec');
}

/* ---------- No membership tier gets less safety or support ---------- */
{
  const run = tier => {
    const now = T(18, 14), S = { ...base(), membership: { source: 'fixture', name: tier, status: 'active' }, plan: { days: [1, 3, 5] }, sessions: [{ ex: 'squat', at: now - 30 * DAY, kg: 60, reps: 5 }] };
    const g = liftGoal(S); S.sessions.push(set(10));
    return JSON.stringify({ wb: BR.welcomeBack(S, now), done: BR.GOAL_DONE, win: GR.winAndNext(S, g.id, { now }), opts: BR.OPTIONS, routes: ['pain', 'energy', 'time'].map(id => BR.proposal(S, id, { now })) });
  };
  ok('basic and premium members get the same welcome back, goal choices, barrier options and safety routes', run('Basic') === run('Premium'));
}

console.log(`goal-retention: ${fail ? `${fail} FAILED, ` : 'all '}${pass} pass`);
process.exit(fail ? 1 : 0);
