# Rehab evidence review: Knee, Hip, Pelvis, Thigh

**Date:** 2026-12-04 · **Reviewer:** Claude (desk research, no code changed)
**Scope:** `js/rehab.js` CONDITIONS with `area` Knee, Hip, Pelvis or Thigh (22 programmes plus the legacy `oa`), the range-of-motion tests they request (`js/rom.js`), and how the app shows those tests (`js/app.js`).
**Status:** Nothing here is cleared for release. Every change needs sign-off from a registered physiotherapist, and compliance review for anything user-facing (decision D-013 is still open). This builds on `docs/research/rehab-evidence-2026-11-29.md` and does not repeat its accepted changes.

Verification note: most sources were checked through search-engine summaries of the guideline or protocol page, not by reading the whole PDF. Anything marked **[UNVERIFIED]** I could not confirm from a source in this session and it rests on standard clinical practice.

---

## 0. One code-level issue behind the most dangerous conflicts

`renderRehabDashboard()` (`js/app.js:3043`) lists **every** test in `cond.tests` with a "Test" button, **from day 1, in every phase**. It does not check phase, time since surgery, or surgeon limits. So:

- ACL reconstruction (`js/rehab.js:610`) offers a **maximum single-leg hop for distance** (`hop`) and a **30 cm box drop-landing** (`landingFPPA`) from the day surgery is entered.
- PCL (`js/rehab.js:643`) offers the max hop from day 1.
- After meniscus repair (`js/rehab.js:886`) the knee-bend test tells the person to "slide your heel towards your bottom **as far as you can**" (`js/rom.js` kneeFlexion `how`), even though the surgeon's flexion limit is a clinician field (`flexionLimitDeg`).
- After hip replacement (`js/rehab.js:863`) the 30-second sit-to-stand ("as many times as you can, arms crossed, firm chair") is offered from day 1.

**Fix (applies to all four):** give each test a gate, e.g. `tests: [{ id: 'hop', fromPhase: 3, minWeeks: 16 }]`, and hide the button (or show "Not yet: your physio decides") until it is met. For range tests on a programme with a surgeon range limit, change the instruction to "bend only to the limit your surgeon set (X°)" and stop scoring above it.

---

## 1. Conflicts found, most dangerous first

| # | Programme | Line | Conflict | Why it matters | Fix |
|---|---|---|---|---|---|
| 1 | `acl` (after reconstruction) | rehab.js:610, app.js:3043 | Max single-leg hop and 30 cm drop-landing are available from day 1 | Graft is weakest in the early months. Protocols start running about 12 weeks (BTB) to 16 weeks (hamstring graft) and hop testing around 3–6 months, criteria-gated (UVA, UNM, MGB protocols below). Hop testing in research is usually done at about 6 months (PMC3462240). | Gate `hop`/`landingFPPA` to phase 3+ and at least 12 weeks after surgery (16 for hamstring graft) **and** clinician approval. [PHYSIO SIGN-OFF on exact weeks] |
| 2 | `postMeniscusRepair` | rehab.js:886 (test), 891 | Knee-bend test asks for maximum flexion, ignoring `flexionLimitDeg` | HSS phase 1 (0–6 wk): flexion limited to 90°, no loading past 90°. MGB: under 90° in weeks 3–6. Deep flexion stresses the posterior horn repair. | Cap the instruction and the scoring at the surgeon's limit; hide the test until the limit is entered. |
| 3 | `pcl` (incl. after reconstruction) | rehab.js:643, 647 | (a) Max hop from day 1. (b) Max knee-bend test in early phase (supine heel slide lets the tibia sag back). (c) Phase 1 "legExtension 3×12 light" with no range limit. | PCL protocols limit early flexion to 0–90° (SLU, Sanford), use prone or supported flexion to avoid posterior sag, and keep open-chain quad work to a 0–60° arc (NHS Lothian). Resisted open-chain extension starts around week 12 after reconstruction (SLU). | Gate `hop` to phase 3. Cap early flexion test at 90° or hide it in phase 1 when post-op. Leg extension dose: "light, only between 60° bend and straight". |
| 4 | `postTHR` | rehab.js:863 (test), 872, 870 | (a) 30-s sit-to-stand, arms crossed, as fast as possible, from day 1. (b) Phase 3 `legPress` "within your precautions" puts the hip past 90° flexion on most machines. (c) No dislocation red flag. | Posterior-approach precautions commonly include no hip flexion past 90°, no crossing legs, no inward rotation, avoid low chairs, for 6–12 weeks depending on the trust (NHS trust leaflets). A timed, arms-crossed test from a standard chair early on is a falls and flexion risk. | Hide `chairStand30` until a clinician clears it, and require a high chair. Change leg press to "seat set so your hip does not bend past a right angle; skip if your surgeon gave you hip-bend limits". Add an emergency flag (see §3). |
| 5 | `acl` phase 3 | rehab.js:621–622 | Jumping, hopping, running and the single-hop test can start after 2 + 6 = 8 weeks; there is no time minimum before phase 3 | Graft-healing minimums apply even when criteria are met (Aspetar 2023, already cited in the app). | Add `{ type: 'since', months: 3 }` to the phase 2 exit (running), and a later minimum for jumping. Surgeon-led approval mitigates this post-op but the app should not depend on it. |
| 6 | `hipFlexor` | rehab.js:552, 557 | No adolescent avulsion screen; hanging knee raise from week 2 | In teenagers a sudden pain or "crack" while kicking or sprinting can be an AIIS/ASIS avulsion fracture, often mistaken for a strain (RCH Melbourne; PMC10342213). | Add an urgent flag: "Under 18, and felt a sudden sharp pain or crack at the front of the hip bone while kicking or sprinting?" |
| 7 | `postTKR` | rehab.js:852 | No stiffness escalation | Under 90° flexion is the usual stiff-knee benchmark; manipulation under anaesthesia works best within about 90 days (PMC4115126 and others). | Add an 'assess' check at week 6: "knee still bends less than 90°? Tell your surgeon now." |

No conflict was found that requires removing a programme.

---

## 2. Per-condition review

Pain rule used by the app: up to the programme's limit during exercise, settling by the next morning (`painLight`). This matches the "some pain acceptable if it settles within 24 hours" tendon model (Malliaras 2015) and the pain-monitoring approach used in OA and hamstring trials (Hickey 2020, ≤4/10). It is a reasonable general rule.

### HIP

#### `glutealTendon`: Pain on the side of the hip
1. **Match: yes.** LEAP (Mellor, BMJ 2018, PMID 29720374): education plus progressive abductor loading beat injection and wait-and-see on global improvement. NHS GGC MSK guidance: hip adduction and hip flexion past 90° compress the gluteal tendons; ITB/gluteal stretching may not help for that reason (https://rightdecisions.scot.nhs.uk/ggc-msk-index/hip/lateral). Review: Grimaldi 2015 (https://pubmed.ncbi.nlm.nih.gov/25969366/).
2. **Avoid:** lying on the sore side, crossing legs, hanging on one hip, stretching across the body, deep hip flexion under load. The app's education card covers these. No test conflicts (no tests).
3. **Red flags:** R.hip + general set. Adequate.
4. **SAFE AS IS.** Optional: note in phase 3 that Bulgarian split squat should not let the hip drop into adduction.

#### `hipOA`: Hip osteoarthritis
1. **Match: yes.** NICE NG226; ACR/AF 2019 (https://pmc.ncbi.nlm.nih.gov/articles/PMC11488261) strongly recommend exercise, self-management, tai chi, cane; APTA hip OA CPG 2017 (Cibulka, JOSPT 47(6):A1–A37) recommends strengthening, flexibility, endurance, functional/gait/balance training and manual therapy for mild–moderate OA (https://www.apta.org/patient-care/evidence-based-practice-resources/cpgs/hip-pain-and-mobility-deficitship-osteoarthritis-revision-2017-cpg). A 2025 revision exists (https://www.orthopt.org/uploads/content_files/files/Hip_pain_and_mobility_deficits_hip_osteoarthritis_2025.pdf); **[UNVERIFIED]** I did not read its changes.
2. **Avoid:** nothing in the plan conflicts. `chairStand30` is appropriate.
3. **Red flags:** present. Gap carried over from the 2026-11-29 audit and still not added: avascular necrosis risk (long-term or high-dose steroids, heavy alcohol) in groin pain (PMC7151844, PMC6380478). The under-45 `OA_AGE` question catches many of these cases.
4. **SAFE AS IS** (recommend the AVN 'assess' flag in R.hip).

#### `fai`: Groin or front-of-hip pain (FAI / hip-related pain)
1. **Match: yes.** Zurich consensus (Kemp, BJSM 2020;54:504, https://pubmed.ncbi.nlm.nih.gov/31732651/): exercise-based treatment for at least 3 months, education, shared decisions.
2. **Avoid:** deep flexion with adduction and inward rotation early; app says so in phase 1. No tests.
3. **Red flags:** R.hip + stress fracture set. Good.
4. **SAFE AS IS.** Add search aliases "hip impingement" and "hip labral tear".

#### `groin`: Adductor-related groin pain
1. **Match: yes.** Doha agreement (https://pubmed.ncbi.nlm.nih.gov/26031643/); Copenhagen adduction programme (Harøy, BJSM 2019); hip-related pain consensus.
2. **Avoid:** early long-lever Copenhagen and full kicking; app progresses short to long lever and 30% to 100% kicking.
3. **Red flags:** hernia lump, stress fracture. Good.
4. **SAFE AS IS.** Add alias "sports hernia / inguinal-related groin pain" pointing to a doctor review rather than this programme.

#### `hipFlexor`: Hip flexor strain
1. **Match: partly.** Doha recognises iliopsoas-related groin pain; no rehab trials, doses expert-derived (app says so).
2. **Avoid:** early end-range hip extension stretch and maximal kicking; plan respects this.
3. **Red flags:** missing adolescent apophyseal avulsion (see conflict 6). Sources: https://www.rch.org.au/clinicalguide/guideline_index/fractures/Pelvic_Avulsion_Injuries_–_Emergency_Department/ ; https://pubmed.ncbi.nlm.nih.gov/33673893/
4. **FIX:** add the avulsion flag; consider swapping `hangingKneeRaise` in phase 2 for a lying knee-raise until week 3 **[PHYSIO SIGN-OFF]**.

#### `postTHR`: After a hip replacement
1. **Match: partly.** NICE NG157/QS206 (cited); NICE CG124 / QS16 for hip fracture mobilisation from day 1 after surgery (https://www.nice.org.uk/guidance/qs16/chapter/Quality-statement-6-Rehabilitation-after-surgery). Precautions vary by approach and trust; HSS evidence suggests some low-risk posterior patients may not need them (https://news.hss.edu/study-suggests-hip-replacement-patients-can-skip-hip-precautions), so the app is right to leave precautions to the surgical team.
2. **Avoid / conflicts:** see conflict 4. Posterior precautions: no hip flexion past 90°, no crossing legs, toes forward not inward, avoid low chairs and toilets, 6–12 weeks (e.g. https://www.rnoh.nhs.uk/patients-and-visitors/patient-information-guides/patients-guide-hip-precautions-following-primary-or-revision-total-hip-replacement ; https://www.fhft.nhs.uk/patients-and-visitors/patient-information-library/hip-precautions ; Kaiser Permanente posterior precautions page). Bike "high seat, only if allowed" is good.
3. **Red flags:** infection, clot, unentered restrictions present. **Missing: dislocation** ("sudden severe hip pain, the leg looks shorter or turned, or you can't put weight on it" → emergency) and **fall onto the operated hip** (periprosthetic fracture). **[UNVERIFIED wording]** standard clinical practice; no single source found in this session.
4. **FIX** (test gating, leg-press hip angle, dislocation flag).

#### `hipCheck`: Hip pain (movement check)
1. **Match: yes** for a generic, measured, non-diagnostic plan.
2. **Avoid:** `clamshell` (phase 2) can provoke undiagnosed gluteal tendinopathy when done with the knees adducted; minor.
3. **Red flags:** R.hip + general. Good.
4. **SAFE AS IS.**

### PELVIS

#### `pelvicGirdle`: Pelvic girdle / SI joint pain incl. pregnancy
1. **Match: yes.** European PGP guideline (Vleeming 2008): individualised exercise, information. ACOG Committee Opinion 804 (2020): exercise is safe and desirable in uncomplicated pregnancy (https://pubmed.ncbi.nlm.nih.gov/33481513/). Postnatal running: wait at least 12 weeks and have a pelvic health assessment first (Goom, Donnelly, Brockwell 2019, https://www.csp.org.uk/news/2020-06-03-physios-postnatal-running-guidance-recognised-aligned-government-advice ; BJSM infographic https://www.pubmed.gov/32376675/). App requires physio clearance for running: good. Adding "at least 12 weeks after birth" would match the guideline.
2. **Avoid:** asymmetric and single-leg loading, wide-legged positions; app's education covers this. Supine work in later pregnancy is handled.
3. **Red flags:** obstetric emergency item plus full spine set. Good. **[UNVERIFIED]** ACOG's full warning-sign list (e.g. calf pain/swelling, chest pain, dizziness, headache) not retrieved; the app's general DVT question only appears on hip/knee lists, not R.pelvis. Consider adding DVT to R.pelvis for pregnancy and postpartum.
4. **SAFE AS IS** (minor: add DVT, add "12 weeks" to the running gate).

### KNEE

#### `kneeOA`
1. **Match: yes.** NICE NG226; ACR/AF 2019; AAOS knee OA CPG 3rd ed. 2021 (https://www.aaos.org/oak3cpg; https://pubmed.ncbi.nlm.nih.gov/35383651/) supports self-managed and supervised exercise.
2. **Avoid:** nothing conflicts.
3. **Red flags:** knee set + general (hot/red/swollen covers septic arthritis). Good.
4. **SAFE AS IS.**

#### `pfp`: Patellofemoral pain
1. **Match: yes.** JOSPT CPG (Willy 2019, https://www.pubmed.gov/31475628/): combined hip- and knee-targeted exercise; Crossley 2016; Neal 2024. Leg extension 90°–45° and squat 0–45° early match joint-load data.
2. **Avoid:** deep loaded knee flexion early; handled.
3. **Red flags:** fine. Missing: kneecap that slipped out (see Missing: patellar dislocation).
4. **SAFE AS IS.**

#### `patellarTendon`
1. **Match: yes.** Malliaras JOSPT 2015 staged loading; pain allowed if it settles in 24 h.
2. **Avoid:** early plyometrics; handled by phase order.
3. **Red flags:** fine.
4. **SAFE AS IS.**

#### `acl`: ACL injury or reconstruction
1. **Match: partly.** Criteria-based and clinician-gated post-op as Aspetar 2023 recommends, and now has quad and hop gates. JOSPT knee ligament sprain CPG 2017 (https://www.orthopt.org/uploads/content_files/files/Knee%20Ligament%20Sprain%20CPG%20-%202017.pdf).
2. **Avoid / conflicts:** conflicts 1 and 5. Protocol timing: MGB starts partial-weight plyometrics at weeks 9–12 (https://www.massgeneralbrigham.org/content/dam/unified-xwalk/pdf/patient-education/english/rehabilitation-protocol-for-acl.pdf); UVA full-weight running from 12 weeks (BTB) or 16 weeks (hamstring) (https://med.virginia.edu/orthopaedic-surgery/wp-content/uploads/sites/242/2021/06/ACL-Reconstruction-1.pdf); UNM hop tests ≥85% as a 3–6 month goal (https://hsc.unm.edu/medicine/departments/ortho-rehab/orthopaedics/fellowships/sports/_id_docs/2025_sports_protocols/acl-reconstruction.pdf). **[UNVERIFIED]** No guideline found that fixes a single safe month for hop testing; around 6 months is the usual research time point (https://pmc.ncbi.nlm.nih.gov/articles/PMC3462240).
3. **Red flags:** knee, wound, PE. Good.
4. **FIX** (gate hop/landing tests; add time minimum before running and jumping).

#### `aclNonOp`
1. **Match: yes.** KANON; Delaware-Oslo; MGB non-operative protocol uses hop ≥90% (https://www.massgeneralbrigham.org/content/dam/unified-xwalk/pdf/patient-education/english/rehabilitation-protocol-for-non-operative-acl-repair.pdf).
2. **Avoid:** hopping before quad ≥80% and no giving way: handled (phase 3 entry).
3. **Red flags:** giving way stops the programme. Good.
4. **SAFE AS IS.**

#### `pcl`
1. **Match: partly.** Quad focus and no hamstring curls match MGB/SLU/NHS Lothian protocols.
2. **Avoid / conflicts:** conflict 3. Protocols: https://apps.nhslothian.scot/files/sites/2/PCL-Reconstruction-June-2020.pdf ; https://slu.edu/medicine/orthopaedic-surgery/-pdf/knee_pcl_reconstruction_post-op_rehab_protocol_slu.pdf ; https://www.sanfordhealth.org/-/media/org/files/medical-professionals/resources-and-education/pcl-reconstruction.pdf ; https://www.massgeneralbrigham.org/content/dam/unified-xwalk/pdf/patient-education/english/rehabilitation-protocol-for-posterior-cruciate-ligament-pclr.pdf. Phase 2 `gluteBridge` (hamstring co-activation) is minor; consider "two-leg, short range" early.
3. **Red flags:** knee, wound, PE. Good.
4. **FIX.**

#### `meniscus` (degenerative)
1. **Match: yes.** JOSPT meniscal/cartilage CPG 2018 (Logerstedt, doi:10.2519/jospt.2018.0301); Kise BMJ 2016; ESCAPE.
2. **Avoid:** deep loaded squats while locking; handled by `noLocking`.
3. **Red flags:** locked knee urgent. Good.
4. **SAFE AS IS.**

#### `itbs`
1. **Match: partly** (evidence is weak; app says so). Hip strengthening plus load reduction.
2. **Avoid:** downhill/camber running early; handled.
3. **Red flags:** fine.
4. **SAFE AS IS.**

#### `mcl`
1. **Match: yes.** JOSPT knee ligament CPG 2017 covers MCL: early protected motion, brace for higher grades.
2. **Avoid:** valgus and twisting early; side-to-side work only in phase 3. Good.
3. **Red flags:** knee set; grade III / combined injury handled by `needsDiagnosis`.
4. **SAFE AS IS.**

#### `postTKR`
1. **Match: yes** (NICE NG157 / QS206).
2. **Avoid:** nothing conflicts; kneeFlexion test is appropriate here (restoring bend is the goal).
3. **Red flags:** post-op set. Missing stiffness escalation (conflict 7).
4. **FIX** (small).

#### `postMeniscusRepair`
1. **Match: yes** in structure (surgeon-set limits; HSS https://www.hss.edu/files/HSSRehabilitationClinicalGuidelines-Knee-MeniscusRepair-Post-operative.pdf ; MGB https://www.massgeneralbrigham.org/content/dam/unified-xwalk/pdf/patient-education/english/rehabilitation-protocol-for-meniscus-repair.pdf ; Stony Brook tiers by repair type).
2. **Avoid / conflicts:** conflict 2. Phase 2 "legPress to 70–90°" is fine only after the surgeon lifts limits (phase 1 exit requires that: good).
3. **Red flags:** post-op + knee (DVT de-duplicated). Good.
4. **FIX** (test instruction and scoring cap).

#### `kneeCheck`
1. **Match: yes** (generic).
2. **Avoid:** nothing conflicts.
3. **Red flags:** knee set. Good.
4. **SAFE AS IS.**

#### Legacy `oa`
Not offered for new programmes. Same content as kneeOA. No action.

### THIGH

#### `hamstring`
1. **Match: yes.** Hickey 2020 (pain ≤4/10), Askling L-protocol, London consensus 2023 part 3 (https://pubmed.ncbi.nlm.nih.gov/36650032/): progress on capacity and symptoms; pain-free criteria for sprinting; avoid high strain loads and rates early. The app's sprint ladder requires pain ≤2 at 100%; consensus supports **pain-free** sprinting. Consider changing that criterion to "no pain" **[PHYSIO SIGN-OFF]**.
2. **Avoid:** stretching into pain and early maximal sprinting; handled.
3. **Red flags:** proximal avulsion and DVT. Good.
4. **SAFE AS IS** (minor wording).

#### `proxHamstring`
1. **Match: partly** (no trials; borrows tendon principles; app says so). Goom et al. JOSPT 2016 clinical commentary **[UNVERIFIED in this session]**.
2. **Avoid:** deep hip flexion stretching and long sitting on hard seats early; handled.
3. **Red flags:** thigh + spine (sciatic referral). Good.
4. **SAFE AS IS.**

---

## 3. Red flags to add (summary)

| Where | Question | Level |
|---|---|---|
| `postTHR` | Sudden severe hip pain, the leg looks shorter or turned, or you can't put weight on it? | emergency [UNVERIFIED wording] |
| `postTHR`, `postTKR` | Have you fallen onto the operated leg since your last check? | urgent |
| `postTKR` (week 6 check-in) | Knee still bends less than 90°? Contact your surgeon now. | assess |
| `hipFlexor` (and `groin`) | Under 18, and sudden sharp pain or a crack at the front of the hip bone while kicking or sprinting? | urgent |
| R.hip | Long-term steroid tablets or heavy alcohol use, with new groin pain? (avascular necrosis) | assess |
| R.knee | Did your kneecap slip out of place, even if it went back? | urgent (X-ray / assessment) |
| R.thigh | After a hard knock to the thigh: tense, very swollen thigh, or pain out of proportion? (compartment syndrome) | emergency |
| R.pelvis | Add DVT (pregnancy and postpartum raise clot risk) | emergency |

---

## 4. Missing common conditions

**Knee**

- **Kneecap dislocation / instability.** Affects teenagers and young adults, often women, in twisting sport. Do: guidelines favour non-surgical care for an isolated first dislocation, with brief immobilisation, then progressive quad and hip strength (evidence for the exact rehab is thin). Avoid: early deep loaded flexion and twisting; return to pivoting before strength and confidence return. Red flags: bone fragment / locked knee / large swelling (X-ray), repeated dislocation (surgical opinion). Sources: https://pubmed.ncbi.nlm.nih.gov/25606558/ ; PRePPeD trial https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12011453/ ; https://slu.edu/medicine/orthopaedic-surgery/-pdf/patellar_dislocation_non-operative_rehab_protocol_slu.pdf
- **Osgood–Schlatter (and Sinding-Larsen–Johansson).** Active children 10–15 with pain at the bump below the kneecap. Do: activity modification with pain monitoring, quad isometrics (e.g. 10×30 s) then progressive strengthening and graded return to sport (Rathleff 2020, 51 adolescents). Avoid: complete rest as the only advice; injections and surgery are not supported. Red flags: night pain, pain at rest, a hot swollen joint, limp, under-10s. Sources: https://pmc.ncbi.nlm.nih.gov/articles/PMC7137138 ; https://www.ncbi.nlm.nih.gov/books/NBK441995/ ; https://www.massgeneralbrigham.org/content/dam/unified-xwalk/pdf/patient-education/english/pediatric-rehabilitation-protocol-for-osgood-schlatter-disease.pdf . Note: a child programme needs parental consent and its own compliance review.
- **After keyhole knee surgery (partial meniscectomy / arthroscopy).** Adults after a meniscus trim. Do: early progressive motion and quad strength (JOSPT 2018 CPG, weak evidence for early motion; NMES grade B). Avoid: forcing range against swelling. Red flags: infection, DVT. Source: doi:10.2519/jospt.2018.0301
- **Pes anserine / prepatellar bursitis and Baker's cyst.** Common search terms. Usually linked to OA or kneeling; managed as load-related knee pain. Red flags: hot red bursa with fever (septic bursitis); calf swelling (ruptured cyst versus DVT, which must be excluded). **[UNVERIFIED]** no guideline retrieved this session; suggest these names route to `kneeOA`/`kneeCheck` with the DVT and hot-joint flags.

**Hip and pelvis**

- **After hip fracture (older adults).** Do: mobilise from the day after surgery with daily rehab, continued after discharge (NICE CG124 / QS16, https://www.nice.org.uk/guidance/qs16/chapter/Quality-statement-6-Rehabilitation-after-surgery ; RCP patient guide https://www.rcp.ac.uk/improving-care/resources/recovering-after-a-hip-fracture-helping-people-understand-physiotherapy-in-the-nhs/). Avoid: anything beyond the surgeon's weight-bearing orders. Red flags: post-op set, falls, confusion. Needs a surgeon-led programme like `postTHR`.
- **Hip labral tear / impingement, greater trochanteric bursitis.** Common search names already covered by `fai` and `glutealTendon`; add them as aliases rather than new programmes.
- **After hip arthroscopy.** Surgeon-led; weight-bearing and range limits vary by procedure. **[UNVERIFIED]** no protocol retrieved this session.
- **Hip or pelvic stress fracture.** Runners, low energy availability. Do not offer a programme; refer for imaging (already in the stress-fracture flags). Add the name so a search lands on referral advice.
- **Return to exercise after childbirth (incl. tummy gap / diastasis).** Do: graded return; running from about 12 weeks after a pelvic health assessment (Goom 2019; 2024 BJSM consensus https://bjsm.bmj.com/content/bjsports/58/6/299.full.pdf). Avoid: high impact before pelvic floor checks. Red flags: heavy bleeding, leaking, heaviness or bulge, pain. Sources above.
- **Tailbone pain (coccydynia).** **[UNVERIFIED]** not researched this session.

**Thigh**

- **Thigh contusion ("dead leg").** Contact sport. Do: knee held bent to about 120° for 24 hours, then pain-free motion and isometrics; functional rehab once pain-free flexion ≥120°. Avoid: delay in treatment (myositis ossificans risk rises after 3 days). Red flags: tense swollen thigh (compartment syndrome, early); painful, limited bend at 3–4 weeks (myositis ossificans, image it). Sources: https://pmc.ncbi.nlm.nih.gov/articles/PMC2941577/ ; https://pubmed.ncbi.nlm.nih.gov/17016112/
- **Quadriceps strain.** Kicking and sprinting sports. Do: staged loading like the hamstring programme (isometric, eccentric/lengthening, kicking and sprint progressions). Red flags: adolescent avulsion (AIIS), palpable gap (rectus femoris tendon rupture). **[UNVERIFIED]** no quad-specific guideline retrieved; London hamstring principles are the closest analogue.
- **Numb or burning outer thigh (meralgia paresthetica).** Nerve compression from tight belts/clothing, weight gain, pregnancy, diabetes. Do: loosen clothing, weight management, physiotherapy; not an exercise-loading condition. Red flags: weakness, symptoms spreading, back pain with leg symptoms (spine screen). Sources: https://www.mayoclinic.org/diseases-conditions/meralgia-paresthetica/symptoms-causes/syc-20355635 ; https://www.hopkinsmedicine.org/health/conditions-and-diseases/meralgia-paresthetica . Suggest an information card plus referral rather than a programme.

---

## 5. Verdict count

| Verdict | Count | Programmes |
|---|---|---|
| SAFE AS IS | 16 | glutealTendon, hipOA, fai, groin, hipCheck, pelvicGirdle, kneeOA, pfp, patellarTendon, aclNonOp, meniscus, itbs, mcl, kneeCheck, hamstring, proxHamstring |
| FIX | 6 | acl, pcl, postMeniscusRepair, postTHR, postTKR, hipFlexor |
| REMOVE | 0 | none |

Legacy `oa` not rated (not offered for new programmes).
