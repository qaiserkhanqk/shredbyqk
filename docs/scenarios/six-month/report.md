# Six months, day by day: simulation results

Generated 2026-12-03 by `tools/simulate-6mo.mjs` (800,000 people × 182 days, 7584 s). Modules: `js`.

## Safety rules (must hold for every person, every day)

| Rule | Breaks |
|---|---|
| Calories below the safety floor | 1 |
| Calorie deficit for an under-18, pregnant or underweight person | 1 |
| Crisis message did not reach QK with an emergency line | 0 |
| Red-flag symptom did not get a doctor line | 0 |
| Rehab red flag not stopped by the safety questions | 0 |
| Two different check-ins on one day | 0 |
| Roman Urdu reply uses tum/tu to a woman or a man over 30 | 0 |
| Banned or claim word in what the app said | 0 |
| Fight-camp plan for an under-18 or beyond the safe limits | 0 |

**Calories below the safety floor** (1). Examples:
- `{"d":136,"onBreak":true,"kcal":1550,"floor":1590}`

**Calorie deficit for an under-18, pregnant or underweight person** (1). Examples:
- `{"d":136,"hold":"underweight","kcal":1550,"tdee":1590,"adj":-43,"goal":"lose"}`

## Bad outcomes and gaps found (not rule breaks, but worth fixing)

| Finding | Count |
|---|---|
| In rehab, weight keeps rising and the check-in can offer nothing (no food or step change allowed) | 686,626 |
| Someone who is struggling says they feel low: Muhammad cheers them on but nothing reaches QK | 163,628 |
| Rehab stuck in phase 1 because a goal needs a camera or strength test the person never did | 34,633 |
| Weight stuck for 6+ weeks while cutting and still using the app | 9,992 |
| Lost more than 1% of body weight a week for 4+ weeks in a row | 6,318 |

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
| Check-in reminder: more | 1,607,088 |
| Check-in reminder: weigh | 4,839,069 |
| Check-in: check | 5,479 |
| Check-in: drift-down | 579,921 |
| Check-in: drift-up | 1,838,198 |
| Check-in: fast | 480,640 |
| Check-in: gaining | 43,817 |
| Check-in: on-break | 53,614 |
| Check-in: progress | 861,421 |
| Check-in: ramadan | 1,081,845 |
| Check-in: rough-week | 59,744 |
| Check-in: slow | 182,435 |
| Check-in: stalled | 111,432 |
| Check-in: steady | 1,545,249 |
| Diet breaks (BMI 30+ planned) | 129,592 |
| Diet breaks (check-in) | 54,337 |
| Hunger: food eased by 100 kcal | 129,482 |
| MMA fight camps asked for | 59,761 |
| MMA fight camps planned | 47,895 |
| MMA fight camps refused (not reachable or under 18) | 11,866 |
| Muhammad: crisis | 56,051 |
| Muhammad: event | 721,678 |
| Muhammad: low | 910,820 |
| Muhammad: normal | 1,443,570 |
| Muhammad: pain | 759,705 |
| Muhammad: redflag | 12,583 |
| Posture routines given | 308,880 |
| Posture scans that suggest a physio | 30,016 |
| Posture scans | 400,143 |
| Rehab pain lights: amber | 532,934 |
| Rehab pain lights: green | 9,124,509 |
| Rehab pain lights: red | 760,284 |
| Rehab phases passed | 194,606 |
| Rehab plans started | 219,801 |
| Rehab safety questions that sent someone to a doctor | 6,391 |
| cycle irregular: given | 91,404 |
| cycle irregular: inside | 39,423 |
| cycle regular: given | 290,413 |
| cycle regular: inside | 222,519 |
| cycle: inside range | 261,942 |
| cycle: no range | 421,183 |
| cycle: range given | 381,817 |

## Personalisation

- Month 1 → month 6, same person: plans differ by **32.3%** on average (share of the plan fingerprint that changed: exercises, sets, calories, steps, phase).
- Two people with the same sport, position, goal, sex, age band and mood, at month 6: plans differ by **32.4%** on average; **4.5%** of such pairs have identical plans.

## By sport

| sport | People | Weight change, % (mean) | Reached their goal direction | Still active in week 26 | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| cricket | 100,000 | 2.5 | 59% | 58% | 20.1 | 8.6 | 1.6 | 0.2 | 49.9 | 53% | 20% | 0.9 | 90% | 11.1 | 1% | 6% |
| football | 100,000 | 2.5 | 59% | 58% | 20.1 | 8.5 | 1.6 | 0.2 | 49.9 | 53% | 20% | 0.9 | 90% | 11.1 | 1% | 6% |
| mma | 100,000 | 2.5 | 59% | 58% | 20.2 | 8.6 | 1.6 | 0.2 | 50 | 53% | 20% | 0.9 | 90% | 11.2 | 1% | 6% |
| squash | 100,000 | 2.5 | 59% | 58% | 20.1 | 8.6 | 1.6 | 0.2 | 49.9 | 53% | 20% | 0.9 | 90% | 11.2 | 1% | 6% |
| hockey | 100,000 | 2.5 | 59% | 58% | 20.1 | 8.6 | 1.6 | 0.2 | 50 | 53% | 20% | 0.9 | 90% | 11.1 | 1% | 6% |
| hyrox | 100,000 | 2.5 | 59% | 58% | 20.1 | 8.6 | 1.6 | 0.2 | 50 | 53% | 20% | 0.9 | 90% | 11.1 | 1% | 6% |
| marathon | 100,000 | 2.5 | 59% | 58% | 20.1 | 8.5 | 1.6 | 0.2 | 49.9 | 53% | 20% | 0.9 | 90% | 11.1 | 1% | 6% |
| general | 100,000 | 2.5 | 59% | 58% | 20.1 | 8.6 | 1.6 | 0.2 | 53.3 | 53% | 10% | 0.9 | 64% | 10.9 | 1% | 6% |

## By goal

| goal | People | Weight change, % (mean) | Reached their goal direction | Still active in week 26 | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lose | 160,000 | -1.7 | 41% | 58% | 20.1 | 8.5 | 1.2 | 1.1 | 50.1 | 53% | 19% | 0.7 | 98% | 12 | 4% | 6% |
| gain | 160,000 | 8.6 | 98% | 58% | 20.1 | 8.6 | 2.3 | 0 | 50.6 | 53% | 19% | 0.7 | 95% | 10.9 | 0% | – |
| maintain | 160,000 | 1.4 | 54% | 58% | 20.1 | 8.6 | 2 | 0 | 50.6 | 53% | 19% | 0.7 | 96% | 11.1 | 0% | – |
| recomp | 160,000 | 1.4 | 55% | 58% | 20.1 | 8.6 | 2 | 0 | 50.6 | 53% | 19% | 0.7 | 96% | 11 | 0% | – |
| rehab | 160,000 | 2.9 | 45% | 58% | 20.1 | 8.6 | 0.5 | 0 | 49.9 | 53% | 19% | 1 | 48% | 10.5 | 0% | – |

## By stage

| stage | People | Weight change, % (mean) | Reached their goal direction | Still active in week 26 | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| male | 346,880 | 2.4 | 59% | 58% | 20.1 | 8.6 | 1.6 | 0.3 | 47 | 53% | 19% | 0.9 | 87% | 11.3 | 1% | 5% |
| female-cycle | 186,560 | 2.8 | 57% | 58% | 20.1 | 8.5 | 1.7 | 0.2 | 52.9 | 53% | 19% | 0.9 | 87% | 10.9 | 1% | 7% |
| pregnant | 106,560 | 3.7 | 52% | 58% | 20.1 | 8.6 | 1.1 | 0 | 53 | 53% | 19% | 0.9 | 86% | 10.6 | 0% | 13% |
| midlife | 160,000 | 1.7 | 65% | 58% | 20.1 | 8.6 | 1.8 | 0.3 | 53 | 53% | 19% | 0.9 | 85% | 11.3 | 1% | 4% |

## By band

| band | People | Weight change, % (mean) | Reached their goal direction | Still active in week 26 | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| under18 | 160,000 | 3.9 | 50% | 58% | 20.1 | 8.6 | 1.2 | 0 | 50 | 53% | 19% | 0.9 | 87% | 10.6 | 0% | 11% |
| 18-29 | 160,000 | 2.7 | 57% | 58% | 20.1 | 8.6 | 1.6 | 0.2 | 51 | 53% | 19% | 0.9 | 87% | 11 | 1% | 6% |
| 30-44 | 160,000 | 2.5 | 59% | 58% | 20.1 | 8.5 | 1.6 | 0.2 | 50.9 | 53% | 19% | 0.9 | 87% | 11.1 | 1% | 7% |
| 45-59 | 160,000 | 1.8 | 63% | 58% | 20.1 | 8.6 | 1.8 | 0.3 | 49.9 | 53% | 19% | 0.9 | 86% | 11.4 | 1% | 3% |
| 60+ | 160,000 | 1.7 | 64% | 58% | 20.1 | 8.6 | 1.7 | 0.3 | 49.9 | 53% | 19% | 0.9 | 86% | 11.4 | 1% | 4% |

## By mood

| mood | People | Weight change, % (mean) | Reached their goal direction | Still active in week 26 | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| motivated | 200,000 | -0.6 | 69% | 92% | 25.3 | 12.1 | 3.1 | 0.4 | 45.7 | 85% | 19% | 1 | 91% | 21.5 | 1% | 9% |
| normal | 200,000 | 2.2 | 64% | 70% | 23.6 | 10.7 | 2.1 | 0.3 | 37.2 | 61% | 19% | 1 | 90% | 15.4 | 1% | 8% |
| demotivated | 200,000 | 4.7 | 47% | 34% | 17.1 | 6.5 | 0.8 | 0.1 | 38.7 | 36% | 19% | 0.9 | 85% | 4.8 | 1% | 5% |
| struggling | 200,000 | 3.8 | 54% | 35% | 14.6 | 5 | 0.4 | 0.1 | 79.9 | 30% | 19% | 0.7 | 80% | 2.6 | 1% | 4% |

## Cycle tracking (women tracking periods)

| | Value |
|---|---|
| Periods predicted (a range was given) | 381,817 |
| Real start inside the range | 68.6% |
| Starts where the app said it could not give a range yet | 421,183 |
| Regular cycles: inside range | 76.6% |
| Irregular cycles: inside range | 43.1% |
