# study100k: the 100,000-person synthetic study (evaluator v2, version 2.2.0)

Synthetic only: fictional people, no real identities, no live services, no messages, no money. Every number it
produces is a modelled scenario under published assumptions, not a prediction.

Always run with `TZ=Asia/Dubai` from the repository root. Results are written outside the repository, by default to
`~/shredbyqk-study100k/v2/` (the earlier study in `~/shredbyqk-study100k/` is never modified).

## Files

| File | What it does |
|---|---|
| `manifest.mjs` | Builds the locked manifest (100,000 people, exact quotas). The locked copy is `~/shredbyqk-study100k/manifest.ndjson.gz` (sha256 prefix `6d1a6fe32e6dc921`). |
| `verify.mjs` | Checks a locked manifest against the brief §9 and §10 (quotas, IDs, recomputed content hashes, near-duplicate templates, pairwise coverage, targeted high-risk triples, the eight scripts). Never rewrites it. |
| `app.mjs` | Loads a frozen build's real `js/` modules (one copy per worker). |
| `model.mjs` | The behaviour assumptions (table below). The app never reads this. |
| `evaluator.mjs` | The measuring layer (v2): phone-stamp writes and real read-back, direct weekly points, recognition both ways, lifecycle ledger, full exit/return history (`exitLedger`, 2.1.0), goal support table and goal plans for `js/goalrecord.js` (2.1.0), department registry, labelled supplement fixtures. |
| `sim2.mjs` | One person's journey under evaluator v2. Life draws use the manifest seed; behaviour draws use a separate behaviour seed. |
| `sim.mjs` | Evaluator v1, frozen for the historical comparison (only `writeActivity` is exported for the tests). |
| `community.mjs` | Synthetic communities of 20 opted-in people per shard: real `ranked()`, `monthTotals()` and `proposeAwards()` with and without the disputed sets. |
| `run.mjs` | Resumable sharded runner and the `pair` orchestrator. |
| `worker.mjs` | Worker thread: one build, one shard at a time. |
| `analyze.mjs` | Paired tables, bootstrap intervals, ledgers, the §16A CSVs, exit history (`exit-people.csv`, `exit-episodes.csv`, `returns.csv`), goal coverage (`goal-coverage.csv`) and the offline dashboard. |
| `followup.mjs` | 2.2.0: the fifteen follow-up failure families (seeded scenario ids, probes on the build's own modules against an in-memory coach server, screen-code mirrors with fingerprints), the data-correctness counts and the separated outcome classes. |
| `report.mjs` | The v1 report writer (kept for the earlier study). |

Tests: `tests/study100k-evaluator.test.mjs` (§9A items 1-7). With `STUDY_EVAL=v1` the same checks run against the old
evaluator and fail, by design. `tests/study100k-ledger.test.mjs` (2.1.0): exit/return history, goal events, goal
evidence through `js/goalrecord.js`, and the reconciliation of the exit tables.

## Evaluator 2.1.0 (18 Dec 2026)

Runs are namespaced apart from 2.0 (evaluator version and code digest are in the namespace key). What changed:

- **Every exit is kept.** `out.hist` holds every exit episode `[day, kind, declared reason or null, model reason, told
  the app 1/0]`, every return `[day, what it ended, gap]`, graduations and explicit goal events. Kinds: `programme-stopped`
  (the person told the app), `membership-cancelled` (the synthetic billing adapter saw a cancellation; a stopped
  programme is never a cancelled membership) and `silent` (the app only ever sees inactivity). Model reasons are never
  reported as findings. `out.exit` (the last exit) stays for compatibility only.
- **Statuses:** `programme-stopped`, `membership-cancelled`, `active-returning` (first 28 days after a return),
  `sync-delayed` (known sync gap; was `unknown`), `inactive-unknown-reason` (was `inactive-no-exit`). `unknown` now
  means an observation error only. 2.0 runs keep their own names when analysed.
- **Goals through `js/goalrecord.js`** (added to `app.mjs` MODULES; a build without it is reported as
  `unavailable-in-build`). Weight (profile goal, real weigh-ins; never for under-18s), squat strength, 5 km, training
  and calm habits are created, judged weekly with `goalStatus` and recognised only when shown. Pain-free range,
  countermovement jump, meal logging, longevity actions, skin routines and cycle check-ins are `not-simulated`, with the
  reason (`GOAL_SUPPORT`). "Withdrawn" needs an explicit goal-withdrawn event; silence never is one.
- **Runs are written as the phone writes them** (S.runs record plus the guided set), so 5 km goals can be judged.
- **Behaviour-goal truth counts only the goal's own activity** (a run is not a quiet break).

Feature arms (`FEATURE_ARMS`, `FEATURE_SUPPORT` in `run.mjs`): an arm exists only where the simulator drives real app
logic and the model has a pathway from it to behaviour; no arm switches off a safety mechanism.

| Feature (brief) | Arm | Support |
|---|---|---|
| wins recognition | `recognition=off` | supported |
| quick start | `quickstart=off` | supported |
| shorter workouts | `lighter=off` | supported |
| optional leaderboard | `competition=off` | supported |
| reminders | `reminders=off` | supported |
| simplified onboarding, missed-session recovery, next-session guidance, monthly prizes, goal maintenance, progress reports, coaching feedback, re-engagement | none | unsupported (reasons in `FEATURE_SUPPORT`) |

## Evaluator 2.2.0 (19 Dec 2026, follow-up brief phase 10)

2.2.0 adds one record field, `fu`, and leaves every 2.1.2 field as it was (the journey code, its draws and its order are
unchanged; the probes run after the journey and the community pass, on their own synthetic phone state).

- **Scenarios.** Each person gets each of the fifteen families with probability 0.2 [J] from their own stream
  `h32(20261219, personSeed, 0xF0)`, never from the life or behaviour streams. Scenario ids are stable
  (`HIST-QK000123-3f2k`), so the same scenario is compared in both arms. Families: HIST (historical workout after a
  sync), DEL (deletion), WEAR (late watch data), NUTR (day marked incomplete), PHYS (physio request edited during upload),
  SHARE (sharing withdrawn and given again), ACCT (another account on a phone holding one kind of personal record),
  MSG (messages fetched, app closed before showing them), ACK (read later, offline), ONB (one onboarding Continue),
  CAL (Karachi/Dubai midnight at a week or month edge), INT (sync interrupted part-way), GRAD (return after graduating,
  repeated), FB (declined feedback), EXIT (approved pause, programme stop, leaving the service).
- **How a probe measures.** Through observable state: the build's own `js/sync.js` `pushAll` and `Cloud` class talk to
  an in-memory coach server (`fakeServer`: any column, tombstones by `deleted`/`deleted_at`, unknown RPCs answer 404 and
  are listed). Behaviour that lives in screen code (`js/app.js`, `js/entry-ui.js`) is mirrored line for line in `GLUE`
  with a fingerprint of the mirrored line; when a candidate changes that handler the family reports
  `not measurable: glue-changed` until the mirror is pointed at the new handler. A missing module is reported the same
  way. Nothing is counted as fixed without a measurement.
- **Counts** (`COUNTS` in `followup.mjs`): lost workouts and sets, resurrected deletions, wrong inactivity and lifecycle
  classes, undelivered revisions, false read acknowledgements, wrong acquisition counts, privacy/consent discrepancies
  (and false refusals as a control), misleading nutrition averages, wrong competition periods, wrong history days,
  duplicate and missed achievements, lost or over-asked feedback.
- **Outcome classes** (`outcomeClasses`, from the journey record): activation, meaningful retention, appropriate rest,
  maintenance, explicit cancellation, silent inactivity, graduation, return, return after graduation, goal achievement,
  goal recognition, false and missed recognition; each exit is attributed to a model assumption, to app behaviour
  (technical failure, unearned wins) or unknown (`unexplained`). Each class is a separate yes/no; a person can be in several.
- **Tables:** `followup.csv`, `followup-paired.csv` (matched by scenario id: fixed, regressed, defect in both,
  not measurable on one side), `followup-not-measurable.csv`, `outcome-classes.csv`; `summary.json` carries the totals.
- **Cost and scope.** Probes take about 85 ms a person on one core. They do not read the journey, so `--pair` runs them
  once per arm, on the central reference run; every other run is the journey alone (`-nofu` in its folder name).
  `--fu off` skips them in any run. 2.1.2 outputs are reproduced with the tools at 74e95c67.
- Test: `tests/study100k-followup.test.mjs` (both time zones).

## Commands

```sh
# 0. Check the locked manifest (writes v2/manifest-verification.json)
TZ=Asia/Dubai node tools/study100k/run.mjs verify-manifest

# 1. One run (resumable: rerun the same command after a stop)
TZ=Asia/Dubai node tools/study100k/run.mjs run --root <buildRoot> --name candidate --set central --days 365 --bseed 20261217
#    options: --n 1000 (stratified subset)  --ids QK000001,...  --workers 4 (max 4)  --shard 1000
#             --feature quickstart=off  --evaluator v1  --out <dir>  --stop-after k (testing resume)

# 2. Replay one person (prints the manifest row and the full record)
TZ=Asia/Dubai node tools/study100k/run.mjs replay --root <buildRoot> --id QK012345 --set central --days 365

# 3. Analysis of finished runs (names are run directory names under <out>/runs)
TZ=Asia/Dubai node tools/study100k/run.mjs analyze --runs <runDirA>,<runDirB> --name my-report

# 4. THE MAIN PAIR, once the final candidate is frozen (one command; resumable; ends with the analysis)
TZ=Asia/Dubai node tools/study100k/run.mjs --pair <baselineRoot> <candidateRoot> \
  --sets neutral,conservative,central,favourable --days 365 \
  --seeds 20261217,20261218,20261219 --extend-central 1095 --features all
```

`--pair` runs, for each arm: the four assumption sets at 365 days with seed 20261217, central at 365 days with seeds
20261218 and 20261219, central at 1,095 days (the three-year extension), then the five one-at-a-time feature arms on the
candidate (quick start, reminders, competition, recognition, lighter session switched off). That is 19 runs of 100,000
people. It stops cleanly if free disk falls under 3 GB; rerunning the same command resumes from the last finished
shard. Reports go to `<out>/reports/main-pair/`: one folder per matched baseline/candidate pair (for example
`central-365-s20261217/`, `central-1095-s20261217/`) and one per feature arm (`feature-quickstart/` and so on), each
with the §16A CSVs and its own `dashboard.html`; `index.json` lists them. Runs are analysed two at a time because
analysis holds about 0.5 GB per 100,000-person run.

## Namespaces, seeds and resume

A run directory is a namespace keyed by: source build name and `js/` digest, evaluator version and code digest,
manifest digest, feature flags, model digest, record schema, arm, assumption set, behaviour seed, horizon, subset and
shard size (`namespace.json`). A directory that holds a different set-up is refused. Shards (`shard-NNNN.ndjson.gz`) and
`progress.json` are written atomically (temporary file, then rename); a resumed run only computes the missing shards.
`progress.json` carries a checksum over the shard contents, so two runs can be compared exactly.

Random streams: life events (entry time, travel, illness, weight responder, duplicate imports, wearable steps) are drawn
from the manifest seed, identical across builds, assumption sets and behaviour seeds. Behaviour (start, attendance,
drop-out, return, reactions) is drawn from `h32(behaviourSeed, personSeed)`. Every draw is keyed by
(stream, person, day or event), so an extra app call can never shift a later draw.

Memory is bounded: the parent holds the manifest once; each worker holds one shard; a person keeps 60 days of records
(pruning every 14 days). The day-by-day reference without pruning is compared in the rehearsal (below).

## Rehearsal (18 Dec 2026, this Mac shared with other jobs; load average about 20 on 8 cores)

Measured with `/usr/bin/time -l`; 4 worker threads; shards of 250 for the 1,000-person rehearsal, 1,000 for full runs.

| Run | People | Wall time | CPU (user) | Peak memory (whole process) | Disk (compressed shards) |
|---|---:|---:|---:|---:|---:|
| 0d95acb, evaluator v2, central, 365 days, stratified | 1,000 | 62 s | 23 s | 369 MB | 160 KB |
| same again under another name (control) | 1,000 | 54 s | 21 s | 368 MB | 160 KB |
| 911d01fe, evaluator v2, stratified | 1,000 | 36 s | 36 s | 506 MB | 168 KB |
| 911d01fe, evaluator v1 (frozen), stratified | 1,000 | 11 s | 22 s | 549 MB | 72 KB |
| 0d95acb, evaluator v2, full (final run, lighter machine load) | 100,000 | 437 s | 855 s | 1.8 GB | 14 MB |
| 0d95acb, evaluator v2, full (earlier run, machine load about 24) | 100,000 | 751 s | 847 s | 1.5 GB | 14 MB |
| 911d01fe, evaluator v2, full | 100,000 | 837 s | 2,154 s | 1.5 GB | 14 MB |
| analysis of the pair (CSVs, bootstrap, dashboard) | 2 x 100,000 | 38 s | 36 s | under 6 GB heap | 17 MB |

Checks done in the rehearsal:
- Control: the baseline run twice under two names gives the same shard checksum (`7d20ee0f96d568dc`) and every paired
  table shows 0 gained, 0 lost, a 0.00 difference and a 0.00 to 0.00 interval.
- Resume: a run stopped after one shard and restarted with the same command finished with the same checksum as an
  uninterrupted run (`57174cacd03d2500`).
- Reproducibility of the old evaluator: evaluator v1 re-run today on 1,000 IDs of 911d01fe matches the published
  17 Dec shards byte for byte for 980 people; the other 20 differ only in the weight-goal recognition fixture, which was
  corrected after that run (commit c96a0c85).
- Day-by-day reference: with and without pruning old records the output is identical (also a unit test), and the fast
  Dubai day key equals the `Intl` one on 2,000 timestamps.

Expected time for the main pair (`--pair`): per arm, four assumption sets for one year, two more central seeds and
one three-year central run (9 run-years), plus five one-year feature arms on the candidate: 23 run-years in all. At
about 850 CPU-seconds per 100,000 person-years for the old app and about 2,150 for 911d01fe (the final candidate may
differ), that is about 38,000 CPU-seconds: roughly 3 hours with 4 free cores, 4 to 6 hours at this Mac's usual load.
Disk: about 14 MB per run-year, so about 350 MB of shards, plus about 20 MB of reports per analysis.

## Behaviour assumptions (model.mjs)

Values by set (conservative / central / favourable). The neutral set keeps the outside-world values at central and
sets every effect of app quality to zero (the control). No value was tuned after seeing a result; the same values
apply to every build. Sources: "assumption" means no data, "memory" means an order of magnitude from published work
that was not re-checked for this study.

| Parameter | Conservative | Central | Favourable | Source | Note |
|---|---|---|---|---|---|
| startByIntent | 0.42 | 0.55 | 0.65 | assumption | Share of intentional first exposures that begin setup. No QK data exists. |
| startBySource |  | see note: video 1, partner-qr 1.1, friend 1.25, direct 1.15, search 0.9, coach-invite 1.4, invalid-link 0.35 |  | assumption | Relative start rate by entry source; invalid links lose most people unless the app recovers them. |
| setupFinish | 0.7 | 0.8 | 0.88 | assumption | Chance a starter finishes setup when nothing goes wrong. |
| setupErrorLoss | 0.55 | 0.45 | 0.35 | assumption | Chance of abandoning when setup misbehaves (lost plan, fall-through, error). |
| weighInPerDay | 0.45 | 0.45 | 0.45 | assumption | 2.1.0: daily chance a person with a weight goal weighs in while active (about 3 a week, the minimum js/goalrecord.js needs in 7 days). |
| goalWithdrawAfterMiss | 0.2 | 0.15 | 0.1 | assumption | 2.1.0: chance an active person explicitly withdraws a goal the first time the app shows its date has passed. Silence is never a withdrawal. |
| firstAction24h | 0.45 | 0.58 | 0.7 | assumption | Chance of a first meaningful action within 24 h after accepting a plan. |
| adherenceBase | 0.52 | 0.62 | 0.7 | memory | Typical early adherence to planned exercise sessions in app/coaching studies is roughly 50-70% (order of magnitude; no single source re-checked). |
| dropHalfLifeDays | 75 | 110 | 150 | memory | Meyerowitz-Katz G et al. J Med Internet Res 2020;22:e20283 (PMID 32990635): health-app dropout is high and early. Half-lives are assumptions shaped to it. |
| returnPerDay | 0.004 | 0.007 | 0.01 | assumption | Daily chance a lapsed person returns, before reminder effects. |
| falseWinPenalty (app effect; 0 in neutral) | 0.06 | 0.04 | 0.03 | assumption | Trust loss when the app congratulates something that did not happen (or misses a real win). |
| correctWinBoost (app effect; 0 in neutral) | 0.005 | 0.01 | 0.02 | assumption | Small adherence gain from correct recognition of a real action. |
| errorPenalty (app effect; 0 in neutral) | 0.1 | 0.07 | 0.05 | assumption | Dropout hazard multiplier added per visible app error in a week. |
| fitBoost (app effect; 0 in neutral) | 0.02 | 0.05 | 0.08 | assumption | Adherence gain when the offered session fits the stated minutes and constraints. |
| reminderReturn (app effect; 0 in neutral) | 1.2 | 1.5 | 1.9 | assumption | Return-rate multiplier while reminders are consented and not yet ignored 3 times. |
| reminderFatigue (app effect; 0 in neutral) | 0.1 | 0.06 | 0.04 | assumption | Dropout hazard added after reminders are ignored 3+ times in a row. |
| competitionBottomHalf (app effect; 0 in neutral) | 0.08 | 0.05 | 0.03 | assumption | Adverse: added dropout hazard for opted-in people in the bottom half of a ranking. |
| privacyBreachExit (app effect; 0 in neutral) | 0.5 | 0.35 | 0.25 | assumption | Chance someone leaves after seeing their private data exposed (e.g. a stale rank after opting out). |
| graduateWhenAchieved | 0.25 | 0.3 | 0.35 | assumption | Chance a goal achiever chooses to finish rather than maintain or set a new goal. |
| maintainAfterGoal | 0.45 | 0.55 | 0.65 | assumption | Chance an achiever keeps a maintenance routine (of those who do not graduate). |
| priceExitPerMonth | 0.05 | 0.035 | 0.025 | assumption | Monthly chance a high-price-sensitivity person cancels for cost (synthetic billing adapter). |
| surveyResponse | 0.12 | 0.18 | 0.25 | assumption | Chance a person answers a "Was this useful?" prompt; independent of satisfaction except as set below. |

Evaluator v2 constants (not behaviour): community size 20 [J]; inactivity first assignable 28 days after the last
meaningful action, with 14 and 60 as sensitivities [J]; acknowledged = opened Home that evening with probability 0.6
[J, modelled]; 1,000 paired bootstrap resamples, seed 20261218. 2.1.0: "active-returning" for 28 days after a return
[J]; goal recognition only when Home was opened that Sunday evening, probability 0.6 [J, modelled]; goals compared
with the truth up to deadline + 60 days [J]; records rounded away from the goal until the true goal is reached [J].
