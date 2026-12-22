# Whole-app audit: master report

22–23 December 2026. For QK. Plain English; the detail and the file-and-line evidence are in the numbered reports
beside this one.

**How this was done.** Six read-only audits of the code (journey and memory, training, nutrition, Longevity, mind
/ sleep / cycle, and one map of how the departments affect each other) and three research reviews of the leading
universities, clinics and guidelines. The main findings below were re-checked in the code by the coordinator before
being written here. Nothing here is a score. Nothing here is a claim of clinical validation.

---

## 1. The short answer

**Is the app "every specialist in one place"?** In training it is close. In the other departments the specialists
exist, but most of them do not yet talk to each other, and several important answers the member gives are collected
and then not used.

| Specialist | What the app does well today | What is missing |
|---|---|---|
| Strength coach | Progression, light weeks, missed days, Ramadan, under-18 limits, safety holds always win | Rehab, the sign-up injury answer and "I'm a beginner" did not reach the gym session |
| Sports scientist | Honest wording about load; Performance Lab tests | Three different load-spike rules; sample numbers could appear as results |
| Physiotherapist | 53 programmes, pain light, urgent flags | Starting rehab did not change the gym day; only six sore areas |
| Dietitian | Calorie and protein targets, food log, supplement gate | No halal filter; medical conditions ignored except kidney; training, cycle and bloods did not change food |
| Doctor / lab | Urgent blood result stops increases; bad readings never dose | Non-urgent results change nothing until a clinician signs the rules |
| Dermatologist / hair | Tracks visible signs over time | Cannot name a condition (and must not); suggested medicine ingredients |
| Longevity doctor | Four results with honest limits | Results did not lead to a plan; no gene feature; no safety question |
| Cycle specialist | Adapts to her own reports, not a calendar; private and encrypted | Cravings, mood and pain changed nothing in food or the day |
| Psychologist | Private, never shrinks the plan silently, crisis hand-over | Care card needed three days on the very lowest face; no UAE or Pakistan helpline |
| Sleep | One sleep figure almost everywhere | Weekly review read the wrong store |

---

## 2. The findings that matter most

Each of these was confirmed in the code.

**Safety and fairness**
1. Skipping the sex and age questions made the app treat the member as an adult man.
2. An age under 13 was silently dropped and sign-up continued.
3. No screen ever asked about chest pain, fainting or a doctor's instruction not to exercise. The Longevity safety
   flags for these existed but nothing could set them.
4. The low-mood care card needed three days in a row on the lowest face. Two weeks of "Low" never showed it.
5. Help now had a crisis line for the United States only.
6. The skin routine suggested benzoyl peroxide, adapalene and azelaic acid, which the app's own list marks as
   medicines in the UAE.
7. Pork and alcohol items could appear in suggestions. There was no halal setting.

**Things collected and then not used**
8. The injury answer at sign-up ("Knee") never reached the workout builder, which looks for "knee".
9. "Starting" at sign-up did not switch on the beginner protections.
10. Starting a rehab programme did not change the gym session.
11. A knee-cave seen by the camera was saved under one name and read under another, so no corrective was added.
12. Cravings, irritability and painful days were logged in three places and read by nothing.
13. Blood results changed nothing in food or training (correctly held back: no rule has a named clinical review).
14. The AI coach was told `rehab: null` and nothing about conditions, medicines or holds.

**Departments disagreeing with each other**
15. Two separate "how ready are you today" deciders, with different inputs.
16. Three load-spike thresholds (1.3, 1.5 and a banded rule).
17. Two period records (the weight screen and the Cycle module).
18. Two Fitness Age methods. Two water goals. Five different "welcome back after a gap" rules.
19. Supplement table contradictions (caffeine per kilo against a fixed cap; two magnesium ceilings).

**Honesty**
20. Performance Lab could show sample numbers when its server was not connected, and "Send to coach" said sent when
    it had only saved on the phone.
21. Streak badges while the app promises "no streaks, no shame".

**Ease**
22. Settings was about 2,400 words, 153 buttons and 76 inputs on one page.
23. A woman on her period could meet three separate morning forms.

---

## 3. What the research says we can and cannot build

From the medicine, labs, genes and skin review (about 130 papers, each looked up live; see `R2-…md`).

- **Gene testing in the UAE is controlled by Federal Decree-Law 49 of 2023**: written consent on an authority form,
  counselling before and after, a licensed laboratory, a specialist doctor's approval. The app cannot run or
  interpret gene tests by itself. Raw consumer DNA files should never be interpreted: about 40% of variants in them
  were false positives on clinical re-test (PMID 29565420).
- **"Fitness genes" and gene-based diets are not supported** by three sports-medicine consensus statements and two
  large trials. Giving DNA no weight is correct.
- **Naming a skin condition from a photo is a medical-device claim**, and camera analysis is weakest on darker skin
  (PMID 35960806). Describe visible signs; do not name conditions.
- **Biological age is a research estimate.** Fitness and grip strength have the strongest evidence for long life
  (PMIDs 19454641, 25982160).
- **Blood reports need the laboratory's own range and context.** Hard training raises liver enzymes and CK for at
  least a week (PMID 17764474). Anaemia distorts HbA1c (PMID 25994072).
- **South Asian ancestry is a named higher-risk factor** in the 2026 ACC/AHA cholesterol guideline. A personal
  10-year risk figure should stay with a doctor.
- **Hair:** no supplement without a proven deficiency.

From the women's health, mind and nutrition review (`R3-…md`):

- **The "Likely ovulation window" line is the main regulatory risk in Cycle.** Calendar apps picked the ovulation day
  correctly about one time in five (PMID 29749274), and software giving fertility information for contraception is a
  regulated device in the US. Remove it, or keep it with a standing not-for-contraception line. **QK's decision, with
  regulatory advice.**
- **Do not build cycle-phase training or phase diets.** The evidence is trivial at best (PMIDs 32661839, 37033884).
  Respond to what she logs today.
- **Missed periods for 90 days during a deficit or hard training** should end the deficit and prompt a doctor visit
  (PMID 37752011).
- **Heavy bleeding and low iron are common and under-reported** (18.4% of Pakistani women of reproductive age have
  iron-deficiency anaemia, PMID 37571298). Suggest a blood test, never an iron dose.
- **Mental-health apps have small real effects** (PMID 38214614). Popular apps have shipped wrong helpline numbers
  (PMID 31852455): every number needs a named owner and a dated phone check. No low / medium / high risk sorting
  (NICE NG225).
- **Habits take a median of 59–66 days**, not 21 (PMID 39685110). Rest, illness and period days should never break a
  streak.
- **Photo food logging under-counts** by roughly 179 kcal a day (PMID 32839035). Show ranges; publish no accuracy
  figure without our own test.
- **Less text:** reading age 9–11, sentences of 20 words or fewer, one idea per screen, science behind a "Why?" tap.

Limits: several university and government pages refused automated reading, so some points rest on search summaries
(marked in the reports). No verifiable programme in these fields was found at Bedfordshire. Numbers marked † in R3
need a full-text check before they become rules.

From the sport-science and rehab review (`R1-…md`, about 150 papers, abstracts only):

- **A single phone camera is not validated for joint angles.** A 2026 study found knee-angle errors of 15° standing
  and 25° in squats (PMID 42976294). A camera angle must never decide a rehab phase by itself.
- **No screening test predicts injury** (PMIDs 26867936, 28360142). Movement checks are coaching points, never
  "risk".
- **The acute:chronic load ratio should not be shown as an injury gauge** (PMID 32502973). Show the week's load and
  its change in plain numbers.
- **ACSM replaced its 2009 strength guidance in 2026** (PMID 41843416). The app's citations should move to it.
- **ACL return to sport:** each month of delay up to nine months roughly halved re-injury (PMID 27162233). The app
  must not sign anyone off.
- **Rehab need not be pain-free**, but exact pain numbers have weak evidence; ours stay "judgement" until the physio
  signs them.
- **Regulation, for your lawyer:** guided rehab of a named injury falls outside the FDA's wellness guidance (January
  2026); cleared camera rehab systems went through a 510(k). The open question of medical-device status is not
  settled by this work.
- **Universities:** Loughborough is ranked first in the world for sport for the tenth year. Bedfordshire is not in
  the same tier. Johns Hopkins is a clinical strength, not a sport-science one. Aspetar in Qatar is the region's
  only IOC research centre.

---

## 4. How medical rules go live

QK has licensed dietitians and health experts. The app must never record a clinician's name or approval that the
clinician did not give, so every health rule built from this audit follows two tiers:

- **Safer-by-default rules act at once.** Anything that only makes the app more careful.
- **Prescriptive rules wait for a named review.** Built in full, with the source, listed in a sign-off sheet in
  `docs/clinical-review/`. One edit with the reviewer's name, registration and date switches a rule on.

---

## 5. What was fixed after this audit

See `FIXES.md` (written when the fix branches are merged and tested).

## 6. Research summaries still to add

Sport science and rehab (`R1-…md`); women's health, mind and nutrition (`R3-…md`).
