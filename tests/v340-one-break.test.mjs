// 26 Dec 2026: a diet break started from the Home card was unknown to Food, so the weekly check-in could cut food mid-break.
// Run: node tests/v340-one-break.test.mjs
import assert from 'node:assert/strict';
import * as P from '../js/phase.js';
import * as N from '../js/nutrition.js';
import * as H from '../js/heavier.js';
const DAY = 864e5, now = Date.now();
const profile = { sex: 'male', age: 34, heightCm: 178, weightKg: 92, goal: 'lose', dietGoal: 'lose', activity: 'moderate' };
const cut = N.targets(profile).kcal;
profile.dietBreak = { from: now, until: H.breakUntil(now) }; // exactly what the Home card saves
const shown = N.targets(profile).kcal;
assert.ok(shown > cut, 'the break raises food');
assert.equal(P.breakCheckin(profile, now + 5 * DAY), null, 'before joining, Food does not know about it (the fault)');
const adapt = {};
assert.equal(P.joinHomeBreak({ profile, adapt, kcal: shown, before: { cutKcal: cut } }), true);
assert.equal(P.joinHomeBreak({ profile, adapt, kcal: shown }), false, 'joining twice changes nothing');
assert.equal(adapt.breaks.length, 1);
assert.equal(N.targets(profile).kcal, Math.round(shown), 'the target she already saw does not move');
const c = P.breakCheckin(profile, now + 5 * DAY);
assert.equal(c.kind, 'on-break'); assert.equal(c.change, null, 'the check-in changes nothing mid-break');
assert.ok(H.onBreak(profile, now + DAY), 'Home still shows the break');
const water = { at: now + 6 * DAY, kg: 93 };
assert.deepEqual(P.trendWeights([water], adapt, profile), [], 'water weight from the break stays out of the trend');
P.endBreak({ profile, adapt, now: now + 3 * DAY });
assert.equal(profile.dietBreak, null); assert.equal(adapt.breaks[0].endedAt, now + 3 * DAY);
assert.equal(H.breakDue({ since: now - 200 * DAY, lastBreakEnd: adapt.lastBreakEnd, now: now + 10 * DAY }), null, 'no second offer straight after');
assert.equal(P.joinHomeBreak({ profile: { dietBreak: { start: now, end: now + DAY } }, adapt: {} }), false, 'a Food break is left alone');
console.log('v340-one-break: all pass');
