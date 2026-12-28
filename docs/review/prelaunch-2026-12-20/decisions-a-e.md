# QK's decisions A–E: what changed, 20 Dec 2026

Branch `claude/pl-decide1`, from `18426465` (the pre-launch integration branch at the merge of `claude/followup-1219`).
Scope: QK's product decisions A–E, the 107 new failures from the 100,000-scenario journey study, and the "incorrectly
muted recurring question" mismatch. Synthetic data only. Nothing was pushed or deployed. No phone was used.

## Summary

| | Before (journey study, build 8fa7c5b7, 100,000, exp-1) | After (this branch, 5,000 slice) |
|---|---|---|
| Rule failures inside A–E | sleep 1,073 · meals 794 / 462 / 400 · form 87 · ask (instrument) 132 | **0 under the approved v2 rules**; under the original rules, the meal rules and 2 form cases still fail *because the decisions changed what is correct* |
| Failures outside A–E | supplements 452 + 345 | unchanged (28 + 22 in the slice): not in A–E, left for the supplements owner |
| The 107 "new" failures | unexplained | all 107 classified: 87 decision E, 20 decision C (replayed one by one, table below) |
| The 132 "muted question" failures | open | **instrument error**, proven by replay; the probe is fixed |

## 1. The journey study: two expectation sets

The original expectations (`tools/journey100k/expectations.mjs`, `journey100k-exp-1`) are **not edited**. QK's decisions
are a new, versioned set beside them, `tools/journey100k/expectations-v2.mjs` (`journey100k-exp-2-approved-20261220`),
with a dated note on why each rule changed. It imports nothing from `js/` (checked by a test). Any run can be reported
against either: `node tools/journey100k/run.mjs pair --exp v2 ...` (default stays exp-1). Rules v2 changes or adds:

| Rule | Decision | Change |
|---|---|---|
| `meal.dairy`, `meal.fibre.sameAsClean`, `meal.activation.agrees` | C | a real entry with a positive portion and no calories counts for patterns and activation |
| `meal.noKcal.notInvented` (new) | C | the day's calories stay a known part plus "unknown", never NaN and never an invented figure |
| `form.assessedOnly`, `form.finishAgrees` | E | no % below half the reps judged (provisional [J]) |
| `form.assessedCount`, `form.visibilityNoHold` (new) | E | the assessed count is shown on Progress and Finish; poor visibility never holds the weight back |
| `sleep.both.correctionWins` (new) | D | an explicit correction of a device night wins |
| `finish.open.notReactivated`, `finish.resume.reactivated` (new) | A | opening the app after a finish is not reactivation; a real workout is |

Decision B has no family in the generator, so it is covered by unit tests only (below).

### 5,000-scenario pair (seed 20261219; base = baseline-22d27c26, cand = this branch a5357b56)

| Expectations | Base failing scenarios | This branch failing scenarios | Rule fixes | New rule failures |
|---|---|---|---|---|
| exp-1 (original) | 2,543 | 94 | 3,322 | 2 (`form.assessedOnly`: decision E, expected) |
| v2 (approved) | 2,598 | **50** | 3,815 | **0** |

What still fails on this branch:
- exp-1: `meal.activation.agrees` 42, `meal.fibre.sameAsClean` 27, `meal.dairy` 21 (all decision C: the app now does
  what QK decided, which the original rules called wrong), `form.assessedOnly` 2 (decision E), `supp.noAge.noDose` 28,
  `supp.unconfirmed.noDose` 22.
- v2: only the two supplement rules (50 scenarios). They are outside A–E and were not touched.
- `sleep.both.recorded` (1,073 in the 100,000 run) now passes under both sets: the app prefers the recorded night.

Checksums: exp-1 cand `898dca46…`, v2 cand `a5630913…`. Results: `~/shredbyqk-journey100k/decide1-{v1,v2}-*`.
The full 100,000 run is for the integrator.

## 2. The 107 new failures, each classified

Replayed one by one (`classify.mjs` in the session scratchpad) on the same build that produced them (8fa7c5b7) and on
this branch, under both rule sets:

| Rule | Count | exp-1 | v2 | Why | Class |
|---|---|---|---|---|---|
| `form.assessedOnly` | 87 | fail | pass | every one had fewer than half the camera-counted reps judged (checked per scenario), and the app showed no % | decision E: expected; the original rule wanted a % |
| `meal.dairy` | 20 | fail | pass | every one is milk with a no-calorie entry with a positive portion; the app counted its grams | decision C: expected |

None is an app regression. The ids are in `docs/review/journey-2026-12-19/simulation/final-new-failure-ids.json`.

## 3. "Incorrectly muted recurring question": the instrument was wrong

- The probe set `S.prefs.mutedTopics = ['recurring']`.
- The app's optional-question ledger names that follow-up `barrier-recurring` (`js/barrier.js` `ASK_TOPIC.recurring`).
  Nothing in the app reads or writes a topic called `recurring`; the only writers of `mutedTopics` are `js/hear.js`
  (`weight`) and the feedback prompt (`feedback`). The member's way to stop it is "Don't ask again" (`barrier.off`).
- So the suite muted a key no code reads, then counted the app asking as a failure.
- Fix: the probe now mutes the app's own key as well (read from the build, so older builds are unchanged).
- Evidence: all **132** recorded failures (100,000 run, build 8fa7c5b7) replayed with the fixed probe on the **same
  build**: 132 of 132 pass. On the older baseline build 9 of 5,000 still fail with the fixed probe: that build really
  did ask, and it was fixed in the follow-up brief.

## 4. What changed in the app

### A. Finishing, reactivation, new goals (`js/usage.js`, `js/dash.js`, `js/cohort.js`)
- Two new reporting states, kept apart from the others: **reactivated** (finished, then a meaningful action on a later
  day: a completed workout, meal, class, move, calm or rehab session) and **new-goal** (a goal set after a finish, for
  14 days [J], then ordinary states). Maintenance and graduation are unchanged.
- Opening the app, a visit counter or a sync never makes someone reactivated. Activity on the finish day itself does not.
- Reactivated lapses back to **graduated** after 14 quiet days [J], never to "inactive", so a returning graduate is
  never reported as having dropped out. Neither state is churn; labels: "Active again after finishing", "Started a new
  goal".
- The coach card gets the phone's meaningful-day count after a finish (a count only); opens and syncs alone keep the
  client "graduated".
- The cohort report counts reactivated and new-goal separately.

### B. Honest partial food days (`js/leaderboard.js`)
- A day marked "I didn't log everything" no longer earns leaderboard food credit (it was ignored there: the open item
  in the follow-up nutrition report). It still counts as a meaningful day, and it stays "Partly logged", never a full
  day and never 0 kcal (`js/fooddays.js`, unchanged). Day keys: the mark is stored by the phone's day, the board by the
  competition day; near midnight across zones a marked day stays out (the safe side).

### C. Entries with no calorie data (`js/nutrition.js`, `js/evidence.js`)
- `dayTotals` summed `undefined`, so one entry without calories turned the whole day's total into **NaN**. It now adds
  only known figures and reports `unknown` (count) and `kcalComplete`. Explicit 0 is a real 0.
- New `foodEntryKind`: counted, calorie-free (explicit 0), no-calorie-data, pending, deleted, duplicate, invalid.
- Activation and food patterns already counted such entries (`foodWhy`); calorie and protein counting stays strict
  (`recordWhy('meal')`). Nothing invents calories, macros or micronutrients.

### D. One sleep resolver (`js/daily-inputs.js`)
- `resolveSleepDay` is the rule: the recorded night is preferred; an **explicit correction** wins; the two are never
  added; each day keeps its source, time, the device figure, the typed figure and every correction.
- What counts as a correction: the morning card prefills the device's hours ("Change it if it's wrong"). Saving a
  figure at least 0.25 h different from the device's stores `sleepFix: { from, at }` (earlier ones kept in
  `sleepFixes`). A figure typed without that mark is a routine report: it fills nights with no recording and is kept as
  history where a recording exists.
- Before: Home, Recovery (brain signals) and Training readiness let any typed figure win; Mind and the monthly report
  chose one input by count; Recovery score, weekly report, coach signals, Mind patterns and Longevity regularity read
  typed hours only. So one night could read 5 h on one screen and 7 h on another (the 1,073 study failures).
- Now routed through the resolver: Home sleep tile and Brain score (`sleepWindow`), Recovery signals
  (`js/brain-signals.js`), Training readiness (`js/load.js withBandSleep`), recovery score (`js/scores.js`), weekly
  report (`js/report.js`), coach signals (`js/signals.js`), Mind patterns (`js/mood.js`), Longevity sleep regularity
  (`js/longevity-ui.js`), personal model (`js/personal-model-app.js`), Mind recent changes and monthly report (via
  `sleepByWakeDay`). Fitness Age reads no sleep.

### E. Exercise form (`js/formscore.js`, `js/app.js`, `js/done-ui.js`)
- The half-the-reps rule is kept and now labelled in code: `FORM_COVERAGE.provisional = true`, basis "[J] provisional,
  pending real-world validation".
- Gap closed: the per-set summary showed a % whenever any rep was judged (Progress and Finish already hid it). It now
  hides it below half, shows "4 of 10 assessed" in the ring, and says: "Form % hidden: the camera could not see enough
  of the reps. That is about the view, not your technique, and it does not hold back your next weights."
- Progress label: "form score · 8 of 10 reps assessed", or "3 of 10 reps assessed: too few to score".
- Finish: when the % is hidden, a "–" with "form · N of M reps assessed" instead of silently showing exercises.
- Progression was already correct (unjudged reps make the clean share unknown, which never holds the weight back);
  now covered by tests, with a control showing well-seen poor form still holds.

## 5. Tests

- New `tests/decisions-a-e-1220.test.mjs`: 39 checks (A 12, B 4, C 6, D 9, E 8), Asia/Dubai and Asia/Karachi: all pass.
- `tests/journey100k-expectations.test.mjs`: added a check that v2 imports nothing from `js/`, leaves exp-1's version
  and every unchanged family identical: 21 pass.
- Changed with dated comments (20 Dec 2026), because QK's decision changed the expected behaviour (no assertion
  relaxed; each old case is still asserted, the new case added beside it):
  - `tests/journey-longevity.test.mjs`: "a typed day replaces its recorded night" became "a routine typed figure does
    not replace it" plus "an explicit correction does"; the wake-day reading keeps the typed figure as history.
  - `tests/health.test.mjs`: "a typed number wins over the band" became the routine/correction pair.
  - `tests/goal-retention-1218.test.mjs`: "all eleven states reachable" became thirteen.
  - `tests/sleep-split.test.mjs`: "what the person types wins over the watch" became the routine/correction pair.
  - `tests/study100k-followup.test.mjs` + `tools/study100k/followup.mjs` GRAD: the old study's "open product question"
    (a graduate who trains again) was answered by decision A; builds with the `reactivated` state are judged by the
    new truth, older builds by the original one (the old defect check still runs on them).
- Bug found by the suite and fixed: Mind patterns and the weekly report called the resolver with the real clock instead
  of the caller's, so a report for another date dropped its sleep (`js/mood.js`, `js/report.js`).
- Whole unit suite (500 commands, each run even after a failure), Asia/Dubai: 496 passed; Asia/Karachi: 494 passed.
  The failures: `sleep-split` and `study100k-followup` (old rules, updated above, now pass in both zones);
  `domaintrain-perf` "monthly report under 100 ms at ×4" (machine load: 15 runs on a load average of 20+ gave
  base 18426465 23.0–36.9 ms and this branch 23.7–53.0 ms, medians 26.8 vs 28.3, both over the 25 ms line under load);
  `journey-trust` 2 checks (also fail on the starting commit 18426465: "Today"/"Yesterday" labels against the real
  clock; not this area); Karachi only: `study100k-evaluator` and `study100k-ledger` refuse to run outside Asia/Dubai
  by design.
- Browser: `tests/journey-longevity-ui.cjs` 12 passed, 0 failed (Home sleep tile, its source, coverage and the
  "replaces the device night" fix line). No other `.cjs` test asserts the changed text (checked by grep).

## 6. What needs a device, a clinician or QK

- **QK**: the 14-day windows for "reactivated" lapsing and "new-goal" lasting are [J]; the 0.25 h difference that makes
  a morning-card figure a correction is [J].
- **Real-world validation**: the half-the-reps form threshold (compare camera judgements with a coach's on recorded
  sets); whether clients understand the correction behaviour of the morning card.
- **Device**: the morning-card correction flow and the set-summary ring text on an iPhone.
- **Not done here**: supplement rules (`supp.noAge.noDose`, `supp.unconfirmed.noDose`) are outside A–E; the full
  100,000 run (integrator).
