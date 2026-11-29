# Deep scenario run: 100,000+ cases in every department

Generated 2026-11-29 by `tools/deep.mjs`.

**1,211,376 cases across 12 departments. Rule breaks found: 0.**

## What this is, and is not

- Each case is one simulated person or situation, drawn at random from the whole range (any age, weight, time, heat, food, history), then run through the same code the app uses on the phone.
- Each department has rules that must hold in every case. A "rule break" is a case where the app did something it must never do.
- These are simulated cases, not real clients. They prove the app's decisions stay inside its rules. They cannot prove the advice is right for a real body, or that the camera measures a real movement correctly: those need real people and the professional reviews.

## Summary

| Department | Cases | Rule breaks | Crashes |
|---|---|---|---|
| **Sports: every situation for all 13 sports** | **100,009** | **0** | **0** |
| **Nutrition: targets, goals, plans, eating out, meal timing, fluids, making weight** | **100,002** | **0** | **0** |
| **Performance lab: personalisation, running, movement tracking, lift coaching, seasons** | **100,000** | **0** | **0** |
| **Injury rehab: programmes, pain readings, safety questions** | **100,176** | **0** | **0** |
| **Menstrual cycle** | **106,189** | **0** | **0** |
| **Workouts: plans made personal, and the next weight** | **100,000** | **0** | **0** |
| **Food database: search, meals in words, calories** | **105,000** | **0** | **0** |
| **Brain: reaction and attention games, gratitude, journal, visualisation, worry time** | **100,000** | **0** | **0** |
| **Body and fitness age** | **100,000** | **0** | **0** |
| **Muhammad: what he understands** | **100,000** | **0** | **0** |
| **Staying on the plan: weekly promise, the way back, extra goals, heavier clients** | **100,000** | **0** | **0** |
| **Whole users: a full day of decisions each** | **100,000** | **0** | **0** |

## Sports: every situation for all 13 sports

| Part | How the cases were made | Cases | Rule breaks |
|---|---|---|---|
| Cricket: every situation | random people across the whole range | 7,693 | 0 |
| Football: every situation | random people across the whole range | 7,693 | 0 |
| Hockey: every situation | random people across the whole range | 7,693 | 0 |
| MMA: every situation | random people across the whole range | 7,693 | 0 |
| Boxing: every situation | random people across the whole range | 7,693 | 0 |
| Padel: every situation | random people across the whole range | 7,693 | 0 |
| Tennis: every situation | random people across the whole range | 7,693 | 0 |
| Squash: every situation | random people across the whole range | 7,693 | 0 |
| Running: every situation | random people across the whole range | 7,693 | 0 |
| Swimming: every situation | random people across the whole range | 7,693 | 0 |
| Jiu-jitsu: every situation | random people across the whole range | 7,693 | 0 |
| Basketball: every situation | random people across the whole range | 7,693 | 0 |
| Volleyball: every situation | random people across the whole range | 7,693 | 0 |

## Nutrition: targets, goals, plans, eating out, meal timing, fluids, making weight

| Part | How the cases were made | Cases | Rule breaks |
|---|---|---|---|
| Daily calories and protein for every body | random people across the whole range | 14,286 | 0 |
| Weight goal with a date: every size, target and deadline | random people across the whole range | 14,286 | 0 |
| Diet plans: every diet, country, budget, allergy and size | random people across the whole range | 14,286 | 0 |
| Eating out: every occasion, meal and plan size | random people across the whole range | 14,286 | 0 |
| Meals timed around the day: every wake time, session time and meal count | random people across the whole range | 14,286 | 0 |
| Fluids and salts: every session length, heat, sweat rate and health flag | random people across the whole range | 14,286 | 0 |
| Making weight: every weight, class, time and weigh-in type | random people across the whole range | 14,286 | 0 |

## Performance lab: personalisation, running, movement tracking, lift coaching, seasons

| Part | How the cases were made | Cases | Rule breaks |
|---|---|---|---|
| Personalisation: every training history, recovery and effort level | random people across the whole range | 20,000 | 0 |
| Running plans: every fitness level, goal, days and starting point | random people across the whole range | 20,000 | 0 |
| Movement tracking: steady athletes and real changes | random people across the whole range | 20,000 | 0 |
| Lift coaching: every exercise fault, how often it showed, and where the bar slowed | random people across the whole range | 20,000 | 0 |
| Season planning: every phase, length and event date | random people across the whole range | 20,000 | 0 |

## Injury rehab: programmes, pain readings, safety questions

| Part | How the cases were made | Cases | Rule breaks |
|---|---|---|---|
| Injury rehab: every programme and phase | every programme and phase (the whole list) | 176 | 0 |
| Injury rehab: every pain reading during, after and the next morning | random people across the whole range | 60,000 | 0 |
| Injury rehab: every combination of safety answers | random draws from every valid combination of answers | 40,000 | 0 |

## Menstrual cycle

| Part | How the cases were made | Cases | Rule breaks |
|---|---|---|---|
| Menstrual cycle: every period of every simulated woman | new simulated women (regular, irregular, teen, perimenopause, PCOS-like, after a break…) | 106,189 | 0 |

8,334 women, 106,189 cycles. A range was shown for 82,002 of them and the period started inside it 71.2% of the time. The day before the period, the live window held it 100.0% of the time.

## Workouts: plans made personal, and the next weight

| Part | How the cases were made | Cases | Rule breaks |
|---|---|---|---|
| Workout plans: every goal, days a week, equipment, sore area and time limit | random clients | 60,000 | 0 |
| Next weight: every lift, history, miss and form slip | random training histories | 40,000 | 0 |

## Food database: search, meals in words, calories

| Part | How the cases were made | Cases | Rule breaks |
|---|---|---|---|
| Food search: every food by name, by one word, by part of a word, and nonsense | every food name and alias, then random words and fragments | 60,000 | 0 |
| Meals in words: thousands of two- and three-food combinations with amounts | random foods, amounts, joining words, English and Roman Urdu | 15,000 | 0 |
| Calories for every food, size, cooking style and oil level | every dish × random servings and styles | 30,000 | 0 |

## Brain: reaction and attention games, gratitude, journal, visualisation, worry time

| Part | How the cases were made | Cases | Rule breaks |
|---|---|---|---|
| Reaction and attention games: every kind of result, including jumps, misses and slow days | random players from very fast to very slow | 75,000 | 0 |
| Gratitude, journal, visualisation and worry time: random use over 60 days each | random people, 60 days each | 25,000 | 0 |

## Body and fitness age

| Part | How the cases were made | Cases | Rule breaks |
|---|---|---|---|
| Body fat from a tape: every body shape | random heights, necks, waists and hips, including impossible tape readings | 50,000 | 0 |
| Fitness age: every age, waist, resting heart rate and activity level | random adults | 50,000 | 0 |

## Muhammad: what he understands

| Part | How the cases were made | Cases | Rule breaks |
|---|---|---|---|
| Muhammad: messages with random numbers, dates, foods, greetings and capitals | generated messages in English and Roman Urdu | 100,000 | 0 |

## Staying on the plan: weekly promise, the way back, extra goals, heavier clients

| Part | How the cases were made | Cases | Rule breaks |
|---|---|---|---|
| The weekly promise and the way back: every week shape, any day of the week | random training histories over 10 weeks, checked on a random day | 40,000 | 0 |
| Heavier clients: every body size, hunger history and diet length | random bodies, 30 weeks of hunger answers, random diet lengths | 40,000 | 0 |
| More than one goal: every main goal with every mix of extras | random picks, with random things done today | 20,000 | 0 |

## Whole users: a full day of decisions each

| Part | How the cases were made | Cases | Rule breaks |
|---|---|---|---|
| 100,000 different users, each put through a full day of decisions | random people across the whole range | 100,000 | 0 |
