# Final brief §3: Evidence, competition and records — helper report

19 December 2026 · area `evidence` · branch `claude/fb-evidence` (from `claude/final-brief` 5a617201) · head: see the
commit that adds this file. Nothing pushed, merged, deployed, migrated or installed.

## Defects: reproduced, fixed, tested

Each was first reproduced as a failing test on 5a617201 (the "before" columns), then fixed.

| # | Defect | Reproduction on 5a617201 | Fix | Tests |
|---|---|---|---|---|
| R1 | An early-ended calm timer gave `mind.met = true` with `finished = 0` | `{"sessions":1,"met":true,"finished":0}`; on Home no Mind win but `met` fed goal records and comprules | `mind.met` needs a finished practice; the attempt stays as `mind.started` | `evidence-integrity` R1 (5); `evidence-ui` |
| R2 | Two unconfirmed (pending) meals met a no-calorie day | `{"meals":2,"met":true}`; Home showed "1 win today · You logged your meals to plan" (screenshot `before-home-unfinished-390x844.png`) | Every meal goes through the shared rule; draft or pending meals are `nutrition.pending`, never meals | `evidence-integrity` R2 (5); `evidence-ui` |
| R3 | Posted week 2026-11-23 (80) corrected to 0 was rewritten after November closed | `planUploads` sent `score: 0` at 00:00 on 1 Dec and noon on 2 Dec; no correction queued (the `i < 2` shortcut) | Shortcut removed; the same boundary on the server (additive migration, not applied) | `evidence-integrity` R3 (8); `scoresync` (3 new); `closed-period-scores.pglite` (26) |
| R4 | Coaching counted records the competition already refused | Drafts, `status: 'draft'`, deleted, `deletedAt`, zero/negative portions, negative or non-numeric kcal, blank meals each made a second meal; unfinished classes (`completed: false`) made a training day | One rule, `recordWhy` in `js/evidence.js`; `compWhy` is that function | `evidence-integrity` R4 (20); `comp-evidence` (6 ported) |
| R5 | A watch copy of a phone set counted twice; a workout across midnight or before a flight split over two coaching days | `sets: 2` for one set; Monday false / Tuesday true for a Monday session | Coaching counts sets from `sessionIndex` (intended day, duplicates once) | `evidence-integrity` travel, late watch |
| R6 | A member's ill day stopped holding activity at Dubai midnight (23:00 in Karachi) | `activityGate` defaulted to the community clock | Personal day by default; competition periods keep the Dubai clock | `evidence-integrity` DST; `activity-gate` (6 ported) |
| R7 | Weekly and monthly reports counted deleted sets, demo meals, unfinished classes and calm | Report test cases: training kg, food, calm, board score, monthly features all non-zero from excluded records | `reportRecords` (ported) feeds both reports; saved records unchanged | `report` (6 ported) |
| R8 | A watch sync after the month closed uploaded a closed week | Row `score: 15` sent for week 2026-11-23 on 2 Dec | Same fix as R3 | `evidence-integrity` late watch |

Legitimate partial progress is kept without completion: `mind.started`, `nutrition.pending`, a session with some sets
but not all planned exercises (`planDone: 0`). Zero stays real: a zero-calorie meal counts; an open week still takes a
correction to 0 (unit and server tests).

## Files changed

- `js/evidence.js` — new shared rule `recordWhy(kind, x, now)` with `mealNumbers`, `finishedTimer`, `mealSig`;
  `validRecord` and `calmFinished` now call it; `sessionIndex` uses it for sets and classes; `dayEvidence`: training
  sets from `sessionIndex` (intended day, duplicates once), nutrition grouped on the requested day through the rule
  with `pending`, duplicates once, `mind.met` from finished practice with `mind.started`.
- `js/compevidence.js` — `compWhy = recordWhy`; `COMP_EVIDENCE_VERSION` 2 → 3 (rows say which eligibility scored
  them); meal sums from `mealNumbers`; new `reportRecords(S, now)`.
- `js/scoresync.js` — `|| i < 2` removed.
- `js/activity-gate.js`, `js/leaderboard.js` — the gate follows the member's own day; points stay on the community clock.
- `js/report.js`, `js/brain-report.js` — reports read `reportRecords`; `saveWeek` rolls totals from eligible sets only.
- `supabase/migrations/20261219_closed_period_scores.sql` + `rollback/20261219_closed_period_scores_down.sql` —
  `score_week_locked_at(week)`, `public.score_corrections` (RLS: own and coach read; no direct writes), trigger
  `scores_closed_period` (keeps the stored score, queues the change, never errors), `review_score_correction` for the
  member's own coach. **Not applied.**
- `docs/launch/evidence-rules.md` — the shared rule, the two clocks, the intentional coaching/competition differences,
  closed periods, scoring switches.
- Tests: new `tests/evidence-integrity.test.mjs` (64), `tests/closed-period-scores.pglite.mjs` (26),
  `tests/evidence-ui.cjs` (9); extended `scoresync`, `report`, `comp-evidence`, `activity-gate`; test-only fixes with
  dated comments in `leaderboard` and `scoring-v2` (they failed under `TZ=Asia/Karachi` before this work); one
  deliberate assertion change in `scoresync` (`evidence_version` 2 → 3, dated comment). `package.json`: the two Node
  tests in `test:unit`, the UI test in `test:e2e`. No new `js/` files, so `sw.js` is unchanged.
- Not touched: `js/wins.js` (already required `mind.finished` and `nutrition.met`; both now honest), `js/boardstate.js`,
  `js/board-ui.js`, `js/homecard.js`.

## Reference patch (28bc5749) hunks

| Hunk | Decision | Why |
|---|---|---|
| evidence.js `scalar`, `mealNumbers`, `finishedTimer` | Adapted | Folded into one `recordWhy`; added draft, portions ≤ 0, `status: 'partial'`; kept older finished entries without a duration valid |
| evidence.js nutrition on requested day, classes finished, `mind.met = finished > 0` | Adapted | Same intent, plus `pending`, `started`, duplicate handling and intended-day sets |
| compevidence.js finished timers, `mealNumbers`, `reportRecords` | Ported / adapted | `compWhy` became an alias of the shared rule instead of a second copy |
| scoresync.js remove `|| i < 2` | Ported | Exact defect R3 |
| activity-gate.js personal tz, leaderboard.js gate without tz | Ported | R6 |
| report.js, brain-report.js `reportRecords` | Ported | R7 |
| boardstate.js / board-ui.js `leader`, `refreshHomeBoard`, `leaveHomeBoard` | Rejected here | Home standings refresh and leader score are the Home helper's layout work, and a new background board read needs its own consent review |
| homecard.js cached-standing account/coach guard | Not ported | It only acts when the caller passes `uid`, which `js/app.js` (Home helper) does not; account and coach changes already clear the cache (`resetBoard` → `clearStanding`). Recommended for the integrator with the Home change |
| tests: activity-gate, comp-evidence, report, scoresync | Ported (scoresync rewritten for the brief's exact times) | All failed on 5a617201 and pass now; no assertion removed |

## Test runs (exact)

Unit: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules PGLITE_DIR=<scratch>/pg TZ=<zone> node tests/<file>`
for every file in `test:unit`.

| Run | Result |
|---|---|
| Whole `test:unit` list, one file at a time, `TZ=Asia/Dubai` (472 files, incl. the 3 PGlite files) | **468 passed, 4 failed**. All 4 unrelated to this work: `platetrack`, `domaintrain-training`, `domaintrain-nutrition` hit the 600 s per-file limit on a machine shared with other helpers (each passes on its own: 52/52, all nutrition checks, no failures), and `domaintrain-perf` misses its phone-time budgets under that load on 5a617201 too (4 failed there, 3 here). Monthly report timing, same fixture, 31 runs: min 34.5 ms (5a617201) vs 34.1 ms (this branch) |
| Every `test:unit` file that imports a changed or reading module (42 files), `TZ=Asia/Dubai` | 42 passed |
| The same 42 files, `TZ=Asia/Karachi` | 40 passed, 2 failed, both identical on 5a617201: `study100k-ledger` (requires Dubai by design: "Run with TZ=Asia/Dubai") and `twin-records` J6 |
| `evidence-integrity` | 64/64 in Dubai and Karachi (5a617201: 34 passed, 30 failed) |
| `comp-evidence` 37/37 · `activity-gate` 55/55 · `scoresync` 17/17 · `report` all passed · `leaderboard` all passed · `scoring-v2` 60/60 | Dubai, Karachi (and UTC for `leaderboard`, `scoring-v2`) |
| PGlite: `closed-period-scores` 26/26 (defect reproduced 1/1) · `server-consent` 149/149 · `prize-offers` 33/33 | `PGLITE_DIR=<scratch>/pg` (PGlite 0.6.3, Postgres 19) |
| Browser: `evidence-ui.cjs` | after 9/9; on 5a617201 5/9 (the 4 R1/R2 checks fail) |

The whole-list Dubai run started before the last tidy-up of `dayEvidence` (no behaviour change); the 42-file runs are on
the committed code. The full `test:unit` list was not repeated under `TZ=Asia/Karachi` (stopped after the targeted run: about 70 minutes on
the shared machine); the date-sensitive files above were.

## Screenshots

`docs/review/final-2026-12-19/shots/evidence/` — Home's score card, 390×844 and 320×568, before (5a617201) and after:
`before-home-unfinished-*.png` shows "1 win today · You logged your meals to plan" from two pending meals;
`after-home-unfinished-*.png` shows no win; `*-home-finished-*.png` shows the Food and Mind wins once the calm break is
finished and the meals confirmed.

## Judgement calls [J] and blockers

- [J] A draft or pending meal is `unconfirmed`/`draft`, not deleted: it shows as pending progress and counts the moment
  it is confirmed.
- [J] A recorded portion of 0 or less makes a meal invalid; a missing portion is fine (older entries).
- [J] The competition v1 rule still counts each set's community day (a session across Dubai midnight can earn two v1
  days). Kept because the brief says keep current competition rules; documented as an intentional difference.
- [J] The server queues instead of rejecting, so an old phone sending several weeks is never stuck; the stored score
  wins until a coach accepts.
- Blocker for QK: apply `20261219_closed_period_scores.sql` in Supabase (after the earlier 19 Dec migrations). Until
  then only current apps enforce the closed boundary; older installed versions can still rewrite last week.
- Follow-up (not built): a coach screen for `score_corrections`. The table and review function exist; nothing in the
  app lists them yet.
- `closed-period-scores.pglite.mjs` assumes it runs after 1 Dec 2026 (it uses the real clock for the closed week).
