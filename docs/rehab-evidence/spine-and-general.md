# Rehab evidence review: Lower back, Upper back, Neck, General (+ inflammatory screening)

Reviewer: Claude (evidence review subagent), 2026-12-04. Read-only review of `js/rehab.js` and `js/rom.js`; no code changed.
Scope: conditions `lbp`, `sciatica`, `stenosis`, `thoracic`, `neck`, `neckHeadache`, `cervicalRadic`, `whiplash`, `boneHealth`, `hypermobility`, `widespreadPain`, plus the shared safety screens (`R.spine`, `R.neck`, `R.cord`, `R.headache`, `R.thoracic`, `GENERAL_FLAGS`, `INFLAM_SCREEN`) and the lower-back camera screen.

**Not a clinical sign-off.** Every finding below still needs a registered physiotherapist (and, for the inflammatory screen, a rheumatologist) before release, as the file header already requires (decision D-013 also still open).

Verification key: **[V]** = checked against the source in this review (abstract, PubMed record or publisher page). **[K]** = well-known guideline cited from prior knowledge with its DOI/URL; content not re-opened in this review, so confirm wording before quoting it in the app. **[U]** = could not verify.

---

## Summary table

| Condition (line) | Matches guideline | Conflicting test/exercise | Red flags complete | Verdict |
|---|---|---|---|---|
| lbp (309) | Yes | **Straight-knee toe-reach test** (rom.js:86-89, rehab.js:957) asked of people with osteoporosis/vertebral fracture and people with leg pain | Mostly | **FIX** |
| sciatica (318) | Yes | None in programme; exposed to the same lower-back screen | Yes | SAFE AS IS (screen fix covers it) |
| stenosis (331) | Yes | None | Yes (vascular claudication included) | SAFE AS IS |
| thoracic (344) | Partly (weak evidence base, stated honestly) | `thoracicExt` over a roller in someone with undiagnosed osteoporosis | Partly | **FIX** (flags) |
| neck (354) | Yes | None | Partly | **FIX** (flags) |
| neckHeadache (365) | Yes | None | Yes | SAFE AS IS |
| cervicalRadic (376) | Yes | None | Yes | SAFE AS IS |
| whiplash (387) | Yes | None (neck turns gated by Canadian C-spine item) | Yes | SAFE AS IS |
| boneHealth (800) | Yes | Heavy loading/hinging after vertebral fracture without supervision | Partly | **FIX** |
| hypermobility (812) | Partly | `pilSwimming` (end-range prone extension) | Partly | **FIX** |
| widespreadPain (823) | Yes | None | Mostly | SAFE AS IS |

Totals: **SAFE AS IS 6, FIX 5, REMOVE 0.**

---

## Shared safety screens

- `R.spine` (rehab.js:44-52): cauda equina wording (GIRFT 2023 pathway), progressive weakness, bilateral leg pain, osteoporosis/steroids + sudden pain, infection risk, inflammatory back pain pattern. This matches NICE NG59 and the JOSPT 2021 CPG screening domains (cancer, infection, fracture, cauda equina, inflammatory). Cancer/night pain, fever and weight loss come from `GENERAL_FLAGS` (rehab.js:28-34), which every programme asks. **Good.**
  - Gap: a **known** osteoporosis or past vertebral fracture without sudden pain is not asked anywhere before the lower-back camera screen (see Conflict 1).
- `R.neck` + `R.cord` (53-61): 5 Ds-type vertebrobasilar items, trauma (Canadian C-spine logic), myelopathy (clumsy hands, bilateral paraesthesia, gait). Gaps:
  - **Cervical artery dissection**: sudden, severe, unusual neck or head pain (often after a minor twist or manipulation) is a stand-alone warning even without dizziness. Recommend adding: "Sudden, severe neck or head pain unlike anything before?" → emergency. Source: IFOMPT International framework for examination of the cervical region (Rushton et al., 2020/2023 update) [K] https://www.ifompt.org/Resources/Cervical+Framework.html ; JOSPT 2017 neck CPG red-flag table [K] https://doi.org/10.2519/jospt.2017.0302
  - **Upper cervical instability**: rheumatoid arthritis, Down syndrome, recent neck surgery, or long-term steroids → assess before neck strengthening against resistance (`neckIsoBand`). Same sources [K].
- `R.thoracic` (123-127): cardiac/lung, constant night pain, fracture after fall + osteoporosis, cord signs. Gap: **first-ever thoracic pain under 20 or over 55** and **thoracic pain with known osteoporosis even without a fall** (vertebral fractures in the thoracic spine are often atraumatic). NICE CKS back pain red flags [K] https://cks.nice.org.uk/topics/back-pain-low-without-radiculopathy/
- `GENERAL_FLAGS`: "hot, red and swollen" (urgent) correctly catches septic arthritis and acute gout.
- `INFLAM_SCREEN` (rehab.js:99-104; 2 of 4 → see a doctor within 2 weeks): matches the EULAR early-arthritis referral signs and ASAS/Berlin inflammatory back pain features as the code comments say. See the inflammatory section below for the gaps (polymyalgia rheumatica is not covered).

---

## Conflicts found (most dangerous first)

### Conflict 1 — Lower-back camera screen asks for a straight-knee toe-reach forward bend (rom.js:86-89; rehab.js:309, 957)
`trunkFlexion` instruction: "Stand side-on, knees straight. Slowly bend forward as far as is comfortable, reaching towards your toes ... 3 times." It runs for anyone entering via the Lower back area (`SCREENS['Lower back']`, line 957) and for every `lbp` user (line 309).
- **Osteoporosis / previous vertebral fracture:** repeated end-range spinal flexion, especially loaded or fast, is the movement consensus guidance says to avoid. "Strong, Steady and Straight" (BJSM 2022) recommends avoiding postures with a high degree of spinal flexion during exercise or daily life [V] https://pubmed.ncbi.nlm.nih.gov/35577538/ (DOI 10.1136/bjsports-2021-104634). The app's own `boneHealth.noExercises` lists **"Toe touches"** (rehab.js:804), yet the screen asks for one. `R.spine` only stops someone with osteoporosis whose pain started **suddenly**, so a person with known osteoporosis and ordinary back ache passes the safety check and is asked to toe-touch 3 times.
- **Back pain with leg pain (sciatica):** straight-knee forward bending tensions the sciatic nerve (the same mechanism as a straight-leg raise or slump test) and is a provocation test, not a safe baseline measurement; the `sciatica` programme itself deliberately uses only gentle, seated sliders "no tingling" (line 323). The lower-back screen has no route away from this test for leg-pain users.
- **FIX:** (a) Before the lower-back screen, ask "Do you have osteoporosis or low bone density, or have you had a spine fracture?" and "Does the pain go below your knee?"; if yes, skip `trunkFlexion` (keep `trunkExtension` only if no fracture; note extension is also provocative in suspected spondylolysis, see Missing). (b) Change the `trunkFlexion` instruction to "knees soft, slide hands down your thighs, stop at the first pain, slowly" and drop "reaching towards your toes". (c) Remind in the result that the forward-bend number is "recorded, not a goal" (already the case in META line 974; keep it).

### Conflict 2 — boneHealth heavy loading after vertebral fracture is unsupervised (rehab.js:808-810)
With `plan.vertebralFracture`, `phaseExercises` removes only `heelDropImpact` (rehab.js:1540). Phase 2 still prescribes `gobletSquat 3×8 heavy` and `farmerCarry`; phase 3 `rdl` (hip hinge with a straight back) and `legPress`.
- Strong, Steady and Straight: people with vertebral fractures or multiple low-trauma fractures should usually keep impact to brisk-walking level and **prioritise the "straight" (posture, spinal extension) work first, progressing to bone-strengthening "if and when able"**, ideally with expert guidance [V] https://pubmed.ncbi.nlm.nih.gov/35577538/ ; BJSM blog summary [V] https://blogs.bmj.com/bjsm/2023/10/30/steady-and-straight-uk-consensus-statement-on-physical-activity-and-exercise-for-osteoporosis/ . Royal Osteoporosis Society exercise guidance (same content) [K] https://theros.org.uk/information-and-support/bone-health/exercise-for-bones/
- Resistance training itself is **not** contraindicated (the LIFTMOR trial used supervised heavy lifting safely in low bone mass; Watson et al., JBMR 2018, DOI 10.1002/jbmr.3284 [K]); the issue is the self-directed "heavy" label after a fracture.
- **FIX:** when `vertebralFracture` is true, (a) make phase 2 and 3 load progression physio-confirmed (like `selfStart: false` / clinician sign-off), (b) replace "heavy" with "moderate, technique first", (c) move `rdl` behind a clinician sign-off, (d) add a red flag "new sudden back pain, or losing height / increasing stoop" → urgent (possible new vertebral fracture).

### Conflict 3 — hypermobility uses an end-range prone extension (`pilSwimming`, rehab.js:820) and has thin flags (813)
- The programme's own education says "Avoid stretching to the end of your range" (line 816), but `pilSwimming` (library.js:290: "lift your arms, chest and legs ... flutter") pushes lumbar and shoulder extension to end range at speed. Engelbert et al. 2017 (hypermobility physiotherapy rationale) recommends graded, controlled strengthening, proprioception and avoiding end-range loading during flares [V for paper identity/summary] https://doi.org/10.1002/ajmg.c.31545 ; full text https://discovery.ucl.ac.uk/id/eprint/1556240/1/Engelbert_Evidence-Based_Rationale.pdf
- **FIX:** swap `pilSwimming` for a mid-range option (`birdDog`, `proneThoracicExt` to neutral only).
- **Flags:** only one 'assess' item (POTS-type symptoms, dislocations, fragile skin). Add **assess**: "Has a parent, brother or sister died suddenly young, or had an aortic aneurysm or dissection?" and "Tall with long arms/fingers, dislocated eye lens, or a heart valve problem?" (Marfan / vascular EDS need cardiology before heavy straining). Source: The Ehlers-Danlos Society 2017 classification [K] https://www.ehlers-danlos.com/2017-eds-international-classification/ ; NHS Marfan syndrome [K] https://www.nhs.uk/conditions/marfan-syndrome/ . Hypermobility does not include `R.spine`/`R.neck`; consider adding `R.cord` because craniocervical instability is a recognised hEDS concern (Ehlers-Danlos Society) [K].

### Conflict 4 — neck: resisted neck work without an instability/dissection screen (rehab.js:354-363)
`neckIsoBand` (phase 3) and `neckIso` are fine for mechanical neck pain (JOSPT 2017) but should not be given to someone with rheumatoid arthritis of the neck, Down syndrome, or a possible dissection. **FIX:** add the two neck flags listed under Shared safety screens. Low frequency, high severity.

### Conflict 5 — thoracic extension over a roller in someone with possible osteoporosis (rehab.js:348)
`thoracicExt` "over a chair back or roller" puts a fulcrum force on the thoracic spine. Low risk in most people, but the thoracic flags only catch osteoporosis **after a fall** (line 126). **FIX:** ask the osteoporosis/vertebral-fracture question for `thoracic` too and, if yes, replace with `proneThoracicExt` (body-weight extension, no fulcrum), which is the "straight" exercise in Strong, Steady and Straight.

No other test or exercise in these regions conflicts with post-op precautions; none of these programmes is post-surgical.

---

## Condition-by-condition

### Lower back pain — `lbp` (309) — **FIX** (Conflict 1)
1. **Match: yes.** NICE NG59 (2016, updated 2020): offer group exercise programmes (biomechanical, aerobic, mind-body or a combination) within a self-management approach; encourage staying active; do not offer rest, imaging routinely, or passive treatments alone [K] https://www.nice.org.uk/guidance/ng59 . JOSPT/APTA CPG revision 2021 (George et al.): exercise including trunk muscle activation for acute LBP; general exercise **should** be used for older adults with chronic LBP; movement control or trunk mobility exercise for chronic LBP; pain neuroscience education combined with exercise [V] https://pubmed.ncbi.nlm.nih.gov/34719942/ ; PMC https://pmc.ncbi.nlm.nih.gov/articles/PMC10508241 . Graded/quota progression for persistent pain matches the CPG's cognitive-functional and graded-activity recommendations. Phase 1-3 exercises (walking, bird dog, curl-up, bridges, hinge, carries, RDL, back extension) are mainstream. Pain limit 3/10 is conservative; NICE and the CPG do not set a number, so this is a working rule [U for any number].
2. **Avoid:** prolonged bed rest; repeated loaded end-range flexion in people with osteoporosis; straight-knee toe-reach in people with leg pain (Conflict 1).
3. **Red flags:** covered (cauda equina, fracture, infection, cancer via general flags, inflammatory pattern). Add the explicit "known osteoporosis / previous spine fracture" question to route to `boneHealth` and to skip the forward-bend test.
4. **Verdict: FIX** the camera test and add the osteoporosis/leg-pain routing.

### Sciatica — `sciatica` (318) — **SAFE AS IS**
1. **Match: yes.** NICE NG59 covers sciatica: staying active, exercise, consider spinal decompression referral for persistent severe radicular pain [K]. JOSPT 2021: exercise with trunk activation and movement control for chronic LBP with leg pain [V] (PubMed 34719942). Nerve sliders and repeated extension "only if it eases leg pain" (directional preference) are consistent with the CPG's classification approach [K]. The "leg pain moving back towards the back (centralising) or stable" phase check is a sound safety gate.
2. **Avoid:** positions that send pain further down the leg (peripheralisation); straight-leg tensioning stretches; heavy flexion loading while leg pain is high. None in the programme. The shared lower-back camera screen is the only exposure (Conflict 1).
3. **Red flags:** full cauda equina set, progressive weakness, foot drop, bilateral leg pain. Good. `referral` at 6 weeks and stopIf list match UK primary-care referral practice [K] https://cks.nice.org.uk/topics/sciatica-lumbar-radiculopathy/
4. **Verdict: SAFE AS IS** (fixing Conflict 1 removes the only exposure).

### Lumbar spinal stenosis — `stenosis` (331) — **SAFE AS IS**
1. **Match: yes.** Flexion-biased exercise, cycling leaning forward, interval walking and general conditioning. Delitto et al. 2015 (Ann Intern Med): surgery vs physical therapy had similar 2-year outcomes [K] https://doi.org/10.7326/M14-1420 (the 57% crossover figure is quoted in the app; confirm against the paper). NASS evidence-based guideline for degenerative lumbar stenosis supports a trial of exercise/physical therapy [K] https://www.spine.org/Research-Clinical-Care/Quality-Improvement/Clinical-Guidelines . No extension-loading exercises; good.
2. **Avoid:** prolonged standing or lumbar extension loading (e.g. back extensions, overhead pressing with arched back). None present.
3. **Red flags:** `R.spine` + vascular claudication item (good differential). `needsDiagnosis: true` is appropriate.
4. **Verdict: SAFE AS IS.**

### Upper back stiffness or pain — `thoracic` (344) — **FIX** (flags, Conflict 5)
1. **Match: partly.** There is no dedicated thoracic-pain CPG; the app honestly says evidence is limited. Movement breaks, mobility and scapular/upper-back strengthening are reasonable and low risk, mirroring the neck CPG's thoracic and scapular recommendations [K] https://doi.org/10.2519/jospt.2017.0302 .
2. **Avoid:** fulcrum extension over a roller when osteoporosis is possible (Conflict 5).
3. **Red flags:** add first-onset thoracic pain under 20 or over 55, and known osteoporosis without a fall. Thoracic pain is the region where non-musculoskeletal causes (cardiac, aortic, pulmonary, malignancy, shingles before the rash) are most often missed; NICE CKS lists thoracic pain itself as a red flag in back-pain assessment [K] https://cks.nice.org.uk/topics/back-pain-low-without-radiculopathy/
4. **Verdict: FIX** (two flag questions + roller swap).

### Neck pain — `neck` (354) — **FIX** (flags, Conflict 4)
1. **Match: yes.** JOSPT neck pain CPG 2017 (Blanpied et al.): for neck pain with mobility deficits and movement coordination impairments, combine manual therapy with exercise (cervical/scapulothoracic strengthening, endurance, stretching); advise staying active [K] https://doi.org/10.2519/jospt.2017.0302 . Deep neck flexor endurance, scapular strength and graded neck isometrics match. Route questions to radiculopathy, whiplash and headache are good.
2. **Avoid:** end-range forced rotation/extension, manipulation-like self techniques (none); resisted band work in instability risk groups (Conflict 4).
3. **Red flags:** vertebrobasilar items and myelopathy present. Add dissection and upper-cervical instability items.
4. **Verdict: FIX** (flags only).

### Neck-related headache — `neckHeadache` (365) — **SAFE AS IS**
1. **Match: yes.** JOSPT 2017 CPG recommends cervical/scapular strengthening and endurance exercise (plus manual therapy) for neck pain with headache [K]. Craniocervical flexion training (Jull et al. 2002 RCT, Spine) [K] https://doi.org/10.1097/00007632-200209010-00004 . Medication-overuse referral rule (15+ headache days, painkillers 10+ days) matches ICHD-3 medication-overuse thresholds [K] https://ichd-3.org/8-headache-attributed-to-a-substance-or-its-withdrawal/8-2-medication-overuse-headache-moh/
2. **Avoid:** nothing conflicting.
3. **Red flags:** full SNOOP-style headache set including giant cell arteritis. Good.
4. **Verdict: SAFE AS IS.**

### Cervical radiculopathy — `cervicalRadic` (376) — **SAFE AS IS**
1. **Match: yes.** JOSPT 2017: for neck pain with radiating pain, mobilising/stabilising exercise, nerve mobilisation, and intermittent traction [K]. Programme omits traction (not app-deliverable; fine). `referralFirst` is appropriate.
2. **Avoid:** sustained end-range extension/rotation towards the painful side (Spurling-like positions), heavy overhead loading while arm pain is high. Phase 3 `press 3×8 light` only after arm pain gates; acceptable.
3. **Red flags:** myelopathy and progressive weakness present.
4. **Verdict: SAFE AS IS.**

### Whiplash — `whiplash` (387) — **SAFE AS IS**
1. **Match: yes.** SIRA (NSW) Guidelines for the management of acute whiplash-associated disorders (2014): reassurance, stay active, avoid collars, active exercise, review at day 7 with risk screen, multidisciplinary care for high-risk [K] https://www.sira.nsw.gov.au/resources-library/motor-accident-resources/publications/for-professionals/whiplash-resources . Canadian C-spine rule question included (Stiell et al., JAMA 2001) [K] https://doi.org/10.1001/jama.286.15.1841
2. **Avoid:** soft collar, rest. None present.
3. **Red flags:** present.
4. **Verdict: SAFE AS IS.**

### Osteoporosis / bone health — `boneHealth` (800) — **FIX** (Conflict 2; also Conflict 1 applies to these users)
1. **Match: yes** for people without vertebral fracture: strength 2-3 days/week, impact most days, balance, spinal extension, avoid high spinal flexion [V] https://pubmed.ncbi.nlm.nih.gov/35577538/ . No sit-ups/crunches (verified by the existing test at tests/rehab-fullbody.test.mjs:424). Impact is removed after vertebral fracture via `phaseExercises` (rehab.js:1540).
2. **Avoid:** loaded flexion, twisting under load, toe touches, sit-ups, high-impact after vertebral fracture; self-directed heavy loading after vertebral fracture (Conflict 2). Also make sure the lower-back camera screen is never shown to these users (Conflict 1).
3. **Red flags:** uses `R.spine` (fracture item present). Add "new sudden back pain or height loss" urgent; consider a falls history item ("2+ falls in the last year or a fall with injury" → assess for a falls assessment; NICE CG161 [K] https://www.nice.org.uk/guidance/cg161).
4. **Verdict: FIX.**

### Hypermobility — `hypermobility` (812) — **FIX** (Conflict 3)
1. **Match: partly.** Graded strengthening, proprioception, mid-range control and slow progression match Engelbert 2017 [V for summary] https://doi.org/10.1002/ajmg.c.31545 . Evidence base is small; the app says so.
2. **Avoid:** end-range stretching and loading (`pilSwimming`), high-impact before control is built, heavy straining in suspected vascular EDS/Marfan.
3. **Red flags:** add cardiovascular/family history items; consider `R.cord`.
4. **Verdict: FIX.**

### Fibromyalgia — `widespreadPain` (823) — **SAFE AS IS**
1. **Match: yes.** EULAR revised recommendations 2016 (Macfarlane et al., Ann Rheum Dis 2017): exercise is the only "strong for" recommendation [K] https://doi.org/10.1136/annrheumdis-2016-209724 . NICE NG193 (2021) chronic primary pain: supervised group exercise, ACT/CBT, acupuncture; do not start opioids, NSAIDs, etc. [K] https://www.nice.org.uk/guidance/ng193 . Quota (time-based) progression with a 10% step and next-morning flare rule matches graded-activity practice.
2. **Avoid:** boom-and-bust overactivity; high-intensity starts.
3. **Red flags:** inflammatory items present, `needsDiagnosis`. Optional improvement: NICE NG193 asks clinicians to assess mood; the app could add a signpost (not a flag) for low mood or thoughts of self-harm with a crisis number.
4. **Verdict: SAFE AS IS.**

---

## Inflammatory conditions (screening only, not programmes)

| Condition | What should trigger a doctor | Is it in the app? | Recommendation |
|---|---|---|---|
| **Axial spondyloarthritis** | Back pain > 3 months, onset < 45, inflammatory features (morning stiffness > 30 min, better with exercise not rest, waking second half of night, alternating buttock pain, good NSAID response), plus psoriasis/IBD/uveitis/family history. NICE NG65 referral criteria [K] https://www.nice.org.uk/guidance/ng65 ; ASAS-EULAR 2022 update: exercise and physiotherapy are core once diagnosed [V] https://pubmed.ncbi.nlm.nih.gov/36261247/ | Yes: `R.spine` IBP item (assess) + `INFLAM_SCREEN` (2 of 4 → soon) | OK. Consider letting the R.spine IBP item plus one INFLAM item count together (currently separate). Add "inflamed eye (uveitis) now" as urgent (same-day eye review). |
| **Rheumatoid arthritis** | Persistent synovitis, 3+ swollen joints, MCP/MTP squeeze pain, morning stiffness ≥ 30 min. NICE NG100: refer urgently any persistent synovitis of unknown cause [K] https://www.nice.org.uk/guidance/ng100 | Yes: INFLAM_SCREEN | OK. Add RA to the neck instability flag (Conflict 4). |
| **Gout** | Sudden, very painful, red, hot, swollen joint (often big toe), especially at night. ACR 2020 gout guideline [K] https://doi.org/10.1002/acr.24180 | Covered indirectly by GENERAL_FLAGS "hot, red and swollen" (urgent) | OK as screening (also catches septic arthritis). |
| **Polymyalgia rheumatica (+ giant cell arteritis)** | Age 50+, new bilateral shoulder and/or hip-girdle aching with morning stiffness > 45 min, raised inflammatory markers; with headache, scalp/temple tenderness, jaw pain on chewing or visual change → same-day (GCA). 2015 EULAR/ACR PMR recommendations (Dejaco et al.) [V for scope] https://ard.bmj.com/content/74/10/1799.full ; BSR GCA guideline 2020 [K] https://doi.org/10.1093/rheumatology/kez672 | **Partly.** GCA is asked only in `R.headache` (neckHeadache). No PMR question anywhere; INFLAM_SCREEN's stiffness item alone does not reach the 2-answer threshold. | **Add** to GENERAL_FLAGS (or to Neck, Upper back, Shoulder, Hip, General): "Aged 50 or over with new aching and stiffness in both shoulders or both hips, worst in the morning?" → soon; and "...with headache, scalp tenderness, jaw pain when chewing or any change in vision?" → urgent/emergency (vision). |

---

## Missing common conditions (searchable by name)

1. **Slipped / herniated / bulging disc** — Not a separate condition, but people type it. Affects mostly 30-50-year-olds; most improve within 6-12 weeks. Do: stay active, the sciatica programme. Avoid: prolonged rest, heavy flexion loading while leg pain is high. Red flags: cauda equina, progressive weakness. **Action:** add "disc", "slipped disc", "herniated disc", "bulging disc" as search aliases to `sciatica`/`lbp`. Sources: NICE NG59 [K]; JOSPT 2021 [V].
2. **Spondylolysis / spondylolisthesis (young athletes)** — Lumbar stress fracture of the pars, common in adolescents in extension/rotation sports (cricket fast bowling, gymnastics, football). Do: relative rest from extension and impact for a period, then graded core and hip strengthening, return to sport over ~3-6 months under a clinician. Avoid: repeated extension, the app's own `trunkExtension` camera test, back extensions, fast bowling, until cleared. Red flags: under 20 with extension pain, progressive slip with leg symptoms. Should be `referralFirst` (imaging decision). Sources: BJSM narrative/consensus on lumbar stress injuries in cricket fast bowlers [U: exact consensus not retrieved]; Cleveland Clinic patient page [K] https://my.clevelandclinic.org/health/diseases/10302-spondylolisthesis . **Relevant to this app's cricket athlete-combine work.**
3. **Osteoporotic vertebral (compression) fracture** — Older adults, often atraumatic; sudden back pain, height loss, stoop. Do: early mobilisation, posture and spinal extension work, supervised strength, falls prevention. Avoid: flexion, twisting, lifting > light loads early, impact. Red flag: new neurology, uncontrolled pain. Could be a variant of `boneHealth` with `vertebralFracture` forced on and clinician-led progression. Sources: Strong, Steady and Straight [V] https://pubmed.ncbi.nlm.nih.gov/35577538/ ; Royal Osteoporosis Society [K].
4. **After lumbar spine surgery (discectomy, decompression, fusion)** — Do: walking from day 1, general exercise after 4-6 weeks per surgeon; JOSPT 2021 says PTs can use general exercise post-operatively [V] PubMed 34719942. Avoid: bending/lifting/twisting limits set by the surgeon (fusion often 6-12 weeks), early heavy loading. Red flags: wound infection, new neurology, cauda equina. Should be `postOp`, `surgeonLed: 'always'`.
5. **Axial spondyloarthritis (ankylosing spondylitis), diagnosed** — Mostly onset < 45. Do (after rheumatology diagnosis): daily mobility, spinal extension, posture, aerobic and strengthening exercise; physiotherapy/group exercise. Avoid: high-impact or contact if the spine is fused (fracture risk with minor falls); neck manipulation. Red flags: new neck pain after a minor fall in established AS (unstable fracture), uveitis. Sources: ASAS-EULAR 2022 [V] PubMed 36261247; NICE NG65 [K]; EULAR 2018 physical-activity recommendations for inflammatory arthritis (Rausch Osthoff) [K] https://doi.org/10.1136/annrheumdis-2018-213585
6. **Acute wry neck (torticollis)** — Sudden painful stiff neck on waking, adults/teens; settles in days. Do: gentle range within comfort, heat, keep moving (covered by `neck` phase 1). Red flags in children (fever, sore throat: retropharyngeal infection), after trauma. **Action:** alias to `neck`. Source: NHS stiff neck [K] https://www.nhs.uk/conditions/neck-pain/
7. **Cervical myelopathy (degenerative)** — Screen only; never a programme. Clumsy hands, gait change, bilateral paraesthesia → specialist. Already in `R.cord`. Should appear in search with a "see a specialist" card. Source: AO Spine / CSRS guideline (Fehlings et al., Global Spine J 2017) [K] https://doi.org/10.1177/2192568217701914
8. **Scoliosis (adult) and Scheuermann's kyphosis** — Adolescents/adults. Do: general strengthening; scoliosis-specific exercise has low-quality evidence (SOSORT 2016 [K] https://doi.org/10.1186/s13013-017-0145-8). Avoid: nothing specific in mild cases; flag rapid curve change, pain with neurology, night pain in a teen (tumour/infection). Needs diagnosis.
9. **Coccyx (tailbone) pain** — Often after a fall or childbirth; cushions, avoid prolonged sitting, pelvic floor physio. Red flags: after major trauma, with fever/weight loss. Source: NHS coccydynia [K] https://www.nhs.uk/conditions/tailbone-coccyx-pain/
10. **Rib / chest-wall pain (costochondritis)** — Should be a **screen**, not a programme: chest pain must exclude cardiac causes first. Do (once cleared): gentle mobility, avoid aggravating loading. Red flags: exertional chest pain, breathlessness, sweating. Source: Mayo Clinic costochondritis [K] https://www.mayoclinic.org/diseases-conditions/costochondritis/symptoms-causes/syc-20371175
11. **Polymyalgia rheumatica** — Screen only (see inflammatory section).

---

## Priority fix list
1. Gate or rewrite the `trunkFlexion` camera test (rom.js:86-89; rehab.js:309, 957): no straight-knee toe-reach for osteoporosis, vertebral fracture or leg pain.
2. Add "known osteoporosis / previous spine fracture" question to the lower-back and upper-back entry; route to `boneHealth`, skip fulcrum extension.
3. `boneHealth` + `vertebralFracture`: clinician-confirmed progression, no "heavy", new sudden pain/height loss → urgent.
4. Add PMR/GCA screening questions for people 50+.
5. Neck flags: dissection (emergency), upper-cervical instability (assess).
6. Hypermobility: swap `pilSwimming`; add Marfan/vascular EDS cardiac family-history flag.
7. Add search aliases (disc, slipped disc, wry neck) and consider spondylolysis, post-lumbar-surgery and axSpA entries.
