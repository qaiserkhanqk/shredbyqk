# UX, goal achievement and retention master brief: progress (resume file)

Brief: `~/Downloads/QK-UX-Retention-Master-Prompt.md` (QK, 16 Dec 2026, attached with no other words).
Branch `claude/ux-retention`, worktree `.claude/worktrees/ux-retention`, from `claude/integrate` 6dc7480 (shell v267).
Not pushed. Nothing deployed. No live Supabase touched. No client contacted. No prize issued. No telemetry enabled.
A parallel session ("3D premium design options") owns visual theme; this branch changes structure and behaviour only.

## How to resume
1. `cd ~/shredbyqk/.claude/worktrees/ux-retention && git log --oneline claude/integrate..HEAD`
2. Read the stage list below and the last "Log" line; continue with the first unchecked stage.
3. Test env: `export NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai` (and again with
   `TZ=Asia/Karachi`). Browser tests also: `AXE_PATH=/Users/qaiserkhan/shredbyqk/.claude/worktrees/qk-health-review/node_modules/axe-core/axe.min.js`.
   After browser tests: `git checkout -- docs/screenshots docs/validation`.

## Stages (brief order: every P0 before P1)
- [x] 1 P0 §4 Nutrition overlap: failing regression first (tests/nutrition-overlap.cjs), shared value component (js/valuebar.js), fix
- [ ] 2 P0 §1 Navigation: inventory, four destinations (Home, Training, Nutrition, Health), redirects for old tab ids, nav maps
- [ ] 3 P0 §2 Home around one decision (shared next-action decision function), Training/Nutrition/Health first screenful
- [ ] 4 P0 competition integrity (eligibility, symptom fairness, community timezone, consent states, shadow season model)
- [ ] 5 P0 Global competition independent of coaches (client + migration with rollback)
- [ ] 6 P0 onboarding first outcome (strength shortcut temporary session, atomic acceptance, separate timestamps)
- [ ] 7 P0 goal-achievement loop, first 90 days, friction and dissatisfaction
- [ ] 8 P0 monthly report privacy (share payload allowlist) and P1 wins ranking
- [ ] 9 P0 retention measurement (versioned event contract, cohort report, Karachi fixture for usage.test.mjs)
- [ ] 10 P1 Friends and direct challenges, share cards, accountability partner
- [ ] 11 P1 memory/continuity and coach support queue
- [ ] 12 UX audit route walk, defect register, acceptance checklist, pilot script + blank sheet, final report

## Log
- 16 Dec 2026: brief read in full; worktree made. Nutrition overlap reproduced at 320–430 px, 125–200% text and Urdu
  (before shots: docs/ux-retention/shots/before, taken from a clean 6dc7480 copy). Fix in progress.
