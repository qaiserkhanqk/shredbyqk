# Bloods: direction across uploads, plan record and retests

14 December 2026. For `trajectory()`, `trajectories()`, `planHistory()`, `retestList()` and `familyLink()` in
`js/bloodsplan.js`, shown by `js/bloods-ui.js`. Tests: `tests/bloods-trend.test.mjs`, `tests/family-5of5.test.mjs`.

## How this file was made

The one paper below was found in PubMed on 14 December 2026 and its details copied from PubMed's record. The rest of
this feature is arithmetic on the person's own results and is marked as convention or our judgement.

Marks: **[R]** the cited source says it · **[C]** convention · **[J]** our judgement.

## What "honest" means here

| Rule | Why | Mark |
|---|---|---|
| Direction is judged only against the range **the lab printed on the report** | Labs use different methods and ranges; the app's typical range is not the lab's | [C], and the app's existing rule "no lab range → no plan change" |
| No lab range on the latest result → "needs the lab's range", no improving or worsening | The same | [C] |
| Two results inside the range are "steady", however far apart | A move inside the reference range is not better or worse by itself | [J] |
| A small move is "steady" | Two results differ through ordinary biology and the lab's own measurement error. Fraser CG. Reference change values. Clin Chem Lab Med 2011;50(5):807-12. PMID 21958344. [doi:10.1515/CCLM.2011.733](https://doi.org/10.1515/CCLM.2011.733) | [R] for the idea |
| "Small" is 5% of the earlier value, for every marker | **Our judgement.** It is the line the brain's blood signal already used. It is NOT a reference change value: those differ by marker (a few per cent for sodium, tens of per cent for others) and must come from a clinician | [J] |
| From below the range to above it (or the reverse) is "changed side", for the doctor | Neither better nor worse | [J] |
| "Three results in a row" is said only when each step moved the same way | Plain counting | [C] |
| Female sex hormones taken in different cycle phases, and results taken at different times of day, are not compared | Their ranges depend on phase and time; the app already stores both | [C] |
| The app never forecasts a future value or date | With two or three points a forecast would be a guess | [J] |
| Worsening results say "worth showing your doctor" and nothing more | No cause is suggested | [C] |

## Plan record

`planHistory()` keeps, for each upload that changed something: the date, the sample date, what was added, what was
removed ("back in range" when that is why), and what was sent to the doctor. Sixty entries are kept [J]. It is built
from the same card the plan already makes, so it cannot disagree with the plan. It stays on the phone; the coach copy
is unchanged (it already carries the current changes).

## Retests

Dates come from the existing rule (`RETEST_WEEKS` in `js/bloods-rules.js`, 8 to 12 weeks, audited on 13 December; not
re-verified here). New: a retest whose date has passed is shown first on the Bloods screen and stays until a newer
result is saved. "If your doctor agrees" stays in the wording.

## Family link

`familyLink()` takes the family module's own output (which tests the family note suggests asking about) and adds
whether a result is saved and which way it is heading. `js/bloodsplan.js` never reads the family note itself, family
history alone never changes the bloods plan, and nothing here is synced.

## Iron

Ferritin's direction is described like any other marker. Nothing in the trend, the record or the retest list suggests
iron tablets or a dose (tested).

## Looked for and not found

- Per-marker reference change values in a form the app can use without a clinician choosing them. Needed to replace
  the 5% line.
- Evidence that showing people the direction of their results changes outcomes.

## 25 December 2026: one line for "about the same" everywhere

Found in the Longevity audit: the arrows beside a result ("about the same") used 2% of the earlier value, while the
"steady" rule above used 5%. A 3% move was "up" on one card and "steady" on the next. Both now read one constant,
`SAME_SHARE` in `js/bloods.js` (5%), through `sameAs()` and `moveDir()`. Readers: `js/bloods.js` (changed since your
last report), `js/bloods-ui.js` (the two arrows), `js/bloodreport.js`, `js/doctor-summary.js`, `js/bloodsplan.js`
(direction across uploads and the day plan's blood signal). Test: `tests/bloods-same.test.mjs`.

- **[R]** for the idea, unchanged: Fraser CG. Reference change values. Clin Chem Lab Med 2011;50(5):807-12. PMID 21958344.
  [doi:10.1515/CCLM.2011.733](https://doi.org/10.1515/CCLM.2011.733). The PubMed record was opened again on 25 December
  2026. Its abstract gives the method (a value per test from the lab's imprecision and the within-person variation); it
  gives no single percentage for every test.
- **[J]** for the number: 5% for every test is our judgement. 5% was kept over 2% because it claims a movement less
  often. It decides only the words "up", "down", "about the same" and "steady"; it never decides a band, an alert or a
  plan change. A per-test table from a clinician is still owed.

