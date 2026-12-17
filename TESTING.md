# Testing and finding problems

Shred is tested at four levels. Each one catches a different kind of problem.

| Level | What it catches | Command | When it runs |
|---|---|---|---|
| **1. Unit tests** | Maths and logic errors: angles, rep counting, bar speed, jump height, knee angle, gait events, quality checks. Synthetic data with a **known true answer**, so the error is measured exactly. | `npm test` | Every push (GitHub Actions). A failure blocks deploy. |
| **2. Regression tests** | A bug that was fixed coming back. Replays recorded sessions in `tests/fixtures/` and checks the stored correct answer. | `npm test` (included) | Every push |
| **3. End-to-end tests** | Integration problems: buttons that do nothing, screens that don't open, camera start-up, crashes. Runs the real app in Chrome with a fake camera. | `npm run test:e2e` | Every push (separate job; doesn't block deploy) |
| **3a. Phone layout** | Sideways scrolling, controls under 24×24 px, input text under 16 px (iOS zoom), disabled pinch-zoom, on emulated iPhone SE, iPhone 13 and Pixel 7. | `node tests/mobile-layout.cjs` (part of `npm run test:e2e`) | With the end-to-end tests |
| **3b. Other browsers** | The same browser tests in Firefox or WebKit (Safari's engine) | `npm run test:e2e:firefox`, `npm run test:e2e:webkit` (install the browsers first) | By hand; not run in the development environment |
| **3c. Browser compatibility** | The oldest browser versions that can run the app, from MDN browser-compat-data | `npm run compat:audit -- --bcd …/data.json` → `docs/browser-compat.md` | After adding a new web feature |
| **3d. Real phones** | Safari's real behaviour: storage, date pickers, notifications, install | `docs/real-phone-testing.md` (by hand) | Before any release to users |
| **4. Validation study** | How accurate the app is on real people, compared with lab equipment. | `npm run validate results.csv` | Before making accuracy claims, then once a year |

## The workflow when a client reports a problem

Example: *"It missed my third rep"* or *"my jump height looks wrong"*.

1. **Export the session.** On the client's phone: Today → App health & diagnostics → **Export last session**. The file holds the body-point positions for every frame, the settings and the result. It never contains video.
2. **Replay it.**
   ```bash
   npm run replay -- shred-session-123.json --trace
   ```
   This runs the exact same analysis code and prints every frame: joint angle, state-machine phase, each rep and fault. You can see exactly where the logic went wrong, such as the knee only reaching 118° so the bottom was never confirmed.
3. **Check the recording quality** in the same output: frame rate, visibility, camera view. Many reported problems turn out to be filming problems. The app's quality score and tips should then be improved so the client is told what to fix.
4. **Fix the logic** if it's a real bug.
5. **Lock it in.** Copy the session into `tests/fixtures/`, add `"expect": {...}` with the correct answer to its `meta`, and run `npm test`. The bug can never come back without a failing test.

Crashes are logged on the device. **Export error log** in the same panel gives the error, the file and line, and the app version.

## Validation study (accuracy on real people)

1. Partner with a university biomechanics or sports-science lab.
2. Record 20–30 people with Shred **and** the reference system at the same time:
   - joint angles: marker-based motion capture
   - jump height: force plate
   - bar speed: linear position transducer
   - gait: instrumented treadmill or gait walkway
3. Put the paired results in a CSV:
   ```
   subject,metric,app,reference
   S01,jump_height_cm,38.1,39.0
   S01,knee_min_angle,84.2,86.0
   ```
4. Run `npm run validate results.csv`. For each metric it gives:
   - bias (average difference)
   - MAE and RMSE (typical size of the error)
   - 95% limits of agreement (Bland–Altman)
   - Pearson r
   - ICC(2,1) (absolute agreement), rated poor, moderate, good or excellent
5. Retune any thresholds that show bias, then publish the numbers. Those figures are what back an accuracy claim.

## Clinic accuracy study (rehab angles, goniometer)

The rehab angles can also be checked in a clinic, but **only once ethics approval and patient consent exist**. Collecting patients' readings for a study is research on health data: in Dubai that goes to the Dubai Scientific Research Ethics Committee (DSREC) unless the facility has its own approved committee, and Federal Law 2/2019 applies (compliance review 2026-11-28). Until then the app only lets a physio compare their goniometer with the app **for the patient in front of them** (clinician mode → **Compare with your goniometer**); it shows a summary from 5 pairs and never exports them.

Once approved:

1. The patient does the measurement in the app: phone on the limb, or camera.
2. Straight away, the physio measures the same movement with their goniometer (or digital inclinometer) and enters it in clinician mode.
3. Export the pairs with `agreementCsv()` in `js/assess.js` (format above, `subject,metric,app,reference,…`; the metric is the test plus the method, e.g. `kneeFlexion_sensor`). It is deliberately not wired to a button yet: add the consent screen and the export together.
4. Run `npm run validate study.csv` on the combined exports.
5. Aim for at least 30 pairs per metric and method, from at least 15 people, measured by more than one physio.
6. Replace the working error numbers in `js/assess.js` (`MEASURE_ERROR`) with the measured ones: the smallest detectable change is about 1.96 × √2 × the standard error. Until this is done, don't claim the app is accurate, or more accurate than the camera.

## What each automated test checks

- **`tests/rehab-measure.test.mjs`:** phone-on-limb geometry (the same answer whichever way the platform reports gravity), steady-reading and movement detection, the middle of 3 tries, camera rep peaks and the side-on check, measurement-error bands, strength side-to-side, SANE and GROC, Bland–Altman agreement and the study CSV, and the clinician dynamometer and goniometer actions.
- **`tests/simulate.mjs`:** coach feedback timing on a scripted hip-thrust set: faded cues, praise after a fix, fatigue detection.
- **`tests/gait.mjs`:** simulated walker: cadence, and finding a right-hip restriction built into it.
- **`tests/rehab-measure.test.mjs`:** phone-on-limb geometry (the same answer whichever way the platform reports gravity), steady-reading and movement detection, the middle of 3 tries, camera rep peaks and the side-on check, measurement-error bands, strength side-to-side, SANE and GROC, Bland–Altman agreement and the study CSV, and the clinician dynamometer and goniometer actions.
- **`tests/library.mjs`:** all 84 exercises map to a working movement pattern, and every muscle group has exercises.
- **`tests/squatTracker.test.ts`:**
  - squat depth, knee caving and tempo
  - side and front views
  - 20 random noise patterns
- **`tests/measurement.test.mjs`:**
  - bar speed (with jitter), velocity loss and 1-rep max
  - jump height at 30, 60, 120 and 240 fps
  - knee angle on a single-leg squat, left/right
  - plate and height scaling
  - every quality-check rule
- **`tests/regression.test.mjs`:** replays every fixture, and checks the validation statistics against data with known properties.
- **`tests/rehab.test.mjs`:**
  - every programme exercise and camera test exists
  - red-flag triage, including diagnosed versus undiagnosed injuries and DVT
  - pain traffic lights
  - phase progression (ACL return-to-sport symmetry)
  - camera measurements on known movements: shoulder 150°, knee 125°, forward bend 80°, 11 sit-to-stands, 18 calf raises, a 120 cm hop
- **`tests/cycle.test.mjs`**, **`tests/cycle-integration.test.mjs`** and **`tests/cycle-nudges.test.mjs`:** (plus deletion and two-tab regressions from the audit in `docs/cycle-audit-9f87b83.md`) cycle tracking (including low-effort mode prompts and suggestions): irregular/long cycles, corrected and missing logs, spotting, sparse history, time zones, consent changes, reminders, bad sensor readings, device changes, deletion, cross-user isolation. `npm run eval:cycle` runs the synthetic evaluation harness (results are synthetic, never accuracy). See [CYCLE.md](CYCLE.md).
- **`tests/sukoon.test.mjs`:**
  - every Quran passage is a real verse range, and the basmala is added only where it belongs
  - each binaural pair differs by exactly the beat rate
  - the breathing pacer runs at 6 breaths/min
  - 432, 528 and 7.83 Hz are never rated better than weak evidence
  - tension 9–10 triggers the support screen, and the before/after trend
- **`tests/share.test.mjs`:** last weight per exercise, and the weekly message (demo and hand-corrected sets left out of the form score, new best weights, this week only).
- **`tests/hr.test.mjs`:** fingertip pulse on synthetic signals 48–165 bpm (±2 bpm), noise rejected, HRV against known beat-to-beat variability (and the known high reading at low HRV), artefact removal, personal baseline, PVT-B scoring, readiness notes.
- **`tests/hr.test.mjs` (accuracy upgrades):** frame-rate detection, 60 fps reading low HRV closer to the truth than 30 fps, green channel used when red is maxed out, flat signals rejected, live quality levels, 7-day average, strap correction removing a known bias, CSV export.
- **`tests/camera-pulse.cjs`** (manual): runs a fake fingertip video from `tools/make-pulse-video.py` through the real app in Chromium and prints the measured heart rate or HRV next to the true values.
- **`tests/today.test.mjs`:** the single next step on Today for every situation: planned day, rest day (names the next workout day), lighter day, recovery day with and without rehab, rehab morning check first, after training (wind down, then done), and what the client came for.
- **`tests/e2e.cjs`:**
  - first run (name → what they want help with → training days), 3 tabs, one next step with one button, quick tools, the check-in folding away, rehab as the next step
  - Sukoon: goals, evidence labels, support screen, breathing, fallback when the recitation can't load, blocked autoplay, saved history, the ?calm=now shortcut
  - training flow: auto rest timer, weight pre-fill and last-time display, rep correction, one-tap next camera set, hidden angle readout
  - You screen: Send my week; returning clients skip the welcome screen
  - Body check: alertness test with early taps, camera pulse with no finger (asks for one, cancels cleanly), Sukoon cyclic sighing
  - demo set and exercise library
  - live camera and calibration
  - rehab clinic: safety screen, programme start, check-in, measurement, emergency red flag
  - gait report
  - knee-test capture, scan rejection and diagnostics export
  - zero JavaScript errors
