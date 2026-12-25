# Injury & Recovery: safety helper report

Date: 25 December 2026. Branch: `claude/ir-safety`. Base: `claude/five-star` at `a5c873cb`.

This is engineering work on synthetic members. It is not clinical validation. Nothing here was tried on a real phone, with a real member, or with a clinician. No rule in this report has a clinician's signature from this work.

## What I changed (files)

New files:

- `js/ir-safety.js`. The shared safety checks. Pure: no screen, storage, network or clock.
- `js/ir-safety-forms.js`. The stop, weekly, overall-rating and finish forms.
- `tests/ir-safety.test.mjs`. Unit checks.
- `tests/ir-safety-ui.cjs`. The same things in the real app on a phone-sized screen.
- `docs/injury-recovery/safety.md`. This file.

Small edits:

- `js/rehab.js`. The both-legs back question, `safetyResult`, `dischargeResult`, `phaseExercises`, `evaluatePhase`, one new clinician action (`approveFinish`).
- `js/app.js`. The start-of-rehab safety form, three one-line hand-overs to the new forms, the start-of-exercise check, the scan decision, the next-phase tap, one Clinician-mode button.
- `js/launch-flags.js`. Two new switches, both off.
- `js/ur-cards-dict.js`. One block of Urdu, marked "safety". Append only.
- `css/styles.css`. Four lines for the "Not sure" button.
- `sw.js`. The two new files added to the offline list. Cache name not changed (`shred-qk-v333`).
- `package.json`. One test appended to `test:unit`, one to `test:e2e`.

## Before and after, finding by finding

### 1. Finishing a programme (brief 04 B, kit probe G4 and G5)

Before: `dischargeResult` read a blank as "No". A blank form finished a programme. Called directly, it finished a paused programme in phase 1.

After: it checks everything again at the moment of finishing, and on a direct call. In order: a warning sign; a pause, an open hold, not the last phase; any blank; any "Yes" or "Not sure" on the four readiness questions; then the last phase's own checks, an activity rating on record, no review outstanding, and a clinician's approval where the programme is surgeon-led or approval-only. Only then "discharged". A valid completion still works and is tested on its own.

The kit probe now passes G4 and G5 (output at the end).

A clinician approves a finish in Clinician mode with a new button, "Approve finishing". It appears only in the last phase of an unpaused programme. The app never sets it itself.

### 2. The stop, weekly and finish forms (brief 04 B)

Before: every warning-sign row arrived with "No" chosen. The weekly activity sliders started at 5. The overall rating started at 50% with "about the same" chosen. The stop form recorded nothing until Done was tapped, and Done with nothing touched logged "No warning signs reported".

After:

- No row arrives with an answer. Each row is Yes / No / Not sure.
- "Not sure" on a warning sign counts as the sign. [J]
- Stop is recorded the moment the form opens. Answers are optional. There is a "Close without answering" button. A stop is never written to history as a finish.
- Blank stop questions are logged as "not answered", never as "no warning signs".
- An emergency "Yes" shows the emergency advice at the tap, with the other rows blank. This is true in all three forms.
- The weekly form will not save with blank warning-sign rows. A sign already answered Yes or Not sure is acted on first, even with other rows blank.
- Sliders show "–" until moved. An unrated activity is logged as "not rated". No score is made up.
- The overall rating can be skipped. A skip is logged as "not given".

### 3. Emergency and urgent routes at the start (brief 05 B2, B3)

Before: the start form needed every row answered before it looked at any answer. "Pain down both legs" was "see a doctor within 2 weeks" with an "I understand, continue" button that led on to tests and a plan. Any "see a doctor within 2 weeks" or "get this assessed" sign offered the same continue button.

After:

- An emergency "Yes" shows the emergency advice at the tap. Age, diagnosis and the other rows can be blank.
- On Continue, any emergency or urgent "Yes" is acted on before the "answer every question" message.
- "Pain down both legs at the same time" is an emergency sign. Sources: NICE CKS Sciatica red flags (bilateral sciatica), NHS back pain page. The 2-week wording is gone from that sign.
- No sign offers "I understand, continue" any more. The old button is kept behind the `irAckContinue` switch, which is off.
- A knee locked now, a hot red swollen joint, and fever were already "urgent" and already stopped the start. I added checks that pin this, including with a confirmed diagnosis. I did not change those rules.

### 4. Age (brief 05 B4)

Before: with no age on the profile the form asked "Are you under 18?". A "Yes" was passed on as the number 17. A 12-year-old could reach the 13-to-17 path.

After: the form asks the age group: under 13, 13 to 17, 18 or over. Under 13 stays out. For 13 to 17 the clinician's check and the guardian's agreement are two separate questions and both must be Yes. The group the person chose is kept (`S.rehab.ageBand`). No number is invented. If the profile had no band, it is set to under-18 or 18+ so the adult-only features see it.

A profile that says only "under 18" does not say which group, so the question is asked.

### 5. One answer at the moment of action (brief 05 B1)

Before: a rehab stop was asked at most start points, but nothing asked about one exercise by name. An exercise the plan had removed could still be opened from the Train list or any button drawn earlier.

After: `rehabExerciseGuard(k)` runs when an exercise's set-up screen opens, and again when the camera set or the voice-paced set starts. Every list in the app opens exercises through that one set-up screen. It blocks, by name:

- any of the programme's own exercises while a rehab stop is on (pause, scan stop, open warning, urgent finding);
- an exercise the surgeon's orders removed;
- an exercise the scan hold blocks;
- an exercise filtered out of today's list;
- an exercise that belongs only to a later phase. [J]

With no rehab programme running it changes nothing. If the check itself fails, nothing starts.

Moving to the next phase and finishing are both worked out again at the tap, from the plan and holds as they are then.

I extended the existing path (`js/rehab-stop.js` `exerciseBlock`, the activity gate, `DEC.mayDo`). I did not build a second engine.

### 6. Orders (brief 05 B5)

Before: a knee-bend limit was added in brackets to the old dose text. A dose that said 70 to 90 degrees stayed, with "bend no further than 60" after it. A weight-bearing order was stored but did not change the list. The flare-day and class lists skipped the orders.

After (`applyOrders`, used by `phaseExercises` for every list it returns):

- A dose whose own target goes past the limit is removed.
- A knee-bend exercise with no angle in its dose keeps the limit line, as before.
- "No weight through the leg" removes every leg-loading exercise, from a plan that already exists as well as a new one.
- Orders only ever remove.
- "Nothing entered" is `unknown`. A clinician's recorded "none" is `none`. They are different states (`ordersState`).

Note: no dose in the current programmes names a knee angle, so the removal rule has nothing to remove today. It is tested with synthetic doses and with a sweep of every programme.

### 7. Scan tick-list (brief 05 B6)

Before: the draft scan rules (unsigned, on for review) released their own holds as time passed. A report older than 6 months was dropped, and its "until a clinician clears it" hold went with it.

After (`scanDecision`, used by the rehab screen and every start): while the rules are unsigned, nothing is released by time or by a phase. Only a clinician marking the report read lifts a hold. Once the rules are signed, an out-of-date report still keeps its hold until a clinician reviews it. A hold with no end date behaves the same. The screen says why in one line.

I did not edit the scan rule file or the intake files. The six-week default in the scan row belongs to the camera helper.

### 8. One red response (brief 05 B8)

Before: the phase's pain check looked at pain during the session and the next morning. Pain after the session was not looked at. A 9/10 after the session with low scores either side passed the phase.

After: `evaluatePhase` adds a line, "No flare-up response still open". It uses the programme's own pain rule, worst answers per local day. It clears with one later session day that is not a flare-up and has its morning answer. A missing morning is not a zero. [J]

The existing two-in-a-row review is unchanged.

### 9. Evidence (brief 05 B7)

New: `evidenceOk` and `scopedTests` say whether a reading may count: this episode, this side, not in the future, not older than 42 days. [J] Old readings stay in history.

This is the mechanism only. It is not wired into the phase checks. See "What waits for a clinician".

## Tests

New:

- `tests/ir-safety.test.mjs`: 102 checks. Asia/Dubai: 102 pass, 0 fail. Asia/Karachi: 102 pass, 0 fail.
- `tests/ir-safety-ui.cjs`: 42 checks in a headless browser at 390 x 844. Asia/Dubai: 42 pass, 0 fail. Asia/Karachi: 42 pass, 0 fail.

Full unit chain (`test:unit`, 717 commands with the new test). The Mac was running several helpers, so I ran every command on its own instead of stopping at the first failure, in overlapping slices, and counted each command once.

- Asia/Dubai, first run under load: 710 pass, 7 fail. The seven: `volume`, `sim100`, `sync-timeout`, `domaintrain-training`, `domaintrain-nutrition`, `domaintrain-mind`, `domaintrain-perf`. Each failed only its speed limit.
- Asia/Karachi, first run under load: 709 pass, 8 fail. The eight: `volume`, `sim100`, the four `domaintrain` ones as above, and `study100k-evaluator` and `study100k-ledger`, which pass only in Dubai by design.
- Rerun alone, both zones: `volume`, `sim100`, `sync-timeout`, `domaintrain-training`, `domaintrain-nutrition`, `domaintrain-mind` pass. So Dubai stands at 716 of 717 and Karachi at 714 of 717.
- Still failing: `domaintrain-perf`, on two speed checks (food search, monthly report). The same two fail on an export of the base commit `a5c873cb` run side by side. Not verified on a quiet Mac.
- No command failed on a rule or a wording check.

I also ran, four at a time, the 238 commands whose test reads a file this branch changed or scans a folder. Dubai: 237 pass, 1 fail (`sim100` speed limit). Karachi: 236 pass, 2 fail (`sim100` speed limit, `study100k-evaluator` by design).

Guards, run on their own in Asia/Karachi: `lg-privacy` 59 pass, `privacy-payloads` 52 pass, `secrets-scan` 9 pass (2,983 files), `syntax` 735 files parse, `ur-coverage` pass (55), `launch-flags` 28 pass, `tw-rehab` 78 pass, `rehab-redflags` pass.

Other screens, run one at a time in a headless browser (Asia/Dubai unless said):

- Pass: `rehab-flow-ui` (Dubai and Karachi), `rehab-redflags-ui` (Dubai and Karachi), `journey-trust-ui`, `rehab-now-ui`, `rehab-outcomes-ui`, `rehab-journey`, `programmes-ui`, `rehab-scan-ui`, `rehab-imaging-ui`, `rehab-reminders-ui`, `rehab-share-ui`, `rehab-limb-ui`, `joints-ui`, `anatomy-entry-ui`, `screens-flow`.
- Did not finish: `e2e`, `move-app`, `rehab-3d-ui`. The Mac was running several helpers at once (load average 27 to 110). I ran each four times.
- `e2e`: three runs stopped at the Calibrate tap after 45 passing checks. The fourth run, at lower load, passed 242 checks with no failed check, including the whole rehab section and the step I changed. It then timed out reading the page during a live camera set (line 880). So the rehab part is checked; the last third of the file is not.
- `move-app` and `rehab-3d-ui`: timed out while the first page loads, or waiting for the 3D replay. Neither reached a rehab step.
- I exported the base commit `a5c873cb` to a scratch folder and ran the same three there under the same load. They timed out at the same steps. So these are not caused by this branch, but they are not verified on it either.
- `journey-trust-ui` timed out once on a page reload and passed on the rerun.

## Existing tests I changed, and why

Every change has a dated comment in the file. None was loosened.

- `tests/rehab-flow-ui.cjs`. It answered every row and tapped Continue for the emergency case; the advice now shows at the tap. It expected "pain down both legs" to be a "soon" sign with a continue button, pressed it and built a plan with a logged acknowledgement and a banner. It now expects emergency advice, no continue, the sign kept on the record, and exercise closed. It adds a check that a "see a doctor within 2 weeks" sign also ends the start.
- `tests/rehab-redflags-ui.cjs`. The under-18 yes/no row became the age-group row with two separate questions. The stop sheet acts at the tap. Stop with no answers is logged as "not answered". The finish test used to finish a phase-1 programme with untouched rows; it now checks that this does not finish, and that a real completion does.
- `tests/rehab-redflags.test.mjs`. RF-10 passed blank answers and a plan with no sessions and expected "discharged". It now gives explicit answers and real evidence, and adds two checks that the blank and no-evidence cases do not finish.
- `tests/rehab-safety.test.mjs`. One check used the both-legs sign as its "soon" example. It now uses a hip sign that is still "soon", and adds a check for the both-legs case.
- `tests/rehab-fullbody.test.mjs`. "Both legs → within 2 weeks, not emergency" became "both legs → emergency". The "soon" advice text is still checked.
- `tests/e2e.cjs`. The back-pain emergency step answered every row and pressed Continue. It now taps the emergency row alone and checks that the advice shows with no Continue. The two checks after it are unchanged.
- `tests/tw-rehab.test.mjs`. Two source checks. One expected the line that handed non-urgent signs to the continue screen; it now expects the stop. One counted eight `syncJointUrgent` calls in `js/app.js`; three forms moved to the new file, where one helper makes the call for all of them, so the check now counts six in `js/app.js`, the helper, and at least eight uses of it.

## Switches and defaults

In `js/launch-flags.js`:

- `irAckContinue`: off. On puts back "I understand, continue" after a non-urgent sign at the start.
- `irMinorApprovedPaths`: off. On limits ages 13 to 17 to the list in `MINOR_APPROVED_PATHS`. That list is empty, so on would close rehab to all under-18s.

Everything else in this work is a protective check and has no switch.

## Judgement labels [J]

- "Not sure" on a warning sign counts as the sign.
- A red response clears after one later, fully answered, not-red session day.
- Evidence is fresh for 42 days (the same 6 weeks the start answers are kept).
- An exercise that belongs only to a later phase cannot be started from a list.
- The list of leg-loading exercises (`LEG_LOADING`), including bridges and hip thrusts.
- The words read as "no weight bearing" ("none", "NWB", "non-weight-bearing", "no weight").

## What is unverified

- Nothing was run on a real iPhone or Android phone.
- The Urdu was written by the build. It needs a native reader. It uses "aap".
- The rehab sheets are not in the list of cards the Urdu layer translates in full, so some of these lines may still show in English. I did not change that layer.
- QA-003 (stop scheduled tasks after a new emergency sign): the pause and the record are tested. I did not test the reminder scheduler itself.
- QA-050 (two phones, events out of order): not covered. Sync is outside my files.
- QA-007 to QA-011 (clot after surgery, dislocation, concussion, eye): I did not change or add those rules. I did not check each one.
- QA-016 to QA-019, QA-022, QA-023 (graft, PCL, cuff repair, wrist plus leg): see below.
- `tests/e2e.cjs` (after check 242), `tests/move-app.cjs`, `tests/rehab-3d-ui.cjs` and `tests/domaintrain-perf.test.mjs` need a rerun on a quiet Mac.
- The other Playwright tests in `test:e2e` were not run. I ran the ones that touch rehab.

## What waits for a clinician

- The both-legs change to "emergency". It follows the brief and the NHS and NICE lists. A clinician should confirm the wording.
- Which "see a doctor" and "get assessed" signs a confirmed diagnosis should cover. With the continue button gone, a sign that a diagnosis does not cover has no self-service way back in. Example: the two-of-four inflammatory screen for someone with a known inflammatory arthritis.
- The red-response rule: what clears it, and per programme.
- The list of programmes approved for ages 13 to 17. None exists.
- The evidence freshness window per test, and wiring it into phase checks. I left it out because it would change who passes a phase today.
- Structured fields for: graft source and donor-site permission, active or passive motion only, muscle-specific resistance (for example no resisted hamstring work early after PCL surgery), wrist or arm support limits, impact and pivot permission by date. The mechanism (`applyOrders`) takes more rules; the fields and the exercise lists per rule need a clinician.
- Whether an unknown set of orders on a surgeon-led programme should hide all exercises. Today phase 1 is shown with a notice, as the reviewed flow does. I did not change that.
- The scan rules themselves are still unsigned.

## Questions for QK

1. With no continue button, some members will be told to see a doctor and cannot start until they answer "diagnosed: yes" or a clinician helps. Is that what you want for the pilot, or should specific signs get a clinician-mode start?
2. Should the daily check-in and next-morning sliders also start with no value? They still open at 2 (or the last answer). I left them, because a change there touches many other tests and the task named the stop, weekly and finish forms.
3. Should a later-phase exercise be blocked for a member who also trains in the gym with the same exercise? Today it is blocked while the rehab programme is active.

## Rollback

All of this is on `claude/ir-safety` in two commits (the code, then this report). Reverting it restores the old behaviour. To put back only the continue button, set `irAckContinue` to true.

## Kit probe output

```
PASS C1 Complete simultaneous shoulder pair in eligible synthetic case | {"captureStates":["estimate","estimate"],"phaseIndex":1,"commit":false}
PASS G1 Do not combine incomplete halves from separate captures for a simultaneous task | {"captureStates":["retry","retry"],"phaseIndex":0,"commit":false}
PASS C2 Independent matching repeat above the synthetic margin | "improvement-for-review"
PASS G2 Reprocessed original cannot demonstrate change | "no-claim"
PASS G3 File and live estimate need equivalence before a change label | "new-baseline"
REVIEW R1 Separate historical charting from clearance on plan revision | "new-baseline"
PASS C3 Known wrist dependency blocks supported task | 0
REVIEW R2 Omitted support limb demonstrates the need for a separate task catalogue check | 1
PASS G4 No completion with unanswered final checks | "incomplete"
PASS G5 Recheck active hold and last-phase eligibility at completion | "blocked"
PASS C4 An explicitly reported ongoing problem blocks completion | "notYet"
{"pass":9,"gap":0,"review":2}
exit 0
```
