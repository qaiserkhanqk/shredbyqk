# Rehab evidence review: Shoulder, Elbow, Wrist & hand, Ankle & foot, Shin

Reviewed: 4 December 2026. Scope: `js/rehab.js` CONDITIONS for the five regions above, the range-of-motion tests in `js/rom.js`, and the strength checks in `js/assess.js` that the programme screen offers for the same areas. No code was changed. Web research only.

**How to read this.** "Verified" means I saw the guideline's own abstract, listing or publisher page. "From summaries" means I saw only a secondary summary or search abstract and did not open the full text, so the exact grade or wording still needs checking. Several full-text PDFs (orthopt.org) returned HTTP 403 to automated fetches.

---

## 0. Cross-cutting finding (most dangerous): tests are not gated by phase or by surgeon restrictions

The programme screen shows a "Test" button for every camera test in `c.tests`, and a strength check for every test in that body area, **in every phase, from day 1**:

- `js/app.js:3006` (`testRow`) and `js/app.js:3043` render all `c.tests` with a Test button regardless of `p.phase` or `p.restrictions`.
- `js/app.js:3008` builds strength checks from `checksFor(c)` plus `strengthFor(c.area)`, i.e. every strength test tagged with the area (`js/assess.js:96`).

So the following are one tap away during protected phases:

| Programme | Test offered from day 1 | What it asks | Why it conflicts |
|---|---|---|---|
| After rotator cuff repair (`rehab.js:874`) | `shoulderFlexion`, `shoulderAbduction` (`rom.js:76`, `rom.js:81`) | "Raise your straight arm forward and up **as high as you can**" / "Raise **both** straight arms out to the side and up as high as you can" | Active elevation is not allowed in the sling/passive phase. Protocols: MOON consensus starts active elevation at about 8–12 weeks; Northwestern sling 6 weeks with passive only; Mass General Brigham large/massive tears passive from 6 weeks, active about 14–18 weeks. |
| After rotator cuff repair | `armHold` strength check (`assess.js:52`) | Hold a 500 ml bottle with the straight arm out to the side at shoulder height **as long as you can** | Resisted abduction to fatigue in a repaired supraspinatus. Resisted work is typically not before 10–12 weeks. |
| After a broken ankle (`rehab.js:838`) | `ankleDorsiflexion` (`rom.js:109`) | Weight-bearing knee-to-wall lunge | May be non-weight-bearing or in a boot; weight-bearing is the surgeon's call. |
| After a broken ankle | `calfRaiseEndurance` (`rom.js:124`), `calfRaiseCount` (`assess.js:50`) | Single-leg calf raises **to fatigue** | Full single-leg loading before the clinician has confirmed full weight-bearing. |
| After a broken ankle | `hopSingle`, `sideHop`, `figure8Hop` (`assess.js:59/71/73`), `slBalanceEC`, `starReach` | Single-leg hopping / balance | Impact before the bone has joined. The only guard is the text "Only if you have been cleared to hop". |
| Shoulder instability (`rehab.js:429`) | `shoulderAbduction`, `armHold` | Full overhead side raise; resisted 90° abduction hold | The app's own phase 1 says "avoid the arm out to the side and turned back". Full abduction is reached with external rotation, which is close to the position where the shoulder dislocates. NHS and clinical guidance: avoid abduction with external rotation for about 6 weeks. |
| AC joint sprain (`rehab.js:419`), protect week | `shoulderFlexion`, `shoulderAbduction`, `armHold` | Full elevation, resisted abduction | Full elevation loads the AC joint (painful arc above about 160°). This is pain-limited, so lower risk. |
| Calf strain (`rehab.js:788`), phase 1 | `calfRaiseEndurance`, `calfRaiseCount` | Single-leg calf raises to fatigue | Maximal loading of a freshly torn muscle in the protect week. Expert staged management loads progressively first. |
| Achilles, ankle sprain, ankle check (phase 1) | hop tests via `strengthFor('Ankle & foot')` | Single-leg hops | Hopping belongs in the last phase of the app's own programme. |

**FIX (one change covers most of the danger):**
1. Give each test a minimum phase, or a list of allowed phases, per condition. Hide or lock tests the current phase doesn't allow.
2. For every `surgeonLed` programme, hide all active-movement, strength and hop tests until a clinician ticks the matching gate (`activeStart`, `resistStart`, `fullWB`, `boneJoined`). Clinician mode already has these fields.
3. Make the hop tests unreachable before the phase that contains `hopDrill`, instead of relying on "Only if you have been cleared to hop".
4. For shoulder instability, take `shoulderAbduction` and `armHold` out of phase 1. Measure flexion only, to about 90°, until a clinician clears end range.

---

## 1. Shoulder

### Frozen shoulder (`rehab.js:400`)
1. **Guideline match: yes.** JOSPT/APTA adhesive capsulitis guideline (Kelley et al., J Orthop Sports Phys Ther 2013;43(5):A1–A31; https://www.orthopt.org/uploads/content_files/ICF/Updated_Guidelines/Shoulder_Guidelines_AdhesiveCapsulitis_JOSPT_May_2013.pdf). Points I could verify: diabetes and thyroid disease are risk factors; stretching intensity should match irritability; corticosteroid injection has the strongest evidence for short-term relief (Grade A, from summary: https://pmc.ncbi.nlm.nih.gov/articles/PMC5901425). The stage-matched programme and the injection advice match. UK FROST citation is reasonable. The BESS frozen shoulder pathway was updated in 2025 (Shoulder & Elbow 2025;17:351–363, doi:10.1177/17585732251335955; https://bess.ac.uk/patient-care-pathways-and-guidelines). **Not verified:** its exact wording.
2. **Avoid:** forceful end-range stretching in the painful (high-irritability) stage. The app's phase 1 is gentle, which is correct. Tests (full elevation, pain-limited) are acceptable.
3. **Red flags:** heart and trauma flags are present; tumour, fever and night pain come from the general flags (`rehab.js:28`). **Missing:** (a) BESS warns that a tumour can be misdiagnosed as frozen shoulder. The general flags partly cover this. (b) An X-ray to exclude glenohumeral osteoarthritis or a locked posterior dislocation before diagnosing frozen shoulder is standard UK practice, especially after a fall or seizure. **Not verified** in the BESS text I could reach. (c) Stiffness and pain in **both** shoulders (and hips) with long morning stiffness in someone over 50 suggests polymyalgia rheumatica. The inflammatory screen partly covers this.
4. **Verdict: FIX (minor).** Add an "after a fall or a seizure, or both shoulders stiff over 50" question at `assess`/`soon` level, and say in `about` that a doctor usually confirms with an X-ray.

### Rotator cuff tendinopathy (`rehab.js:409`)
1. **Match: yes.** JOSPT 2025 CPG (Desmeules et al., J Orthop Sports Phys Ther 2025;55(4):235–274, doi:10.2519/jospt.2025.13182; APTA listing https://www.apta.org/patient-care/evidence-based-practice-resources/cpgs/CPG_Rotator_Cuff_Tendinopathy_Diagnosis_Non-surgical_Medical_Care_Rehabilitation). It covers tendinopathy and partial tears, **not full-thickness tears**. Return to sport is based on load tolerance (from summary). Progressive cuff and scapular loading, the pain-monitored approach and strength comparison with the other side all match. The app honestly marks the guideline as "from summaries". CSAW (Lancet 2018) is correct.
2. **Avoid:** nothing specific beyond pain monitoring. Pain limit 4 is reasonable for tendinopathy. Full-thickness traumatic tears should not follow this programme.
3. **Red flags:** "weak arm lifting over 40 after a fall" is present (`rehab.js:72`). Good.
4. **Verdict: SAFE AS IS.** Optional: in `about`, say this programme is not for a sudden loss of arm lifting after an injury (possible full-thickness tear).

### AC joint sprain (`rehab.js:419`)
1. **Match: partly.** Non-operative care for Rockwood I–II and initial non-operative care for III is consistent with ISAKOS and orthopaedic consensus. **Not verified** against a primary guideline in this pass. The structure (sling for comfort, range, then pressing last) is sensible.
2. **Avoid:** full elevation and resisted abduction in week 1 (see section 0); horizontal adduction under load and bench press until late. The app has these last, which is correct.
3. **Red flags:** the trauma and deformity flag is present. Severe (IV–VI) injuries need surgical review; `needsDiagnosis` covers this.
4. **Verdict: FIX.** Gate tests to phase 2 or later (section 0).

### Shoulder instability / after a dislocation (`rehab.js:429`)
1. **Match: partly.** The phase structure (safe positions first, end range and plyometrics last, early surgical opinion for under-25s) matches the BESS 2026 rehabilitation guideline phases: protection 0–3 weeks, movement 3–6, strengthening 6–12, sport after 12 (Oxford ORA record: https://ora.ox.ac.uk/objects/uuid:58f0ff88-59f6-403c-9c24-468aed573362; **full text not retrieved**). Position advice: avoid abduction with external rotation for about 6 weeks (Plymouth NHS leaflet: https://www.plymouthhospitals.nhs.uk/display-pil/pil-anterior-shoulder-dislocation-6924); avoid ER at or above 90° abduction early (Sanford Health clinician guideline: https://www.sanfordhealth.org/-/media/org/files/medical-professionals/resources-and-education/anterior-gh-dislocation.pdf).
2. **Avoid / conflicts:** `shoulderAbduction` (full bilateral overhead raise) and `armHold` (resisted 90° abduction) available in phase 1. These conflict with the app's own phase 1 instruction. Move both to phase 3 / clinician clearance.
3. **Red flags:** the axillary-nerve numbness flag and the re-dislocation flag are present. Good.
4. **Verdict: FIX** (test gating).

### Biceps tendon, front of shoulder (`rehab.js:441`)
1. **Match: partly.** The evidence is thin (expert consensus). The app says so.
2. **Avoid:** heavy curls, dips and wide-grip bench early. The app has them last.
3. **Red flags — missing:** (a) a sudden pop with a "Popeye" bulge in the upper arm (long-head rupture), usually managed without surgery but needs a check; (b) a pop at the **front of the elbow** with bruising and weak forearm turning (distal biceps rupture). This one is time-sensitive: early diagnosis enables primary repair (https://www.ncbi.nlm.nih.gov/books/NBK513235/; hook test https://pubmed.ncbi.nlm.nih.gov/37578400/). **Not verified:** a specific 2–3 week window from a guideline.
4. **Verdict: FIX (minor).** Add both rupture flags at `urgent` (distal) and `assess` (long head).

### After rotator cuff repair (`rehab.js:874`)
1. **Match: yes for the exercise phases** (surgeon-led, clinician-gated phases, passive only until cleared). The 2023 early-passive-motion statement is reasonable. Protocols vary: MOON consensus (https://orthopedics.medicine.uiowa.edu/sites/orthopedics.medicine.uiowa.edu/files/2024-08/MOON%20Post-Operative%20Rotator%20Cuff%20Repair%20Immediate%20Therapy%20Protocol.pdf); HSS (https://www.hss.edu/HSSRehabilitationClinicalGuidelines-Shou.pdf); Mass General Brigham large/massive (https://www.massgeneralbrigham.org/content/dam/unified-xwalk/pdf/patient-education/english/rehabilitation-protocol-for-rotator-cuff-tear-large-to-massive-tear.pdf); Northwestern (https://www.nm.org/-/media/northwestern/resources/care-areas/orthopaedics/nmh-sports-medicine-protocols/shoulder/northwestern-medicine-arthroscopic-rotator-cuff-repair.pdf).
2. **Avoid / conflicts (dangerous):** active and full-range shoulder tests and the `armHold` resisted abduction hold are available while the sling is on (section 0). Also: `isoER '5×10 s gentle'` sits in the "Active movement" phase, before `resistStart`. An isometric is a resisted contraction; most protocols allow submaximal isometrics only when the surgeon permits. Gate it behind `resistStart`, or label it "only if your surgeon allows". Subscapularis repairs: no ER beyond about 30° for 6 weeks (HSS). The app does not ask whether subscapularis was repaired; add it to `clinicianFields`.
3. **Red flags:** post-op infection and clot flags are present.
4. **Verdict: FIX (urgent).** Gate all shoulder tests and `armHold` until `activeStart` (range) and `resistStart` (strength). Move `isoER` behind `resistStart`.

### Shoulder movement check (`rehab.js:927`)
**Verdict: SAFE AS IS**, provided the flags run first (they do). It is generic and pain-limited.

---

## 2. Elbow

### Tennis elbow (`rehab.js:451`)
1. **Match: yes.** JOSPT 2022 lateral elbow CPG (Lucado et al., J Orthop Sports Phys Ther 2022;52(12):CPG1–CPG111, doi:10.2519/jospt.2022.0302; https://pubmed.ncbi.nlm.nih.gov/36453071/). It recommends education and resisted exercise (wrist extensors), with scapular and proximal work as needed, and PRTEE/DASH as outcomes. From summaries: avoid rigid taping in irritable cases. Bisset (BMJ 2006) and Coombes (Lancet 2010) on steroid injections are correctly cited. Pain limit 5 fits the tendon pain-monitoring approach.
2. **Avoid:** heavy gripping in the first phase. The app reduces it, which is correct.
3. **Red flags:** fracture and ulnar nerve flags are present. Consider adding "pain with neck movement or arm tingling" (cervical referral). The neck programmes have these; tennis elbow does not.
4. **Verdict: SAFE AS IS.** Optional: add PRTEE as the outcome measure.

### Golfer's elbow (`rehab.js:459`)
1. **Match: partly.** This is honestly labelled as borrowed from the lateral guideline; no medial-specific guideline exists.
2. **Avoid:** heavy valgus stress (throwing) until settled.
3. **Red flags — missing:** in throwing athletes, a pop or acute pain on the inner elbow while throwing, with loss of velocity, suggests an ulnar collateral ligament injury and needs assessment. The ulnar-nerve flag is present.
4. **Verdict: FIX (minor).** Add the UCL flag.

---

## 3. Wrist & hand

### Wrist sprain / pain with pressing (`rehab.js:469`)
1. **Match: partly.** Expert-derived; the app says so.
2. **Avoid:** loaded wrist extension (push-ups, `wallPushWristExt`, `quadrupedRock`) until scaphoid fracture and scapholunate injury are excluded. The scaphoid flag is present (`rehab.js:79`). Good.
3. **Red flags — missing:** (a) persistent pain on the back of the wrist after a fall with a clunk or weak grip (scapholunate ligament injury, best repaired early); (b) clicking with pain on the little-finger side when turning the forearm (TFCC injury). Both at `assess`.
4. **Verdict: FIX (minor).** Add these two flags.

### Carpal tunnel symptoms (`rehab.js:478`)
1. **Match: yes.** About 6 weeks of conservative care (neutral night splint) for mild/moderate symptoms; refer for constant numbness, thenar wasting or failure (NICE CKS via secondary summary https://iatrox.com/guidelines/carpal-tunnel-syndrome; NHS Lothian pathway https://apps.nhslothian.scot/refhelp/guidelines/musculoskeletalphysiotherapy/wrist-and-hand/carpaltunnel; NHS https://www.nhs.uk/content-widgets/health-a-to-z/carpal-tunnel-syndrome). **Not verified:** the CKS page directly. Nerve glides optional: fair.
2. **Avoid:** sustained wrist flexion or extension and forceful gripping. The app covers this.
3. **Red flags — missing:** the neck and spinal-cord flags (`R.cord`, `rehab.js:58`). Tingling in both hands, clumsy hands or neck pain can be cervical radiculopathy or myelopathy mimicking carpal tunnel. `R.wrist` does not include `R.cord`.
4. **Verdict: FIX (minor).** Add `...R.cord` to carpal tunnel flags.

### De Quervain's (`rehab.js:489`)
1. **Match: yes.** Injection plus splint is the best-supported first step; exercise is secondary. The app has splint and load advice first. **Not verified:** the 30-study pooled analysis was not re-checked in this pass.
2. **Avoid:** thumb flexion with ulnar deviation under load (the Finkelstein position) early. The app avoids it.
3. **Red flags:** present via `R.wrist`.
4. **Verdict: SAFE AS IS.**

### Thumb base arthritis (`rehab.js:499`)
1. **Match: yes.** ACR/AF 2019 (Kolasinski et al., Arthritis Rheumatol 2020;72(2):220–233; https://www.feinberg.northwestern.edu/sites/firstdailylife/docs/2019_acr_guideline_for_the_management_of_hand_hip_and_knee_oa.pdf; AAFP summary https://www.aafp.org/pubs/afp/issues/2020/0915/p376.html): exercise strongly recommended; first CMC orthosis strongly recommended; kinesiotaping conditional. EULAR 2018 hand OA: education, exercise, splint.
2. **Avoid:** forceful pinch and key grip. Covered.
3. **Red flags:** the inflammatory screen covers rheumatoid patterns.
4. **Verdict: SAFE AS IS.**

---

## 4. Ankle & foot

### Achilles tendinopathy, midportion (`rehab.js:704`)
1. **Match: yes.** JOSPT 2024 revision (Chimenti et al., J Orthop Sports Phys Ther 2024;54(12):CPG1–CPG32, doi:10.2519/jospt.2024.0302; https://www.apta.org/patient-care/evidence-based-practice-resources/cpgs/achilles-pain-stiffness-and-muscle-power-deficits-midportion-achilles-tendinopathy-revision-2024-cpg). Complete rest is not indicated; progressive loading; does not cover insertional. The Silbernagel pain-monitoring model is correctly applied (up to 5/10 if settled by next morning).
2. **Avoid:** hop tests before the spring phase (section 0).
3. **Red flags:** the Achilles snap flag is present.
4. **Verdict: FIX (minor, test gating only).**

### Insertional Achilles (`rehab.js:713`)
1. **Match: yes** (expert-derived, honestly labelled). Avoiding dorsiflexion below step level is the standard modification.
2. **Avoid:** `ankleDorsiflexion` is not in `tests`. Good: that test compresses the insertion.
3. **Verdict: SAFE AS IS.**

### Ankle sprain (`rehab.js:723`)
1. **Match: yes.** JOSPT 2021 revision (Martin et al., J Orthop Sports Phys Ther 2021;51(4):CPG1–CPG80, doi:10.2519/jospt.2021.0302; https://pubmed.ncbi.nlm.nih.gov/33789430/): early weight-bearing and exercise, balance training, prevention of recurrence. Hupperets (BMJ 2009) is correct. **Not verified:** individual grades (PDF returned 403). Known content I could not re-check: for severe sprains, a short spell of protection (brace, or a below-knee cast for up to about 10 days) is an option. The app does not mention grading severity.
2. **Avoid:** hop tests in week 1 (section 0).
3. **Red flags:** Ottawa ankle and foot rules, Achilles snap and DVT are present. **Missing:** a "high ankle sprain" prompt (pain above the ankle when the foot is turned out, or squeezing the shin bones together hurts low down). Syndesmotic injuries take much longer and some need fixation.
4. **Verdict: FIX (minor).** Gate hop tests; add the syndesmosis flag at `assess`.

### Chronic ankle instability (`rehab.js:735`)
1. **Match: yes** (JOSPT 2021 covers chronic instability).
2. **Avoid:** nothing specific.
3. **Verdict: SAFE AS IS.**

### Plantar heel pain (`rehab.js:748`)
1. **Match: yes.** JOSPT 2023 revision (Koc et al., J Orthop Sports Phys Ther 2023;53(12):CPG1–CPG39, doi:10.2519/jospt.2023.0303; https://pubmed.ncbi.nlm.nih.gov/38037331/): manual therapy, stretching, taping, orthoses, education. Rathleff 2015 high-load strength is a reasonable addition. **Not verified:** the exact grades.
2. **Avoid:** barefoot walking on hard floors. Covered.
3. **Red flags — missing:** (a) calcaneal stress fracture: pain when squeezing the sides of the heel, after a rise in running or walking. The `stressFracture` flag lists the shin, navicular, 5th metatarsal and groin, not the heel. (b) Burning or tingling into the sole (tarsal tunnel / Baxter's nerve). (c) Heel pain on both sides with back stiffness in a younger adult (enthesitis in spondyloarthritis); the inflammatory screen partly covers this.
4. **Verdict: FIX (minor).** Add the heel-squeeze stress-fracture question.

### Tibialis posterior (`rehab.js:757`)
1. **Match: yes** (Kulig 2009 is the main trial; cited correctly). **Not verified** in this pass.
2. **Verdict: SAFE AS IS.**

### Big toe (`rehab.js:767`)
1. **Match: partly** (low-quality evidence, honestly labelled). The gout/infection flag is present.
2. **Verdict: SAFE AS IS.**

### After a broken ankle (`rehab.js:838`)
1. **Match: yes for the exercise phases.** Cochrane CD005595 (2024 update, pub4: https://www.cochrane.org/evidence/CD005595_which-approaches-help-recovery-after-broken-ankle-adults): early weight-bearing probably gives slightly better function (MD 3.56; moderate certainty), not clearly clinically important. The app's wording matches.
2. **Avoid / conflicts (dangerous):** weight-bearing lunge test, single-leg calf raise to fatigue and hop tests available before `fullWB` / `boneJoined` (section 0).
3. **Red flags:** post-op flags and the calf-clot question are present.
4. **Verdict: FIX (urgent).** Gate all tests behind `fullWB`; gate hops behind `boneJoined`.

### Ankle/foot movement check (`rehab.js:935`)
**Verdict: FIX (minor)** — hop tests are reachable before phase 3.

---

## 5. Shin

### Shin splints / MTSS (`rehab.js:779`)
1. **Match: yes, as far as evidence allows.** Treatment evidence is weak. A systematic review found no intervention clearly effective (https://pubmed.ncbi.nlm.nih.gov/19809896/). Load reduction, symptom-guided loading and a graded walk-run return are the consensus for tibial bone stress (JOSPT 2021 summary via https://pubmed.ncbi.nlm.nih.gov/33962529/; return-to-running scoping review, Sports Med 2024: https://link.springer.com/article/10.1007/s40279-024-02051-y). A 2025 JOSPT editorial proposes renaming MTSS (https://pubmed.ncbi.nlm.nih.gov/40985462/). **Not found:** a 2021 BJSM consensus by Winters; do not cite one.
2. **Avoid:** running through focal bone pain. The `hopClear` self-check (hop 10 times) is a reasonable screen *after* the stress-fracture flags have been answered "no". Keep it after the flags, never before.
3. **Red flags:** stress fracture (including the high-risk anterior tibia), compartment syndrome, exertional compartment pattern and low energy availability are all present. Good.
4. **Verdict: SAFE AS IS.**

### Calf strain (`rehab.js:788`)
1. **Match: partly.** Expert-derived staged rehab with criteria-based return (Green et al., Sports Med Open 2022: https://link.springer.com/10.1186/s40798-021-00364-0); 2–12 weeks to return depending on severity (2025 systematic review: https://link.springer.com/article/10.1186/s40798-025-00960-4). **Not found:** a specific BJSM 2020 calf criteria paper.
2. **Avoid / conflict:** single-leg calf raise to fatigue (`calfRaiseEndurance`, `calfRaiseCount`) available in the protect week (section 0).
3. **Red flags:** DVT and Achilles snap (via `R.ankle`) are present. These are the right differentials for sudden calf pain.
4. **Verdict: FIX** (gate the endurance test to phase 2 or later).

---

## Summary of verdicts (24 conditions in these regions)

| Verdict | Count | Conditions |
|---|---|---|
| SAFE AS IS | 10 | cuff, shoulderCheck, tennisElbow, deQuervain, thumbOA, achillesInsertional, cai, pttd, hallux, shinSplints |
| FIX | 14 | postCuffRepair (urgent), postAnkleFracture (urgent), shoulderInstability, acJoint, calfStrain, frozenShoulder, bicepsTendon, golfersElbow, wristSprain, carpalTunnel, achilles, ankleSprain, plantarHeel, ankleCheck |
| REMOVE | 0 | — |

---

## 6. Missing common conditions (what people would type)

**Broken wrist (distal radius fracture).** One of the commonest fractures, especially in women over 50 after a fall (also a bone-health signal). Do: finger, elbow and shoulder movement during immobilisation; light gripping (putty) from about week 2 after fixation, or during the second week in a cast for uncomplicated cases; then wrist range and strength. A home programme is about as good as supervised therapy (AAOS/ASSH 2020: https://aaos.org/drfcpg; APTA 2024 CPG draft: https://www.orthopt.org/uploads/content_files/files/mehta_et_al_2024_distal_radius_fracture_rehabilitation.pdf). Avoid: loading through the hand before union; tight cast. Red flags: increasing numbness in the fingers, a cast that is too tight, severe pain out of proportion (complex regional pain syndrome, compartment). Must be `surgeonLed: 'always'`, with tests gated like section 0. Also refer for a bone-density check if over 50.

**Broken shoulder (proximal humerus fracture).** Common in older adults after a fall. Most are managed in a sling; PROFHER showed surgery was no better than a sling for displaced fractures (https://evidence.nihr.ac.uk/alert/surgery-is-no-more-effective-than-a-sling-for-misaligned-shoulder-fractures/). Do: sling for comfort, usually up to about 3 weeks; pendulum exercises from about 2–3 weeks; then progressive active movement (St George's NHS: https://www.stgeorges.nhs.uk/wp-content/uploads/2025/02/PHY_PHF.pdf). Avoid: active elevation and resisted work until cleared. Red flags: numbness on the outside of the arm (axillary nerve), hand colour change. Surgeon-led.

**Achilles tendon rupture.** Middle-aged recreational athletes. Non-operative care in a functional brace with immediate weight-bearing was as good as a cast (UKSTAR, Lancet 2020: https://pubmed.ncbi.nlm.nih.gov/32035553/; brace removed at 8 weeks; re-rupture about 5%). Do: follow the boot and heel-wedge schedule, then progressive calf loading. Avoid: stretching the calf or dorsiflexing past neutral early; single-leg loading and hops until cleared. Red flags: the snap itself (already a flag; but there is no programme to go to after diagnosis), calf clot. Surgeon/clinician-led.

**Trigger finger.** Adults over 40, more with diabetes. Do: a night splint for up to about 2 months; splinting alone performed about as well as a steroid injection in a 2023 trial (https://pubmed.ncbi.nlm.nih.gov/37083487/); injection or release if it fails (NHS: https://www.nhs.uk/conditions/trigger-finger/treatment). Avoid: repetitive forceful gripping. Red flags: a finger locked bent that cannot be straightened; hot, swollen finger (infection). Mostly advice, not exercise: `referralFirst` style.

**Numb ring and little finger (cubital tunnel / ulnar nerve at the elbow).** Do: avoid long periods with the elbow bent and leaning on the elbow; a night splint or towel to keep the elbow straighter; nerve glides optional. Avoid: sleeping with the elbow fully bent. Red flags: hand muscle wasting, clawing, weakness getting worse. **Not verified** against a guideline in this pass; the app already asks the ulnar-nerve question in the elbow flags.

**Morton's neuroma / ball-of-foot pain (metatarsalgia).** Middle-aged women most often. Do: wide toe box, lower heels, metatarsal pad behind the painful heads (ACFAS consensus; review https://www.ncbi.nlm.nih.gov/books/NBK470249/). The evidence for any one intervention is weak (meta-analysis 2019: https://pubmed.ncbi.nlm.nih.gov/30809275/; Cochrane 2024 on injections: https://www.aafp.org/pubs/afp/issues/2024/0900/cochrane-morton-neuroma.html). Avoid: narrow, high-heeled shoes. Red flags: focal metatarsal bone pain with swelling after a rise in running (stress fracture); a hot, swollen forefoot.

**Calcific shoulder tendinopathy.** Adults 30–60, often sudden severe pain. JOSPT 2025 covers it: shockwave useful in calcific cases (Grade C), calcific lavage for non-responders (Grade B) (from summary: https://www.physiotutors.com/rotator-cuff-tendinopathy-the-new-2025-clinical-practice-guideline/). Do: the cuff programme once the acute flare settles. Red flags: severe pain with fever (exclude infection). Could be a variant of `cuff` with a note.

**Distal biceps rupture** (see biceps tendon above). A flag plus referral rather than a programme.

**Hand osteoarthritis (finger joints).** ACR 2019 and EULAR 2018 cover it; it is close to `thumbOA`. Consider widening `thumbOA` to "Hand or thumb arthritis".

**Tibial or metatarsal stress fracture (diagnosed).** Covered by flags but there is no programme after diagnosis. Do: load reduction, then a symptom-guided graded return (JOSPT 2021 summary https://pubmed.ncbi.nlm.nih.gov/33962529/). High-risk sites (anterior tibia, navicular, 5th metatarsal base) need specialist care. Check energy availability.

---

## Sources not verified in full text

- JOSPT 2021 ankle sprain, 2023 heel pain and 2022 lateral elbow guidelines: full PDFs returned HTTP 403. Content is from PubMed and APTA listings and secondary summaries.
- BESS frozen shoulder (2025) and BESS shoulder dislocation (2026) guidelines: full text not retrieved.
- NICE CKS carpal tunnel: seen only through secondary summaries and NHS Scotland pathways.
- A "BJSM 2021 MTSS consensus" and a "BJSM 2020 calf strain criteria" paper could not be found. Do not cite either.
