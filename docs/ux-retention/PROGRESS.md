# UX, goal achievement and retention master brief: progress (resume file)

Brief: `~/Downloads/QK-UX-Retention-Master-Prompt.md` (QK, 16 Dec 2026, attached with no other words).
Branch `claude/ux-retention`, worktree `.claude/worktrees/ux-retention`, from `claude/integrate` 6dc7480 (shell v267).
Not pushed (a push attempt on 17 Dec was blocked by auto mode; QK decides). Nothing deployed. No live Supabase touched. No client contacted. No prize issued. No telemetry enabled.
A parallel session ("3D premium design options") owns visual theme; this branch changes structure and behaviour only.

## How to resume
1. `cd ~/shredbyqk/.claude/worktrees/ux-retention && git log --oneline claude/integrate..HEAD`
2. Read the stage list below and the last "Log" line; continue with the first unchecked stage.
3. Test env: `export NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai` (and again with
   `TZ=Asia/Karachi`). Browser tests also: `AXE_PATH=/Users/qaiserkhan/shredbyqk/.claude/worktrees/qk-health-review/node_modules/axe-core/axe.min.js`.
   After browser tests: `git checkout -- docs/screenshots docs/validation`.

## Stages (brief order: every P0 before P1)
- [x] 1 P0 §4 Nutrition overlap: failing regression first (tests/nutrition-overlap.cjs), shared value component (js/valuebar.js), fix
- [x] 2 P0 §1 Navigation: inventory, four destinations (Home, Training, Nutrition, Health), redirects for old tab ids, nav maps
- [~] 3 P0 §2 Home around one decision: one primary card, tour below it, reason line, "Building your baseline" (js/homeplan.js, tests/home-first-screen.cjs). Left: Training/Nutrition/Health first screenful, completion acknowledgement
- [~] 4 P0 competition integrity (eligibility, symptom fairness, community timezone, consent states, shadow season model)
- [ ] 5 P0 Global competition independent of coaches (client + migration with rollback)
- [~] 6 P0 onboarding first outcome (done: strength shortcut is a temporary session, js/quickstart.js tempStrength/expireTemp/acceptTemp; left: email validation, atomic acceptance, timestamps) (strength shortcut temporary session, atomic acceptance, separate timestamps)
- [ ] 7 P0 goal-achievement loop, first 90 days, friction and dissatisfaction
- [~] 8 P0 monthly report privacy: done (7a15ee0, share card allowlist + preview, full report private PDF). Left: P1 wins ranking
- [~] 9 P0 retention measurement: done (usage.js v2 visible Home visits, milestones, meaningful days, sharing from opt-in day; js/cohort.js report; Karachi fixture; docs/ux-retention/measurement.md). Left: feedback/resolution/reminder-opt-out in the report, server table
- [ ] 10 P1 Friends and direct challenges, share cards, accountability partner
- [ ] 11 P1 memory/continuity and coach support queue
- [ ] 12 UX audit route walk, defect register, acceptance checklist, pilot script + blank sheet, final report

## Log
- 16 Dec 2026: brief read in full; worktree made. Nutrition overlap reproduced at 320–430 px, 125–200% text and Urdu
  (before shots: docs/ux-retention/shots/before, taken from a clean 6dc7480 copy). Fix in progress.
- 16 Dec 2026: 71eeb44 nutrition overlap; 17b9f95 four tabs + Health hub; d676baf competition integrity (eligibility,
  Dubai week, explicit consent; v1.1 + shadow off; owner decisions O1–O6); 6c4f98b HANDOVER.md.
- 17 Dec 2026: resumed after the travel break. mood-ui and e2e fail identically on 6dc7480 (pre-existing). Home first
  screen: 9 failures reproduced (tour above the action, Start off-screen at 375×667, two primary cards for quick start,
  no reason, wording) → all pass. Strength shortcut now temporary (10 failing-first checks → 30/30).
- 17 Dec 2026 (later): 69393e4 Home + onboarding. Then test fixes: tab loops in ease-ui, mobile-layout, screens-flow
  go-helper, tools/screens.cjs and signup-branches still clicked the old Longevity/Mind tabs; bloodsplan-ui date bug;
  Health hub rows failed colour contrast (buttons kept the browser's dark text) → .hh-row rule, a11y passes.
- 17 Dec 2026 (evening): 7899b10 evening mood check-in takes the one secondary Home slot from 18:00 (mood-ui passes; it failed on 6dc7480 too). Owner decision O8.
- 17 Dec 2026: 7a15ee0 monthly report share card: allowlist + preview; private departments, weight, calories and coach lines never on a shared card.
- 17 Dec 2026: retention measurement (next commit): usage.js v2, js/cohort.js, tests/cohort.test.mjs (20 checks, Dubai + Karachi), sharing label no longer says "anonymous".
- e2e on 6dc7480 stops at "#gaitResult" (a gait camera step) after 47 checks; on this branch it gets further (57 checks) and stops at a "#toast" wait. Still open; not caused by this work.
- 17 Dec 2026: Training, Nutrition and Health first screens (tests/first-screens.cjs, healthhub recentChanges, chat button steps aside). Owner decisions O9, O10. Left in P0 §2: saved/pending/offline/undo states.
