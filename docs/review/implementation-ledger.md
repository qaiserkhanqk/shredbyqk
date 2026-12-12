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
| 12 Dec | Learning engine A1–A6 fixed (this commit) | learning-a1-a6 48 (5 A1 checks fail on b0f23f4; A2/A3/A6 reproduced there by `refcheck`), personal-model 38, personal-model-ui, daybrain 131, review-1212 33, yearstudy-safety 9, simfix 53 | Urgent help + mental wellbeing first slice |

## Domains

Columns: current behaviour · client problem · benchmark · risk · test · change · evidence · remaining · next action.

| Domain | Current | Problem | Benchmark | Risk | Test | Change | Evidence | Remaining | Next |
|---|---|---|---|---|---|---|---|---|---|
| A. Learning engine | Fixed for A1–A6: rebuild from stored days on any change, one opportunity per session, exact 7/49/126-day windows, silence never a miss, per-area maturity | Was: evening session lost, corrected miss kept, −0.02 coverage, second session dropped, wellbeing capped | Frozen comparator in `engine-eval.mjs` | Low (shadow mode, `suggest` off) | `tests/learning-a1-a6.test.mjs` | `js/personal-model.js` v2, `js/personal-model-app.js` | Reference reproduction in this file | "Make today easier" must write `S.oppLog` (missed/rescheduled) so misses become credible; year eval rerun | Wire oppLog writers |
| 01 Mental health and safety | Mind tab, mood, calm, care, safety, chatbot safety exist | Help not one tap from everywhere; sharing of mood counts unaudited | Wysa (not tested) | **High** | — | — | — | Everything in 01 | First release slice, next |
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
| 15 Bloods | Upload, rules, plan | Ferritin optimal 50, SUPP/LIGHTER/FATIGUE trace | — | **High** | bloods tests | — | — | Ferritin trace (day-one scenario) | After slice 1 |
| 16 Family history | **Built** (c3a6186): private, adults only, none/unsure/skip/private kept apart, doctor list | Multi-select one-screen variant; disabled genomics interface | — | Medium | family 28, family-ui 18 | `js/family.js`, `js/family-ui.js` | Screenshot in report | Genomics stub | — |
| 17 Longevity, meds, supplements | Supplements policy, food first | Duplication/interaction checks | — | High | — | — | — | — | — |
| 18 Environment | — | Weather by session hour | — | Medium | — | — | — | — | — |
| 19 Voice, camera, chat | Recorded cues, Muhammad chat | One cue queue | — | Medium | — | — | — | — | — |
| 20 Coach dashboard | Allowlist `forSync` | Indirect leakage audit | — | **High** | sync tests | — | — | Leakage audit | With slice 1 |
| 21 Timeline, weekly review | Monthly report | Weekly under one minute | — | Low | — | — | — | — | — |
| 22 Experiments | — | "Try this for me" | — | Low | — | — | — | — | — |
