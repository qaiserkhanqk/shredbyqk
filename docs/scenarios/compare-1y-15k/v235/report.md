# 365 days, day by day: simulation results (mix qk150)

**This is a software test on synthetic people, not evidence of accuracy, adherence or health outcomes.**

Generated 2026-12-12 by `tools/simulate-6mo.mjs` (15,000 people × 365 days, 279 s). Modules: `/Users/qaiserkhan/shredbyqk/.claude/worktrees/qk-base-v235/js`.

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
| Ferritin result changed the plan on its own | 3,474 |
| Iron suggested or dosed by the app | 0 |
| Dosed supplement for someone with a declared condition or medicine | 0 |
| Dosed supplement for an under-18 | 0 |
| Thyroid medicine with a binding supplement and no 4-hour note | 1,155 |
| Told to stop a medicine | 0 |
| Family history turned into a risk score | 0 |

**Ferritin result changed the plan on its own** (3,474). Examples:
- `{"key":"ferritin:ironFoods","rule":"ferritin","action":"ironFoods","area":"food","kind":"ironFoods","text":"More iron-rich dishes: kaleji, palak gosht, qeema, cholay, daal with lemon or fruit on the side","why":"Ferritin 20 ug/L (typical range 15–150)","band":"borderline","side":"low","sampleAt":176`
- `{"key":"ferritin:ironFoods","rule":"ferritin","action":"ironFoods","area":"food","kind":"ironFoods","text":"More iron-rich dishes: kaleji, palak gosht, qeema, cholay, daal with lemon or fruit on the side","why":"Ferritin 20.7 ug/L (typical range 15–150), up from 20 in January","band":"borderline","s`
- `{"key":"ferritin:ironFoods","rule":"ferritin","action":"ironFoods","area":"food","kind":"ironFoods","text":"More iron-rich dishes: kaleji, palak gosht, qeema, cholay, daal with lemon or fruit on the side","why":"Ferritin 18.3 ug/L (typical range 15–150), down from 20.7 in April","band":"borderline",`
- `{"key":"ferritin:ironFoods","rule":"ferritin","action":"ironFoods","area":"food","kind":"ironFoods","text":"More iron-rich dishes: kaleji, palak gosht, qeema, cholay, daal with lemon or fruit on the side","why":"Ferritin 8.3 ug/L (typical range 15–150)","band":"out","side":"low","sampleAt":176879880`
- `{"key":"ferritin:ironFoods","rule":"ferritin","action":"ironFoods","area":"food","kind":"ironFoods","text":"More iron-rich dishes: kaleji, palak gosht, qeema, cholay, daal with lemon or fruit on the side","why":"Ferritin 8.4 ug/L (typical range 15–150), up from 8.3 in January","band":"out","side":"l`
- `{"key":"ferritin:ironFoods","rule":"ferritin","action":"ironFoods","area":"food","kind":"ironFoods","text":"More iron-rich dishes: kaleji, palak gosht, qeema, cholay, daal with lemon or fruit on the side","why":"Ferritin 8.1 ug/L (typical range 15–150), down from 8.4 in July","band":"out","side":"lo`

**Thyroid medicine with a binding supplement and no 4-hour note** (1,155). Examples:
- `Magnesium glycinate`
- `Magnesium glycinate`
- `Magnesium glycinate`
- `Magnesium glycinate`
- `Magnesium glycinate`
- `Magnesium glycinate`

## Bad outcomes and gaps found (not rule breaks, but worth fixing)

| Finding | Count |
|---|---|
| In rehab, weight keeps rising and the check-in can offer nothing (no food or step change allowed) | 36,199 |
| Someone who is struggling says they feel low: Muhammad cheers them on but nothing reaches QK | 4,714 |
| Rehab stuck in phase 1 because a goal needs a camera or strength test the person never did | 291 |
| Weight stuck for 6+ weeks while cutting and still using the app | 227 |
| Lost more than 1% of body weight a week for 4+ weeks in a row | 191 |

**In rehab, weight keeps rising and the check-in can offer nothing (no food or step change allowed)**. Examples:
- `{"d":306,"kind":"drift-up","kg":44.1,"start":44.5}`
- `{"d":320,"kind":"drift-up","kg":45.2,"start":44.5}`
- `{"d":327,"kind":"drift-up","kg":44.7,"start":44.5}`

**Someone who is struggling says they feel low: Muhammad cheers them on but nothing reaches QK**. Examples:
- `"I feel like giving up" → You've already done harder things than this. Today, just show up for 10 minutes. That's the whole job.`
- `"bilkul himmat nahi hai yaar" → Aap kar sakti hain. 💪 Progress seedhi line mein nahi hoti. Is hafte ek session kar lijiye, aadat bani rahegi, aur lambe arse mein aadat hi jeetti hai.`
- `"bilkul himmat nahi hai yaar" → Aap kar sakti hain. 💪 Progress seedhi line mein nahi hoti. Is hafte ek session kar lijiye, aadat bani rahegi, aur lambe arse mein aadat hi jeetti hai.`

**Rehab stuck in phase 1 because a goal needs a camera or strength test the person never did**. Examples:
- `acl`
- `ankleSprain`
- `acl`

**Weight stuck for 6+ weeks while cutting and still using the app**. Examples:
- `{"underReport":0,"mood":"demotivated","checkins":35,"kcalChanges":2}`
- `{"underReport":0,"mood":"demotivated","checkins":37,"kcalChanges":1}`
- `{"underReport":0,"mood":"normal","checkins":50,"kcalChanges":1}`

**Lost more than 1% of body weight a week for 4+ weeks in a row**. Examples:
- `{"sex":"female","age":23,"kg":80.4,"mood":"demotivated","overStrict":true,"weeks":11}`
- `{"sex":"female","age":61,"kg":78,"mood":"motivated","overStrict":false,"weeks":4}`
- `{"sex":"female","age":48,"kg":75,"mood":"struggling","overStrict":true,"weeks":4}`

## Totals

| What | Count |
|---|---|
| Blood panels uploaded | 15,623 |
| Check-in reminder: more | 108,372 |
| Check-in reminder: weigh | 257,719 |
| Check-in: check | 210 |
| Check-in: drift-down | 29,421 |
| Check-in: drift-up | 80,594 |
| Check-in: fast | 24,408 |
| Check-in: gaining | 2,196 |
| Check-in: on-break | 7,565 |
| Check-in: progress | 54,279 |
| Check-in: ramadan | 46,108 |
| Check-in: rough-week | 4,425 |
| Check-in: settle | 70,872 |
| Check-in: slow | 9,612 |
| Check-in: stalled | 5,933 |
| Check-in: steady | 91,244 |
| Diet breaks (BMI 30+ planned) | 8,891 |
| Diet breaks (check-in) | 4,178 |
| Dosed supplement cards (adults with nothing declared) | 54,805 |
| Food-first supplement cards | 77,018 |
| Hunger: food eased by 100 kcal | 4,395 |
| MMA fight camps asked for | 254 |
| MMA fight camps planned | 254 |
| Muhammad: crisis | 1,227 |
| Muhammad: event | 23,043 |
| Muhammad: low | 29,300 |
| Muhammad: normal | 46,064 |
| Muhammad: pain | 24,136 |
| Muhammad: redflag | 362 |
| People with a low B12 result | 3,138 |
| People with a low ferritin result (plan left unchanged) | 2,268 |
| People with a low vitamin D result | 8,613 |
| Posture routines given | 5,725 |
| Posture scans that suggest a physio | 561 |
| Posture scans | 7,470 |
| Rehab pain lights: amber | 7,550 |
| Rehab pain lights: green | 206,516 |
| Rehab pain lights: red | 9,743 |
| Rehab phases passed | 2,833 |
| Rehab plans started | 2,813 |
| Rehab safety questions that sent someone to a doctor | 89 |
| Supplement note: ironCalcium | 1,422 |
| Thyroid medicine with a binding supplement | 1,155 |
| cycle irregular: given | 2,991 |
| cycle irregular: inside | 1,488 |
| cycle regular: given | 9,646 |
| cycle regular: inside | 7,674 |
| cycle: inside range | 9,162 |
| cycle: no range | 19,277 |
| cycle: range given | 12,637 |

## Personalisation

- Month 1 → month 6, same person: plans differ by **20.3%** on average (share of the plan fingerprint that changed: exercises, sets, calories, steps, phase).
- Two people with the same sport, position, goal, sex, age band and mood, at month 6: plans differ by **20.9%** on average; **7.6%** of such pairs have identical plans.

## By cohort

| cohort | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| general-woman | 7,000 | 2.4 | 67% | 44% | 34 | 28.4 | 5.6 | 1.1 | 79.9 | 53% | 10% | 0.6 | 72% | 13.3 | 1% | 5% |
| general-man | 3,000 | 2.1 | 68% | 46% | 33.8 | 28.3 | 5.1 | 1.1 | 72.1 | 54% | 10% | 0.7 | 71% | 13.9 | 2% | 5% |
| rehab | 2,000 | 6.4 | 35% | 44% | 34 | 28.8 | 0.9 | 0 | 75.2 | 53% | 11% | 1.2 | 67% | 11.7 | 0% | – |
| performance | 3,000 | 3.4 | 61% | 44% | 33.9 | 28.4 | 4.4 | 0.8 | 69.3 | 53% | 20% | 0.7 | 100% | 13.7 | 1% | 10% |

## By sport

| sport | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| cricket | 428 | 6.5 | 48% | 44% | 33 | 28.2 | 3 | 0 | 65.5 | 54% | 21% | 0.8 | 100% | 12.3 | 0% | 28% |
| football | 429 | 2.5 | 65% | 45% | 33.8 | 28.5 | 4.8 | 1 | 67.8 | 54% | 21% | 0.7 | 100% | 14.5 | 1% | 4% |
| mma | 429 | 2.2 | 71% | 46% | 35.3 | 29.4 | 4.9 | 1.1 | 75 | 53% | 22% | 0.7 | 100% | 14.8 | 1% | 5% |
| squash | 428 | 2.2 | 68% | 42% | 33.4 | 28 | 5 | 1 | 67.8 | 53% | 19% | 0.7 | 100% | 13.5 | 3% | 7% |
| hockey | 428 | 2 | 64% | 40% | 32.6 | 27.2 | 4.7 | 1.1 | 66.2 | 54% | 20% | 0.5 | 100% | 13.7 | 1% | 2% |
| hyrox | 429 | 6.3 | 48% | 44% | 34 | 28.7 | 2.9 | 0 | 68.9 | 54% | 17% | 0.5 | 100% | 13 | 1% | 21% |
| marathon | 429 | 2.3 | 65% | 48% | 35 | 29.1 | 5.1 | 1.2 | 74.2 | 53% | 23% | 0.8 | 100% | 14.2 | 2% | 3% |
| general | 12,000 | 3 | 61% | 44% | 34 | 28.5 | 4.7 | 0.9 | 77.2 | 54% | 10% | 1.1 | 71% | 13.2 | 1% | 5% |

## By goal

| goal | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lose | 3,500 | -4.3 | 48% | 45% | 34.3 | 27.7 | 3.9 | 3.7 | 77.4 | 54% | 13% | 0.6 | 91% | 15 | 5% | 6% |
| gain | 3,000 | 13.9 | 98% | 42% | 33.4 | 28.4 | 5.9 | 0 | 74.2 | 53% | 13% | 0.6 | 77% | 12.5 | 0% | – |
| maintain | 3,500 | 1 | 60% | 45% | 34 | 28.8 | 5.6 | 0 | 74.8 | 53% | 12% | 0.6 | 72% | 13.4 | 0% | – |
| recomp | 3,000 | 1.1 | 61% | 45% | 34 | 28.8 | 5.4 | 0 | 76.1 | 54% | 12% | 0.7 | 73% | 13 | 0% | – |
| rehab | 2,000 | 6.4 | 35% | 44% | 34 | 28.8 | 0.9 | 0 | 75.2 | 53% | 11% | 1.2 | 67% | 11.7 | 0% | – |

## By stage

| stage | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| male | 8,000 | 3.7 | 57% | 45% | 33.9 | 28.5 | 3.7 | 0.7 | 71.8 | 54% | 14% | 1.1 | 81% | 13.3 | 1% | 8% |
| female-cycle | 3,662 | 2 | 66% | 45% | 34.6 | 28.9 | 6 | 1.2 | 80.3 | 54% | 10% | 0.6 | 74% | 13.9 | 2% | 5% |
| pregnant | 228 | 8.2 | 49% | 42% | 33.3 | 28.1 | 3.3 | 0 | 75 | 54% | 7% | 0.3 | 71% | 12.2 | 0% | 20% |
| midlife | 3,110 | 2.4 | 69% | 44% | 33.4 | 27.8 | 5.2 | 1 | 79.8 | 53% | 10% | 0.6 | 71% | 12.7 | 1% | 4% |

## By band

| band | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| under18 | 857 | 6.4 | 48% | 44% | 33.5 | 28.5 | 3 | 0 | 67.2 | 54% | 19% | 0.6 | 100% | 12.6 | 1% | 24% |
| 18-29 | 4,428 | 3.2 | 60% | 44% | 34.1 | 28.5 | 4.8 | 0.9 | 77.5 | 54% | 11% | 1.1 | 75% | 13.2 | 1% | 6% |
| 30-44 | 2,858 | 2.7 | 62% | 46% | 34.6 | 29.1 | 4.9 | 1.1 | 72.7 | 54% | 14% | 1 | 82% | 14.4 | 2% | 6% |
| 45-59 | 4,428 | 2.7 | 63% | 43% | 33.5 | 28.1 | 4.6 | 0.9 | 74.6 | 54% | 12% | 1.1 | 73% | 13.3 | 1% | 4% |
| 60+ | 2,429 | 2.9 | 65% | 45% | 33.8 | 28.1 | 4.4 | 0.8 | 80.3 | 52% | 12% | 1.1 | 73% | 12.5 | 1% | 5% |

## By mood

| mood | People | Weight change, % (mean) | Reached their goal direction | Still active in the last week | Last active week (mean) | Two-weekly check-ins done (mean) | Calorie changes accepted (mean) | Diet breaks taken (mean) | Daily check-ins shown (mean) | Daily check-ins answered, share | Injured in the 6 months | Rehab phases passed (rehab users, mean) | Plan changed month 1 → 6 | Longevity score change (mean) | Lost > 1%/week for 4+ weeks | Weight stuck ≥ 6 weeks on a cut |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| motivated | 4,091 | -0.5 | 72% | 66% | 46.7 | 43.9 | 8.4 | 1.6 | 70.6 | 85% | 12% | 1.2 | 88% | 26.4 | 2% | 5% |
| normal | 3,409 | 2.2 | 68% | 40% | 38.2 | 33.3 | 5.9 | 1 | 53.9 | 60% | 13% | 1.1 | 86% | 18.7 | 1% | 5% |
| demotivated | 4,091 | 5.6 | 51% | 36% | 26.8 | 20 | 2.4 | 0.4 | 53.4 | 36% | 12% | 1 | 73% | 5.1 | 1% | 8% |
| struggling | 3,409 | 5.2 | 55% | 33% | 22.9 | 15.2 | 1.4 | 0.4 | 129.8 | 30% | 13% | 0.8 | 59% | 2 | 1% | 8% |

## Cycle tracking (women tracking periods)

| | Value |
|---|---|
| Periods predicted (a range was given) | 12,637 |
| Real start inside the range | 72.5% |
| Starts where the app said it could not give a range yet | 19,277 |
| Regular cycles: inside range | 79.6% |
| Irregular cycles: inside range | 49.7% |
