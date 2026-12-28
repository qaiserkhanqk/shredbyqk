# Follow-up 19 Dec 2026 — Phase 7 (lifecycle and retention) and Phase 8 (time zones and competition)

Branch `claude/fu-life`, started from `74e95c67` ("Final brief: founder report with the final test runs").
Synthetic people only. Nothing deployed, pushed, installed or sent; no Supabase change.

## Findings

| # | Finding | Reproduced? | Before | Fix | After | Test |
|---|---------|-------------|--------|-----|-------|------|
| L1 | A background sync counted as "opened the app" on the coach side | Yes | `clientCard` took `lastSeen` from opens + sets + check-ins + `profiles.last_seen` (written on every sync). "Opened the app today", "Last opened the app" and the "Hasn't opened the app" broadcast group all read it | `clientCard` keeps `lastSeen` (data received) and adds `lastOpened` from `open` events only; `openedToday`, the coach detail line and the broadcast group read `lastOpened`; the row label says "last update" | A sync alone: not opened; an open event: opened | `tests/lifecycle-1219.test.mjs` §1 |
| L2 | Opening the app is not progress | No (already right) | Home visits never made a meaningful day | — | 17 days of visits: 0 meaningful days, "inactive, reason unknown" | §2 |
| L3 | Recent training ignored by the "way back" card | Yes | `motivate.comeback` read gym sets, classes and ticked plan runs only: a recorded run, outdoor workout or easy-movement timer yesterday still gave "A week off"; a deleted set counted; a member training exactly to a 2-day plan got "3 days since your last session" on a rest day | `activeDays` (all recorded kinds, no deleted/demo) for time off; a short-gap message only after a planned day passed untrained. The weekly promise count is unchanged except deleted sets no longer count | No message after yesterday's run/outdoor/move; none on rest days | §3 |
| L4 | Approved pauses still got inactivity outreach | Yes | Home comeback card during a chosen pause or finish; coach broadcast "Hasn't trained / opened / quiet" included paused clients; the closed-app quiet-days food nudge went to paused clients | `outreachHold` (pause, finish, paused membership, open help request) gates the card; `outreachHeld` + `audienceOf({held})` drop them from inactivity groups ("Everyone" still reaches them); `tools/push-checkins.mjs` skips the nudge while `care.paused` runs | None of the three during a pause; ended pause → normal again | §4 |
| L5 | Maintenance choice persists | No (already right) | — | — | Maintenance after reload, two-device merge, training on; card does not ask again | §5 |
| L6 | An old finish overrode a newer explicit goal | Yes | `memberFacts` took the latest "what next?" answer of any goal and the finished pause never lapsed: a member who finished, then set a new goal, stayed "Graduated" and every planned day stayed void | `latestGoalAt` (goal created or revised, withdrawn excluded); `pauseOn` ignores a finish older than it; `memberFacts` ignores an older choice. Read-time rule, so a late-syncing finish from another phone is judged the same | New goal → not graduated, days count again; a finish chosen after the goal still counts; withdrawing a goal is not a new goal | §6 |
| L7 | No missed-session debt on return | No (already right) | — | — | Back after 10/30/90 days: no missed count, no catch-up words, this week counts this week only | §7 |
| L8 | Negative feedback could be lost | Yes | `usage.answer` kept the last 20 answers of any kind: 20 later "skip" taps pushed out a "not useful — score looks wrong" answer | Yes/no answers and skips keep separate last-20s (≤ 40 rows) | The "not useful" answer and its reason survive 25 skips and stay counted | §8 |
| L9 | A help request did not override routine encouragement | Yes | With "Let QK know" sent and unanswered, Home still showed "A week off… Do 10 minutes today", and `barrier.due` still asked "What got in the way?" | Both held while the request is pending, delivered or seen (not withdrawn, not older than 7 days) | Neither shows; a withdrawn request no longer holds them | §9 |
| L10 | Workout finish had no save confirmation | Gap | No confirmation on finishing a workout | `js/confirm.js` lines via the existing toast: "Saved on this phone." (not connected), "Saved on this phone. Waiting to sync." (connected), "Updated everywhere." only after a sync the server accepted within 60 s [J] of the save; a support notice wins. Existing request lines kept ("Sent to your coach…", "Your coach has seen your request." only with the server ack; physio requests already had their own) | — | §10 |
| L11 | Confirmation experiment | Prepared, OFF | — | `EXPERIMENT.on = false`; `armOf` always `standard` while off or without an account | Off by default, stable 50/50 split when switched on in tests only | §11 |
| C1 | Coach and member rankings disagreed at the week/month boundary | Yes (Karachi clock) | Coach board, MVP, "top ten" broadcast group and month standings used `weekKey(Date.now())`/`monthOfWeek()` on the coach computer's clock. Sun 20 Dec 23:30 Dubai = Mon 00:30 Karachi: coach saw week 2026-12-21 (empty) while members saw 2026-12-14; on Mon 4 Jan 00:30 Karachi the coach saw January's month while December was still open | New pure `boardRows()` in `js/leaderboard.js` on `compWeekKey`/`legacyMonthOf` (community clock); coach page uses it | Same week, order and shared ranks as members in both zones | `tests/competition-tz-1219.test.mjs` §1–2 |
| C2 | `twin-records` J6 failed in Karachi | Yes — fixture, not logic | Fixture built "23:30" as 23:30 Dubai (UTC+4), which is 00:30 next day in Karachi; the rule (personal history on the member's own day) held | Fixture builds 23:30 on the running clock; new J6b checks the same instant is 17 Dec on a Dubai phone and 18 Dec on a Karachi phone (dated comment) | Passes in both | `tests/twin-records.test.mjs` |
| C3 | Period boundaries, late sync, midnight, travel, duplicate settlement, withdrawal, privacy | No defect found | — | Regression cases added for both community zones | All pass in both | `tests/competition-tz-1219.test.mjs` §3–7 |

Before/after: the new lifecycle file run against `74e95c67` (with stand-ins for the helpers it adds) gave 32 passed,
39 failed in both zones; the "What got in the way?" case was reproduced separately (`due()` returned `{ missed: 2 }`
with a request open). After: 72/72 in both zones. Competition before: in Karachi the coach week key was `2026-12-21`
against the community `2026-12-14`, and the month `2027-01` against `LM2026-12`; Dubai agreed. After: 30/30 in both.

## Time zone runs of the four named tests (on 74e95c67, before this work)

| Test | Asia/Dubai | Asia/Karachi | Diagnosis |
|------|-----------|--------------|-----------|
| `leaderboard.test.mjs` | pass | pass | — |
| `scoring-v2.test.mjs` | 60 pass | 60 pass | — |
| `twin-records.test.mjs` | 30 pass | 29 pass, J6 fail | Dubai-built fixture (C2). Now 31/31 in both |
| `study100k-ledger.test.mjs` | 11 pass | refuses (exit 2, "Run with TZ=Asia/Dubai") | By design, see below |
| `study100k-evaluator.test.mjs` | 14 pass | refuses (exit 2) | By design, see below |

The brief's "3 assertion failures in Karachi" were not reproduced on 74e95c67 for these files: only J6 failed.

### Tests that need a fixed reference zone, and why

- `study100k-ledger`, `study100k-evaluator`: they replay day-by-day reference samples whose expected outputs were
  recorded on the Dubai calendar (365-day journeys with day keys). Running them on another clock would move day
  boundaries and compare against a different calendar, so they refuse instead of failing. Keep as is.
- Every other file named here now passes in both zones. `scoresync.test.mjs` uses the phone-clock `weekKey` for its
  "now" at 14:00 Dubai, safely away from any midnight, so it is zone-safe; `competition-tz-1219` and
  `lifecycle-1219` are written to mean the same in any zone (UTC instants with both wall clocks noted, or the running
  phone's own local clock where the rule is "the member's own day").

## Test runs on this branch

Whole `test:unit` list (479 runs), file by file:

| Zone | Files passed | Files failed | Failures |
|------|-------------|--------------|----------|
| Asia/Dubai | 479 | 0 | — |
| Asia/Karachi | 477 | 2 | `study100k-ledger`, `study100k-evaluator`: Dubai-only by design (exit 2, "Run with TZ=Asia/Dubai") |

Notes: six files that import `@anthropic-ai/sdk` (photoserver, security, voicefood, foodclaude, voicetier,
gemini-photo) need a `node_modules` folder in the worktree, because ES modules ignore NODE_PATH; with one linked
for the run they pass in both zones (the link was removed). `domaintrain-perf` missed its 100 ms budget only while two
full runs shared the machine; alone it passes 11/11 in both zones.

New files: `lifecycle-1219` 72/72 and `competition-tz-1219` 30/30 in both zones; `twin-records` 31/31 in both.

## Files changed

`js/motivate.js`, `js/dash.js`, `js/coach-page.js`, `js/coach-extra.js`, `js/barrier.js`, `js/opportunity.js`,
`js/usage.js`, `js/leaderboard.js`, `js/app.js`, `tools/push-checkins.mjs`, new `js/confirm.js` (added to `sw.js`
SHELL; CACHE not bumped), `package.json` (two new unit tests), tests: new `tests/lifecycle-1219.test.mjs`,
`tests/competition-tz-1219.test.mjs`; changed `tests/dash.test.mjs` (Bo now has an explicit open event — dated),
`tests/cloud-e2e.cjs` ("last update today" — dated), `tests/twin-records.test.mjs` (J6 fixture — dated).

## Migrations and rollback

None. `tools/push-checkins.mjs` already selected `profiles.care`; an older phone that never sent `care.paused` is
nudged as before. Rollback: revert the two commits on this branch; no stored data changes shape (`lastOpened` is
computed, the feedback list only keeps more "no" rows, the finish/goal rule is applied at read time).

## Disabled experiment — confirmation style (analysis plan, not active)

- **Arms**: standard (today's confirmations) vs lightweight (one save line plus one next step the member agreed to).
  Both arms only say true things; safety, support and rehab messages are identical in both.
- **Unit of randomisation**: the member account (`ownerUid`), hashed 50/50 (`js/confirm.js armOf`), never the phone or
  session; signed-out phones are always standard. Exclude under-18s and anyone with rehab active [J, QK to confirm].
- **Primary outcome**: 7-day follow-through — the share of members who complete their agreed next planned session
  (opportunity ledger status completed or partial, `js/opportunity.js range`) within 7 days of first exposure.
  App opens and syncs do not count.
- **Secondary outcomes** (exploratory, Holm-adjusted): meaningful activation (first eligible action,
  `js/firstaction.js`), D7 and D30 engagement on meaningful days (`js/usage.js meaningfulDays`), return after missed
  sessions, goal achievement, maintenance chosen, satisfaction (useful / not useful answers), complaints, opt-outs,
  voluntary successful graduation.
- **Sample size**: no real baseline exists (missing is missing). Illustration only: with a 40 % baseline and a
  10-point absolute difference to detect, two-sided α 0.05 and 80 % power, two-proportion formula gives about
  **388 members per arm (≈ 780 total)**. Measure the baseline in a pre-period first; smaller pilots cannot detect
  this and should not run it. For small groups use `js/experiment.js minDetect` to state the smallest detectable gap.
- **Test**: intention-to-treat by assignment; risk difference with 95 % CI; two-proportion z-test, or Fisher's exact
  (`fisher2`) when any cell < 5. One planned primary analysis.
- **Stopping rule**: fixed horizon — analyse once when the planned number has each had 7 days of follow-up. No early
  stop for benefit. Weekly guardrail look only.
- **Guardrails** (stop for harm): complaints, notification opt-outs, board opt-outs, support requests, "not useful"
  answers, sync errors. Stop if any is at least twice the standard arm's rate with ≥ 5 events [J].
- **Before switching on**: QK's decision, a privacy/consent review, and a real baseline. Nothing in the app turns it on.

## Not done / not verified

- Browser runs (Dubai, one at a time): `e2e.cjs` ALL PASS (374), `coach-awards-ui.cjs` 11, `coach-loop.cjs` 19,
  `helpnow-ui.cjs`, `feedback-ui.cjs` 12, `care-ui.cjs` all pass. One earlier `e2e.cjs` run under a 590 s cap, with the
  machine busy, failed the light-week check and timed out; a clean rerun passed, as did the same file on 74e95c67.
  `cloud-e2e.cjs` (needs a real server) was not run; its "last update today" wording was updated.
- A Pakistan *community* would still be scored on Dubai days: `weekScore` fixes `DEFAULT_TZ` while periods, awards and
  uploads accept a zone. Not a defect today (no Karachi community is configured); needs a community-zone setting
  before one launches.
- No real phone, no real server: the "Updated everywhere." line depends on the live sync; untested on a device.
- Needs QK: the experiment decision and its exclusions; whether a scheduled check-in reminder should also pause
  during a chosen pause (only the quiet-days nudge is held now).
