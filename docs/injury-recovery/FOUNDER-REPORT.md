# Injury & Recovery: what was built, what is off, what needs you

Written 26 December 2026. Everything here was tested with made-up people. No clinician has reviewed the new rules, and no part of it has been used with a real client.

## What a client meets now

1. **One daily card.** Body part and side, the phase, their goal, how long today's session is, and one main button. If anything is on hold, the button becomes the next safe step and Start is not there.
2. **Check-in with nothing filled in.** Numbers are chosen, never assumed. Save does nothing until both are answered.
3. **"Something changed?" and "Why this plan?"** sit beside the button. Detail stays closed until opened.
4. **Movement check.** A poor recording is a retake. It is never saved as pain or a low reading. There is a no-camera route.
5. **Optional scan or report.** Three buttons and Skip. A limit such as "no running" then holds matching exercises everywhere, with no invented end date.
6. **Private reports.** A weekly summary, a technical view on request, and a chapter in the monthly report.

## Safety faults that were fixed

| Before | Now |
|---|---|
| A plan could be finished with blank answers, or while paused in the first phase | Refused. A genuine finish still works |
| Pain down both legs was "see someone within two weeks" | Emergency advice at the tap |
| An 89° to 90° retest brought back a loaded squat | The list stays the same |
| An exercise taken out of the plan could still be opened from a list or search | Every start is checked again |
| With no age on file the app assumed 17 | It asks for the age group |
| "I understand, continue" after a warning sign | Gone for every sign |
| The take-home summary could say "keep training" while rehab was paused | It asks the safety decision each time it is made, shown or downloaded |

## Switched off, waiting for a clinician or a provider

| Switch in `js/launch-flags.js` | What it would turn on |
|---|---|
| `irPermit` | Filtering exercises by restrictions across injuries |
| `irEpisodes` | More than one open injury with one combined plan |
| `irRoutes` | Any of the 200 proposed routes. None has a signed record |
| `irSportLoadRules` | Acting on reported sport load |
| `irService` | Case states and a named reviewer. No provider is connected |
| `irLaterEntryPreview` | Starting in a later phase from a camera result |
| `irReportText` | Reading the text of an uploaded report |
| `scanRules` | Automatic scan rules. These were on without a signature |
| `rehabLimitsToCoach` | Sending a member's limits to their coach |
| `irAckContinue`, `irMinorApprovedPaths` | The old continue button; an approved list for ages 13 to 17 (empty) |

## The 200 routes

All 200 are listed and searchable for guidance only. 41 always lead to safety advice and 159 to "get assessed first". None starts a programme. None of the 80 readings has been checked by a clinician.

## Six acceptance cases still open

| Case | What is missing |
|---|---|
| QA-024 | A function score from before this injury still counts towards a phase |
| QA-025 | A high after-session pain answer does not block the pain check |
| QA-040 | "Three or more joints swollen" alone does not ask for an assessment |
| QA-029 | Equal but weak sides can finish an ankle plan. Needs a clinician's strength values |
| QA-016 | Nordic curls are listed while the graft type is not recorded. Needs a physio's review |
| QA-021 | An old "no weight" instruction in the scan rules is released by age. Those rules are off |

They are printed by `tests/ir-qa-pending.test.mjs` and are not hidden.

## Questions for you

1. A member with a "see a doctor" sign cannot start a plan alone. Should some signs allow a start in clinician mode?
2. Who may lift a limit from a report: clinician mode on the phone, or only a connected clinic? Today nothing can.
3. "I'm not sure" pauses every exercise for that injury. Is that what you want?
4. Old reports now hold with no end date. Is that right for people past their stated weeks?
5. Should a later-phase exercise stay blocked for someone who also does it in normal gym training?
6. Should the coach see that an exercise is on hold?
7. Should "Injury & Recovery" replace "Rehab" everywhere now, or at the app rename?
8. Who will read the new Urdu lines?

## Not verified

- A real phone camera, VoiceOver or TalkBack.
- Reminders and links that open an exercise: covered only because they use the same screen.
- Anything a clinician must judge. Every new threshold is marked as judgement.

## Going back

Set `irDailyCard: false` for the old rehab screen, or `rehabReports: false` to hide the reports. No saved data needs undoing.

## Pictures

In `docs/injury-recovery/shots/`: ordinary day, check-in, paused, urgent, resting, movement check, optional upload, safety hold, weekly summary, technical view, monthly chapter, and Urdu. They were taken on each part's branch before the parts were joined.

Detail: `safety.md`, `reports.md`, `camera.md`, `care.md`.
