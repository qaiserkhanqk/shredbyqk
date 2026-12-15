# Requirement ledger — movement brief, 15 Dec 2026

Status labels (as the brief defines): **implemented** · **tested with fixtures** · **simulator verified** · **physically
verified** · **externally validated** · **awaiting specialist review** · **failed** · **blocked** · **not run**.
Nothing in this pack is physically verified or externally validated: this session had no phone, no second phone, no
GPU server and no reference instruments. "Implemented" below means pure logic with tests; a screen is only claimed
where it is named.

## Starting evidence

| Item | Found in the real build | Status |
|---|---|---|
| Reference revision 42afdc75 / cache v251 | Remote `claude/integrate` is still 42afdc75. This branch is from `claude/qk-health-update` b5c889b7 (cache v257 → v258 here). | recorded |
| Pose, angles, rep engine | `js/pose.js`, `js/angles.js`, `js/exercises.js` RepEngine (22 patterns, 242 of 720 library exercises camera-tracked) | inspected |
| Plan writers | `js/plan-change.js` (today-only proposals, idempotent apply/undo), `js/progression.js`, `js/worklog.js` | inspected; ledger added on top |
| Rehab | `js/rehab.js` (CONDITIONS, TEST_GATES, triage, painLight), `rom.js`, `limb.js`, `rehab-range.js` (8 range rules, all [J] awaiting physio sign-off), `rehab-flow.js` | inspected; 579 rules registered |
| Two-phone Lab | `js/lab-twophone.js` + `ios/App/App/TwoPhonePlugin.swift` (Multipeer, clock ping `syncMs`), `lab3d-calib.js` (board, tilt, reconstruction) | inspected; not run on devices |
| Performance Lab | `js/perflab.js` (one side video, consent v1, draftFor, approve, athleteView), `perflab-rules.js`, `coach-perflab.js`, `perflab-cloud.js` | inspected |
| Sport registry | `js/sportdepth.js` + `js/athletes.js` | enumerated dynamically by `js/sport-priority.js` |
| Camera-based reps-in-reserve | Set summary showed "Reps left in the tank" from velocity loss (`estimateRIR`) | **changed**: row now behind `MOVEMENT_FLAGS.videoRir` (off), per brief section 2 |

## Section 1 — shared foundation

| Requirement | Where | Status |
|---|---|---|
| Versioned assessment identity, scope, mode, view, side, provider, model revision, capture time | `js/move-contract.js` makeAssessment | implemented, tested with fixtures |
| Observation states visible / low / missing / inferred / manual; missing ≠ zero | move-contract observe, gateMetric | implemented, tested with fixtures |
| Per-metric support (view, joints, minimum evidence, rate, fallback); one metric withheld, others kept | move-contract METRICS, gateMetric | implemented for knee bend, elbow bend, rep timing; other metrics not yet described |
| Visibility never treated as anatomical accuracy | move-contract (gate can only withhold) | implemented |
| Acquisition / inference / measurement / render / playback rates kept apart | move-contract rates(); `js/capture-timing.js` effectiveRate | implemented, tested with fixtures |
| Interpolated display frames never counted | move-contract measureReps, gateMetric | tested with fixtures (Q01) |
| Mirroring and rotation never change side | move-contract canonical | tested with fixtures (Q01) |
| No silent person switch; no phantom reps; setup not counted | move-contract trackIdentity, measureReps | tested with fixtures (Q02) |
| Filter timing shift and peak attenuation vs raw events | — | not run (needs labelled raw reference events) |
| Anatomical viewer: rig mapping, stable segments, holds unseen bones, display-only, "Estimated view" label, asset contract | `js/anatomy-rig.js`, `js/skeleton3d.js`, `models/skeleton/` (BodyParts3D, CC BY 4.0) | implemented, tested with fixtures (15 Dec 2026): anatomical 3D skeleton, 237 bones, WebGL2, drag to turn, bone lengths kept (tests/skeleton3d.test.mjs 58, tests/move-ui.cjs 3D block, tests/move-app.cjs); screenshots in `skeleton-3d/`; on-phone speed *not run* |
| Replay controls (play, frame step, scrub, 0.25×/0.5×/1×, zoom, drag, front/side/rear presets, clock kept across views) and skeleton renderer | `js/move-ui.js` mountViewer, ReplayClock, drawSkeleton; `move-preview.html` | implemented, tested with fixtures (tests/move-ui.cjs; in the real app from the set summary behind `anatomyViewer`, tests/move-app.cjs; pose buffer bounded and memory-only, tests/move-screens.test.mjs). Live Coach overlay / Anatomical Mirror during a set: not built |
| Muscles targeted, from reviewed metadata only | anatomy-rig musclesFor (library lists main groups only; secondary/stabilising left empty) | implemented; awaiting specialist review |
| Coach-only records excluded server-side, not hidden by CSS | `js/pair-session.js` athletePayload (Lab); existing `coach-privacy` tests | implemented for Lab payloads |

## Section 2 — Workout with Qaiser Khan

| Requirement | Where | Status |
|---|---|---|
| Attempted / completed / assessed / manual counts; unassessed ≠ poor | move-contract setCounts; existing formscore setTally | tested with fixtures |
| Rest-timer line "10 reps completed. I could check 8. Your last two were shallower." | `js/set-coach.js` setReview; wired into the set summary in `js/app.js` behind the `setReview` switch (off; per-device override via `moveFlag`) | implemented, tested with fixtures; screen not run with the flag on |
| Replay picks: first, last, most consistent, most changed | set-coach replayPicks; `js/move-ui.js` setReviewCard (Watch … rep / Continue) | tested with fixtures (unit + browser) |
| One cue at a time, judged on later comparable reps, remembered or dropped, tempo respected, modes | set-coach nextCue | tested with fixtures (Q04) |
| Between-set changes: bounded automatic rest, load as a proposal, invalid evidence ignored, wearable alone never decides, discomfort → pain route | set-coach betweenSets | tested with fixtures (Q05) |
| Late server reply never changes a set already begun | set-coach acceptReply | tested with fixtures |
| One plan-change service: add/remove/swap/reorder/shorten/reschedule/load/reps/sets/rest/frequency/retest, session vs recurring, versions, idempotency, stale check, undo, no cramming, completed work fixed, evidence withdrawal | `js/plan-ledger.js` | tested with fixtures (Q06); not yet called by screens (`planLedger` flag off) |
| Supported exercise matrix incl. equipment occlusion | `tools/exercise-matrix.mjs` → `exercise-matrix.md` | generated; occlusion cases not physically tested |
| Velocity-based coaching only with calibration | existing VBT needs a plate or height calibration; RIR-from-video row turned off | partly; load–velocity curves remain as they were (review item) |
| Editable movement profile (reset / correct / delete) | — | not built |

## Section 3 — Home rehab

| Requirement | Where | Status |
|---|---|---|
| Red-flag and eligibility routes before tests and progression; one-question repeat check | existing `rehab.js`, `rehab-flow.js`; `tests/rehab-flow-ui.cjs` | verified (browser test all pass) |
| One phone, offline, sensor denied, camera optional | `js/rehab-guard.js` homePathCheck | tested with fixtures (R01) |
| Sequential views stay separate | rehab-guard sequentialViews | tested with fixtures (R02) |
| Worse symptoms, restriction, unsigned rule block progression | rehab-guard progressionGuard | tested with fixtures (R03) |
| No improvement label without an established margin or across methods | rehab-guard compareReadings (only physio-approved sensor margins in `js/assess.js` are used) | tested with fixtures (R04) |
| Red flag, stop, skip, wrong placement, inconsistent sensor → no stored value | rehab-guard progressionGuard, sensorConsistency | tested with fixtures (R05) |
| Clinical rule register | `clinical-rule-register.md` (579 rules; none signed off in code, so none may authorise progression on its own) | awaiting specialist review |
| Validation sheets per measurement | `validation-templates.md` | blank templates only; not run |
| Anatomical replay of the observed joint | `js/move-ui.js` mountViewer (joint highlight); rehab results page `rehabResultsCard` | implemented; rehab results page shown in the real movement-check flow behind `rehabResults` (tests/move-app.cjs, move-screens); joint-highlighted replay of a rehab test not wired |

## Section 4 — Performance Lab

| Requirement | Where | Status |
|---|---|---|
| One assessment ID, lifecycle states, expiring session-scoped pairing token, camera confirmation, single-view honesty | `js/pair-session.js` | tested with fixtures |
| Sync: unequal fps, unknown offset, drift, swapped views, missing frames, invalid calibration → metric-by-metric gates | `js/capture-timing.js` pairSync, gateMetrics | tested with fixtures (P01) |
| Measured effective rates; no upsampled 240 Hz claims | capture-timing effectiveRate, highSpeedOk | tested with fixtures (P02) |
| Queue: 25 athletes, resume, duplicate completion, revoked consent, binding by assessment id | pair-session queue | tested with fixtures (P03) |
| Develop / Maintain / Monitor / Deprioritize; role picks tests, measured gap picks changes | `js/sport-priority.js` | tested with fixtures (P04–P06), full registry |
| Wrestling, BJJ, taekwondo, Muay Thai | sport-priority PENDING_SPORTS (inactive) | awaiting specialist review |
| Approval: partial, report-only, idempotent, stale re-opens diff, failed notification | pair-session approveChanges | tested with fixtures (P07) |
| Athlete payload redaction, other coach/club, expired link, old consent, replay opt-in | pair-session athletePayload, canView, mediaLink | tested with fixtures (P08) |
| Demo / no GPU / rejected / timeout never shown as a result | pair-session serviceOutcome | tested with fixtures (P09) |
| Inspect turn events with ambiguity and manual correction | `js/inspect-turn.js` | tested with fixtures (P10) |
| Server paired-input contract, GPU timing, 2–3 minute benchmark, cost | `server/body3d/body3d/paired.py` + `tests/test_paired.py` | contract implemented, tested with fixtures (11 checks; thresholds proved equal to the phone; two-camera 3D refused as not built); not wired to an endpoint. GPU timing, benchmark, cost: blocked (no GPU server or representative clips) |
| MacBook console screens, PDF export | `coach.html` Assessments section + `js/coach-move.js` (pairCapture, off); `js/move-ui.js` coachQueueTable, coachWorkspace, angleCurve; athleteReceiptCard | console implemented, tested with fixtures (browser, demo club); athlete receipt in the real Performance Lab screen behind `athleteReceipt`, tested with fixtures after a real coach approval (tests/move-app.cjs); PDF export not built |

## Section 5 — performance and proof

| Requirement | Status |
|---|---|
| Camera-ready time, motion-to-display, fps, memory, battery, thermal on iPhone 12 Pro class / newer / Android | not run (no device in this session) |
| Full unit suite | see `baseline-unit.md` |
| Browser suites | rehab-flow-ui.cjs and e2e.cjs (373 checks) all pass; the other ~75 browser files not run |
| Native build checks | not run |
