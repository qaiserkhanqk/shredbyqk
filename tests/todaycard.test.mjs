// Home's Today card (js/todaycard.js): one sentence, one button.
import assert from 'node:assert/strict';
import { doneLine, pick } from '../js/todaycard.js';
let n = 0; const eq = (a, b, m) => { assert.equal(a, b, m); n++; };
const base = { hour: 9, feelAnswered: false, weighDue: true, mealsToday: 0 };
eq(pick({ ...base, step: { kind: 'continue' } }).cta, 'Continue workout', 'a workout in progress wins');
eq(pick({ ...base, step: { kind: 'rehab', title: 'Knee: phase 1' } }).act, 'rehab', 'rehab comes before everything but a workout in progress');
eq(pick({ ...base, step: { kind: 'rehab-morning', title: 'Morning check' } }).act, 'rehab', 'the rehab morning check too');
const w = pick({ ...base, step: { kind: 'workout', eyebrow: 'Today' }, name: 'Upper A', minutes: 40 });
eq(w.act, 'start', 'a session to start wins over the morning question'); eq(w.line, 'Upper A, about 40 min.', 'names the session and its length'); eq(w.cta, 'Start today\'s workout');
const opt = { kind: 'workout', eyebrow: 'Optional today · rest day' };
eq(pick({ step: opt, name: 'Upper A', hour: 14, feelAnswered: true }).cta, 'Start optional workout', 'optional on a rest day says so');
eq(pick({ step: opt, hour: 9, feelAnswered: false }).act, 'feel', 'an optional session gives way to the morning question');
eq(pick({ step: opt, hour: 14, feelAnswered: true, weighDue: true }).act, 'weigh', '…and to a check-in day weigh-in');
eq(pick({ step: opt, hour: 22, feelAnswered: true }).act, 'calm', '…and to winding down at night');
eq(pick({ step: opt, hour: 22, feelAnswered: true, weighDue: true }).act, 'calm', 'late at night, winding down comes before the weigh-in');
eq(pick({ step: { kind: 'workout', eyebrow: 'Today' }, hour: 22 }).act, 'start', 'a planned session never gives way');
eq(pick({ step: { kind: 'done' }, hour: 2, feelAnswered: false, mealsToday: 1 }).act, 'calm', '2 am is night, not morning');
const r = pick({ ...base, step: { kind: 'restTrain' } });
eq(r.cta, 'Calm now', 'rest day offers calm'); eq(r.eyebrow, 'Rest day'); assert.match(r.line, /part of the plan/); n++;
const none = { kind: 'done' };
eq(pick({ ...base, step: none }).act, 'feel', 'morning, nothing to start: how do you feel');
eq(pick({ ...base, step: none, feelAnswered: true }).act, 'weigh', 'then the weigh-in on a check-in day');
eq(pick({ ...base, step: none, feelAnswered: true, weighDue: false, hour: 14 }).act, 'food', 'midday with nothing logged: food');
eq(pick({ step: none, hour: 22, feelAnswered: false, mealsToday: 0 }).act, 'calm', 'late evening: wind down, not the morning question');
eq(pick({ step: none, hour: 15, feelAnswered: true, mealsToday: 2 }).act, 'week', 'session done and food logged: see the week');
eq(pick({ step: { kind: 'calm' }, hour: 15, feelAnswered: true, mealsToday: 2 }).act, 'food', 'a quiet day still has one kind action');
eq(pick().act, 'food', 'no context at all still returns a card');
// Wording: nothing that scolds, promises or sounds clinical.
const all = [['continue'], ['rehab'], ['workout'], ['restTrain'], ['done'], ['calm']].flatMap(([k]) => [8, 14, 22].flatMap(h => [true, false].map(f => pick({ step: { kind: k, title: 'T' }, hour: h, feelAnswered: f, weighDue: f, mealsToday: f ? 0 : 1 }))));
for (const c of all) { assert.ok(c.line && c.cta && c.eyebrow && c.act, 'every card is complete'); assert.ok(c.line.split(/\s+/).length <= 14, `one short sentence: "${c.line}"`); assert.ok(!/accurate|validated|diagnos|cure|treat|must|should|fail|missed|behind/i.test(c.line + c.cta), `wording: "${c.line}"`); n++; }
// A safety hold: rest or calm only, never Start or Continue, whatever the hour and even with a workout in progress.
for (const h of [3, 8, 14, 22]) { const c = pick({ step: { kind: 'hold', title: 'Rest today' }, hour: h, feelAnswered: false, weighDue: true, mealsToday: 0 });
  assert.equal(c.act, 'calm'); assert.equal(c.cta, 'Calm now'); assert.ok(!/start|continue|workout/i.test(c.line + c.cta), 'no way into training on a hold day'); n++; }
console.log(`todaycard: all pass (${n})`);

// 15 Dec 2026 (Home, daily wins and leaderboard brief §3): a finished session stays recognised on Home whatever the
// changing next action is (morning question, meals, wind-down). Tested at 08:00, 14:00 and 21:00 with no meals.
{
  for (const kind of ['reviewDay', 'done']) for (const hour of [8, 14, 21]) {
    const c = pick({ step: { kind }, hour, feelAnswered: hour !== 8, weighDue: false, mealsToday: 0 });
    eq(typeof c.done, 'string', `${kind} at ${hour}:00 keeps the completion line (next: ${c.act})`);
  }
  // today.js says "Done for today" with kind 'calm' after a session when no calm was done yet.
  for (const hour of [8, 14, 21]) eq(typeof pick({ step: { kind: 'calm', eyebrow: 'Done for today' }, hour, mealsToday: 0 }).done, 'string', `trained, wind-down pending at ${hour}:00`);
  eq(typeof pick({ step: { kind: 'restTrain' }, hour: 14, trainedToday: true }).done, 'string', 'a session logged on a rest day is recognised too');
  // Urgent things are untouched: a hold still wins the card, and a workout in progress is not "done".
  eq(pick({ step: { kind: 'hold' }, hour: 14, trainedToday: true }).act, 'calm', 'hold keeps the card');
  eq(pick({ step: { kind: 'continue' }, hour: 14, trainedToday: true }).done, undefined, 'a workout in progress is not done');
  eq(pick({ step: { kind: 'workout', eyebrow: 'Today' }, hour: 14 }).done, undefined, 'nothing done yet: no completion line');
  // No double: when the card's own line already says it, there is no second line.
  const own = pick({ step: { kind: 'done' }, hour: 14, mealsToday: 2, weighDue: false });
  eq(own.act === 'week' ? own.done : undefined, undefined, 'the card line itself is the recognition');
}
console.log(`todaycard completion: ok`);
// What counted, what remains, when next (UX & retention brief, onboarding, 17 Dec 2026). Synthetic data only.
// 29 Dec 2026, found on screen (tests/prehab-ui.cjs): a rehab session stopped and checked in was praised as done.
{ const stopped = { kind: 'done', eyebrow: 'Session stopped', title: 'Rest today', sub: 'See you tomorrow.' };
  for (const x of [{ hour: 15, weighDue: true }, { hour: 9 }, { hour: 22 }, { hour: 15, mealsToday: 3, feelAnswered: true }]) { const c = pick({ step: stopped, ...x });
    eq([c.eyebrow, c.line, c.done || '', /done/i.test(c.why)].join('|'), 'Session stopped|Rest today. See you tomorrow.||false', `stopped rehab: rest, never praise (${x.hour}:00)`); }
  eq(!!pick({ step: stopped, hour: 15, trainedToday: true }).done, true, 'a workout finished the same day still shows as done'); }
eq(doneLine({ done: 1, goal: 3, next: 'Wednesday' }), "Today's session is saved. That's 1 of 3 this week. Wednesday is your next planned session.", 'counted, remaining, next');
eq(doneLine({ done: 3, goal: 3 }), "Today's session is saved. That's 3 of 3 this week. Your planned sessions for the week are done.", 'week complete');
eq(doneLine({ done: 4, goal: 3 }), "Today's session is saved. That's 3 of 3 this week. Your planned sessions for the week are done.", 'an extra session never shows "4 of 3"');
eq(doneLine({ done: 1 }), "Today's session is done. Nice work.", 'no accepted plan: no invented target');
eq(doneLine(null), "Today's session is done. Nice work.", 'no data: the plain line');
eq(pick({ step: { kind: 'done' }, hour: 14, mealsToday: 0, week: { done: 2, goal: 4, next: 'Friday' } }).done, "Today's session is saved. That's 2 of 4 this week. Friday is your next planned session.", 'pick passes the week through');
console.log(`todaycard week line: ok (${n})`);
