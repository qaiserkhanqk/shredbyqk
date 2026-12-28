// Client retention brief, 27 Dec 2026, phases 1 and 8: one permission for every "come back" suggestion.
// Reproduced on 6f8b8663: motivate.comeback() said "Do 10 minutes" with rehab stopped for safety, on an ill day and on
// a chosen rest day, while activityGate() said exercise: false. The welcome-back question could be due at the same time.
// Run: TZ=Asia/Karachi node tests/cr-return-decision.test.mjs (and Asia/Dubai, UTC). Synthetic member only.
import fs from 'node:fs';
import * as M from '../js/motivate.js';
import * as BR from '../js/barrier.js';
import * as RR from '../js/return-rule.js';
import * as OPP from '../js/opportunity.js';
import { finishPlan, takeBreak } from '../js/membership.js';
import { activityGate } from '../js/activity-gate.js';
import { listening } from '../js/hear.js';
let fails = 0, n = 0; const ok = (name, c, d) => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
const L = (m, d, h = 12, y = 2026) => new Date(y, m - 1, d, h).getTime(), DAY = 864e5, NOW = L(12, 27, 13), TODAY = '2026-12-27';
const set = (at, x = {}) => ({ at, ex: 'squat', kg: 40, reps: 6, workoutId: 'w' + at, workoutDay: OPP.todayKey(at), ...x });
const base = (x = {}) => ({ profile: { startedAt: NOW - 90 * DAY, weeklyGoal: 3 }, plan: { days: [1, 3, 5] }, sessions: [set(L(12, 19))], ...x });
const rehab = paused => ({ rehab: { active: { cond: 'ankleSprain', phase: 1, startedAt: NOW - 20 * DAY, checkins: [], ...(paused ? { paused: { where: paused, at: NOW - DAY } } : {}) } } });
const offers = (S, now = NOW, o) => { const r = BR.returnNow(S, now, o); return { owner: r.owner, card: M.comeback(S, now, o), ask: BR.welcomeBack(S, now, o), fit: BR.fitCheck(S, now, o), hold: r.hold }; };
const none = r => r.owner === null && r.card === null && r.ask === null && r.fit === null;

/* A: nothing in the way. One useful, optional next step. */
{ const S = base(), r = offers(S);
  ok('A no restriction: still offered something, and only one thing', r.owner === 'barrier' && !!r.ask && r.hold === null, r);
  const asked = structuredClone(S); BR.welcomed(asked, r.ask.last);
  const after = BR.returnNow(asked, NOW);
  ok('A once she has answered, no other return card takes its place', after.owner === null && after.quiet === true, after);
  const quiet = base({ prefs: { askNone: true } }), q = BR.returnNow(quiet, NOW);
  ok('A optional questions off: no question, the plain card instead', q.owner === 'comeback' && q.card?.cta === 'Do 10 minutes' && BR.welcomeBack(quiet, NOW) === null, q);
  const four = base({ sessions: [set(L(12, 23))] }), f = BR.returnNow(four, NOW);
  ok('A four days off, a planned day passed: the short card', f.owner === 'comeback' && f.card.level === 1, f);
}
/* B to J: each on its own. */
const held = {
  'B rehab stopped for safety': [rehab('Session stopped'), 'safety-stop'],
  'B2 rehab paused for a warning sign': [rehab('Red flag'), 'medical'],
  'C ill today': [{ dayBrain: { days: { [TODAY]: { ill: true } } } }, 'ill'],
  'D chose rest today': [{ dayBrain: { days: { [TODAY]: { set: { intensity: 'rest' } } } } }, 'rest'],
  'F membership paused': [{ membership: { status: 'paused', source: 'billing' } }, 'membership'],
  'H left the service': [{ serviceExit: { at: NOW - 2 * DAY } }, 'exit'],
  'H2 membership cancelled': [{ membership: { status: 'cancelled', source: 'billing' } }, 'exit'],
  'H3 membership ended': [{ membership: { status: 'ended', source: 'billing' } }, 'exit'],
  'I just listen': [{ prefs: { listenUntil: NOW + 3600e3 } }, 'listening'],
  'J waiting for a person': [{ mindShare: { at: NOW - 3600e3, answer: 'struggling' } }, 'support'],
  'a hold day': [{ holdDays: [TODAY] }, 'hold'],
};
for (const [name, [x, why]] of Object.entries(held)) {
  const S = base(x), before = JSON.stringify(S), r = offers(S);
  ok(`${name}: no return card or question anywhere`, none(r), r);
  ok(`${name}: the reason is known (${why})`, r.hold === why, r.hold);
  ok(`${name}: nothing in the record changes`, JSON.stringify(S) === before);
}
{ const S = base(); takeBreak(S, NOW - DAY); const r = offers(S); ok('E chosen break: nothing', none(r) && r.hold === 'pause', r); }
{ const S = base(); finishPlan(S, NOW - DAY); const r = offers(S); ok('G finished by choice: nothing', none(r) && r.hold === 'finished', r); }
ok('the listening switch is the app\'s own', listening(base(held['I just listen'][0]), NOW));
// What only the screen knows: today's check-in said recover, or the day plan holds.
{ const S = base(), g = activityGate(S, { now: NOW, readiness: 'recover' });
  ok('a check-in that says recover, passed in by Home: nothing', none(offers(S, NOW, { gate: g })) && offers(S, NOW, { gate: g }).hold === 'recover');
  ok('no answer is not permission: nothing', none(offers(S, NOW, { gate: null })) && offers(S, NOW, { gate: null }).hold === 'unknown'); }
// Rehab running normally: the rehab plan leads, so no "do 10 minutes" beside it.
{ const S = base(rehab(null)); ok('rehab running: no gym return card beside the rehab plan', M.comeback(S, NOW) === null, M.comeback(S, NOW)); }
// The next day the restriction is over and the offer is back.
{ const S = base({ dayBrain: { days: { [TODAY]: { ill: true } } } }); ok('ill yesterday, fine today: offered again', BR.returnNow(S, NOW + DAY).owner === 'barrier'); }
// Leaving ends when the person starts again by their own choice, never by the app's.
{ const S = base({ serviceExit: { at: NOW - 9 * DAY } });
  ok('left, then used the phone alone: still no reactivation', M.outreachHold(S, NOW) === 'exit');
  ok('left, then signed in again: no longer an exit', M.outreachHold({ ...S, cloud: { session: { user: { id: 'u2' } } } }, NOW) === null);
  ok('leaving does not switch off reminders she set herself', M.optionalHeld(S, NOW) === false); }
// The "sessions haven't felt right" question never sits beside a return.
{ const S = base({ sessions: [set(L(12, 14)), set(L(12, 16))] }); for (const k of ['2026-12-14', '2026-12-16']) OPP.recordFelt(S, k, 'disliked', NOW - 10 * DAY);
  const r = BR.returnNow(S, NOW); ok('back after a gap: one question, not two', r.owner === 'barrier' && BR.fitCheck(S, NOW) === null, [r.owner, BR.fitCheck(S, NOW)]); }
// Records that are not real activity do not hide the offer.
for (const [w, x] of Object.entries({ aborted: { aborted: true }, preview: { preview: true }, 'warm-up': { type: 'W' }, deleted: { deleted: true } })) {
  const S = base({ sessions: [set(L(12, 19)), set(L(12, 26), x)] }); ok(`an ${w} set yesterday does not hide the welcome`, BR.returnNow(S, NOW).owner === 'barrier'); }
{ const S = base({ sessions: [set(L(12, 19)), set(L(12, 26), { workoutId: 'gone' })], opportunities: [{ id: 'o', day: '2026-12-26', workoutId: 'gone', status: 'deleted', at: NOW - DAY, rev: 1, slot: 'am' }] });
  ok('a deleted workout yesterday does not hide the welcome', BR.returnNow(S, NOW).owner === 'barrier'); }
// Home's own decision for today leads: on a planned rest day the way-back card does not say train.
{ const S = base({ sessions: [set(L(12, 23))] }); ok('today\'s decision is rest: no way-back card, and no other in its place', ['rest', 'restTrain', 'calm', 'hold', 'done', 'rehab', 'painCheck', 'a kind added later'].every(d => { const r = BR.returnNow(S, NOW, { decision: d }); return r.owner === null && r.quiet; }) && BR.returnNow(S, NOW, { decision: 'workout' }).owner === 'comeback'); }
/* Home's coach line under the same permission. */
ok('coach line: held after a gap says nothing about training', RR.lapseLine(8, { held: true }) === RR.STILL_HERE && !/session|train|minutes/i.test(RR.STILL_HERE));
ok('coach line: not held, as before', RR.lapseLine(8) === 'Welcome back. One short session today is a good start.');
/* Wiring in js/app.js: the screens ask, and the tap asks again. */
{ const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('Home draws the card only when it owns the return', /ret\.owner === 'comeback'/.test(app) && !/motivate\.comeback\(/.test(app));
  ok('the button asks again when tapped', /data-life="comeback"/.test(app) && /act === 'comeback'/.test(app));
  ok('"We missed you" waits for the same answer', /returnOwned: ret/.test(app)); }
console.log(fails ? `${fails} of ${n} FAILED` : `cr-return-decision: ALL PASS (${n})`); process.exit(fails ? 1 : 0);
