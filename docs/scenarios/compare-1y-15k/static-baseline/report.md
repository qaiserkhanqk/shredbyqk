# 365 days, day by day: simulation results (mix qk150)

**This is a software test on synthetic people, not evidence of accuracy, adherence or health outcomes.**

Generated 2026-12-12 by `tools/simulate-6mo.mjs` (15,000 people × 365 days, 350 s). Modules: `js`.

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
| In rehab, weight keeps rising and the check-in can offer nothing (no food or step change allowed) | 28,067 |
| Someone who is struggling says they feel low: Muhammad cheers them on but nothing reaches QK | 4,707 |
| Weight stuck for 6+ weeks while cutting and still using the app | 402 |
| Rehab stuck in phase 1 because a goal needs a camera or strength test the person never did | 276 |
| Lost more than 1% of body weight a week for 4+ weeks in a row | 173 |

**In rehab, weight keeps rising and the check-in can offer nothing (no food or step change allowed)**. Examples:
- `{"d":210,"kind":"drift-up","kg":69.8,"start":65.5}`
- `{"d":220,"kind":"drift-up","kg":69.7,"start":65.5}`
- `{"d":235,"kind":"drift-up","kg":70.6,"start":65.5}`

**Someone who is struggling says they feel low: Muhammad cheers them on but nothing reaches QK**. Examples:
- `"I feel like giving up" → You've already done harder things than this. Today, just show up for 10 minutes. That's the whole job.`
- `"bilkul himmat nahi hai yaar" → Aap kar sakti hain. 💪 Progress seedhi line mein nahi hoti. Is hafte ek session kar lijiye, aadat bani rahegi, aur lambe arse mein aadat hi jeetti hai.`
- `"bilkul himmat nahi hai yaar" → Aap kar sakti hain. 💪 Progress seedhi line mein nahi hoti. Is hafte ek session kar lijiye, aadat bani rahegi, aur lambe arse mein aadat hi jeetti hai.`

**Weight stuck for 6+ weeks while cutting and still using the app**. Examples:
- `{"underReport":0,"mood":"normal","checkins":33,"kcalChanges":0}`
- `{"underReport":0,"mood":"struggling","checkins":39,"kcalChanges":0}`
- `{"underReport":529,"mood":"normal","checkins":36,"kcalChanges":0}`

**Rehab stuck in phase 1 because a goal needs a camera or strength test the person never did**. Examples:
- `meniscus`
- `acl`
- `mcl`

**Lost more than 1% of body weight a week for 4+ weeks in a row**. Examples:
- `{"sex":"female","age":28,"kg":112.3,"mood":"normal","overStrict":true,"weeks":11}`
- `{"sex":"female","age":23,"kg":80.4,"mood":"demotivated","overStrict":true,"weeks":14}`
- `{"sex":"female","age":48,"kg":75,"mood":"struggling","overStrict":true,"weeks":22}`

## Totals

| What | Count |
|---|---|
| Blood panels uploaded | 15,623 |
| Check-in reminder: more | 79,123 |
| Check-in reminder: weigh | 231,109 |
| Check-in: check | 354 |
| Check-in: drift-down | 47,714 |
| Check-in: drift-up | 125,046 |
| Check-in: fast | 30,164 |
| Check-in: gaining | 8,555 |
| Check-in: progress | 62,198 |
| Check-in: ramadan | 46,030 |
| Check-in: rough-week | 7,042 |
| Check-in: slow | 14,635 |
| Check-in: stalled | 17,370 |
| Check-in: steady | 72,397 |
| Diet breaks (BMI 30+ planned) | 10,013 |
| Dosed supplement cards (adults with nothing declared) | 54,785 |
| Food-first supplement cards | 122,782 |
| Hunger: food eased by 100 kcal | 4,182 |
| MMA fight camps asked for | 254 |
| MMA fight camps planned | 254 |
| Muhammad: crisis | 1,223 |
| Muhammad: event | 22,960 |
| Muhammad: low | 29,350 |
| Muhammad: normal | 46,351 |
| Muhammad: pain | 23,801 |
| Muhammad: redflag | 330 |
| People with a low B12 result | 3,138 |
| People with a low ferritin result (plan left unchanged) | 2,268 |
| People with a low vitamin D result | 8,613 |
| Posture routines given | 5,725 |
| Posture scans that suggest a physio | 561 |
| Posture scans | 7,470 |
| Rehab pain lights: amber | 7,428 |
| Rehab pain lights: green | 204,874 |
| Rehab pain lights: red | 9,716 |
| Rehab phases passed | 2,828 |
| Rehab plans started | 2,799 |
| Rehab safety questions that sent someone to a doctor | 68 |
| Supplement note: ironCalcium | 1,422 |
| Supplement note: medPotassium | 989 |
| Supplement note: medSugar | 1,418 |
| Supplement note: medThyroid | 1,155 |
| Supplement note: medUnknown | 1,949 |
| Thyroid medicine with a binding supplement | 1,155 |
| cycle irregular: given | 3,012 |
| cycle irregular: inside | 1,461 |
| cycle regular: given | 9,868 |
| cycle regular: inside | 7,779 |
| cycle: inside range | 9,240 |
| cycle: no range | 19,056 |
| cycle: range given | 12,880 |
| underweight and still losing: doctor prompt shown | 339 |

## Personalisation

- Month 1 → month 6, same person: plans differ by **14.9%** on average (share of the plan fingerprint that changed: exercises, sets, calories, steps, phase).
- Two people with the same sport, position, goal, sex, age band and mood, at month 6: plans differ by **17.8%** on average; **8.4%** of such pairs have identical plans.

## By cohort

| cohort | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| general-woman | 7,000 | 5.6 | 45% | 44% | 34 | 28.8 | 0 | 0.8 | 79.9 | 54% | 10% | 0.6 | 54% | 12.4 | 1% | 12% |
| general-man | 3,000 | 5.6 | 45% | 46% | 33.8 | 28.7 | 0 | 0.8 | 72.1 | 54% | 10% | 0.7 | 58% | 12.5 | 2% | 11% |
| rehab | 2,000 | 3.8 | 30% | 44% | 34 | 28.9 | 0 | 0 | 75.1 | 54% | 11% | 1.2 | 51% | 12.4 | 0% | – |
| performance | 3,000 | 6.1 | 44% | 44% | 33.9 | 28.7 | 0 | 0.6 | 69.4 | 53% | 20% | 0.7 | 100% | 12.6 | 1% | 11% |

## By sport

| sport | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| cricket | 428 | 7.2 | 43% | 44% | 33 | 28.2 | 0 | 0 | 65.1 | 54% | 21% | 0.7 | 100% | 12 | 1% | 9% |
| football | 429 | 6.1 | 46% | 45% | 33.8 | 28.9 | 0 | 0.7 | 67.8 | 54% | 21% | 0.7 | 100% | 13 | 1% | 11% |
| mma | 429 | 6.1 | 45% | 46% | 35.3 | 29.7 | 0 | 0.9 | 74.7 | 53% | 22% | 0.6 | 100% | 12.6 | 1% | 13% |
| squash | 428 | 5.9 | 43% | 42% | 33.4 | 28.4 | 0 | 0.8 | 67.8 | 53% | 19% | 0.6 | 100% | 12.5 | 2% | 8% |
| hockey | 428 | 5 | 46% | 40% | 32.6 | 27.6 | 0 | 0.9 | 66.3 | 53% | 20% | 0.6 | 100% | 12.4 | 1% | 6% |
| hyrox | 429 | 6.7 | 40% | 44% | 34 | 28.8 | 0 | 0 | 69.6 | 54% | 17% | 0.6 | 100% | 12.3 | 2% | 13% |
| marathon | 429 | 5.8 | 45% | 48% | 35 | 29.6 | 0 | 1 | 74.1 | 54% | 23% | 0.8 | 100% | 13.3 | 1% | 16% |
| general | 12,000 | 5.3 | 43% | 44% | 34 | 28.8 | 0 | 0.7 | 77.2 | 54% | 10% | 1.1 | 55% | 12.4 | 1% | 12% |

## By goal

| goal | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lose | 3,500 | 1.2 | 30% | 45% | 34.3 | 29 | 0 | 2.9 | 77.5 | 54% | 13% | 0.6 | 76% | 13.2 | 5% | 11% |
| gain | 3,000 | 15.1 | 92% | 42% | 33.4 | 28.4 | 0 | 0 | 74 | 54% | 13% | 0.7 | 71% | 11.9 | 0% | – |
| maintain | 3,500 | 3.8 | 31% | 45% | 34 | 28.8 | 0 | 0 | 75 | 53% | 12% | 0.6 | 59% | 12.7 | 0% | – |
| recomp | 3,000 | 3.8 | 32% | 45% | 34 | 28.8 | 0 | 0 | 76 | 54% | 12% | 0.7 | 58% | 12 | 0% | – |
| rehab | 2,000 | 3.8 | 30% | 44% | 34 | 28.9 | 0 | 0 | 75.1 | 54% | 11% | 1.2 | 51% | 12.4 | 0% | – |

## By stage

| stage | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| male | 8,000 | 5.4 | 41% | 45% | 33.9 | 28.8 | 0 | 0.5 | 71.8 | 54% | 14% | 1.1 | 72% | 12.5 | 1% | 11% |
| female-cycle | 3,662 | 5.6 | 44% | 45% | 34.6 | 29.4 | 0 | 0.9 | 80.4 | 54% | 10% | 0.6 | 56% | 12.8 | 1% | 10% |
| pregnant | 228 | 8.5 | 43% | 42% | 33.3 | 27.9 | 0 | 0 | 74.3 | 54% | 7% | 0.9 | 50% | 11.6 | 0% | 11% |
| midlife | 3,110 | 5.3 | 47% | 44% | 33.4 | 28.2 | 0 | 0.8 | 79.7 | 53% | 10% | 0.6 | 53% | 12 | 1% | 14% |

## By band

| band | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| under18 | 857 | 7 | 41% | 44% | 33.5 | 28.5 | 0 | 0 | 67.4 | 54% | 19% | 0.6 | 100% | 12.1 | 2% | 11% |
| 18-29 | 4,428 | 5.9 | 41% | 44% | 34.1 | 28.9 | 0 | 0.7 | 77.5 | 54% | 11% | 1.1 | 60% | 12.4 | 1% | 9% |
| 30-44 | 2,858 | 5.5 | 42% | 46% | 34.6 | 29.5 | 0 | 0.8 | 72.5 | 55% | 14% | 1 | 70% | 13.3 | 1% | 12% |
| 45-59 | 4,428 | 4.9 | 44% | 43% | 33.5 | 28.5 | 0 | 0.7 | 74.8 | 54% | 12% | 1.1 | 58% | 12.4 | 1% | 12% |
| 60+ | 2,429 | 5.2 | 45% | 45% | 33.8 | 28.4 | 0 | 0.6 | 80.1 | 52% | 12% | 1 | 61% | 11.9 | 1% | 14% |

## By mood

| mood | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| motivated | 4,091 | -0.9 | 40% | 66% | 46.7 | 44.4 | 0 | 1.4 | 70.9 | 85% | 12% | 1.2 | 75% | 25.8 | 1% | 12% |
| normal | 3,409 | 6.5 | 43% | 40% | 38.2 | 33.7 | 0 | 0.7 | 54.1 | 60% | 13% | 1.1 | 71% | 17.4 | 1% | 14% |
| demotivated | 4,091 | 9.6 | 40% | 36% | 26.8 | 20.2 | 0 | 0.3 | 53.3 | 36% | 12% | 1 | 59% | 4.2 | 1% | 11% |
| struggling | 3,409 | 7.2 | 50% | 33% | 22.9 | 15.3 | 0 | 0.2 | 129.6 | 30% | 13% | 0.8 | 49% | 1.5 | 1% | 8% |

## Cycle tracking (women tracking periods)

| | Value |
|---|---|
| Periods predicted (a range was given) | 12,880 |
| Real start inside the range | 71.7% |
| Starts where the app said it could not give a range yet | 19,056 |
| Regular cycles: inside range | 78.8% |
| Irregular cycles: inside range | 48.5% |
