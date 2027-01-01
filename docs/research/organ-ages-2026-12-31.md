# Organ ages: what the evidence allows (31 December 2026)

Code: `js/organ-ages.js`, `js/organ-ages-ui.js`. Switch: `organAges` in `js/lg-flags.js`, **on** since 31 December 2026, at QK's word after seeing the screens.
Research papers were found through PubMed. "Abstract only" means the full paper was not read.

## Verdicts

| Organ | Verdict | Why |
|---|---|---|
| Heart and arteries | **Can build now** | Full equation published, no blood test needed |
| Kidneys | **Not possible honestly now** | Equation published in full, but one person's number swings too far and muscle distorts it |
| Liver | **Not possible honestly now** | No full equation found that a member's results could be put into |
| Metabolism | **Not possible honestly now** | Same. "Metabolic age" on body scales belongs to the scale maker and is not published |
| Lungs | **Only from a specialist report** | Needs a breathing test, and one person's error is very large |
| Brain | **Only from a specialist report** | Needs a brain scan |
| Immune system | **Only from a specialist report** | Needs a special protein test |
| Muscle | **Not possible honestly now** | The one equation is for older Chinese women, and in it stronger people come out older |

## Heart

**Method.** Framingham general cardiovascular risk, office-based (BMI) model: [D'Agostino 2008](https://doi.org/10.1161/CIRCULATIONAHA.107.699579) (abstract read; coefficients from the Framingham Heart Study's own web page). 8,491 people aged 30 to 74 with no heart or artery disease.

`heart age = age × exp( (Σ β·ln(x ÷ reference) + smoking + diabetes) ÷ β_age )`

| β | Men | Women |
|---|---|---|
| ln age | 3.11296 | 2.72107 |
| ln BMI | 0.79277 | 0.51125 |
| ln systolic, no medicine | 1.85508 | 2.81291 |
| ln systolic, on medicine | 1.92672 | 2.88267 |
| smoker | 0.70953 | 0.61868 |
| diabetes | 0.53160 | 0.77763 |

**Reference: confirmed in the study's own calculator (31 December 2026).** 125 mmHg, BMI 22.5, no blood pressure medicine, non-smoker, no diabetes.

Confirmed:
- The Framingham Heart Study's calculator file, `gencardio_bmi.xls` on framinghamheartstudy.org. It names two of the paper's authors, R.B. D'Agostino and M.J. Pencina, as its makers. Its "NORMAL" column holds 125 and 22.5, and its coefficients are ours. Its two stored heart ages for a person of 30 on medicine (33.5257 man, 33.9531 woman) match ours to nine decimal places. Its written formula, worked through for 3,072 made-up people of both sexes aged 30 to 74, gives our number every time.
- CDC, [MMWR 2021;70(1)](https://doi.org/10.15585/mmwr.mm7001a1), found through PubMed, prints the same reference in words.
- CDC, MMWR 2015 (mm6434a6): age 50, smoker, 140 mmHg untreated, BMI 30. CDC: man 72, woman 74. Ours: 72.3 and 74.5. Its six "what if" figures (not smoking, 120 mmHg, both) agree within one year of rounding.

Not confirmed: the paper itself. The journal refuses automated reading and it was not got round. CDC 2015 also describes an "ideal range" (120 or less, BMI under 25). That is a description of healthy levels, not the reference in the sum.

**How far it moves.** Worked out from the equation, starting at 130 mmHg and BMI 26:

| Change | Man, 45 | Woman, 45 |
|---|---|---|
| Blood pressure 10 mmHg higher | +2.2 years | +3.8 years |
| Blood pressure 17 mmHg higher | +3.6 | +6.5 |
| BMI 3 higher | +1.3 | +1.0 |
| Smoking | +12.2 | +12.3 |
| Diabetes | +8.9 | +15.9 |

17 mmHg is our estimate [J] of how far two visits can differ with no real change: 2.77 × 6, taking 6 as the visit-to-visit spread in middle-aged adults ([INTERMAP](https://doi.org/10.1038/s41371-018-0129-z), 5.4 to 6.9 on a mean-adjusted scale; abstract only). In older people on blood pressure medicine the spread was 13.5 mmHg ([Muntner 2011](https://doi.org/10.1097/HJH.0b013e32834cf213)), so the number moves about twice as far. No paper found gives a true error in years for one person.

**Fit for our members is weak.**
- 1,041 Emiratis, this same model: over-counted risk, and the authors say none of the three models tested is accurate for UAE nationals ([Al-Shamsi 2020](https://doi.org/10.1136/bmjopen-2020-040680)). Risk tools also disagreed with each other in Abu Dhabi ([Oulhaj 2020](https://doi.org/10.1371/journal.pone.0228031)).
- South Asians in Norway: a European model under-counted risk by about half ([Rabanal 2021](https://doi.org/10.1080/14017431.2020.1821909)). A review found very few studies in South Asians ([Gopal 2016](https://doi.org/10.1007/s00038-015-0733-4)).
- An overall over-count or under-count cancels out of heart age, because it is a ratio. A wrong strength for one risk factor does not cancel.
- BMI reads muscle as weight. A man of 40 with BMI 29 and 120 mmHg gets 41.6.

**It may not help people act.** In 570 Australians heart age did not improve plans or habits over plain risk. Low-risk people more often read it as high risk (47% against 23%), and it was less believed ([Bonner 2015](https://doi.org/10.1177/0272989X15597224), abstract only).

**The newer choice we did not use.** PREVENT risk age ([Krishnan 2025](https://doi.org/10.1001/jamacardio.2025.2427), built on [Khan 2024](https://doi.org/10.1161/CIRCULATIONAHA.123.067626)) is newer and uses kidney and cholesterol results. We ran it: it gives its published example (14.7%) and returns a person's own age within two years at its reference. The American Heart Association requires a licence agreement, says its calculator is not for patients to use alone, and asks for caution outside the US. The paper's text is all rights reserved. Nothing from it is in the app.

## Kidneys

[Campbell 2021](https://doi.org/10.1186/s12882-021-02324-y) (CC BY 4.0, read in full): `kidney age = (105 − eGFR) ÷ 0.9 + 40`, from 5,482 healthy kidney donors. Tested in 11,205 Australians aged 23 to 95 ([2023](https://doi.org/10.1136/bmjopen-2022-068494), CC BY-NC, read in full).

Why it is not built:
- The authors treat 20 years either way as normal variation.
- Creatinine moves 4.4% from week to week in healthy people ([EuBIVAS](https://doi.org/10.1373/clinchem.2017.275115)). Two normal tests can differ by about 13% (2.77 × √(4.4² + 1.1²)). That moves the kidney age up to about 16 years.
- Creatinine comes from muscle. A healthy man of 40 with 1.1 mg/dL, inside the usual range, gets a kidney age of 64. This is a strength app, so it would frighten the wrong people. The authors name lean mass as a limit.

A cystatin C blood test avoids the muscle problem, but this equation has not been tested with it in the papers read.

## Liver and metabolism

Two studies build these from routine bloods with the Klemera-Doubal method ([Zhang 2025](https://doi.org/10.7554/eLife.99924), [BMC Medicine 2025](https://doi.org/10.1186/s12916-025-04223-7)). The articles give the test lists and the general formula. They do not print the slope, intercept and spread for each test, which the formula needs. **Their extra files could not be opened**, so this verdict should be checked if someone gets them. Training our own on public data would be a new method nobody has reviewed.

## Lungs

Lung age from a breathing test goes back to [Morris and Temple 1985](https://doi.org/10.1016/0091-7435(85)90085-4). A review of six equations found mathematical and statistical flaws ([2017](https://doi.org/10.1016/j.resp.2017.08.018)). Healthy Korean men who never smoked came out 7.3 years older on average, with a spread of 19.5 years ([2014](https://doi.org/10.4082/kjfm.2014.35.1.35)). No South Asian or Gulf equation was found. Abstracts only.

## Brain, immune system, muscle

- Brain age uses brain scans ([Tian 2023](https://doi.org/10.1038/s41591-023-02296-6)).
- Organ ages from blood proteins need a special test ([Oh 2023](https://doi.org/10.1038/s41586-023-06802-1), [2024](https://doi.org/10.1016/j.cmet.2024.10.005)). Nothing was found for the immune system from routine bloods.
- Muscle: one equation, older Chinese women only; real age is one of its inputs and grip strength raises the result ([2023](https://doi.org/10.1080/07399332.2023.2194245)).

Abstracts only.

## Rules in the code

- No age under 30 or over 74, under 18, in pregnancy, after a recent birth, with a heart condition, or when unwell. An urgent result comes first and hides it.
- A younger heart is never shown as a number: "Not older than you" [J].
- Above 74 it says "over 74", because the study stops there.
- Blood pressure must be from the last 180 days [J].
- One new question, asked only here: "Do you smoke?" It stays in the private Longevity store on the phone.
- Only the heart shows an age, and no other organ says why it has none (QK, 31 December 2026). LDL sits under Main arteries, because the heart age does not use it.
- At most two missing details are asked for at a time, and never one already saved.
- It feeds no training, food or supplement plan.
- A provider's organ age keeps its own number, name, method and date. It cannot be saved yet: `js/specialist.js` keeps real specialist reports shut until its five safeguards exist, and this work does not go round that.

## The earlier rule

`js/organs.js` and the six-month Twin brief (27 Dec 2026) say never to work out organ ages from routine blood values. That still holds: heart age uses no blood value, and the organs that would have needed one have no age. The tests that guard the old wording are unchanged.

## On the Twin, later (words only)

Keep the approved blue body with the member's own face. The heart glows softly, with one small label beside it: "Heart, about 48". A tap opens the Organs page. Organs with no age carry no label. No red, no heat map, no picture of damage. It follows the same switch.
