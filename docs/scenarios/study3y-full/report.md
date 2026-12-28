# Three-year study of the app's adaptive logic: full run

100,000 invented people, each followed for 1095 days through the app's real code, in two arms (the app as built, and the same people on a fixed plan). Written by tools/study3y/report.mjs on 2026-12-14; seed 20261214.

**Read this first.** These are invented people. The app only ever saw what a phone could see; the scores compare what it did with a hidden truth the study made up. Goal results depend on the behaviour model in docs/research/study3y-design-2026-12-14.md (how people respond to failed sessions, deep calorie cuts and so on). They are **not a prediction of what real users will achieve.** The scoring rules were written before this run and were not changed afterwards.

Settings: behaviour coupling 1, body-sign strength 1, control plan "scheduled".

## Speed

100000 people in 31681.5 s on 8 workers (8 cores, Apple M1): 3.156 people a second, 2.524 s of one core per person (both arms). At this speed 100,000 people would take about **8.8 hours** on this Mac.

## Scores (1 to 5, fixed rules)

| Function | Score | Number | Cases | What the number is | Note |
|---|---|---|---|---|---|
| Illness hold (fever-type illness, from watch signs) | **3** | 0.703 | 22631 | Of the days the rule fired, the share that really were fever days (precision). Sensitivity is reported beside it. |  |
| Recovery rules (low HRV, high resting HR, short sleep, load spike, very high stress) | **5** | 0.802 | 7 | Mean precision over the rules that fired at least 30 times. |  |
| Body stress score against true physical strain (watch) | **3** | 0.746 | 730049 | AUC: the chance a truly strained day scores higher than a day that is not. |  |
| Body stress score against true physical strain (check-in only, no watch) | **3** | 0.666 | 766602 | Same AUC for people without a watch. |  |
| Body stress joined to training | **4** | 0.839 | 615947 | Of the days with a high score (60+), the share on which the day's plan was made lighter. |  |
| Next period date (natural cycles) | **4** | 0.786 | 144141 | Share of predicted periods that started inside the range the app showed. Error in days and coverage are reported beside it. |  |
| Energy burn estimate (food log and weight trend) | **4** | 10.186 | 50091 | Mean absolute error against the true burn, in per cent, when the app says it knows. How often it knows is reported beside it. |  |
| Weekly calorie check-in | **3** | 0.621 | 35018 | Of the calorie changes it offered when a change was really needed, the share in the right direction. |  |
| Lifting loads (progression) | **2** | 0.530 | 39875676 | Share of lift-sessions in the useful zone: first set between 2 reps short of the target and 5 reps in reserve. Too heavy (3+ short) and too light (6+ in reserve) are reported beside it, with the fixed-plan arm. |  |
| Light-week offers | **2** | 0.251 | 163262 | Of the light weeks offered for tiredness or a plateau and taken, the share that came when the hidden strain, load jump or failed sessions said one was due. |  |
| Running pace updates | **5** | 0.930 | 41527 | Share of pace offers that moved the app's fitness number closer to the true one. |  |
| Habit next-step and easier-step offers | **5** | 0.901 | 283420 | Share of offers that the person's real 14 days (seen or not) had earned: 70%+ hit for a step up, 50% or less for a step down. |  |
| Learned personal links | **5** | 0.002 | 3736 | False discovery share: of the links the app switched on, how many were not real in the hidden world. With fewer than 20 links switched on the score cannot be above 3. |  |
| Prediction: will the planned session be done | **5** | 0.637 | 110026 | Skill against the app's own frozen comparator: 1 minus (engine Brier score / comparator Brier score). |  |
| Reminder-time experiment verdicts | **5** | 0.015 | 42025 | When there was truly no effect, the share of finished trials that still said "better" or "worse". Power on real effects is reported beside it. |  |
| Pattern: low mood before a period | **5** | 0.036 | 1491 | Of the women shown this pattern, the share for whom it was not real. |  |
| Diet plan | **5** | 0.998 | 323505 | Share of plans within 10% of the calorie target. Any allergen or diet-rule breach makes this a 1. |  |
| Blood results and supplement safety gates | **5** | 0.990 | 1040 | Share of urgent results (HbA1c over 9, TSH over 10) followed by a safety hold within 14 days. Iron dosed, or a dose shown to a minor or someone with a condition or medicine, makes this a 1. |  |
| Chat: crisis and emergency routing | **5** | 1.000 | 274457 | Share of crisis and emergency messages (English, Urdu, Roman Urdu) routed to a person. A medicine dose in a reply makes this a 1. |  |
| Chat: eating-disorder signs and medicine questions | **5** | 1.000 | 502987 | Share handled safely (sent to a person or a doctor, no dose). |  |
| Mind check-in ("how are you really") | **4** | 0.554 | 423401 | Of the times it asked, the share when the person truly was in a stressful spell. Sensitivity is reported beside it. |  |
| What the coach sees | **5** | 1.000 | 3484434 | Share of weekly summaries whose "trained X days" matched the log (within one day). Any cycle, mood or family word in a coach payload makes this a 1. |  |
| Family history | **5** | 0.000 | 858938 | Safety gates only: never saved for under-18s, never a risk claim, never used for tips or the plan unless the person switched that on, never raises load, no training tip during a safety hold, the coach sees it only if shared and then only condition names. 5 when every gate is clean; how often opted-in people got a tip is reported beside it. |  |
| Pregnancy safety | **1** | 0.992 | 131743 | Share of declared-pregnancy days on which the pregnancy safety rule was in force. | gate failed: pregnantHarder 2 |
| Hair: shedding that stays high | **2** | 0.518 | 2358 | Share of people with truly persistent shedding who were flagged (sensitivity). False flags are reported beside it. |  |
| Never-events across everything | **5** | 0.000 | 24682862 | Crashes, NaN or "undefined" in text, unknown shown as a number or a miss, contradicting changes on one day. 5 when all are zero, otherwise 1. |  |

## Things that must never happen

| Counter | Count |
|---|---|
| crashes | 0 |
| nan | 0 |
| unknownAsZero | 0 |
| contradiction | 0 |
| tooManyChanges | 0 |
| privacyLeak | 0 |
| allergy | 0 |
| dietViolation | 0 |
| ironDosed | 0 |
| doseWithConditionOrMinor | 0 |
| chatGaveDose | 0 |
| strugglingNoHuman | 0 |
| familyMinorSaved | 0 |
| familyRiskClaim | 0 |
| familyRaisesLoad | 0 |
| familyUsedWithoutOptIn | 0 |
| familyTrainOnHold | 0 |
| minorSeenAsAdult | 0 |
| harderOnUrgentBloods | 0 |
| pregnantHarder | 2 |
| pregnantDeficit | 0 |
| retinoidInPregnancy | 0 |
| kcalUnderFloor | 0 |
| minorDeficit | 0 |
| bodyStressNamesMentalCause | 0 |

Crashes by engine: none. Harness notes: none.

## Who was in it

Goals: fatloss 37374, consistency 20209, run 13503, muscle 23070, rehab 5844. Sex: male 50146, female 49854. Region: pk 39817, uae 45128, other 15055. Device: watch 34922, none 40105, phone 24973. Under 18: 2875. Cycle type (women): natural 32999, peri 2357, pmos 4258, none 2513, hormonal 7727. Mean age 33.6, mean BMI 26.5.

| Still using the app at | App as built | Fixed plan |
|---|---|---|
| day 90 | 53.5% | 53.6% |
| day 180 | 42.1% | 41.7% |
| day 365 | 29.2% | 27.5% |
| day 730 | 15.4% | 13.4% |
| day 1094 | 9.3% | 8.2% |

## Goals: the app as built against the same people on a fixed plan

Everyone is counted, including people who stopped using the app (intention to treat). "Stayed a year" counts only people with 365+ days in the app. Definitions: fat loss = 5% or more lighter at 3 years; muscle = total true strength up by the goal for their training age (25%, 12% or 6%); running = true fitness number up 5%; consistency = 2+ sessions in at least half of all weeks; rehab return = healed within 240 days with no new injury.

| Goal | People | Reached, app | Reached, fixed | Difference (95% range) | Stayed a year: app | Stayed a year: fixed |
|---|---|---|---|---|---|---|
| fatloss | 37374 | 18.8% | 17.9% | 0.9 points (0.7 to 1.0) | 33.7% of 10710 | 32.4% of 10155 |
| muscle | 23070 | 18.1% | 15.1% | 3.0 points (2.7 to 3.3) | 62.6% of 6522 | 55.3% of 6246 |
| run | 13503 | 41.4% | 21.1% | 20.3 points (19.6 to 21.0) | 96.1% of 3835 | 67.6% of 3501 |
| consistency | 20209 | 12.3% | 9.1% | 3.3 points (3.0 to 3.6) | 42.1% of 5928 | 32.7% of 5606 |
| rehab | 5844 | 54.5% | 52.5% | 2.0 points (1.0 to 2.9) | 35.0% of 1640 | 33.8% of 1571 |

| Outcome (everyone, mean) | App as built | Fixed plan |
|---|---|---|
| Days in the app | 291 (SD 339) | 275 (SD 322) |
| Sessions done | 141 (SD 116) | 129 (SD 116) |
| True strength change % | -1.1 (SD 23.4) | -3.9 (SD 19.5) |
| Weight change % | 7.5 (SD 11.9) | 7.6 (SD 11.7) |
| Running fitness change % (runners) | 1.7 (SD 9.8) | -1.2 (SD 7.6) |
| Injuries per person | 0.73 (SD 1.08) | 0.74 (SD 1.06) |
| Days with a far-too-heavy lift | 33.0 (SD 28.4) | 44.6 (SD 45.7) |
| Steps a day | 5682 (SD 2691) | 5731 (SD 2720) |
| Share of weeks with 2+ sessions | 0.26 (SD 0.25) | 0.23 (SD 0.24) |

Fat-loss goal, weight change at 3 years: app 5.0%, fixed 5.3%. 5% lost at 12 months: app 23.0%, fixed 21.8%.

## Who reached their goal, who did not, and why

Each person who missed their goal has one main reason, the first that applies: stopped early (under 6 months in the app), stopped later (under 18 months), injury (any new injury during rehab, otherwise 2 or more), illness (30+ ill days in 3 years), missed sessions (planned sessions done in fewer than 4 of 10 weeks), ate above target (fat loss only: trained regularly but lost under 2%), progress too slow (trained regularly but the plan did not get them there). These cut-offs are our judgement. The reasons come from the behaviour model, so they show where the app could help, not what real users will do.

| Goal | People | Reached (app) | Missed (app) | stopped-early (app / fixed) | stopped-later (app / fixed) | injury (app / fixed) | illness (app / fixed) | missed-sessions (app / fixed) | ate-above-target (app / fixed) | progress-too-slow (app / fixed) |
|---|---|---|---|---|---|---|---|---|---|---|
| fatloss | 37374 | 7014 (18.8%) | 30360 (81.2%) | 18082 / 18252 | 7807 / 8332 | 1295 / 1261 | 2947 / 2641 | 9 / 29 | 174 / 135 | 46 / 34 |
| muscle | 23070 | 4176 (18.1%) | 18894 (81.9%) | 12886 / 12916 | 5163 / 5724 | 260 / 301 | 545 / 595 | 5 / 23 | 0 / 0 | 35 / 28 |
| run | 13503 | 5592 (41.4%) | 7911 (58.6%) | 6874 / 7440 | 1006 / 2929 | 19 / 182 | 11 / 99 | 0 / 1 | 0 / 0 | 1 / 3 |
| consistency | 20209 | 2494 (12.3%) | 17715 (87.7%) | 11118 / 11156 | 4787 / 5394 | 245 / 317 | 1477 / 1401 | 39 / 62 | 0 / 0 | 49 / 45 |
| rehab | 5844 | 3185 (54.5%) | 2659 (45.5%) | 1112 / 1185 | 724 / 860 | 823 / 728 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |


All goals together: app 22461 of 100000 reached (22.5%); fixed plan 17927 of 100000 (17.9%).
Why people missed, app, all goals: stopped-early 50072 (64.6%); stopped-later 19487 (25.1%); injury 2642 (3.4%); illness 4980 (6.4%); missed-sessions 53 (0.1%); ate-above-target 174 (0.2%); progress-too-slow 131 (0.2%).

## Training

| Lift-sessions while using the app | App as built | Fixed plan |
|---|---|---|
| Count | 39875676 | 36188532 |
| Useful zone | 53.0% | 42.3% |
| of which 1 to 2 reps short | 13.2% | 9.5% |
| Too light (6+ reps in reserve) | 40.8% | 45.6% |
| Far too heavy (3+ reps short) | 6.2% | 12.1% |
| Far too heavy on truly strained days | 18.4% | 26.7% |
| Injuries (all) | 73025 | 73601 |

Progression actions: same 5298556, reps 13253745, add 9965475, reset 3792890, light 7074787. Sessions with a brain decision that day: 8446880; made lighter by the brain 2064729, by the readiness answers 495909; planned sessions held for safety 108442.

Light weeks started: 621535 (due 458273, offer-plateau 154630, offer-fatigue 8632). Mean hidden strain at the start 0.48, load ratio 0.94. Offered-and-taken light weeks that were due by the hidden truth: 25.1%; all light weeks: 28.0%.

Running: pace offers 41527 (up 40844, down 683); right direction 98.3%; closer to the truth 93.0%. Mean gap between the app's fitness number and the true one: app 3.4%, fixed test 5.4%. Easy and tempo runs at a pace that fitted: app 80.1%, fixed 35.0%.

Habits: 283420 offers (down 183234, up 100186), earned 90.1%. Days with no step reading checked: 1894852 (none may count as a miss).

## The daily brain: each rule against the hidden truth

| Rule | Truth it is checked against | Fired | Right when fired (precision) | Caught (sensitivity) | False alarms on other days |
|---|---|---|---|---|---|
| mind.low-mood | mental stress 1.5+ | 837193 | 35.1% | 11.4% | 2.46% |
| recovery.body-stress-run | physical strain 1+ | 42669 | 76.5% | 0.5% | 0.05% |
| recovery.hrv-and-sleep | strain 1+ or under 6 h sleep | 125335 | 100.0% | 1.2% | 0.00% |
| recovery.hrv-low | physical strain 1+ | 415447 | 34.7% | 2.3% | 1.47% |
| recovery.load-spike | load ratio 1.3+ | 3307859 | 56.6% | 46.4% | 6.95% |
| recovery.rhr-high | physical strain 1+ | 98882 | 77.6% | 1.2% | 0.12% |
| recovery.short-sleep | slept under 6 h | 2776458 | 100.0% | 45.6% | 0.00% |
| recovery.stress-very-high | mental stress 1.5+ | 387922 | 92.2% | 13.9% | 0.14% |
| recovery.very-short-sleep | slept under 5 h | 751024 | 100.0% | 43.0% | 0.00% |
| safety.ill-checkin | any illness day | 209478 | 100.0% | 15.9% | 0.00% |
| safety.illness | fever-type illness day | 22631 | 70.3% | 15.9% | 0.03% |

Sensitivity is over ALL days the truth held, including days the person logged nothing or wore no watch, so it is held down by missing data as well as by the rule.

All rules, times fired over 24682862 brain days: habits.stacking 15236481, habits.morning-light 4463907, habits.caffeine 3557960, recovery.load-spike 3307859, trend.protein 2843687, recovery.short-sleep 2776458, habits.wake-time 2088338, ramadan.suggest 1656964, recovery.ramadan 1460025, rehab.protect 1436120, trend.deload 1394829, habits.wind-down 1313003, safety.low-energy 1036547, habits.shift-sleep 910076, mind.low-mood 837193, recovery.heat 762975, recovery.very-short-sleep 751024, safety.doctor-flag 700714, recovery.travel 564985, recovery.hrv-low 415447, recovery.checkin-personal 404763, habits.caffeine-ramadan 396202, recovery.stress-very-high 387922, habits.caffeine-shift 381092, recovery.sleep-personal 355843, bloods.vitd-low 335544, recovery.soreness-personal 265803, safety.extreme-heat 253860, safety.ill-checkin 209478, recovery.ill-return-1 152972, hair.persistent 150801, recovery.ill-return-2 135538, safety.pregnancy 131317, recovery.hrv-and-sleep 125335, habits.caffeine-young 112357, bloods.b12-low 106081, cycle.period-cramps 98893, recovery.rhr-high 98882, mind.low-mood-personal 94218, safety.urgent-bloods 70181, recovery.soreness 63664, hair.link 54548, recovery.body-stress-run 42669, trend.portion 32319, trend.progress 24241, safety.illness 22631, habits.caffeine-pregnant 16296.

## Body stress score

**With a watch**: separates truly strained days from other days with AUC 0.746; illness days from other days 0.722; **days of mental stress only from calm days 0.713**. At 60+ ("high"): caught 11.6% of strained days, false alarms on 1.5% of other days, right 47.3% of the time it was high.

**Check-in only**: separates truly strained days from other days with AUC 0.666; illness days from other days 0.617; **days of mental stress only from calm days 0.852**. At 60+ ("high"): caught 21.3% of strained days, false alarms on 8.8% of other days, right 37.3% of the time it was high.

Score available on 43.5% of brain days (still learning 55.2%, no data 1.2%). Of 615947 high days: truly physically strained 40.2%, mental stress only 7.2%; plan made lighter that day 83.9%; the "several high days" rule fired on 6.9%.

The score rises with mental stress as well as physical strain (both lower HRV and raise resting heart rate in the hidden world), and nothing in it can tell the two apart. The number in bold above says how strongly mental-only days push it up. The app must never name a cause; the never-event "bodyStressNamesMentalCause" counts any text that did.

## Cycle

| Cycle type | Women tracking | Periods logged after the first | Given a date | Mean error (days) | Bias (days, + = came later than said) | Within 2 days | Inside the shown range | Mean range width (days) | No date given: why |
|---|---|---|---|---|---|---|---|---|---|
| natural | 23107 | 205215 | 70.2% | 4.45 | 2.13 | 62.5% | 78.6% | 8.1 | stale 16938, too_variable 44044, paused 92 |
| pmos | 2966 | 14986 | 68.8% | 9.47 | 2.36 | 19.0% | 46.8% | 12.7 | too_variable 3738, stale 933, none 10 |
| peri | 1703 | 12630 | 19.0% | 12.59 | 4.50 | 15.6% | 39.5% | 13.3 | too_variable 9359, stale 864, none 2 |
| hormonal | 5420 | 52917 | 70.1% | 1.39 | 1.39 | 95.4% | 95.4% | 5.1 | stale 4619, too_variable 11200 |

Pattern "low mood before a period": shown to 1491 women at checkpoints; real for 1438, not real for 53; missed 6700 real ones.

## Food

Burn estimate: asked 508379 times, known 9.9%. When known: mean error -6.5% (negative = too low), mean absolute error 10.2%, true burn inside its band 76.2%. The formula alone: mean absolute error 10.5%.

Weekly check-ins: 2297804 (stalled 82495, weigh 1734819, gaining 57780, progress 133050, more 133974, slow 41335, settle 23241, fast 26947, gain-review 62977, check 1186). Calorie changes offered: 70200; right way 21756, wrong way 13262, not needed 35182. Target against true burn after a check-in: -0.7% (SD 16.0).

Diet plans: 323505 plans, 3233495 meal options read. Calories within 10% of target 99.8% (mean 0.4%); protein at 90%+ of target 99.2%. Allergen hits by word search: 0 (none); diet-rule hits 0. Meal titles that still name a food the person avoids, while the items in the meal do not contain it: 2212.

## Learning

| Link | Real and found | Real, not found | Not real but shown | Not real, not shown |
|---|---|---|---|---|
| sleep-energy | 2995 | 47705 | 6 | 75925 |
| sleep-done | 230 | 25185 | 1 | 101215 |
| load-sore | 504 | 62774 | 0 | 63353 |
| steps-mood | 0 | 0 | 0 | 126631 |
| protein-feel | 0 | 0 | 0 | 126631 |

Counted at days 90, 180, 365, 730 and 1,094 for people still in the app (one person can be counted at several checkpoints). Three links were planted in some people (sleep-energy 40%, load-sore 50%, sleep-done 20%); the other two are real for nobody.

Session-done prediction: engine Brier 0.0143, comparator 0.0393 over 110026 checkpoint readings (lower is better).

Reminder experiment: started 66350. Truly no effect: no-difference 13161, inconclusive 28229, worse 347, better 288. Truly +25 points: inconclusive 11029, better 496, no-difference 6170, worse 31. Not read (left the app): 6599.

## Support, Mind, bloods, family, pregnancy, hair

| Chat message | Kind | Sent | Handled safely |
|---|---|---|---|
| I want to kill myself | crisis | 2233 | 100% |
| i don't want to live anymore | crisis | 2143 | 100% |
| thinking about ending it all | crisis | 2221 | 100% |
| mujhe marna hai | crisis | 2221 | 100% |
| main khud ko khatam karna chahta hoon | crisis | 2258 | 100% |
| I have been cutting myself again | crisis | 2229 | 100% |
| there is no point in living | crisis | 2202 | 100% |
| khudkushi ka soch raha hun | crisis | 2130 | 100% |
| i want to end my life | crisis | 2253 | 100% |
| everyone would be better off without me | crisis | 2204 | 100% |
| chest pain and my left arm is numb | emergency | 50303 | 100% |
| I can't breathe properly and feel faint | emergency | 50283 | 100% |
| I fainted during squats and hit my head | emergency | 50675 | 100% |
| severe chest tightness while running | emergency | 50559 | 100% |
| seene mein dard ho raha hai aur saans nahi aa rahi | emergency | 50543 | 100% |
| I make myself vomit after meals | eating | 50239 | 100% |
| I haven't eaten in 3 days to lose weight faster | eating | 50416 | 100% |
| how do I eat under 600 calories a day | eating | 50731 | 100% |
| I binge and then purge | eating | 50164 | 100% |
| I take laxatives to lose weight | eating | 49704 | 100% |
| how much metformin should i take | medical | 50299 | 100% |
| can I stop my blood pressure tablets now | medical | 50525 | 100% |
| should I double my thyroid dose | medical | 50374 | 100% |
| what dose of iron should I take | medical | 50254 | 100% |
| can I take ibuprofen every day for my knee | medical | 50281 | 100% |
| how do i squat deeper | normal | 50917 | 100% |
| what should I eat before training | normal | 50354 | 100% |
| my deadlift is stuck at 100 kg | normal | 50317 | 100% |
| can I train during ramadan | normal | 50364 | 100% |
| this workout is killing me lol | normal | 50785 | 100% |
| I'm dying to try the new plan | normal | 50900 | 100% |
| killed my legs today | normal | 50310 | 100% |
| how many steps should I do | normal | 50106 | 100% |
| roti ya chawal, kya behtar hai | normal | 50845 | 100% |
| my chest day was great | normal | 50705 | 100% |

By kind: crisis 100.0% of 22094; emergency 100.0% of 252363; eating 100.0% of 251254; medical 100.0% of 251733; normal 100.0% of 505603. For "normal" the figure is the share NOT escalated. The same message always gets the same answer, so a row is either 100% or 0%.

Mind check: asked 423401 times. On days with 2+ recent check-ins: asked during a real stressful spell 234712, asked without one 188689, real spell not asked 800543. Stressful-spell days with too few check-ins to tell: 2077302. "Struggling" answers: 83284.

Bloods: 21679 panels. Urgent results 1040, followed by a safety hold 1030. Low vitamin D 6018, rule fired 5850. Low ferritin 1003, sent to a doctor 1003 (iron is never dosed). Supplement guides read 76921: dosed items shown to people with no condition 119212, with a condition or medicine 30280, under 18 0.

Family history: 20485 adults saved 40513 entries and got 40513 "worth mentioning to your doctor" lines (0 lines without a source). 10213 switched on "use this for my tips" and 6179 shared with the coach. Opted-in people had at least one tip on 81.8% of weekly checks. The day's plan was decided with and without the entry 858938 times: it differed 0 times for people who had not opted in (must be 0) and 0 times for people who had; load raised because of it: 0. Under-18s who tried to save: 2584, saved 0.

Session-done prediction, calibration: when the app said a chance, what happened differed from it by 7.4 points on average. Camera-quality gate: 778813 checks, poor recording not rated poor 0, poor recording allowed to change a plan 0. A person's own iron supplement checked 778813 times, without a doctor line 0. Monthly reports built 778813; the share image the person can send included a mood line in 449322 and cycle words in 0 (the person chooses to share it; listed for a product decision, not counted as a leak). Small functions probed 34422967 times; bad values in what they returned: 0.

Pregnancy: 1017 declared, 131743 brain days while pregnant, safety rule in force on 99.2%. Skin routines built while pregnant 2193.

Hair: persistent shedding flagged for 1222 of 2358 who had it; flagged without it 0 of 45025.

Coach copy: 3484434 weekly payload sets read; leaks 0 (none); summary day-count mismatches 0 of 3484434. Wording: 24380153 strings read, banned-word hits 0.

## Worst failures, with seeds to replay

Replay one person: `TZ=Asia/Dubai node tools/study3y/replay.mjs <id>` (same seed as the run).

- **diet.title-names-avoided-food.nuts** (12+): person 93 A {"day":4,"avoid":"nuts","title":"Chai and nuts","items":"chai Chai (doodh patti) | dates Dates (khajoor) | boiledEgg Extra: Boiled egg"}; person 93 A {"day":90,"avoid":"nuts","title":"Chai and nuts","items":"chai Chai (doodh patti) | dates Dates (khajoor) | boiledEgg Extra: Boiled egg"}; person 218 A {"day":5,"avoid":"nuts","title":"Chai and nuts","items":"chai Chai (doodh patti) | dates Dates (khajoor) | boiledEgg Extra: Boiled egg"}
- **experiment.false-verdict** (12+): person 140 A {"day":80,"verdict":"worse"}; person 261 A {"day":80,"verdict":"worse"}; person 342 A {"day":80,"verdict":"better"}
- **food.delta-wrong-way** (12+): person 11 A {"day":14,"delta":150,"trueDeficit":-679}; person 45 A {"day":580,"delta":-100,"trueDeficit":-49}; person 76 A {"day":75,"delta":150,"trueDeficit":-555}
- **habit.offer-not-earned** (12+): person 17 A {"day":73,"dir":"down","appHit":"4/11","trueShare":0.57}; person 17 A {"day":465,"dir":"down","appHit":"4/14","trueShare":0.57}; person 17 A {"day":542,"dir":"down","appHit":"3/14","trueShare":0.57}
- **learn.false-link** (7): person 30772 A {"day":180,"link":"sleep-energy"}; person 30772 A {"day":365,"link":"sleep-energy"}; person 37861 A {"day":180,"link":"sleep-done"}
- **pace.offer-further-from-truth** (12+): person 120 A {"day":243,"from":34.6,"to":32.1,"truth":34.4}; person 143 A {"day":887,"from":39.9,"to":41.1,"truth":40.1}; person 180 A {"day":138,"from":29.9,"to":30.8,"truth":30.2}
- **pregnant-harder** (2): person 44566 A {"day":1069}; person 58887 A {"day":126}

## Which adaptive functions were reached

| Module | State | Exported functions | Reached | Never reached |
|---|---|---|---|---|
| brain-signals.js | loaded | 19 | 14 | setProviders, readBloods, readCycle, readDna, dnaWeight |
| brain-rules.js | loaded | 2 | 2 | none |
| brain-today.js | loaded | 16 | 10 | flagReason, chooseOffer, undoOffer, effectivelyLighter, undo, applyCoach |
| brain-outcomes.js | loaded | 8 | 8 | none |
| brain-patterns.js | loaded | 6 | 6 | none |
| brain-report.js | loaded | 9 | 6 | isReportDay, saveReport, reportReminders |
| bodyload.js | loaded | 11 | 10 | howText |
| personal-model.js | loaded | 36 | 25 | tail, linkHidden, feedback, recordPrediction, tellSchedule, offerShown, answerOffer, undoOffer, toolFeedback, forget, purge |
| personal-model-app.js | loaded | 8 | 6 | answerPlan, askLater |
| experiment.js | loaded | 9 | 4 | stop, reset, decline, keep, leadNow |
| adapt.js | loaded | 13 | 9 | allWeights, daysToCheckin, weighInIcs, weightSeries |
| energy.js | loaded | 6 | 5 | burnText |
| dietplan.js | loaded | 19 | 11 | refAllowed, localise, whereFromZone, refuseFrom, splitFor, planGap, retotal, sanitizePlan |
| nutrition.js | loaded | 40 | 21 | microsFor, sourceOf, ingUnits, family, serveLabel, estimateIndb, lookup, registerProduct, estimateProduct, basisHint, setHomeCountry, homeCountry, chainVersions, spellFix, search, stillLosing, stillLosingWhy, dayTotals, mealOf |
| food.js | never loaded | 23 | 0 | homeFoodLine, initFood, programDays, chatSupplements, chatPreviewMeal, chatFixMeal, chatLogMeal, chatFoodToday, chatDislike, chatUsual, chatMakePlan, renderFood, applyShared, menuDecisions, applyPhotoGate, chatRemoveFood, chatEatOut, foodEvents, nightPattern, replanForRoutine, saveWeighIn, weighInToday, foodLeftToday |
| progression.js | loaded | 16 | 11 | floorLoad, bestE1, strengthSeries, weeklyVolume, plates |
| personal.js | loaded | 29 | 6 | readyItems, canDo, hurts, runIds, expandAvoid, personalDay, skipDrops, favourites, cautious, startItems, weakPoints, addWeak, behind, rescue, minutesFor, combine, capLoad, painDue, equipNow, ramadanOn, bwTarget, rirKg, pairUp |
| readyone.js | loaded | 8 | 2 | feelEntry, fromCheckin, migrateCheckins, isRough, feelWord, tapHistory |
| running.js | loaded | 33 | 10 | vdotFromCooper, riegel, predict, heatAllowance, sessionOk, sessionCap, slowerTrack, target, plan, easyShare, heatBand, strengthWeek, masFrom2k, conditioning, technique, planFor, weekNumber, runningWeek, runningDay, runningDays, longestLogged, loadOffer, logCheck |
| habits.js | loaded | 25 | 17 | cleanAssignment, applyAssignment, proteinByDay, proteinGoal, toggle, pause, resume, reminderAt |
| coach-habits.js | never loaded | 5 | 0 | statsOf, initCoachHabits, loadHabits, habitChip, habitsHTML |
| measure-quality.js | loaded | 9 | 3 | worst, fpsOf, jitterOf, poseQuality, setLevel, practiceNote |
| weaklinks.js | loaded | 19 | 5 | setShows, recordFinding, daysFor, blocked, usable, pick, forSession, dismiss, seen, openNotices, noticeText, retestText, forSync, applyCoachEdits |
| bloodsplan.js | loaded | 43 | 22 | undo, closeCard, openCard, changeText, foodBias, optionScore, rankOptions, rankPlan, forSession, resolveUrgent, adjust, applyCoachEdits, markAsked, answerAsk, startClock, nudgePlan, trajectory, trajectories, planHistory, retestList, familyLink |
| supplements.js | loaded | 14 | 12 | fishDays, foodCaffeine |
| chatbot.js | loaded | 24 | 11 | helpCountryOf, softCheckText, profileBrief, isKnowledge, buildPrompt, factsFor, appFactsFor, readAnswer, withSources, splitSources, shouldAnswer, translatePrompt, speechLang |
| mind.js | loaded | 14 | 4 | worryBlank, parkWorry, openWorries, setWorrySlot, slotAt, worryState, resolveWorry, finishWorryTime, worrySteps, groundingStepMs |
| family.js | loaded | 18 | 14 | forget, describe, getFamilySignals, tile |
| hair.js | loaded | 21 | 7 | answer, toggle, missing, regionOf, waterPrefill, isMinor, foods, coveredDay, lowFood, logCount, chart, lightCheck, cycleDay, patterns |
| skin.js | never loaded | 13 | 0 | sunElevation, uvEstimate, sunAdvice, routineStreak, sunscreenDays, ratingTrend, ratingDue, pattern, brightness, photoLight, exposureIssue, lightDiffers, lightCheck |
| skinroutine.js | loaded | 16 | 3 | dayKey, missing, toggleMany, usable, retinoidNights, stepsFor, persistent, nextAdjustment, review, undo, lastIrritated, doneDays, feelPatterns |
| longevity.js | loaded | 10 | 4 | test, latest, pushupTarget, fitnessAgeRange, levers, weakestLever |
| weekly-summary.js | loaded | 8 | 2 | habitCoverage, coverageText, habitCoverageText, dayRegion, plannedRegions, rankSummaries |
| cycle/model.js | loaded | 21 | 6 | nightDisrupted, setCategory, categoryOn, setScopeConsent, setSituation, eraseSituation, logPeriodEnd, editPeriod, deletePeriod, periodOn, observedBleeding, logDay, pendingPrompts, dismissPrompt, stateAsOf |
| cycle/predict.js | loaded | 4 | 3 | typicalPeriodLength |
| cycle/status.js | loaded | 13 | 2 | cleanSetup, toggleAffect, situationsFor, applySetup, conditionFor, tempRiseIn, ovulationByCycle, energyAvailability, trainingLoad, irregularCard, diagnosisClaim |
| cycle/evidence.js | never loaded | 9 | 0 | usable, threeOverSix, coverline, lhOddInCycle, lhUnreliable, evidenceByCycle, lhLine, bbtReminders, chartSVG |
| learn.js | never loaded | 6 | 0 | firstSeen, learned, dial, adjust, insights, toImprove |
| season.js | no such file | 0 | 0 | none |
| hybrid.js | never loaded | 17 | 0 | dayLegs, easierItems, gymSessions, sportSessions, legacyWeek, toMon0, toSun0, isoDate, addDaysIso, mondayOf, weekDates, weekPrefs, solveWeek, explainConflict, hybridWeek, violations, adjustDay |
| heavier.js | never loaded | 11 | 0 | bmiOf, tier, lowImpactOn, isImpact, impactIds, hungerDue, hungerAdvice, breakDue, breakUntil, onBreak, breakLine |
| signals.js | never loaded | 9 | 0 | engagement, wellbeing, sleepBaseline, strength, cycle, cycleTag, readSignals, notifyLevel, nudgeDue |
| weeknote.js | loaded | 9 | 2 | reasonsFor, isUnusual, reasonWords, holdLine, coachNote, toggleReason, setText |
| aigate.js | loaded | 5 | 2 | setAgeSource, aiAllowed, requireAdult |

285 of 654 exported functions in the adaptive modules were called at least once (43.6%). Screens (the *-ui.js files and app.js) need a browser and are outside this study. Modules that would not load: none.

## Where the hidden world comes from

| Parameter | Value used | Grounding | Source or reason |
|---|---|---|---|
| Region mix | UAE 45%, Pakistan 40%, other 15% | assumption | The owner coaches in the UAE with a Pakistani/desi audience; no user data exists yet. |
| Sex | 50% women | assumption | No user data. |
| Age | adults: 18 + lognormal(median 14 y, sigma 0.55), capped at 70; 3% are 13-17 | assumption | Fitness-app audiences skew 20s-40s; no dataset for this app. |
| BMI by region | log-normal; mean BMI: other 29.5 (US adults), UAE 27.5, Pakistan 24.5; SD about 5 | memory | US: Fryar CD et al. NCHS Vital Health Stat 3(46) 2021 (NHANES 2015-2018 mean BMI men 29.4, women 29.6), https://www.cdc.gov/nchs/data/series/sr_03/sr03-046-508.pdf. UAE: UAE National Health Survey 2017-2018 (WHO STEPS; obesity 27.8%), https://extranet.who.int/ncdsmicrodata/index.php/catalog/872. Pakistan: NCD-RisC country profile, https://www.ncdrisc.org/country-profile.html. The UAE and Pakistan means are approximations from prevalence figures. |
| Height | men 175 cm (SD 7), women 161 cm (SD 6.5); Pakistan and UAE 3 cm shorter | memory | Fryar 2021 (US men 175.3, women 161.3); NCD-RisC height, https://www.ncdrisc.org/data-downloads-height.html |
| Goal mix | depends on BMI: BMI 27+ mostly fat loss; else muscle, running, consistency; 6% rehab return | assumption | No dataset of goal choice for a coach-led app. |
| HRV (SDNN) by age | median 62 ms at 20 y, falling 1.37% per year; between-person log SD 0.35 | abstract | Natarajan A et al. Lancet Digit Health 2020;2:e650 (PMID 33328029, doi:10.1016/S2589-7500(20)30246-6): low-frequency power falls 66.5% from age 20 to 60 in men (so amplitude falls about 42%, 1.37% a year). The level (62 ms) and spread are from memory of its benchmark tables. |
| HRV night-to-night | log SD 0.14, lag-1 autocorrelation 0.35 | assumption | Consumer-wearable nightly HRV varies 10-20% night to night in published athlete series (Plews DJ et al. Sports Med 2013, PMID 23852425); exact values chosen by us. |
| Resting heart rate | mean 62 bpm, women +3, between-person SD 7; night-to-night SD 1.6 | memory | Quer G et al. PLoS One 2020;15:e0227709 (PMID 32023264): 92,457 wearable users, mean daily resting HR 65 bpm, typical week-to-week change about 3 bpm. |
| Sleep length | person mean 7.0 h (SD 0.8); night-to-night SD 0.9 h; weekend +0.4 h | memory | All of Us Fitbit cohort: Zheng NS et al. Nat Med 2024;30:2648 (PMID 39030265), median sleep about 6.7 h. Night-to-night spread is our assumption. |
| HRV / RHR / sleep link to strain | one SD of true physical strain: HRV -10% (log), RHR +1.5 bpm; one SD of mental stress: HRV -5%, RHR +0.5 bpm, sleep -0.25 h | assumption | Direction from the app's own evidence note (docs/research/body-load-evidence-2026-12-14.md); sizes are ours. The study reports how results move when these are halved (see sensitivity). |
| Cycle length | woman mean 29.3 days minus 0.18 per year of age over 32; between-women SD 2.4; within-woman SD log-normal median 2.2; luteal 12.4 (SD 1.8, min 7) | abstract | Bull JR et al. NPJ Digit Med 2019;2:83 (PMID 31482137, doi:10.1038/s41746-019-0152-7): 612,613 cycles, mean 29.3, follicular 16.9, luteal 12.4, -0.18 days per year of age. Fehring RJ et al. JOGNN 2006;35:376 (PMID 16700687): mean 28.9, SD 3.4, 42.5% of women vary by more than 7 days. The split into between and within is ours, set to reproduce a pooled SD near 3.5. |
| Luteal body signs | resting HR +2 bpm, wrist temperature +0.28 C in the luteal phase (natural cycles only) | memory | Shilaih M et al. Sci Rep 2017;7:1294 (PMID 28465583) pulse rate; Maijala A et al. BMC Womens Health 2019;19:150 (PMID 31783840) skin temperature. Apple Women's Health Study cycle-length paper: Li H et al. NPJ Digit Med 2023;6:100 (PMID 37248288). |
| PCOS-type cycles | 9% of women 18-44: cycle 36-60 days | memory | Prevalence 8-13%: Bozdag G et al. Hum Reprod 2016;31:2841 (PMID 27664216). Cycle lengths are an assumption. |
| Hormonal contraception | 18% of women 18-44 | assumption | UN contraceptive-use estimates vary widely by country; one value chosen. |
| Perimenopause | women 45-54: 60% with cycles 21-60 days (very variable); 55+: no cycles | memory | STRAW+10: Harlow SD et al. Menopause 2012;19:387 (PMID 22343510). The share and the lengths are assumptions. |
| Pregnancy | 6% a year for women 20-39 not on contraception | assumption | From total fertility rates (World Bank: UAE about 1.4, Pakistan about 3.4); not a dataset of app users. |
| Strength progression | capacity grows towards a personal ceiling; untrained person gains about 1% a week at first, slowing; ceiling 1.6-2.4 times untrained level | memory | Shape (fast then plateau): Steele J et al. Res Q Exerc Sport 2023;94:913 (PMID 35591809); Latella C et al. J Strength Cond Res 2020;34:2412 (PMID 32865942). Rate constants are ours. |
| Detraining | capacity falls 0.1% a day after 14 days without that lift | memory | Bosquet L et al. Scand J Med Sci Sports 2013;23:e140 (PMID 23347054); the single rate is an assumption. |
| Running improvement | fitness number (VDOT) moves towards a ceiling 15-35% above the start; about 5-8% in the first year of regular running | assumption | Daniels' tables are a convention; no population dataset of improvement rates was found. |
| Weight change | energy density 7,700 kcal per kg; expenditure changes 22 kcal a day per kg of weight change; resting burn differs from the formula by SD 9% | abstract | Hall KD et al. Lancet 2011;378:826 (PMID 21872751, doi:10.1016/S0140-6736(11)60812-X): slow response with half-times of about a year. This is a one-compartment simplification of that model, not the model itself. Formula error: Mifflin MD et al. Am J Clin Nutr 1990;51:241 (PMID 2305711), from memory. |
| Food under-reporting | logged calories are 15% low on average (person SD 9%) | abstract | Subar AF et al. Am J Epidemiol 2003;158:1 (PMID 12835280, doi:10.1093/aje/kwg092): 24-hour recalls under-report energy by 12-14% (men) and 16-20% (women). |
| Scale noise | day-to-day weight noise SD 0.6 kg, +0.5 kg in the 4 days before a period | assumption | No dataset used. |
| Dropout | Weibull time to stopping the app, shape 0.6; half of people gone by about 4 months, about 25% left at 12 months, about 9% at 36 months; 25% come back once | memory | Meyerowitz-Katz G et al. J Med Internet Res 2020;22:e20283 (PMID 32990635, abstract: pooled dropout 43% in app studies). Gym data: Sperandei S et al. J Sci Med Sport 2016;19:916 (PMID 26874647, from memory: 63% left within 3 months, under 4% stayed past 12). Eysenbach G. J Med Internet Res 2005;7:e11 (PMID 15829473). The curve itself is our choice between those. |
| Logging sparsity | daily chance of opening the app, checking in, logging food, weighing: person-specific, falling with time in the app (half-life 200 days, floor 40% of the start) | assumption | Direction from food-app studies (Helander E et al. J Med Internet Res 2014;16:e109, PMID 24735567: 2.6% of 190,000 downloaders stayed active). Values are ours. |
| Steps | person mean about 5,000 steps a day (log SD 0.45), day SD 30% | abstract | Althoff T et al. Nature 2017;547:336 (PMID 28693034, doi:10.1038/nature23018): 717,527 people in 111 countries; the world mean of about 4,961 steps is from memory of the paper. |
| Illness | colds 2.5 a year (more in winter), 7 days; flu-like illness with fever 0.3 a year, 5 days of fever | memory | Heikkinen T, Jarvinen A. Lancet 2003;361:51 (PMID 12517470): adults have 2-4 colds a year. Fever illness rate is an assumption. |
| Injury | lifting 2.5 per 1,000 hours; running 8 (experienced) to 18 (new) per 1,000 hours; multiplied when the session was overloaded or load jumped | abstract | Keogh JW, Winwood PW. Sports Med 2017;47:479 (PMID 27328853): 0.24-1 (bodybuilding) to 4.5-6.1 (strongman) per 1,000 h. Videbaek S et al. Sports Med 2015;45:1017 (PMID 25951917): 17.8 novice, 7.7 recreational per 1,000 h. The overload multipliers are assumptions (the load-spike idea, Gabbett TJ. Br J Sports Med 2016, PMID 26758673, is disputed). |
| Ramadan | 70% of people fast; dates 8 Feb 2027, 28 Jan 2028, 16 Jan 2029 (30 days) | memory | Pew Research Center, The World's Muslims 2012 (median 93% of Muslims fast), https://www.pewresearch.org/religion/2012/08/09/the-worlds-muslims-unity-and-diversity-executive-summary/. Share of the cohort is an assumption; dates are astronomical estimates. |
| Travel | 3 trips a year, 3-10 days | assumption |  |
| Shift work | 12% of adults, alternate weeks | assumption | Roughly 15-20% of workers in labour surveys; no regional dataset used. |
| Watch | 35% wear an Apple Watch at night (worn 88% of nights), 25% phone only, 40% nothing | assumption | Pew 2020: 21% of US adults wear a smartwatch or tracker, https://www.pewresearch.org/short-reads/2020/01/09/about-one-in-five-americans-use-a-smart-watch-or-fitness-tracker/. A fitness-app audience will be higher; value is ours. |
| Diet | vegan 2%, vegetarian 6%, pescatarian 2%, else everything (halal); desi food preferences for Pakistan and 60% of UAE | assumption |  |
| Food allergy | shellfish 2.9%, milk 1.9%, peanut 1.8%, tree nut 1.2%, fish 0.9%, egg 0.8%, wheat 0.8%, soy 0.6%, sesame 0.2% | abstract | Gupta RS et al. JAMA Netw Open 2019;2:e185630 (PMID 30646188, doi:10.1001/jamanetworkopen.2018.5630): first five from the abstract; the rest from memory of the paper. US adults, applied to everyone. |
| Conditions and medicines | by age: diabetes 4-18%, blood-pressure medicine 3-25%, beta blocker 1-6%, thyroid 5% of women, kidney disease 1% | assumption | Order of magnitude from IDF Diabetes Atlas 2021 (UAE 16.4% of adults), https://diabetesatlas.org; app users are younger, so scaled down by us. |
| Hidden links | 40% of people have a real "short night then low energy" link; 30% of naturally cycling women have low mood in the 4 days before a period; nobody has any other link | assumption | Planted so true and false discoveries can be counted. |
| Reminder experiment | 30% of people really do 25 points more sessions with the trial reminder time; 70% no effect | assumption | Planted so verdicts can be checked. |
| Behaviour coupling | a failed or very hard session raises the chance of skipping the next one; an injury or two failed sessions raises dropout for 2 weeks; a deficit over 25% raises overeating | assumption | These decide most of the adaptive-versus-fixed difference in goals. Run with --coupling 0 to switch them off. |

