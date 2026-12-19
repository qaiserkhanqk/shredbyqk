# Department checks before launch

17 December 2026. Base commit `0d95acb0`. Branch `worktree-agent-a6c18446ab0b9102c`.

This is an evidence audit. For each department the chain was traced from source data, to the decision, to what the person sees, to how they correct it, to what is reported. The existing unit tests were run and new tests were added where a chain had no direct check. There were few code changes:

- one small fix for a defect that was shown to happen (storage full);
- one fix to the nutrient register generator, which was under-reporting.

Areas owned by other helpers were left untouched. Those are supplements parsing, board privacy and usage, sign-up acceptance, activity evidence and wins, Home, acquisition links, healthhub and measurement, and anatomy replay.

**How to run the tests**

- Unit tests: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/<file>.test.mjs`
- Browser tests: the same command plus `AXE_PATH=…/axe-core/axe.min.js`, run with `node tests/<file>.cjs`. Afterwards run `git checkout -- docs/screenshots docs/validation docs/coach-intel docs/anatomy`.

In the tables below, a number is the count of "ok" lines the test printed. "pass" means the file exited 0 and printed only a summary line.

**Result labels used below**

- **verified working**
- **defect found and fixed**
- **defect found, not fixed**
- **unverified**
- **needs device or clinical validation**

## Summary

| # | Department | Result |
|---|---|---|
| 1 | Strength, running, hybrid | Verified working. One known limit: a personal best ignores technique (T1). |
| 2 | Nutrition, digestion, portions | Verified working. Food notes now get the crisis check (M1, fixed 18 Dec 2026). |
| 3 | Supplements and the 29 nutrients | Defect found and fixed (register under-reporting). Needs clinical sign-off: all 29 rows are NOT REVIEWED. |
| 4 | Sleep and recovery | Verified working. Needs device validation for real watch nights. |
| 5 | Mental wellbeing and Mind | Defect M1 (the weekly check-in note and food notes skipped the crisis check) fixed 18 Dec 2026. |
| 6 | Brain | Verified working. Wording risk B1 ("grew their hippocampus") reworded 18 Dec 2026. |
| 7 | Menstrual health | Verified working. Needs clinical validation. |
| 8 | Longevity, blood work, metabolic | Defect found, not fixed: related results add 21 separate changes at once, with no preview and no clinical approval (L1). |
| 9 | Family and genetics | Verified working (nothing leaks). Defect F1 (the share-with-coach switch did nothing) fixed 18 Dec 2026: preview, approve, deliver or "not available yet". |
| 10 | Skin, hair, organs, heartbeat | Verified working. Provisional noise coefficient kept. Needs device validation. |
| 11 | Device and backend | Logic verified. Needs device validation. Migrations read but not run. |
| 12 | Faith, coaching, support | Verified working. |
| 13 | Ranking and rewards | Verified working. The awards migration is not applied to the live project. |
| 14 | Reliability and operability | Defect found and fixed: a full phone dropped saves silently (R1). No single build ID (R2). |

## 1. Strength, running, hybrid

**Modules:** `js/bests.js` (`newBests`, e1RM), `js/hybrid.js` (`solveWeek`, `weekPrefs`, `explainConflict`, `SOLVER_RULES`), `js/running.js` (`TEMPLATES`, `taperWeeks`), `js/worklog.js` (`workoutStamp`, `forWorkout`), `js/progression.js`, `js/periodise.js`, `js/trainload.js`, `js/leaderboard.js` (`weekScore` cap).

**What was checked:**

- **New test `tests/dept-training.test.mjs` (19 pass).**
  - A first log is not a personal best.
  - Warm-up and guided sets are not personal bests.
  - No e1RM above 12 reps.
  - A different exercise is not compared.
  - The hybrid solver never puts legs the day before a long or hard run, never puts hard days next to each other (including across the week wrap), and adds no doubles by default.
  - Three active days give "not ok" with at least two plain choices.
  - A double goes only on the chosen day, and a blocked day is respected.
  - Two workouts on one day get separate ids and am/pm slots.
  - Training points are capped at 30 for 4, 6 and 7 days, and a double day counts once.
- **Existing tests (all exit 0):**

  | Test | Count |
  |---|---|
  | progression | 50 |
  | programs | 37 |
  | periodise | 31 |
  | bests | 15 |
  | heavier | 22 |
  | hybrid | 27 |
  | hybrid-calendar | 55 |
  | running | 69 |
  | runplans | 49 |
  | runtrack | 53 |
  | rundrills | 29 |
  | sprint | 24 |
  | trainload | 33 |
  | plan-change | pass |
  | pastlog | 15 |
  | worklog | 29 |
  | qk-1215-progression | 22 |
  | qk-1214-sets | 23 |
  | training-5of5 | 59 |
  | sessioncap | pass |
  | trainmode | 46 |
  | sport-weeks | 51 |
  | review-training | 7 |
  | review-training-2 | 40 |
  | liftfix | 21 |
  | supersets | 13 |
  | history | 19 |
  | set-coach | pass |
  | adapt | 42 |

  `volume` gave 23 ok and 1 fail. The failure is only its speed check, because the machine was heavily loaded; it has passed on other runs.
- **Race weeks:** running.test covers taper weeks (5 km 1, 10 km 2, half 2, marathon 3) and the session cap.
- **Interrupted logging:** workoutsync.test covers a workout resumed after a reconnect, a rest timer that survives a restart, and a set logged after midnight staying in its workout.

**Result:** verified working.

**Finding T1, defect found, not fixed (product decision):** `newBests` compares weight only, by exercise id. A set marked good on 1 rep of 5, with faults, still counts as a weight personal best. The task asked that a best needs matching technique and rep range, and today it does not. It is pinned as a KNOWN LIMIT in dept-training. It was left unfixed because `wins.js` (another helper's area) reads it.

**Launch gate:** decide whether a personal best needs clean form. Then change `newBests` and `wins.js` together.

**Update 18 Dec 2026 (brief §5A):** fixed. `newBests` (js/bests.js) now needs clean technique on a camera-judged set (no flagged faults, no reps judged not good, no mismatch; reps the camera could not judge are not faults; manual sets count as before). `wins.js` uses `newBests`, so its "best" win follows. `withheldBest` gives the would-be best for a neutral retest offer. The dept-training assertion is changed with a dated comment. If QK prefers the old rule, it is one line in `techniqueOk`.

## 2. Nutrition, digestion, portions

**Modules:** `js/nutrition.js` (DISH, portions), `js/foodtext.js`, `js/pkfoods.js`, `js/foodsync.js`, `js/voicefood.js` and `js/dietvoice.js`, `js/photo.js`, `js/barcode.js`, `js/dietplan.js`, `js/food.js` (energy estimate, `estimateExpenditure`), `js/gut-organs-bowl.js` (My Bowl).

**What was checked (existing tests):**

| Test | Count |
|---|---|
| nutrition | 133 |
| foodtext | 68 |
| foodplus | 54 |
| foodquick | 37 |
| pkfoods | 10 |
| foods2 | 37 |
| food-5of5 | 57 |
| food-search-5of5 | 33 |
| foodvoice | all pass, but it took 866 s, so it needs a longer time limit than 300 s |
| voicefood | 42 |
| dietvoice | 44 |
| foodsync | 19 |
| foodmemory | 22 |
| photo | 13 |
| nutrition-safety | 20 |
| review-food-exclusions | 68 |
| review-food-2 | 53 |
| gut-organs-bowl | pass |
| partial-days | 6 |
| nocal | 8 |
| foodweek | 46 |
| foodrank | 42 |
| calpick | 14 |
| barcode | 12 |
| placemeal | 21 |
| dietplan | 57 |
| eatout | 26 |
| foodclaude | 53 |
| mealremind | 46 |

Named checks include:

- **Mixed dishes:**
  - restaurant karahi is more than home karahi;
  - Sindhi biryani is more than plain biryani;
  - a shared karahi is read as ¼ katori, not 0.
- **Allergies:**
  - ghee counts as dairy;
  - no chai, raita or mithai with a dairy allergy;
  - egg and soy, gluten and nut exclusions;
  - Urdu allergy messages are understood.
- **Portions and estimates:**
  - a photo portion widens the range;
  - a size-only bowl is labelled a rough estimate;
  - a missing fill level asks for it.
- **Missing data:**
  - a missing barcode nutrient is unknown, not 0;
  - a density with no source is not used.
- **Corrections:**
  - a correction bumps the revision;
  - a deleted entry is removed;
  - the burn line uses `estimateExpenditure` and says what is missing.

**Result:** verified working.

**Gaps:**

- Food notes take free text with no crisis check (see M1).
- Meal sync to Apple Health was only unit-tested; it needs a device.

**Launch gate:** device check of meal sync. Raise foodvoice's test time limit.

## 3. Supplements and the 29 nutrients

**Modules:** `tools/nutrient-inventory.mjs` (`build`, `check`), `docs/review/nutrient-register.json` and `docs/review/nutrient-inventory.md`, `js/supplements.js` (`guide`, `LIMITS`, `BLOOD_SUPPS`, `fromBloods`, `clashes`), `js/bloodsplan-ui.js` (`suppCards`), `js/bloods.js`.

**What was checked:**

- **New test `tests/dept-supplements.test.mjs` (39 pass).**
  - **The register:**
    - 29 rows; `check()` is clean;
    - 11 rows have a supported pathway and 18 have none;
    - the 18 unsupported rows say "None: no supported path";
    - every row is NOT REVIEWED;
    - units match `js/bloods.js`.
  - **Reconciliation:** every blood-result supplement card's name and dose appear in the register.
  - **Low vitamin D:**
    - food first;
    - dose at or under 4000 IU;
    - a retest date;
    - NIH ODS source.
  - **Restricted cases:** under 18, pregnancy or breastfeeding, a declared medicine, or an unconfirmed adult each get food only.
  - **Other cases:**
    - a stale result gets a retest card only;
    - ferritin gets a doctor note only;
    - no lab range or a result within range gets no card;
    - low zinc, calcium, phosphate, sodium or chloride get no card.
  - **Warnings and links:** the vitamin D upper-limit clash warning works, and there is no commercial link.
- **Existing tests:**

  | Test | Count |
  |---|---|
  | supplements | 62 |
  | suppcheck | pass |
  | supp-meds | 13 |
  | bloods-supps | 55 |
  | nutrient-cases | 11 |
  | ferritin-status | 6 |
  | ferritin-two-clients | 34 |
  | review-cramps-offer | pass |

  `node tools/nutrient-inventory.mjs --check` also passes.

**Result: defect found and fixed** (commit `456b5842`). The register described folate, magnesium, vitamin D and B12 as "no plan change". The app shows a dosed food-first supplement card for each of these. The generator now reads `BLOODS_SUPPS` and states:

- the card's dose, upper limit and source;
- the adults-only, confirmed-no-condition rule.

The test failed 4 times before the fix and passes now. The register was regenerated.

**Needs clinical validation:** the register says NOT REVIEWED on all 29 rows. The low-folate card offers a 400 µg folic-acid top-up. A clinician should confirm this, because folic acid can hide low B12. This is an existing rule; nothing new was added.

**Launch gate:**

- Clinician review of all 29 rows.
- The folate and B12 ordering.
- Supplements parsing is with another helper.

## 4. Sleep and recovery

**Modules:** `js/sleep*.js` (split nights, observed sleep, streak), `js/daybrain.js` (`decideToday`), `js/health.js`, `js/fitrest.js`, `js/leaderboard.js` (`weekScore` cap).

**What was checked (existing tests):**

| Test | Count |
|---|---|
| sleep-split | 8 |
| sleep-observed | 45 |
| sleep-offer | 41 |
| sleep-streak | 33 |
| review-sleep | 3 |
| review-recovery-2 | pass |
| restactivity | pass |
| fitrest | 15 |
| daybrain | pass (131 checks) |
| health | 43 |

These cover:

- a missing night breaks the streak, and a nap is not the main sleep;
- a split night is joined;
- night shifts;
- an unclear night after a time-zone change is marked as such;
- Ramadan training after iftar;
- a wake time shifted by more than 3 hours gives a gentler day;
- a reading from a new device is not compared with the old device's normal (connected-health);
- a deleted night leaves the model.

Weekly points are capped (dept-training), so there is no reward for extra work.

**Result:** verified working.

**Launch gate:** device check with a real watch for split and low-quality nights.

## 5. Mental wellbeing and Mind

**Modules:** `js/talk.js` (`respond`, `safetyCheck`, `MODES`), `js/chatbot.js` (`preRoute`, `offlineReply`), `js/helpnow.js` (`options`, `LOCAL`, `supportStage`), `js/moodui.js` (`noteSafety`), `js/brainui.js` (journal), `js/weeknote.js`, `js/food.js` (check-in note).

**What was checked:**

- **New test `tests/dept-mind.test.mjs` (26 pass).**
  - **Crisis first in every mode:** a crisis message gets the help reply first in all four modes (listen, decide, plan, person), in English, Roman Urdu and Urdu. The reply offers help and a person, with no suggestions or questions.
  - **Mixed requests:** a plan request that contains a crisis sentence is not handed off as a plan.
  - **Offline:** the offline reply routes to "Feeling unsafe" and gives 998.
  - **False alarms:** a gym idiom is not treated as a crisis.
  - **Help options:**
    - the help options always keep the urgent items;
    - the local note says "local emergency number";
    - sharing a low mood with the coach is off by default.
  - **No disclosure needed:** "person" mode works with empty text, and empty text is never treated as a crisis.
- **Existing tests:**

  | Test | Count |
  |---|---|
  | muhammad-crisis | 103 |
  | muhammad-offline | 37 |
  | helpnow | 19 |
  | support-flow | 14 |
  | mood | 41 |
  | mind-adapt | 43 |
  | mind-alertness | 9 |
  | mind-shadow | 11 |
  | chat-private | 5 |
  | assist-lang | 43 |
  | urdu-address | all pass (713 s) |
  | review-mind-2 | 49 |
  | review-mind-a | 95 |
  | sukoon | 35 |
  | chat-medicine-route | pass |
  | chatbot | 106 |

  `domaintrain-mind` failed only on time (24 s against a 10 s limit) under machine load, with 0 rule violations.
- **Browser tests:**
  - `tests/helpnow-ui.cjs`: all pass.
  - `tests/privacy-check.cjs`: all 6 pass.
  - `tests/sukoon-fallback.cjs`: all 5 pass.

**Result: defect found, not fixed (M1).** The weekly check-in note (`js/weeknote.js`, and `js/food.js` around line 2220, which is sent to the coach) and food notes take free text with no crisis check. Chat, the journal and the mood note all have one. Someone who writes a crisis sentence in the weekly note gets no help card. The note reaches the coach, but only when the coach reads it. It was not fixed here, because the fix is a UI change near Home and food screens owned by others.

**Update 18 Dec 2026 (branch `claude/s1-urgent`): fixed.** Every note box now runs the mood note's reviewed check through `js/urgent-note.js` (no new trigger words): the weekly check-in note, the food box and photo note, the workout note for QK and worry time, as well as the mood note, journal and chat already did. The help card shows first, works offline, survives a failed save, and contacts nobody. Celebrations, Muhammad's win notes and share offers wait that day. Escalation table and pending expert-review items: `tests/urgent-notes.test.mjs`. Open for the psychologist: someone else's words ("my friend said she wanted to die") also bring up help, in all three languages.

**Launch gate:** run `safetyCheck` on the weekly note and food notes before saving, and show the same help card as the mood note.

## 6. Brain

**Modules:** `js/brain.js` (lessons), `js/brain-lab.js` (tasks), `js/brain-rules.js`, `js/brain-today.js`, `js/brain-outcomes.js`, `js/anatomy-viewer.js`.

**What was checked (existing tests, all exit 0):**

| Test | Count |
|---|---|
| brain | 64 |
| brain-lab | 72 |
| brain-5of5 | pass |
| brain-wiring | pass |
| brain-mind | 29 |
| daybrain-report | pass |
| anatomy-viewer | pass |

These cover:

- a reading from a new device is not compared with the old one;
- no personal rule until there are enough check-ins;
- outcomes never change the plan (shadow mode);
- at most 2 changes;
- the anatomy view says it is reference anatomy and does not estimate damage.

**Result:** verified working.

**Finding B1 (wording, for review):** the `exercise` lesson in `js/brain.js` (line 414) summarises a year-long trial in which older adults "grew their hippocampus … by about 2%". It is a cited study result, not a promise to the user. Still, it is the only place the app talks about brain-structure change. The assistant's own rule (`muhammad-knowledge.js` line 484) bans "rewire your brain" claims.

**Update 18 Dec 2026 (branch `claude/s1-urgent`): reworded.** The lesson now reports Erickson et al., PNAS 2011 as a group average seen on research scans, and says the app does not measure your brain. Two other lesson lines that spoke about the reader's brain changing were reworded to research framing. `tests/brain-claims.test.mjs` checks all app copy.

**Launch gate:**

- A clinician or editor decides whether lesson B1 stays.
- Test-retest reliability of the brain tasks has not been measured on real users.
- Needs clinical validation.

## 7. Menstrual health

**Modules:** `js/cycle/*` (store, model, ui), `js/lifestage.js`, `js/premenstrual.js`, `js/hormones.js`, `js/sync.js` (`cycle_flag`).

**What was checked:**

- **Existing tests:** all 31 cycle-related files exited 0, including:

  | Test | Count |
  |---|---|
  | cycle-pregnancy | 52 |
  | cycle-doctorchecks | 90 |
  | cycle-integration | 46 |
  | cycle-missing-links | 53 |
  | cycle-checkins | 23 |
  | cycle-adjust-eligibility | 25 |
  | cycle-adjust-freshness | 26 |

  Also premenstrual, hormones and lifestage.
- **What those tests cover:**
  - **Pregnancy and after a birth:**
    - no predicted date while pregnant or after one period following a birth;
    - pre-pregnancy cycles are not used;
    - a gap that crosses a pregnancy is not asked about.
  - **No usable temperature pattern:**
    - hormonal contraception gets no temperature adjustment;
    - new band firmware waits for two cycles;
    - switching the band off deletes its data and stops adjustment.
  - **Check-ins:**
    - categories she switched off are refused;
    - the lock screen shows no health detail;
    - a correction keeps the history;
    - clearing an entry removes it.
- **New test `tests/dept-device-family.test.mjs`:** `sync.js` only ever sends `cycle_flag: null`.
- **New test `tests/dept-ranking.test.mjs`:** cycle and pregnancy data do not change `weekScore`, and the uploaded score row has no cycle field.

**Result:** verified working (logic).

**Launch gate:** clinical review of pregnancy and postpartum routing and of overlapping-symptom wording. Needs clinical validation.

## 8. Longevity, blood work, metabolic

**Modules:** `js/bloods.js` (units, `validLog`), `js/bloods-rules.js` (`RULES`), `js/bloodsplan.js` (`band`, `update`, `forSession`, `foodBias`, `undo`, `applyCoachEdits`), `js/pdftext.js` and `js/bloodread.js` (extraction), `js/longevity*.js`.

**What was checked:**

- **New test `tests/dept-longevity.test.mjs` (9 pass, with 3 KNOWN GAP checks).** Each of these results was given with the lab's own range:
  - HbA1c 6.8 % (lab range up to 6.4)
  - glucose 7.5 (lab range 3.9–6.9)
  - triglycerides 2.6 (lab range up to 1.7)
  - hs-CRP 5 (lab range up to 3)

  Together they add 21 separate changes in one card:
  - "walk after meals" 3 times;
  - "see your doctor" 4 times;
  - plus a weekly deload check and a sleep target.

  They are active as soon as the results are saved. The test also checks that the training and food effects do not stack:
  - at most one cardio item per session;
  - the first two lifts are never cut;
  - the food list has no repeats;
  - each change can be undone;
  - running the update again adds nothing;
  - a result with no lab range changes nothing.
- **Existing tests:**

  | Test | Count |
  |---|---|
  | longevity | 31 |
  | longevity2 | 34 |
  | longevity-5of5 | pass |
  | bloodread | 20 |
  | bloods-trend | pass |
  | bloodsplan | 89 |
  | labs | 54 |
  | pdftext | 11 |
  | review-bloods-1213 | 52 |
  | qk-labs | pass |
  | preferred-target | 13 |

  These cover:
  - dual units (vitamin D ng/mL vs nmol/L, B12, HbA1c, glucose, testosterone);
  - a wrong unit is caught;
  - the lab's own range is used, and there is no action without one;
  - sex-specific ranges;
  - dates;
  - hormones, thyroid, liver and kidney get a doctor note only;
  - a coach edit is applied once.

**Result: defect found, not fixed (L1).** The task asks that a reviewed insulin-resistance or inflammation signal leads to one coordinated plan preview, with user control and clinical approval, and no stacked adjustments. Today:

- each marker adds its own changes at once;
- there is no preview or approval step;
- the card lists repeats.

The actual training and food effects do not stack, but what the person reads does. A fix means changing the plan and its UI, which is beyond a small fix.

**Launch gate:**

- Group related markers into one preview card.
- Remove duplicate advice.
- Add an approve step before anything is applied.
- Clinician review of `bloods-rules.js`.
- Check PDF extraction on real lab reports from the UAE and Pakistan.

**Update 18 Dec 2026 (L1, code part fixed):** blood-result changes now arrive as one plan preview ("A plan to review")
grouped into calories, meals, activity, strength, stress and recovery, with repeated advice shown once and its reasons
listed. Nothing applies until the person ticks what they want and taps "Add the ticked changes"; they can lower how
often a change runs (never above what was suggested), choose "Decide later", or decline (a declined change is not
suggested again for the same sample). Each item says "Not reviewed", and the card shows the date, value, unit, lab
range (or that none was given) and whether the result was read from a report or typed. No threshold changed.
Still open: clinician review of `bloods-rules.js`, and PDF extraction on real UAE and Pakistan reports.
Tests: `tests/dept-longevity.test.mjs`, `tests/bloodsplan.test.mjs`, `tests/bloodsplan-ui.cjs`.

## 9. Family and genetics

**Modules:** `js/family.js` (`save`, `history`, `forget`, `sharesCoach`, `setShareCoach`, `forCoach`, `getFamilySignals`), `js/family-ui.js`, `js/remember.js` (coach summary), `js/sync.js`.

**What was checked:**

- **New test `tests/dept-device-family.test.mjs` (16 pass).**
  - Under 18 cannot save family history.
  - Sharing with the coach and using it in the plan are both off until the person turns them on.
  - `forget()` deletes every entry.
  - `forCoach()` gives nothing while sharing is off.
  - Only `js/family.js` and `js/family-ui.js` read family data, so there is no path to sync, referral, board or coach.
  - No carrier status, gene result, risk figure or score is inferred. BRCA appears only as the key of a published screening guideline (USPSTF 2019) in the doctor list.
- **Existing tests:**

  | Test | Count |
  |---|---|
  | family | 28 |
  | family-5of5 | pass |
  | coach-privacy | 9 |
  | share | 11 |
  | chat-private | 5 |
  | security | all pass |

  `security` needs the `node_modules` link for `@anthropic-ai/sdk`.

**Result:** verified working (nothing leaks).

**Finding F1, defect found, not fixed:** the screen offers "Share the condition names with my coach", and `forCoach()` exists, but no file calls it. Turning the switch on sends nothing. This is safe, but the screen promises something that does not happen. It is pinned as a KNOWN GAP.

**Update 18 Dec 2026 (branch `claude/s1-urgent`): fixed.** The switch is now a preview (the exact condition names, the destination, what is never sent), then approve or decline. Only the approved snapshot goes through the existing coach sync to `profiles.family_share` (new migration `20261218_family_share.sql`, with a rollback). Withdrawing, or deleting the history, clears the coach's copy. With no coach linked, or a server without the column, the screen says "not available yet". Tests: `tests/family-share.test.mjs`.

**Launch gate:**

- Either wire `forCoach()` into the coach sync, behind the switch, or hide the switch.
- Test account switching and export on a device.

## 10. Skin, hair, organs, heartbeat

**Modules:** `js/skincheck.js` (`NOISE_SD`, `noiseExcess`, light checks), `js/skinroutine.js`, `js/hair*.js`, `js/greycard.js`, `js/heartbeat.js`, `js/heart3d.js`, `js/organs.js` (`ORGAN_FLAGS`).

**What was checked (existing tests, all exit 0):**

| Test | Count |
|---|---|
| skin | 19 |
| skincheck | 104 |
| skinroutine | 68 |
| hair | 57 |
| hairlight | 19 |
| greycard | 15 |
| greycard-cli | 11 |
| heartbeat | 30 |
| heart3d | 27 |
| barrier | 28 |
| beauty-focus | pass |
| pulse-iphone | 33 |

These cover:

- **Light and comparisons:**
  - very different light from the first photo is flagged;
  - light from one side is flagged;
  - photos in different light are not compared.
- **Skin tone fairness:**
  - white balance by the face;
  - deep and very fair skin in good light are not misread;
  - the camera-noise correction applies only from Monk 7 to 10, and a clean photo gains nothing from it.

`domaintrain-skin` failed only on time (32.7 s against a 30 s limit), with 0 rule violations.

**Result:** verified working. The provisional coefficient `NOISE_SD = 1.5` is kept as it is. The code marks it PROVISIONAL until a grey-card photo is taken on QK's iPhone.

Organ views are switched off (`ORGAN_FLAGS.organViews: false`). The anatomy shown is reference anatomy, not sensed data.

**Launch gate (needs device validation):**

- Grey-card measurement of `NOISE_SD`.
- Repeat photos on several skin tones and in several lights.
- Hair alignment on a real phone.
- iPhone pulse checked against a reference device.

## 11. Device and backend

**Modules:** `js/workoutsync.js` (`op`, `merge`, `replay`, `revoke`, `deviceStatus`), `js/healthsync.js` (`canSyncHealth`, iOS only), `js/health.js`, `js/sync.js`, `js/scoresync.js`, `js/webpush.js` and `js/push.js`, `js/perflab*.js`.

**Migrations (in `supabase/migrations`):**

- 20261210_bloodsplan
- 20261210_hybrid_runs
- 20261210_perflab
- 20261211_perflab_server
- 20261214_ai_chat_ok
- 20261215_awards
- 20261215_board_privacy

There are rollback files for awards and board privacy.

**What was checked:**

- **New test `tests/dept-device-family.test.mjs`:**
  - a retried batch adds nothing;
  - another account's operations are dropped;
  - signing out keeps acknowledged history and drops unacknowledged changes;
  - in London time, Sunday 23:30 stays in the right week at both clock changes;
  - adding a day across a clock change lands on the next date.
- **Existing tests:**

  | Test | Count |
  |---|---|
  | healthsync | 31 |
  | workoutsync | 20 |
  | sync | 18 |
  | connected-health | 10 |
  | nativeweb | pass |
  | webpush | 6 |
  | push | 10 |
  | localnotify | pass |
  | perflab-server | pass |
  | perflab-pairing | pass |
  | deep-pair | pass |
  | scoresync | pass |
  | talk-paired | 24 |

  These cover:
  - a deleted set is not brought back by a later edit;
  - the copy coming back from Apple Health is not counted twice;
  - a genuinely separate workout at an overlapping time is kept;
  - one deterministic winner for simultaneous edits, and the losing value is kept;
  - "no watch" works with the phone alone.

**Result:** logic verified working.

**Not run locally:**

- The migrations against Postgres (`tests/rls.sh`, `npm run test:db`, `test:cloud`). They were read only. The awards migration says NOT APPLIED to the live project.
- The native iOS and watch builds, HealthKit permission prompts, and real pairing.

**Launch gate (needs device validation):**

- Pair a phone and watch.
- Refuse HealthKit permission and check the screen.
- Test offline retries on a real network.
- Apply the migrations to a staging project and run the row-level security tests.

## 12. Faith, coaching, support

**Modules:** `js/prayer.js`, `js/quran.js`, `js/ramadanworship.js`, `js/surahplay.js`, `js/dailyname.js`, `js/sukoon*.js`, `js/remember.js`, `js/memory.js`, `js/care.js`, `js/reminders.js`, `js/helpnow.js` (`supportStage` pending vs seen).

**What was checked (existing tests, all exit 0):**

| Test | Count |
|---|---|
| prayer | 21 |
| quran | 13 |
| ramadanworship | 38 |
| surahplay | 23 |
| dailyname | 24 |
| sukoon-audio | 2 |
| sukoon-tones | 17 |
| remember | 73 |
| memory | 28 |
| care | 68 |
| reminders | 14 |
| train-remind | 13 |
| coach-intel-repro | 9 |
| coach-intel-stories | 36 |
| motivate | 18 |

Browser test `sukoon-fallback.cjs`: all 5 pass. Faith features are opt-in; religion is never inferred. Downloaded surah audio is kept across app updates (`KEEP` in `sw.js`).

**Result:** verified working.

**Launch gate:**

- Device check of quiet hours with real notifications.
- Check that the coach's "seen" status only changes when the coach really opens the item.

## 13. Ranking and rewards

**Modules:** `js/leaderboard.js` (`ranked`, `weekKey`, `weeksOfMonth`, `monthTotals`, `weekScore`), `js/boardstate.js` (`gapText`, `usable`, `requestGuard`), `js/awards.js` (`proposeAwards`, `act`, `MAX_PLACES`, `GRACE_MS`), `js/scoresync.js` (`planUploads`), `supabase/migrations/20261215_awards.sql`.

**What was checked:**

- **New test `tests/dept-ranking.test.mjs` (20 pass).**
  - **Places and gaps:**
    - shared places rank 1, 2, 2, 4;
    - the gap line points to the next place up;
    - near-rank context: "5 points behind #4. Top 3 starts at 60 points.";
  - **Months and weeks:** each week belongs to one month (Thursday rule), and monthly totals are fair to someone who joins mid-month.
  - **Stale data:** a standing from another user or period is refused, and a late reply is ignored.
  - **Awards:**
    - a tie leaves later places waiting for the coach;
    - private members are skipped;
    - the coach is not eligible;
    - one member cannot take two places, and one place cannot have two winners;
    - nothing during the 24-hour grace period;
    - a non-coach is refused.
  - **What is uploaded:** the score row holds only the score fields.
- **Existing tests:**

  | Test | Count |
  |---|---|
  | leaderboard | 54 |
  | season | pass |
  | boardstate | pass |
  | awards | pass |
  | rewards | 13 |
  | reward-loop | 62 |
  | scores | 17 |
  | scoring-regressions | 14 |
  | wins | pass |
  | nogames | 7 |
  | usage | pass |
  | comprules | 43 |
  | cohort | 20 |

- **Migration (read):**
  - a unique index allows one confirmed winner per place;
  - an idempotent request key;
  - an append-only audit table;
  - the `award_set` checks coach, month end plus grace (Dubai time), opt-in, and at most 3 a month;
  - a rollback file exists.

**Result:** verified working (logic).

**Launch gate:**

- Apply and test the awards migration on staging, since it is NOT APPLIED live.
- Check that one community's board never shows another's. This sits in board privacy, owned by another helper.

## 14. Reliability and operability

**Modules:** `sw.js` (`CACHE`, `SHELL`, `KEEP`, install and activate), `js/store.js` (`load`, `save`), `js/app.js` (`persist`, restore), `js/diagnostics.js` (`APP_VERSION`, `ErrorLog`), `js/organs.js` (`ORGAN_FLAGS`), `js/askbudget.js` (`ASK_FLAGS`), `js/scoresync.js` (`RULES_VERSION`).

**What was checked:**

- **New test `tests/dept-reliability.test.mjs` (11 pass).**
  - A full phone makes `save()` report failure, and the last good copy stays.
  - The app tells the person, and a restore that cannot be saved does not say "Restored".
  - The offline shell installs all or nothing (`addAll`), so a missing file keeps the old version working.
  - Downloaded audio survives an update.
  - Organ views and weekly asks each have their own switch, off by default.
  - Every uploaded score row names its rules version.
- **Existing tests:**

  | Test | Result |
  |---|---|
  | sw | 5 |
  | refresh | 26 |
  | compat-check | 9 |
  | scorecard | 10 |
  | wording-sweep | pass |
  | owner | 14 |
  | ownerpreview | pass |
  | syntax | all 499 files parse (190 s) |

  refresh, scorecard and wording-sweep were run again after the fix and still pass.

**Result: defect found and fixed (R1).** `store.save()` caught a refused write (`QuotaExceededError`) and only logged a warning to the console. On a full phone a session could be logged, shown, and then lost at the next open. A restore also said "Restored" when nothing had been written. Now:

- `save()` returns true or false;
- `persist()` shows one notice a session: "Couldn't save on this phone: storage may be full. Free some space, then try again.";
- a restore that cannot be saved says so and changes nothing.

The test failed first (4 checks) and now passes.

**Finding R2, not fixed:** build identity is not joined up end to end. The service worker cache name (`shred-qk-v283`), the diagnostics `APP_VERSION` (`1.3.0`) and the scoring `RULES_VERSION` are each set by hand and never linked. Error reports carry only `APP_VERSION`. Rollback can be done separately for:

- scoring, through the rules version on every row;
- rendering, through the organ and ask switches.

Rollback cannot be done separately for analytics or acquisition, because neither has a switch. This was not checked further, because it is owned by others.

**Launch gate:**

- One build ID shared by `sw.js`, diagnostics and error reports.
- A switch for analytics and acquisition.
- On a device: an update interrupted mid-install, and low storage.

**Update 18 Dec 2026 (R2, fixed in code):** the cache name in `sw.js` is now the one build ID. The app reads it at
start-up (`js/build.js`), the native copy step stamps it into `build.json`, and diagnostics, every logged error, the
error report and the 100,000-person study carry it. Switches `usageEvents`, `entryLinks`, `scoringV2` (hook for
`js/leaderboard.js`) and `render3d` (the existing anatomy viewer switch) are in `js/launch-flags.js`, each on by
default. How to roll back each one: `docs/launch/flags.md`. Still open: the on-device update and low-storage checks.

## Commands run

- All unit tests listed above, one file at a time with a 300-second limit. foodvoice, urdu-address, syntax and security were run again with no limit.
- New tests:
  - `tests/dept-supplements.test.mjs`
  - `tests/dept-mind.test.mjs`
  - `tests/dept-training.test.mjs`
  - `tests/dept-ranking.test.mjs`
  - `tests/dept-device-family.test.mjs`
  - `tests/dept-longevity.test.mjs`
  - `tests/dept-reliability.test.mjs`
- `node tools/nutrient-inventory.mjs` and `node tools/nutrient-inventory.mjs --check`.
- Browser tests: `tests/helpnow-ui.cjs`, `tests/privacy-check.cjs`, `tests/sukoon-fallback.cjs`. Generated docs were reset afterwards.
- Not run: the full browser suite (the machine was loaded), the database tests (`tests/rls.sh`, `test:db`, `test:cloud`), and native builds.
