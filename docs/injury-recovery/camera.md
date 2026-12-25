# Injury & Recovery: camera helper report (25 Dec 2026)

Branch `claude/ir-camera`, cut from `claude/five-star` at `a5c873cb` (cache `shred-qk-v333`, unchanged).
Scope: brief 04 A, 05 (to "WIDER CLINIC"), section G, the phone paragraph of F, and QA-013, 015, 020, 021, 024, 029 to 031, 047.

Four kinds of statement are kept apart in this report:

- **Built**: code that is in the branch.
- **Synthetic test result**: a test passed on made-up data.
- **Real-device testing**: none was done. No camera, no phone, no pose model ran.
- **Clinical validation**: none exists. Nothing here says how well the camera measures.

## 1. Trace of the journey as it was (before any change)

1. **Entry.** Training → Rehab. `data-screen` (movement check) or a condition from the list calls `startCond`.
2. **`openSafety`.** Warning-sign questions. An emergency or urgent answer stops the flow (`showStop`). The safety helper owns this.
3. **`openAssessment`.** Pain form. It held the optional scan fold (`IMG.foldHtml`, a 13-row tick list, a typed text box). "Next" either builds `S.rehab.intake` (movement check) or goes to `showPlan`.
4. **`openScreenRunner`.** One step of `screenQueue(area)`. Buttons: camera, phone-on-limb, file, "too painful", "can't get into position". It set `TEST.rom` and started the live view.
5. **`finishTest` → `finishRom`.** `assessQuality` gives `q` (`ok`, `score`, `confidence`). `runRomTest` gives `r` (`ok`, `value`, `side`, `L`, `R`, `quality.level`). The old rule was `bad = q.score < 40 || !r.ok`.
6. **`storeRom`.** Writes the record to the intake or to `p.tests`, notes range changes ("Back in your plan: …").
7. **`finishScreen` → `showPlan`.** Findings, then the plan. Always phase 1. `#startPlan` creates `S.rehab.active` with `phase: 0`.
8. **`renderRehabDashboard`.** Rows = `phaseExercises` → scan filter → `adaptExercises` (range). `#nextPhase` when the gates pass.
9. **`startRomTest` / `openSensorRunner` / `romDoneSheet`.** Retests from the programme. The side was asked only sometimes.
10. **Exercise start.** `openSetup(k)` and `startGuided()` read `LIB[k]` by exercise id alone.

Modules read: `js/rom.js` (tests, `runRomTest`, side check on side-on views), `js/measure.js` and `js/measure-quality.js` (recording quality, good/fair/poor), `js/angles.js`, `js/limb.js` (phone on limb), `js/assess.js` (working error band per test), `js/rehab.js` (conditions, `screenQueue`, `screenFindings`, `screenAdjust`), `js/rehab-range.js` (`rangeProfile`, `adaptExercises`), `js/rehab-guard.js`.

## 2. Findings, before and after

| # | Before (reproduced) | After |
|---|---|---|
| 1 | `finishRom` took a number when the recording's own check had failed. Replay: about 90° stored with `q.ok` false, score 50, grade poor. | One capture check: `cameraCaptureOK` in `js/rehab.js`, backed by `captureQuality` in `js/ir-rom-adapter.js`. Anything short of a good recording is "record it again". It is not stored. It is never pain, "unable" or a low reading. |
| 2 | A one-sided retest could be saved without a stated side. | Every one-sided test asks the side. The seen side must match. Paired tests need both sides from one take. A true zero is kept. |
| 3 | Pain and "can't" were the only skips. A camera problem had to be logged as one of them. | New "No camera or no space: skip this one" (`reason: 'tech'`). It keeps the start gentle. It never advises a physio by itself. It shows as "not measured". |
| 4 | 89° then a fair 90° brought the loaded squat back (range label limited → partial). | `js/ir-range-hold.js`: fair or poor camera readings are ignored. A reading eases the plan only when it clears the line by more than the working error band. A more cautious reading counts at once. Stored values are never rewritten. Replay now shows no change. |
| 5 | The list said "Wall Sit 5×30 s at a pain-free depth". The timer ran 45 seconds and said "thighs parallel". | `js/ir-prescription.js`: one resolved list. The set-up line, timer and spoken cue read the same prescription (30 seconds, the plan's own words). |
| 6 | No link between a recording and the programme it would be written to. | `js/ir-capture-request.js`: a frozen request per take. Checked at launch, after the reading, before save, and on return from the background. A cancelled, timed-out, overtaken, backgrounded or replayed take writes nothing. So does a take whose member, programme, phase, pause, warning or limits changed. Frames are dropped after the reading. |
| 7 | Plan screen mixed "what the camera measured" with the start. | "How you're moving today" ("Knee bend (left): about 80° today", "not measured") and "Where your plan starts" (phase 1). Details behind "Why this plan?". |
| 8 | Scan fold copy refused scan pictures. | "A photo of the written page is enough. You can also add a picture of your MRI or X-ray." |
| 9 | 10 to 600 typed characters were required, even with a file. | No typing. A file, an answer or words: any one is enough. The 600 limit stays. |
| 10 | A 13-row tick list in the client form. | Not shown to the person. Three large actions, one question (Yes / No / I'm not sure), plain chips, Skip for now. The 13 rows stay for the clinician view. |
| 11 | `noRunning` with no time became 6 weeks (`+d.weeks \|\| 6`). | No end date (`until: 'order'`). A stated time is kept as stated. |
| 12 | A scan dated today was refused before noon. | Compared by the phone's calendar day. Tested at 00:00, 00:01, 08:00, 11:59, 12:00 and 23:59 in Dubai and Karachi. |
| 13 | Two switches on by default with an empty sign-off (`SCAN_REVIEW.on`, `scanRules`). | Both off. A saved switch cannot turn unsigned rules on. |
| 14 | Turning the draft rules off would have released what they held. | `migrateScanHolds` carries each report's holds over once, as the person's own limit with no end date. Test: every exercise the draft rule held is still held. |
| 15 | No way to say "my doctor told me not to run" without a file. | `js/rehab-limits.js`: verbal advice alone is recorded. It only narrows: matching exercises, tests, camera checks, the next phase, and (when everything is paused) reminders. "No" and Skip lift nothing. Deleting the file keeps the limit. |
| 16 | File type trusted from its name. | `js/rehab-report-file.js` reads the first bytes. A DICOM file or a zip renamed to .jpg or .pdf is refused with a plain reason. |
| 17 | "Saved" could be read as "sent". | "On this phone only. No one has received this." No queue, no promise of review. |

## 3. Files

New, shipped (all in the `sw.js` list):

- `js/ir-camera-entry.js`, `js/ir-rom-adapter.js`, `js/ir-resolve-today.js`: the kit, ported word for word. `ir-rom-adapter.js` adds `captureQuality` and `attemptKind`.
- `js/ir-capture-request.js`, `js/ir-range-hold.js`, `js/ir-prescription.js`, `js/ir-entry.js`, `js/ir-camera-ui.js` (the small glue `js/app.js` calls).
- `js/rehab-report-policy.js` (kit, word for word), `js/rehab-report-intake.js` (kit component in the app's design system), `js/rehab-limits.js`, `js/rehab-report-file.js`, `js/rehab-report-text.js`.

Changed: `js/app.js` (local edits in `openSetup`, `startGuided`, `openAssessment`, `openScreenRunner`, `showPlan`, `renderRehabDashboard`, `startRomTest`, `finishRom`, `storeRom`, `openSensorRunner`, the demo hook; three small new functions beside them), `js/rehab.js` (`cameraCaptureOK`, the `tech` wording), `js/rehab-range.js` (`rangeLevel` uses the hold), `js/rehab-imaging.js`, `js/rehab-imaging-ui.js`, `js/rehab-scan-rules.js`, `js/rehab-remind.js`, `js/move-ui.js` (one wording line), `js/launch-flags.js`, `sw.js` (list only), `package.json` (appended), `js/ur-cards-dict.js` (one appended block), `docs/launch/flags.md`.

Tests only, never shipped: `tests/fixtures/ir-camera-synthetic.mjs` (the kit's `synthetic.mjs`). A test checks it is not in `sw.js`, `index.html` or any `js/` file.

Not touched: discharge and emergency routing (safety helper), `index.html`, the cache name.

## 4. Tests

Counts are the same in `Asia/Dubai` and `Asia/Karachi` unless stated.

**New tests** (all synthetic data)

| File | What | Dubai | Karachi |
|---|---|---|---|
| `tests/ir-camera-entry.test.mjs` | Kit `entry.test.mjs`, ported. Only import paths changed. | 86 of 86 | 86 of 86 |
| `tests/ir-resolve-today.test.mjs` | Kit `today.test.mjs`, ported. | 15 of 15 | 15 of 15 |
| `tests/rehab-report-policy.test.mjs` | Kit `report-policy.test.mjs`, ported. | 35 of 35 | 35 of 35 |
| `tests/rehab-report-intake.test.mjs` | Kit `report-intake.test.mjs`, ported. Import path and the `ri-` id prefix in the DOM double changed. | 11 of 11 | 11 of 11 |
| `tests/ir-camera-rules.test.mjs` | The app-side rules: capture check, capture request, meaningful change, one prescription, the start, limits, files, midnight dates, the form (camera cancel, permission refusal, verbal advice alone, no consent, double tap, failed save, sign-out during upload, delete while a hold is active, side mismatch, DICOM, zip, size limits), the text reader, what ships. | 200 of 200 | 200 of 200 |
| `tests/ir-camera-ui.cjs` | The real app at 390 px: upload, movement check, no-camera fallback, plan screen, wall-sit timer, limits on the programme, delete keeps the hold. Writes the screenshots. | 44 of 44 | 44 of 44 |

**Kit checks, run from the kit folder against this worktree**

- `node camera/replay.mjs <worktree>`: "Integration replay passed." The 89 → 90 snapshot now reads `[sitToStand, splitSquatSupported, stepDown, singleLegRdl] -> [sitToStand, splitSquatSupported, stepDown, singleLegRdl]` (before: the right-hand list was `[gobletSquat, reverseLunge, stepDown, singleLegRdl]`). Its `cameraCaptureOK` probes hold: 80° left is an estimate, 120° left is an estimate, 90° occluded is a retry, 120° on the other side is a retry.
- `node review-checks.mjs . <worktree>`: `{"pass":7,"gap":2,"review":2}`. All camera probes pass (C1, G1, C2, G2, G3, C3, C4). The two gaps are G4 and G5: discharge. They belong to the safety helper and I did not touch them. R1 and R2 are review notes, unchanged.

**Existing tests that touch what changed**

| File | Dubai | Karachi |
|---|---|---|
| `tests/rehab-imaging.test.mjs` (changed) | 42 of 42 | pass |
| `tests/rehab-scan-rules.test.mjs` (changed) | 60 of 60 | pass |
| `tests/rehab-range.test.mjs` | 42 of 42 | 42 of 42 |
| `tests/rehab-screen`, `rehab-measure`, `rom-quality`, `rehab-gates` | pass | pass |
| `tests/rehab-stop.test.mjs` | 33 of 33 | 33 of 33 |
| `tests/launch-flags.test.mjs` | 28 of 28 | 28 of 28 |
| Guards: `ur-coverage` (55), `lg-privacy` (59), `privacy-payloads` (52), `secrets-scan` (9) | pass | pass |
| `tests/rehab-scan-ui.cjs` (rewritten) | 12 of 12 | not run |
| `tests/rehab-imaging-ui.cjs` (changed) | pass | not run |
| `rehab-journey`, `rehab-limb-ui`, `rehab-now-ui`, `rehab-redflags-ui`, `rehab-region-b15` (20), `rehab-reminders-ui`, `rehab-share-ui` | pass | not run |
| `rehab-flow-ui`, `rehab-outcomes-ui` | pass (second run; the first timed out loading the page under load) | not run |
| `tests/organ-records-ui.cjs` (changed) | pass | not run |
| `tests/e2e.cjs` | **not completed.** Two runs stopped on a 30-second click timeout before the rehab part, in the gym camera and knee-test sections I did not change. I then ran a temporary copy with those sections removed (not committed): sign-up, training and the whole rehab part gave 88 checks, all pass, no JavaScript errors. | not run |
| `tests/rehab-3d-ui.cjs`, `tests/move-app.cjs` | **not verified.** Three runs each timed out at page load or first click. A clean copy of the base commit times out the same way on this machine today. | not run |

**The whole unit folder, once, in Dubai time.** 733 files. The Mac was under heavy load from other chats (load average about 45 to 50), so this run is not clean:

- 700 files passed.
- 9 failed because of a slip of mine: a comment placed mid-line in `js/move-ui.js` cut the line short. Fixed. Eight of them were rerun alone and pass (`anatomy-isolation` 47, `codex-p10-replay-fallback` 13, `move-screens` 65, `proportions` 13, `replay-gap` 28, `replay-departments` 35, `replay-pose` 37, `skeleton3d` 102). The ninth, `tests/syntax.test.mjs`, starts one process per app file and did not finish in 400 seconds under this load. In its place I ran `node --check` on every file I added or changed: all parse.
- 10 were stopped by my 300-second limit, not by an assertion: `build-web`, `foodvoice`, `kneecave`, `motion-train`, `muhammad-crisis`, `platetrack`, `privacy-payloads`, `sim100`, `syntax`, `urdu-address`. `privacy-payloads` passes alone (52). `build-web` and `urdu-address` timed out again alone at 400 seconds. For `build-web` I ran its stripper on the 23 files I added or changed: all still parse.
- 7 failed on a speed assertion only (`domaintrain-mind`, `-perf`, `-nutrition`, `-skin`, `-training`, `muhammad-offline`, `volume`), and `sync-timeout` on a timing check. None imports a file I changed.
- 7 report gaps in areas I did not touch: `master12-a-labs` (10 GAP), `master12-d-distress` (6), `master12-f-food` (1), `master12-h-distribution` (2), `journey-01-guest-once` (1), `journey-04-six-facts-one-choice` (2), `review-food-2` (1 failed: a chat check). I ran all seven on a clean copy of the base commit `a5c873cb`: each gives the same result there (same GAP counts, the same one failure in `review-food-2`). They are not caused by this branch.

The full folder was not run in Karachi time for the same reason. The new tests and every changed rehab test were.

## 5. Existing tests changed, and why

Every change carries a dated comment in the file. No assertion was loosened to get a pass.

| File | Change | Why |
|---|---|---|
| `tests/rehab-imaging.test.mjs` | "own words required" replaced by: words optional with a file; an answer alone is enough; nothing at all is refused; over 600 still refused; same-day and midnight dates; delivery state. | Brief G baseline faults 2 and 5. |
| `tests/rehab-scan-rules.test.mjs` | "rules on for review by default" now asserts they are off, and that a saved switch cannot turn unsigned rules on. The central-fracture rule is still checked, directly. Three new checks for the no-end-date rule. | Brief G: unsigned rules cannot control live prescriptions; no invented six weeks. |
| `tests/rehab-scan-ui.cjs` | Rewritten. It no longer ticks a list in the client form (the list is gone). It seeds a saved report with ticks and checks the hold is carried over, nothing is added, and "mark as read" lifts nothing. | The old test rewarded unsigned rules steering a live plan. The new one is stricter. |
| `tests/rehab-imaging-ui.cjs` | New selectors for the new form. "Quotes their words" became "says where the file is". | The typed box is gone. |
| `tests/organ-records-ui.cjs` | One expected value: `[true, true, true, false]` → `[true, false, false, true]`. | The scan-rules checkbox is disabled while the form is unsigned. |

## 6. Switches

| Switch | Where | Default | Why |
|---|---|---|---|
| `irLaterEntryPreview` | `js/launch-flags.js` | **off** | New therapeutic automation. On, it could only *show* a later-phase proposal, never commit one, and only with a signed entry table. `ENTRY_TABLES` in `js/ir-entry.js` is empty, so on or off every plan starts in phase 1. |
| `irReportText` | `js/launch-flags.js` | **off** | Adapter only. No reader is built in. No file leaves the phone. Its output can never change a plan. No screen uses it. |
| `scanRules` | `js/rehab-imaging.js` | **off** (was on) | Unsigned. |
| `SCAN_REVIEW.on` | `js/rehab-scan-rules.js` | **off** (was on) | Unsigned. |
| `imagingReport` | `js/rehab-imaging.js` | on (unchanged) | The optional upload itself. |

Roll back: `git revert` the commit. To turn only the new form off, set `imagingReport` off; limits already recorded stay in force.

## 7. Thresholds and their basis

- Recording score at least 80 and grade "good" on both the recording and the tracking: from the brief's kit (`rom-adapter.mjs`). **[J]** No citation. Not tested on a phone, so it is unknown how many real recordings it will send back for a retry.
- Change margin: the app's existing working error band per test (`js/assess.js` `MEASURE_ERROR`, for example 8° for the knee by camera). **[J]** It is not an approved repeatability margin. The brief says "no approved margin means no meaningful-change claim". So the app claims no change inside the band, and the kit's `compareROM` (which needs an approved margin) is ported but has no approved table to read.
- Request lifetime 10 minutes. **[J]**
- File limit 10 MB: unchanged, from the existing rule and the kit.

## 8. Not verified

- **No real device.** Camera permission refusal, the iOS photo picker, HEIC files, backgrounding and screen lock were tested with doubles and a desktop browser at 390 px only.
- **No clinical validation.** Readings in tests are typed numbers fed through a demo hook.
- **Retry rate.** The one capture check is stricter than before. On real phones it may ask for more retakes. Needs a device session.
- **Urdu.** 32 new sentences were added. They use "aap". They need a native reader. The new screens are not in the Urdu coverage test's module list, so that test does not prove they are translated on screen.
- **Ankle bend by camera** and the sensor-only tests keep their existing "measured only" behaviour. I added a check that sensor-only tests never pass the camera check. I did not change the ankle gate.
- **Screen reader.** Roles and labels are in place (`fieldset`, `legend`, `aria-live`). Not tested with VoiceOver.

## 9. Waiting for a clinician or a provider

- A reviewed entry table per condition, before any later-phase start can even be previewed.
- An approved change margin per test, method, view and device.
- A verified-order channel. Today nothing in the app can lift a reported limit. That is deliberate, and it means a person whose doctor has cleared them must be handled by hand.
- Sign-off of `docs/scan-rules-evidence.html` before the scan rules can come back on.
- A clinical partner connection before any state beyond "On this phone only" can be shown.
- A text reader, separately reviewed, before `irReportText` means anything.

## 10. Questions for QK

1. **Lifting a limit.** A limit the person reports has no end date and no off switch. Who lifts it: clinician mode on the same phone, or wait for the clinic connection?
2. **Old reports with ticks.** Their holds are now permanent limits (before, most ended after a set number of weeks). This is the cautious reading of "do not release". Is that what you want for people already past their stated weeks?
3. **Back from the background.** A camera check that was interrupted is now ended and must be redone. The 22 Dec build resumed it. Keep the stricter rule?
4. **"I'm not sure"** pauses every exercise and test for that injury, and stops reminders. Confirm that is right for a first answer in the intake form.
