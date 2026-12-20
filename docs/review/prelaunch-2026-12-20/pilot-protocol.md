# Controlled usability round and pilot: protocol (20 Dec 2026)

This is a plan. **Nothing in it has run.** No participants have been recruited and no external data collection is on.
Running any part of it needs QK's authorisation.

## 1. Purpose

Find out whether real people can use the app unaided, and compare the two sign-up paths. The paths are:
- **standard**, about 11 taps;
- **short**, behind the `shortPlan` switch.

The round tests usability only. It is not a clinical study and makes no health claims.

## 2. Who (20 people, 10 per sign-up path)

Assign people to the two paths at random, balanced inside each group. Each path must include at least:

| Group | Per path | Notes |
|---|---:|---|
| First-time users (never used a fitness app) | 3 | at least 1 first-time smartphone user |
| Returning users (used a fitness app in the last year) | 2 | |
| Older adults (60+) | 2 | one session with text at 200% |
| Urdu speakers | 3 | Urdu interface, RTL |
| Busy professional | 1 | |
| Athlete | 1 | Performance Lab path |
| Rehab client | 1 | with a synthetic injury profile, not their own records |
| No wearable | at least 5 | most of the above |
| Privacy-sensitive | 1 | asks about photos and coach sharing |

Use synthetic profiles for urgent and sensitive cases, such as an urgent rehab sign, pregnancy or medication. Never use the participant's own health information.

Devices:
- each participant's own phone, plus one low-end Android phone (2–3 GB RAM);
- one session on a slow network (network link conditioner, 3G profile);
- one session interrupted mid-task by switching to airplane mode.

## 3. Consent and privacy

- Written consent before starting, covering what is recorded (screen and tap timings), how long it is kept (30 days, then
  deleted) and who sees it (QK and the facilitator).
- Recordings capture the screen only. No faces, and no real health data.
- Each participant uses a fresh test account. Accounts and recordings are deleted at the end.
- Participants can stop at any time with no reason.

## 4. Tasks

Read each task aloud and give no hints. Before any hint, ask "What would you do next?". A hint counts as a failure for that task.

| # | Task | Success | Target |
|---|---|---|---|
| 1 | Sign up and reach the first useful screen | reaches Home with a plan | time recorded; compare the two paths |
| 2 | "What should you do today?" (on Home) | points to the primary action | **9 of 10 within 5 s, unaided** |
| 3 | Find today's workout | opens it | 9 of 10 within 15 s |
| 4 | Log a meal | meal saved | 8 of 10 within 60 s |
| 5 | "How many calories do you have left?" | says the right number | 8 of 10 |
| 6 | Change today's workout (shorter or swap) | change saved | 8 of 10 |
| 7 | Find your coach | opens the coach / Talk entry | 8 of 10 within 15 s |
| 8 | "Are you making progress?" | explains one progress indicator correctly | 8 of 10 |

## 5. What to record per task

- Time to first meaningful action (seconds) and time to complete.
- Taps, backtracks (back presses, wrong screens) and corrections.
- Confusion moments: hesitation over 5 s, or saying "where…", "what…".
- Abandonment.
- After the session: a single ease question per task (1–7), the System Usability Scale, and one open question ("What
  confused you most?").

Report each result as "x of n" with its denominator, plus the median and 90th-percentile times. Do not average across groups
without showing each group.

## 6. Decision rules (written before the round)

- The short path becomes the default only if it is at least as successful on tasks 2–5 and faster on task 1. Its safety
  questions must still be answered before anything that needs them (supplement doses, rehab, Performance Lab for minors).
- Any task under its target gets a named fix and is retested with 5 new people.
- Any privacy or safety confusion is a blocker, whatever the success rate.

## 7. Later analytics for a controlled pilot (privacy-respecting; not switched on)

The app already keeps local-only usage counts, which are shared only when the person turns on `prefs.shareUsage` (`js/usage.js`). Ownership rules from the follow-up brief already apply (`accountChanged`). For a pilot:
- Use only the existing milestone names: `first_start`, `signup`, `quick_start`, `onboarding_done`, `plan_accepted`,
  `first_action`, `goal_complete`, `exit`, plus the existing kinds. No free text, no health values, no photos.
- Send nothing unless the person has opted in to the pilot, separately from other consent, and with their account.
- Record day counts, not timestamps finer than a day. Delete after the pilot (90 days).
- Turning it on needs QK's authorisation, a pilot privacy notice and a decision on where the data is stored.

## 8. Not covered

VoiceOver/TalkBack runs, Apple Watch and Health Connect checks, GPS runs and camera form checks are on the device
checklist in the founder report. They are not part of this round.
