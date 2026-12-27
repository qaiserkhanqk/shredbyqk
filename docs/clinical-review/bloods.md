# Clinical review pack: blood results

For: a doctor, clinical biochemist or licensed dietitian. One sitting.
Generated from the code by `tools/clinical-review-bloods.mjs`. Do not edit by hand.

## What you are signing

The app reads a member's blood report and compares each result with **the range printed by their own lab**.
For a result outside that range it can suggest changes to food, training, movement, and recovery and sleep.

Since 27 December 2026 the member can add some of these suggestions to their plan. The owner switched this on in
`js/bloods-switch.js`; QK states signed pages are held offline. Setting `on: false` there turns all of it off.
What was checked first, and which ideas were left off and why, is in `docs/clinical-review/bloods-switch.md`.

This sheet's own register, `REVIEWED` in `js/bloods-rules.js`, is a separate thing and is empty.
Only a real, named review may fill it: `{ by: 'name, registration', on: 'date' }` per rule id.

What stays on whatever you decide (safer by default):
- A result far outside range shows "see your doctor soon" and stops any training increase for 7 days, or until the member says a doctor has seen it.
- Thyroid, liver, kidney and testosterone results get "see your doctor" only. So do high iron, haemoglobin, vitamin D and B12, and low HbA1c, glucose and LDL.
- A result with no lab range printed gets no suggestion.
- Ferritin is reviewed privately and never produces a suggestion.
- A result over a year old gets no suggestion; a new test comes first.
- No medicine and no supplement dose is suggested here.

Labels: **[P]** a paper or guideline whose PubMed record was checked on 22 Dec 2026. **[J]** our judgement. Every [J] needs your decision.

## 1. Rules

One block per rule. "Member wording" is the exact text shown. "Plan change" is what would happen once approved.

### `hb.low.out`

- Marker: Haemoglobin, below the lab's range
- Member wording:
  - More iron-rich dishes: kaleji, palak gosht, qeema, cholay, daal with lemon or fruit on the side
  - One lighter day a week: one set fewer on the extra exercises
  - Keep an eye on tiredness: if you feel unusually tired or out of breath, ease off and tell your doctor
  - Ask your doctor about this result.
- Plan change once approved: food: ironFoods; training: lighterDay; recovery: watchFatigue
- Source: ironFoods: Food choice and amounts: coaching judgement. The cause of a low result is for a doctor to find (BSG 2021, PMID 34497146). | lighterDay: Coaching judgement. | watchFatigue: Safety line, coaching judgement.
- Re-test: 8 weeks after the sample [J]
- Status: not-reviewed
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `vitd.low.out`

- Marker: Vitamin D, below the lab's range
- Member wording:
  - Foods with some vitamin D: oily fish, eggs, and milk with added vitamin D
  - A little daylight on your arms most days, outside the hottest hours
  - If you are thinking about vitamin D supplements, talk to your doctor first.
  - Ask your doctor about this result.
- Plan change once approved: food: vitDFoods; movement: daylight
- Source: vitDFoods: Coaching judgement. Guidelines set no vitamin D target for healthy adults (Endocrine Society 2024, PMID 38828931). | daylight: Coaching judgement. Mind the heat and your skin.
- Re-test: 12 weeks after the sample [J]
- Status: not-reviewed
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `b12.low.out`

- Marker: Vitamin B12, below the lab's range
- Member wording:
  - Foods with B12: eggs, dahi, milk, fish and meat
  - If you are thinking about B12 supplements, talk to your doctor first.
  - Ask your doctor about this result.
- Plan change once approved: food: b12Foods
- Source: b12Foods: Low intake from food is a named reason for low B12 (Stabler 2013, PMID 23301732). The food list is coaching judgement.
- Re-test: 12 weeks after the sample [J]
- Status: not-reviewed
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `hba1c.high.out`

- Marker: HbA1c, above the lab's range
- Member wording:
  - Fewer sweets and sweet drinks: mithai, jalebi and sweet lassi less often
  - More oats, daal, chana and rajma
  - A 10-minute walk after your main meals
  - Two easy cardio sessions a week, at a pace where you can still talk
  - Ask your doctor about this result.
- Plan change once approved: food: lessSugar; food: fibreFoods; movement: walkAfterMeals; movement: easyCardio ×2/week
- Source: lessSugar: A lifestyle programme of food change, activity and weight loss cut new diabetes cases by 58% over about 3 years in adults at risk (PMID 11832527). The food list is coaching judgement. | fibreFoods: More fibre lowered HbA1c by about 0.2 points in 33 trials of adults with prediabetes or diabetes (meta-analysis, PMID 32142510). The food list is coaching judgement. | walkAfterMeals: Ten minutes after meals: coaching judgement. | easyCardio: Structured exercise lowered HbA1c by about 0.67 points in adults with type 2 diabetes (meta-analysis, PMID 21540423). Two easy sessions is coaching judgement.
- Re-test: 12 weeks after the sample [J]
- Status: not-reviewed
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `glucose.high.out`

- Marker: Fasting glucose, above the lab's range
- Member wording:
  - Fewer sweets and sweet drinks: mithai, jalebi and sweet lassi less often
  - More oats, daal, chana and rajma
  - A 10-minute walk after your main meals
  - Two easy cardio sessions a week, at a pace where you can still talk
  - Ask your doctor about this result.
- Plan change once approved: food: lessSugar; food: fibreFoods; movement: walkAfterMeals; movement: easyCardio ×2/week
- Source: lessSugar: A lifestyle programme of food change, activity and weight loss cut new diabetes cases by 58% over about 3 years in adults at risk (PMID 11832527). The food list is coaching judgement. | fibreFoods: More fibre lowered fasting glucose by about 0.6 mmol/L in 34 trials of adults with prediabetes or diabetes (meta-analysis, PMID 32142510). The food list is coaching judgement. | walkAfterMeals: Ten minutes after meals: coaching judgement. | easyCardio: Structured exercise lowered HbA1c by about 0.67 points in adults with type 2 diabetes (meta-analysis, PMID 21540423). Two easy sessions is coaching judgement.
- Re-test: 10 weeks after the sample [J]
- Status: not-reviewed
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `ldl.high.out`

- Marker: LDL cholesterol, above the lab's range
- Member wording:
  - Less ghee and fried food: paratha, puri, pakoray and samosay less often
  - Oily fish twice a week
  - More oats, daal, chana and rajma
  - Two easy cardio sessions a week, at a pace where you can still talk
  - Ask your doctor about this result.
- Plan change once approved: food: lessFried; food: oilyFish; food: fibreFoods; movement: easyCardio ×2/week
- Source: lessFried: Swapping saturated fat for unsaturated fat improved blood fats in 60 trials (meta-analysis, PMID 12716665). The food list is coaching judgement. | oilyFish: Twice a week: coaching judgement. Eating pattern and heart health: PREDIMED trial (PMID 29897866), a Spanish study. | fibreFoods: Soluble fibre lowers LDL a little: about 0.13 mmol/L from three bowls of oatmeal a day (meta-analysis, PMID 9925120). | easyCardio: Regular activity helps cholesterol levels (review of 13 studies, PMID 24174305). Two easy sessions is coaching judgement.
- Re-test: 12 weeks after the sample [J]
- Status: not-reviewed
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `hdl.low.out`

- Marker: HDL cholesterol, below the lab's range
- Member wording:
  - Oily fish twice a week
  - Less ghee and fried food: paratha, puri, pakoray and samosay less often
  - Two easy cardio sessions a week, at a pace where you can still talk
- Plan change once approved: food: oilyFish; food: lessFried; movement: easyCardio ×2/week
- Source: oilyFish: Oily fish raised HDL a little in 14 trials: 0.06 mmol/L (meta-analysis, PMID 28992469). Twice a week is coaching judgement. | lessFried: Coaching judgement. Lipid goals depend on your overall risk, which a doctor works out (ACC/AHA 2026, doi:10.1016/j.jacc.2025.11.016). | easyCardio: Structured exercise lowered HbA1c by about 0.67 points in adults with type 2 diabetes (meta-analysis, PMID 21540423). Two easy sessions is coaching judgement.
- Re-test: 12 weeks after the sample [J]
- Status: not-reviewed
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `tg.high.out`

- Marker: Triglycerides, above the lab's range
- Member wording:
  - Fewer sweets and sweet drinks: mithai, jalebi and sweet lassi less often
  - Oily fish twice a week
  - Less ghee and fried food: paratha, puri, pakoray and samosay less often
  - A 10-minute walk after your main meals
  - Two easy cardio sessions a week, at a pace where you can still talk
  - Ask your doctor about this result.
- Plan change once approved: food: lessSugar; food: oilyFish; food: lessFried; movement: walkAfterMeals; movement: easyCardio ×2/week
- Source: lessSugar: More carbohydrate in place of fat raised triglycerides in 60 trials (meta-analysis, PMID 12716665). The food list is coaching judgement. | oilyFish: Oily fish lowered triglycerides a little in 14 trials: 0.11 mmol/L (meta-analysis, PMID 28992469). Twice a week is coaching judgement. | lessFried: Coaching judgement. Lipid goals depend on your overall risk, which a doctor works out (ACC/AHA 2026, doi:10.1016/j.jacc.2025.11.016). | walkAfterMeals: Ten minutes after meals: coaching judgement. | easyCardio: Regular activity helps blood fats (review of 13 studies, PMID 24174305). Two easy sessions is coaching judgement.
- Re-test: 12 weeks after the sample [J]
- Status: not-reviewed
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `crp.high.out`

- Marker: CRP, above the lab's range
- Member wording:
  - A deload check once a week: if you feel run-down, take that session lighter
  - Sleep target up: aim for about 30 minutes more in bed each night
  - Oily fish twice a week
  - Less ghee and fried food: paratha, puri, pakoray and samosay less often
  - If it is still raised on a retest, talk to your doctor.
- Plan change once approved: training: deloadCheck; recovery: sleepUp; food: oilyFish; food: lessFried
- Source: deloadCheck: Coaching judgement. CRP is read on two samples two weeks apart (CDC/AHA 2003, PMID 12551878). | sleepUp: Coaching judgement. | oilyFish: Twice a week: coaching judgement. Eating pattern and heart health: PREDIMED trial (PMID 29897866), a Spanish study. | lessFried: Coaching judgement. Lipid goals depend on your overall risk, which a doctor works out (ACC/AHA 2026, doi:10.1016/j.jacc.2025.11.016).
- Re-test: 8 weeks after the sample [J]
- Status: not-reviewed
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `omega3.low.out`

- Marker: Omega-3 index, below the lab's range
- Member wording:
  - Oily fish twice a week
  - If you are thinking about omega-3 supplements, talk to your doctor first.
- Plan change once approved: food: oilyFish
- Source: oilyFish: People who ate more fish had a higher omega-3 index (two surveys, PMID 30773210). A link, not proof.
- Re-test: 12 weeks after the sample [J]
- Status: not-reviewed
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### Doctor-only rules (no plan change, now or after approval)

| Rule id | Marker | When | Member wording |
|---|---|---|---|
| `ferritin` | Ferritin | any result | Private review only. No suggestion is made from ferritin. |
| `hb.high.doctor` | Haemoglobin | above the lab's range | Please see your doctor about this result. |
| `vitd.high.doctor` | Vitamin D | above the lab's range | Please see your doctor about this result. |
| `b12.high.doctor` | Vitamin B12 | above the lab's range | Please see your doctor about this result. |
| `hba1c.low.doctor` | HbA1c | below the lab's range | Please see your doctor about this result. |
| `glucose.low.doctor` | Fasting glucose | below the lab's range | Please see your doctor about this result. |
| `ldl.low.doctor` | LDL cholesterol | below the lab's range | Please see your doctor about this result. |
| `hdl.high.doctor` | HDL cholesterol | above the lab's range | Please see your doctor about this result. |
| `tg.low.doctor` | Triglycerides | below the lab's range | Please see your doctor about this result. |
| `crp.low.doctor` | CRP | below the lab's range | Please see your doctor about this result. |
| `omega3.high.doctor` | Omega-3 index | above the lab's range | Please see your doctor about this result. |
| `tsh.low.doctor` | TSH | below the lab's range | Please see your doctor about this result. |
| `tsh.high.doctor` | TSH | above the lab's range | Please see your doctor about this result. |
| `alt.low.doctor` | ALT | below the lab's range | Please see your doctor about this result. |
| `alt.high.doctor` | ALT | above the lab's range | Please see your doctor about this result. |
| `ast.low.doctor` | AST | below the lab's range | Please see your doctor about this result. |
| `ast.high.doctor` | AST | above the lab's range | Please see your doctor about this result. |
| `creat.low.doctor` | Creatinine | below the lab's range | Please see your doctor about this result. |
| `creat.high.doctor` | Creatinine | above the lab's range | Please see your doctor about this result. |
| `egfr.low.doctor` | eGFR | below the lab's range | Please see your doctor about this result. |
| `egfr.high.doctor` | eGFR | above the lab's range | Please see your doctor about this result. |
| `testo.low.doctor` | Testosterone | below the lab's range | Please see your doctor about this result. |
| `testo.high.doctor` | Testosterone | above the lab's range | Please see your doctor about this result. |

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## 2. Numbers the rules use

| Rule | Fallback range (information only) | Preferred band (described, never acted on) | "See a doctor soon" line | Re-test |
|---|---|---|---|---|
| `ferritin` | [J] Typical 30–300 men, 15–150 women µg/L. Cut-offs differ between WHO, gut and sports sources (WHO 2020 ferritin guideline; BSG 2021, PMID 34497146). Private review only; no suggestion. | none | none | none |
| `hb` | [J] Typical 130–170 men, 120–150 women g/L. | [J] Within 10 g/L of the lab range's low end. | [J] Under 100 g/L (rule); under 70 g/L "today" (js/bloods.js). | [J] 8 weeks. |
| `vitd` | [J] 50–250 nmol/L. The 2011 and 2024 Endocrine Society guidelines disagree; the 2024 one sets no target for healthy adults (PMID 38828931; 2011: PMID 21646368). | [J] 75–150 nmol/L. | [J] Over 375 nmol/L "today" (js/bloods.js). | [J] 12 weeks. |
| `b12` | [J] Typical 148–664 pmol/L. NICE NG239 says to use the local lab's own thresholds (seen in search only). | [J] 221 pmol/L and above. | none | [J] 12 weeks. |
| `hba1c` | [P] Up to 6.4%: the range doctors call prediabetes is 5.7–6.4% (ADA Standards of Care 2026, PMID 41358893; table read from a summary). | [P] Up to 5.6% (below the ADA 5.7% line, PMID 41358893). | [J] Over 9%. | [J] 12 weeks. |
| `glucose` | [P] Fasting 3.9–6.9 mmol/L: the range doctors call prediabetes is 5.6–6.9 mmol/L, 100–125 mg/dL (ADA 2026, PMID 41358893). | [P] 3.9–5.5 mmol/L (below the ADA 100 mg/dL line). | [J] Over 11 mmol/L (rule); under 2.8 or over 22 mmol/L "today" (js/bloods.js). | [J] 10 weeks. |
| `ldl` | [J] Typical up to 3.4 mmol/L. Guideline goals depend on risk tier, not one number (ACC/AHA 2026, doi:10.1016/j.jacc.2025.11.016). | [J] Up to 3.0 mmol/L. | [J] 4.9 mmol/L and above: "book a doctor soon" (js/bloods.js). | [J] 12 weeks. |
| `hdl` | [P] From 1.0 mmol/L men, 1.3 mmol/L women (harmonised metabolic syndrome statement, Alberti 2009, PMID 19805654). | [J] From 1.2 men, 1.5 women mmol/L. | none | [J] 12 weeks. |
| `tg` | [P] Up to 1.7 mmol/L, 150 mg/dL (Alberti 2009, PMID 19805654). A non-fasting sample is acceptable (PMID 27122601). | [J] Up to 1.5 mmol/L. | [J] Over 5.6 mmol/L (rule); over 10 mmol/L "today" (js/bloods.js). | [J] 12 weeks. |
| `crp` | [P] hs-CRP up to 3 mg/L; bands under 1, 1 to 3, over 3 mg/L on two samples two weeks apart (CDC/AHA 2003, PMID 12551878). Standard CRP up to 5 mg/L is judgement. | [P] hs-CRP under 1 mg/L (PMID 12551878). | [J] Over 10 mg/L: likely infection or injury; repeat and see a doctor. | [J] 8 weeks. |
| `omega3` | [J] Index 4% and above. | [J] 8% and above. | none | [J] 12 weeks. |
| `tsh` | [J] Typical 0.4–4.0 mIU/L. TSH is the first thyroid test; decisions are for a clinician (ATA 2014, PMID 25266247). | none | [J] Under 0.1 or over 10 mIU/L. | [J] 10 weeks. |
| `alt` | [J] Typical up to 40 U/L. A mildly raised result is repeated and read in context (ACG 2017, PMID 27995906; BSG 2018, PMID 29122851). Heavy weight training can raise it for 7 days (PMID 17764474). | none | [J] Over 3 times the range's top. | [J] 10 weeks. |
| `ast` | [J] Typical up to 40 U/L. Same sources as ALT. | none | [J] Over 3 times the range's top. | [J] 10 weeks. |
| `creat` | [J] Typical 60–110 men, 45–90 women µmol/L. Kidney function is estimated from creatinine without a race term (CKD-EPI 2021, PMID 34554658). | none | none | [J] 10 weeks. |
| `egfr` | [P] 60 and above; long-term kidney disease needs a low result for over 3 months (KDIGO 2024, PMID 38490803). | none | [J] Under 30 (rule); under 15 "today" (js/bloods.js). | [J] 10 weeks. |
| `testo` | [J] Typical 8.6–29 nmol/L men. Never graded from one result: low testosterone needs symptoms plus repeated low morning levels (Endocrine Society 2018, PMID 29562364). | none | none | [J] 10 weeks. |

Notes: `hba1c`: HbA1c can mislead when haemoglobin or red-cell results are out of range (PMID 25994072).

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## 3. "Go to a doctor today" lines (js/bloods.js)

All [J]. A doctor must write and sign this list.

| Marker | Line |
|---|---|
| Fasting glucose (`glucose`) | today if under 2.9973357015985793; today if over 22 mmol/L |
| Glucose (fasting not stated) (`rglucose`) | today if under 2.9973357015985793; today if over 22 mmol/L |
| LDL cholesterol (`ldl`) | book soon if 4.9 or over mmol/L |
| Triglycerides (`tg`) | today if over 10 mmol/L |
| Vitamin D (25-OH) (`vitd`) | today if over 375 nmol/L |
| Haemoglobin (`hb`) | today if under 70 g/L |
| Platelets (`plt`) | today if under 20 ×10⁹/L |
| ALT (`alt`) | book soon if over 5 times the range's top U/L |
| AST (`ast`) | book soon if over 5 times the range's top U/L |
| eGFR (`egfr`) | today if under 15; book soon if under 30 mL/min/1.73m² |
| Sodium (`na`) | today if under 120; today if over 160 mmol/L |
| Potassium (`k`) | today if under 2.5; book soon if 6 or over mmol/L |
| Calcium (total) (`ca`) | today if under 1.6; today if over 3.5 mmol/L |

Member wording, today: "This [marker] result is far outside the usual range. Contact a doctor or go to an emergency department today, and take the report with you. If you feel unwell, call an ambulance (998 in the UAE, 1122 in Pakistan)."
Member wording, soon: "This [marker] result is well outside your lab's range. Book a doctor's appointment soon to go through it."

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## 4. Typical adult ranges (js/bloods.js)

Shown as "typical" for information when a report prints no range. They never start a suggestion. All [J]: no source is recorded per range. A biochemist should replace or sign each one.

| Marker | Unit | Typical range |
|---|---|---|
| HbA1c | % | 4–5.6 |
| Fasting glucose | mmol/L | 3.9–5.5 |
| Glucose (fasting not stated) | mmol/L | 3.9–7.8 |
| Insulin (fasting not stated) | mIU/L | none |
| Insulin (fasting) | mIU/L | 2.6–24.9 |
| Insulin (not fasting) | mIU/L | none |
| Total cholesterol | mmol/L | –5.2 |
| LDL cholesterol | mmol/L | –3.4 |
| HDL cholesterol | mmol/L | men 1–; women 1.3– |
| Non-HDL cholesterol | mmol/L | –4 |
| Triglycerides | mmol/L | –1.7 |
| Omega-3 index | % | 4– |
| ApoB | g/L | –1.3 |
| Vitamin D (25-OH) | nmol/L | 50–125 |
| Vitamin B12 | pmol/L | 148–664 |
| Folate | nmol/L | 7–45 |
| Magnesium | mmol/L | 0.7–1 |
| Zinc | µmol/L | 11–24 |
| Ferritin | µg/L | men 30–300; women 15–150 |
| Iron (serum) | µmol/L | 10–30 |
| TIBC | µmol/L | 45–72 |
| Transferrin saturation | % | 20–50 |
| Transferrin | g/L | 2–3.6 |
| Haemoglobin | g/L | men 130–170; women 120–150 |
| White cells (WBC) | ×10⁹/L | 4–11 |
| Red cells (RBC) | ×10¹²/L | men 4.5–5.9; women 3.8–5.2 |
| Haematocrit | % | men 40–52; women 36–46 |
| MCV | fL | 80–100 |
| MCH | pg | 27–33 |
| MCHC | g/L | 320–360 |
| RDW | % | 11.5–14.5 |
| Platelets | ×10⁹/L | 150–400 |
| Neutrophils (count) | ×10⁹/L | 2–7.5 |
| Lymphocytes (count) | ×10⁹/L | 1–4 |
| Lymphocytes (%) | % | 20–40 |
| TSH | mIU/L | 0.4–4 |
| Free T4 | pmol/L | 12–22 |
| Free T3 | pmol/L | 3.1–6.8 |
| ALT | U/L | –40 |
| AST | U/L | –40 |
| Alkaline phosphatase (ALP) | U/L | 30–130 |
| GGT | U/L | men –60; women –40 |
| Bilirubin (total) | µmol/L | –21 |
| Albumin | g/L | 35–50 |
| Total protein | g/L | 60–80 |
| Creatinine | µmol/L | men 60–110; women 45–90 |
| eGFR | mL/min/1.73m² | 60– |
| Urea | mmol/L | 2.5–7.8 |
| Urea nitrogen (BUN) | mmol/L | 2.5–7.1 |
| Uric acid | µmol/L | men 200–430; women 140–360 |
| Sodium | mmol/L | 135–145 |
| Potassium | mmol/L | 3.5–5.1 |
| Chloride | mmol/L | 98–107 |
| Bicarbonate | mmol/L | 22–29 |
| Calcium (total) | mmol/L | 2.15–2.6 |
| Phosphate | mmol/L | 0.8–1.5 |
| CRP | mg/L | –5 |
| hs-CRP | mg/L | –3 |
| CK (creatine kinase) | U/L | men –300; women –200 |
| Testosterone (total) | nmol/L | men 8.6–29; women 0.3–2.4 |
| Free testosterone | pmol/L | men 170–700; women none (lab range only) |
| SHBG | nmol/L | men 18–54; women 26–110 |
| Oestradiol | pmol/L | men 40–160; women none (lab range only) |
| Progesterone | nmol/L | men 0.2–1.4; women none (lab range only) |
| LH | IU/L | men 1.7–8.6; women none (lab range only) |
| FSH | IU/L | men 1.5–12.4; women none (lab range only) |
| AMH | pmol/L | none |
| Prolactin | mIU/L | men 86–324; women 102–496 |
| Cortisol | nmol/L | none |
| DHEA-S | µmol/L | none |

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## 5. Condition and medicine guards

A guard can only hold a suggestion behind "ask first" or add a caution. It stays in force after a rule is approved. All [J].

### `g-pregnant`

- Applies when the member has declared: pregnant
- Levers: food, training, movement, recovery
- Effect: holds the suggestion (never joins the plan while declared)
- Member wording: Pregnant or breastfeeding: blood ranges and needs are different. Take this report to your doctor or midwife before changing food or training.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-pregnant-liver`

- Applies when the member has declared: pregnant
- Levers: food · actions: ironFoods, b12Foods
- Effect: holds the suggestion (never joins the plan while declared)
- Member wording: Leave out kaleji (liver) while pregnant: it is very high in vitamin A. Ask your doctor or midwife about iron and B12.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-kidney`

- Applies when the member has declared: kidney
- Levers: food
- Effect: holds the suggestion (never joins the plan while declared)
- Member wording: Kidney condition: food changes need your kidney doctor or dietitian first.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-liver`

- Applies when the member has declared: liver
- Levers: food
- Effect: holds the suggestion (never joins the plan while declared)
- Member wording: Liver condition: check food changes with your doctor or dietitian first.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-heart`

- Applies when the member has declared: heart, bpMeds, betaBlockers
- Levers: training, movement · actions: easyCardio
- Effect: holds the suggestion (never joins the plan while declared)
- Member wording: Heart or blood pressure condition: agree any new cardio with your doctor first.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-sugar-meds`

- Applies when the member has declared: meds, diabetes, insulin, sulfonylurea
- Levers: food, movement · rules: hba1c, glucose, tg
- Effect: holds the suggestion (never joins the plan while declared)
- Member wording: You told us about a regular medicine or diabetes. If you take anything for blood sugar, eating less sugar or moving more can drop your sugar too far: agree changes with your doctor first.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-kidney-result`

- Applies when the member has declared: kidneyResult
- Levers: food
- Effect: holds the suggestion (never joins the plan while declared)
- Member wording: Your kidney result needs a doctor to look at it first. Food changes wait until then.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-warfarin`

- Applies when the member has declared: warfarin
- Levers: food
- Effect: holds the suggestion (never joins the plan while declared)
- Member wording: You take warfarin: a change in food can change how it works. Ask your doctor or clinic first.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-gout`

- Applies when the member has declared: gout
- Levers: food · actions: ironFoods, oilyFish, b12Foods, vitDFoods
- Effect: holds the suggestion (never joins the plan while declared)
- Member wording: You told us about gout: some fish and meat, kaleji above all, can set it off. Ask your doctor first.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-gut`

- Applies when the member has declared: gut, coeliac, ibs
- Levers: food · actions: fibreFoods
- Effect: holds the suggestion (never joins the plan while declared)
- Member wording: You told us about a digestive condition: more oats, daal and beans may not suit you. Ask your doctor or dietitian first.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-eating`

- Applies when the member has declared: eatingHistory
- Levers: food · actions: lessFried, lessSugar
- Effect: holds the suggestion (never joins the plan while declared)
- Member wording: The app does not suggest cutting foods for you. Talk to your doctor or dietitian.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-sun-meds`

- Applies when the member has declared: meds
- Levers: movement · actions: daylight
- Effect: holds the suggestion (never joins the plan while declared)
- Member wording: Some medicines make skin burn more easily. Ask your doctor or pharmacist before more sun.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-meds`

- Applies when the member has declared: meds, thyroidMeds, bpMeds, betaBlockers
- Levers: food, training, movement, recovery
- Effect: caution line only
- Member wording: Never stop or change a medicine because of this page. Your doctor reads the result with your medicine in mind.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `g-veg`

- Applies when the member has declared: veg
- Levers: food · actions: ironFoods, oilyFish, b12Foods, vitDFoods
- Effect: caution line only
- Member wording: You eat vegetarian or vegan: skip the meat and fish options. A dietitian can advise on other sources.
- Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## 6. Why each action is suggested

| Action | Lever | Member "why" | Source |
|---|---|---|---|
| `ironFoods` | food | Food is the everyday source of iron. Vitamin C with the meal helps; tea or coffee with the meal gets in the way. | [J] Food choice and amounts: coaching judgement. The cause of a low result is for a doctor to find (BSG 2021, PMID 34497146). |
| `oilyFish` | food | Oily fish is the main food source of omega-3 fats. | [J] Twice a week: coaching judgement. Eating pattern and heart health: PREDIMED trial (PMID 29897866), a Spanish study. |
| `lessFried` | food | Fried food and ghee add a lot of saturated fat and calories. | [J] Coaching judgement. Lipid goals depend on your overall risk, which a doctor works out (ACC/AHA 2026, doi:10.1016/j.jacc.2025.11.016). |
| `fibreFoods` | food | Oats, daal and beans carry soluble fibre. | [P] Soluble fibre lowers LDL a little: about 0.13 mmol/L from three bowls of oatmeal a day (meta-analysis, PMID 9925120). |
| `lessSugar` | food | Sweet drinks and sweets raise blood sugar quickly. | [P] A lifestyle programme of food change, activity and weight loss cut new diabetes cases by 58% over about 3 years in adults at risk (PMID 11832527). The food list is coaching judgement. |
| `vitDFoods` | food | A few foods carry some vitamin D. | [J] Coaching judgement. Guidelines set no vitamin D target for healthy adults (Endocrine Society 2024, PMID 38828931). |
| `b12Foods` | food | B12 comes from animal foods and fortified foods. | [P] Low intake from food is a named reason for low B12 (Stabler 2013, PMID 23301732). The food list is coaching judgement. |
| `lighterDay` | training | Low haemoglobin can make hard sessions feel harder. | [J] Coaching judgement. |
| `deloadCheck` | training | Hard training can raise this marker for a few days. | [J] Coaching judgement. CRP is read on two samples two weeks apart (CDC/AHA 2003, PMID 12551878). |
| `easyCardio` | movement | Regular activity helps the body handle sugar and fats. | [P] Structured exercise lowered HbA1c by about 0.67 points in adults with type 2 diabetes (meta-analysis, PMID 21540423). Two easy sessions is coaching judgement. |
| `walkAfterMeals` | movement | Moving after a meal uses some of the sugar from it. | [J] Ten minutes after meals: coaching judgement. |
| `daylight` | movement | Skin makes vitamin D in sunlight. | [J] Coaching judgement. Mind the heat and your skin. |
| `sleepUp` | recovery | Short sleep and raised CRP are often seen together. | [J] Coaching judgement. |
| `watchFatigue` | recovery | Unusual tiredness or breathlessness with a low result is a reason to see a doctor sooner. | [J] Safety line, coaching judgement. |

## 7. Other judgement calls

- Trend wording: [J] "Steady" means within 5% for every marker. Real within-person variation differs by marker (EFLM database, PMID 29222339); a per-marker table is still to build.
- The line members read: "These suggestions join your plan once a clinician has reviewed the rules. Until then they are ideas to discuss with your doctor or dietitian."
- Since 23 Dec 2026 the app asks about fasting, hard training, illness and biotin before a report is read (section 8).

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## 8. Questions about the sample (js/bloods-context.js)

Asked once per blood sample, before ideas for sugar, fats and CRP are shown. Safer by default and live now: an answer can only hold an idea or add a caution. It never adds an idea and never removes a doctor line. A "see your doctor soon" result is shown whatever the answers.

| Question | Member "why" | Source |
|---|---|---|
| Did you fast for 8 hours or more before the sample? | Food changes sugar and fat results for some hours. | [J] Eight hours: the usual lab instruction for a fasting sample. Non-fasting fats are acceptable (PMID 27122601). |
| Hard training in the 7 days before? | Hard training can raise liver and muscle results for a week. | [P] Heavy weight training raised AST, ALT and CK for at least 7 days in healthy men (PMID 17764474). |
| Unwell, or an infection or injury, in the 2 weeks before? | Being unwell raises inflammation results and can hide low iron. | [P] CRP over 10 mg/L is repeated when well, two samples two weeks apart (PMID 12551878). Ferritin rises with inflammation (WHO 2020). |
| Biotin in the 2 days before? It is in many hair, skin and nail supplements. | Biotin can make thyroid tests read wrong on some lab machines. | [P] Biotin 5 to 10 mg a day changed thyroid results for 8 hours to 2 days on two of three lab machines (PMID 32118725). |

What each answer does:

| Test | Question | Ideas wait until answered | Answer → member wording |
|---|---|---|---|
| `glucose` | fasted | yes | **no** holds the ideas: This sample was not fasting, so it cannot be read as a fasting glucose. Repeat it after an 8-hour fast, or ask your doctor about HbA1c. **unsure** holds the ideas: You are not sure this sample was fasting. Repeat it after an 8-hour fast before changing anything. |
| `insulin` | fasted | no | **no** adds: Insulin is read on a fasting sample. This one may not have been. **unsure** adds: Insulin is read on a fasting sample. This one may not have been. |
| `rinsulin` | fasted | no | **yes** adds: This insulin was not a fasting sample. It cannot be read as a fasting insulin. **no** adds: This insulin was not a fasting sample. It cannot be read as a fasting insulin. **unsure** adds: This insulin was not a fasting sample. It cannot be read as a fasting insulin. |
| `tg` | fasted | yes | **no** adds: Not a fasting sample. That is acceptable for fats, but triglycerides can read higher after a meal. |
| `crp` | ill | yes | **yes** holds the ideas: You were unwell near this sample. CRP rises with any infection or injury. Repeat it when you are well before changing anything. **unsure** adds: CRP rises with any infection or injury. If you were unwell, repeat it when you are well. |
| `ferritin` | ill | no | **yes** adds: You were unwell near this sample. Ferritin rises with illness, so it can look normal when iron is low. Ask your doctor. |
| `alt` | training | no | **yes** adds: You trained hard in the week before. That can raise ALT for 7 days or more. Tell your doctor, and repeat after an easy week. |
| `ast` | training | no | **yes** adds: You trained hard in the week before. That can raise AST for 7 days or more. Tell your doctor, and repeat after an easy week. |
| `ck` | training | no | **yes** adds: You trained hard in the week before. That can raise CK for 7 days or more. Tell your doctor, and repeat after an easy week. |
| `tsh` | biotin | no | **yes** adds: You took biotin near this sample. It can make TSH read falsely low on some lab machines. Tell your doctor, and repeat after 2 days without it. |
| `ft4` | biotin | no | **yes** adds: You took biotin near this sample. It can make free T4 read falsely high on some lab machines. Tell your doctor. |
| `ft3` | biotin | no | **yes** adds: You took biotin near this sample. It can make free T3 read falsely high on some lab machines. Tell your doctor. |
| `hscrp` | ill | yes | **yes** holds the ideas: You were unwell near this sample. CRP rises with any infection or injury. Repeat it when you are well before changing anything. **unsure** adds: CRP rises with any infection or injury. If you were unwell, repeat it when you are well. |
| `hba1c` | not asked: worked out from the same sample | no | Haemoglobin, MCV, MCH or RDW outside its lab range adds: Your haemoglobin or red-cell results are outside the lab range. HbA1c can mislead then. Ask your doctor which sugar test to trust. [P] PMID 25994072 |

Also: Biological Age is not shown for a sample taken when unwell or after a hard training week.
Judgement to confirm [J]: "2 weeks" for illness, "8 hours" for fasting, "2 days" for biotin, and asking only about samples from the last 120 days.

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

<!-- layer2:start (generated by tools/bloods-coverage.mjs; do not edit by hand) -->

## 9. Insulin: three states (js/bloods.js, js/bloodread.js) — 23 Dec 2026

A row printed just "Insulin" is no longer read as a fasting insulin. Live now; cautious (it only withholds a reading).

| Marker id | Member name | When the reader picks it | Typical range kept |
|---|---|---|---|
| `finsulin` | Insulin (fasting) | the row itself says fasting | 2.6–24.9 mIU/L [J] |
| `rinsulin` | Insulin (not fasting) | the row itself says random, non-fasting, post-prandial or timed after food | none: read against the lab's printed range only |
| `insulin` | Insulin (fasting not stated) | the row says neither; also every record saved before 23 Dec 2026 | none: read against the lab's printed range only |

- For `insulin`, only the member's own answer "yes" to the fasting question about that sample settles it as fasting. Nothing else does.
- There is no plan rule for any insulin marker. A future fasting-insulin rule may read `finsulin`, or `insulin` with her "yes", and nothing else (`insulinState`).
- [J] to confirm: the 2.6–24.9 mIU/L typical range for a fasting sample, and the words the reader accepts as "not fasting".

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## 10. Tests: no default list (js/bloods-tests.js) — 23 Dec 2026

Withdrawn: the nine-test core panel for everyone, testosterone and SHBG for every man, prolactin and an optional timed progesterone for every woman, fasting insulin for a fat-loss goal from age 35 and for PMOS, Free T4 for a thyroid tick, "repeat due" tests on a fixed 8 to 12 week date.
A test is now listed only when the member says her clinician requested it, or as a "worth discussing" point below.

| Point id | Tier | Live? | Shown when | Member reason | "Could it change anything?" | Basis |
|---|---|---|---|---|---|---|
| `d-repeat` | cautious | yes | her latest result for that test is outside her own lab's printed range | Your last result was outside your lab's range. | A repeat can show if it has moved. Your clinician decides if and when. | [J] coaching judgement: a result outside the lab's own range is worth raising with the clinician who ordered it. No interval is set. |
| `d-thyroid` | prescriptive | no: preview only until reviewed | a declared thyroid condition → TSH | You told us about a thyroid condition. | Your clinician uses it to check your care. The app does not change your plan from it. | [J] no interval or panel is implied; [Q] for the reviewer: is a prompt needed at all when she is already under care? |
| `d-heavy-periods` | prescriptive | no: preview only until reviewed | heavy periods logged, and not pregnant, postpartum or breastfeeding → CBC | You logged heavy periods. | A low blood count is one for your doctor. The app does not change your plan from the test alone. | [Q] NICE NG88 (heavy menstrual bleeding) is understood to advise a full blood count and no routine ferritin: section and current version to be checked by the reviewer before this is switched on. |
| `d-plant-b12` | prescriptive | no: preview only until reviewed | a vegan diet in her profile → Vitamin B12 | You eat little or no animal food. | A low result could change your food suggestions. | [J] B12 comes almost only from animal foods and fortified foods; whether to test is a clinical decision. |

Timing lines, shown only for a test she says was requested. Each is a question for the lab or her clinician; none tells her to fast, to stop a medicine or supplement, or to test on a cycle day:

- `fast`: Ask the lab if you need to fast for this test, and for how long.
- `time`: Ask what time of day the sample should be taken.
- `cycle`: Ask your clinician which day of your cycle to test.
- `set`: Your clinician or midwife sets the timing for this test.
- `meds`: Tell the lab about every medicine and supplement you take. Do not stop any for a test unless your clinician says so.
- `lab`: Confirm the details with the lab before you go.

"What should I bring?" groups: Already available · Requested by my clinician · Worth discussing · No further information needed. Notes shown with it: "One blood draw can cover several tests." "A complete blood count does not include hormones." "Some tests need a set time, another kind of sample or a second visit." "Ask only for results that could change a decision. More tests are not better."

While pregnant, after a birth, breastfeeding, or with the older unclear "pregnant or breastfeeding" tick: no cycle-day line, no optional reproductive-hormone point, and requested tests are headed "Ordered by my clinician or midwife". The weekly "Have a blood report?" reminder is not shown.

- [Q] for the reviewer: should `d-thyroid`, `d-heavy-periods` and `d-plant-b12` exist at all? Each proposes a test she has not had. They stay off until signed.
- [J] to confirm: `d-repeat` sets no interval and names no cause.

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## 11. Life stage at sample collection (js/bloods-stage.js) — 23 Dec 2026

Her answer about each sample ("When this sample was taken, were you:" None of these / Pregnant / Gave birth in the year before / Breastfeeding / I don't know), kept apart from her stage today. Never worked out from today's stage, dates or values. All three rules are cautious and live: they only hold a reading or a suggestion. An urgent line is shown whatever the answer.

| Rule id | Tier | What it does | Member wording |
|---|---|---|---|
| `s-collection-stage` | cautious [J] | A sample taken while pregnant, within a year after a birth or while breastfeeding: no ordinary adult range is applied to reproductive hormones, and no result from it starts a plan change. | Taken while pregnant, after a birth or breastfeeding. Usual adult ranges do not apply. Your clinician reads this result. |
| `s-collection-unknown` | cautious [J] | Stage at collection not answered or "I don't know" (asked for reproductive hormones in women, and for every result while a life stage is or was recorded): the result is saved and shown as uncertain; it starts no plan change. | Your life stage when this sample was taken is not known. The result is saved. The app does not read it or change your plan from it. |
| `s-cycle-context` | cautious [J] | A cycle-dependent hormone (oestradiol, progesterone, LH, FSH) in a woman with no cycle day or phase saved: saved, not read against a range, starts no plan change. | No cycle day or phase was saved with this result. It is saved, but the app does not read it against a range. |

- Reproductive hormones covered: Testosterone (total), Free testosterone, SHBG, Oestradiol, Progesterone, LH, FSH, Prolactin, AMH, DHEA-S.
- A sample answered "None of these" is read as an ordinary sample even when she is pregnant today. Today's pregnancy never reclassifies it.
- Correcting a collection date moves that sample only, keeps the old values as history, and clears the stage answer for it so it is asked again.
- [Q] for the reviewer: is "within a year after a birth" the right window for the postpartum answer? Should non-reproductive results (haemoglobin, ferritin, HbA1c, TSH) from a maternity-era sample be shown with a different line?
- Not built: any pregnancy-specific range or interpretation. The app has none and applies none.

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## 12. A DNA file at the blood upload (js/blood-upload-guard.js) — 23 Dec 2026

A raw genetic data file (23andMe or AncestryDNA style text, VCF, FASTA, FASTQ) is refused before anything is read. No row, line or name from it is kept. Member wording: "This looks like a DNA data file, not a blood report. Nothing from it was read or kept. Add your blood report here. A PDF, a photo or typed results all work."
[J]: 5 genotype-shaped lines, a known header, or a known file ending. Not a clinical rule; listed so the reviewer knows the blood log never holds a genotype.

## 13. Counts at this build

70 markers · 17 plan rules (0 reviewed) · 13 sample-question markers · 3 stage rules · 4 discussion points (1 live, 3 preview only). Full table: docs/founder/2026-12-23-female/bloods/marker-coverage.md.

<!-- layer2:end -->
