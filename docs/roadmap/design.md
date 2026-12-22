# Design and ease of use

Built out on 22 Dec 2026 on branch `claude/5s-design` (base `ffd2ba7c`, the five-star branch). This is a measured clean-up of what a
member meets on an iPhone, not a redesign: the five tabs, their order and the Studio look are unchanged.

## 1. How it was measured

`tests/ease-audit.cjs` opens the app in a real browser (Chromium, through Playwright) with the shipped settings (Studio look, short
sign-up), signs up as a new member, then seeds the same member three weeks in (programme log, mood log, five days of a usual
breakfast and lunch, four blood results, a hamstring rehab plan, cycle tracking on). On 18 screens and sheets it records, at
390 x 844, at 320 x 568 and at 390 with the text size set to 130%:

- tap targets under 44 x 44 px (the invisible overhang the app already puts on small links and chips is counted as part of the target);
- text under 12 px; anything wider than the screen; text cut off; controls drawn over each other;
- buttons with no name and inputs with no label for a screen reader; colour contrast (axe-core);
- more than one filled (primary) button in one view; a screen with no way back;
- an empty state that is a blank card, or a zero or dash with nothing beside it.

It then does the six daily jobs with real taps from Home and counts them.

Limits of the method [J]: 44 px is Apple's minimum touch target (Human Interface Guidelines) and also WCAG 2.5.5 (AAA); 12 px is a
judgement line for "small" text, not a standard. A browser at 390 px is not an iPhone: see "Not verified".

## 2. Before (commit ffd2ba7c)

Nothing was wider than the screen, nothing overlapped, every button had a name, every input a label, and axe found no contrast
failure on any of the 41 screen states checked at 390 px. Sign-up (5 steps, 8 taps on the short path) had no finding at any size.
The findings were small tap targets, small label text, two cut-off labels at 320 px, and screens with two filled buttons.

**New account (just signed up)**

| Screen | Small targets 390 | Small targets 320 | Small targets, large text | Text under 12 px | Clipped (320) | Filled buttons in one view | Bare zero or dash |
|---|---|---|---|---|---|---|---|
| Home | 0 | 7 | 0 | 13 | 0 | 1 | 0 |
| Training | 2 | 9 | 2 | 11 | 0 | 2 | 0 |
| Nutrition | 0 | 0 | 0 | 22 | 1 | 2 | 3 |
| Longevity | 0 | 0 | 0 | 9 | 0 | 2 | 0 |
| Mind | 0 | 0 | 0 | 16 | 0 | 0 | 0 |
| Home: all scores open | 0 | 7 | 0 | 22 | 0 | 1 | 1 |
| Home: morning check-in sheet | 4 | 4 | 4 | 1 | 0 | 1 | 0 |
| Workout: start sheet | 6 | 6 | 5 | 2 | 0 | 1 | 0 |
| Workout (logging sets) | 31 | 36 | 23 | 10 | 0 | 1 | 2 |
| Nutrition: Log a meal open | 0 | 0 | 0 | 22 | 1 | 1 | 3 |
| Nutrition: add by hand sheet | 0 | 0 | 0 | 2 | 0 | 1 | 0 |
| Blood results | 5 | 5 | 4 | 6 | 0 | 2 | 0 |
| Rehab | 27 | 27 | 5 | 10 | 0 | 1 | 4 |
| Cycle | 0 | 0 | 0 | 6 | 0 | 1 | 0 |
| Me (progress and settings) | 1 | 1 | 1 | 11 | 0 | 1 | 1 |
| Help now | 0 | 0 | 0 | 6 | 0 | 2 | 0 |
| Peace | 2 | 1 | 2 | 7 | 0 | 2 | 0 |
| Talk to QK | 0 | 0 | 0 | 5 | 0 | 0 | 0 |
| **Total** | 78 | 103 | 46 | 181 | 2 | 6 screens over one | 14 |

**Active account (three weeks of data, rehab plan, cycle on)**

| Screen | Small targets 390 | Small targets 320 | Small targets, large text | Text under 12 px | Clipped (320) | Filled buttons in one view | Bare zero or dash |
|---|---|---|---|---|---|---|---|
| Home | 1 | 8 | 1 | 15 | 0 | 1 | 0 |
| Training | 1 | 8 | 1 | 13 | 0 | 2 | 0 |
| Nutrition | 0 | 0 | 0 | 27 | 1 | 1 | 2 |
| Longevity | 0 | 0 | 0 | 9 | 0 | 2 | 0 |
| Mind | 0 | 0 | 0 | 17 | 0 | 0 | 0 |
| Home: all scores open | 1 | 8 | 1 | 23 | 0 | 1 | 1 |
| Home: morning check-in sheet | 4 | 4 | 4 | 1 | 0 | 1 | 0 |
| Workout: start sheet | 7 | 7 | 6 | 2 | 0 | 1 | 0 |
| Workout (logging sets) | 17 | 23 | 16 | 10 | 0 | 1 | 2 |
| Nutrition: Log a meal open | 0 | 0 | 0 | 28 | 1 | 1 | 2 |
| Nutrition: add by hand sheet | 0 | 0 | 0 | 2 | 0 | 1 | 0 |
| Blood results | 6 | 5 | 4 | 12 | 0 | 1 | 0 |
| Rehab | 17 | 17 | 8 | 27 | 0 | 1 | 4 |
| Cycle | 55 | 55 | 54 | 21 | 0 | 2 | 0 |
| Me (progress and settings) | 1 | 1 | 1 | 11 | 0 | 1 | 1 |
| Help now | 0 | 0 | 0 | 6 | 0 | 2 | 0 |
| Peace | 2 | 1 | 2 | 7 | 0 | 2 | 0 |
| Talk to QK | 0 | 0 | 0 | 5 | 0 | 0 | 0 |
| **Total** | 112 | 137 | 98 | 236 | 2 | 5 screens over one | 12 |

What the counts were made of:

| Finding | Where | Size before |
|---|---|---|
| "How do you feel today?" Great / OK / Rough on the workout start sheet | Workout: start sheet | 38x29, 15x29, 38x29 px |
| "Short on time?" 30 / 45 / 60 | Workout: start sheet | 35x23 px |
| Weight and reps boxes, set-type menu, exercise name (opens history) | Workout (logging sets) | 37, 36 and 23 px high |
| Cardio machine and minutes chips | Workout (logging sets) | 39 and 29 px high |
| Symptom and joint chips | Rehab, Me | 40 px high |
| Sliders (sleep, fatigue, stress, mood; pain; cycle symptoms) | Check-in sheet, Rehab, Cycle | 16 to 40 px high |
| Plain "more" folds (Hormones, Settings, Programme log ...) | Blood results, Rehab, Cycle, Peace | 24 to 35 px high |
| Tick-box rows | Blood results, Cycle, Me | 24 px high |
| "lb" unit chip | Training, Workout | 43 px wide |
| "Undo" on Home's plan-change card | Home | 49x31 px |
| "How many a week" menu on the blood plan | Blood results, Home | 28x24 px |
| "Exercise video by Your Move" credit link | Training, Workout | 177x16 px |
| Week strip days at 320 px | Home, Training | 37 px wide (7 across a 320 px screen) |
| Cycle calendar days | Cycle | 41 px wide (7 across the card) |
| Label cut off at 320 px: "Search, or type the whole meal" | Nutrition | 258 px lost |
| Two filled buttons: "Start and log sets" with "Start workout" (or "Start rehab") | Training | |
| Two filled buttons: "Add blood results" with "Start Fitness age"; "Open blood results" twice | Longevity | |
| Two filled buttons: "Log a meal" with "Set my targets" | Nutrition (new account) | |
| Two filled buttons: "Add blood results" with "Upload results" | Blood results (new account) | |
| Two filled buttons: "Open your log" with "My period ended today" | Cycle | |
| Two filled buttons: "Calm now" twice | Peace | |
| Two filled buttons: the two ambulance numbers | Help now | left as is: both are emergency calls |
| Text under 12 px | every screen | 417 items; 300 of them are the small capital labels above a heading (11.2 px) and the five tab names (11.2 px) |
| Bare zero or dash | Nutrition, Workout, Rehab, Me, Home scores | 26 items; each was read: all sit beside a sentence or their one action, none is a blank card |

On the Training tab of the active account the two filled buttons disagreed: the first card said "Start and log sets" for the gym
session while the card under it said "Do your rehab first. Your workout is next." with "Start rehab".

## 3. Taps for the six daily jobs (before; no flow was changed, so also after)

| Job | Taps | Path from Home | Scrolling needed |
|---|---|---|---|
| Log a set in today's workout | 3 | Start today's workout, Start workout, Log set | none |
| Log a usual breakfast | 3 | Nutrition tab, Log a meal, the usual-breakfast chip | about one screen (801 px) on Nutrition |
| Answer the morning check-in (one tap) | 1 | OK under "How do you feel today?" | about one screen (782 px): the card is the fifth thing on Home |
| Answer the morning check-in (all four questions) | 2 | Answer all four questions, Save (sliders start at the middle) | same card, then the Save button is below the sliders |
| Log a period day | PERIOD_ROW | | |
| Start today's rehab session | 2 | Open rehab (Home's main button on a rehab day), Start with the first exercise | 1,124 px on Rehab to reach the start button |
| Open the latest blood result | 2 | Longevity tab, Open blood results | none to speak of (76 px) |

Sign-up, short path: 8 taps to reach Home.
