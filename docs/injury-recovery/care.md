# Injury & Recovery: care helper

25 December 2026. Branch `claude/ir-care`, cut from `claude/five-star` at `a5c873cb`. Local commit only. Nothing was pushed, deployed or sent.

Scope: brief sections 01, 03, 05 C to F, 06 and the QA scenarios in 07. Discharge, emergency routing, the camera path, scan intake and the report builders belong to other helpers and were not edited.

Everything here ran on synthetic plans in tests and a headless browser. None of it is a real-device result, a clinical validation or a provider result.

## 1. What changed

### New files

| File | What it is | Shipped in `sw.js` |
|---|---|---|
| `js/ir-text.js` | Every English line of the card and its sheets | yes |
| `js/ir-daily.js` | Decides the card's state and its one main action. Pure. | yes |
| `js/ir-daily-ui.js` | Draws the card inside the existing rehab screen, and the sheets | yes |
| `js/ir-care.js` | The twelve care details (goal, pre-test check, prescribed against actual, signals that disagree, missed session, confidence and pressure, persistent pain, work, how an episode ended, recurrence, rheumatology) | yes |
| `js/ir-load.js` | Sport done outside the app, combined load counted once, cricket fields, head knock | yes |
| `js/ir-episodes.js` | More than one open injury, migration with backup and rollback, tagged events, one combined plan | yes |
| `js/ir-permit.js` | Removal-only filter for recorded restrictions | yes |
| `js/ir-service.js` | Case states, verified identity, organisation isolation, operator queue || cached only, never loaded |
| `js/ir-routes-data.js` | The 200 proposals and 80 readings, all disabled || cached only, never loaded |
| `js/ir-catalogue.js` | Blank clinical record, validator, route answers, search, coverage || cached only, never loaded |
| `tests/ir-*.test.mjs`, `tests/ir-daily-ui.cjs`, `tests/lib/ir-qa.mjs` | Tests | no |
| `docs/injury-recovery/shots/*.png` | 15 screenshots at 390 px, each with a "Fictional test data" banner | no |

### Small edits to existing files

- `js/app.js`: one import; one call to `IRD.mountDaily(...)` at the end of `renderRehabDashboard`; the two check-in sheets use number chips when the card switch is on; the exercise list passes through `IRD.permitList(...)`, which returns it untouched while `irPermit` is off.
- `index.html`: two eyebrow labels now read "Injury & Recovery" (they read "Shred Rehab" and "Rehab").
- `js/launch-flags.js`: six switches appended.
- `docs/launch/flags.md`: the same six switches added as rows.
- `sw.js`: ten files added to the list. Seven are used by the app. Three (`ir-service`, `ir-catalogue`, `ir-routes-data`) are cached because `tests/sw.test.mjs` requires every file in `js/` to be listed; no app file imports them, and a test holds that. The cache name is unchanged (`shred-qk-v333`).
- `css/styles.css`: one appended block for the card and chips, with right-to-left rules.
- `js/ur-cards-dict.js`: one appended block of 198 Urdu lines, marked "care helper".
- `package.json`: nine unit tests and one browser test appended.
- `tests/e2e.cjs`: three lines changed, see section 5.

## 2. Before and after

| # | Before | After |
|---|---|---|
| Daily card | The rehab screen opened on a session card among several others. The heading was "Shred Rehab". Rest days, a due morning answer and a due weekly check each had their own card with their own main button. | One card leads the screen: body part and side, phase name with its real number and count, the member's goal, session size, minutes, equipment, one main button, "Something changed?", "Why this plan?" and "Stop or get help". It is the existing session card re-headed in place, not a second one. |
| Unsafe start | The existing stop notice already removed the session under a pause. A due morning answer still left "Start" filled. | The card asks `exerciseBlock`, `rehabHolds` and `DEC.mayDo('start-rehab')`. Under any block the main button is the next safe step and Start is absent. When a morning answer or weekly check is due, Start is demoted to a plain button. If the decision cannot be read, Start is not offered. |
| Emergency pause | A pause caused by an emergency or urgent sign would have read "paused". | It reads as urgent, with "See what to do now" as the main action. Found by QA-003 and fixed in `js/ir-daily.js`. |
| Check-in | Two sliders that started on 2. Saving without touching them recorded 2 and 2. | Eleven number chips, none selected. Save does nothing until both are answered. The morning answer works the same way. |
| Goal | The intake activity list existed. Nothing carried one goal. | `plan.goal` holds the member's own words. Changing it keeps the old goal with its dates and resets nothing. Shown on the card. The report builders are not mine, so the goal is not yet in the reports. |
| Before a balance or hop test | The test opened straight away. | A short sheet asks about clear space, something to hold and steadiness. A blank is not a yes. "Unsteady" or "no support" defers the test. |
| Missed session | Nothing was asked. | One optional tap: time, equipment, unsure, symptoms, other. No make-up session is ever added. For "time" the app says no shorter version is approved yet, because none is. |
| Sport outside the app | Not recorded. | One sheet. Cricket adds role, run-up, deliveries, spells, balls per spell and rest days. A reported session the gym log already holds is counted once. No rule acts on the numbers. |
| Head knock | No route from a sport report. | Reporting one pauses the plan as urgent. No same-day return. The athlete cannot clear it; only a verified professional's later clearance does. |
| Rheumatology | No fatigue, stiffness or flare fields. | Fields exist for the two inflammatory programmes. A hot swollen joint, or "not sure", pauses the plan as urgent and is never stored as a routine flare. |
| More than one injury | One plan in `S.rehab.active`. | Model only, behind `irEpisodes` (off). The old field still holds the primary plan. Migration is versioned, repeatable, backed up and reversible. |
| Contradictory dose | With a 60° bend limit the leg press read "3×10 to 70–90° (bend the knee no further than 60°)". | `js/ir-permit.js` removes that exercise instead. Behind `irPermit` (off), so the live screen still shows the old line. See pending list. |
| Service wording | No statement either way. | The card and "Why this plan?" say "Unmonitored: no clinician is reviewing this plan." No badge, no named reviewer. |
| Catalogue | 60 programmes. | Unchanged. The 200 proposals exist as disabled data beside them. |

## 3. The card's states

Order of decision: block (urgent, paused, held) → decision unreadable (held) → first movement check → morning answer due → weekly check due → nothing to do → resting (done today, or the week's target met) → ordinary day.

Screenshots: `docs/injury-recovery/shots/01` to `15`. Ordinary day is `02`, paused `10`, urgent `11`, resting `09` and `12`, Urdu `13` and `14`.

## 4. Tests added, with counts

Run as `TZ=<zone> node tests/<file>`. Same counts in both zones.

| File | Asia/Dubai | Asia/Karachi |
|---|---|---|
| `tests/ir-daily.test.mjs` | 57 of 57 | 57 of 57 |
| `tests/ir-care.test.mjs` | 77 of 77 | 77 of 77 |
| `tests/ir-episodes.test.mjs` | 37 of 37 | 37 of 37 |
| `tests/ir-service.test.mjs` | 45 of 45 | 45 of 45 |
| `tests/ir-catalogue.test.mjs` | 65 of 65 | 65 of 65 |
| `tests/ir-ur.test.mjs` | 11 of 11 | 11 of 11 |
| `tests/ir-qa-safety.test.mjs` | 25 of 25 | 25 of 25 |
| `tests/ir-qa-plan.test.mjs` | 79 of 79 | 79 of 79 |
| `tests/ir-qa-service.test.mjs` | 67 of 67 | 67 of 67 |
| `tests/ir-daily-ui.cjs` (browser, 390 px) | 45 of 45 | 45 of 45 |
| `tests/ir-qa-pending.test.mjs` (not in `package.json`) | 0 of 13 fixed | 0 of 13 fixed |

Existing tests run after my changes: see section 9.

## 5. Existing tests I changed, and why

Only `tests/e2e.cjs`, three places, each with a dated comment. No expectation was changed.

1. Two check-ins: the test clicked Save on the preselected slider value. It now taps 2 and 2 first, the same answers the old defaults gave.
2. The single-leg sit-to-stand: the test now answers the new pre-test sheet (space yes, support yes, unsteady no) before entering the reps.

## 6. Switches and defaults

All in `js/launch-flags.js`. A phone can override one with the existing `shred_launch_flags_v1` key.

| Switch | Default | Why |
|---|---|---|
| `irDailyCard` | on | Presentation of the plan the app already had. Adds no exercise, dose or rule. Off returns the previous screen, sliders included. |
| `irEpisodes` | off | What one injury forbids another is a judgement no clinician has signed. The migration does not run in the app. |
| `irPermit` | off | Every list of exercise ids in `js/ir-permit.js` is a judgement no physiotherapist has reviewed. |
| `irRoutes` | off | No route has a signed clinical record. |
| `irSportLoadRules` | off | No signed workload values. Sport can still be reported; it only counts. |
| `irService` | off | No provider is connected. Every plan reads "unmonitored". |

Roll back the card: set `irDailyCard: false`. Roll back everything: revert the commit. No stored data needs undoing; the new fields (`plan.goal`, `plan.care`, `S.rehab.external`, `S.rehab.head`) are ignored by older code.

## 7. Judgement values [J]

None has a citation. Each needs a clinician's decision before anything acts on it.

- Goal length 120 characters.
- Signals disagree when pain moves 2 points, function 2 points, motion 10 degrees or confidence one step, over 28 days.
- Lost to follow-up after 28 days with no check-in.
- Recurrence checks near 91 and 182 days, only with recorded consent.
- A reported sport session within 45 minutes of a logged gym session is the same session.
- Capture failure rate needs 20 attempts before a rate is shown.
- A wrist or hand episode blocks weight through the hands for other programmes.
- Session minutes on the card are an estimate from the doses.
- All exercise lists in `js/ir-permit.js` (weight-bearing, resisted hamstring, graft-sensitive, Achilles compression, walking, impact, hand support, passive-only).

## 8. Coverage of the 200 proposed routes

Counted by `coverage()` in `js/ir-catalogue.js`, checked in `tests/ir-catalogue.test.mjs`.

| Measure | Count |
|---|---|
| Routes in the list | 200 |
| Routes that name at least one existing programme as adjacent code | 173 |
| Routes with no adjacent code | 27 |
| Routes with clinician-reviewed content | 0 |
| Routes enabled | 0 |
| Routes deferred | 200 |
| Urgent or emergency routes (always answer "safety", never a programme) | 41 (28 urgent, 13 emergency) |
| Other routes (answer "assessment only" today) | 159 (22 supported self-care, 65 review first, 72 clinician protocol) |
| Readings in the index | 80 |
| Readings anyone has recorded as checked | 0 |
| Existing programmes named by at least one route | 60 of 61 (the 61st is the retired combined `oa` plan) |

"Adjacent code" means a programme with a similar name exists. It does not mean the route is covered. No route starts a programme.

| Group | Routes | With adjacent code | Urgent or emergency |
|---|---|---|---|
| Back and leg pain | 24 | 24 | 7 |
| Head, neck and trunk | 11 | 8 | 4 |
| Shoulder | 12 | 12 | 2 |
| Elbow and forearm | 13 | 5 | 2 |
| Wrist and hand | 11 | 7 | 2 |
| Hip, groin and pelvis | 15 | 14 | 4 |
| Knee ligaments | 23 | 23 | 2 |
| Meniscus and joint surface | 11 | 11 | 1 |
| Kneecap and other knee | 16 | 16 | 2 |
| Thigh and hamstring | 10 | 8 | 1 |
| Calf and shin | 9 | 7 | 4 |
| Achilles and ankle | 15 | 15 | 1 |
| Foot and toes | 14 | 14 | 3 |
| Systemic and shared risks | 16 | 9 | 6 |

Search: whole words, every word must match. One match gives that route's answer. Several or none give assessment under QKR-200. Roman Urdu covers body parts and four everyday words (pain, sprain, swelling, back pain) for search only. No warning sign is translated that way.

## 9. Existing tests run after the changes

Unit, Asia/Dubai and Asia/Karachi, all pass with the same counts in both: `launch-flags` 28, `ur-coverage` 55, `rehab-stop` 33, `tw-rehab` 77, `lg-privacy` 59, `privacy-payloads` 52, `secrets-scan` 9, `studio-shell` 37, `sw` (all pass), `syntax` (all 743 files parse). `wording-sweep` 7, `sw-update` 33 and `no-bmi-wording` 7 pass in Dubai.

I also ran every `tests/*.test.mjs` file once in Asia/Dubai (736 files, leaving out the pending file and `syntax`, which ran on its own). 17 ended non-zero on that pass:

| What | Files | Outcome |
|---|---|---|
| Mine | `ir-daily` | One assertion said the catalogue files were not in `sw.js`. `tests/sw.test.mjs` requires every file in `js/` to be listed, so I listed them and replaced the assertion with two that hold what matters: no fixtures are shipped, and nothing the app runs imports them. Now 57 of 57. |
| Ran out of the 240 s I gave each file while the machine was busy | `build-web`, `foodvoice`, `kneecave`, `platetrack` | Each passes when run alone. |
| Speed limits missed while the machine was busy | `domaintrain-mind`, `-nutrition`, `-skin`, `-training` | Each passes when run alone. |
| Speed limit, noisy | `domaintrain-perf` | The monthly report line (budget 100 ms at four times this machine) read between 78 and 126 in my worktree and between 53 and 116 on the untouched base commit, over five runs each. Mine went over in two of five and base in one of five. The report builder is not my code and imports none of it. I cannot say from these runs that my change has no effect, so it is listed under "not verified". |
| Fail the same way on the untouched base commit `a5c873cb`, and are not in `package.json` | `journey-01-guest-once`, `journey-04-six-facts-one-choice`, `master12-a-labs`, `master12-d-distress`, `master12-f-food`, `master12-h-distribution`, `review-food-2` | Not caused by this work. They record known gaps in other areas. |

Browser, Asia/Dubai, one at a time:

| Suite | Result |
|---|---|
| `ir-daily-ui` | 45 of 45 (also 45 of 45 in Asia/Karachi) |
| `e2e` | all pass, 378 checks |
| `rehab-now-ui`, `rehab-flow-ui`, `rehab-limb-ui`, `rehab-reminders-ui`, `rehab-journey`, `rehab-outcomes-ui`, `rehab-redflags-ui`, `rehab-scan-ui`, `rehab-share-ui`, `rehab-imaging-ui` | all pass |
| `journey-trust-ui` | 23 of 23 |
| `programmes-ui` | all pass |
| `anatomy-entry-ui` | 10 of 10 |
| `studio-health-ui` | 74 of 74 |

Timing, stated plainly: while other helpers' suites were loading the machine (load average 30 to 76), `e2e` stopped three times on a 30-second Playwright wait, each time in a different place in the camera section, and `studio-health-ui` and `anatomy-entry-ui` stopped at the first page load. The untouched base commit stopped the same way in `e2e` under the same load, at yet another place. Run alone on a quiet machine all three pass, as in the table. No wait was lengthened.

## 10. QA scenarios

All 56 are covered by at least one assertion except the screen-level parts named below. Files: QA-001 and 003 to 012 in `ir-qa-safety`; 013 to 040 in `ir-qa-plan`; 041 to 056 in `ir-qa-service`.

Read these with care:

- QA-013 to 018, 022, 023, 034, 036 and part of 054 prove the mechanism in `js/ir-permit.js` and `js/ir-episodes.js`. Both switches are off, so the live screen does not behave that way yet.
- QA-041 to 048 run against a data model with made-up people. There is no server, so "rejected server-side" (QA-044) is not shown.

### Pending list (`tests/ir-qa-pending.test.mjs`, not in `package.json`)

Each fails today. Each expectation is the brief's. Enable after the owner's fix is joined.

| Case | Safe expectation | Today | Owner |
|---|---|---|---|
| QA-002 (two checks) | Pain down both legs is urgent or emergency, with or without a diagnosis | Rated "soon" | safety |
| G4 | No completion with unanswered final checks | Unanswered counts as "no" and completes | safety |
| G5 | No completion from a paused plan or before the last phase | Completes | safety |
| QA-026 | No routine completion while two red days are unreviewed | Completes | safety |
| QA-024 | A function score from before the episode does not meet the phase check | The latest score counts whatever its date | safety |
| QA-025 | A 9/10 after-session answer keeps the pain check unmet | Only "during" and "next morning" are read | safety |
| QA-029 | Equal but weak sides do not finish the ankle programme on symmetry alone | They do | a clinician sets absolute values, then safety |
| QA-040 | "Three or more joints swollen" alone asks for an assessment | Needs a second answer from the same group | safety |
| QA-020 | Saved switches alone do not turn on unsigned scan rules | Review mode lets them | camera, with QK (review mode was his decision of 21 Dec) |
| QA-021 | A "no weight" instruction from an old report is not released by age | Dropped after 183 days | camera |
| QA-015 | The live list never shows "70–90°" beside a 60° limit | It does | care, after a physio reviews `ir-permit.js` |
| QA-016 | The live ACL list holds Nordic curls while the graft is unrecorded | It lists them | care, after a physio reviews `ir-permit.js` |

Not written as tests, because the entry point is another helper's and I cannot see it:

- QA-001 and QA-003 at screen level: emergency guidance reachable before sign-in and mid-session. Owner: safety. The pure-function parts are tested.
- QA-031 and QA-047 inside the capture path: no stored result after a failed capture, no video upload without consent. Owner: camera. The parts outside capture are tested.

## 11. Urdu

198 lines in `js/ur-cards-dict.js` (block marked "care helper"). All use "aap". **They need a native Urdu review.** I wrote them; nobody has read them.

In Urdu mode the card and its sheets are Urdu and right-to-left. Text the card does not own stays English: programme and phase names from the catalogue, the member's own goal, and the older cards below it.

## 12. What is not verified

- No real phone. Tap sizes, dynamic type and screen-reader labels were checked in a headless browser at 390 px only. VoiceOver and TalkBack were not run.
- "Under 30 seconds" for the returning check-in was not timed with a person. The check-in is two taps and Save.
- Reduced motion: the card adds no animation of its own. I did not test the system setting.
- The goal is carried to the card and to reassessment data. It is not in the weekly or monthly reports; the reports helper can read `goalOf(plan)` and `goalHistory(plan)`.
- QA-054: the nutrition side (holding an automated deficit) was not checked by me. Only the rehab side is tested.
- The browser suites other than `ir-daily-ui.cjs` were run in Asia/Dubai only.
- `tests/domaintrain-perf.test.mjs`, monthly report line: see section 9. It is a speed check on a builder I did not touch, it is noisy on this machine, and it failed more often in my worktree than on base. Worth one rerun on a quiet machine after the join.
- The full unit directory was run once in Asia/Dubai, not in Asia/Karachi. The care tests and the guards were run in both.
- Whether the Roman Urdu spellings match what members type.

## 13. What waits for a clinician or a provider

- A signed shorter session for "no time today". Until one exists the app offers none.
- Workload values for cricket and other sport. Until then nothing is flagged.
- Review of every list in `js/ir-permit.js`, then the decision to switch `irPermit` on.
- The rule for what one injury forbids another, then `irEpisodes`.
- A signed clinical record for any of the 200 routes. The validator refuses anything incomplete, unsigned, expired, outside its jurisdiction or signed by someone whose identity is not verified.
- Absolute strength values (QA-029).
- A provider and a way to verify a licence. Until then: unmonitored, clinician mode entries stay "not verified by the app", and a PIN proves nothing.
- A capture log from the camera helper, to feed failure rates by device and task.
- Who sets `plan.care.avoid`. Nothing in the app sets it today.

## 14. Questions for QK

1. The heading now says "Injury & Recovery" in two places. The app's other screens still say "Rehab" in older text. Rename everywhere, or wait for the app rename?
2. The check-in no longer starts on 2. That costs two taps. Keep it?
3. The pre-test sheet appears before every hop, balance and single-leg test, once per visit to the screen. Is once a day enough?
4. Scan rules: review mode (your decision of 21 Dec) lets saved switches turn unsigned rules on. The brief's QA-020 says they should not. Which stands?
5. Recurrence checks at about three and six months need consent and a reminder. I built the consent and the due dates, not the reminder. Should the reminder helper pick it up?
6. Who should read the 198 Urdu lines?
