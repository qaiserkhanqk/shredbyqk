# Client-journey brief (19 Dec 2026): evidence report

Written 20 Dec 2026. Branch `claude/journey-1219`, local only. Nothing was pushed, deployed, migrated or sent to anyone.
No experimental health feature was switched on and no safety rule was weakened. Where a test did not run, this report
says so.

Detail lives in the area reports: [trust](trust.md) · [plans](plans.md) · [training](training.md) ·
[nutrition](nutrition.md) · [longevity](longevity.md) · [Home](home.md) · [simulation](simulation.md) ·
[final simulation results](simulation/final-results.md)

## Start and end

- **Start:** 22d27c26, cache v307. This is the follow-up branch's merge. The brief's 28 checks (`QK-Client-Journey-Checks.mjs`,
  committed unchanged) gave **3 pass, 25 gaps** in both time zones.
- **End:** see `git log -1` on `claude/journey-1219`, cache **v308**. The 28 checks give **28 pass, 0 gaps** in Asia/Dubai and
  Asia/Karachi.
- Seven helpers did the area work: trust, plans, training, nutrition, longevity, Home and simulation. I merged them and
  fixed the conflicts and the defects the merge exposed (below).

## What the integration itself found and fixed

| Found by | Defect | Fix | Test |
|---|---|---|---|
| j-sim interim run | A man's own saved Cycle data was hidden by the new Cycle visibility rule (18 cases) | `ownCycleData`: people with their own records keep the row unless they hide it or are under 18 | journey-longevity (51) |
| 100,000-scenario run | "Did you train?" was still asked in the evening after Finish (2,344) or during a chosen pause (937) | The evening question reads the same pause and finish rule as the rest of the app | journey-integration 4–8 |
| 100,000-scenario run | Home said "Nothing is logged yet today" when the meal count was unknown (309) | That line now appears only when the count is known to be zero | journey-integration 1–3 |
| Reading the merge | Four screens still opened the assistant by clicking the retired chat button | They call `openAssistant()` directly | bloodsplan-ui 63, mood-ui 22, something-changed 20, retention-1215 13, talk-entry-ui 38 |
| Screen tests in Karachi | The rehab emergency-card test accepted only UAE numbers. The app correctly showed Rescue 1122 in Pakistan time | The test now expects the local number for the zone it runs in (stricter, not looser) | rehab-flow-ui, both zones |

## The 36 areas

Legend: **changed**, what this brief changed (with check numbers from the brief); **tests**, what proves it; **unverified**,
what no run here covered; **blocker**, what stands between this and a client using it.

| # | Area | Changed | Tests | Unverified | Blocker |
|---|---|---|---|---|---|
| 1 | Invite, referral, sign-in | One event per decision; returning link keeps an earlier "yes"; preview read-only (follow-up). Short sign-up path built, **off** | acq-decisions, entry-links, plan-short-path-ui 11 | Two real accounts on one phone | QK: turn `shortPlan` on? |
| 2 | Setup, preferences, language | After set-up the app goes to one destination, not up to four queued screens | journey-plans (A1) | Urdu for the new supplement tally falls back to English | QK: confirm post-setup order |
| 3 | Home, calendar, score rings | Daily name → date → one action → up to 3 measures; receipts; Start above the tab bar at 320, 375, 390 and 430 wide; new client sees an invitation, not empty rings; button, reason and destination from one decision (05) | home-journey-ui 63, home-final-ui 56, home-strip 27, home-order 45, check 05 | VoiceOver; a real phone | None |
| 4 | Plans, habits and time | Move works on today (01); a coach lock reaches the change sheet; accepted rest stops prompts (02); shorter plan caps the workout (03); opt-out honoured (04); no evening question after Finish or pause | journey-plans 89, journey-integration 8, checks 01–04 | Real phone | QK: barrier-question pacing [J] |
| 5 | Strength and classes | A workout is its id, not its date (08); two same-day sessions of a lift stay separate; poor camera view no longer holds weight back | journey-training 67, check 08 | Real camera | QK: [J] form thresholds |
| 6 | Running, GPS, hybrid | Done → Undo → Done gives one run; a GPS run and the plan tick count once | journey-training (R1, R2) | "Use the run I recorded" on a device with GPS | Reordering a double day: not started |
| 7 | Steps, walking and activity | Not reworked | walk-wins-ui 14 | Device overlap | Not assessed in depth |
| 8 | Recovery and training load | Finish uses one operation on both paths (07) | check 07 | Real phone | None |
| 9 | Camera, form and biomechanics | Form score uses judged reps only; no percentage when under half the reps were judged (09) | check 09, journey-training | Real camera and lighting | QK: confirm the half-the-reps [J] rule (87 simulated cases) |
| 10 | Athlete and Performance Lab | An approved sample keeps its "sample" marker, so it cannot stand down correctives or count as progress (11) | check 11, journey-longevity | Coach dashboard in a browser | None |
| 11 | Injury rehab and retest | An urgent warning answered "I understand" now holds training everywhere, not only rehab (10); physio requests carry revisions (follow-up) | check 10, trust browser test, rehab-flow-ui | Real phone | Physio: may a later clean answer self-clear an urgent sign? Wording review |
| 12 | Body scans and posture | Posture check placed in the single post-set-up order only | journey-plans | — | None |
| 13 | Meal entry and repeats | Receipt with Edit and Undo; "Log a meal" an equal choice; copy keeps the meal slot; a zero portion no longer counts (22) | check 22, talk-entry-ui, food.e2e | Batch Undo for a repeated meal not reworked | None |
| 14 | Voice, barcode and photo | Not changed (Snap stays gated to adults with the photo service) | — | — | None |
| 15 | Meal plans, eating out, fasting | One rule source for the diet plan (`dietplan.rulesOf`) | journey-nutrition 79 | `food.js` still builds its own copy (agrees, not refactored) | None |
| 16 | Calories, macros, 29 nutrients | One definition of a complete day (follow-up); eaten food excludes pending and deleted (24) | check 24, journey-nutrition | — | QK: does a portion with no calories count? (1,656 simulated cases) |
| 17 | Water, caffeine, supplements | No doses for an under-18 age band (14) or while breastfeeding (15); taken/skipped/not-marked tally | checks 14–15 | — | **QK: withhold doses when age or the health question is unanswered** (797 simulated cases show doses today) |
| 18 | Gut and digestion | Next idea and plate swaps respect exclusions (12, 13); one food id counts once (25); one Gut card | checks 12, 13, 25 | — | None |
| 19 | Bloods, metabolic, hormones | The plan reads the freshest result | journey-nutrition | — | None |
| 20 | Sleep and wearable recovery | Home's Sleep tile reads recorded nights (18) | check 18 | Monthly report and Mind still pick one source per period | QK: typed or recorded night wins? (1,073 simulated cases) |
| 21 | Pulse, HRV, body check | One watch reading and one camera reading no longer make a trend (21) | check 21 | — | None |
| 22 | Longevity, Fitness age, trends | An urgent eye or ear answer comes first (16); weekly totals exclude demo work (23) | checks 16, 23 | — | None |
| 23 | Cycle and life stage | One visibility rule everywhere (19), keeping people's own data | check 19, journey-longevity | No screen yet sets "Hide Cycle" | QK: where the Hide control lives |
| 24 | Mind, mood, immediate help | A declined tool is not offered again; opened, completed and helped are recorded separately; "Help me decide" asks one question | journey-plans (A2–A4) | Real phone | None |
| 25 | Focus, brain health, games | Lighter-day outcomes treat an unlogged day as unknown, not "not done" (06) | check 06 | — | None |
| 26 | Sukoon, Quran, prayer, Ramadan | Not changed. The optional daily name of Allah stays at the top of ordinary Home | home-final-ui | — | None |
| 27 | Face and skin routine | An unticked "keep the photo" stays unticked (A1) | trust (face-scan test) | — | None |
| 28 | Hair and scalp | Answers kept on redraw; doctor line shows with the red-flag tick; a crown photo counts as activity (20) | scalp-ui, check 20 | — | None |
| 29 | Mouth, eye and ear symptoms | Urgent first; saved answers show their date (17) | checks 16–17 | — | None |
| 30 | Family history and genetics | Not changed | — | — | None |
| 31 | Assistant and coach support | One "Talk to QK" entry; the assistant labelled "the app's automated assistant, not a person"; coach messages kept apart; chat button no longer covers Mind | talk-entry-ui 38 | VoiceOver; "Talk out loud" on a phone | None |
| 32 | Device connection and sync | Deleting device data honours its scope; set sync with revisions (follow-up) | journey-training (H1), setsync | Apple Health / Health Connect on a phone | Migrations on a test project (follow-up) |
| 33 | Daily wins, leaderboards, prizes | Weekly totals exclude demo work (23); rows use the community clock (follow-up) | check 23 | — | QK: a partial-food day on the leaderboard |
| 34 | Weekly, monthly, coach reports | Finish summary from one operation | journey-training | Monthly report sleep source (see 20) | None |
| 35 | Retention, reminders, pause, exit | Finish identical on both paths (07); no prompts after Finish or during a pause | check 07, journey-integration | Real reminders on a phone | QK: should check-in reminders also pause? |
| 36 | Settings, data, backup, recovery | "Forget health data" is one function; ownership and restore race fixed (follow-up) | journey-training, owner tests | Restore on a phone | QK: per-account consent switches |

## Control inventory and tap counts

- **Static inventory** (`tools/ux-audit/inventory.mjs`, index.html and coach.html): 564 controls before and 564 after. The
  one change: the ghost "Log one meal instead" became the equal choice "Log a meal". The new Home parts (receipt,
  measures strip, Undo) are drawn at run time, so only the runtime audit below sees them.
- **Runtime inventory and performance** (`npm run audit:ux`, the same fixture and machine, baseline then this branch,
  20 Dec 2026; full files in [runtime-audit/before](runtime-audit/before/) and [runtime-audit/after](runtime-audit/after/)):

  | | Before | After |
  |---|---|---|
  | Controls reached in the running app | 917 | 910 (the retired chat bubble is gone) |
  | Controls with a finding | 4 | 2 |
  | Findings (P2 / P3) | 4 / 4 | 1 / 3 |
  | Keyboard stops counted | 1,912 | 1,863 |
  | Cold start to interactive (median of 5) | 504 ms | 514 ms |
  | Long-task time during start | 165 ms | 166 ms |
  | Tab switch, settled (Train / Food / Longevity / Mind / Home) | 33 / 19 / 31 / 19 / 37 ms | 31 / 22 / 31 / 20 / 38 ms |
  | Requests that wrote anywhere off the phone | 0 | 0 |

  Gone with this branch: the chat bubble's two findings (it is retired) and the Mind tab's two. Speed is unchanged within
  run-to-run noise (about 10 ms on start). Left: two screens the router never shows (old aliases, P3), one clipped label
  in the coach's squad queue (P3), and **one P2 that is a false alarm**. The audit reports no focus ring on "Talk to QK",
  but Tabbing to it in the browser draws a 2 px outline (checked directly: none blurred, solid 2 px focused). The
  audit's unfocused snapshot is the likely error; the app is unchanged.
- **Real tap counts** (measured by the sign-up helper in the browser, physical route):

| Path | Taps to Home |
|---|---|
| Full sign-up (shipped default) | 11 |
| Short path (`shortPlan` on; ships off) | 7 |
| Try something now → Strength → 20 min | 3 to Start |
| Log a meal from Home | 1 to Nutrition search |

## Screenshots

`shots/before/` and `shots/after/`, synthetic people only:
- Home fixtures F1–F6 and receipts R1–R2.
- Screen sizes 320×568, 375×667, 390×844 and 430×932.
- 200% text and right-to-left.

## Tests

| Suite | Asia/Dubai | Asia/Karachi |
|---|---|---|
| The brief's 28 checks | 28 / 28 | 28 / 28 |
| Logic (`test:unit`, 499 files incl. the new journey-integration) | **499 / 499** | 497 / 499: the 2 left are study tests that run only in Dubai time by design |
| Screens (`test:e2e`, 138 files), full run | 135 / 138 | 136 / 138 |
| The failures, rerun alone after fixes | all pass | all pass |

What the screen failures were, and what changed:

- **Longevity journey test** (both zones): after the Home merge the eight tiles sit behind "All scores", and the test
  tapped a hidden tile. The test now opens All scores first, as other tests already do (882b8031). 12 / 12 in both zones.
- **Workout complete, 3 checks** (both zones): a test fixture moved old sets 18 days back but left the workout day they
  carry as today, so the summary (one workout by its id, check 08) showed that old workout (60 kg). The fixture now moves
  both together (206f2591). The checks are unchanged. Found by reproducing it outside the test; the app rule is the
  intended one (`tests/journey-training.test.mjs` asks for an earlier workout of the same day by its id).
- **Fitness Age heart-rate prefill** (both zones): showed 77 instead of 72 in the three runs made while other browser
  tests were running at the same time; passed in all three quiet runs. The stored readings and the app's calculation
  were checked and are right (72). The cause of the race is **not identified**; it is listed under Open items.
- **Entry links** (Dubai, full run only): passed alone. Load-related.
- `e2e.cjs` after both fixes, alone: **374 / 374 in Dubai and 374 / 374 in Karachi**.

Not run (they need a live server or a phone): `cloud-e2e.cjs`, `tests/ios/run-iphone.mjs`. Both were updated for the new
Home wording.

## Simulation (100,000 scenarios)

Full detail: [final results](simulation/final-results.md). The scenarios are 70% female; the seed is fixed. Expected
outcomes were written before any candidate ran, and the baseline gives the same checksum on every run.

| Build | Scenarios failing any rule |
|---|---:|
| Baseline (22d27c26) | 50,812 |
| All helpers merged | 6,473 |
| After the integration fixes | **2,883** |

Conflicting decisions went from 7,466 to 0. Each of the 2,883 that remain has a single named cause:
- A QK decision: no-calorie portions, typed vs recorded sleep, supplement doses before questions are answered, and the
  half-the-reps form rule.
- One instrument mismatch, where the suite mutes a question key the app never uses.

These are synthetic people. The run shows how the code decides, not how real clients will behave.

## Grades

Each grade states its criterion and the evidence. 9.5 is the aspiration, not a claim. Where nothing measured a
dimension, it says **unverified**.

| Dimension | Criterion | Evidence | Grade |
|---|---|---|---|
| Consistency | Every screen shows the same decision for the same facts | 28/28 checks in both zones; conflicting decisions 7,466 → 0 over 100,000 scenarios | 9 (synthetic only) |
| Reliability | The right outcome across histories, zones and corrections | 50,812 → 2,883 failing scenarios, every remainder explained; logic tests 499/499 | 8.5 (screen and phone runs pending) |
| Safety | Holds, age and urgency rules apply everywhere | Checks 10, 14–16; urgent wording unchanged | 7.5, until QK decides doses for unknown age or unanswered health questions |
| Evidence quality | Only valid, owned, confirmed records count; uncertainty is shown, not hidden | Checks 11, 22–25; form coverage; sample marker | 8 (no-calorie portions undecided) |
| Simplicity | One clear next action; fewest steps to useful work | Home has one action above the bar at all four sizes; meal 1 tap; sign-up still 11 taps by default (target: 3 decisions + preview) | 7 (no real people measured) |
| Personalization | Suggestions learn only with permission and evidence | Learning stays silent by design (`LEARN_FLAGS.suggest` off) | **unverified** |
| Real usability | People find and complete the task unaided | Pass D has not happened | **unverified** |

## Pass D (a plan only)

The brief's counterbalanced usability round needs real people and comes after the blockers. Below is the plan, as a
plan. Nothing in it has been run.

Who:
- 10 people per layout.
- First-time and returning clients, older adults, Urdu and English speakers, people without a watch, a busy
  professional, an athlete, rehab, and privacy-sensitive use.
- Synthetic profiles for urgent or sensitive cases.

How:
- Default and enlarged text, plus one low-end Android phone.
- The seven tasks in the brief's table, each with its acceptance target. Example: 9 of 10 find today's action, unprompted,
  in five seconds.
- Ask "What would you do next?" before any hint.

What to record:
- Denominators, plus median and 90th-percentile time.
- Backtracks, corrections and confusion.

## Switches and rollback

- **Switches:** `shortPlan` off, `LEARN_FLAGS.suggest` false, `CYCLE_AUTO_LIGHTER` false, the confirmation experiment
  off.
- **Migrations:** none in this brief. The follow-up brief's two migrations are separate and not applied.
- **Rollback:** every helper's work arrived as one merge commit, so any area can be reverted with
  `git revert -m 1 <merge>`. Reverting the whole branch returns the cache to v307; the service worker clears the old
  cache on update. No stored data changes shape. New fields (`opps.pause` reads, `goalNext`, receipt state) are ignored
  by older code.

## Needs a person

- **Device:** VoiceOver on Talk to QK and Home; "Talk out loud"; camera form checks; GPS run; Apple Health / Health
  Connect delete; reminders after a pause.
- **Coach:** dashboard food block and the Performance Lab sample in a browser.
- **Clinical / physio:** self-clearing an urgent rehab sign; the new gate wording; rehab reminders after a warning.
- **QK:** the decisions in the table above.

## Open items

- **Fitness Age heart-rate prefill under load:** in `tests/e2e.cjs`, the box showed a newer tap reading (77) instead of
  the lowest camera reading (72) only while other browser tests ran at the same time. Quiet runs pass. Next step: rerun
  with a trace on a busy machine to see what fills the box before the screen's own render.
