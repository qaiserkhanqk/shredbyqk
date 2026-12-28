# R2 — Preventive and longevity medicine, blood reports, gene tests, skin, hair and scalp

Research report for the whole-app audit, 22 December 2026.
Fields: preventive and longevity medicine; laboratory medicine; genetic testing; dermatology; hair and scalp; phone-camera AI.

## How to read this

- Every paper below has a PubMed ID (PMID) that was looked up in this session. Nothing is cited from memory.
- One-line summaries of guidelines come from the PubMed abstract or the issuing body's own page. Full texts were mostly not read. Before a number from this report goes into the app as a rule, a clinician should check it against the full guideline.
- "Opened" means the page itself was read this session. "Search only" means the page appeared in live search results with its URL and a summary, but the page blocked direct reading (Johns Hopkins, NICE and FDA sites refused automated access). Search-only facts are marked.
- People are named only for their public academic role and published work. None of them advises or endorses the app. Nobody was contacted.
- "Unverified" means I could not check it this session. Treat it as a lead, not a fact.

## The ten findings that matter most

1. **A gene-test feature is tightly controlled by UAE law.** Federal Decree-Law 49/2023 on the human genome applies everywhere in the UAE, free zones included. It requires written consent on a Health Authority form, genetic counselling before and after, analysis only in a licensed lab, approval by a licensed specialist physician, and no sample leaving the country without approval (Articles 4, 6, 7, 9, 10; official text read). An app cannot run or interpret gene tests on its own in the UAE. It needs a licensed partner or it must stay out.
2. **Raw-data uploads from consumer gene tests are unsafe to interpret.** 40% of variants reported in consumer raw data were false positives when re-tested in a clinical lab (PMID 29565420). For rare BRCA variants, SNP chips had a positive predictive value of about 4% (PMID 33589468). The app must never read health meaning from an uploaded raw file.
3. **"Fitness genes" and gene-based diets are not supported.** Sports-medicine consensus statements say consumer gene tests should not be used to pick training or spot talent, and never in children (PMIDs 26582191, 27899345, 32201388). Two large trials found genotype did not improve diet results (PMIDs 29466592, 27524815). The app's current zero weight for DNA is correct. Keep it.
4. **South Asian ancestry is now a named risk factor in the main US cholesterol guideline.** The 2026 ACC/AHA dyslipidaemia guideline (DOI 10.1016/j.jacc.2025.11.016) lists South Asian and Filipino ancestry as higher-risk. It also says to measure Lp(a) at least once in adult life and notes lifestyle barely changes it. This matters for most of the app's members.
5. **Biological-age scores are research tools, not clinical measures.** The field's own consensus papers say no biomarker of ageing is validated for clinical use (PMIDs 37657418, 38355974). PhenoAge was built on US survey data (PMIDs 29676998, 30596641). The app may show it as an estimate. It must not say a member "is" that age, or that a plan "reverses" ageing.
6. **Fitness and strength are the best-supported longevity signals the app has.** Each 1-MET rise in fitness goes with about 13% lower death risk (PMID 19454641). Grip strength predicts death across 17 countries, South Asia included (PMID 25982160). These deserve more weight than any blood-based "age".
7. **A blood result means little without its lab's own range, its units and its context.** Hard training raises liver enzymes and CK for a week (PMID 17764474). Biotin hair supplements distort thyroid and other tests (FDA safety notice). Anaemia and haemoglobin variants distort HbA1c (PMID 25994072). The app should ask about these before it comments.
8. **Phone-camera skin analysis is weakest where the app's members need it most.** AI and dermatologists both do worse on dark skin (PMID 35960806). Training datasets hold few dark-skin images (PMIDs 34772649, 34550305). In December 2026 a study of ten public skin-cancer apps found none met accuracy targets (news reports of an Annals of Internal Medicine paper; paper itself not opened). The American Academy of Dermatology says diagnostic skin apps can do more harm than good (page opened).
9. **For melasma and dark marks, the best-supported non-medicine step is tinted sunscreen.** Iron-oxide tinted sunscreen protects against visible light and reduced melasma relapse in a trial (PMIDs 25443629, 32335182). Hydroquinone, tretinoin and tranexamic acid are medicines and need a clinician.
10. **Most hair supplements have no evidence unless a deficiency is proven.** Reviews find no support for biotin, zinc or iron without deficiency, and some supplements worsen loss (PMIDs 30547302, 28243487, 28879195). The link between low ferritin and hair shedding is contested (PMIDs 20947203 against, 14708596 for). The app should not set a "ferritin target for hair".

---

## 1. Preventive and longevity medicine

### 1.1 Leading institutions

| Institution | Known for | How checked |
|---|---|---|
| Johns Hopkins Ciccarone Center for the Prevention of Cardiovascular Disease (USA) | Founded 1990. Prevention clinic and research. Strong on coronary artery calcium scoring as a tie-breaker when the statin decision is unclear. | Search only. https://www.hopkinsmedicine.org/heart-vascular-institute/cardiology/ciccarone (page refused direct reading) |
| Buck Institute for Research on Aging (USA) | Independent institute that studies only the biology of ageing: senescence, mitochondria, neurodegeneration. Laboratory science, not a clinic. | Opened. https://www.buckinstitute.org/about/ |
| NUS Academy for Healthy Longevity, Singapore | Founded 2023. Trains clinicians in longevity medicine and opened a clinical trial centre in 2025. A public-hospital Healthy Longevity Clinic opened at Alexandra Hospital in August 2023. | Search only. https://medicine.nus.edu.sg/ahl/ |
| HUNT Study / Cardiac Exercise Research Group, NTNU (Norway) | Source of the non-exercise fitness estimate the app already uses for Fitness Age. | Via PubMed record PMID 27866655 |
| Population Health Research Institute, McMaster University (Canada) | Runs PURE and INTERHEART, the large studies that include South Asia and the Middle East. | Via PubMed records PMIDs 25982160, 17227980 |
| Abu Dhabi Department of Health | Issued a Healthy Longevity Medicine Clinic standard in October 2024. It is the local rule-book for what a longevity clinic must assess. | Already in `~/business/learnings.md`; not re-opened |

The Cooper Institute (Dallas) and the University of Glasgow cardiometabolic group are often named in this field. I did not open their pages. Unverified.

### 1.2 Researchers and key work (public academic work only)

- Morgan Levine and colleagues: PhenoAge (PMIDs 29676998, 30596641).
- Daniel Belsky and colleagues: DunedinPACE, a pace-of-ageing measure (PMID 35029144).
- Mahdi Moqri, Vadim Gladyshev and the Biomarkers of Aging Consortium: the framework papers that say validation is still missing (PMIDs 37657418, 38355974).
- Albert Higgins-Chen and colleagues: showed that epigenetic clocks carry technical noise that makes single-person tracking unreliable (PMID 36277076).
- Satoru Kodama and colleagues: fitness and mortality meta-analysis (PMID 19454641).
- Darryl Leong, Salim Yusuf and colleagues: grip strength in PURE (PMIDs 25982160, 27104109).
- Carlos Celis-Morales and colleagues: grip strength in UK Biobank (PMID 29739772).
- Naveed Sattar and Jason Gill: type 2 diabetes in South Asians (PMID 26489808).
- Annabelle Volgman and colleagues: AHA statement on cardiovascular disease in South Asians (PMID 29794080).
- Julia Hippisley-Cox and colleagues: QRISK3 (PMID 28536104).
- Sadiya Khan and colleagues: PREVENT equations (PMID 37947085).
- Allan Sniderman and colleagues: ApoB (PMID 31642874). Florian Kronenberg and colleagues: Lp(a) consensus (PMID 36036785).

### 1.3 Guidelines and reviews

**Biological age and healthspan scores**

| Source | What it says | Strength |
|---|---|---|
| Levine 2018, PMID 29676998; Liu 2018, PMID 30596641 | PhenoAge predicts death and disease in US survey data. Authors ask for testing in other cohorts. | Good observational evidence in the USA. No trial shows that lowering it improves health. |
| Zhu 2024, PMID 39578829 | In elderly Chinese people a newly built index was better calibrated than PhenoAge. | Suggests PhenoAge does not carry over perfectly to Asian groups. One study. |
| Moqri 2023 and 2024, PMIDs 37657418, 38355974 | No ageing biomarker is yet validated for clinical use. Sets out what validation needs. | Expert consensus. |
| Higgins-Chen 2022, PMID 36277076 | The same sample can give different epigenetic ages on repeat testing. | Strong technical evidence. |
| Belsky 2022, PMID 35029144 | DunedinPACE measures pace of ageing from blood DNA methylation. | Promising in cohorts. Not a clinical test. |

I found no study of PhenoAge in South Asian or Gulf populations. Its inputs include MCV and red-cell distribution width. Iron deficiency and thalassaemia trait change both. Both are common in the app's regions (prevalence not checked this session). So the score may read "older" for reasons that have nothing to do with ageing. This is my reasoning, not a published finding. Flag it for the clinician.

**Fitness and strength as predictors**

| Source | What it says | Strength |
|---|---|---|
| Kodama 2009, PMID 19454641 | 33 studies. Each 1 MET higher fitness: all-cause death risk ratio 0.87, heart disease 0.85. Below 7.9 METs counts as low. | Strong, consistent observational evidence. |
| Mandsager 2018, PMID 30646252 | No upper limit of benefit was seen. | Large single-centre cohort. |
| Ross 2016 AHA statement, PMID 27881567 | Fitness should be treated as a clinical vital sign. | Scientific statement. |
| Nauman 2017, PMID 27866655 | Estimated fitness without an exercise test predicts cardiovascular and all-cause death in the HUNT cohort. | Good, but a Norwegian population. |
| Leong 2015, PMID 25982160 | Grip strength predicts death in 17 countries. The authors state it is unknown whether raising strength lowers death risk. | Strong for prediction. Not proof of cause. |
| Leong 2016, PMID 27104109 | Grip norms differ by region. Use region-specific ranges. | Reference data from 21 countries. |

**Cardiovascular risk tools and the populations behind them**

| Tool | Built on | Note for South Asian and Middle Eastern members |
|---|---|---|
| QRISK3 (PMID 28536104) | English primary-care records | Includes ethnicity, with separate Indian, Pakistani and Bangladeshi categories. The best fit of the common tools for South Asians, but built on people living in England. NICE NG238 recommends it for ages 25 to 84 (search only). |
| SCORE2 (PMID 34120177) | European cohorts, four risk regions | No ethnicity term. |
| Pooled Cohort Equations (PMID 24222018) | US White and Black adults | The 2026 guideline says these overestimate by roughly 40 to 50%. |
| PREVENT (PMID 37947085) | US adults | Now the US default for ages 30 to 79. No South Asian term, so the 2026 guideline handles that by naming ancestry as a risk enhancer. |
| WHO charts 2019 (PMID 31488387) | Recalibrated for 21 world regions | The only tool here designed for use in South Asia and North Africa/Middle East themselves. |

A 2022 review notes that most scores over- or under-estimate risk outside the population they came from (PMID 35887677). I found no validation study of any score in people living in Pakistan or the UAE this session.

South Asian background facts: first heart attacks come earlier, explained by risk factors arriving at younger ages (PMID 17227980). Type 2 diabetes arrives 5 to 10 years earlier and at lower BMI (PMID 26489808). WHO action points for Asian BMI are 23 and 27.5 (PMID 14726171). High Lp(a) is a large burden in South Asians (PMID 30667276).

**Lipid guidelines**

- 2026 ACC/AHA dyslipidaemia guideline, DOI 10.1016/j.jacc.2025.11.016 (ACC press release opened: https://www.acc.org/About-ACC/Press-Releases/2026/03/13/18/01/ACCAHA-Issue-Updated-Guideline-For-Managing-Lipids-Cholesterol). PREVENT risk bands: under 3%, 3 to under 5%, 5 to under 10%, 10% and over. LDL-C goals: under 100 mg/dL for borderline and intermediate risk, under 70 for high risk, under 55 for very high risk. Lp(a) once in adulthood; 125 nmol/L (50 mg/dL) or more means about 1.4 times the risk. ApoB for residual risk. Calcium scoring used selectively.
- 2019 ESC/EAS dyslipidaemia guideline, PMID 31504418, and 2021 ESC prevention guideline, PMID 34458905. European equivalents with lower LDL goals by risk tier.
- Non-fasting lipid samples are acceptable for routine profiles (EAS/EFLM consensus, PMID 27122601).
- Metabolic syndrome definition the app uses: Alberti 2009, PMID 19805654. Still the standard reference.

**What lifestyle changes move, and by how much**

| Change | Effect | Source and strength |
|---|---|---|
| Structured exercise in type 2 diabetes | HbA1c down about 0.67 percentage points; more with over 150 minutes a week. Advice alone did nothing unless paired with diet. | Meta-analysis of trials, PMID 21540423. Strong. |
| Intensive lifestyle programme in prediabetes | 58% fewer new diabetes cases over about 3 years; metformin 31%. | Randomised trial, PMID 11832527. Strong. Works in Asian Indians too, PMID 16391903. |
| Endurance training | Blood pressure down about 8/5 mmHg in people with hypertension; about 2/2 in prehypertension; under 1 in normal. | Meta-analysis, PMID 23525435. Strong. |
| Weight loss | About 1 mmHg lower blood pressure per kg lost. | Meta-analysis, PMID 12975389. Strong. |
| Lower sodium plus DASH diet | Stepwise blood-pressure falls. | Randomised feeding trial, PMID 11136953. Strong. |
| Soluble fibre | Small LDL fall: three bowls of oatmeal a day gave about 0.13 mmol/L. | Meta-analysis, PMID 9925120. Real but small. |
| Weight loss and lipids | Triglycerides and LDL fall; HDL rises once weight is stable. | Meta-analysis, PMID 1386186. Moderate. |
| Weight loss and CRP | CRP falls roughly in step with weight lost. | Systematic review, PMID 17210875. Moderate. |
| Mediterranean diet with olive oil or nuts | Fewer major cardiovascular events in high-risk adults. | Randomised trial, PMID 29897866. Strong, Spanish population. |
| Lp(a) | Lifestyle barely changes it. | 2026 ACC/AHA guideline; EAS consensus PMID 36036785. |

### 1.4 Textbooks

Not opened this session, so unverified: *Braunwald's Heart Disease* (prevention chapters), *Harrison's Principles of Internal Medicine*, *ACSM's Guidelines for Exercise Testing and Prescription*. Confirm current editions before citing.

### 1.5 What this means for the app

Safe as education:
- Show fitness (estimated VO2 max) and grip strength as the headline longevity measures. They have the best evidence and training changes them.
- Use region-specific grip norms (PMID 27104109), not Western ones.
- Keep Asian BMI points (23 and 27.5) and the South Asian waist cut-offs already in the app.
- Tell South Asian members, in plain words, that heart and diabetes risk tends to arrive earlier in their background and that an earlier check-up is sensible.
- Tell every adult that an Lp(a) test once in life is now recommended, and that it is inherited and not fixed by diet or training.
- Quote effect sizes honestly: "structured exercise lowers HbA1c by roughly half to three-quarters of a point in people with diabetes".

Needs a clinician:
- Any 10-year risk percentage for a named member. A calculator that turns a member's data into a personal risk figure to guide treatment is very likely medical-device software. Explain the tools and send members to a doctor for the number.
- Any decision about statins, blood-pressure medicine or calcium scoring.

Must never claim:
- That a member's "biological age" is their true age, or a diagnosis.
- That the app reverses, slows or treats ageing.
- That a better score means lower disease risk for that person.

Wording to use for Biological Age: "an estimate from your blood results, based on US research; it can be thrown off by anaemia, infection or a hard training week".

### 1.6 Weak or contested evidence

- All biological-age scores. No trial shows that moving the score moves outcomes.
- Consumer epigenetic age tests. Repeat-test noise is documented (PMID 36277076). I found no independent review of the consumer products themselves.
- Whether raising grip strength lowers death risk. Unknown (PMID 25982160).
- How well any risk score works in Pakistan or the Gulf. Not found.

---

## 2. Laboratory medicine: reading routine blood reports

### 2.1 Leading institutions

| Institution | Known for | How checked |
|---|---|---|
| EFLM (European Federation of Clinical Chemistry and Laboratory Medicine) Biological Variation Database | Free database of how much each blood marker naturally varies within one person and between people. Lets you work out whether a change between two results is real. Covers about 143 markers. | Search only (site returned only its title on direct reading). https://biologicalvariation.eu/ ; method paper PMID 29222339 |
| Mayo Clinic Laboratories (USA) | Public test catalogue with reference values, "useful for" notes and interpretation for each test. | Search only. https://www.mayocliniclabs.com/test-catalog |
| Johns Hopkins Pathology | Named by the owner. | Not opened. Unverified. |
| KDIGO | Global kidney guidelines. | Via PMID 38490803 |
| American Diabetes Association | Yearly Standards of Care. The 2027 edition was released on 14 December 2026 (search only). | 2026 edition PMID 41358893 |

ARUP Consult (University of Utah) and the Aga Khan University clinical laboratories in Karachi are relevant. I did not open either. Unverified.

### 2.2 Researchers and key work

- Aasne Aarsand, Sverre Sandberg and the EFLM biological variation group (PMID 29222339).
- Lesley Inker, Andrew Levey and colleagues: the race-free kidney function equation (PMID 34554658).
- Jonas Pettersson and colleagues: exercise and liver enzymes (PMID 17764474).
- Marc Sim, Peter Peeling and colleagues: iron in athletes (PMID 31055680).
- Margo Mountjoy and colleagues: the 2023 IOC statement on relative energy deficiency in sport (PMID 37752011).

### 2.3 Core principles

1. **A reference range is the middle 95% of a healthy group measured by that lab's method.** So 1 healthy person in 20 falls outside on any single test. On a 20-test panel, the arithmetic chance that a healthy person has at least one flag is about 64% (1 minus 0.95 to the power 20, assuming independent tests). The standard for setting ranges is CLSI EP28 (not opened, unverified).
2. **Ranges belong to the lab.** Methods and units differ. Always read the range printed on the report. Never apply a range from a textbook or another lab.
3. **Units matter.** Glucose, cholesterol, creatinine, vitamin D, B12 and testosterone are each reported in two common unit systems. A reader that guesses the unit will sometimes be wrong by a large factor.
4. **One result is a snapshot.** Markers vary within a person from day to day. A change is only real if it is bigger than the combined lab and biological noise (the "reference change value"). The EFLM database supplies the inputs.
5. **Context changes results.** Recent hard training, illness, fasting state, time of day, cycle phase, pregnancy, supplements and medicines all shift values.
6. **How far outside matters more than whether.** A value just outside range in a well person usually needs a repeat. A value far outside, or one that fits symptoms, needs a clinician soon. The list of "urgent" values must be set by a clinician, not by this report.

### 2.4 Marker-by-marker sources

| Marker | Source | What it says | Strength |
|---|---|---|---|
| Lipids, ApoB, Lp(a) | 2026 ACC/AHA (DOI above); PMIDs 31642874, 36036785, 27122601 | Goals depend on risk tier. ApoB adds information when triglycerides are high. Lp(a) once. Non-fasting is fine. | Guideline level. |
| HbA1c and glucose | ADA Standards of Care 2026, PMID 41358893 | Prediabetes: HbA1c 5.7 to 6.4% or fasting glucose 100 to 125 mg/dL (search summary of the ADA table). Diagnosis of diabetes needs two abnormal results unless symptoms are clear. Conditions that affect red cells make HbA1c unreliable. | Guideline level. The 6.5% diabetes threshold is standard but I did not see the table text itself. |
| HbA1c and anaemia | English 2015, PMID 25994072 | Iron deficiency and abnormal red-cell indices shift HbA1c. | Systematic review. Moderate. |
| Ferritin and iron | WHO 2020 ferritin guideline (https://www.who.int/publications/i/item/9789240000124, page opened, thresholds from search summary); BSG 2021, PMID 34497146 | Ferritin is the test for iron stores in well people. It rises with inflammation, so WHO allows a higher cut-off (under 70 µg/L in adults) when infection or inflammation is present. That recommendation is conditional with low-certainty evidence. The healthy-adult cut-off was not confirmed this session. In men and in women after menopause, iron deficiency anaemia needs investigation of the gut. | Guideline level; the inflammation cut-off is weak. |
| Iron in athletes | Sim 2019, PMID 31055680 | Athletes, especially women and endurance athletes, are prone to low iron. Timing of the blood test relative to training matters. | Narrative review. Moderate. |
| Vitamin D | Endocrine Society 2024, PMID 38828931; older 2011 guideline PMID 21646368 | The 2024 guideline suggests against routine vitamin D testing in healthy adults without a reason, and does not define a target level for the general population. | Guideline level; reverses the 2011 advice. |
| Vitamin D in South Asia | Siddiqee 2021, PMID 34627207 | Deficiency is very common in South Asian adults, more so in women. | Meta-analysis; wide variation between studies. |
| Vitamin B12 | NICE NG239 (search only; site blocked); Stabler 2013, PMID 23301732 | NICE gives bands for total B12 of roughly under 180 ng/L (deficiency), 180 to 350 (indeterminate) and over 350 (unlikely), and says to use the local lab's validated thresholds where they differ. Metformin and low dietary intake are named risks. Over-the-counter B12 can raise the blood level without fixing a deficiency. | Guideline level. The exact bands were read from a jumbled search extract. Check against the NICE table. |
| Thyroid | ATA 2014, PMID 25266247 | TSH is the first test. Treatment decisions need a clinician. | Guideline level. |
| Biotin interference | FDA safety communication, updated November 2019 (search only) | Biotin in hair and nail supplements can give falsely low or high results on some tests, thyroid tests and troponin included. Patients should tell the lab. | Regulator notice. |
| Liver panel | ACG 2017, PMID 27995906; BSG 2018, PMID 29122851 | A mildly raised result should be assessed in context and repeated, not ignored and not over-read. | Guideline level. |
| Liver enzymes and training | Pettersson 2008, PMID 17764474 | Heavy weight training raised AST, ALT, CK and LDH for at least 7 days in healthy men. | Small study (single small study, but widely cited and physiologically clear). |
| Kidney | CKD-EPI 2021, PMID 34554658; KDIGO 2024, PMID 38490803 | Kidney function is estimated from creatinine without a race term. Chronic kidney disease needs abnormality for over 3 months. | Guideline level. |
| Creatinine in muscular people or creatine users | — | Widely said to read high. Not checked this session. Unverified. |
| hsCRP | CDC/AHA 2003, PMID 12551878 | Risk bands under 1, 1 to 3, over 3 mg/L, based on two measures two weeks apart. Very high values point to infection and should be repeated. | Scientific statement. Old but still the reference. |
| Testosterone | Endocrine Society 2018, PMID 29562364 | Diagnose low testosterone only with symptoms plus clearly and repeatedly low morning levels. No screening of the general population. | Guideline level. |
| Low energy availability | IOC 2023, PMID 37752011 | Under-fuelling can lower sex hormones, thyroid hormone and bone health in athletes of both sexes. | Consensus statement. |
| PCOS | International guideline 2023, PMID 37580314 | Diagnosis needs a clinician and set criteria. | Guideline level. |
| Full blood count | BSG 2021, PMID 34497146 (anaemia pathway) | No single guideline for the whole count was checked. | Partly unverified. |

### 2.5 Textbooks

Not opened, unverified: *Tietz Textbook of Laboratory Medicine*; *Henry's Clinical Diagnosis and Management by Laboratory Methods*; Fraser, *Biological Variation: From Principles to Practice*.

### 2.6 What this means for the app

Rules the evidence supports (education, not diagnosis):

1. **Read the printed range and the printed unit.** If either is missing, show the value and say the app cannot comment. Never substitute a stored range.
2. **Keep the two-tier rule already in learnings.** "Outside your lab's range" may prompt action. "Inside the range but short of a preferred target" is described only.
3. **Ask four questions before commenting on any report:** hard training in the last 7 days; illness or fever in the last 2 weeks; any supplement with biotin (hair, skin and nail products); fasting or not. Then:
   - hard training yes: do not comment on AST, ALT, CK or LDH beyond "often raised after training; repeat after a rest week" (PMID 17764474);
   - illness yes: do not interpret ferritin, CRP or white cells; hold the Biological Age update;
   - biotin yes: add a note on thyroid results and tell the member to mention it to the lab.
4. **Do not show HbA1c as reliable when haemoglobin or red-cell indices are out of range.** Say so and suggest a clinician check (PMID 25994072).
5. **Do not call a change "better" or "worse" unless it clears the reference change value.** Build a small table of within-person variation from the EFLM database for the markers the reader handles. Until then, say "about the same" for small changes.
6. **Do not push vitamin D testing or a vitamin D target.** If a member's lab flags it low, say so and point to a clinician or pharmacist. This sits with the supplements policy (food first).
7. **Never grade testosterone from one result.** Show it against the lab range, explain morning and repeat testing, and stop there.
8. **Lp(a):** if present, explain it is inherited and needs only one test. If absent in an adult with family history of early heart disease, suggest asking a doctor about it.
9. **South Asian members:** show the ancestry note next to lipid results.
10. **Count the flags honestly.** On a wide panel, tell the member that one or two mild flags are expected by chance in healthy people.
11. **Hold Biological Age when inputs are distorted** (illness, anaemia flags, test within 7 days of very hard training). Show "not updated this time" with the reason.

Needs a clinician:
- Any value far outside range, any flag with symptoms, any anaemia in a man or a woman past menopause, any kidney or liver flag that persists on repeat, anything about thyroid, testosterone, or starting, stopping or dosing a medicine.
- The list of "contact a doctor today" thresholds. A doctor must write and sign it.

Must never claim:
- A diagnosis from a report ("you have prediabetes", "you are iron deficient", "your thyroid is underactive"). Say "this result is in the range doctors call…" and "please confirm with a doctor".
- That a supplement will correct a result.
- That an "optimal range" narrower than the lab's is established medicine. If the app uses one, label it [J] judgement.

Regulatory flag: software that takes a person's lab values and returns a condition label or a treatment suggestion is the textbook case of medical-device software under EU-style rules, and almost certainly under the UAE's. Describing a result against the lab's own printed range, with general education, is the safer side of the line. Plan-building from blood results should adjust food and training only, never medicines, and should be framed as general wellness.

### 2.7 Weak or contested

- Ferritin cut-offs. They differ between WHO, gastroenterology and sports sources, and the inflammation-adjusted cut-off rests on low-certainty evidence.
- Vitamin D targets. The 2011 and 2024 Endocrine Society guidelines disagree.
- "Optimal" ranges of any kind.
- How well reference ranges printed by labs in Pakistan and the UAE fit local populations. Not checked.

---

## 3. Genetic testing

### 3.1 Leading institutions

| Institution | Known for | How checked |
|---|---|---|
| Johns Hopkins McKusick-Nathans Department of Genetic Medicine | Home of OMIM, the reference catalogue of human genes and genetic disorders, begun by Victor McKusick. | Search only. https://www.hopkinsmedicine.org/genetic-medicine/about-us/history |
| American College of Medical Genetics and Genomics (ACMG) | Position statements on consumer tests, polygenic scores, and the list of findings labs should report. | Via PMIDs 26681314, 36920474, 37347242 |
| CPIC (Clinical Pharmacogenetics Implementation Consortium) | Peer-reviewed guidance on how to act on a gene result for a given medicine. It assumes the result already exists and does not say who should be tested. Now hosted by ClinPGx. | Search only. https://cpicpgx.org/ (redirects to https://www.clinpgx.org/cpic); founding paper PMID 21270786 |
| Genes & Health, Queen Mary University of London | Long-term study of British Pakistani and Bangladeshi volunteers, aiming for 100,000. The main source of genetic evidence for people of Pakistani heritage. | Search only. https://www.qmul.ac.uk ; paper PMID 35945198 |
| Broad Institute / Massachusetts General Hospital | Polygenic score methods (PMID 30104762) and work on their bias (PMID 30926966). | Via PubMed records |
| Dubai Health Authority | Hosts the UAE genome law text and has published Standards for Genomic Services (2026). | Law PDF opened. Standards document not opened. |

ClinGen and the Wellcome Sanger Institute are also central. Not opened. Unverified.

### 3.2 Researchers and key work

- Stephany Tandy-Connor and colleagues: false positives in consumer raw data (PMID 29565420).
- Michael Weedon, Caroline Wright and colleagues: SNP chips and rare variants (PMID 33589468).
- Rachel Horton, Anneke Lucassen and colleagues: BMJ practice guide to consumer tests (PMID 31619392).
- Alicia Martin and colleagues: polygenic scores and health disparities (PMID 30926966).
- Amit Khera, Sekar Kathiresan and colleagues: genome-wide polygenic scores (PMID 30104762).
- Minxian Wang and colleagues: coronary disease score validated in South Asians (PMID 32762905).
- Qin Qin Huang, Hilary Martin and colleagues: how scores transfer to British Pakistani and Bangladeshi people (PMID 35945198).
- Nick Webborn, Alun Williams and colleagues: sports genetics consensus (PMID 26582191).
- Christopher Gardner and colleagues: DIETFITS (PMID 29466592).
- Gareth Hollands, Theresa Marteau and colleagues: genetic risk information does not change behaviour (PMID 26979548).
- Jesse Swen and colleagues: the PREPARE pharmacogenetics trial (PMID 36739136).
- Yaniv Erlich, Melissa Gymrek and colleagues: re-identification from genomic data (PMIDs 30309907, 23329047).

### 3.3 Guidelines and reviews

| Topic | Source | What it says | Strength |
|---|---|---|---|
| Consumer gene tests | ACMG 2016, PMID 26681314 | A genetics professional should be involved in ordering and interpreting. Consumers should be told what a test can and cannot say, and labs should be accredited. | Position statement. |
| Raw-data accuracy | PMID 29565420 | 40% of variants in consumer raw data were false positives on clinical re-test. | Single lab series but large effect. |
| Rare variants on chips | PMID 33589468 | For very rare disease-causing variants, most chip "positives" are wrong. | Strong, UK Biobank scale. |
| Polygenic scores | ACMG 2023, PMID 36920474; PMID 30926966 | Scores give probability, not diagnosis. A low score does not rule out risk. Scores built on Europeans perform worse in others. Clinical use needs evidence of benefit. | Position statement plus strong evidence of bias. |
| Scores in South Asians | PMIDs 32762905, 35945198 | A coronary score has been validated in South Asians. Transfer of other scores to British Pakistani and Bangladeshi people is uneven. | Emerging. |
| Secondary findings | ACMG SF v3.2, PMID 37347242 | A short list of genes where a finding is medically actionable. Reporting is for clinical labs. | Policy statement. |
| MTHFR | ACMG 2013, PMID 23288205 | Testing has minimal clinical use. | Practice guideline. |
| Sport and fitness genes | PMIDs 26582191, 27899345, 32201388 | No consumer test should be used for talent spotting or to set training. No testing of children for this. | Three consensus or position statements that agree. |
| Gene-based diets | PMIDs 29466592, 27524815, 24439821 | Genotype did not predict who did better on low-fat or low-carb. Adding genotype to personalised advice gave no extra benefit. The US dietetics academy says nutrigenetic testing is not ready for routine practice. | Two large randomised trials. Strong. |
| Does knowing genetic risk change habits? | PMID 26979548 | No. | Meta-analysis. Moderate to strong. |
| Pharmacogenomics | CPIC, PMID 21270786; PREPARE, PMID 36739136 | Acting on a 12-gene panel cut adverse drug reactions by about 30% (odds ratio 0.70) in a European trial. This is prescriber-led care. FDA authorised one consumer pharmacogenetic report in 2018 with a warning that results must not be used to stop or change a medicine, and the next day warned against tests with unapproved claims (search only). | Strong for clinic use. Not a consumer activity. |
| Privacy | PMIDs 23329047, 30309907 | Genomes can be re-identified from surnames and relatives' data. Genetic data cannot be made truly anonymous. | Strong. |

Real-world privacy events (search only): 23andMe had a data breach in 2023, entered bankruptcy, and its assets and data were sold in 2025 to a non-profit led by its founder after state lawsuits about consent. A company holding genetic data can fail, and the data becomes an asset in the sale.

### 3.4 UAE law (read from the official text)

Federal Decree-Law No. 49 of 2023 Regulating the Use of the Human Genome. PDF hosted by Dubai Health Authority. Pages 1 to 10 read. Later pages (data transfer detail, penalties, effective date) not read.

- Article 2: applies to all uses of the human genome in the UAE, free zones included.
- Article 4: no genetic or genomic screening without consent and a stated purpose.
- Article 6: consent must be written and explicit, on the Health Authority's form.
- Article 7: counselling by a specialist before the sample. Analysis only in labs accredited or licensed by the Health Authority. Only the agreed genetic areas may be analysed. New uses need new consent. Samples may not be sent or stored abroad without Health Authority approval.
- Article 8: right to withdraw.
- Article 9: counselling after results. Ancestry results go only to the person.
- Article 10: screening needs approval from a licensed specialist physician.

A law-firm summary gives 1 December 2023 as the effective date. Unverified.

Pakistan: I did not check what law, if any, governs consumer genetic tests there. Unverified.

### 3.5 Textbooks

Not opened, unverified: *Thompson & Thompson Genetics and Genomics in Medicine*; *Emery's Elements of Medical Genetics and Genomics*.

### 3.6 What this means for the app

Safe as education:
- A plain explainer: what a gene test can tell you, what it cannot, why results from saliva kits need confirming, why family history often tells you more.
- Family history questions (early heart disease, diabetes, cancers) as a prompt to see a doctor. Family history is not a genetic test.
- Storing a report a member already has, on the phone only, as a document they can show a doctor. No reading of it by the app.

Needs a licensed clinic or lab partner, not the app:
- Ordering any gene test for a UAE member. Consent form, counselling, lab licence and physician approval are all legal requirements.
- Any statement about what a variant means for health.
- Pharmacogenomics. Only a prescriber acts on it.

Must never do or claim:
- Accept a raw-data file and return health meaning.
- Report disease-risk variants (BRCA and similar) or polygenic risk scores.
- Change training, diet or supplements on the basis of a gene result. This includes ACTN3, ACE, MTHFR, FTO, caffeine, lactose and vitamin D genes.
- Test or interpret for anyone under 18.
- Suggest a member change a medicine because of a gene.
- Use, share or upload genetic data for anything beyond storage on the phone. Do not put it in backups.

How to "improve the gene feature" honestly: the improvement is a safe hand-off, not more interpretation. Offer the explainer, a family-history prompt, on-device storage of a clinic-issued report, and (if the owner wants testing) referral to a UAE-licensed genetics service that runs consent and counselling. Keep the zero weight in every score.

Regulatory flag: interpretation of genetic data for health is a diagnostic claim. In the UAE it also falls under the genome law and the Health Authority's genomic standards. The current design (zero weight, never uploaded) is the correct side of the line. This raises a new decision for the owner: whether to partner with a licensed UAE genetics provider or to keep the feature as education and storage only.

### 3.7 Weak or contested

- Almost all consumer "wellness", "fitness" and "nutrition" gene reports.
- Polygenic scores in people of South Asian or Arab ancestry, apart from coronary disease where early validation exists.
- Whether polygenic scores improve outcomes when used in care. Unsettled.

---

## 4. Dermatology (skin)

### 4.1 Leading institutions

| Institution | Known for | How checked |
|---|---|---|
| St John's Institute of Dermatology, Guy's and St Thomas' / King's College London | The UK's largest clinical dermatology department. Research in skin genetics, photobiology, immune skin disease and skin cancer. Trains dermatologists from many countries. | Search only. https://www.kcl.ac.uk/bmb/our-departments/st-johns-institute-of-dermatology |
| Skin of Color Society (USA) | Professional society founded in 2004 by dermatologist Susan C. Taylor to improve care, teaching and research for darker skin. | Search only (the society's own "about" address returned 404). Trade-press sources. |
| Johns Hopkins Dermatology, Ethnic Skin Program | Clinic for skin, hair and nail conditions in darker skin. Sources disagree on who currently leads it. | Search only; no official page confirmed. Treat as unverified detail. |
| American Academy of Dermatology (AAD) | US guidelines for acne and eczema; public position on skin apps. | Skin-app page opened: https://www.aad.org/public/diseases/skin-cancer/find/skin-cancer-app |
| Stanford Dermatology | The Diverse Dermatology Images work on AI and skin tone. | Via PMID 35960806 |
| Cochrane Skin | Systematic reviews of acne, eczema, dandruff and hair-loss treatments. | Via PMIDs 32356369, 25933684, 27225981 |

Henry Ford Health dermatology (photomedicine and pigment research) and the British Association of Dermatologists are important. Pages not opened. Unverified here, though Henry Ford authors appear on PMID 32335182.

### 4.2 Researchers and key work

- Rachel Reynolds and the AAD acne guideline group (PMID 38300170).
- Robert Sidbury and the AAD eczema group (PMID 36641009). Andreas Wollenberg and the European eczema group (PMID 35980214).
- Adèle Green and colleagues: the Nambour sunscreen trials (PMIDs 23732711, 21135266).
- Thierry Passeron and colleagues: photoprotection by skin type, and visible light in melasma (PMIDs 33764577, 25443629).
- Henry Lim and colleagues: tinted sunscreens (PMID 32335182).
- Valerie Callender and colleagues: dark marks after inflammation in darker skin (PMID 20725554).
- Anne Lucky: acne across the menstrual cycle (PMID 15096370).
- Miriam Santer, Alison Layton and colleagues: the SAFA spironolactone trial (PMID 37192767).
- Roxana Daneshjou and colleagues: AI and skin tone (PMIDs 35960806, 34550305).
- Adewole Adamson and Avery Smith: machine learning and health-care disparities in dermatology (PMID 30073260).

### 4.3 Guidelines and reviews

| Topic | Source | What it says | Strength |
|---|---|---|---|
| Acne | AAD 2024, PMID 38300170; NICE NG198 (not opened) | Strong recommendations for benzoyl peroxide, topical retinoids, topical antibiotics used with benzoyl peroxide, and oral doxycycline; isotretinoin for severe acne. Weaker, conditional support for salicylic acid, azelaic acid, hormonal options and spironolactone. | Guideline level. |
| Acne, over-the-counter actives | Cochrane 2020, PMID 32356369 | Azelaic acid is probably less effective than benzoyl peroxide and probably similar to tretinoin. Evidence for salicylic acid, nicotinamide, zinc and fruit acids is low or very low quality. | Systematic review. Low to moderate. |
| Niacinamide | PMIDs 16029679, 12100180, 7657446 | Small trials show better skin appearance, less pigment transfer, and an acne effect similar to topical clindamycin. | Small trials, some industry-run. Low to moderate. |
| Retinol and retinoids | PMIDs 17515510, 18046911 | Tretinoin has the best evidence for sun-damaged skin. Retinol improved fine wrinkles in a small trial. | Tretinoin strong (a medicine). Retinol moderate. |
| Vitamin C | PMIDs 28805671, 29104718 | Plausible biology. Clinical evidence is limited and depends heavily on the formula. | Low. |
| Eczema | AAD 2023, PMID 36641009; European guideline PMID 35980214 | Moisturisers are strongly recommended as the base of care. Prescription creams for flares. Recommends against topical antimicrobials and antihistamines for eczema itself. | Guideline level. |
| Sunscreen and ageing | PMID 23732711 | Daily sunscreen users showed 24% less skin ageing over 4.5 years. | Randomised trial. Strong (Australian, lighter skin). |
| Sunscreen and melanoma | PMID 21135266 | Fewer melanomas in the daily-sunscreen group at long-term follow-up. | Randomised trial. Moderate. |
| Sunscreen and vitamin D | PMID 30945275 | Real-life sunscreen use has little effect on vitamin D. | Systematic review. Moderate. |
| Photoprotection in darker skin | PMIDs 33764577, 32335182 | Darker skin needs protection against visible light and long UVA for pigment problems. Tinted products with iron oxides provide it. Untinted sunscreens do not. | Expert recommendations plus trials. Moderate. |
| Melasma | PMIDs 31802394, 25443629 | Hydroquinone and triple-combination cream have the strongest evidence. Sun and visible-light protection is essential. A visible-light-blocking sunscreen reduced relapse. | Evidence review plus one trial. |
| Tranexamic acid for melasma | PMIDs 38843906, 36332095 | Effective in trials, alone or combined. Dosing and long-term safety are not settled. It is a prescription medicine with clotting risks. | Meta-analyses with high inconsistency. Clinician only. |
| Dark marks after inflammation | PMID 20725554 | Common and long-lasting in darker skin. Treat the cause first, protect from sun, then lightening agents. | Review. |
| Diet and acne | PMIDs 17616769, 30096883 | One small trial found a low-glycaemic-load diet improved acne. Dairy is linked to acne in observational studies with clear bias. | Low. |
| Cycle and skin | PMIDs 25683236, 15096370, 11712049, 25161758 | Around half to two-thirds of women report or show a premenstrual acne flare. In one study 63% had about a 25% rise in inflamed spots. | Observational. Consistent. |
| Adult female acne and hormones | PMIDs 37192767, 37580314 | Spironolactone improved acne in women in a randomised trial. Acne with irregular cycles or excess hair growth should prompt a check for PCOS. | Strong trial; clinician only. |

AAD's public sunscreen advice (broad spectrum, SPF 30 or more, water resistant) is well known. I did not open the page this session. Unverified here. EU limits on retinol in cosmetics and pregnancy advice are already in the app's skin ingredient research file and were not re-checked.

### 4.4 Textbooks

Not opened, unverified: *Rook's Textbook of Dermatology*; Bolognia, *Dermatology*; *Fitzpatrick's Dermatology*; *Taylor and Kelly's Dermatology for Skin of Color*.

### 4.5 What this means for the app

Safe as education and cosmetic routine:
- A simple routine: gentle cleanser, moisturiser, daily sunscreen. For any pigment concern, a tinted sunscreen with iron oxides.
- Cosmetic-ingredient suggestions only, with honest strength labels: niacinamide (small trials), azelaic acid in cosmetic strength (moderate), salicylic acid (low), vitamin C (low), retinol (moderate, not in pregnancy or when trying to conceive).
- Cycle-linked expectation setting: "spots often flare in the week before a period; this is common". Link the skin log to the cycle log so the member can see their own pattern.
- Food guidance at the level the evidence allows: "a lower-sugar, lower-glycaemic pattern may help some people with acne; evidence is limited". No dairy bans.
- Progress photos under the same light, compared with the member's own earlier photos, not against a universal standard.

Needs a clinician (the app says "see a dermatologist or doctor" and stops):
- Anything that would be treated with a medicine: benzoyl peroxide and adapalene (likely medicines in the UAE per existing learnings), tretinoin, hydroquinone, antibiotics, isotretinoin, spironolactone, tranexamic acid, steroid creams.
- Melasma that does not settle with sun protection.
- Eczema beyond moisturiser advice.
- Acne with scarring, with irregular periods or excess hair, or with low mood.
- Any mole, sore that does not heal, or changing lesion. The app should carry a standing line: "this app cannot check moles or skin cancer; see a doctor".

Must never claim:
- A named condition from a photo ("you have acne grade 3", "melasma", "rosacea", "eczema", "fungal infection").
- That a product treats, cures or prevents a skin disease.
- That the scan is as good as a dermatologist.
- That it works equally well on every skin tone, unless tested and shown.

Wording that stays cosmetic: describe what is visible ("more red spots than last month on the cheeks", "uneven tone on the forehead"), not what it is.

### 4.6 Weak or contested

- Diet and acne.
- Vitamin C serums.
- Most "skin supplement" claims (not searched in depth; unverified).
- Any numeric "skin age" or "skin score". I found no validated standard for one.

---

## 5. Hair and scalp

### 5.1 Institutions and people

- European Dermatology Forum guideline group for pattern hair loss, led from Charité Berlin (Varvara Kanti, Ulrike Blume-Peytavi), PMID 29178529.
- University of Miami hair group (Antonella Tosti, Mariya Miteva): low-dose oral minoxidil review and traction alopecia (PMIDs 32622136, 29670386).
- Sergio Vañó-Galván and colleagues, Madrid: safety of low-dose oral minoxidil in 1,404 patients (PMID 33639244).
- Aditya Gupta and colleagues: network meta-analysis of treatments in men (PMID 35107565).
- Elise Olsen and colleagues, Duke: iron and hair loss (PMID 20947203).
- Cochrane reviews: female pattern hair loss (PMID 27225981), antifungals for seborrhoeic dermatitis (PMID 25933684).

Institution pages were not opened. Roles are as given on the PubMed records.

### 5.2 Guidelines and reviews

| Topic | Source | What it says | Strength |
|---|---|---|---|
| Pattern hair loss, men and women | European S3 guideline, PMID 29178529 | Topical minoxidil for both sexes and oral finasteride for men have the best evidence. | Guideline level. Both are medicines. |
| Pattern hair loss in women | Cochrane 2016, PMID 27225981 | Topical minoxidil beats placebo. Evidence for other options is thin. | Systematic review. Moderate for minoxidil. |
| Comparing treatments in men | PMID 35107565 | Ranks oral and topical options by effect. | Network meta-analysis. Moderate. |
| Low-dose oral minoxidil | PMIDs 33639244, 32622136 | Generally tolerated; 1.7% stopped for side effects in a large case series. | Observational. Prescription only. |
| Telogen effluvium (diffuse shedding) | PMID 26500992 | Shedding follows a trigger by some weeks to months: illness, childbirth, crash dieting, stress, thyroid disease, some medicines. Usually settles when the trigger is removed. | Narrative review. |
| Iron and hair | PMIDs 20947203, 14708596, 16635664, 12190640 | Conflicting. A large controlled study found iron deficiency no more common in women with hair loss than in controls. An earlier study found lower ferritin in some hair-loss groups. | Contested. |
| Supplements | PMIDs 30547302, 28243487, 28879195 | No good evidence for vitamins, minerals or biotin without a proven deficiency. Excess vitamin A and selenium can cause hair loss. | Reviews. Moderate. |
| Dandruff and seborrhoeic dermatitis | PMIDs 27148560, 25933684 | A yeast-linked, relapsing scalp condition. Ketoconazole works about as well as steroid creams with fewer side effects. Long-term data are thin. | Systematic review. Moderate. |
| Traction alopecia | PMID 29670386 | Caused by tight styles pulled over time. Reversible early, permanent later. Loosening styles is the treatment. | Review. |
| Rosemary oil | PMID 25842469 | One small trial found it similar to 2% minoxidil at six months. | Single small trial. Weak. |
| Hair density norms | PMID 37604232 | Density differs by ethnicity, scalp area and measuring method. | Systematic review. Means no single "normal" number exists. |

Relative energy deficiency in athletes (PMID 37752011) and rapid weight loss are plausible triggers for shedding in the app's own users. A cut that is too hard may show up as hair shedding two to three months later.

### 5.3 Textbooks

Not opened, unverified: Tosti, *Dermoscopy of the Hair and Nails*; Blume-Peytavi and colleagues, *Hair Growth and Disorders*.

### 5.4 What this means for the app

Safe as education:
- Explain the two common patterns in plain words: gradual thinning in a pattern, and sudden all-over shedding after a trigger.
- A trigger look-back: when a member reports shedding, show what happened two to four months earlier in their own log (illness, large calorie deficit, rapid weight loss, childbirth, a very stressful period). This is a strong, honest use of the app's cross-feature memory.
- Guardrail on the nutrition side: if a member is in a steep deficit and logs shedding, suggest easing the deficit and adequate protein. Frame as general nutrition, not treatment.
- Traction advice: loosen tight styles, vary the parting, avoid constant tension. Relevant for tight buns, braids and some head-covering under-styles. Purely behavioural.
- Scalp care: regular washing; an anti-dandruff shampoo from a pharmacy if flaking persists. Do not name a medicine ingredient as the app's recommendation.
- Biotin warning: it does not help without deficiency and it distorts blood tests.

Needs a clinician:
- Minoxidil, finasteride, spironolactone, ketoconazole and any other medicine.
- Blood tests for hair loss (ferritin, thyroid). The app may say "doctors often check iron and thyroid for shedding"; it must not order, target or interpret.
- Patchy loss, scarring, redness, pain, loss of eyebrows, or hair loss in a child.
- Hair loss with irregular periods or new facial hair (possible PCOS, PMID 37580314).
- Post-partum shedding that has not eased by a year.

Must never claim:
- That the camera can tell pattern loss from shedding, or diagnose any scalp condition.
- A hair density "score" against a universal normal.
- That any oil, supplement or routine regrows hair.
- A ferritin target for hair.

### 5.5 Weak or contested

- Iron and hair.
- Oils and natural products.
- Any phone-camera measure of hair density. I found no validation study of a consumer phone tool this session.

---

## 6. AI and phone-camera skin and scalp assessment

### 6.1 State of the evidence

| Source | What it shows | Strength |
|---|---|---|
| Esteva 2017, PMID 28117445 | A deep network matched dermatologists at classifying skin-cancer images in a test set. | Landmark. Curated images, not real use. |
| Liu 2020, PMID 32424212 | Google's system matched dermatologists on 26 conditions from clinic photos (top-1 accuracy 0.66 against 0.63). | Strong retrospective study. Clinic-quality inputs. |
| Daneshjou 2022, PMID 35960806 | On a biopsy-proven, tone-balanced image set, leading models and dermatologists both did worse on dark skin. Fine-tuning on diverse images closed the gap. | Strong. |
| Daneshjou 2021, PMID 34550305; Wen 2022, PMID 34772649 | Most datasets do not report skin tone, and dark tones are scarce. | Systematic reviews. |
| Freeman 2020, PMID 32041693 | Smartphone apps for skin-cancer risk cannot be relied on. CE marking did not protect the public. | BMJ systematic review. |
| Sangers 2022, PMID 35124665 | Validation of one regulated consumer app's algorithm on clinic and user photos. | Single product. |
| Seité 2019, PMID 31446631 | Acne grading from smartphone photos: F1 scores of 84% for inflamed spots, 61% for non-inflamed, 72% for dark marks. | One company-linked study. |
| Traini 2025, PMID 40559101; Cai 2025, PMID 40570030 | AI can grade acne and other inflammatory skin disease severity well in studies. Datasets lack diversity and real-world prospective testing is missing. | Systematic reviews. |
| Annals of Internal Medicine, 1 December 2026 (news reports only) | Ten public skin-cancer apps were tested on 193 biopsy-proven lesions. None met 90% sensitivity and 80% specificity together. One missed all 20 melanomas. | Paper not opened; several consistent news reports. |
| AAD public page (opened) | Says apps that claim to diagnose can do more harm than good, and that none is FDA-approved for that. Recommends reminder and tracking apps. | Professional-body position. |

Scalp and hair: I found no systematic review of phone-camera or AI trichoscopy accuracy. Unverified. Treat as unproven.

### 6.2 What regulators treat as a medical device

- **Intended purpose decides.** If the maker says the software diagnoses, screens, monitors or guides treatment of a disease, it is a device. Words on the store page and in the app count.
- **EU.** Under MDR Rule 11, software that provides information used for diagnosis or treatment decisions is Class IIa or higher (search only; guidance MDCG 2019-11 not opened). SkinVision moved from Class I under the old directive to Class IIa under MDR in 2025 (company-sourced, search only). An older NICE briefing records the UK regulator's view that Class I was not enough for such apps (search only).
- **USA.** FDA reissued its General Wellness guidance on 6 January 2026 (law-firm summaries; FDA text not opened). Low-risk products that make only general wellness claims stay outside device rules. Disease claims bring them in. FDA has authorised a handheld skin-cancer device for use by clinicians (DermaSensor, 2024, search only). As of mid-2024 it had authorised no consumer skin-cancer app (trade press).
- **UAE.** The Emirates Drug Establishment now regulates devices under Federal Decree-Law 38/2024 with a risk-based, four-class system (secondary sources only). I found no EDE guidance specific to software this session. Decision D-013 stays open.
- **Children.** Existing learnings record the UAE Child Digital Safety Law deadline of 1 January 2027. Face photos of under-18s are high risk.

### 6.3 What this means for the app

The owner's wish is a longevity clinic that scans skin and scalp with the camera and names the problem and the fix. The evidence and the rules do not allow the "names the problem" part without device clearance. What can be built well:

Safe (cosmetic and tracking):
- Consistent photo capture: same distance, same light, guided framing.
- Describe visible features in plain cosmetic words and track change against the member's own past photos.
- Routines built from cosmetic ingredients and habits, linked to cycle, sleep, food and water logs.
- A clear "see a doctor" route with a list of signs the app cannot judge.
- Photos stay on the phone, as now.

Needed before any stronger claim:
- Test the capture and scoring on the full range of skin tones the members have, with at least the darker Monk tones well represented. Publish the result internally. The brightness-threshold bias already found shows why.
- A dermatologist reviews every output phrase.
- If the owner later wants condition labels, that is a device project: clinical validation, EDE and FDA routes, and a quality system. Plan it as a separate product decision.

Must never claim:
- "Diagnoses", "detects", "screens for", "clinical-grade", "dermatologist-level", "medical scan".
- Any skin-cancer or mole function.
- Equal accuracy across skin tones without evidence.
- A medicine as the output of a scan (existing EDE rule in learnings).

---

## 7. One-page summary: education, clinician, never

| Area | Safe as education | Needs a clinician | Never claim |
|---|---|---|---|
| Longevity scores | Fitness, grip, waist, activity trends; Biological Age as a labelled estimate | Personal 10-year risk; medicine decisions | "Your true age"; "reverses ageing" |
| Blood reports | Value against the lab's own range; what the test measures; context questions; repeat-test advice | Diagnosis; far-out values; anything about medicines; the urgent-value list | A condition label; "optimal" ranges as fact; a supplement as a fix |
| Plans from bloods | Food and training adjustments framed as general wellness | Any medical nutrition therapy for a diagnosed condition | That the plan treats a lab abnormality |
| Genes | Explainer; family history prompt; on-phone storage of a clinic report | Ordering, counselling, interpreting, pharmacogenomics | Raw-data reading; fitness or diet genes; risk scores; minors |
| Skin | Cosmetic routine; tinted sunscreen; cycle link; own-photo tracking | Medicines; melasma that persists; eczema flares; scarring acne; any mole | A named condition from a photo; cure claims; skin-cancer checks |
| Hair and scalp | Pattern explainers; trigger look-back; traction and washing habits | Minoxidil and other medicines; blood tests; patchy or scarring loss | Camera diagnosis; regrowth promises; ferritin targets |

Every row applies in the UAE, where health claims are regulated. Anything in the "never" column would read as a diagnostic or treatment claim to a regulator.

---

## 8. What I could not verify

- **Johns Hopkins, NICE and FDA pages.** All refused direct reading. Facts from them are search summaries. NICE NG239 B12 bands in particular came from a jumbled extract.
- **Institution pages not opened at all:** Cooper Institute, Johns Hopkins Pathology, ARUP, Aga Khan University labs, ClinGen, Wellcome Sanger, Henry Ford dermatology, British Association of Dermatologists, University of Miami hair clinic.
- **Every textbook.** Titles are listed as leads only.
- **Full guideline texts.** Summaries rest on abstracts and issuing-body pages.
- **WHO ferritin cut-off for healthy adults.** Only the inflammation cut-off was confirmed.
- **ADA 2027 Standards of Care** (released 14 December 2026). Not read. Check whether thresholds changed.
- **CLSI EP28**, **MDCG 2019-11**, **FDA General Wellness guidance text**, **ACMG secondary findings v3.3**, **DHA Standards for Genomic Services 2026**, and the later pages of the UAE genome law (penalties, data transfer, effective date).
- **EDE position on software as a medical device.** Nothing official found.
- **Pakistan's rules on genetic tests and on health apps.** Not searched.
- **Risk-score performance in Pakistan or the Gulf.** No validation study found.
- **PhenoAge in South Asian or Arab populations, and the effect of thalassaemia trait or iron deficiency on it.** No study found. The concern in section 1.3 is my reasoning.
- **Prevalence of thalassaemia trait and iron deficiency in Pakistan and the UAE.** Not looked up.
- **Creatine, muscle mass and creatinine.** Not looked up.
- **AI or phone-camera scalp and hair-density tools.** No review found.
- **The December 2026 Annals of Internal Medicine app study.** News reports only.
- **Google's dermatology app CE status.** Not confirmed.
- **Skin supplements (collagen and similar).** Not searched.
- **Leadership of the Johns Hopkins Ethnic Skin Program.** Sources conflict.

## 9. Open decisions touched

- **D-013 (is the rehab app a medical device under UAE law):** not settled by this work.
- **New decision for the owner:** gene testing in the UAE requires a licensed lab, a specialist physician, written consent on the Health Authority form, and counselling. Either partner with a licensed UAE genetics service or keep the feature as education and on-phone storage only.
- **New decision for the owner:** whether the skin and scalp scan stays a cosmetic tracker or becomes a regulated device project with its own validation and clearance.
