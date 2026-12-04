# Apple Health and Health Connect: overnight data from bands and rings

The app reads what a band, ring or watch writes to **Apple Health** (iPhone) or **Google Health Connect** (Android).
WHOOP, Oura, Fitbit, Garmin, Samsung, Apple Watch and others write there through their own apps, so the app never
talks to a band directly. Agreed with QK on 2026-12-04.

## What comes in, where it shows, what it may change

| Data | Where it shows | What it may change |
|---|---|---|
| Resting heart rate (daily, as the watch or ring calculates it) | Today, next to the person's own 28-day normal | May move Today to "go lighter" when it is at least 5 bpm **and** 2 SD above normal, with the reason in plain words |
| HRV: Apple's **SDNN**, Health Connect's **RMSSD**, never mixed | Today, 7-night average next to the person's normal | May move Today to "go lighter" when the 7-night mean of ln(HRV) is more than 0.5 SD below normal (smallest worthwhile change; Plews et al. 2012, Buchheit 2014) and 4+ of those nights are below normal |
| Sleep (hours asleep in that night's longest sleep) | Today and the morning card | Fills in hours slept if the person didn't type them, so the existing under-6-hours rule applies. A typed number wins |
| Breathing rate during sleep | Today | Shown only |
| Wrist skin temperature at night | Cycle page night table | Nothing. Only the existing research switches (off by default) may read it; it never changes period dates |
| Steps | As before (`js/activity.js`) | As before |

Rules (`js/health.js`):
- **14 nights or days** of data before anything changes ("learning your normal" until then).
- **Health data alone never makes a recovery day.** It can only move "train as planned" to "go lighter". Only the morning check-in can make it a recovery day.
- **One source at a time:** a person's normal comes from the source with the most entries (e.g. their Oura), never a mix.
- **A missing night stays missing.** Nothing is filled in.
- Every value is **vendor-derived**: the watch or ring worked it out.
- **"Longest sleep that night" is the app's own rule**, because neither store marks a main sleep. It is used only for hours slept and to decide which HRV and breathing readings belong to the night.

## Privacy
- Only nightly and daily summaries are stored, on the phone (`S.health`). Raw samples are discarded after summarising, and summaries older than 120 days are dropped.
- Nothing from Health is sent to the coach or any server: `js/sync.js` sends a fixed list of fields and `S.health` is not one of them (a test checks this). Daily step totals already went to a coach the person joins; that hasn't changed.
- Wrist temperature goes only into the cycle module's encrypted store, and only after the person turns on the wearable option there. Turning it off deletes it.

## App Store text (drafts; no old app name)

**`NSHealthShareUsageDescription`** (in `ios/App/App/Info.plist`):
> This app reads your steps, sleep, resting heart rate, heart rate variability, breathing rate, heart rate and active calories during workouts and, if you turn on cycle tracking, wrist temperature, to adjust your training and food and to estimate the calories of each workout. Sleep, heart, breathing and temperature data stay on your iPhone; daily step totals are shared only with a coach you choose to join.

**`NSHealthUpdateUsageDescription`** (added 2026-12-04, when finished workouts started being saved):
> This app saves each workout you finish to Apple Health as Strength Training, with its estimated calories, so it counts in your Activity rings. It writes nothing else.

What is written: one Strength Training workout per finished session, and an Active Energy sample for it only when no watch recorded the session (a watch already wrote its own, so it is never counted twice).

**App Privacy ("nutrition label") answers:**
- *Health & Fitness → Health*: collected? **No** for sleep, heart, HRV, breathing and temperature: they stay on the device, and Apple counts only data sent off the device as "collected".
- *Health & Fitness → Fitness* (steps): **Yes, linked to the user, for App Functionality**, only when the person joins a coach. Not used for tracking or advertising.
- Our lawyer should confirm these before submission.

**Privacy policy paragraph (draft for the lawyer):**
> **Apple Health and Health Connect.** If you allow it, the app reads your steps, sleep, resting heart rate, heart rate variability, breathing rate and, if you use cycle tracking, wrist temperature from Apple Health or Health Connect. We use them only to adjust your training, food targets and readiness, and to show them to you next to your own normal. The app keeps only one summary per night or day, on your phone. Sleep, heart, breathing and temperature data are never sent to us, your coach or anyone else, and are never used for advertising. Daily step totals are shared with a coach only if you join one. You can stop access at any time in the Health app (iPhone) or Health Connect (Android); deleting the app deletes the summaries.

**App Review note:** "HealthKit is read-only. We read sleep, resting heart rate, HRV, respiratory rate, sleeping wrist temperature and steps to adjust the user's training load. Health data stays on the device and is not used for advertising."

Google Play: the **Health apps declaration** in Play Console must list each Health Connect permission and why (same wording as above).

## Files
- `js/health.js`: checking, summaries, the person's normal, the readiness signals, settings status, and `HealthAdapter` (the contract in `js/cycle/wearables.js`).
- `js/health-ui.js`: settings card and Today lines. `js/load.js`: `recommendToday({ band })` and `withBandSleep`.
- `js/cycle/ui.js`: in the phone app, the wearable sync reads wrist temperature from Health instead of the demo device.
- `ios/App/App/HealthPlugin.swift` (copy in `native/ios/`), registered in `MainViewController.swift`, added to the Xcode project.
- `native/android/HealthPlugin.kt`, registered in `native/android/MainActivity.kt`; permissions in `native/android/AndroidManifest-health.xml`.
- Tests: `tests/health.test.mjs` (Node), `tests/health-ui.cjs` (Chromium, fake plugin), data from `tests/fixtures/fake-health.mjs` (synthetic).

## Android: what is left
There is no `android/` project yet. To finish:
1. `npx cap add android`, then copy `StepsPlugin.kt`, `HealthPlugin.kt`, `PulseCameraPlugin.kt` and `MainActivity.kt` from `native/android/`.
2. Add the permissions and activities from `native/android/AndroidManifest-health.xml`; add `androidx.health.connect:connect-client` **1.1.0 or newer** (needed for `SkinTemperatureRecord`) and enable Kotlin.
3. Compile. `HealthPlugin.kt` has never been compiled; field names in the Health Connect client (e.g. `SkinTemperatureRecord.deltas`, `baseline`) should be checked against the version used.
4. Fill in Google Play's health-data declaration.

## Only checkable on a real phone with a real band
1. **iPhone build:** `HealthPlugin.swift` compiles in Xcode and Apple's permission sheet lists the five types (plus wrist temperature from the cycle page).
2. **Real values match the Health app:** for 3 nights, compare resting HR, HRV, hours asleep and breathing rate in the app with Apple Health's own screens.
3. **Each band:** that Oura / WHOOP / Garmin / Fitbit actually write each type to Apple Health or Health Connect (which types, how often, and which source name appears). Expect gaps: e.g. not every band writes HRV or breathing rate to Apple Health.
4. **Sleep joining:** a night with a wake-up of over 60 minutes shows as two sleeps; check the "longest sleep" pick is sensible, and that a phone plus a watch both logging sleep are not added together.
5. **Time zones:** after a flight, nights are labelled correctly (Apple Health stores the time zone only sometimes).
6. **Refused types:** turn one type off in Settings → Health and check settings shows "No data" with the explanation.
7. **Wrist temperature:** Apple Watch Series 8+ / Ultra writes one value per night after about 5 nights of wear; check the cycle page's night table and that period dates don't move.
8. **Android:** everything above on a phone with Health Connect, including the deviation-only skin temperature (rejected, not shown as a value).
9. **Thresholds:** whether 5 bpm / 2 SD and 0.5 SD fire too often or too rarely for real people is unknown until real data exists.
