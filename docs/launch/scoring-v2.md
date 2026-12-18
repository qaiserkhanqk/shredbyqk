# Leaderboard training rule, version 2 (owner's brief §2A)

18 December 2026. Status: **built and tested locally, OFF in production.** Nothing on the live board changes until
QK sets a start week. This page is the rule, the switch, the rollback and the decisions QK still has to make.

## The rule in one line

Training points on the weekly board come only from sessions that were genuinely finished. A stopped, partial,
interrupted, safety-stopped or unconfirmed session earns 0 training points, but the work is still saved and
recognised privately.

Only the training part (30 of the 100 weekly points) changes. Food, steps, sleep, recovery, mind and Fitness Age are
scored exactly as they are today.

## What earns a training day under v2

| What happened | Training points | What the person sees |
|---|---|---|
| Prescribed session finished, including a genuine one-set plan | A normal day | "You completed your planned session" |
| Agreed lighter version finished, or a prescribed rehab session finished | A normal day, same cap | The lighter or rehab work, described as it was |
| Finished class or guided follow-along session | A normal day | "You finished a class" / "a guided session" |
| A run or other session approved in place of the planned one, naming what it replaces | A normal day | "You completed your replacement session" |
| Stopped early, partial or interrupted | 0 for that session | "Your work is saved." plus one next step (see below) |
| Safety stop, or a day on an approved hold | 0, and the planned day is excused | No resume or catch-up prompt; no "train more" tip |
| Planned rest, or a pause the person chose | Neutral: not a point, not a miss | Nothing is counted as missed |
| Sets with no finish record, or older unlinked sets | 0 (no assumed completion) | "Activity logged" |
| A run with no approved replacement, on a strength plan | 0 | "You went for a run" (still a win at home) |
| Two real sessions on one day, or a stop and a finish on one day | At most one training day | Both stay in the log |

Duplicates count once: a watch copy of a phone set, an offline retry and a re-import share the set's id. A session
that crosses midnight counts on the day it started. A session that was stopped and later genuinely finished counts once,
when the finish record arrives (the newest revision of the outcome wins).

### Excused days and the denominator

The denominator is the week's planned training days (frozen the first time the week was scored, as today), minus the
planned days that were excused. A planned day is excused when it is on an approved hold (`js/evidence.js` `holdOn`: a
declared hold day, a chosen pause, an ill day, or a rehab programme paused after a warning sign) or had a safety stop,
and there was no finished session that day.

- When the plan has no fixed weekdays (only "4 days a week"), a safety stop excuses one opportunity and a held day
  excuses a 1/7 share of the week's target, rounded. `[J]` owner judgement.
- A week with every opportunity excused scores 0 training points with the note "No training opportunities this week
  (all excused)". It never divides by zero and never hands out a full 30.
- The private board view explains the denominator, for example "Training: 1 of 3 planned training days (1 excused)".
  The reason for a hold is never shown or uploaded: the server row holds only the seven point totals.

## Worked example: the brief's four-day plan

Plan: Monday, Tuesday, Thursday, Friday. Training is 30 points over 4 planned days, so one day is 30 / 4 = 7.5,
which rounds to **8** points.

| Week | Today (v1) | Proposed (v2) |
|---|---|---|
| One set of one rep on Monday, then stopped | 1 day → round(30 × 1/4) = **8** | 0 qualifying days → **0** |
| Monday session finished as prescribed | 1 day → **8** | 1 day → **8** |
| Monday lighter version agreed and finished | **8** | **8** |
| Five days finished (Mon to Fri), plus a Saturday stop | 6 days, capped → **30** | 5 qualifying days, capped → **30** |
| Monday finished, Tuesday safety stop (scored Tuesday night) | 2 days → round(30 × 2/4) = **15** | 1 of (4 − 1 excused) = 1/3 → **10** |
| Monday and Tuesday finished, Thursday and Friday on hold | 2/4 → **15** | 2 of (4 − 2) = 2/2 → **30** |
| Safety stop on all four planned days | 4 days → **30** | 0 of 0 → **0** (no division) |
| Isolated 4 km run on Wednesday | **8** | **0** (approved replacement: **8**) |
| Workout started Monday 23:50, sets after midnight | 2 days → **15** | 1 day → **8** |

Everything else equal, the stop and the completed day tie under v1 (rank 1 and rank 1). Under v2 the completed day
stays at rank 1 and the stop drops below it.

## Where it is wired

- `js/leaderboard.js`: `SCORING` (`current: 'v1'`, `proposed: 'v2'`, `v2From: null`, `ruleFor(S, ws)`) and
  `weekScore(S, ws, now, { rule })`. With no `rule`, the week's rule comes from `SCORING.ruleFor`. The result now also
  carries `rule`, `trainDays` (raw qualifying days under that rule), `loggedDays` (any logged training, for private
  recognition), `excused`, `opportunities` and `trainNote`. Existing field names are unchanged.
- Every reader goes through `weekScore()`: the Home score card (`js/app.js`), the board screen and its tips
  (`js/board-ui.js`), the weekly report (`js/report.js`) and the uploads (`js/scoresync.js`, sent by `js/sync.js`).
  Monthly standings, ranks, top-three cut-offs and award proposals are computed from the uploaded weekly scores
  (`monthTotals` here, `leaderboard()` / `leaderboard_v2()` / `board_ranked()` on the server, `js/awards.js`), so they
  follow automatically and need no change.
- `js/season.js` is a different, also-off proposal (it rebuilds every domain). v2 here does not depend on it.
- Session outcomes come from last night's §2 work (`js/evidence.js` `sessionIndex`, `js/workout-evidence.js`); there
  is no second definition of "complete".

### Server

The server does **not** recompute training points. It stores the weekly score each phone uploads
(`public.scores.score`, with `parts`, `rules_version`, `evidence_version`, `rev`) and only averages and ranks those
rows. So the phone's value is authoritative for the week, and no SQL change is needed for v2 to work. Rows scored under
v2 carry `rules_version = 2`; v1 rows keep 1.

Both sides use the same community clock: the week key is the Monday in Asia/Dubai (`js/periods.js` `compWeekKey`,
and `date_trunc('week', now() at time zone 'Asia/Dubai')` in `leaderboard_v2`). `v2From` is that same Monday key.

## The switch and the rollback

- **Switch on:** set `SCORING.v2From` in `js/leaderboard.js` to the Monday (`'YYYY-MM-DD'`) of a **future**
  competition week, ship the build, and let it reach phones before that Monday. Weeks before that Monday stay v1 for
  ever, so locked and past periods and historic prizes never change. An invalid or non-Monday date is ignored (stays v1).
- **Roll back:** set `SCORING.v2From` back to `null` and ship. Every week is v1 again. Weeks of an open month are
  re-scored under v1 and any whose total changes are re-sent; weeks in a closed month are not changed, only
  recorded as corrections for review (`js/scoresync.js`), as for any other late change.
- **Local testing:** `S.flags.scoringV2From = '<Monday>'` turns v2 on for one phone's display only. Uploads ignore it,
  so a test phone can never put v2 rows on a live board.

## Before QK switches it on

1. **Publish the rule** to members before the start week (the table above, in plain words) and pick the start Monday.
2. **Older app versions.** A phone that has not updated keeps sending v1 rows (`rules_version` 1 or empty) for v2
   weeks. Decide: require the update before the start week, or have the server flag those rows for review. A draft of
   the server check (not applied):
   `select client_id, week from public.scores where week >= '<v2From>' and coalesce(rules_version, 1) < 2;`
   The flagged members can then be excluded from awards (`eligibility` `flagged`) until they update.
3. **Sessions that never get a finish record today**, so they would earn 0 under v2:
   - camera sets logged outside a work-log workout (no Finish button, so no outcome is recorded);
   - planned runs of a running or hybrid plan (runs are saved finished, but nothing records that a run WAS the planned
     session, so only an approved replacement counts);
   - older sets from before 17 December (no workout id).
   Each needs either a finish record or an explicit decision that it does not count.
4. **Guided sessions and classes** count as finished because they are only saved at the end. `[J]` confirm.
5. **Prescribed rehab** earns a normal training day under v2 (today it earns none on the board). Confirm with the
   physio sign-off already in place.
6. **Hold policy.** The holds used are the existing ones (`holdOn`). Confirm the no-fixed-weekday share rule above.

## What changed for people now (wording, not scoring)

These are live in this build because they are not scoring:

- After an ordinary stop or interruption, the Home win says, for example, "You logged three exercises today. Your
  work is saved." with one next step: "You can pick it up again from Training today", or for an earlier day "You can do
  the rest on another day". On a hold day no next step is offered.
- After a safety stop: "You stopped when something felt wrong. That was the right call." No resume or catch-up prompt.
- The board's "Train N more days" tip is not shown on a day with a hold or a safety stop.

Tests: `tests/scoring-v2.test.mjs` (60 checks), plus the existing leaderboard, season, scoresync, weekly, wins, acts,
awards, activity-facts and scoring-regressions tests.

## Competition evidence (18 Dec 2026, V300 audit Phase 2)

Both rules (v1, live; v2, off) now read their records through one filter: `js/compevidence.js`. The switch
above is unchanged: `SCORING.v2From` is still `null`, so every period is still scored under v1.

**What never counts, under either rule.** Each excluded record is counted by reason in `weekScore().excluded`.

- demo, preview, aborted, invalid and warm-up records;
- deleted records (a flag, a deletion time, or a `deleted` outcome record for the workout);
- unconfirmed or pending records;
- anything dated in the future;
- a calm session that ended early or lasted zero minutes;
- the same record seen twice, for example replayed after an offline sync. It counts once.

**Fixed on 18 Dec 2026, reproduced first in `tests/comp-evidence.test.mjs`.**

| Defect | Before (80ccedf4) | Now |
|---|---|---|
| A. A deleted one-rep workout | v1: 8 training points | 0 |
| B. Two demo meals | 4 food points | 0 |
| C. A zero-minute calm session ended early | 2 mind points | 0 |
| D. The same records on phones set to Karachi, Dubai and UTC | Different scores (Dubai 36, the other two 24 in the first reproduction) | One score |

**What still counts.**

- A genuinely prescribed one-set session counts. A finished set with real work earns the day under v1. Under v2 it needs the finished outcome.
- A stopped or abandoned workout earns no v2 completion. It stays in `loggedDays`, so the member sees their effort privately, and it is never ranked.

### Personal dates and competition dates

| What | Personal (Home, wins, history) | Competition (board, prizes) |
|---|---|---|
| Training sets, classes (v1) | the phone's own day | the community day (Asia/Dubai) of when it happened |
| Training (v2) | the intended workout day (`workoutDay`, frozen at the start) | the same intended day: the published v2 rule keeps it |
| Meals, check-ins, calm | the phone's own day | the community day (Asia/Dubai) |
| Daily steps | the calendar date the phone stored them under | the same date (steps carry no time of day) |
| The week and the month | the phone's calendar | community Monday 00:00 to Sunday 24:00, Asia/Dubai |

A member in Karachi who eats dinner at 23:30 local time eats it at 22:30 Dubai time. Both views put it on the
same day. A member in Karachi who logs a set at 00:30 local time on Tuesday logs it at 23:30 Dubai time on Monday.
Their own history shows Tuesday; the board counts Monday. Nothing about the member's own history changes.

Score uploads now carry `evidence_version` 2. A week in a closed month is never rewritten: a difference is listed
as a correction for review (`js/scoresync.js`), so past awards keep the scores they were decided on.

### Suggestions ("Earn more this week")

These rules come from Phase 1 of the audit (`js/activity-gate.js`, `tests/activity-gate.test.mjs`).

- A tip never asks for more qualifying days than are left in the week. Today counts only if it is not already done, then every day to Sunday. Its points are only what those days can still earn.
- While a paused rehab programme, a safety stop, an ill day, a hold, a plan pause, a chosen rest day or a "recover" check-in restricts today, there is no training or step tip. One line says why, and the points already earned stay.
- An active, unpaused rehab programme removes the step tip only. [J] This matches what Home already did.
