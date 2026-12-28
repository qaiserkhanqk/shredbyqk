// 28 Dec 2026: nobody who is waiting for a person, asked only to be listened to, has a paused or ended membership, or has
// left is pushed to train, on any screen. Found by the safety simulation on 956f507e: these screens asked only whether
// training was held for safety (js/activity-gate.js), not whether the app may bring it up at all (js/motivate.js
// returnHold, the rule the way-back card already used). Synthetic members only. Run in Asia/Dubai, Asia/Karachi and UTC.
import fs from 'node:fs';
import * as M from '../js/motivate.js';
import { allScores } from '../js/scores.js';
import { weekScore } from '../js/leaderboard.js';
import { buildReport, lastWeekStart, mondayMoment } from '../js/report.js';
import { answer, corrections, coachNotes } from '../js/assist.js';
import { motivateReply, offlineReply } from '../js/chatbot.js';
import { careFollowUps } from '../js/care.js';
import { plan as alsoPlan } from '../js/goals.js';
import { trainAlertNow, trainSchedule } from '../js/reminders.js';
import { activityGate, GATE_TEXT, safetyHold } from '../js/activity-gate.js';
import { todayKey } from '../js/opportunity.js';
let fails = 0, n = 0; const ok = (name, c, d) => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
const H = 3600e3, DAY = 24 * H, NOW = new Date(2026, 11, 23, 13).getTime(); // a Wednesday, so sessions are still due
const PUSH = /one (small |short )?session|\d+ minutes?|more (training )?day|sessions? to go|today is one|train \d|jump(ing)? back|still fit|you're behind|back on track|keeps? the habit|momentum|show up|training helps|promise|first session|ek session|10 minute|steps on/i;
const base = () => ({ ownerUid: 'u1', profile: { weeklyGoal: 3, trainDays: 3, age: 34, sex: 'female', heightCm: 165, weightKg: 65, goal: 'muscle', signedUp: true, startedAt: NOW - 200 * DAY, remind: true }, plan: { days: [0, 1, 2, 3, 4, 5, 6], time: '18:00', setAt: NOW - 200 * DAY }, prefs: {}, prog: { remindSince: NOW },
  sessions: Array.from({ length: 6 }, (_, i) => { const t = NOW - (20 + 2 * i) * DAY; return { at: t, ex: 'squat', kg: 40, reps: 8, good: 8, workoutId: `w${i}`, workoutDay: todayKey(t) }; }) });
const GROUPS = {
  'waiting for a person': S => { S.mindShare = { at: NOW - H, answer: 'struggling' }; },
  'waiting for a person, seen by the coach': S => { S.mindShare = { at: NOW - 2 * H, answer: 'struggling', deliveredAt: NOW - H, ack: true, ackAt: NOW - H }; },
  'just listen': S => { S.prefs.listenUntil = NOW + H; },
  'membership paused': S => { S.membership = { status: 'paused', source: 'billing' }; },
  'membership ended': S => { S.membership = { status: 'ended', source: 'billing' }; },
  'has left': S => { S.serviceExit = { at: NOW - 3 * DAY }; },
};
const rep = S => buildReport(S, lastWeekStart(NOW), { now: NOW });
const repText = S => { const r = rep(S); return [r.focus, ...r.wins].join(' | '); }, monday = S => { const m = mondayMoment(rep(S)); return `${m.win} | ${m.focus}`; };
const ctx = S => ({ now: new Date(NOW), stop: safetyHold?.(activityGate(S, { now: NOW })), workout: { name: 'Leg day', items: ['Squat 3 x 8'], minutes: 40, done: false, rest: !activityGate(S, { now: NOW }).exercise }, week: { done: M.weekDone(S, NOW), goal: 3, held: !!M.returnHold(S, NOW) } });
const LOWS = ['I have no motivation', 'no results at all', 'I feel lazy', 'motivation nahi hai', 'I want to give up'];
const talk = S => (M.heldLine ? { held: activityGate(S, { now: NOW }).exercise ? '' : activityGate(S, { now: NOW }).text, quiet: !!M.returnHold(S, NOW) } : {});
const tips = S => weekScore(S, null, NOW, { rule: 'v2' }).suggestions.map(t => t.text).join(' | ');

/* 1. Someone with nothing in the way is still invited: the checks below can fail. */
{ const S = base();
  ok('control: the report invites', PUSH.test(repText(S)), repText(S)); ok('control: the Monday card invites', PUSH.test(monday(S)), monday(S));
  ok('control: the assistant says behind', /behind/.test(corrections(ctx(S)).join(' '))); ok('control: a low mood gets one small step', LOWS.some(t => PUSH.test(motivateReply(t)?.body || '')));
  ok('control: the week line counts what is left', PUSH.test(M.weekStatus(S, NOW).text), M.weekStatus(S, NOW).text); ok('control: the Scorecard asks for training', PUSH.test(allScores(S, NOW).workout.fix), allScores(S, NOW).workout.fix);
  ok('control: the board offers training points', /Train \d/.test(tips(S)), tips(S)); }

/* 2. Each group, on each screen. */
for (const [name, put] of Object.entries(GROUPS)) {
  const S = base(); put(S); const was = JSON.stringify(S), no = (where, text) => ok(`${name}: ${where}`, !PUSH.test(text) && !/behind|undefined|null \|/.test(text), text);
  ok(`${name}: training itself is not closed`, activityGate(S, { now: NOW }).exercise === true && !!M.returnHold(S, NOW));
  no('weekly report', repText(S)); no('Monday card', monday(S));
  no('assistant, "am I on track?"', answer('check', ctx(S)).reply); no('assistant, "how is today?"', corrections(ctx(S)).join(' '));
  for (const lang of ['ur', 'roman', 'hi']) ok(`${name}: assistant (${lang}) has no "behind"`, corrections(ctx(S), lang).length === 0, corrections(ctx(S), lang));
  no('this week', M.weekStatus(S, NOW).text); ok(`${name}: the count is still true`, M.weekStatus(S, NOW).state === 'held' && /^0 of 3/.test(M.weekStatus(S, NOW).text), M.weekStatus(S, NOW));
  { const a = allScores(S, NOW); no('Scorecard', `${a.workout.fix} | ${a.activity.fix} | ${a.health.fix}`); ok(`${name}: the scores are unchanged`, a.workout.score === allScores(base(), NOW).workout.score && a.activity.score === allScores(base(), NOW).activity.score); }
  ok(`${name}: board`, !/Train \d|steps on/.test(tips(S)) && tips(S).length > 0, tips(S)); // food, sleep and check-in tips stay { const a = weekScore(S, null, NOW, { rule: 'v2' }), b = weekScore(base(), null, NOW, { rule: 'v2' }); ok(`${name}: the points are unchanged`, a.score === b.score && JSON.stringify(a.parts) === JSON.stringify(b.parts)); }
  for (const t of LOWS) for (const x of [{}, { age: 22 }, { sex: 'male', age: 25 }, { style: 'desi' }]) { const b = motivateReply(t, { ...x, ...talk(S) })?.body || '', o = offlineReply(t, { ...x, ...talk(S) }).body;
    if (PUSH.test(b) || PUSH.test(o) || !/QK/.test(b) || !/QK/.test(o)) ok(`${name}: low mood "${t}" offers support and no training`, false, [b, o]); }
  ok(`${name}: low mood, all wordings: support offered, no training`, LOWS.every(t => { const b = motivateReply(t, talk(S))?.body || ''; return /QK/.test(b) && !PUSH.test(b); }), motivateReply(LOWS[0], talk(S)));
  { const c = { ...ctx(S), mind: { stress: 9, sleep: 3, at: NOW }, checkins: [1, 2].map(i => ({ at: NOW - i * DAY, sleep: 'bad' })) }, said = coachNotes(c).map(x => x.text).join(' | '); ok(`${name}: his own notes still care, without training`, /breathing/.test(said) && /QK will reply/.test(said) && !/Training helps|every workout|Today's session/.test(said), said); }
  { const skip = d => !!M.returnHold(S, d.getTime()), T = new Date(2026, 11, 23, 17, 45).getTime();
    if (name !== 'just listen') ok(`${name}: no "Time to train" alert`, trainAlertNow(S, { now: T, skip }) === false);
    ok(`${name}: no training reminder is planned while it lasts`, trainSchedule(S, { now: NOW, skip }).every(r => !M.returnHold(S, r.at)));  }
  ok(`${name}: reading all this changed nothing`, JSON.stringify(S) === was);
  /* They ask for a workout themselves: they get it. */
  const w = answer('workout', ctx(S)); ok(`${name}: a workout they ask for is given`, /Leg day/.test(w.reply) && /Squat/.test(w.reply) && w.go === 'train', w);
}

/* 3. A safety hold still leads, with its own words, and withholds the workout that was asked for. */
{ const S = base(); GROUPS['waiting for a person'](S); S.dayBrain = { days: { [todayKey(NOW)]: { ill: true } } };
  ok('ill and waiting: the ill-day words lead', rep(S).focus === GATE_TEXT.ill && allScores(S, NOW).workout.fix === GATE_TEXT.ill && motivateReply(LOWS[0], talk(S)).body.startsWith(GATE_TEXT.ill), [rep(S).focus, motivateReply(LOWS[0], talk(S)).body]);
  ok('ill and waiting: support is still offered', /QK/.test(motivateReply(LOWS[0], talk(S)).body)); ok('ill: the workout asked for is withheld', !/Squat/.test(answer('workout', ctx(S)).reply), answer('workout', ctx(S))); }
{ const hold = { 'ill day': S => { S.dayBrain = { days: { [todayKey(NOW)]: { ill: true } } }; }, 'stopped for safety': S => { S.rehab = { active: { cond: 'ankleSprain', checkins: [], startedAt: NOW - 9 * DAY, phase: 0, paused: { where: 'Session stopped', at: NOW - H } } }; }, 'warning sign': S => { S.rehab = { active: { cond: 'ankleSprain', checkins: [], startedAt: NOW - 9 * DAY, phase: 0, paused: { where: 'Red flag', at: NOW - H } } }; }, 'told by a doctor not to': S => { S.profile.exSafety = { answeredAt: NOW - DAY, doctorNo: true }; }, 'hold day': S => { S.holdDays = [todayKey(NOW)]; } };
  for (const [w, put] of Object.entries(hold)) for (const both of [false, true]) { const S = base(); put(S); if (both) GROUPS['waiting for a person'](S); const c = { ...ctx(S), run: { plan: true, today: [{ title: 'Easy run' }], week: { runs: 0, km: 0 } } }, r = ['workout', 'run', 'today'].map(i => answer(i, c).reply);
    ok(`${w}${both ? ', and waiting' : ''}: asked for a workout, a run or today, none is given`, r.every(x => !/Squat|Leg day|Easy run|A walk is plenty/.test(x)) && r[0] === activityGate(S, { now: NOW }).text, r); }
  for (const [w, put] of Object.entries({ 'chosen rest': S => { S.dayBrain = { days: { [todayKey(NOW)]: { set: { intensity: 'rest' } } } }; } })) { const S = base(); put(S); ok(`${w}: a workout they ask for is still given`, /Squat/.test(answer('workout', ctx(S)).reply), answer('workout', ctx(S))); } }
ok('no answer from the safety check: no workout either', !/Squat/.test(answer('workout', { ...ctx(base()), stop: safetyHold(null) }).reply));
/* The care card (js/care.js) asked no rule at all: a walk or a lighter session was offered to an ill member too. */
{ const quiet = S => { S.profile.name = 'Test'; S.readiness = [0, 1, 2].map(i => ({ at: NOW - i * DAY - H, sleepH: 5 })); S.food = { steps: Object.fromEntries(Array.from({ length: 17 }, (_, i) => [todayKey(NOW - (i + 1) * DAY), i < 3 ? 1500 : 8000])) }; return S; };
  const said = S => careFollowUps(S, { now: NOW, done: {} }).map(f => [f.title, f.text, f.say, ...f.actions.map(x => x.label)].join(' ')).join(' | ');
  ok('control: the care card offers a walk and a lighter session', /walk/.test(said(quiet(base()))) && /lighter session/.test(said(quiet(base()))), said(quiet(base())));
  for (const [w, put] of Object.entries({ ...GROUPS, 'ill today': S => { S.dayBrain = { days: { [todayKey(NOW)]: { ill: true } } }; } })) { const S = quiet(base()); put(S); const t = said(S);
    ok(`${w}: the care card offers no walk or session, and still sees the short nights`, !/walk|session|Go lighter/i.test(t) && /Three short nights/.test(t), t); } }
/* "Also today" on Home: the extra goals that are exercise wait; the calm ones stay. */
{ const extra = S => { S.profile.also = ['fitness', 'mobility', 'mind']; return S; }, ids = S => alsoPlan(S.profile, S, NOW).today.map(t => t.id).join();
  ok('control: extra goals are listed', ids(extra(base())) === 'fitness,mobility,mind', ids(extra(base())));
  for (const [w, put] of Object.entries({ ...GROUPS, 'ill today': S => { S.dayBrain = { days: { [todayKey(NOW)]: { ill: true } } }; } })) { const S = extra(base()); put(S); ok(`${w}: "Also today" lists no exercise, and keeps the calm step`, ids(S) === 'mind' && alsoPlan(S.profile, S, NOW).also.length === 3, ids(S)); } }
/* 4. Over once it is over: withdrawn, listened to yesterday, membership active again. */
for (const [name, put] of Object.entries({ 'request withdrawn': S => { S.mindShare = { at: NOW - H, answer: 'struggling', withdrawnAt: NOW - 1 }; }, 'listening ended': S => { S.prefs.listenUntil = NOW - 1; }, 'membership active': S => { S.membership = { status: 'active', source: 'billing' }; } })) { const S = base(); put(S); ok(`${name}: invited again`, PUSH.test(repText(S)) && /behind/.test(corrections(ctx(S)).join(' ')) && PUSH.test(M.weekStatus(S, NOW).text)); }

/* 5. The screens hand over the shared answer, not only the safety one. */
{ const src = f => fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8'), app = src('app.js'), ui = src('chatui.js');
  ok('assistant: told by the shared rule', /week: \{ done: motivate\.weekDone\(S\)[^\n]*held: inviteOff\(\)/.test(app)); ok('his own notes: the same', /key: dayKey\(wk\.getTime\(\)\), held: inviteOff\(\)/.test(app));
  ok('assistant: given today\'s safety hold', /now, stop: safetyHold\(gateNow\(\)\)/.test(app)); ok('training reminders: the same', /const gateSkip = d => inviteOff\(d\.getTime\(\)\)/.test(app)); ok('chat, live and offline: the same', (ui.match(/held: heldText\(X\.S\), quiet: quietNow\(X\.S\)/g) || []).length === 2);
  const nudge = app.slice(app.indexOf('function nudgeLine()'), app.indexOf('function nudgeLine()') + 2600); ok('Home\'s line: held is asked before the first-session line', nudge.indexOf('since === null && held') > 0 && nudge.indexOf('since === null && held') < nudge.indexOf('First session today')); }
console.log(fails ? `${fails} of ${n} FAILED` : `held-no-push: ALL PASS (${n})`); process.exit(fails ? 1 : 0);
