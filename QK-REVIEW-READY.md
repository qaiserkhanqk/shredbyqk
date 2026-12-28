# QK review: master brief, 13 December 2026

Plain summary for QK first, then the evidence for a second reviewer.

## For QK, in short

- **What changed you will notice:** a workout that crosses midnight keeps its sets. "No gym, just a walk" now means a walk. Saying "my knee hurts" stops the quick start and points you to a physio. No optional question on someone's first day, and at most one a day after that, with a "don't ask me" switch in Settings. Telling the chat "don't mention my weight", "I just need you to listen" or "no religious content" changes the app straight away, with an Undo. On the gain goal, after 12 weeks and 5% up, the check-in asks "keep gaining or hold this weight". Blood cards are more careful with old results, unknown age, medicines and results that are going down. The Genes "coming soon" tile is back.
- **Apple Watch:** the shared workout rules and the watch app's code are written and checked, but **it is not on any watch**. Adding it to Xcode needs you at the Mac (steps in `native/watchos/README.md`). WHOOP, Oura, Garmin, Wear OS and Samsung are **not started**.
- **Not done:** the Hevy comparison (needs real devices and people, marked untested). The usability pilot is written below but **nobody has been contacted**.
- **Nothing was pushed, published, or sent to anyone.** `LEARN_FLAGS.suggest` stays `false` and `CYCLE_AUTO_LIGHTER` stays `false`.

## Branch and build

| | |
|---|---|
| Baseline | `claude/integrate` at `e707de1`, service worker v247 (on QK's iPhone) |
| Final | `claude/qk-health-update` at `de2abac`, merged into `claude/integrate` as **v251 (`21b1327`)** |
| Committed | Yes, every change is committed. The working tree is clean apart from `.DS_Store` files, which are never committed |
| Visible remotely | Yes: v251 was pushed and **installed on QK's iPhone** by the merge session, with QK's approval (13 Dec). Main browser suite on v251: **372 of 372** (second run; four camera checks failed once on the loaded Mac and did not repeat) |
| Patch for review | `QK-REVIEW-PATCH.diff` (`git diff e707de1..HEAD`, without `.DS_Store` files or keys; no client data exists in the repo) |

### Commits since the installed build (newest first, this brief)

| SHA | What |
|---|---|
| 679403a | Apple Watch phase 1 groundwork: `js/workoutsync.js` (tested), watch app source (type-checked), phone bridge (written) |
| 8ede7f7 | Gain goal ends with a choice (keep gaining or hold) |
| d8b4c84 | Being heard: chat sentences change the app, saved first, then confirmed, with Undo |
| a14c8d6 | Gait: 3-point margin on the camera stance estimate |
| 878de8a | Learning model: unanswered days never raise the chance; under 80% coverage a description, not a number |
| 3a85b46 | One shared allowance for optional questions |
| 7a7d59e | Quick start: walk, time-today, Urdu walk words, pain stops auto-start |
| c623ee9 | Midnight workouts; careful supplement cards |
| c41b2c0 | Merge of the installed v247; service worker v248 |
| 6a85b44 | Genes tile restored |

Earlier commits in the range (`08955fa` … `a420e96`) are the previous overnight round, already reported.

## How to rerun everything (synthetic data only)

```bash
cd <this worktree>
NODE_PATH=<a node_modules with playwright> npm run test:unit
NODE_PATH=<…> npm run test:e2e
TZ=Asia/Dubai node tests/master-brief.test.mjs && TZ=Asia/Karachi node tests/master-brief.test.mjs
TZ=Asia/Dubai node tests/workoutsync.test.mjs && TZ=Asia/Karachi node tests/workoutsync.test.mjs
cd native/watchos/ShredWatch && xcrun --sdk watchsimulator swiftc -typecheck -sdk "$(xcrun --sdk watchsimulator --show-sdk-path)" -target arm64-apple-watchos11.0-simulator -parse-as-library *.swift
```

### Results on the final code (frozen copy of `679403a`)

| Suite | Result |
|---|---|
| Unit tests | **336 of 336 pass** |
| Browser tests | **95 of 98 pass** on the first run; then: |
| └ `e2e.cjs` | Failed on the first-day question rule (intended change). Updated: day one now checks *no* question, then moves the start back a day. **Rerun: 372 of 372 pass** |
| └ `ease-ui.cjs` "Mind under 2.5 screens" | Failed on v247 too (3.17). **Fixed in d7c1ecb: 2.48, nothing hidden. 21/21 pass** |
| └ `journey-all.cjs` "Nutrition: day tag row" | Failed on v247 too: the test expected old folded-line wording. **Updated in d7c1ecb; all pass** |
| `master-brief` | 63 of 63, Dubai and Karachi |
| `workoutsync` | 20 of 20, Dubai and Karachi |
| Watch Swift type-check | 0 errors, 0 warnings |

The brief's appendix diagnostic was run in Dubai and Karachi time: the two outputs are identical (39 lines each).

## Capability matrix: wearables

"Shipped" means in the build on QK's phone. Nothing here is claimed as shipped unless it is.

| Platform | Read data | Send plan | Live set logging on wrist | Phone away | Sensors | Status |
|---|---|---|---|---|---|---|
| Apple Health (via iPhone) | Yes: sleep, resting HR, HRV, steps, workouts, weight, cycle and more (`native/ios/HealthPlugin.swift`) | n/a | n/a | n/a | Whatever the watch wrote to Health | **Shipped** |
| Apple Watch app | Live heart rate with permission (code) | Code: `WatchBridgePlugin.sendPlan` | Code: one tap per set, steppers, rest timer, undo, swap, pause, finish | Code: queued delivery, saved log | Heart rate | **Written, not built or run.** No watch target in Xcode, no watchOS simulator runtime here, no paired-watch test |
| Health Connect (Android phone) | Yes (`native/android/HealthPlugin.kt`) | n/a | n/a | n/a | — | Android build waits (iOS first) |
| Wear OS / Samsung | No | No | No | No | No | **Not started** |
| Garmin | No | No | No | No | No | **Not started**: needs a Connect IQ app and Garmin developer approval (QK's decision) |
| WHOOP / Oura | No | n/a | n/a | n/a | No | **Not started**: needs developer accounts and a server to hold keys (QK's decision) |

**Phone-only verdict:** everything in the app works without a wearable. No screen requires one. With no watch the device status reads "No watch connected. Everything works on the phone." (`workoutsync.deviceStatus`). Verified by unit test, not by a person.

## Privacy and safety

| Check | Result | Evidence |
|---|---|---|
| Lab, cycle, family and symptom details never sent to the chat server | Pass | `tests/chat-private.test.mjs` (5) |
| "Being heard" changes stay on the phone; nothing sent | Pass | `tests/hear-ui.cjs` (7) |
| A save that fails is rolled back and the app says nothing changed | Pass | `hear-ui.cjs`, `chatHeard` reads the store back |
| Another account's watch data refused | Pass (mock) | `workoutsync` |
| Revoking during sync drops unsent changes, keeps confirmed history | Pass (mock) | `workoutsync` |
| Pain stops the quick start and suggests a physio or doctor | Pass | `master-brief` |
| Supplements: food only for unknown age; ask a pharmacist if on medicine; old results trigger a retest card, not a dose | Pass | `master-brief`, `bloods-supps` |
| Iron is never started or dosed | Pass, unchanged | `bloods-supps` |
| `LEARN_FLAGS.suggest=false`, `CYCLE_AUTO_LIGHTER=false` | Unchanged | `js/personal-model.js:24`, `js/brain-today.js:149` |
| Two people on one device | **Fixed (d7c1ecb).** Found: after a coach sign-out, a second person signing in could have had the first person's history sent to their account. Now the first account owns the phone's data, and another account is signed back out with a plain reason | `tests/owner.test.mjs` (6) |
| Screen readers, large text, right-to-left | Earlier `a11y.cjs` passes; **not rerun by hand this round** | — |

No safety or privacy failure was found. The two open browser failures are layout and labelling, not safety.

## Ten journeys

Replayed through automated tests with invented people. A software test cannot show that a person felt understood.

| # | Journey | Expected | Actual (evidence) | Optional prompts | Gaps |
|---|---|---|---|---|---|
| 1 | Busy executive, 10 minutes, poor sleep, no questions | A short session from one sentence, no forced check-in | "usually 45, today only 10" gives 10 minutes today; no question on day one (`master-brief`, `signup-short.cjs`) | 0 on day one | Poor-sleep adjustment not replayed with this sentence |
| 2 | Beginner, no wearable, declines questions for 14 days | No nagging; works without a watch | "Don't ask me optional questions" stops all of them; at most 1 a day otherwise (`master-brief`, askbudget) | 0 with the switch on | The 14 days were not run day by day in a browser |
| 3 | Two workouts, interrupted set, midnight | Sets stay with the right workout | Midnight workout keeps its sets; second workout starts clean; watch contract keeps both (`master-brief`, `workoutsync`) | 0 | Not on a real watch |
| 4 | Difficult moment, "just listen", returns tomorrow | Listening only, no tips or questions | Listening mode stops optional questions until the next day; Undo works (`hear-ui.cjs`) | 0 while listening | Tomorrow's tone only by unit test |
| 5 | Corrects a preference, mutes a topic, revokes memory | Change takes effect once, no repeat asks | Mute weight hides the weigh-in card, Home prompt and 09:00 notice (`hear-ui.cjs`); memory forget (`care.test.mjs`); "I hate running" now swaps runs in the programme for other cardio (f51c0a5, `master-brief`) | 0 on the muted topic | Kept when they chose a running plan, and the reply says so |
| 6 | Irregular cycle, opts out, shares a generic summary | No cycle-based changes | `CYCLE_AUTO_LIGHTER=false`; cycle tests | — | Generic summary sharing not replayed this round |
| 7 | New lab report, medicine, duplicate ingredients, late context | Careful cards, no dosing with medicine | Medicine → ask a pharmacist; stale → retest; vitamin D from two products added up and flagged; iron and calcium spaced 4 h from thyroid medicine (`master-brief`, `journeys-gaps`) | — | Delayed context load not replayed |
| 8 | A month away; fasting or travelling | Resume without backfilling | Session 1 of 3 back at 85% of old weights, missed weeks not filled in (`journeys-gaps`); travel pause keeps silence unknown; fasting shift (`weather.test.mjs`) | — | — |
| 9 | Unclear footage or pain | Safe alternative | Pain stops auto-start; camera stance labelled "camera estimate" with a margin (`master-brief`, `gait`) | — | — |
| 10 | Two people, one device | Private histories stay apart | Fixed a real gap: another account cannot be connected to the first person's history (`owner.test.mjs`); two clients' private views (`ferritin-two-clients`) | — | Not run on two real phones |

## Scores (0 = failure shown, 1 = partial evidence, 2 = verified in the stated scope, ? = untested)

Dimensions: **A** correct behaviour, **B** same across screens, **C** user control and dignity, **D** measured benefit against the old build, **E** real-world independent check. No total is given while any is unknown.

| Area | A | B | C | D | E |
|---|---|---|---|---|---|
| Workout logging (phone) | 2 | 1 | 2 | ? | ? |
| Live wrist logging: Apple Watch | 1 (mock only) | ? | 1 | ? | ? |
| Live wrist logging: other watches | ? | ? | ? | ? | ? |
| Wearable data quality | 1 | ? | ? | ? | ? |
| Listening and being heard | 2 | 1 | 2 | ? | ? |
| Optional questions | 2 | 2 | 2 | ? | ? |
| Prediction (learning model) | 2 | ? | 1 | ? | ? |
| Nutrition and goals | 2 | 1 | 2 | ? | ? |
| Bloods and supplements | 2 | 1 | 1 | ? | ? |
| Privacy | 2 | 1 | 2 | ? | ? |
| Accessibility | 1 | ? | ? | ? | ? |
| Emotional experience | ? | ? | 1 | ? | ? |

Column E is unknown everywhere: no person outside this session has checked anything. Simulated results are not evidence of real health or adherence. Clinical features stay gated until reviewed.

## Comparisons

- **Hevy: untested.** Hevy cannot run on this Mac, so there is no side-by-side result and no claim that Shred is better.
- **Shred's side, measured** (`tests/matched-tasks.cjs`, browser at phone size, machine run): start the routine **1 tap**, three sets **3 taps** (weights come filled in), change a weight **1**, swap a lift **2**, resume after a reload **1** (sets kept, none doubled), finish **1**: **9 taps for the whole session**. Second workout with the same lift: **2 taps** to start and log a set, previous workout untouched. All 10 checks pass. Machine time is not human time; human timing is not measured.
- **To finish the comparison (QK, about 15 minutes, both apps on your iPhone):** do the same seven steps in Hevy and in Shred, count taps, time each with a stopwatch, note any lost or doubled set, then turn on Airplane Mode halfway and see what each app does on reconnect. The watch half waits for the Shred watch app.
- **WHOOP, Oura, MacroFactor: untested.** Not run on equal terms. No claim of being better is made.

## Pilot protocol (draft; nobody contacted)

1. 6–10 adults who agree in writing. Under-18s only for Performance Lab, with a parent's consent. Synthetic data until they agree.
2. Two weeks of normal use. No daily survey.
3. Once, at the end and away from the app: "What did the app understand about you?", "What did you have to repeat?", "Did anything feel intrusive or judgmental?", "What work did it save you?" Every question can be skipped.
4. Ask each person to explain one decision the app made, change it, and undo it. Record whether they managed.
5. Follow up with people who stop as well as those who stay. Never measure notification opens, time in the app or dependency.
6. QK decides who, when, and under which consent wording. That decision is his, and an ethics or clinical review may be needed.

## Founder retest list (on the phone, about 10 minutes)

1. Start a workout at 23:55, log a set after midnight, and check it stays in the same workout.
2. Quick start: type "no gym today, just a walk", then "my knee hurts". The first should give a walk; the second should not auto-start and should mention a physio.
3. As a new person: no optional question on day one. Next day: at most one.
4. Settings › "Don't ask me optional questions": no more questions.
5. Chat "please don't mention my weight": the weigh-in card disappears. Tap Undo and it comes back.
6. Chat "I just need you to listen": the reply has no tips or questions.
7. Longevity: the Genes "coming soon" tile sits after Family history.
8. Bloods: add an old (more than a year) ferritin result and check the card asks for a retest instead of giving a dose.

## Open blockers and decisions for QK

| Item | Severity | Who |
|---|---|---|
| Add the watch target in Xcode and test on a paired watch | High (watch feature) | QK at the Mac |
| ~~"I hate running" should swap runs~~ | Done (f51c0a5) | — |
| ~~Mind tab height; Nutrition day tag row~~ | Done (d7c1ecb) | — |
| Weekly question cap (`ASK_FLAGS.weekly`) | **Decided by QK, 13 Dec: keep one a day** (flag stays off) | — |
| Gain review rule (12 weeks, 5%) | **Decided by QK, 13 Dec: keep 12 weeks / 5%** | — |
| WHOOP / Oura / Garmin developer accounts | **Decided by QK, 13 Dec: leave for now** (Apple Watch first) | — |
| Dietitian review of nutrient records; clinical review of rehab and bloods wording | Review | Professional |

**Next highest-value improvement:** get the watch app onto a real watch and run the acceptance workout. This is the only phase-1 item code cannot finish alone.

## Rollback

- Phone: the merge session can reinstall v247 (`e707de1` on `claude/integrate`).
- Code: `git revert` the commits above one by one. Each is self-contained. Nothing is remote, so nothing needs undoing there.

## Progress ledger

- 13 Dec: sections 1–7 implemented and tested; watch phase 1 groundwork done; final run 336/336 unit, 95/98 browser on the first pass; e2e updated for the new day-one rule and rerun 372/372; the 2 remaining failures are also present on v247.
- 13 Dec, round 2 (QK: "install V248 and the tasks that are not done yet"): runs swapped after "I hate running"; Mind 2.48 screens; two-people-one-phone guard; journeys 7, 8, 10; Shred side of the matched tasks (9 taps). Hevy itself and the pilot need people and phones.
- 13 Dec, evening: v251 installed on QK's iPhone; vegetarian protein checks pass after the merge.
- Resume from: the watch target in Xcode (needs QK), then the Hevy half on QK's phone.
