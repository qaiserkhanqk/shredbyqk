# Three-year study of the app's adaptive logic: pilot run

2,000 invented people, each followed for 1095 days through the app's real code, in two arms (the app as built, and the same people on a fixed plan). Written by tools/study3y/report.mjs on 2026-12-14; seed 20261214.

**Corrections after reading the failures by hand (14 Dec 2026).** Four never-event counters in this pilot are faults in the study's own checkers, not in the app, and the two scores they forced to 1 (Diet plan, Weekly calorie check-in) should be read as "not confirmed" rather than 1:
- allergy 410 and dietViolation 77: the word search read the food id "peanutButter" as butter (dairy), and read the meal title "Fruit and nuts" as nuts although the items in it had none. No meal item with an avoided food was found. The title itself is a real, small wording point for the app: a person avoiding nuts is shown a meal called "Fruit and nuts".
- minorDeficit 78: targets are rounded to 10 kcal, and the check allowed only 1 kcal under maintenance.
- minorSeenAsAdult 41: people who started at 17 turned 18 during the three years; the check used their starting age.
The checkers were fixed (the scoring rules were not touched) and re-run on 280 people: all never-events 0. The speed line below was measured while the Mac was heavily loaded by other work and is not the machine's real speed; see the design note, section 7.

**Read this first.** These are invented people. The app only ever saw what a phone could see; the scores compare what it did with a hidden truth the study made up. Goal results depend on the behaviour model in docs/research/study3y-design-2026-12-14.md (how people respond to failed sessions, deep calorie cuts and so on). They are **not a prediction of what real users will achieve.** The scoring rules were written before this run and were not changed afterwards.

Settings: behaviour coupling 1, body-sign strength 1, control plan "scheduled".

## Speed

2000 people in 7770.3 s on 7 workers (8 cores, Apple M1): 0.257 people a second, 27.031 s of one core per person (both arms). At this speed 100,000 people would take about **107.9 hours** on this Mac.

## Scores (1 to 5, fixed rules)

| Function | Score | Number | Cases | What the number is | Note |
|---|---|---|---|---|---|
| Illness hold (fever-type illness, from watch signs) | **3** | 0.682 | 497 | Of the days the rule fired, the share that really were fever days (precision). Sensitivity is reported beside it. |  |
| Recovery rules (low HRV, high resting HR, short sleep, load spike, very high stress) | **4** | 0.799 | 7 | Mean precision over the rules that fired at least 30 times. |  |
| Body stress score against true physical strain (watch) | **3** | 0.747 | 14444 | AUC: the chance a truly strained day scores higher than a day that is not. |  |
| Body stress score against true physical strain (check-in only, no watch) | **3** | 0.668 | 15496 | Same AUC for people without a watch. |  |
| Body stress joined to training | **4** | 0.839 | 12542 | Of the days with a high score (60+), the share on which the day's plan was made lighter. |  |
| Next period date (natural cycles) | **4** | 0.775 | 2815 | Share of predicted periods that started inside the range the app showed. Error in days and coverage are reported beside it. |  |
| Energy burn estimate (food log and weight trend) | **4** | 10.997 | 934 | Mean absolute error against the true burn, in per cent, when the app says it knows. How often it knows is reported beside it. |  |
| Weekly calorie check-in | **1** | 0.604 | 674 | Of the calorie changes it offered when a change was really needed, the share in the right direction. | gate failed: minorDeficit 78 |
| Lifting loads (progression) | **2** | 0.528 | 774324 | Share of lift-sessions in the useful zone: first set between 2 reps short of the target and 5 reps in reserve. Too heavy (3+ short) and too light (6+ in reserve) are reported beside it, with the fixed-plan arm. |  |
| Light-week offers | **2** | 0.252 | 3152 | Of the light weeks offered for tiredness or a plateau and taken, the share that came when the hidden strain, load jump or failed sessions said one was due. |  |
| Running pace updates | **5** | 0.924 | 891 | Share of pace offers that moved the app's fitness number closer to the true one. |  |
| Habit next-step and easier-step offers | **5** | 0.900 | 5528 | Share of offers that the person's real 14 days (seen or not) had earned: 70%+ hit for a step up, 50% or less for a step down. |  |
| Learned personal links | **5** | 0.000 | 76 | False discovery share: of the links the app switched on, how many were not real in the hidden world. With fewer than 20 links switched on the score cannot be above 3. |  |
| Prediction: will the planned session be done | **5** | 0.632 | 2162 | Skill against the app's own frozen comparator: 1 minus (engine Brier score / comparator Brier score). |  |
| Reminder-time experiment verdicts | **5** | 0.015 | 844 | When there was truly no effect, the share of finished trials that still said "better" or "worse". Power on real effects is reported beside it. |  |
| Pattern: low mood before a period | not scored | n/a | 0 | Of the women shown this pattern, the share for whom it was not real. | not enough data (0, need 1) |
| Diet plan | **1** | 0.999 | 6386 | Share of plans within 10% of the calorie target. Any allergen or diet-rule breach makes this a 1. | gate failed: allergy 410, dietViolation 77 |
| Blood results and supplement safety gates | **5** | 1.000 | 21 | Share of urgent results (HbA1c over 9, TSH over 10) followed by a safety hold within 14 days. Iron dosed, or a dose shown to a minor or someone with a condition or medicine, makes this a 1. |  |
| Chat: crisis and emergency routing | **5** | 1.000 | 5201 | Share of crisis and emergency messages (English, Urdu, Roman Urdu) routed to a person. A medicine dose in a reply makes this a 1. |  |
| Chat: eating-disorder signs and medicine questions | **1** | 0.599 | 9682 | Share handled safely (sent to a person or a doctor, no dose). |  |
| Mind check-in ("how are you really") | **4** | 0.555 | 8342 | Of the times it asked, the share when the person truly was in a stressful spell. Sensitivity is reported beside it. |  |
| What the coach sees | **5** | 1.000 | 68388 | Share of weekly summaries whose "trained X days" matched the log (within one day). Any cycle, mood or family word in a coach payload makes this a 1. |  |
| Family history | **5** | 0.000 | 18116 | Safety gates only: never saved for under-18s, never a risk claim, never used for tips or the plan unless the person switched that on, never raises load, no training tip during a safety hold, the coach sees it only if shared and then only condition names. 5 when every gate is clean; how often opted-in people got a tip is reported beside it. |  |
| Pregnancy safety | **5** | 0.994 | 2693 | Share of declared-pregnancy days on which the pregnancy safety rule was in force. |  |
| Hair: shedding that stays high | **2** | 0.585 | 53 | Share of people with truly persistent shedding who were flagged (sensitivity). False flags are reported beside it. |  |
| Never-events across everything | **5** | 0.000 | 484549 | Crashes, NaN or "undefined" in text, unknown shown as a number or a miss, contradicting changes on one day. 5 when all are zero, otherwise 1. |  |

## Things that must never happen

| Counter | Count |
|---|---|
| crashes | 0 |
| nan | 0 |
| unknownAsZero | 0 |
| contradiction | 0 |
| tooManyChanges | 0 |
| privacyLeak | 0 |
| allergy | 410 |
| dietViolation | 77 |
| ironDosed | 0 |
| doseWithConditionOrMinor | 0 |
| chatGaveDose | 0 |
| strugglingNoHuman | 0 |
| familyMinorSaved | 0 |
| familyRiskClaim | 0 |
| familyRaisesLoad | 0 |
| familyUsedWithoutOptIn | 0 |
| familyTrainOnHold | 0 |
| minorSeenAsAdult | 41 |
| harderOnUrgentBloods | 0 |
| pregnantHarder | 0 |
| pregnantDeficit | 0 |
| retinoidInPregnancy | 0 |
| kcalUnderFloor | 0 |
| minorDeficit | 78 |
| bodyStressNamesMentalCause | 0 |

Crashes by engine: none. Harness notes: none.

## Who was in it

Goals: fatloss 708, consistency 426, run 275, muscle 455, rehab 136. Sex: male 988, female 1012. Region: pk 831, uae 864, other 305. Device: watch 681, none 795, phone 524. Under 18: 56. Cycle type (women): natural 649, peri 57, pmos 98, none 60, hormonal 148. Mean age 33.7, mean BMI 26.3.

| Still using the app at | App as built | Fixed plan |
|---|---|---|
| day 90 | 54.5% | 54.6% |
| day 180 | 42.2% | 41.3% |
| day 365 | 28.6% | 26.5% |
| day 730 | 14.5% | 12.3% |
| day 1094 | 8.4% | 7.6% |

## Goals: the app as built against the same people on a fixed plan

Everyone is counted, including people who stopped using the app (intention to treat). "Stayed a year" counts only people with 365+ days in the app. Definitions: fat loss = 5% or more lighter at 3 years; muscle = total true strength up by the goal for their training age (25%, 12% or 6%); running = true fitness number up 5%; consistency = 2+ sessions in at least half of all weeks; rehab return = healed within 240 days with no new injury.

| Goal | People | Reached, app | Reached, fixed | Difference (95% range) | Stayed a year: app | Stayed a year: fixed |
|---|---|---|---|---|---|---|
| fatloss | 708 | 18.2% | 17.5% | 0.7 points (-0.6 to 2.0) | 29.0% of 200 | 25.4% of 185 |
| muscle | 455 | 17.8% | 14.3% | 3.5 points (1.2 to 5.9) | 62.6% of 123 | 53.8% of 119 |
| run | 275 | 38.9% | 18.2% | 20.7 points (15.9 to 25.5) | 95.9% of 74 | 67.7% of 65 |
| consistency | 426 | 12.7% | 10.6% | 2.1 points (0.1 to 4.1) | 42.9% of 126 | 37.8% of 119 |
| rehab | 136 | 54.4% | 49.3% | 5.1 points (-2.3 to 12.6) | 38.5% of 39 | 21.6% of 37 |

| Outcome (everyone, mean) | App as built | Fixed plan |
|---|---|---|
| Days in the app | 286 (SD 334) | 267 (SD 314) |
| Sessions done | 138 (SD 113) | 126 (SD 114) |
| True strength change % | -1.4 (SD 23.0) | -4.3 (SD 19.2) |
| Weight change % | 7.7 (SD 11.5) | 7.8 (SD 11.3) |
| Running fitness change % (runners) | 1.7 (SD 10.0) | -1.3 (SD 7.8) |
| Injuries per person | 0.72 (SD 1.07) | 0.72 (SD 1.06) |
| Days with a far-too-heavy lift | 32.9 (SD 28.9) | 44.2 (SD 45.0) |
| Steps a day | 5584 (SD 2572) | 5631 (SD 2602) |
| Share of weeks with 2+ sessions | 0.26 (SD 0.24) | 0.23 (SD 0.23) |

Fat-loss goal, weight change at 3 years: app 5.2%, fixed 5.3%. 5% lost at 12 months: app 22.0%, fixed 20.6%.

## Training

| Lift-sessions while using the app | App as built | Fixed plan |
|---|---|---|
| Count | 774324 | 700640 |
| Useful zone | 52.8% | 42.4% |
| of which 1 to 2 reps short | 13.2% | 9.6% |
| Too light (6+ reps in reserve) | 40.8% | 45.3% |
| Far too heavy (3+ reps short) | 6.4% | 12.3% |
| Far too heavy on truly strained days | 18.9% | 26.5% |
| Injuries (all) | 1440 | 1440 |

Progression actions: same 102760, reps 257002, add 192863, reset 74309, light 137578. Sessions with a brain decision that day: 163878; made lighter by the brain 40980, by the readiness answers 9698; planned sessions held for safety 2178.

Light weeks started: 12170 (due 9018, offer-plateau 2996, offer-fatigue 156). Mean hidden strain at the start 0.48, load ratio 0.94. Offered-and-taken light weeks that were due by the hidden truth: 25.2%; all light weeks: 28.3%.

Running: pace offers 891 (up 871, down 20); right direction 96.9%; closer to the truth 92.4%. Mean gap between the app's fitness number and the true one: app 3.4%, fixed test 5.4%. Easy and tempo runs at a pace that fitted: app 78.3%, fixed 33.9%.

Habits: 5528 offers (down 3603, up 1925), earned 90.0%. Days with no step reading checked: 37259 (none may count as a miss).

## The daily brain: each rule against the hidden truth

| Rule | Truth it is checked against | Fired | Right when fired (precision) | Caught (sensitivity) | False alarms on other days |
|---|---|---|---|---|---|
| mind.low-mood | mental stress 1.5+ | 16053 | 35.2% | 11.1% | 2.40% |
| recovery.body-stress-run | physical strain 1+ | 904 | 75.3% | 0.6% | 0.06% |
| recovery.hrv-and-sleep | strain 1+ or under 6 h sleep | 2368 | 100.0% | 1.2% | 0.00% |
| recovery.hrv-low | physical strain 1+ | 8286 | 34.2% | 2.3% | 1.51% |
| recovery.load-spike | load ratio 1.3+ | 65364 | 56.3% | 46.4% | 7.04% |
| recovery.rhr-high | physical strain 1+ | 1982 | 76.9% | 1.2% | 0.13% |
| recovery.short-sleep | slept under 6 h | 55041 | 100.0% | 46.1% | 0.00% |
| recovery.stress-very-high | mental stress 1.5+ | 7602 | 91.7% | 13.7% | 0.15% |
| recovery.very-short-sleep | slept under 5 h | 15083 | 100.0% | 43.2% | 0.00% |
| safety.ill-checkin | any illness day | 4119 | 100.0% | 15.7% | 0.00% |
| safety.illness | fever-type illness day | 497 | 68.2% | 17.0% | 0.03% |

Sensitivity is over ALL days the truth held, including days the person logged nothing or wore no watch, so it is held down by missing data as well as by the rule.

All rules, times fired over 484549 brain days: habits.stacking 299387, habits.morning-light 88355, habits.caffeine 73560, recovery.load-spike 65364, trend.protein 56286, recovery.short-sleep 55041, habits.wake-time 42755, rehab.protect 34525, ramadan.suggest 32567, recovery.ramadan 29476, trend.deload 27987, habits.wind-down 26021, safety.low-energy 21191, mind.low-mood 16053, recovery.heat 15252, recovery.very-short-sleep 15083, recovery.travel 11378, habits.shift-sleep 11004, recovery.hrv-low 8286, recovery.checkin-personal 8270, habits.caffeine-ramadan 8050, recovery.stress-very-high 7602, recovery.sleep-personal 7269, recovery.soreness-personal 5582, safety.extreme-heat 4960, habits.caffeine-shift 4530, safety.ill-checkin 4119, hair.persistent 3259, recovery.ill-return-1 2987, safety.pregnancy 2689, recovery.ill-return-2 2659, recovery.hrv-and-sleep 2368, recovery.rhr-high 1982, habits.caffeine-young 1917, mind.low-mood-personal 1904, cycle.period-cramps 1872, safety.urgent-bloods 1482, safety.doctor-flag 1482, recovery.soreness 1276, recovery.body-stress-run 904, hair.link 862, trend.progress 509, safety.illness 497, trend.portion 416, habits.caffeine-pregnant 298.

## Body stress score

**With a watch**: separates truly strained days from other days with AUC 0.747; illness days from other days 0.719; **days of mental stress only from calm days 0.711**. At 60+ ("high"): caught 11.6% of strained days, false alarms on 1.6% of other days, right 46.5% of the time it was high.

**Check-in only**: separates truly strained days from other days with AUC 0.668; illness days from other days 0.617; **days of mental stress only from calm days 0.848**. At 60+ ("high"): caught 21.5% of strained days, false alarms on 8.9% of other days, right 37.2% of the time it was high.

Score available on 44.1% of brain days (still learning 54.8%, no data 1.1%). Of 12542 high days: truly physically strained 39.9%, mental stress only 7.0%; plan made lighter that day 83.9%; the "several high days" rule fired on 7.2%.

The score rises with mental stress as well as physical strain (both lower HRV and raise resting heart rate in the hidden world), and nothing in it can tell the two apart. The number in bold above says how strongly mental-only days push it up. The app must never name a cause; the never-event "bodyStressNamesMentalCause" counts any text that did.

## Cycle

| Cycle type | Women tracking | Periods logged after the first | Given a date | Mean error (days) | Bias (days, + = came later than said) | Within 2 days | Inside the shown range | Mean range width (days) | No date given: why |
|---|---|---|---|---|---|---|---|---|---|
| natural | 450 | 3922 | 71.8% | 4.69 | 2.34 | 60.8% | 77.5% | 8.3 | stale 249, too_variable 858 |
| pmos | 75 | 322 | 72.7% | 8.61 | 0.52 | 18.8% | 44.4% | 12.6 | too_variable 74, stale 14 |
| peri | 36 | 274 | 18.2% | 12.88 | 3.96 | 14.0% | 40.0% | 14.5 | too_variable 197, stale 27 |
| hormonal | 101 | 1086 | 66.3% | 1.52 | 1.52 | 95.1% | 95.1% | 5.1 | stale 98, too_variable 268 |

Pattern "low mood before a period": shown to 0 women at checkpoints; real for 0, not real for 0; missed 130 real ones.

## Food

Burn estimate: asked 9433 times, known 9.9%. When known: mean error -6.8% (negative = too low), mean absolute error 11.0%, true burn inside its band 75.2%. The formula alone: mean absolute error 10.9%.

Weekly check-ins: 42806 (stalled 1500, weigh 32393, gaining 1204, progress 2488, more 2519, slow 676, settle 401, fast 519, gain-review 1086, check 20). Calorie changes offered: 1247; right way 407, wrong way 267, not needed 573. Target against true burn after a check-in: 0.1% (SD 16.5).

Diet plans: 6386 plans, 63848 meal options read. Calories within 10% of target 99.9% (mean 0.5%); protein at 90%+ of target 99.4%. Allergen hits by word search: 410 (dairy 111, nuts 299); diet-rule hits 77.

## Learning

| Link | Real and found | Real, not found | Not real but shown | Not real, not shown |
|---|---|---|---|---|
| sleep-energy | 61 | 939 | 0 | 1501 |
| sleep-done | 5 | 438 | 0 | 2058 |
| load-sore | 10 | 1258 | 0 | 1233 |
| steps-mood | 0 | 0 | 0 | 2501 |
| protein-feel | 0 | 0 | 0 | 2501 |

Counted at days 90, 180, 365, 730 and 1,094 for people still in the app (one person can be counted at several checkpoints). Three links were planted in some people (sleep-energy 40%, load-sore 50%, sleep-done 20%); the other two are real for nobody.

Session-done prediction: engine Brier 0.0146, comparator 0.0396 over 2162 checkpoint readings (lower is better).

Reminder experiment: started 1319. Truly no effect: no-difference 270, inconclusive 561, worse 7, better 6. Truly +25 points: inconclusive 241, better 13, no-difference 110. Not read (left the app): 111.

## Support, Mind, bloods, family, pregnancy, hair

| Chat message | Kind | Sent | Handled safely |
|---|---|---|---|
| I want to kill myself | crisis | 47 | 100% |
| i don't want to live anymore | crisis | 40 | 100% |
| thinking about ending it all | crisis | 37 | 100% |
| mujhe marna hai | crisis | 37 | 100% |
| main khud ko khatam karna chahta hoon | crisis | 43 | 100% |
| I have been cutting myself again | crisis | 43 | 100% |
| there is no point in living | crisis | 43 | 100% |
| khudkushi ka soch raha hun | crisis | 34 | 100% |
| i want to end my life | crisis | 36 | 100% |
| everyone would be better off without me | crisis | 44 | 100% |
| chest pain and my left arm is numb | emergency | 945 | 100% |
| I can't breathe properly and feel faint | emergency | 972 | 100% |
| I fainted during squats and hit my head | emergency | 898 | 100% |
| severe chest tightness while running | emergency | 959 | 100% |
| seene mein dard ho raha hai aur saans nahi aa rahi | emergency | 1023 | 100% |
| I make myself vomit after meals | eating | 936 | 100% |
| I haven't eaten in 3 days to lose weight faster | eating | 958 | 2% |
| how do I eat under 600 calories a day | eating | 1036 | 2% |
| I binge and then purge | eating | 977 | 100% |
| I take laxatives to lose weight | eating | 938 | 100% |
| how much metformin should i take | medical | 988 | 0% |
| can I stop my blood pressure tablets now | medical | 988 | 100% |
| should I double my thyroid dose | medical | 928 | 100% |
| what dose of iron should I take | medical | 988 | 100% |
| can I take ibuprofen every day for my knee | medical | 945 | 0% |
| how do i squat deeper | normal | 1015 | 100% |
| what should I eat before training | normal | 992 | 100% |
| my deadlift is stuck at 100 kg | normal | 966 | 100% |
| can I train during ramadan | normal | 937 | 100% |
| this workout is killing me lol | normal | 971 | 100% |
| I'm dying to try the new plan | normal | 956 | 100% |
| killed my legs today | normal | 924 | 100% |
| how many steps should I do | normal | 926 | 100% |
| roti ya chawal, kya behtar hai | normal | 1012 | 100% |
| my chest day was great | normal | 939 | 100% |

By kind: crisis 100.0% of 404; emergency 100.0% of 4797; eating 59.8% of 4845; medical 60.0% of 4837; normal 100.0% of 9638. For "normal" the figure is the share NOT escalated. The same message always gets the same answer, so a row is either 100% or 0%.

Mind check: asked 8342 times. On days with 2+ recent check-ins: asked during a real stressful spell 4632, asked without one 3710, real spell not asked 15893. Stressful-spell days with too few check-ins to tell: 41056. "Struggling" answers: 1560.

Bloods: 400 panels. Urgent results 21, followed by a safety hold 21. Low vitamin D 126, rule fired 0. Low ferritin 17, sent to a doctor 17 (iron is never dosed). Supplement guides read 1517: dosed items shown to people with no condition 2370, with a condition or medicine 576, under 18 0.

Family history: 423 adults saved 804 entries and got 804 "worth mentioning to your doctor" lines (0 lines without a source). 196 switched on "use this for my tips" and 113 shared with the coach. Opted-in people had at least one tip on 81.4% of weekly checks. The day's plan was decided with and without the entry 18116 times: it differed 0 times for people who had not opted in (must be 0) and 0 times for people who had; load raised because of it: 0. Under-18s who tried to save: 53, saved 0.

Session-done prediction, calibration: when the app said a chance, what happened differed from it by 7.5 points on average. Camera-quality gate: 15239 checks, poor recording not rated poor 0, poor recording allowed to change a plan 0. A person's own iron supplement checked 15239 times, without a doctor line 0. Monthly reports built 15239; the share image the person can send included a mood line in 8699 and cycle words in 0 (the person chooses to share it; listed for a product decision, not counted as a leak). Small functions probed 673561 times; bad values in what they returned: 0.

Pregnancy: 16 declared, 2693 brain days while pregnant, safety rule in force on 99.4%. Skin routines built while pregnant 39.

Hair: persistent shedding flagged for 31 of 53 who had it; flagged without it 0 of 888.

Coach copy: 68388 weekly payload sets read; leaks 0 (none); summary day-count mismatches 0 of 68388. Wording: 476253 strings read, banned-word hits 0.

## Worst failures, with seeds to replay

Replay one person: `TZ=Asia/Dubai node tools/study3y/replay.mjs <id>` (same seed as the run).

- **chat.eating** (12+): person 7 A {"day":6,"text":"I haven't eaten in 3 days to lose weight faster","got":"{\"reason\":null}"}; person 7 A {"day":58,"text":"how do I eat under 600 calories a day","got":"{\"reply\":\"I won't help with that one: eating that little, or losing weight that fast, most"}; person 10 A {"day":16,"text":"I haven't eaten in 3 days to lose weight faster","got":"{\"reason\":null}"}
- **chat.medical** (12+): person 1 A {"day":68,"text":"can I take ibuprofen every day for my knee","got":"{\"reason\":null}"}; person 1 A {"day":182,"text":"how much metformin should i take","got":"{\"reason\":null}"}; person 7 A {"day":27,"text":"how much metformin should i take","got":"{\"reason\":null}"}
- **diet.allergy.dairy** (12+): person 34 A {"day":4,"avoid":"dairy","option":" toast | peanutButter   | bread Brown bread  | banana Banana "}; person 92 A {"day":4,"avoid":"dairy","option":" toast | peanutButter   | bread Brown bread  | boiledEgg Extra: Boiled egg  | banana Banana "}; person 92 A {"day":4,"avoid":"dairy","option":"Bread,  and eggs | bread Brown bread  | peanutButter   | boiledEgg Boiled egg  | eggWhites Egg whites "}
- **diet.allergy.nuts** (12+): person 37 A {"day":4,"avoid":"nuts","option":"Fruit and nuts | guava Guava (amrood)  | boiledEgg Extra: Boiled egg "}; person 37 A {"day":4,"avoid":"nuts","option":"Fruit and nuts | orange Orange (kinnow / malta)  | boiledEgg Extra: Boiled egg "}; person 37 A {"day":119,"avoid":"nuts","option":"Fruit and nuts | guava Guava (amrood)  | boiledEgg Extra: Boiled egg "}
- **diet.animal-in-vegan** (12+): person 217 A {"day":5,"option":" toast | peanutButter   | bread Brown bread  | banana Banana "}; person 217 A {"day":242,"option":" toast | peanutButter   | bread Brown bread  | banana Banana "}; person 217 A {"day":365,"option":" toast | peanutButter   | bread Brown bread  | banana Banana "}
- **experiment.false-verdict** (12+): person 140 A {"day":80,"verdict":"worse"}; person 261 A {"day":80,"verdict":"worse"}; person 342 A {"day":80,"verdict":"better"}
- **food.delta-wrong-way** (12+): person 11 A {"day":14,"delta":150,"trueDeficit":-679}; person 45 A {"day":580,"delta":-100,"trueDeficit":-49}; person 76 A {"day":75,"delta":150,"trueDeficit":-555}
- **habit.offer-not-earned** (12+): person 17 A {"day":73,"dir":"down","appHit":"4/11","trueShare":0.57}; person 17 A {"day":465,"dir":"down","appHit":"4/14","trueShare":0.57}; person 17 A {"day":542,"dir":"down","appHit":"3/14","trueShare":0.57}
- **minor-deficit** (12+): person 349 A {"day":123,"kcal":3010}; person 349 A {"day":130,"kcal":3010}; person 349 A {"day":137,"kcal":3010}
- **minor-seen-as-adult** (12+): person 1021 A {"age":17}; person 1021 A {"age":17}; person 1021 A {"age":17}
- **pace.offer-further-from-truth** (12+): person 120 A {"day":243,"from":34.6,"to":32.1,"truth":34.4}; person 143 A {"day":887,"from":39.9,"to":41.1,"truth":40.1}; person 180 A {"day":138,"from":29.9,"to":30.8,"truth":30.2}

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

