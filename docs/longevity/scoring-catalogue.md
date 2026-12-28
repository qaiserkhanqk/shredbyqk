# QK Longevity: scoring catalogue and dependency map

21 December 2026 · branch `claude/longevity-master` · preview only (switch `LG_FLAGS.overview`, default **off**)

Labels used: **[C]** published source, **[J]** QK judgement for coaching (not a medical rule), **[Q]** QK product rule.
Nothing here is a diagnosis, a validated clinical measure for this population, or a treatment recommendation.

## 1. The four results

| Result | Method id | Inputs | Shown as | Withheld when |
|---|---|---|---|---|
| Biological Age | `liu-clinical-2019-corrected-v1` | 9 blood markers from **one confirmed draw** + age on the sample date | whole years, "Blood-based estimate" beside it | any marker missing, censored ("<0.5"), unit disagrees with value, CRP ≤ 0, draw not confirmed, two values for one test, age outside 20–84, an **urgent result anywhere in that draw**, acute illness, hidden |
| Fitness Age | `hunt-ecrf-nearest-band-v1` | sex, age, waist (cm), **seated** resting pulse, activity (two questions) | nearest healthy-reference age group (a band, not a single age) | pulse from a watch or sleep, activity unknown, under 20, pregnancy, hidden; band withheld over 90 |
| Metabolic Health | `harmonised-2009-five-checks-v1` | waist (+ reference group), fasting TG, HDL, fasting glucose (confirmed draw), BP (clinic or protocol home), treatment answers | "k of 5 flagged", or "n of 5 checked · k flagged" | pregnancy, under 18, hidden; **never a percentage** |
| Recovery Health | `qk-weekly-self-report-v1` | four morning answers (1–7, 1 best) | 0–100 weekly + band | fewer than 3 full days in the last 7 wake dates; one-tap answers never count |

### Formulas

- **Biological Age [C]** Liu et al. 2018, *PLoS Medicine* (clinical PhenoAge, with the 2019 correction), from Levine et al. 2018, *Aging* doi:10.18632/aging.101414.
  `xb = −19.907 − 0.0336·albumin(g/L) + 0.0095·creatinine(µmol/L) + 0.1953·glucose(mmol/L) + 0.0954·ln(CRP mg/dL) − 0.0120·lymphocyte% + 0.0268·MCV + 0.3306·RDW + 0.00188·ALP + 0.0554·WBC + 0.0804·age`
  `age = 141.50 + ln(−0.00553·ln(1 − M)) / 0.09165`, `M = 1 − exp(−1.51714·exp(xb)/0.0076927)`.
  CRP is stored in mg/L and divided by 10 **once**. Fixtures A/B/C match to < 1e-6 years; 1,000 seeded panels against the two-stage form: max error 3.6e-13 years.
- **Fitness Age [C]** HUNT eCRF (Nauman et al. 2017, *Mayo Clinic Proceedings* 92(2):218–227, PMID 27866655, doi:10.1016/j.mayocp.2016.10.007; corrected 23 Dec 2026, this line used to name a different journal):
  men `105.91 − 0.334·age − 0.402·waist − 0.144·RHR + 3.102·PA`; women `78.0 − 0.297·age − 0.27·waist − 0.11·RHR + 2.674·PA`.
  PA = 1 when moderate ≥ 30 min on ≥ 5 days and ≥ 150 min/week, or vigorous ≥ 20 min on ≥ 3 days and ≥ 75 min/week; unknown stays unknown, never 0 **[Q]**.
  Reference means: Loe et al. 2013, *PLoS ONE* doi:10.1371/journal.pone.0064319 (healthy Norwegian adults). Nearest group shown; exact ties show both groups; beyond the ends say "above the highest" / "below the lowest" group average **[Q]**.
- **Metabolic Health [C]** Alberti et al. 2009, *Circulation* doi:10.1161/CIRCULATIONAHA.109.192644. TG ≥ 150 mg/dL (1.7 mmol/L); HDL < 40 men / < 50 women mg/dL; BP ≥ 130 systolic **or** ≥ 85 diastolic; fasting glucose ≥ 100 mg/dL (5.6 mmol/L); waist by group: South Asian 90/80 cm, Middle Eastern 94/80 cm. Compared in the unit printed on the report. Treatment flags the check; "not sure" stays unknown. k ≥ 3 → "go through with a clinician" **[Q]**.
- **Recovery Health [J][Q]** each answer 25 %; component = 100·(7 − r)/6; week = mean of full days, computed from whole-number sums and rounded **once** (an exact .5 rounds up). Bands 75+ "Feeling well", 50–74 "Mixed week", < 50 "Recovery needs attention" **[Q]**. Self-report monitoring is supported in principle by Saw et al. 2016, *BJSM* doi:10.1136/bjsports-2015-094758; these weights and bands are QK's.

## 2. One next action (safety first)

`js/lg-core.js nextAction`: urgent symptom or result → exertional symptom → urgent blood result (withholds the age and any reassuring message) → metabolic review (k ≥ 3) → the first missing input → keep check-ins going. Exactly one action is shown.

## 3. Dependency map (what feeds what)

| Source | Feeds | Extra points? |
|---|---|---|
| Blood results (`S.longevity.bloods`, each with a draw id) | Biological Age; Metabolic TG/HDL/glucose; urgent hold | none |
| Any urgent blood result in the same draw (e.g. potassium) | withholds Biological Age; urgent action first | none |
| Fitness answers (`S.lg.fit`) | Fitness Age only | none |
| Waist, BP, treatment answers (`S.lg.metab`) | Metabolic Health only | none |
| Morning check-ins (`S.readiness`, full answers only) | Recovery Health; legacy recovery score unchanged | none |
| DNA / epigenetic / specialist reports | shown in details only (preview: not saved) | **zero weight** |
| Today's training decision (`js/load.js`) | unchanged; Recovery Health never overrides how you feel today | none |

## 4. Live scores already in the app (registry)

| Score | Where | Inputs | Status in this branch |
|---|---|---|---|
| Health score | `js/scores.js allScores` | weighted nutrition 0.30, workout 0.25, recovery 0.25, activity 0.20 | unchanged |
| Nutrition, Activity, Workout | `js/scores.js` | food log, steps, sessions | unchanged |
| Recovery (weekly) | `js/scores.js recoveryScore` | **since 22 Dec 2026 (QK decision): the Recovery Health rule** — full check-ins only, 3+ in 7 days, no sleep deduction; "compared with your usual week" (±5 points over up to 4 earlier weeks, [Q]) and sleep shown on separate lines | live; the simulation checks it equals Recovery Health in every scenario |
| Fitness Age (legacy) | `js/fitnessage.js` | in-app tests | unchanged |
| Today's readiness | `js/load.js` | today's check-in | unchanged and kept separate |

## 5. Privacy

Inputs live in `S.lg` on the phone. The four results are computed on screen and never stored. `tests/lg-privacy.test.mjs` fails if sync, leaderboard, share, AI or coach code reads them, or if a switch ships on.

## 6. Update, 26 December 2026

- **Fitness Age** now has one sum and one activity question on both screens (`js/lg-core.js`, `js/fit-ui-parts.js`). The "legacy" row in section 4 no longer gives a different answer. Members see an age group, not a single age.
- Each check, blood pressure reading and metabolic check is a dated record (`js/lg-history.js`). The single older copies are kept in step for older code. The short rows batch 4 added on 25 December (`fitHistory`, `bpHistory`) are moved into it once, so there is one history. The earlier five-check counts (`lgEarlier`, off) are worked out from it. "What changed" (`bioChange`, off) is worked out on screen and not stored.
- The one next action is chosen in `js/lg-lead.js` for the whole page. Order: urgent, a doubtful result, a reading outside its range, metabolic review, Fitness Age, the physical check, the rest.
- **Physical check** (`js/lg-physical.js`): 30-second chair rise and Timed Up and Go. No grade and no score. Repeat after 28 days **[J]**; fewer than 2 chair stands is "about the same" **[J]**. The four-metre walk is off.
- **Month** (`js/lg-month.js`): two whole months, each with 12 or more full check-ins over 3 weeks **[Q]**, and the same ±5 line **[Q]**.
- Nothing here adds points to any other score. Details: `docs/longevity/fitness-age-2026-12-26.md`.
