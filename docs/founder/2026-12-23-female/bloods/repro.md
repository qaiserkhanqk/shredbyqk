# Layer 2 (blood reports and hormones): what was reproduced before any change

Date: 23 Dec 2026. Branch `claude/female-life-stage-5e92bf`, base commit `bf619720`.
Method: one script run in Node against an untouched copy of the base commit (`git archive HEAD js tests tools`), zone Asia/Dubai. The same script was run again after the changes. All inputs are made up. Nothing here is a clinical finding.

Result: all four items reproduced (true) at the base commit.

| Item | Reproduced at base? | After the change |
|---|---|---|
| a. A row labelled just "Insulin" is saved as fasting insulin | **true** | fixed |
| b. Tests are listed from sex, age or a fat-loss goal alone; a default core panel for everyone | **true** | fixed |
| c. A timed progesterone suggestion is offered to someone pregnant; the sign-up Bloods step shows tests before the health question | **true** (both parts) | first part fixed here; the order was changed in `js/app.js` by the Layer 1 work |
| d. An old record's fasting state is assumed | **true** | fixed |

## a. "Insulin" alone became fasting insulin

Call: `readReport(['Collected: 10/12/2026', <line>])` in `js/bloodread.js`.

| Input line | Base commit | After |
|---|---|---|
| `Insulin 12 µIU/mL 2.6 - 24.9` | id `insulin`, name **"Insulin (fasting)"**, 12 mIU/L | id `insulin`, name "Insulin (fasting not stated)" |
| `Insulin (Random) 48 µIU/mL 2.6 - 24.9` | id `insulin`, name **"Insulin (fasting)"**, 48 mIU/L | id `rinsulin`, name "Insulin (not fasting)" |
| `Insulin, Post Prandial 60 µIU/mL` | id `insulin`, name **"Insulin (fasting)"**, 60 mIU/L | id `rinsulin`, name "Insulin (not fasting)" |
| `Fasting Insulin 9 µIU/mL 2.6 - 24.9` | id `insulin`, name "Insulin (fasting)", 9 mIU/L | id `finsulin`, name "Insulin (fasting)" |

At base there was one insulin marker and its name was "Insulin (fasting)", so a random and a post-meal insulin were both stored and shown as fasting.

## b. Automatic test lists

Call: `testList(profile)` and `prepChecklist(...)` in `js/bloods-tests.js`.

| Input | Base commit: tests listed | After |
|---|---|---|
| `{ sex: 'male', age: 30 }` | cbc, ferritin, vitd, b12, hba1c, lipid, lft, rft, tsh, **testo, shbg** | none |
| `{ sex: 'female', age: 30 }` | cbc, ferritin, vitd, b12, hba1c, lipid, lft, rft, tsh, **prolactin**, plus timed: "Progesterone (timed, about 7 days before your period)" | none |
| `{ sex: 'male', age: 40, goal: 'lose' }` | the male list plus **insulin** | none |
| `{}` (nothing known) | cbc, ferritin, vitd, b12, hba1c, lipid, lft, rft, tsh (the nine-test core panel) | none |

Preparation lines at base for a man with no results:
"Fast for 10–12 hours before (water is fine). Your list includes a fasting test." · "Go in the morning, ideally before 10 am. Testosterone and cortisol are highest in the morning." · "No hard training for 24–48 hours before. It can raise liver enzymes and some other markers." · "Stop biotin (often in hair and skin supplements) for 2–3 days before: it can make thyroid results wrong. Check with your doctor before stopping any prescribed medicine." · "Drink water as normal." · "If you have a fever or feel ill, test 1–2 weeks after you recover instead."

After: no preparation line is shown until she says her clinician asked for a test, and then each line is a question for the lab or the clinician.

The weekly Home reminder at base read "Get your blood work done … Ask the lab for: CBC, Serum Ferritin, … TSH, Prolactin" (the browser test `tests/bloodsplan-ui.cjs` asserted `CBC`, `TSH` and `Prolactin` in it). After: "Have a blood report? … Blood tests are optional. Already got a report? Add it in Bloods."

## c. Pregnancy

Call: `labListFor(S)` in `js/bloodsplan.js`.

| State | Base commit | After |
|---|---|---|
| female, 30, `profile.healthFlags: ['pregnant']` | cbc … tsh, **prolactin**, and **timed progesterone offered**: "Time it about 7 days before your expected period. Log a few periods and the app will work out the date." | nothing listed, `timed: null` |
| female, 30, `food.supp.flags: ['pregnant']` | the same main list; timed progesterone `null` | nothing listed |
| `whatToTest('female').optional` | "progesterone (mid-luteal)": "Time it about 7 days before your expected period." | empty |

So at base the progesterone suggestion was withheld only when pregnancy was recorded in one of the two places it can be recorded. After: life stage is read only through `lifeStage(S)` in `js/lifestage.js`; pregnant, after a birth, breastfeeding and the unclear older tick all block it.

Sign-up order at base: `OB_STEPS` in `js/app.js` (line 7234) listed `'obBloods', 'obHealth'` in that order, and `testsHTML()` in `js/bloods-signup.js` showed "Ask the lab for: …", the timed progesterone line and the preparation list. A woman could therefore be shown a test list, with a cycle-timed test, before she had been asked anything about her health. Recorded only; the order was changed by the Layer 1 work (`'obHealth', 'obBloods'`), and the sign-up step no longer shows any test list.

## d. Old record: fasting state assumed

Stored record (the shape saved before this change): `{ id: 'insulin', si: 30, unit: 'mIU/L', value: 30, at: … }`. It has no field for the fasting state.

| Check | Base commit | After |
|---|---|---|
| Name shown | **"Insulin (fasting)"** | "Insulin (fasting not stated)" |
| `rangeFor(record)` with no lab range saved | `{ lo: 2.6, hi: 24.9, source: 'typical' }` (the fasting range) | `{ lo: null, hi: null, source: 'none' }` |
| `assess(record)` with no lab range saved | "Above the typical adult range. Talk to your doctor about this result." | "No range saved for this result. Compare it with the range printed on your report." |
| `assess(record)` with the lab's own range 2.6–24.9 saved | "Above your lab's range. Talk to your doctor about this result." | the same (the lab's own flag is kept; it is never called normal) |
| Fasting state available to a rule | none: there was no such function | `insulinState(record)` → `{ state: 'unknown', by: null }` |

## What existed already (not rebuilt)

Found by reading the code before changing it:

- Nothing is ticked for her: every imported row starts `ok: false` (`js/bloodimport.js`).
- The review screen already said how many results were read, listed tests it could not read, showed a "part of the file was not read" message, and kept unknown rows as text under "Other results" (`js/bloodimport-ui.js`).
- A missing lab range already produced no suggestion, and a typical range was never used to start a plan change (`js/bloodsplan.js band`).
- Patient-name check, more than one person in a file, duplicate uploads and "corrected report or second sample?" (`planSave`, `setAside`).
- A "previous result" column already made the app ask her which number is hers.
- Four questions per sample (fasting, hard training, illness, biotin) that can hold an idea (`js/bloods-context.js`).
- The two-tier register and the pregnancy guard for declared conditions (`js/bloods-rules.js`, `js/bloods-guards.js`).

What was added is listed in the hand-off note and in `docs/clinical-review/bloods.md` sections 9 to 13.
