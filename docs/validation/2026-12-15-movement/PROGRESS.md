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
| 4 | Rehab guard `js/rehab-guard.js` + rule register + tests (R01–R05) | done: 579 rules registered; 73 checks after the owner sign-off (was 645, mostly per-rule unsigned checks) |
| 5 | Sport priority `js/sport-priority.js` + tests (P04–P06) | done: 737 checks |
| 6 | Pair capture / queue / approval / redaction / inspect turn + tests (P01–P03, P07–P10) | done: 97 checks |
| 7 | Anatomical rig contract `js/anatomy-rig.js` + tests; exercise matrix generated | done: 19 checks |
| 8 | Verify Q03 and the rehab one-question repeat check | done: Q03 gap (hidden contacts) found, failing test first, fixed in js/gait.js; rehab-flow-ui.cjs all pass |
| 9 | Wire tests into package.json, sw.js SHELL + CACHE bump, flags | done: v258, 7 tests added, flags off |
| 10 | Evidence pack: ledger, traceability, founder summary, walkthrough | done (README.md) |
| 11 | Screens: js/move-ui.js + css/move.css (replay, review line, plan card, rehab results, coach queue/workspace, receipt), move-preview.html, tests/move-ui.cjs | done: 38 browser checks, axe clean (b507cca) |
| 12 | coach.html Assessments queue behind pairCapture (js/coach-move.js); moveFlag per-device override | done: in move-ui.cjs + move-contract (35) |
| 13 | Paired-upload contract server/body3d/body3d/paired.py + tests/test_paired.py (3D refused, not built) | done: 11 checks |
| 14 | Re-check food tests + lab-twophone | done: all 5 food tests pass with the node_modules symlink; lab-twophone passes and exits |
| 15 | Full browser suite → browser-suite.md | done: 9acfc11 104/106; ease-ui (known) and train-flow (passed alone, 130 checks) |
| 16 | In-app: set replay from real set (anatomyViewer), rehab results after movement check (rehabResults), athlete receipt after approval (athleteReceipt) | done: tests/move-app.cjs 24, tests/move-screens.test.mjs 24; affected suites re-run (see browser-suite.md) |
| 17 | Owner sign-off of every rehab rule (QK, 15 Dec 2026) in js/rehab-guard.js RULE_SIGNOFF; never lifts restrictions or clinician-tick criteria; physio review pending | done: rehab-guard 73, register regenerated (579 signed) |
| 18 | DPT physiotherapist review (Pakistan) recorded; rehabResults + rehabGuard ship ON (QK, for Dubai physio demos); cache v260; e2e updated for the results page | done |
| 19 | Two-phone path wired to the live Deep server (server/deep/deep/pairing.py + POST /pairing + paired /jobs; js/deep-pair.js behind pairCapture). Code only, not deployed; mocked contract test, no GPU spend (no test key available to this session) | done: test_pairing 12, deep-pair 22 |
| 20 | Anatomical 3D skeleton: BodyParts3D (CC BY 4.0) 237 bones → 17 segments, 4.7 MB GLB in models/skeleton/ (licence, attribution, modification record), WebGL2 renderer js/skeleton3d.js, pose solver keeping bone lengths, 3D world points kept per set; behind anatomyViewer (off); raw download deleted | done: skeleton3d 58, move-ui 48, move-app 25, camera-live, a11y; screenshots skeleton-3d/ |
| 21 | 3D skeleton follows each person's proportions (display only, ±15% clamp, whole-bone scaling) from the set's own 3D points; made-up long vs short femur squat demo | done: proportions 13; screenshots skeleton-3d/femur-*.png |
| 22 | Body profile by proportions: tape-measure entry on the Biomechanics Scan behind `bodyTape` (off): thigh, shin, torso, upper arm, forearm (cm, typo-checked), sets thigh:torso, shin:thigh, arm:torso, camera values kept beside it, disagreement over 15% named; judging (squat/lunge lean, pressing depth) follows; 3D replay draws the scan's or tape's proportions; citations re-checked on PubMed and corrected | done: bodytape 26, bodytape-ui 12, bodymap, train-flow, move-app, a11y; ease-ui fails as in baseline (sign-up word count) |
| 23 | Anatomy brief: licence register and skeleton spec (docs/anatomy), lighter skeleton levels per device, measurement isolation guard | done: anatomy-isolation 31, skeleton3d 83 |
| 24 | Performance Lab 3D replay for coaches behind `anatomyViewer` (off): the stored server angles (OpenSim) drive the anatomical skeleton; side-on start; labelled "Server 3D estimate"; unsent and hidden angles held and dimmed; no server call | done: perflab-replay-ui 11; screenshot skeleton-3d/perflab-replay.png (made-up sample angles) |
| 25 | Joint inspection in the set replay (rehab and workouts) behind `anatomyViewer`: "Isolate knee/hip/elbow" ghosts the rest and draws the rep counter's measured range as an arc in the joint's bending plane | done: skeleton3d 88, move-ui 53; screenshot skeleton-3d/isolated-knee.png (made-up squat) |
| 26 | Muscles-targeted overlay behind `anatomyViewer`: BodyParts3D is-a muscles (42 per side, three detail levels, 0.8–2.3 MB, fetched only on "Show muscles"), skinned to two bones near joints; exercise → muscles from the library's own list | done: muscles3d 228, move-ui 58 (5 new), anatomy-isolation 31 |
| 27 | Feature status for the anatomy work | docs/anatomy/feature-status.md; full unit suite, e2e, move-app, train-flow, a11y pass |
| 28 | Rehab movement check in 3D behind `anatomyViewer` (off): "View in 3D" on the rehab check results and after a single measurement; knee bend, knee straightening and hip forward lift open isolated with the check's own number as an arc, other camera checks get the plain replay; frames in memory only, dropped when the plan opens. Walkthrough page of the 3D and plans by user (docs/anatomy/journeys) | move-screens 33, rehab-3d-ui 14 (on and off); live camera path not yet run with a person |

## Next exact command (if interrupted)

```
cd /Users/qaiserkhan/shredbyqk/.claude/worktrees/movement-brief-39ef33 && git status --short && cat docs/validation/2026-12-15-movement/PROGRESS.md
```
Then continue with the first milestone not marked done.

## What is left (next session)

1. Turn the switches on one at a time on QK's phone (merge session) and run the device walkthrough in README.md.
2. Call `js/plan-ledger.js` from the logger and the `js/set-coach.js` cue engine from the live camera screen.
3. Server: two-camera calibration and reconstruction (then `RECONSTRUCTION_BUILT`), wire `paired.py` to an endpoint,
   signed pairing tokens with a server secret, `squadId` on staff rows. `numpy` is missing in this Mac's Python, so
   `npm run test:body3d` shows 3 import errors (environment); `tests.test_paired` runs on its own.
4. Physical: device benchmarks, two-phone sync on real iPhones, validation sheets with the physio.
5. Optional: PDF export with redaction from the coach workspace.
