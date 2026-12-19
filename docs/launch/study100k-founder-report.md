# 100,000-person study: founder report (19 December 2026, V300)

**Synthetic simulation.** Every person here is invented. The app's own code ran for each of them, and a behaviour model made their choices. The behaviour numbers are assumptions, not measured facts. Nothing here is a sales forecast, a real retention figure or a clinical result. No result here claims clinical validation or real retention improvement.

This report answers Phase 8 of the V300 audit remediation brief (18 December), sections A to J. The 18 December report is kept unchanged as `study100k-founder-report-2026-12-18.md`.

## What was run

- **Builds compared (paired, same people):**
  - **Audited baseline:** `ceec89af` (the SHA named in the brief), frozen at `.claude/worktrees/base-ceec89af`.
  - **V300 candidate:** `1411b121` (sw v304, pushed to `claude/integrate`), frozen at `.claude/worktrees/cand-1411b121`.
- **Evaluator:** 2.1.0 (`tools/study100k/`), the locked manifest `6d1a6fe32e6dc921…`, and 100,000 unique IDs with exact family quotas.
  - New in 2.1.0: goal records are wired in, every exit and return is kept as history, and outcomes have 11 reporting states.
- **Runs:** 19, all complete. Every run had 100,000 people, 0 app exceptions and 0 harness errors (`founder/I-runs.csv`).
  - **Both builds:** one year under the neutral, conservative, central and favourable assumptions.
  - **Seeds:** the central year repeated on behaviour seeds 20261217, 20261218 and 20261219.
  - **Three years:** the central assumptions continued to day 1,095.
  - **Feature experiments:** five on the candidate, each with one feature switched off.
- **Paired intervals:** 1,000 bootstrap resamples of matched people.
- **Machine:** an 8-core Mac with 7 workers, about 70 people a second per run, from 19 December 00:40 to 09:26 Pakistan time.
- **Outputs:** `~/shredbyqk-study100k/v2/reports/v300-pair/`.
  - **Comparison folders:** one per comparison, each with an offline `dashboard.html`, CSV tables and `summary.json`.
  - **Founder tables:** the folder `founder/` holds `founder-summary.json` and the tables `A-funnel.csv`, `A-status-ledger.csv`, `B-retention.csv`, `C-goals-by-family.csv`, `C-goal-coverage.csv`, `D-exit-reasons.csv`, `E-miss-reasons.csv`, `F-features.csv`, `G-decisions.csv`, `H-cohorts-family.csv`, `H-cohorts-country.csv` and `I-runs.csv`.
- **Not run:**
  - **Scoring v2 inside the simulation.** The switch stays off, as the brief requires.
  - **8 of the 13 feature arms.** They have no switch in the simulator yet. The five that do are recognition, Quick Start, lighter sessions, competition and reminders.

All figures below are the **candidate, central assumptions, seed 20261217**, unless stated otherwise. Every table reconciles to 100,000 unique entrants.

## The main comparison: audited baseline versus V300 candidate

**No difference. Every one of the 100,000 people ends the same way on both builds** under all four assumption sets, all three seeds and the three-year run. For active at the horizon, goal by deadline, early abandonment and maintenance: 0 gained, 0 lost, 95% interval [0, 0]. The scoring counts and the status ledger also match exactly.

It is a real result, not a broken comparison:
- **Different code:** the two builds' JavaScript fingerprints differ (`367172f6…` against `3efa84d6…`).
- **The pipeline does find effects:** the feature experiments below show differences.
- **What V300 changed is outside the model:**
  - safety gates such as the activity gate and the competition evidence rules;
  - presentation states for goals;
  - first-action wording;
  - replay gap handling;
  - the evaluator itself;
  - switched-off features.

  None of these changes anything the behaviour model responds to at default settings.

So V300 is **as good as the audited baseline on every simulated outcome**, and safer by its own tests. This study cannot show that it keeps more people.

## A. Where the 100,000 went

| Step (denominator: the step above) | People |
|---|---:|
| Reached the app | 100,000 |
| Started setup | 52,417 (52.4%) |
| Accepted a plan | 40,204 (76.7% of starters) |
| Deferred setup, not refused | 4,203 |
| Refused the commitment, then lost | 1,222 |
| First real action within 24 hours | 20,942 (52.1% of plan accepters) |

**Status ledger.** Each person is counted once, by their status on that day. "Inactive" uses the 28-day rule; the 14-day and 60-day versions are in `status-ledger.csv`.

| Status | Day 1 | Day 7 | Day 30 | Day 90 | Day 180 | Day 365 | Year 2 | Year 3 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Never started | 47,583 | 47,583 | 47,583 | 47,583 | 47,583 | 47,583 | 47,583 | 47,583 |
| Started, never activated | 31,577 | 19,496 | 12,544 | 11,363 | 10,692 | 10,070 | 9,813 | 9,792 |
| Active on plan | 20,744 | 30,986 | 29,186 | 14,056 | 10,337 | 10,923 | 12,079 | 13,432 |
| Active, returning after a break | 0 | 0 | 1,032 | 2,752 | 3,370 | 3,342 | 3,257 | 3,218 |
| Active in maintenance | 0 | 0 | 127 | 2,490 | 2,481 | 1,930 | 1,978 | 1,990 |
| Paused | 96 | 547 | 1,765 | 1,267 | 978 | 1,010 | 1,130 | 1,278 |
| Graduated | 0 | 0 | 94 | 2,396 | 3,181 | 2,534 | 1,511 | 907 |
| Stopped the programme (said so) | 0 | 1,388 | 6,783 | 10,593 | 12,162 | 12,715 | 12,610 | 12,293 |
| Cancelled membership | 0 | 0 | 93 | 201 | 260 | 281 | 297 | 318 |
| Inactive, no reason known | 0 | 0 | 793 | 7,299 | 8,937 | 9,612 | 9,742 | 9,189 |
| Sync delayed (records may still arrive) | 0 | 0 | 0 | 0 | 19 | 0 | 0 | 0 |

Every column totals 100,000. Years 2 and 3 come from the three-year run of the same people.

Over the first year:
- **Left:** 38,661 people left at least once. 28,757 of them told the app at least once, and 25,150 went silent at least once.
- **Returned:** 32,944 people came back at least once, with 53,895 return events in all.
- **Active again at the end:** 14,214 people who had left were active at day 365.
- **Graduated:** 3,793 people graduated at some point.

## B. Retention

**Definitions:**
- **Lifecycle activity:** active on plan, returning, or in maintenance, using the 28-day rule. This is a rolling status, not "did something that exact day".
- **Exact-day activity** (an action on that calendar day) is **not tabulated** by evaluator 2.1.0, so it is not reported here. Adding it is item 7 in section J.

| Day | Active | Of 100,000 entrants | Of 52,417 starters |
|---|---:|---:|---:|
| D1 | 20,744 | 20.7% | 39.6% |
| D3 | 26,645 | 26.6% | 50.8% |
| D7 | 30,986 | 31.0% | 59.1% |
| D14 | 32,714 | 32.7% | 62.4% |
| D30 | 30,345 | 30.3% | 57.9% |
| D60 | 22,802 | 22.8% | 43.5% |
| D90 | 19,298 | 19.3% | 36.8% |
| D180 | 16,188 | 16.2% | 30.9% |
| D365 | 16,195 | 16.2% | 30.9% |
| Year 2 (D730) | 17,314 | 17.3% | 33.0% |
| Year 3 (D1,095) | 18,640 | 18.6% | 35.6% |

The rise in years 2 and 3 comes from people returning after breaks in the model. It is an assumption, not evidence.

**How much depends on the assumptions** (active at D365, candidate):
- **Conservative:** 5,096
- **Neutral:** 15,176
- **Central:** 16,195. The seeds gave 16,195, 16,001 and 15,939, a spread of 256 people.
- **Favourable:** 31,064

**The assumptions decide the level.** Only the paired differences are worth reading.

## C. Goals by department

There were 44,407 goals, one per person who set one; 55,593 people set none. Each goal gets one outcome:

| Outcome | Goals |
|---|---:|
| Reached by deadline | 6,564 |
| Reached late | 2,352 |
| Missed the deadline | 12,010 |
| Missed, then withdrawn by the person | 1,346 |
| Not enough evidence to judge | 1,705 |
| Paused (approved pause) | 284 |
| Not offered (weight goal refused for under-18s) | 284 |
| **Not simulated** | **19,862** |

"Progressing" does not appear. At the one-year horizon every deadline has passed, so the "not yet due" state is empty.

By journey (the rest are in `founder/C-goals-by-family.csv`):

| Journey | On time | Late | Missed | Withdrawn | Not enough evidence | Not simulated |
|---|---:|---:|---:|---:|---:|---:|
| Everyday | 1,615 | 594 | 3,035 | 342 | 414 | 0 |
| Strength | 1,453 | 528 | 1,469 | 217 | 308 | 0 |
| Running | 1,399 | 436 | 1,164 | 135 | 185 | 0 |
| First visit | 684 | 268 | 1,626 | 151 | 209 | 2,285 |
| Nutrition | 687 | 254 | 719 | 84 | 127 | 2,048 |
| Mind (quiet breaks) | 108 | 52 | 2,619 | 282 | 260 | 0 |
| Maintenance | 357 | 116 | 786 | 80 | 128 | 1,143 |
| Access | 261 | 104 | 592 | 55 | 74 | 830 |
| Rehab, cycle, skin, Performance Lab, longevity | 0 | 0 | 0 | 0 | 0 | 13,556 |

**Not simulated** means the simulator cannot judge that goal type, so no outcome is invented. The types are:
- pain-free range, which is clinical;
- jump retests;
- cycle check-ins;
- logged-meal days;
- longevity actions;
- skin and hair routines.

## D. Why people left

There were 76,563 exit episodes:
- 41,281 people stopped the programme and told the app;
- 34,436 went silent;
- 846 cancelled their membership.

Each cause the model gave is shown beside what the app actually heard.

| Cause (model only; the app never sees this) | Episodes | Declared when leaving |
|---|---:|---:|
| Lack of time | 53,635 | 18,659 |
| Plan mismatch | 13,880 | 4,825 |
| Reminder fatigue | 3,654 | 1,293 |
| Unwanted competition | 2,562 | 890 |
| Travel or life change | 1,274 | 428 |
| Affordability | 846 | 316 |
| Pain or illness | 712 | 258 |
| **Unknown: not asked, or not answered** | — | **49,894** |

- **The left column is 100% assumption.** The right column is what an app would actually learn.
- 17,732 people who left never gave any reason in any episode.
- 7,570 people's last explicit reason was hidden by a later silent exit. Evaluator 2.1.0 now keeps the whole history, so they are counted.

## E. Why goals were missed

There were 15,061 missed, withdrawn or not-enough-evidence goals. Each gets the first reason that applies, in this order:

| Reason | Goals | What it means |
|---|---:|---|
| Unrealistic target | 3,981 | The behaviour target was above the plan's weekly opportunities, for example 4 sessions a week on a 3-day plan. This is a goal-setting problem, not adherence. |
| Left before the deadline: stopped the programme | 4,732 | Left first, explicitly. |
| Left before the deadline: went silent | 3,839 | Left first, silently. |
| Left before the deadline: cancelled membership | 94 | |
| Adherence | 1,700 | Stayed, but did fewer actions than the goal needed. |
| Data gap | 715 | Too few actions to judge. |

Not separated by this evaluator:
- **Time pressure, equipment, discomfort and plan mismatch.** These sit inside "left before the deadline" through the exit causes in section D. They are not attributed per goal.
- **System defects.** No goal was missed because of an app exception; there were 0.
- **Unsupported evaluation.** This is the 19,862 not-simulated goals, which are not counted as missed.

## F. Which features helped, hurt or had no effect (inside the simulation)

Each feature was switched off on its own, with the same people. A positive number means **switching the feature off raised** that outcome.

| Switched off | Active at D365 | Goal by deadline | Not active by D30 | Read as (in the model) |
|---|---|---|---|---|
| Recognition of wins | **−2.06 pts** (−2.14 to −1.97) | −0.25 | +0.12 | Helps most |
| Lighter sessions | −0.09 (−0.11 to −0.07) | −0.04 | +0.09 | Small help |
| Quick Start | 0.00 (−0.01 to 0.02) | −0.01 | +0.06 | Helps the first days only |
| Competition | **+0.40** (0.36 to 0.44) | +0.13 | −0.17 | Helps early starts, then lowers year-one activity |
| Reminders | **+0.88** (0.81 to 0.95) | −0.04 | +0.11 | Mixed: helps the first month, then fatigue costs more |

These match 18 December within 0.1 point. **All five are model-dependent:** each effect exists only because the behaviour model gives that feature an effect. They are hypotheses for the pilot, not findings.

## G. Intelligence systems: appropriate, inappropriate, unsupported, withheld

Each module's decision was checked against an independent reference ("oracle") on injected test cases inside the run (`founder/G-decisions.csv`).

| Module | Decisions | Disagreements | Agreement |
|---|---:|---:|---:|
| Training recognition (finished versus unfinished sessions) | 1,744,860 | 0 | 100% |
| Competition scoring (weekly points) | 2,309,164 | 0 | 100% |
| Session write and read-back | 1,326,995 | 0 | 100% |
| Sign-up (missing required answer) | 53,532 | 0 | 100% |
| Sleep and mind "recent changes" | 44,749 | 0 | 100% |
| Goal transitions | 12,848 | 0 | 100% |
| Goal recognition (injected cases) | 5,546 | **8** | 99.9% |
| Supplement safety (upper-limit warning) | 3,425 | 0 | 100% |
| Wearables (duplicate removal) | 2,566 | 0 | 100% |
| Age gate | 2,000 | 0 | 100% |
| Competition privacy | 723 | 0 | 100% |
| Rehab safety | 140 | 0 | 100% |
| Awards (monthly prize proposal) | 21,755 people | no reference | **unsupported** |
| Memory, cycle, skin and hair, longevity, blood work, food photos, 3D replay | 0 | — | **not exercised** |

**Inappropriate decisions found in the journeys** (not the injected cases):
- **47 false habit achievements.** The app said a habit goal was reached when the model's truth said it was not; see section I.
- **2,718 missed real achievements.** See section I.

**Withheld decisions** are not tabulated by this evaluator, for example a safety hold that stopped a plan change. The activity gate and competition evidence rules have their own tests (`activity-gate.test.mjs`, `comp-evidence.test.mjs`).

## H. Results by cohort

All are synthetic groups, reported only as group counts.

| Cohort | Entrants | Started | First action ≤24 h | Active D30 | Active D365 |
|---|---:|---:|---:|---:|---:|
| Pakistan | 60,000 | 31,477 | 12,535 | 18,158 | 9,678 (16.1%) |
| UAE | 25,000 | 13,102 | 5,271 | 7,641 | 4,106 (16.4%) |
| Other countries | 15,000 | 7,838 | 3,136 | 4,546 | 2,411 (16.1%) |
| Ordinary situations | 80,000 | 41,931 | 17,268 | 24,880 | 13,341 (16.7%) |
| **Stress situations** (late sync, travel, device problems) | 20,000 | 10,486 | 3,674 | 5,465 | **2,854 (14.3%)** |

- **By journey:** active at D365 ranged from 15.2% (strength, Performance Lab) to 17.7% (cycle) of entrants (`founder/H-cohorts-family.csv`).
- **Experience level and schedule** are inputs to the model but are not broken out in its output tables.
- **The stress panel's 2.4-point gap** is the clearest cohort signal: device and sync problems cost people in the model.

## I. Defects and discrepancies

| Kind | Count | Notes |
|---|---:|---|
| App exceptions | **0** | In all 19 runs: 17 one-year runs and 2 three-year runs, 2.3 million simulated person-years |
| Harness errors | **0** | |
| Incomplete runs | **0** | |
| Safety conflicts | **0** found | The rehab safety and age gate oracle checks: 0 disagreements |
| **False achievements (FP)** | **47** | Habit goals only: 31 "planned sessions a week" (target 2 of 3 plan days) and 16 "quiet breaks a week" (target 2 of 2). The app's record says 4 weeks in a row were met; the model's truth says they were not. **Cause not yet found.** A week-boundary difference between the app's rule and the model's truth is the leading guess. Replay: `QK015498` (app said reached on day 23, deadline day 120) and `QK001534`. |
| **Missed achievements (FN)** | **2,718** | Squat 1,125, body weight 712, 5 km 870. In most cases the person stayed and the app checked many times (for example `QK000043`: weight reached on day 28, checked 20 times, app said "missed"). **Likely cause:** the app's evidence rules are stricter than the model's truth. The app uses a 7-day average of 3 or more weigh-ins, a squat load for 5–8 reps, and an outdoor 5 km split. Whether that is correct caution or a recognition gap needs a replay per case. |
| Goal recognition oracle disagreements | 8 | From 5,546 injected cases (`department-accuracy.csv`) |
| **Scoring discrepancy (v1, live)** | 32,041 people | They had weekly points that differ from a finished-sessions-only rule, over 169,347 person-weeks. Among 21,755 competitors, 11,995 would get a different monthly award proposal: 4,594 lose one and 4,682 gain one. Scoring v2 fixes this and stays off until QK switches it on at a period boundary. |

## J. Remaining improvements, ranked

| # | Improvement | Evidence | Reproduce | Regression test |
|---|---|---|---|---|
| 1 | Find why 2,718 real achievements went unrecognised, then fix the rule or document it as intended caution. | Section I, FN | `run.mjs replay --root ../cand-1411b121 --id QK000043 --set central --days 365` | Add the replay IDs as fixtures to `tests/goal-record.test.mjs` once the cause is known |
| 2 | Find and fix the 47 false habit achievements. | Section I, FP | Replay `QK015498`, `QK001534` | Same file: one case per FP pattern |
| 3 | Stop behaviour targets that exceed the plan's weekly days at goal setting, or offer the plan's maximum. | 3,981 unrealistic-target goals | `founder/E-miss-reasons.csv` | A new check in `tests/goals.test.mjs`: a 4-a-week target on a 3-day plan is adjusted with a notice |
| 4 | Ask one optional, non-leading question at exit. | 49,894 exits without a reason; 17,732 people never gave one | `D-exit-reasons.csv` | The pilot measures the response rate; no automatic messages |
| 5 | Offer a 10–15 minute version of planned sessions. | Lack of time is the top model cause, 53,635 episodes; 18,659 people said it | | A pilot test, one change at a time |
| 6 | Reminder cap and quiet mode after two ignored reminders. | +0.88 pts when off (model); 3,654 fatigue episodes | `feature-reminders/` | `tests/reminders.test.mjs`: the cap check |
| 7 | Extend the simulator to rehab, cycle, skin, Performance Lab, longevity and food logging; add exact-day activity. | 19,862 goals not simulated | `C-goal-coverage.csv` | Evaluator tests in `study100k-evaluator.test.mjs` |
| 8 | Look at device and sync resilience for the stress panel. | 14.3% against 16.7% active at D365 | `H-cohorts` | |
| 9 | Decide on scoring v2 at the next period boundary. | 32,041 people with point differences | `scoring-reconciliation.csv` | `tests/scoring-v2.test.mjs` (60 checks) |

## What this evidence supports

V300 is **ready for internal testing and a small consented pilot, not public release**:
- The pilot plan (updated today for Phase 9) is `docs/launch/pilot-plan.md`.
- The release gates are `docs/launch/release-gates.md`.
- The synthetic results cannot show that anything retains real clients; the pilot is how to find out.
- There is no readiness score.

## Reproduce

```bash
cd .claude/worktrees/cand-1411b121
TZ=Asia/Dubai node tools/study100k/run.mjs pair ../base-ceec89af ../cand-1411b121 --base-name base-ceec89af --cand-name cand-1411b121 --days 365 --seeds 20261217,20261218,20261219 --extend-central 1095 --features all --workers 7 --report v300-pair
```

The run resumes from the last finished shard if stopped. Tonight's run used `MAX_WORKERS = 7` in the candidate's copy of `run.mjs`. That is a local tooling edit that is not committed and does not change results; the checksums are per shard.

To replay one person:

```bash
TZ=Asia/Dubai node tools/study100k/run.mjs replay --root ../cand-1411b121 --id QK015498 --set central --days 365
```

The founder tables are rebuilt from the run reports with `node tools/study100k/founder-agg.mjs`.
