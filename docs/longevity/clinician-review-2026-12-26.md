# Review sheet for a licensed clinician: Longevity, 26 December 2026

**This is an AI evidence review. It is not a clinical sign-off, and no threshold or time limit was changed because of it.** Later the same day QK asked for three fixes that only add caution: a "Yes" to emergency symptoms ends a clearance (7), a pregnancy, birth or under-18 age no longer lifts a hold that is on (part of 4), and no physical test starts until the sign-up safety check is answered (part of 2). The `clinical-reviewer` agent read the code and current guidelines and studies, and recommends an answer to each open question. A licensed clinician still decides. No clinical review register was filled in.

## The decisions

| # | Question | AI recommendation | Sure? | Question for the clinician |
|---|---|---|---|---|
| 1 | Four-metre walk at home | Keep it off. A home stopwatch is too rough to show change | Moderate | With the listed changes, may steady adults do it with a helper, shown as a rough number only? |
| 2 | Safety questions before a physical test | Change. Ask about chest pain, dizziness, new pain or injury and repeated falls. Require the sign-up safety questions first | Moderate; wording low | Are the six questions, with an adult present from 65, with a walking aid or after one simple fall, enough at home? |
| 3 | Four-week repeat, and "about the same" | Keep four weeks as our judgement. Chair rise: 3 stands, not 2. Timed up and go: 2 seconds | Chair moderate; rest low | Are 3 stands and 2 seconds fair lines? |
| 4a | Very high blood pressure in pregnancy | Change. At 160 or 110, call maternity now and pause exercise. At 140 or 90, speak to them today | Numbers high; pause moderate | Agree? |
| 4b | After a birth | Change. Same numbers for 6 weeks, then the adult line, with symptoms still urgent, to 12 months | High to 6 weeks; then low | Is 6 weeks the right end? |
| 4c | Under 18 | Change. At 180 or 120, emergency care now with an adult, and pause exercise | Numbers high; pause moderate | Agree? |
| 5 | Lab results under 18 | Keep adult comments hidden. Add same-day lines, first for glucose of 11.1 random or 7.0 fasting | Glucose high; rest lower | Should those glucose levels say "see a doctor today" even with no symptoms recorded? |
| 6 | Fitness Age error | Change to 5.88 (men) and 5.37 (women), and say it may be less accurate for people unlike the Norwegian study group | Figure high; wording moderate | Is that wording right? |
| 7 | When a doctor's clearance ends | Change. A new "Yes" to emergency symptoms closes exercise again. No fixed expiry | "Yes" high; rest moderate | Agree? |

## What was checked after the review

Run on this branch with made-up data before those three fixes; each behaved as the reviewer said:

- An adult held at 195/125 who then records a pregnancy loses the hold.
- After a doctor's clearance, a "Yes" to emergency symptoms does not close exercise again (audit T11).
- One clearance removes every urgent hold and doctor flag at once (`clearByDoctor` in `js/exercise-safety.js`; read in the code).
- A member who skipped the sign-up safety questions can start a physical test.
- A fasting glucose of 250 mg/dL (13.9 mmol/L) is marked "outside", not urgent. The under-18 page shows urgent lines only.

Sources opened a second time, and they say what the review reports: the American Heart Association pregnancy chart (2025; it covers pregnancy, not the weeks after a birth), the AAFP summary of the American Academy of Pediatrics guideline, the East and North Hertfordshire diabetes pathway (it starts from a child with symptoms), and these PubMed records: 21502897, 41286400 (full text), 26694847, 30092204, 32458761, 33411043, 35592902, 39593414 and 1881742. The other sources were opened by the reviewer only.

Not found or not opened: NICE's own pages, and any UAE or Pakistan guidance. A clinician should compare 4a and 4b with NICE NG133 and local practice.

"Live" in the reviews means switched on in this branch. The branch has not been released.

---

## Review 1: physical tests and Fitness Age (questions 1, 2, 3, 6)

### Clinical evidence review: home physical tests and the Fitness Age error figure

This is an AI evidence review, not a clinical sign-off. No files were changed. Line numbers refer to `the repository root`.

| Item | Recommendation | Confidence | Licensed clinician must confirm before release? |
|---|---|---|---|
| A. Four-metre walk | **Keep off** (changes needed first are listed) | Moderate | Yes |
| B. Questions and exclusions | **Change** (this affects the chair rise and timed up and go, which are live now) | Moderate; exact wording Low | Yes |
| C1. 28-day repeat | **Keep**, as a judgement | Low | Yes |
| C2. Change figures | **Change**: chair 2 → 3; timed up and go none → 2 seconds; walk, no change wording | Moderate for chair, Low for timed up and go | Yes |
| D. Fitness Age error | **Change**: 5.70/5.14 → 5.88/5.37, and reword | High on which figure; Moderate on wording | Figure: no. Wording: yes |

**Do first:** B, because those tests are live. Then C2 and D, which are small edits.

---

#### A. Four-metre walk
**Lenses:** physiotherapy, older-adult medicine, measurement science.

**Today**
- Off at `js/launch-flags.js:102`.
- Protocol at `js/lg-physical.js:35-36`: standing start, one trial, helper with a stopwatch, no space past the end mark, no practice.
- Shown to two decimals (`js/lg-physical.js`, `show`).
- `js/lg-phys-ui.js:61` says "Up from" or "Down from" for any difference at all.

**Recommendation:** Keep `guidedWalk` false. Before asking a clinician to turn it on:
1. Keep the standing start and the 4 metres. Never mix them with another protocol.
2. Add at least 1.5 metres of clear floor past the end mark, and say "keep walking past the mark".
3. One practice, then two timed walks. Save both and show the average. If they differ by more than 0.2 m/s, say "These two were quite different" and offer one more.
4. Use the same helper each time, and store that as part of the set-up. For anyone 65 or over, or who uses an aid, a second adult walks beside them. The timer cannot do both jobs.
5. Show one decimal.
6. Suggested wording: "About 1.1 m/s over 4 metres. Hand timing over a short distance is rough, so this cannot show small changes."
7. No norm, grade, fall-risk or lifespan statement, and no "up" or "down".

**Why**
- **Study.** The closest match to the app's protocol is 4 m, standing start, stopwatch. It tested 164 US adults aged 18–85, retested about 9 days later. Reliability was only fair (ICC 0.41). The smallest detectable change was **0.50 m/s, or 45%**. The authors say this limits its use for judging change. That study also gave a practice walk and marked 5.5 m so people kept walking. [PMID 30092204](https://doi.org/10.1016/j.apmr.2018.06.031)
- **Study.** In 725 people with 13 trained testers, limits of agreement were ±0.15 to ±0.20 m/s for each of: trial 1 v 2, hand v automatic timing, and standing v moving start. Testers differed from each other. [PMID 31491564](https://doi.org/10.1016/j.gaitpost.2019.08.020)
- **Study.** A standing start reads slower than a moving start (511 Korean older adults, [PMID 39574258](https://doi.org/10.14283/jfa.2024.48); 1,177 Korean older adults, [PMID 30623866](https://doi.org/10.1016/j.archger.2018.12.009)). So the 0.8 m/s cut-off must not be applied without checking its protocol.
- **Judgement (arithmetic).** At 1.0 m/s the walk takes 4 seconds. A helper 0.3 s out gives 0.93 or 1.08 m/s. A small meaningful change is about 0.05 m/s, and a substantial one about 0.10 (**Study**, older adults and stroke survivors, [PMID 16696738](https://doi.org/10.1111/j.1532-5415.2006.00701.x)). The timing error is as big as the change.

**Exclude:** everyone in item B, plus anyone with no second adult. An aid user should only do it with someone beside them (**Judgement**).

**Against**
- **Guideline.** The world falls guideline recommends gait speed for predicting falls (grade 1A). That is for older adults, as part of a clinical assessment. [PMC9523684](https://doi.org/10.1093/ageing/afac205)
- **Study.** Other work finds much better reliability: 43 healthy older adults, ICC 0.96–0.98, but with consecutive walks in one session ([PMID 22415358](https://doi.org/10.1519/JPT.0b013e318248e20d)).
- **Study.** A phone-sensor version worked unsupervised at home (ICC 0.75), but only 15 women were analysed, mostly White, with repeat fallers excluded. The stopwatch did worse than the app there. [PMID 38534531](https://doi.org/10.3390/bioengineering11030257)

**Risk if wrong:** Too loose: false alarm or false comfort, or a fall while the helper watches the clock. Too strict: little is lost, because the walking goal already falls back to timed up and go.

**For the human clinician:** With the seven changes above, are you content for steady adults to do this at home with a helper, shown as a rough number only? Yes or no.

---

#### B. The three questions and the exclusions
**Lenses:** physiotherapy, falls medicine, cardiac safety, women's health.

**Today**
- Questions at `js/lg-physical.js:41`, gate at `57-73`, decision at `js/ir-care.js:51-57`.
- Excluded: any exercise hold, active rehab plan, under 18, no age, pregnancy, recent birth.

**What is right:** asking fresh each time, failing closed on errors, stopping on any unanswered question, and the pregnancy, birth, rehab and under-18 exclusions. Keep these.

**What is missing**
1. **No heart or fainting question at the test.** The sign-up safety questions cover chest pain and fainting, but they can be skipped (`js/exercise-safety.js`, `skipSafety`). `mayStart` does not check whether they were answered. A member who skipped can start without ever being asked.
2. **"Unwell" is buried in a question about falls.** One yes covers three different things and gets one reply.
3. **Support does not fit the test.** A wall within reach helps the chair rise. It does not cover a 3-metre walk with a turn.
4. **No question on new pain, injury or a recent operation.**
5. **The "pain" and "unwell" stop message is too weak for chest pain** (`js/lg-phys-ui.js`, `doneHTML`: "get it checked before you exercise").

**What is too strict**
1. One simple trip in the past year blocks a steady, fit adult for 12 months.
2. A chosen rest day, a paused plan or a finished plan also blocks the check, through `js/activity-gate.js`. These are not medical reasons.

**Recommendation:** Replace the three questions with these six, and require the sign-up safety questions to be answered first.
1. "Is the floor clear, dry and well lit?" No → stop.
2. "Right now, do you have chest pain, dizziness, unusual breathlessness, fever, or do you feel unwell?" Yes → stop: "Do not do this test. If you have chest pain, faint or cannot catch your breath, get emergency help now."
3. "Do you have new or worsening pain, a recent injury, or an operation in the last 3 months?" Yes → "Ask your doctor or physio first."
4. "Do you feel unsteady when you stand or walk?" Yes → not offered; suggest a physio or doctor.
5. "Have you fallen in the past year?" Yes → ask: "Was it more than once, were you hurt, did you faint, or could you not get up?" Any yes → not offered, and suggest a doctor. All no → allowed only with an adult beside them.
6. "Is an adult beside you?" Required if 65 or over, using an aid, or after a fall. Others may use a wall or worktop for the chair rise. For timed up and go they need a clear path with something steady along it.

Also: allow the check on a chosen rest day, or when a plan is paused or finished for non-medical reasons. Keep every medical, illness, recovery and doctor hold.

**Why**
- **Guideline.** The world falls guideline's three key questions are: a fall in the past year, feeling unsteady when standing or walking, and worry about falling. A single non-severe fall with no gait or balance problem is **low risk**. High risk is a fall plus injury, two or more falls, frailty, being unable to get up for an hour, or suspected blackout. [PMC9523684](https://doi.org/10.1093/ageing/afac205)
- **Guideline.** The CDC chair-stand sheet tells the assessor to **stand next to the patient for safety**. [CDC STEADI sheet, state copy](https://www.nj.gov/humanservices/doas/forms/STEADI-Assessment-30Sec-508.pdf)
- **Guideline.** ACSM screening rests on current activity, symptoms or known heart, metabolic or kidney disease, and intensity. It notes heart events in exercise often have warning symptoms, and warns against needless referral. [PMID 26473759](https://doi.org/10.1249/MSS.0000000000000664)
- **Study.** In a home study of these same three tests, 14 older adults all had medical clearance, a family member at home, and a researcher on video. No incidents. That is far more cover than this app gives. [PMID 38778868](https://doi.org/10.1177/20552076241254904)
- **Judgement.** The 3-month operation window, the age-65 line and the exact wording are mine.

**Against:** Six questions is more friction, and people may click through. In 30 cancer outpatients screened first and watched by video, the chair test caused no adverse events ([PMID 35138036](https://doi.org/10.1002/pmrj.12783)). That supports screening. It says nothing about people alone. I found no study of unscreened adults doing these tests alone.

**Risk if wrong:** Too loose: a fall, or exertion during a heart symptom, with nobody there. Too strict: steady adults are told to see a physio for no reason.

**For the human clinician:** Are these six questions, with an adult required from age 65, for aid users or after one simple fall, enough for home use? Yes or no.

---

#### C. The 28-day repeat and the change figures
**Lenses:** physiotherapy, measurement science.

**Today**
- `js/lg-physical.js:20-21`: 28 days; chair 2, others none. Fewer than 2 extra stands reads "about the same", so exactly 2 already reads "Up from".
- With no figure set, a 0.1-second change on timed up and go reads "Up from" or "Down from". On that test "Up" means **slower**, which readers may take as better.

**Recommendation**
1. Keep `RETEST_DAYS = 28`, labelled as our judgement. Say "no sooner than", and never prompt it as a health need.
2. Set `REAL_CHANGE = { chair: 3, tug: 2, walk4: null, own: null }`. Fewer than 3 stands, or less than 2 seconds, reads "About the same as".
3. At or above the line, use "3 more than" or "3 fewer than" for the chair, and "2.4 seconds quicker than" or "slower than" for timed up and go. Drop "Up" and "Down".
4. For the walk and own task, show both numbers with "We cannot tell whether this is a real change."
5. Add one line: "Day-to-day differences are normal."
6. Add one short practice for the chair rise. Add the halfway rule: "If you are more than halfway up when time ends, count it."

**Why: smallest change beyond measurement error, for one person**

| Test | Figure | People | Source |
|---|---|---|---|
| Chair | about 2.5 stands | 93 with mild knee arthritis | **Study** [PMID 35592902](https://doi.org/10.1002/pri.1957) |
| Chair | under 2.39 | 50 older adults, by video call | **Study** [PMID 39593414](https://doi.org/10.1016/j.jbmt.2024.07.021) |
| Chair | 2.6 | 60 men with prostate cancer | **Study** [PMID 33411043](https://doi.org/10.1007/s00520-020-05918-8) |
| Chair | 2.8 | 41 adults with epilepsy, mean age 35 | **Study** [PMID 37477587](https://doi.org/10.1080/09593985.2023.2237566) |
| Up and go | under 1.95 s | the same 50, by video call | **Study** [PMID 39593414](https://doi.org/10.1016/j.jbmt.2024.07.021) |
| Up and go | 1.4 s | 52 older adults with walking problems | **Study** [PMID 39593500](https://doi.org/10.1016/j.jbmt.2024.08.019) |
| Up and go | 3.0 s | 30 Thai older adults at high fall risk | **Study** [PMID 38948641](https://doi.org/10.5606/tftrd.2024.12725) |
| 4 m walk | 0.50 m/s | 164 US adults | **Study** [PMID 30092204](https://doi.org/10.1016/j.apmr.2018.06.031) |

- **Study.** The change people noticed as better was 2.5 stands, in 60 Iranian knee-arthritis patients after 4 weeks of physiotherapy. [PMID 36346362](https://doi.org/10.1080/09593985.2022.2143253)
- **Study.** Scores rose 0.5 to 0.8 of a stand from the first try to the second, from practice alone (PMID 35592902).
- Stands are whole numbers, so 2 sits inside the error and 3 is the first number outside it.
- **28 days, Judgement.** I found no guideline for it. Studies have used 4 weeks between tests, which shows it is workable, not that it is right.

**Against**
- Smaller errors are reported: 1.13 stands in multiple sclerosis ([PMID 35471847](https://doi.org/10.1080/09593985.2022.2070811)), and 1.63 stands and 0.81 s in older adults with incontinence ([PMID 42215563](https://doi.org/10.1038/s41598-026-53827-3)). Both retested one hour later, which flatters the result.
- A 2-second line will hide real changes in fit adults who finish in 7 to 9 seconds. It is also too small for frail adults.
- The app asks for as many stands "as is comfortable", not a best effort. Published figures may not fit that (**Judgement**).

**Risk if wrong:** Too loose: members are told they improved or declined because of chance. Too strict: a real decline reads "about the same". So never add "nothing to worry about".

**For the human clinician:** Is 3 stands, and 2 seconds for timed up and go, a fair line for "about the same" in this mixed adult group? Yes or no.

---

#### D. The likely error beside Fitness Age
**Lenses:** exercise physiology, measurement science.

**Today**
- `js/longevity.js:112-131` sets 5.70 and 5.14.
- `js/fit-ui-parts.js:76` shows them as "5.7" and "5.1", directly above a line citing Nauman 2017.
- The screen's estimate comes from `js/fitnessage.js`, the 2017 equation. `js/lg-core.js` imports the same copy.

**Which figure belongs to which equation**

| Figure (men / women) | Equation | Checked in |
|---|---|---|
| 5.70 / 5.14 | Nes 2011, fit 61% / 56% | Abstract, [PMID 21502897](https://doi.org/10.1249/MSS.0b013e31821d3f6f) |
| **5.88 / 5.37** | The 2017 equation, fit 0.58 / 0.52 | Full text of a 2025 HUNT paper that prints these figures beside the exact coefficients the app uses, [PMC12749760](https://doi.org/10.1038/s41598-025-29410-7) |

The same coefficients, credited to Nauman 2017, are also in [PMC6443896](https://doi.org/10.3389/fnbeh.2019.00053). [PMC6512140](https://doi.org/10.1161/JAHA.118.010293) prints them too.

**Recommendation**
1. Change `VO2_SEE` to `{ male: 5.88, female: 5.37 }`.
2. Correct the comment above it, which says the later error could not be found.
3. Update `tests/longevity-5of5.test.mjs:72`, which pins the old figures and PMID 21502897.
4. Replace the member line with: "In the Norwegian adults this sum was built from, about two in three lab results were within 5.9 mL/kg/min of the estimate. That is more than the gap between most neighbouring age groups. Your difference may be larger, especially if you are not from a similar background, are under 30 or over 74, or take medicine that slows your heart." (5.4 for women.)
5. Add beside repeat checks: "Small changes between checks may not be real."

**Does it describe the error members will see? No. It is probably too hopeful.**
- **Judgement (statistics).** It is one standard error, so about one person in three falls outside it. A 95% range is about ±11.5 (men) and ±10.5 (women).
- **Judgement (arithmetic).** Neighbouring group averages in `js/fitnessage.js` differ by about 2 to 5 mL/kg/min. One standard error can move someone by a whole age group or more.
- **Study.** It may be wrong in one direction for South Asian members. In 168 middle-aged UK men, White men had about **8 mL/kg/min higher** fitness than South Asian men with the same age, BMI, activity, smoking and pulse. That model used BMI, not waist, so 8 is not a correction to apply. It does suggest the app may **overestimate** fitness in South Asian men. [PMID 26694847](https://doi.org/10.1249/MSS.0000000000000836)
- **Study.** Change over time is weaker still. Across 27 such equations in 987 US adults, a median of only 56% were correctly classed as up, down or unchanged. [PMID 32458761](https://doi.org/10.1161/JAHA.119.015117)
- Home waist and pulse readings add error the figure does not include (**Judgement**).

**Against:** The numeric change is under 0.25, so few members would notice. The wording matters more than the number. The equation does predict death risk in Norwegians ([PMID 27866655](https://doi.org/10.1016/j.mayocp.2016.10.007)), but that is not accuracy for one person.

**Risk if wrong:** False comfort about fitness, mainly for South Asian members, or worry over a change that is only noise.

**For the human clinician:** Is it right to tell members the estimate may be less accurate for people who are not from a similar background to the Norwegian study group? Yes or no.

---

#### What I could not verify
- The Nauman 2017 full text. I read only its abstract, which does not give the error. 5.88/5.37 comes from the later HUNT paper above.
- The CDC's own site did not load, so I used a US state copy of the 2017 chair-stand sheet. I did not open the CDC timed up and go sheet or NICE's falls guidance.
- Any measurement-error study in South Asian or Gulf adults, or any with an untrained family helper using a stopwatch over 4 metres. I found none, but my search was not exhaustive.
- Any lab check of this exact equation in South Asian women or Gulf adults.
- The home study's printed error figures (PMID 38778868) do not match its own spread and reliability values, so I did not use them.
- I read the code but did not run the app.

#### Sources opened
According to PubMed, except the CDC sheet. Links are above.
- **Full text, read in whole or in the relevant parts:** PMC9523684, PMC6363908 (PMID 30092204), PMC11110522 (PMID 38778868), PMC10968134 (PMID 38534531, read through a page summary), PMC6443896, PMC6512140, PMC12749760.
- **Abstract only:** PMIDs 21502897, 27866655, 26694847, 32458761, 31491564, 39574258, 30623866, 22415358, 16696738, 26473759, 35138036, 35592902, 39593414, 33411043, 37477587, 39593500, 38948641, 36346362, 35471847, 42215563.
- **Page:** CDC STEADI 30-second chair stand, 2017, state copy.

## Review 2: blood pressure and under-18 results (questions 4, 5, 7)

This is an AI evidence review, not a clinical sign-off. I changed no files and ran no tests or app screens. App behaviour below is read from the code.

| Item | Recommendation | Confidence | Clinician must confirm before release? |
|---|---|---|---|
| A1. Very high BP in pregnancy | **Change**: pause at 160 or 110 | High on numbers; Moderate on the exercise pause | Yes |
| A2. Very high BP after a birth | **Change**: same numbers to 6 weeks; adult line plus a lower "contact a doctor" line to 12 months | High to 6 weeks; Low after | Yes |
| A3. Very high BP under 18 | **Change**: pause at 180 or 120, emergency care now | High on numbers; Moderate on the pause | Yes |
| B. When a clearance ends | **Change**: a "Yes" to symptoms must close exercise again | High on "Yes"; Moderate on the rest | Yes |
| C1. Hiding adult comments under 18 | **Keep** | Moderate | Yes |
| C2. Adult urgent cut-offs for teenagers | **Change**: keep as a minimum, add teenage same-day lines | High for glucose; Moderate for potassium; Low for the rest | Yes |

**Fix first:** the "Yes" that does not re-close exercise (B), pregnancy at 160/110 (A1), and glucose of 11.1 or more in a teenager (C2).

---

#### A. Very high blood pressure in three groups

**Today**
- `js/lg-core.js` `bpSafety` (from about line 390) returns the same "clinician" message for all three groups at any readable value. 118/76 and 195/125 get the same words. There is no symptom question and no hold.
- A "Yes" to symptoms is ignored for these groups. `tests/tw-bp.test.mjs` fixes this behaviour in place ("no adult tier at any value").
- `nextAction` only reacts when there is a hold, so the main screen still shows a routine next step.
- "Under 18" is checked first, so a pregnant 16-year-old gets the under-18 text, not the pregnancy text.
- **Moving into a group lifts an open hold.** An adult held at 195/125 who then records a pregnancy or birth loses the hold, because `hold` becomes false (`js/lg-model.js` `syncBpUrgent`).
- "After a birth" is a tick with no date and no end (`js/lifestage.js`). `js/maternal-urgent.js` counts breastfeeding as after a birth; `bpSafetyOf` does not.
- `BP_SYMPTOMS` (`js/lg-core.js:382`) leaves out severe headache, upper-belly pain, confusion and fits.

**Rules for all three groups (Judgement)**
1. Either number alone is enough ("or", not "and").
2. If two groups apply, use the stricter rule. Pregnancy and after-birth wording comes before under-18 wording.
3. Changing group or age never lifts an open hold.
4. Ask about symptoms at every reading at or above the group's lower line. Keep a permanent "I have symptoms now" button.
5. The first reading opens the hold. A lower repeat reading does not lift it; a clinician's clearance does.
6. An old or undated reading keeps its hold and asks for a new reading today. A "Yes" to symptoms now is an emergency whatever the date of the reading.

##### A1. Pregnancy

**Recommendation**

| Reading | Symptoms | Urgency | Exercise |
|---|---|---|---|
| 160+ top **or** 110+ bottom | None | Call the maternity unit now. Repeat within 15 minutes, but do not wait for it. If unreachable, go to an emergency department. | Pause |
| 140+ **or** 90+ | Any listed | Ambulance now | Pause |
| 140–159 **or** 90–109 | None | Speak to midwife or doctor today | Pause workouts until they advise; everyday walking is fine |
| Below 140/90 | Any listed | Existing maternal warning-sign route, at once | Existing maternal hold |
| Below 140/90 | None | Usual checks | No pause |

Ask about: severe headache; vision change; pain under the ribs or in the upper belly; chest pain; shortness of breath; sudden swelling of the face, hands or feet; vomiting; confusion; a fit; weakness, numbness or trouble speaking.

**Wording, 160 or 110 and above**
> "This blood pressure is very high for pregnancy. Call your maternity unit, midwife or doctor now, even if you feel well. Sit and rest, and measure again within 15 minutes, but do not wait for the second reading before you call. If you cannot reach them, go to an emergency department. Do not exercise until your maternity team says it is safe."

**Question**
> "Do you have any of these now: a severe headache, a change in vision, pain under your ribs or in your upper belly, chest pain, shortness of breath, sudden swelling of your face, hands or feet, vomiting, confusion, a fit, weakness, numbness or trouble speaking?"

**If "Yes" at 140 or 90 and above**
> "Call an ambulance now (998 in the UAE, 1122 in Pakistan). Say that you are pregnant and give your blood pressure reading. High blood pressure with these symptoms is an emergency. Do not wait to see if it settles."

**Wording, 140–159 or 90–109**
> "This blood pressure is high for pregnancy. Speak to your midwife or doctor today. Pause workouts until they tell you what is safe. Everyday walking is fine if you feel well. If you get a severe headache, a change in vision, pain under your ribs, chest pain, shortness of breath or sudden swelling, call an ambulance (998 in the UAE, 1122 in Pakistan)."

**Why**
- **Guideline:** the [American Heart Association pregnancy chart, 2025](https://www.heart.org/-/media/GRFW-Files/Know-Your-Risk/Maternal-Health/Pregnancy_Blood_Pressure_Categories.pdf?sc_lang=en) puts hypertension at 140 or 90, and severe at 160 or 110. Severe with no symptoms means call "immediately". Listed symptoms mean call the emergency number.
- **Guideline:** according to PubMed, ACOG Committee Opinion 767 asks for treatment within 30–60 minutes of confirmed severe hypertension, to lower stroke risk ([DOI](https://doi.org/10.1097/AOG.0000000000003075)).
- **Guideline (US state maternity-care algorithm):** the [Kansas algorithm](https://kansaspqc.kdhe.ks.gov/acute-hypertension-pregnancy-postpartum-algorithm) confirms 160/110 within 15 minutes and calls it an emergency whatever the symptoms.
- **Guideline:** the [Canadian pregnancy activity guideline page](https://csepguidelines.ca/guidelines/pregnancy/) lists pre-eclampsia and uncontrolled hypertension as reasons not to do moderate or hard exercise. Gestational hypertension means ask the care provider first.
- **Study:** South Asian women with overweight or obesity had a particularly raised risk of pre-eclampsia in a London cohort of 11,962 (PubMed, [DOI](https://doi.org/10.1161/HYPERTENSIONAHA.124.24394)).

**Against**
- **Study:** a systematic review found most pregnancy exercise bans rest on expert opinion, and that women with gestational hypertension may benefit from activity. Severe pre-eclampsia stayed on the list of real contraindications (PubMed, [DOI](https://doi.org/10.1136/bjsports-2020-102042)). So the 140–159 pause is the weaker part of this rule.
- **Study:** many home cuffs are not properly validated in pregnancy (PubMed, [DOI](https://doi.org/10.1161/HYPERTENSIONAHA.117.10295)). False alarms will happen. A normal reading must never cancel symptoms.

**Risk if wrong:** too loose risks stroke, fits, or harm to mother and baby. Too strict means an extra call and some missed exercise.

**For the human clinician:** Should 160 or 110 in pregnancy mean "call maternity now" and pause exercise, with 140–159 or 90–109 meaning "speak to them today" and pause workouts until they advise?

##### A2. After a birth

**Recommendation**
- **Birth to 6 weeks:** use the whole A1 table and symptom list.
- **6 weeks to 12 months:** 180 or 120 and above gives a hold and same-day doctor contact, as for adults. 160–179 or 110–119 means contact a doctor today. 140–159 or 90–109 means contact a doctor within a week. Any listed symptom at 140 or 90 and above is an emergency at any point.
- **After 12 months:** the ordinary adult rule.
- Ask for the date of birth of the baby. Until it is known, use the 0–6 week rule for as long as the tick is on.
- Treat breastfeeding with no birth date as "may have given birth recently" and ask for the date. Do not assume.

**Wording, 160 or 110 and above, birth to 6 weeks**
> "This blood pressure is very high after a birth. Call your maternity unit, midwife or doctor now, even if you feel well. Sit and rest, and measure again within 15 minutes, but do not wait for the second reading before you call. If you cannot reach them, go to an emergency department and say you have recently given birth. Do not exercise until a doctor says it is safe."

**If "Yes" to symptoms**
> "Call an ambulance now (998 in the UAE, 1122 in Pakistan). Say that you gave birth recently and give your blood pressure reading. High blood pressure with these symptoms is an emergency, even weeks after a birth."

**Wording, 140–159 or 90–109, birth to 6 weeks**
> "This blood pressure is high after a birth. Speak to your midwife or doctor today. Pause workouts until they tell you what is safe. If you get a severe headache, a change in vision, pain under your ribs, chest pain, shortness of breath or sudden swelling, call an ambulance (998 in the UAE, 1122 in Pakistan)."

**Wording, 6 weeks to 12 months**
> 160–179 or 110–119: "This blood pressure is high. Contact a doctor today and tell them when you gave birth."
> 140–159 or 90–109: "This blood pressure is high. Contact a doctor within a week and tell them when you gave birth."
> 180 or 120 and above: use the adult text, and add "Tell them when you gave birth."

**Why**
- **Guideline:** ACOG 767 (above) covers the period after birth as well as pregnancy. The Kansas algorithm uses up to 6 weeks.
- **Reference text:** the [MSD Manual](https://www.msdmanuals.com/professional/gynecology-and-obstetrics/antenatal-complications/preeclampsia-and-eclampsia) says most cases start within 4 days, sometimes up to 6 weeks.
- **Study (review):** most delayed cases appear within 7–10 days, usually with headache (PubMed, [DOI](https://doi.org/10.1016/j.ajog.2020.10.027)).
- **Study:** first strokes were about 9 times more frequent around delivery and 3 times more frequent in the first 6 weeks, in 2 million women in England. The absolute risk was low (PubMed, [DOI](https://doi.org/10.1161/JAHA.116.004601)).
- **Judgement:** the 6-week to 12-month tier, its numbers and its time frames.

**Against:** a hard change at 6 weeks is artificial. One rule to 12 months would be simpler, but I found no source for using 160/110 as an emergency line that long.

**Risk if wrong:** too loose misses pre-eclampsia after discharge, when nobody is checking. Too strict sends some women with ordinary long-term hypertension to urgent care.

**For the human clinician:** Is 6 weeks the right end for the 160/110 emergency line, with the adult line and symptom rule carrying on to 12 months?

##### A3. Under 18 (13–17 in this app)

**Recommendation**

| Reading | Symptoms | Urgency | Exercise |
|---|---|---|---|
| 180+ **or** 120+ | None | Emergency department now, with an adult. Repeat after 5 minutes without delaying. | Pause |
| 140+ **or** 90+ | Any listed | Ambulance now | Pause |
| 160–179 **or** 100–119 | None | Doctor today or tomorrow | No full pause; no heavy lifting until seen |
| 140–159 **or** 90–99 | None | Doctor within one week | No full pause; no heavy lifting until seen |
| 130–139 **or** 80–89 | None | Mention at a routine visit | No pause |

Ask about: severe headache; vomiting; blurred vision or vision change; confusion or unusual sleepiness; a fit; chest pain; shortness of breath; weakness, numbness or trouble speaking.

**Wording, 180 or 120 and above**
> "This blood pressure is very high for someone your age. Tell a parent or another adult you trust now, and go to an emergency department with them, even if you feel well. Sit and rest, and measure again after five minutes, but do not let that delay you. Do not exercise until a doctor says it is safe."

**If "Yes" at 140 or 90 and above**
> "Call an ambulance now (998 in the UAE, 1122 in Pakistan) and tell an adult near you. High blood pressure with these symptoms is an emergency."

**Wording, 160–179 or 100–119**
> "This blood pressure is high for someone your age. Tell a parent or another adult you trust, and see a doctor today or tomorrow. Do not lift heavy weights until then."

**Wording, 140–159 or 90–99**
> "This blood pressure is high for someone your age. Sit quietly for five minutes and measure again. Tell a parent or another adult you trust, and see a doctor within a week. Do not lift heavy weights until then."

**Why**
- **Guideline:** the [AAFP summary of the American Academy of Pediatrics guideline](https://www.aafp.org/pubs/afp/issues/2018/1015/p486.html) sets stage 2 at 140/90 from age 13. Adolescents above 180/120 should be "referred for emergency care". This is stricter than the app's adult "contact a doctor today". Guideline record: PubMed, [DOI](https://doi.org/10.1542/peds.2017-1904), abstract only.
- **Guideline:** [Royal Children's Hospital Melbourne](https://www.rch.org.au/clinicalguide/guideline_index/Hypertension_in_children_and_adolescents) uses the same bands and lists the red-flag symptoms above.
- **Reference text:** the [MSD Manual](https://www.msdmanuals.com/professional/pediatrics/hypertension-in-children/acute-severe-hypertension-in-children) says children with sudden kidney disease can become ill at lower readings. That is why symptoms count from 140/90.
- **Guideline:** the [AAFP summary of the 2010 paediatric sports policy](https://www.aafp.org/afp/2010/1115/p1285.html) gives one week for review without symptoms, and no high-static sport at stage 2 until controlled.
- **Judgement:** the 160/100 "today or tomorrow" step, and using "180 or more" rather than "above 180" to match the adult rule.

**Against**
- **Guideline:** the [2025 AHA/ACC sports statement](https://doi.org/10.1161/CIR.0000000000001297) says competitive sport is reasonable with stage 1 or 2 hypertension under close follow-up. It stops sport only for a hypertensive emergency with organ damage. That is why I do not advise a full pause at 140/90. The 2010 policy may be retired: a search result said so, but I did not confirm it.

**Risk if wrong:** too loose misses kidney, heart or hormone disease, which is more often behind very high readings in the young. Too strict causes fear, often from a wrong cuff size or nerves.

**For the human clinician:** Should a 13–17-year-old at 180 or 120 and above, with no symptoms, be sent to emergency care now with an adult and have exercise paused?

---

#### B. When a doctor's clearance ends

**Today**
- The key is date plus the two numbers (`js/lg-model.js` `syncBpUrgent`). Symptoms are not in it. After a clearance, a later "Yes" shows the emergency text but exercise stays open.
- Once "No" is answered, the question disappears, so a member cannot report symptoms that start later.
- `bpSafety` ignores "Yes" when the reading is more than 7 days old or undated.
- A same-day repeat with identical numbers does not count as a new reading.
- A newer reading just under the line, such as 178/118, lifts the hold even after a "Yes".
- `clearByDoctor` (`js/exercise-safety.js:102`) clears every open hold at once. A clearance for a knee also clears blood pressure. The clearance has no end.

**Recommendation: yes, exercise must close again.**

**These end a clearance**
1. Any "Yes" to emergency symptoms, whatever the reading's date. Treat it as a new event with its own time. Always.
2. A new reading at or above the member's line, including identical numbers on a new measurement.
3. A new pregnancy, a new birth, or a group change that puts the saved reading at or above the new line.
4. Any new urgent hold, for that hold only.
5. The member taking the clearance back, or saying a doctor has now told them not to exercise.

**These do not end it**
- Restarting the app, a new day, a sync, or a time-zone change.
- Answering "No", or leaving the question blank.
- A lower reading.
- Correcting an unrelated field. Correcting a typing error in the same reading ends it only if the corrected numbers are at or above the line and higher than those cleared.

**Time limit:** no automatic closing by date. After 7 days with no new reading, ask for one, and repeat weekly. Do not close exercise only because the member did not reply.

**Other rules**
- After a "Yes", a lower reading must not lift the hold. Only a new clearance dated after the "Yes" does.
- For a severe adult reading without symptoms, a lower repeat may lift the hold, but keep the advice to contact a doctor. For pregnancy, after a birth and under 18, it does not.
- Clear one hold at a time, and name it on the screen.
- If symptoms were tapped by mistake, offer "I tapped Yes by mistake" with a confirmation. Restore the earlier state only if nothing else changed.

**Wording when "Yes" follows a clearance**
> Keep the emergency text, then add: "Your earlier clearance was given before these symptoms. Exercise is paused again until a doctor has seen you for them."

**Wording for the clearance screen**
> "Only confirm this if a doctor has seen this blood pressure reading and told you it is safe to exercise. If you get symptoms or another very high reading, exercise will pause again."

**Weekly prompt**
> "Your last blood pressure reading was very high. Please measure again today."

**Why**
- **Guideline:** the AHA/ACC statement above says no competitive sport in a hypertensive emergency until pressure is controlled. New symptoms change a severe reading into a possible emergency. The doctor's earlier view did not cover them.
- **Judgement:** every other ending rule, and the 7-day prompt. I found no guideline on how long an app-recorded clearance should last.

**Against:** **Study:** in 58,535 clinic patients with very high readings, serious events in the following week were rare, and sending them to hospital did not lower events (PubMed, [DOI](https://doi.org/10.1001/jamainternmed.2016.1509)). This supports no fixed expiry. It excluded pregnant women and those referred to hospital for symptoms, so it does not weaken the "Yes" rule.

**Risk if wrong:** too loose lets someone train during a stroke, heart attack or aortic tear. Too strict makes people stop reporting symptoms, or tap "cleared" without seeing a doctor.

**For the human clinician:** Should any new "Yes" to emergency symptoms cancel an earlier clearance, with no fixed expiry date for a clearance otherwise?

---

#### C. Under 18s and lab results

**Today**
- The gate is not in the three files named in the brief. It is in `js/bloods-age.js`, `js/bloods-ui.js:165` and `:230`, and `js/doctor-summary.js:32–62`.
- `js/doctor-summary.js` blanks "review" comments for under 18s, keeps urgent text, and still shows the lab's own printed range.
- From the code, an under-18 may never reach that summary. It is opened from the reports card, which the under-18 page does not draw. That page lists name, value and date only.
- **Same-day messages are lost.** The under-18 page shows only the "urgent" banner. These vanish: potassium 6.0–6.4 ("contact a doctor today"), low glucose with diabetes, eGFR 15–29, and ALT or AST over 5 times the limit.
- **Glucose 11.1–22 is not flagged as possible diabetes.** Fasting glucose above 11 gives only a general training hold. Random glucose gives nothing.
- Two age checks differ. `bloods-age.js` counts the age forward; `doctor-summary.js` and `bpSafetyOf` use the saved age. Someone who turned 18 can be treated as a minor in one place and an adult in another.
- `js/askqk.js:112–125` has no under-18 check and can say "typical adult range". I did not confirm a teenager can reach it.

**Recommendation**
1. **Keep** hiding adult comments and plan ideas.
2. **Keep** every adult urgent line as a minimum.
3. **Add** these lines for ages 13–17.

| Result | Adult urgent line today | Add for under 18 | Basis |
|---|---|---|---|
| Glucose, no known diabetes | Above 22 | Random 11.1+ or fasting 7.0+: **same day** | Guideline |
| Glucose, known diabetes | Below 3.0 or above 22 | Bring back the existing low-glucose message below 3.9; no new-diabetes message | Judgement |
| Potassium, high | 6.5+ | 6.0–6.4: **same day** | Guideline for "above 6.0"; the 6.0 start is Judgement |
| Potassium, low | Below 2.5 | Below 3.0: same day | Guideline (eating disorders) |
| Sodium | Below 120 or above 160 | Below 130 or above 155: same day | Below 130 Guideline (eating disorders); above 155 Judgement |
| Calcium | Below 1.6 or above 3.5 | Above 3.1: same day | Judgement, from a survey |
| Platelets | Below 20 | Below 50: same day | Judgement, from a survey |
| White cells | None | Below 2.0 or above 40: same day | Judgement, from a survey |
| eGFR | Below 15 | Below 30: same day; 30–59: doctor within a week | Judgement |
| ALT or AST | None | Over 5 times the lab's limit: doctor within 1–2 days | Judgement |

4. For any result outside the lab's printed range, show: "Outside the range printed by your lab. Ask your doctor what this means at your age." Do not say high or low risk.
5. Use one shared age check everywhere.

**Wording, glucose**
> "This glucose result is high and needs checking today. Tell a parent or another adult you trust, and see a doctor or go to an emergency department today. Do not wait for another blood test. If you are being sick, breathing fast, have belly pain, or feel very sleepy or confused, call an ambulance (998 in the UAE, 1122 in Pakistan)."

**Wording, other same-day results**
> "This result needs a doctor today. Tell a parent or another adult you trust, and contact a doctor now to ask if it needs repeating. If you feel faint, very weak, confused, or have chest pain or an uneven heartbeat, call an ambulance (998 in the UAE, 1122 in Pakistan)."

**Where adult cut-offs may miss a problem**
- Glucose is the most serious gap. Low potassium, low sodium, platelets and white cells follow.
- **eGFR:** the adult formula can read too high in the young, so a true problem can look milder.

**Where adult ranges may falsely alarm**
- **ALP** rises with normal bone growth. Creatinine, haemoglobin and ferritin also differ by age and sex. These are general knowledge (**Judgement**); I did not open a source. Hiding adult comments here is right.
- **High potassium** can come from a damaged sample. The message should ask about a repeat, but not delay the call.
- At the urgent lines themselves, I found no result where the adult cut-off would clearly alarm a healthy teenager.

**Why**
- **Guideline (local NHS pathway quoting NICE NG18):** [East and North Hertfordshire, 2025](https://www.enherts-tr.nhs.uk/wp-content/uploads/2025/05/CYPD-NDD-GP-Referral-Pathway-2025-2.pdf) requires same-day care at random 11.1 or fasting 7.0 in a young person with symptoms. It says a next-day fasting test or HbA1c has no place. About 25% are found only once in ketoacidosis. Applying this without asking about symptoms is **Judgement**.
- **Guideline:** [Royal Children's Hospital, potassium](https://rch.org.au/clinicalguide/guideline_index/Hyperkalaemia) calls 6.1–7.0 moderate and asks for heart monitoring.
- **Guideline:** [Royal Children's Hospital, eating disorders](https://www.rch.org.au/clinicalguide/guideline_index/Management_of_Eating_Disorders_in_the_Emergency_Department/) lists potassium below 3.0, sodium below 130 and glucose below 3.0 as red flags. This matters in an app about body shape and training. The page extract did not clearly label its columns, so check this table directly.
- **Study:** US children's hospitals phoned doctors at average limits of potassium 2.8 and 6.4, sodium 121 and 156, calcium 1.62 and 3.17, platelets 53, and white cells 2.1 and 42.9 (PubMed PMID [1881742](https://pubmed.ncbi.nlm.nih.gov/1881742/); no DOI in the record). It is old and reflects hospital practice, not outcomes.
- **Study:** in 53 young people with type 1 diabetes, the adult CKD-EPI formula was off by about 26 mL/min; a children's formula was close to correct (PubMed, [DOI](https://doi.org/10.1016/j.jdiacomp.2021.108081)). It is small, and all had normal kidney function.

**Against:** more messages may frighten a teenager alone at home, and an old result may no longer matter. Use the recent-sample wording only for recent samples. For older ones, say "tell your doctor about this result".

**Risk if wrong:** too loose may miss new type 1 diabetes, which can become life-threatening within days. Too strict means a same-day visit for a spoiled sample.

**For the human clinician:** For ages 13–17 without known diabetes, should random glucose of 11.1 or more, or fasting 7.0 or more, trigger "see a doctor today" even if no symptoms are recorded?

---

#### What I could not verify
- **NICE pages** (NG133, QS35, NG18) refused access. NG18 is quoted only through the NHS pathway. Compare NG133 with A1 and A2 before release.
- **CDC "Hear Her"** did not load. The "up to one year" support came only from a search result, so the 12-month limit is Judgement.
- The full AAP 2017 guideline, ACOG exercise opinion 804 and the full 2025 AHA/ACC blood pressure guideline were not readable. I used summaries or abstracts.
- CR233 eating-disorder thresholds were not in the annexe I opened.
- I did not look for UAE or Pakistan national guidance, and found no Gulf-specific data on these thresholds.
- I did not check every screen that reads blood results for under 18s: `js/hormones-ui.js`, `js/hair-ui.js`, `js/suppcheck-ui.js` and `js/bloodimport-ui.js` need checking.
- The tests in `tests/tw-bp.test.mjs` that fix today's behaviour will need changing if A or B is accepted.

#### Sources opened
**Full page or document**
- [AHA pregnancy blood pressure chart, 2025](https://www.heart.org/-/media/GRFW-Files/Know-Your-Risk/Maternal-Health/Pregnancy_Blood_Pressure_Categories.pdf?sc_lang=en)
- [Kansas pregnancy and postpartum algorithm](https://kansaspqc.kdhe.ks.gov/acute-hypertension-pregnancy-postpartum-algorithm) (first three pages)
- [Canadian pregnancy activity guideline](https://csepguidelines.ca/guidelines/pregnancy/)
- [NHS pre-eclampsia](https://www.nhs.uk/conditions/pre-eclampsia/) (used for the symptom list; it says such symptoms need checking straight away, and that it can start days or weeks after birth)
- [MSD pre-eclampsia](https://www.msdmanuals.com/professional/gynecology-and-obstetrics/antenatal-complications/preeclampsia-and-eclampsia)
- [MSD severe hypertension in children](https://www.msdmanuals.com/professional/pediatrics/hypertension-in-children/acute-severe-hypertension-in-children)
- Royal Children's Hospital: [hypertension](https://www.rch.org.au/clinicalguide/guideline_index/Hypertension_in_children_and_adolescents), [potassium](https://rch.org.au/clinicalguide/guideline_index/Hyperkalaemia), [eating disorders](https://www.rch.org.au/clinicalguide/guideline_index/Management_of_Eating_Disorders_in_the_Emergency_Department/)
- AAFP summaries: [2018](https://www.aafp.org/pubs/afp/issues/2018/1015/p486.html), [2010](https://www.aafp.org/afp/2010/1115/p1285.html)
- [East and North Hertfordshire diabetes pathway](https://www.enherts-tr.nhs.uk/wp-content/uploads/2025/05/CYPD-NDD-GP-Referral-Pathway-2025-2.pdf)

**Hypertension section only**
- AHA/ACC sports statement 2025, [author manuscript](https://openaccess.sgul.ac.uk/id/eprint/118428/1/Clinical%20Considerations%20for%20Competitive%20Sports%20Participation%20for%20Athletes%20With%20Cardiovascular%20Abnormalities%20A%20Scientific%20Sta.pdf), [DOI](https://doi.org/10.1161/CIR.0000000000001297)

**Abstract only, from PubMed**
- [ACOG 767](https://doi.org/10.1097/AOG.0000000000003075)
- [AAP 2017](https://doi.org/10.1542/peds.2017-1904)
- [Postpartum pre-eclampsia review](https://doi.org/10.1016/j.ajog.2020.10.027)
- [Stroke cohort, England](https://doi.org/10.1161/JAHA.116.004601)
- [Pregnancy exercise contraindications review](https://doi.org/10.1136/bjsports-2020-102042)
- [Cuff accuracy in pregnancy](https://doi.org/10.1161/HYPERTENSIONAHA.117.10295)
- [Pre-eclampsia and weight, London](https://doi.org/10.1161/HYPERTENSIONAHA.124.24394)
- [Very high readings in clinics](https://doi.org/10.1001/jamainternmed.2016.1509)
- [eGFR formulas in young people](https://doi.org/10.1016/j.jdiacomp.2021.108081)
- [Children's hospital critical limits, PMID 1881742](https://pubmed.ncbi.nlm.nih.gov/1881742/)

Searches did not name the app, its owner or any member. Besides the agent's listed tools, I used the shell only to read files and to extract text from PDFs I had opened.

