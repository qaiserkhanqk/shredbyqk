# Female onboarding, menstrual health and one personalised plan

Report for QK. Written 23 Dec 2026 by Claude. Brief: `docs/briefs/QK-Female-Personalisation-Brief-2026-12-23.txt`.
Branch: `claude/female-life-stage-5e92bf`. Nothing was pushed, deployed or installed. All people in the tests are invented.

**Read this first.** Software tests passing is not clinical validation. No clinician has reviewed any rule in this work. No reviewer, signature or consent was invented. Every review list in code is still empty.

## 1. In one minute

- An adult who picks Female at sign-up now sees an optional card, "Cycle & life stage", before any plan, calorie target or test list. Everyone else skips it and keeps a quiet link to open it.
- She chooses "Use for my plan" or "Don't save". Nothing is written before she chooses.
- One piece of code now decides what a pregnancy, a recovery after birth, breastfeeding or trying to conceive holds back. Training, food, fasting, supplements, skin products, blood tests and Home all read it.
- The three defects in the brief were real. I reproduced each on the real screens before changing code. They are fixed.
- Urgent warning signs are one tap away from the card, Home and Me. They open with no network.
- The fuller prenatal and postnatal weeks exist as previews for your clinicians. They are not in the app until signed.
- Blood reports: no default test list any more. Insulin is no longer assumed to be fasting. A sample's life stage is kept with the sample.
- Genetics: your live Genes row was not touched. A future contract, a made-up sandbox and tests were added.

## 2. What existed before

- One reader, `lifeStage(S)` in `js/lifestage.js`, already joined answers from Cycle set-up, the Skin routine and the health tick. Seven departments read it.
- Sign-up had one chip: "Pregnant or breastfeeding". One tick, two meanings.
- Cycle had a pregnancy mode and a postpartum mode with dates. They changed Cycle only.
- Sign-up showed the Bloods step, with a test list, before the health question.
- The workout guard for "after a birth" was lifted by the general "a doctor has cleared me to exercise".
- The pelvic girdle rehab plan listed easy running in its last phase.

## 3. What I reproduced before editing

Real screens, pinned to 23 Dec 2026, Asia/Dubai. Command: `node tests/female-repro.cjs`. Full output: `repro-before.txt` and `repro-after.txt` in this folder.

| Defect in the brief | Before | After |
|---|---|---|
| "Start pregnancy" in Cycle with a due date | Cycle showed the pregnancy card. The plan knew nothing: no workout guard, all-out tests allowed, calorie cut allowed. Same after a reload. | Cycle asks "use for my plan?". On yes: guard on, all-out tests off, cut held. Survives a reload. |
| "Start postpartum" in Cycle with a birth date | Nothing reached the plan. | On yes: after-birth guard on, cut held. |
| Sign-up tick "Pregnant or breastfeeding" | Read as pregnant, even for someone only breastfeeding. | The chip is gone. Each is asked on its own. "Breastfeeding" alone holds the cut and adds no exercise block. |
| Cycle said nothing leaves, but set-up chips did | True by reading the code. | Cycle now says so, and asks. "No" withdraws what was passed on. |
| General clearance lifted the after-birth rule | True by reading the code. | It no longer does. |
| Rehab offered running after a birth | True by reading the code. | Running waits for her approval statement and no life-stage hold. |
| Bloods step before the health question | True on screen (`shots/before-01-bloods-step-first.png`). | Health step first, then Bloods. |

Bloods defects (four, all true) are in `bloods/repro.md`.

## 4. What changed

### Sign-up, consent and the one resolver (Layer 1)

- `js/lifestage-card.js`: the card, its eleven answers, consent, follow-up questions, daily "how are you feeling", the lighter-week offer, and the return-to-running check.
- `js/lifestage-card-ui.js`: the card in sign-up and in Me, Home's "Your plan today" card, and the urgent warning signs sheet.
- `js/stage-resolver.js` and `js/stage-rules.js`: the one resolver. It has a version, lists each input with its source and permission, names the rule and version behind each restriction, gives one plain sentence of reason, and keeps a small decision record on the phone.
- `js/stage-plan.js`: the live day card. `js/stage-preview.js`: the clinician previews.
- Changed: `js/lifestage.js`, `js/train-guard.js`, `js/nutrition.js`, `js/nutrition-conditions.js`, `js/rehab.js`, `js/cycle/model.js`, `js/cycle/ui.js`, `js/health-intake.js`, `js/health-intake-ui.js`, `js/food.js`, `js/app.js`, `index.html`, `css/styles.css`, `sw.js` (cache v325).

The design choice: the card and Cycle write into the reader every department already used. So no department needed a second check, and none can disagree.

### Blood reports and hormones (Layer 2)

- No default list and no core panel. Tests appear only when she adds what her clinician asked for.
- Insulin is three markers: not stated, fasting, random. Old records read as "not stated".
- The stage at collection is stored with each sample. A sample from an unknown or maternity time is saved and shown, and held from the plan. Correcting a collection date recomputes that sample only.
- A pregnancy recorded only on the new card now also holds blood-driven plan changes. Before, it held nothing there.
- A DNA data file is refused in plain words on every way in. Nothing from it is read or kept.
- Files: `js/blood-upload-guard.js`, `js/bloods-stage.js`, `js/bloods-coverage.js` (new, in the app); `js/bloods-plan-preview.js`, `js/bloods-notes.js` (new, not in the app); ten bloods files changed.

### Genetics (Layer 3)

- `js/genes-contract.js`: the future contract as code. It is switched off, not in the offline file list, and no app file imports it.
- `docs/genetics/future-contract.md`: the contract in plain English.
- Two tests prove the gate is off for all 3,825 tier, role and route combinations, and that no life-stage, cycle or maternity file can reach a gene file.

## 5. What is live

Cautious rules only. Each only blocks, withholds or adds care.

| Her answer | What the app does now |
|---|---|
| Pregnant | No calorie cut. No all-out tests. Lying-flat, jumping, contact and fall-risk moves swapped out. Sets of 8 reps or more. No sets added. No fasting plan. Food before supplements. Some skin products left out. No cycle-timed blood test. Period estimates paused. |
| Recovering after birth | No calorie cut. No running, jumping or all-out tests. Sets of 8 or more. Running returns only with her statement that her care team approved it for this recovery, plus a readiness check with nothing ticked. New pain closes it again. |
| Breastfeeding or pumping | No calorie cut. Food before supplements. No exercise block. |
| Trying to conceive | Food before supplements. Some skin products left out. Goals unchanged. |
| Her care team limited activity, or she is not sure | Nothing hard is suggested. "Do only what your care team said." |
| Periods regular or irregular, perimenopause, menopause | No restriction. A daily "how are you feeling" where it can change the day, and a lighter-week offer after three easier days in fourteen. |
| The older single tick | Every safeguard of both stays on. The words stay neutral. Me offers to clear it up. |
| Skip, None, Don't save | No change. Before an all-out test, one general question: "is there any reason to hold back today?" |
| "Something feels wrong" | Warning signs open at once. No workout, food or product prompt beside them that day. |

A calorie cut paused by a life stage never restarts by itself. She taps "Restart my cut" in Food.

## 6. What is preview only

Not shown in the app. Printed for your clinicians in `walkthroughs.md` and `docs/clinical-review/life-stage.md`.

- Prenatal week by trimester (rule `LS-PRE-WEEK@1`).
- Postnatal graded return: early, strength, impact (rule `LS-POST-GRADE@1`).
- Lactation support: meal convenience, a drink within reach (rule `LS-LACT-1@1`).
- Menstrual health, perimenopause and after, preconception (rules `LS-MENS-1@1`, `LS-MID-1@1`, `LS-PRECON-1@1`).
- Bloods: the coordinated plan from a report (`js/bloods-plan-preview.js`), and three "worth discussing" points (thyroid, heavy periods, plant-based B12).

So, plainly: the live menstrual, perimenopause, lactation and preconception paths are thin today. They hold back what must be held back and ask how she feels. The richer content waits for a signature.

## 7. What waits for a clinician

Sign-off sheets, one per rule version, blank reviewer lines: `docs/clinical-review/life-stage.md` (22 rules: 16 cautious, 6 prescriptive). Bloods: `docs/clinical-review/bloods.md` sections 9 to 13. Genetics: `docs/clinical-review/genes.md`.

| Queue | Rules | Reviewed |
|---|---|---|
| Life stage, cautious (acting now; wording and numbers need checking) | `LS-URG-1@1`, `LS-CARE-1@1`, `LS-PREG-1@1`, `LS-PP-1@2`, `LS-PP-2@1`, `LS-CUT-1@1`, `LS-CUT-2@1`, `LS-CUT-3@1`, `LS-FAST-1@1`, `LS-SUPP-1@1`, `LS-PROD-1@1`, `LS-TEST-1@1`, `LS-CYC-1@1`, `LS-UNCLEAR-1@1`, `LS-MINOR-1@1`, `LS-PRIV-1@1` | 0 |
| Life stage, prescriptive (preview only) | `LS-PRE-WEEK@1`, `LS-POST-GRADE@1`, `LS-LACT-1@1`, `LS-MENS-1@1`, `LS-MID-1@1`, `LS-PRECON-1@1` | 0 |
| Workout guards changed | `postpartum.safer`, `stage.care-limit` | 0 |
| Bloods plan rules | 17 | 0 |
| Genetics contract | `genes-contract-0.1.0-draft` | 0 |

Numbers that are our judgement and need a clinician: the four readiness items, the 180 days before her running approval is asked again, three easier days in fourteen for the lighter-week offer, the 8-rep floor.

None of the rules has been checked against Pakistan or UAE guidance.

## 8. Commands and real counts

All with `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules`. Unit tests ran in `TZ=Asia/Dubai` and `TZ=Asia/Karachi`. Browser tests ran one at a time.

### New tests

| Command | Dubai | Karachi |
|---|---|---|
| `node tests/female-acceptance.test.mjs` (the eleven acceptance tests) | 114 passed, 0 failed | 114 passed, 0 failed |
| `node tests/stage-resolver.test.mjs` | 54 passed, 0 failed | 54 passed, 0 failed |
| `node tests/lifestage-card.test.mjs` | 31 passed, 0 failed | 31 passed, 0 failed |
| `node tests/female-signup-ui.cjs` (real sign-up screens) | 46 passed, 0 failed | 46 passed, 0 failed |
| `node tests/bloods2-guard.test.mjs` | 28 pass | 28 pass |
| `node tests/bloods2-insulin.test.mjs` | 45 pass | 45 pass |
| `node tests/bloods2-tests.test.mjs` | 77 pass | 77 pass |
| `node tests/bloods2-stage.test.mjs` (acceptance test 10) | 72 pass | 72 pass |
| `node tests/bloods2-preview.test.mjs` | 48 pass | 48 pass |
| `node tests/bloods2-reports.test.mjs` (Pakistan and UAE report text) | 54 pass | 54 pass |
| `node tests/bloods2-coverage.test.mjs` | 33 pass | 33 pass |
| `node tests/genes-contract.test.mjs` | 143 of 143 | 143 of 143 |
| `node tests/genes-isolation.test.mjs` | 71 of 71 | 71 of 71 |

### Existing suites

- **Unit chain** (`test:unit`, 648 commands, run one by one, Dubai): first pass 640 passed. Of the 8 that did not, 5 were my own runner mis-reading commands that carry a time zone or extra arguments; each passes when run as written. 3 were real and came from this work:
  - `tests/sw.test.mjs`: three new files are kept off the phone on purpose. The test now names them and proves no shipped file imports them.
  - `tests/train-guard.test.mjs`: it asserted that a general exercise clearance lifts the after-birth rule. That is the defect in the brief. The assertion now says the opposite (dated comment).
  - `tests/sim100.test.mjs`: a new blood reminder sentence tripped the app's own wording guard. I reworded the sentence, not the guard.
  - After the fixes each of the 8 passes. The whole chain was run again end to end on 25 Dec (see "Both chains again, end to end" below).
- `node tests/syntax.test.mjs`: all 726 files parse (final run).
- **Browser chain** (`test:e2e`, 180 commands, one at a time, Dubai): first pass 157 passed, 23 did not. Each of the 23 was then run alone:

| Result | Count | Which |
|---|---|---|
| Passed on a plain rerun, nothing changed (30-second page-load timeouts on a busy machine) | 13 | `sport-depth`, `longevity-depth-ui`, `viewer-lifecycle`, `ux-nav`, `perf-lab`, `athlete-lab`, `voicetier-ui`, `train-flow`, `train-personal`, `train-guards-ui`, `combine-dropjump`, `perflab-history-ui`, `replay-gap` |
| Older test tapped the old sign-up order or met the new card; test updated with a dated comment; passes | 6 | `onboarding-ui`, `signup-short`, `ease-ui`, `hybrid-ui`, `sport-levels`, `plan-acceptance` |
| Fails the same way on the starting commit (older problem, not touched) | 2 | `cycle-ui-premenstrual` (5 of 7), `owner-restore` (1) |
| Settled on 25 Dec: both pass (detail below) | 2 | `e2e` (378 of 378), `ease-audit` (647 of 647) |

- Also updated for the new order and passing when run alone: `signup-nine`, `a11y`, `rehab-journey`, `screens-flow`.
- `signup-branches.cjs` passed in the first pass, then failed 2 checks when run alone, and fails the same 2 on the starting commit. It is unsteady and older than this work.
- `e2e.cjs` (settled 25 Dec): its sign-up part needed the new order and now gets through it. On 23 Dec four runs each stopped on a 30-second wait at a different place, none in sign-up, with the machine's load between 27 and 135. On 25 Dec three more runs under load 27 to 180 did the same (lines 189, 540 and a page reload). The starting commit, run under the same load, also stopped on a 30-second wait (line 873 after 241 checks), so the test is unsteady on a busy machine before this work too. When the load fell to about 10, it ran to the end on this branch: **378 of 378 pass**. Nothing in the test was changed on 25 Dec.
- `ease-audit.cjs` (settled 25 Dec): this one had a real miss of mine. The new card is measured as its own sign-up screen, which makes 8 sign-up views, and the bookkeeping check that counts them still expected 7. The starting commit passes all 644 even under load, which is what showed it. The count is now 8, with a dated comment. Run again on this branch: **647 of 647 pass**. The earlier attempts that stopped at a page reload were the busy machine.
- The new card passes the ease checks at all three sizes (390 wide, 320 wide, 390 with large text): no small target, overflow, cut-off text, unnamed control, overlap or contrast failure.
- `a11y.cjs` now runs the accessibility check on the new card too: all 35 pass.
- No timeout was raised and no check was removed anywhere.

### Both chains again, end to end (25 Dec, head `6ac91948`)

Each command was run exactly as `package.json` writes it, one at a time, carrying on after a failure. The machine was shared with other chats throughout (load 7 to 18).

- **Unit chain** (`test:unit`, 648 commands): **647 pass, 1 does not.**
  - `tests/domaintrain-perf.test.mjs` is a speed budget (the monthly report must take under 25 ms here). It took 33 ms. The starting commit, run three times beside this branch, missed the same budget every time (30, 36 and 67 ms), and the numbers swung threefold between runs. It measures how busy the machine is. Not caused by this work; not changed.
- **Browser chain** (`test:e2e`, 180 commands): first pass **156 pass, 24 do not**, nearly all 30-second waits, and a different set from 23 Dec. Each of the 24 was then run alone:

| Result | Count | Which |
|---|---|---|
| Pass when run alone, nothing changed | 22 | `e2e`, `morning-flow-ui`, `genes-ui`, `menus.e2e`, `cycle-ui-races`, `cycle-ui-companion`, `cycle-ui-adjust`, `cycle-ui-tap-during-redraw`, `food.e2e`, `ux-nav`, `rehab-share-ui`, `hair-ui`, `programmes-ui`, `picture-ui`, `fuse3d-ui`, `move-ui`, `perflab-replay-ui`, `anatomy-4d`, `ux-journeys-1218`, `whtr-ui`, and on a second run alone `cycle-ui-checkins-a531ff2` and `move-app` |
| Fail the same way on the starting commit (older, not touched) | 2 | `cycle-ui-premenstrual` (5 of 7), `sleep-ui` (2 checks: the Home link to Sleep) |

- So: **178 of 180 pass**, either in the chain or alone, and the 2 that do not fail identically before this work.
- `sleep-ui` passed in the chain on 23 Dec and fails on 25 Dec on both this branch and the starting commit, which suggests it depends on the date. `owner-restore`, which failed on 23 Dec on both, passed in the chain on 25 Dec. Neither was changed.
- Nothing was fixed in this round because nothing new was found. No timeout was raised and no check was removed.
- Not done: the chains were not run in the Karachi time zone end to end, and I did not get a full browser chain to pass in a single uninterrupted pass on this shared machine.

### Older tests I changed on purpose (each has a dated comment; no check was weakened)

- `tests/lib/signup.cjs`: health step before bloods; passes the new card.
- Twelve older screen tests that tap through sign-up by hand, for the new order and the card: `e2e`, `a11y`, `ease-ui`, `ease-audit`, `hybrid-ui`, `onboarding-ui`, `plan-acceptance`, `rehab-journey`, `screens-flow`, `signup-branches`, `signup-nine`, `signup-short`, `sport-levels`.
- `tests/health-signup-ui.cjs`: new order; the card first for Female; the single chip is gone.
- `tests/health-intake.test.mjs`: the single chip is no longer offered.
- `tests/lifestage.test.mjs`: two source patterns follow the moved code.
- `tests/lib/js-strings.mjs`: four new files added to the Urdu coverage check.
- `tests/genes-isolation.test.mjs`: a test command in `package.json` is not an app file.
- `tests/train-guard.test.mjs`: the after-birth clearance assertion, reversed (see above).
- `tests/sw.test.mjs`: three named files exempt from the offline list, with a new check that nothing imports them.
- Bloods: `bloods-supps`, `bloodsplan`, `hormones`, `labs` unit tests and `bloodsplan-ui.cjs`.

## 9. Screens

Phone size, 390 by 844, same invented woman, same clock. Folder: `shots/`.

| Before | After |
|---|---|
| `before-01-bloods-step-first.png`: test list shown before the health question | `after-01-card.png`: the card, before anything else |
| `before-02-health-single-tick.png`: one chip, "Pregnant or breastfeeding" | `after-02-consent.png`: what it changes, what stays private |
| `before-03-home-day-one.png`: Home with no word about her pregnancy | `after-03-follow-up.png`: one short follow-up, skippable |
| | `after-04-bloods-step.png`: Bloods step after health, no test list pushed |
| | `after-05-home-day-one.png`: one action, one easier option, the reason |
| | `after-06-urgent-offline.png`: warning signs with the network off |
| | `after-07-skip-home.png`: Skip leaves Home as it was |
| | `after-08-male-bypass.png`: Male skips the card; one quiet link |
| | `after-09-legacy-tick-home.png`: the older tick, neutral words |
| | `after-10-me-block.png`: Me, with the offer to clear it up |
| | `after-11-home-after-edit.png`: next plan after a private edit |

### The compact journey you asked for

1. She picks Female, age 30. Steps shown in order: about you, body, goal, lifestyle, training, food, mind, **health (card first)**, bloods, plan.
2. Card: she ticks "I'm pregnant" and "My periods are irregular". Nothing is saved yet.
3. Consent: "Use for my plan". Now saved, with the time of her permission.
4. One follow-up: "Has your doctor or midwife told you to limit activity?" She skips it.
5. Day one on Home: "Your session today, with the swaps already made." Easier option: an easy walk. Reason: "While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut."
6. Later, in Me, she changes her answer to breastfeeding only. Home changes at once: the reason becomes the breastfeeding one, and a second decision record is written.
7. Permission checks on the way: no write before step 3; the coach view holds no life-stage word; the account row sent to the server names its fields one by one and none is a life-stage field.

The same for Skip: state "skipped", no answer and no export written, no card on Home, plan unchanged, and the card is not asked twice in the same sign-up.

Phase estimates: the new card and plan read no cycle phase at all. Cycle's own estimates are unchanged; their source and limits are in `CYCLE.md`.

## 10. Two full weeks with decision traces

In `walkthroughs.md` (made by `tools/female-walkthroughs.mjs` from the rule code):

1. Karachi: fat-loss goal, old interval workout, pregnant, nausea, takeaway lunch. Before and after, the paused list, the decision record, the trace across thirteen departments, the prenatal week, and the week after two easier days.
2. Dubai: after a caesarean, broken sleep, pumping, wants to run. Five attempts to open running, the record, the trace, the postnatal week with and without lactation, and the week after new pain.

## 11. Marker coverage

Full table: `bloods/marker-coverage.md` (made by `tools/bloods-coverage.mjs`).

- 70 markers. 17 plan rules. 0 reviewed.
- What each marker may do: display only 2, track 34, discuss with a clinician 18, eligible coaching suggestion 11, urgent escalation 5.
- Almost every marker's source reads "provisional, no source recorded". No citation was added.
- "Pages that couldn't be read" is a real count for text PDFs only. For photos it shows 0 because it is not measured.
- I do not claim the reader gets every report right. The tests use invented Pakistan and UAE report text.

## 12. Privacy tests

In `tests/female-acceptance.test.mjs` (tests 1, 4, 5, 11) and `tests/female-signup-ui.cjs`.

- Nothing is written before she chooses. "Don't save" stores no answer.
- Cycle passes a yes or no per stage, never a date. "No" withdraws what was passed before.
- The coach view (`coachFacts`) holds no life-stage word, key or date, for four different answers.
- The account row sent to the server lists its fields one by one. None is a life-stage field.
- Nine notification, sharing and leaderboard files read no life-stage answer.
- Withdrawing deletes her answers and the decision records on this phone.
- The decision record holds keys, sources and rule versions. No date of hers, no free text.
- The new files make no network call.

What these tests do not prove: see section 14.

## 13. Questions for you

Your earlier decisions won where the brief said otherwise. Please confirm or change each.

1. **Genetics.** The brief says switch genetics off. Your 23 Dec decision keeps the Genes row and the private note live. I left them live. Four items in the brief's "disable" list stay open because of that: collecting typed words about a result, storing the note, the row being on for everyone, and the reopening requirements. Choices are in `docs/genetics/future-contract.md` section 6: keep as is, keep the guide but pause new notes, or follow the brief in full.
2. **Helplines.** The brief wants local support routes. Your decision is no UAE or Pakistan mental-health helplines. The urgent sheet says "call your local emergency number or go to the nearest emergency department", with 998 (UAE) and 1122 (Pakistan) only. Is that still right for thoughts of self-harm after a birth?
3. **Supplements.** Every declared condition withholds doses. I kept that. All four life stages are food-first only.
4. **Morning check-in and cycle phase.** A poor check-in stays an offer, not a hold. Nothing is prescribed by cycle phase. The "likely ovulation window" line in Cycle stays, except during pregnancy.
5. **Retest dates.** The brief says no fixed retest schedule. The 8 to 12 week retest date and reminder still run; only the words changed. Removing it touches coach and report screens. Do you want it removed?
6. **Cycle users from before today.** Someone who already ticked "pregnant" in Cycle set-up keeps the same export as before. Someone who only entered a due date must tap "Use for my plan" in Cycle once. I did not switch it on for them, because that would move private data without asking.
7. **Dormant DNA path.** `js/brain-signals.js` and `js/brain-rules.js` can turn DNA "tendencies" into cards. Nothing switches it on today. Should it be removed?
8. **Chat coach text.** `js/muhammad-knowledge.js` still says "DNA is coming soon" and calls the Genes tile a placeholder. I corrected only its blood-test answers.
9. **Midwife in Urdu.** Older entries say "دائی". New ones say "مڈوائف". Which do you want everywhere?
10. **Under 18.** The card is not offered. A pregnant under-18 gets the existing under-18 safeguards and no maternity path. Is that the product rule you want?

## 14. What failed, what I could not run, and limits

- **Not run on a real phone or a simulator.** All screen tests ran in a desktop browser at phone size.
- **Second device and server sync (acceptance test 11).** Not run. No server was used. The test shows only that a withdrawal works with no network and is in the saved record itself. I make no claim that another device is updated before it next loads that record.
- **Notifications.** Checked by reading the code: no notification file reads a life-stage answer. No notification was sent in a test.
- **Language switch on the urgent route.** Not screen-tested. Urdu text for every new sentence is in `js/ur-cards-dict.js` (168 life-stage entries, 62 bloods entries). No native speaker has read it. The helper's list of doubtful phrases is in section 16.
- **Poor connectivity.** Tested as fully offline for the urgent sheet only.
- **Chat coach.** It was not changed to read the resolver. It keeps its own safety lines.
- **Stage question for blood samples** shows only in Bloods, Hormones. Correcting a collection date has no button yet; the function exists and is tested.
- **Main Bloods upload** shows the plain DNA message now, but not the new "what we read" coverage line.
- **No screen test** for the Hormones stage chips or the DNA message.
- **Under-18 sign-up** in the new screen test stops earlier than the health step (a 30-second wait). The check that no card is shown still passes.
- **The machine was very busy** (other chats; load average up to 180). `e2e.cjs` and `ease-audit.cjs` could not be settled on 23 Dec; both were settled on 25 Dec and pass. Section 8 has the detail. `e2e.cjs` remains unsteady on a busy machine, on the starting commit as well.
- **Older tests that fail on the starting commit too**: `cycle-ui-premenstrual`, `sleep-ui` (from 25 Dec), `owner-restore` (on 23 Dec only), at times `signup-branches`, and the speed budget in `domaintrain-perf` on a busy machine. Not fixed here.
- **`tests/master12-*`** audit files exit with "GAP" lines. Master 12 A gives "56 PASS, 25 GAP of 81", the same as before this work. They are not in the test chains.
- `docs/clinical-review/genes.md` and `bloods.md`: running their older generator tools drops the new sections. Run `node tools/bloods-coverage.mjs` after the bloods one.

## 15. Rollback plan

- This work is one commit on its own branch. To undo it: revert that commit. Nothing else depends on it.
- The offline cache went from v324 to v325. After a revert, bump it again (v326) so phones drop the new files.
- Saved data stays safe either way. New fields (`profile.lifeCard`, `stageDecisions`, `cyclePlan`, `stageCut`, `longevity.drawStage`) are ignored by the old code.
- After a revert, a pregnancy or breastfeeding answer given on the card still holds its safeguards, because the old reader reads the same place. The after-birth calorie hold and the running gate would be lost. The older single tick was removed for anyone who answered the card; their answer lives in the card's export instead.
- Old insulin records were not rewritten. They read as "not stated" in the new code and as before in the old.
- To turn the card off without a revert: there is no switch. Say if you want one.

## 16. Urdu phrases for a native reader

"Running and impact" (دوڑ اور جھٹکے والی ورزش), "Readiness check" (تیاری کی جانچ), "Leaking when I cough, laugh or move" (the Urdu adds "urine" for clarity), "Heaviness or dragging in the pelvis", "not a medical clearance held by the app", "How far along are you, if you know?", "Hot flushes", "The app's fasting plan" (a gloss was added so it is not read as religious fasting), "Rather not say", "Weaning".

## 17. Files

New: 14 in `js/`, 13 in `tests/`, 3 in `tools/`, this folder, `docs/genetics/`, `docs/clinical-review/life-stage.md`.
Changed: see `git show --stat` on the commit.
