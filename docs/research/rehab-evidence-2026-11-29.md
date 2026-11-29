# Shred Rehab: evidence audit, 29 November 2026

**Scope:** `js/rehab.js` (18 named conditions, 4 movement-check programmes, red flags, pain monitoring, phase criteria), `js/assess.js` (measurement error, strength checks, SANE/GROC), README rehab section.
**Method:** I read the code, then searched the web for each topic. Every claim below has a URL. Where I only saw an abstract or a secondary summary, I say so. No code was changed.
**Status:** Nothing here is cleared for release. Items marked **[PHYSIO SIGN-OFF]** are clinical decisions that a registered physiotherapist must approve before any change ships. Anything that changes what the app tells a user also needs `compliance-checker` (D-013: medical-device status is still open).

Quick reference for the criterion types in `rehab.js`: `pain(n)` = during-exercise pain ≤ n on the last 3 session days, with the next-morning check. `test` = an absolute measured value. `sym`/`lsi` = injured side as a % of the other side. `psfs(n)` = PSFS mean ≥ n. `since` = months since surgery or injury.

---

## Part 1. Gaps ranked by clinical importance

### 1. ACL: no quadriceps-strength criterion before return to sport (highest risk)

**What the app does now.** Phase 4 (return to sport) needs pain ≤1, ≥9 months, single-hop LSI ≥90%, landing FPPA ≤10° (camera) and PSFS ≥9. Phase 3 needs hop LSI ≥80%. No phase checks quadriceps strength, effusion, a full hop battery, or psychological readiness. The only knee strength input is optional dynamometer entry in clinician mode, and no criterion reads it. Nordic curls are in phase 3 whatever the graft type.

**What the evidence says.**
- Delaware-Oslo cohort (Grindem 2016): reinjury fell **51% for each month RTS was delayed, up to 9 months**, and more symmetrical quadriceps strength before return lowered the knee reinjury rate. The pass/fail battery result (38.2% vs 5.6%) was not significant (p=0.075). https://pmc.ncbi.nlm.nih.gov/articles/PMC4912389
- Aspetar cohort (Kyritsis 2016, 158 professional athletes): those who did not meet all **six** discharge criteria had **4.1×** the graft-rupture hazard. A low hamstring-to-quadriceps ratio was also a risk factor. https://bjsm.bmj.com/content/50/15/946.abstract
- Aspetar ACLR guideline (BJSM 2023): progression is criteria-based but respects graft-healing minimums. RTS uses isokinetic quadriceps and hamstring torque at 60°/s (100% symmetry for high-demand sport), plus IKDC, ACL-RSI and Tampa. It recommends **NMES in the very early phase**. Most recommendations are very low certainty or expert agreement. https://pubmed.ncbi.nlm.nih.gov/36731908/ · https://journal.aspetar.com/en/journals/volume-12-targeted-topic-rehabilitation-after-acl-injury/aspetar-clinical-practice-guideline · https://journal.aspetar.com/en/journals/volume-12-targeted-topic-rehabilitation-after-acl-injury/ENHANCING-NEUROMUSCULAR-FUNCTION-POST-ACL-RECONSTRUCTION
- An expert consensus agreed (100%) that purely time-based RTS is no longer appropriate. LSI ≥90% is the most common benchmark. Quadriceps strength is the criterion patients fail most often (71% in one cohort). https://pmc.ncbi.nlm.nih.gov/articles/PMC11297365 · https://pmc.ncbi.nlm.nih.gov/articles/PMC7750778
- LSI can overestimate knee function, because the uninjured side also detrains. https://pubmed.ncbi.nlm.nih.gov/28355978/
- Psychological readiness: ACL-RSI ≥60 at 6 months predicted return to pre-injury sport. One abstract suggests <77 marks higher risk in younger patients. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9161472/ · https://isakos.com/2019/Abstract/10908
- BFR may help early quadriceps strength versus unrestricted low-load training. It has not been shown to beat heavy-load training, and certainty is very low to low. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11203215/ · https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11816760/ · https://journals.sagepub.com/doi/10.1177/23259671261440196
- JOSPT prevention CPG: offer exercise-based neuromuscular training in late ACLR rehab for secondary prevention. https://www.orthopt.org/uploads/content_files/files/jospt.2023.0301.pdf

**Exact change [PHYSIO SIGN-OFF].**
1. Add a `strength` criterion type that reads `plan.strength`. **Phase 4: quadriceps LSI ≥90%**, measured by handheld dynamometer (`dyn_kneeExt`) entered in clinician mode. Self-tested single-leg sit-to-stand cannot pass it. If no dynamometer reading exists, the criterion shows "needs a clinician strength test" and stays unmet.
2. **Phase 3 entry (running and jumping): quadriceps LSI ≥70% (dynamometer), plus a new self-reported item: "no swelling after training, knee straightens fully".** The ≥70% figure is common in protocols but I could not confirm it from the Aspetar text in this session. **[VERIFY]**
3. Replace single-hop-only with a **4-hop battery** (single, triple, crossover, 6 m timed), each ≥90%, tape-measured and typed in. Camera-only hop distance should not gate RTS (see item 9). The battery comes from Noyes and is reviewed here: https://pubmed.ncbi.nlm.nih.gov/21932078/
4. Add **ACL-RSI** (short 6-item version; check licence, Part 3) to phase 4: **≥60**, and show a "talk to your physio" note if <77 and the person is under 20. **[VERIFY licence]**
5. Change the landing FPPA ≤10° criterion from **gating to advisory**. The camera error band is 8° (`MEASURE_ERROR.camera.landingFPPA`), so a 10° pass mark sits inside the noise (Munro 2D error, logged 2026-11-28).
6. **Phase 1:** add NMES as clinician-mode-only guidance, not a consumer feature. Add "no extensor lag on straight-leg raise" as a self-check. BFR stays out of the consumer app (needs a cuff, occlusion pressure and supervision). At most it can be a clinician-mode note.
7. **Graft-type question** (patellar tendon / hamstring / quadriceps / none). If hamstring graft, delay Nordic curls to phase 4 or a clinician decision. **[PHYSIO SIGN-OFF]**
8. **Split non-operative ACL into its own pathway** (see Part 2). The current single "ACL injury or reconstruction" programme applies "9 months since injury" to non-operative people. The KANON trial found no outcome difference at 2 and 5 years between early ACLR and rehab with optional delayed ACLR (51% later crossed over), so non-operative care is a legitimate first path with its own decision points. https://bjsm.bmj.com/content/57/2/91.long · https://www.bmj.com/content/372/bmj.n375.full.pdf
9. Add a **late-phase neuromuscular prevention block** (FIFA 11+ style) that continues after RTS.

### 2. Red-flag screening: missing items that change who must stop

**What the app does now.** Read against the sources, the screens are a good base, but these gaps exist:

| Region | Missing or wrong | Evidence | Exact change |
|---|---|---|---|
| Spine (cauda equina) | Urinary retention or reduced bladder sensation, new sexual dysfunction and loss of rectal sensation are not asked. "Weakness or numbness in both legs" is set to emergency, while bilateral sciatica *without* CES symptoms is "urgent within 2 weeks" in the national pathway. | GIRFT National Suspected CES Pathway (Feb/Oct 2023) and CSP summary: https://spinal.co.uk/wp-content/uploads/2023/08/National-Suspected-Cauda-Equina-Pathway-February-2023-FINAL-V1-1.pdf · https://www.csp.org.uk/journal/article/physiotherapy-journal-march-2024/national-suspected-cauda-equina-syndrome-pathway | Emergency (any one, with back or leg pain, onset <2 weeks): new difficulty passing urine or altered bladder sensation, numbness of the saddle, genitals or anus, loss of bowel control or rectal sensation, new sexual dysfunction, severe or progressive leg weakness. Split "pain down both legs, no other symptoms" into **urgent**. Show CES safety-netting text on every back plan, not only at screening. |
| Spine (other) | No inflammatory back pain screen (age under 45, morning stiffness over 30 minutes, better with exercise, night waking). No infection risk factors (immunosuppression, IV drug use, recent spinal procedure). No age-related onset question. | IFOMPT international red-flag framework (JOSPT 2020): https://www.ifompt.org/site/ifompt/International%20Framework%20for%20Red%20Flags%20for%20Potential%20Serious%20Spinal%20Pathologies%20master%20copy%20.pdf · https://eprints.lancs.ac.uk/id/eprint/222830 | Add an 'assess' item: "back pain for over 3 months that started before 45, is worst in the morning with stiffness over 30 minutes, and gets better with exercise?" (refer for a spondyloarthritis check). Add an 'urgent' item: "a weakened immune system, injected drugs, or a recent spinal injection or operation, with new back pain?" Keep the framework's caution that single flags are weak: ask several questions and combine them. **[PHYSIO SIGN-OFF]** |
| Neck | No trauma or C-spine rule (age ≥65, dangerous mechanism, limb paraesthesia after trauma). | IFOMPT framework (above). Canadian C-spine rule to be checked by the physio. | Add an 'emergency' (unchecked) item: "neck pain after a fall, crash or blow to the head, especially if you are 65+ or have tingling in your arms?" |
| Knee | Ottawa knee rule is only partial: age ≥55, fibular-head tenderness and inability to bend to 90° are missing. | https://www.mdcalc.com/calc/368/ottawa-knee-rule · https://www.racgp.org.au/afp/2012/april/the-ottawa-knee-rules | Expand the knee fracture item (unchecked, urgent): after an injury, any of: age 55+, can't take 4 steps (2 per leg), tenderness only on the kneecap, tenderness on the bony bump on the outside below the knee, can't bend the knee to a right angle. |
| Ankle / foot | Ottawa midfoot rule missing (navicular, base of 5th metatarsal). "Bony bumps of the ankle" is vague: the rule says the posterior edge or tip of either malleolus, lower 6 cm. | https://aci.health.nsw.gov.au/ecat/appendices/ottawa-ankle-adult · https://www.aafp.org/pubs/afp/issues/2003/0815/p745a.html | Reword to "the back edge or tip of either ankle bone (lower 6 cm)" and add "the bony bump on the outside middle of the foot, or the bone on the inside top of the foot". |
| Hip | No adult stress-fracture screen (groin pain when running or hopping in a runner, especially with low energy availability). No avascular-necrosis risk (long-term steroids, heavy alcohol). DVT is not asked for the hip, and there is no post-surgery DVT/PE question for any lower-limb post-op programme. | IFOMPT framework (fracture). DVT already used by the app for knee and ankle. | Add 'urgent': "groin or hip pain that is worse with running or hopping and now hurts when you walk?" Add the calf DVT item to hip and thigh. For any `postOp` programme add 'emergency': "sudden breathlessness or chest pain since surgery?" (pulmonary embolism). **[PHYSIO SIGN-OFF]** |
| Shoulder | After trauma, there is no age split for an acute cuff tear (over ~40 and can't lift the arm needs early surgical review). No numbness over the deltoid after dislocation. | BESS/BOA acute cuff-tear guidance: **not verified in this session [VERIFY]**. | Add 'urgent' (unchecked): "since a fall or dislocation, numbness on the outside of the upper arm, or weak arm lifting if you are over 40?" |
| Shin | No exertional or acute compartment-syndrome screen. | Not verified in this session **[VERIFY]**. | Add 'emergency': "after an injury, severe pain in the shin or calf that is out of proportion, with a tight, swollen leg or numb foot?" Add 'assess': "shin tightness or burning that comes on at the same point in every run and goes within minutes of stopping?" |

### 3. Hamstring strain: a pain limit of 0 is stricter than the evidence and holds people back

**What the app does now.** `painLimit: 0` for all 3 phases. Criteria are pain-free plus PSFS only. There is no strength, sprint or H-test criterion. Phase minimums total 6 weeks.

**What the evidence says.**
- Hickey 2020 RCT (n=43): pain-threshold rehab (exercise pain **≤4/10**) did not slow return to play. It gave 15% more isometric knee-flexor strength at RTP and longer biceps femoris fascicles. Reinjury was the same (2 vs 2). https://pubmed.ncbi.nlm.nih.gov/32005093/
- Early high-intensity eccentric loading (Nordic, slider) can start on exercise-specific progression criteria without waiting for pain on isometric testing to resolve. https://mural.maynoothuniversity.ie/17939/1/JH_early.pdf
- London hamstring consensus 2023 (Delphi): agreement on criteria to progress exercise, running and sprinting and on RTS criteria. No agreement on flexibility or strength benchmarks. Avoid high strain loads and rates early. https://pubmed.ncbi.nlm.nih.gov/36650032/
- Askling L-protocol: return to play in 28 days (L) vs 51 days (C) in elite football. https://bjsm.bmj.com/content/47/15/953.long

**Exact change [PHYSIO SIGN-OFF].**
1. `painLimit: 3`. Use 4 for low irritability, a gentle start for high. Keep "no sharp or pulling pain during sprinting" as its own item. Morning-after rule unchanged.
2. **Phase 2 exit:** bridge or dynamometer knee-flexor LSI ≥80% (`slBridge` reps or `dyn_kneeFlex`).
3. **Phase 3 exit:** knee-flexor LSI ≥90%. A pain-free Askling H-test style self-report ("no fear or pain kicking the leg up fast"). A logged **graded sprint ladder**: 3 sessions at ≈70%, 80%, 90% and 100% effort, pain ≤2. Bring the Nordic in earlier (from phase 2, 2×5) per Hickey.
4. Add a sprint-exposure maintenance note after return.

### 4. Lower back pain: progression is gated on range of motion and pain, which works against persistent pain

**What the app does now.** Phase 2 needs forward bend ≥70° (camera, 10° error). Phase 3 needs pain ≤2 and PSFS 9. There is no risk stratification and no separate sciatica pathway.

**What the evidence says.**
- NICE NG59: stratify risk at first contact (e.g., **STarT Back**). Consider a group exercise programme. Combined physical and psychological programmes for people at high risk or with barriers to recovery. No routine imaging. Do not offer orthotics, belts, traction, TENS, ultrasound or acupuncture. The exercise and STarT Back recommendations are [2016] and were unchanged in 2020. The NICE page refused automated fetch, so this comes from search summaries. https://www.nice.org.uk/guidance/ng59 · https://www.nice.org.uk/guidance/NG59/chapter/update-information
- In persistent LBP, graded activity is **time-contingent (quota), not pain-contingent**. One 2022 RCT found it better than pain-contingent supervised exercise at follow-up. Reviews find graded activity about equal to other exercise. https://link.springer.com/content/pdf/10.1186/s12891-022-05908-3.pdf · https://pubmed.ncbi.nlm.nih.gov/26235368/

**Exact change [PHYSIO SIGN-OFF].**
1. **Remove trunk flexion ≥70° as a gate.** Keep trunk ROM as recorded-only. Lumbar ROM is not a recommended outcome in non-specific LBP, and the camera error (10°) is large relative to change.
2. Add a STarT Back-style stratification (9 items; licence check, Part 3). High risk shows "a physio-led programme with a psychological component is recommended" and sets `requireApproval`-like advice.
3. For `duration: 'persistent'`, use **quota-based progression**: the pain criterion becomes "no flare that lasts beyond the next morning" (amber/red logic) instead of "pain ≤2". Progress on completing the planned quota (e.g., +10% walking time a week) and on RMDQ or PSFS improvement.
4. Make the outcome RMDQ or ODI once licensed. Until then, PSFS plus SANE.
5. Add a sciatica pathway (Part 2).

### 5. Patellofemoral pain: the open-chain range is the wrong way round, and the knee-control gate sits inside measurement error

**What the app does now.** Phase 1 has leg extension "0–45° range". Phase 2 exit has camera single-leg-squat knee drift <10°. There is no education or load-modification content and no running retraining.

**What the evidence says.**
- PF joint reaction force is lower in **closed chain from 0–46°** and in **open chain from 50–90°** (Steinkamp). Open-chain extension near full extension is the highest-stress option. https://mikereinold.com/biomechanics-of-patellofemoral/ · https://pmc.ncbi.nlm.nih.gov/articles/PMC3666499
- Best practice guide 2024 (Neal, BJSM): exercise therapy is central, plus specific adjuncts such as prefabricated foot orthoses. Education is recommended by expert opinion. https://repository.essex.ac.uk/39411/1/bjsports-2024-108110.full.pdf
- Crossley 2016 consensus (cited by the app): combined hip and knee exercise. Taping and orthoses in the short term.

**Exact change [PHYSIO SIGN-OFF].**
1. Phase 1 leg extension dose: **"3×12, from knee bent at 90° to about 45° only"**. Wall sit and squat stay in shallow ranges (0–45°) early.
2. Make knee drift <10° advisory, not gating. Replace the gate with "single-leg step-down 3×8 pain ≤3 each side" and a 30-s step-down count LSI ≥90%.
3. Add an education card: load, not damage. Temporary reduction of stairs, deep squats and long sitting. Running: 5–10% cadence increase (already in shin splints).
4. Add an AKPS (Kujala) outcome once licence is confirmed.

### 6. Rotator cuff related shoulder pain: range of motion gates instead of strength, and the programme is shorter than trial duration

**What the app does now.** Phase 2 needs flexion ≥160°. Phase 3 needs abduction LSI ≥95% (camera shoulder error 12°). Phase minimums total 8 weeks. No ER strength criterion.

**What the evidence says.** JOSPT 2025 rotator cuff tendinopathy CPG (Desmeules et al.): exercise therapy is the core intervention (progressive resistance plus motor control, dosed to pain tolerance and goals). Manual therapy may be added short-term. No initial imaging. Ultrasound therapy not recommended. Injections are not first-line. Grades come from secondary summaries **[VERIFY against full text]**. https://pure.ul.ie/en/publications/rotator-cuff-tendinopathy-diagnosis-nonsurgical-medical-care-and-/ · https://www.physiotutors.com/rotator-cuff-tendinopathy-the-new-2025-clinical-practice-guideline/ · CSAW (already cited).

**Exact change [PHYSIO SIGN-OFF].**
1. Gate on **strength**: phase 2 exit `armHold` LSI ≥80% or `dyn_shoulderER` LSI ≥80%. Phase 3 exit ≥90%.
2. ROM criteria **sensor only** (phone on arm). Phase 3 abduction LSI **≥90%**, not 95%. A 5% gap at 170° is 8.5°, which is within camera error and close to sensor error.
3. Raise phase minimums to a **12-week** total (2+5+5). Show "most improvement takes 12 weeks; surgery is not usually considered before a full exercise trial".
4. Add a SPADI outcome (licence check).

### 7. Measurement error and phone methods: some gates can be passed or failed by noise

**What the app does now.** `MEASURE_ERROR`: sensor 5°; camera 8° default, 12° shoulder, 10° ankle DF. LSI criteria do not use the error band, so a 90% LSI criterion on a 40° ankle (4°) is below the sensor error.

**What the evidence says.**
- Single-camera MediaPipe knee ROM MAE is about 4.2–4.6°. Ankle has poor concordance. https://publikationen.bibliothek.kit.edu/1000192532 · A vision-AI app reports r=0.93/0.96 for shoulder flexion/abduction, 0.78 knee flexion, 0.36 ankle DF. https://jmai.amegroups.org/article/view/9186/html
- Smartphone inclinometer for weight-bearing lunge (knee-to-wall): one study gives ICC 0.93, SEM 1.25°, **MDC95 3.47°**. Across 8 studies, SEM ranges 1.16–3.28°. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8464192/ · https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6617898/
- Knee smartphone inclinometer reliability is similar to a digital inclinometer and better than a universal goniometer for extension (ICC ~0.79–0.80 vs 0.36, ACL patients). https://www.thieme-connect.com/products/ejournals/html/10.1055/a-2321-0516 · https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6195503/
- Shoulder: smartphone inclinometer is comparable to clinical methods in pathological shoulders. No pooled MDC was found. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8705315/

**Exact change.**
1. **Ankle DF: camera readings never gate.** Accept the sensor (phone on shin) or a tape-measured knee-to-wall distance in cm. Set `MEASURE_ERROR.sensor.ankleDorsiflexion = 4` (rounded from MDC95 3.47°). Knee-to-wall cm MDC was **not found [VERIFY]**. Use 1 cm provisionally only after physio sign-off.
2. **LSI criteria must use the error band:** treat the LSI as met if `inj ≥ min% × other − band`. Otherwise show "within measurement error, retest", never "failed".
3. Keep `MEASURE_ERROR.sensor.default = 5` for knee and shoulder until the clinic study (TESTING.md) runs. These remain working estimates.
4. Hop distance: tape-measured entry, not camera.

### 8. Achilles tendinopathy: midportion versus insertional, and no week-to-week rule

**What the app does now.** Pain limit 5 (correct, Silbernagel). Phase 2 has heel drops off a step, bent and straight knee. No insertional/midportion question. No VISA-A.

**What the evidence says.**
- JOSPT 2024 midportion Achilles CPG (Chimenti): exercise ≥3×/week at the highest tolerable intensity, dosed to irritability. The guideline is midportion-specific (>2 cm above the insertion). VISA-A >80 is listed as one marker of successful recovery. https://www.orthopt.org/uploads/content_files/files/Achilles_Pain_revision_2024.pdf · https://www.apta.org/patient-care/evidence-based-practice-resources/cpgs/achilles-pain-stiffness-and-muscle-power-deficits-midportion-achilles-tendinopathy-revision-2024-cpg
- Silbernagel 2007 RCT (pain-monitoring model, continued sport). The exact 5/10 wording was not visible in this session's snippets. The 5/10 attribution was checked earlier (learnings 2026-11-27). https://pmc.ncbi.nlm.nih.gov/articles/PMC8364697

**Exact change [PHYSIO SIGN-OFF].**
1. Add a location question: "pain where the tendon meets the heel bone?" If yes, **insertional variant**: heel drops on flat ground, no drop below step level, avoid compression early. If unsure, assess.
2. Add a weekly rule to `painLight`/`needsReview`: morning pain or stiffness should not rise week to week (Silbernagel). Red if this week's average next-morning score is more than 1 above last week's.
3. Add a VISA-A outcome (licence check). Phase 3 exit adds VISA-A ≥80 where licensed.
4. Phase 3: two-leg hops before single-leg. Graded return-to-run before sprint.

### 9. Patellar tendinopathy: no load-test response, and the heavy-slow phase is short

**What the app does now.** Pain limit 5, 3 phases (2/4/4 weeks), PSFS only.

**What the evidence says.** Progressive tendon loading (isometric → HSR → energy storage → sport), with some pain acceptable if it settles within 24 h (Malliaras, JOSPT 2015, already cited). Network meta-analysis: HSR suits long-term knee function. Eccentric, isometric and HSR all improve VISA-P, with no clear winner. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11570476/ · https://bmjopensem.bmj.com/content/7/4/e001110.full

**Exact change [PHYSIO SIGN-OFF].** Add a **single-leg decline squat 24-h response** check each week (pain on the test should not rise the next day) as the progression gate. Raise HSR phase minimum to **6 weeks**. Split phase 3 into energy storage (double-leg → single-leg jumps, progressive volume) then sport. Add VISA-P (licence check). The pain limit of 5 is expert-derived **[PHYSIO SIGN-OFF]**.

### 10. Ankle sprain: no balance or hop battery, and no chronic-instability path

**What the app does now.** 3 phases (1/2/2 weeks). DF LSI gates, single-hop ≥90% at exit. Nothing after return.

**What the evidence says.** JOSPT 2021 CPG covers first-time LAS **and** CAI (CAI = symptoms >12 months after first sprain). https://www.orthopt.org/uploads/content_files/files/jospt.2021.0302.pdf · International Ankle Consortium: recurrence and CAI are common; use a structured assessment (ROAST, 2019). https://www.pubmed.gov/27259750/ · Balance training reduced recurrent sprains (Hupperets 2009, already cited).

**Exact change [PHYSIO SIGN-OFF].** Phase 2 exit: single-leg stance 30 s eyes closed both sides, LSI ≥90%, plus a side-hop count LSI ≥90%. Phase 3 exit: hop battery (single + side hop + figure-of-8) LSI ≥90%. After return, prompt **8 weeks of home balance training** (Hupperets). Add the CAI pathway (Part 2). Add a CAIT outcome (licence check).

### 11. Hip and knee OA: one programme for two joints, and no OARSI performance tests

**What the app does now.** A single `oa` programme with area Knee and tests chair stand plus knee flexion. Hip OA gets knee tests.

**What the evidence says.** NICE NG226: tailored therapeutic exercise for everyone (local strengthening plus aerobic), consider supervised sessions. For weight loss, any amount helps, but **10% is likely better than 5%**. Consider walking aids. Do not routinely offer paracetamol. https://www.nice.org.uk/guidance/NG226/chapter/recommendations · ACR/AF 2019: strongly recommends exercise, weight loss, self-efficacy/self-management, **tai chi (hip/knee)** and a cane. Conditional: balance, yoga, CBT. https://pmc.ncbi.nlm.nih.gov/articles/PMC11488261

**Exact change.** Split into `kneeOA` and `hipOA`. Add the 40 m fast-paced walk and stair test alongside the 30-s chair stand (OARSI minimum set **[VERIFY OARSI source]**). Phase 3 becomes "keep it strong, 2–3×/week long term" with no exit. Add an education card (NG226 wording on weight and activity). A weight-loss goal must not set a timeframe (CLAUDE.md Track B rule). Add tai chi as an option.

### 12. Lateral elbow: no pain-free grip criterion

**What the app does now.** PSFS only.

**What the evidence says.** JOSPT 2022 lateral elbow CPG: resisted wrist-extensor exercise (isometric, concentric or eccentric). Shoulder and scapular training when impaired. Not local manipulation alone. DASH or PRTEE outcomes. https://www.orthopt.org/uploads/content_files/files/jospt.2022.0302.pdf · https://pubmed.ncbi.nlm.nih.gov/36453071/

**Exact change.** Add a pain-free grip LSI criterion (`dyn_grip` or a bathroom-scale squeeze test): phase 2 ≥70%, phase 3 ≥90% **[PHYSIO SIGN-OFF on thresholds]**. Add scapular exercises (facePull, bandPullApart) to phase 2. Add PRTEE (licence check).

### 13. Plantar heel pain: mostly aligned, small additions

JOSPT 2023 heel pain CPG: manual therapy (A). The full list was not retrieved this session. https://pubmed.ncbi.nlm.nih.gov/38037331/ · Rathleff high-load heel raises were better than stretching at 3 months (FFI −29). https://bjsm.bmj.com/content/early/2015/01/23/bjsports-2014-094562.full.pdf · **Change:** keep as is. Add footwear and insole advice. Make "every other day" explicit for towel heel raises in phase 2 (already in the dose text). **[VERIFY full CPG list]**

---

## Part 2. Conditions worth adding (full phase plans) [PHYSIO SIGN-OFF on all]

Exercise IDs: existing library IDs where they exist. **NEW** = needs adding to `js/library.js`.

### A. ACL, non-operative pathway (`aclNonOp`)
Source: KANON (above), Delaware-Oslo (above). Early decision: a physio and surgeon assess for instability, and the person is counselled about pivoting sports.
- **P1 Settle and restore (2 wk):** quadSet, heelSlide, straightLegRaise, terminalKneeExt, walk. Exit: pain ≤3, extension within 3°, flexion ≥120°, no giving way in daily life (self-report).
- **P2 Strength (6 wk):** legPress, gobletSquat, stepUp, singleLegBridge, singleLegBalance, calfRaise. Exit: quad LSI ≥80% (dynamometer), pain ≤2, single-leg squat control (advisory).
- **P3 Perturbation and running (6 wk):** NEW perturbation training on an unstable surface (Delaware), hopDrill, bulgarian, singleLegRdl, graded running. Exit: quad LSI ≥90%, 4-hop battery ≥90%, **no giving-way episodes in 4 weeks**.
- **P4 Return to activity (6 wk):** sport drills, NEW cutting drills. Exit: all P3 checks plus ACL-RSI ≥60 and clinician sign-off. **Any giving-way at any phase → "see your surgeon about reconstruction", programme paused.**

### B. Chronic ankle instability (`cai`)
Source: JOSPT 2021 CPG; IAC/ROAST (above). Entry: repeated sprains or "giving way" more than 12 months after the first sprain.
- **P1 Mobility and calf (2 wk):** calfStretch, ankleAlphabet, singleCalf, NEW talocrural self-mobilisation (knee-to-wall with band). Exit: DF LSI ≥90% (sensor or cm), pain ≤2.
- **P2 Balance and strength (4 wk):** singleLegBalance (eyes open → closed → foam), NEW star-excursion reach, bandedWalk, NEW banded eversion. Exit: 30 s eyes-closed balance both sides, reach LSI ≥90%.
- **P3 Hop and agility (4 wk):** hopDrill, NEW side hop, NEW figure-of-8 hop. Exit: side-hop and figure-of-8 LSI ≥90%, no giving way in 4 weeks.
- **Maintenance:** balance 3×/week. Brace or tape for sport if recurrent **[PHYSIO SIGN-OFF]**.

### C. Adductor-related groin pain (`groin`)
Sources: Doha classification https://pubmed.ncbi.nlm.nih.gov/26031643/; Copenhagen adduction programme (−41% odds of groin problems) https://bjsm.bmj.com/content/53/3/150.info; hip-related pain consensus (exercise ≥3 months) https://pubmed.ncbi.nlm.nih.gov/31732651/
- **P1 Isometric (2 wk):** NEW adductor squeeze (ball between knees, 5×30 s), gluteBridge, walk. Exit: pain ≤3, squeeze pain ≤2.
- **P2 Strength (4 wk):** NEW Copenhagen adduction short lever → long lever, sideLyingAbd, bulgarian. Exit: squeeze strength LSI or self-rated ≥90% (dynamometer optional), pain ≤2.
- **P3 Sport (4 wk):** NEW change-of-direction drills, kicking progression. Exit: pain ≤1 during sprint and kick, PSFS ≥9.
- **Maintenance:** Copenhagen 1×/week in season. Red flags: add hip stress fracture, inguinal hernia (lump) → assess.

### D. Hip-related pain / FAI syndrome, young active adults (`hipRelated`)
Source: Zurich 2018 consensus (Kemp 2020): exercise-based treatment for at least 3 months, with education and shared decisions. Track PROMs, impairment and psychosocial measures. https://pubmed.ncbi.nlm.nih.gov/31732651/
- **P1 Settle and educate (3 wk):** isoHipAbd, gluteBridge, NEW hip-flexor isometric, walk. Avoid deep flexion with adduction early. Exit: pain ≤3.
- **P2 Strength (5 wk):** sitToStand, stepUp, singleLegBridge, bandedWalk, NEW side plank with hip abduction. Exit: slBridge LSI ≥90%, pain ≤3.
- **P3 Function (5 wk, total ≥13 wk):** bulgarian, singleLegRdl, NEW lateral lunge, running progression. Exit: PSFS ≥8. If no change after 3 months → surgical opinion advised.

### E. Low back pain with sciatica (`sciatica`)
Source: NICE NG59 (above). Pharmacological recommendations are outside scope. Emergency CES screen as in Part 1 item 2. Progressive weakness → urgent.
- **P1 Calm and move (2 wk):** walk, NEW nerve sliders (seated), NEW prone press-up if it centralises, catCamel. Exit: leg pain not spreading further down the leg (self-report "centralising or stable"), pain ≤4.
- **P2 Strength (4 wk):** gluteBridge, birdDog, sidePlank, hipHingeDowel. Exit: leg pain ≤2, PSFS ≥6.
- **P3 Full load (4 wk):** as LBP phase 3. Exit: PSFS ≥8. Any new numbness or weakness → stop and assess.

---

## Part 3. Outcome measures: what to build, and licence status

| Measure | Use | Licence status (checked 29 Nov 2026) |
|---|---|---|
| PSFS | all (already built) | free, built in |
| GROC, SANE | all (already built) | free, built in |
| KOOS / KOOS-12 / HOOS | knee and hip | **Mapi Research Trust: free for academic, fee for commercial users and healthcare organisations, permission always required.** https://www.mapi-trust.org/news-events/news/koos-hoos-and-faos |
| ODI 2.1a | back | **Mapi: free clinical/academic, fee for commercial and IT companies, electronic platforms licensed separately.** https://eprovide.mapi-trust.org/odi-oswestry-disability-index · https://www.mapi-trust.org/news-events/news/the-oswestry-disability-i |
| RMDQ, SPADI, VISA-A, VISA-P, IKDC subjective, ACL-RSI, TSK-11, PRTEE, AKPS, CAIT, STarT Back | per condition | **Not verified this session [VERIFY each before building].** Contact the copyright holder for each. Physitrack's note on licensing third-party measures is a useful model: https://support.physitrack.com/article/769-licensing-outcome-measures |

Recommended order once licences are cleared: ACL-RSI (gates RTS), VISA-A/P (tendons), SPADI (shoulder), RMDQ or ODI (back), KOOS-12 / HOOS-12 (OA), Tampa (high-fear patients, any condition).

---

## Part 4. Sign-off list for the clinical team

Every item in Parts 1–2 marked [PHYSIO SIGN-OFF]. In particular:
1. ACL quad LSI thresholds (70% for running, 90% for RTS) and dynamometer-only rule.
2. ACL-RSI cutoffs (60; <77 under-20 warning).
3. Hamstring pain limit 0 → 3 (4 at low irritability).
4. LBP: removing ROM gates and adopting quota progression for persistent pain.
5. PFP open-chain range change (90→45°).
6. All new red-flag wording and levels (CES split, inflammatory, infection, PE, compartment, stress fracture).
7. New programmes A–E.
8. LSI-with-error-band rule and the ankle MDC value.

Plus regulatory: any new gating on clinician-entered strength deepens the device-status question (D-013). Route to `compliance-checker` before release.
