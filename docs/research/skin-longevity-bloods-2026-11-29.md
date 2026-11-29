# Skin, longevity and blood-test features: evidence, regulation, feature specs

**For:** Shred by QK (phone web app, on-device camera AI, UAE + Pakistan users)
**Date:** 2026-11-29 · **Author:** research agent (Claude) · **Status:** research only, no code changed
**Must pass `compliance-checker` before any of this is public** (CLAUDE.md hard constraint). Related open decisions: **D-013** (is the Shred app a medical device — still OPEN), D-010, D-011.

How to read the confidence labels:
- **Verified** = read in the abstract or primary page this run (URL given).
- **Secondary** = from press or law-firm summaries of the primary source.
- **From the guideline (not fetched this run)** = a standard guideline value I know well but did not open this run. Check it against the source before you code it.

---

## 0. The app the owner saw is "WellTra", and it does not do skin

- It's **WellTra / WellTra.AI**, an Egyptian startup founded by two brothers. It got an investment deal on Shark Tank Egypt (press dates the episode around 20 Oct 2026).
- It is **remote photoplethysmography (rPPG)**. The camera picks up tiny colour changes in facial skin as the heart beats, over a ~40-second face scan, and estimates **vital signs**. The App Store listing mentions blood pressure and blood oxygen.
- It does **not** analyse skin, hydration or vitamins. The developer says it is "for general fitness and wellness purposes only… not a medical or diagnostic product". No independent validation of WellTra's own numbers was found.
- Sources:
  - [scoopempire.com article](https://scoopempire.com/this-egyptian-startup-pitched-camera-based-health-scanning-software-on-shark-tank/) (403 when fetched; summarised via search)
  - [App Store listing](https://apps.apple.com/app/id6474238774)
  - [Product Hunt](https://www.producthunt.com/posts/welltra-ai)
- **So what:**
  1. "Skin check that suggests hydration and vitamins" is not what was pitched. The owner may be remembering a mix of WellTra and a skincare app.
  2. Camera heart rate is credible: Shred can already do fingertip or face PPG for resting HR (see Part B).
  3. Camera **blood pressure and SpO2** are where FDA's January 2026 wellness guidance draws a hard line (below). Do not copy that.

---

## Part A — Skin and beauty from the phone camera

### A1. What camera skin analysis can and can't measure

| Measure | Evidence of agreement with experts | Verdict for Shred |
|---|---|---|
| **Acne severity grade** (selfie) | Nestlé SHIELD: 4,700 selfies labelled by 11 dermatologists. The model matched dermatologists on a 5-level severity scale ([arXiv 1907.07901](https://arxiv.org/abs/1907.07901v2)). Smartphone vs in-person grading by one dermatologist: ICC 0.81 total lesion count, 0.75 IGA. Pilot of 69 patients, vendor-funded ([Dermatology Times](https://dermatologytimes.com/view/technology-proves-better-human-eye-acne-assessment)). | Technically feasible with a large labelled dataset. We don't have one, so **don't auto-grade**. Use **user self-rating** plus photos. |
| **Acne lesion counting** | Research models exist: CenterNet trained on 212k images ([Frontiers Med 2024](https://frontiersin.org/articles/10.3389/fmed.2024.1344314/full)); Acne-RegNet 94.6% grading accuracy on an internal set ([PMC9336136](https://pmc.ncbi.nlm.nih.gov/articles/PMC9336136)); GEA-grading app ([PMC6972662](https://pmc.ncbi.nlm.nih.gov/articles/PMC6972662)). No head-to-head selfie-count vs dermatologist-count agreement study was found. | Not buildable to a claimable standard. |
| **Wrinkles / ageing signs** | L'Oréal group (Flament et al., JMIR Dermatology 2026): ~96–98% of AI grades on standardised photos of women fell within 1 grade of expert scores, by ancestry ([EMJ summary](https://www.emjreviews.com/dermatology/news/ai-accurately-estimates-facial-aging-from-photographs/)). The authors say external validation (men, other devices, real-world selfies) is still needed. A Penn State study of 1,041 selfies vs 50 dermatologists found some signs only weakly correlated, r ≈ 0.40 ([PSU](https://pure.psu.edu/en/publications/accuracy-and-clinical-relevance-of-an-automated-algorithm-based-a/)). | Good in standardised studio photos, weaker on selfies. |
| **Redness / pigmentation / pores / texture** | Vendor claims only. Perfect Corp's "95%" is **test-retest repeatability, not accuracy**; a dermatologist correlation is reported as "high" with no number ([cew.org](https://cew.org/?p=56514), [BusinessWire](https://www.businesswire.com/news/home/20220914005558/en)). Haut.AI publishes repeatability ICC 0.97–0.98 and "48 validated biomarkers", but no per-metric dermatologist correlation was found ([longevity.technology](https://longevity.technology/news/haut-ai-launches-clinical-studies-software-for-skin-research/)). Haut.AI's own SkinBench (Oct 2026) found leading AI models **reported skin problems that were not there** ([Cosmetics Business](https://cosmeticsbusiness.com/skinbench-six-ai-models-saw-skin-problems-that)). | Repeatable within a vendor's own capture rig. Accuracy is not independently shown. |
| **"Skin age"** | Olay Skin Advisor: "within one year on average", from unnamed "external audits" ([RetailBoss](https://retailboss.co/ai-beauty-platform-sets-new-benchmark-with-90-accurate-skin-age-analysis-for-everyone/)). L'Oréal Skin Genius: "95%" and "up to 97%" on different pages, with no study linked ([L'Oréal](https://www.loreal.com/en/articles/science-and-technology/skin-genius-loreal-paris/), [L'Oréal Paris AR](https://www.lorealparis.com.ar/Service-Detail-Pages/skin-genius-detail-page)). | Marketing figures. **Do not build or claim.** |
| **Revieve** | Not researched in depth this run. No public validation surfaced in these searches. | Treat like the others. |
| **Skin hydration** | Hydration is measured with contact devices (Corneometer capacitance) or near-infrared imaging, which a phone lacks ([J Biomed Opt 2005](https://spiedigitallibrary.org/journals/Journal-of-Biomedical-Optics/volume-10/issue-03/031107/Near-infrared-imaging-for-measuring-and-visualizing-skin-hydration-A/10.1117/1.1922347.pdf)). One visible-light pilot index (GVR) found an association, but it was confounded by facial structure. Even the contact devices only correlate moderately with each other ([PubMed 39343754](https://pubmed.ncbi.nlm.nih.gov/39343754/), [PMC11439984](https://pmc.ncbi.nlm.nih.gov/articles/PMC11439984)). Drinking water itself has limited evidence of changing skin hydration (Akdeniz et al., Skin Res Technol 2018 systematic review; not fetched this run). | **Cannot be measured from a selfie.** Any "hydration %" a selfie app shows is invented or a proxy for shine or texture. |
| **Vitamin deficiency** | No validated selfie tool exists. The papers are proof-of-concept engineering work on eyes, lips, tongue and nails, with small datasets ([SCITEPRESS 2025](https://scitepress.org/publishedPapers/2025/139182/pdf/index.html), [Ajman Univ.](https://research.ajman.ac.ae/en/publications/vitamin-deficiency-detection-using-image-processing-and-neural-ne/)). The best clinical work predicts *malnutrition risk* in hospital patients, not specific vitamins ([Frontiers Nutr 2023](https://www.frontiersin.org/journals/nutrition/articles/10.3389/fnut.2023.1219193/pdf)). | **Cannot be done.** Saying "you may be low in vitamin X, take Y" from a photo is also a diagnosis-plus-treatment claim. That is the regulatory red line and is likely misleading advertising under DHA/EDE rules. |
| **Skin-tone fairness** | Dermatology AI performs worse on Fitzpatrick IV–VI. Training atlases hold 3.6× more images of the two lightest skin types than of the two darkest ([MedCity](https://medcitynews.com/2021/07/study-shows-skewed-dermatological-datasets-result-in-less-accurate-models/)). There are significant sensitivity gaps for darker skin ([HealthDay/VisualDx](https://www.healthday.com/dermatology-special/ai-model-exhibits-diagnostic-bias-towards-fitzpatrick-i-to-iii-subgroup)); Stanford DDI ([PMC9374341](https://pmc.ncbi.nlm.nih.gov/articles/PMC9374341)). Perfect Corp itself concedes historic skin-tone bias ([blog](https://www.perfectcorp.com/business/blog/ai-skincare/how-accurate-is-ai-skin-analysis)). | **Directly relevant.** UAE and Pakistan users are mostly Fitzpatrick III–V. Any auto-score would likely be least accurate for exactly our users. |

**Bottom line:** the only camera "skin metrics" with decent evidence are acne severity and ageing-sign grading. They work in standardised lighting, with large dermatologist-labelled datasets that Shred doesn't have, and every accuracy claim in this space comes from the vendors. Hydration and vitamin status cannot be read from a selfie.

### A2. Regulatory lines

- **FDA (US benchmark).** The General Wellness guidance was reissued **6 Jan 2026**. Its two tests are unchanged: the product is (1) intended only for general wellness and (2) low risk.
  - Wellness claims ("helps you track your skincare routine", "appearance") are fine.
  - Any claim to diagnose, treat, mitigate or prevent a disease disqualifies the product. Acne is a disease, so "detects acne severity, recommends treatment" moves toward device territory.
  - The new section on non-invasive sensors that estimate physiological parameters (blood pressure, SpO2, glucose) adds guardrails. Values that look like clinical values must be validated.
  - Sources: [Covington](https://www.cov.com/news-and-insights/insights/2026/01/fda-issues-revised-guidance-on-general-wellness-products), [Foley](https://www.foley.com/insights/publications/2026/01/digital-health-policy-fda-relaxes-restrictions-over-wearables-and-ai-decision-ma/), [McGuireWoods](https://www.mcguirewoods.com/client-resources/alerts/2026/1/signaling-more-flexibility-fda-says-more-wearable-devices-qualify-for-general-wellness-exception/), [FDA guidance PDF](https://www.fda.gov/media/99809/download).
- **UAE.**
  - **Who regulates:** device regulation moved to the **Emirates Drug Establishment (EDE)** under Federal Decree-Law 38/2024. MOHAP transferred services effective 29 Dec 2025 ([MOHAP](https://mohap.gov.ae/fr/mte)). **No EDE software/wellness guidance has been published** (also logged 2026-11-27).
  - **What decides device status:** intended use. Wellness apps with no diagnostic function typically don't need SaMD approval ([Muhami](https://muhami.ae/articles/samd-regulation-in-the-uae-a-quick-guide/), [Tamimi](https://www.tamimi.com/law-update/the-healthcare-issue/articles/wearable-health-technology/)).
  - **Advertising:** EDE (Nov 2026) said ads must not encourage self-diagnosis. DHA ST-21 bans outcome and therapeutic claims by non-licensed people (see learnings.md, 2026-08-19 and 2026-11-27).
  - **Saudi reference point:** SFDA MDS-G027 (Aug 2025) excludes general-wellness and fitness tracking without medical claims ([SFDA](https://www.sfda.gov.sa/sites/default/files/2025-08/MDS-G027.pdf)).
- **Pakistan.** DRAP Medical Devices Rules 2017 include "software" in the device definition. Classification (A–D) follows intended purpose ([DRAP rules PDF](https://www.dra.gov.pk/wp-content/uploads/2022/10/Medical-Devices-Rules-2017-updated-upto-april-2022-2.pdf), [RAPS](https://www.raps.org/resource/pakistani-government-publishes-new-medical-device.html)). No app-specific DRAP guidance was found. Same rule applies: no diagnosis, no treatment advice.
- **The line, in one sentence:** *logging, photos, reminders and habit tracking* = wellness. *Detecting a condition, grading a disease, or telling someone which vitamin or drug to take based on their data* = drifting into device and medical-advertising territory.

### A3. What is safe and still marketable

1. **Daily sun protection has RCT evidence.** Daily sunscreen meant 24% less skin ageing over 4.5 years than discretionary use (relative odds 0.76, 95% CI 0.59–0.98; Nambour RCT, n = 903 under 55) ([Hughes 2013 Ann Intern Med](https://read.qxmd.com/read/23732711/sunscreen-and-prevention-of-skin-aging-a-randomized-trial); [QIMR](https://www.qimrb.edu.au/whats-on/news/world-first-study-proves-daily-sunscreen-prevents-skin-ageing)). The outcome was hand-skin microtopography, so say "slowed signs of skin ageing in a trial", not "fewer wrinkles". UAE and Pakistan UV is high most of the year, so this is the most defensible skin feature.
2. **Diet and acne evidence is mixed.**
   - A 2022 JAAD International systematic review supports high glycaemic load being associated with acne ([PubMed 35373155](https://pubmed.ncbi.nlm.nih.gov/35373155/)).
   - One small RCT (Smith 2007, young men) found a low-GL diet reduced lesions ([PubMed 17616769](https://pubmed.ncbi.nlm.nih.gov/17616769/)).
   - The dairy evidence is mixed. A 2025 meta-analysis found no significant pooled associations ([Medicinus](https://ojs.uph.edu/index.php/MED/article/view/10771)).
   - **So what:** a personal "trigger diary" is fine **if it shows the user's own patterns and claims nothing causal.**
3. **Do not ship "skin age", "hydration %", "vitamin deficiency" or supplement recommendations.** They aren't measurable, they're likely misleading under DHA/EDE advertising rules, and selling supplements off a selfie is the worst combination.

### A4. Recommended Skin feature set ("Skin Log", not "Skin Scan")

1. **Consistent progress photos.**
   - On-device MediaPipe FaceMesh guides the face to the same position and distance (inter-pupil pixel distance within ±5%), front plus left and right three-quarter views.
   - A **lighting check** rejects frames whose face-region luminance mean or spread is outside the user's baseline (±10%) or that have strong one-sided shadow (left/right cheek luminance ratio >1.25).
   - Prompts: "same window, same time of day, no makeup, no filter".
   - Side-by-side and slider comparison by date; photos stay on the device (IndexedDB).
   - Copy: *"See your skin over time under the same conditions."*
2. **Self-rating, not AI grading.** A weekly 0–4 self-rating of breakouts, redness and dryness, plus an optional "how does your skin feel" scale. Charted over time. The app never grades.
3. **Routine tracker.** AM/PM steps (cleanser, moisturiser, SPF, any prescribed products the user enters), streaks, product start dates so users can see "started X on 3 Nov".
4. **UV and SPF.**
   - Live UV index from the phone's location (Open-Meteo has a free UV forecast; verify terms).
   - Reminders: morning SPF; reapply every ~2 h when outdoors or after training or sweating (sunscreen-label guidance, check before copy).
   - "Extreme UV now (11+)" banner at midday.
   - Copy: *"Daily sunscreen use slowed signs of skin ageing in a 4.5-year trial."*
5. **Habit links.** Sleep, water, training and sweat (shower or cleanse after training; heat and humidity in the Gulf), plus menstrual-cycle phase (Shred already has CYCLE.md) shown against the self-ratings.
6. **Trigger diary.** Optional tags (high-sugar day, dairy, new product, stress, poor sleep, cycle phase). After ≥8 weeks, show only the user's own pattern: "you tagged X on 6 of the 9 days before a higher rating". Always add "this is a pattern in your log, not proof of cause".
7. **"See a professional" triggers** (an information card, not a diagnosis):
   - a mole changing shape, colour or size, or bleeding (ABCDE card)
   - painful deep lumps or cysts, or scarring
   - sudden severe acne, or acne with new body hair or irregular periods
   - a rash with fever
   - The card says: "see a GP or dermatologist".
8. **Banned words:** diagnose, detect acne, skin age, hydration level, deficiency, treat, cure, heal, clinically proven, dermatologist-grade. Avoid the CLAUDE.md banned list too.

---

## Part B — Longevity markers a phone can test or log

Effect sizes are associations from cohort studies, not proof that changing the marker changes lifespan.

| Marker | Effect size (source) | How to test with the phone | Scoring / norms |
|---|---|---|---|
| **Cardiorespiratory fitness (VO2max)** | Each +1 MET (≈3.5 mL/kg/min) → all-cause mortality RR 0.87 (13% lower), CHD/CVD RR 0.85. Low (<7.9 METs) vs high (≥10.9 METs): RR 1.70. Kodama 2009, JAMA, 33 studies, n = 102,980 (verified, Europe PMC abstract, PMID 19454641). Low vs elite fitness: adjusted HR 5.04, with no upper limit of benefit (Mandsager 2018, JAMA Netw Open, n = 122,007; verified abstract, PMID 30646252). | (a) **Field tests:** Cooper 12-min run, VO2 = (metres − 504.9) / 44.73, using GPS distance in the foreground. Rockport 1-mile walk: VO2 = 132.853 − 0.0769·weight(lb) − 0.3877·age + 6.315·(male = 1) − 3.2649·time(min) − 0.1565·HR(end). Both are standard published equations; verify the coefficients before coding. (b) **Non-exercise estimate** from age, sex, waist, resting HR and activity (Nes 2011 HUNT model) as a fallback, labelled "estimate". | FRIEND registry percentiles by decade and sex. 2022 update: 22,379 tests, ages 20–89; treadmill values are 1.5–4.6 mL/kg/min lower than 2015 and decline ~13.5% per decade (verified abstract, PMID 34809986). Men 20–29 50th percentile = 48.0 (2015). **Use the 2022 tables in code via the FRIENDanalysis R package** ([rdrr.io](https://rdrr.io/github/JimPeterman/FRIENDanalysis/man/FRIENDpercentile.html)); export the table, don't retype it. Simple bands without age: <7.9 / 7.9–10.8 / ≥10.9 METs (Kodama). |
| **Grip strength** | Each 5 kg lower → all-cause mortality HR 1.16 (1.13–1.20), CV mortality HR 1.17. PURE, 139,691 people in 17 countries **including Pakistan** (verified: [PubMed 25982160](https://pubmed.ncbi.nlm.nih.gov:443/25982160)). | The phone **can't measure grip.** Log readings from a hand dynamometer (cheap, widely sold) at the gym or clinic. Best of 2–3 per hand. | Peak medians: men 51 kg (age 29–39), women 31 kg (26–42); weak = ≥2.5 SD below the peak mean ([Dodds 2014 PLoS One](https://pubmed.ncbi.nlm.nih.gov/25474696/), [PMC4256164](https://pmc.ncbi.nlm.nih.gov/articles/PMC4256164)). EWGSOP2 low cut-offs: <27 kg men, <16 kg women (from the guideline, not fetched). PURE found region differences, so UK norms may overstate expectations for South Asians. Show "vs UK norms" and the percentile. |
| **Sitting-rising test (SRT)** | Each +1 point → 21% lower mortality. Lowest vs highest category HR up to 5.44 (adjusted for age, sex, BMI). n = 2,002, ages 51–80, 6.3-yr follow-up (Brito/Araújo 2012, [SAGE](https://journals.sagepub.com/doi/abs/10.1177/2047487312471759), [ESC](https://escardio.org/The-ESC/Press-Office/Press-releases/Ability-to-sit-and-rise-from-the-floor-is-closely-correlated-with-all-cause-mort)). | Camera, side view. Pose detects hand, knee, forearm and side-of-leg contacts during sit-down and rise. Score = 5 down + 5 up, −1 per support, −0.5 for visible unsteadiness. **Semi-auto:** the app suggests, the user confirms. | Categories: 0–3, 3.5–5.5, 6–7.5, 8–10 (from the paper). Age-sex reference scores exist (Araújo 2020, Eur J Prev Cardiol, n ≈ 6,141; not fetched). Pull them before showing percentiles. |
| **10-s one-leg stance** | Unable vs able: all-cause mortality HR 1.84 (1.23–2.78), adjusted for age, sex, BMI. Roughly 1 in 5 failed, and failure roughly doubled per 5-year band from 51–55 (Araújo et al., **BJSM** 2022;56:975, not BMJ; [BJSM blog](https://blogs.bmj.com/bjsm/?p=10147), [Bristol](https://www.bristol.ac.uk/news/2022/june/tne-second-one-legged-stance.html)). Cohort ~1,702, ages 51–75. | Camera, front view. Barefoot; free foot placed on the back of the standing calf; arms by the sides; gaze fixed ahead; 3 tries; chair or wall within reach. Pose detects the free foot touching down or the arms flailing. | Pass/fail plus hold time up to 10 s; for younger users extend to 30 s. Failure rates by 5-year band are in the paper's table (not fetched); fill them in before showing "% of your age group". |
| **Push-up capacity** | >40 vs <10 push-ups → 96% lower CVD events. Male firefighters, mean age ~40, n = 1,104, only 37 events; **men only** (Yang 2019, [JAMA Netw Open](https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2724778), [Harvard](https://hsph.harvard.edu/news/push-up-capacity-cardiovascular-disease-events-men/)). | Camera rep counter (Shred already has pose rep counting). Yang protocol: 80 bpm metronome, to failure or 3 missed beats. | Bands 0–10, 11–20, 21–30, 31–40, >40 (men). **Women: no outcome data.** Use ACSM fitness norms (knee push-ups) and say so. Small event count, so present it as fitness, not risk. |
| **Gait speed** | Each +0.1 m/s → HR 0.88 (0.87–0.90). n = 34,485, age ≥65, 9 cohorts (Studenski 2011, [JAMA](https://jamanetwork.com/journals/jama/fullarticle/644554)). | Timed 4 m walk at usual pace, with a 1–2 m run-up. Phone on a chair filming side-on (pose crosses start and end lines), or the user taps a stopwatch. | Most useful at 65+. ≥1.0 m/s is generally reassuring; <0.8 m/s is commonly used as a flag (cut-offs from the gait literature; verify). Offer it to users 60+ only. |
| **Waist-to-height ratio (WHtR)** | WHtR beats BMI as a mortality predictor (steeper gradient; Ashwell, [PMC4157748](https://pmc.ncbi.nlm.nih.gov/articles/PMC4157748)). 0.5 is the widely used global boundary ([PMC4800150](https://pmc.ncbi.nlm.nih.gov/articles/PMC4800150)). | Tape measure at the midpoint between the lowest rib and the top of the hip bone, after breathing out. Camera body-shape estimates are **not validated**, so don't. | NICE (2022): 0.40–0.49 healthy, 0.50–0.59 increased, ≥0.60 high ([summary](https://en.wikipedia.org/wiki/Waist-to-height_ratio); primary NICE page not fetched). Works across ethnicities. Useful for South Asian users, whose risk is higher at a given BMI. |
| **Resting heart rate** | +10 bpm → all-cause mortality RR 1.09, CV mortality RR 1.08. >80 vs lowest category: RR 1.45. 46 studies, 1.25 M people, with heterogeneity and publication bias (Zhang 2016, [CMAJ](https://www.cmaj.ca/content/188/3/E53)). | Fingertip-on-camera PPG with the flash on. Android Chrome supports torch via ImageCapture; **iOS Safari has no torch**, so use bright ambient light or face rPPG. Or count the pulse for 30 s × 2. Morning, seated, after 5 min rest; take the median of 3 days. | Bands: <60, 60–69, 70–79, ≥80. Trend over weeks matters more than one reading. A persistent resting HR >100 or <40 with symptoms triggers a "see a doctor" card. |
| **HRV** | Weaker evidence and very sensitive to how it's measured; no simple norms. | Fingertip PPG RMSSD over 60 s. **Experimental, trend only.** | Show the personal baseline and trend only, not a population score. Leave it out of the longevity score. |
| **Sleep regularity** | Top four Sleep Regularity Index quintiles vs least regular: 20–48% lower all-cause mortality; regularity predicted death better than duration. n = 60,977, UK Biobank accelerometers (Windred 2024, *Sleep*, [PubMed 37995126](https://pubmed.ncbi.nlm.nih.gov/37995126/)). A separate analysis found the 5th-percentile SRI had HR 1.53 vs the median (Cribb 2023, eLife). | Log bedtime and wake time (manual or tap). True SRI needs minute-level data. Proxy: SD of wake time and of mid-sleep over 14 days, plus weekday–weekend gap ("social jetlag"). | Bands (provisional, owner to approve): wake-time SD <30 min good, 30–60 fair, >60 irregular. Label as a proxy. |
| **Daily steps** | 7,000 vs 2,000 steps/day → all-cause mortality HR 0.53 (47% lower); the curve bends around 5,000–7,000; small gains above 7,000 for most outcomes (Ding 2025, Lancet Public Health, [PubMed 40713949](https://pubmed.ncbi.nlm.nih.gov/40713949/)). | A web app **can't count steps in the background.** User enters the daily count from the phone's own health app (or a weekly average), or imports an Apple Health export or Google Fit/Health Connect file. | Bands: <4k, 4–5.9k, 6–7.9k, ≥8k. Message: "7,000 a day is a strong target; more is fine." |
| **Strength training frequency** | Muscle-strengthening activity → 10–17% lower all-cause, CVD and cancer mortality; J-shaped curve with the biggest drop at ~30–60 min/week (Momma 2022 BJSM, [PubMed 35228201](https://pubmed.ncbi.nlm.nih.gov/35228201/)). Higher volumes are unclear, not shown to be harmful (critique [PMC10199130](https://pmc.ncbi.nlm.nih.gov/articles/PMC10199130)). | **Automatic from Shred's workout log.** | ≥2 sessions/week meets WHO guidance. Score full marks at 2–3 sessions or ≥30 min/week. Do **not** penalise more than 60 min/week (the J-shape is unexplained and confounded). |
| **Protein (older adults)** | Guideline-level, not mortality evidence: PROT-AGE/ESPEN 1.0–1.2 g/kg/day for ≥65 (from the guideline, not fetched). Morton 2018 meta: muscle gains plateau around 1.6 g/kg with training (not fetched). | Food log (Shred NUTRITION.md) → g/kg/day, 7-day average. | Show adequacy vs target; **keep out of the longevity score** (no direct mortality evidence). Kidney-disease users: "check your protein target with your doctor". |

### B1. Honest "Longevity score" design

**Name:** "Healthspan Fitness Score" or "Longevity Markers". **Not** "biological age", "life expectancy" or "years added".

**Standing disclaimer:** *"How your measured fitness and habits compare with people your age and sex, using markers that large studies link to long-term health. It is not a prediction of how long you will live and not a medical assessment."*

**Structure:** six domains, each scored 0–100 from the user's age- and sex-specific percentile, or from evidence bands where no percentile table exists. The composite is a weighted average, shown **only when at least 4 domains have data from the last 90 days**.

| Domain | Inputs | Weight (by evidence strength) |
|---|---|---|
| Cardio fitness | VO2max field test, or the HUNT estimate (estimate capped so it can't score above the 75th percentile) | 25 |
| Strength | Grip (if logged), push-ups (men), SRT rise component | 20 |
| Balance and mobility | One-leg stance, SRT, gait speed (60+) | 15 |
| Daily movement | Steps (7-day average), strength sessions per week | 20 |
| Body shape | WHtR | 10 |
| Recovery | Resting HR trend, sleep regularity proxy | 10 |

**Rules:**
- Show the **domain bars first**; the composite second.
- Each domain shows "your result → what the research found → one next action", e.g. *"Balance: couldn't hold 10 s. Next: 3×30 s single-leg holds daily, retest in 4 weeks."*
- Show a confidence badge (measured / logged / estimated).
- Retest cadence: every 4–8 weeks.
- Never show the hazard ratios as personal risk ("you have 84% higher risk"). Show them only in a "why this test" explainer, as group associations.
- Missing is missing: no imputation from other domains.
- Safety screen before tests (PAR-Q+ style). Skip the run, push-up and SRT tests for anyone with chest pain, recent surgery or a joint injury, or who is pregnant. Balance tests need a chair or wall within reach.
- Weights and bands are **PROVISIONAL**: owner and coach to approve, then `compliance-checker`.

---

## Part C — Blood test log

### C1. What to support, typical units and conversions

Reference ranges vary by lab, method, age and sex. The app must **store and compare against the range printed on the user's own report.** The values below are for defaults and for spotting units.

| Test | SI unit | Conventional unit | Conversion (SI = conv × factor) | Typical adult reference / guideline cut-off |
|---|---|---|---|---|
| Total cholesterol | mmol/L | mg/dL | ×0.02586 (÷38.67) | Desirable <5.2 mmol/L (<200 mg/dL) |
| LDL-C | mmol/L | mg/dL | ÷38.67 | <3.0 mmol/L general; ≥4.9 mmol/L (≥190 mg/dL) = prompt review (possible familial hypercholesterolaemia) |
| HDL-C | mmol/L | mg/dL | ÷38.67 | >1.0 (men), >1.2 (women) mmol/L |
| Triglycerides | mmol/L | mg/dL | ÷88.57 | Fasting <1.7 mmol/L (<150 mg/dL); ≥10 mmol/L (~885 mg/dL) = urgent (pancreatitis risk) |
| ApoB | g/L | mg/dL | ÷100 | Lab range; guideline targets ~<1.0 g/L down to 0.65 by risk (ESC/EAS) |
| HbA1c | mmol/mol (IFCC) | % (NGSP) | IFCC = (NGSP − 2.15) × 10.929 | <5.7% (<39) normal; 5.7–6.4% (39–47) prediabetes range (ADA); ≥6.5% (≥48) diabetes range |
| Fasting glucose | mmol/L | mg/dL | ÷18.0 | 3.9–5.5 mmol/L (70–99 mg/dL); 5.6–6.9 impaired; ≥7.0 (≥126) diabetes range |
| Vitamin D, 25(OH)D | nmol/L | ng/mL | ×2.496 | <30 nmol/L (<12 ng/mL) deficient; ≥50 nmol/L (≥20 ng/mL) adequate (IOM); some labs use ≥75 (≥30); >375 nmol/L (>150 ng/mL) = possible toxicity, prompt review |
| Vitamin B12 | pmol/L | pg/mL | ×0.738 | <148 pmol/L (<200 pg/mL) low; 148–221 borderline |
| Ferritin | µg/L | ng/mL | ×1 (same number) | <15 µg/L = iron deficiency (WHO adults); >1,000 = prompt review |
| Haemoglobin | g/L | g/dL | ×10 | WHO anaemia: <130 g/L men, <120 g/L non-pregnant women; <70 g/L (<7 g/dL) = urgent |
| TSH | mIU/L | µIU/mL | ×1 | ~0.4–4.0 (lab-specific); show the lab range only |
| Testosterone (total) | nmol/L | ng/dL | ×0.0347 | Men roughly 8.6–29 nmol/L; AUA low threshold <300 ng/dL (<10.4 nmol/L) on a morning sample. Show the lab range |
| Oestradiol | pmol/L | pg/mL | ×3.671 | Varies with cycle phase or menopause. **Lab range only, no interpretation** |
| CRP / hs-CRP | mg/L | mg/dL | ×10 | hs-CRP <1 low, 1–3 average, >3 higher CV-risk category (AHA/CDC 2003); >10 usually means acute inflammation (repeat); >100 = prompt review |
| ALT | U/L | U/L | ×1 | Lab range (~7–56); ACG healthy upper limit ~33 men / 25 women; >5× the lab's upper limit = prompt review |
| Creatinine | µmol/L | mg/dL | ×88.42 | Men ~62–106, women ~44–80 µmol/L |
| eGFR | mL/min/1.73m² | — | — | ≥90 normal; 60–89 mildly reduced; <60 for >3 months = CKD stage 3 (KDIGO); <30 = prompt review; <15 = urgent |

**Sources:** the values above are standard guideline values (ADA Standards of Care, IOM 2011 vitamin D, WHO ferritin 2020, WHO haemoglobin/anaemia, ESC/EAS dyslipidaemia, KDIGO CKD, AUA testosterone, AHA/CDC CRP, ACG liver chemistry). They were **not re-fetched this run**, so verify each before coding. Mayo critical glucose limits <50 / >400 mg/dL were confirmed via search ([Mayo DLMP list](https://www.mayocliniclabs.com/it-mmfiles/DLMP_Critical_Values_-_Critical_Results_List.pdf); full PDF returned 403).

### C2. UAE and Pakistan unit conventions

- **UAE:** reports frequently show **both** mg/dL and mmol/L. Example: a Dubai lab (FML) sample report lists fasting glucose as 70–99 mg/dL and 3.9–5.5 mmol/L, and cholesterol in both units ([FML sample report](https://fml-dubai.com/media/4204/uae-gcc-me-risk-profile-sample-report.pdf), [FML CV risk sample](https://www.fml-dubai.com/media/3769/cardiovascular-risk-assessment-basic-sample-report.pdf)). Vitamin D and HbA1c units vary by lab. SEHA and Dubai Health published ranges were not found.
- **Pakistan:** a 2025 national e-survey of 33 labs found **substantial variability in reference intervals and reporting units**, and two-thirds used manufacturer ranges ([AKU](https://scholars.aku.edu/en/publications/a-national-e-survey-of-adult-reference-intervals-of-routine-chemi/), [eJIFCC 2025 PDF](https://fedlab.ru/upload/medialibrary/a8f/9sbphr1ipwrt03cjkqfhvlqun7ez58uf/eJIFCC2025vol36No2.pdf)). An older AKUH study found cholesterol and triglyceride ranges higher in the Pakistani population ([JPMA/CORE](https://core.ac.uk/download/84855412.pdf)). Pakistani labs commonly report in conventional units (mg/dL, ng/mL, %). This is a working assumption: confirm with real Chughtai, AKUH and Shaukat Khanum reports.
- **So what:** the unit picker must be **per result, not per user**. Auto-detect implausible unit/value pairs and ask, for example glucose "95" with mmol/L, or vitamin D "30" with no unit (it could be ng/mL or nmol/L, and the meaning is very different).

### C3. Safe app behaviour (spec)

1. **Entry.**
   - Manual entry, or a photo of the report with **on-device OCR** (e.g. Tesseract.js). The user confirms every value, unit and range.
   - Store: test name, value, unit, lab's low/high range, lab name, date, fasting yes/no.
2. **Display.**
   - Trend chart normalised to one display unit the user chooses; the original values are kept.
   - Status uses **the lab's own range**: "within your lab's range", "above your lab's range", "below your lab's range". Use neutral colours (no red alarm) except in the urgent tier.
3. **Wording.**
   - Never say "you have diabetes / anaemia / deficiency".
   - Outside range: *"Outside your lab's reference range. Worth discussing with your doctor, especially if it's repeated or you have symptoms."*
   - Guideline context only in "learn more", e.g. *"Guidelines use HbA1c 6.5% or higher as one of the criteria for diabetes; a doctor confirms this with repeat testing."*
4. **Urgent tier** (show a full-screen card that cannot be dismissed without a tap):
   - Values: glucose <2.8 or >22 mmol/L; Hb <70 g/L; TG ≥10 mmol/L; eGFR <15; vitamin D >375 nmol/L; any value the report itself flags "critical" or "panic".
   - Card text: *"This result may need prompt medical attention. Contact your doctor or the lab today. If you feel unwell, call 998 (UAE ambulance) / 1122 (Pakistan Rescue) or go to emergency."*
   - **Prompt-review tier** (banner): LDL ≥4.9, ALT >5× upper limit, eGFR <30, ferritin >1,000, CRP >100, a new HbA1c ≥6.5%.
5. **Never:**
   - recommend supplements, doses or medication changes from results
   - recommend "fixing" testosterone
   - combine results into a "health age"
   - share results without explicit consent
   - A coach may see results only if the user shares them (opt-in, revocable).
6. **Hooks into the rest of Shred.**
   - Suggest *when* to retest only if the user's doctor set an interval (user-entered reminder).
   - Training and nutrition stay generic. Example: "if your doctor has said your iron is low, ask whether hard endurance blocks should wait".
7. **Data.**
   - Health data stays on the device by default (IndexedDB, plus an optional encrypted export).
   - UAE Federal Law 2/2019 (ICT in health fields) restricts storing health data outside the UAE. Any future cloud sync needs legal review; this was already flagged in D-013.
   - Pakistan: check the status of the personal-data protection law before any cloud sync.
8. **Regulatory position.** Logging plus "compared with your lab's range" is very likely wellness or record-keeping. Auto-interpretation ("this suggests insulin resistance") or treatment suggestions would move toward SaMD under EDE and DRAP. **Add to the D-013 question list for the regulatory lawyer.**

---

## Recommended build order

1. Blood log (C3): least evidence risk, highest utility.
2. Longevity tests and score (B1), reusing the existing pose rep-counting and the workout log.
3. Skin Log (A4): photos, routine, UV, self-ratings, diary.
4. Do **not** build selfie skin scoring, hydration, vitamin detection or camera blood pressure/SpO2.

## Open items (do not guess)

- Owner and coach to approve the provisional bands and weights (B1, sleep proxy, step bands).
- Data to pull before coding: FRIEND 2022 tables, Araújo SRT age norms, OLS failure-rate table, ACSM push-up norms for women, NICE WHtR primary text.
- Real UAE and Pakistan lab reports (anonymised) to test OCR and unit detection.
- `compliance-checker` review of all copy; the regulatory lawyer under D-013 to cover the blood log and longevity score too.
