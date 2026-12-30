# Analytics dictionary

17 December 2026. What each measure means, how it is worked out and what happens when data is missing. Code:
`js/usage.js` (counts and lifecycle on the phone), `js/cohort.js` (cohort report), `js/daily-inputs.js` and
`js/healthhub.js` (Recent changes in Mind), `js/brain-report.js` (monthly report). Tests: `tests/usage.test.mjs`,
`tests/cohort.test.mjs`, `tests/daily-inputs.test.mjs`, `tests/healthhub.test.mjs`, `tests/home-present-1217.cjs`,
`tests/mind-recent-1217.cjs`. [J] marks a judgement call, not a published threshold. No figure here is a result:
nothing has been measured on real members.

## Clock and days

- Days are calendar days in the community clock (Asia/Dubai) unless a report says otherwise.
- Elapsed times are timestamp differences in milliseconds, so clock changes (DST) and time zones do not move them.

## Seen on screen

| Term | Rule |
|---|---|
| Presented | The app is in front (`document.hidden` false) and the screen is showing (Home on, sign-up not covering it) for 600 ms [J], or announced from a visible live region. |
| Home visit (`home_visit`) | Home presented after coming into view (tab switch, app back in front, start-up). A second presentation within 5 minutes [J] is the same visit. Renders, opening Progress and timer refreshes never count. |
| `home_open` | Retired 17 Dec 2026 (it counted renders). Kept only so older rows still read; "active day" uses `home_visit` or, for older days, `home_open`. |
| Win celebrated (`win_celebrated`) | A win is remembered as celebrated and counted only once presented. Not when celebrations are off; an unseen win from an earlier day is dropped, never marked later. |

## Lifecycle events

Each is recorded once (first time wins), so a retry, a double tap or a second phone never moves or doubles it.
Uploaded rows use the id `member:m:event`, so the server upserts one row per event.

| Event | When |
|---|---|
| `first_start` | First eligible start: `signup` or `quick_start`, whichever came first. Day 0. |
| `signup` | Sign-up begun ("Make my plan"). Before 17 Dec 2026 it was written with `onboarding_done` at the end. |
| `route_selected` | A route chosen. |
| `draft_saved` | The sign-up draft first saved. |
| `preview_shown` | The plan preview shown. |
| `deferred` | "Decide later" chosen. |
| `onboarding_done` | Sign-up finished. |
| `plan_accepted` | A plan accepted (sign-up, or "keep" after a quick start). |
| `quick_start` | Temporary start: a quick start chosen (strength, easy movement, quiet break or one meal), from the first screen, the meal shortcut or a link. Choosing is a start, not an action. |
| first completed action | Derived: the first eligible action at or after `first_start` (`js/firstaction.js firstEligibleAction`). The same selector gives acquisition success, so the two cannot disagree (18 Dec 2026). |
| `second_opportunity` | The first presented Home visit on a later calendar day than `first_start`. |
| `goal_complete` | Outcome: a programme finished (rehab discharge with all checks met). |
| maintenance | Derived: meaningful actions in at least 3 of the 4 weeks from day 28 to day 55 [J]. Unknown until day 55 has passed. |
| `exit` | Voluntary exit: the member stopped their programme. |

Sign-up report (28 Dec 2026, `js/cohort.js signUpState`): sign-up and quick start have separate denominators.

- `onboarding.started`: everyone who started, the activation cohort.
- `onboarding.signUp.started`: only people who began sign-up (`signup`, or `onboarding_done` on older records). A guest
  joins it if they begin sign-up. A quick start on its own never counts as an unfinished sign-up.
- `onboarding.quickStart`: people whose first start was a quick start, with their own 24-hour activation. Someone who
  signs up later is in both groups, so the two are not added together.
- Pending: unfinished, and the last sign-up step was at most 7 days ago (`SIGNUP_WINDOW_DAYS` [J], a judgement: the
  draft has no end date and can be picked up again).
- Deferred ("Decide later") and data not arriving are shown as themselves, never as a drop-off.
- Drop-off point: unfinished past those 7 days, the last of `signup`, `route_selected`, `draft_saved`, `preview_shown`
  they reached. None reached: "no step recorded".
- Every count follows the same small-group rule as the rest of the report; hidden ones are added together.

Lifecycle facts (28 Dec 2026, `js/usage.js memberFacts` and `reportState`): billing, an explicit exit, a chosen pause,
goal evidence and a return are separate facts.

- Membership ended: from billing only, whatever the member logged since. Not churn: billing does not say why.
- Return after an exit: signing in again as the phone's owner, or a newer goal (`js/opportunity.js exitState`). The
  exit stays in the history; billing and consent do not change.
- Graduated: the goal was reached and the member chose to finish. Choosing to finish without that evidence is
  "programme stopped". The phone sends the coach a yes for this (`care.paused.goalReached`), never which goal.

## Cohort report formulas

- Meaningful action: an eligible action (`js/firstaction.js eligibleActions`, 18 Dec 2026): a valid logged set in a
  session that was not deleted, a finished class, an easy-movement timer run to its end, a genuine meal log (it names a
  food), a finished calm break or a completed rehab session. Views, route choices, notifications, self-reports and
  wearable imports never count. Demo, preview, aborted, invalid and deleted records are excluded, and so is a session
  that ended in a safety stop [J]. A run the phone recorded itself counts once if its session is missing. Acquisition success, `first_action`, meaningful days and this report read the same list.
- Dn (D1, D7, D30, D90): members with a meaningful action on day n itself ÷ members of finished cohorts.
- Week two: any meaningful action on days 7–13. Rolling month: days 28–34.
- **activation24h** (elapsed): members whose first meaningful action came 0 to 24 h 00 min after `first_start`
  (exactly 24 h 00 min counts; 24 h 01 min does not) ÷ members of finished cohorts. A member's window has finished
  once more than 24 h have passed since their start.
- **activationDay01** (dates): a meaningful action on day 0 or day 1. If any member has dates but no timestamps,
  activation24h is "unavailable" and this is the figure to read; it must be described as "on day 0 or day 1", never as
  "within 24 hours" (a 23:55 start gives up to 48 hours).
- Median days to first action; never acted (shown only when it and its complement pass the cell rule).

## Missing and immature data

- A window that has not ended for every member of an enrolment cohort is **pending** for that cohort, never 0.
- Enrolment cohorts are start weeks (Monday to Sunday) [J]. Pooled figures use finished cohorts only: immature and
  mature windows are never mixed, and a newcomer does not turn a finished cohort's figures back into pending.
- A member without a valid start day is left out (listed in the exclusions).
- No start or action timestamps: elapsed activation is unavailable (see above); day-based measures still work.

## Small cells (minimum cell size)

- The whole report needs at least `minCohort` members (default 10 [J]); otherwise it is suppressed and does not show
  its own member count.
- Every published group and cell (route, health-sensitive route, subgroup filter, drop-off step, completion count,
  enrolment cohort) must be 0 or at least `minCell` (default: `minCohort`). Cells of 1 to minCell−1 are hidden.
- Secondary suppression: while the hidden cells of a partition add up to fewer than minCell, the smallest shown cell is
  hidden too, so subtracting from a published total never gives a small cell away (9 + 1: neither route is shown).
  Hidden routes are reported together as "other routes"; hidden drop-off steps as one combined figure.
- Filters (route, onboarded, start week, and combinations): refused when the subgroup is under the floor, or when what
  it leaves out is 1 to minCell−1 people (total minus subgroup would reveal it).
  A combination (for example route + not onboarded) is also refused when it differs by 1 to minCell−1 people from
  any coarser group that can be published on its own (the same filter with one condition dropped, such as the route's
  total), since subtracting one report from the other would give that small group away (18 Dec 2026).
- A shown cohort row's rate is withheld when the hidden cohorts finished for the same measure add up to 1 to minCell−1.
- Health-sensitive routes (rehab, wellbeing, cycle) use the same floor and are flagged `sensitive`.

## Recent changes in Mind (sleep and mood)

- Weeks: this week is today and the 6 days before; the week before is days 7–13 back.
- Sleep is placed on the **wake date**. Recorded nights: the local date of the sleep's end in the zone it was recorded
  in, verified against the night's label (label day or the day after; otherwise dropped as unverified). Typed hours:
  the check-in's local date. Two nights waking on one date keep the longer; two check-ins on one day keep the later.
- Split sleep follows `js/health.js nightSleepMin` (main sleep plus blocks of 90 minutes or more; naps not added).
- Dropped: values of 0 or less, over 16 h [J], non-numbers, readings after now (5-minute clock allowance [J]),
  nights with no end time. A blank check-in field is not a reading.
- Recorded and reported sleep are never added together. The line compares one input with itself: the input with 3 or
  more days in both weeks (more days in the fortnight wins; a tie goes to recorded, as the monthly report). The line
  says which input it used. When the weeks have 3 or more nights each but no single input covers both, no line is
  drawn and the card says why (a change of source, or a mix in each week).
- Mood: self-reported check-ins only, whole numbers 1–5, one per day (the later), no future days.
- Floor: at least 3 valid days in each week [J], otherwise nothing is shown. A difference under 0.25 [J] reads
  "about the same". Changes are stated as numbers, with no better/worse words, no causes and nothing medical read into them.
- The monthly report reads sleep and mood through the same functions, choosing the input with more days in the month.
