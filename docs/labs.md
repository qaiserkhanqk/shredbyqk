# Lab reports (blood tests)

Longevity → Blood tests. Code: `js/bloods.js` (tests, units, ranges, history), `js/bloodread.js` (reading a report's
text and its sample date), `js/bloodchart.js` (trend chart), `js/longevity-ui.js` (screen),
`native/ios/TextScanPlugin.swift` (reading the file on the iPhone; copy in `ios/App/App/`).

## Reading a report
- **iPhone app:** PDF (every page, up to 60) or photos (one per page, up to 60). A PDF page's own text layer is used
  first; Apple's text reader (Vision) only for scanned pages with no text. "Reading page 7 of 25" shows while it reads.
  Over 60 pages: the first 60 are read and the review says so.
- **Browser:** no reader (pdf.js is not bundled). The app says reading works in the iPhone app; results can be typed in.
- About 60 tests across full blood count, iron studies, vitamins (D, B12, folate), thyroid, lipids incl. ApoB, HbA1c /
  glucose / insulin, liver, kidney / eGFR, electrolytes, CRP / hs-CRP, sex hormones, cortisol, uric acid, magnesium,
  zinc and CK. Units are converted (mg/dL ↔ mmol/L, ng/mL ↔ nmol/L, …); the lab's printed range is kept and used.
- The sample date is found (collected / sample / specimen date first, then received, then report date; never a date of
  birth; day/month order as on UAE and Pakistani reports) and the person confirms it before saving.

## Repeat reports
Results are stored under the sample day. The same test on the same day with the same value is never saved twice; a
different value on the same day replaces the old one (corrected report). From the second report: "Changed since your
last report", and per test a chart with the lab's range shaded. Every result can be edited or removed.

## For other features (hair, skin, energy)
```js
import { latestBlood, latestBloodFrom } from './bloods.js';
latestBloodFrom(S, 'ferritin');   // or latestBlood(S.longevity.bloods, 'vitd', S.profile.sex)
// → { id, name, value, unit, at, date: '2026-11-12', lo, hi, where: 'below'|'within'|'above'|null } | null
```
`value` is in the stored unit (ferritin µg/L, vitamin D nmol/L, B12 pmol/L, folate nmol/L, zinc µmol/L). `lo`/`hi` are
the lab's printed range (null if none). Ids: see `MARKERS` in `js/bloods.js`. Wording: say "below your lab's range: a
pattern worth asking your doctor about"; never a diagnosis, cause or supplement advice.

## Not yet
Typical ranges and the urgent values for sodium, potassium, calcium and platelets are provisional until the clinical
team approves them. Tests Shred does not track are not listed on the review.
