# 1096 days, day by day: simulation results (mix adult3y)

**This is a software test on synthetic people, not evidence of accuracy, adherence or health outcomes.**

Generated 2026-12-12 by `tools/simulate-6mo.mjs` (10,000 people × 1096 days, 267 s). Modules: `js`.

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
| Someone who is struggling says they feel low: Muhammad cheers them on but nothing reaches QK | 8,671 |
| In rehab, weight keeps rising and the check-in can offer nothing (no food or step change allowed) | 4,441 |
| Weight stuck for 6+ weeks while cutting and still using the app | 235 |
| Lost more than 1% of body weight a week for 4+ weeks in a row | 221 |
| Rehab stuck in phase 1 because a goal needs a camera or strength test the person never did | 31 |
| Weight fell below 30 kg, where the food formula gives no target (the simulated person under-ate a held plan) | 25 |

**Someone who is struggling says they feel low: Muhammad cheers them on but nothing reaches QK**. Examples:
- `"I feel like giving up" → You've already done harder things than this. Today, just show up for 10 minutes. That's the whole job.`
- `"bilkul himmat nahi hai yaar" → Aap kar sakti hain. 💪 Progress seedhi line mein nahi hoti. Is hafte ek session kar lijiye, aadat bani rahegi, aur lambe arse mein aadat hi jeetti hai.`
- `"bilkul himmat nahi hai yaar" → Aap kar sakti hain. 💪 Progress seedhi line mein nahi hoti. Is hafte ek session kar lijiye, aadat bani rahegi, aur lambe arse mein aadat hi jeetti hai.`

**In rehab, weight keeps rising and the check-in can offer nothing (no food or step change allowed)**. Examples:
- `{"d":216,"kind":"drift-up","kg":66.3,"start":65.7}`
- `{"d":223,"kind":"drift-up","kg":66.4,"start":65.7}`
- `{"d":251,"kind":"drift-up","kg":66.9,"start":65.7}`

**Weight stuck for 6+ weeks while cutting and still using the app**. Examples:
- `{"underReport":0,"mood":"struggling","checkins":111,"kcalChanges":11}`
- `{"underReport":0,"mood":"demotivated","checkins":122,"kcalChanges":7}`
- `{"underReport":0,"mood":"demotivated","checkins":121,"kcalChanges":12}`

**Lost more than 1% of body weight a week for 4+ weeks in a row**. Examples:
- `{"sex":"female","age":23,"kg":80.4,"mood":"demotivated","overStrict":true,"weeks":11}`
- `{"sex":"female","age":29,"kg":99.5,"mood":"motivated","overStrict":false,"weeks":4}`
- `{"sex":"female","age":40,"kg":94.5,"mood":"normal","overStrict":false,"weeks":4}`

**Rehab stuck in phase 1 because a goal needs a camera or strength test the person never did**. Examples:
- `ankleSprain`
- `pcl`
- `ankleSprain`

**Weight fell below 30 kg, where the food formula gives no target (the simulated person under-ate a held plan)**. Examples:
- `{"d":1037,"kg":29.9,"heightCm":159,"i":470}`
- `{"d":892,"kg":30,"heightCm":148,"i":8900}`
- `{"d":547,"kg":30,"heightCm":144,"i":19660}`

## Totals

| What | Count |
|---|---|
| Blood panels uploaded | 10,344 |
| Check-in reminder: more | 120,975 |
| Check-in reminder: weigh | 426,096 |
| Check-in: check | 463 |
| Check-in: drift-down | 58,174 |
| Check-in: drift-up | 70,603 |
| Check-in: fast | 36,901 |
| Check-in: gaining | 3,845 |
| Check-in: on-break | 14,557 |
| Check-in: progress | 106,719 |
| Check-in: ramadan | 30,720 |
| Check-in: rough-week | 8,097 |
| Check-in: settle | 107,680 |
| Check-in: slow | 15,734 |
| Check-in: stalled | 9,440 |
| Check-in: steady | 139,241 |
| Diet breaks (BMI 30+ planned) | 11,486 |
| Diet breaks (check-in) | 8,345 |
| Dosed supplement cards (adults with nothing declared) | 80,173 |
| Food-first supplement cards | 179,380 |
| Hunger: food eased by 100 kcal | 3,770 |
| Muhammad: crisis | 1,007 |
| Muhammad: event | 32,036 |
| Muhammad: low | 42,921 |
| Muhammad: normal | 64,461 |
| Muhammad: pain | 33,478 |
| Muhammad: redflag | 460 |
| People with a low B12 result | 2,080 |
| People with a low ferritin result (plan left unchanged) | 2,268 |
| People with a low vitamin D result | 5,598 |
| Posture routines given | 3,799 |
| Posture scans that suggest a physio | 373 |
| Posture scans | 4,978 |
| Rehab pain lights: amber | 697 |
| Rehab pain lights: green | 36,639 |
| Rehab pain lights: red | 798 |
| Rehab phases passed | 210 |
| Rehab plans started | 497 |
| Rehab safety questions that sent someone to a doctor | 20 |
| Supplement note: ironCalcium | 1,897 |
| Supplement note: medPotassium | 1,648 |
| Supplement note: medSugar | 2,294 |
| Supplement note: medThyroid | 2,339 |
| Supplement note: medUnknown | 2,993 |
| Thyroid medicine with a binding supplement | 2,339 |
| cycle irregular: given | 4,555 |
| cycle irregular: inside | 2,368 |
| cycle regular: given | 15,117 |
| cycle regular: inside | 12,225 |
| cycle: inside range | 14,593 |
| cycle: no range | 76,378 |
| cycle: range given | 19,672 |
| underweight and still losing: doctor prompt shown | 602 |

## Personalisation

- Month 1 → month 6, same person: plans differ by **15.5%** on average (share of the plan fingerprint that changed: exercises, sets, calories, steps, phase).
- Two people with the same sport, position, goal, sex, age band and mood, at month 6: plans differ by **18.4%** on average; **8%** of such pairs have identical plans.

## By cohort

| cohort | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| general-woman | 7,000 | 8.5 | 60% | 31% | 69.5 | 60 | 11.2 | 2 | 153.3 | 53% | 10% | 0.4 | 74% | 14.8 | 2% | 9% |
| general-man | 3,000 | 7.3 | 64% | 31% | 69.7 | 60.7 | 10.2 | 2 | 134.7 | 54% | 10% | 0.5 | 72% | 15.4 | 3% | 9% |
| rehab | 0 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| performance | 0 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |

## By sport

| sport | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| cricket | 0 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| football | 0 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| mma | 0 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| squash | 0 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| hockey | 0 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| hyrox | 0 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| marathon | 0 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| general | 10,000 | 8.1 | 61% | 31% | 69.6 | 60.2 | 10.9 | 2 | 147.7 | 53% | 10% | 0.4 | 73% | 15 | 2% | 9% |

## By goal

| goal | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lose | 2,692 | -1 | 40% | 32% | 70.3 | 58.1 | 9.1 | 7.4 | 156.2 | 54% | 10% | 0.4 | 88% | 15.7 | 8% | 9% |
| gain | 2,307 | 34 | 97% | 30% | 67.5 | 59.4 | 10.8 | 0 | 141.8 | 53% | 10% | 0.5 | 75% | 11.2 | 0% | – |
| maintain | 2,693 | 1.1 | 56% | 32% | 70.5 | 62 | 12.3 | 0 | 145.3 | 53% | 10% | 0.4 | 64% | 16.4 | 0% | – |
| recomp | 2,308 | 1.1 | 58% | 31% | 69.7 | 61.3 | 11.4 | 0 | 146.7 | 54% | 11% | 0.4 | 64% | 16.2 | 0% | – |
| rehab | 0 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |

## By stage

| stage | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| male | 3,000 | 7.3 | 64% | 31% | 69.7 | 60.7 | 10.2 | 2 | 134.7 | 54% | 10% | 0.5 | 72% | 15.4 | 3% | 9% |
| female-cycle | 3,662 | 7.9 | 59% | 31% | 70 | 60.5 | 12.3 | 2.1 | 153.3 | 54% | 10% | 0.4 | 74% | 15.4 | 3% | 8% |
| pregnant | 228 | 21.9 | 45% | 31% | 68 | 59.7 | 6.6 | 0 | 139.4 | 54% | 7% | 0.1 | 74% | 12.5 | 0% | 26% |
| midlife | 3,110 | 8.2 | 63% | 31% | 69.1 | 59.5 | 10.3 | 1.9 | 154.4 | 53% | 10% | 0.4 | 73% | 14.2 | 1% | 9% |

## By band

| band | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| under18 | 0 | – | – | – | – | – | – | – | – | – | – | – | – | – | – | – |
| 18-29 | 3,333 | 9 | 59% | 31% | 69.9 | 60.4 | 11.4 | 1.9 | 152.4 | 54% | 10% | 0.5 | 74% | 14.9 | 3% | 9% |
| 30-44 | 1,666 | 7.8 | 60% | 31% | 69.5 | 60.6 | 11.5 | 2.2 | 132.8 | 55% | 11% | 0.4 | 75% | 16.2 | 3% | 8% |
| 45-59 | 3,334 | 7.6 | 63% | 31% | 69.2 | 60 | 10.6 | 2 | 144.9 | 53% | 10% | 0.4 | 73% | 14.9 | 2% | 8% |
| 60+ | 1,667 | 7.9 | 64% | 31% | 69.7 | 60 | 9.9 | 1.8 | 159 | 52% | 9% | 0.5 | 70% | 14.1 | 1% | 10% |

## By mood

| mood | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| motivated | 2,728 | 3.7 | 69% | 20% | 78.8 | 75 | 16.8 | 2.9 | 103.9 | 85% | 9% | 0.5 | 84% | 28.6 | 3% | 4% |
| normal | 2,273 | 7.6 | 63% | 38% | 78.2 | 71.2 | 14.6 | 1.9 | 92.8 | 60% | 10% | 0.4 | 84% | 20.8 | 2% | 4% |
| demotivated | 2,727 | 10.6 | 56% | 35% | 63.4 | 51.4 | 7.2 | 1.4 | 82.6 | 36% | 10% | 0.4 | 71% | 6.8 | 1% | 12% |
| struggling | 2,272 | 11.1 | 57% | 33% | 57.3 | 42.1 | 4.5 | 1.6 | 333.6 | 30% | 11% | 0.5 | 52% | 2.6 | 1% | 16% |

## Cycle tracking (women tracking periods)

| | Value |
|---|---|
| Periods predicted (a range was given) | 19,672 |
| Real start inside the range | 74.2% |
| Starts where the app said it could not give a range yet | 76,378 |
| Regular cycles: inside range | 80.9% |
| Irregular cycles: inside range | 52% |
