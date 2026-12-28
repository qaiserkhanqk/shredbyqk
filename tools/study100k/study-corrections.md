# Study corrections: evaluator v1 to evaluator v2 (18 Dec 2026)

Synthetic people only. These are modelled scenarios, not predictions, and no figure here is a measurement of real users.

Frozen code used: old app `0d95acb0`, first candidate `911d01fe`. Manifest: the locked 100,000-person manifest
`6d1a6fe32e6dc921` (re-checked by `verify.mjs`; reused unchanged). Old figures: the published 17 Dec runs in
`~/shredbyqk-study100k/runs/{baseline,candidate}-central-365`. New figures: `~/shredbyqk-study100k/v2/runs/`
(central assumptions, 365 days, behaviour seed 20261217). Report folder: `~/shredbyqk-study100k/v2/reports/historical/`
(all §16A CSVs, `reconcile.json`, offline `dashboard.html`).

## What changed in the evaluator, and why

Each item has a test in `tests/study100k-evaluator.test.mjs` that fails on evaluator v1 (`STUDY_EVAL=v1`) and passes on
v2. Results: v2 14 passed, 0 failed; v1 3 passed, 11 failed (every §9A item fails; the three that pass check build capabilities, not the evaluator).

1. **Real save and read-back.** v1 wrote sets with `workoutSlot: 0`. The candidate's outcome writer accepts only `am`
   or `pm`, so every outcome write on 911d01fe was rejected and the reader returned "started", shown on Home as
   "Activity logged". v1 counted that as recognition. v2 stamps each session the way the phone does
   (`worklog.workoutStamp`, intended start in Dubai time), links sets, opportunity, plan and workout by the same IDs,
   checks the write succeeded and that `sessionIndex` reads back the intended day, link and outcome. Two sessions on one
   morning stay separate. A build without an outcome writer (0d95acb) is recorded as "unavailable", never given a fake
   success.
2. **Points measured with the build's own `weekScore()`.** v1 used `dayEvidence().training.met` as a stand-in for
   points. v2 calls `leaderboard.weekScore` twice per person-week (with and without the unfinished sessions, everything
   else identical) and records the signed training-point and total differences, then ranks and monthly award proposals
   with `ranked`, `monthTotals` and `awards.proposeAwards` in synthetic communities of 20 [J]. It detects
   `weekScore(S, ws, now, {rule})` and `SCORING`; none of the three frozen builds expose them, so only v1 rules run.
3. **Counted separately.** People with an unfinished session; people whose activity flag was true; people with a nonzero
   weekly points difference; competitors whose rank changed; people whose prize proposal changed. Each as unique people,
   person-weeks (or person-months) and events.
4. **Recognition in both directions.** v1 only looked for false "completed" claims on strength. v2 scores each finished
   or unfinished strength, rehab, run, hybrid and calm session as a true win shown, missed win, false praise or correct
   silence, and keeps generated, visible and acknowledged messages apart.
5. **Re-audited fixtures.** Weight goals use the app's 7-day mean; an ambiguous supplement label is "not scored"
   instead of a miss; a skipped optional wellbeing answer is information, not a refusal; activation uses exact
   timestamps with a 24-hour boundary; runs are judged (v1 only judged runs that were misfiled as strength). Behaviour
   goals: v1 counted logged sets (a three-set session counted as three sessions) and judged meal, routine, cycle and
   health-action goals from training sets; v2 counts days with a finished action and labels goal kinds the model does
   not simulate as "not-simulated".
6. **Department tracing.** Every department decision that ran through the real module is counted, with
   disagreements against an independent reference. Departments with only unit tests (memory, cycle, skin and hair,
   longevity, blood work) or none (food photos, 3D replay) are listed as such in `department-accuracy.csv`, never as
   0% or 100%.
7. **Lifecycle ledger from ordered events.** One status per person per checkpoint, with the §13 precedence. A silent
   leaver is not marked as left; leaving, returning and leaving again, graduating then returning, pauses and sync gaps
   are handled; totals reconcile to the IDs (unknown 0, unresolved 0 at every checkpoint). A hand-calculated
   mini-cohort, including people who never start, is in the tests.

## Effect on the same frozen build (911d01fe), old evaluator against new

Same 100,000 IDs, same frozen code, same manifest. The behaviour random streams are also new in v2 (one stream per
person and event, so an extra app call cannot shift later draws), so individual journeys differ; the totals below mix the
measurement change with that stream change. The paired build effect further down is the cleaner comparison.

| Measure (911d01fe) | Old evaluator | New evaluator |
|---|---:|---:|
| Finished sessions recognised (events) | 1,362,921 | 1,511,258 |
| Missed wins (finished, not recognised) | 0 (not measured) | 0 |
| False "completed" praise | 0 | 0 |
| Runs judged | 7,711 | 202,590 |
| Supplement labels read / misread / missed warnings | 3,334 / 0 / 0 | 3,425 / 0 / 0 |
| Primary goal achieved by deadline | 17,365 | 9,310 |
| of which behaviour goals | 7,423 | 467 (12,365 not simulated) |
| Active at day 365 | 15,743 | 16,188 |
| Explicitly left by day 365 | 11,252 | 12,834 |
| Inactive without an explained exit at day 365 | 9,655 | 9,692 |
| Graduated by day 365 | 4,634 | 2,626 |
| Unknown status at day 365 | 0 | 0 |

On 911d01fe under the old evaluator, the outcome write was rejected for every session. Under v2 it succeeds:
1,325,939 writes, every one read back with the intended day, link and outcome.

Same comparison on the old app (0d95acb), which the new evaluator exposes much more clearly:

| Measure (0d95acb) | Old evaluator | New evaluator |
|---|---:|---:|
| False "completed" praise (events / people) | 157,021 / 31,733 | 230,367 / 35,341 |
| Missed wins | 0 (not measured) | 97,368 |
| Runs judged / told "planned session completed" | 3,665 / 3,665 | 127,335 / 58,457 |
| Training-recognition agreement with the reference | not measured | 77.2% |

Of the old app's missed wins, nearly all are runs (about 69,000 plain runs and hybrid-day runs) and finished strength
sessions shown only as "Activity logged" (about 28,500).

## Scoring and prizes (new, v2 only)

Points measured with each build's own `weekScore()`, rule v1 (no build has v2):

| | 0d95acb | 911d01fe |
|---|---:|---:|
| People with an unfinished session | 33,782 | 34,428 |
| People whose activity flag was true on such a day | 33,747 | 34,390 |
| People with a nonzero weekly points difference | 31,789 | 32,035 |
| Person-weeks with a points difference | 144,345 | 169,113 |
| Total training points from unfinished sessions | 1,705,092 | 2,001,607 |
| Opted-in competitors | 21,589 | 21,755 |
| Competitors whose weekly rank changed at least once | 21,576 | 21,746 |
| Competitors whose monthly prize proposal changed | 11,955 | 11,974 |
| would lose a proposed prize without those sessions | 4,160 | 4,573 |
| would gain one | 4,178 | 4,663 |

The training-points difference equals the total difference in every person-week: unfinished sessions only move the
training component. The independent check of the training component agreed with `weekScore` in all 2.3 million
person-weeks. Synthetic communities of 20 make rank changes common; the size is a judgement and the counts scale with it.

## §13A: the old headline figures, reconciled by ID

| | Old (v1) | New (v2) |
|---|---|---|
| Active at day 365, 0d95acb vs 911d01fe | 10,942 vs 15,743 | 12,354 vs 16,188 |
| Paired: gained only / lost only | 4,963 / 162 | 4,051 / 217 |
| Difference, 95% paired bootstrap | +4.80 pts (4.66 to 4.94) | +3.83 pts (3.71 to 3.96) |
| Goal achieved by deadline, difference | +0.86 pts (0.81 to 0.92) | +0.78 pts (0.72 to 0.84) |
| Early abandonment (not active at day 30) | not reported | -0.49 pts (-0.53 to -0.44) |
| Maintenance after goal | not reported | +2.27 pts (2.17 to 2.38) |
| Sign-up blocked in the old app, then accepted / first action / within 24 h | 945→1,234 / 939→1,226 / 484→629 | 956→1,277 / 945→1,265 / 500→672 |

The direction holds and the size shrinks by about a fifth. Three things account for the change: runs and finished
strength sessions are now judged on what the app actually shows (the old app loses more recognition than v1 could see,
but the candidate also no longer gets credit for a session it failed to save); behaviour goals are no longer judged from
set counts; and the ledger no longer marks silent leavers as left.

1,000 paired bootstrap resamples of matched people, seed 20261218. All figures are modelled under the central
assumptions; behavioural parameters are unchanged from v1 and listed with sources in `README.md`.

## Controls and reproducibility

- Baseline run twice under two names: identical shard checksum, every paired difference 0.00 (0.00 to 0.00).
- Resume after a stop: identical checksum to an uninterrupted run.
- Evaluator v1 re-run today on 1,000 IDs of 911d01fe matches the published 17 Dec shards for 980 people; the other 20
  differ only in the weight-goal recognition fixture corrected in commit c96a0c85. The published v1 runs were therefore
  reused as "old evaluator" figures rather than re-run.
- Pruning old records does not change any output (40-person day-by-day reference, also a unit test).

## Limits

- The comparison of evaluators on one build cannot hold behaviour draws fixed, because v2 introduced per-event random
  streams on purpose. Per-person "gained/lost" between v1 and v2 on the same build (13,258 / 12,813 on 911d01fe) is
  mostly that stream change, not a measurement effect.
- The manifest ties pregnancy and cycle opt-in to gender (never for men or "another"). It passes every §9 quota and
  coverage check, but this is a modelling choice to confirm before the main pair.
- Awards are compared arm against arm only; there is no independent prize reference.
- No build exposes `SCORING`, so the v2 scoring rule has not been measured yet.

## Evaluator 2.1.0: every exit kept, goals judged by the app (18 Dec 2026, v300 audit phase 6)

An independent smoke test (every 200th manifest row from 0, 500 people, 365 days, central, behaviour seed 20261217)
found that 2.0 kept only the LAST exit and called any exit before a goal's deadline a "withdrawal". Reproduced on the
2.0 code before any change, and re-run on 2.1.0 (same people, same draws; the exit process is unchanged):

| Measure (500 people) | 2.0 report | 2.1.0 history |
|---|---|---|
| Started | 297 | 297 |
| People who ever told the app they stopped | 156 (not reported) | 156 |
| People whose last exit was one they told the app about | 116 | 116 |
| Explicit exit hidden by a later silent exit | 40 lost | 40 kept (41 counting one silent membership cancellation) |
| People who ever exited (any kind) / exit episodes | not reported | 217 / 422 |
| Return episodes / people who returned | not reported | 290 / 186 |
| Goals "withdrawn" | 22, of which 9 tied to a silent final exit | 0 withdrawn before a deadline; 11 "missed-then-withdrawn", every one with an explicit goal-withdrawn event |
| App exceptions | 0 | 0 |

QK002801 (silent exit day 2, return day 132, told the app "lack of time" day 143, return day 259, silent exit day
280): 2.0 reported one silent exit; 2.1.0 keeps all three episodes and both returns. QK006201 (quiet-breaks goal of 3 a
week with 2 planned opportunities, silent exit day 35): 2.0 said "withdrawn"; 2.1.0 says missed, reason "unrealistic
target" (the plan offered fewer opportunities than the goal needed), with the silent exit kept as context.

Goal coverage in the locked manifest: 55,198 of 100,000 goals can be judged by `js/goalrecord.js` in this study (squat
17,465; body weight 11,014; quiet breaks 9,357; 5 km 9,354; planned sessions 8,008); 44,802 are reported as not
simulated with the reason (pain-free range 9,841, cycle check-ins 7,943, jump 7,452, health actions 7,304, meal days
6,361, routine days 5,901). Under-18s are never given a weight goal (reported as "not offered").

Measured on 1,000 stratified people (one worker, this Mac shared with other jobs): 2.0 used 54 CPU seconds, 2.1.0 67
CPU seconds (about 1.25x; the weekly goal checks). A 100,000-person 365-day run is about 1.9 CPU hours, about 30 minutes
on 4 idle workers; under today's load (average 18-35) expect 1-2 hours per run.

Limits of 2.1.0: the model never revises a goal mid-programme, never logs food, never simulates Performance Lab retests
or clinical range checks; truth for strength and 5 km goals is a straight line from baseline to target over the sessions
the goal needs; weigh-ins carry no day-to-day noise, so the weight comparison has no false "reached" from fluctuation.
Goal withdrawal is modelled only after the app has shown a goal as missed (`goalWithdrawAfterMiss`, an assumption).
