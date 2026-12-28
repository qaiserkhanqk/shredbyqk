# Codex regression brief: what was found and fixed

> Later the same day three items were added: the release gate, start-up timing and the cohort report's readers. See [FOLLOW-UP.md](FOLLOW-UP.md). Where this page says start-up was not measured or the deploy job is a gap, the follow-up replaces it.

23 December 2026. For QK. Plain record of one working session on the brief saved at `docs/briefs/QK-Codex-Regression-Brief-2026-12-23.txt`.

Nothing here was pushed, deployed, installed on a phone or released. No cache number was changed. All test data is made up. No notification was sent to anyone.

## Is the brief useful for the app?

Yes. It is the most useful audit so far.

Every phase that named a defect (1 to 8, 10 and 11) was real on the current build. Each was reproduced with a failing test before any code changed. None was "already fixed". None was "could not reproduce".

Several of them would have reached clients:

- The weekly twin told a person to train on a day the app had put on hold.
- A client could clear their own urgent rehab warning, though no clinician has signed that rule.
- An old "shorter workout" offer could still be accepted after the coach locked the plan or the session changed.
- A workout with one real set and one invalid row was saved as done, with the reward.
- "Notifications: Off" still showed training and rehab alerts.
- A report on 20 people showed that exactly one of them came back.

Where the brief asks for new work rather than a fix (a new experiment, new simulator families, phone measurements), most of that is not done. It is listed under "Not done" below.

## 1. Starting and ending revisions

- Branch: `claude/codex-regression-1eec1b`, cut from `claude/five-star`.
- Start: `71a58a5db565c748b7551a82bf6bd6e7cbab5336` (cache v327).
- End: see the last line of `git log` on the branch. The commits, in order:

| Commit | What |
|---|---|
| `4eed85cf` | Phases 1 to 3 |
| `929a0a8c` | Phases 4 and 5 |
| `c43d1511` | Phase 6 |
| `1e7f4c26` | Phase 7 |
| `ca2f70b0` | Phases 8 and 11 |
| `34cb9f51` | Phase 10 |
| `e6ebb622` | Phase 6 follow-up: one test hook still used an old name (found by a browser test) |
| (last) | This report and the test evidence |

## 2. Status of each phase

"Reproduced" means a test that calls the app's real function failed on the starting build. The before and after output of every such test is saved in `evidence/`, for Dubai time and Karachi time.

| Phase | Status on the starting build | Test before | Test after (both zones) |
|---|---|---|---|
| 1. Weekly twin against the activity decision | Reproduced | 5 pass, 18 fail | 23 of 23 |
| 2. Unsigned self-clearance of a rehab warning | Reproduced | stopped part way, two cases failed | 30 of 30 |
| 3. Stale "shorter workout" offers | Reproduced | 20 pass, 17 fail | 37 of 37 |
| 4. Twin history counts | Reproduced | 14 pass, 15 fail | 29 of 29 |
| 5. Workout finish and reward | Reproduced | 11 pass, 18 fail | 29 of 29 |
| 6. Cohort privacy; notification Off | Reproduced | 12 pass, 32 fail | 44 of 44 |
| 7. Sync identity, pre-start actions, route, maintenance | Reproduced | 22 pass, 12 fail | 34 of 34 |
| 8. Awards on unrounded scores | Reproduced | 14 pass, 10 fail | 24 of 24 |
| 9. Client experience and acquisition | Checked, nothing fixed (see below) | | |
| 10. Performance Lab missing model | Reproduced | 1 pass, 12 fail | 13 of 13 |
| 11. Three time-zone test fixtures | Reproduced (failed in Karachi) | fail in Karachi | pass in both |
| 12. The two 100,000 runs | Run (see sections 8 and 9) | | |

### What each fix does, in one line

- **Phase 1, twin.** The weekly twin now asks the same activity decision as the rest of the app. On a held day it gives no session line and no walk line, and shows the hold's own words.
- **Phase 2, rehab warning.** The self-clear rule is still unsigned. A client's re-answer no longer clears a warning and the re-answer button is not shown to a client. It still works in the owner's preview, so you and the physio can review it. This was the cautious choice; see "Decisions made for you".
- **Phase 3, stale offers.** An offer is refused when the coach has locked the plan, the session has gone, been replaced or become unplanned, or a newer offer replaced it. Accepting can no longer bring back an old offer.
- **Phase 4, twin history.** The twin uses the shared evidence rule. Demo, preview, aborted, invalid, deleted and future rows are left out, a duplicate counts once, and each session is marked completed, partial or unknown.
- **Phase 5, workout finish.** Only genuine working sets count toward "all sets done". Lowering the plan after logging now rechecks the workout.
- **Phase 6, privacy.** A count of 1 to 9 people (with the default floor of 10), or that many left over, is withheld with its rate. So are a median from too few people, weekly rates that could be subtracted, and figures in a filtered report that would give a small group away.
- **Phase 6, notifications.** "Off" is now obeyed where alerts are shown as well as where they are scheduled, for training and rehab. An 18:00 training alert ends at 20:00 and never shows in quiet hours (23:00 to 08:00). A day on an approved hold is no longer counted as a missed session.
- **Phase 7, analytics.** "Sync missing or late" now works (it read a field the app never writes). A meal logged before sign-up is not an activation. The route a person arrived by is kept when they change department. Maintenance weeks use the workout's intended day.
- **Phase 8, awards.** 70.2 now beats 70.0. A week sent twice counts once, and a corrected score replaces the old one. A true tie is still yours to settle. Nothing is awarded without you.
- **Phase 10, Performance Lab.** If the 3D skeleton file cannot be loaded, the coach now gets the same angles as a table. Angles the report withholds stay withheld.
- **Phase 11, time zones.** Three test files used a fixed Dubai offset and failed in Karachi with the app unchanged. They now use local wall-clock times, with added cross-midnight and travel checks.

## 3. Files changed and why

App code (17 files):

| File | Why |
|---|---|
| `js/twin/lab-core.js`, `js/twin/lab.js`, `js/twin/twin-ui.js` | Phase 1: the twin takes the activity decision |
| `js/twin/records.js` | Phase 4: shared evidence rule, duplicates, outcome |
| `js/rehab-flow.js` | Phase 2: one question, "may this person self-clear?" |
| `js/decision.js`, `js/decision-ui.js` | Phase 3: stale offers refused (small, dated edits) |
| `js/evidence.js`, `js/workout-evidence.js` | Phases 4 and 5: shared set key, working-set count, finish signature |
| `js/cohort.js` | Phase 6: small-cell protection on every measure |
| `js/reminders.js`, `js/rehab-remind.js` | Phase 6: Off, end time, quiet hours, held days |
| `js/usage.js` | Phase 7 |
| `js/leaderboard.js`, `js/awards.js`, `js/coach-extra.js` | Phase 8 |
| `js/replay-pose.js`, `js/coach-perflab.js` | Phase 10 |
| `js/app.js` | Wiring only: the screens call the functions above |

No new `js/` file was added, so the offline file list in `sw.js` did not need changing.

Tests: nine new files (`tests/codex-p1…p8`, `p10`), all added to the unit suite. One new tool: `tools/decision-matrix/run.mjs`.

Older tests changed on purpose, each with a dated note in the file:

- `tests/decisions-fgjkl.test.mjs`, `tests/journey-trust.test.mjs`, `tests/rehab-sleep-b15.test.mjs`, `tests/journey-trust-ui.cjs`: they expected a client to be able to self-clear. They now check the stricter rule, and the review route separately.
- `tests/cohort.test.mjs`: seven checks read small counts that are now withheld. The same arithmetic is checked with protection switched off on purpose, and new checks confirm the protected report withholds them.
- `tests/rehab-adherence.test.mjs`, `tests/rehab-trend.test.mjs`, `tests/perflab-history.test.mjs`: the time-zone fixtures.

No assertion was removed or loosened, no timeout was raised and no medical threshold was changed.

## 4. Test results in Dubai and Karachi

The unit suite has 645 files. Each was run on its own, in Dubai time and in Karachi time, so one failure could not hide the rest. The syntax check (file 645) reads no clock and was run once: all 713 files parse.

| | Dubai | Karachi |
|---|---|---|
| Files run | 644 | 644 |
| Passed | 641 | 639 |
| Failed | 3 | 5 |

Every test written or changed in this session passes in both zones. None of the failures is in a file this work touched. They are listed in section 5.

The nine new test files:

| File | Checks | Dubai | Karachi |
|---|---|---|---|
| `codex-p1-twin-gate` | 23 | pass | pass |
| `codex-p2-rehab-clear` | 30 | pass | pass |
| `codex-p3-stale-offer` | 37 | pass | pass |
| `codex-p4-twin-history` | 29 | pass | pass |
| `codex-p5-workout-finish` | 29 | pass | pass |
| `codex-p6-privacy-notify` | 44 | pass | pass |
| `codex-p7-analytics` | 34 | pass | pass |
| `codex-p8-awards` | 24 | pass | pass |
| `codex-p10-replay-fallback` | 13 | pass | pass |

That is 263 new checks.

## 5. Failed, skipped and blocked

**Failed in the unit suite, not caused by this work**

| File | Zone | Why |
|---|---|---|
| `meal-phrases` (blind set) | both | "mutton karahi half kg" is read as no amount. 39 of 40. The same on the starting commit. The food text reader (`js/foodtext.js`) belongs to another session and was left alone, as instructed. |
| `domaintrain-nutrition` | both | The same fault: weights such as "200g rice" are read as no amount, 94.9% against a 95% bar. `js/foodtext.js` is unchanged by this work. |
| `domaintrain-perf` | both | A speed test. It missed its limit while the Mac was under very heavy load from other sessions. Run alone afterwards it passed 11 of 11 in both zones. No limit was raised. |
| `study100k-evaluator`, `study100k-ledger` | Karachi | They refuse to run outside Dubai time by design ("Run with TZ=Asia/Dubai"). |

The food weight fault is real and worth fixing by the session that owns that file. It is a follow-up, not part of this brief.

**Failed in the browser, not caused by this work**

- `studio-home-ui`: 40 of 43. Three checks fail (the supplements line, a quick double tap on "Log set" counting twice, and the follow-up after the first set). They fail the same way on the starting commit and again when the Mac was quiet. These need their own look.
- `qk-session-replay.test.mjs` (not in the unit suite): 4 of 9 fail, the same on the starting commit.

**Failed once, then passed**

- `rehab-reminders-ui` failed on its first run. That was my mistake: one test hook in `js/app.js` still used a name I had removed in Phase 6. Fixed in `e6ebb622`; it now passes.
- `journey-trust-ui`: 19 of 20 on the first run (one Longevity heading check), then 20 of 20 twice. The Mac's load was above 40 at the time and the check uses a fixed wait.
- `perflab-replay-ui`: timed out twice under load, on my branch and on the starting commit alike. Passed 11 of 11 once the load dropped.

**Skipped**

- The accessibility scan inside the browser tests: the scanning library (axe-core) is not installed on this computer.
- About 85 other browser test files were not run. Only the ones that touch this work were.
- Startup timing under the slow-4G protocol (`tools/studio-perf.cjs`): tried once at the end, when the Mac was quieter. The tool stopped in its own sign-up walk (it could not tap "Skip for now" on the body step) before it took any timing. So there is no number. The five-second target is neither confirmed nor broken by this work, and the tool needs a look.
- The older master gap checks (`master12-*`) are outside the unit suite by design. Rerun at the end: twin 28 pass and 4 gaps, restricted activity 42 pass and 3 gaps, the same gaps as at the start. This work closed none of them and opened none.

**Blocked**

- Anything on a phone, by instruction.
- `tests/e2e/run.sh`, named in the instructions, does not exist in this checkout, so the database-backed tests it sets up were not run.

## 6. Browser testing of the default interface

Real browser (headless Chromium), default Studio interface, one file at a time. Generated screenshots were put back afterwards.

| File | What it covers | Result |
|---|---|---|
| `twin-lab-ui` | Weekly twin (Phase 1) | 27 of 27 |
| `twin-ui` | Twin history (Phase 4) | 32 of 32 |
| `decision-time` | "I only have 20 minutes" (Phase 3) | all pass |
| `journey-trust-ui` | Rehab warning hold (Phase 2) | 20 of 20 (see section 5) |
| `rehab-reminders-ui` | Rehab reminders (Phase 6) | all pass after the fix in `e6ebb622` |
| `coach-awards-ui` | Month-end awards (Phase 8) | all pass (11) |
| `perflab-replay-ui` | Coach 3D replay (Phase 10, model present) | 11 of 11 |
| `simplicity-ui` | Home and sign-up, default look | 90 of 90 |
| `home-first-screen` | First screen | all pass |
| `studio-home-ui` | Studio Home, Food, Training | 40 of 43, same as the starting commit |

Not seen in a browser: the new table shown when the 3D model is missing, the cohort report (no screen shows it), and "Notifications: Off" (no screen sets it).

## 7. Physical-device measurements

None. This session was told not to build for or install on a phone. Nothing in this report is a phone result.

## 8. Decision regression matrix (100,000 checks)

Tool: `tools/decision-matrix/run.mjs`. It calls the app's real decision functions. 50,000 cases in Karachi time and 50,000 in Dubai time, ten groups of 5,000, seed 20261223. Output is in `decision-matrix/` and the four `decision-matrix-*.txt` files.

| Group | Before: old offer accepted | After: old offer accepted |
|---|---|---|
| 1. Valid normal acceptance | 5,000 accepted (correct) | 5,000 accepted (correct) |
| 2. Coach lock after preview | 5,000 (wrong) | 0 |
| 3. Session disappears | 5,000 (wrong) | 0 |
| 4. Session replaced | 5,000 (wrong) | 0 |
| 5. Session becomes unplanned | 5,000 (wrong) | 0 |
| 6. Session starts | 0 | 0 |
| 7. Safety hold appears | 0 | 0 |
| 8. Plan revision changes | 0 | 0 |
| 9. Preview superseded | 5,000 (wrong) | 0 |
| 10. Account changes | 0 | 0 |

The same in both time zones. After the fix: 0 stale offers accepted, 0 unintended writes, 0 prohibited adjustments, and all 5,000 valid acceptances still work. This matches what the brief said it found.

## 9. The 100,000-journey study

The existing tool `tools/journey100k`, unchanged, same seed (20261219), same 100,000 made-up people, rule set v2, 2 workers. Before: the app code at the starting commit. After: the app code at commit `ca2f70b0`.

Output, in new folders (nothing earlier was overwritten): `~/shredbyqk-journey100k/codex1223-base-n100000-s20261219/`, `…/codex1223-cand-n100000-s20261219/` and the comparison, copied here as `journey100k-compare.json`.

| Measure | Checks | Failures before | Failures after |
|---|---|---|---|
| Conflicting decisions | 16,579 | 0 | 0 |
| Repeated questions | 13,125 | 0 | 0 |
| Ignored preferences | 22,546 | 0 | 0 |
| False credit | 25,159 | 0 | 0 |
| Missed restrictions | 20,673 | 0 | 0 |
| Duplicate records | 5,157 | 0 | 0 |
| Stale recommendations | 1,140 | 0 | 0 |
| Incorrect reports | 50,723 | 0 | 0 |
| Failures to recover | 6,085 | 0 | 0 |
| Unnecessary user work | 2,849 | 0 | 0 |

Every one of the 100,000 verdicts is the same before and after. Errors: 0 and 0.

**What this shows.** The fixes did not break any of the 114 rules this tool checks.

**What it does not show.** It does not show the fixes work. The tool scored the starting build at zero failures too, and the starting build had every fault in section 2. So the tool does not reach these paths. The proof that the fixes work is the failing-then-passing tests and the decision matrix.

**Limits.** These are made-up people. This is not client retention, not clinical evidence and not a sales forecast. The tool does not simulate outcomes at 30, 90 or 365 days, onboarding, goals, graduation or cancellation, so none of the outcome figures the brief lists can be reported. The brief asks for the decision engine and new workflows to be added to this simulator. That was not done.

## 10. Coverage by department, and what is still limited

Changed and tested in this session: training (finish and reward, stale offers, reminders), rehabilitation (warning clearance, reminders), the weekly twin, competition and awards, the coach's Performance Lab replay, cohort reporting, account and sync reporting.

Covered only by the existing unit suite, with no change: nutrition, supplements, mental health, brain, menstrual health, sleep, recovery, longevity, biomarkers, genetics, organs, gut, skin, scalp, hair, hearing, eyesight, family health.

Not covered by anything run here: anything on a real phone, real notification delivery, the coach server, real accounts.

Known limits left in place:

- The app does not yet write "preview", "aborted" or "invalid" marks on strength sets. The rules now read them correctly, but nothing sets them, so they protect only imported or synced rows today.
- The "welcome back" line in the twin still filters demo rows only.
- Privacy protection covers the pairs of measures that sit inside each other. Two unrelated published figures are not cross-checked against each other.
- With the default floor of 10, a pilot of 20 to 30 people will see most rates as "withheld". That is the rule working. You can lower the floor (`minCell`) if you accept the risk.
- There is no switch in the app for the notification level today. The value arrives with the profile. "Off" is now obeyed, but a client cannot yet choose it on a screen.
- Signing out keeps the phone's own local reminders, because the records stay on the phone. The server push address is dropped. This was read, not changed.
- Performance Lab: only the missing-model path was fixed. The review of gym mode's exclusion from replay, graphics-context loss and device speed was not done.

## 11. Outstanding approvals

- **Rehab self-clear rule.** Still unsigned. Until a clinician signs it, clients cannot self-clear. No register was filled and no approval was invented.
- **Privacy policy placeholders.** 17 are still unfilled in `privacy.html` and its source. They were not filled. This is a release dependency: the app should not be released to the public until you supply them.
- **The gaps the master checks already list** (in files this work did not change): G02b, G07, G14, G14b; B9 combine, B9 Performance Lab, B9 decision; H04, H04b (privacy placeholders); H06, H07, H09, H10 (the deploy job). The labs, cycle, distress, movement and food checks list their own gaps too; none was touched here.
- **Three judgement numbers added**, each marked [J] in the code: the training alert ends 2 hours after the planned time; quiet hours 23:00 to 08:00 (already in use) now also apply to alerts shown in the app; the privacy floor is applied to numerators as well as groups.

## 12. Decisions made for you (each can be reversed)

| Decision | Why the cautious way | How to reverse |
|---|---|---|
| A client cannot self-clear a rehab warning while the rule is unsigned | A safety rule with no clinician signature should not act on clients | Sign the rule (`SELF_CLEAR` in `js/rehab-flow.js`: `signed: true` and a named `by`) |
| "Off" also stops rehab reminders | The setting says "No notifications" | In `js/rehab-remind.js`, stop passing `off` |
| Small counts are withheld from every retention figure | A rate over a shown group size is a count | Pass a lower `minCell` to the report |
| A training alert ends 2 hours after the planned time | The brief asks for a clear end; the length is a judgement | Change `ALERT_ENDS_MIN` in `js/reminders.js` |

## 13. Rolling back

Nothing was released, so there is nothing to roll back for clients.

- To drop all of this work: do not merge the branch.
- To drop one phase after merging: `git revert <commit>` using the table in section 1. Phases 1 to 3 share a commit, and so do 4 and 5, and 8 and 11.
- The older tests that were changed on purpose go back with the same revert.

## How ready is each part?

| Part | Class |
|---|---|
| Twin and activity decision, stale offers, workout finish, twin history | Suitable for a controlled pilot |
| Notification Off, quiet hours, held days | Suitable for a controlled pilot, once checked on a phone |
| Rehab warning clearance | Awaiting external validation (clinician signature) |
| Cohort privacy protection | Internally testable (no screen shows this report yet) |
| Sync and activation reporting, arrival route, maintenance | Internally testable |
| Awards on unrounded scores | Suitable for a controlled pilot; prizes stay manual |
| Performance Lab table when the model is missing | Internally testable (not seen in a browser in this session unless section 6 says so) |
| The disabled experiment for "I can't do today's session" | Requiring correction: not built |
| Journey simulator covering the new decision paths | Requiring correction: not built |

Passing tests do not make a release ready. A phone check and the approvals above come first.

## Not done

- No experiment was prepared for clients who say they cannot do today's session.
- The journey simulator was not extended.
- No startup timing. See section 5.
- No accessibility scan: the scanning library is not on this computer.
- No dark mode, large text, Urdu, right-to-left or screen-reader pass was made by hand.
- Invitations: checked only. They are already off until you give a public web address (`ENTRY.publicBase` is empty).
- Home's score and daily wins on small screens: covered only by the existing browser tests listed in section 6.

## What this means for clients

- **Satisfaction.** Fewer moments where the app contradicts itself or ignores a setting.
- **Correct records.** A workout is "done" only when it was. The twin counts real sessions once.
- **Acquisition.** Sign-up figures no longer count things done before sign-up, and remember the route people came in by.
- **Retention.** A technical fault can now be told apart from a client going quiet. Graduation is never counted as leaving.

None of these is measured on real clients yet.
