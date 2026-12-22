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
The findings were small tap targets, small label text, and screens with two filled buttons. (The "Clipped (320)" column below is a false alarm found later: it is the search label the app hides on purpose for screen readers. The audit now ignores it.)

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
| Log a period day | 2 | Cycle card on Home, then "My period started today" (or the "Today" answer when the app is already asking) | 663 px on Home to reach the card, then a long way down Cycle (about 2,500 px) unless she taps "Open your log" first |
| Start today's rehab session | 2 | Open rehab (Home's main button on a rehab day), Start with the first exercise | 1,124 px on Rehab to reach the start button |
| Open the latest blood result | 2 | Longevity tab, Open blood results | none to speak of (76 px) |

Sign-up, short path: 8 taps to reach Home.

The period row was counted after the fixes, because the first seed of the audit left a period open for 58 days; the fixes changed no flow.

## 4. After (head of `claude/5s-design`)

`node tests/ease-audit.cjs`: 638 checks, all pass. Only screens with a finding before or after are listed.

**New account**

| Screen | Small targets 390 (before → after) | 320 | Large text | Filled buttons in one view |
|---|---|---|---|---|
| Home | 0 → 0 | 7 → 7 | 0 → 0 | 1 → 1 |
| Training | 2 → 0 | 9 → 7 | 2 → 0 | 2 → 1 |
| Nutrition | 0 → 0 | 0 → 0 | 0 → 0 | 2 → 1 |
| Longevity | 0 → 0 | 0 → 0 | 0 → 0 | 2 → 1 |
| Home: all scores open | 0 → 0 | 7 → 7 | 0 → 0 | 1 → 1 |
| Home: morning check-in sheet | 4 → 0 | 4 → 0 | 4 → 0 | 1 → 1 |
| Workout: start sheet | 6 → 0 | 6 → 0 | 5 → 0 | 1 → 1 |
| Workout (logging sets) | 31 → 0 | 36 → 0 | 23 → 0 | 1 → 1 |
| Blood results | 5 → 0 | 5 → 0 | 4 → 0 | 2 → 1 |
| Rehab | 27 → 0 | 27 → 0 | 5 → 0 | 1 → 1 |
| Me (progress and settings) | 1 → 0 | 1 → 0 | 1 → 0 | 1 → 1 |
| Help now | 0 → 0 | 0 → 0 | 0 → 0 | 2 → 2 |
| Peace | 2 → 0 | 1 → 0 | 2 → 0 | 2 → 1 |
| **Total** | 78 → 0 | 103 → 21 | 46 → 0 | 6 → 1 screens over one |

**Active account**

| Screen | Small targets 390 (before → after) | 320 | Large text | Filled buttons in one view |
|---|---|---|---|---|
| Home | 1 → 0 | 8 → 7 | 1 → 0 | 1 → 1 |
| Training | 1 → 0 | 8 → 7 | 1 → 0 | 2 → 1 |
| Longevity | 0 → 0 | 0 → 0 | 0 → 0 | 2 → 1 |
| Home: all scores open | 1 → 0 | 8 → 7 | 1 → 0 | 1 → 1 |
| Home: morning check-in sheet | 4 → 0 | 4 → 0 | 4 → 0 | 1 → 1 |
| Workout: start sheet | 7 → 0 | 7 → 0 | 6 → 0 | 1 → 1 |
| Workout (logging sets) | 17 → 0 | 23 → 0 | 16 → 0 | 1 → 1 |
| Blood results | 6 → 0 | 5 → 0 | 4 → 0 | 1 → 1 |
| Rehab | 17 → 0 | 17 → 0 | 8 → 0 | 1 → 1 |
| Cycle | 55 → 0 | 55 → 35 | 54 → 0 | 2 → 1 |
| Me (progress and settings) | 1 → 0 | 1 → 0 | 1 → 0 | 1 → 1 |
| Help now | 0 → 0 | 0 → 0 | 0 → 0 | 2 → 2 |
| Peace | 2 → 0 | 1 → 0 | 2 → 0 | 2 → 1 |
| **Total** | 112 → 0 | 137 → 56 | 98 → 0 | 5 → 1 screens over one |

Still under 44 px, at 320 px only: the seven week-strip days on Home and Training (37 px wide) and the cycle calendar days
(36 px wide, plus their 4 px overhang). Seven columns do not fit a 320 px screen at 44 px each. At 390 px both pass.
The before figures for Cycle came from the first seed (an open period), the after figures from the corrected one, so that row
compares slightly different screens; the kinds of control are the same.

Unchanged on purpose: text under 12 px (417 items, see Needs QK 1), Help now's two ambulance buttons, and the zeros on an
empty day (26 items, each beside its sentence or its action).

## 5. What was fixed

| File | What |
|---|---|
| `css/styles.css` (one block appended at the end) | 44 px minimum for: symptom and joint chips (`.mchip`), every slider, plain folds, tick-box and radio rows, Great / OK / Rough and Short on time? on the workout start sheet, the camera line, weight and reps boxes, set-type menu, cardio machine and minutes chips, the blood-plan "How many a week" menu, the "lb" chip, the video credit link. Invisible overhang (the app's own `::after` pattern) for the exercise name, Home's "Undo" and the cycle calendar days. Tick column 44 px at 320 px. |
| `css/styles.css` (same block) | One filled button in a view, by the rule already used on Home. Training and Nutrition: the classic duplicate ("Start workout", "Set my targets") is an outline. Training on a rehab, rest or hold day: the plan card keeps the filled button and "Start and log sets" is the outline. Longevity, Blood results (empty), Cycle and Peace: the Studio card's shortcut is the outline and the button that does the job stays filled. |
| `js/studio-gaps-data.js` (one line) | **Cycle, Studio card: "Open your log" pressed the Today button as well.** That button is "My period started today" or "My period ended today" and saves at once. So a tap on "Open your log" could write a period start or end nobody asked for. It now only scrolls to the log. Found by reading `js/studio-health.js` line 67 (`data-stclick`); the old behaviour was not reproduced in a browser, the new one is checked by the audit. |
| `tests/ease-audit.cjs`, `tests/ease-audit-rules.cjs` | The audit and its pass conditions (per screen, per account, per size), added to `test:e2e` in `package.json`. |

No wording was changed anywhere. No scoring, logging or completion rule was changed. No safety text was moved or folded.

Cost to know about: tick-box and radio rows are now 44 px tall, so the 0 to 10 list in the cycle log is about 240 px longer,
and the rehab intake tick list is longer too.

Screenshots (390 px, top of each screen) are in `docs/roadmap/design-shots/`, as `*-before.png` and `*-after.png`: workout start
sheet, workout logging, Training (rehab day), Longevity, Blood results (empty), Peace, Nutrition (new account).

## 6. Still open

- Text under 12 px: the small capital labels and tab names (Needs QK 1).
- 320 px: week strip and cycle calendar columns (above).
- The morning check-in and the usual-breakfast chips need about a screen of scrolling each (Needs QK 2 and 7).
- "Start with the first exercise" on Rehab is 1,124 px down the screen. Rehab layout belongs to the rehab work; listed for it.
- On Cycle, "My period started today" sits far down the screen under the Studio card and the pattern cards.
- The Studio cards use fixed pixel font sizes, so they do not grow with the text-size setting (measured: no overflow at 130%, but also no growth).
- In the Studio look the Great / OK / Rough row on the workout start sheet has no visible pill around each choice; it is now full width and 44 px high but still reads as plain text.

## 7. Not verified

- **A real iPhone.** Everything above was measured in desktop Chromium at phone sizes. Safari on iOS draws sliders, menus and
  tick boxes with its own sizes, and the notch and home-bar insets only exist on the phone.
- **VoiceOver.** Names and labels were checked by rule (every button has a name, every input a label, axe contrast). Nobody
  listened to the screens being read out, so reading order and wording are unchecked.
- **Dynamic Type in the native shell.** "Large text" here is the page's root font size set to 130%. Screens drawn by the classic
  styles scale with it; the Studio cards use fixed pixel sizes and do not. Whether the iOS text-size setting reaches the web view
  at all inside the Capacitor shell was not tested.
- **One-handed reach, glare, gym gloves, wet hands.** Not testable here.
- **Urdu and right-to-left.** The audit ran in English only.
- `align-content: center` (used to centre the text of the taller folds and tick-box rows) needs iOS 17.4 or later; on older
  phones the row is still 44 px tall but its text sits at the top of the row.

## 8. Needs QK

Decisions only QK can make:

1. **Small capital labels and tab names are 11.2 px.** 300 of the 417 "text under 12 px" findings are these two things. Raising
   both to 12 px is a two-line change but it touches every screen of the Studio look, so it was not done without a yes.
2. **The morning check-in is the fifth thing on Home**, about one screen down (782 px of scrolling on a 390 x 844 phone). It is a
   one-tap job once reached. Moving it above the week strip or the scores is a Home-order decision.
3. **Longevity: which button is the main one.** "Your next step" now keeps the filled button and the Studio card's "Open blood
   results" is an outline. If the Studio card should lead instead, it is a one-line swap.
4. **Training on a rehab day.** The plan card ("Do your rehab first") now holds the only filled button and "Start and log sets"
   is an outline, still tappable. Whether the gym card should be hidden altogether until rehab is done is a rule for QK and the physio.
5. **The header name is cut to "HEALTH – HUMAN PE..."** on every screen at 390 px. Left alone because the app is being renamed.
6. **iPhone SE (320 px).** Seven week-strip days cannot each be 44 px wide there (they are 37). Either accept it or drop support
   for 320 px screens.
7. **Usual breakfast is three taps and one screen of scrolling.** MyFitnessPal and Hevy put the repeat action at the top. Moving
   the usual-meal chips above the search box, or onto Home, changes the Nutrition layout and was not done.

### Hallway test: five people, ten minutes each

Who: five people who have not used Shred; at least two women, at least one person over 45, at least one who trains under three
times a week. Their own iPhone if possible. Give them a signed-up test account with a workout due today, a rehab plan, four
blood results and five days of the same breakfast. Do not help. Say only the task, then watch and count.

For each task write down: finished without help (yes / no), taps, seconds, and the first wrong tap.

| # | Say this | Expected | Worry if |
|---|---|---|---|
| 1 | "You are at the gym. Log your first set of today's workout." | 3 taps, under 20 s | they open the Training tab and stop, or look for the weight box before pressing Start |
| 2 | "You had your usual breakfast. Log it." | 3 taps, under 20 s | they type in the search box instead of using the chip |
| 3 | "Tell the app how you feel this morning." | 1 tap after scrolling, under 15 s | they do not scroll and say it is not there |
| 4 | "Your period started today. Log it." | 2 taps, under 20 s | they go to Longevity to find Cycle |
| 5 | "Do today's rehab session." (rehab account) | 2 taps to the first exercise, under 20 s | they press "Start and log sets" on Training instead |
| 6 | "Find your latest cholesterol result." | 2 taps, under 20 s | they look under Me or Nutrition |

Then ask three questions: "What was the main button on the first screen?", "Was anything too small to tap?", "What would you
change first?" Pass mark [J]: four of five finish each task without help. Any task two people fail goes back on the list.

## 9. Tests run on the final code (22 Dec 2026)

Browser tests, each through the shared lock (`run-browser.sh "$PWD" tests/<file>.cjs Asia/Dubai`), all exit 0:
`ease-audit` (638 checks), `mobile-layout` (125), `a11y`, `nutrition-layout-1215`, `nutrition-overlap`, `train-layout-1215`,
`longevity-layout-1215`, `simplicity-ui`, `studio-shell-ui`, `studio-gaps-ui`, `studio-health-ui` (74), `cycle-ui-today`.
Unit tests: `syntax` (588 files), `owner-inventory` (9), `sw`, `studio-gaps` (84), `studio-health` (67). The full `test:e2e`
chain was not run.

## 10. Design pass 2 (22 Dec 2026, branch `claude/5s-design2`)

QK asked for one design agent to settle the open decisions in section 8 on design merit. Each was looked at on the real
screen at 390 px (new and active account) and at 320 px, before and after. Design only: no scoring, logging rule,
threshold, safety rule, consent gate or medical wording was changed. Screenshots are in `design-shots/` as `p2-*-before.png`
and `p2-*-after.png`.

| # | Decision | Choice | Why |
|---|---|---|---|
| 1 | 11.2 px capital labels and tab names | Raised to 12 px. Tabs are 12 px from 375 px wide; narrower phones keep 10.5 px. | 12 px is easier to read and nothing wraps: the longest tab name, "Longevity", is 57 px in a 68 px tab at 390. At 320 a tab is 54 px wide, so 12 px would not fit there. |
| 2 | Morning check-in position on Home | Moved up, to straight after the action, the measures and the first-day tour. It is now above Today's wins and the Cycle card. | Its answer sets today's weights, so it should come before optional cards. It starts 921 px down for the active account (was about 1,150) and 1,019 for a new one (was about 1,350). The one action, the measures strip and the tour still come first, as agreed earlier. |
| 3 | Longevity's one filled button | Left as it is: "Your next step" holds it; the check-up card's button is an outline. With no next step, the check-up card's button is filled. | "Your next step" is chosen for the person; the check-up button is a fixed shortcut. |
| 4 | Training on a rehab day | Order and wording only. The "Do your rehab first" card with Start rehab is now first, above the week strip. The gym card follows and is headed "Gym workout · after your rehab". It is still tappable. | Before, the gym card was first and the rehab card sat behind the tab bar. Now the screen reads in the order the plan asks for. Whether the gym card should be held until rehab is done is a clinical rule for QK and the physio (see below). |
| 5 | Header name cut to "HEALTH – HUMAN PE…" | Two short lines that wrap: the first word on top, the rest smaller under it. No ellipsis. | The whole name shows on every screen. It wraps by itself, so a new name needs no code change. At 320 px it takes four short lines and the top bar is 9 px taller. |
| 6 | Week strip and cycle calendar at 320 px | Week strip fixed: each day takes taps 2 px past its edge, and under 360 px the strip runs 12 px into the page margin each side. Cycle calendar left. | The week strip is now 44 px wide to the finger at 320, and 390 looks the same. The cycle calendar sits inside a card; seven 44 px days cannot fit in it at 320 without breaking the card, so it stays at 36 px wide (44 high). |
| 7 | Usual breakfast: 3 taps and a screen of scrolling | The one-tap usual meals card now sits straight under the Nutrition summary, on the first screen. Not on Home. | Two taps, no scrolling. Home keeps its one action. The card is moved, not copied, so logging works exactly as before. |
| – | Great / OK / Rough on the workout start sheet | Each choice is now a visible pill; the chosen one is tinted. | They read as three bare words before. |
| – | Rehab "Start with the first exercise" far down | A quiet "Go to today's rehab plan" button at the top of Rehab scrolls to the plan. It lands on the top of the plan, so any safety notice there is seen first. | The start button is about 1,880 px down, under the illustration and the tiles. |
| – | "My period started today" far down Cycle | Left. | The Today card is already the first thing in the cycle record. Above it are only the private-log card and the prototype notice, which is safety text and stays. |

| Before | After |
|---|---|
| ![](design-shots/p2-active-home-full-before.png) | ![](design-shots/p2-active-home-full-after.png) |
| ![](design-shots/p2-active-training-before.png) | ![](design-shots/p2-active-training-after.png) |
| ![](design-shots/p2-active-nutrition-before.png) | ![](design-shots/p2-active-nutrition-after.png) |
| ![](design-shots/p2-active-rehab-before.png) | ![](design-shots/p2-active-rehab-after.png) |
| ![](design-shots/p2-new-start-sheet-before.png) | ![](design-shots/p2-new-start-sheet-after.png) |
| ![](design-shots/p2-active-home-320-before.png) | ![](design-shots/p2-active-home-320-after.png) |

Recommendation for QK and the physio (not done here): on a rehab day, consider whether the gym card should stay available
before rehab is logged. Design can only order and label it.

Still open after this pass: the check-in is still a short scroll below the first screen on Home; the second usual-meal chip
is partly behind the tab bar at 390; the header name is four lines at 320.
