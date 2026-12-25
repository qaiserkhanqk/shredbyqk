# Longevity (five-star roadmap, batch 4)

25 December 2026. Benchmarks: Function Health and InsideTracker, from the comparison already in
`docs/founder/2026-12-23/competitor-matrix.csv` and `docs/audit/2026-12-22/build2-longevity.md` (public information).
No score is given: a department is "built out" when every gap code can close is closed and tested.

**Status: in progress. Audited on 25 Dec; nothing built yet.** Another session started work on the blood-results
files at 13:43 on 25 Dec (branch `claude/tw-labs`). Two pieces of work must not edit the same files at once, so this
run only audited. The list in section 3 is ready to build as soon as that work has landed.

## 1. What is already there (read from the code on 25 Dec)

| Area | What the code holds | Where |
|---|---|---|
| Bringing a report in | Photo, PDF, pasted text or typed. Each row is confirmed by the member before it is saved. A raw DNA file is refused | `js/bloodread.js`, `js/bloodimport.js`, `js/blood-upload-guard.js` |
| Markers | 70 markers in 11 groups, unit conversion, urgent and "review" lines, one safety banner | `js/bloods.js`, `js/bloodalerts-ui.js` |
| Trend | Direction and a chart against the lab's own range | `js/bloodsplan.js`, `js/bloodchart.js` |
| Context | Four questions about the sample (fasting and so on), and condition guards | `js/bloods-context.js`, `js/bloods-guards.js` |
| A plan from the report | Four levers, shown as information only until a clinician signs the rules | `js/bloods-report-plan.js`, `js/bloods-rules.js` |
| Reports | A report per sample and a one-page summary for the doctor | `js/bloodreport.js`, `js/doctor-summary.js` |
| Biological Age | With holds when data is missing, history, and "ask your lab for" | `js/lg-core.js`, `js/lg-model.js`, `js/bio-ask.js` |
| Other results | Fitness Age, Metabolic Health (five checks), Recovery Health, grip strength beside published ranges | `js/lg-core.js`, `js/fitnessage.js`, `js/grip-norms.js` |
| Body shape | Waist to height (no BMI shown to the member) | `js/whtr.js` |
| Genes | A guide and an encrypted private note; no trait reading | `js/genes.js` |
| Other | Hormone strips, organ-linked results, camera pulse | `js/hormones.js`, `js/organs.js`, `js/vitals.js` |

## 2. Against Function Health and InsideTracker

| Feature | Function Health | InsideTracker | Shred |
|---|---|---|---|
| Upload a past report and confirm before saving | has | has | has |
| A plain note for each marker | has | has | **partly**: 71 notes are written but no screen shows them |
| Trend per marker | has | has | has |
| A blood-based age | has | has | has |
| What moved the age between two tests | not verified | has | **missing** |
| A reviewed plan from the results | has | has | partly: built, waiting for a clinician |
| History for fitness, blood pressure and metabolic results | not verified | partly | **missing**: each new save replaces the last |
| Download of your own results | not verified | not verified | partly: PDF only, no spreadsheet file |
| Ordering a blood test | has | has | missing: needs a lab partner |

## 3. Gaps code can close (ready to build, in this order)

1. **Show the marker notes.** `js/bloods-notes.js` holds 71 plain notes that no screen uses. Put each beside its
   result and in the report. Small.
2. **Keep history for Fitness Age, blood pressure and Metabolic Health.** `js/lg-ui.js` overwrites the last result.
   Keep a dated list and show "Earlier results". Medium.
3. **Biological Age: what changed.** Show which markers moved the estimate between two tests, from the formula the
   app already uses. No new number. Small.
4. **Correct a sample date.** The function exists (`js/bloods-stage.js`) but there is no button. Small.
5. **Under-18s on the blood screens.** No age check exists there; an under-18 would be shown adult ranges and plan
   ideas. Add the gate and keep the urgent line. Small. **This is a safety gap and goes first if item 1 is blocked.**
6. **Muhammad contradicts the Genes screen.** The assistant still says "DNA coming soon" and promises trait reading
   (`js/muhammad-knowledge.js`, `js/brain-signals.js`). Make it match the live screen. Small.
7. **One Fitness Age record instead of two.** Pre-fill the Longevity form from the other screen; save nothing until the
   member taps Save. Medium.
8. **A spreadsheet file of confirmed blood results**, made on the phone. Small.
9. **One rule for "steady".** Two files disagree (5% and 2%). Needs a published source opened first. Medium.

### Wording and labelling faults found (to fix in the same branch)

- Words the app must not use, in text a member sees: "treat" in `js/bloodsplan-ui.js:215`, "Treatment" in
  `js/lg-ui.js:224`, "Treat this as a guide" in `js/vitals.js:358`.
- Wording that reads as a promise: `js/fitnessage.js:151` and `:153` ("Lower resting rates go with longer lives",
  "Cardio brings it down").
- Numbers with no source or [J] label beside them: `js/bloods-rules.js:31`, `:32`, `:37`; `js/bloodsplan.js:139`;
  `js/bloodread.js:553`; `js/fitnessage.js:126`, `:150-157`; `js/hormones.js:27`, `:120`; `js/longevity.js:51`.

### Modules with no unit test

`js/bloods-signup.js`, `js/bloodreport-ui.js`, `js/hormones-ui.js`; `js/bloodsplan-ui.js` has a browser test only.

## 4. Needs QK

- **A doctor's signature** on the 17 blood rules and 8 guards. Until then the plan from a report is information only.
- **A biochemist's check** of the typical ranges and urgent limits.
- **Real lab reports** (with consent) to measure how well reports are read and how often Biological Age can be worked out.
- **A lab partner** in Pakistan or the UAE, if members are to order tests from the app.
- **Genetics**: a partner, a legal check and a geneticist's review of the wording.
- **An Urdu reader** for the Longevity screens. None are translated.
- **A decision**: may Longevity results appear in the weekly report or reach the coach? Today they are kept private
  by a test (`tests/lg-privacy.test.mjs`).
