// Journey brief, integrator fixes found by the 100,000-scenario suite (20 Dec 2026). Each case failed before its fix.
//   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/journey-integration.test.mjs
import { reasonFor } from '../js/homeplan.js';
import { trainAsk } from '../js/personal-model-app.js';
import * as BR from '../js/barrier.js';
import { afterGoal } from '../js/membership.js';
import { setPause } from '../js/opportunity.js';
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, detail); } };

// 1. "Nothing is logged yet today" only when the meal count is known to be zero (a claim must rest on a fact).
ok('food reason with no meal count makes no claim about the diary', !/nothing is logged/i.test(reasonFor('food', 'calm')), reasonFor('food', 'calm'));
ok('food reason with zero meals says nothing is logged', /nothing is logged/i.test(reasonFor('food', 'calm', { mealsToday: 0 })));
ok('food reason with a meal logged never says nothing is logged', !/nothing is logged/i.test(reasonFor('food', 'calm', { mealsToday: 1 })));

// 2. No "Did you train?" on a day the person paused or after Finish (routine prompts stop; journey brief §3, check 07).
const DAY = 864e5, now = new Date(2026, 11, 16, 20).getTime();
const base = () => ({ profile: { planAcceptedAt: now - 35 * DAY }, plan: { days: [0, 1, 2, 3, 4, 5, 6] }, sessions: [], checkins: [] });
const plain = base();
ok('control: a planned day with nothing logged is asked about', !!trainAsk(plain, now), JSON.stringify(trainAsk(plain, now)));
const fin = base(); afterGoal(fin, 'finish', now - DAY);
ok('after Finish (membership path): no evening train question', !trainAsk(fin, now), JSON.stringify(trainAsk(fin, now)));
const fin2 = base(); BR.goalChoice(fin2, 'finish', now - DAY);
ok('after Finish (goal-choice path): no evening train question', !trainAsk(fin2, now), JSON.stringify(trainAsk(fin2, now)));
const pz = base(); setPause(pz, { kind: 'pause', from: '2026-12-15', until: '2026-12-24', now: now - DAY });
const pzOver = base(); setPause(pzOver, { kind: 'pause', from: '2026-12-01', until: '2026-12-10', now: now - 16 * DAY });
ok('during a chosen pause: no evening train question', !trainAsk(pz, now), JSON.stringify(trainAsk(pz, now)));
ok('after the pause ended: the question comes back', !!trainAsk(pzOver, now), JSON.stringify(trainAsk(pzOver, now)));

console.log(`journey-integration: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
