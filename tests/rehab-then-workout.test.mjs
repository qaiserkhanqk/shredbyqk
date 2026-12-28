// 28 Dec 2026: rehab first, then the workout. Finishing the rehab used to close the day ("Done for today") and the
// promised workout disappeared. Run: node tests/rehab-then-workout.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { trainedSince } from '../js/rehab-session.js';
import { nextStep } from '../js/today.js';
const from = 1000, now = 9000, w = { from, now, rehabIds: ['quadSet', 'bridge'] };
const t = (list, yes, why) => assert.equal(trainedSince(list, w), yes, why);
t([], false, 'nothing yet'); t([{ at: 2000, ex: 'quadSet' }], false, 'a set of today\'s rehab'); t([{ at: 2000, ex: 'x', rehab: true }], false, 'marked as rehab');
t([{ at: 2000, ex: 'bridge', workoutId: 'w1' }], true, 'the same exercise inside a gym workout is training'); t([{ at: 2000, ex: 'squat' }], true, 'a gym set');
t([{ at: 500, ex: 'squat' }, { at: 9999, ex: 'squat' }, { at: 2000, ex: 'squat', demo: true }, { at: 2000, ex: 'squat', deleted: true }], false, 'yesterday, the future, demos and deleted sets');
const base = { hour: 10, weekday: 1, plan: { days: [1, 3, 5] }, focus: 'train', readiness: 'push', trainedToday: false, workout: { name: 'Full body', minutes: 40, count: 6 }, rehab: { name: 'Knee', phase: 0, phases: 3, doneToday: false } };
assert.equal(nextStep(base).kind, 'rehab'); assert.equal(nextStep({ ...base, rehab: { ...base.rehab, doneToday: true } }).kind, 'workout', 'rehab done: the workout is next');
assert.notEqual(nextStep({ ...base, readiness: 'recover', rehab: { ...base.rehab, doneToday: true } }).kind, 'rehab', 'a rest day does not offer the finished rehab again');
assert.equal(nextStep({ ...base, trainedToday: true, rehab: { ...base.rehab, doneToday: true } }).eyebrow, 'Done for today');
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'); assert.equal((app.match(/trainedToday: trainedNow\(\)|trainedToday = trainedNow\(\)/g) || []).length, 3, 'Home, Training and the coach use the same answer');
const food = readFileSync(new URL('../js/food.js', import.meta.url), 'utf8'); assert.ok(/id="scanByName"/.test(food) && /data-sheetback>&#8249; Back<\/button><div><span class="eyebrow">Packaged food/.test(food), 'barcode sheet: Back, and Search by name when nothing matches');
console.log('rehab-then-workout: all pass');
