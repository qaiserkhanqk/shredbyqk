# Training evidence · journey brief 19 Dec 2026

Branch `claude/j-train`, from `22d27c26` (sw.js CACHE `shred-qk-v307`, not bumped). Area: checks 06, 07, 08, 09, 23;
the run Done → Undo → Done path; the device-data delete path; the Strength, Running and Steps rows of the feature table.

Every defect below was reproduced with a failing test before the app changed. Synthetic records only.

## Acceptance file (`QK-Client-Journey-Checks.mjs`, unchanged)

| Zone | Before (22d27c26) | After (this branch) |
|---|---|---|
| Asia/Dubai | 28 checks · 3 pass · 25 gaps | 28 checks · 8 pass · 20 gaps |
| Asia/Karachi | 28 checks · 3 pass · 25 gaps | 28 checks · 8 pass · 20 gaps |

Exactly 06, 07, 08, 09 and 23 moved GAP → PASS in both zones. Controls 26–28 still PASS. No other check moved.
The other 20 gaps belong to other areas.

## Findings

| # | Finding | Reproduced? | Before | Fix | After | Test |
|---|---|---|---|---|---|---|
| 06 | Lighter-day outcomes read a day with no log as "not done" | Yes | `Last 4 lighter days: you finished 0 of 4` from four unlogged days | `js/brain-outcomes.js` asks `js/opportunity.js` for each day's status. Done = sets logged, or completed/partial. Not done = only a confirmed miss on a training day. Anything else is unknown, kept out of the tally and named separately (`· 2 not logged`) | No line at all for 4 unknown days; `3 of 4` when a miss is confirmed | `tests/brain-5of5.test.mjs`, `tests/journey-training.test.mjs` |
| 07 | Two Finish paths behaved differently | Yes | Home goal card: plan voided, no summary. Me → goal reached: summary saved, days still planned | One operation, `finishPlan()` in `js/membership.js`, called by `barrier.js goalChoice` and `membership.js afterGoal`. It retires future planned days (`opportunity.setPause` kind `finished`), drops the pending question, saves the private plan summary, records the goal's NEXT choice once, and leaves sessions and membership untouched. `js/activity-gate.js` gains reason `finished`, so reminders, Today and challenges stop | Both paths give the same result; reminders stay quiet the next morning; a newer goal reopens the plan (existing `pauseOn` rule) | `tests/journey-training.test.mjs` (both paths), `tests/activity-gate.test.mjs` 55, `tests/goal-record.test.mjs` 102 |
| 08 | A workout was its date | Yes | Morning and evening workouts = 1 session; Finish showed a 542-minute span | `js/volume.js`: a workout is its durable id (`sameWorkoutAs` → `workoutId` → legacy day). New `workoutsIn`, `uniqueSets` (dedupe by `ex@at`, the `js/setsync.js` key), `activeDays` kept apart from `workouts`, and the intended day for overnight sessions. Totals saved by an older version are recounted once (`TOTALS_VERSION` 2). `js/done-ui.js todaySummary` summarises one workout (the current `wl.identity.workoutId`, else the latest), with earlier workouts as history; `S.workouts` rows keyed by id; "lifted this session" when there are two | 2 sessions on 1 active day; 27 min and 22 min; duplicates once; overnight kept whole | `tests/journey-training.test.mjs`, `tests/volume.test.mjs` |
| 09 | Unassessed reps lowered the Finish score | Yes | Progress 100%, Finish 80% for the same set | `js/formscore.js formCoverage()` is the one rule: judged reps only, demo excluded, coverage shown, no percentage below `FORM_COVERAGE.minShare` 0.5 [J] (Finish also needs 5 judged reps [J]). Used by Progress, Finish (`volume.workoutSummary`) and the weekly report (`js/report.js`) | 100% on both; "8 of 10 reps judged" on Finish; no percentage when fewer than half were judged | `tests/formscore.test.mjs` 13, `tests/journey-training.test.mjs`, `tests/report.test.mjs` |
| 23 | Home weekly total counted demo work | Yes | `valid:false, weekly:1` | `js/store.js activeDays / daysSinceLast` filter through `evidence.js recordWhy` (demo, deleted, warm-up, future, unconfirmed out) | `weekly:0`; real work still counts | `tests/journey-training.test.mjs` |
| R1 | Plan run Done → Undo → Done | Yes | 2 run sessions (Undo removed only the run log); distance always the prescription | `js/run-ui.js runDone/runUndo`: one completion = one event id linking plan revision (plan id + start), plan session key, run log row and session. Undo removes exactly those. Done on a run asks the distance; the plan's distance is one tap (`kmSource` actual / prescribed, prescription kept beside it). Legacy done marks (a timestamp) still undo cleanly | Exactly one confirmed run, 5.4 km typed, linked by one id | `tests/journey-training.test.mjs`, `tests/running-ui.cjs` (real UI) |
| R2 | A GPS run and the plan tick counted twice | Yes | GPS session had no id; ticking the plan added a second run | `js/hybrid-ui.js saveRun` gives the session the run's id; the distance sheet offers "Use the run I recorded"; `runDone({ linkRunId })` links, Undo removes only the link | One run, GPS distance, plan revision kept | `tests/journey-training.test.mjs` |
| H1 | Device-data delete did not honour its scope | Yes | Cleared nightly readings only; the next read 15 minutes later copied them back (Android reads every type); outside workouts, Health weigh-ins and body composition stayed | `js/health-ui.js forgetHealth()`: disconnect (asked/granted cleared, `off`, weight/food links off; only Connect reads again); remove every imported copy (readings, `S.outside`, `src:'health'` weigh-ins, `S.healthBody`, learning window); keep manual records and the saved-to-Health list. Button and two-tap text state the scope; the message says Apple Health / Health Connect keeps its own copy | Matches the scope; the card offers no delete for an empty store | `tests/journey-training.test.mjs` |
| S1 | Strength: a poor camera view held the weight back | Yes | 2 of 8 reps judged (both clean) → "form slipped. Same weight" | `js/progression.js judge()` uses `formCoverage`: unjudged reps are unknown; too few judged = unknown, which never blocks (reason says the camera didn't check every set). Judged faults still hold the weight | +5 kg with the "wasn't checked" note; faults still hold | `tests/journey-training.test.mjs`, `tests/progression.test.mjs`, `tests/qk-1215-progression.test.mjs` |
| S2 | Strength: two same-day sessions of one lift merged in progression | Yes | `sessionsOf` grouped by day | Group by workout id, else day (legacy unchanged) | 2 sessions; legacy 1 | `tests/journey-training.test.mjs` |
| W | Steps row | No defect | Per-minute highest source across devices; goal 0 = not eligible; ill/rest/hold block step challenges; held days not counted as days left; a blank week keeps the walking target | Kept; pinned as controls | — | `tests/journey-training.test.mjs` controls |

## Feature-table rows

- **Strength and classes**: fixed S1, S2, 08, 09. Kept: manual logging, next set from last confirmed load (unchanged code paths, tests pass).
- **Running, GPS, hybrid**: fixed R1, R2 (prescription, manual confirmation and GPS are now separate fields: `kmSource`, `prescribedKm`, `runId`). Not done: reordering a double day (UI decision, see below).
- **Steps, walking and activity**: keep, evidence above.

## Deliberate behaviour changes in existing tests (dated 19 Dec 2026 comments in the files)

- `tests/brain-5of5.test.mjs`: "no log on a planned training day: not done" became unknown; a confirmed miss is still not done.
- `tests/volume.test.mjs`: a fixture saved two squat sets at the same millisecond; with `ex@at` dedupe that is one set, so the second set is a minute later.
- `tests/running-ui.cjs`: Done on a run now opens the distance question; the old assertion (marking done logs it) is kept after one tap.

## Files changed

`js/brain-outcomes.js`, `js/store.js`, `js/membership.js`, `js/barrier.js`, `js/barrier-ui.js`, `js/activity-gate.js`,
`js/formscore.js`, `js/volume.js`, `js/done-ui.js`, `js/report.js`, `js/progression.js`, `js/run-ui.js`,
`js/hybrid-ui.js`, `js/health-ui.js`; tests `tests/journey-training.test.mjs` (new, in `test:unit`),
`tests/brain-5of5.test.mjs`, `tests/volume.test.mjs`, `tests/running-ui.cjs`. No new js file, so no SHELL change.

## Migrations and rollback

None. No Supabase change. Local data: `S.totals` is recounted once from `S.sessions` when `v !== 2`; rolling back the
code recounts again under the old rule (no data is lost, totals are derived). New optional fields
(`workoutId`/`runKey`/`kmSource`/`prescribedKm`/`planId`/`runId` on run sessions, `S.health.off`, object-valued
`S.run.done[key]`) are ignored by older code; an older build reading an object in `run.done` treats it as truthy (done), as before.

## Not done / not verified

- Reorder of a double day (Running row): needs a UI decision on where the order lives; not started.
- `js/sync.js` sends `S.totals.kg` only; the coach's server totals were not re-checked against the new workout count.
- The Health delete was verified in unit tests and the card HTML, not on a phone with Apple Health or Health Connect.
- GPS link was verified in unit tests; the "Use the run I recorded" button was not exercised in a browser (GPS needs a device).
- Thresholds `FORM_COVERAGE.minShare` 0.5, `finishMinReps` 5 and `RECENT_MS` 6 h are [J] judgement, not cited.

## Needs QK / a real phone

- QK: is half the reps judged the right bar before a form percentage is shown? [J]
- QK: should Finish ("a plan I can keep") also mute step challenges? It does now (same gate as a pause).
- Real iPhone/Android: Health disconnect then Connect again; GPS run then plan tick.
