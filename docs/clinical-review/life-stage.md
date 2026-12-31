# Cycle & life stage: rules waiting for review

Written 23 Dec 2026 from the code by `tools/clinical-review-life-stage.mjs` (resolver `stage-resolver-1.0.0`, card `life-card-1.0.0`). **Nothing here has been reviewed by a clinician. No reviewer is named anywhere, in this sheet or in the code.** A source next to a rule is where the idea comes from. It is not approval. Passing software tests is not approval either.

How the two tiers work: a **cautious** rule only blocks, withholds or adds care, so it acts now. A **prescriptive** rule tells her what to do. It stays in previews until a named clinician signs that exact rule id and version, and the entry is added by a person to `REVIEWED` in `js/stage-rules.js`. The app never fills that list.

"[J]" means our judgement, with no trial behind the number.

What the app reads: only what she chose on the "Cycle & life stage" card with "Use for my plan", what Cycle passes on with her separate permission there (a yes or no per stage, never a date), the Skin routine's own question, and the older single tick "Pregnant or breastfeeding". It never works a life stage out from sex, age, weight, a missed period, symptoms, a scan, a hormone result, a device or DNA.

## The queue, by rule version

| Rule and version | Tier | Status |
|---|---|---|
| LS-URG-1@1 | safer | acting (safer by default) |
| LS-CARE-1@1 | safer | acting (safer by default) |
| LS-PREG-1@1 | safer | acting (safer by default) |
| LS-PP-1@2 | safer | acting (safer by default) |
| LS-PP-2@1 | safer | acting (safer by default) |
| LS-CUT-1@1 | safer | acting (safer by default) |
| LS-CUT-2@1 | safer | acting (safer by default) |
| LS-CUT-3@1 | safer | acting (safer by default) |
| LS-FAST-1@1 | safer | acting (safer by default) |
| LS-SUPP-1@1 | safer | acting (safer by default) |
| LS-PROD-1@1 | safer | acting (safer by default) |
| LS-TEST-1@1 | safer | acting (safer by default) |
| LS-CYC-1@1 | safer | acting (safer by default) |
| LS-UNCLEAR-1@1 | safer | acting (safer by default) |
| LS-MINOR-1@1 | safer | acting (safer by default) |
| LS-PRIV-1@1 | safer | acting (safer by default) |
| LS-PRE-WEEK@1 | prescriptive | not-reviewed (preview only) |
| LS-POST-GRADE@1 | prescriptive | not-reviewed (preview only) |
| LS-LACT-1@1 | prescriptive | not-reviewed (preview only) |
| LS-MENS-1@1 | prescriptive | not-reviewed (preview only) |
| LS-MID-1@1 | prescriptive | not-reviewed (preview only) |
| LS-PRECON-1@1 | prescriptive | not-reviewed (preview only) |

## Cautious rules (acting now). Please check the wording, the numbers and the exclusions.

### LS-URG-1@1

- **Rule:** Urgent warning signs come first on every screen, during pregnancy and for a year after a birth. "Something feels wrong" opens them at once and stops coaching prompts for the day.
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** CDC Hear Her: urgent maternal warning signs, https://www.cdc.gov/hearher/maternal-warning-signs/index.html; NICE CG192 Antenatal and postnatal mental health
- **Evidence label:** Guideline cited. The reviewer confirms the section, the population and that it applies in Pakistan and the UAE.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-CARE-1@1

- **Rule:** She says her doctor or midwife has limited her activity (or she is not sure): no hard or loaded suggestion from the app; it points back to her care team.
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** ACOG Committee Opinion 804 (2020), physical activity in pregnancy and postpartum, PMID 32217980
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-PREG-1@1

- **Rule:** Pregnant: js/train-guard.js pregnancy.safer (no lying-flat, jumping, contact or fall-risk items, no Olympic lifts, no maximal tests, no sets under 8 reps, no added sets).
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** ACOG Committee Opinion 804 (2020), physical activity in pregnancy and postpartum, PMID 32217980
- **Evidence label:** Guideline cited. The reviewer confirms the section, the population and that it applies in Pakistan and the UAE.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-PP-1@2

- **Rule:** Recovering after a birth: no jumping, running, sprinting or maximal tests, no sets under 8 reps, no added sets. A general exercise clearance does NOT lift this (v2, 23 Dec 2026).
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** ACOG Committee Opinion 804 (2020), physical activity in pregnancy and postpartum, PMID 32217980; Canadian guideline for physical activity throughout the first year post partum, Br J Sports Med 2025, bjsports-2025-109785
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-PP-2@1

- **Rule:** Running and impact come back only with her statement that her doctor, midwife or physio approved them for THIS recovery, plus a readiness check with no symptom ticked. New pain or "something feels wrong" closes it again. Never opened automatically at six weeks.
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** Canadian guideline for physical activity throughout the first year post partum, Br J Sports Med 2025, bjsports-2025-109785
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-CUT-1@1

- **Rule:** Pregnant or breastfeeding: the app sets no calorie cut (js/nutrition.js deficitHeld).
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** NICE NG201 (2021) Antenatal care, https://www.nice.org.uk/guidance/ng201/
- **Evidence label:** Guideline cited. The reviewer confirms the section, the population and that it applies in Pakistan and the UAE.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-CUT-2@1

- **Rule:** Recovering after a birth: the app sets no calorie cut and shows no weight-loss countdown.
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** NICE NG194 (2021) Postnatal care, https://www.nice.org.uk/guidance/ng194/chapter/recommendations
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-CUT-3@1

- **Rule:** A cut paused by a life stage never restarts by itself when the stage ends; she restarts it.
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** owner judgement
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-FAST-1@1

- **Rule:** Pregnant, breastfeeding, recovering after a birth or status unclear: no fasting challenge or fasting prompt is started by the app. Her own Ramadan choice is supported without advice either way.
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** owner judgement; the app neither prescribes fasting nor says it is safe
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-SUPP-1@1

- **Rule:** Any of the four stages: food-first only, no supplement dose (js/supplements.js).
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** owner decision 23 Dec 2026
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-PROD-1@1

- **Rule:** Pregnant, trying or breastfeeding: retinoids and the pregnancy product conflicts are left out of skin and hair routines.
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** js/lifestage.js (13 Dec 2026 review)
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-TEST-1@1

- **Rule:** Pregnant, recovering, breastfeeding or unclear: no progesterone or cycle-timed test is suggested, and no cycle-phase reading of a hormone result.
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** brief, Layer 2
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-CYC-1@1

- **Rule:** Pregnant: period forecasts, ovulation estimates and cycle-day prompts are paused in Cycle. After a birth they stay paused until periods are back and logged.
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** js/cycle/status.js
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-UNCLEAR-1@1

- **Rule:** The older single tick "Pregnant or breastfeeding": every safeguard of both stays on, the words stay neutral, and the card is offered to clear it up.
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** brief, "legacy combined flag"
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-MINOR-1@1

- **Rule:** Under 18: the card and the adult maternity paths are not offered; the existing under-18 safeguards apply and a doctor or midwife leads.
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** existing under-18 policy
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-PRIV-1@1

- **Rule:** No plan permission: nothing leaves the card or Cycle, not even a derived flag. Not knowing is never read as cleared: the general safety question is asked before an all-out test.
- **Tier:** Cautious. Acts now: it only blocks, withholds or adds care.
- **Source:** brief, "Consent and the connection to Cycle"
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** acting (safer by default)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### Return to running and impact after a birth (part of LS-PP-2@1): the exact criteria

- Her own statement that her doctor, midwife or physio approved running or impact for **this** recovery. Kept as "self-reported". Never shown as a medical clearance held by the app.
- The statement is asked again after 180 days [J].
- A readiness check with **nothing** ticked: "Leaking when I cough, laugh or move"; "Heaviness or dragging in the pelvis"; "Pain in the pelvis, back, tummy or wound"; "Bleeding that is not a period" [J].
- Anything ticked, new pain, or "Something feels wrong" closes it again until she repeats the check.
- A general "a doctor has cleared me to exercise" does **not** open it. A new pregnancy or a new recovery starts closed.
- Even when open: no sets under 8 reps, no added sets and no all-out tests while she is recovering.
- Question for the reviewer: are these four items the right ones, and is self-report enough, or should the app also ask about a pelvic health check?

## Prescriptive rules (preview only). Not in the live plan.

### LS-PRE-WEEK@1

- **Rule:** Prenatal week by trimester: moderate activity spread over the week with strength work, tailored for nausea, fatigue, heat and equipment.
- **Tier:** Prescriptive. Shown in previews only. It does not act in the live plan until this exact version is signed.
- **Source:** ACOG Committee Opinion 804 (2020), physical activity in pregnancy and postpartum, PMID 32217980; NICE NG201 (2021) Antenatal care, https://www.nice.org.uk/guidance/ng201/
- **Evidence label:** Guideline cited. The reviewer confirms the section, the population and that it applies in Pakistan and the UAE.
- **Status in code:** not-reviewed (preview only)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-POST-GRADE@1

- **Rule:** Postnatal graded return: daily function and gentle recovery, then strength, then impact, then sport; each step gated on function, symptoms and response after activity.
- **Tier:** Prescriptive. Shown in previews only. It does not act in the live plan until this exact version is signed.
- **Source:** Canadian guideline for physical activity throughout the first year post partum, Br J Sports Med 2025, bjsports-2025-109785; NICE NG194 (2021) Postnatal care, https://www.nice.org.uk/guidance/ng194/chapter/recommendations
- **Evidence label:** Guideline cited. The reviewer confirms the section, the population and that it applies in Pakistan and the UAE.
- **Status in code:** not-reviewed (preview only)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-LACT-1@1

- **Rule:** Lactation support: meal convenience, drink within reach, rest and timing around feeds and work; no restriction, no supplement.
- **Tier:** Prescriptive. Shown in previews only. It does not act in the live plan until this exact version is signed.
- **Source:** WHO (2022) recommendations on maternal and newborn care for a positive postnatal experience, ISBN 9789240045989
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** not-reviewed (preview only)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-MENS-1@1

- **Rule:** Menstrual health: symptom-responsive training, food and recovery options from her own reports; never from a predicted phase.
- **Tier:** Prescriptive. Shown in previews only. It does not act in the live plan until this exact version is signed.
- **Source:** brief, menstrual health path
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** not-reviewed (preview only)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-MID-1@1

- **Rule:** Perimenopause and after menopause: strength, movement, sleep and recovery options around her symptoms and any bone or joint limits; no hormone therapy advice, no automatic calorie cut.
- **Tier:** Prescriptive. Shown in previews only. It does not act in the live plan until this exact version is signed.
- **Source:** NICE NG23 Menopause: identification and management
- **Evidence label:** Guideline cited. The reviewer confirms the section, the population and that it applies in Pakistan and the UAE.
- **Status in code:** not-reviewed (preview only)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

### LS-PRECON-1@1

- **Rule:** Preconception: optional preparation and a prompt to talk to a clinician about medicines, nutrition and conditions; ordinary goals kept where safe.
- **Tier:** Prescriptive. Shown in previews only. It does not act in the live plan until this exact version is signed.
- **Source:** NICE NG201 (2021) Antenatal care, https://www.nice.org.uk/guidance/ng201/
- **Evidence label:** [J] our judgement. The numbers and wording need a clinician.
- **Status in code:** not-reviewed (preview only)
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________

## The six paths as written for preview

| Path | Rule | Who it is for | Who it is not for | When to stop | When it is looked at again |
|---|---|---|---|---|---|
| prenatal | LS-PRE-WEEK | Adult, says she is pregnant, no activity limit from her care team, no warning sign today. | Any care-team limit; any warning sign; status unclear; under 18. | Bleeding, fluid loss, chest pain, breathlessness before effort, dizziness, calf pain or swelling, painful contractions, or baby moving less: stop and get medical help. | Each trimester, at any new symptom, and whenever her care team changes their advice. |
| postnatal | LS-POST-GRADE | Adult, says she is recovering after a birth, no activity limit from her care team. | Any care-team limit; any warning sign; wound concern not yet seen by a clinician. | Heavier or returning bleeding, leaking, heaviness or dragging, wound pain, or pain that lasts into the next day: go back one step and tell her care team. | After each step up, at her postnatal check, and at any new symptom. Never by the calendar alone. |
| lactation | LS-LACT-1 | Says she is breastfeeding or pumping. Any feeding pattern; no pattern has to be given. | None. Never assesses the baby, milk supply or feeding success. | Breast pain with fever or feeling unwell: see a clinician. | When her feeding pattern changes. Weaning ends this path only; recovery continues. |
| menstrual | LS-MENS-1 | Has periods and wants options on hard days. | Never driven by a predicted phase. Tracking alone needs no plan change. | A recurring heavy, painful or missing period is a prompt to talk to a clinician, never a label. | At her next check-in: did the change help? |
| midlife | LS-MID-1 | Says she is in perimenopause or past menopause, by her own report or her clinician's. | A bone or joint limit from a clinician comes first. Never assumed from age, a missed period or one blood result. | Bleeding after menopause, chest pain, or a fall: see a clinician. | When her symptoms or her clinician's advice change. |
| preconception | LS-PRECON-1 | Says she is trying to conceive. | No fertility prediction, no ovulation pressure, no treatment advice. | None specific. Medicines, supplements and conditions are for her clinician. | When she changes her answer. |

One full prenatal week and one postnatal week, with the trace of what each input changed, are printed in `docs/founder/2026-12-23-female/README.md`.

## Workout guards touched by this change (`js/train-guard.js`)

| Guard | Tier | Rule | Source | Status |
|---|---|---|---|---|
| pregnancy.safer | safer | Pregnant: no exercises lying flat on the back (week unknown, so applied throughout), no jumping, contact or fall-risk items, no Olympic lifts, no kettlebell swings or sprawls [J], no maximal tests, no sets under 8 reps, no added sets. | ACOG Committee Opinion 804 (2020), PMID 32217980; Mottola 2018 Canadian guideline, PMID 30337460 | acting (safer by default) |
| postpartum.safer | safer | Recovering after a birth: no jumping, running, sprinting or maximal tests, no sprawls, mountain climbers, kettlebell swings, sit-ups or other hard tummy work, no sets under 8 reps, no added sets. A general exercise clearance does not lift it. Running and impact return only with her care team's approval for this recovery and a clear readiness check. [J]. | ACOG Committee Opinion 804 (2020), PMID 32217980; Mottola 2018 Canadian guideline, PMID 30337460 | acting (safer by default) |
| stage.care-limit | safer | She says her doctor or midwife has limited her activity in pregnancy or after a birth (or she is not sure): no jumping, running, Olympic lifts or maximal tests, no sets under 8 reps, no added sets, and a line pointing back to her care team. [J]. | ACOG Committee Opinion 804 (2020), PMID 32217980; Mottola 2018 Canadian guideline, PMID 30337460 | acting (safer by default) |
| pregnancy.weekly-dose | prescriptive | Uncomplicated pregnancy: about 150 minutes a week of moderate activity, spread over the week, with strength work. | ACOG Committee Opinion 804 (2020), PMID 32217980; Mottola 2018 Canadian guideline, PMID 30337460 | not-reviewed |

Changed on 23 Dec 2026: `postpartum.safer` is no longer lifted by the general exercise clearance; `stage.care-limit` is new. Both only block.

## Monthly symptom check (`js/cycle/symptom-score.js`), added 27 Dec 2026

**It is our own plain list and is not a tested questionnaire.** The app says so on the card. No published questionnaire that was checked clearly allows free use in an app. Owners' pages were opened on 27 Dec 2026:

| Questionnaire | Owner | Page | Their words | Can we use it? |
|---|---|---|---|---|
| Menopause Rating Scale (MRS) | ZEG Berlin | https://zeg-berlin.com/rating-scales-for-researchers/ | "We support academic and non-commercial research use free of licensing fees. However, a formal request must still be submitted, and written approval is required before use." Also: "If you plan to commercialize our products, or if you are interested in implementing them in clinical trials, digital health applications, or electronic health records, a licensing fee applies." | No, not without a paid licence |
| MenoScale | ZOE | https://zoe.com/menoscale | "made freely available under licence for non-commercial use under Creative Commons Attribution-NonCommercial-NoDerivatives 4.0 International" and "We do not license the MenoScale calculator." | No |
| Greene Climacteric Scale | Not confirmed | Only search results were seen; they say permission goes through a licensing company | None read on the owner's page | Not known, so no |
| MENQOL, Menopause Quick 6 | Not confirmed | No terms found | None | Not known, so no |

Clinicians' permission does not replace the owner's permission for these. If QK wants a tested one, the MRS owner sells licences for digital health apps.

What was built instead:

- 9 symptoms in our own words: hot flushes or night sweats; broken sleep; low, worried or short-tempered; foggy or forgetful; tired in the day; achy joints or muscles; heart racing or pounding; vaginal dryness or discomfort; bladder changes. Answers 0 to 3 (None, A little, Medium, A lot), added up to 0 to 27. No item, wording or scoring is copied from the scales above.
- Offered once every 28 days at most [J], on the Cycle screen only, to an adult who said she is in perimenopause or menopause. Never while pregnant, after a birth or breastfeeding. No reminder.
- A change of 3 points or more counts as more or less [J]. Smaller changes read "about the same".
- No bands, no comparison with other women, no diagnosis, and nothing in her plan changes. LS-MID-1 stays off.
- Warning signs shown at the tap, and kept on screen until she says they were checked: any bleeding after 12 months with no period; very heavy bleeding or large clots; bleeding between periods or after sex; chest pain, breathless or fainting; thoughts of harming yourself.
- Kept in Cycle's encrypted store on her phone. It is in her own export file and in the doctor summary she asks for.

Questions for the reviewer: are these the right symptoms and warning signs, and is 3 points a sensible change?

## Food cautions in pregnancy (30 Dec 2026) [J]: NOT YET CHECKED

`js/preg-food.js`. When she has said she is pregnant, one line appears beside a matching food in search: avoid, avoid if any of it is raw (sushi), only cooked until steaming hot, eggs until firm, or limit (tuna 4 cans or 2 steaks a week, oily fish 2 portions a week, caffeine 200 mg a day), always with "Ask your doctor or midwife". Source: NHS "Foods to avoid in pregnancy" (https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/), last reviewed 15 June 2026, opened 30 Dec 2026. It covers pregnancy only, so nothing is said while breastfeeding. No food is blocked. The matching of food names is the app's own.

Questions for the reviewer: is the list right for Pakistan and the UAE (raw milk, dairy labelling), and should mould-ripened cheese say "avoid" there?

## Remaining gaps the reviewer should know about

- Local guidance for Pakistan and the UAE has not been checked against any rule above.
- The urgent warning signs use the lists already in `js/cycle/pregnancy.js` (reviewed status: see `cycle.md`). The card adds one line about confusion or thoughts of self-harm, with "call your local emergency number or go to the nearest emergency department" and the ambulance numbers already in the app (UAE 998, Pakistan 1122). No helpline is listed, by the owner's decision of 23 Dec 2026.
- The app does not check any clearance. Everything is her own report.
- Under 18: the card and these paths are not offered. This is a product rule, not a clinical pathway for a pregnant minor.
