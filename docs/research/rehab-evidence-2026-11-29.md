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

---

# Full-body extension (added 29 November 2026)

Same rules as the main audit: no code changed, a URL for every claim, **[VERIFY]** where a claim is unconfirmed, **[PHYSIO SIGN-OFF]** on every programme. All programmes below need sign-off before they are built. Every new user-facing string also needs `compliance-checker` (D-013 is open).

## E0. What `js/rehab.js` already covers

`AREAS` = Lower back, Neck, Shoulder, Elbow, Hip, Knee, Thigh, Ankle & foot, Shin.

| Area | Existing programmes (id) |
|---|---|
| Lower back | `lbp` |
| Neck | `neck` (one generic programme, `tests: []`) |
| Shoulder | `frozenShoulder`, `cuff`, `shoulderCheck` |
| Elbow | `tennisElbow`, `golfersElbow` |
| Hip | `glutealTendon`, `oa` (hip+knee combined), `hipCheck` |
| Knee | `pfp`, `patellarTendon`, `acl`, `pcl`, `meniscus`, `kneeCheck` (`oa` sits here) |
| Thigh | `hamstring` |
| Ankle & foot | `achilles`, `ankleSprain`, `plantarHeel`, `ankleCheck` |
| Shin | `shinSplints` |

**Not covered at all:** upper back/ribs, wrist and hand (no area, no red flags), pelvis/SI and pregnancy, headache, nerve-root pain (neck or back), any post-operative programme other than ACL/PCL, bone health, and cross-cutting persistent pain, hypermobility and fibromyalgia.

**Thin:** `neck` (no subgroups, no tests, no headache or nerve screen), `frozenShoulder`, `golfersElbow`, `glutealTendon`, `meniscus`, `shinSplints` (no stress-fracture site logic), `plantarHeel`.

## E1. Priority order (how common in gym-goers and office workers, UAE/Pakistan)

**Basis.**
- UAE: neck, upper back and shoulder dominate in desk-heavy groups. UAE teachers 71.4% WMSD, neck the most common (74.3%). UAE health workers: upper back 43.4%, neck 39.2%, shoulder 38.9%. https://pmc.ncbi.nlm.nih.gov/articles/PMC9028778 · https://doaj.org/article/9a9f4b126d5c4382b370b6c87a7ff85d
- Pakistan office workers: low back and neck lead, roughly 30–90% depending on study (Peshawar 88%, low back 64%; Faisalabad bankers neck 62.4%, low back 70.6%). https://doaj.org/article/a2d15153d790422ca5ee6692042074c8 · https://aahs.kmu.edu.pk/index.php/aahs/article/view/37-44
- Gym (resistance training): shoulder, lower back and knee lead, then wrist/hand. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12591260/ · https://link.springer.com/10.1186/s13018-023-03781-x
- **Caveat:** most of these are small convenience samples and there is no UAE white-collar study. The ranking below is a judgement from these sources, not a measured incidence.

| # | Programme | Region | Status |
|---|---|---|---|
| 1 | Non-specific neck pain, desk-related (`neck`, upgrade) | Neck | upgrade |
| 2 | Upper back / thoracic stiffness (`thoracic`) | Upper back | NEW |
| 3 | Sciatica / lumbar radicular pain (`sciatica`) | Lower back | NEW |
| 4 | Neck-related headache (`neckHeadache`) | Neck | NEW |
| 5 | Wrist sprain / gym wrist pain (`wristSprain`) | Wrist & hand | NEW |
| 6 | Carpal tunnel symptoms (`carpalTunnel`) | Wrist & hand | NEW (referral-led) |
| 7 | AC joint sprain (`acJoint`) | Shoulder | NEW |
| 8 | Shoulder instability / after dislocation (`shoulderInstability`) | Shoulder | NEW (referral-led) |
| 9 | Cervical radiculopathy (`cervicalRadic`) | Neck | NEW (referral-led) |
| 10 | Calf strain (`calfStrain`) | Shin | NEW |
| 11 | ITB syndrome (`itbs`) | Knee | NEW |
| 12 | MCL sprain (`mcl`) | Knee | NEW |
| 13 | Meniscus, degenerative (`meniscus`, upgrade) | Knee | upgrade |
| 14 | Shin splints / stress fracture logic (`shinSplints`, upgrade) | Shin | upgrade |
| 15 | Gluteal tendinopathy (`glutealTendon`, upgrade) | Hip | upgrade |
| 16 | FAI syndrome / hip-related pain (`fai`) | Hip | NEW |
| 17 | Proximal hamstring tendinopathy (`proxHamstring`) | Thigh | NEW |
| 18 | Hip flexor strain (`hipFlexor`) | Hip | NEW |
| 19 | De Quervain's (`deQuervain`) | Wrist & hand | NEW (referral-led) |
| 20 | Golfer's elbow (`golfersElbow`, upgrade) | Elbow | upgrade |
| 21 | Biceps tendinopathy (`bicepsTendon`) | Shoulder | NEW |
| 22 | Whiplash-associated disorder (`whiplash`) | Neck | NEW |
| 23 | Frozen shoulder (`frozenShoulder`, upgrade) | Shoulder | upgrade |
| 24 | Plantar heel pain (`plantarHeel`, upgrade) | Ankle & foot | upgrade |
| 25 | Lumbar spinal stenosis (`stenosis`) | Lower back | NEW |
| 26 | Bone-safe exercise, osteoporosis (`boneHealth`) | General | NEW |
| 27 | Posterior tibial tendon dysfunction (`pttd`) | Ankle & foot | NEW |
| 28 | Big toe pain: bunion / stiff big toe (`hallux`) | Ankle & foot | NEW |
| 29 | Thumb base OA (`thumbOA`) | Wrist & hand | NEW |
| 30 | After ankle fracture (`postAnkleFracture`) | Ankle & foot | NEW (post-op/fracture lock) |
| 31 | After knee or hip replacement (`postTKR`, `postTHR`) | Knee / Hip | NEW (post-op lock) |
| 32 | After rotator cuff repair (`postCuffRepair`) | Shoulder | NEW (post-op lock) |
| 33 | After meniscus repair (`postMeniscusRepair`) | Knee | NEW (post-op lock) |
| 34 | Pelvic girdle pain incl. pregnancy (`pelvicGirdle`) | Pelvis | NEW (referral-first) |
| 35 | Hypermobility (`hypermobility`) | General | NEW |
| 36 | Fibromyalgia / widespread pain (`widespreadPain`) | General | NEW |
| — | Persistent pain education module | cross-cutting | NEW (attaches to any programme with `duration: 'persistent'`) |

## E2. Shared building blocks (build these first)

**E2.1 New `AREAS`:** `'Upper back'`, `'Wrist & hand'`, `'Pelvis'`, `'General'`. Add matching `SCREENS` and `screenConditionFor` entries (`'Upper back' → 'thoracic'`, `'Wrist & hand' → null` until a wrist check exists).

**E2.2 New red-flag sets (add to `R`)**

```js
R.headache = [
  { q: 'A sudden, severe headache that reached its worst within a minute ("worst ever")?', level: 'emergency', why: 'This can be bleeding in the brain.' },
  { q: 'A new kind of headache that started after age 50, or tenderness at the temples or jaw pain when chewing?', level: 'urgent', why: 'This can be inflammation of the arteries (giant cell arteritis).' },
  { q: 'Headache with weakness, numbness, speech or vision changes, confusion, fever or a stiff neck?', level: 'emergency' },
  { q: 'Headache that is worse lying down or on coughing/straining, or wakes you from sleep?', level: 'urgent' },
  { q: 'A headache pattern that has clearly changed or is steadily getting worse?', level: 'assess' },
];
// Source: SNNOOP10 red-flag list (sensitive, not specific). https://americanheadachesociety.org/news/red-flags-in-headache-what-if-it-isnt-migraine · https://litfl.com/headache-red-flags/

R.cord = [ // cervical myelopathy: add to neck, cervicalRadic, whiplash, thoracic
  { q: 'Clumsy hands (buttons, writing), pins and needles in both arms or legs, or unsteady walking?', level: 'urgent', why: 'This can mean pressure on the spinal cord, which needs prompt specialist review.' },
  { q: 'Arm weakness that is getting worse week by week?', level: 'urgent' },
];
// Myelopathy signs warrant immediate referral; progressive weakness warrants prompt specialist review.
// https://bjgp.org/content/68/666/44 · https://rightdecisions.scot.nhs.uk/ggc-msk-index/cervical-spine/nerve-rootradicular-pain-plus-radiculopathy

R.thoracic = [
  { q: 'Upper back or chest-wall pain with breathlessness, chest tightness, sweating, or pain spreading to the jaw or left arm?', level: 'emergency', why: 'This can be a heart or lung problem.' },
  { q: 'Upper back pain that is constant, worse at night, and not affected by moving?', level: 'urgent' },
  { unchecked: true, q: 'Did this start after a fall or blow, and do you have osteoporosis or take long-term steroids?', level: 'urgent', why: 'This can be a spinal fracture.' },
  ...R.cord,
];
// Thoracic pain carries a higher share of non-musculoskeletal causes than neck or low back. Physio to confirm wording. [VERIFY source]

R.wrist = [
  { unchecked: true, q: 'After a fall onto your hand, is there tenderness in the hollow at the base of the thumb (when you stick your thumb out)?', level: 'urgent', why: 'This can be a scaphoid fracture, which can be missed on the first X-ray and must be protected.' },
  { unchecked: true, q: 'Is the wrist visibly out of shape, or can you not move it at all after an injury?', level: 'emergency' },
  { q: 'Constant numbness in the thumb, index and middle fingers, or wasting of the muscle at the base of the thumb?', level: 'assess', why: 'Constant symptoms or muscle wasting mean the nerve needs a specialist assessment soon.' },
  { q: 'A hot, red, swollen finger or wrist, especially after a cut or bite?', level: 'emergency', why: 'This can be an infection of a tendon or joint.' },
];
// Scaphoid: fall on outstretched hand + snuffbox tenderness → immobilise and image even if the first X-ray is normal.
// https://www.rch.org.au/clinicalguide/guideline_index/fractures/Scaphoid_Fractures_–_Emergency_Management/ · https://www.BSSH.ac.uk/_userfiles/pages/files/professionals/Trauma%20standards/Scaphoid%20standards.pdf

R.pelvis = [
  { q: 'Are you pregnant, or have you given birth in the last 12 months?', level: 'assess', why: 'Pelvic pain in and after pregnancy should be assessed by a pelvic health physiotherapist first.' },
  { q: 'Vaginal bleeding, fluid loss, regular tightenings, reduced baby movements, or severe one-sided pain?', level: 'emergency', why: 'Contact your maternity unit now.' },
  ...R.spine,
];
// Referral-first for pregnancy PGP: https://apps.worcsacute.nhs.uk/KeyDocumentPortal/Home/DownloadFile/2400 · https://pubmed.ncbi.nlm.nih.gov/18259783/

R.stressFracture = [ // for shin, foot, hip and running programmes
  { q: 'Pain on one spot of the bone at the front of the shin, the top of the inner midfoot, the outer edge of the foot, or deep in the groin, that is worse with running or hopping?', level: 'urgent', why: 'These are high-risk stress fracture sites that need imaging before more running.' },
  { q: 'Missed or stopped periods, a big drop in eating, or a previous stress fracture?', level: 'assess', why: 'Low energy availability raises the risk of bone stress injuries.' },
];
// High-risk sites: femoral neck, anterior tibial shaft, navicular, base of 5th metatarsal. https://pmc.ncbi.nlm.nih.gov/articles/PMC7049623/table/T3 · https://pubmed.ncbi.nlm.nih.gov/11104398/

R.postOp = [
  { q: 'Fever, or a wound that is red, hot, swelling, leaking or opening?', level: 'urgent', why: 'This can be a wound or joint infection.' },
  { q: 'A swollen, hot or tender calf, or sudden breathlessness or chest pain?', level: 'emergency', why: 'This can be a blood clot.' },
  { q: 'Has your surgeon given you restrictions (weight-bearing, brace, sling, range limits) that you haven\'t entered yet?', level: 'assess', why: 'The surgeon\'s restrictions come first.' },
];
```

**E2.3 New criterion types (needed by several specs):**
- `{ type: 'strength', test, min }`: reads `plan.strength` LSI (same as `strengthSummary().lsi`). Proposed in the main audit.
- `{ type: 'selfCheck', id, label }`: a yes/no the person ticks at check-in, e.g., "no giving way this week", "leg pain no further down the leg than last week".
- `{ type: 'clinician', label }`: met only when a clinician-mode user ticks it. Needed for every post-op and referral-led programme.
- `{ type: 'count', test, min }`: absolute reps or seconds from `plan.strength` (e.g., 30 s single-leg balance).

**E2.4 Post-op lock (new condition flag `surgeonLed: true`):** `advanceBlock()` returns "Your surgeon's or physio's plan sets your phases. Ask them to update the programme in clinician mode" unless a clinician has set the phase. The `postOp` flags are always asked. The `since` minimums below are floors and never override a surgeon.

**E2.5 Phone-usable tests to add to `js/assess.js` (all self-scored, no new hardware):**

| id | What | How on a phone | Source / validity |
|---|---|---|---|
| `neckRot` | Cervical rotation | phone on top of head as an inclinometer is not reliable for rotation; use camera from above **[VERIFY]**, or record only | no validated phone method found **[VERIFY]** |
| `deepNeckFlexHold` | Deep neck flexor endurance (supine chin-tuck, head lifted 2 cm) | timed hold, seconds | clinical test, not phone-validated **[VERIFY]** |
| `thoracicRot` | Seated thoracic rotation | phone held flat on sternum as inclinometer, rotation via gyroscope heading | **[VERIFY]**: not validated in this session |
| `gripLSI` | Grip | `dyn_grip` in clinician mode, or a squeeze-on-bathroom-scale test **[VERIFY]** | grip already in DYNAMOMETER_GROUPS |
| `wristExtWB` | Pain-free weight-bearing wrist extension | press-up position on hands, phone on forearm, angle at first pain | **[VERIFY]** |
| `slBalance30` | Single-leg stance eyes closed | app timer, seconds (count criterion) | used in ankle CPG; JOSPT 2021 |
| `sideHop` | Side hop 30 s | count, both sides | ankle CPG |
| `aslr` | Active straight-leg raise (pelvic girdle) | 0–5 self-rated difficulty | European PGP guideline https://pubmed.ncbi.nlm.nih.gov/18259783/ **[VERIFY]** |
| `walk6` | 6-minute walk distance or time to symptoms | phone GPS/steps, outdoors | stenosis, post-op |
| `tug` | Timed Up and Go | app timer | post-TKR/THR, bone health |

## E3. Programme specs

Shape matches `CONDITIONS` in `js/rehab.js`: `P(name, minWeeks, goal, [[exerciseId, dose]], [criteria])`. **NEW** exercise IDs must be added to `js/library.js` (`rehab: true`) with a `guide` string.

---

### 1. Non-specific neck pain, desk-related: `neck` (upgrade)

**Evidence.**
- JOSPT neck pain CPG 2017 classifies neck pain as mobility deficit, movement coordination (whiplash), headache, or radiating pain. https://www.apta.org/patient-care/evidence-based-practice-resources/cpgs/neck-pain-revision-2017 · https://moodle2.units.it/pluginfile.php/318008/mod_resource/content/1/revisione%202017.pdf
- Office workers: neck, shoulder and scapular strengthening reduced pain and disability (low certainty). https://pubmed.ncbi.nlm.nih.gov/38219373/ · https://pubmed.ncbi.nlm.nih.gov/21237409/

**Change.**
- Add a classification question at the start ("pain into the arm?", "after a car accident?", "headaches from the neck?") that routes to `cervicalRadic`, `whiplash` or `neckHeadache`.
- Add `R.cord` to `flags`.
- `tests: ['deepNeckFlexHold']`.

```js
{ id: 'neck', name: 'Neck pain', area: 'Neck', flags: [...R.neck, ...R.cord], painLimit: 3, tests: ['deepNeckFlexHold'],
  phases: [
    P('Ease and move', 1, 'Gentle movement and deep neck muscle activation; break up sitting every 30–45 min.',
      [['chinTuck','3×10, 5 s hold'], ['neckIso','5×10 s each direction'], ['thoracicExt','2×10'], ['NEW neckRotAROM','2×10 each way, pain-free range'], ['walk','20 min daily']],
      [pain(3), psfs(5)]),
    P('Endurance and upper-back strength', 3, 'Build endurance of the neck and shoulder-blade muscles.',
      [['NEW deepNeckFlexHold','5×10 s, build to 10×10 s'], ['bandPullApart','3×15'], ['facePull','3×15'], ['cableRow','3×12'], ['NEW proneYT','3×10']],
      [pain(2), { type:'count', test:'deepNeckFlexHold', min: 30, label:'Chin-tuck head-lift hold 30 s' }, psfs(7)]),
    P('Full strength', 3, 'Strength for lifting, sport and long desk days.',
      [['dbRow','3×10'], ['press','3×8'], ['shrug','3×12'], ['farmerCarry','3×40 s'], ['NEW neckIsoBand','3×12 each direction']],
      [pain(1), psfs(9)]),
  ] }
```
The 30-s hold target is a working figure **[VERIFY normative data] [PHYSIO SIGN-OFF]**.

---

### 2. Upper back / thoracic stiffness or postural pain: `thoracic` (NEW)

**Evidence.**
- Thoracic pain prevalence in working adults: https://pubmed.ncbi.nlm.nih.gov/19336970/
- Thoracic-specific exercise evidence is thin. One small RCT (n=26) found active thoracic mobility exercise improved neck and thoracic ROM and pain in office workers. https://medscimonit.com/abstract/full/idArt/937316
- Strengthening has low-certainty support (above).
- **Honest framing in `evidence`:** "Evidence is limited; movement variety and strength are reasonable, low-risk first steps."

```js
{ id: 'thoracic', name: 'Upper back stiffness or pain', area: 'Upper back', flags: R.thoracic, painLimit: 3, tests: ['thoracicRot'],
  about: 'Stiffness or aching between the shoulder blades, often worse after long sitting. Usually improves with movement variety and strength. There is no single "correct" posture.',
  phases: [
    P('Move it more', 1, 'Movement breaks every 30–45 minutes; gentle rotation and extension.',
      [['thoracicExt','2×10 over a chair back'], ['NEW openBook','2×10 each side'], ['catCamel','2×10'], ['walk','20 min daily']],
      [pain(3), psfs(5)]),
    P('Strength', 3, 'Upper-back and shoulder-blade strength.',
      [['NEW proneYT','3×10'], ['bandPullApart','3×15'], ['cableRow','3×12'], ['facePull','3×15'], ['NEW proneThoracicExt','3×10']],
      [pain(2), psfs(7)]),
    P('Full load', 2, 'Return to all lifting.',
      [['dbRow','3×10'], ['latPulldown','3×10'], ['press','3×8'], ['farmerCarry','3×40 s']],
      [pain(1), psfs(9)]),
  ] }
```
`thoracicRot` is record-only, not gating, until validated **[VERIFY]**.

---

### 3. Sciatica / lumbar radicular pain: `sciatica` (NEW)

**Evidence.**
- NICE NG59 covers sciatica (2020 update was pharmacological only; exercise and self-management recommendations unchanged). https://www.nice.org.uk/guidance/ng59 · https://www.nice.org.uk/guidance/NG59/chapter/update-information
- GIRFT cauda equina pathway: see the main audit. https://spinal.co.uk/wp-content/uploads/2023/08/National-Suspected-Cauda-Equina-Pathway-February-2023-FINAL-V1-1.pdf
- Most radicular pain improves with time and conservative care. Surgical opinion if no improvement after about 6–8 weeks or with progressive deficit (cervical figures, by analogy **[VERIFY for lumbar]**). https://rightdecisions.scot.nhs.uk/ggc-msk-index/cervical-spine/nerve-rootradicular-pain-plus-radiculopathy

```js
{ id: 'sciatica', name: 'Back pain with leg pain (sciatica)', area: 'Lower back', flags: R.spine, painLimit: 4, tests: [],
  about: 'Pain travelling down the leg below the knee, sometimes with pins and needles, from an irritated nerve root in the lower back. Most cases settle over weeks to a few months with staying active.',
  stopIf: ['new numbness or weakness', 'leg pain spreading further down the leg for 3 days in a row', 'any bladder, bowel or saddle change'],
  phases: [
    P('Calm and keep moving', 2, 'Short, frequent walks; positions that ease the leg pain.',
      [['walk','5–10 min, several times daily'], ['NEW sciaticSlider','2×10 seated, gentle, no tingling'], ['NEW pronePressUp','3×10 only if it eases leg pain'], ['catCamel','2×10']],
      [pain(4), { type:'selfCheck', id:'legStable', label:'Leg pain staying the same or moving up towards the back for 1 week' }]),
    P('Strength', 4, 'Hip and trunk strength.',
      [['gluteBridge','3×12'], ['birdDog','3×8 each'], ['sidePlank','3×20 s'], ['hipHingeDowel','3×10'], ['sitToStand','3×10']],
      [pain(3), { type:'selfCheck', id:'legPain2', label:'Leg pain 2/10 or less most days' }, psfs(6)]),
    P('Full load', 4, 'Lift, carry and train normally.',
      [['rdl','3×8 light'], ['gobletSquat','3×10'], ['farmerCarry','3×40 s'], ['backExt','3×12']],
      [pain(2), psfs(8)]),
  ],
  referral: 'No clear improvement after 6 weeks, or a new or worsening weak foot or leg: see a doctor or physio for assessment.' }
```
**[PHYSIO SIGN-OFF]** on the pain limit, the slider and press-up rules, and the 6-week line.

---

### 4. Neck-related headache (cervicogenic / tension-type): `neckHeadache` (NEW, referral lines)

**Evidence.**
- Cervicogenic headache: neck exercise may help long term and manual therapy short term (meta-analysis). https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9682850/ · https://pubmed.ncbi.nlm.nih.gov/36419164/
- Chronic tension-type headache: neck and shoulder strength exercise reduced frequency. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11934752/
- Overall physiotherapy evidence for headache is low (GRADE). https://pubmed.ncbi.nlm.nih.gov/26229071/

**Entry rule.** Only if the headache started with or is triggered by neck movement or posture, is one-sided without side-shift, and `R.headache` is clear. Migraine features (aura, vomiting, light sensitivity) go to "see a doctor; this programme can still help the neck".

```js
{ id: 'neckHeadache', name: 'Headaches linked to the neck', area: 'Neck', flags: [...R.headache, ...R.neck, ...R.cord], painLimit: 3, tests: ['deepNeckFlexHold'],
  about: 'Some headaches start in the neck or come with tight neck and shoulder muscles. Neck strength and endurance exercise can reduce how often they happen. Keep a headache diary.',
  track: 'headacheDays', // NEW: headache days per week, logged at check-in
  phases: [
    P('Deep neck control', 2, 'Low-load control of the deep neck muscles.',
      [['NEW craniocervicalFlexion','10×10 s, gentle nod'], ['chinTuck','3×10'], ['NEW scapSetting','3×10'], ['walk','daily']],
      [pain(3), psfs(5)]),
    P('Neck and shoulder strength', 4, 'Progressive strength.',
      [['NEW neckIsoBand','3×12'], ['shrug','3×12'], ['NEW proneYT','3×10'], ['cableRow','3×12'], ['bandPullApart','3×15']],
      [pain(2), { type:'trend', track:'headacheDays', reducePct: 30, label:'Headache days down 30% or more vs your first 2 weeks' }]),
    P('Keep it going', 4, 'Maintenance 2–3×/week.',
      [['dbRow','3×10'], ['facePull','3×15'], ['press','3×8']],
      [psfs(8)]),
  ],
  referral: 'Headaches on 15 or more days a month, or using painkillers on 10 or more days a month: see a doctor.' }
```
The 30% reduction is a working target and the referral thresholds come from the ICHD chronic-headache and medication-overuse definitions. **[VERIFY ICHD-3 thresholds] [PHYSIO SIGN-OFF]**

---

### 5. Wrist sprain / gym wrist pain: `wristSprain` (NEW)

**Evidence.**
- Scaphoid safety: https://www.rch.org.au/clinicalguide/guideline_index/fractures/Scaphoid_Fractures_–_Emergency_Management/
- Wrist and hand is among the top 4 resistance-training injury sites. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12591260/
- Specific rehab trials for wrist sprain were not found this session **[VERIFY]**. Dosing below is expert-derived.

```js
{ id: 'wristSprain', name: 'Wrist sprain or wrist pain with pressing', area: 'Wrist & hand', flags: R.wrist, painLimit: 3, tests: ['wristExtWB', 'gripLSI'],
  about: 'A stretched ligament or overloaded wrist, often from push-ups, pressing or a fall. Gradually reloading the wrist works better than resting it completely.',
  phases: [
    P('Protect and move', 1, 'Move within comfort; avoid full weight on the hand.',
      [['NEW wristAROM','3×10 each direction'], ['gripSqueeze','3×10 light'], ['NEW tendonGlides','2×5']],
      [pain(3)]),
    P('Strength', 3, 'Wrist and forearm strength.',
      [['wristCurl','3×15'], ['NEW reverseWristCurl','3×15'], ['NEW wristRadialDev','3×15 with hammer'], ['NEW wallPushWristExt','3×10, build lean'], ['gripSqueeze','3×10']],
      [pain(2), { type:'strength', test:'dyn_grip', min: 80, label:'Grip 80%+ of the other hand' }]),
    P('Weight-bearing and pressing', 3, 'Build back to push-ups and pressing.',
      [['inclinePushUp','3×10'], ['pushUp','3×10 on fists or parallettes first'], ['NEW quadrupedRock','3×10'], ['farmerCarry','3×30 s']],
      [pain(1), { type:'test', test:'wristExtWB', op:'>=', v: 70, label:'Pain-free wrist extension in press-up position 70°+ or equal to other side' }, { type:'strength', test:'dyn_grip', min: 90 }]),
  ] }
```
**[PHYSIO SIGN-OFF]** on all thresholds.

---

### 6. Carpal tunnel symptoms: `carpalTunnel` (NEW, referral-led)

**Evidence.**
- NICE CKS (via secondary summary): about 6 weeks of conservative care for mild or moderate symptoms, and escalate earlier with constant sensory loss or thenar wasting. https://iatrox.com/guidelines/carpal-tunnel-syndrome **[VERIFY against NICE CKS directly]**
- Night splint in neutral is first-line. https://apps.nhslothian.scot/refhelp/guidelines/musculoskeletalphysiotherapy/wrist-and-hand/carpaltunnel
- Consider surgery when symptoms are constant, the deficit is progressive, or there is no improvement in 3 months. https://www.boa.ac.uk/resource/carpal-tunnel-syndrome-guide-final--pdf.html
- Nerve and tendon glide evidence was **not confirmed** this session **[VERIFY]**. Present glides as optional and comfort-based, not as a treatment.

```js
{ id: 'carpalTunnel', name: 'Tingling in the thumb and fingers (carpal tunnel symptoms)', area: 'Wrist & hand', flags: R.wrist, painLimit: 2, tests: ['gripLSI'],
  referralFirst: true, // "see a doctor or hand therapist to confirm" shown before starting
  about: 'Pins and needles in the thumb, index and middle fingers, often at night, from pressure on the median nerve at the wrist. Night splints and changing how you use the hand are the usual first steps.',
  phases: [
    P('Night splint and load changes', 6, 'Neutral wrist splint at night; breaks from gripping and bent-wrist positions.',
      [['NEW tendonGlides','5 positions × 5, 3× daily'], ['NEW medianNerveGlide','5 gentle reps, 2× daily, stop if tingling increases'], ['gripSqueeze','2×10 light']],
      [{ type:'selfCheck', id:'nightWaking', label:'Woken by tingling 2 nights a week or fewer' }, pain(2)]),
    P('Strength', 4, 'Hand and forearm strength.',
      [['wristCurl','3×15 light'], ['NEW reverseWristCurl','3×15 light'], ['gripSqueeze','3×10']],
      [{ type:'strength', test:'dyn_grip', min: 90 }, psfs(8)]),
  ],
  referral: 'Constant numbness, thumb-base muscle wasting, dropping things, or no improvement after 6 weeks: see a doctor (nerve tests or surgery may be needed).' }
```

---

### 7. AC joint sprain: `acJoint` (NEW)

**Evidence.**
- Rockwood I–II: non-operative, short sling (about 7–14 days). Type III is contested; ISAKOS suggests non-operative first. https://pmc.ncbi.nlm.nih.gov/articles/PMC6542865 · https://dx.doi.org/10.52965/001c.94037
- Non-operative care returned athletes faster (about 52 vs 127 days). https://www.mdpi.com/2077-0383/14/21/7656
- Return to contact or weightlifting at about 8–12 weeks (narrative review). https://pmc.ncbi.nlm.nih.gov/articles/PMC10891146

**Entry.** Only after an X-ray or clinician has graded it (`diagnosed` required). A visible step deformity → assess.

```js
{ id: 'acJoint', name: 'AC joint sprain (top of the shoulder)', area: 'Shoulder', flags: R.shoulder, painLimit: 3, needsDiagnosis: true, tests: ['shoulderFlexion', 'shoulderAbduction'],
  phases: [
    P('Protect', 1, 'Sling for comfort only; keep elbow, wrist and hand moving.',
      [['pendulum','1–2 min, 3× daily'], ['tableSlide','2×10'], ['isoER','5×20 s'], ['NEW scapSetting','3×10']],
      [pain(3)]),
    P('Range and strength', 3, 'Full range, then cuff and shoulder-blade strength.',
      [['wallSlide','3×10'], ['bandER','3×15'], ['NEW serratusPunch','3×12'], ['cableRow','3×12'], ['lateralRaise','3×12 light']],
      [pain(2), { type:'lsi', test:'shoulderFlexion', min: 90, label:'Forward raise within 10% of other arm (phone on arm)' }]),
    P('Pressing and contact', 4, 'Horizontal and overhead pressing last (they load the AC joint most).',
      [['inclinePushUp','3×10'], ['dbShoulderPress','3×10'], ['pushUp','3×12'], ['benchPress','3×8 build up'], ['crossBody','test: pain-free']],
      [pain(1), { type:'strength', test:'dyn_shoulderAbd', min: 90 }, psfs(9)]),
  ] }
```
Total minimum 8 weeks, which matches the narrative-review return timelines. Cross-body pain-free is a clinical sign **[PHYSIO SIGN-OFF]**.

---

### 8. Shoulder instability / after a dislocation: `shoulderInstability` (NEW, referral-led)

**Evidence.**
- First-time traumatic anterior dislocation in the under-25s: re-dislocation 24.8% non-operative vs 16.1% operative (pooled). BESS reportedly advises considering primary stabilisation under 25. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11562324/
- The app must therefore show a **surgical-opinion prompt for anyone under 25 or in collision/overhead sport after a first dislocation** before rehab.
- Non-traumatic or multidirectional (hypermobile) instability is rehab-first. https://pmc.ncbi.nlm.nih.gov/articles/PMC7895781

```js
{ id: 'shoulderInstability', name: 'Shoulder instability or after a dislocation', area: 'Shoulder', flags: [...R.shoulder,
    { q:'Numbness over the outside of the upper arm since the dislocation?', level:'urgent', why:'This can be an axillary nerve injury.' }],
  painLimit: 3, needsDiagnosis: true, tests: ['shoulderFlexion', 'shoulderAbduction'],
  preStart: 'If you are under 25, or play contact or overhead sport, and this was your first dislocation, ask a shoulder surgeon whether stabilisation surgery suits you before starting.',
  phases: [
    P('Protect and control', 2, 'Avoid the arm out to the side and turned back (the "throwing" position).',
      [['isoER','5×20 s'], ['isoAbd','5×20 s'], ['NEW isoIR','5×20 s'], ['NEW scapSetting','3×10'], ['pendulum','1–2 min']],
      [pain(3)]),
    P('Strength in safe positions', 4, 'Cuff and shoulder-blade strength with the arm by your side, then in front.',
      [['bandER','3×15'], ['NEW bandIR','3×15'], ['NEW serratusPunch','3×12'], ['cableRow','3×12'], ['NEW proneYT','3×10']],
      [pain(2), { type:'strength', test:'dyn_shoulderER', min: 80 }, { type:'selfCheck', id:'noApprehension', label:'No feeling of the shoulder slipping in daily life for 2 weeks' }]),
    P('End-range and sport', 6, 'Strength in overhead and throwing positions; plyometrics last.',
      [['NEW bandER90','3×12 at 90° abduction'], ['dbShoulderPress','3×10'], ['pushUp','3×12'], ['NEW plyoBallWall','3×20 s']],
      [pain(1), { type:'strength', test:'dyn_shoulderER', min: 90 }, { type:'clinician', label:'Clinician cleared end-range and contact' }]),
  ] }
```

---

### 9. Cervical radiculopathy (arm pain from the neck): `cervicalRadic` (NEW, referral-led)

**Evidence.**
- Conservative care first; time is the main factor.
- Refer for intractable symptoms over 6 weeks, motor weakness persisting beyond 6 weeks, or progressive deficit. Myelopathy → immediate referral. https://rightdecisions.scot.nhs.uk/ggc-msk-index/cervical-spine/nerve-rootradicular-pain-plus-radiculopathy · https://bjgp.org/content/68/666/44 · https://www.lni.wa.gov/patient-care/treating-patients/treatment-guidelines-and-resources/_docs/Cervical_Guideline0623.pdf
- The JOSPT 2017 radiating-pain group recommends exercise. Mechanical traction was not verified this session **[VERIFY]**.

```js
{ id: 'cervicalRadic', name: 'Arm pain from the neck (nerve root)', area: 'Neck', flags: [...R.neck, ...R.cord], painLimit: 3, tests: ['gripLSI'],
  referralFirst: true,
  stopIf: ['new or worsening arm weakness', 'clumsy hands or unsteady walking', 'pain spreading further down the arm for 3 days'],
  phases: [
    P('Calm the nerve', 2, 'Positions that ease the arm pain; gentle movement.',
      [['chinTuck','3×10'], ['NEW scapSetting','3×10'], ['NEW medianNerveSlider','5 gentle reps, 2× daily, no tingling'], ['walk','daily']],
      [{ type:'selfCheck', id:'armStable', label:'Arm pain stable or moving back towards the neck for 1 week' }, pain(3)]),
    P('Neck and shoulder strength', 4, 'As neck pain phase 2.',
      [['NEW deepNeckFlexHold','5×10 s'], ['bandPullApart','3×15'], ['cableRow','3×12'], ['NEW proneYT','3×10']],
      [pain(2), { type:'strength', test:'dyn_grip', min: 90 }, psfs(7)]),
    P('Full strength', 3, 'As neck pain phase 3.',
      [['dbRow','3×10'], ['press','3×8 light'], ['farmerCarry','3×40 s']],
      [pain(1), psfs(9)]),
  ],
  referral: 'Weakness that is not better by 6 weeks, or arm pain still severe after 6 weeks: see a spinal specialist.' }
```

---

### 10. Calf strain: `calfStrain` (NEW)

**Evidence.**
- Expert-derived 6-phase management; return to play on injury-specific criteria; soleus and gastrocnemius behave differently. https://link.springer.com/10.1186/s40798-021-00364-0
- Return to play in 2–12 weeks by severity. https://link.springer.com/article/10.1186/s40798-025-00960-4
- Central aponeurosis soleus injuries take longer. https://pubmed.ncbi.nlm.nih.gov/26674181/

```js
{ id: 'calfStrain', name: 'Calf strain', area: 'Shin', flags: R.ankle, painLimit: 3, tests: ['calfRaiseEndurance'],
  question: 'Was it a sudden sharp pain in the upper calf while sprinting or pushing off (gastrocnemius), or a gradual tightness lower down while running (soleus)?',
  phases: [
    P('Protect and load early', 1, 'Walk as able; gentle isometric holds.',
      [['isoCalf','5×30 s two legs, then seated'], ['seatedCalf','3×15 light (soleus)'], ['ankleAlphabet','2× daily'], ['walk','as able']],
      [pain(3)]),
    P('Strength', 2, 'Bent-knee and straight-knee calf strength, building to single leg.',
      [['calfRaise','3×15'], ['singleCalf','3×12'], ['seatedCalf','3×12 heavy'], ['legPress','3×10 calf press']],
      [pain(2), { type:'lsi', test:'calfRaiseEndurance', min: 80 }]),
    P('Spring and running', 3, 'Hopping, then graded running, then sprinting.',
      [['hopDrill','3×20 s two legs → one leg'], ['singleCalf','3×12 weighted'], ['runEasy','walk-run, build 10%/week'], ['runSprints','70→100% over 3 sessions']],
      [pain(1), { type:'lsi', test:'calfRaiseEndurance', min: 90 }, { type:'test', test:'calfRaiseEndurance', op:'>=', v: 25 }]),
  ] }
```
**[PHYSIO SIGN-OFF]** on the soleus/gastrocnemius split timing.

---

### 11. ITB syndrome (outer knee pain in runners): `itbs` (NEW)

**Evidence.**
- Systematic review (13 studies, n=201): hip abductor strengthening was the most common intervention and effective for pain and function over 2–8 weeks. Heterogeneous; gait retraining is promising but unproven. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11377285/
- Load management was not addressed **[VERIFY]**.

```js
{ id: 'itbs', name: 'Outer knee pain when running (ITB syndrome)', area: 'Knee', flags: R.knee, painLimit: 3, tests: ['slBridge'],
  phases: [
    P('Reduce aggravating running', 2, 'Cut running volume (especially downhill and camber) to pain-free; cross-train.',
      [['sideLyingAbd','3×15'], ['clamshell','3×15'], ['isoHipAbd','5×30 s'], ['NEW bike','20–30 min pain-free']],
      [pain(2), psfs(5)]),
    P('Hip strength', 3, 'Progressive hip abductor and single-leg strength.',
      [['bandedWalk','3×10 steps each way'], ['singleLegBridge','3×10'], ['stepDown','3×8'], ['NEW sidePlankAbd','3×8 each'], ['bulgarian','3×8']],
      [pain(2), { type:'lsi', test:'slBridge', min: 90 }]),
    P('Graded return to running', 4, 'Flat walk-run, add 10% a week; consider a 5–10% cadence increase.',
      [['runEasy','walk-run, flat'], ['singleLegRdl','3×8'], ['hopDrill','3×20 s']],
      [pain(1), { type:'selfCheck', id:'run30', label:'30 min easy run with no outer-knee pain, twice' }, psfs(9)]),
  ] }
```

---

### 12. MCL sprain: `mcl` (NEW)

**Evidence.**
- Grade I–II: non-operative with early protected ROM and progressive strength. Return to sport roughly 1–4 weeks (I) and 3–8 weeks (II). Criteria matter more than time. https://pmc.ncbi.nlm.nih.gov/articles/PMC5159640 · https://pubmed.ncbi.nlm.nih.gov/27543407/ · https://ncbi.nlm.nih.gov/books/NBK431095
- Grade III or a combined injury needs specialist review.

```js
{ id: 'mcl', name: 'Inner knee ligament sprain (MCL)', area: 'Knee', flags: R.knee, painLimit: 3, needsDiagnosis: true, tests: ['kneeFlexion', 'kneeExtension', 'hop'],
  phases: [
    P('Protect and move', 1, 'Avoid twisting and side-to-side loading; brace if given.',
      [['quadSet','5×10'], ['heelSlide','3×15'], ['straightLegRaise','3×10'], ['NEW bike','10–20 min']],
      [pain(3), { type:'test', test:'kneeExtension', op:'<=', v: 3 }, { type:'test', test:'kneeFlexion', op:'>=', v: 120 }]),
    P('Strength', 2, 'Quad, hamstring and hip strength in straight lines.',
      [['legPress','3×10'], ['gobletSquat','3×10'], ['stepUp','3×10'], ['seatedLegCurl','3×12'], ['singleLegBalance','3×30 s']],
      [pain(2), { type:'strength', test:'dyn_kneeExt', min: 80 }, { type:'test', test:'kneeFlexion', op:'>=', v: 130 }]),
    P('Agility and return to sport', 2, 'Side steps, cutting, then sport.',
      [['NEW lateralLunge','3×8'], ['bandedWalk','3×10'], ['hopDrill','3×20 s'], ['NEW cuttingDrill','3×6 each way']],
      [pain(1), { type:'lsi', test:'hop', min: 90 }, { type:'strength', test:'dyn_kneeExt', min: 90 }, psfs(9)]),
  ] }
```

---

### 13. Degenerative meniscus: `meniscus` (upgrade)

**Evidence.** ESCAPE (n=321): 16 sessions of exercise over 8 weeks (coordination and closed-chain strength) was non-inferior to arthroscopic partial meniscectomy at 2 years and still non-inferior at 5 years. 29% crossed over to surgery. https://pubmed.ncbi.nlm.nih.gov/30285177/ · https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2794027

**Change.**
- Phase total ≥8 weeks (currently 10: OK).
- Add `{ type:'selfCheck', id:'noLocking', label:'No locking episodes in 4 weeks' }` to every phase. A **true locked knee stays an urgent flag**.
- `sessionsPerWeek` ≥2 (ESCAPE ran 2/week).
- Add `R.knee` Ottawa expansion (main audit).
- Evidence string: add ESCAPE.

---

### 14. Shin splints and stress-fracture logic: `shinSplints` (upgrade)

**Evidence.**
- High-risk bone stress sites (femoral neck, anterior tibia, navicular, 5th metatarsal) have longer return and more complications. MTSS can be hard to tell from a tibial stress fracture. https://pmc.ncbi.nlm.nih.gov/articles/PMC7049623/table/T3
- Low energy availability raises bone stress injury risk.

**Change.**
- `flags: [...R.shin, ...R.stressFracture]`.
- Add phase-1 `selfCheck` "hop 10 times on the sore leg without sharp pain on one spot of bone". If no, assess (hop test as a screen: **[VERIFY source] [PHYSIO SIGN-OFF]**).
- Phase 3: graded run (walk-run, +10%/week), cadence +5–10%.
- Add an energy-availability question set for all running programmes (missed periods, under-eating). If yes, show "see a sports doctor or dietitian" (assess level).

---

### 15. Gluteal tendinopathy: `glutealTendon` (upgrade)

**Evidence.** LEAP (BMJ 2018): education plus exercise beat steroid injection and wait-and-see on global improvement at 8 and 52 weeks. 52-week pain was similar to injection. https://pubmed.ncbi.nlm.nih.gov/29720374/

**Change.**
- Add an **education card** (LEAP core content): avoid lying on the sore side (pillow between the knees), crossing legs, and hanging on one hip in standing. Avoid stretching the outside of the hip.
- Isometrics at 50 s per hold were used in LEAP-style programmes **[VERIFY dose]**.
- Phase-2 criterion: single-leg stance 30 s pain ≤2 (`count` on `slBalance30`, eyes open).
- Remove clamshells and side-lying stretches if added later (they compress the tendon).
- Programme ≥8 weeks (currently 10: OK).

---

### 16. FAI syndrome / hip-related pain: `fai` (NEW)

**Evidence.**
- Zurich 2018: exercise-based treatment for at least 3 months, with education and shared decisions. https://pubmed.ncbi.nlm.nih.gov/31732651/
- UK FASHIoN: arthroscopy gave a clinically meaningful iHOT-33 advantage over personalised hip therapy at 12 months (58.8 vs 49.7). Both groups improved, and arthroscopy was not cost-effective within 12 months. Rehab is a reasonable first option, and a surgical opinion is legitimate if rehab fails. https://pubmed.ncbi.nlm.nih.gov/35229713/ · https://doaj.org/article/d3436856ae9f4103a659fe9eb63e3463

This replaces programme D in Part 2 of the main audit.

```js
{ id: 'fai', name: 'Groin or front-of-hip pain in active adults (FAI / hip-related pain)', area: 'Hip', flags: [...R.hip, ...R.stressFracture], painLimit: 3, needsDiagnosis: true, tests: ['slBridge', 'slBalance30'],
  phases: [
    P('Settle and educate', 3, 'Avoid deep hip bending with knee across the body (deep squats, low car seats) for now.',
      [['isoHipAbd','5×30 s'], ['gluteBridge','3×12'], ['NEW hipFlexorIso','5×20 s'], ['NEW bike','high seat, 20 min']],
      [pain(3), psfs(5)]),
    P('Strength and control', 5, 'Hip abductor, extensor and trunk strength; squat depth to pain-free.',
      [['sitToStand','3×10'], ['stepUp','3×10'], ['singleLegBridge','3×10'], ['NEW sidePlankAbd','3×8'], ['NEW copenhagenShort','3×6 each']],
      [pain(3), { type:'lsi', test:'slBridge', min: 90 }]),
    P('Function and sport', 5, 'Single-leg strength, change of direction, running.',
      [['bulgarian','3×8'], ['singleLegRdl','3×8'], ['NEW lateralLunge','3×8'], ['runEasy','graded']],
      [pain(2), psfs(8)]),
  ],
  referral: 'No meaningful improvement after 3 months of consistent exercise: ask a hip specialist about other options.' }
```

---

### 17. Proximal hamstring tendinopathy (pain at the sitting bone): `proxHamstring` (NEW)

**Evidence.** No RCTs. Principles are borrowed from Achilles and patellar tendinopathy: avoid early compression (deep hip flexion, long sitting on hard seats) and progress isometric → heavy slow → energy storage. https://www.pubmed.gov/27084841/ (narrative review) **[VERIFY isometric dosing]**

```js
{ id: 'proxHamstring', name: 'Pain at the sitting bone (high hamstring tendinopathy)', area: 'Thigh', flags: [...R.thigh, ...R.spine], painLimit: 4, tests: ['slBridge'],
  about: 'Deep buttock pain at the sitting bone, worse with sitting, hills and sprinting. Tendons need gradual load; deep stretching and long sitting on hard chairs irritate it early on.',
  phases: [
    P('Isometric, low compression', 2, 'Hip fairly straight; cushion for sitting.',
      [['hamIso','5×45 s, knee bent 30°, hip straight'], ['gluteBridge','3×12'], ['walk','flat']],
      [pain(4), psfs(5)]),
    P('Heavy slow strength', 6, 'Add hip bend gradually.',
      [['NEW bridgeLongLever','3×10 slow'], ['seatedLegCurl','3×10 slow, heavy'], ['hipHingeDowel','3×10'], ['rdl','3×8 partial range → full']],
      [pain(4), { type:'lsi', test:'slBridge', min: 90 }]),
    P('Speed and sport', 4, 'Running, hills, sprinting.',
      [['singleLegRdl','3×8'], ['nordic','3×5'], ['runEasy','graded, then hills'], ['runSprints','70→100%']],
      [pain(3), psfs(9)]),
  ] }
```

---

### 18. Hip flexor strain: `hipFlexor` (NEW)

**Evidence.** Doha classification: iliopsoas-related groin pain is a recognised entity. https://pubmed.ncbi.nlm.nih.gov/26031643/ Rehab trials were not found **[VERIFY]**. Dosing is expert-derived. **[PHYSIO SIGN-OFF]**

```js
{ id: 'hipFlexor', name: 'Hip flexor strain (front of hip)', area: 'Hip', flags: [...R.hip, ...R.stressFracture], painLimit: 3, tests: [],
  phases: [
    P('Isometric', 1, 'Pain-free holds.', [['NEW hipFlexorIso','5×20 s seated knee lift against hand'], ['gluteBridge','3×12'], ['walk','as able']], [pain(3)]),
    P('Strength', 2, 'Progressive hip flexor strength.', [['NEW standingKneeDriveBand','3×12'], ['NEW hangingKneeRaise','3×10'], ['stepUp','3×10'], ['NEW copenhagenShort','3×6']], [pain(2), psfs(7)]),
    P('Kicking and sprinting', 2, 'Speed and end range.', [['NEW aSkip','3×20 m'], ['runSprints','70→100%'], ['NEW kickProgression','30→100% effort']], [pain(1), psfs(9)]),
  ] }
```

---

### 19. De Quervain's (thumb-side wrist pain): `deQuervain` (NEW, referral-led)

**Evidence.**
- Network meta-analysis (30 studies): corticosteroid injection plus thumb spica for 3–4 weeks is first-line. https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2811119
- Exercise is not established as first-line (no review found). https://pubmed.ncbi.nlm.nih.gov/28860097/

**The app's role.** Load advice (common with new parents lifting babies and with phone use) plus a splint and doctor referral. Strengthening only after symptoms settle.

```js
{ id: 'deQuervain', name: 'Thumb-side wrist pain (De Quervain\'s)', area: 'Wrist & hand', flags: R.wrist, painLimit: 2, referralFirst: true, tests: ['gripLSI'],
  phases: [
    P('Rest the tendon', 3, 'Thumb splint; lift with palms up and thumbs relaxed; less thumb texting.',
      [['NEW wristAROM','2×10 pain-free'], ['NEW tendonGlides','2×5']],
      [pain(2), { type:'selfCheck', id:'dailyOk', label:'Daily tasks with no more than mild pain for 1 week' }]),
    P('Gradual reload', 4, 'Light thumb and wrist strength.',
      [['NEW thumbExtBand','3×15 light'], ['NEW wristRadialDev','3×15 light'], ['gripSqueeze','3×10']],
      [pain(2), { type:'strength', test:'dyn_grip', min: 90 }, psfs(8)]),
  ],
  referral: 'Not settling within 3–4 weeks of splinting and load changes: see a doctor; an injection with a splint is the usual next step.' }
```

---

### 20. Golfer's elbow: `golfersElbow` (upgrade)

**Evidence.** No medial-specific CPG was found. Apply the lateral-elbow principles of progressive resisted exercise (JOSPT 2022, lateral). https://www.orthopt.org/uploads/content_files/files/jospt.2022.0302.pdf **[VERIFY medial-specific evidence]**

**Change.**
- Add grip LSI criteria (phase 2 ≥70%, phase 3 ≥90%).
- Add pronator strength (`NEW pronationBand 3×15`).
- Add `R.elbow` ulnar-nerve item at 'assess' (already present).
- Phase 2 minimum 4 → 6 weeks.

---

### 21. Biceps tendinopathy (front of shoulder): `bicepsTendon` (NEW)

**Evidence.** The evidence is thin. A Delphi of 29 experts agreed on multimodal care (exercise, manual therapy, education). Dosing is rarely reported. https://pubmed.ncbi.nlm.nih.gov/35693861/ · https://pmc.ncbi.nlm.nih.gov/articles/PMC10825607/

```js
{ id: 'bicepsTendon', name: 'Front-of-shoulder pain (biceps tendon)', area: 'Shoulder', flags: R.shoulder, painLimit: 4, needsDiagnosis: true, tests: ['shoulderFlexion'],
  phases: [
    P('Isometric', 2, 'Reduce heavy curls, dips and wide-grip bench for now.', [['NEW isoElbowFlex','5×45 s at 90°'], ['isoER','5×30 s'], ['NEW scapSetting','3×10']], [pain(4), psfs(5)]),
    P('Strength', 4, 'Slow elbow-flexion and shoulder strength.', [['hammerCurl','3×12 slow'], ['curl','3×12 slow, light'], ['bandER','3×15'], ['cableRow','3×12'], ['NEW serratusPunch','3×12']], [pain(3), psfs(7)]),
    P('Full load', 4, 'Pressing, pulling, dips last.', [['chinUp','as able'], ['benchPress','3×8 build'], ['dbShoulderPress','3×10']], [pain(2), psfs(9)]),
  ] }
```

---

### 22. Whiplash-associated disorder: `whiplash` (NEW)

**Evidence.**
- Australian (SIRA) guidelines: advice, neck-specific exercise and simple analgesia, staying active. Reassess at about day 7. Medium/high-risk people go to specialist or psychology input. The 4th edition adds risk stratification. https://www.sira.nsw.gov.au/resources-library/motor-accident-resources/publications/for-professionals/whiplash-resources/SIRA08104-Whiplash-Guidelines-1117-396479.pdf · https://australian.physio/inmotion/new-clinical-recommendations-whiplash
- Road-traffic injuries are common in the UAE and Pakistan **[VERIFY a source if this goes into copy]**.

**Entry.** Canadian C-spine style screen first (main audit, neck trauma item). Imaging decisions belong to a clinician.

```js
{ id: 'whiplash', name: 'Neck pain after a car accident (whiplash)', area: 'Neck', flags: [...R.neck, ...R.cord,
    { unchecked:true, q:'Since the accident: age 65+, numbness or tingling in arms or legs, or unable to turn your head 45° each way?', level:'urgent', why:'Neck imaging may be needed first (Canadian C-spine rule).' }],
  painLimit: 3, tests: ['deepNeckFlexHold'],
  about: 'Most people recover in the first weeks to months. Staying active and gentle neck exercise help; a soft collar does not. Feeling stressed or very sore early is common and worth telling a clinician.',
  riskScreen: 'At day 7, if pain is 6/10 or more, or you feel very distressed: see a physio or doctor (higher risk of slow recovery).',
  phases: [
    P('Keep moving', 1, 'Normal activity; gentle movement within comfort.', [['NEW neckRotAROM','2×10 each way'], ['chinTuck','3×10'], ['walk','daily']], [pain(4)]),
    P('Neck control and strength', 4, 'As neck pain phase 2.', [['NEW deepNeckFlexHold','5×10 s'], ['neckIso','5×10 s'], ['bandPullApart','3×15'], ['cableRow','3×12']], [pain(3), psfs(6)]),
    P('Full activity', 4, 'As neck pain phase 3.', [['dbRow','3×10'], ['shrug','3×12'], ['farmerCarry','3×40 s']], [pain(2), psfs(8)]),
  ],
  referral: 'Not clearly improving by 12 weeks: see a clinician (the chronic whiplash pathway is different).' }
```
The day-7 pain/distress threshold is a simplification of the SIRA risk stratification **[VERIFY tool and cut-offs] [PHYSIO SIGN-OFF]**.

---

### 23. Frozen shoulder: `frozenShoulder` (upgrade)

**Evidence.** UK FROST (Lancet 2020): early structured physiotherapy (with steroid injection), MUA and capsular release gave similar patient-reported outcomes at 12 months. Release carried more risk and cost. https://evidence.nihr.ac.uk/alert/three-treatments-frozen-shoulder-effective-but-different-costs-benefits · https://eprints.whiterose.ac.uk/161540/8/PIIS0140673620319656.pdf

**Change.**
- Evidence string: add UK FROST.
- Add a diabetes/thyroid question that shows "tell your doctor; checking blood sugar is worthwhile". Higher diabetes prevalence in the Gulf makes this more relevant **[VERIFY prevalence source if used in copy]**.
- Gate phase 2→3 on the **sensor** ER angle (NEW test `shoulderER`, phone on forearm, elbow at side), because external rotation is the earliest and most restricted movement in frozen shoulder **[VERIFY phone ER validity]**.
- Keep the 1–3 year expectation text.

---

### 24. Plantar heel pain: `plantarHeel` (upgrade)

**Evidence.**
- Rathleff high-load heel raises with a towel: Foot Function Index 29 points better than stretching at 3 months. https://bjsm.bmj.com/content/early/2015/01/23/bjsports-2014-094562.full.pdf
- Self-dosed and pre-set HSR were similar. https://vbn.aau.dk/ws/files/308027530/Riel_et_al._2019_Self_dosed_and_pre_determined_progressive_heavy_slow_resistance_training_have_similar_effects_in_people_with_plantar_fasciopathy.pdf
- JOSPT 2023 CPG. https://pubmed.ncbi.nlm.nih.gov/38037331/

**Change.**
- Phase 2 dose: Rathleff protocol, every other day: 12RM × 3 sets in weeks 1–2, then 10RM × 4 sets, then 8RM × 5 sets, using a backpack for load. Tempo 3 s up, 2 s hold, 3 s down. **[VERIFY exact progression against paper]**
- Add `R.stressFracture` (calcaneal stress fracture is in the heel-pain differential).
- Add footwear and insole advice.

---

### 25. Lumbar spinal stenosis: `stenosis` (NEW)

**Evidence.**
- Delitto 2015 RCT (n=169, age ≥50, surgical candidates): PT (flexion exercise plus conditioning, 2×/week for 6 weeks) gave outcomes similar to surgery at 2 years. 57% of the PT group crossed over to surgery. https://pubmed.ncbi.nlm.nih.gov/25844995/
- Cycling and other flexion-based guidance were not confirmed this session **[VERIFY NASS guideline]**.

```js
{ id: 'stenosis', name: 'Leg pain or heaviness when walking that eases when you sit or bend forward (spinal stenosis)', area: 'Lower back', flags: [...R.spine,
    { q:'Calf pain on walking that eases when you stand still (without sitting or bending), or cold, pale feet?', level:'assess', why:'This can be a circulation problem rather than the back.' }],
  painLimit: 4, needsDiagnosis: true, tests: ['walk6', 'chairStand30'],
  phases: [
    P('Flexion and walking', 2, 'Forward-leaning positions ease symptoms; walk in short bouts, sit to recover.',
      [['NEW kneeToChest','3×30 s'], ['NEW seatedFlexion','2×10'], ['NEW bike','10–20 min, slightly forward lean'], ['walk','interval: walk to first symptoms, sit, repeat']],
      [pain(4)]),
    P('Strength and conditioning', 4, 'Hip and leg strength; build walking time.',
      [['sitToStand','3×10'], ['gluteBridge','3×12'], ['stepUp','3×10'], ['NEW posteriorPelvicTilt','3×10'], ['walk','+10% time per week']],
      [pain(3), { type:'trend', test:'walk6', increasePct: 20, label:'Walking time to symptoms up 20%+' }]),
    P('Keep it going', 4, 'Long-term activity habit.',
      [['legPress','3×10'], ['farmerCarry','3×30 s'], ['NEW bike','30 min']],
      [psfs(7)]),
  ] }
```

---

### 26. Bone-safe exercise (osteoporosis): `boneHealth` (NEW)

**Evidence.** "Strong, Steady and Straight" UK consensus (BJSM 2022, ROS-endorsed):
- Muscle strengthening 2–3 days a week.
- Moderate impact on most days, but limited to about brisk-walking intensity after a vertebral fracture or multiple low-trauma fractures.
- Balance training if at risk of falls.
- Spinal extensor exercise.
- Avoid high degrees of spinal flexion, especially loaded or repeated.

https://pubmed.ncbi.nlm.nih.gov/35577538/ · https://www.eurekalert.org/news-releases/952512

```js
{ id: 'boneHealth', name: 'Exercise for bone health (osteoporosis or low bone density)', area: 'General', flags: [...R.spine], painLimit: 3, tests: ['chairStand30', 'tug', 'slBalance30'],
  question: 'Have you had a spine (vertebral) fracture, or 2 or more fractures from minor falls?', // yes → impactCap = 'brisk walk'
  noExercises: ['situp','crunch','toeTouch','loaded spinal flexion'], // exclusion list for this plan
  phases: [
    P('Strength and balance base', 4, 'Strength 2–3 days a week; balance most days.',
      [['sitToStand','3×10'], ['NEW wallPushUp','3×10'], ['NEW proneThoracicExt','3×10'], ['singleLegBalance','3×30 s near support'], ['walk','30 min, brisk']],
      [pain(3), { type:'count', test:'slBalance30', min: 10, label:'10 s single-leg stance, eyes open' }]),
    P('Progressive strength and impact', 8, 'Heavier strength; impact if no vertebral fracture.',
      [['gobletSquat','3×8 heavy'], ['dbRow','3×10'], ['NEW heelDropImpact','5×10 (skip if vertebral fracture)'], ['stepUp','3×10'], ['farmerCarry','3×30 s']],
      [pain(3), psfs(7)]),
    P('For life', 4, 'Keep 2–3 strength days, daily activity, balance.', [['legPress','3×8'], ['rdl','3×8 neutral spine'], ['NEW backExtSupported','3×10']], [psfs(8)]),
  ] }
```
**[PHYSIO SIGN-OFF]**, especially the impact cap logic and the exercise exclusions.

---

### 27. Posterior tibial tendon dysfunction (inner ankle pain, flattening foot): `pttd` (NEW)

**Evidence.** Kulig 2009 RCT (n=36, stage I–II): orthoses plus stretching helped, and adding concentric or eccentric progressive resistance further reduced pain and improved function over 12 weeks. https://pubmed.ncbi.nlm.nih.gov/19022863/ · Orthoses review: https://pubmed.ncbi.nlm.nih.gov/33040609/

```js
{ id: 'pttd', name: 'Pain on the inner ankle with a flattening foot (tibialis posterior)', area: 'Ankle & foot', flags: [...R.ankle,
    { q:'Can you no longer rise onto tiptoe on that foot at all, or has the foot visibly flattened quickly?', level:'assess', why:'A more advanced stage needs a specialist assessment.' }],
  painLimit: 4, needsDiagnosis: true, tests: ['calfRaiseEndurance'],
  phases: [
    P('Support and settle', 2, 'Supportive shoe or arch insole; reduce long standing/walking.',
      [['calfStretch','3×30 s'], ['NEW isoInversion','5×30 s'], ['NEW shortFoot','3×10']],
      [pain(4)]),
    P('Progressive strength', 8, 'Tibialis posterior resistance (Kulig: 12 weeks total).',
      [['NEW bandInversion','3×15, progress band'], ['NEW eccInversion','3×15 slow lowering'], ['calfRaise','3×15 with ball between heels'], ['singleCalf','3×10']],
      [pain(3), { type:'lsi', test:'calfRaiseEndurance', min: 80 }]),
    P('Function', 4, 'Walking distance and single-leg work.', [['singleLegBalance','3×30 s'], ['stepUp','3×10'], ['walk','build distance']], [pain(2), psfs(8)]),
  ] }
```

---

### 28. Big toe pain (bunion / stiff big toe): `hallux` (NEW)

**Evidence.**
- Hallux valgus: exercise alone reduced the angle vs placebo, and exercise plus taping or orthoses did best (network meta-analysis, low-quality trials). https://pubmed.ncbi.nlm.nih.gov/40973592/ · https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8038851/
- Hallux rigidus: very little evidence; non-operative care first. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5318145/

**Framing.** Comfort and function, not "correcting the bunion". No angle-correction claims.

```js
{ id: 'hallux', name: 'Big toe joint pain (bunion or stiff big toe)', area: 'Ankle & foot', flags: [...R.ankle,
    { q:'A sudden hot, red, very painful big toe joint?', level:'urgent', why:'This can be gout or infection.' }],
  painLimit: 3, tests: [],
  phases: [
    P('Footwear and settle', 2, 'Wide toe box; stiff-soled shoe for a stiff toe.', [['NEW toeSpread','3×10'], ['NEW halluxAbductionIso','5×10 s'], ['plantarStretch','3×30 s']], [pain(3)]),
    P('Foot strength', 6, 'Intrinsic foot and calf strength.', [['NEW shortFoot','3×10'], ['towelHeelRaise','3×10'], ['NEW toeYoga','3×10'], ['singleCalf','3×12']], [pain(2), psfs(7)]),
  ] }
```

---

### 29. Thumb base OA: `thumbOA` (NEW)

**Evidence.**
- EULAR 2018 hand OA: education and exercise. Thumb-base orthoses for symptom relief, long-term use advocated. Exercise evidence is heterogeneous and benefit fades when exercise stops. https://pubmed.ncbi.nlm.nih.gov/30154087/ · https://ard.bmj.com/content/78/1/16.full
- ACR 2019: hand orthosis for first-CMC OA strongly recommended. https://pmc.ncbi.nlm.nih.gov/articles/PMC11488261

```js
{ id: 'thumbOA', name: 'Thumb base arthritis', area: 'Wrist & hand', flags: R.wrist, painLimit: 4, needsDiagnosis: true, tests: ['gripLSI'],
  phases: [
    P('Protect and educate', 2, 'Thumb splint for painful tasks; joint-friendly gripping (larger handles, jar openers).', [['NEW thumbCircles','2×10'], ['NEW thumbOpposition','2×10']], [pain(4)]),
    P('Strength', 6, 'Thumb and hand strength, long term.', [['NEW thumbAbductionBand','3×12'], ['NEW firstDorsalInterosseousIso','5×10 s'], ['gripSqueeze','3×10']], [pain(3), psfs(7)]),
  ],
  maintenance: 'Keep exercising 2–3×/week: benefits fade when exercise stops.' }
```

---

### 30. After ankle fracture: `postAnkleFracture` (NEW, `surgeonLed`)

**Evidence.**
- Cochrane (53 studies, to 2023): early weight-bearing probably gives slightly better function, but the difference is not clinically meaningful. Not enough evidence on physical therapies. Removable-support adherence is essential. https://www.cochrane.org/evidence/CD005595_rehabilitation-ankle-fractures-adults · https://pubmed.ncbi.nlm.nih.gov/23152232/
- Early vs late weight-bearing meta-analysis: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11080868/

```js
{ id: 'postAnkleFracture', name: 'After a broken ankle', area: 'Ankle & foot', flags: [...R.postOp, ...R.ankle], painLimit: 3, postOp: true, surgeonLed: true, needsDate: true,
  tests: ['ankleDorsiflexion', 'calfRaiseEndurance', 'slBalance30'],
  phases: [
    P('Within your surgeon\'s weight-bearing limit', 0, 'Out-of-boot movement only if allowed; elevate; toes and knee moving.',
      [['ankleAlphabet','2× daily if boot off is allowed'], ['quadSet','3×10'], ['straightLegRaise','3×10']],
      [{ type:'clinician', label:'Clinician confirmed full weight-bearing is allowed' }]),
    P('Walking and range', 3, 'Walk without the boot; regain ankle bend.',
      [['calfStretch','3×30 s'], ['NEW kneeToWallMob','3×10'], ['calfRaise','3×15 two legs'], ['walk','build time']],
      [pain(3), { type:'lsi', test:'ankleDorsiflexion', min: 80 }]),
    P('Strength and balance', 4, '', [['singleCalf','3×12'], ['singleLegBalance','3×30 s'], ['stepUp','3×10'], ['stepDown','3×8']],
      [pain(2), { type:'lsi', test:'calfRaiseEndurance', min: 80 }, { type:'count', test:'slBalance30', min: 30 }]),
    P('Return to running and sport', 4, '', [['hopDrill','3×20 s'], ['runEasy','walk-run'], ['lunge','3×10']],
      [pain(1), { type:'lsi', test:'calfRaiseEndurance', min: 90 }, { type:'lsi', test:'hop', min: 90 }, { type:'clinician', label:'Fracture healing confirmed' }]),
  ] }
```

---

### 31. After knee or hip replacement: `postTKR`, `postTHR` (NEW, `surgeonLed`)

**Evidence.**
- NICE NG157/QS206: advice before discharge. Self-directed rehabilitation is about as effective as supervised. Supervised outpatient rehab for people who struggle with daily activities. Hip precautions as set by the surgical team. https://www.nice.org.uk/guidance/qs206/chapter/Statement-5-Postoperative-rehabilitation · https://www.nice.org.uk/guidance/NG157/chapter/recommendations

```js
{ id: 'postTKR', name: 'After a knee replacement', area: 'Knee', flags: R.postOp, painLimit: 4, postOp: true, surgeonLed: true, needsDate: true, tests: ['kneeFlexion', 'kneeExtension', 'tug', 'chairStand30'],
  phases: [
    P('First weeks: bend and straighten', 0, 'Your hospital\'s exercise sheet comes first.',
      [['quadSet','10 reps hourly while awake'], ['heelSlide','3×15'], ['straightLegRaise','3×10'], ['NEW kneeHangExtension','5 min, 3× daily'], ['walk','with aid, build distance']],
      [{ type:'test', test:'kneeFlexion', op:'>=', v: 90 }, { type:'test', test:'kneeExtension', op:'<=', v: 5 }, { type:'clinician', label:'Clinician cleared progression' }]),
    P('Strength and walking', 6, '', [['sitToStand','3×10'], ['stepUp','3×10 low step'], ['legExtension','3×12'], ['NEW bike','15–20 min'], ['singleLegBalance','3×20 s near support']],
      [pain(3), { type:'test', test:'kneeFlexion', op:'>=', v: 110 }, { type:'test', test:'chairStand30', op:'>=', v: 10 }]),
    P('Long-term strength', 6, '', [['legPress','3×10'], ['gobletSquat','3×10 to chair'], ['stepDown','3×8'], ['walk','30 min']],
      [pain(2), psfs(8)]),
  ] }
// postTHR: same shape, plus a `precautions` field the clinician fills (e.g. "no hip bend past 90°, no crossing legs" for posterior approach); exercises are filtered against it.
// Tests: tug, chairStand30, slBalance30; no hip ROM gates.
```
The 90°/110° knee flexion milestones are common protocol values **[VERIFY against NG157 evidence review] [PHYSIO SIGN-OFF]**.

---

### 32. After rotator cuff repair: `postCuffRepair` (NEW, `surgeonLed`)

**Evidence.**
- Early passive motion (within 3 weeks) improved flexion and abduction with no overall retear difference (2023 meta-analysis). A subgroup suggests early motion may raise retear risk in large (>5 cm) tears. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10694899/ · https://www.pubmed.gov/25127908/
- So **the surgeon sets the tear size and motion start**. The app never does.

```js
{ id: 'postCuffRepair', name: 'After rotator cuff repair', area: 'Shoulder', flags: [...R.postOp, ...R.shoulder], painLimit: 4, postOp: true, surgeonLed: true, needsDate: true, tests: ['shoulderFlexion', 'shoulderAbduction'],
  clinicianFields: ['tearSize', 'slingWeeks', 'passiveStartWeek', 'activeStartWeek', 'resistedStartWeek'],
  phases: [
    P('Protected (passive only)', 0, 'Sling as told; passive movement only if your surgeon allows.', [['pendulum','as prescribed'], ['NEW elbowWristHandAROM','3×10']], [{ type:'clinician', label:'Clinician started active movement' }]),
    P('Active movement', 0, '', [['tableSlide','2×10'], ['wallSlide','2×10'], ['NEW scapSetting','3×10'], ['isoER','5×10 s gentle']], [pain(3), { type:'clinician', label:'Clinician started resistance work' }]),
    P('Strength', 8, '', [['bandER','3×15'], ['NEW bandIR','3×15'], ['lateralRaise','3×12 light'], ['cableRow','3×12']], [pain(3), { type:'lsi', test:'shoulderFlexion', min: 85 }]),
    P('Full function', 8, '', [['dbShoulderPress','3×10'], ['facePull','3×15'], ['inclinePushUp','3×10']], [pain(2), { type:'strength', test:'dyn_shoulderER', min: 85 }, psfs(8)]),
  ] }
```
`minWeeks: 0` on the first two phases means the surgeon's dates drive them.

---

### 33. After meniscus repair: `postMeniscusRepair` (NEW, `surgeonLed`)

**Evidence.**
- There is no consensus on the optimal protocol. Accelerated protocols (early weight-bearing and ROM) showed no higher failure rate for stable repairs. Caution is needed for unstable or complex tears. https://pubmed.ncbi.nlm.nih.gov/29682310/ · https://www.mdpi.com/2077-0383/15/4/1616
- Flexion limits (e.g., 90°) and loaded-deep-squat timing come from the surgeon **[VERIFY]**.

```js
{ id: 'postMeniscusRepair', name: 'After meniscus repair', area: 'Knee', flags: [...R.postOp, ...R.knee], painLimit: 3, postOp: true, surgeonLed: true, needsDate: true, tests: ['kneeFlexion', 'kneeExtension', 'hop'],
  clinicianFields: ['weightBearing', 'flexionLimitDeg', 'deepSquatFromWeek', 'pivotFromWeek'],
  phases: [
    P('Protect the repair', 0, 'Brace and weight-bearing as told; bend no further than your surgeon\'s limit.', [['quadSet','5×10'], ['straightLegRaise','3×10'], ['heelSlide','3×15 to limit']], [{ type:'clinician', label:'Clinician lifted range/weight limits' }]),
    P('Strength', 6, 'No loaded squats past 90° until your surgeon allows.', [['legPress','3×10 to 70–90°'], ['stepUp','3×10'], ['singleLegBridge','3×10'], ['NEW bike','20 min']], [pain(2), { type:'strength', test:'dyn_kneeExt', min: 80 }]),
    P('Running and pivoting', 6, '', [['gobletSquat','3×10 full depth if allowed'], ['hopDrill','3×20 s'], ['runEasy','graded'], ['NEW cuttingDrill','from surgeon\'s week']], [pain(1), { type:'strength', test:'dyn_kneeExt', min: 90 }, { type:'lsi', test:'hop', min: 90 }, { type:'clinician', label:'Cleared for pivoting sport' }]),
  ] }
```
The exercise filter reads `flexionLimitDeg`, and doses show the limit.

---

### 34. Pelvic girdle pain, including pregnancy: `pelvicGirdle` (NEW, referral-first)

**Evidence.**
- European PGP guideline (Vleeming 2008): individualised exercise, information and reassurance. No medication in pregnancy (as stated in its abstract). https://pubmed.ncbi.nlm.nih.gov/18259783/
- Local NHS protocol: refer to pelvic health physiotherapy as soon as pain is mentioned. https://apps.worcsacute.nhs.uk/KeyDocumentPortal/Home/DownloadFile/2400
- Irish national guideline: https://rcpi.ie/Portals/0/Document%20Repository/Institute%20of%20Obstetricians%20and%20Gynaecologists/National%20Clinical%20Guidelines/IOG_National%20Clinical%20Guidelines_Management%20of%20Pelvic%20Girdle%20Pain%20in%20Pregnancy%20and%20Post-Partum_2012.pdf

**Rule.** In pregnancy, the app shows "see a pelvic health physiotherapist; your midwife or doctor can refer you", and the programme only runs if a clinician confirms (`requireApproval` on). Exercises are low-load and position-adapted (no lying flat on the back after about 16 weeks **[VERIFY]**).

```js
{ id: 'pelvicGirdle', name: 'Pelvic girdle or SI joint pain (including in pregnancy)', area: 'Pelvis', flags: R.pelvis, painLimit: 3, needsDiagnosis: true, referralFirst: true, tests: ['aslr'],
  phases: [
    P('Ease daily tasks', 2, 'Keep knees together turning in bed and getting out of the car; smaller steps; sit to dress; avoid standing on one leg.',
      [['NEW pelvicFloorActivation','3×10 holds of 5 s'], ['NEW sideLyingClam','3×10 small range'], ['NEW adductorSqueezeBall','5×10 s gentle'], ['walk','short, frequent']],
      [pain(3), { type:'trend', test:'aslr', decrease: 1, label:'Leg-lift difficulty 1 point easier' }]),
    P('Strength', 4, 'Hip and trunk strength in comfortable positions.',
      [['gluteBridge','3×10 (side-lying alternatives in later pregnancy)'], ['sitToStand','3×10'], ['NEW sideLyingAbd','3×12'], ['birdDog','3×6']],
      [pain(3), psfs(6)]),
    P('Return to full activity (after birth)', 6, 'Graded return; pelvic-floor check first.',
      [['NEW splitSquatSupported','3×8'], ['singleLegBridge','3×10'], ['walk','build'], ['runEasy','only after a pelvic health check, typically not before 12 weeks postpartum [VERIFY]']],
      [pain(2), psfs(8), { type:'clinician', label:'Pelvic health physio cleared running' }]),
  ] }
```
Cross-reference `docs/pregnancy-postpartum-evidence.md` before building **[VERIFY overlap]**.

---

### 35. Hypermobility (HSD / hEDS): `hypermobility` (NEW)

**Evidence.** Small RCTs show plausible benefit for pain and proprioception from exercise. Exercise is the cornerstone, but effectiveness is unclear and robust RCTs are missing. https://pmc.ncbi.nlm.nih.gov/articles/PMC7895781 · https://link.springer.com/article/10.1007%2Fs10067-020-05284-0

**Rules.**
- Slow progression: two-week steps, not one.
- Avoid end-range stretching.
- Prioritise control in mid-range.
- Fatigue counts as a load signal (add fatigue 0–10 to the check-in).

```js
{ id: 'hypermobility', name: 'Bendy joints with pain (hypermobility)', area: 'General', flags: [...GENERAL_FLAGS,
    { q:'Fainting or racing heart on standing, frequent dislocations, or very stretchy or fragile skin?', level:'assess', why:'Worth a doctor\'s assessment for a connective-tissue condition.' }],
  painLimit: 3, tests: ['slBalance30', 'chairStand30'],
  phases: [
    P('Control in mid-range', 3, 'Small, controlled movements; no end-range stretching.', [['NEW scapSetting','3×10'], ['deadBug','3×6'], ['gluteBridge','3×10'], ['singleLegBalance','3×20 s'], ['walk','daily']], [pain(3), { type:'selfCheck', id:'fatigueOk', label:'Fatigue not worse the next day for 1 week' }]),
    P('Strength', 6, 'Slow, steady strength; progress every 2 weeks.', [['sitToStand','3×10'], ['cableRow','3×10'], ['NEW wallPushUp','3×10'], ['sidePlank','3×15 s'], ['stepUp','3×8']], [pain(3), psfs(6)]),
    P('Build capacity', 8, 'Heavier strength and balance; sport-specific control.', [['gobletSquat','3×8'], ['dbRow','3×10'], ['singleLegRdl','3×6'], ['pilSwimming','3×10']], [pain(3), psfs(8)]),
  ] }
```

---

### 36. Fibromyalgia / widespread pain: `widespreadPain` (NEW)

**Evidence.**
- EULAR 2016: exercise is the only "strong for" therapy recommendation. Psychological therapies are "weak for" depending on need. Effect sizes are modest. https://pubmed.ncbi.nlm.nih.gov/27377815/
- NICE NG193 (chronic primary pain): offer a supervised group exercise programme. Consider ACT or CBT. Consider one course of acupuncture. https://www.nice.org.uk/guidance/ng193/chapter/Recommendation

**Progression.** Time-contingent graded activity (quota), not pain-contingent. https://link.springer.com/content/pdf/10.1186/s12891-022-05908-3.pdf

```js
{ id: 'widespreadPain', name: 'Widespread pain and fatigue (fibromyalgia)', area: 'General', flags: GENERAL_FLAGS, painLimit: null /* quota-based */, needsDiagnosis: true, tests: ['walk6', 'chairStand30'],
  progression: 'quota', // NEW mode: progress planned minutes +10% every 1–2 weeks if no flare lasting beyond the next day
  phases: [
    P('Find your baseline', 2, 'Find an amount you can do on a bad day, then do that every day.', [['walk','baseline minutes daily'], ['NEW gentleMobilityFlow','5–10 min'], ['NEW breathing','Sukoon, 5 min']], [{ type:'selfCheck', id:'baseline', label:'Baseline done on 10 of 14 days' }]),
    P('Build gradually', 8, '+10% time every 1–2 weeks; add light strength twice a week.', [['walk','baseline +10%/step'], ['sitToStand','2×8'], ['NEW wallPushUp','2×8'], ['NEW bike','or pool walking']], [{ type:'selfCheck', id:'quota', label:'Planned amount done on most days for 2 weeks' }, psfs(5)]),
    P('Keep it going', 8, 'Aerobic 150 min/week as able, strength 2×/week.', [['walk','30 min'], ['gobletSquat','2×10'], ['dbRow','2×10']], [psfs(7)]),
  ] }
```
Links to the persistent pain module and Sukoon. Shows the NICE NG193 options (group exercise, ACT/CBT, acupuncture) as "ask your doctor".

---

### Cross-cutting: persistent pain education module

**Evidence.** NICE NG193 (above). Graded activity reviews: https://pubmed.ncbi.nlm.nih.gov/26235368/

**Content.** Five short cards, shown once each over 2 weeks for any plan with `duration: 'persistent'`:
1. Hurt does not always mean harm.
2. Flare-ups are normal and temporary; here is a flare plan.
3. Pacing and quota-based progress.
4. Sleep, stress and pain (link Sukoon).
5. When to get help.

**Engine change.** `consult()` → if persistent, set `progression: 'quota'`. `painLight` amber/red then only triggers on next-morning flares, not on during-exercise pain.

## E4. Three most important safety rules for the full-body extension

1. **Surgeon and clinician limits always win.**
   - Every post-operative or post-fracture programme (`postTKR`, `postTHR`, `postCuffRepair`, `postMeniscusRepair`, `postAnkleFracture`, plus ACL/PCL) is `surgeonLed`.
   - Phases with `minWeeks: 0` only move when a clinician acts in clinician mode.
   - Weight-bearing, sling, brace, range and hip-precaution limits are entered and filter the exercises.
   - The `R.postOp` infection and clot questions are asked at every weekly check-in.
2. **Nerve and brain warning signs stop everything.**
   - Saddle numbness or bladder/bowel/sexual change → emergency (GIRFT).
   - Clumsy hands, unsteady walking or progressive limb weakness → urgent (myelopathy/radiculopathy).
   - Thunderclap, new-after-50, or headache with neurological signs → emergency/urgent (SNNOOP10).
   - All nerve-root programmes (`sciatica`, `cervicalRadic`, `carpalTunnel`) have `stopIf` rules for new numbness or weakness, and a 6-week "not improving → specialist" line.
3. **Rule out fractures and high-risk tissue before loading, and refer pregnancy first.**
   - After a fall or impact, apply region rules before any programme: scaphoid snuffbox, Ottawa ankle/midfoot/knee, Canadian C-spine.
   - Any pinpoint bone pain at the high-risk stress fracture sites (femoral neck, anterior tibia, navicular, 5th metatarsal) → urgent imaging, plus energy-availability screening for runners.
   - Pregnancy or postpartum pelvic pain → pelvic health physio first.
   - Osteoporosis → no loaded or repeated end-range spinal flexion, and impact capped after a vertebral fracture.

## E5. Sign-off list additions

All 36 entries in E1 are **[PHYSIO SIGN-OFF]**. Particular decisions:
- New red-flag sets (`R.headache`, `R.cord`, `R.thoracic`, `R.wrist`, `R.pelvis`, `R.stressFracture`, `R.postOp`) and their levels.
- The `surgeonLed` lock and the clinician fields per surgery.
- Quota-based progression for persistent pain and fibromyalgia.
- Every numeric threshold marked [VERIFY] (neck hold 30 s, wrist extension 70°, TKR flexion milestones, headache 30% reduction, whiplash day-7 rule, Rathleff progression).
- Pregnancy rules (in clinic with a pelvic health physio).
- Compliance: headache, pregnancy and post-op programmes raise device-classification and DHA advertising risk further. Route to `compliance-checker` (D-013).
