# QK 4.7–4.8 brief: change log (branch `claude/studio-47`, from `claude/studio` 2b12b641, cache v309)

One entry per defect: the reproducing case, root cause, files, before/after, commands and rollback.
"Before" runs use a detached copy of 2b12b641; "after" runs use this branch. Browser runs are headless Chromium
emulation, not device results. Synthetic people and answers only.

Commands (from the worktree root):
- Unit: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/<file>.test.mjs`
- Browser: `NODE_PATH=… TZ=Asia/Karachi node tests/<file>.cjs` (before: add `SHRED_ROOT=<baseline copy>`)

## B1-1 · Mood check: support only after saving, and reassurance beside a self-harm answer

**Reproducing case.** Shipped defaults (Studio + short sign-up). Mind › Brain and mood check › Mood (9 questions).
Tap "Several days" on question 9 with every other question blank: nothing appears. Answer 0 to questions 1–8 and 1 to
question 9, then "See my result": the toast says "Your answers show little low mood over the last 2 weeks." and the tile
says "Low range". Reload: no support on screen.

**Root cause.** `js/braincheck-ui.js` called `needsSupport` only inside `save()`, after `addMood` and `persist()`, so
a blank question or a failed save meant no support; the toast, tile and plan came from the total score
(`meaning`, `BAND_WORDS`, `brainPlan`), which knows nothing about item 9. Open answers were module state that survived a
change of account.

**Fix.** `needsSupport` is checked on every answer tap; support shows before saving and stays for the visit (an edit
back to 0 never withdraws it); a saved PHQ-9 with item 9 above 0 in the last 14 days keeps it on screen. `meaning(form,
r, answers)` returns support-first words instead of any routine line; tiles use `tileState` ("Support offered: see Help
now"); `brainPlan` adds "Talk to someone" and a soon-to-a-doctor line; `mood.distressed` treats it as a hard day (no
streak pressure). A failed save keeps the answers in memory and says so. Sign-in/out and a different `ownerUid` clear
the open answers and the box. Questionnaire wording and scoring are unchanged (tested: total 1, band "none").
Urgency is never inferred: the words always offer both the urgent and the non-urgent route.

**Files.** `js/braincheck.js`, `js/braincheck-ui.js`, `js/mood.js`, `js/app.js` (two reset calls),
`tests/braincheck.test.mjs` (+3), `tests/braincheck-ui.cjs` (new, 21 checks, default flags), `package.json`.

**Before → after.** `tests/braincheck-ui.cjs` on 2b12b641: 10 FAIL then a time-out (support box never appears).
This branch: 21 passed, 0 failed, in Asia/Karachi and Asia/Dubai. `tests/braincheck.test.mjs`: 2 new checks fail on
the baseline (reassurance, saved entry), 12/12 pass after.

**Not done here (needs people).** A qualified mental-health clinician must review the wording and the route before client
use: form at `docs/review/qk47/mood-check-clinician-review.md`. Urdu wording of the support box is not yet written
(the box is English; Help now has the Urdu numbers line via `crisisLine('ur')` elsewhere).

**Rollback.** `git revert <this commit>`; no stored data changes shape (saved entries already kept `answers`).

## B1-2a · Cycle: a default switch or a "yes" to tracking was treated as research permission

**Reproducing case.** New woman, says yes to period tracking, logs one period, never asked about research. On
2b12b641 `readFlags()` returns `patternInsights`, `symptomForecast`, `temperatureResearch`, `temperatureEstimate`,
`lhTests` and `learnedSleepTiming` all `true` (QK's 18 Dec "switch on everything"), and `js/cycle/ui.js` renders the
research cards from those switches alone (`f = flags()`): e.g. the "Band-adjusted estimate · research" card appears
with no research question ever asked.

**Root cause.** One set of switches meant both "this build has the feature" and "this person agreed"; the consent
record (`s.consent`) had scopes for wearable, reminders and LH tests but no research permission.

**Fix.** `s.consent.research` (ISO time or null) with logged changes `research:on | research:declined |
research:withdrawn` (`js/cycle/model.js setResearchPermission`). `js/cycle/flags.js` adds `RESEARCH_FLAGS`,
`researchState(s)` → `new | yes | declined | withdrawn` and `forPerson(flags, s)`, which turns every research feature
off unless the state is `yes`. Cycle settings show "Research features · not asked yet / allowed / you said no / you
withdrew" with Allow and Withdraw buttons. Withdrawing turns the features off and keeps her period and symptom logs.
Existing records with no `research` key read as `new` (off, offered). Build switches are unchanged.

**Files.** `js/cycle/flags.js`, `js/cycle/model.js`, `js/cycle/ui.js`; new `tests/cycle-research-consent.test.mjs` (14
checks: new, existing, declined, withdrawn, records kept). Changed expectations, dated 21 Dec 2026: four browser files
(`cycle-ui-adjust`, `cycle-ui-adjust-freshness`, `cycle-ui-regressions`, `cycle-ui-summary-lh`) now grant research
permission through the new button before expecting a research card; `cycle-ui-adjust` also checks that the switch
alone shows nothing. No safety assertion was weakened.

**Before → after.** New unit file: not runnable on the baseline (no permission exists). Browser: on this branch the
four files pass (summary-lh ALL PASS, adjust 9/9, adjust-freshness 8/8, regressions ALL PASS); companion 13/13 on both
builds. All 40 cycle unit files pass.

**Rollback.** `git revert`; the extra `research` key is ignored by older code.

## B1-3 · Workouts: one warm-up set made a planned day "completed"

**Reproducing case** (`tests/workout-done-b13.test.mjs`). Plan Mon/Wed/Fri. Monday 14 Dec 2026: one squat set of
20 kg × 5 marked warm-up (`type: 'W'`), nothing else. On 2b12b641 `OPP.range` says Monday `completed`, `done: 'app'`,
and `OPP.summary(...).completed === 1`. Also wrong on the baseline: a working set with no finish, an explicit partial,
a safety stop, a deleted session, an unrelated run or a watch run all gave `completed`; a self-report showed as `app`;
an adjusted completion lost its "lighter" mark; "today, sets but no finish" offered no Resume. 17 of 28 checks fail.

**Root cause.** Two shortcuts read raw activity instead of the evidence rule: `js/opportunity.js sourceOn` returned
`'app'` for ANY non-demo set that day (warm-ups included), any run, class or check-in, and `'watch'` for any watch
workout; `range()` then called the day completed. `js/personal-model-app.js opportunities` marked the plan `completed`
for any non-warm-up set or watch workout, and every extra workout `completed`.

**Fix.** One rule, `js/evidence.js planDayFacts(S, key)` built on `sessionIndex` (warm-ups, drafts, deleted and demo
sets already excluded; duplicates counted once; the workout's own frozen day used across midnight). Statuses:
completed (adjusted marked), partial, safety-stop, self-reported, started, none; `other` lists work that doesn't fulfil
the plan (a run on a strength day, unless the person follows a running plan). `range()` and the personal model read it.
Unfinished sets are "started": today they keep the day planned with `started: true` (Resume), past days stay
`unknown` (neither done nor missed). Two sessions on one day stay two.

**Rewards checked separately.** `js/wins.js` already used `countsForPlan` + `isDone`; the warm-up case gives no
training win on both builds (the check passes on 2b12b641 too), so rewards were not affected.

**Files.** `js/evidence.js`, `js/opportunity.js`, `js/personal-model-app.js`; new test (28 checks); changed fixture,
dated, in `tests/barrier.test.mjs` (its "training later the same day" sessions had no reps, which the shared rule never
counted; now 5 × 40 kg; same expectation).

**Before → after.** 11/28 → 28/28 (Asia/Dubai). Related unit files pass (personal-model, personal, journey-training,
evidence-integrity, wins, activity-facts, plan-acceptance, barrier, dept-training, studio-home, homeplan, goalreached,
workoutsync, setsync, reward-loop, rewards, comp-evidence).

**Rollback.** `git revert`; no stored data changes.

**Follow-up found by the full unit suite (21 Dec 2026).** `tests/brief-replay-1212.test.mjs` failed 2 of 27 on this
branch (27/27 on 2b12b641): "two workouts 45 minutes apart … count as two" and "a recent session survives when the
sessions list was simply not loaded". Cause: their fixtures were bare `{ at, ex }` records with no reps and no finish,
which the shared rule (`js/evidence.js` sessionIndex) never counted as a finished workout. They passed only because the
personal model used its own looser rule, which this fix removed. Fixtures now carry reps, weight and the finish record a
"Finish" tap writes (dated comment); the assertions are unchanged and still fail without the finish or the reps.
27/27 in Dubai and Karachi.

**Decided by QK, 22 Dec 2026: a planned workout counts as done only when it is finished, and the app asks.** The strict rule
stays: one rule for the calendar, Home, rewards and the learning model. The 13 older checks it broke (`learning-a1-a6` 7,
`plan-answer` 2, `coach-intel-stories` 3, `journey-plans` 1) used sample sessions with no reps, workout id or Finish record,
and one watch workout with the wrong field name; the samples now carry what the app really saves. Assertions unchanged.

New question on Home, "Did you finish this workout?" (`js/personal-model-app.js` `finishAsk`, `js/trainask-ui.js`):
- Asked when working sets were logged and no ending was recorded, from 90 minutes after the last set (judgement [J]: the
  gap the app already treats as a new session) to the end of the next day, on planned and unplanned days.
- "Yes, I finished" writes the same finish record as the Finish button and removes Resume. "No" leaves the workout started,
  can still be resumed, and is not asked again.
- Never for a warm-up alone, a workout already ended, a paused plan, or sets with no workout id.
- It is outside the one-optional-question-a-week limit, because it completes a record the person started; "no questions"
  and "just listen" still switch it off. The Home question of the day waits while it shows.

**Refined by QK the same day: "if they log all the sets of all the workouts, that means that they have done their workout."**
The rule, in order:
1. **Finish tapped: done**, as long as at least one working set was logged. Until now Finish with planned sets left was
   saved as "stopped" (owner's brief, 17 Dec 2026) and did not count; that gave the person who tapped Finish less credit
   than the one who answered "Yes, I finished" later. Old "stopped" records are not rewritten.
2. **Every planned set of every exercise logged: done automatically**, no tap and no question
   (`js/workout-evidence.js` `allPlannedLogged` / `autoOutcome`, called on every save by `js/app.js` `wlAutoFinish`). The
   app writes the same finish record the Finish button writes and says "All planned sets logged. Workout saved as done."
3. **Some real sets, no Finish: asked once**, "Did you finish this workout?" (above).
4. **Warm-up only: never done**, with or without Finish.

What "all planned sets" means:
- The exercises are the workout's own list as it stands. A **swapped** exercise takes the place of the one it replaced. A
  **skipped** exercise is still on the list, so the workout is not "all done" (rule 1 or 3 then applies). An exercise the
  person **adds** has to be done too.
- The number of sets per exercise is the day's plan (the figure shown on the workout screen); an exercise with no figure
  needs at least one set. Extra sets are fine. **Warm-up sets never count.**
- **Timed holds and other guided exercises** (side plank, for example) are part of the list: they count when done from
  their own Start button, once per planned set.
- If a set is **undone** afterwards, the automatic "done" is taken back and the workout reads as started again. An ending
  the person chose (Finish, a safety stop) is never changed by this.
- Only today's open workout is checked, because the planned sets are today's plan. A workout from before this build
  with every set logged and no Finish gets the question once.

**Loophole closed on the way (reproduced on 361c2abe):** one bench set plus one guided side plank in the same workout made
the whole day "completed", because a guided entry marked its whole session finished. A guided entry now finishes only
itself (`js/evidence.js` `sessionIndex`); a session that is nothing but guided entries (a run, a class video) is still
complete when saved, and a lifting workout that opens with a hold still counts as strength.

Tests: `tests/finishask.test.mjs` (28), `tests/autofinish.test.mjs` (22), three dated checks in
`tests/workout-done-b13.test.mjs` (33), and in the browser `tests/trainask-ui.cjs` (12) and `tests/autofinish-ui.cjs` (15:
Mass Monster, every set ticked, the side plank skipped then done, a set undone and re-logged). Both browser files are in
the browser suite.

**Fixed either way: "Did you train?" after logged sets.** Under the shared rule, working sets with no Finish left the plan
"started", so `trainAsk` (`js/personal-model-app.js`) asked "Did you train?" that evening. It now stays away when a
working set (valid by `recordWhy`, not a warm-up, with reps) was logged that day; a warm-up alone still gets the question.
Tests: two dated checks in `tests/workout-done-b13.test.mjs` (30/30); `tests/trainask.test.mjs` fixture given reps and
weight, assertion unchanged (25/25).

## B1-4 · Meals: 2,280 − 650 = 1,630 on the Food screen, 1,420 in Ask QK, and calories shown when hidden

**Reproducing case.** Synthetic woman, 31, 62 kg, 165 cm, maintain, training-day calories on, plan Sun/Tue/Thu;
Sunday lunch 650 kcal. On 2b12b641 (`scratchpad meal-base.mjs`): Food screen target 2,280 → 1,630 left; Ask QK "Your
day's target is 2,070 kcal. 2,070 − 650 = 1,420 kcal left." With "Hide calories" on, Ask QK still said "650 kcal …
2,070 − 650", and the voice/chat food line and "Logged … About 650 kcal" reply were built from calorie numbers.

**Root cause.** The date-aware target lived only in `js/food.js dayT`; Ask QK (`js/askqk.js mealAnswer`) and the chat
food line (`js/food.js chatFoodToday` → `js/assist.js foodLine`) used `targets(profile)` (no training-day, bigger-meal or
event change). `dayT` treated ANY set that day as training (a warm-up too). No reader except the Food screen checked
`nocal.on(S)`.

**Fix.** `js/food-target.js`: `trainingDay` (scheduled vs completed, kept apart; completed = `planDayFacts`),
`targetOn` (the date's own weekday, events and bigger-meal day; past dates marked `estimated`) and `dayFoodFigures`
(visibility applied FIRST: hidden → no kcal field exists). `dayT`, `chatFoodToday`, Ask QK and voice use it. Ask QK
says when an old day's target was worked out rather than kept. New Urdu/Roman/Hindi strings for the hidden case.

**Files.** `js/food-target.js` (new), `js/food.js`, `js/askqk.js`, `js/assist.js`, `js/assist-i18n.js`; new
`tests/meal-figures-b14.test.mjs` (22 checks: training day, rest day, warm-up vs finished session, event, edit, unknown
portion, past day, date change, hidden in Ask QK, voice in English and Urdu, sign-up switch).

**Before → after.** Baseline: 2,280/1,630 vs 2,070/1,420 and calories shown when hidden (output above). After:
22/22 in Asia/Dubai and Asia/Karachi; `tests/askqk.test.mjs` 29/29.

**Remaining.** Past-day targets are still worked out (not stored); the Training screen shows none for a past day and
Ask QK says it was worked out. Storing each day's target is a follow-up. Weekly pattern analysis (`foodweek`) still uses
worked-out past targets internally (no figure shown to the person).

**Rollback.** `git revert`.

## B1-5 · Rehab page showed knee controls and squat history on a shoulder plan; a three-day-old night read "Last night"

**Reproducing case.** `tests/rehab-region-b15.cjs` (shipped defaults, synthetic person). Knee plan (left, patellofemoral
pain) with a knee reading, a squat recording and a knee symptom → shoulder plan (right, rotator cuff) → knee plan. Brain
page with one device night that woke three days ago, then a device night of 4 h corrected to 7 h 30 min. On 2b12b641
(`SHRED_ROOT=<baseline>`): 7 of 20 fail. Shoulder plan shows "Knee motion", a "Knee flexion" tile and "Single-leg squat
… knee drift L 9° · R 3°"; Brain says "Last night 6 h 30 min · Recorded by your device · Dec 18" (three days old) and
"Last night 7 h 30 min · Recorded by your device" for the corrected night.

**Root cause.** `js/studio-health.js rehabPage` drew the knee button, knee tile and squat list for every plan, and its
leg test was a regex local to the page. `js/app.js` (single-leg squat result) pushed every squat onto whichever plan was
running, so a shoulder plan collected knee recordings. `brainPage` titled the latest night in the week "Last night" and
mapped any source other than `reported` to "Recorded by your device", dropping `corrected`. The open symptom form
(`ui.rehabForm`) was module state with no plan identity, so an edit index could outlive its plan (guarded; the browser
case did not reproduce a reopen on 2b12b641).

**Fix.** `js/rehab.js regionOf(cond)` (leg, knee) is the one region rule: knee readings and the knee illustration only
on knee/thigh plans; squat recordings only on leg plans, both on the page and when a squat is saved (`js/app.js`).
`ui.rehabForm` carries `plan: cond:startedAt` and is dropped on another plan. `js/studio-health-data.js sleepTile`
names the night by its wake date ("Last night" only for today, otherwise the date and "N days ago", plus "No night saved
since then"), with three sources kept apart: Recorded by your device (name of the device), You reported, Corrected by
you (device figure kept beside it); after a delayed sync the typed figure is named, never added. Clinician-mode
clearance (`js/rehab-flow.js`) now records `verified: false`, and the plan says "in clinician mode (the app can't verify
who entered the name)".

**Restrictions and clearance (checked, unchanged).** `tests/rehab-sleep-b15.test.mjs`: an urgent warning stays open
across knee → shoulder → knee on later days; clean answers on a later day do not clear it while `SELF_CLEAR` is off; a
coach's "received" mark, an empty clinician name and a forged route clear nothing. Clinician mode is a PIN set on the
patient's phone, not a verified identity: that limit is listed for QK in the decision page.

**Files.** `js/rehab.js`, `js/studio-health.js`, `js/studio-health-data.js`, `js/rehab-flow.js`, `js/app.js`; new
`tests/rehab-sleep-b15.test.mjs` (24 checks: shift work, missing nights, delayed sync, future night, region, warning
across plans, clearance routes) and `tests/rehab-region-b15.cjs` (20 checks).

**Before → after.** Baseline 13/20 (above). After: 20/20 in Asia/Dubai and Asia/Karachi; unit 24/24 both zones; all 25
rehab unit files, `studio-health`, `daily-inputs`, `journey-trust`, `review-sleep`, `wording-sweep`, `syntax` pass.

**Remaining.** `js/brain-patterns.js` reads device nights directly (label + 1 day) instead of the sleep resolver; it
feeds pattern insights, not a figure on this tile. Follow-up.

**Rollback.** `git revert`.

## B2-1 · 139 controls under QK's 44 px tap floor on the shipped default

**Reproducing case.** `tools/tap-audit.cjs` (new): shipped defaults, synthetic person, 390×844, the welcome screen and 14
main screens. On 2b12b641: 139 controls under 44 CSS px (5 under 24 px), led by answer chips `.mchip` (40 px tall, 61
times: mood check, rehab, settings), switch rows `label.check` (41 px, 23), filter chips `.chip` (36 px, 20), text
buttons `.linkbtn` (24–32 px) and week-day buttons `.day` (39 px).

**Root cause.** These shared components set padding for their text, not a minimum height.

**Fix.** `css/styles.css`: a 44 px minimum height for `.mchip`, `.chip`, `.day`, `button.linkbtn`, `summary.linkbtn`
and `label.check` (height only; widths, colours and wording unchanged; links inside a sentence left alone).

**Before → after.** Same tool, same screens: 139 → 20 under 44 px; under 24 px 5 → 5 (rehab pain-slider tracks, whose
thumb is the target, and inline video credits). Per screen in `BATCH2.md` section 3. Browser re-runs in section 3b.

**Remaining.** 7 "More" toggles 33 px wide, 3 disclosure rows 24 px tall, 2 view buttons 40 px, 1 unit chip 43 px.
VoiceOver, TalkBack, large text and thumb accuracy need people on devices.

**Rollback.** Delete the two dated CSS blocks at the end of `css/styles.css`.

## B2-2 · An Urdu chat reply read in the wrong order

**Reproducing case.** `tools/walkthrough.cjs`, shot 07: typing "آج کا ورک آؤٹ دکھاؤ" gets a reply whose Urdu lines were
laid out left to right. "QK کیمرے پر آپ کی فارم چیک کرتا ہے۔" put "QK" at the end of the sentence for an Urdu reader, and
the first line ("آج: … تقریباً 81 منٹ۔") read out of order.

**Root cause.** Two layers. (1) The bubble had `dir="auto"`, which picks one direction for the whole bubble from its
first letter, the sender's English name, so every line was set left to right. (2) After giving each line its own
direction (`unicode-bidi: plaintext`), a line still takes its direction from its first letter, so an Urdu sentence that
starts with an English name ("QK …") stayed left to right.

**Fix.** `css/styles.css`, `css/coach.css`: `.chat-msg p { unicode-bidi: plaintext; text-align: start }`, one direction
per line. `js/assist-i18n.js` `rtlLines()`, used by `js/chatui.js` when a message is drawn: a line whose first letter is
Latin but whose letters are mostly Arabic script gets an invisible right-to-left mark (U+200F). [J] "mostly" = more
Arabic-script than Latin letters, so an English sentence with one Urdu food word stays left to right. The stored message
and the text read aloud are unchanged.

**Test.** `tests/assist-lang.test.mjs`, six new checks (dated): the "QK" line is marked; a line already starting in Urdu,
an English exercise line, an English sentence with one Urdu word, and English-only text are left alone; marking twice
adds nothing. They failed before the function existed and pass now. `assist`, `chat-assistant-harness`, `syntax`
(567 files), `wording-sweep` and `sw` still pass.

**Before → after.** Shot 07 in `WALKTHROUGH.md`. Not yet read by a native Urdu reader or with VoiceOver.

**Rollback.** Remove the two dated CSS lines and the `rtlLines` call in `js/chatui.js` `msgHTML`.

## B2-4 · Nutrition in Urdu: a reversed water figure, full stops first, today off screen

**Reproducing case.** Found by the walkthrough (`WALKTHROUGH.md` shot 08). On the shipped default, Nutrition → اردو:
the Studio summary's water figure showed "L / 2 L 0"; English sentences showed their full stop first (".Nothing logged
yet today", ".read, then not kept"); the day strip opened on 8–14 December with today (the 21st) off screen.
`tests/food-urdu-rtl.cjs` (new, 11 checks, reads where characters are drawn): old build 2b12b641 **4 failed**, this
branch before the fix 4 failed.

**Root cause.** Switching to Urdu sets the whole page right to left (`js/food.js` `applyLang`) but translates only the
headings marked for it. (1) English sentences inside a right-to-left page are reordered by the browser. (2) The Studio
summary repeats the water figure in a plain `<dd>` (`js/studio-home.js` `food()`), which the existing rule for figures
(`.ur .data`) does not cover. (3) In a right-to-left box the browser counts `scrollLeft` from the right edge (0, then
negative); the strip's code assumes 0 is the oldest day at the left, so it opened at the wrong end, and its "load earlier
weeks" check kept firing.

**Fix.** `css/styles.css` (dated block): in the Urdu Nutrition page and its sheet, sentences, captions, labels and
eyebrows take their direction from their own first letter (`unicode-bidi: plaintext`); summary figures (`dd`,
`.st-value`) are always left to right. `js/food.js`: the day strip is `dir="ltr"`, as the Home and Training week rows
already are (dated comment).

**After.** `tests/food-urdu-rtl.cjs` 11/11 (Karachi), Dubai and the other food browser tests in `BATCH2.md` 3b. Added to
`npm run test:e2e`.

**Remaining.** Most Nutrition text is still English inside the Urdu page; full Urdu coverage needs translation and a
native reader. WebKit (iPhone) handling of per-line direction needs the device check.

**Rollback.** Remove the dated CSS block and `dir="ltr"` on `.fcal-strip`.

## B2-3 · Tests and tools (no app behaviour change)

- `tests/e2e.cjs`: the cycle pattern card now needs the person's research permission (B1-2a), so the test checks the
  card is absent first, then grants permission (dated comment). Old build 374/374; this branch 375/375 (one earlier run
  stopped at a two-tab timing race, recorded in `BATCH2.md` 1b).
- `tests/browser.cjs`: `SHRED_LAUNCH_FLAGS` pins a mixed look/sign-up combination for the journey matrix.
- New tools: `tools/coldstart-profile.cjs`, `tools/tap-audit.cjs`, `tools/walkthrough.cjs`.
- `sw.js`: cache `shred-qk-v311`, and `js/food-target.js` pre-cached for offline use.
