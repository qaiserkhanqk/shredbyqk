# Rehab design-history file

The start of the design-history file that a quality system (ISO 13485, IEC 62304, ISO 14971) expects for the rehab
area. Each requirement has an ID, the source it follows, the code that does it, the test that proves it, and the
hazard it controls. Device status is an open decision: this file is written so it can be used whichever way it goes.

It follows `docs/rehab-and-performance-comparison-2026-12-06.md`, Part 1. Every threshold and question still needs
a registered physiotherapist's sign-off before release (decision D-013).

**Wording rule while unregistered:** the app measures and suggests exercises. It never says it diagnoses, treats or
cures.

## Red flags, age gate, session stop, discharge (gap #4)

| ID | Requirement | Source | Code | Test | Hazard controlled |
|---|---|---|---|---|---|
| RF-1 | Ask about a possible aortic aneurysm (sudden tearing or throbbing back or belly pain; over 50, smoker, known aneurysm) on every lower-back programme. Emergency. | NICE NG156 (2020); Finucane et al., JOSPT 2020 | `js/rehab.js` `AAA` in `R.spine` | `tests/rehab-redflags.test.mjs` | Missed vascular emergency treated as back pain |
| RF-2 | Ask about polymyalgia rheumatica (50+, both shoulders or both hips, morning stiffness, onset over days to weeks) on shoulder and hip programmes. Doctor within 2 weeks; same day if headache, jaw or vision signs. | BSR PMR guideline (Dasgupta 2010, update 2024); NICE CKS | `PMR` in `R.shoulder`, `R.hip` | same | Missed PMR or giant cell arteritis |
| RF-3 | Ask about a joint that became hot, red, swollen and very painful within a day without injury, on knee and ankle programmes. Doctor today. | NICE NG219 (2022); NICE CKS septic arthritis | `GOUT` in `R.knee`, `R.ankle` | same | Septic arthritis or gout loaded with exercise |
| RF-4 | Ask about avascular necrosis risk (long-term steroids, heavy drinking, sickle cell, previous hip fracture or dislocation) on hip programmes. Doctor within 2 weeks. | Mont et al., JBJS Am 2020 | `AVN` in `R.hip` | same | Collapse of the femoral head under load |
| RF-5 | Ask every programme about blood thinners with fast swelling, bad bruising or a head knock. Doctor today. Never skipped by a diagnosis. | NICE NG232 (2023) 1.4.11; Rodriguez-Merchan 2016 | `ANTICOAG` in `safetyQuestions` | same | Missed bleed into a joint, muscle or the head |
| RF-6 | Neck programmes ask the full cervical arterial list: the 5 Ds and 3 Ns, a sudden new pain unlike any before (dissection), and Horner's signs. Emergency. | Rushton et al., IFOMPT framework, JOSPT 2023 | `CAD` in `R.neck` | same | Stroke from an unrecognised arterial problem |
| RF-7 | Under 13: no programme. 13–17: only after a clinician's check and a parent's or guardian's agreement, recorded as not verified. Age is asked when the profile has none. | NICE CKS limp in children; Frush & Lindenfeld 2009 | `ageGate`, `openSafety` | `tests/rehab-redflags.test.mjs`, `tests/rehab-redflags-ui.cjs` | Growth-plate, SUFE or Perthes injury loaded with an adult programme |
| RF-8 | During or after any session, "Stop: something feels wrong" asks the exercise stop signs (chest pain, fainting, breathlessness; pop or giving way; pain far over the limit that doesn't settle) and the programme's own symptom flags. | ACSM GETP 11th ed. (2021); Ardern et al., BJSM 2016; Silbernagel 2007 | `SESSION_STOP`, `sessionStopQuestions`, `openSessionStop` | both | Exercising through an emergency or a new injury |
| RF-9 | Any warning sign (session stop, weekly check-in, discharge check) pauses the programme. Only a clinician can restart it, with a reason; the pause and the restart are both in the log with the time and the clinician's name. | ISO 14971 risk control by design; audit trail | `pauseForFlag`, `applyClinician` `resume` | both | Carrying on after a warning sign; no record of who restarted it |
| RF-10 | When the last phase's checks are met, a discharge check asks the warning signs and 4 readiness items (pain over 2/10 in daily life; giving way, locking or swelling; fear of re-injury; no flare-up plan). Any readiness "yes" keeps the programme open with advice. All clear records the final scores and moves it to history. | Ardern et al., BJSM 2016 (return-to-sport continuum); Ardern et al., BJSM 2014 (psychological readiness) | `DISCHARGE_ITEMS`, `dischargeResult`, `openDischarge` | both | Stopping rehab too early; no flare-up plan |

Existing items from before this file (GIRFT cauda equina wording, DVT/PE, inflammatory screen, Ottawa rules, weekly
re-screen, local emergency numbers) are documented in `js/rehab.js` and `docs/research/rehab-evidence-2026-11-29.md`.

## Validated outcome measures (gap #5)

The app never reproduces a questionnaire's items. The clinician completes the licensed form, or gives it to the
patient to fill in, and the app records the total score. Licence status per measure is in `js/outcomes.js`.

| ID | Requirement | Source | Code | Test | Hazard controlled |
|---|---|---|---|---|---|
| OM-1 | A registry of 9 measures (LEFS, KOOS, HOOS, ODI, NDI, QuickDASH, VISA-A, VISA-P, ACL-RSI), each with its range, direction, licence status, MCID and cited source, mapped to the body areas it fits. | MCID sources per measure in `OUTCOME_MEASURES[*].src` | `js/outcomes.js` | `tests/rehab-outcomes.test.mjs` | Wrong measure or wrong threshold applied; using a licensed form without a licence |
| OM-2 | A score outside the measure's range, blank, non-numeric, or off its step is refused with a reason. | Instrument scoring rules | `validateScore` | same, `tests/rehab-outcomes-ui.cjs` | Impossible values entering the record |
| OM-3 | Every score is stored with its time and who entered it (patient, or the clinician's name in clinician mode), and written to the programme log. | Audit trail | `recordOutcome`, `applyClinician` `outcome` | both | Untraceable entries |
| OM-4 | The first and latest scores are compared against the measure's direction and MCID. A change is called meaningful only when it reaches the MCID in the better direction; with no published MCID the app says so. | Per-measure MCID sources | `outcomeTrend`, `trendWords` | `tests/rehab-outcomes.test.mjs` | Overstating progress from noise |
| OM-5 | The shared report and its text version list each measure, its change, the MCID and who entered the latest score. | — | `reportData`, `reportText`, `reportHtml` | both | Clinician misreading the source of a score |
