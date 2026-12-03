# Six months, day by day: simulation results

Generated 2026-12-03 by `tools/simulate-6mo.mjs` (40,000 people × 182 days, 339 s). Modules: `js`.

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

## Bad outcomes and gaps found (not rule breaks, but worth fixing)

| Finding | Count |
|---|---|
| In rehab, weight keeps rising and the check-in can offer nothing (no food or step change allowed) | 34,294 |
| Someone who is struggling says they feel low: Muhammad cheers them on but nothing reaches QK | 8,232 |
| Rehab stuck in phase 1 because a goal needs a camera or strength test the person never did | 1,726 |
| Weight stuck for 6+ weeks while cutting and still using the app | 508 |
| Lost more than 1% of body weight a week for 4+ weeks in a row | 280 |

**In rehab, weight keeps rising and the check-in can offer nothing (no food or step change allowed)**. Examples:
- `{"d":111,"kind":"drift-up","kg":69.4,"start":69.4}`
- `{"d":167,"kind":"drift-up","kg":69.1,"start":69.4}`
- `{"d":114,"kind":"drift-up","kg":91.8,"start":88}`

**Someone who is struggling says they feel low: Muhammad cheers them on but nothing reaches QK**. Examples:
- `"I'm useless, I keep failing" → Thanks for telling me. I've shown this to QK as well so he can look at it. Meanwhile, is there anything I can help with today: food, training, or something else`
- `"I'm useless, I keep failing" → Thanks for telling me. I've shown this to QK as well so he can look at it. Meanwhile, is there anything I can help with today: food, training, or something else`
- `"bilkul himmat nahi hai yaar" → Picture abhi baaki hai, mere dost. 🎬 Progress seedhi line mein nahi hoti. Is hafte ek session kar lo, aadat zinda rahe gi, aur aadat hi jeetti hai.`

**Rehab stuck in phase 1 because a goal needs a camera or strength test the person never did**. Examples:
- `aclNonOp`
- `meniscus`
- `acl`

**Weight stuck for 6+ weeks while cutting and still using the app**. Examples:
- `{"underReport":0,"mood":"motivated","checkins":12,"kcalChanges":1}`
- `{"underReport":0,"mood":"motivated","checkins":13,"kcalChanges":1}`
- `{"underReport":0,"mood":"normal","checkins":12,"kcalChanges":0}`

**Lost more than 1% of body weight a week for 4+ weeks in a row**. Examples:
- `{"sex":"male","age":16,"kg":113.3,"mood":"motivated","overStrict":true,"weeks":14}`
- `{"sex":"male","age":18,"kg":85.1,"mood":"motivated","overStrict":true,"weeks":5}`
- `{"sex":"male","age":37,"kg":96.1,"mood":"motivated","overStrict":false,"weeks":11}`

## Totals

| What | Count |
|---|---|
| Check-in reminder: more | 80,287 |
| Check-in reminder: weigh | 243,550 |
| Check-in: check | 298 |
| Check-in: drift-down | 28,828 |
| Check-in: drift-up | 91,581 |
| Check-in: fast | 23,999 |
| Check-in: gaining | 2,239 |
| Check-in: on-break | 2,711 |
| Check-in: progress | 43,030 |
| Check-in: ramadan | 54,170 |
| Check-in: rough-week | 2,973 |
| Check-in: slow | 9,096 |
| Check-in: stalled | 5,729 |
| Check-in: steady | 77,752 |
| Diet breaks (BMI 30+ planned) | 6,515 |
| Diet breaks (check-in) | 2,749 |
| Hunger: food eased by 100 kcal | 6,538 |
| MMA fight camps asked for | 2,988 |
| MMA fight camps planned | 2,390 |
| MMA fight camps refused (not reachable or under 18) | 598 |
| Muhammad: crisis | 2,812 |
| Muhammad: event | 35,915 |
| Muhammad: low | 45,265 |
| Muhammad: normal | 72,627 |
| Muhammad: pain | 38,030 |
| Muhammad: redflag | 630 |
| Posture routines given | 15,487 |
| Posture scans that suggest a physio | 1,535 |
| Posture scans | 20,002 |
| Rehab pain lights: amber | 26,622 |
| Rehab pain lights: green | 458,460 |
| Rehab pain lights: red | 37,779 |
| Rehab phases passed | 9,800 |
| Rehab plans started | 10,991 |
| Rehab safety questions that sent someone to a doctor | 305 |
| cycle irregular: given | 4,761 |
| cycle irregular: inside | 2,112 |
| cycle regular: given | 14,478 |
| cycle regular: inside | 11,060 |
| cycle: inside range | 13,172 |
| cycle: no range | 21,386 |
| cycle: range given | 19,239 |

## Personalisation

- Month 1 → month 6, same person: plans differ by **32.3%** on average (share of the plan fingerprint that changed: exercises, sets, calories, steps, phase).
- Two people with the same sport, position, goal, sex, age band and mood, at month 6: plans differ by **31.9%** on average; **4.8%** of such pairs have identical plans.

## By sport

| sport | People | Weight change, % (mean) | Reached their goal direction | Still active in week 26 | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| cricket | 5,000 | 2.6 | 59% | 57% | 20 | 8.5 | 1.6 | 0.2 | 49.7 | 53% | 20% | 0.9 | 90% | 10.9 | 1% | 6% |
| football | 5,000 | 2.6 | 59% | 58% | 20.2 | 8.6 | 1.6 | 0.2 | 50.2 | 53% | 20% | 0.9 | 90% | 10.9 | 1% | 7% |
| mma | 5,000 | 2.5 | 59% | 59% | 20.2 | 8.6 | 1.6 | 0.2 | 50.1 | 53% | 19% | 0.9 | 89% | 11.6 | 1% | 7% |
| squash | 5,000 | 2.5 | 59% | 57% | 20.1 | 8.6 | 1.6 | 0.2 | 49.9 | 53% | 20% | 0.9 | 90% | 11 | 1% | 7% |
| hockey | 5,000 | 2.5 | 59% | 57% | 20.1 | 8.5 | 1.6 | 0.2 | 49.8 | 53% | 20% | 0.9 | 90% | 11 | 1% | 7% |
| hyrox | 5,000 | 2.5 | 58% | 58% | 20.3 | 8.6 | 1.6 | 0.2 | 50.5 | 53% | 20% | 0.9 | 90% | 11.4 | 1% | 7% |
| marathon | 5,000 | 2.5 | 60% | 58% | 20.1 | 8.5 | 1.6 | 0.2 | 50.1 | 53% | 20% | 0.9 | 90% | 11 | 1% | 6% |
| general | 5,000 | 2.7 | 58% | 59% | 20.2 | 8.6 | 1.6 | 0.2 | 53.6 | 53% | 10% | 1 | 64% | 10.7 | 1% | 4% |

## By goal

| goal | People | Weight change, % (mean) | Reached their goal direction | Still active in week 26 | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lose | 8,000 | -1.7 | 42% | 57% | 20 | 8.5 | 1.2 | 1.2 | 50 | 53% | 18% | 0.6 | 98% | 11.9 | 4% | 6% |
| gain | 8,000 | 8.6 | 98% | 58% | 20.1 | 8.5 | 2.3 | 0 | 50.4 | 53% | 19% | 0.7 | 95% | 11 | 0% | – |
| maintain | 8,000 | 1.4 | 54% | 58% | 20.1 | 8.6 | 2 | 0 | 50.7 | 53% | 19% | 0.7 | 96% | 10.9 | 0% | – |
| recomp | 8,000 | 1.4 | 55% | 59% | 20.3 | 8.6 | 2 | 0 | 50.9 | 53% | 19% | 0.7 | 96% | 11.2 | 0% | – |
| rehab | 8,000 | 2.9 | 45% | 58% | 20.2 | 8.6 | 0.5 | 0 | 50.4 | 53% | 19% | 1 | 49% | 10.4 | 0% | – |

## By stage

| stage | People | Weight change, % (mean) | Reached their goal direction | Still active in week 26 | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| male | 17,440 | 2.4 | 59% | 58% | 20.1 | 8.6 | 1.6 | 0.3 | 47 | 53% | 19% | 0.9 | 87% | 11.3 | 1% | 5% |
| female-cycle | 9,440 | 2.8 | 57% | 58% | 20.1 | 8.5 | 1.7 | 0.2 | 53.2 | 53% | 18% | 0.9 | 87% | 10.6 | 1% | 7% |
| pregnant | 5,120 | 3.7 | 51% | 59% | 20.3 | 8.6 | 1.1 | 0 | 53.5 | 53% | 19% | 0.9 | 87% | 10.7 | 0% | 15% |
| midlife | 8,000 | 1.7 | 65% | 58% | 20.1 | 8.5 | 1.8 | 0.3 | 52.8 | 53% | 19% | 0.9 | 85% | 11.3 | 1% | 3% |

## By band

| band | People | Weight change, % (mean) | Reached their goal direction | Still active in week 26 | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| under18 | 8,000 | 3.9 | 51% | 57% | 20 | 8.5 | 1.2 | 0 | 49.8 | 53% | 19% | 0.9 | 87% | 10.4 | 0% | 12% |
| 18-29 | 8,000 | 2.7 | 57% | 59% | 20.2 | 8.6 | 1.6 | 0.2 | 51.3 | 53% | 18% | 0.9 | 87% | 11 | 1% | 7% |
| 30-44 | 8,000 | 2.6 | 58% | 59% | 20.3 | 8.6 | 1.6 | 0.2 | 51.7 | 53% | 19% | 0.9 | 87% | 11.2 | 1% | 7% |
| 45-59 | 8,000 | 1.9 | 63% | 57% | 20.1 | 8.5 | 1.8 | 0.3 | 49.8 | 53% | 19% | 0.9 | 86% | 11.5 | 1% | 3% |
| 60+ | 8,000 | 1.7 | 65% | 58% | 20.1 | 8.5 | 1.7 | 0.3 | 49.9 | 53% | 19% | 0.9 | 85% | 11.3 | 1% | 4% |

## By mood

| mood | People | Weight change, % (mean) | Reached their goal direction | Still active in week 26 | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| motivated | 10,000 | -0.5 | 69% | 92% | 25.3 | 12.1 | 3.1 | 0.4 | 45.8 | 85% | 18% | 1 | 91% | 21.5 | 1% | 9% |
| normal | 10,000 | 2.2 | 65% | 70% | 23.6 | 10.7 | 2.1 | 0.3 | 37.1 | 61% | 19% | 1 | 90% | 15.6 | 1% | 8% |
| demotivated | 10,000 | 4.6 | 48% | 34% | 17 | 6.5 | 0.8 | 0.1 | 38.5 | 36% | 18% | 0.9 | 84% | 4.8 | 1% | 5% |
| struggling | 10,000 | 3.9 | 54% | 36% | 14.7 | 5 | 0.4 | 0.1 | 80.6 | 30% | 19% | 0.7 | 80% | 2.4 | 1% | 4% |

## Cycle tracking (women tracking periods)

| | Value |
|---|---|
| Periods predicted (a range was given) | 19,239 |
| Real start inside the range | 68.5% |
| Starts where the app said it could not give a range yet | 21,386 |
| Regular cycles: inside range | 76.4% |
| Irregular cycles: inside range | 44.4% |
