# Urdu wording for review

Written 23 Dec 2026 (build 2, ease of use and Urdu). For an Urdu-speaking clinician to read in one sitting.

**What this is**

- The cards added on 22–23 Dec 2026 now have an Urdu version. A member turns it on with the اردو button on Nutrition,
  or with "App language" in Me. It is one setting for the whole app.
- The Urdu was written by the build helper (an AI), not by a clinician and not by a professional translator.
  **No Urdu-speaking person has read it yet.**
- 475 lines are translated. About 130 of them carry a medical meaning: a number, a medicine, "see your doctor",
  a hold on training, or a food to keep out.
- The English lines are the ones already listed for review in `nutrition.md`, `training-rehab.md`, `cycle.md`,
  `bloods.md`, `genes.md` and `skin-hair.md`. This sheet adds no new rule. It asks one question about each line:
  **does the Urdu say exactly what the English says?**

**Where the lines are**

- All of them are in one file: `js/ur-cards-dict.js`. Each row is the English line, then the Urdu line.
- The file is built from the app's own English, so a changed English line loses its Urdu until someone writes it again.
  `tests/ur-coverage.test.mjs` fails when that happens.

**What the test already checks (a machine check, not a reading)**

- Every member-facing line in the 25 modules has an Urdu line, or is on the short list of things that stay English.
- Every number slot in the English is in the Urdu, and the same number of times.
- "Not a diagnosis" is kept wherever the English has it.
- A line that tells the member to see a doctor still names the doctor in Urdu.
- The Urdu uses "aap". It never uses "tum".

**What stays in English on purpose**

- Names of published sources, PMIDs and DOIs.
- Laboratory units and range lines (mg/dL, mmol/L).
- What the member typed, such as the name of a medicine.
- Food names already written in Roman Urdu (daal, roti, palak).
- The Help now screen and every crisis line. They were not touched.

**What the reader should look for**

1. A number, unit or time that changed meaning (for example "200 mg a day", "70 mg/dL", "6–8 weeks before Ramadan").
2. A "do not" that became softer or harder than the English.
3. A medical word a member in Pakistan or the UAE would not know, where a plainer word exists.
4. Tone: respectful and warm, "aap" throughout.

## Sign-off

Nobody may be recorded here who has not read the lines. The record is empty today.

| Part | Lines | Reviewer name | Registration | Date | Changes asked for |
|---|---|---|---|---|---|
| Health question, safety check, Health profile | `health-intake`, `health-intake-ui`, `health-profile`, `exercise-safety` | | | | |
| Food settings, food care, condition patterns, targets | `food-prefs-ui`, `halal`, `cycle-food`, `nutrition-conditions`, `nutrition-targets` | | | | |
| Cycle care and morning rows | `cycle-care`, `cycle-care-ui`, `morning-flow`, `morning-flow-ui` | | | | |
| Blood plan card | `bloods-report-plan`, `bloods-report-plan-ui` | | | | |
| Genes guide and skin summary | `genes`, `genes-ui`, `skin-summary` | | | | |
| Training guards, run guard, learning offers, return card | `train-guard`, `run-guard`, `learn-offer-ui`, `train-learn`, `food-learn`, `learn-guard`, `mind-return` | | | | |
