# Movement brief — progress file (resume from here)

Brief: `/Users/qaiserkhan/Downloads/QK-Master-Claude-Code-Movement.md` (234 lines, 15 Dec 2026).
Branch: `claude/movement-brief-39ef33` (worktree `.claude/worktrees/movement-brief-39ef33`), cut from
`claude/qk-health-update` at `b5c889b7`. Not pushed (QK rule). Remote `claude/integrate` = `42afdc75` (the brief's
reference revision), remote `main` = `4eb9d045`, checked 15 Dec 2026 08:10 Dubai with `git ls-remote`.
Environment: macOS 27.2.1, Node v26.12.1, unit tests need
`NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai`.

## Milestones

| # | Milestone | State |
|---|---|---|
| 0 | Brief read, sibling notes and standing rules read | done 08:10 |
| 1 | Baseline unit run (each test separately) → `baseline-unit.md` | done: 361 pass, 7 fail (causes recorded) |
| 2 | Shared movement contract `js/move-contract.js` + tests (Q01, Q02) | done: 26 checks |
| 3 | Everyday set coaching `js/set-coach.js` + plan ledger `js/plan-ledger.js` + tests (Q04–Q06) | done: 51 checks |
| 4 | Rehab guard `js/rehab-guard.js` + rule register + tests (R01–R05) | done: 645 checks, 579 rules registered |
| 5 | Sport priority `js/sport-priority.js` + tests (P04–P06) | done: 737 checks |
| 6 | Pair capture / queue / approval / redaction / inspect turn + tests (P01–P03, P07–P10) | done: 97 checks |
| 7 | Anatomical rig contract `js/anatomy-rig.js` + tests; exercise matrix generated | done: 19 checks |
| 8 | Verify Q03 and the rehab one-question repeat check | done: Q03 gap (hidden contacts) found, failing test first, fixed in js/gait.js; rehab-flow-ui.cjs all pass |
| 9 | Wire tests into package.json, sw.js SHELL + CACHE bump, flags | done: v258, 7 tests added, flags off |
| 10 | Evidence pack: ledger, traceability, founder summary, walkthrough | done (README.md) |

## Next exact command (if interrupted)

```
cd /Users/qaiserkhan/shredbyqk/.claude/worktrees/movement-brief-39ef33 && git status --short && cat docs/validation/2026-12-15-movement/PROGRESS.md
```
Then continue with the first milestone not marked done.

## What is left (next session)

1. Screens: anatomical viewer renderer (rig contract is ready), replay player (0.25×/0.5×/1×, frame step, presets),
   MacBook console queue and athlete workspace, PDF export with redaction.
2. Call `js/plan-ledger.js` from the logger and `js/set-coach.js` cue engine from the live screen, then turn flags on
   one at a time with browser tests.
3. Server: paired two-video contract in `server/body3d/`, signed pairing tokens, `squadId` on staff rows.
4. Physical: device benchmarks, two-phone sync on real iPhones, validation sheets with the physio.
5. `tests/lab-twophone.test.mjs` passes but never exits (pre-existing); `@anthropic-ai/sdk` missing in the shared
   node_modules breaks 5 food tests (environment).
