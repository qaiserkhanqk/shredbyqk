# Journey brief, Pass A: trust (19 Dec 2026)

Branch `claude/j-trust`, based on `claude/journey-1219` at 22d27c26 (sw.js CACHE v307, not bumped). No new js files,
so the sw.js SHELL list is unchanged. No Supabase or migration changes. Synthetic data only. Nothing pushed or installed.

Scope given: acceptance checks 10, 16 and 17, plus the brief's additional paths for the face scan photo opt-out, scalp
answers on a tone change, urgent messages never waiting on a photo save, and the "Mouth, eyes and ears" row.
No clinical threshold, reviewed urgent wording or rehab rule was changed. The fixes make every screen read the same
existing rule.

## Findings

| # | Finding | Reproduced? | Before | Fix | After | Test |
|---|---|---|---|---|---|---|
| 10 | An urgent rehab warning answered "I understand" held back rehab progress (rehab-guard) but not training anywhere else | Yes: acceptance check 10 and a new browser test, both failing on 22d27c26 | `activityGate` said exercise allowed, reason `rehab`. Home, quick start, reminders, the leaderboard and the assistant all offered training. Saying "I understand" was the end of it | `rehab-flow.js`: `flagOpen`, `resolveFlag`, `carryFlag`. `activity-gate.js`: new reason `warning` (after `medical`, before `ill`) that blocks exercise and step challenges. Home's strict hold, quick start, the link-in route and the assistant's workout context read the same gate. It is lifted only by (a) all safety questions answered again on a **later day** with no warning sign, or (b) clinician mode with a name. Both are written to the programme log, and the acknowledgement history is kept | Blocked everywhere, and still blocked after a reload. A same-day re-answer is refused. A later-day clean answer lifts it | `tests/journey-trust.test.mjs`, `tests/journey-trust-ui.cjs` |
| 16 | An urgent eye or ear answer could sit behind optional Longevity steps and be put off with "Not now" | Yes: check 16 | Next step was Fitness age | `lghome.startHere` takes the app state. A saved urgent or emergency Senses answer is first, uses the reviewed heading, has `defer:false`, and ignores an earlier "Not now". `longevity-ui.js` passes the state | Senses first, no "Not now". It recomputes when the answer is changed to No | both journey-trust tests |
| 17 | Saved Senses answers showed "Not checked yet" on the record | Yes: check 17 | `when: "Not checked yet"` while flagged | `senses-ui.js` stamps `answeredAt` on every answer. `lghome.sensesWhen` dates the row by the later of `answeredAt` or `at`. Older saves with no date say "Answered" | Dated row that matches the flag. Survives a reload | `tests/journey-trust.test.mjs` |
| A1 | Face scan: an unticked "keep the photo" box came back ticked after a zone tap, the overlay switch or a retake, for anyone who had kept photos before | Yes: `tests/skincheck-ui.cjs` (3 new checks failing on 22d27c26) | The box was redrawn from the saved default on every redraw | `skincheck-ui.js`: the box keeps this capture's own answer (`keepNow`). An untick saves "don't keep" as the default straight away. A tick counts only for that capture | Untick survives zone taps, overlays and retakes | `tests/skincheck-ui.cjs` |
| A2 | Scalp: changing the hair-against-scalp answer redrew the review and lost unsaved answers (wash days, parting, red-flag ticks) | Yes: `tests/scalp-ui.cjs` | Answers cleared | `scalp-ui.js`: the unsaved answers are read before the redraw and put back after | Kept | `tests/scalp-ui.cjs` |
| A3 | Scalp: the doctor line for a red-flag tick appeared only after "Save photo" | Yes: `tests/scalp-ui.cjs` | No doctor line until Save | A tick shows the hair page's existing doctor line at once (`#spDoctorNow`) and adds it to the hair profile straight away. An untick removes only what this review added | Doctor line shows without saving. Discard does not hide the advice | `tests/scalp-ui.cjs` |
| A4 | Face scan urgent wording vs photo consent | Read only | The face scan has no urgent message. The worry and dermatologist lines do not depend on Save | none | n/a | existing `tests/skincheck-ui.cjs` |
| A5 | Mouth, eyes and ears row: no score, no all-clear, hearing test held back | Read only | `senses.js` gives no score and never an all-clear. Listening practice is behind `listeningPractice` (proto flag, off) | none | n/a | existing `senses-safety`, `hearing-ui` |

Acceptance checks (`QK-Client-Journey-Checks.mjs`, unchanged): before, 28 checks · 3 pass · 25 gaps in both
Asia/Dubai and Asia/Karachi. After, 28 · 6 pass · 22 gaps in both. Checks 10, 16 and 17 now pass. Controls 26–28 still
pass. Every other check is unchanged (all are other helpers' areas).

## Files changed

- `js/rehab-flow.js`: `RESOLVE_ROUTES`, `flagOpen`, `resolveFlag`, `carryFlag` (added at the end; existing exports unchanged)
- `js/activity-gate.js`: reason `warning` and its line
- `js/app.js` (small, local): banner wording and "Answer the safety questions again" on the plan, recheck path in `openSafety`, carry the open warning into a replacement plan, clinician "Warning sign checked", `holdStrict` includes `warning`, assistant workout context and quick-start/link `hold` read the gate
- `js/entry-ui.js`: a joined user sent to Training goes to Today while held
- `js/lghome.js`, `js/longevity-ui.js`, `js/senses-ui.js`: checks 16–17
- `js/skincheck-ui.js`, `js/scalp-ui.js`: additional paths
- Tests: new `tests/journey-trust.test.mjs` (in `test:unit`) and `tests/journey-trust-ui.cjs` (in `test:e2e`). Checks were added to `tests/skincheck-ui.cjs` and `tests/scalp-ui.cjs`. No existing assertion was weakened or changed.

Migrations: none. Rollback: revert the six commits on this branch. Saved data gains only `flagAck.resolved`,
`senses.answeredAt` and an untick written to `skinCheck.keepPhotos`. All three are optional and older builds ignore them.

## Not done / not verified

- Rehab exercise reminders (`rehab-remind.js`) are not held. The client chose to continue rehab after the warning, and the rehab screen shows its own advice. A physio should say whether rehab exercise reminders should also pause.
- The quick-start hold card still says "A walk or gentle mobility is plenty" (existing wording). Home's strict card says only "Rest today."
- The brain-signals rehab signal and the chatbot free text were not changed. The assistant's workout context reads the gate.
- `startPlan` replacing an earlier active plan is existing behaviour. The open warning is now carried over (same day: still open; later day with clean answers: resolved and logged).
- Offline: the rule is pure and local, so it works with no network. Verified with a reload in the browser test, not on a phone.
- Nothing was tried on a real phone.

## Needs QK / physio / clinician

1. **Wording to review** (new app text): the gate line ("You reported a warning sign when you started rehab. Our advice: get this checked before you exercise. Training and step challenges are off until it is checked; what you already did still counts."), the plan banner line and button, the two recheck toasts, the clinician block "Warning sign checked", and the Senses next-step line ("From your saved answer in Mouth, eyes and ears. It stays first until you change that answer.").
2. **Physio**: is "answer all safety questions again on a later day with no sign" an acceptable self-clear, or should only a clinician clear an urgent sign? The rule that a later-day answer is asked again (`answersCheck`, REASK_LEVELS) was already signed off. This reuses it and adds no new threshold. `soon`-level signs are not held (unchanged).
3. **Physio**: should rehab's own exercise reminders pause too (see above)?

## Tests run (19–20 Dec 2026)

| Test | Asia/Dubai | Asia/Karachi |
|---|---|---|
| `QK-Client-Journey-Checks.mjs` | 28 · 6 pass · 22 gaps (was 3 / 25) | 28 · 6 pass · 22 gaps (was 3 / 25) |
| `tests/journey-trust.test.mjs` | 38 / 38 (9 / 26 on 22d27c26) | 38 / 38 |
| `tests/journey-trust-ui.cjs` | 16 / 16 (fails on 22d27c26) | 16 / 16 |
| `tests/skincheck-ui.cjs` | all pass (3 new checks fail on 22d27c26) | not run |
| `tests/scalp-ui.cjs` | 44 / 44 (5 fail on 22d27c26) | not run |
| `rehab-flow-ui`, `rehab-redflags-ui`, `home-context`, `entry-links`, `longevity-clinic-ui`, `hearing-ui` | all pass | not run |
| 97 unit files that import a changed module | 96 / 97: `domaintrain-mind` fails only its "under 10 s" timing check (0 violations), the same on 22d27c26 under machine load | 95 / 97: the two `study100k` files stop at once because they must run in Asia/Dubai, by design |

The full `test:unit` list (491 commands) was not completed. With other sessions running at the same time, food and
training files timed out at 120 s. The ones re-run on their own (`platetrack`, `meal-phrases`) passed.
