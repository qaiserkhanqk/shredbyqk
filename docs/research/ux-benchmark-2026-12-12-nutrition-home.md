# Ease-of-use benchmark: Nutrition and Home (12 Dec 2026)

**What this is.** A side-by-side of how easy Shred is to use against one well-regarded app per department, so we can
take ideas and build our own flow. Nothing here is a copy brief: patterns are described in our own words, and no
other app's screens, artwork or wording should be reproduced.

**How it was done.**
- Benchmarks: public pages only (official sites, help centres, App Store listings, press). Nobody installed anything.
  Each fact has its link. **NF** means "not found in a public source", so it is left blank, not guessed.
- Shred: read from the code in this worktree (`index.html`, `js/food.js`, `js/app.js`, `js/ux-fold.js`,
  `js/brain-today-ui.js`, `js/scoreview.js`). Tap counts and card counts are counted from the markup and the click
  handlers. They were **not measured on a phone**, so treat them as close, not exact.
- A tap count excludes typing and excludes the camera shutter unless stated.

---

## 1. The benchmarks, and why

### Nutrition: MacroFactor (runner-up: Lose It!)

| | Why |
|---|---|
| **MacroFactor** (primary) | 4.8 from about 25,000 App Store ratings [S1]. Google Play "Best Everyday Essential" award, per its own site [S2]. The only app found that publishes a per-method count of logging actions and designs against it [S2][S3]. Its help centre documents the flow step by step [S4], so we can study it without installing. It also has a stated rule of no warning colours when someone goes over a target [S1], which fits Shred's own rules. |
| **Lose It!** (runner-up) | Independent reviews single it out as the simplest place for a beginner to start, with photo logging on the free tier [S5][S6]. Worth a look for first-week simplicity; less public detail on its flow, so it is not the main benchmark. |

Caveats. "Fastest logger" is MacroFactor's own claim and its own test [S2][S3]; no neutral timed test was found.
MyNetDiary and others make the same claim about themselves. What we take from MacroFactor is the method (count
every action, remove one at a time), not the claim.

A warning from the other direction is already in our notes: MyFitnessPal's 2026 redesign hid the meal list behind an
extra screen and reviews fell (`docs/research/nutrition-compare-2026-12-05.md`, source there; not re-checked today).

### Home: Oura (runner-up: Gentler Streak)

| | Why |
|---|---|
| **Oura** (primary) | Rebuilt its app for the stated reason that members had to dig through too many numbers. It went from five tabs to three and made the first screen show a short score row plus one chosen highlight for the day [S7][S8]. That is the same problem QK describes, with the reasoning published. Apple's own redesigned Health app is being positioned against it [S9]. |
| **Gentler Streak** (runner-up) | 2024 Apple Design Award (Social Impact), 2022 Apple Watch App of the Year, 4.7 from about 8,900 ratings [S10][S11]. Its first screen answers one question, "what should I do today?", with a short suggestion that can be a walk, a workout or rest, and rest does not break the run of days [S11]. The best public example of kind wording. |

WHOOP, Bevel and Athlytic were considered. No award or public teardown was found for them in this pass that beats
the two above, so they are left out (NF, not a judgement on those apps).

---

## 2. Nutrition

### 2a. MacroFactor's flow (public sources)

**Getting in.** A large plus button sits at the bottom of every main page and opens a short menu of actions. There
is also a small plus beside each hour of the day view, a home-screen widget, and a long-press on the app icon [S4].

**Inside the logger.** One screen with a strip of methods you can switch between at any time: Scan (barcode and
nutrition label), Search, Quick Add (type the calories and macros), Library (favourites, own foods, recipes) and
Describe (type or speak the meal) [S4]. Photo logging is listed on the App Store page [S1].

**Search before typing.** The empty search screen already shows the foods the person usually has at this hour, their
favourites and their latest foods [S4]. Results are grouped: from history, own foods, common foods, branded [S4].

**The staging area.** Foods are collected on a "plate" first. A small plus on a result adds its usual serving to the
plate without leaving the list. One button logs everything on the plate [S4]. The last serving used for a food is
remembered, and changes on the plate update totals straight away [S3].

**Time, not meal names.** Food is stamped with the current hour automatically, on a 24-hour day view. There are no
breakfast/lunch/dinner buckets to pick [S3][S12]. MacroFactor's reason, in its own words: "Logging foods by time
removes decision fatigue from categorizing foods into buckets." [S12]

**Repeat a meal or a day.** Tap foods, a whole hour or a whole day to select them, then copy. Shortcuts send the
selection to today or tomorrow, and it can be pasted across several days [S12].

**Action counts (MacroFactor's own test, method not published in detail):** search 10 actions, barcode 5, adding
several foods 6, quick add 3 [S2]. Whether typing counts as an action: NF.

| Method | Steps described publicly | Count |
|---|---|---|
| Search | plus, Search, type, plus on the result, log | 10 actions by its own count [S2] |
| Barcode | plus, Scan, scan, log | 5 actions by its own count [S2] |
| Photo | Listed as a method [S1]; steps NF | NF |
| Voice / describe | Describe, speak or type, "find foods" adds matches to the plate, log [S4] | NF |
| Repeat yesterday | Select day, copy, "to today" [S12] | NF (about 3 to 4 from the description) |

**Day view.** A week strip at the top shows each day against its calorie target with neutral markers that do not
turn to a warning colour; below it, the day by hour with a small macro summary per hour [S12].

**Targets.** On the dashboard, one group of bars per day (calories, protein, fat, carbs) with a line for the target.
The person can switch the same widget between "eaten" and "left". Bars at or over target go black or white, not red
[S13]. The App Store page says there are no warnings or red numbers, and nothing breaks if a day is missed [S1].

**"I don't know the amount."** No dedicated control was found (NF). What exists: the remembered last serving, AI
describe that reads quantities out of a sentence, and Quick Add for a known calorie number [S3][S4].

**Sign-up.** Goal (lose, maintain, gain) and a rate of change; a starting estimate from body details and lifestyle;
a choice of how much the app decides versus the person [S1][S14]. A third-party guide also lists diet preference,
a calorie floor, training and whether to shift calories between days [S14]; the official list of questions: NF.

**Seven patterns that make it easy**
1. **One door.** The same plus button, in the same place, on every main page.
2. **One logger, methods as tabs.** Search, scan, describe and quick add are one screen, not four places.
3. **Useful before you type.** The empty search already lists what you usually eat at this time.
4. **Stage, then commit once.** Everything lands on a plate; one button logs it all.
5. **It remembers.** Last serving, usual foods by hour.
6. **No bucket to choose.** The time is filled in for you.
7. **Calm numbers.** No red, no warnings, a missed day changes nothing visible.

### 2b. Shred's flow today (from the code)

**Getting in.** The app opens on Home. Nutrition is the second tab. Home also has a "Snap meal" button, but it sits
in the quick-tools row at the very bottom of Home, below the "More for today" fold (`index.html` Home section).
Home's Nutrition line ("N kcal left · log a meal") is folded away on a normal day: only two cards are kept, and
scores and "how do you feel" take both places (`HOME_PRIORITY` and `HOME_KEEP = 2` in `js/ux-fold.js`).

**Nutrition screen, top to bottom (today, targets set):**
1. Heading "What did you eat?" and the Urdu/English button.
2. A strip of days.
3. Summary card: eaten today, a likely range, calories left, a calories bar, a line on why today's number is what it
   is, a protein bar, one-tap protein ideas (when protein is short), water with three buttons, and a fold for carbs,
   fat, fibre and steps.
4. A second "left" strip: calories left and protein, carbs, fat left.
5. A large "Snap your meal" button.
6. A "One tap" card with usual meals, same as yesterday and saved meals (only when there is something to offer).
7. Two buttons: "Say what you ate" and "Scan barcode".
8. A "Voice: English only" tick box with a line of explanation. Two more tick boxes (cloud voice, Food AI) appear
   here when they apply.
9. The search box ("Search, or type the whole meal").
10. "Today's food": each meal with its calories and "+ Add", the plan's meals not yet eaten, and a "days logged" chip.
11. Day tags card.
12. Plan card, with the supplement guide inside it.
13. A fold: weight, weekly report and targets.
14. "What the app has learned" card.

That is about 13 blocks. The search box is the ninth thing down. There are four separate ways in (photo, voice,
barcode, search) in three different places, with settings between them.

**Taps from opening the app to a logged meal**

| Method | Path | Taps |
|---|---|---|
| Search one food | Nutrition tab, tap search, type, tap result, "Add to lunch" | 4 + typing |
| Type the whole meal | Nutrition tab, tap search, type the sentence, "Log it" | 3 + typing |
| Barcode | Nutrition tab, "Scan barcode" (camera opens itself), scan, "Add to…" | 3 |
| Photo | Nutrition tab, "Snap your meal", shutter, "Log it" | 3 + shutter (the phone's own "Use photo" step may add 1; not measured) |
| Voice | Nutrition tab, "Say what you ate", speak, tap the mic to stop, "Log it" | 4 |
| Same as yesterday | Nutrition tab, "Same as yesterday, all day" (shown while today is empty) | 2 |
| A usual or saved meal | Nutrition tab, tap its chip | 2 |

These are good numbers. On repeat meals Shred is already at two taps. The difficulty is not the count; it is
finding the right control among everything else on the screen.

**"I don't know the amount."** Shred does more here than the benchmark. Every food shows a likely range. The amount
sheet has a minus/plus stepper, and for many dishes a size choice, "who cooked it?", "meat or gravy?" and "oil you
can see". Photo meals ask "is all of this yours?" and mark guesses as guesses (`renderSheet`, `renderSnap` in
`js/food.js`). The weakness is that the sheet can show up to six questions at once.

**Targets.** Shown as "eaten" plus "left", twice (summary card and the strip under it). Going over shows a calm line
that the week matters more than one day. That is already in the right spirit.

**Sign-up.** Eleven steps and about 650 words by the last sweep, with a long food step (`docs/ux-sweep-2026-12.md`
row 19). Food choices that need an answer are asked there on purpose (`docs/NUTRITION.md`).

### 2c. Side by side

| | MacroFactor | Shred today |
|---|---|---|
| **First screen** | The day by hour, a week strip on top, one plus button [S12][S4] | About 13 blocks: numbers first, then four ways to log spread across three places, then the food list |
| **Taps for the main action** | Search 10 actions, barcode 5, by its own count [S2] (method differs from ours, so do not compare the raw numbers) | Search 4 + typing, barcode 3, photo 3 + shutter, repeat 2 |
| **How the next step is made obvious** | One plus button in the same place on every page; inside, one "log" button for the plate [S4] | The biggest button is the photo one. The search box, the most general way in, is ninth down and under three tick boxes |
| **Feedback** | Plate totals update as you edit; no separate save [S3] | A check card with "Log it · N kcal" for photo, voice and typed meals; a toast for single foods; totals update. Two different endings |
| **Hidden vs shown** | Shown: the day and the plus. Behind a tap: methods, targets, analysis, nutrients [S13] | Shown: summary, water, both "left" strips, settings tick boxes, plan, tags, memory. Behind a fold: carbs/fat/fibre, weight, weekly report, targets |
| **Wording and tone** | Neutral. No red, no warnings, a missed day breaks nothing [S1] | Warm and plain ("What did you eat?", "That's fine: the weekly numbers count"). Some lines are long, and setting labels sit in the logging path |
| **Unsure of the amount** | Remembered serving, describe, quick add; no dedicated control found (NF) | Likely range, sizes, cooking questions, share question. Stronger, but heavy on one sheet |
| **Local food** | General database | Desi dishes, Roman Urdu sentences, local restaurants. Clear advantage; keep it |

### 2d. What to take as inspiration (ranked)

| # | What changes on screen | Why it is easier | Size | Risk |
|---|---|---|---|---|
| 1 | **One "add food" bar at the top of Nutrition.** A single search box with three small icons inside it (camera, mic, barcode), placed directly under the heading, above the numbers. The separate photo button, the two-button row and the search box lower down are replaced by it. | One place to look, whatever the method. The most general way in stops being ninth on the page. | Medium | Photo is Shred's strongest method. Keep the camera icon the most prominent of the three, and check the Urdu layout. |
| 2 | **Show the usual foods the moment the bar is tapped.** Before any typing: this meal's usual foods, "same as yesterday" and saved meals, each with a plus that logs in one tap. This replaces the separate "One tap" card. | The two-tap repeat already exists; this puts it where the person is already looking. | Small to medium (the logic exists: `usualMeals`, `copyOf`) | An empty list in week one. Show a short starter list of common dishes for the time of day until there is history. |
| 3 | **Move settings out of the logging path.** "Voice: English only", cloud voice and Food AI leave the middle of the screen. Each is asked once, the first time the mic or camera is used, and then lives in one "Logging settings" row at the bottom. | Three paragraphs of settings no longer sit between the person and the search box. | Small | The cloud voice and Food AI choices carry consent wording. That wording must still be shown, in full, before first use. |
| 4 | **One summary, not two.** A single slim strip: calories left and protein left. Tap it to open carbs, fat, fibre and water. The second "left" strip goes. | Two numbers at a glance instead of a card and a strip saying nearly the same thing. | Medium | Water becomes one tap further away. Keep "+250 ml" as the first thing in the opened view, or as a small chip on the strip. |
| 5 | **Log from Home in one tap.** Home's Nutrition line is never folded, and gains a small "Log" button that opens the add bar directly. | Today the only Home shortcut is at the bottom of the page, and the Nutrition line is usually inside "More for today". | Small | Home's rule is two extra cards. Treat this line like the workout line: fixed, not counted. |
| 6 | **Same ending for every method.** Search, barcode, photo, voice and typed meals all finish on the same check card with the same "Log it · N kcal" button. A plus on a search result adds the usual amount to that card without opening the sheet. | One thing to learn. Several foods can be added before logging once. | Medium to large | Five flows change. Needs the food tests re-run and a pass on the phone. |
| 7 | **"Not sure?" as the first choice on the amount sheet.** Three plain options first (smaller, my usual, larger). The stepper and the cooking questions open under "be more exact". The likely range stays visible throughout. | The sheet stops asking up to six questions for one roti. The unsure person has an obvious answer. | Small to medium | Size steps exist for only some dishes today. The step size per dish type needs QK's nutrition sign-off before it ships. |
| 8 | **Calm numbers everywhere, and a kinder logging chip.** Use the same neutral colour and wording on Home when above target as Nutrition already does. Change the flame chip to a plain count of days logged this week, with no "broken" state. | No part of the app treats one day as a failure. It counts showing up, not being under a number. | Small | Low. Keep it about logging, never about calories. |

Not recommended: dropping meal names for an hour-by-hour day. Shred's plan is built on named meals (and Sehri and
Iftar in Ramadan), and the time-of-day default already removes most of the choosing.

---

## 3. Home

### 3a. Oura's first screen (public sources)

**Three tabs:** Today, Vitals, My Health. Before the rebuild there were five [S7].

**Today, top to bottom [S7]:**
1. A short row of score shortcuts (sleep, readiness, activity), plus shortcuts to heart rate, daytime stress and
   cycle insights where the person has opted in.
2. **One** highlight for the day. It is picked by the time of day and by what has changed in the person's data, and
   later versions change it through the day according to the person's goals [S7][S8].
3. A timeline of the day so far, where tags and activities can be added.
4. Links to patterns the app has found between tagged habits and the person's data.

**Where everything else went.** All the detailed numbers, with the person's normal range for each, moved to Vitals.
Slow-moving measures and weekly, quarterly and yearly reports moved to My Health [S7][S8].

**The one main action.** There is no single big button; the screen is read-first. The one thing to act on is the
day's highlight [S7][S8]. A dedicated add button: NF.

**How it tells you what to do today.** Through that single highlight, changing with the time of day [S7].

**How it avoids overload.** By the stated aim of the rebuild: people should not have to sift through many data
points to find what matters [S7]. Raw numbers stay available one tab away [S8]. Parts of the app also change colour
with the person's state as a quick cue [S8]. Exact card count on Today: NF (four zones by the description).

**Runner-up, Gentler Streak.** The first screen shows a path of recent activity and a short suggestion for today,
which can be a walk, a workout or rest; rest counts towards the run of days [S11]. A separate page lists more
suggestions [S10]. Apple's write-up describes the design aim as guiding without pushing, explaining instead of
leading with numbers, and treating a short walk as a good day [S10].

**Seven patterns that make these easy**
1. **One thing for today.** A single highlight, not a list of advice.
2. **It changes with the time of day.** Morning, midday and evening ask for different things.
3. **Scores are a small row, not the page.** Three numbers as shortcuts; detail lives elsewhere.
4. **Three places, clearly named:** now, the numbers, the long view.
5. **Your normal, not a universal target.** Each number is shown against the person's own range.
6. **Rest is a plan.** A rest day is a suggestion in its own right and does not break anything.
7. **Words before numbers.** A short plain sentence leads; the figure supports it.

### 3b. Shred's Home today (from the code)

**Top to bottom on a normal training day, once the person has some history:**
1. Top bar with the "Me" button. A floating chat button for Muhammad.
2. Greeting: date, "Morning, name.", and the prayer line when that is on.
3. The daily name of Allah card (first card, never folded; QK, 2026-12-11).
4. Scores card: fitness age, a health score ring, and up to five score tiles (Nutrition, Recovery, Activity, Workout,
   Brain). Seven tappable numbers.
5. "How do you feel today?": Great / OK / Rough, "Add more detail", and a one-minute HRV button in the morning.
6. One line about today's training, then the filled button "Start today's workout".
7. The first daily-brain card (a plan change with reasons and Undo, a heads-up, or a tip).
8. "More for today" with a number on it. Inside: the Nutrition line, weigh-in, habits, cycle, blood test due,
   recovery, memory, backup and other cards.
9. Quick tools: Snap meal, Peace, Brain optimisation.
10. Tab bar: Training, Nutrition, Home, Longevity, Mind (and Cycle when on).

In the first three days the tour card from Muhammad also shows, and the scores card is hidden until there is
something to score.

**Counts.** About 6 cards before the fold and roughly 20 to 25 tappable controls on the screen including the tab
bar. After the 11 December pass the page is about 1,600 px tall at 390 px wide, so about two screens
(`docs/ux-clean-2026-12-11.md`).

**The one main action.** "Start today's workout" is the only filled button. On a rest day it becomes "Calm now".
This is right, and recent.

**How it tells you what to do today.** In four places: the training line, the brain card, the feel card's result,
and the tour card early on. The brain already makes one decision a day from every signal (`js/brain-today.js`), but
on screen it is the seventh block, under seven score numbers.

**How it avoids overload.** The fold keeps two cards and hides the rest behind a count. The fold's label gives a
number, not what is inside.

### 3c. Side by side

| | Oura (with Gentler Streak where noted) | Shred today |
|---|---|---|
| **First screen** | Score row, one highlight, the day's timeline, patterns [S7] | Greeting, faith card, a full scores card (7 numbers), feel check, training line and button, brain card, fold, quick tools |
| **Taps for the main action** | 0: the highlight is read, not pressed [S7]. Gentler Streak: today's suggestion is on the first screen [S11] | 1 to start the workout (below the scores and the feel card, so usually after a scroll; not measured). Logging a meal: 2 or more |
| **How the next step is made obvious** | One highlight, chosen for the time of day [S7] | One filled button (good), but the advice is split across four cards and the brain's decision sits low |
| **Feedback** | Highlight changes through the day as data changes [S7] | Feel answer gives a result and reasons; plan changes show each reason with Undo. Strong, but lower on the page |
| **Hidden vs shown** | Shown: three scores and one insight. One tab away: every detailed number and long-term reports [S7][S8] | Shown: seven scores first. Folded: the Nutrition line and everything after the first two cards |
| **Wording and tone** | Short, upbeat. Gentler Streak: kind, rest counts [S10][S11] | Personal and warm (greeting by name, Muhammad). Score labels and "/ 100" lead with numbers |
| **Personal fit** | The person's own range for each number [S7] | Faith card, prayer line, Ramadan, cycle, rehab and coach-assigned cards. Far more personal; this is Shred's edge and should stay |

### 3d. What to take as inspiration (ranked)

| # | What changes on screen | Why it is easier | Size | Risk |
|---|---|---|---|---|
| 1 | **One "Today" card directly under the greeting and the faith card.** One sentence and one button, chosen by the daily brain: start the workout, log a meal, weigh in, wind down, or rest. The training line, Start button and first brain card fold into this one card. | The answer to "what do I do now?" is the first thing read, in one place instead of four. | Medium (the decision logic exists; this is where it is shown) | A support or safety card must always outrank it and never be hidden. The faith card stays first, as QK decided. |
| 2 | **Scores become one small row.** Three chips at most (overall, recovery, nutrition). A tap opens the full scores card as it is now. Fitness age moves to Longevity or Progress. | Three numbers to glance at instead of seven to read before anything else. | Medium | QK chose on 2026-12-04 that scores lead Home. This keeps them at the top but smaller; it needs his yes. |
| 3 | **Three fixed lines that never fold: Training, Nutrition, How you feel.** Each is one line with its state and one small action (Start, Log, Answer). The Nutrition line comes out of "More for today". | The same three things are in the same place every day. Food is no longer hidden on the days it matters. | Small | Slightly taller page. Offset by change 2. |
| 4 | **The Today card follows the clock.** Morning: how you feel (and HRV if used). Midday: food. Training time: the workout. Evening: wind-down or the mood check. | The app asks for one thing at the moment it makes sense, instead of everything all day. | Medium | Things that move can confuse. Only the Today card changes; the three fixed lines stay put. |
| 5 | **The feel check shrinks once answered.** After a tap it becomes one line ("You said OK today · change"), with reasons behind a tap. | A question already answered stops taking a card's worth of space. | Small | Check on the phone what the card does today after an answer; part of this may already be in place. |
| 6 | **"More for today" says what is inside.** The label lists up to three titles ("Weigh-in, habits, blood test due") instead of a bare number. | People open a fold when they know what is in it. A number alone reads as a to-do pile. | Small | Long labels on a 320 px screen. Cap at three short names, then "+2". |
| 7 | **One "add" button instead of three quick tools at the bottom.** A single plus near the top (for example beside "Me") opens a short list: log a meal, water, weigh-in, mood, calm. | Quick actions are reachable without scrolling to the end of the page. | Medium | Two floating controls with the chat button would be clutter. Put the plus in the top bar, not floating. |
| 8 | **Rest days and quiet days read as a plan.** The Today card on a rest day says what rest is for and offers a short walk or "Calm now"; there is no empty state and no count that drops. Lead each score with a plain word, number second. | A day with nothing to start still has a clear, kind answer. | Small | Low. Wording needs QK's voice rules (Muhammad's tone; "aap" in Urdu). |

Not recommended: cutting Home to scores plus one insight only. Shred's Home is where a person starts a workout;
keeping one filled button there is worth more than matching a read-only screen.

---

## 4. Numbers in one place

| | Benchmark | Shred today |
|---|---|---|
| Nutrition: taps to log by search | 10 actions (MacroFactor's own count, method differs) [S2] | 4 + typing |
| Nutrition: barcode | 5 actions (own count) [S2] | 3 |
| Nutrition: repeat yesterday | NF (about 3 to 4 from the description) [S12] | 2 |
| Nutrition: blocks on the first screen | Day view, week strip, one plus [S12][S4] | About 13 blocks; search is ninth |
| Home: zones or cards on the first screen | 4 zones (Oura) [S7]; exact card count NF | About 6 cards before the fold, 20 to 25 controls |
| Home: main action | One highlight to read (Oura) [S7] | One filled button, below 7 score numbers |

**Reading this.** Shred's tap counts are already low. The gap is in what surrounds the main action: more blocks,
more numbers above it, and several places saying what to do. Most of the changes above are moves and merges of
things that already exist, not new features.

## 5. What was not checked

- Nothing was measured on a phone, for Shred or the benchmarks. Before building, time the five logging methods on
  QK's iPhone and note where the thumb has to scroll.
- MacroFactor's photo steps, Oura's exact card count and any add button, and both apps' full sign-up question lists
  were not found in public sources (NF above).
- App Store ratings are as shown on 12 Dec 2026 (US store) and will move.
- Amount steps in change 2d-7 and any change to how targets are shown need QK's nutrition sign-off.

## Sources

- [S1] MacroFactor, App Store listing: https://apps.apple.com/us/app/macrofactor-macro-tracker/id1553503471
- [S2] MacroFactor, comparison page with its action counts and award: https://macrofactor.com/macrofactor-vs-cal-ai/
- [S3] MacroFactor, food logger announcement: https://macrofactor.com/new-food-logger/
- [S4] MacroFactor help centre, how to log food: https://help.macrofactorapp.com/en/articles/215-how-to-log-food-in-macrofactor
- [S5] Lose It! review (search summary only, page not opened in full): https://calorie-trackers.com/reviews/lose-it/
- [S6] Fortune, calorie counter round-up (search summary only): https://fortune.com/article/best-calorie-counter-apps/
- [S7] Oura, the new app experience: https://ouraring.com/blog/new-oura-app-experience/
- [S8] 9to5Google on the 2025 Oura redesign: https://9to5google.com/2025/10/20/oura-app-redesign/
- [S9] TechRepublic on Apple's Health redesign (search summary only): https://www.techrepublic.com/article/news-apple-health-redesign-wearable-data-daily-advice/
- [S10] Apple Developer, Behind the Design: Gentler Streak: https://developer.apple.com/news/?id=3m0ht22s
- [S11] Gentler Streak, App Store listing: https://apps.apple.com/us/app/gentler-streak-fitness-tracker/id1576857102
- [S12] MacroFactor, timeline food log: https://macrofactor.com/timeline-based-food-logger/
- [S13] MacroFactor help centre, the dashboard: https://help.macrofactorapp.com/en/articles/22-get-to-know-your-dashboard
- [S14] MacroFactor onboarding: Stronger By Science welcome page and a third-party beginner guide (search summary only): https://www.strongerbyscience.com/welcome-to-macrofactor/ and https://feastgood.com/?p=41479
