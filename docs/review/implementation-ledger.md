# Implementation ledger: QK brief of 12 Dec 2026

Branch `claude/qk-health-review` (local review worktree). Reference: `claude/integrate` at `b0f23f4` (v234). Nothing is
pushed, deployed or sent to clients from here; the merge session folds finished commits into `claude/integrate` and
does the only phone install. Invented people only. "Not started" means exactly that.

## Day-one acceptance scenario (first proof for QK)

| | |
|---|---|
| Scenario | Two invented clients with the same lab-flagged low ferritin. Client 1 has reported tiredness, heavier periods and hair shedding. Client 2 has reported none of these. |
| Must show | Why their summaries differ (only what each reported is used). Why neither gets an acne alert (no evidence link from ferritin to acne). What changes when the lab value is corrected (the unsupported links disappear at once). The same event in the private timeline, the client's Today view and the coach's authorised view (the coach sees nothing sensitive unless the client shares it). |
| Status | **Not started.** It is next after the learning fixes and the urgent-help slice. |
| Test (planned) | `tests/ferritin-two-clients.test.mjs` (logic) + `tests/ferritin-two-clients-ui.cjs` (browser: timeline, Today, coach view). |

## Milestones

| Date | Milestone | Tests run | Next unfinished item |
|---|---|---|---|
| 12 Dec | Family history screen (commit c3a6186) | family 28, family-ui 18, longevity2, ux-fold 20/20, syntax | — |
| 12 Dec | Learning engine A1–A6 fixed (c95be33). Year eval rerun on the same 1,000 invented people: 7 of 243 numbers moved slightly (window edges); walk Brier unchanged; cost 91 → 199 ms per person-year, model 21 → 26 KB | learning-a1-a6 48 (5 A1 checks fail on b0f23f4; A2/A3/A6 reproduced there by `refcheck`), personal-model 38, personal-model-ui, daybrain 131, review-1212 33, yearstudy-safety 9, simfix 53 | Urgent help + mental wellbeing first slice |
| 12 Dec | Slice 1: Help now screen, "What would help right now?" on Mind, coach no longer gets the low-mood count unless switched on | helpnow 19, helpnow-ui 19, mood, dash, sync, mood-ui, ux-nav, e2e (see commit) | Ferritin two-client proof |

## Domains

Columns: current behaviour · client problem · benchmark · risk · test · change · evidence · remaining · next action.

| Domain | Current | Problem | Benchmark | Risk | Test | Change | Evidence | Remaining | Next |
|---|---|---|---|---|---|---|---|---|---|
| A. Learning engine | Fixed for A1–A6: rebuild from stored days on any change, one opportunity per session, exact 7/49/126-day windows, silence never a miss, per-area maturity | Was: evening session lost, corrected miss kept, −0.02 coverage, second session dropped, wellbeing capped | Frozen comparator in `engine-eval.mjs` | Low (shadow mode, `suggest` off) | `tests/learning-a1-a6.test.mjs` | `js/personal-model.js` v2, `js/personal-model-app.js` | Reference reproduction in this file | "Make today easier" must write `S.oppLog` (missed/rescheduled) so misses become credible; year eval rerun | Wire oppLog writers |
| 01 Mental health and safety | **Slice 1 built.** Help now (#help): bundled numbers as call links (UAE, Pakistan, UK, USA; manual country; findahelpline for others), an editable draft to someone trusted (never sent by the app), a one-minute stay-here, honest "not yet seen by a person" after "Let QK know". One tap from Mind and from chat. Mind opens with "What would help right now?": 7 offline routes reusing journal, grounding (no breathing), park a worry, Sukoon; "Did this help?" once; "Worse" stops and offers a person; "Don't suggest this again" with a way back. | Was: numbers only inside cards; coach got low-mood streak automatically on link | Wysa (not tested) | **High** | `tests/helpnow.test.mjs`, `tests/helpnow-ui.cjs` | `js/helpnow.js`, `js/helpnow-ui.js`, `js/dash.js` (moodLow opt-in), `js/chatui.js` | Screenshots slice1-help/mind | **Clinical review of all crisis wording; verify numbers, hours, coverage before release;** grief/anger/loneliness pathways; Urdu text; licensed questionnaires (none added) | Clinician review request |
| 02 Menstrual health | `js/cycle/`, heads-up only (`CYCLE_AUTO_LIGHTER=false`) | Forecast vs dates-only baseline not measured | Natural Cycles (not tested) | High | cycle-ui suites exist | — | — | Forecast evaluation, per-link tests | — |
| 03 Skin | Skin check, routine, actives | Capture checks, skin-tone fairness | — | Medium | skin tests exist | — | — | — | — |
| 04 Hair | Comb count | Timeline of illness/products | — | Medium | — | — | — | — | — |
| 05 Habits | Streaks, plan kept | Self-defined success | — | Low | — | — | — | — | — |
| 06 Brain games | `js/brain.js` | Task-specific progress only | CogniFit (not tested) | Low | — | — | — | — | — |
| 07 Children | Under-18 limits; no child mode | Default-off child experience | — | **High** | — | — | — | Keep off pending review | — |
| 08 Everyday movement | Walks, steps | Seated/low-equipment goals | — | Low | — | — | — | — | — |
| 09 Workout execution | Today, Studio, logs | Agreement across screens | — | Medium | e2e 371 | — | — | 60→20 min mid-session test | — |
| 10 Performance Lab | Camera, gait, perflab | Validation vs raters | OpenCap (not tested) | High | camera-live | — | — | Licences inventory | — |
| 11 Rehab | Medical-device standard flow | Physio sign-off pending | — | **High** | rehab-flow-ui | — | — | — | — |
| 12 Nutrition | Food memory, photo, barcode | Pakistani measures, calorie-free mode | Passio/Healthify (not tested) | Medium | food tests | — | — | — | — |
| 13 Sleep | Health nights | Shift/split sleep | — | Medium | — | — | — | — | — |
| 14 Wearables | HealthKit/Health Connect plugins | SDNN vs RMSSD now separate in the model | — | Medium | learning-a1-a6 (HRV) | `rmssd` field | — | Connected Health screen, device-change test | — |
| 15 Bloods | Upload, rules, plan. **Traced 12 Dec:** `js/bloods-rules.js:67-68` ferritin `optimal: [50, null]`; inside the lab range but under 50 = "borderline" → iron foods + `SUPP('iron')` (a talk-to-your-doctor line, no dose). Below the lab range = "out" → iron foods + `LIGHTER` (one lighter training day a week, applied to the plan) + `FATIGUE` + see doctor + `SUPP`. | A fixed 50 acts as a universal threshold; an out-of-range ferritin lightens training even when the person feels well | — | **High** | bloods tests | — | this row | Make LIGHTER depend on reported symptoms under reviewed criteria, label 50 as a preference not a flag, two-client proof | Next |
| 16 Family history | **Built** (c3a6186): private, adults only, none/unsure/skip/private kept apart, doctor list | Multi-select one-screen variant; disabled genomics interface | — | Medium | family 28, family-ui 18 | `js/family.js`, `js/family-ui.js` | Screenshot in report | Genomics stub | — |
| 17 Longevity, meds, supplements | Supplements policy, food first | Duplication/interaction checks | — | High | — | — | — | — | — |
| 18 Environment | — | Weather by session hour | — | Medium | — | — | — | — | — |
| 19 Voice, camera, chat | Recorded cues, Muhammad chat | One cue queue | — | Medium | — | — | — | — | — |
| 20 Coach dashboard | Allowlist `forSync` | Indirect leakage audit | — | **High** | sync tests | — | — | Leakage audit | With slice 1 |
| 21 Timeline, weekly review | Monthly report | Weekly under one minute | — | Low | — | — | — | — | — |
| 22 Experiments | — | "Try this for me" | — | Low | — | — | — | — | — |
