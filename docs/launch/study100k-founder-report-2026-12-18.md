# 100,000-person study: founder report (18 December 2026)

**Synthetic simulation.** Every person here is invented. The app's own code ran for each of them, and a behaviour model made their choices. The behaviour numbers are assumptions, not measured facts. Nothing here is a sales forecast, a real retention figure or a clinical result.

From QK's brief `QK-Claude-Code-Full-Prompt-100000-Clients.md` (Stage B, §9–16). The earlier report from 17 December is kept unchanged as `study100k-founder-report-2026-12-17.md`.

## What was run

- **Builds compared:**
  - **Starting tree:** `7119688c` (sw v287), frozen read-only at `.claude/worktrees/start-7119688c`.
  - **Stage A candidate:** `dbdce363` (sw v290), frozen at `.claude/worktrees/candidate-dbdce363`.
- **Evaluator:** the corrected simulator v2 (`tools/study100k/`, evaluator 2.0.0), with the locked manifest `6d1a6fe32e6dc921…`. The manifest was verified at start: 100,000 unique IDs and exact family quotas.
- **Runs:** 19 complete runs, all 100,000 people in each, with 0 app exceptions and 0 harness errors in every run.
  - Both builds, one year, under the neutral, conservative, central and favourable assumptions.
  - The central year repeated with three behaviour seeds: 20261217, 20261218 and 20261219.
  - The central assumptions continued to day 1,095 (three years).
  - Five single-feature experiments on the candidate, each with one feature switched off.
- **Paired intervals:** 1,000 bootstrap resamples of matched people.
- **Outputs:** `~/shredbyqk-study100k/v2/reports/main-pair/`. There is one folder per comparison, each with an offline `dashboard.html`, the CSV tables and `summary.json`; `index.json` lists them all.
- **Not run:**
  - **Old versus proposed scoring inside the simulation.** The candidate keeps scoring v1 because the v2 switch is off. The mechanical difference is covered by `tests/scoring-v2.test.mjs` (60 checks) and the counts below.
  - **The 13-row feature table in §12A.** Five of its rows were run as switch-off experiments; the other rows have no switch in the simulator yet.

## One-page dashboard (candidate `dbdce363`, central assumptions, first year)

> Of 100,000 synthetic entrants:
> - 52,417 started;
> - 20,942 completed a first action within 24 hours;
> - 30,386 were meaningfully active at day 30;
> - 20,972 explicitly left;
> - 9,692 were inactive at day 365 without an explained exit;
> - 9,310 achieved their primary goal by its deadline.
>
> These are modelled scenarios under the central assumptions.

| Step (prior-step denominator) | People |
|---|---:|
| Reached the app | 100,000 |
| Started setup | 52,417 (52.4%) |
| Accepted a plan | 40,204 (76.7% of starters) |
| Deferred setup, not refused | 4,203 |
| Refused the commitment, then lost | 1,222 |
| First real action within 24 hours | 20,942 |
| Active at day 7 | 30,986 |
| Active at day 30 | 30,386 |
| Active at day 365 | 16,188 |

**Status ledger.** Each person is counted once, by their status at that day. Inactivity uses the 28-day rule. The 14- and 60-day versions are in `status-ledger.csv`.

| Status | Day 1 | Day 7 | Day 30 | Day 90 | Day 180 | Day 365 |
|---|---:|---:|---:|---:|---:|---:|
| Never started | 47,583 | 47,583 | 47,583 | 47,583 | 47,583 | 47,583 |
| Started, never activated | 31,577 | 19,496 | 12,544 | 11,363 | 10,692 | 10,070 |
| Active on plan | 20,744 | 30,986 | 30,258 | 16,654 | 13,273 | 13,809 |
| Active in maintenance | 0 | 0 | 128 | 2,637 | 2,880 | 2,379 |
| Paused | 96 | 547 | 1,765 | 1,266 | 974 | 1,007 |
| Graduated | 0 | 0 | 94 | 2,425 | 3,275 | 2,626 |
| Explicitly left | 0 | 1,388 | 6,833 | 10,709 | 12,287 | 12,834 |
| Inactive, no explained exit | 0 | 0 | 795 | 7,363 | 9,017 | 9,692 |
| Unknown | 0 | 0 | 0 | 0 | 19 | 0 |

Every column totals 100,000.

## The main comparison: starting tree versus today's candidate

**The result is no difference. Every one of the 100,000 people ends the same way on both builds**, under all four assumption sets, all three seeds and the three-year run. Gained 0, lost 0 and 95% interval [0, 0] for being active, reaching a goal, early abandonment and maintenance. The goal, exit-reason and recognition tables also match row for row.

**This is a real result, not a broken comparison:**
- The two runs used different code. The JavaScript fingerprints differ, and so do the run checksums (`3bdeecd7…` against `5f37d312…`).
- The feature experiments, using the same pipeline, do find differences (below).
- Nine of the modules the simulator calls differ between the two builds. Today's changes to them were safety wording, privacy, server consent, switched-off features (scoring v2, goal records, family share, blood plan preview) and test fixes. None of those changes anything the behaviour model responds to.
- The goal-record module (`js/goalrecord.js`) is not one of the modules the simulator loads, so its effect is untested here.

So the candidate is **as good as the starting tree on every simulated outcome, and safer by the Stage A tests**, but this study cannot show that today's work kept more people.

**Historical correction (§13A).** The 17 December report's headline was rerun on the corrected evaluator, with the same people. Comparing `0d95acb` with `911d01fe` at the central setting, active at day 365 was 12,354 against 16,188: +3.83 points, interval 3.71 to 3.96, with 4,051 gained and 217 lost. The old evaluator had said +4.80 points (10,942 against 15,743). The corrected goal count by deadline is 9,310, not 17,365, because 12,365 behaviour goals are now marked "not simulated" instead of being counted as reached. The full reconciliation is in `~/shredbyqk-study100k/v2/reports/historical/` (`reconcile.json`, `study-corrections.md`).

## How much depends on the assumptions

Active at day 365 on the candidate, out of 100,000:

| Assumption set | Active (plan + maintenance) | Left | Inactive, no exit |
|---|---:|---:|---:|
| Conservative | 5,095 | 12,481 | 9,834 |
| Neutral | 15,168 | 13,515 | 10,223 |
| Central | 16,188 | 12,834 | 9,692 |
| Favourable | 31,036 | 9,598 | 6,822 |

The central year repeated on three behaviour seeds gave 16,188, 16,000 and 15,927 active: a spread of 261 people. Moving between assumption sets changes the answer about 100 times more than changing the seed does. **The assumptions decide the level. Only the paired differences are worth reading.**

## Which features helped or hurt (central, first year, one switched off at a time)

| Switched off | Active at day 365 | Goal by deadline | Not active by day 30 | Read as |
|---|---|---|---|---|
| Recognition of wins | **−2.07 pts** (−2.15 to −1.97) | −0.32 | +0.12 | Helps most, in the model |
| Lighter sessions | −0.09 (−0.11 to −0.07) | −0.06 | +0.09 | Small help |
| Quick Start | +0.01 (−0.01 to 0.02) | −0.02 | +0.06 | Helps early starts only |
| Competition | **+0.40** (0.36 to 0.44) | +0.18 | −0.17 | Hurts slightly in the model |
| Reminders | **+0.87** (0.80 to 0.94) | −0.09 | +0.11 | Mixed: helps the first month, then fatigue costs more |

All five are **model-dependent**. Each effect exists only because the behaviour model gives that feature an effect. Treat them as hypotheses for a real pilot, not findings.

## Why people left (central, candidate)

38,624 people left at least once, 20,972 of them explicitly. 32,671 returned at least once, with 53,602 return events in all. The model's hidden cause is shown beside what the app actually heard:

| Cause (model only; the app never sees this) | People | Said this reason when leaving |
|---|---:|---:|
| Lack of time | 26,136 | 9,054 |
| Plan mismatch | 6,941 | 2,397 |
| Reminder fatigue | 2,617 | 944 |
| Unwanted competition | 1,419 | 480 |
| Travel or life change | 664 | 222 |
| Affordability | 457 | 179 |
| Pain or illness | 390 | 142 |

25,206 leavers gave no reason, because they were not asked or did not answer. **Everything in the left column is an assumption of the model.** The right column is what an app would actually learn.

## Goals

Of the 52,417 starters:
- Outcome goals: 8,843 reached by deadline, 3,720 reached late, 7,347 missed the deadline, 2,830 withdrawn, 1,583 without enough evidence.
- Behaviour goals: 467 reached by deadline, 183 late, 5,226 missed, 1,269 withdrawn, 574 without enough evidence, and 12,365 **not simulated**, because the simulator cannot yet see what counts as reaching them.
- 8,010 set no goal.

**Recognition gap:** where the simulator could check, the app recognised 1,655 achievers (1,163 on time plus 492 late) and missed 585. Most achievers (10,721) were never checked, because the app has no goal check for their goal type in the modules the simulator loads.

**Scoring (v1, now live):**
- 34,428 people had at least one unfinished strength or rehab session.
- 32,035 people, in 169,113 person-weeks, had weekly points that differ from a finished-sessions-only rule.
- Among the 21,755 people who opted into a competition, 11,974 would have a different monthly award proposal: 4,573 would lose one and 4,663 would gain one.

This is the case for switching scoring v2 on at a period boundary. That remains your decision.

## Answers to your seven questions

1. **How many people, for how long?** 100,000 distinct synthetic people per run, all completed, for one year in each of 18 runs and three years in the central pair. Zero app crashes.
2. **Began, activated, active, paused, left, returned, graduated?** At day 365 under the central assumptions:

   | Status | People |
   |---|---:|
   | Never started | 47,583 |
   | Started but never activated | 10,070 |
   | Active on plan | 13,809 |
   | Active in maintenance | 2,379 |
   | Paused | 1,007 |
   | Graduated | 2,626 |
   | Explicitly left | 12,834 |
   | Inactive without saying why | 9,692 |

   Over the year, 32,671 came back at least once. The other horizons are in the status table above.
3. **Goals?**
   - **Reached:** 9,310 by the deadline and 3,903 late.
   - **Missed:** 12,573 missed the deadline.
   - **Not enough evidence:** 2,157.
   - **Not simulated:** 12,365 behaviour goals.
   - **Stayed there:** 7,598 achievers were still active at day 365.
4. **Why did people leave, and how much is assumption?** In the model, mostly lack of time (26,136), then plan mismatch (6,941). The causes are 100% assumption. What the app actually heard: 9,054 said lack of time, and 25,206 said nothing.
5. **What helped or hurt?** In the model:
   - **Helped:** recognising wins helped most, and lighter sessions helped slightly.
   - **Hurt:** reminders and competition slightly lowered year-one activity, through fatigue and unwanted pressure.
   - **No clear effect:** Quick Start made no clear difference.

   All of these are model-dependent.
6. **What did today's build change for the same people?** Nothing measurable: 0 gained and 0 lost on every outcome. The changes were safety, privacy, server consent and switched-off features, and the simulator does not model any of those. The real improvement on record is the earlier one, `0d95acb` to `911d01fe`: +3.83 points active at one year on the corrected evaluator.
7. **First five things to fix or test:**

   | # | Fix or test | Test users affected | Confirm with |
   |---|---|---:|---|
   | 1 | Wire goal records (`js/goalrecord.js`) into recognition and into the simulator. | 10,721 achievers never checked; 585 missed | Pilot: share of confirmed goal achievers who get a correct "goal reached" |
   | 2 | Offer a 10–15 minute version of every planned session (time pressure). | 26,136 (model cause); 9,054 said it | Pilot: completion of shortened sessions; return within 7 days |
   | 3 | Ask one optional, non-leading question at exit. | 25,206 left without a reason | Pilot: response rate, and the reasons people give |
   | 4 | Test reminder frequency caps, and a quiet mode after two ignored reminders. | 2,617 (model); +0.87 pts when off | A/B in the pilot: 7-day voluntary return, opt-outs |
   | 5 | Keep rankings opt-in, and switch scoring v2 on at the next period. | 21,755 competitors; 32,035 with point differences | Pilot: bottom-half 4-week adherence, disputes |

## What this evidence supports

The candidate is **ready for internal testing and a small consented pilot**, not wider release. The pilot plan is in `docs/launch/pilot-plan.md`, and the release gates are in `docs/launch/release-gates.md`. The synthetic results cannot show that anything retains real clients. The pilot is how to find out.

## Reproduce

```bash
cd .claude/worktrees/fix-everything
TZ=Asia/Dubai NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules node tools/study100k/run.mjs pair ../start-7119688c ../candidate-dbdce363 --sets neutral,conservative,central,favourable --days 365 --seeds 20261217,20261218,20261219 --extend-central 1095 --features all
```

The command resumes from the last finished shard if stopped. To replay one person:

```bash
TZ=Asia/Dubai node tools/study100k/run.mjs replay --root ../candidate-dbdce363 --id QK012345 --set central --days 365
```
