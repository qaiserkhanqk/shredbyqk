# Implementation ledger: QK brief of 12 Dec 2026

Branch `claude/qk-health-review` (local review worktree). Reference: `claude/integrate` at `b0f23f4` (v234). Nothing is
pushed, deployed or sent to clients from here; the merge session folds finished commits into `claude/integrate` and
does the only phone install. Invented people only. "Not started" means exactly that.

## Day-one acceptance scenario (first proof for QK)

| | |
|---|---|
| Scenario | Two invented clients with the same lab-flagged low ferritin. Client 1 has reported tiredness, heavier periods and hair shedding. Client 2 has reported none of these. |
| Must show | Why their summaries differ (only what each reported is used). Why neither gets an acne alert (no evidence link from ferritin to acne). What changes when the lab value is corrected (the unsupported links disappear at once). The same event in the private timeline, the client's Today view and the coach's authorised view (the coach sees nothing sensitive unless the client shares it). |
| Status | **Done in code, 12 Dec; clinical review pending.** `js/connections.js` (versioned register: 6 entries, each `reviewer: 'pending'`, expiry 30 Jun 2027) + `js/connections-ui.js` (Today card `#cnHome`, Bloods panel `#cnPanel`). Client 1 gets one invitation naming what she reported and a summary she can edit and copy; client 2 gets "worth asking your doctor, nothing in your training changes". Acne is excluded as "insufficient evidence" and mood as "do nothing", each shown with its reason. A lighter day is only a choice, only for someone who reported tiredness or harder workouts, and goes at once if she unticks them. Correcting the lab value removes the flag, links, invitation, summary and card. The coach copy (`bloodsplan.forSync`) carries the result and a chosen lighter day, never the ticks or the summary. |
| Tests | `tests/ferritin-two-clients.test.mjs` 30/30 (both clients, timeline, Today, coach copy, corrections) + `tests/ferritin-ui.cjs` 20/20 (browser). `tests/bloodsplan.test.mjs` 85/85 and `tests/bloodsplan-ui.cjs` updated: low ferritin alone no longer adds a lighter day or iron-rich dishes; low haemoglobin still does. |

## Milestones

| Date | Milestone | Tests run | Next unfinished item |
|---|---|---|---|
| 12 Dec | Family history screen (commit c3a6186) | family 28, family-ui 18, longevity2, ux-fold 20/20, syntax | — |
| 12 Dec | Learning engine A1–A6 fixed (c95be33). Year eval rerun on the same 1,000 invented people: 7 of 243 numbers moved slightly (window edges); walk Brier unchanged; cost 91 → 199 ms per person-year, model 21 → 26 KB | learning-a1-a6 48 (5 A1 checks fail on b0f23f4; A2/A3/A6 reproduced there by `refcheck`), personal-model 38, personal-model-ui, daybrain 131, review-1212 33, yearstudy-safety 9, simfix 53 | Urgent help + mental wellbeing first slice |
| 12 Dec | Slice 1: Help now screen, "What would help right now?" on Mind, coach no longer gets the low-mood count unless switched on | helpnow 19, helpnow-ui 19, mood, dash, sync, mood-ui, ux-nav, e2e (see commit) | Ferritin two-client proof |
| 12 Dec | Ferritin two-client proof: connections register, Today card, Bloods "How this connects" panel, doctor summary; ferritin rule no longer lightens training or changes meals by itself | ferritin-two-clients 30, ferritin-ui 20, bloodsplan 85, bloodsplan-ui, e2e | Clinical review of the register wording; "Make today easier" writing `S.oppLog` |
| 12 Dec | "Not training today?" (Another day / Skipping today / Undo) feeds the learning model; year eval now models how many misses people actually report | plan-answer 14, plan-answer-ui 8, learning-a1-a6 48, personal-model 38; engine-eval ANSWER=1, 0.5, 0.2 | Coach privacy check (domain 20) |
| 12 Dec | Coach privacy check (6 leaks fixed); mid-session "Short on time?"; cycle forecast measured vs dates-only; clinical review request drafted (`docs/review/clinical-review-request.md`) | coach-privacy 9, fitrest 11, fitrest-ui 11, related brain/sync/food/report tests, cycle-eval | QK to send the clinical review request; evening "Did you train?" design |
| 12 Dec | "Did you train today?" on Home (evening, and the next morning about yesterday) | trainask 25, trainask-ui 6, plan-answer 14, plan-answer-ui 8, learning-a1-a6 48, personal-model 38, personal-model-ui | Measure the answer rate in use |

## Domains

Columns: current behaviour · client problem · benchmark · risk · test · change · evidence · remaining · next action.

| Domain | Current | Problem | Benchmark | Risk | Test | Change | Evidence | Remaining | Next |
|---|---|---|---|---|---|---|---|---|---|
| A. Learning engine | Fixed for A1–A6: rebuild from stored days on any change, one opportunity per session, exact 7/49/126-day windows, silence never a miss, per-area maturity | Was: evening session lost, corrected miss kept, −0.02 coverage, second session dropped, wellbeing capped | Frozen comparator in `engine-eval.mjs` | Low (shadow mode, `suggest` off) | `tests/learning-a1-a6.test.mjs` | `js/personal-model.js` v2, `js/personal-model-app.js` | Reference reproduction in this file | Done 12 Dec: "Not training today?" on the Training card writes `S.oppLog` ("Another day" = rescheduled, never a miss; "Skipping today" = missed; Undo; training later the same day still counts as done). Year eval with `ANSWER=` (share of misses people report): walk Brier 0.206 (all reported) → 0.209 (half) → 0.215 (one in five), still better than both fixed rules (0.228, 0.254); with fewer answers the model turns over-optimistic (says 70%, 63% happen at one in five). Done 12 Dec: Home asks "Did you train today?" on a planned day with nothing logged, from 19:00 (or 2 h after the planned time), and about yesterday until noon (Yes, I trained / Moved it / Skipped it / Not now; "Not now" records nothing). Open: measure the real answer rate once clients use it, then rerun the eval at that rate | Measure answer rate in use |
| 01 Mental health and safety | **Slice 1 built.** Help now (#help): bundled numbers as call links (UAE, Pakistan, UK, USA; manual country; findahelpline for others), an editable draft to someone trusted (never sent by the app), a one-minute stay-here, honest "not yet seen by a person" after "Let QK know". One tap from Mind and from chat. Mind opens with "What would help right now?": 7 offline routes reusing journal, grounding (no breathing), park a worry, Sukoon; "Did this help?" once; "Worse" stops and offers a person; "Don't suggest this again" with a way back. | Was: numbers only inside cards; coach got low-mood streak automatically on link | Wysa (not tested) | **High** | `tests/helpnow.test.mjs`, `tests/helpnow-ui.cjs` | `js/helpnow.js`, `js/helpnow-ui.js`, `js/dash.js` (moodLow opt-in), `js/chatui.js` | Screenshots slice1-help/mind | **Clinical review of all crisis wording; verify numbers, hours, coverage before release;** grief/anger/loneliness pathways; Urdu text; licensed questionnaires (none added) | Request drafted 12 Dec (`docs/review/clinical-review-request.md`): QK to send to a clinician |
| 02 Menstrual health | `js/cycle/`, heads-up only (`CYCLE_AUTO_LIGHTER=false`) | Forecast vs dates-only baseline: **measured 12 Dec** on the synthetic cohort (`node tools/cycle-eval.mjs`, 31 held-out people, 335 cycles; software test only, not accuracy). All cycles: MAE 2.36 days (with sensor) vs 2.58 (dates only). **Regular cycles: the dates-only baseline is better** (MAE 1.03 vs 1.21; within ±2 days 93% vs 89%). Variable cycles: sensor better (3.74 vs 4.56) | Natural Cycles (not tested) | High | cycle-ui suites; cycle-eval | — | synthetic report above | Decide whether the sensor adjustment should apply to regular cycles; needs real held-out data, not tuning on synthetic | Per-link tests |
| 03 Skin | Skin check, routine, actives | Capture checks, skin-tone fairness | — | Medium | skin tests exist | — | — | — | — |
| 04 Hair | Comb count | Timeline of illness/products | — | Medium | — | — | — | — | — |
| 05 Habits | Streaks, plan kept | Self-defined success | — | Low | — | — | — | — | — |
| 06 Brain games | `js/brain.js` | Task-specific progress only | CogniFit (not tested) | Low | — | — | — | — | — |
| 07 Children | Under-18 limits; no child mode | Default-off child experience | — | **High** | — | — | — | Keep off pending review | — |
| 08 Everyday movement | Walks, steps. **12 Dec night:** Seated only (chair version of every class move, `js/classes.js SEATED`; seated 26, seated-ui 4) | Seated programmes (not just classes) | — | Low | — | — | — | — | — |
| 09 Workout execution | Today, Studio, logs. **12 Dec:** mid-session "Short on time?" on the exercise screen (10/15/20/30 min left, `sessioncap.fitRest`): done sets stay, the day's first two lifts keep their sets, extras trimmed from the end; saved per exercise so the list, plan and exercise screen agree; "Back to the full workout" undoes it | Was: no way to cut time once started | — | Medium | `tests/fitrest.test.mjs` 11, `tests/fitrest-ui.cjs` 11 (60→20 min mid-session) | `js/sessioncap.js`, `js/app.js` | this row | Supersets are worked out but not shown as pairs mid-session (sets only) | — |
| 10 Performance Lab | Camera, gait, perflab | Validation vs raters | OpenCap (not tested) | High | camera-live | — | — | Licences inventory | — |
| 11 Rehab | Medical-device standard flow | Physio sign-off pending | — | **High** | rehab-flow-ui | — | — | — | — |
| 12 Nutrition | Food memory, photo, barcode. **12 Dec:** calorie-free mode (`js/nocal.js`; nocal 8, nocal-ui 7) | Pakistani measures review | Passio/Healthify (not tested) | Medium | food tests | — | — | — | — |
| 13 Sleep | Health nights. **12 Dec night:** split sleep counts, naps do not (`js/health.js`, `js/brain-signals.js`; sleep-split 8) | Shift-work personal range | — | Medium | — | — | — | — | — |
| 14 Wearables | HealthKit/Health Connect plugins | SDNN vs RMSSD now separate in the model | — | Medium | learning-a1-a6 (HRV) | `rmssd` field | — | Connected Health screen, device-change test | — |
| 15 Bloods | Upload, rules, plan. **Traced 12 Dec:** `js/bloods-rules.js:67-68` ferritin `optimal: [50, null]`; inside the lab range but under 50 = "borderline" → iron foods + `SUPP('iron')` (a talk-to-your-doctor line, no dose). Below the lab range = "out" → iron foods + `LIGHTER` (one lighter training day a week, applied to the plan) + `FATIGUE` + see doctor + `SUPP`. | A fixed 50 acts as a universal threshold; an out-of-range ferritin lightens training even when the person feels well | — | **High** | bloods tests | — | this row | Done 12 Dec: LIGHTER and iron-rich dishes removed from the ferritin rule; a lighter day is now the person's choice (`connections.chooseLighter`) after reporting tiredness. Still open: label 50 as a preference not a flag (borderline band) | Partly done |
| 16 Family history | **Built** (c3a6186): private, adults only, none/unsure/skip/private kept apart, doctor list | Multi-select one-screen variant; disabled genomics interface | — | Medium | family 28, family-ui 18 | `js/family.js`, `js/family-ui.js` | Screenshot in report | Genomics stub | — |
| 17 Longevity, meds, supplements | Supplements policy, food first | Duplication/interaction checks | — | High | — | — | — | — | — |
| 18 Environment | **12 Dec night:** weather for marked-outdoor sessions, planned hour, 3-hour freshness, manual wins, off by default (`js/weather.js`; weather 14); heat advice keeps fluid limits | Commercial forecast plan (QK decision) | — | Medium | — | — | — | — | — |
| 19 Voice, camera, chat | Recorded cues, Muhammad chat | One cue queue | — | Medium | — | — | — | — | — |
| 20 Coach dashboard | Allowlist `forSync`. **Leakage audit done 12 Dec** (every field of `js/sync.js pushAll`, chat, AI, analytics). Fixed: low mood and very high stress rule ids/notes in `brain.flags` (now private), monthly report lines on stress, skin routines and rehab pain, the weekly snapshot's stress and Sukoon count, the score's mind part, custom day tags and "Stressful day" in food patterns | Indirect leakage | — | **High** | `tests/coach-privacy.test.mjs` 9 | `js/brain-today.js`, `js/sync.js`, `js/foodsync.js` | audit notes in this commit | Week note free text goes to the coach (the client is told); the score total still includes the mind part (no breakdown) | Re-run the audit when a new synced field is added |
| 21 Timeline, weekly review | Monthly report. **12 Dec night:** weekly review, 4 lines, ≤110 words (`js/weekreview.js`; weekreview 14) | Year and same-season views | — | Low | — | — | — | — | — |
| 22 Experiments | — | "Try this for me" | — | Low | — | — | — | — | — |


## 12 December, night run

Levels per intelligence and per area, decisions for QK, rollback and the resume note: `docs/review/intelligence-handover-2026-12-12.md`.

## 12 December, second round (five-star review)

Row-by-row status from the review's replay (already works / reproduced failure / fixed / gated), the two lab profiles,
the three-way simulation and the decisions for QK: `docs/review/intelligence-handover-2026-12-12.md`, section
"Second round". Permanent replay: `tests/brief-replay-1212.test.mjs`.
