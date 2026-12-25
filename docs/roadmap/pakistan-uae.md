# Pakistan and UAE fit (five-star roadmap, batch 4)

25 December 2026. There is no benchmark app. The test is whether a member in Karachi, Lahore, Islamabad, Peshawar,
Dubai or Abu Dhabi finds the app made for them. No score is given: a department is "built out" when every gap code can
close is closed and tested.

**Status: built out and merged into `claude/five-star` (25 Dec 2026, cache v334). Air quality and more Urdu need QK. Not pushed, not on a phone.**
14 of the 16 gaps are built and tested (section 3). The two that are not, air quality (5) and more Urdu (13), need an
outside data service and a native Urdu reader: they are under Needs QK. One new switch, `faithReminders`, ships off.
Still open before anyone relies on it: the full unit and browser suites were not run (364 of 733 unit files
and 8 of 237 browser tests were; section 3b).

## 1. What is already there (read from the code on 25 Dec)

| Area | What the code holds | Where |
|---|---|---|
| Language | Urdu for Nutrition and 18 other cards, spoken coaching cues, Muhammad in English, Urdu, Roman Urdu and Hindi. The "aap" rule holds: the familiar form exists only for men aged 13 to 30 | `js/food-ur.js`, `js/ur-cards.js`, `js/coach-ur.js`, `js/assist-i18n.js` |
| Local food | 2,254 places: Karachi 541, Lahore 535, Islamabad 331, Peshawar 277, Rawalpindi 151, Dubai 168, Abu Dhabi 16, Sharjah 12. Halal by default. Hand portions | `js/places-*.js`, `js/halal.js`, `js/hand-portions.js` |
| Faith (all opt-in) | Prayer times that work offline (14 methods, Hanafi Asr), Ramadan mode and plan, worship tracker | `js/prayer.js`, `js/ramadan-plan.js`, `js/ramadanworship.js` |
| Climate | Temperature and feels-like (off by default), heat-aware water and running advice | `js/weather.js`, `js/hydration.js`, `js/run-guard.js` |
| Measures | Waist to height, the same line for everyone (NICE NG246). South Asian waist lines (90 and 80 cm) in Metabolic Health | `js/whtr.js`, `js/lg-core.js` |
| Formats | cm or feet and inches, kg or lb, UK date format, Dubai and Karachi time zones | across the app |
| Offline | The whole app installs for offline use; prayer times and Help work with no signal | `sw.js` |

## 2. Checked and found sound

- No stray "tum" or "tu" form in Urdu script or Roman Urdu outside the one allowed case.
- No helplines were added (QK's decision of 23 Dec stands).

## 3. Built (25 Dec 2026, two rounds, branch `claude/5s-pkuae`, not merged)

Numbers in brackets are the gap numbers of section 4. Every number a member can meet is listed in section 3a with
its source or label.

| # | What a member now gets | Where | Switch |
|---|---|---|---|
| 1 | Prayer settings start in her own country and city (round 1) | `js/prayer.js` `defaultFor` | none (prayer times stay off until she turns them on) |
| 2 | All 58 Pakistan cities and all 13 UAE cities of the app are in the prayer city list (47 and 6 added) | `js/prayer.js` `CITIES` | none |
| 3 | The run-plan heat note gives 998 for the UAE and 1122 for Pakistan (round 1) | `js/running.js` `HEAT_NOTE` | none |
| 4 | The three heat numbers carry a label in the code and here | `js/brain-signals.js`, `js/running.js` | none (no wording changed) |
| 6 | The day is the phone's own day, not the UTC day: posture fix and streak, gene-note date, run days and months, the training-load chart, the Mind step for "three good things", the body-scan reminder, rehab report dates, the blood-result date, four date pickers (rehab start, clinician mode, scan date, scan details), the days sent to the coach, backup file names | new `js/local-day.js`, used by 16 files | none (bug fix) |
| 7 | Training reminders keep clear of prayer times, Friday prayer and iftar, for a member who switched prayer times on | `js/reminders.js` `faithWindows`, `faithShift` | **`faithReminders`, off** |
| 8 | Menu prices say AED for a UAE menu or member, Rs for Pakistan, and no money word anywhere else | `js/cities.js` `priceText`; `js/food.js`, `js/coach-menus.js` | none (bug fix) |
| 9 | Help recognises 57 Pakistan city names and all 13 UAE ones | `js/helpnow.js` | none |
| 10 | "Home, nothing" (or dumbbells, or bands) at sign-up is the Home set-up she starts on | `js/setups.js` `signupHomeKit` | none (bug fix; see the note below) |
| 11 | A member who chooses Urdu is told it has not yet been read by a native reader, beside both language switches | `js/ur-cards.js` `URDU_REVIEW`; `index.html` | none |
| 12 | In Pakistan the waist reference form starts on South Asian and says why; nothing counts until she saves | `js/lg-core.js` `waistRefStart`; `js/lg-ui.js` | none |
| 14 | On a Friday the midday prayer reads "Dhuhr (Jumu'ah)" on Home, in settings, in Muhammad's facts and in the calendar file | `js/prayer.js` `nameOn` | none (only seen with prayer times on) |
| 15 | The Jafari method is in the method list | `js/prayer.js` `METHODS.jafari` | none (never chosen by the app) |
| 16 | With the phone's data saver on, the background repair download waits a week instead of a day | `sw.js` `dataSaver` | none |
| tests | The test files the audit said were missing, and one for the day helper: a data check over all 2,254 places, `js/food-ur.js`, `js/bodycomp-ui.js` | `tests/local-day.test.mjs`, `tests/places-data.test.mjs`, `tests/food-ur.test.mjs`, `tests/bodycomp-ui.test.mjs` | |

Notes a reader should know:

- **Gap 10 changes what some existing members see.** A member who said "Home" at sign-up and has never tapped a
  set-up chip now opens on the Home chip with the kit she named, so exercises that need other equipment are swapped
  (the screen says how many). One tap on Gym puts it back, and that choice is then kept.
- **Gap 6, old entries.** Posture fixes ticked between midnight and 04:00 or 05:00 before this build were saved under
  the day before. They are not moved; a streak can show one day short across such an entry.
- **Gap 7 needs prayer times on.** Ramadan mode alone does not move a reminder: the app only knows the time of iftar
  from the prayer settings (her city and method). With prayer times off nothing changes.
- **Gap 16 does not hold back a new version.** A new build still downloads in full: an app that is part old and part
  new is a safety matter. Safari offers no data-saver reading, so iPhones see no change.
- **Gap 2 source.** Coordinates are the English Wikipedia article coordinates for each city, read through the
  Wikipedia API on 25 Dec 2026 (named in the code). All 53 were found; none was left out. Two naming choices: "Dibba"
  uses Dibba Al-Fujairah [J], and "Ruwais" uses the article Wikipedia files it under (Al Dhannah).
- **Not changed on purpose (still the UTC day):** coach and clinician CSV exports and their file names, the coach's
  14-day query window, and four export file names. They are listed with reasons in `tests/local-day.test.mjs`.

### 3a. Numbers and their labels

| Number | Where | Source or label |
|---|---|---|
| 32 °C "hot", 40 °C "extreme" (outdoor session wording) | `js/brain-signals.js` | **[J]**. Set beside the US National Weather Service heat-index bands ("Extreme caution" from 90 °F, about 32 °C; "Danger" from 103 °F, about 39 °C; weather.gov/ama/heatindex, read 25 Dec 2026). The app compares them with the forecast's feels-like figure, which is not the same index, so they stay a judgement. Needs a clinician |
| About 25 °C: run by effort, not pace | `js/running.js` `HEAT_NOTE` | **[J]** coaching rule of thumb |
| May to October as the UAE's hot months | `js/running.js` `HEAT_NOTE` | **[J]** |
| 998 (UAE ambulance), 1122 (Pakistan rescue) | `js/safety.js` `NUMBERS` | the app's own checked table (last checked 6 Dec 2026). No helpline was added |
| Prayer hold 20 min; Friday 30 min before Dhuhr to 60 after; iftar 30 min before Maghrib to 45 after | `js/reminders.js` `FAITH` | **[J]** all five: manners, not a ruling and not a finding |
| Jafari: Fajr 16°, Isha 14°, Maghrib at 4° below the horizon | `js/prayer.js` | PrayTimes.org, "Prayer Times Calculation", row "Leva Research Institute, Qum" and its note on Maghrib (read 25 Dec 2026) |
| City coordinates (47 Pakistan, 6 UAE) | `js/prayer.js` | English Wikipedia article coordinates, read 25 Dec 2026 |
| Waist 90 cm (men) and 80 cm (women), South Asian | `js/lg-core.js` `WAIST_REF` | IDF South Asian reference (unchanged). Starting the form on it for Pakistan is **[J]** |
| Data saver: 7 days between repair downloads (1 day without) | `sw.js` | **[J]** |
| No money word outside Pakistan and the UAE | `js/cities.js` | **[J]**: a wrong currency is worse than none |
| Karachi and Dubai as the starting city when her own is not listed | `js/prayer.js` | **[J]** (round 1) |

### 3b. Tested

All on this branch on 25 Dec 2026, on a Mac that other sessions were loading heavily at the time.

**New and extended tests (all pass, in both time zones):**

| File | What it checks | Asia/Dubai | Asia/Karachi |
|---|---|---|---|
| `tests/pkuae-fit.test.mjs` | every gap above, one section each | 115 of 115 | 115 of 115 |
| `tests/local-day.test.mjs` | the day helper and every screen moved to it, at 01:30 local | 41 of 41 | 41 of 41 |
| `tests/places-data.test.mjs` | all 2,254 places: names, dishes, country, no doubles | 13 of 13 | 13 of 13 |
| `tests/food-ur.test.mjs` | Nutrition's Urdu layer and the "aap" rule (a machine check, not a reading) | 13 of 13 | 13 of 13 |
| `tests/bodycomp-ui.test.mjs` | what the Body composition screen writes, empty and with readings | 13 of 13 | 13 of 13 |
| `tests/pkuae-ui.cjs` (browser) | the prayer line on a Friday, the Home set-up, the Urdu note, the waist form | 15 of 15 | not run |

**Existing unit tests.** 363 files were run under each zone: every file whose name touches dates, days, streaks,
weeks, prayer, Ramadan, reminders, running, food, menus, equipment, safety, storage or the offline file, plus every
file that reads a module changed here. The other 369 unit files were not run.

| | Asia/Dubai | Asia/Karachi |
|---|---|---|
| First pass, both zones at once | 345 pass, 16 fail (of 361: two new files were added after it began) | 350 pass, 13 fail (of 363) |
| **Final, after the fixes and re-runs below** | **356 pass, 7 fail (of 363)** | **356 pass, 7 fail (of 363)** |

The 7 that still fail in each zone are the same 7 files. None is a date or day failure, and none is in the
`test:unit` list in `package.json` (they are audit files kept outside the suite):


- **Fail the same way on the commit this work started from (e524687c), so not caused here (7 files, both zones):**
  `journey-01-guest-once` (36 of 37), `journey-04-six-facts-one-choice` (89 of 91), `master12-a-labs` (67 of 77),
  `master12-d-distress` (21 of 27), `master12-f-food` (31 of 32), `master12-h-distribution` (14 of 16),
  `review-food-2` (52 of 53). The first six are audits that mark their own open gaps "GAP".
- **Failed on the first pass because of this work, fixed at the cause, pass now (3 files):** `atlas-retired` (an
  apostrophe in a comment inside the offline file list broke the list reader: the comment was reworded);
  `genes-isolation` (the gene module must import one file only: the day rule is written out inside it instead);
  `journey-16-return-leave` (it pins the exact reminder call in `js/app.js`, which gained one argument: the pinned
  line was updated with a dated comment, not loosened).
- **Speed checks that failed while the Mac was loaded, pass when run by themselves later (2 files):**
  `domaintrain-mind` ("under 10 s": 19.7 to 31.1 s under a load average of 40 to 50; 2.9 s in Dubai and 3.1 s in
  Karachi once it eased; 14 of 14) and `domaintrain-training` ("under 20 s": 31.4 to 73.8 s loaded; 9.1 s and 12.3 s
  after; 52 of 52). Neither test was edited.
- **Timed out at 10 minutes on the first pass, pass when run by themselves:** `syntax` (all files parse: 1,366 s in
  Dubai), `build-web` (1,952 s and 1,489 s), `foodvoice` (236 s and 175 s), `urdu-address` (407 s and 262 s).
  `syntax` also passes in Karachi (698 s).
- Files that passed on the first pass were not run a second time unless a later edit touched what they read
  (42 files were re-run in each zone).

**Existing browser tests (Asia/Dubai, one at a time):** `helpnow-ui`, `ur-cards-ui`, `food-urdu-rtl` (11 of 11),
`menus.e2e`, `train-personal`, `lg-four-ui` all pass. `signup-branches` fails 1 check of 21 ("fat loss: today's workout
ends with 20 min easy cardio") and then stops; it fails the same way on e524687c, so it is not caused here (the test
reads the workout list before the screen has drawn it). The other 229 or so browser tests were not run.


## 4. The audit's 16 gaps (as written on 25 Dec, before the build) and where each stands

Done: 1, 2, 3, 4, 6, 7 (behind a switch, off), 8, 9, 10, 11, 12, 14, 15, 16. Not built: 5 (air quality) and 13 (more
Urdu); both are in sections 4a and 5 with the reason. The list below is the audit as it was written.

1. **Prayer times and the forecast start in Dubai for everyone.** A Lahore member who turns prayer times on gets
   Dubai's city and method until they change it, and the forecast follows the same city. The member's own city is
   already known from Nutrition. Small.
2. **48 of the app's 58 Pakistan cities, and 6 UAE ones, are missing from the prayer city list.** Each needs its
   coordinates checked against a public source before it goes in. Small.
3. **The heat note on every run plan is written for the UAE** and gives 998, the UAE ambulance number, to members in
   Pakistan. It should follow the member's country. Small. **Safety: goes first on the next run.**
4. **Heat numbers with no source or [J] label**: 32 and 40 °C in `js/brain-signals.js:449`, 25 °C in
   `js/running.js:228`. Small.
5. **No air quality anywhere.** Lahore and Karachi smog days matter for outdoor training. A public feed exists; the
   thresholds need a source. Behind a switch, off. Medium.
6. **Between midnight and 5 am local time some screens use the wrong day**, because they count days in UTC:
   the genes date check, the posture streak, run days, date pickers on rehab and bloods. Small each.
7. **Training reminders ignore Ramadan and prayer times** (meal reminders already respect them). Small to medium.
8. **Menu prices always say "Rs"**, in the UAE too. Small.
9. **Help: Pakistan city names are not recognised** (the UAE has nine), so "Lahore" falls to "other". Small.
10. **"Home, nothing" at sign-up does not reach the equipment list**; the Home set-up still assumes dumbbells and
    bands. Small.
11. **Urdu that no native reader has checked is not marked for the member.** Add a "waiting for review" line. Small.
12. **The waist reference in Metabolic Health starts at "Not sure"**; pre-select South Asian for members in Pakistan.
    Small.
13. **Urdu covers 18 cards only.** Home scores, Training, Mind, Longevity and most of sign-up are English. Large; any
    new Urdu ships marked as not yet reviewed.
14. Friday Dhuhr is not labelled Jumu'ah. Small.
15. No Jafari prayer method. Small; the angles need a source.
16. The 19 MB background download ignores the phone's data-saver setting. Medium.

### Tests the audit said were missing

- `js/food-ur.js`: now `tests/food-ur.test.mjs` (a machine check, not a reading of the Urdu).
- The places files: now `tests/places-data.test.mjs`. The 1,957 Pakistan places still carry no country field; the test
  shows the country can always be worked out from the city, so the data was left as it is.
- `js/bodycomp-ui.js`: now `tests/bodycomp-ui.test.mjs` (what the screen writes, checked without a browser).

## 4a. Still missing

- **Air quality (gap 5).** Not built: it needs an outside data service, and its thresholds need a clinician.
- **More Urdu (gap 13).** Home scores, Training, Mind, Longevity and most of sign-up are still English. Not built:
  475 lines already wait for a native reader, and adding hundreds more unread lines would make that worse.
- **Ramadan without prayer times.** A member in Ramadan mode with prayer times off gets no change to reminder times.
- **Prayer cities outside Pakistan and the UAE.** 34 cities in the app's other lists (11 Gulf, 13 UK and Europe, 10
  North America) are not in the prayer list. "Use my location" covers them. Not in this department's scope.
- **A browser test for the price word** on a scanned menu and on the coach's menu list (unit tests only), and for
  the reminder change (unit tests only; it needs a phone to see a real notification).
- **Rehab, meal, habit and weekly-report reminders** are unchanged by `faithReminders`; only the training reminder
  and the in-app "time to train" alert keep clear of prayer times.
- **Nothing was tried on a phone.**

## 5. Needs QK

- **Switch on `faithReminders`?** Built, tested, off. It only ever affects a member who has prayer times on.
- **Air quality (gap 5):** choose a data service (it means sending the member's rough place to a third party, so the
  privacy policy must say so) and have a clinician set the thresholds. Then it can be built behind a switch.
- **A native Urdu reader**: 475 card lines plus Nutrition's and Muhammad's Urdu. The sign-off sheet
  (`docs/clinical-review/urdu-wording.md`) is empty. When a reader has signed, set `URDU_REVIEW` in `js/ur-cards.js`
  with their name and the date; the note to members then goes. More Urdu (gap 13) should wait for that reader.
- **A clinician** for the heat lines (32 and 40 °C, and 25 °C on run plans), which are judgements today.
- **The five reminder lengths** (20, 30, 60, 30, 45 minutes) are judgements. Say if a scholar or QK wants others.
- **Dibba:** the app's UAE list says "Dibba"; the prayer list uses Dibba Al-Fujairah. Say if Dibba Al-Hisn is meant.
- **Abu Dhabi (16 places) and Sharjah (12)** need restaurant research to match Dubai and the Pakistan cities.
- **A Pakistan food composition table** and fortification figures, as a file.
- **A decision on the slow first open** (about 55 seconds on a slow connection): bundle or split the files.
- **`docs/launch/flags.md` says `studioShell` is off; the code ships it on.** Not this department's line; noted so
  someone corrects the table.
