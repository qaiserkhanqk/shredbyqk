# Changes for review, 15 Dec 2026

What changed since `2d38e1a` (the 100,000-person study report), and what to check. Each change has a test; the
numbers marked [J] are our judgement, not from a study, and are named constants so they can be tuned.

## 1. Training loads (QK: "loads too light", "fewer reps than last time")

| Change | Where | Test |
|---|---|---|
| A set logged as easy (3+ reps in reserve), or 3+ reps above target, jumps the weight instead of one small step. Estimate from reps in reserve (Zhang 2021, PMID 33776802); capped at +20% (+10% for beginners and under-18s) [J]. | `js/progression.js` `jumpTo`, `rirKgEst` | `tests/qk-1215-progression.test.mjs` |
| The rep target never drops below the last target inside the range ("12, 12, 9" keeps 12). A form slip keeps the target. | `js/progression.js` reps branch | same |
| `beginner` is passed from the profile to every progression call. | `js/app.js`, `js/brief.js` | same |

## 2. Fat-loss check-in

| Change | Where | Test |
|---|---|---|
| When the log shows eating >10% over target, the check-in says so and offers "keep target" or more steps, never a further cut. Under target by >15% is named too. Burke 2011 (PMID 21185970); margins [J]. | `js/adapt.js` `decide` | `tests/food-5of5.test.mjs` |
| A stall puts the burn-based adjustment first. | `js/adapt.js` `planFirst` | `tests/food-5of5.test.mjs` |

## 3. Light weeks

A light week on a plateau now also needs a sign of tiredness in the last 2 weeks (a rough check-in, or 2+ sets at
0 reps in reserve or under target). `js/personal.js` `lightWeekOffer`; `tests/personal.test.mjs`.

## 4. P0 items from the independent audit (master brief, 15 Dec)

| Finding | Fix | Where |
|---|---|---|
| Food: answers agreeing on the dish (naan) but not the amount (0.5 / 1 / 4) were shown as "sure". | Portion agreement is its own flag (largest ÷ smallest amount ≥ 1.6 [J] = disagree; one answer is never "agreed"). When the amounts differ by 150 kcal or more [J], one question: "How much did you eat? Half / One / Two". | `js/foodphoto.js` `consensus`, `js/food.js` |
| Food: the photo cache key left out plate size and usual foods. | Key = version + account + image hash + note + plate size + usual foods. | `js/foodphoto.js` `recognise` |
| Watch: a late rest-timer message restarted the timer on a finished workout. | Ignored once finished (phone and watch). Late sets still count. | `js/workoutsync.js`, `native/watchos/ShredWatch/WorkoutModel.swift` |
| Watch: two records of one set (20 kg, 40 kg): the second was silently dropped. | Later stamp wins per field; the losing value is kept in `conflicts`. An identical repeat is not a conflict. | same |
| Skin: the "since your first check" lines joined photos taken in different light. | Lines only join checks in light similar to the latest; others stay as dated photos. | `js/skincheck.js` `sinceStart` |
| Walking: with the far leg below 0.6 visibility, "step length symmetry < 10%" was still ticked. | One leg seen: step length is "not assessed", no row carries a symmetry figure; the screen no longer shows it as a warning or a tick. | `js/gait.js`, `js/app.js` |
| Plans: an uncertain number could drive a calorie change. | Unconfirmed, uncertain photo portions ≥ 20% [J] of the last 14 days' kcal → no burn estimate, with a plain reason. Confirming the amount (question, − / +, or the editor) clears it. | `js/energy.js`, `js/food.js` |

All of section 4 is tested in `tests/qk-1215-p0.test.mjs`.

## 5. Small fixes

- Meal titles: "Chai and nuts" without nuts becomes "Chai and dates"; "Fruit and nuts" becomes "Fruit snack". `js/dietplan.js`
- Offline cache bumped to `shred-qk-v257`.

## 6. Tests changed (each with a dated comment)

- `tests/signup-short.cjs`, `signup-branches.cjs`, `sport-levels.cjs`, `bloodsplan-ui.cjs`, `rehab-flow-ui.cjs`: a fixed 2 pm
  clock. Before noon the app correctly asks "Did you train yesterday?" first (one question a day), so these failed every
  morning. Not an app change.
- `tests/rehab-flow-ui.cjs`: a repeat visit now asks one quick safety question first (deliberate since 13 Dec); the test
  expected the old behaviour.
- `tools/domaintrain/training.mjs`, `tests/food-5of5.test.mjs`, `tests/personal.test.mjs`: follow the deliberate changes above.

## 7. Known and not fixed here

- `tests/ease-ui.cjs`: the sign-up plan screen is 98 words against a 40-word limit. It has been since the nine-stage
  sign-up (13 Dec) added the plan summary and the 7-day week. Two briefs disagree; it needs QK's decision.
- `tests/e2e.cjs` camera steps and some timing checks (`domaintrain-perf`, `camera-live`) fail under machine load and pass
  on their own.
- Not done, because it needs real data or devices: the weighed-meal study, skin camera-noise calibration, the 25 iPhone and
  Watch tests, and movement checks against lab equipment.
