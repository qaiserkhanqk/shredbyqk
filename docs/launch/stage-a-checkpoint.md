# Stage A checkpoint, 18 December 2026 (second pass)

Owner's brief: `QK-Claude-Code-Full-Prompt-100000-Clients.md`, §0–8. The 17 December checkpoint follows unchanged below.

- **Audit start:** `7119688c` (sw v287), frozen at `.claude/worktrees/start-7119688c`.
- **Study candidate:** `dbdce363` (sw v290), frozen at `.claude/worktrees/candidate-dbdce363`. This is the version the 100,000-person study compared. The results are in `study100k-founder-report.md`.
- **Branch head after the study:** see `git log -1 claude/integrate`. Later merges were all behind default-off switches:
  - QK Atlas;
  - "Review my body" and the twin laboratory;
  - the hearing check;
  - the food depth scan;
  - the Longevity clinic layout.
- **Not done:** nothing was pushed, deployed, sent, billed or installed from these merges. `LEARN_FLAGS.suggest` and `CYCLE_AUTO_LIGHTER` are still false.

## What changed for the candidate (merges `7119688c..dbdce363`)

| Brief § | Change | Merge | Evidence |
|---|---|---|---|
| 1B server consent | The board needs explicit consent on the server, with prize eligibility and usage tables. The migrations are written but not applied. | `2b0c38ec` | `tests/server-consent.pglite.mjs` 149 pass; `docs/launch/server-consent.md` |
| 1B urgent help | Urgent help appears first in the weekly note, food box, workout note and worry time. Coach share preview. Brain lesson wording (B1). Department findings M1, F1 and B1 closed. | `69756871` | urgent-notes, family-share, brain-claims, urgent-notes-ui |
| 2A scoring | Scoring v2 rule written and kept off. The launch switch is wired so that off means v1 for every week (`72aa2993`). | `253f6525`, `72aa2993` | `scoring-v2` 60 checks (time-zone fix `dbac5c8c`); `docs/launch/scoring-v2.md` |
| 5A goals | Auditable goal records, technique-checked personal bests (T1 closed) and a recurring time-conflict question. | `ef558c4d` | goal-record 100 checks |
| 7 departments | Blood plan preview (L1). One build ID and launch switches (R2 closed). Deterministic browser tests. Cohort disclosure fix. | `c3f3dbe6` | launch-flags 27; `docs/launch/flags.md` |
| 9A simulator | Corrected evaluator v2, runner, analysis and dashboard. | `84361f45` | `study100k-evaluator` 14 pass on v2; the old evaluator fails 11 of 14 |
| Other | Scalp scanner and 3D skin (off); rehab imaging report on (QK approved). | `15fce331`, `63863226`, `b99021a0` | scalp 60, skin tests |
| Regressions | Demo coach awards and the skin check card order fixed; e2e set-up fixes. | `dbdce363` | coach-awards-ui 11/11, skincheck-ui |

## Tests on the candidate

- **Unit:** 446 of 446 files pass on `7ea209ef`.
- **Browser:** 105 of 109 pass. The 4 failures were 3 real regressions, now fixed in `dbdce363`, plus one load flake (`ux-nav`, which passes alone).
- **Full browser suite:** while the study used half the Mac, `e2e.cjs` stopped at a different point on every run, the frozen candidate included. It is rerun on a quiet machine after the study; see the final report.

## Rollback

- Every merge reverts on its own with `git revert -m 1 <merge>`.
- Every new feature after the candidate is a default-off switch in the owner preview card or `js/proto-flags.js`.
- To go back entirely, set `claude/integrate` to `7119688c`.

---

# Stage A checkpoint: fixes before the 100,000-person study

17 December 2026. Owner's brief: `QK-Claude-Code-Master-100000-Scenarios.md`, sections 0 to 8.

- **Audit start:** `0d95acb0` (service worker v283).
- **Candidate for Stage B:** `911d01fe` (service worker v284), frozen as a separate read-only copy at `.claude/worktrees/candidate-911d01fe`.
- **Later commits:** the simulator in `tools/study100k/`, browser-test set-ups, the test lists, and one app fix found by the final browser run. That fix (`a71a5f0b`, v285) stops the 0.6 s "seen" timer from restarting on every nudge, which could postpone a celebration. The simulation does not use that code.

Nothing was deployed, pushed to a live service, sent to a real person or billed. No health rule was switched on. `LEARN_FLAGS.suggest` and `CYCLE_AUTO_LIGHTER` are still false.

## What changed, by section of the brief

| § | Change | Main files | Evidence |
|---|---|---|---|
| 1A | Supplement amounts are read one way everywhere. "Vitamin D3 5,000 IU" was read as 5 IU, so no upper-limit warning showed; it now reads as 5000 IU and the warning shows. Amounts that are unclear ("1,5 mg", "5,000" with no unit, ranges) are flagged for correction and never guessed. Totals say "at least … not complete" when an item can't be read. | new `js/quantity.js`, `js/supplements.js`, `js/suppcheck.js`, `js/suppcheck-ui.js`, `js/food.js` | `tests/supp-quantities.test.mjs`: 63 checks failed before the fix; all 94 pass after. `suppcheck` 615 pass. |
| 1B | Leaderboard privacy and usage counts. A private member's late leaderboard reply is not shown or stored. Shareable usage counts start at the moment sharing is turned on and belong to the account that turned it on. Turning sharing off discards anything unsent. | `js/boardstate.js`, `js/board-ui.js`, `js/comprules.js`, `js/usage.js`, `js/sync.js` | `board-privacy`: 13 of 23 failed before, 23 of 23 pass after. `usage-privacy`: 29 of 29. |
| 1C | Plan acceptance at sign-up. "Skip the email" no longer finishes sign-up with no plan. "Use my plan" finishes only when the plan was really committed and saved, and says why otherwise. "Decide later" applies no plan and Home offers to finish setting up. A failed save is reported and the previous state put back. Quick-start use is recorded once for strength, movement, quiet break and meal. A calm timer stopped early no longer counts. | `js/app.js` (sign-up), `js/signup-draft.js`, `js/store.js`, `js/quickstart*.js`, `js/calm.js`, `js/usage.js` | `plan-acceptance.test.mjs` 62/62, `plan-acceptance.cjs` 66/66 browser checks. |
| 2 | One description of what the person did (activity facts). A run is not a strength session; one squat rep or a stopped session is not "completed". The Finish button records completed or stopped. Points (scoring v1) are deliberately unchanged. | `js/workout-evidence.js`, `js/evidence.js`, `js/wins.js` | `activity-facts` 37 checks, 14 fixtures. |
| 3 | Two starts for a new client ("Try something now", "Build my plan"), allow-listed campaign links for QK's videos, QR codes and member invitations, and an optional invitation after a workout. Links carry no personal data. Nothing is sent automatically. | new `js/entry-links.js`, `js/acquisition.js`, `js/entry-ui.js` | `entry-links` 63 unit + 38 browser checks. `docs/launch/link-contract.md`. |
| 4 | Home works out one current context first (hold, rehab, live session, readiness, goals, plan), so a step from another day is never shown. On a rest day, Home now says "Rest is part of today's plan." It no longer pushes a walk on a recovery day. "Goal reached" choices all preview before changing anything, and "Finish" gives a private plan summary to keep. | new `js/homecontext.js`, `js/app.js` (Home), `js/membership.js`, `js/talk-ui.js` | `homecontext` 23, `goalreached` 18 (13 failed before), `home-context.cjs` 26 browser checks. Screens: `docs/launch/screens/home-375-before.png`, `home-375-after.png`. |
| 5 | The "Recent changes" card picks its sleep source within the two weeks it compares, not across all history, so old watch nights no longer hide this week's typed sleep. Home visits and celebrations count only when actually seen. Cohort report: true 24-hour activation, finished cohorts only, small cells hidden. | new `js/daily-inputs.js`, `js/healthhub.js`, `js/usage.js`, `js/cohort.js`, `js/brain-report.js`, `js/health.js` | `daily-inputs` 24, `cohort` 66, `home-present-1217` 9 browser, `mind-recent-1217` browser. `docs/launch/analytics-dictionary.md`. |
| 6 | Replay is the same whichever way you scrub. Gaps longer than 0.25 s are shown as gaps, never filled in. Rehab angle values are checked before use: empty or false is no longer read as 0°. Long sets keep their first rep. Performance Lab compares two tests only when they really match. Turn buttons were added for people who can't drag. | new `js/replay-pose.js`, `js/move-ui.js`, `js/skeleton3d.js`, `js/anatomy-4d.js`, `js/coach-perflab.js` | `replay-pose` 35, `move-screens` 63, `viewer-lifecycle.cjs` 17/17 browser (3D part included). |
| 7 | All 14 departments checked (see `docs/launch/department-checks.md`). Two defects fixed: the nutrient register mislabelled four dosed cards, and a full phone silently dropped saves. | `tools/nutrient-inventory.mjs`, `js/store.js`, `js/app.js` | 7 new `tests/dept-*` files, 140 checks. |

Two helpers fixed the same quick-start gap two ways. The merged app keeps the version with the Home movement timer, because it respects holds and sore areas. The other version's browser check was updated to match, with a dated note.

## Tests on the candidate

Run on the final code (`a71a5f0b`) on 18 December 2026, with the machine quiet:

- **Unit:** 436 of 436 files pass. That is the 421 standard files plus tonight's 15 new ones, which were added to `npm run test:unit` tonight.
- **Browser:** 105 of 108 files pass. Tonight's 4 new browser files were added to `npm run test:e2e`.

The three browser failures are not caused by tonight's changes:

| File | Failing check | On last night's version (`0d95acb`) | Verdict |
|---|---|---|---|
| `e2e.cjs` | "today: scores lead, then how you feel…" (expects a readiness card on Home) | fails the same way | Already failing, depends on the day; all other 286 checks pass |
| `phonefix-ui.cjs` | "hybrid gym day: Training has a Start button" | fails the same way | Already failing, day-of-week dependent: passed on Thursday, fails on Friday |
| `scenario-viewer.cjs` | "Back to my data" | passes | A timing blip: passed twice when rerun on tonight's version |

Tonight's merges did break four browser files. Each was reproduced and fixed:

- **`train-flow` and `retention-1215`:** sign-up now really confirms the plan, so both test set-ups had to backdate or clear that confirmation. The app's behaviour was right.
- **`anatomy-4d`:** the test needed a complete camera record, which the stricter rehab-angle check now asks for.
- **`walk-wins-ui`:** the "seen" timer kept restarting. This one needed a real app fix.

`optimise-ui` and `ux-fold-ui` failed on Thursday for the same day-dependent reason as `e2e.cjs` (on both versions) and pass on Friday.

## Remaining launch gates (things only QK, a clinician or a device can settle)

1. **Physical devices.** The following need a real phone or watch:
   - iPhone frame times and memory for the 3D replay;
   - watch pairing and HealthKit permission;
   - step-count permission for the easy-movement timer;
   - skin calibration across skin tones.
2. **Clinical review.**
   - All 29 nutrient rows are still marked "not reviewed".
   - The low-folate card's 400 µg folic acid can hide low B12.
   - Raised blood results stack up to 21 separate suggestions with no preview (department check L1).
   - One lesson says older adults "grew their hippocampus" (B1).
3. **Owner decisions** (marked [J] in the code). Each is a judgement call that needs QK's sign-off or a citation:
   - 600 ms on screen counts as a Home visit;
   - a reporting cell needs at least 10 people;
   - the maintenance window is weeks 4 to 8 with 3 of 4 weeks active;
   - "1.000 mg" is flagged rather than guessed;
   - µg and IU amounts may disagree by up to 2%;
   - a dose range the app writes itself counts at its low end;
   - a private member's scores are not sent to older servers.
4. **Not fixed yet** (found by the department checks):
   - **M1:** the weekly check-in note and food notes skip the crisis check;
   - **F1:** "Share the condition names with my coach" sends nothing;
   - **R2:** there is no single build ID, and analytics and links have no off switch;
   - **T1:** a weight personal best ignores technique faults.
5. **Server.**
   - `20261215_board_privacy.sql` re-adds everyone with a score row to the board, which assumes consent.
   - `my_prizes()` has no "on the board" check.
   - The awards migration has never been applied or tested on a staging database.
   - There is no table yet for the new lifecycle and cohort rows.
6. **Campaigns.** `CAMPAIGNS` in `js/entry-links.js` is empty and `ENTRY.publicBase` is unset, so video and QR codes credit nothing until QK lists them. A native speaker should check the Urdu and Roman Urdu link text.

## Flags and rollback

- **Flags that did not change:**
  - `heartIllustration` is still off on this branch; the heart session's change is not merged.
  - The 3D anatomy viewer is still on, with the 2D fallback kept.
  - `LEARN_FLAGS.suggest` and `CYCLE_AUTO_LIGHTER` are still false.
- **Roll back everything:** set `claude/integrate` back to `0d95acb0` (v283). Old phones update to whichever service worker is served.
- **Roll back one fix:** each fix is a separate merge commit and can be reverted on its own with `git revert -m 1 <merge>`. The merges, in order:

  | Fix | Merge commit |
  |---|---|
  | §2 activity facts | `11c6db48` (fast-forward) |
  | §1B privacy | `4e6427be` |
  | §6 replay | `b7e47456` |
  | §5 measurement | `f406079d` |
  | §1A doses | `a6515837` |
  | §3 links | `28e0ef33` |
  | §4 Home | `047580ff` |
  | §7 departments | `3f8a9b8d` |
  | §1C sign-up | `36fe39f9` |

  A revert of §1C or §5 needs a look at `js/usage.js`, where they meet.
