# One phone: founder summary

22 December 2026. Branch `claude/one-phone-69b95a`, cut from `claude/longevity-master` at `a33eb983`.
Nothing is pushed, merged, deployed or installed on a phone. All commits are local.

Every person, report and value in the tests, screenshots and sample PDF is made up. No real patient record was used.

## 1. Works today with one ordinary phone

No watch, ring, strap, second phone, tripod, blood report or camera permission is needed for any of this.

- **Day one by hand.** Log a workout, a meal, sleep, stress, soreness and a check-in. Breathing, Mind and the cognitive checks open. An existing rehab plan can be followed. Cycle symptoms are optional.
- **The check-in no longer invents answers.** Each slider shows "–" until it is moved. An untouched slider is not saved. Before, Save stored 3, 3, 3, 3 as a full check-in.
- **Missing data is not a penalty.** Days with no food logged no longer lower the Nutrition score. A missing strength trend is no longer scored as 75. Nothing never measured shows as 0.
- **A poor check-in offers, it does not decide.** With no device, a bad morning offers an easier session. She taps to accept. It lasts one day and has Undo. Safety stops and rehab limits still override everything.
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
3. **A poor check-in offers an easier session instead of applying it.**
4. **Cycle auto-lightening is off again** (it was switched on 18 December). The brief says never force a change from cycle phase.
5. **Two different values for one test in one sample are held as a conflict** until she picks one. Neither is used meanwhile.
6. **The name on a report must be confirmed** before saving.
7. **Supplement dose cards from blood results are unchanged.** They follow your supplements policy [Q]. They are not clinician reviewed.
8. Judgement values, labelled [J] in code: light level for the camera check, the 28-day "logged around this date" window, plausible limits for lab entries.

No clinical threshold was invented. Urgent levels are the ones already in `js/bloods.js` with their sources.

## 6. How it was checked

RESULTS_BLOCK

**Real device or emulation.** Everything above ran in headless Chromium on this Mac at phone sizes, and in Node. Nothing ran on a real phone.

**Not verified. Treat as unknown until tried:**

- A real iPhone (Safari, home-screen app and the native build). Not installed, as instructed.
- Any Android phone. None is available.
- Reading a photographed report on a real phone. The text reader depends on the browser; where it is missing the app falls back to paste or typing. That fallback is tested, the reading is not.
- Camera release on real phones when a call arrives or the app is backgrounded. Tested with a simulated camera only.
- Low light on a real camera. The light check is tested on generated frames.
- Large system text on a real phone. Checked by layout tests only.
- The 100,000-profile run proves the software does what the specification says on made-up inputs. It is not clinical validation.

## 7. Failed deployment (investigated, nothing published)

"Deploy to GitHub Pages" run 47650642565 on `main` (`4eb9d045`) fails in both jobs. The public site has been stuck on v144 since 6 December.

- **deploy job:** `npm test` on `main` chains browser tests, but the job never installs the browser. It stops at the first one: "Playwright is not installed in this checkout."
- **e2e job:** one real failure, "clinician: goniometer pair saved; no summary or study export below 5 pairs" (`tests/e2e.cjs:326`).

Fix needed on `main`: install the browser in the deploy job or run only unit tests there, and fix or re-specify the goniometer test. Not done here: it is outside this branch and publishing needs your word.

## 8. Overlap with other work

Do not merge blind. These files are also being edited on `claude/five-star` and `claude/studio-47`:

- `js/app.js`: check-in sheet, camera open/close, imports near the top.
- `index.html`: Fitness Age screen (`#labFit`), coach-connect wording, two reworded phrases.
- `js/brain-today.js`, `js/brain-rules.js`: the check-in offer rule and the cycle switch.
- `sw.js`: offline file list and cache number (now v314). Whoever merges second must bump it again.
- `css/styles.css`, `package.json` (`test:unit` list).

## 9. Roll back

Nothing left this Mac, so rolling back is local only.

- Undo everything: `git branch -D claude/one-phone-69b95a` (after `git worktree remove`), or simply never merge it.
- Undo one piece: `git revert <commit>` using the list below. Each commit is one journey and reverts cleanly on its own in reverse order.
- Member data: no stored data was rewritten. New fields are additive (`partial` on a check-in, `shareLog`, lab entries). Older builds ignore them.

COMMITS_BLOCK
