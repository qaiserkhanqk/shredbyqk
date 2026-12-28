# Listening practice (digits in noise): validation plan (default off)

Status: **plan only. The practice is switched off for clients (`listeningPractice`, default false, js/proto-flags.js). No collection has started.** Written 19 December 2026 for QK's final brief §3.
Owner sign-off needed before any collection: QK (sponsor), a UAE-licensed audiologist (clinical lead), a Pakistan-registered audiologist (regional and Urdu lead), an Arabic-speaking audiologist, a statistician, and an ethics committee.

## 1. What the app does today

- 24 adaptive digit triplets in speech-shaped noise, antiphasic, 2 dB one-up one-down (Smits 2013; De Sousa 2020), with openly licensed English recordings (Speech Commands v0.02) loudness-evened only.
- These recordings have **no intelligibility calibration and no norms**. Since 19 December 2026 the app shows no score, no comparison with earlier runs, no better or worse, no referral from a number and no reassurance. A complete run is stored (`S.hearing.runs`, `internal: true`) for this study only. Removed: the 0 dB "far" cut-off, the 2 dB change rule and the personal baseline.
- Sudden hearing loss advice ("Get medical help immediately.") comes from the symptom question and never from the exercise (NIDCD, sudden deafness).
- Published DIN accuracy (for example hearWHO, digits-in-noise validation PubMed 27121117) **cannot be transferred** to QK: different recordings, language, noise, headphones and population.

## 2. What must be built and checked before collection

| Area | Requirement |
|---|---|
| Recordings | New recordings per language (English, Urdu, Arabic; one speaker per language, studio quality), digits chosen for equal difficulty; native-speaker review |
| Intelligibility calibration | Per-digit level adjustment from psychometric functions measured in ≥ 20 young normal-hearing listeners per language (pure-tone thresholds ≤ 20 dB HL, 0.25–8 kHz) until each digit's 50% point lies within ±0.5 dB of the mean [J from Smits 2013 method] |
| Headphones and channels | A fixed list of supported headphones per study arm; left/right and polarity check before each run (a lateralised tone the person must identify); refuse mono audio, Bluetooth hearing-aid streaming and phone speaker |
| Level | Presentation level measured on an artificial ear (IEC 60318-4) for each supported headphone at the app's fixed gain; comfortable-volume step recorded |
| Environment | Ambient noise from the microphone **only with consent**, as a level (dB A), never stored audio; run refused above an agreed limit [J: 45 dB A] |
| Run integrity | Only complete 24-triplet runs analysed (js/hearing.js `isComplete`); stopped, interrupted, failed-playback and backgrounded runs logged as failures, never as results |
| Learning effect | One practice run, then compare runs 2–4 to measure the learning curve; decide the number of practice runs from data |

## 3. Study design

- **Reference battery** (blinded audiologist, same day, sound booth): pure-tone audiometry (air 0.25–8 kHz, bone where indicated), tympanometry, otoscopy, and a calibrated reference speech-in-noise test in the same language where one exists.
- **Target condition** (defined before collection): for example four-frequency average (0.5, 1, 2, 4 kHz) > 25 dB HL in the better ear [J: to be fixed by the clinical lead].
- **Population**: adults 18+ in the UAE and Pakistan, women ≥ 50%, three language groups, age strata 18–39, 40–59, 60+; enrich with hearing-clinic attendees so that at least 30% have the target condition.
- **Exclusions**: sudden or fluctuating hearing loss in the last 3 months (referred immediately, not tested), active ear infection or discharge, ear surgery in the last 6 months, cochlear implant, cannot read digits in the test language, cannot consent, under 18.
- **Test–retest**: second app run 1–14 days later on the same headphones; repeatability coefficient and intraclass correlation.
- **Sample size**: sensitivity and specificity each estimated with a 95% CI half-width ≤ 0.07 within each language; working figure about 150 with and 250 without the target condition per language [J: statistician to confirm].

## 4. Pre-registered analysis

- Sensitivity, specificity, positive and negative predictive values with 95% confidence intervals, at a cut-off chosen on a development set and **tested once on a held-out set**.
- **False reassurance**: the share of people with the target condition the app would not refer, with 95% CI; acceptance limit agreed in advance [J: proposed ≤ 10%, lower for asymmetric loss].
- Failed tests: rate and reasons by phone, headphone, language, age and sex; failure is its own outcome and never counts as a pass.
- Subgroup errors by language, age, sex, headphone and phone; no subgroup with ≥ 30 people may exceed the false-reassurance limit.
- Learning effect: mean change runs 1→2→3; test–retest limits of agreement.

## 5. Gate to any client-facing use

All of: the per-language calibration above done; held-out sensitivity, specificity and false reassurance inside the agreed limits in every subgroup; failure rate under an agreed limit [J: 10%]; clinical lead and regulator view (UAE MOHAP/DHA; FDA if QK pursues device approval). Until then:
- the switch stays off for clients;
- if used internally it is called "Listening practice", needs headphones, a comfortable volume and a quiet place confirmed, and shows no number;
- symptom advice stays independent of the exercise.

## 6. Review owners
| Item | Reviewer |
|---|---|
| Urdu and Arabic recordings and screen text | Native-speaker audiologist per language |
| UAE care route (998, emergency departments, ENT access) | UAE-licensed ENT or audiologist |
| Pakistan care route (1122/15, ENT access by province) | Pakistan-registered ENT or audiologist |
| Statistics plan | Independent statistician |
| Ethics and consent | Research ethics committee |
