# Hand-over: UX & retention brief (updated 17 December 2026, afternoon)

Brief: `QK-UX-Retention-Master-Prompt.md` (QK's Downloads folder; not in the repo). Branch `claude/ux-retention`,
cut from `claude/integrate` at `6dc7480`. Not merged into `claude/integrate`. Resume file: `docs/ux-retention/PROGRESS.md`.

## Done (committed)

1. **71eeb44 Nutrition overlap (P0 §4).** Calories shown once; Protein/Carbs/Fat/Fibre bars no longer overlap at
   320–430 px, 125–200 % text and Urdu. New `js/valuebar.js`, `tests/valuebar.test.mjs`, `tests/nutrition-overlap.cjs`
   (20 failures at baseline, all 44 pass after). Before/after shots in `docs/ux-retention/shots/`.
2. **17b9f95 Navigation (P0 §1).** Four tabs: Home, Training, Nutrition, Health. Mind and Longevity live inside
   the new Health hub (`js/healthhub.js`, 41 checks). Old links `?tab=brain|mind|longevity` still work.
   Maps and tap counts: `docs/ux-retention/nav/navigation-maps.md`.
3. **d676baf Competition integrity (P0).** `js/comprules.js` (43 checks, Dubai and Karachi):
   - demo/preview/aborted/invalid/deleted classes and runs no longer earn points (`evidence.validRecord`);
   - board weeks, score uploads and frozen targets use the Asia/Dubai week (`periods.compWeekKey/compWeekStart`);
   - consent is never inferred from uploaded scores; members who never tapped are private and asked once;
   - fairer check-in rules v1.1 and the shadow next-season model are built but OFF.
   Owner decisions O1–O6: `docs/ux-retention/owner-decisions.md`.

4. **69393e4 Home around one decision + onboarding.** One primary card (quick-start or Today card, never both), tour
   under the action, one-line reason, "Building your baseline", completion line with what counted / what remains /
   next session (accepted plans only). Strength shortcut is a temporary session (`js/quickstart.js` tempStrength /
   expireTemp / acceptTemp, 30 checks). A mistyped optional email no longer lets the plan commit.
   `tests/home-first-screen.cjs` reproduced 10 failures at baseline; all pass now. Owner decision O7 added.
5. **bd0017d Test fixes and the Health hub contrast fix** (see the Log in PROGRESS.md).
6. **7899b10 Evening Home.** From 18:00 the evening mood check-in takes the one secondary slot (`homeplan.homeOrder`).
   `mood-ui` now passes; it failed on the start commit too. Owner decision O8.
7. **7a15ee0 Monthly report sharing.** "Share a card…" opens a preview built from an allowlist (training ticked;
   form, cardio, nutrition, habits, biomechanics optional). Mind, sleep, cycle, bloods, rehab, skin, hair, weight,
   calories, notes and coach lines can never be on a shared card. The full report is a separate private PDF.
8. **Retention measurement** (commit after 7a15ee0). `js/usage.js` v2 and new `js/cohort.js`; definitions and pilot
   plan in `docs/ux-retention/measurement.md`. No real results exist; nothing is uploaded.
9. **Training, Nutrition and Health first screens** (0d67deb). `tests/first-screens.cjs` (10 failures at
   the last commit, plus 3 chat-button overlaps found from the screenshots; all pass after), at 375 × 667 and 390 × 844:
   - Training: Start (and the rest-day button) now sit above the tab bar; the rest-day text is one short line.
   - Nutrition: the date strip shows before calorie targets are set.
   - Health: a "Recent changes" card (mood from check-ins and sleep, this week against last, needs 3+ days in each
     week; `healthhub.recentChanges`).
   - On Training and Nutrition, the floating chat button steps aside while the main button is under it (not Home:
     check Home's main button against the chat button at 400 × 860 as a follow-up).
   Owner decisions O9 and O10. Before/after pictures: `docs/ux-retention/shots/first-screens/`.

## Test status (honest)

- Unit tests touched by this work pass in Asia/Dubai and Asia/Karachi: valuebar, healthhub, comprules, boardstate, wins,
  scoresync, leaderboard, homeplan, quickstart, todaycard, sw, syntax.
- The 29 failures in one 401-command run were load/timeouts: compared one by one against `6dc7480`, every one checked
  behaves the same on both (foodvoice and domaintrain-perf fail on both; platetrack is just slow, >110 s).
- Browser suites passing on this branch: nutrition-overlap, nutrition-layout-1215, food.e2e, home-first-screen, ux-nav,
  nav-fixes, todaycard-ui, ux-fold-ui, qk-firstlaunch, care-ui, signup-short, signup-branches, sport-levels,
  bloodsplan-ui, onboarding-ui, ease-ui, a11y (after the Health hub contrast fix), longevity-layout-1215, picture-ui,
  hair-ui, skinroutine-ui, skincheck-ui, labs-ui.
- `e2e` now runs to the end: 373 checks pass, 1 fails (the spoken "Bar close to your shins … Brace, and go" cue, which
  waits up to 30 s for the camera pose model; this branch does not touch `coach.js` or `exercises.js`, so it looks like
  machine speed; re-check on a quiet machine). On the start commit it stopped after 47 checks. `mood-ui`,
  `lifestage` (Karachi) and `screens-flow` are fixed (edebc9c and the e2e commit).
- Still failing the same on the start commit: `domaintrain-perf`, `foodvoice` (timeout).
  `platetrack` passes but takes 6–8 minutes, so it times out in a busy full run. `tests/screens-flow.cjs` still clicks a Cycle tab that no longer exists.
- Fixed test bugs: bloodsplan-ui compared a fixed page clock (16 Dec) with the real date, so it broke once the date
  passed; it now compares with the page clock.

## Left to do, in brief order

1. Re-check the one remaining `e2e` camera-cue check on a quiet machine.
2. P0 §2 rest: saved / pending sync / retry / offline / undo states after completing something. (First screens done.)
3. Competition rest: server side of consent (private/anonymous/named) and Global competition independent of
   `coach_id`, with migrations + rollback steps (never run on live Supabase); award per place, concurrency safe.
4. Onboarding rest: first seven days preview with Start today / Edit / Save weekly plan / Decide later; "What usually
   gets in your way?"; separate first-visit, onboarding-complete and first-meaningful-action timestamps
   (planAcceptedAt exists).
5. Goal loop, first 90 days, friction and dissatisfaction handling.
6. Monthly report: smallest wins and ranking (P1). Share privacy is done.
7. Retention measurement rest: feedback, resolution and reminder opt-outs in the report; server table (QK decides).
8. P1: Friends and challenges, share cards, accountability partner; memory and coach support queue.
9. Route walk, defect register, acceptance checklist, pilot script and blank results sheet, final plain-English
   report, refresh launch scorecard (locked criteria stay locked), full Dubai and Karachi runs.
10. **Real-iPhone checks wait for QK's laptop.** Merge into `claude/integrate` only when the full tests pass; QK says
    when to push `claude/integrate` or install.

## Rules carried over

Unit: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/X` (and `TZ=Asia/Karachi`).
Browser: also `AXE_PATH=…/qk-health-review/node_modules/axe-core/axe.min.js`. Run `git checkout -- docs/screenshots
docs/validation` after browser tests. No live Supabase, no prizes, no telemetry, no messages. Thresholds need a
citation or a "judgement" label. Never "accurate", "validated", "diagnose", "treat", "cure". Urdu uses "aap".
Under-18s: no weight. Keep to structure and behaviour, not a new visual theme (the 3D design work is separate).
