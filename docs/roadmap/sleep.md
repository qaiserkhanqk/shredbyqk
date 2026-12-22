# Sleep and wearables: audit and build-out

Branch `claude/5s-sleep`, based on `claude/five-star` at `6204b280`. Date: 22 Dec 2026.
Benchmarks: WHOOP and Oura. Their features below are from public descriptions and memory. Neither app was opened or re-checked for this report, so treat that column as a guide, not a specification.

This report says "built out", not a score.

## 1. What existed before this build

| Area | Where | State |
|---|---|---|
| Apple Health read (iPhone) | `js/health.js`, `js/health-ui.js`, `ios/App/App/HealthPlugin.swift`, entitlements and usage text in `Info.plist` | Real. Reads sleep (with stages), resting heart rate, HRV (SDNN), breathing rate at night, wrist temperature. Runs only in the installed iPhone app. |
| Health Connect read (Android) | same JS files | Code exists. Android is parked (iOS first), so it has not been run on a phone here. |
| WHOOP, Oura, Garmin | named in help text only | No direct connection. Their data arrives only if the member lets that app write to Apple Health or Health Connect. A direct connection needs a developer account and keys for each company. Left for later by QK's decision. Nothing is faked. |
| One sleep figure per night | `js/daily-inputs.js` | Real. A recorded night wins; a typed figure replaces it only as an explicit correction; the two are never added. |
| Typed "Hours slept" | full morning check-in in `js/app.js` | Real, but only for this morning, and only inside the full check-in. |
| Own-normal comparisons that can move Today | `js/health.js` `healthSignals` | Real. 14-night baseline, one source per signal, missing nights stay missing. Not changed. |
| Camera HRV and heart rate | `js/vitals.js` | Real. One-minute fingertip reading. |
| Home "Sleep" tile | `js/homecard.js` | Real. 7-day average and where it came from. |
| Sleep line beside weekly Recovery | `js/scores.js` | Real. Separate line. Not changed. |
| What the coach receives | `js/sync.js` | Average sleep only (7 and 28 days). Not changed. No new field. |
| Cycle sleep, Longevity regularity, Mind "recent changes" | `js/cycle/`, `js/lg-*.js`, `js/mind*.js` | Exist. Owned by other departments. Not touched. |
| A Sleep screen | nowhere | Did not exist. |
| Night-by-night history | nowhere | Did not exist. |
| Bed and wake times for typed nights | nowhere | Did not exist. |
| Adding a missed night afterwards | nowhere | Did not exist. |
| Seeing device and typed figures side by side | nowhere | Did not exist. A disagreement was settled silently in favour of the device. |
| Resting heart rate or HRV history | nowhere | Only the latest reading was shown, in settings. |
| File import (CSV) | nowhere | Did not exist. |

## 2. Feature by feature against the benchmarks

| Feature | WHOOP / Oura (public description) | Shred before | Shred now |
|---|---|---|---|
| Automatic sleep recording | Own strap or ring | Through Apple Health only | Same |
| Sleep stages | Shown per night | Read from Apple Health, used only to total the hours | Same. Not shown. |
| Night-by-night history | Yes | No | 14 nights, with gaps left empty |
| Manual entry and edit | Edit bed and wake times | This morning only, hours only | Any of the last 14 nights; bed, wake and hours |
| Consistency of bed and wake time | WHOOP "sleep consistency"; Oura "regularity" | No (Longevity has its own) | Spread of bed and wake time over the week, in minutes, with a plain label |
| Sleep need and debt | WHOOP "sleep need" and "sleep debt" from strain | No | Hours against the member's own usual night. No "need" is calculated. |
| Weekly summary | Weekly reports | One average | Six plain sentences: nights recorded, average, against usual, regularity, missing nights, sources |
| Resting heart rate and HRV trends | Yes, nightly, own sensor | Latest value only | 28 days, one source per line, gaps left empty |
| Readiness or recovery score from HRV | Central to both | Not done, by decision | Not done. Recovery stays full check-ins only. |
| Naps | Detected | Read; never added to the night | Shown beside the night; still never added |
| Disagreement between sources | Not applicable (one device) | Settled silently | Both shown; the member chooses |
| Direct WHOOP / Oura / Garmin link | n/a | No | No. Needs accounts and keys. |
| Import an exported file | n/a | No | No. See section 5. |
| Breathing rate, temperature trends | Yes | Used for Today's illness check | Same. No trend view. |
| Snoring, breathing-disturbance, blood-oxygen alerts | Oura and WHOOP offer some | No | No. This is screening. Out of scope by rule. |
| Bedtime guidance, smart alarm | Yes | No | No |

## 3. What was built

A new **Sleep** screen, opened from a link under the morning question on Home.

1. **Add or change a night.** Pick the night, type bed time and wake time, press Save. The hours fill in from the two times. Hours can be lowered for time awake in bed. Hours alone also work. The times of the last night typed are filled in for the next one.
2. **Back-fill.** Any of the last 14 nights can be added or changed. Older nights are refused.
3. **14-night list and chart.** One row and one bar per night. A night with no record is an empty dashed slot and says "No record". Nothing is filled in for it.
4. **Device against typed.** When the watch and the member differ by 30 minutes or more, both figures are shown with "Use mine" or "Use the device's". The two are never added. A morning check-in is never edited; the choice is stored beside it.
5. **Correcting a device night.** "Correct" starts from the device's own times and hours. Saving a figure 15 minutes or more away marks it as the member's correction, the same rule the morning card already used.
6. **The week in plain words.** Nights recorded out of 7; average, shortest, longest (needs 4 nights); hours more or less than the member's own usual; bed and wake time with their spread; which nights are missing; where the hours came from. No score.
7. **Your usual night.** The middle night of the 28 days before this week. Needs 10 nights. Until then the screen says how many it has.
8. **Regularity.** Spread of bed time and wake time in minutes, worked out correctly across midnight. Labels: Very steady, Steady, Uneven, Very uneven.
9. **Adult reference line.** Shown only when the usual night is under 7 hours and the member is not under 18.
10. **A line for short sleep that has gone on.** After four weeks running under 6 hours it says it is worth talking to a doctor. It names no condition.
11. **Heart readings.** Resting heart rate and HRV by day for 28 days. Latest value, last 7 days against the 3 weeks before, days with no reading counted and left empty. One source per line. A second device's readings are named and left out. Camera HRV is its own line.
12. **Empty states** for no nights and for no heart readings, each saying what to do next.
13. **"Where these numbers come from"** on the screen: the rules, the two studies, and what stays on the phone.

### Behaviour change outside the new screen

A night typed on the Sleep screen now counts wherever the app reads sleep hours through the shared resolver (`js/daily-inputs.js`). The readers are: the Home Sleep tile, the sleep line beside Recovery, the daily brain and its report, Longevity's sleep figures, the mood screen, the Studio home, the twin, the member report, and the average the coach receives. That is the point of typing it. None of those files was edited; they read the same function as before. Longevity belongs to another session, so its owner should know its sleep inputs can now include these nights. The Recovery number itself does not move (tested). The coach still receives the same four numbers as before; no new field is uploaded.

### Thresholds

| Rule | Value | Source |
|---|---|---|
| Adults: hours a night | 7 or more | Watson and others 2015, AASM and Sleep Research Society consensus, Sleep 38:843, doi:10.5665/sleep.4716. Checked on PubMed. |
| Bed-time spread groups | 30, 60, 90 minutes | Huang, Mariani, Redline 2020, J Am Coll Cardiol 75:991, doi:10.1016/j.jacc.2019.12.054. Checked on PubMed. Supported by Huang and Redline 2019, Diabetes Care 42:1422, doi:10.2337/dc19-0596. |
| The four labels for those groups | wording | [J] |
| Short sleep line | under 6 hours | The app's existing figure (`PARAMS.shortSleepH`). Not new. |
| Correction step | 15 minutes | The morning card's existing rule. Not new. |
| Disagreement shown | 30 minutes | [J] |
| Nights for a weekly average | 4 of 7 | [J] |
| "Your usual" | middle of 28 days before this week, 10 nights minimum | [J] |
| "About your usual" | within 20 minutes a night | [J] |
| Back-fill limit | 14 nights | [J] |
| Weeks of short sleep before the doctor line | 4 | [J] |
| Heart readings | 28 days shown; 3 readings for an average | [J] |

[J] means the builder's judgement. Each needs QK to confirm or change. The same labels are in `js/sleep-core.js`.

One limit on the regularity citation: the study measured sleep with a wrist device over 7 days. Typed bed times are rougher. The app uses the study's cut-points for both and says on screen that the labels are its own.

### Files

| File | New or changed | What |
|---|---|---|
| `js/sleep-core.js` | new | All the logic. No screen code. |
| `js/sleep-ui.js` | new | The screen. |
| `tests/sleep-core.test.mjs` | new | 75 checks. |
| `tests/sleep-ui.cjs` | new | Browser test. |
| `docs/roadmap/sleep.md` | new | This report. |
| `js/daily-inputs.js` | shared, hook | 12 lines: the resolver also reads nights typed on the Sleep screen, under its existing rules. |
| `index.html` | shared, hook | The empty `#sleep` screen and one link in the morning card. |
| `js/app.js` | shared, hook | 3 lines: import, start, draw on open. Last line unchanged. |
| `js/store.js` | shared, hook | `sleepLog` added to the list of stores created on first use, so damaged saved data cannot stop the app at start. |
| `js/owner.js` | shared, hook | `sleepLog` listed as personal data, so it is wiped and exported with the rest. |
| `sw.js` | shared, hook | Two files added to the offline list. Cache number not changed. |
| `css/styles.css` | shared | One block appended at the end. |
| `package.json` | shared | Two tests added to `test:unit` and `test:e2e`. |

No existing test was changed.

## 4. Tested

Unit command: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/<file>`

| Test | Result |
|---|---|
| `tests/sleep-core.test.mjs` | all 75 pass |
| `tests/daily-inputs.test.mjs` | all 24 pass |
| `tests/owner-inventory.test.mjs` | all 11 pass |
| `tests/owner.test.mjs` | all 14 pass |
| `tests/sw.test.mjs` | all pass |
| `tests/sw-update.test.mjs` | 33 passed, 0 failed |
| `tests/syntax.test.mjs` | all 600 files parse |
| `tests/healthhub.test.mjs` | all 52 pass |
| `tests/nav-route.test.mjs` | all 27 pass |
| Whole `test:unit` chain (`node tools/run-tests.mjs test:unit`) | First run: 546 commands passed, 2 failed. (1) `tests/store-recover.test.mjs` failed because `sleepLog` was not in the list of stores created on first use. That was this build's fault. Fixed in `js/store.js`; the test now reports 30 passed, 0 failed. (2) `tests/domaintrain-perf.test.mjs` failed on a timing limit ("monthly report" and "food search: one letter" over 100 ms at ×4). Run again by itself, side by side with a copy of the base commit, it passed 3 times in 4 on this branch and 4 in 4 on the base, with the same timings on both (12 to 27 ms); the machine was under heavy load from other test runs. Treated as timing noise, not fixed, not hidden. The whole chain was not run a second time after the `js/store.js` fix. |
| `tests/sleep-ui.cjs` (browser, `run-browser.sh`) | 38 checks, `sleep-ui: all pass`, no page errors (waited 34 minutes for the shared lock) |

## 5. Still missing

- **Direct WHOOP, Oura and Garmin connections.** Each needs a developer account, keys and a server step. Left for later by decision.
- **Import of an exported file.** Oura's help page confirms an export exists but does not list its columns. No official column list was found for WHOOP's export. Building a reader on guessed headings would break quietly, so it was not built. It needs one real export file from each.
- **Sleep stages view.** The hours per stage are already read from Apple Health. They are not shown.
- **Breathing rate and wrist temperature history.** Read and used for Today, with no trend view.
- **Sleep "need" from training load.** WHOOP's best-known feature. It needs a model nobody has signed off.
- **Bedtime reminder or wind-down prompt.**
- **A link to the Sleep screen from the Home Sleep tile.** The tile still scrolls to the morning card, where the new link sits. Changing the tile meant editing Home files other helpers are in.
- **Sleep in the coach's view.** The coach still sees averages only. Night-by-night stays on the phone by the privacy rule.
- **Android.** Parked.

## 6. Not verified

- **No phone.** Nothing was installed. Apple Health data on the screen was tested with made-up records shaped like the real ones, not with a real watch.
- **Benchmarks.** WHOOP and Oura were not opened. Section 2 is from public descriptions and memory.
- **Typed bed times against the regularity study.** See the note under the thresholds table.
- **Dark and light appearance, screen reader, large text.** Not checked by eye. The browser test checks tap sizes, one filled button and no sideways scroll at 390 and 320 pixels only.
- **Urdu or other languages.** The screen is English only.
- **The full browser suite** (`test:e2e`) was not run; only the new browser test.

## 7. Needs QK

1. **Confirm or change the [J] numbers** in the thresholds table, mainly: 4 nights for a weekly average, 10 nights for "your usual", 30 minutes for a disagreement, 4 weeks before the doctor line.
2. **Confirm the four regularity labels** (Very steady, Steady, Uneven, Very uneven) or give better words.
3. **Confirm the behaviour change:** a night typed on the Sleep screen counts everywhere the app reads sleep hours (list in section 3), including Longevity and the coach's average.
4. **Export files.** If import matters, send one real export from Oura and one from WHOOP (your own account is fine). The reader can then be built against real headings.
5. **Direct connections.** When you want them: an Oura developer app, a WHOOP developer app and a Garmin Health API application. Garmin's is a business application and can take weeks.
6. **Physio or doctor wording check** on the one "worth talking to a doctor" line, since the app is being built to medical-device standard.
7. **Try it on your iPhone with your own watch data** once this branch is merged and installed. That is the first real check of device nights on this screen.
8. **Decide whether the Home Sleep tile should open the Sleep screen.**
