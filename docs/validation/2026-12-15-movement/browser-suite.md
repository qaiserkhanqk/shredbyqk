# Browser suite (tests/*.cjs), 15 Dec 2026

Every `tests/*.cjs` run three at a time (`xargs -P3`), each with `timeout 900`, `NODE_PATH` to the shared node_modules,
`TZ=Asia/Dubai` and `AXE_PATH` to an axe-core copy, on a frozen copy of the commit made with `git archive` (so test
screenshots never touched the worktree; `git checkout -- docs/screenshots` was also run afterwards).

| Run | Commit | Tests | Pass | Fail |
|---|---|---|---|---|
| Baseline | f26c405 (rules only) | 105 | 101 | ease-ui (known: sign-up plan step), camera-live, cycle-ui-checkins-a531ff2, e2e (all three: 30 s timeouts under parallel load) |
| Final | 9acfc11 (screens + evidence pack) | 106 (adds move-ui.cjs) | 104 | ease-ui (known, same two checks), train-flow |

**train-flow** (failed only in the final parallel run, the "#23 0 of 2 / Optional" checks): re-run on its own on the same
9acfc11 copy, it passed all 130 checks ("train-flow: all pass"). It also passed in the f26c405 baseline. The failing
checks read the programme week from the real clock (no fixed clock in that test), and the movement changes do not touch
the programme or week sheet. Status: passed on re-run; flaky under load.

**camera-live, cycle-ui-checkins-a531ff2, e2e** failed only in the baseline parallel run and passed in the final run
(e2e also passed 373/373 alone earlier in this session).

**ease-ui** fails the same two checks on both commits: the sign-up plan step has 98 words, over its 40-word limit.
Known; waiting for QK.

## Final run, line by line

```
PASS 84s a11y.cjs
PASS 14s athlete-lab.cjs
PASS 85s bloodsplan-ui.cjs
PASS 20s body3d-lab.cjs
PASS 22s bodyload-ui.cjs
PASS 1s browser.cjs
PASS 59s camera-live.cjs
PASS 48s camera-pulse.cjs
PASS 28s care-ui.cjs
PASS 31s cloud-e2e.cjs
PASS 23s coach-loop.cjs
PASS 20s coach-perf-ui.cjs
PASS 20s combine-dropjump.cjs
PASS 14s cycle-ui-adjust-freshness.cjs
PASS 15s cycle-ui-adjust.cjs
PASS 39s cycle-ui-checkins-a531ff2.cjs
PASS 29s cycle-ui-checkins.cjs
PASS 36s cycle-ui-companion.cjs
PASS 47s cycle-ui-flow.cjs
PASS 17s cycle-ui-midlife.cjs
PASS 32s cycle-ui-missing-links.cjs
PASS 38s cycle-ui-pregnancy.cjs
PASS 27s cycle-ui-premenstrual.cjs
PASS 31s cycle-ui-races.cjs
PASS 21s cycle-ui-regressions.cjs
PASS 27s cycle-ui-summary-lh.cjs
PASS 16s cycle-ui-tap-during-redraw.cjs
PASS 27s cycle-ui-today.cjs
PASS 13s daybrain-ui.cjs
PASS 752s e2e.cjs
FAIL 17s ease-ui.cjs
PASS 9s energy-card.cjs
PASS 16s family-ui.cjs
PASS 19s ferritin-ui.cjs
PASS 23s fitrest-ui.cjs
PASS 145s food.e2e.cjs
PASS 11s fourweeks-ui.cjs
PASS 13s fuse3d-ui.cjs
PASS 28s habits-ui.cjs
PASS 16s hair-ui.cjs
PASS 27s health-ui.cjs
PASS 10s hear-ui.cjs
PASS 14s helpnow-ui.cjs
PASS 20s hybrid-ui.cjs
PASS 19s joints-ui.cjs
PASS 19s journey-all.cjs
PASS 23s lab-twophone.cjs
PASS 19s labs-ui.cjs
PASS 23s matched-tasks.cjs
PASS 24s menus.e2e.cjs
PASS 53s mobile-layout.cjs
PASS 50s mood-ui.cjs
PASS 13s move-ui.cjs
PASS 31s nav-fixes.cjs
PASS 21s nocal-ui.cjs
PASS 38s onboarding-ui.cjs
PASS 49s optimise-ui.cjs
PASS 16s ownerpreview-ui.cjs
PASS 18s perf-lab.cjs
PASS 15s perflab-ui.cjs
PASS 11s personal-model-ui.cjs
PASS 39s phonefix-ui.cjs
PASS 20s picture-ui.cjs
PASS 15s plan-answer-ui.cjs
PASS 14s privacy-check.cjs
PASS 10s privacy-page.cjs
PASS 18s programmes-ui.cjs
PASS 96s pulse-native.cjs
PASS 32s qk-1214-sets.cjs
PASS 34s qk-firstlaunch.cjs
PASS 20s ramadan-ui.cjs
PASS 19s rehab-flow-ui.cjs
PASS 9s rehab-journey.cjs
PASS 63s rehab-limb-ui.cjs
PASS 14s rehab-outcomes-ui.cjs
PASS 28s rehab-redflags-ui.cjs
PASS 14s rehab-reminders-ui.cjs
PASS 21s rehab-share-ui.cjs
PASS 5s reword-ui.cjs
PASS 13s running-ui.cjs
PASS 273s scenario-snapshots.cjs
PASS 14s scenario-viewer.cjs
PASS 46s screens-flow.cjs
PASS 26s screens-ui.cjs
PASS 10s seated-ui.cjs
PASS 16s server3d-ui.cjs
PASS 41s signup-branches.cjs
PASS 54s signup-nine.cjs
PASS 107s signup-short.cjs
PASS 16s skincheck-ui.cjs
PASS 14s skinroutine-ui.cjs
PASS 17s sport-depth.cjs
PASS 30s sport-levels.cjs
PASS 27s squatdepth-ui.cjs
PASS 152s sukoon-fallback.cjs
PASS 21s todaycard-ui.cjs
FAIL 81s train-flow.cjs
PASS 15s train-personal.cjs
PASS 13s trainask-ui.cjs
PASS 14s training-5of5-ui.cjs
PASS 17s ux-fold-ui.cjs
PASS 15s ux-nav.cjs
PASS 53s video-upload.cjs
PASS 33s voicetier-ui.cjs
PASS 10s weaklinks-ui.cjs
PASS 19s worklog-ui.cjs
```

## Affected suites after the in-app screens (replay, rehab results, athlete receipt)

Run on the worktree (three at a time, same settings), then `git checkout -- docs/screenshots`. All pass:

```
PASS move-app.cjs (new: switches on and off, 24 checks)
PASS move-ui.cjs
PASS e2e.cjs
PASS rehab-flow-ui.cjs
PASS perflab-ui.cjs
PASS camera-live.cjs
PASS a11y.cjs
PASS coach-perf-ui.cjs
PASS train-flow.cjs
syntax: all files parse · unit: move-screens 24, move-contract 35, sw, sport-priority 737, perflab-pairing 97
```
