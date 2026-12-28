# Injury & Recovery reports ("reports" helper)

Branch `claude/ir-reports`. Written 25 Dec 2026. Brief sections 02, 04 C, the reporting part of 04 D and the report parts of 08.

Everything here is engineering on fictional data. No real member record was used. Nothing was pushed, deployed or sent. No clinician has reviewed the wording. No real phone was used.

## What a member gets now

- A private **weekly rehab report**. Three plain answers come first: what changed in my everyday activity, what still needs attention, my next step and when. "View technical details" is one tap and opens eight labelled sections.
- A full **"Injury & Recovery" chapter** under the existing monthly report. It is labelled "Month to date" until the month closes.
- A **private copy** with a preview, a period choice, section tick-boxes and a permission tick-box. The app sends it to no one.
- One optional Monday reminder: "Your weekly report is ready." It is off until the member ticks it.
- The daily screens are unchanged apart from one quiet link.

## Trace of the code before this work

| Place | What it did | Problem |
|---|---|---|
| `js/rehab.js` `reportData` / `reportText` | The "Share with your physio" record: first and latest values over the whole programme, `painDays: days.slice(-7)` (the last seven logged days), a lifetime flare count. | Not a weekly window. Kept as it is: it is a different, member-started share. Not used for the new reports. |
| `js/rehab.js` `checkinDays` | Collapses a day's check-ins to the worst one and reads `d.after ?? 0`. | A missing "after" answer becomes 0. Not used by the new reports. |
| `js/report.js` `weeklyReport` (rehab line) | Read `S.rehab.active.checkins` only, counted every check-in as a session, used `7 * DAY`. | Ended programmes missing, check-ins counted as sessions, not a local calendar week. |
| `js/report.js` `saveWeek` | Saves a week only if there was training, a class, a calm session, a readiness answer or food. | A rehab-only account never got a saved week. |
| `js/report.js` `snapshot` | The compact weekly record. `js/sync.js` sends the latest one to the coach as `week_report`. | So nothing private may go in `S.reports`. |
| `js/app.js` `showWeekMoment` | Shows the Monday card only when `S.reports` holds last week. | A rehab-only account never saw it. |
| `js/app.js` `scheduleWeekNote` | One Monday 09:00 notice, id 7210, only with a training plan and reminders on. | A rehab-only account got none. |
| `js/app.js` `reportHtml` / `openReport` | The manual physio share sheet: print, CSV, JSON. | Left alone. |
| `js/report-ui.js` `renderReport` | Drew a "Rehab" card: "N sessions checked in. Pain averaged X". | Same counting faults as above. |
| `js/brain-report.js` `rehabLab` | Monthly card: open programme only, check-ins as "Rehab sessions", pain as `Math.max(during ?? 0, after ?? 0)`, cut to five metrics. | Missing pain became 0. No chapter. |
| `js/brain-report.js` `buildReport` | Builds the current month. `saveReport` keeps `title`, `lines`, `features`. | No closed month against preview. Good: the saved copy has a fixed shape. |
| `js/brain-report.js` `isReportDay`, `reportReminders` | Monthly card and a 6 p.m. notice on the last day of the month. | Unchanged. |
| `js/brain-today.js` `coachReport`, `brainForSync` | Coach copy of the monthly report: feature allowlist, line denylist. | Rehab is not in the allowlist. Unchanged. |
| `js/sync.js` `coachWeek` | Dropped `stress` and `calm`, passed everything else. | A denylist: any new field would have leaked. |
| `js/winstory.js` `monthWindow`, `js/weekreview.js`, `js/evidence.js` `rehabOn`, `js/twin/bridge.js` | Read for the session rule and month windows. | No change needed. `rehabOn`'s session rule is the one the read model follows. |

The store has no event ids, no revisions and no history of the schedule, the time zone or phase decisions. The read model builds stable ids from each record's own time and accepts real ids and revisions when a record carries them.

## What changed (files)

New:

- `js/rehab-period.js`. The one read model. `closedWindow` and `periodSummary` are the kit's functions, kept as shipped. Added: `eventsFromState`, `listEpisodesOverlapping`, `collectPeriodEvidence`, `buildRehabPeriod`, `attachPrivateRehabChapter`, `savePeriodRevision`, `reportTick`, `periodFigures`, `weeklyReminder`, `claimReminder`.
- `js/rehab-period-view.js`. The words: `reportView`, `renderRehabDetails`, `weeklyHtml`, `chapterHtml`, `exportText`.
- `js/rehab-period-ui.js`. The sheet, the links, print, the private copy, the reminder choice.
- `tests/rehab-period.test.mjs`, `tests/rehab-reports-ui.cjs`.

Small edits:

- `js/app.js`: one import, one mount call, one line in the open timer, the rehab branch in `scheduleWeekNote`, one link in the rehab dashboard, one link after the past-programme list, one host function for the monthly chapter.
- `js/report.js`: the rehab line now calls `periodFigures`.
- `js/report-ui.js`: the rehab card is drawn by the new UI file.
- `js/brain-report.js`: `rehabLab` now calls `periodFigures`; the card shows "Rehab sessions", "Rehab check-ins" and "Highest pain during exercise".
- `js/brain-today-ui.js`: `openReport` appends the chapter.
- `js/sync.js`: `coachWeek` is a positive allowlist; `coachLimits` added behind an off switch.
- `js/launch-flags.js`: two switches.
- `js/owner.js`: `rehabReports` added to the personal-data list, so sign-out and account switch clear it.
- `sw.js`: three files added to the list. The cache name is unchanged.
- `css/styles.css`: one appended block (`.rr…`).
- `js/ur-cards-dict.js`: one "reports" block of 251 entries, nine `INTERNAL` lines, five card roots added to `ROOTS`.
- `tests/lib/js-strings.mjs`: two modules added to `UR_MODULES`.
- `package.json`: the two tests appended.

## Before and after

| Finding | Before | After |
|---|---|---|
| Week boundary | `7 * 24 h` from the phone's Monday. | Previous local Monday to Sunday in a named time zone, on calendar dates. The zone is pinned at the first report. |
| Month | Current month only. | Completed calendar month, counted from the dated records. A month still running is a preview labelled "Month to date". A week that crosses a month end is split at local midnight. |
| Sessions | Every check-in was a session. | A session is a day with a pain-during-exercise answer or logged rehab sets (the app's existing rule). Check-ins are counted apart. |
| Planned sessions | Not shown in reports. | Shown as "X of Y" only when the weekly number is set. Days before the start, after the end or under a pause are not planned. Extra sessions and sessions on held days are listed apart. |
| Missing pain | Counted as 0 in the monthly card. | Stays missing. "Not recorded". A true 0 is kept. |
| Ended programmes | Left out. | Included, with their end date. |
| Rehab-only account | No weekly report. | Gets the weekly rehab report. |
| Late or corrected entry | Not handled. | The same report gets a dated revision and says so. No second report, no second reminder. |
| Coach copy | Denylist. | Allowlist of 14 named fields. |
| Report actions | n/a | Reports only read. The one button back to training calls `rehabStopGuard`, which asks `DEC.mayDo('start-rehab')`. |

Display rules marked `[J]` (judgement, no source decides them) are in the header of `js/rehab-period.js`: how planned days are derived, that held days are not planned, how far back a missed open catches up (8 weeks, 3 months), how many records are kept (60 weeks, 24 months). No clinical threshold was added. "Larger than this measurement's usual error" uses the existing `realChange` bands in `js/assess.js`.

## Tests

New tests, run on this Mac (macOS, Node, Playwright Chromium). All data is synthetic.

| Test | Asia/Dubai | Asia/Karachi |
|---|---|---|
| `tests/rehab-period.test.mjs` (unit) | 111 of 111 pass | 111 of 111 pass |
| `tests/rehab-reports-ui.cjs` (browser, 390 px) | 35 of 35 pass | 35 of 35 pass |

The unit test ports the kit's `progress/period.test.mjs` with its assertions kept. It then covers the 04 C list: the 28 Dec 2026 to 3 Jan 2027 example (weekly 2, December 1, January 1, one weekly record on 4 Jan), Karachi, Dubai, New York across both clock changes, a rehab-only account, true zero against absent pain, partial weeks, holds, an episode ending midweek, two injuries, missed opens, a delayed entry, duplicate events in either order, an edited instruction, a week across two months, closed month against preview, restored history, Urdu keys, no reminder without opt-in, no repeated reminder, coach and cross-account privacy, export, the two switches, and the read-only rule.

One fault was found by the browser test, not the unit test: the app writes two notes in the same millisecond when a programme starts, and the first build treated them as one conflicting record. That is fixed and has its own unit check.

Existing tests run after the change, in Asia/Dubai:

- A sweep of the 167 unit tests that read a file I changed. First run: 9 failed. Three were mine and are fixed in code, not in the tests: `consent-account` (the rehab reminder now also follows a chosen pause), `owner-inventory` (`rehabReports` is now listed as personal data in `js/owner.js`, so sign-out and account switch clear it), `report-wider` (the weekly review keeps `pain` and `before` as means, as that test expects). After the fixes those three pass in both zones.
- Six of the nine fail the same way on the untouched base commit `a5c873cb`: `journey-01-guest-once` (1 GAP), `journey-04-six-facts-one-choice` (2 GAP), `master12-a-labs` (10 GAP), `master12-f-food` (1 GAP), `master12-h-distribution` (2 GAP), `domaintrain-mind` (a speed limit, 19 s against 10 s on a loaded Mac). They report known gaps in other areas. I did not touch them.
- Guards, all pass: `lg-privacy` 59, `privacy-payloads` 52, `secrets-scan` 9, `ur-coverage` 57, `sw`, `sw-update` 33, `launch-flags` 28, `owner-guard` 58, `coach-privacy` 9, `sync`, `daybrain` 135, `daybrain-report` 46, `rehab-adherence` 27, `rehab-reminders`, `rehab-stop` 33, `tw-rehab` 77, `codex-p6-privacy-notify` 44, `push`, `privacy-export` 15, `week-moment`, `report`.
- `syntax`: all 736 files parse.
- Existing browser tests, one at a time: `rehab-now-ui` 36 pass, `daybrain-ui` 25 pass, `ux-fold-ui` 21 pass, `home-first-screen` 21 pass. `home-first-screen` first failed on a page-load timeout while other test runs loaded the Mac; run alone it passed. No test or timeout was changed.

Not run: the full `npm test`, the other browser files, Firefox and WebKit. The kit's 152 tests and `review-checks.mjs` were not re-run; they do not read these files.

## Screenshots

In `docs/injury-recovery/shots/`. Every one carries a "FICTIONAL TEST DATA" strip. The saved copies come from the Asia/Karachi run.

| File | Shows |
|---|---|
| `reports-01-weekly-summary.png` | Weekly report, three answers |
| `reports-02-weekly-technical.png` | Technical details open |
| `reports-03-private-copy.png` | Private copy: preview, sections, permission |
| `reports-04-weekly-review-card.png` | The card in "Your week in review" |
| `reports-05-monthly-chapter.png` | Monthly chapter, "Month to date", week by week |
| `reports-06-monthly-chapter-technical.png` | Monthly chapter, technical details |
| `reports-07-example2-weekly-summary.png` | Second example: pain missing, no retest |
| `reports-08-example2-weekly-technical.png` | Second example, technical details |
| `reports-09-example2-monthly-chapter.png` | Second example, monthly chapter |
| `reports-10-safety-hold.png` | Report while the programme is on hold |
| `reports-11-large-text.png` | Text at 200% |
| `reports-12-urdu-weekly.png`, `reports-13-urdu-technical.png` | Urdu |

## Existing tests changed

- `tests/lib/js-strings.mjs` (25 Dec 2026): `UR_MODULES` gained `rehab-period-view` and `rehab-period-ui`, with a dated comment. This makes `tests/ur-coverage.test.mjs` stricter: every sentence in the two new files must have Urdu. No assertion was removed or relaxed.
- No other existing test was edited.

## Switches

| Switch (`js/launch-flags.js`) | Default | Why |
|---|---|---|
| `rehabReports` | on | Read-only views of the member's own records. Off: no link, no chapter, no report made. The corrected counts in the weekly review and monthly card stay. |
| `rehabLimitsToCoach` | **off** | It would send a new kind of data outward (a fixed code such as `exercise-on-hold`). It needs QK's decision. With it off nothing about rehab is added to the coach's record. |

Rollback: set `rehabReports` to `false`. To remove the stored index, delete `S.rehabReports`; no other data depends on it.

## Privacy checks

- The weekly and monthly records live in `S.rehabReports`, which no sync code reads (tested by source scan).
- The chapter is attached under `report.private.rehab`. `saveReport` copies only `title`, `lines` and `features`, so the saved copy, the coach copy, the brain sync and the share card carry none of it (tested).
- `coachWeek` passes only named fields (tested with extra fields injected).
- Reports are filtered by account id (`S.ownerUid`). A second account on the same phone lists none of the first account's reports (tested).
- The reminder text is fixed and generic. It links to the rehab tab and carries no figure.
- The export file name is `recovery-report-week-YYYY-MM-DD.txt`. It names no person, condition or body part.

## Not verified

- No real iPhone or Android phone. The notification branch was checked by reading the code and by a source test; no notification was scheduled on a device.
- No clinician has read the report wording. No clinical validation is claimed.
- Urdu is machine-drafted and needs a native reviewer. Month names, activity names typed by the member, programme names and log lines stay in English inside Urdu sentences.
- The print layout was not checked on paper. Print uses the app's existing `#reportPrint` path with every section open.
- Screen-reader behaviour was not tested with VoiceOver or TalkBack. The fold is a native `<details>`; rows are plain text.
- Brief sections 05 and 06 were skimmed for report lines, not read line by line.
- In Urdu the sheet's shared "Back" button and the body-area word ("knee") stay in English. The Back button belongs to the shared sheet, not to this work.

## Known limits

- The store keeps one instruction per programme with no history. If it is edited after a week closes, that week's report shows the current instruction and is marked as revised. It cannot show the earlier wording.
- Planned sessions use the plan "as now set". The store keeps no history of the weekly number.
- Exercise swaps and skipped exercises are not recorded by the app, and the report says so.
- "Imported device" and "Verified order" are labels with nothing behind them yet. The report says "None on file".
- The shared episode record from the "record" helper does not exist on this branch. `eventsFromState` is the one adapter to change when it does; ids and revisions on records are already honoured.
- The check-in pain slider starts at 2 (in `js/app.js`, the safety helper's area). An untouched slider is saved as a real answer. The reports cannot tell it from a chosen 2.
- The monthly card shows only on the report day or by `?report=1`, as before. The chapter can also be opened from the weekly report at any time.
- Two card roots are shared with the Urdu layer through `ROOTS` in `js/ur-cards-dict.js`. Another helper adding roots will touch the same line: a simple merge.

## Waiting for a clinician or provider

- A clinician should review the eight section labels, the three-question wording and the hold wording.
- A verified order needs a clinic system link. None exists.
- A device import needs a provider. None is connected.
- Decision D-013 (is the rehab area a medical device) is still open in `~/business/decisions.md`. These reports make no clinical claim and prescribe nothing.

## Questions for QK

1. Should a coach see the fixed code `exercise-on-hold` when the member has turned sharing on? It is built and off.
2. Should the monthly report be reachable every day, not only on the report day? Today the chapter is reachable daily through the weekly report.
3. Is Monday 09:00 right for the optional reminder, or should the member choose the time?
