# Home, daily wins and leaderboard brief: progress (resume file)

Brief: `~/Downloads/QK-Claude-Code-Home-Daily-Wins-Leaderboard (1).md` (QK, 15 Dec 2026).
Branch `claude/home-wins-board`, worktree `.claude/worktrees/home-wins`, from `claude/integrate` 07991b4 (sw v266).
Not pushed. Nothing deployed. No live Supabase touched.

## Source-to-UI map (read before editing, 15 Dec 2026)

| What the person sees | Markup | Drawn by | Data |
|---|---|---|---|
| Home greeting | `index.html #today .hero` | `app.js` greeting | profile |
| Daily name card (first card, never folded) | `#faithCard` | `renderFaithCard` | dailyname.js |
| Get help now (safety) | `details#qkHelp` | static + `localHelp` | — |
| Quick start | `#qkToday` | `js/quickstart-ui.js` `QSUI.render` | quickstart.js |
| Today card + Home's only Start button | `#todayCard #hwStart #tcBtn` | `renderNext` arms `#hwStart`; `renderTodayCard` uses `js/todaycard.js pick()` | `js/today.js nextStep()` |
| Score card (ring, Fitness Age, tiles) | `#scoreCard` (was below 6 optional cards) | `js/scoreview.js renderScores`; `renderToday` hid it unless sessions/check-ins/food/calm existed | `js/scores.js allScores` (7-day, nutrition 30/workout 25/recovery 25/activity 20) |
| Progress → Leaderboard card | `.b-card #boardCardScore #boardCardRank` | `board-ui.js renderBoardCard` (weekly score + MONTH rank: mixed periods) | `leaderboard.js weekScore`, `S.board.month` |
| Leaderboard screen | `#board #bMine #bPrizes #bList [data-brange]` | `board-ui.js renderBoard` (weekly points on monthly tab) | RPC `leaderboard(wk, months)` top 50 + me |
| Coach leaderboard + prizes | `coach.html #cdBoard #cbList #cbPrize1-3` | `js/coach-extra.js loadBoard/renderBoard/award` (62-day fetch, calendar `monthKey`, Record on every rank ≤ 3) | `scores`, `rewards (client_id, month)` |
| Winner celebration | — | `app.js` syncNow: `myRewards()`; empty success skipped replacement | `rewards` |
| Upload of weekly points | — | `sync.js pushAll` (this + last week, score > 0 only) | `scores` |

Before screenshots: `docs/test-logs/home-wins/before-*` (tool: `tools/shots-home-board.cjs`). Measured before: active member
score card top at y=1139 (viewport 700) at every width; new member: score card hidden; member who trained 2 h ago saw
"Check-in day · Weigh in" (completion displaced).

## Stages
- [x] 1 Home scorecard, daily wins, todaycard completion — ba0a5ce (shared with stage 2, see commit message)
- [x] 2 Evidence model, step-goal resolver, §5 regressions (tests first) — ba0a5ce
- [x] 3 Standings repairs, privacy defaults — fecda8d
- [x] 4 Monthly awards state machine, coach preview/confirm, migrations — 13005d0
- [x] 5 Satisfaction and retention measurement — b1bcbfa
- [x] 6 Movement replay leftovers (§9): teardown + rehab side — 7975ab2 (mirroring, Lab overlays, close-up anatomy NOT done)
- [x] After screenshots, report, learnings — see REPORT.md

## Log
- 15 Dec 2026 night: map written, before screenshots taken.

- 15 Dec night: stages 1–6 committed on claude/home-wins-board. Migrations written, NOT applied, NOT run against a
  database (no Postgres/PGlite on this Mac). Owner decisions: owner-decisions.md. Final report: REPORT.md.
- Mishap, fixed: js/measure.js (camera helpers) was overwritten for ~2 minutes by a new module; restored from git
  before any commit; the new module is js/usage.js. No committed file was affected.
