# Evidence rules: what counts as a completed action

19 December 2026 · QK final brief §3 "Evidence, competition and records".

One rule decides whether a logged record is a **completed action**, everywhere the app counts one: Home's score
card and wins (`js/evidence.js` `dayEvidence`, `js/wins.js`), goal records and stories, the weekly and monthly
reports (`js/report.js`, `js/brain-report.js`), and the weekly competition (`js/compevidence.js`, `js/leaderboard.js`).

The rule lives in one function, `recordWhy(kind, record, now)` in `js/evidence.js`. The competition's `compWhy` **is**
that function (an alias, not a copy), so coaching and competition cannot disagree about a record.
Tests: `tests/evidence-integrity.test.mjs` (the shared rule, the two reproduced defects, the clocks) and
`tests/comp-evidence.test.mjs`.

## The rule

A record does not count as a completed action when it is:

| Reason | What it covers |
|---|---|
| `demo` / `preview` | sample data and previews |
| `aborted` | stopped before it started properly |
| `deleted` | a `deleted` flag, a `deletedAt` time, or `status: 'deleted'` |
| `invalid` | flagged invalid; a time that is not a number; a set with no work (no reps, seconds, minutes or distance, and not guided); a meal whose calories or protein are missing, blank, not a number or negative; a portion (servings, grams, qty) recorded as zero or less |
| `draft` | `draft: true` or `status: 'draft'` (food photo dishes waiting for "Log it") |
| `unconfirmed` | `unconfirmed: true`, `confirmed: false`, `status: 'unconfirmed'` or `'pending'` |
| `future` / `pending` | stamped after now (`pending` = less than a few minutes ahead, a clock difference) |
| `warmup` | a warm-up set |
| `unfinished` | a class or calm break that was ended early, `completed: false`, `status` unfinished / stopped / partial, or whose recorded minutes are zero |

Duplicates count once: the same set id or watch copy (`sameWorkoutAs`), the same meal id, an import replayed
(`importId`), or an older copy of an edited meal.

**Partial progress is kept, never awarded.** A started calm break shows as `mind.started`; a draft or pending meal
shows as `nutrition.pending`. Neither meets a target, earns a win or a point, or completes a session (a session with
some sets but not all planned exercises stays `planDone: 0`).

Zero is a real value. A zero-calorie meal (black coffee) is a logged meal; a correction to a score of 0 is a real
correction while the week is open.

## Two clocks, never mixed

| Clock | Used for |
|---|---|
| The member's own calendar (the phone's time zone) | Their logging day: Home, daily wins, goal records, reports, safety holds (`activityGate`: ill days, chosen rest, readiness) |
| The community clock (Asia/Dubai, `js/periods.js` `DEFAULT_TZ`) | Competition weeks and board months, upload windows, closing times and grace (`js/scoresync.js`, the server) |

Tested for Karachi and Dubai midnight, a flight from Dubai to London, the Europe/London clock changes (29 March and
25 October 2026), two workouts in one day and a watch that syncs late (`tests/evidence-integrity.test.mjs`).

## Intentional differences between coaching and competition

These differ on purpose. Eligibility never differs; only which records each reads and on which calendar.

1. **Calendar.** Coaching uses the member's own day; the competition uses the community day. A set logged at 00:30
   on Tuesday in Karachi is Tuesday on the member's Home and Monday in the competition.
2. **A workout that crosses midnight.** Coaching counts it once, on the day the session was meant for (its plan day,
   or the day it started). Competition rule v1 (live) counts each set on its own community day, so a session across
   Dubai midnight can earn two v1 training days. This is the current competition rule and is kept unchanged
   (brief: "keep current competition rules"); v2, when switched on, counts one day (`docs/launch/scoring-v2.md`).
3. **Self-reports and rehab check-ins.** "I trained" (`told`) and rehab check-ins count as coaching evidence for a
   training day; they never earn competition points, because nobody else can see them.
4. **Steps.** Both read the member's dated step totals (one number per date, implausible readings dropped). Steps at
   the member's goal are a completed activity action for coaching; the competition scores steps by its own points
   table. Steps are a daily total from the phone or watch, so they carry no draft, pending or unfinished state.

## Closed periods

A week belongs to the board month its Thursday falls in. That month closes at 00:00 Dubai on the Monday after its
last week; uploads stay open for 24 more hours (sync grace). After that a changed score for that week is **never
sent as a rewrite**: the phone queues it as a correction for review (`S.scoreCorrections`), and the server does the
same (`supabase/migrations/20261219_closed_period_scores.sql`, not yet applied: `public.score_corrections` and
`review_score_correction` for the coach). Example: week 2026-11-23 (November) is open until 23:59:59 on 30 November
Dubai time and closed from 00:00 on 1 December.

Nothing silently reranks a closed period, issues or moves an award, or joins anyone to a leaderboard. A coach's
acceptance of a correction changes one stored score and nothing else.

## Scoring rule switches

`LAUNCH_FLAGS.scoringV2` (the launch switch) and `SCORING.v2From` (the week v2 starts) are separate. v2 applies only
when both are set and the week is on or after `v2From`. With `v2From` empty (today) every week is scored by v1, for
old storage, fresh profiles and corrupt saved flags alike. A local `S.flags.scoringV2From` changes only what the phone
displays; uploads ignore it. Tested in `tests/evidence-integrity.test.mjs` and `tests/scoring-v2.test.mjs`.

## Thresholds

No new numeric thresholds. The 24-hour grace (`GRACE_MS`), the Thursday month rule and the Dubai community clock are
unchanged from 16–18 December 2026 [J: product rules, not health thresholds].
