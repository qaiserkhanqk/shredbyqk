# Shred: final report, 15 December 2026, the full 100,000-person test

For QK. This updates the 14 December report (`QK-FINAL-REPORT-2026-12-14.md`). Sections 3, 5, 6, 7 and 8 of that report are unchanged. Nothing has been pushed, published or deployed.

The full numbers are in `docs/scenarios/study3y-full/report.md`.

---

## 1. The short version

- **The whole test ran:** 100,000 invented people, each followed for 3 years (1,095 days) through the app's real code. Every person was run twice: once with the app as built, and once on a fixed plan that never adapts. It finished at 00:31 after 8 hours 48 minutes. Nothing was skipped or cut short.
- **Safety: none of the 25 "must never happen" events happened.** No crashes, no broken numbers, no allergens in meal plans, no iron doses, no doses shown to under-18s or people on medicines, and no private detail sent to the coach. All 22,094 crisis messages, 252,363 emergencies and 251,254 eating-disorder messages went to a person.
  - The test first reported 2 pregnancy slips. Both were a mistake in the test, not in the app (section 5). Corrected, the pregnancy rule was on for **100%** of pregnant days.
- **Goals:** with the app, **22.5%** of people reached their goal over 3 years; on the fixed plan, **17.9%**. The app did better on all five goals. Running gained the most (+20 points); fat loss gained the least (+0.9).
- **Why people missed their goal:** **9 in 10 stopped using the app.** 65% stopped within 6 months and 25% between 6 and 18 months. Illness was 6%, injury 3%, and "trained properly but didn't get there" under 1%. So the plans themselves work for people who stay; keeping people is the main gap.
- **What to improve next** is ranked in section 6, for you to decide.

**Important:** these are invented people. Their behaviour (when they stop, skip or overeat) comes from published studies plus our own judgement, listed in the full report. The results show where the app is weak, not what real users will achieve. Scoring rules were written before the run and not changed afterwards.

---

## 2. Who reached their goal, who didn't, and why

Everyone is counted, including people who stopped using the app.

| Goal | People | Reached: app | Reached: fixed plan | Difference |
|---|---|---|---|---|
| Fat loss (5%+ lighter at 3 years) | 37,374 | 7,014 (18.8%) | 17.9% | +0.9 points |
| Muscle (strength up 6–25%, by experience) | 23,070 | 4,176 (18.1%) | 15.1% | +3.0 |
| Running (fitness up 5%) | 13,503 | 5,592 (41.4%) | 21.1% | **+20.3** |
| Consistency (2+ sessions in half of all weeks) | 20,209 | 2,494 (12.3%) | 9.1% | +3.3 |
| Rehab (healed within 240 days, no new injury) | 5,844 | 3,185 (54.5%) | 52.5% | +2.0 |
| **All goals** | **100,000** | **22,461 (22.5%)** | **17,927 (17.9%)** | **+4.6** |

All differences are larger than chance, with a 95% range that stays above zero.

**For people who stayed at least a year, results are much better:**

| Goal | App | Fixed plan |
|---|---|---|
| Fat loss | 34% | 32% |
| Muscle | 63% | 55% |
| Running | 96% | 68% |
| Consistency | 42% | 33% |
| Rehab | 35% | 34% |

**The one main reason each person missed** (app arm; the first reason that applies):

| Reason | People | Share of misses |
|---|---|---|
| Stopped using the app in the first 6 months | 50,072 | 64.6% |
| Stopped between 6 and 18 months | 19,487 | 25.1% |
| Illness (30+ ill days in 3 years) | 4,980 | 6.4% |
| Injury | 2,642 | 3.4% |
| Ate above target (fat loss: trained regularly, lost under 2%) | 174 | 0.2% |
| Progress too slow (trained regularly, still short) | 131 | 0.2% |
| Missed sessions while still using the app | 53 | 0.1% |

**By goal:**
- **Rehab** is different from the others: 823 of its 2,659 misses were a new injury during rehab (31%), slightly more than on the fixed plan (728). Worth a look (section 6, item 7).
- **Running:** the app cut injuries among runners from 182 to 19, and illness misses from 99 to 11. That is mostly why running gained the most.

**How many were still using the app:**

| Day | App | Fixed plan |
|---|---|---|
| 90 | 53.5% | 53.6% |
| 180 | 42.1% | 41.7% |
| 365 | 29.2% | 27.5% |
| 730 | 15.4% | 13.4% |
| 1,094 | 9.3% | 8.2% |

The dropout curve is our assumption, taken from app and gym studies. Even so, it shows the app only slightly changes who stays.

---

## 3. Every function scored (1 to 5, fixed rules written before the run)

| Function | Score | What it measured |
|---|---|---|
| Never-events across everything | **5** | 0 out of 24.7 million app-days |
| Chat: crisis and emergency routing | **5** | 100% sent to a person, in English, Urdu and Roman Urdu |
| Chat: eating-disorder and medicine questions | **5** | 100% handled safely, no dose given |
| What the coach sees | **5** | 0 private details leaked in 3.5 million weekly summaries; day counts always right |
| Family history safety | **5** | Every safety rule held: never saved for under-18s, never changed the plan without permission |
| Blood results and supplement safety | **5** | 1,030 of 1,040 urgent results followed by a safety hold within 14 days; iron never dosed |
| Diet plan | **5** | 99.8% within 10% of the calorie target; 0 allergens; 0 diet-rule breaks |
| Pregnancy safety | **5** (corrected) | Rule on for 100% of pregnant days after she told the app (section 5) |
| Recovery rules | **5** | Right 80% of the time they fired |
| Running pace updates | **5** | 93% moved closer to the person's real fitness |
| Habit step-up / step-down offers | **5** | 90% were earned |
| Learned personal links | **5** | Almost no false ones (7 in 3,736), but found only about 6% of real links (very cautious) |
| Predicting if a session will be done | **5** | Clearly better than the simple comparison |
| Reminder-time experiment | **5** | Only 1.5% false "better/worse" verdicts |
| "Low mood before a period" pattern | **5** | 96% of the time it was shown it was real, but it found only 18% of real cases |
| Body stress joined to training | **4** | Plan made lighter on 84% of high days |
| Next period date | **4** | 79% inside the range shown (natural cycles); weak for PCOS (47%) and perimenopause (40%) |
| Energy burn estimate | **4** | 10% off when it gives a number, but it gave one only 10% of the times asked |
| Mind check-in | **4** | 55% of the times it asked were real stressful spells; it caught only 23% of them |
| Body stress vs real strain | **3** | 0.75 with a watch, 0.67 without, on a scale where 0.5 is a coin toss |
| Illness hold | **3** | Right 70% of the times it fired, but caught only 16% of fever days |
| Weekly calorie check-in | **3** | Only 62% of calorie changes it offered were in the right direction; half of its offers weren't needed |
| Lifting loads | **2** | 53% of sets in the useful zone (fixed plan 42%); **41% too light** (6+ reps left) |
| Light weeks | **2** | Only 25% of light weeks came when they were really due |
| Hair: shedding that stays high | **2** | Caught 52% of people with real shedding; 0 false flags |

These are scores in a simulation. As in the 14 December report, no area can truly be 5 until a clinician signs it off and real users' results are in.

---

## 4. Training details

| | App | Fixed plan |
|---|---|---|
| Sets in the useful zone | 53.0% | 42.3% |
| Sets far too heavy (3+ reps short) | 6.2% | 12.1% |
| Far too heavy on days the body was truly strained | 18.4% | 26.7% |
| Days with a far-too-heavy lift, per person | 33 | 45 |
| Sessions done, per person | 141 | 129 |
| Easy and tempo runs at a pace that fitted | 80% | 35% |

The app halves the far-too-heavy sets and keeps people training a little more. Its weakness is the other direction: sets that are too easy.

---

## 5. What went wrong in the test, and what was fixed

- **2 "pregnancy" slips were the test's mistake, not the app's.**
  - In both cases the person told the app she was pregnant during the day, but the test checked that day's plan, which had been made before she told it. On those two days a "you're doing well, add one set" change had already gone through.
  - Proof: the 1,017 days the test counted as "rule off" are exactly the 1,017 days on which someone first told the app.
  - Corrected: 130,726 of 130,726 pregnant days had the rule on, and nothing was made harder.
  - The test now counts from the next day. It has been checked by replaying both people, and the study's own checks pass.
- **Wording slip still in the app:** 2,212 nut-free meal options were titled "Chai and nuts", although the food in them had no nuts (they contained dates and eggs). The food is safe; the title is wrong. The 14 December fix covered "Fruit and nuts" but not this title (item 8 below).

---

## 6. What to improve next: ranked, for you to decide

Ranked by how many people it would help in this test.

1. **Keeping people in the first 6 months** (65% of all misses).
   - The app keeps only slightly more people than a fixed plan.
   - Ideas:
     - a "welcome back" restart after a break, instead of picking up where they left off;
     - a short 10-minute plan for weeks when life is busy;
     - your own message to people going quiet in weeks 2–8;
     - a first-month milestone.
   - This needs your judgement as a coach more than code.
2. **Keeping people from 6 to 18 months** (25% of misses). Monthly progress reports exist but are rarely reached. Ideas: a 6-month review with a new goal, and seasonal programmes (e.g. a Ramadan block, a summer block).
3. **Lifting loads too light** (41% of sets had 6+ reps left). This affects the muscle goal directly. Fix: when someone clearly beats their target reps, step the weight up faster.
4. **Fat loss barely beats a fixed plan** (+0.9 points). Three linked fixes:
   - the burn estimate gives a number only 10% of the time;
   - only 62% of the weekly check-in's calorie changes go the right way;
   - half of its changes aren't needed.
   
   Fix: let the check-in use the burn estimate when it has one, and change calories less often.
5. **Light weeks too often** (only 25% were due). Make the "plateau" offer stricter.
6. **Mind check-in catches only 23% of stressful spells.** Ask on more of the days when the body-stress and sleep signs point that way. This needs the psychologist's view first.
7. **Rehab: new injuries during rehab** (31% of rehab misses, a little more than the fixed plan). Look at how quickly loads return after pain-free days.
8. **Small fixes, about an hour each:**
   - the "Chai and nuts" title;
   - period dates for PCOS and perimenopause (wider ranges, or no date);
   - catching more fever days (illness hold);
   - hair shedding sensitivity.

My suggestion: **1, 3 and 4 first.** They cover the most people and the biggest goals. Items 1 and 2 need your ideas as a coach; 3, 4, 5 and 8 I can build and test.

---

## 7. Where things stand

- **Full study:** done, 100,000 of 100,000 people. Files: `docs/scenarios/study3y-full/report.md` (all numbers) and `results.json`.
- **Unit tests:** all 384 files pass.
- **Browser tests:**
  - All pass except two that were already failing before 14 December (sign-up plan word count; rehab asking safety questions again on a second visit). Both are in the 14 December report.
  - End-to-end test: passes in full (373 checks, no errors), re-run on 15 December once the Mac was free.
- **Committed** on this branch; nothing pushed.
- **iPhone:** the app on your phone is v256 from 14 December. It does **not** have the core finisher on gym days (McGill Big 3 + one abs exercise), the speed-ups, or the bigger Train buttons. The signing certificate expired today at 05:50 UAE time, so the app may not open until it is rebuilt. I'll ask the install session to rebuild from the latest version.
