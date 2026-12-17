# Hand-over: UX & retention brief (17 December 2026)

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

## Test status (honest)

- Passing after the changes: valuebar, healthhub, comprules, boardstate, wins (single runs), scoresync, leaderboard,
  nutrition-overlap, nutrition-layout-1215, food.e2e, ux-nav, nav-fixes, longevity-layout-1215, picture-ui, hair-ui,
  skinroutine-ui, skincheck-ui, bloodsplan-ui, labs-ui, sw, syntax (earlier run).
- **Already failing on the untouched start commit `6dc7480` too** (same failure): `mood-ui` ("evening check-in shown")
  and `e2e` (timeout after "rehab: failed measurement"). Not caused by this work; still need fixing or a note.
- **Not yet checked on this branch:** `ease-ui` failed once in a crowded run but passes at baseline: rerun alone.
  Also rerun `onboarding-ui`, `a11y`, `mind-choice-1215`, `mind-checkin-1215`, `sukoon-fallback`, `phonefix-ui`,
  `signup-branches`, `camera-pulse`, `ferritin-ui` with full output.
- Full `test:unit` (401 commands) in one run: 29 failed. Several are environment only (`@anthropic-ai/sdk` missing
  from the borrowed node_modules). Others (`wins` in the Karachi pass, `usage`, `learn`, `lifestage`, `urdu-address`,
  `syntax`…) must be compared against `6dc7480` before assuming either way. Do this first.

## Left to do, in brief order

1. Finish test triage above; fix anything this branch broke.
2. P0 §2 Home around one decision: one shared next-action function (safety hold > resume > agreed action or rest >
   optional), tour/readiness never above the primary action, one compact secondary update, score visible with
   "Building your baseline". Training/Nutrition/Health first screenful.
3. Competition rest: server side of consent (private/anonymous/named) and Global competition independent of
   `coach_id`, with migrations + rollback steps (never run on live Supabase); award per place, concurrency safe.
4. Onboarding: the strength shortcut writes `S.program`, `S.plan.days`, `S.profile.weeklyGoal` before consent
   (`quickstart-ui.js` → `setupStrength()` in app.js ~6789): make it a temporary session, atomic acceptance,
   validate email, separate timestamps.
5. Goal loop, first 90 days, friction and dissatisfaction handling.
6. Monthly report: share privacy allowlist, smallest wins.
7. Retention measurement: versioned events in `usage.js`, cohort report (no production telemetry).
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
