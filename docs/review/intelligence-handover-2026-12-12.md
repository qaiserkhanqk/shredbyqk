# Intelligence handover — 12 December 2026

Brief: `QK-Intelligence-Prompt.txt` (16 intelligences, 22 areas). Branch `claude/qk-health-update`. Everything here was tested
on this Mac with fictional records only: no real clients, no pushes, no deployments, no outbound messages.

## How to read the levels

| Level | Means | Can this work reach it? |
|---|---|---|
| 1 | Reliable inputs, correction, recovery, where-it-came-from | Yes, with tests |
| 2 | Connected action across the screens it affects, privacy intact | Yes, with tests |
| 3 | Personal relevance with an explanation, alternatives and the person in control | Yes, with tests |
| 4 | Shown to do better than a fair simple baseline on identical histories (or the same with less effort) | **Not reached anywhere yet.** No baseline-vs-new comparison on identical histories has been run (see "Next failing check") |
| 5 | Real consented pilot with independent review | Impossible here: no simulated test can earn level 5 |

The level is the highest *consecutive* level with evidence. "Unknown" means there is no evidence either way. A simulation
is a software test on made-up people. It is never evidence of real health or adherence results.

States: **tested** (implemented and tested) · **unverified** (implemented, not tested end to end) · **demo** (demonstration only)
· **blocked** (needs something only QK or a reviewer can give) · **pending** (not built).

## The 16 intelligences

| # | Intelligence | State | Level | Evidence (tests) | What stops the next level |
|---|---|---|---|---|---|
| I01 | Behavioural | tested | 3 | quickstart 19, qk-firstlaunch 21 (offline, Undo, remember vs decline), learning-a1-a6 48, qk-* 62 in two time zones, nogames 7 | No fair-baseline comparison; `LEARN_FLAGS.suggest=false` kept for real clients pending review |
| I02 | Physiological and recovery | tested | 3 | daybrain 131, daybrain-ui, sleep-split 8 (split sleep, naps, typed beats watch), health, healthsync, connected-health 10 | Personal ranges for respiratory rate and temperature not shown to the person; no baseline comparison |
| I03 | Seasonal | unverified | 2 | ramadan-ui, ramadanworship, prayer, cycle seasonal views | Same-season views ("last Ramadan") are not answerable from memory screens yet |
| I04 | Environmental and weather | tested | 2 | weather 14 (Dubai outdoor run vs gym at the same hour, stale >3 h withheld, outage, no city, request carries rough location only), hydration | Off by default and needs QK's OK to switch on for clients (outbound service, Open-Meteo commercial terms). Not tried against the live service |
| I05 | Neuroscience and cognitive | unverified | 2 | brain-lab, brain-mind, brain-wiring, nogames 7 | Attention, inhibition, reaction and memory are scored but challenge adaptation is not tested per measure |
| I06 | Emotional | tested | 2 | mood, mood-ui, care, care-ui, helpnow, helpnow-ui, sukoon-fallback | Safety wording needs clinical review (`docs/review/clinical-review-request.md`) |
| I07 | Menstrual | tested | 3 | 40+ cycle tests incl. regressions, companion, pregnancy, midlife, premenstrual | `CYCLE_AUTO_LIGHTER=false` kept for real clients pending review |
| I08 | Nutritional | tested | 3 | nutrition, nutrition-safety, foodmemory, pkfoods, foodvoice, nocal 8 + nocal-ui 7 (calorie-free mode) | nutrients.json reconciliation (29 examples) not done this run |
| I09 | Blood and biomarker | tested | 2 | bloodsplan, bloodsplan-ui, bloodread, ferritin-status, ferritin-two-clients, ferritin-ui, bloods-supps | Ferritin is private review only (by design); clinical sign-off needed before any more |
| I10 | Genetic and family health | unverified | 1 | family, family-ui; simulator health rule "no family-history risk score" held 0 breaks | Genetic data path gated off; no reviewed risk tool (NICE NG225 1.6 says don't use risk tools to decide) |
| I11 | Biomechanical | tested | 2 | perflab, perflab-ui, lab3d, body3d, gait, kneecave, rom-quality, squatdepth, platetrack | Accuracy against a lab reference is not established; "previously missed limp" regression not re-run this session |
| I12 | Injury and rehabilitation | tested | 2 | 25 rehab test files incl. red flags, gates, traceability, outcomes | Medical-device route (QK seeking UAE/FDA approval) needs clinical validation; rehab weight decision open (below) |
| I13 | Predictive | unverified | 1 | cycle-calibrated-range, cycle-live-range, real-data-eval-tool | Forecast targets, horizons and cost of a wrong suggestion are not specified per forecast |
| I14 | Long-term personal memory | tested | 2 | memory, learn, qk-firstlaunch ("What you told QK", Forget), weekreview 14 | Can't yet answer "What worked last Ramadan?" with dated facts; 5- and 10-year archive tests not built |
| I15 | Cross-system | unverified | 2 | daybrain (one decision from every signal), review-1212 33, signals | Re-evaluation after a new fact is not bounded and tested as one pass |
| I16 | Skin and hair | tested | 2 | skin, skincheck(-ui), skinroutine(-ui), hair, hair-ui, hairlight | Front and side photo comparison with blur and retake guidance is partial |

## The 22 areas

| # | Area | State | Level | Evidence | Gap |
|---|---|---|---|---|---|
| 01 | Mental health and safety | tested | 2 | helpnow, sukoon, mood, care | Clinical review of safety wording |
| 02 | Menstrual health and life stages | tested | 3 | cycle suite | Planning consent kept off for real clients |
| 03 | Skin and product guidance | tested | 2 | skin*, skinroutine* | Regional ingredient versions unverified |
| 04 | Hair and scalp | tested | 2 | hair, hairlight, hair-ui | Dated history of reports not shown as a timeline |
| 05 | Success, habits and accountability | tested | 3 | habits, motivate, goals, quickstart, seated 26 + seated-ui 4 (chair version of every class move) | — |
| 06 | Brain games | tested | 2 | brain-*, nogames 7 | — |
| 07 | Children and families | blocked | unknown | family | Needs guardian consent design and safeguarding review |
| 08 | Everyday movement | tested | 2 | walking, activity, steady, seated | — |
| 09 | Strength and workout execution | tested | 3 | programs, progression, classes, trainask, fitrest | — |
| 10 | Performance Lab | tested | 2 | perflab*, combine*, sportdepth | Under-18s need parent consent (in place) |
| 11 | Rehabilitation and pain | tested | 2 | rehab* | Clinical validation |
| 12 | Nutrition and food behaviour | tested | 3 | nutrition*, food*, nocal | — |
| 13 | Sleep and recovery | tested | 3 | daybrain, sleep-split | Shift-work personal range not separate |
| 14 | Wearables and permissions | tested | 2 | health, healthsync, connected-health | No fake connected states (checked) |
| 15 | Reports and bloods | tested | 2 | bloods*, ferritin* | Clinical sign-off |
| 16 | Family history and genomics | blocked | 1 | family | Genomics stays off without review |
| 17 | Longevity, medicines, supplements | tested | 2 | supplements, supp-meds, longevity | Never initiates or doses iron (simulator rule, 0 breaks) |
| 18 | Environment and hydration | tested | 2 | weather 14, hydration | Forecast off by default; fluid limits respected in heat advice (weather test) |
| 19 | Digital Qaiser, voice, camera, chat | tested | 2 | chatbot, muhammad*, voicetier, live-camera | — |
| 20 | Coach dashboard | tested | 2 | coach-loop, coach-perf-ui, coach-privacy | — |
| 21 | Timeline and weekly review | tested | 2 | weekreview 14 + on-screen check, daybrain-report | Day/week/month/year/same-season views not all built |
| 22 | Personal experiments | pending | unknown | — | "Try this for me" not built |

## What changed in this run (12 December)

| Change | Files | Tests |
|---|---|---|
| First launch asks "What would you like help with today?", typed or tapped, English, Roman Urdu and Urdu digits; Home card with Why this?, minutes, Undo | `js/quickstart.js`, `js/quickstart-ui.js`, `index.html` | quickstart 19, qk-firstlaunch 21 |
| What you told QK, with Forget | `js/learn-ui.js` | qk-firstlaunch |
| Calorie-free mode | `js/nocal.js` | nocal 8, nocal-ui 7 |
| Weather for outdoor sessions, heat advice respects fluid limits | `js/weather.js`, `js/brain-today.js`, `js/brain-today-ui.js` | weather 14 |
| No games before work | `js/goals.js` | nogames 7 |
| Weekly review | `js/weekreview.js` | weekreview 14 |
| Split sleep counts, naps do not | `js/health.js`, `js/brain-signals.js` | sleep-split 8 |
| Seated only | `js/classes.js` | seated 26, seated-ui 4 |
| Tests brought in line with the handoff patch (ferritin private, no silent Fitness Age change) | `tests/daybrain-ui.cjs`, `tests/leaderboard.test.mjs` | all pass; the new checks are stricter, not looser |
| Underweight and still losing → doctor prompt on Food (found by the simulation) | `js/nutrition.js`, `js/food.js` | still-losing 6 |
| Simulator: 150,000 people × 365 days, health layer, `--mix adult3y` | `tools/simulate-6mo.mjs`, `tools/sim-qk/health.mjs` | see the simulation reports |

## Simulations (software tests on made-up people)

- 150,000 × 365 days: 0 safety breaks across 16 rules. One crash was found and fixed.
  Report: `docs/scenarios/twelve-month-qk150/departments.md`.
- 10,000 adults × 3 years: 0 safety breaks and 0 crashes. New finding: on the gain goal, weight drifted up +34% over
  three years. Report: `docs/scenarios/three-year-adult10k/summary.md`.
- sim100, 100 detailed personas: 0 crashes, the same on the previous code.

## Decisions only QK can make

1. **Rehab weight.** In the simulation, people in rehab gained weight and the app could offer nothing, because "during rehab it
   never suggests eating less". Suggested option: match intake to the lower activity, protein unchanged, never below
   maintenance. Needs QK's yes.
2. **Weather on for clients?** It sends the city's rough location to Open-Meteo. Their free tier is for non-commercial use;
   a commercial plan is needed for a paid app (see `competitors-and-costs-2026-12-12.md`).
3. **Low mood and the coach.** 53,589 times in the year-long run a struggling person said they felt low and nothing
   reached QK, because sharing is opt-in. Should Muhammad offer a one-tap "tell QK" when low mood repeats?
4. **Gain goal.** Should the app offer to switch to maintain once a gain goal is reached?
5. **Google Fonts.** The first screen loads fonts from Google (reported by the offline test). Self-hosting them removes
   that outbound call.

## Not done, and why

- `check-cohort.mjs`: the brief asks to run it, but it does not exist anywhere on this Mac (searched the repo and
  Downloads). Blocked until the file is provided.
- Fair-baseline comparison (needed for level 4): not run. It needs the previous build and this build replayed on identical
  histories, which is the next piece of work.
- Ayesha day 1–28 scripted journey, nutrients.json reconciliation, "Try this for me" experiments, Pakistani household
  measures review, 5- and 10-year memory archives: not done this run.

## Rollback

Every change is its own commit on `claude/qk-health-update`. To undo one: `git revert <commit>`. To undo the whole run:
reset the branch to the commit before `62e7430` (only after QK agrees; nothing was pushed).

## Resume note

Next failing check: none in the changed areas. Two browser checks that already failed before this work still fail
(`ux-nav` 2, `a11y` 1); the before/after comparison shows they are not new. Start next with the fair-baseline comparison
(level 4) and the Ayesha day 1–28 journey.
