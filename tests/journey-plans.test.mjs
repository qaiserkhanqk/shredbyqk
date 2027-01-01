// Journey brief, 19 Dec 2026: plans and decisions (Pass B, checks 01–05 of QK-Client-Journey-Checks.mjs, plus the
// legacy inputs, cross-midnight, cancellation, Undo and later-sync cases the brief asks for). Synthetic data only.
// Run in both zones: TZ=Asia/Dubai node tests/journey-plans.test.mjs  and  TZ=Asia/Karachi node tests/journey-plans.test.mjs
import * as PC from '../js/plan-change.js';
import * as OPP from '../js/opportunity.js';
import * as BR from '../js/barrier.js';
import * as ASK from '../js/askbudget.js';
import { activityGate } from '../js/activity-gate.js';
import { trainAsk } from '../js/personal-model-app.js';
import { minutesFor } from '../js/personal.js';
import { longestDay } from '../js/sessioncap.js';
import { nextStep } from '../js/today.js';
import { pick } from '../js/todaycard.js';
import { reasonFor, afterSetup } from '../js/homeplan.js';
import * as TALK from '../js/talk.js';
import * as HN from '../js/helpnow.js';
import { nextStepFor } from '../js/moodui.js';
import * as MA from '../js/mind-adapt.js';

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + JSON.stringify(detail) : ''}`); };
const DAY = 864e5;
const now = new Date(2026, 11, 19, 20).getTime(); // Saturday 19 Dec 2026, 20:00 local (a planned day: Sat = 6)
const today = OPP.todayKey(now), legacy = new Date(now).toDateString();
const base = () => ({ profile: { planAcceptedAt: now - 35 * DAY }, plan: { days: [1, 3, 6] }, sessions: [], checkins: [] });
const sess = date => ({ id: `${legacy}:demo:0`, date, kind: 'gym', minutes: 30, items: [{ id: 'squat', sets: 3, main: true }, { id: 'curl', sets: 3 }] });
const offer = (date, extra = {}) => PC.propose({ session: sess(date), planRev: 1, signals: [{ level: 'choice', source: 'person' }], freeDates: ['2026-12-20', '2026-12-22'], now, ...extra });

/* ---------- 01 · dates are normalised before comparing ---------- */
check('isoDay keeps YYYY-MM-DD', PC.isoDay('2026-12-19') === '2026-12-19');
check('isoDay reads the legacy display date as the same local day', PC.isoDay(legacy) === today, PC.isoDay(legacy));
check('isoDay reads a timestamp as the local day', PC.isoDay(now) === today);
check('isoDay refuses nonsense', PC.isoDay('not a date') === null && PC.isoDay('') === null && PC.isoDay(null) === null);
check('legacy display date: Move finds the next free day', offer(legacy).after.move === '2026-12-20', offer(legacy).after.move);
check('ISO date: Move finds the next free day', offer(today).after.move === '2026-12-20');
check('free dates in the legacy form are read too', PC.propose({ session: sess(today), planRev: 1, signals: [{ level: 'choice' }], freeDates: [new Date(2026, 11, 22, 12).toDateString()], now }).after.move === '2026-12-22');
check('no usable session date: no Move offered (never a guess)', !offer('garbage').options.includes('move'));
check('the proposal carries its day', offer(legacy).day === today);

/* ---------- preview and execution use the same version; cross-midnight; account ---------- */
{
  const p = offer(today);
  check('apply on the same day works', PC.apply({}, p, 'rest', { now: now + 60e3, planRev: 1, day: today }).ok);
  const late = PC.propose({ session: sess(today), planRev: 1, signals: [{ level: 'choice' }], freeDates: ['2026-12-20'], now: new Date(2026, 11, 19, 23, 50).getTime() });
  const after = new Date(2026, 11, 20, 0, 10).getTime();
  const r = PC.apply({}, late, 'rest', { now: after, planRev: 1, day: OPP.todayKey(after) });
  check('cross-midnight: an offer for yesterday is not applied after midnight', !r.ok && r.reason === 'stale', r);
  check('a plan edited between preview and apply is refused', PC.apply({}, p, 'rest', { now, planRev: 2, day: today }).reason === 'stale');
  check('another account cannot apply it', PC.apply({}, p, 'rest', { now, planRev: 1, day: today, owner: 'b', proposalOwner: 'a' }).reason === 'account');
}

/* ---------- 02 · accepted rest is one answer everywhere, and reversible ---------- */
{
  const S = base(), p = offer(legacy), saved = PC.apply({}, p, 'rest', { now, planRev: 1, day: today });
  S.planChange = saved.state;
  check('rest: the dated plan says rest', PC.dayPlan(S, today).rest === true && PC.dayPlan(S, legacy).rest === true);
  check('rest: the opportunity status is rest', OPP.range(S, today, today, now)[0]?.status === 'rest');
  const g = activityGate(S, { now });
  check('rest: no training suggestion, no step challenge, reason "rest"', !g.exercise && !g.steps && g.reason === 'rest', g);
  check('rest: no "Did you train?" tonight', trainAsk(S, now) === null);
  check('rest: no "Did you train yesterday?" next morning', trainAsk(S, now + 12 * 36e5) === null);
  check('rest: an urgent hold still keeps its own reason first', (() => { const H = { ...S, holdDays: [today] }; return activityGate(H, { now }).reason === 'hold'; })());
  const u = PC.undo(S.planChange, p.sessionId);
  S.planChange = u.state;
  check('Undo: the day is a training day again', u.ok && !PC.dayPlan(S, today).rest && activityGate(S, { now }).exercise === true);
  check('Undo: "Did you train?" can come back', JSON.stringify(trainAsk(S, now)) === JSON.stringify({ day: today, yesterday: false }), trainAsk(S, now));
  // A legacy change saved before 19 Dec (no `day`, display date in before.date and the id) is read the same way.
  const L = base(); L.planChange = { changes: { [`${legacy}:p:0`]: { sessionId: `${legacy}:p:0`, choice: 'rest', at: now, before: { date: legacy, kind: 'gym', minutes: 30 }, after: { rest: true } } } };
  check('legacy stored rest change: still a rest day for the gate and the question', !activityGate(L, { now }).exercise && trainAsk(L, now) === null);
  // A rest exception from "just today" (js/barrier.js) and a chosen day-plan rest count the same.
  const E = base(); OPP.addException(E, today, { kind: 'rest' }, now);
  check('a "just today" rest exception is a rest day too', PC.dayPlan(E, today).rest && !activityGate(E, { now }).exercise && trainAsk(E, now) === null);
  // Later sync: a workout recorded later that day (watch import, another phone) is never hidden by the rest.
  // 22 Dec 2026 (QK: done only when finished): the synced workout has reps, weight and its Finish record. Assertion unchanged.
  const Y = base(); Y.planChange = saved.state; Y.sessions.push({ at: now - 36e5, ex: 'squat', kg: 60, reps: 5, workoutId: 'w-late', opportunityId: 'o-late' });
  Y.opportunities = [{ id: 'o-late', workoutId: 'w-late', day: today, slot: 'pm', status: 'completed', at: now - 18e5, rev: 1, kind: 'strength' }];
  check('later sync: training done on a rest day counts as completed, not rest or missed', OPP.range(Y, today, today, now)[0]?.status === 'completed');
  // A normal day (counterpart case): nothing chosen, the question still comes and training is allowed.
  const N = base();
  check('control: an ordinary planned day still allows training and asks in the evening', activityGate(N, { now }).exercise && !!trainAsk(N, now));
}

/* ---------- move-in / move-out, cap, coach lock ---------- */
{
  const S = base(), p = offer(today), r = PC.apply({}, p, 'move', { now, planRev: 1, day: today });
  S.planChange = r.state;
  check('move-out: today becomes a rest day, nothing to train', PC.dayPlan(S, today).rest && PC.dayPlan(S, today).movedOut && !activityGate(S, { now }).exercise);
  check('move-in: the new day carries the session and is not a rest', !!PC.dayPlan(S, '2026-12-20').movedIn && !PC.dayPlan(S, '2026-12-20').rest);
  const A = base(); A.planChange = PC.apply({}, offer(today), 'adjust', { now, planRev: 1, day: today }).state;
  check('shorter: the day carries the shorter minutes once', PC.dayPlan(A, today).cap === A.planChange.changes[`${legacy}:demo:0`].after.minutes && !PC.dayPlan(A, today).rest);
  const T = base(); OPP.addException(T, today, { kind: 'time', mins: 20 }, now);
  check('a "just today" time cap is read as the day cap', PC.dayPlan(T, today).cap === 20);
  const C = base(); C.dayBrain = { coach: { at: 'x', locks: { [today]: { lock: true } } } };
  const lock = PC.dayPlan(C, today).coachLock, lp = offer(today, { locks: lock ? { coach: 'Your coach' } : {} });
  check('coach lock: Keep only, with the coach\'s note', !!lock && lp.options.join() === 'keep' && /Your coach/.test(lp.note));
  const U = base(); U.planChange = PC.apply({}, offer(today, { signals: [{ level: 'urgent' }] }), 'rest', { now, planRev: 1, day: today }).state;
  check('urgent: rest only, recorded as rest', PC.dayPlan(U, today).rest === true);
}

/* ---------- 03 · an accepted shorter weekly plan reaches the workout ---------- */
{
  const S = base(), edit = BR.proposal(S, 'time', { scope: 'forward', now });
  const committed = BR.commit(S, BR.review(S, edit, now), now);
  check('commit writes the accepted minutes', committed.ok && S.plan.minutes === 30, S.plan.minutes);
  check('minutesFor reads one number for every day', minutesFor(S.plan.minutes, null, now) === 30);
  check('minutesFor still reads a weekday map', minutesFor({ 6: 45 }, null, now) === 45 && minutesFor({ 1: 45 }, null, now) === null);
  check('a one-off cap still wins', minutesFor(30, 20, now) === 20);
  check('zero or nonsense is no limit', minutesFor(0, null, now) === null && minutesFor(undefined, null, now) === null);
  check('longestDay understands one number', longestDay(30, [1, 3, 6])?.minutes === 30 && longestDay({ 1: 45 }, [1, 3])?.minutes === Infinity);
  const u = BR.undo(S, now + 1000);
  check('Undo restores "no limit"', u.ok && S.plan.minutes === undefined && minutesFor(S.plan.minutes, null, now) === null, S.plan);
}

/* ---------- 04 · one prompt allowance in every optional barrier question ---------- */
{
  const withConflict = prefs => { const S = { ...base(), prefs }; BR.timeConflict(S, now - DAY); return S; };
  check('global off: no "does it keep happening?"', BR.recurringAsk(withConflict({ askNone: true }), now) === null);
  check('muted topic: no "does it keep happening?"', BR.recurringAsk(withConflict({ mutedTopics: [BR.ASK_TOPIC.recurring] }), now) === null);
  check('just listen: no question', BR.recurringAsk(withConflict({ listenUntil: now + 36e5 }), now) === null);
  const D1 = withConflict({}); D1.profile.startedAt = now - 36e5;
  check('day one: no question', BR.recurringAsk(D1, now) === null);
  const OK = withConflict({});
  check('control: allowed → the question shows', !!BR.recurringAsk(OK, now));
  BR.recurringShown(OK, now);
  check('shown once → counted in the shared allowance', (OK.askLog || []).some(e => e.topic === BR.ASK_TOPIC.recurring && e.day === ASK.dayKey(now)));
  check('the same question may be redrawn the same day', !!BR.recurringAsk(OK, now));
  check('another optional question that day is refused', !ASK.allowed(OK, 'trainAsk', now).ok);
  const Other = withConflict({}); ASK.shown(Other, 'later:sleep', now - 60e3);
  check('after another optional question today, no barrier follow-up', BR.recurringAsk(Other, now) === null);
  // "What got in the way?" honours the same switch.
  const skipsOf = S => OPP.range(S, OPP.keyAdd(today, -14), OPP.keyAdd(today, -1), now).map(x => x.key);
  const mk = prefs => { const S = { ...base(), plan: { days: [1, 3, 6], setAt: now - 30 * DAY }, prefs }; S.oppLog = skipsOf(S).map(day => ({ day, id: 'plan', status: 'missed', at: now - DAY })); return S; };
  check('control: confirmed skips → "What got in the way?"', !!BR.due(mk({}), now));
  check('global off: no "What got in the way?"', BR.due(mk({ askNone: true }), now) === null);
  const paced = mk({}); ASK.shown(paced, 'later:activity', now - 60e3);
  check('"What got in the way?" keeps its own 3-week pacing: another question earlier today does not hide it', !!BR.due(paced, now));
  check('…but "just listen" does', BR.due(mk({ listenUntil: now + 36e5 }), now) === null);
  check('muted: no "What got in the way?"', BR.due(mk({ mutedTopics: [BR.ASK_TOPIC.due] }), now) === null);
  // Welcome back after a break honours it too; the safety and goal cards do not depend on it.
  const W = { ...base(), plan: { days: [1, 3, 6] }, sessions: [{ at: now - 30 * DAY, ex: 'squat', kg: 40, reps: 8 }], prefs: { askNone: true } }; // 27 Dec 2026: a real set (an empty one no longer counts as a session); assertions unchanged
  check('global off: no "Welcome back" question', BR.welcomeBack(W, now) === null);
  check('control: "Welcome back" when allowed', !!BR.welcomeBack({ ...W, prefs: {} }, now));
}

/* ---------- 05 · action, label, reason and destination are one decision ---------- */
{
  const step = nextStep({ hour: 14, weekday: 6, focus: 'calm', plan: { days: [] }, noTraining: true, calmedToday: false });
  const c = pick({ step, hour: 14, feelAnswered: true, mealsToday: 1 });
  check('calm focus at 14:00 with a meal logged: the card keeps calm', c.act === 'calm' && c.cta === 'Calm now' && c.go === 'calm', c);
  check('…and its reason explains the choice (not "late", not "nothing logged")', c.why === 'Calm is your focus today.' && !/late|nothing is logged/i.test(c.why), c.why);
  check('the reason on the card is the reason the helper gives for the same facts', c.why === reasonFor(c.act, step.kind, { eyebrow: step.eyebrow, hour: 14, mealsToday: 1 }));
  const am = pick({ step, hour: 9, feelAnswered: false, mealsToday: 0 });
  check('calm focus, morning, not yet answered: the feel question still comes first', am.act === 'feel' && am.go === 'readyCard');
  const pm = pick({ step, hour: 22, feelAnswered: true, mealsToday: 1 });
  check('calm focus at night: wind down, with the late reason', pm.act === 'calm' && /wind down/i.test(pm.line) && /late/.test(pm.why), pm);
  const r = pick({ step: { kind: 'calm', recover: true, eyebrow: 'Rest day', /* 1 Jan 2027 (QK): the word is "Rest day"; recover marks the low check-in */ title: 'Rest, breathe and recover' }, hour: 15, feelAnswered: true, mealsToday: 2 });
  check('a recovery check-in keeps calm, with its own reason', r.act === 'calm' && /recover/i.test(r.why), r);
  const q = pick({ step: { kind: 'calm' }, hour: 15, feelAnswered: true, mealsToday: 2 });
  check('a plain quiet day still offers food, and never says nothing is logged', q.act === 'food' && !/nothing is logged/i.test(q.why), q);
  const e = pick({ step: { kind: 'calm' }, hour: 15, feelAnswered: true, mealsToday: 0 });
  check('nothing logged yet: the reason says so', e.act === 'food' && e.why === 'Nothing is logged yet today.');
  const n = pick({ step: { kind: 'done' }, hour: 22, feelAnswered: true, mealsToday: 1 });
  check('at night the wind-down reason is still "late"', n.act === 'calm' && /late/.test(n.why));
  const h = pick({ step: { kind: 'hold', sub: 'You said you have a fever.' }, hour: 14 });
  check('a hold keeps its own reason and goes to calm', h.act === 'calm' && h.why === 'You said you have a fever.' && h.go === 'calm');
  const w = pick({ step: { kind: 'workout', eyebrow: 'Today\'s workout', title: 'Upper A' }, hour: 10, feelAnswered: true });
  check('a planned workout: Start, Training, "on your plan"', w.act === 'start' && w.go === 'train' && /on your plan/.test(w.why));
}


/* ---------- additional paths: one question at a time; one declined tool; opened ≠ completed ≠ helpful ---------- */
{
  const q = n => TALK.respond('decide', 'Should I change jobs?', { asked: n });
  check('"Help me decide": one question at a time', [0, 1, 2].every(n => q(n).questions.length === 1) && q(0).questions[0] !== q(1).questions[0] && q(1).questions[0] !== q(2).questions[0]);
  check('"Help me decide": none after the three', q(3).questions.length === 0 && /choice is yours/.test(q(3).lines[0]));
  check('the old call (no count) still gives the first question only', TALK.respond('decide', 'x').questions.length === 1);
  const pain = TALK.respond('decide', 'My knee hurts', { asked: 1 });
  check('safety still wins over the decide flow', !!pain.safety && pain.questions.length === 0, pain);

  const S = {};
  check('mood next step: low day → slow breathing by default', nextStepFor(2, S)?.tool === 'breath' && nextStepFor(2)?.tool === 'breath');
  HN.decline(S, 'breath', true, now);
  check('declined breathing (from the mood card) → grounding instead, never breathing', nextStepFor(2, S)?.tool === 'ground');
  HN.decline(S, 'ground', true, now);
  check('declined in Help now too → no next step offered', nextStepFor(2, S) === null && nextStepFor(3, S) === null);
  check('…and Help now hides grounding from its own list', !HN.options(S).some(o => o.id === 'ground') && HN.options(S).some(o => o.id === 'help'));
  check('Help now itself can never be declined', HN.decline(S, 'help', true, now) === false && HN.options(S).some(o => o.id === 'help'));
  HN.answer(S, 'ground', 'on', now);
  check('"Suggest again" in Help now brings it back on the mood card', nextStepFor(3, S)?.tool === 'ground');
  const R = {}; HN.decline(R, 'breath', true, now);
  check('breathing declined on the mood card is listed in Help now to turn back on', HN.hidden(R).some(o => o.id === 'breath'));
  HN.decline(R, 'breath', false, now);
  check('…and "Suggest again" brings it back', !HN.declined(R, 'breath') && nextStepFor(1, R)?.tool === 'breath' && !HN.hidden(R).length);
  const B = {}; HN.decline(B, 'breath', true, now);
  check('mind-adapt honours the same declined breathing', MA.offer({ ...B, moodLog: [] }, now, { bodyStress: 'high' }) === null && !!MA.offer({ moodLog: [] }, now, { bodyStress: 'high' }));

  const M = { moodLog: [{ day: OPP.todayKey(now), mood: 2 }] };
  const o = MA.offer(M, now, { bodyStress: 'high' });
  MA.respond(M, o, 'open', now);
  const e0 = { ...M.mindAdapt.log.at(-1) };
  check('opened is recorded; completed and helpful stay unknown', e0.opened === true && e0.completed === null && e0.helpful === null);
  MA.outcome(M, 'rest', 'skip', now);
  check('"Skip" after opening: opened, not completed, helpful unknown', M.mindAdapt.log.at(-1).completed === false && M.mindAdapt.log.at(-1).helpful === null);
  MA.outcome(M, 'rest', 'better', now);
  check('"Better": completed and helpful', M.mindAdapt.log.at(-1).completed === true && M.mindAdapt.log.at(-1).helpful === true);
  check('funnel keeps the three apart', JSON.stringify(MA.funnel(M).breath) === JSON.stringify({ offered: 1, opened: 1, completed: 1, helpful: 1 }));
  const N2 = { moodLog: [] }; const o2 = MA.offer(N2, now, { bodyStress: 'high' }); MA.respond(N2, o2, 'notnow', now);
  check('"Not now": offered, not opened; a later answer is not counted', MA.outcome(N2, 'rest', 'better', now) === null && JSON.stringify(MA.funnel(N2).breath) === JSON.stringify({ offered: 1, opened: 0, completed: 0, helpful: 0 }));
  check('a tool that was not today\'s offer is never credited', MA.outcome(M, 'worry', 'better', now) === null);
}

/* ---------- after set-up: one destination, safety first ---------- */
{
  const d = x => afterSetup(x);
  check('injury + sport goal + Cycle "explore": the injury check wins (safety first)', d({ area: 'rehab', injuryArea: 'knee', athleteGoal: true, cycleNext: 'explore', postureNext: true }).open === 'rehab');
  check('Cycle "explore" chosen with a sport goal: what she chose, once', d({ route: 'cycle', athleteGoal: true, cycleNext: 'explore' }).open === 'cycle-explore');
  check('sport goal without a sport yet: sport set-up', d({ athleteGoal: true }).open === 'athlete' && d({ athleteGoal: true, hasAthlete: true }).open === null && d({ athleteGoal: true, planDeferred: true }).open === null);
  check('posture asked for: posture check; never on the Cycle route', d({ postureNext: true }).open === 'scan' && d({ postureNext: true, route: 'cycle' }).open === null);
  check('nothing pending: home (Cycle route keeps Cycle)', d({}).tab === 'today' && d({ route: 'cycle' }).tab === 'cycle');
}

console.log(`journey-plans: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
