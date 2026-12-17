# Retention measurement: what is counted and how

Written 17 December 2026 for the UX & retention brief ("Make retention measurable"). Code: `js/usage.js` (counting on the phone) and `js/cohort.js` (the cohort report). Tests: `tests/usage.test.mjs`, `tests/cohort.test.mjs`, both run in Asia/Dubai and Asia/Karachi.

**There are no real results yet.** No one has used this build, nothing is uploaded, and production telemetry is off. Every number in the tests is synthetic.

## What counts as a "meaningful action"

A day counts when the person did one of these, and it was real:

- a completed training set or session;
- a genuine meal log (a food entry from a food source, not a demo);
- a finished calm or breathing break.

These **do not** count on their own: opening a screen, a leaderboard view, a notification arriving, or steps and sleep imported from a watch.

Demo, preview, aborted, invalid and deleted records never count (the same `validRecord` / `validSet` checks the competition uses). The days are worked out from the records themselves, so they agree on every phone and after an offline retry.

## Lifecycle milestones

Each is recorded once, with its own time; the first time wins, so a retry or a second phone never moves it.

| Milestone | When |
|---|---|
| `signup` | the sign-up plan is saved for the first time |
| `onboarding_done` | the same moment today (kept separate so a shorter route can set it later) |
| `quick_start` | "Just start" sets up today's session |
| `plan_accepted` | "Keep this as my weekly plan" |
| `first_visit`, `first_action`, `goal_complete` | defined, not yet wired (first action is derived from the records instead) |

## Home visits

`home_visit` counts only when Home is on screen and the app is in front. Coming back within 5 minutes is the same visit (judgement). The older `home_open` counted every render and is kept only so older rows still read.

## The cohort report (`cohortReport`)

| Measure | Definition |
|---|---|
| Day 0 | the first eligible start (sign-up or quick start), as an Asia/Dubai calendar day |
| Activation within 24 hours | a meaningful action on day 0 or day 1 |
| D1, D7, D30, D90 | exact: a meaningful action on that day itself |
| Week-two return | any meaningful action on days 7–13 |
| Rolling month return | any meaningful action on days 28–34 |
| Median time to first action | in whole days |
| Onboarding completion | by route, with drop-off by step |

- **Numerator:** members with a meaningful action in the window.
- **Denominator:** members whose window has finished.
- **Pending, not failed:** if any member's window has not finished yet, the measure shows "pending" with how many have matured, never 0.
- **Small groups are hidden:** fewer than 10 members (default) shows no rates, because small groups can identify people.
- **No targets in the report.** The pilot ambitions below are kept out of it on purpose, so a target is never mistaken for a result.

## Sharing (off by default)

- The switch now reads "Share usage counts with Shred (linked to your account…)". It used to say "anonymous", which was wrong: the rows carry the account id.
- Turning it on uploads only from that day on. Earlier history on the phone never leaves it.
- Turning it off stops anything not yet sent.
- Never uploaded: free text, health values, which health modules someone uses, contact details.

## Not built yet (still to do)

- Feedback usefulness, response rate and resolution success are counted on the phone (`feedback_yes/no/skip`), but they are not in the cohort report yet.
- Reminder opt-outs and return after a missed plan are not counted yet.
- Paid churn needs verified billing data, which does not exist. It is reported as unknown.
- A server table and upload for milestones: none. Uploads stay off until QK decides.

## Pilot plan (Pakistan and UAE)

Treat every rate here as a **hypothesis** until real groups have run long enough.

**Who:** English and Urdu users; beginners; athletes; rehabilitation clients (with the physio's agreement); people without a watch.

**What to watch, unaided:**
- whether they reach a first meaningful action alone;
- whether they understand what counted and what did not;
- rescheduling a missed session;
- coming back after a break;
- finding and using the privacy controls.

**How:** change one thing at a time. Alongside retention, watch burden (time taken, number of questions), satisfaction (1–5, kept apart from yes/no usefulness) and opt-outs.

**Provisional ambitions from the brief:** not benchmarks, and not evidence that anything works.
- onboarding completion ≥90%;
- an action within 24 hours ≥80%;
- D1/D7/D30/D90 ≥70/55/40/30%;
- satisfaction ≥4.5/5;
- helpful responses ≥85%;
- paid churn <5% a month;
- crash-free sessions ≥99.9%.
