# Phase 5: nutrition data integrity (19 Dec 2026)

Branch `claude/fu-food`, from `claude/followup-1219` at 74e95c67 (= claude/final-brief, sw.js CACHE v306).
No deploy, no push, no server or Supabase change, no real client data. Synthetic fixtures only.

## One definition

`js/fooddays.js` (new, pure, no imports) defines a food day once:

| State | Meaning | Counted as full-day intake? |
|---|---|---|
| complete | food logged, not marked "I didn't log everything", and looks like a whole day [J] (45% of the calorie target, or 2+ meals and 25%: the rule js/weekly.js already used) | yes |
| partial | food logged and the client marked "I didn't log everything" | no: listed with what was logged |
| uncertain | food logged, not marked, too little to look whole; or a row from an older server that cannot store the mark; or an entry without real numbers | no: listed |
| none | nothing eaten recorded (water or steps alone are not food) | no, and never a 0 kcal day |
| deleted | entries existed but all are deleted / draft / unconfirmed (phone side) | no |
| unavailable | no row reached the coach (after the client's newest synced day) | no, never zero |

Also: `entryCounts` (same deleted/draft/unconfirmed/demo/preview flags as js/evidence.js recordWhy, parity tested),
`summarize` (counts, complete-day averages or null, one coverage line), `pctOf` (null when a value or target is unknown).
Coverage line example (the acceptance case): `1 complete day · 1 partly logged day · Average from 1 complete day`.

## Findings

| Finding | Reproduced? | Before (74e95c67) | Fix | After | Test |
|---|---|---|---|---|---|
| Coach card averages a day marked incomplete | Yes | Day A 2,000/120 + Day B 200/10 marked → "1,100 / 2,000 target (55%)", "65 g (54%)" | foodCard classifies each day with classifyRow; averages from complete days only | 2,000 kcal / 120 g (100%); Day B listed "Partly logged (200 kcal logged)"; coverage line shown | tests/fooddays.test.mjs |
| "(0%)" printed when no value | Yes | only water/steps: "– / 2,000 target (0%)"; all partial: "275 / 2,000 (14%)" | coach-food.js foodHTML uses pctOf; no % when unknown | "–", no percentage | same |
| Deleted (tombstoned) entry sent as eaten | Yes | today row kcal 300 for a `deleted: true` entry | foodDayRows skips entries failing entryCounts | kcal 0, items [] | same |
| "Latest day" showed an emptied day | Yes | lastDay = today's empty row | lastDay = newest row with food | yesterday's food | same |
| Older server (no incomplete column): small day averaged in | Yes | 1,100 average | classifyRow: flag unknown → amount rule only; small day = uncertain | 2,000 average; line says marks not stored on this server | same |
| Partial corrected later | Yes (follows from first finding) | averaged as 1,100 while marked; | re-sent row drops the mark → complete | 2 complete days, 1,900 average | same |
| Historical entry edited/deleted offline (> 8 days back) never re-sent | Yes | row for day −12 never sent again | foodDayRows adds older days (≤ HISTORY_DAYS = 60 [J]) whose content signature differs from S.food.sentDays; sync.js saves signatures only after the server accepts | edit and deletion re-sent once; unchanged days not re-sent; failed send retried | same |
| Muhammad's coach brief had no food intake line | Yes | profileBrief read daysLogged/avgKcal, which food_week never had | reads food_week.coverage + complete-day averages | "Food, last 7 days: 1 complete day · 1 partly logged day · Average from 1 complete day. Complete-day average …" | same |
| Member weekly report and coach weekly summary | Already correct (complete days only) | — | moved onto the shared rule; coach summary now separates "Partly logged" from "May not be fully logged"; member report opens its day list with the coverage line | unchanged numbers | tests/weekly*.test.mjs, review-coach.test.mjs, fooddays |
| Plan adjustment from partial days | Already correct | energy estimate reads only unmarked days, with its own minimums | not changed (back-tested model) | every day marked → `known: false`, no calorie change | fooddays (energy check) |
| Device time zones | No defect found | 23:59 / 00:01 split on the device's local day in Dubai and Karachi | — | passes in both | fooddays |

## Applied where (brief list)

- Member summary: js/weekly.js weekReport (shared rule, `coverage`), js/food.js "N of 7 days counted" opens with the line.
- Coach dashboard: js/foodsync.js foodCard + js/coach-food.js (moved out of coach-page.js so it is testable).
- Weekly reports: js/weekly-summary.js (coach), js/weekly.js (member). No separate monthly food report exists in the code.
- Nutrition adherence / behavioural intelligence: js/chatbot.js profileBrief (Muhammad); js/scores.js nutrition score
  already drops marked days and is labelled "early" under 3 days (unchanged, intentional per QK 13 Dec).
- Plan-adjustment recommendations: js/adapt.js → js/energy.js already ignores marked days; no target change was made.
- Leaderboard evidence: NOT changed (competition rules kept). See open items.

## Files changed

js/fooddays.js (new), js/coach-food.js (new), js/foodsync.js, js/coach-page.js, js/weekly.js, js/weekly-summary.js,
js/chatbot.js, js/food.js (one line of text), js/sync.js (food section only: `markFoodSent` after a successful send),
sw.js (SHELL: two new files; CACHE not bumped), package.json (test:unit), tests/fooddays.test.mjs (new).

## Migrations and rollback

No migration. No new server column: the row shape is unchanged; `S.food.sentDays` is phone-only state.
Old servers without `food_days.incomplete` keep working (existing fallback; covered by a test).
Rollback: revert the branch commits. Phones that synced with this build keep a small `S.food.sentDays` map, which older
builds ignore. Effect of the first sync with this build: each day with food from the last 60 days that the server has
not got from this build is sent once (bounded backfill, ≤ 52 extra rows).

## Not done / not verified

- Leaderboard food days: a day the client marked "I didn't log everything" can still earn a food day if its logged
  numbers already meet the plan (js/leaderboard.js). Daily wins and goal records already refuse such days. Changing the
  leaderboard is a competition-rule change: **needs QK's decision**.
- js/hair-ui.js and js/foodplus.js burnEstimate keep their own "covered day" checks (they already exclude marked days);
  not moved onto fooddays.js.
- Day keys are the phone's local calendar day. A client who changes the phone's time zone between meals can see a
  meal move a day; not changed here (Phase 8 owns time zones).
- Browser test of the coach dashboard food block not run (unit-tested HTML only). No physical-device check.

## Tests run (19 Dec 2026)

| Run | Asia/Dubai | Asia/Karachi |
|---|---|---|
| tests/fooddays.test.mjs (new) | 44/44 checks | 44/44 checks |
| Before the fix (74e95c67, module absent) | 34 of 43 checks failed (saved output in the hand-back) | — |
| 196 unit files touching food, sync, weekly, coach, scores, dash, chatbot (+ syntax) | 196/196 files pass | 193/196: study100k-evaluator and study100k-ledger refuse to run outside Dubai (by design); twin-records "J6 time zone" fails identically on 74e95c67 (pre-existing, not food) |
| tests/food.e2e.cjs (browser) | passed (264 ok lines) | passed (264 ok lines) |
| tests/coach-perf-ui.cjs (browser, coach dashboard loads with the moved food block, no page errors) | 26/26 | 26/26 |

Six files (foodclaude, gemini-photo, photoserver, security, voicefood, voicetier) first failed only because the
worktree had no node_modules (ES imports ignore NODE_PATH); with a gitignored symlink to the shared node_modules all
six pass in both zones.
