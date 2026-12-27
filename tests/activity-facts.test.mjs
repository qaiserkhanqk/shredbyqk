// Acceptance fixtures for owner's brief §2, "one reliable description of what the person did" (17 Dec 2026).
// Every consumer reads the same session facts (js/evidence.js): Home's daily wins, the monthly story, meaningful days,
// active days ("back after a break"), and the two competition versions, which are asserted unchanged on purpose
// (current season rules and the unpublished v2 are protected; their differences are listed in docs/home-wins/scoring.md).
import assert from "node:assert/strict";
import * as wins from "../js/wins.js";
import * as winstory from "../js/winstory.js";
import * as usage from "../js/usage.js";
import * as evidence from "../js/evidence.js";
import * as leaderboard from "../js/leaderboard.js";
import * as season from "../js/season.js";
import * as periods from "../js/periods.js";
import { recordOutcome, opportunityFacts } from "../js/workout-evidence.js";
import { FIXTURES, outputs } from "./fixtures/activity-facts.mjs";

const EXPECTED = {
  "one squat rep in an unfinished three-day programme": {
    "wins": [
      "training: You logged a set today (Every set counts. This session isn't marked as finished.)"
    ],
    "story": [
      "You logged strength sets on 1 of 7 planned strength days."
    ],
    "meaningful": true,
    "active": true,
    "v1": "1 training day(s), 10 pts",
    "v2": "1 of 3 planned training days, 10 pts"
  },
  "a prescribed single-set completion": {
    "wins": [
      "training: You completed your planned session (1 set logged and the session finished.)"
    ],
    "story": [
      "You completed 1 of 7 planned strength sessions."
    ],
    "meaningful": true,
    "active": true,
    "v1": "1 training day(s), 10 pts",
    "v2": "1 of 3 planned training days, 10 pts"
  },
  "a replacement session (approved run instead of the strength session)": {
    "wins": [
      "training: You completed your replacement session (5 km run logged. Approved in place of your planned session.)"
    ],
    "story": [
      "You completed 1 of 7 planned strength sessions."
    ],
    "meaningful": true,
    "active": true,
    "v1": "1 training day(s), 10 pts",
    "v2": "1 of 3 planned training days, 10 pts"
  },
  "an incomplete hybrid day (strength stopped early, run done)": {
    "wins": [
      "training: You went for a run (5 km run logged. 3 strength sets logged too.)"
    ],
    "story": [
      "You logged strength sets on 1 of 7 planned strength days."
    ],
    "meaningful": true,
    "active": true,
    "v1": "1 training day(s), 10 pts",
    "v2": "1 of 3 planned training days, 10 pts"
  },
  "one 4 km run, no linked strength session": {
    "wins": [
      "training: You went for a run (4 km run logged.)"
    ],
    "story": [
      "You trained on 1 day this month."
    ],
    "meaningful": true,
    "active": true,
    "v1": "1 training day(s), 10 pts",
    "v2": "1 of 3 planned training days, 10 pts"
  },
  "two rehab sessions ten days apart": {
    "wins": [
      "rehab: You did today's rehab exercises",
      "return: Welcome back"
    ],
    "story": [
      "You trained on 2 days this month."
    ],
    "meaningful": true,
    "active": true,
    "v1": "0 training day(s), 0 pts",
    "v2": "1 of 1 planned training day, 30 pts"
  },
  "symptom notes alone": {
    "wins": [],
    "story": [],
    "meaningful": false,
    "active": false,
    "v1": "0 training day(s), 0 pts",
    // 27 Dec 2026 (safety brief, phases 2 and 8), a deliberate change: this line recorded a fault. A pain note with no
    // session gave "1 of 1 planned training day, 30 pts". It now gives nothing.
    "v2": "Training is not part of your plan, so it is left out (no points lost)."
  },
  "invalid or deleted events": {
    "wins": [],
    "story": [],
    "meaningful": false,
    "active": false,
    // 18 Dec 2026: V300 audit Phase 2 defect A. Every set here is deleted or invalid; both rules used to give a
    // training day for them (v1 10 pts, season v2 1 of 3). Deliberate change: deleted workouts earn nothing.
    "v1": "0 training day(s), 0 pts",
    "v2": "0 of 3 planned training days, 0 pts"
  },
  "a medical hold (rehab paused after a warning sign) part-way through the month": {
    "wins": [
      "training: You completed a training session (1 set logged and the session finished.)"
    ],
    "story": [
      "You completed 2 of 2 planned strength sessions."
    ],
    "meaningful": true,
    "active": true,
    "v1": "3 training day(s), 30 pts",
    "v2": "3 of 3 planned training days, 30 pts"
  },
  "a silent watch reconnect (the same sets imported twice)": {
    "wins": [
      "training: You completed your planned session (2 sets logged and the session finished.)"
    ],
    "story": [
      "You completed 1 of 7 planned strength sessions."
    ],
    "meaningful": true,
    "active": true,
    "v1": "1 training day(s), 10 pts",
    "v2": "1 of 3 planned training days, 10 pts"
  },
  "two devices (phone and watch sets of one workout)": {
    "wins": [
      "training: You completed your planned session (2 sets logged and the session finished.)"
    ],
    "story": [
      "You completed 1 of 7 planned strength sessions."
    ],
    "meaningful": true,
    "active": true,
    "v1": "1 training day(s), 10 pts",
    "v2": "1 of 3 planned training days, 10 pts"
  },
  "a session edit (finished, then corrected to stopped early)": {
    "wins": [
      // 18 Dec 2026: owner's brief §2A wording for an ordinary stop: the work is saved, with one safe next step.
      "training: You logged 2 sets today (Your work is saved. You can pick it up again from Training today.)"
    ],
    "story": [
      "You logged strength sets on 1 of 7 planned strength days."
    ],
    "meaningful": true,
    "active": true,
    "v1": "1 training day(s), 10 pts",
    "v2": "1 of 3 planned training days, 10 pts"
  },
  "a move from Dubai to Karachi near midnight": {
    "wins": [
      "training: You completed your planned session (2 sets logged and the session finished.)"
    ],
    "story": [
      "You completed 1 of 7 planned strength sessions."
    ],
    "meaningful": true,
    "active": true,
    "v1": "1 training day(s), 10 pts",
    "v2": "1 of 3 planned training days, 10 pts"
  },
  "a plan change part-way through the month": {
    "wins": [
      "training: You completed your planned session (1 set logged and the session finished.)"
    ],
    "story": [
      "You completed 8 of 11 planned strength sessions."
    ],
    "meaningful": true,
    "active": true,
    "v1": "2 training day(s), 30 pts",
    "v2": "2 of 2 planned training days, 30 pts"
  }
};
const m = { wins, winstory, usage, evidence, leaderboard, season, periods };
let n = 0;
for (const fx of FIXTURES) {
  assert.deepEqual(outputs(m, fx), EXPECTED[fx.name], fx.name); n++;
}
assert.equal(Object.keys(EXPECTED).length, FIXTURES.length, "every fixture has an expected output");

// No guessed words: nothing says "completed" for a session without a finish record, and no banned words appear.
for (const [name, o] of Object.entries(EXPECTED)) {
  const text = [...o.wins, ...o.story].join(' ');
  assert.ok(!/\b(accurate|validated|diagnose|treat|cure|unlock|elevate)\b/i.test(text), `plain words: ${name}`); n++;
}
const one = FIXTURES.find(f => f.name.startsWith('one squat rep'));
const T = evidence.dayEvidence(one.S, one.key, { now: one.now, tz: one.tz }).training;
assert.equal(T.sessions[0].outcome, 'started', 'one rep, no finish: started, not completed'); n++;
assert.equal(T.planDone, 0); assert.equal(T.met, true, 'scoring field unchanged: a logged set still meets the day'); n++;

// A run is never one of the planned strength sessions without an approved, named replacement.
const run = FIXTURES.find(f => f.name.startsWith('one 4 km run'));
const R = evidence.dayEvidence(run.S, run.key, { now: run.now, tz: run.tz }).training;
assert.equal(R.sessions[0].kind, 'run'); assert.equal(R.planDone, 0); n++;

// Duplicate import and two devices: one session, sets counted once, both devices kept.
const two = FIXTURES.find(f => f.name.startsWith('two devices'));
const D = evidence.dayEvidence(two.S, two.key, { now: two.now, tz: two.tz }).training.sessions;
assert.equal(D.length, 1); assert.deepEqual(D[0].devices, ['phone', 'watch']); assert.equal(D[0].sets, 2); n++;

// Symptom note alone: no rehab session, no training day.
const sym = FIXTURES.find(f => f.name.startsWith('symptom notes'));
assert.equal(evidence.rehabOn(sym.S, sym.key, { now: sym.now, tz: sym.tz }), 'symptom-check'); n++;

// Schedule in force: before the change Monday was a strength day; after it, Tuesday.
const pc = FIXTURES.find(f => f.name.startsWith('a plan change'));
assert.deepEqual(evidence.scheduleOn(pc.S, '2026-12-07').days, [1, 3, 5]);
assert.deepEqual(evidence.scheduleOn(pc.S, '2026-12-15').days, [2, 4]); n++;

// Calm needs a finished break, not an opened screen.
assert.equal(evidence.calmFinished({ at: one.now - 6e4, early: true }, one.now), false);
assert.equal(evidence.calmFinished({ at: one.now - 6e4, minutes: 5 }, one.now), true); n++;

// The finish button's record: revisioned, the newest wins, the intended day comes from the workout stamp.
const st = {}, w = { workoutId: 'w-z', opportunityId: 'o-z', workoutDay: '2026-12-16', workoutSlot: 'pm' };
recordOutcome(st, w, 'completed', one.now - 60e3); recordOutcome(st, w, 'stopped', one.now - 30e3);
const f = opportunityFacts(st.opportunities, one.now);
assert.equal(f.length, 1); assert.equal(f[0].status, 'stopped'); assert.equal(f[0].rev, 2); assert.equal(f[0].day, '2026-12-16'); n++;
assert.equal(recordOutcome(st, { ...w, workoutDay: 'bad' }, 'completed', one.now), null, 'no intended day, no record'); n++;

console.log(`activity-facts: all pass (${n})`);
