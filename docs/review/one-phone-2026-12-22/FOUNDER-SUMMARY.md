# One phone: founder summary

22 December 2026. Branch `claude/one-phone-69b95a`, cut from `claude/longevity-master` at `a33eb983`.
Nothing is pushed, merged, deployed or installed on a phone. All commits are local.

Every person, report and value in the tests, screenshots and sample PDF is made up. No real patient record was used.

## 0. Edition 2 of the brief (added later on 22 December 2026)

You replaced the brief with Edition 2. The earlier work was kept. This section is what Edition 2 added. The acceptance table is in `ACCEPTANCE.md` beside this file.

**The journey Edition 2 asks for now works on this Mac at phone size.** A member opens a routine lab PDF from Files. She checks each value beside its printed line. On her second visit the Blood results screen opens with what changed, where each number came from and one next step. She can correct a value, delete a sample, and nothing of another person's page is saved. No device, subscription, clinic link or owner switch is needed.

**Defects found by reproducing, then fixed (each has a permanent test that failed first):**

1. **Wrong value from a "Previous, Current" table (appendix A).** The app took the first number on the row. With "Previous" printed first it saved 6.3 % under 10 December. It now reads the column the heading names. The previous value is kept as context with no date and is never saved.
2. **Real printed PDFs were read upside down.** Lab portals print pages with a flipped layout. The app read the lines bottom to top, so in a two-visit file September's results were given December's date. Hand-made test files had hidden this. The reader now follows the page layout, and names are no longer split ("BRA VO").
3. **Two people in one file were merged under the first name.** The other person's pages are now set aside: not listed, not saved, nothing kept.
4. **Deleting a sample left traces.** The "plan changes from bloods" list still said "results from 10 Dec 2026". Deleting a sample now removes what the app worked out from it and recalculates.
5. **Two numbers with no heading were guessed.** They are now held, and she picks the printed one in one tap.

**New in the app:**

- "Since your last visit" at the top of Blood results: both dated values and units, the size of the change, one next step. Up and down describe the number only.
- Every number is a button. It opens the saved source: printed line, table heading, date line, page, who checked it, earlier values if corrected. It says the original file is not kept.
- "Delete this sample": asks first, says a copy already downloaded or sent cannot be taken back.
- A corrected report for a saved sample is shown as a possible match. She chooses: it corrects the saved result, or it is a different sample that day. If she does not choose, both are kept and neither is used.
- A two-digit year that reads as more than two years ago is flagged for her to confirm (it may be a cut-off date).

**Coverage by input type. A working typing path is not counted as proof that scanning works.**

| Input | This Mac (headless Chromium) | Real iPhone | Real Android |
|---|---|---|---|
| Selectable PDF | Automatic, then checked line by line. Verified with real printed PDFs | Unverified | Unverified |
| Image-only PDF | Manual fallback: page picture beside the typing form | Unverified. The native scanner path exists but was not run | Unverified. Assisted only where Chrome has its own text reader |
| Gallery photo | Manual fallback | Unverified | Unverified |
| Camera photo | Not run (no camera) | Unverified | Unverified |
| Manual entry | Works | Unverified | Unverified |

**Decisions in Edition 2 work that you may want to reverse:**

1. A second account is refused while any blood data is on the phone (existing rule). I did not build account switching.
2. A sample is deleted for good at once. There is no Undo, because an Undo would keep the values on the phone.
3. The two-year limit for flagging a two-digit year is my judgement [J].
4. With two names in one file and no full name on her profile, nothing is assumed to be hers until she taps her name.
5. Ferritin printed in ng/mL is shown as µg/L (the same number). The printed line beside it keeps ng/mL.

**How Edition 2 was checked (this Mac, 22 December 2026, at commit `8321547b`, cache v317):**

| Check | Result |
|---|---|
| Full unit suite (`test:unit`, 531 commands) | 531 of 531 pass |
| Appendix test, A, B, C plus holdouts with other analytes, dates and layouts (`tests/onephone-appendix.test.mjs`) | 163 checks pass in Dubai and Karachi time. It failed on case A before the fix |
| §4A acceptance through the real upload control (`tests/onephone-4a-ui.cjs`) | 68 checks pass in Dubai and Karachi time |
| Solo movement on a scripted skeleton (`tests/onephone-solo.test.mjs`) | 17 checks pass |
| Browser tests at phone size (18 files, 21 runs) | 1,159 checks, 0 failed |
| Simulation: 100,000 profiles + 4,000 edge + 5,000 follow-up points + 12,000 blood-safety cases | 1,542,563 checks, 0 failed |

No assertion was weakened and no test was deleted. One test was changed and carries a dated comment: the day-one browser test timed out when run after 6 pm, because Home tucks the check-in card under "More for today" in the evening. The test now opens that fold first. Its expectations are the same.

The older file `tests/review-coach-2.test.mjs` (outside `test:unit`) still fails for the calendar reason given in section 6. It is not part of this work.

**Still unverified:** every real phone; reading photos and scanned PDFs on a phone; solo movement on real people (the proof uses a scripted skeleton); two real sign-ins on one phone.

**Not built from Edition 2:** an on-device text reader of our own for photos (the app uses the phone's own reader where there is one, and adds no download); labelled real clips for sit-to-stand; importing an external metabolic report.

## 1. Works today with one ordinary phone

No watch, ring, strap, second phone, tripod, blood report or camera permission is needed for any of this.

- **Day one by hand.** Log a workout, a meal, sleep, stress, soreness and a check-in. Breathing, Mind and the cognitive checks open. An existing rehab plan can be followed. Cycle symptoms are optional.
- **The check-in no longer invents answers.** Each slider shows "–" until it is moved. An untouched slider is not saved. Before, Save stored 3, 3, 3, 3 as a full check-in. A part-answered day gives no readiness score. Home says "Check-in part answered" and never "all look good".
- **Missing data is not a penalty.** Days with no food logged no longer lower the Nutrition score. A missing strength trend is no longer scored as 75. Nothing never measured shows as 0.
- **A poor check-in offers, it does not decide.** A bad morning still shows its advice and score. The easier session (5% or 10% off the weights, one set fewer on the extras) is offered on Home and at workout start. It applies only after her tap, for that day, with Undo. This now holds in both places the app could lighten a day: the daily brain and the older readiness code. Safety stops and rehab limits still override everything.
- **Cycle.** The cycle pattern never lightens a day by itself. Symptoms she logs can offer a change she picks.
- **Camera form check with one camera.** Placement, framing and light checks, countdown, cues, pause, retry, typing a correction. The camera is released when the app is hidden and reopened on return. It is never described as 3D.
- **Offline.** After the first load, logs and drafts are kept on the phone and are still there, once, after a reload.

## 2. Needs a report or a number she already has

- **Bring your own blood report.** Add report by photo, gallery, PDF, pasted text or by hand. Reading happens on the phone. Nothing is uploaded and no paid service is called. The printed line sits beside each value. She confirms the name, date, sample, test, value, unit and range before anything is saved. A draft survives closing the app. Importing the same report twice adds nothing.
- **A report per blood sample.** Private screen and a PDF made on the phone. Sample: `sample-blood-report-synthetic.pdf`.
- **Sharing is off by default.** A detailed share is a separate tap, names the recipient and shows exactly what they will get first. Each share is logged on her phone. Coach sharing can be switched off at any time and the next sync then carries no blood data. A file already sent cannot be recalled, and the screen does not pretend it can. Removing a copy from the server is not verified: no server is set up yet.
- **Body map.** Tap Heart for lipid history, dates, sources and what was logged around each date. Tap Blood sugar for glucose and HbA1c history. Wording is cautious: no cause, no organ rating, no forecast.
- **Lab-measured VO₂ max and resting metabolic rate.** Optional entry with date, method, lab and unit. Shown apart from phone estimates.

## 3. Preview only

- **Four Longevity results** (Biological Age, Fitness Age, Metabolic Health, weekly Recovery) stay behind the owner switch, default off. The real switch is tested.
- **All 17 blood coaching rules are information only.** None has a recorded clinician review, so none changes training, calories, supplements or rehab. They show as "ideas to discuss". Urgent holds and "see your doctor" flags are unaffected.
- **Specialist longevity** (methylation clocks, DunedinPACE, genomic reports): a separate private area with made-up examples. Real imports are off and the screen lists the safeguards that are missing. Raw genetic files are refused. Weight in every score is zero.
- **Camera numbers that have not been checked against a reference** stay labelled experimental.

## 4. Blocked, and by what

| Blocked | Needs |
|---|---|
| Blood coaching rules changing a plan | A named clinician's review recorded for each rule in `js/bloods-rules.js` |
| Real specialist imports | The five safeguards listed in `js/specialist.js`: a separate encrypted store, a specific consent screen with withdrawal, tested deletion, review by a clinical geneticist or genetic counsellor, a legal check for the UAE and Pakistan |
| Publishing | The deployment failure below fixed, and your word |
| Rehab rules shown as reviewed | A signed review. They stay on for review, unsigned |

## 5. Decisions I made that you may want to reverse

1. **Coach blood sharing is now opt-in.** This reverses the 13 December default-on. The brief says sensitive sharing defaults to off.
2. **Unreviewed blood rules no longer change the plan.** This narrows "all features on" for those 17 rules only.
3. **A poor check-in offers an easier session instead of applying it.** One exception I kept: the feel buttons on the workout start sheet say "The app adjusts today's weights", so a tap there counts as her choice. Say if you want that to be an offer too.
4. **Cycle auto-lightening is off again** (it was switched on 18 December). The brief says never force a change from cycle phase.
5. **Two different values for one test in one sample are held as a conflict** until she picks one. Neither is used meanwhile.
6. **The name on a report must be confirmed** before saving.
7. **Supplement dose cards from blood results are unchanged.** They follow your supplements policy [Q]. They are not clinician reviewed.
8. Judgement values, labelled [J] in code: light level for the camera check, the 28-day "logged around this date" window, plausible limits for lab entries.

No clinical threshold was invented. Urgent levels are the ones already in `js/bloods.js` with their sources.

## 6. How it was checked

All numbers are from this Mac on 22 December 2026, on the final code of this branch.

| Check | Result |
|---|---|
| Full unit suite (`test:unit`, 528 commands) | 528 of 528 pass |
| New unit tests written for this brief (12 files) | 386 checks, all pass. Each was seen failing before its fix |
| 26 older unit files that sit outside `test:unit` | 25 pass. 1 fails for a reason that is not this branch (see below) |
| Browser tests, phone-sized headless Chromium (17 files in Dubai time; two also in Karachi time) | 19 runs, 1,021 checks, 0 failed |
| Longevity simulation: 100,000 profiles + 4,000 edge + 5,000 follow-up points + 12,000 blood-safety regression cases | 1,542,563 checks, 0 failed |

No assertion was weakened and no test was deleted. Tests whose expected behaviour changed carry a dated comment saying what changed and why: sharing default off, rules information only, check-in offered not applied, cycle switch off, urgent result expected even when its tile is hidden.

The one failure outside this branch: `tests/review-coach-2.test.mjs` builds food on a fixed 13 December date, but the code it calls reads the real clock and sends only the last 8 days. It began failing about 21 December by the calendar.

**Exact commands**

```
# one unit test
NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/onephone-blood-safety.test.mjs

# every command in test:unit, one by one, carrying on after a failure
/private/tmp/claude-501/s/786748295624/scratchpad/unit-all2.sh "$PWD" /private/tmp/claude-501/s/786748295624/scratchpad/unit-final3.out

# one browser test (shares one browser lock with other sessions)
/private/tmp/claude-501/s/487708574527/scratchpad/run-browser.sh "$PWD" tests/onephone-dayone-ui.cjs Asia/Karachi

# the simulation
TZ=Asia/Karachi NODE_OPTIONS=--max-old-space-size=4096 node tools/lg-sim.mjs --n 100000 --out docs/review/one-phone-2026-12-22/sim-results.json
```

The two scratchpad scripts are helpers on this Mac and can be cleared by a restart. `npm run test:unit` runs the same unit commands but stops at the first failure.

**Browser tests.** Eight were re-run after the very last code change (day-one, e2e, the two Home tests, health-ui, train-personal, todaycard-ui, cycle-ui-today). The other nine ran on the commit before it, which differs only in Home's check-in card. The list: onephone-dayone-ui (39 checks, Dubai and Karachi), onephone-report-ui (58, Dubai and Karachi), onephone-report-pdf-ui (28), onephone-bodymap-ui (23), e2e (374), labs-ui (20), bloodsplan-ui (63), studio-health-ui (74), lg-four-ui (30), fitage-rhr (60), home-final-ui (56), home-first-screen (21), health-ui (26), train-personal (17), todaycard-ui (11), cycle-ui-today (12), journey-longevity-ui (12).

**Deliverables in this folder:** `screens/` (27 phone screenshots, all made-up data; 17 to 27 are Edition 2), `sample-blood-report-synthetic.pdf`, `sample-blood-report-4a-synthetic.pdf`, `4a-field-report.json`, `ACCEPTANCE.md`, `sim-results.json`, this summary. The synthetic lab files are in `tests/fixtures/lab-pdf/`.

**Real device or emulation.** Everything above ran in headless Chromium on this Mac at phone sizes, and in Node. Nothing ran on a real phone.

**Not verified. Treat as unknown until tried:**

- A real iPhone (Safari, home-screen app and the native build). Not installed, as instructed.
- Any Android phone. None is available.
- Reading a photographed report on a real phone. The text reader depends on the browser; where it is missing the app falls back to paste or typing. That fallback is tested, the reading is not.
- Camera release on real phones when a call arrives or the app is backgrounded. Tested with a simulated camera only.
- Low light on a real camera. The light check is tested on generated frames.
- Large system text on a real phone. Checked by layout tests only.
- The 100,000-profile run proves the software does what the specification says on made-up inputs. It is not clinical validation.
- Home's wording. The check-in card gives its advice ("Recovery day") as before. The next-step card and the weights now follow that only after her tap. I have not reviewed every sentence elsewhere in the app that mentions the morning check.

## 7. Failed deployment (investigated, nothing published)

"Deploy to GitHub Pages" run 47650642565 on `main` (`4eb9d045`) fails in both jobs. The public site has been stuck on v144 since 6 December.

- **deploy job:** `npm test` on `main` chains browser tests, but the job never installs the browser. It stops at the first one: "Playwright is not installed in this checkout."
- **e2e job:** one real failure, "clinician: goniometer pair saved; no summary or study export below 5 pairs" (`tests/e2e.cjs:326`).

Fix needed on `main`: install the browser in the deploy job or run only unit tests there, and fix or re-specify the goniometer test. Not done here: it is outside this branch and publishing needs your word.

## 8. Overlap with other work

Do not merge blind. These files are also being edited on `claude/five-star` and `claude/studio-47`:

- `js/app.js`: check-in sheet, the ready card and `readyToday()`, the workout start sheet, camera open/close, imports near the top.
- `js/load.js`, `js/hybrid-ui.js`: part-answered check-ins.
- `index.html`: Fitness Age screen (`#labFit`), coach-connect wording, two reworded phrases.
- `js/brain-today.js`, `js/brain-rules.js`: the check-in offer rule and the cycle switch.
- `sw.js`: offline file list and cache number (now v315). Whoever merges second must bump it again.
- `css/styles.css`, `package.json` (`test:unit` list).

## 9. Roll back

Nothing left this Mac, so rolling back is local only.

- Undo everything: `git branch -D claude/one-phone-69b95a` (after `git worktree remove`), or simply never merge it.
- Undo Edition 2 only: `git reset --hard fb361c0f` on this branch (the last commit of the first edition). Nothing else depends on it.
- Undo one piece: `git revert <commit>` using the list below. Each commit is one journey and reverts cleanly on its own in reverse order.
- Member data: no stored data was rewritten. New fields are additive (`partial` on a check-in, `readyOffer`, `shareLog`, lab entries). One caution: an older build reading a part-answered check-in would show "NaN/100" on Home, so do not roll back the app on a phone that has saved one without also clearing that day's check-in.

## 10. Commits, oldest first

| Commit | What |
|---|---|
| `e54c70e3` | Blood results: no silent overwrite, real-results filter, shared safety alerts, decimal comma, dated sections |
| `01273512` | Blood report import: draft, row checks, draw matching, idempotent save; range thousands fix; real-results filter on remaining readers |
| `d6afcb4e` | Add report screen: photo, gallery, PDF, paste, by hand; printed line beside each value; drafts; corrections keep history; Undo on remove |
| `54e6a510` | One safety banner for blood results on Home, Longevity, Blood results and Studio; conflict resolver; Studio share view hides VO2; browser test for the report journey with screenshots |
| `3b3d58c5` | Report per blood sample with a PDF made on the phone; explicit detailed share with recipient preview; coach sharing off by default; every test has a home (68 of 68) plus Other results; privacy test for analytics, logs and leaderboard |
| `1a91158e` | Blood coaching rules: per-rule review record; unreviewed rules are information only and change no training, meals or notes; urgent hold and doctor flags unaffected |
| `dc75cc29` | Shared health record (source, date, method, units, quality, consent, verification, corrections); body map: every area opens its history, sources and what was logged around it; real owner-switch test |
| `659db3b5` | Device-free day: a poor check-in offers an easier session (her tap, today only, Undo) and no longer changes it by itself; cycle pattern never lightens a day automatically; safety and rehab unaffected |
| `f0b9e0ba` | Camera: released when the app is hidden and reopened on return for every camera mode; late permission stopped at once; light check before a set; three overclaiming phrases reworded; offline list and cache v314 |
| `c0c10eaa` | Lab-measured VO2 max and resting metabolic rate reports: optional entry with date, method, lab and unit, shown apart from phone estimates; removed lab tests no longer read as the clinic figure |
| `fb8d283f` | Specialist longevity pathway: rules module, real imports off with the missing safeguards listed, synthetic examples, raw genetic files refused, zero weight |
| `8e941e82` | Day one: an untouched check-in slider is never saved as an answer; unlogged food days and missing strength or rep data no longer lower a Home score |
| `dc807cbd` | Simulation: blood-report safety regression cases run inside the 100,000-profile run (12,000 cases); an urgent result is expected even when its tile is hidden |
| `f10b5f14` | Check-in: a part-answered day gives no readiness score (no NaN, never 'all look good'); a poor check-in no longer lightens today's weights by itself in the older readiness path either: offered on Home and at workout start, applied on her tap, today only, with Undo; day-one browser test; cache v315 |
| `3d96c407` | Privacy inventory: the easier-session choice is classified as personal check-in data; day-one browser test reads the app's own day key |
| `f8afb850` | Home's next step follows a check-in only after her tap; this summary, final screenshots and simulation results |
| `fb361c0f` | Founder summary: last commit id of the first edition |
| `920414df` | Edition 2, appendix A, B, C: a value stays tied to its own column heading and date; possible-match review; permanent tests |
| `2fbb82c5` | Edition 2: real printed PDFs read top to bottom with whole words; two people in one file kept apart; two-digit years checked; synthetic fixtures |
| `8e3e1e37` | Edition 2 §4A: "Since your last visit", source of every number, delete a sample for good, acceptance test through the real upload control, solo movement proof |
| `2619ae0f` | Edition 2 §5: body view history shows the printed line and page for each point (hidden in Share view) |
| `8321547b` | Day-one browser test no longer depends on the time of day; final screenshots and simulation results |

The commit after `8321547b` holds only this summary and `ACCEPTANCE.md`.

