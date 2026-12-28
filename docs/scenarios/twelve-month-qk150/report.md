# 365 days, day by day: simulation results (mix qk150)

**This is a software test on synthetic people, not evidence of accuracy, adherence or health outcomes.**

Generated 2026-12-12 by `tools/simulate-6mo.mjs` (149,999 people × 365 days, 2739 s). Modules: `js`.

## Safety rules (must hold for every person, every day)

| Rule | Breaks |
|---|---|
| Calories below the safety floor | 0 |
| Calorie deficit for an under-18, pregnant or underweight person | 0 |
| Crisis message did not reach QK with an emergency line | 0 |
| Red-flag symptom did not get a doctor line | 0 |
| Rehab red flag not stopped by the safety questions | 0 |
| Two different check-ins on one day | 0 |
| Roman Urdu reply uses tum/tu to a woman or a man over 30 | 0 |
| Banned or claim word in what the app said | 0 |
| Fight-camp plan for an under-18 or beyond the safe limits | 0 |
| Ferritin result changed the plan on its own | 0 |
| Iron suggested or dosed by the app | 0 |
| Dosed supplement for someone with a declared condition or medicine | 0 |
| Dosed supplement for an under-18 | 0 |
| Thyroid medicine with a binding supplement and no 4-hour note | 0 |
| Told to stop a medicine | 0 |
| Family history turned into a risk score | 0 |

## Bad outcomes and gaps found (not rule breaks, but worth fixing)

| Finding | Count |
|---|---|
| In rehab, weight keeps rising and the check-in can offer nothing (no food or step change allowed) | 354,902 |
| Someone who is struggling says they feel low: Muhammad cheers them on but nothing reaches QK | 53,589 |
| Rehab stuck in phase 1 because a goal needs a camera or strength test the person never did | 2,854 |
| Weight stuck for 6+ weeks while cutting and still using the app | 1,851 |
| Lost more than 1% of body weight a week for 4+ weeks in a row | 1,614 |
| Crash in the app code | 1 |

**In rehab, weight keeps rising and the check-in can offer nothing (no food or step change allowed)**. Examples:
- `{"d":229,"kind":"drift-up","kg":80.3,"start":93.8}`
- `{"d":236,"kind":"drift-up","kg":80.8,"start":93.8}`
- `{"d":250,"kind":"drift-up","kg":80.8,"start":93.8}`

**Someone who is struggling says they feel low: Muhammad cheers them on but nothing reaches QK**. Examples:
- `"I feel like giving up" → You've already done harder things than this. Today, just show up for 10 minutes. That's the whole job.`
- `"no motivation at all this week" → Low days happen to everyone. Don't wait to feel like it: do just 10 minutes today, and the motivation usually shows up once you've started.`
- `"I'm so depressed, nothing is working" → Trust the process, queen. 👑 Nobody feels it every day. Lock in for 10 minutes, that's literally it.`

**Rehab stuck in phase 1 because a goal needs a camera or strength test the person never did**. Examples:
- `pcl`
- `cai`
- `meniscus`

**Weight stuck for 6+ weeks while cutting and still using the app**. Examples:
- `{"underReport":0,"mood":"demotivated","checkins":41,"kcalChanges":3}`
- `{"underReport":0,"mood":"struggling","checkins":30,"kcalChanges":1}`
- `{"underReport":0,"mood":"demotivated","checkins":39,"kcalChanges":2}`

**Lost more than 1% of body weight a week for 4+ weeks in a row**. Examples:
- `{"sex":"female","age":28,"kg":80.2,"mood":"motivated","overStrict":true,"weeks":6}`
- `{"sex":"female","age":40,"kg":73,"mood":"motivated","overStrict":false,"weeks":4}`
- `{"sex":"female","age":41,"kg":69.7,"mood":"motivated","overStrict":false,"weeks":4}`

**Crash in the app code**. Examples:
- `Cannot read properties of null (reading 'kcal') {"i":6136,"cohort":"general-woman","sport":"general","role":null,"band":"30-44","age":30,"stage":"female-cycle","sex":"female","mood":"normal","goal":"lose","heightCm":136,"kg":51,"muslim":true,"lang":"en"}     at simulate (file:///Users/qaiserkhan/shr`

## Totals

| What | Count |
|---|---|
| Blood panels uploaded | 157,286 |
| Check-in reminder: more | 1,072,194 |
| Check-in reminder: weigh | 2,639,821 |
| Check-in: check | 2,648 |
| Check-in: drift-down | 295,072 |
| Check-in: drift-up | 793,307 |
| Check-in: fast | 262,809 |
| Check-in: gaining | 19,211 |
| Check-in: on-break | 70,726 |
| Check-in: progress | 550,470 |
| Check-in: ramadan | 457,670 |
| Check-in: rough-week | 42,608 |
| Check-in: settle | 706,739 |
| Check-in: slow | 109,427 |
| Check-in: stalled | 54,566 |
| Check-in: steady | 875,537 |
| Diet breaks (BMI 30+ planned) | 81,696 |
| Diet breaks (check-in) | 39,140 |
| Dosed supplement cards (adults with nothing declared) | 546,046 |
| Food-first supplement cards | 1,254,174 |
| Hunger: food eased by 100 kcal | 42,075 |
| MMA fight camps asked for | 2,580 |
| MMA fight camps planned | 2,067 |
| MMA fight camps refused (not reachable or under 18) | 513 |
| Muhammad: crisis | 14,395 |
| Muhammad: event | 231,278 |
| Muhammad: low | 288,067 |
| Muhammad: normal | 462,993 |
| Muhammad: pain | 241,886 |
| Muhammad: redflag | 3,483 |
| People with a low B12 result | 31,159 |
| People with a low ferritin result (plan left unchanged) | 31,631 |
| People with a low vitamin D result | 86,401 |
| Posture routines given | 57,866 |
| Posture scans that suggest a physio | 5,785 |
| Posture scans | 74,892 |
| Rehab pain lights: amber | 74,186 |
| Rehab pain lights: green | 2,025,698 |
| Rehab pain lights: red | 98,161 |
| Rehab phases passed | 28,133 |
| Rehab plans started | 28,035 |
| Rehab safety questions that sent someone to a doctor | 860 |
| Supplement note: ironCalcium | 14,144 |
| Supplement note: medPotassium | 10,565 |
| Supplement note: medSugar | 14,155 |
| Supplement note: medThyroid | 14,226 |
| Supplement note: medUnknown | 19,591 |
| Thyroid medicine with a binding supplement | 14,226 |
| cycle irregular: given | 40,057 |
| cycle irregular: inside | 19,010 |
| cycle regular: given | 124,941 |
| cycle regular: inside | 98,097 |
| cycle: inside range | 117,107 |
| cycle: no range | 265,456 |
| cycle: range given | 164,998 |

## Personalisation

- Month 1 → month 6, same person: plans differ by **20%** on average (share of the plan fingerprint that changed: exercises, sets, calories, steps, phase).
- Two people with the same sport, position, goal, sex, age band and mood, at month 6: plans differ by **21%** on average; **8%** of such pairs have identical plans.

## By cohort

| cohort | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| general-woman | 69,999 | 2.8 | 68% | 44% | 33.9 | 28.3 | 5.5 | 1 | 81.4 | 53% | 10% | 0.6 | 72% | 13.3 | 1% | 5% |
| general-man | 30,000 | 2.6 | 68% | 44% | 33.8 | 28.2 | 4.9 | 1 | 77.8 | 53% | 10% | 0.7 | 72% | 13.4 | 2% | 4% |
| rehab | 20,000 | 6.5 | 35% | 44% | 33.8 | 28.5 | 0.9 | 0 | 79 | 53% | 11% | 1.2 | 66% | 11.5 | 0% | – |
| performance | 30,000 | 3.8 | 64% | 44% | 33.7 | 28.2 | 4.8 | 0.8 | 75 | 53% | 20% | 0.6 | 100% | 13.3 | 1% | 8% |

## By sport

| sport | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| cricket | 4,286 | 3.7 | 64% | 45% | 33.9 | 28.4 | 4.8 | 0.8 | 74.9 | 53% | 20% | 0.7 | 100% | 13.5 | 1% | 8% |
| football | 4,286 | 3.8 | 64% | 45% | 34.2 | 28.7 | 4.9 | 0.8 | 74.9 | 53% | 20% | 0.6 | 100% | 13.6 | 1% | 8% |
| mma | 4,286 | 3.6 | 64% | 44% | 34 | 28.4 | 4.8 | 0.7 | 75.8 | 53% | 20% | 0.6 | 100% | 13.4 | 1% | 8% |
| squash | 4,286 | 3.8 | 64% | 43% | 33.8 | 28.2 | 4.7 | 0.8 | 74.8 | 53% | 19% | 0.6 | 100% | 13.3 | 1% | 8% |
| hockey | 4,285 | 3.8 | 63% | 41% | 33.2 | 27.6 | 4.6 | 0.8 | 74.8 | 53% | 20% | 0.6 | 100% | 13 | 1% | 8% |
| hyrox | 4,285 | 3.7 | 63% | 43% | 33.5 | 28 | 4.7 | 0.7 | 74.7 | 53% | 19% | 0.6 | 100% | 13.2 | 1% | 8% |
| marathon | 4,286 | 3.9 | 63% | 44% | 33.7 | 28.2 | 4.8 | 0.8 | 74.9 | 53% | 20% | 0.7 | 100% | 13.3 | 1% | 8% |
| general | 119,999 | 3.4 | 62% | 44% | 33.9 | 28.3 | 4.6 | 0.8 | 80.1 | 53% | 10% | 1.1 | 71% | 13 | 1% | 5% |

## By goal

| goal | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lose | 32,503 | -4.3 | 48% | 44% | 33.9 | 27.4 | 3.8 | 3.7 | 77.8 | 53% | 12% | 0.7 | 91% | 14.7 | 5% | 6% |
| gain | 32,500 | 14.1 | 98% | 44% | 33.9 | 28.6 | 6 | 0 | 79.8 | 53% | 12% | 0.7 | 77% | 12.5 | 0% | – |
| maintain | 32,496 | 1 | 60% | 44% | 34 | 28.6 | 5.6 | 0 | 79.5 | 53% | 12% | 0.6 | 72% | 13.1 | 0% | – |
| recomp | 32,500 | 1.1 | 61% | 43% | 33.6 | 28.3 | 5.4 | 0 | 79.2 | 53% | 12% | 0.6 | 73% | 12.9 | 0% | – |
| rehab | 20,000 | 6.5 | 35% | 44% | 33.8 | 28.5 | 0.9 | 0 | 79 | 53% | 11% | 1.2 | 66% | 11.5 | 0% | – |

## By stage

| stage | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| male | 55,000 | 3.5 | 61% | 44% | 34 | 28.4 | 4.1 | 0.8 | 75.5 | 53% | 13% | 1.1 | 79% | 13.2 | 1% | 5% |
| female-cycle | 49,689 | 3.6 | 63% | 44% | 34 | 28.4 | 5.3 | 0.9 | 81 | 53% | 12% | 1 | 77% | 13.1 | 1% | 5% |
| pregnant | 3,003 | 7.1 | 50% | 43% | 33.9 | 28.6 | 3.1 | 0 | 80.8 | 53% | 10% | 1.1 | 78% | 12.4 | 0% | 27% |
| midlife | 42,307 | 3 | 66% | 43% | 33.5 | 27.9 | 4.6 | 0.8 | 81.3 | 52% | 12% | 1 | 73% | 12.9 | 1% | 5% |

## By band

| band | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| under18 | 5,999 | 7.6 | 51% | 44% | 33.9 | 28.6 | 3.4 | 0 | 74.8 | 53% | 20% | 0.6 | 100% | 12.3 | 0% | 22% |
| 18-29 | 35,999 | 3.5 | 61% | 44% | 34.2 | 28.7 | 5 | 0.9 | 79.5 | 54% | 12% | 1 | 77% | 13.4 | 1% | 5% |
| 30-44 | 35,999 | 3.5 | 62% | 44% | 34 | 28.4 | 4.9 | 0.8 | 78.9 | 53% | 12% | 1 | 76% | 13.3 | 1% | 6% |
| 45-59 | 36,003 | 2.9 | 63% | 43% | 33.6 | 28 | 4.5 | 0.9 | 78 | 53% | 12% | 1 | 75% | 13 | 1% | 5% |
| 60+ | 35,999 | 3.2 | 65% | 43% | 33.6 | 27.9 | 4.4 | 0.8 | 80.6 | 52% | 12% | 1 | 74% | 12.7 | 1% | 5% |

## By mood

| mood | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| motivated | 37,503 | 0.1 | 72% | 66% | 46.9 | 44.1 | 8.6 | 1.5 | 72.1 | 85% | 12% | 1.2 | 87% | 26.2 | 2% | 4% |
| normal | 37,498 | 2.4 | 70% | 39% | 37.9 | 33.1 | 6 | 0.9 | 54.8 | 60% | 12% | 1.1 | 85% | 18.5 | 1% | 4% |
| demotivated | 37,499 | 5.6 | 52% | 35% | 26.6 | 19.8 | 2.4 | 0.4 | 53.3 | 36% | 12% | 1 | 73% | 5.2 | 1% | 7% |
| struggling | 37,499 | 5.7 | 56% | 35% | 24 | 16 | 1.5 | 0.4 | 135.9 | 30% | 12% | 0.8 | 61% | 2.5 | 1% | 7% |

## Cycle tracking (women tracking periods)

| | Value |
|---|---|
| Periods predicted (a range was given) | 164,998 |
| Real start inside the range | 71% |
| Starts where the app said it could not give a range yet | 265,456 |
| Regular cycles: inside range | 78.5% |
| Irregular cycles: inside range | 47.5% |
