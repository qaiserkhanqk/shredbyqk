# Shred: an honest review

**Date:** 2026-12-03. **Evidence:**
- `tools/nav-audit.cjs`: a fresh install in a phone-sized browser (390 × 844). It measures taps, words and dead ends. Results in `docs/scenarios/six-month/nav-audit.json`.
- The six-month simulation (`docs/SCENARIOS-6-MONTHS.md`).
- The competitor research (`docs/COMPETITORS-AND-MVP.md`).

**Blunt, as asked.**

## The short version

Shred is three apps' worth of careful, safety-tested code inside one phone app, held together by a promise of a coach who can't yet hear anything the app says. The nutrition and check-in logic is better than most consumer apps:
- it holds safety rules for teens, pregnancy and underweight people;
- it plans fight camps that refuse unsafe cuts;
- every crisis message now reaches QK with an emergency number.

Three things stop people keeping it:
1. **There is too much of it.**
2. **The hard moments go nowhere.** Low mood, stalls, rehab weight gain and quitting do not reach QK.
3. **It does not notice when someone leaves.**

A motivated person will love it. A struggling one, the person who most needs a coach, will be gone by week 15 in the simulation. Nothing in the app will notice.

## Navigation, measured

Measured on a fresh install by `tools/nav-audit.cjs` (`npm run audit:nav`): a phone-sized browser (390 × 844), a man of 29 who picks "physical", the first goal offered, and skips the optional steps.

**Sign-up: 9 steps, 14 taps, 395 words** before he sees his plan.

| Step | Words |
|---|---|
| Name | 6 |
| What to focus on | 55 |
| Goal | 41 |
| About you (sex, age) | 25 |
| Height and weight | 42 |
| Posture photo (skipped) | 37 |
| Daily steps | 64 |
| Sleep and stress (skipped) | 50 |
| Your plan | 75 |

MacroFactor's sign-up is about 6–8 screens (third-party walkthroughs). Shred's is longer but not extreme. The plan step (75 words) and the steps question (64) are the wordiest.

**Key tasks from Home:**

| Task | Taps | Note |
|---|---|---|
| Start today's workout | **1** | The big button on Home. Good. |
| Ask Muhammad | 3 | Open the chat, type, send. Opening it is 1 tap (the floating button). |
| Log a meal by search | 3 | Nutrition, type "daal chawal", add. Good. |
| **Enter today's weight** | **4** | Nutrition, **open "More"**, type, save. The number the whole check-in runs on is hidden in a collapsed section. |
| Open rehab | 2 | Body, then Rehab. |
| Open cycle tracking | – | Not shown to a man, correctly. A woman's path wasn't audited. |

**Every screen**:
- words: everything readable on the screen;
- above the fold: what shows without scrolling;
- height: phone screens of scrolling.

| Screen | Taps from Home | Words | Above the fold | Controls | Height |
|---|---|---|---|---|---|
| Home | 0 | 202 | 139 | 26 | 2.0 |
| **Training** | 1 | **1,305** | 85 | **64** | 1.3 |
| Nutrition | 1 | 689 | 132 | 37 | 1.7 |
| Mind (brain) | 1 | 792 | 70 | 35 | **3.9** |
| Longevity | 1 | 172 | 79 | 18 | 2.0 |
| Body | 1 | 253 | 83 | 16 | 2.8 |
| Calm now | 1 | 363 | 86 | 25 | 2.2 |
| Posture scan | 1 | 156 | 100 | 13 | 1.7 |
| Progress (the avatar, top right) | 1 | – | – | – | – |
| Rehab | 2 | 470 | 261 | 26 | 2.8 |
| Qur'an | 2 | 361 | 98 | 25 | 2.7 |
| Skin | 2 | 234 | 80 | 27 | 2.3 |
| Fit age | 2 | 298 | 112 | 10 | 1.2 |
| Vitals | 2 | 295 | 112 | 6 | 1.5 |
| Lab | 2 | 211 | 161 | 11 | 1.7 |
| Gait | 2 | 81 | 81 | 12 | 1.2 |
| Reader, Combine | 2 | – | – | – | – (did not reopen reliably on replay; not measured) |
| Weekly report, Leaderboard | 2 (via Progress) | – | – | – | – |
| Cycle | needs opt-in | – | – | – | – |

**What this says:**
- **No dead ends.** Every screen has a back link or the tab bar.
- **Everything is within 2 taps.** Reach is not the problem; volume is.
- **Training is the problem screen:** 1,305 words and 64 controls, with only 85 words visible before scrolling. It is the screen people open most, and it reads like a manual.
- **Mind is almost 4 phone screens tall** and Nutrition has 689 words. Competitors' daily screens are a number, a button and a list.
- **Body is a drawer of 7 tools:** lab, skin, fit age, vitals, gait, combine, rehab. Each is fine on its own. Together they make the app feel like a toolbox, not a coach.
- **Today's weight is 4 taps,** behind "More". It should be on Home on the morning a check-in is due.

The browser audit ran without a page error.

## Value per person, and why they would stay or go

Each row combines the simulation (800,000 people over 26 weeks) with the screens. "Stays" means still opening the app in week 26 in the simulation. Those rates rest on behaviour assumptions; the reasons are what matter.

| Who | What they get that is good | What will make them leave | Stays (sim) |
|---|---|---|---|
| **Cricketer, footballer, hockey or squash player** | A programme for their position, a season planner and readiness questions that change the session. Nobody else does cricket or squash. | After sign-up the app treats every sport the same: all sports stay at 58%. Injury moves them into rehab, where weight climbs and nothing is said. The "lab" screens are interesting once. | 58% |
| **MMA fighter** | A fight camp that plans the cut and **refuses** unsafe ones ("12 kg in 35 days is 15% of your weight"). | After making weight the cut carries on (7 kg under class in one walk-through). A refused fighter gets no follow-up. | 58% |
| **HYROX, marathon** | A running plan; check-ins that suit endurance (steps, diet breaks). The marathoner lost 11.9% on plan. | No watch or Strava import: everything is typed. Strava and TrainingPeaks own this crowd. | 58% |
| **Someone cutting** | Safe calories, a check-in every two weeks that adjusts, diet breaks, hunger eased by 100 kcal. | It is slow: −1.7% on average, with 41% moving the right way. A stall gets steps, then a break, then food, but never QK. Reaching the goal weight doesn't end the cut. | 58% |
| **Someone gaining** | Works: 98% gain, at a sensible rate. | Little to come back for between check-ins once the routine is set. | 58% |
| **Rehab** | Safety questions that stop red flags (6,391 sent to a doctor in the sim), a phased plan and pain lights. | 16% of plans stall in phase 1 waiting for a camera test nobody prompts. Weight rises with nobody told. Legally this area is the riskiest (D-013). | 58% |
| **Woman with a cycle** | Free cycle tracking on the phone that changes training; it says "not enough data yet" instead of guessing. | Ranges catch 77% of regular starts. Fine, but Flo and Clue look more polished. | 58% |
| **Pregnant** | No deficit, ever. Correct and tested. | Check-ins call normal pregnancy gain "drifting up" and suggest walking more. That would feel judgemental. | 58% |
| **Midlife woman** | Respectful "aap" Roman Urdu, gentle ±100 kcal maintenance. | Little that is specific to midlife in daily use. | 58% |
| **60+** | A strength programme and longevity screens. | Unplanned weight loss gets ±100 kcal, not a protein or strength nudge, and nothing reaches QK. | 58% |
| **Motivated** | Everything. They log, accept changes and answer check-ins. | Nothing much. | **92%** |
| **Demotivated** | Motivating replies, one check-in a day. | Muhammad cheers them on and the app waits for them to come back. No push without the server. | **34%** |
| **Struggling** | Crisis messages reach QK with emergency numbers (tested on 56,051 crisis messages: 0 misses). | Low mood that isn't a crisis gets a quip or "I've shown this to QK" when nothing was sent. They leave around week 15. | **35%** |

## Why people would keep using it

1. **It feels like a coach who knows them.**
   - The plan changes with what happens: 32% of one person's plan differs between month 1 and month 6.
   - Two similar people end up 32% apart, and only 4.5% of matched pairs end up identical.
   - The daily check-in follows up on what they said ("How's your knee?").
2. **It is safe in ways competitors aren't**, and has the tests to show it.
3. **Desi food and Roman Urdu.** Nobody else understands "daal chawal" or replies "Himmat rakhiye".
4. **QK.** Once the server exists, a real coach on top is what Future charges $99–199 a month for.

## Why they would stop

1. **Too much.**
   - 21 screens; the sign-up alone is 9 steps and 395 words.
   - Training alone has 1,305 words and 64 controls.
   - "Confusing or hard to use" is the first reason people quit health apps (JMIR 2024).
2. **The coach is missing in the moments that matter.** Low mood, a 6-week stall, weight rising in rehab, a fighter who made weight: in each case the right answer is "QK calls them", and today nobody is told.
3. **No pull back.** The comeback card shows only inside the app. In the simulation, demotivated and struggling people leave and never return.
4. **Typing everything.** No Apple Health or watch import, and steps are self-reported.
5. **Tone slips.** "Trust the process, king 👑" in reply to "I'm so depressed" will lose someone in one message.

## What would change the numbers most

1. Server, push and QK's dashboard, with these four alerts going to QK:
   - repeated low mood;
   - two stalled check-ins;
   - weight rising in rehab;
   - three missed check-ins.
2. Cut the app down to the MVP in `docs/COMPETITORS-AND-MVP.md`: Today, Train, Food, check-ins and Muhammad.
3. Fix the small honest-copy issues:
   - the offline "I've shown this to QK" line;
   - slang in reply to depression;
   - "drifting up" in pregnancy.
4. End a cut when the goal is reached: offer maintenance.
5. Prompt the missing rehab test after two weeks in a phase.
