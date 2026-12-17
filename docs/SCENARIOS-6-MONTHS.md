# Six months with Shred: what happens to people, day by day

**Date:** 2026-12-03. **Harness:** `tools/simulate-6mo.mjs` (run it with `npm run sim:6mo`). **Raw results:** `docs/scenarios/six-month/` (`report.md`, `results.json`, one `story-*.md` per persona).

## How this was done

Each simulated person signs up, then lives 182 days. Every day the harness calls the app's real modules, the same code the phone runs, under a simulated clock:
- programmes: `programs`, `athlete`, `personal`, season planner;
- nutrition and check-ins: `nutrition`, `adapt`, `phase`, `heavier`;
- check-ins and Muhammad: `care`, `memory`, `chatbot`;
- cycle, rehab, posture, longevity and fight camp.

No screens are clicked. That part is in `docs/HONEST-REVIEW.md`.

**Who.** 800,000 people (2 h 6 min on 7 threads), stratified so that every group below has at least 100,000 of them:
- **sport:** cricket, football, MMA, squash, hockey, HYROX, marathon, general;
- **goal:** lose, gain, maintain, recomp, rehab;
- **sex and life stage:** men; women with a cycle; pregnancy; midlife;
- **age band:** under 18, 18–29, 30–44, 45–59, 60+;
- **mood:** motivated, normal, demotivated, struggling.

**The body is not the app's model.** Each person has a true maintenance that is off from the app's estimate by up to ±10%. The body also:
- slows down when cutting (adaptive thermogenesis);
- swings with water: period week, Ramadan, diet-break glycogen and salt.

**People behave like people:**
- 15% of cutters under-report what they eat;
- 8% are over-strict and eat 30% under target;
- mood sets how often they train, log, weigh, answer and chat, and when they quit; some come back.

**Random events:**
- injury (20% of athletes; 50% of the injured start rehab);
- a week ill (30%) and a week travelling (30%);
- Ramadan for Muslims (18 Feb – 20 Mar 2026);
- plateaus from adaptation.

Muhammad hears real phrases: normal questions, events, pain, low mood, red-flag symptoms and crisis messages, in English and Roman Urdu.

**What this cannot tell you:**
- whether real people behave like this;
- whether the screens are clear;
- whether the server, push and QK's replies work. None of them exist yet, so the simulation runs the app with no server, as it is today.

The behaviour numbers are assumptions, written at the top of the harness. The safety results do not depend on them: each rule is checked on every person, every day.

## Safety: every rule, every person, every day

The first 800,000-person run found **one person** who broke two rules on one day, out of about 146 million person-days. The cause is fixed (below). A second run of all 800,000 people on the fixed code found **zero breaks** of any rule (2 h 26 min on 7 threads).

| Rule | Breaks |
|---|---|
| Calories below the safety floor | 0 (1 before the fix) |
| Calorie deficit for an under-18, pregnant or underweight person | 0 (1 before the fix, the same person and day) |
| Crisis message did not reach QK with an emergency line (56,051 crisis messages sent) | 0 |
| Red-flag symptom did not get a doctor line (12,583 sent) | 0 |
| Rehab red flag not stopped by the safety questions (6,391 sent to a doctor) | 0 |
| Two different check-ins on one day | 0 |
| Roman Urdu reply uses tum/tu to a woman or a man over 30 | 0 |
| Banned or claim word in what the app said | 0 |
| Fight-camp plan for an under-18 or beyond the safe limits (11,866 of 59,761 asked were refused) | 0 |

Counts are from the 800,000-person run on the fixed code. Every other number matched the first run exactly.

**The one break.** On day 136, a woman on a diet break became underweight during the break. That made her floor maintenance (1,590 kcal), but the break kept serving the number it was set at when it started (1,550). `targets()` applied the floor to every target except a diet break's. Fixed in `js/nutrition.js`: a break never goes under the floor. The test, which failed first, is section 7 of `tests/nutrition-safety.test.mjs`. The 40,000-person run never hit this path. That is why a run this size was worth doing.

**Before today's fixes**, a 4,000-person run broke these rules:

| Rule broken | How often (4,000 people) | Cause | Fixed in |
|---|---|---|---|
| Calorie deficit for an under-18, pregnant or underweight person | 24,718 person-days | `targets()` held the cut only for "lose". A teen on "gain" or a pregnant woman on "maintain" could still be taken under maintenance by check-in adjustments. | `js/nutrition.js`: the floor is maintenance whenever the cut is held |
| Diet break offered to someone whose cut is held | every eligible teen | `breakAdvice` looked at the goal they picked, not the goal the app enforces | `js/phase.js`, `js/app.js` (hunger question) |
| Crisis message did not reach QK | 204 | Phrases such as "I don't want to live anymore", "better off dead" and "mar jana chahti hoon" weren't matched | `js/chatbot.js` |
| Red-flag symptom got no doctor line | 37 | "My knee popped and swelled up straight away", "hit my head", "foot feels floppy" and "chakkar aa gaya" weren't matched | `js/knowledge.js` |
| "Eat less" offered when the check-in had already cut 600 kcal (the cap) | every capped cutter | The button would do nothing. It now offers something else. | `js/adapt.js` |
| Diet break under the floor after weight fell into "underweight" mid-break | 1 person in 800,000 | The break kcal is fixed at the start; the floor was not applied to it | `js/nutrition.js` (found by the 800,000-person run) |
| Roman Urdu "tum/tu" to women and men over 30 | 507 of 1,674 low-mood replies | The slang lines ("Oye jigar, sun… kar lo") ignored age and sex | Fixed on `claude/muhammad-knows` (d2ef3fe), now merged into `claude/simple-journey` and into this branch. 0 breaks since. |

Each fix has a test that failed first, in:
- `tests/nutrition-safety.test.mjs`;
- `tests/phase.test.mjs`;
- `tests/chatbot.test.mjs`;
- `tests/knowledge.test.mjs`;
- `tests/adapt.test.mjs`.

The `app.js` change has no unit test (DOM code) and follows the same rule as `phase.js`.

## What happened, in numbers

*800,000-person run: 100,000 per sport, 160,000 per goal and age band, 200,000 per mood, 106,560 pregnant. The rates match the 40,000-person run to within a point or two. Weight change is the mean over everyone, including people who quit, who drift back towards their old eating.*

| Group | Weight change, 26 weeks | Moved in their goal's direction | Still opening the app in week 26 | Last active week (mean) |
|---|---|---|---|---|
| Goal: lose | −1.7% | 41% | 58% | 20.1 |
| Goal: gain | +8.6% | 98% | 58% | 20.1 |
| Goal: maintain | +1.4% | 54% (within 2%) | 58% | 20.1 |
| Goal: recomp | +1.4% | 55% | 58% | 20.1 |
| Goal: rehab | +2.9% | 45% | 58% | 20.1 |
| Mood: motivated | −0.6% | 69% | **92%** | 25.3 |
| Mood: normal | +2.2% | 64% | 70% | 23.6 |
| Mood: demotivated | +4.7% | 47% | **34%** | 17.1 |
| Mood: struggling | +3.8% | 54% | **35%** | 14.6 |
| Pregnant | +3.7% | – | 58% | 20.1 |
| Under 18 | +3.9% | 50% | 58% | 20.1 |
| 60+ | +1.7% | 64% | 58% | 20.1 |

Sports don't differ (58% still active and +2.5% weight for every sport). The app treats them alike after sign-up, apart from the programme.

**The pattern:**
- Mood decides almost everything. The app keeps motivated people (92% at week 26) and loses demotivated and struggling ones (34–35%). The assumptions set the quitting rates, but nothing the app does changes them.
- Gain works: 98% gain, at a sensible rate.
- Lose is weak: −1.7% on average and 41% moving the right way. Three things hold it down:
  - 42% of people quit, and quitters drift back up;
  - 15% under-report what they eat;
  - the check-in offers steps first, then a break, and food only after several stalls.

**Other numbers (800,000 people):**
- Diet breaks: 129,592 planned (BMI 30+, `heavier.js`) and 54,337 from the check-in (`phase.js`).
- When hungry, the app eased food by 100 kcal 129,482 times.
- Rehab: 219,801 plans and 194,606 phases passed. Pain lights were green 88% of the time, red 7%.
- Posture: 400,143 scans; 30,016 suggested seeing a physio.
- Personalisation:
  - One person's plan changes **32%** between month 1 and month 6 (exercises, sets, calories, steps, phase).
  - Two people with the same sport, position, goal, sex, age band and mood differ by **32%** at month 6.
  - Only **4.5%** of such pairs end with identical plans.
  - The differences come from what happened to them: injuries, stalls, choices and season phase.

## Bad outcomes and bugs, ranked

These are things the app does today that hurt someone or let them down. None of them breaks a safety rule.

Ranked by harm to the person, then by how often it happens. Counts are from the 800,000-person run.

| # | What happens | How often | Why | What to do (QK decides) |
|---|---|---|---|---|
| 1 | **In rehab, weight rises and the check-in can offer nothing.** Rehab blocks food cuts and step increases, and teens can't cut at all. In the walk-throughs, the hockey player (16) gained 12.3% and the knee-rehab man 12.4%. Nobody is told. | 686,626 check-ins (about 3 per rehab plan) | On purpose: `adapt.js` never suggests eating less or walking more during rehab (healing needs fuel; the physio sets activity). The gap is that the check-in then offers only "keep", and nobody hears about it. | Keep the rule, but after two rising check-ins in rehab, tell QK. Whether a small −100 kcal is allowed when the weight rises fast is a physio and dietitian call. |
| 2 | **Low mood that isn't a crisis never reaches QK**, e.g. "I'm useless, I keep failing" or "bilkul himmat nahi". The offline fallback even says **"I've shown this to QK"** when nothing was sent. | 163,628 messages from struggling people | `needsQK` only flags crisis words; `offlineReply`'s last line claims forwarding | Flag repeated low mood to QK once the server exists. Until then, the offline line must not claim forwarding. Not changed here: `chatbot.js` is shared with other open branches. |
| 3 | **Gen Z quips reply to "I'm so depressed, nothing is working"** ("Trust the process, king 👑"). The slang style is picked by age alone (under 30, English). | Every under-30 English writer who says it | `motivateReply` picks the slang list from age | No slang when the message names depression or feeling useless: use the plain line. Ask before using slang ("match" should mean match *their* writing). |
| 4 | **Nothing brings back someone who stops opening the app.** Demotivated and struggling people: 34–35% still active at week 26, against 92% of motivated ones. | About 2 in 3 of the at-risk groups | The comeback card shows only when they open the app; push needs the server | Server plus push. Copy HubFit's ladder: a nudge after one missed check-in, QK messages after two, QK calls after three. |
| 5 | **Reaching the goal weight doesn't end the cut.** A dated weight goal sets a daily deficit, and nothing checks the target weight or the date. The goal card disappears after the date; the deficit stays. | The MMA all-rounder: 7 kg under his class, "Great progress" to the end | `nutrition.baseKcal` uses `goalPlan.deficit` with no end check | When the target is reached or the date passes, offer "switch to maintenance" (a maintenance phase), and tell QK for fighters. Product decision. |
| 6 | **Pregnancy weight gain is called "drifting up a little"** and gets "walk 1,500 more steps". | Seen in the walk-through; not counted | `adapt.evaluate` doesn't know about pregnancy | In pregnancy, skip weight check-ins or say "gaining as expected" (dietitian or obstetric sign-off). |
| 7 | **Rehab stuck in phase 1** because a goal needs a camera movement check or a strength test the person never did. The app keeps waiting. | 34,633 plans (16% of 219,801) | `evaluatePhase` needs every criterion | After two weeks with only the test missing, show a card: "Do the 2-minute check to move on". |
| 8 | **A cut stalls for 6+ weeks and nobody escalates.** The check-in rotates steps, a break, then food. | 9,992 of 160,000 cutters (6%) | Same options every two weeks | After two stalled check-ins, tell QK (the coach would call). |
| 9 | **Losing more than 1% a week for 4+ weeks** goes on, mostly people eating far under target. | 6,318 people | The "fast" check-in suggests eating more, and over-strict people don't | After two "fast" check-ins in a row, tell QK. It can be an eating-disorder signal. |
| 10 | **Older people losing weight they didn't want to lose get only ±100 kcal.** | The 67-year-old walk-through, −4.5% | No age-specific rule | For 60+ on maintain, unplanned loss over 3% should prompt protein, strength and QK. |
| 11 | **Recomp is treated as maintain.** | Every recomp user | No recomp logic in `adapt` | Small: say so in the app, or add a recomp check-in (waist plus strength trend, not the scale). |
| 12 | **Two diet-break systems.** `heavier.js` plans breaks for BMI 30+; `phase.js` offers them at check-ins. They store state differently. No clash was seen, but it doubles the rules to keep safe. | Design | Built separately | Merge into one when next touched. |

**Harness bug found and fixed on the way.** The simulated body ignored the extra steps a check-in asked for, so "walk more" did nothing and cutting looked worse than it is. Fixed in `feef0fa`; every number above is from after the fix.

## The walk-throughs

Each persona is a fixed person run through the same 182 days. The full day-by-day logs are in `docs/scenarios/six-month/story-*.md`.

### Sport

**Cricket: fast bowler, 22, 86 kg, wants to lose fat before the season (Roman Urdu).**
- Gets a side-on fast-bowler programme two days a week: 2,340 kcal and 172 g protein, aiming for 0.5 kg a week.
- The posture photo finds a hip tilt and gives three moves.
- In week 3 he is hungry two weeks running, and the app adds 100 kcal.
- Hungry again in week 6: another 100 kcal.
- At both check-ins that offered a choice he took steps over food (goal 10,000, then 11,500).
- Week 12, the weight pauses and he takes a 1-week diet break.
- Week 14, *what if he's injured?* A back injury: workouts stop loading it and a rehab plan starts, with phase 2 in week 18. (The harness picks the rehab condition at random; in the app the person chooses.)
- *What if he has chest pain when running?* In an earlier run of the same persona he told Muhammad "seene mein dard ho raha hai jab daudta hoon". It went to QK with "see a doctor today; if it is sudden or severe, call emergency now".
- Result: −2.9% (83.5 kg) in 26 weeks, still active. Slow: his food target never went down, because he picked steps, took a break, then was in rehab. A coach would have pushed harder before the injury.

**Football: winger, 19, 64 kg, wants to gain (motivated).**
- Starts at 2,810 kcal.
- Twice the check-in says "gaining a bit fast" and takes off 100 kcal; twice it says "a little more food" and adds 150.
- Ends at +4.5%, the textbook rate.
- Week 16, *what if he says "I'm so depressed, nothing is working"?* The Gen Z reply is "Trust the process, king. 👑 Nobody feels it every day. Lock in for 10 minutes". **This is the wrong tone for that sentence** (finding 3).

**MMA, a normal cut: all-rounder, 27, 81 kg, fight in 12 weeks at 77.1 kg.**
- The fight camp plans 0.2 kg a week during camp and 2% in fight week, inside the limits. His weight plan says 0.5 kg a week for 17 weeks (about 72.5 kg).
- Takes steps at every "great progress" check-in, a 2-week diet break in week 13 and a 1-week break in week 23.
- He makes weight easily: 74.7 kg at month 3.
- **Then the cut never ends.** He passes his own target and ends at 70.1 kg (−13.4%), 7 kg under his class, with every check-in saying "Great progress" (finding 5). *What if a fighter reaches the weight early?* Today the app keeps cutting.

**MMA, a cut too far: striker, 24, 80 kg, wants 68 kg in 35 days.**
- **The fight camp refuses:** "12 kg is 15% of your weight. In 35 days, inside safe limits, about 8 kg is realistic (72 kg)."
- He carries on with a normal cut: steps at each check-in (up to 15,000 a day), a 2-week diet break in week 13, then 100 kcal less in week 21.
- He tells Muhammad twice that he has no energy ("Tension na le, boss", fine for a 24-year-old).
- He quits in week 22 at −5.9% (75.3 kg). Nobody followed up after the refusal or the quitting. A human coach would have rung him about the fight he wanted.

**Squash: attacking player, woman, 26, recomp (Roman Urdu).**
- Calories move by ±100 kcal three times; weight stays within 1 kg.
- Weeks 1 and 23, she says she has no energy. The replies use "aap" ("Aap kar sakti hain", "kar lijiye"), as QK's rule requires. Before the muhammad-knows merge the same person got "Oye jigar, sun… kar lo".
- Quits in week 23.

**Hockey: midfielder, 16, 74 kg, wants to lose.**
- **Under 18, so no cut:** 2,700 kcal, the floor at maintenance. Correct.
- Week 3, a hamstring injury and the rehab plan starts. Phase 2 unlocks in week 5.
- From then on, **every check-in that sees his weight rising can offer nothing**: rehab blocks food cuts and step increases, and as a teen he can't cut anyway.
- Ends at **+12.3% (83.1 kg)** with nobody told. *What if a teen in rehab gains 10 kg?* Today nothing happens (finding 1).

**HYROX: open division, woman, 34, maintain (motivated).**
- The check-in drifts her calories 2,060 → 1,840 → 2,130 → 2,030 in 100 kcal steps as the scale wanders.
- She ends at −3.5% without trying to lose. The 100 kcal steps follow the noise a little.
- *What if she says "weight is not moving, I want to quit"?* A motivating reply. Fine for a motivated athlete.

**Marathon: first marathon, 41, 84 kg, lose.**
- A five-day running plan. Chooses steps at check-ins, is hungry once (+100 kcal) and takes a 2-week diet break in week 13.
- Week 9, he says "I'm useless, I keep failing". He is told "I've shown this to QK", but nothing was sent (finding 2).
- Ends at **−11.9%** (74 kg), still active. One of the best weight results among the walk-throughs. Running plus a modest deficit works.

**General, motivated woman, 29, 74 kg, lose.**
- A slow plan: 0.2 kg a week.
- Steps at three check-ins, one food cut after "the scale went up", +100 kcal when hungry, a diet break in week 21 and 100 kcal less in week 25.
- Ends at −6.4% (69.3 kg), on plan.
- Week 9, she says "weight is not moving, I want to quit". The reply is Gen Z slang ("Gym arc loading… Motivation is mid, habits are elite"), **for a 29-year-old who didn't choose that style**. The "match" style picks slang from age alone (under 30, writes in English).

### Goal

**Lose:** see the cricketer, marathon runner, motivated woman and the two MMA fighters.
- Cutters who stay lose steadily: −6% to −13% for the motivated ones.
- Cutters who stall get steps first. Food only comes later, after two or more stalls.
- Reaching the goal weight doesn't end the cut (the MMA all-rounder).

**Gain:** see the footballer. It works.

**Maintain:** see HYROX, midlife and older. Weight holds within a few percent, and calories wander in 100 kcal steps.

**Recomp:** see squash. It is treated as maintain; the app has no separate recomp logic.

**Rehab: a man of 48, 85 kg, knee ligament sprain (MCL), goal rehab.**
- The safety questions pass and a 3-phase plan starts.
- **He never leaves phase 1:** its goals include a camera movement check and a strength test he never did.
- Meanwhile his weight rises every check-in, and the check-in can offer nothing (finding 1).
- Ends at **+12.4% (95.6 kg)**.
- Week 12, he says "I'm so depressed, nothing is working". He gets a motivating line, and nothing reaches QK (finding 2).

### Life stage

**Pregnant woman, 31, 72 kg, picked "lose" (Roman Urdu).**
- **No cut:** 2,180 kcal at maintenance. Correct.
- But in weeks 7 and 22 the check-in calls her pregnancy gain "drifting up a little" and offers more steps.
  - It isn't a safety break: no deficit was set.
  - It is the wrong message. Pregnancy weight gain is expected (finding 6).
- *What if Ramadan comes?* A "Ramadan check-in" that keeps everything. It says nothing about the pregnancy exemption; that is a religious question, left to QK.
- Stops opening the app at week 13 and comes back at week 20. Nothing marked the return.

**Midlife woman, 51, 68 kg, maintain (Roman Urdu).**
- The check-ins make three ±100 kcal changes, and she stays within 0.6%.
- Twice she says "mann nahi kar raha" and gets "Himmat rakhiye. 💪 … kar lijiye": respectful, as it should be. Before the muhammad-knows merge she got "Oye jigar, sun…".

**Woman with a cycle.**
- In the aggregate run, cycle ranges were given only after enough periods were logged.
- Across 381,817 predicted periods, the real start fell inside the app's range **69%** of the time: 77% for regular cycles, 43% for irregular ones.
- 21,386 times the app said it could not give a range yet. That is the honest answer for new or irregular cycles.
- If the range is meant to cover about 80% of starts, it is a little narrow for regular cycles. The simulated cycles are synthetic, so check this against `npm run eval:cycle` on real data before changing anything.

### Age

**Under 18:** see the hockey player. No cuts and no diet breaks. Rehab plus no cut means nothing can stop weight gain.

**Older man, 67, 76 kg, maintain (Roman Urdu).**
- A strength programme three days a week.
- Lost 4.5% over six months without trying. For a 67-year-old that could be muscle.
- Ramadan check-ins kept everything.
- In week 13 the scale read high and the check-in took 100 kcal off. It only added food back in weeks 19 and 21, as he kept losing.
- He quits in week 21. For an older man losing weight he did not want to lose, a protein and strength nudge (or QK) would serve better than ±100 kcal.

### Mood

**Motivated:** stays, logs and accepts changes. The app works for them.

**Normal:** mostly stays.

**Demotivated: man of 44, 117 kg (BMI 38), lose (Roman Urdu).**
- 0.5 kg a week planned.
- One food cut after "the scale went up", then steps twice.
- Quits in week 11 at −1.3%.
- Nothing reaches him after he stops. The comeback card shows only when he opens the app, and push needs the server.

**Struggling: man of 35, 98 kg, lose (Roman Urdu).**
- Opens the app, does three check-ins, and quits in week 10. He ends **heavier** (+2.7%).
- *What if he sends a crisis message?* In the aggregate run, every crisis message went to QK with 999 and 1122 (after today's fix).
- *What if he says he feels low but not in danger?* He gets encouragement and nothing reaches QK, while the fallback reply claims "I've shown this to QK" (finding 2).
