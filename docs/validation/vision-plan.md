# Vision self-check: validation plan (default off)

Status: **plan only. Nothing is built, nothing is switched on, no data is collected.** Written 19 December 2026 for QK's final brief §3.
Owner sign-off needed before any collection: QK (sponsor), a UAE-licensed ophthalmologist or optometrist (clinical lead), a Pakistan-registered optometrist (regional lead), a statistician, and an ethics committee.

## 1. What the app does today

The Eye and ear symptoms screen asks questions only. It measures no visual acuity, no refraction and no eye health, and it must keep saying so. Urgent symptoms (sudden loss of sight, severe eye pain, new flashes or floaters, a shadow, a painful red eye) send the person to emergency or urgent eye care, whatever any future test shows.

## 2. What a future acuity test would have to prove

The question: does a QK phone acuity test agree with a standard chart closely enough, on the phones and people QK serves, to tell someone "see an optician" or "no sign of reduced acuity on this test"? Published smartphone acuity results (for example Peek Acuity, the ETDRS comparison in Bastawrous 2015, PubMed 26022921) **cannot be transferred**: a different app, display, optotype and population.

### 2.1 Reference standard
- ETDRS chart, logMAR scoring, letter-by-letter, at 4 m (or 3 m with correction), retro-illuminated, 85–120 cd/m² chart luminance.
- Measured by a trained examiner masked to the app result. Habitual correction recorded; pinhole acuity recorded when worse than 0.3 logMAR.

### 2.2 Controls the app must verify before any result is shown
| Control | How it is verified | Fail → |
|---|---|---|
| Optotype size | Per-model physical pixel pitch (device table, not CSS pixels); on-screen calibration against a credit-card-sized reference; letter height computed for each logMAR line | No test |
| Display scale | Zoom, text size and display-zoom settings read and corrected; refuses if unknown | No test |
| Distance | Measured each time (front camera face-size estimate checked against a tape measure in the study); allowed band ±10% [J] | Re-position |
| Lighting | Ambient light sensor where available; screen brightness fixed at maximum; glare instruction | Re-position |
| Monocular occlusion | Instruction plus camera check that one eye is covered; each eye tested separately | Repeat |
| Correction status | Asked each time (none / glasses / contacts, distance or reading) and stored with the result | Required |
| Optotypes | Tumbling E or Sloan letters, crowded, five per line, randomised; language-independent option for Urdu and Arabic readers | — |

### 2.3 Population and sampling
- Adults 18+ in the UAE and Pakistan, women ≥ 50% of the sample (QK's client base), Arabic, Urdu and English readers.
- Strata: age 18–39, 40–59, 60+; acuity better than 0.3, 0.3–0.6, worse than 0.6 logMAR (enrich the worse strata in eye clinics).
- Phones: at least the five most common models among QK users (iOS and Android), small and large screens.
- Exclusions: active eye infection or acute symptoms (referred, not tested), inability to give consent, cognitive impairment that prevents the task, under 18 (separate paediatric study if ever needed).

### 2.4 Sample size
Precision target: 95% limits of agreement within ±0.15 logMAR, and sensitivity for acuity worse than 0.3 logMAR estimated with a 95% CI half-width of no more than 0.08. Working figure: about 150 eyes with acuity worse than 0.3 and 300 with better, per phone class [J; statistician to confirm before collection].

### 2.5 Analysis (pre-registered before collection)
- Bland–Altman bias and 95% limits of agreement (app minus ETDRS, logMAR), overall and by phone, age, sex, language, correction and acuity band.
- Repeatability: test–retest on the same day and 1–14 days apart; coefficient of repeatability; learning effect between first and second runs.
- Classification at the referral line chosen **before** collection (e.g. worse than 0.3 logMAR): sensitivity, specificity, positive and negative predictive values with 95% CIs.
- **False reassurance**: the proportion of eyes worse than the referral line that the app would call "no sign of reduced acuity", with 95% CI; an acceptance limit is agreed before collection [J: proposed ≤ 5%].
- Failed and abandoned tests reported as their own outcome (rate, reason, subgroup); a failed test is never counted as a pass.

### 2.6 Acceptance gate
All of: limits of agreement within the target; false reassurance under the agreed limit in every subgroup with at least 30 eyes; failed-test rate under 10% [J]; clinical lead and regulator view (UAE MOHAP/DHA, and FDA if QK pursues it; see memory note on medical-device intent) obtained. Until then the switch stays off and the app keeps asking questions only.

## 3. What stays true whatever the result
- Symptom-based advice never depends on a test score.
- No acuity test replaces an eye examination (NEI: dilated eye exam).
- Translations and regional care routes are checked by qualified reviewers before launch.
