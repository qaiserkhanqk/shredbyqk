# Shred feature by feature: how the best app for each feature runs its flow, from first open to week 4 (2026-12-06)

**Internal doc. Research only: no app code changed.** Any public wording taken from here goes through compliance-checker first.

**What this covers.** Seven Shred features. For each one, the 2–4 best apps for that feature, compared step by step with Shred from the first time you open the feature to week 4 of using it. Each feature has:
- a **step table**: Step | Best app does | Shred does (`file:line`) | Gap | Fix (effort S / M / L)
- a **flow diagram per app** (Mermaid), so the flows can be read side by side
- the **top 3–5 fixes** for that feature

It ends with **one ranked list across all seven features**.

**The same 8 steps are used everywhere**, so the tables line up:
1. Entry: how you find and open the feature
2. Setup: questions, baseline, plan
3. First session: the core action
4. End-of-session feedback
5. Next-day return: what is waiting, and any reminder
6. Week 1: first adaptation, insight or check-in
7. Weeks 2–3: progression and personalisation
8. Week 4: report, re-test, plan refresh, what's next

**Shred version.** `origin/main` at `74f1b8e` (`sw.js:4` cache `shred-qk-v198`). All line numbers refer to that commit.

**Builds on, without repeating:**
- [`docs/app-flow-comparison-a-to-z-2026-12-06.md`](../app-flow-comparison-a-to-z-2026-12-06.md) (PR #102, not merged): the whole-app journey and its top 10. Items from that top 10 are referred to as **"A-to-Z #n"** and are not re-argued here. Another session is currently building A-to-Z #1 (Home Start button), #2 (training reminders), #4 (Monday report), #6 (done-screen rating) and the delete-all-data part of #8.
- [`docs/research/nutrition-compare-2026-12-05.md`](nutrition-compare-2026-12-05.md): Nutrition tab, field by field.
- [`docs/rehab-and-performance-comparison-2026-12-06.md`](../rehab-and-performance-comparison-2026-12-06.md): what "medical grade" means for rehab, and the athlete lab against lab equipment.
- [`docs/research/competitors-2026-12-03.md`](competitors-2026-12-03.md): WHOOP, Clue, Fitbod, Hinge, Sword, Headspace, Wysa, Calm and others, plus retention numbers.
- [`docs/research/mind-brain-2026-11-29.md`](mind-brain-2026-11-29.md): tones evidence, crisis numbers and brain-game claims.

**About the sources.**
- Every competitor fact has a link that was read on 2026-12-06.
- Many help centres block automated reading today (Fitbod, Hevy Trainer article, Cronometer support, MyFitnessPal support, Calm, Headspace, Lumosity, Elevate, Clue support, Natural Cycles help). A fact taken from a search-result summary of one of those pages is marked *(snippet)*. Check those by hand before repeating them anywhere public.
- "Not confirmed" means no public source was found today. It does not mean the app lacks the step.

**Wording rules for this doc.** It never says Shred is accurate, validated or approved, and never says anything treats, cures or prevents. Links in data are "patterns", never "causes". When something changes on its own, it says "the app", not "QK". This is the B2C app only.

**One thing true for every feature.** In this build the coach server and push are off: `CLOUD.url` and `anonKey` are empty and `PUSH.vapidPublicKey` is empty (`js/cloud-config.js:6-15`), so nothing reaches a closed app by push. Only iOS local notifications can. Those are wired for the rest timer (`js/app.js:5490-5498`), meals (`js/food.js:1808-1843`) and rehab (`js/app.js:3920-3933`), and **nowhere else**. That one fact explains most of the "step 5" gaps below.

---

## The whole picture on one page

| Feature | Best flow to copy | Where Shred's flow is strong | Where Shred's flow breaks |
|---|---|---|---|
| 1. Workout | Hevy (reward loop + monthly report) | Weights pre-filled and auto-progressed, readiness check, deload in week 4, monthly block refresh | Reminders only while the app is open; the 28-day block repeats forever with no "programme done" or re-test |
| 2. Nutrition | MacroFactor (weekly check-in) | Weekly trend check-in, learned meal reminders that reach a closed iPhone | Photo server off; check-in notice never reaches a closed app; no reminders at all in week 1 |
| 3. Rehab | Hinge Health / Sword (care team + daily plan) | Safety screen, criteria-based phases, traffic-light pain rule, discharge check | Reminders off by default; no re-measure prompt; physio sharing goes nowhere with the cloud off |
| 4. Performance lab | WHOOP / VALD (scheduled re-test and report) | Camera tests, #1 limiter feeds straight into the programme | "Retest in 4–6 weeks" is static text; hidden for non-athletes; plain-text report only |
| 5. Cycle | Clue (phase explained + cycle analysis) | Careful estimate wording, "why this estimate", doctor checks on FIGO/ACOG figures | Cards promise phase-based training and food that the code never does; prototype flag on for real users; no reminders when closed; no cycle recap |
| 6. Mind | Calm (reminder after first session) / Wysa (safety path) | Before/after tension rating, "works best for you", support sheet on high distress | Crisis numbers differ by screen; "Let QK know" sends nothing; no reminders; no trend past 7 sessions |
| 7. Brain | Lumosity (baseline + index + honest limits) | Adaptive staircase, plan of 10 + boosters, honest lesson wording mostly | A lesson calls glasses "brain protection"; no progress view past 7 days; no reminders for its own schedule |

---

## 1. Workout / training

**Apps compared:** Hevy (best logger and reward loop), Fitbod (best "no planning" flow), Strong (fastest logbook), Everfit client app (best coach loop).

### Step table

| Step | Best app does | Shred does | Gap | Fix |
|---|---|---|---|---|
| 1 Entry | **Everfit:** Today screen leads with the day's workout and a Start Workout button ([Everfit](https://help.everfit.io/en/articles/3581190-client-app-today)). **Fitbod:** today's workout already built on the Workout tab ([GGR](https://www.garagegymreviews.com/fitbod-review)). | Training tab (`index.html:921`); Home "Today" card links to Training (`index.html:62`, `js/app.js:4483-4492`); next-step button opens the overview (`js/app.js:4464`). | One extra tap from Home. | A-to-Z #1, being built. |
| 2 Setup | **Hevy Trainer:** experience, goal, equipment, frequency, session length, focus muscle, then a full programme with starting weights ([Hevy](https://www.hevyapp.com/features/workout-plan-generator/)). | Programme assigned from onboarding answers (`toPlan`, `js/app.js:4836-4851`); collections browsable with the recommended one tagged (`js/app.js:3210-3228`); month lock asks why if changed in weeks 1–4 (`js/app.js:3277-3297`). | At parity or ahead. | None. |
| 3 First session | **Hevy:** previous sets pre-filled, tick starts the rest timer, PR alert ([Hevy](https://www.hevyapp.com/features/track-workouts/)). **Strong:** tick → 2:00 timer, per-exercise warm-up and working rest ([Strong](https://help.strongapp.io/article/231-rest-timer)). | Overview sheet with optional 3-question readiness check that adjusts today's weights (`js/app.js:2136-2176`); quick mode with pre-filled weights (`js/app.js:5260`, `2192`); tick saves the set and starts plan-based rest (`js/app.js:5565-5575`); PR toast and voice (`5576-5577`); rest alert as iOS local notification (`5490-5498`); weights from `prog.nextFor` (`js/progression.js:103`). | At parity. No lock-screen timer (A-to-Z #10). | None new. |
| 4 End of session | **Hevy:** workout number, weekly streak, PRs, 7-day consistency, shareable graphics ([Hevy](https://www.hevyapp.com/features/track-workouts/)). **Everfit:** rate difficulty and comment for the coach ([Everfit](https://help.everfit.io/en/articles/5829094-client-app-track-a-workout)). | Done screen: total kg, a real-object comparison, PBs, badges, streak, next-time teaser (`js/done-ui.js:61-73`); rating feeds next load via `todayAdjust` (`js/app.js:589-591`, `5227-5233`). | Rating sits behind a second step. | A-to-Z #6, being built. |
| 5 Next day | **Everfit:** push each morning with the day's tasks or a rest-day message ([Everfit](https://help.everfit.io/en/articles/3581190-client-app-today)). **Fitbod:** recovery body map picks fresher muscles ([gainframe](https://gainframe.app/blog/fitbod-app-review/)). | Home card shows next day (`js/app.js:4489-4490`). Reminders: an `.ics` calendar (`js/reminders.js:19-40`) or web `Notification` that fires **only while the app is open** (`js/app.js:2256-2278`). | No closed-app training reminder. | A-to-Z #2, being built. |
| 6 Week 1 | **Hevy:** weekly streak shown on the first session of each week; last-7-days muscle graph ([Hevy](https://www.hevyapp.com/features/gym-consistency/), [Hevy](https://www.hevyapp.com/features/gym-progress/)). **Fitbod:** says early workouts are generic until it has a few weeks of logs ([Sensai](https://www.sensai.fit/blog/fitbod-review-2026)). | `autoDays()` moves days per week to match reality with an undo (`js/app.js:2293-2317`); "We missed you" card after a missed week (`js/memory.js:54-59`); Monday report saved on open (`js/app.js:216`, `js/report.js:86-94`). | Nobody tells the user the first 1–2 weeks are the app learning their weights, so early misses feel like the app being wrong. | **S:** one line on the first 3 done screens: "The app is still learning your weights. They settle by week 2." |
| 7 Weeks 2–3 | **Hevy Trainer:** weight goes up only when every set hits the top of the range; nudges when stalled ([Hevy](https://www.hevyapp.com/features/workout-plan-generator/)). | Set-by-set progression, weekly wave, double progression, autoregulation (`js/progression.js:1-17`); % wave for strength (`js/app.js:1934-1935`); exercise skipped twice is swapped for good (`js/app.js:5046-5052`). | At parity or ahead. | None. |
| 8 Week 4 | **Hevy:** Monthly Report on the 1st: workouts, time, volume, PRs, muscle split vs last month, free ([Hevy](https://www.hevyapp.com/features/monthly-report/)); Trainer 6-week blocks with optional deload ([Hevy](https://www.hevyapp.com/features/workout-plan-generator/)). | Week 4 deload (`js/app.js:1930-1932`); `rollMonth()` builds the next block after 28 days (`js/app.js:2319-2328`, rules `js/refresh.js:1-9`); "Month N is ready" news card (`js/app.js:2329-2338`). | No month-vs-month numbers. The block repeats with no end even though programmes list a length in weeks (`js/app.js:3245`). No strength re-test. | **M:** "Block done" screen at the end of week 4: start vs now for each main lift (estimated from logged sets), sessions done vs planned, then "Next block" or "Choose a new programme". **S:** a month-vs-month summary card from the weekly snapshots already saved. |

### Flow diagrams

**Hevy**
```mermaid
flowchart LR
  H1["Start routine or empty workout"] --> H2["Trainer quiz: goal, gear, days (Pro)"] --> H3["Previous sets pre-filled, tick = rest timer"] --> H4["Summary: workout no., streak, PRs, share"] --> H5["Calendar of rest days"] --> H6["Weekly streak on first session"] --> H7["Weight up when all sets hit top of range"] --> H8["Monthly Report on the 1st"]
```

**Fitbod**
```mermaid
flowchart LR
  F1["Workout tab: today's workout ready"] --> F2["Quiz: goal, level, gear, split"] --> F3["Suggested sets, one tap to log"] --> F4["Summary: not confirmed"] --> F5["Muscle recovery map"] --> F6["Generic at first, learns from logs"] --> F7["Rep schemes change, stalls retried"] --> F8["No deload or report confirmed"]
```

**Strong**
```mermaid
flowchart LR
  S1["Empty workout or template"] --> S2["No quiz, build templates"] --> S3["Add set, tick, 2:00 timer"] --> S4["Finish, save as template"] --> S5["Reminders: not confirmed"] --> S6["History and records per exercise"] --> S7["Charts and 1RM (Pro)"] --> S8["CSV export, no report confirmed"]
```

**Everfit (client)**
```mermaid
flowchart LR
  E1["Coach invites, Today shows Start"] --> E2["Coach builds plan, connect Health"] --> E3["Videos, coach rest timer, message coach"] --> E4["Rate difficulty and comment"] --> E5["Morning push with tasks"] --> E6["Coach tasks: photos, measurements, habits"] --> E7["Scheduled photo check-ins"] --> E8["Coach-led review: not confirmed"]
```

**Shred**
```mermaid
flowchart LR
  Q1["Training tab or Home Today card"] --> Q2["Plan assigned from onboarding"] --> Q3["Overview, readiness check, pre-filled sets, rest alert"] --> Q4["Done screen: kg, PBs, streak, rating"] --> Q5["Reminder only while app open"] --> Q6["Days auto-adjust, Monday report"] --> Q7["Auto progression, waves, swaps"] --> Q8["Deload, next block, repeats with no end"]
```

### Top fixes for Workout
1. **"Block done" screen and re-test at week 4 (M).** Start vs now per main lift, sessions done, then choose to continue or pick a new programme. It gives week 4 a finish line, which neither Fitbod nor Strong has.
2. **Month-vs-month card (S),** Hevy-style, built from the weekly snapshots `js/report.js` already saves.
3. **"Still learning your weights" line on the first 3 done screens (S).** Sets expectations the way Fitbod and MacroFactor do.
4. A-to-Z #1, #2 and #6 cover entry, reminders and rating, and are being built now. Nothing more needed here.

---

## 2. Nutrition

**Apps compared:** MacroFactor (best weekly adaptation), Cronometer (best daily and weekly nutrient report), MyFitnessPal (best habit nudges).

### Step table

| Step | Best app does | Shred does | Gap | Fix |
|---|---|---|---|---|
| 1 Entry | **MacroFactor:** sign in, connect Apple Health ([Feastgood](https://feastgood.com/?p=41479)). | Nutrition tab (`index.html:922`), Home card (`index.html:64`). | None. | None. |
| 2 Setup | **MacroFactor:** about 10 minutes of questions, goal, rate, diet style, calorie floor, protein, then Coached / Collaborative / Manual ([Feastgood](https://feastgood.com/?p=41479)); says the first estimate can be 400–500 kcal off ([MacroFactor](https://help.macrofactorapp.com/en/articles/26-how-should-i-interpret-changes-to-my-energy-expenditure)). | Targets set at onboarding (`js/app.js:4853-4858`, `js/nutrition.js:798`); "Your targets" recompute (`js/food.js:300-321`); optional diet plan questionnaire (`js/food.js:1535-1545`). | Shred doesn't tell users the first target is a starting guess. | **S:** one line under the targets: "A starting guess. Your weekly check-in adjusts it from your own weight trend." |
| 3 First log | **MacroFactor:** search, barcode, label scan, AI describe, photo ([Feastgood](https://feastgood.com/?p=41479)). **MFP:** 20.5M foods; barcode and Meal Scan are Premium ([App Store](https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718)). | Places and dishes first (`js/food.js:874-875`); barcode via Open Food Facts, free (`js/food.js:1484-1521`, `js/barcode.js:31-35`); photo calls a server that is off (`js/foodphoto.js:16-18`, message `js/food.js:1268-1269`); FatSecret fallback off (`js/foodphoto.js:20`). | Photo and live search are dead ends. | A-to-Z #9 (hide until the server is on). |
| 4 End of session | **Cronometer:** Daily Report of macros and micronutrients from the diary ([Cronometer](https://cronometer.com/blog/how-to-nutrition-report)). **MacroFactor:** no punishment for going over ([App Store](https://apps.apple.com/us/app/macrofactor-macro-tracker/id1553503471)). | Snap card with undo (`js/food.js:1270-1307`); "left" bar for kcal and P/C/F (`js/food.js:723-728`). | No end-of-day close: the day just ends. | **S:** an evening "Your day" card (kcal and protein vs target, top protein source) on the first open after 20:00. |
| 5 Next day | **MFP:** daily logging streak; you choose meal reminder times *(snippet)* ([MFP](https://support.myfitnesspal.com/hc/en-us/articles/39985611667341), [MFP blog](https://blog.myfitnesspal.com/?p=27075)). | Learned meal reminders, 45 minutes after the usual time, as iOS local notifications that work with the app closed (`js/food.js:1808-1843`, rules `js/mealremind.js:1-15`), but only after a meal is logged on 5 of 14 days (`js/mealremind.js:3-8`). | **Week 1 gets no reminders at all,** which is when the habit forms. | **S:** starter reminders at default times (or times picked at onboarding) until learned times take over. |
| 6 Week 1 | **MacroFactor:** after a week, a check-in on a day you choose suggests new targets you can accept or decline ([MacroFactor](https://help.macrofactorapp.com/en/articles/247-introduction-to-check-ins-and-coaching-modules)). **MFP:** "Analyze my Week" every Tuesday; Weekly Habits ([App Store](https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718), [PR Newswire](https://www.prnewswire.com/news-releases/myfitnesspal-launches-weekly-habits-progress-made-simple-one-week-at-a-time-302368336.html)). | Weekly check-in from the 2–3-week trend, waits 13 days after a change (`js/adapt.js:1-19`, card `js/food.js:1716-1726`); weekly food report with "Send my week to QK" (`js/food.js:1392-1418`). The check-in notice uses web `Notification`, gated on the *training* reminder setting, while the app is open only (`js/food.js:1879-1890`, gate set at `js/app.js:2258`). | The check-in is the best part of the flow, and a closed iPhone never hears about it. | **S:** schedule the check-in as an iOS local notification on the chosen day, with its own on/off, not tied to training reminders. |
| 7 Weeks 2–3 | **MacroFactor:** expenditure worked out from intake and trend, close within 2–3 weeks; gradual changes, missed days not "paid back" ([MacroFactor](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal)). | Trend-led suggestions: steps first on a plateau, more food if losing fast (`js/adapt.js:6-11`); diet breaks (`js/food.js:1646-1661`); food memory (`js/food.js:367-377`). | At parity. | None. |
| 8 Week 4 | **MacroFactor:** estimate smooths out by weeks 3–4; trend chart with noise removed ([MacroFactor](https://help.macrofactorapp.com/en/articles/26-how-should-i-interpret-changes-to-my-energy-expenditure)). **Cronometer Gold:** any-range reports, PDF for a professional ([Cronometer](https://cronometer.com/gold/)). | No distinct week-4 event; the check-in repeats (`js/adapt.js:18-19`); chart has "since you started" (`js/food.js:1727-1733`). | No "4 weeks in" moment that shows what the trend now says. | **M:** a week-4 card: average intake, trend change, and "your targets now fit your own data", plus a share/print option for a dietitian. |

### Flow diagrams

**MacroFactor**
```mermaid
flowchart LR
  M1["Sign in, connect Health"] --> M2["10-min setup, pick coaching style"] --> M3["Search, barcode, AI describe, photo"] --> M4["Day closes, no punishment"] --> M5["Weigh in, ideally 3x a week"] --> M6["Weekly check-in: accept or decline"] --> M7["Expenditure from intake and trend"] --> M8["Estimate settles by week 3-4"]
```

**Cronometer**
```mermaid
flowchart LR
  C1["Diary"] --> C2["Height, weight, age, sex, DRI targets"] --> C3["Search, barcode free, photo (Gold)"] --> C4["Daily Report incl. micros"] --> C5["Repeat items"] --> C6["7-day Nutrition Report"] --> C7["Gold: scheduler, gap suggestions"] --> C8["Gold: any range, PDF for a professional"]
```

**MyFitnessPal**
```mermaid
flowchart LR
  P1["Set goals"] --> P2["Onboarding: not confirmed"] --> P3["Search 20.5M foods, scan (Premium)"] --> P4["End of log: not confirmed"] --> P5["Logging streak, chosen reminder times"] --> P6["Analyze my Week, Weekly Habits"] --> P7["Per-day macros (Premium)"] --> P8["Meal planner"]
```

**Shred**
```mermaid
flowchart LR
  N1["Nutrition tab or Home card"] --> N2["Targets from onboarding"] --> N3["Places, dishes, barcode; photo server off"] --> N4["Left bar, snap card"] --> N5["Learned reminders, none in week 1"] --> N6["Weekly check-in, notice only while open"] --> N7["Trend-led changes, diet breaks"] --> N8["Check-in repeats, no week-4 moment"]
```

### Top fixes for Nutrition
1. **Check-in as a closed-app notification on the chosen day, with its own switch (S).** It turns Shred's strongest nutrition step into one people actually see.
2. **Starter meal reminders for week 1 (S)** until learned times exist.
3. **"Starting guess" line under targets (S),** MacroFactor-style honesty about calibration.
4. **Evening "Your day" card (S).**
5. **Week-4 "your targets now fit your data" card with a share option (M).**
(Photo server: A-to-Z #9.)

---

## 3. Injury rehab

**Apps compared:** Hinge Health (best light day-1 start and daily plan), Sword Health (tightest feedback and re-test loop), Physitrack / PhysiApp (clinician-set reminders and re-test timing). Kaia is mentioned where its public pages say something useful. Shred's own medical-device-standard requirements are in [`docs/rehab-and-performance-comparison-2026-12-06.md`](../rehab-and-performance-comparison-2026-12-06.md) and aren't repeated here. This section is about the flow only.

### Step table

| Step | Best app does | Shred does | Gap | Fix |
|---|---|---|---|---|
| 1 Entry | **Hinge:** eligibility through employer or plan, then an account ([Hinge](https://www.hingehealth.com/user-manual/)). **PhysiApp:** the clinician assigns, the patient gets a code and a link ([Physitrack](https://www.physitrack.com/en-nz/physiapp-patient-experience)). | Rehab section on Training if rehab was chosen at sign-up (`index.html:159-164`); otherwise a "Pain or injury?" line (`index.html:187-189`); Home next-step card links in (`js/app.js:4426-4462`). | None. Self-serve entry is what B2C needs. | None. |
| 2 Setup | **Hinge:** a 10-minute questionnaire (pain areas, duration, severity, impact, up to 3 "focus activities"), exclusion list, then 3 guided stretches rated Easy/Moderate/Hard and a weekly goal of 1–7 sessions with one pre-selected ([Hinge](https://www.hingehealth.com/user-manual/)). | Body area, then camera check or named condition (`js/app.js:3564-3590`); safety screen with stop advice (`js/app.js:3593-3639`, `js/rehab.js:253`); assessment incl. PSFS activities (`js/app.js:3641-3690`); camera or phone-on-limb movement check (`js/app.js:3692-3718`, `4329-4386`); plan with sources and "isn't a diagnosis" (`js/app.js:3726-3768`). | Ahead on safety and measurement. Longer than Hinge's day 1, which is fair for a self-serve app with no PT call. | None. |
| 3 First session | **Sword:** tablet plus motion sensors give live feedback; the AI "Phoenix" talks during sessions within the PT's settings ([Contrary](https://research.contrary.com/reports/sword-health)). **Hinge:** daily playlist of 10–15 minutes, camera feedback on the first exercises ([Hinge](https://www.hingehealth.com/user-manual/)). | Dashboard with phase, today's exercises (guided coach), Stop button and Check in (`js/app.js:3770-3801`). | Not confirmed whether finishing the guided exercises opens the check-in by itself; the dashboard has a separate button (`js/app.js:3799`). | **S:** if it doesn't already, open the pain check-in automatically at the end of the last exercise. |
| 4 End of session | **Sword:** pain and fatigue 0–10 after every session, for the PT ([Costa et al., JMIR 2022, Sword-funded](https://www.oregon.gov/oha/HPA/HP/HCMOPageDocs/10.%20Appendix%2015a%20-%20Costa%2c%20F.%20et%20al.%20Impacts%20of%20Digital%20Care%20Programs.pdf)). **Hinge:** per-exercise Too easy / Too hard changes later sessions ([Hinge](https://www.hingehealth.com/user-manual/)). **PhysiApp:** clinician alerted on severe discomfort ([Physitrack](https://www.physitrack.com/en-ie/insights/exercise-adherence-app-physical-therapy)). | Pain during and after (`js/app.js:4012-4029`); traffic light by the pain-monitoring rule, spoken (`js/rehab.js:338-351`, `js/app.js:4027-4028`); two red days pause progression and say "get your plan reviewed by a physio" (`js/rehab.js:1192-1196`). | At parity. No per-exercise easy/hard rating. | **S:** optional Too easy / Too hard per exercise, feeding the existing dose rules. |
| 5 Next day | **PhysiApp:** reminders at times and days the patient sets; day streak; 54% in an NHS survey said reminders helped ([App Store](https://apps.apple.com/gb/app/physiapp/id1047722007), [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC11458024/)). **Hinge:** a new daily playlist with exercise, pain log, check-in and a short article ([Hinge](https://www.hingehealth.com/user-manual/)). | Morning "How does it feel?" card 8–48 h after a check-in (`js/app.js:4031-4042`); reminders exist as iOS local notifications (`js/app.js:3920-3933`) but are **off by default**: `rehabReminders` returns nothing unless `plan.remind.on` (`js/rehab-remind.js:39`); the switch sits at the bottom of the dashboard (`js/app.js:3830-3831`). | The best-built reminder system in the app is off unless found. | **S:** at "Start plan" (`js/app.js:3760-3768`), ask "Remind me on my session days at…" with Yes pre-selected and an easy off. |
| 6 Week 1 | **PhysiApp:** patient sees adherence and pain across the week; clinician sees drift partway through the week ([Physitrack](https://www.physitrack.com/en-nz/physiapp-patient-experience)). **Hinge:** weekly goal, streak, calendar, badges; first PT video visit ([Hinge](https://www.hingehealth.com/user-manual/)). | Weekly check-in 7 days after start: warning signs, PSFS re-rate, overall % of normal, global rating of change after 6 days (`js/app.js:3545-3546`, `4091-4111`, `3995-4009`). | No weekly adherence view (sessions done vs planned). | **S:** "This week: 2 of 3 sessions" line on the dashboard. |
| 7 Weeks 2–3 | **Sword:** PT reviews session data and changes exercises; video calls ([Costa et al.](https://www.oregon.gov/oha/HPA/HP/HCMOPageDocs/10.%20Appendix%2015a%20-%20Costa%2c%20F.%20et%20al.%20Impacts%20of%20Digital%20Care%20Programs.pdf)). **Hinge:** exercises adapt; the AI "Robin" can alert the care team in a flare-up ([Hinge](https://www.hingehealth.com/how-it-works/care)). | Phases move on criteria, not time: pain, PSFS, range of motion, side-to-side, strength (`js/rehab.js:1284-1300`, `353-363`); step back allowed (`js/app.js:3835`); re-tests by camera, phone on limb, goniometer or clinician (`js/app.js:3813-3818`, `3876-3890`). | **Nothing prompts the re-measure** the phase gates depend on; the plan says "You'll retest with the camera as you go" (`js/app.js:3738`). | **S:** when a phase's minimum weeks are up and a measure is missing or older than 7 days, a dashboard card and a reminder: "Re-check your knee bend to see if you can move on." |
| 8 Week 4 | **Sword:** questionnaires at baseline and weeks 4, 8 and 12; programme of 8–12 weeks, early discharge possible ([Costa et al.](https://www.oregon.gov/oha/HPA/HP/HCMOPageDocs/10.%20Appendix%2015a%20-%20Costa%2c%20F.%20et%20al.%20Impacts%20of%20Digital%20Care%20Programs.pdf)). **PhysiApp:** outcome measures timed at start and end, or set intervals, appearing by themselves ([Physitrack](https://support.physitrack.com/article/128-how-do-i-assign-a-prom-survey-to-a-patient)). | Report as text, print/PDF, CSV or JSON (`js/app.js:4227-4240`); clinician mode with PIN (`js/app.js:4113`, `4150`); outcome questionnaires can be entered (`js/app.js:3821-3823`); discharge check at the last phase (`js/app.js:4064-4089`). "Your physio's view" needs the cloud (`js/app.js:3862-3873`, `js/rehab-share.js:1-8`), which is off. | Outcome questionnaires have no schedule. Physio sharing lets the user tick consent and then nothing reaches anyone. | **S:** schedule the chosen outcome questionnaire at week 0, 4, 8 and 12 (Sword's timing). **S:** while the cloud is off, hide "Your physio's view" and point to "Share report". |

### Flow diagrams

**Hinge Health**
```mermaid
flowchart LR
  H1["Eligibility, account"] --> H2["10-min questionnaire, 3 rated stretches, weekly goal"] --> H3["Daily playlist, camera on first exercises"] --> H4["Too easy or too hard per exercise"] --> H5["New playlist every day"] --> H6["Goal, streak, first PT visit"] --> H7["Plan adapts, care team, Robin"] --> H8["No fixed end found"]
```

**Sword Health**
```mermaid
flowchart LR
  S1["Join via employer, pick PT"] --> S2["Questionnaire, PT video consult"] --> S3["Tablet and sensors, Phoenix AI"] --> S4["Pain and fatigue 0-10"] --> S5["Chat with PT"] --> S6["3 sessions a week"] --> S7["PT changes exercises"] --> S8["Re-test weeks 4, 8, 12; discharge"]
```

**PhysiApp**
```mermaid
flowchart LR
  P1["Clinician sends code"] --> P2["No intake, PROMs scheduled"] --> P3["Narrated videos, set timer"] --> P4["Discomfort slider, alerts clinician"] --> P5["Reminders at set times, streak"] --> P6["Adherence and pain this week"] --> P7["Clinician updates, messages"] --> P8["PROM repeats at the end"]
```

**Shred**
```mermaid
flowchart LR
  R1["Rehab on Training or Pain line"] --> R2["Area, safety screen, assessment, camera check, plan"] --> R3["Dashboard, guided exercises"] --> R4["Pain check-in, traffic light"] --> R5["Morning card; reminders off by default"] --> R6["Weekly check-in, PSFS, rating"] --> R7["Criteria phases; no re-measure prompt"] --> R8["Report, clinician mode, discharge; share needs cloud"]
```

### Top fixes for Rehab
1. **Reminders on at "Start plan", with an easy off (S).** The local-notification code already exists and works with the app closed.
2. **Re-measure prompt when a phase gate is waiting on a measure (S).** Phases can't move without it, and nothing asks for it today.
3. **Outcome questionnaire on a schedule (week 0, 4, 8, 12) (S),** the timing Sword reports and PhysiApp offers.
4. **Hide "Your physio's view" while the cloud is off (S),** and point to "Share report".
5. **Weekly sessions-done line, and per-exercise Too easy / Too hard (S each).**

---

## 4. Performance lab / athlete testing

**Apps compared:** WHOOP (a daily score that sets how hard to train, plus strength tracking), VALD Hub / ForceDecks / MoveHealth (test to coach dashboard to athlete phone, with norms), My Jump Lab (lab-style test battery on one phone). whoop.com blocked every page today, so WHOOP rests on third-party reviews, its community forum and the App Store. Norms and lab-equipment checks are covered in [`docs/rehab-and-performance-comparison-2026-12-06.md`](../rehab-and-performance-comparison-2026-12-06.md) Part 2 and aren't repeated here.

### Step table

| Step | Best app does | Shred does | Gap | Fix |
|---|---|---|---|---|
| 1 Entry | **VALD:** the practitioner invites the athlete, who opens Results in MoveHealth *(snippet)* ([VALD](https://support.vald.com/hc/en-au/articles/39464103828249)). **My Jump Lab:** free download, 7-day trial ([App Store](https://apps.apple.com/gb/app/id1554077178)). | Performance lab section for athletes chosen at sign-up (`index.html:165-168`, `147-148`); everyone else gets one small link (`index.html:191`), opening a sheet with a "Show these on Training" pin (`js/app.js:2755-2771`). | Most users never find it. | **S:** offer the quick check once on Home to anyone who logs a sport or a run (no new screen). |
| 2 Setup | **VALD:** zero and weigh on the plates; profile set to the metrics that matter for the sport ([App Store](https://apps.apple.com/gb/app/forcedecks/id1563317672), [VALD Hub](https://valdperformance.com/vald-hub/)). **WHOOP:** "a few weeks of wearing the strap" before baselines settle ([Cyclingnews](https://www.cyclingnews.com/features/know-yourself-with-whoop)). | Sport, position, sex, age (required), body weight (`js/combine/ui.js:49-62`, `167-172`); quick check (3 tests + 3 questions) or full combine (`js/combine/combine.js:53-80`). Saving **silently replaces the current programme** with the athlete programme (`js/app.js:4584-4590`, toast `js/combine/ui.js:170`). | A setup step that changes the training plan without asking. | **S:** "Switch your training to the {sport} programme?" Yes / Keep my current plan. |
| 3 First test | **VALD:** stability indicator before the start, Auto-Detect, group queue ([App Store](https://apps.apple.com/gb/app/forcedecks/id1563317672)). **My Jump Lab:** 30+ tests, slow-motion video, live AI jump screen ([App Store](https://apps.apple.com/gb/app/id1554077178)). | Test cards with how-to, Record / Upload (slow-motion selector) / manual entry (`js/combine/ui.js:112-127`); camera analysis of CMJ, hops, RSI, flying 10 m, 5-0-5, Nordic (`js/combine/tests.js:65-158`); poor recordings rejected (`js/app.js:1762`). | At parity for a phone app. | None. |
| 4 Result | **VALD:** annotated charts, previous results, session leaderboard; plain-English metric explanations and norms in MoveHealth ([App Store](https://apps.apple.com/au/app/movehealth/id1439042849)). **My Jump Lab:** each test compared with earlier ones ([App Store](https://apps.apple.com/gb/app/id1554077178)). | Value, steadiness, fps and "Not yet checked against lab equipment", spoken (`js/combine/ui.js:230-233`); position-weighted profile, provisional bands, #1 limiter (`js/combine/combine.js:152-194`, `js/combine/ui.js:90-96`); change since last test (`js/combine/ui.js:113-115`). | At parity on the flow; norms are provisional (covered in the earlier doc). | None new. |
| 5 Next day | **WHOOP:** Recovery and Sleep scores each morning, Strain Target from Recovery ([App Store](https://apps.apple.com/gb/app/whoop/id933944389)). **VALD MoveHealth:** today's prescribed exercises and reminders ([App Store](https://apps.apple.com/au/app/movehealth/id1439042849)). | The athlete programme opens each session with work for the limiter (`js/combine/combine.js:197-203`, `js/app.js:2641-2643`). Training reminders only while the app is open (`js/app.js:2265-2278`). | Good link from test to training. | Covered by A-to-Z #2. |
| 6 Week 1 | **WHOOP:** Weekly Performance Assessment on Mondays after 5 days of data *(snippet)* ([WHOOP](https://whoop.com/thelocker/new-weekly-performance-assessment)). | Season card: block, week, microcycle around match days, next block (`js/app.js:2661-2681`); "Your sport in detail" with field tests and sources (`js/app.js:2647-2659`, `js/sportdepth.js:368-376`). | At parity. | None. |
| 7 Weeks 2–3 | **WHOOP:** Exercise Trends: volume, history and records per exercise ([Gadgets & Wearables](https://gadgetsandwearables.com/2026/05/22/whoop-strength-trainer-2/)). **VALD Hub:** group dashboards by position or age to spot outliers ([VALD Hub](https://valdperformance.com/vald-hub/)). | Drill doses progress inside the block (`js/sportdepth.js:355-359`); return-to-play ladder (`364-366`); combine history kept per test (`js/combine/ui.js:184-189`). | No trend view across combine tests. | Part of fix 2 below. |
| 8 Week 4 | **VALD:** re-test compared with past results; printable reports for athletes, families and staff ([VALD Hub](https://valdperformance.com/vald-hub/)). **My Jump Lab:** PDF reports and CSV ([App Store](https://apps.apple.com/gb/app/id1554077178)). **WHOOP:** the Monthly Performance Assessment was retired in 2025 and its replacement is not confirmed ([WHOOP community](https://www.community.whoop.com/t/mpa-monthly-performance-assessment-update-july-2025/4821.md)). | "Retest in 4–6 weeks" is **static text** (`js/combine/ui.js:72`); plain-text share only (`js/combine/ui.js:237-242`); drill deload in week 4 (`js/sportdepth.js:356`). Fitness Age already has a monthly re-test prompt on Home (`js/memory.js:92-97`). | The limiter driving the programme never refreshes unless the athlete comes back on their own. | **S:** a Home card and a reminder 4 weeks after the last full combine, using the Fitness Age pattern. **M:** a re-test report: first vs latest for each test, whether the #1 limiter changed, as print/PDF. |

### Flow diagrams

**WHOOP**
```mermaid
flowchart LR
  W1["Strap and app, free month"] --> W2["Weeks of wear to set baselines"] --> W3["Build or AI routine, log sets"] --> W4["Muscular load into Strain"] --> W5["Morning Recovery, Strain Target"] --> W6["Weekly assessment Mondays (snippet)"] --> W7["Exercise trends and records"] --> W8["Monthly assessment retired 2025"]
```

**VALD (Hub, ForceDecks, MoveHealth)**
```mermaid
flowchart LR
  V1["Practitioner invites athlete"] --> V2["Zero and weigh on plates"] --> V3["Stability cue, auto-detect, queue"] --> V4["Charts, previous results, leaderboard"] --> V5["MoveHealth schedule and reminders"] --> V6["Metric explained, norms"] --> V7["Group dashboards, questionnaires"] --> V8["Re-test vs history, printed reports"]
```

**My Jump Lab**
```mermaid
flowchart LR
  J1["Download, 7-day trial"] --> J2["Profile: not confirmed"] --> J3["30+ tests, slow-mo, live AI"] --> J4["Compared with earlier tests"] --> J5["Reminders: not confirmed"] --> J6["History charts"] --> J7["Multivariable analysis, team compare"] --> J8["PDF and CSV"]
```

**Shred**
```mermaid
flowchart LR
  A1["Lab section for athletes; small link for others"] --> A2["Sport, role, age; programme replaced silently"] --> A3["Record, upload or type"] --> A4["Value, bands, top limiter"] --> A5["Limiter work opens each session"] --> A6["Season card, sport detail"] --> A7["Drills progress, history per test"] --> A8["Static retest text, plain-text share"]
```

### Top fixes for Performance lab
1. **Re-test prompt at 4 weeks (S),** Home card plus reminder, copying the Fitness Age prompt (`js/memory.js:92-97`).
2. **Ask before switching the programme (S)** when the combine setup is saved.
3. **Re-test report (M):** first vs latest per test, limiter changes, print/PDF.
4. **Offer the quick check once to anyone who logs a sport (S).**

---

## 5. Menstrual cycle

**Apps compared:** Clue (best phase explanation and end-of-cycle analysis), Flo (most structured onboarding and daily content), Natural Cycles (single daily answer, wearable-led), Wild.AI (only one that turns phase into training advice).

**Context.** Cycle tracking is behind a flag described as "Prototype only. Use synthetic or demo data, not real client data, until a privacy and clinical review is done" (`js/cycle/flags.js:6`). Sign-up switches it on for a woman aged 18+ who says yes (`js/onboarding.js:42`). That conflict is the first thing to settle, and it is QK's call, not a code fix.

### Step table

| Step | Best app does | Shred does | Gap | Fix |
|---|---|---|---|---|
| 1 Entry | **Clue:** four modes (period, conceive, pregnancy, perimenopause), switchable ([App Store](https://apps.apple.com/us/app/clue-period-cycle-tracker/id657189652)). | Hidden unless the flag is on (`js/cycle/flags.js:6`); on at sign-up for women 18+ who say yes (`js/onboarding.js:39-46`); Home card (`index.html:68`), Longevity card (`index.html:382`), Profile switch (`index.html:801`). | The flag text and sign-up disagree. | **QK decision:** keep it on for real users (and update the flag text after the privacy and clinical review), or switch sign-up off until then. |
| 2 Setup | **Flo:** seven fixed onboarding sections ending with period logging ([Flo](https://help.flo.health/hc/en-us/articles/4406826484500)). **Clue:** fast-track logging of past cycles; birth control and wearables ([Clue](https://helloclue.com/articles/how-to-use-clue/how-to-use-clue-plus)). | Consent card: on-device, encrypted, "Not medical advice, not clinically validated, not contraception" (`js/cycle/ui.js:213-226`); "When did your last period start?" plus an optional earlier date (`js/cycle/ui.js:243-252`); symptoms off by default (`js/cycle/ui.js:518-524`). | No way to enter several past cycles at once, so predictions start later than they need to. | **S:** "Add past periods" with up to 6 start dates on the setup card. |
| 3 First log | **Clue:** "+", pick a category, tap options, save; blood drop bulk-logs period days ([Clue](https://helloclue.com/articles/how-to-use-clue/how-to-use-clue-plus)). | Log card: started/ended/spotting, flow, impact, switched-on symptoms, unwell/travelling (`js/cycle/ui.js:320-338`); a blank day is never read as "no bleeding" (`js/cycle/ui.js:337`). | At parity. | None. |
| 4 After logging | **Clue:** cycle wheel with flow shading, estimated fertile window and PMS; tap the centre to have the phase explained ([Clue](https://helloclue.com/articles/how-to-use-clue/how-to-use-clue-plus)). | Toast and redraw (`js/cycle/ui.js:581-600`); early estimate from 2 starts, "Early: from very few cycles" (`js/cycle/predict.js:25`, `111`); one start gives "Not enough data yet" (`js/cycle/predict.js:80`). | Honest, but the screen gives nothing back on day 1 with one start. | **S:** on day 1 show "Day N since your last start" and what the app needs to estimate (one more start, or past dates). |
| 5 Next day | **Flo:** Today tab with phase content; cycle, medication and contraception reminders ([Flo](https://help.flo.health/hc/en-us/articles/360052675411-How-do-I-turn-off-notifications-from-Flo)). **Natural Cycles:** status ready each morning from the wearable ([NC](https://www.naturalcycles.com/en/how)). | "Today is day N" (`js/cycle/ui.js:311`); Zara check-ins on period days 1–3 and from 2 days before the range (`js/cycle/companion.js:21-22`); reminders opt-in and **only while the app is open** ("With no server, reminders can't arrive while the app is closed", `js/cycle/ui.js:483`, `js/cycle/reminders.js:1-3`). The nudge module isn't wired into the UI (`js/cycle/nudges.js`, imported only by `js/cycle/eval.js:26`). | No closed-app reminder, even though iOS local notifications need no server. | **S:** send the opt-in cycle reminders ("range begins", daily log) as iOS local notifications. |
| 6 Week 1 | **Clue:** phase content one tap away; predictions 3 cycles ahead free ([Clue](https://helloclue.com/articles/how-to-use-clue/how-to-use-clue-plus)). **Wild.AI:** phase advice from day one ([Morning Chalk Up, 2021](https://morningchalkup.com/2021/04/12/wild-ai-gives-women-a-way-to-train-with-their-menstrual-cycle/)). | Early range with "about 8 in 10 periods started inside a range like this" and "Why this estimate?" (`js/cycle/ui.js:306`, `313-317`); phase card off by default and "Not enough data" unless bleeding is logged today (`js/cycle/flags.js:7`, `js/cycle/phase.js:22-33`). | Cards say "See your phase and how it shapes training and food" (`index.html:68`) and "Training and food follow your cycle" (`index.html:382`). The code attaches no training or food change to a phase (`js/cycle/phase.js:12`, `js/knowledge.js:157`). | **S, do first:** reword both cards to what the feature does ("Log your period and see your estimated next range"). Run it through compliance-checker. |
| 7 Weeks 2–3 | **Clue / Flo:** predictions improve after 3 completed cycles ([Clue](https://helloclue.com/articles/how-to-use-clue/how-to-use-clue-plus), [Flo](https://help.flo.health/hc/en-us/articles/4406826484500)). **Wild.AI:** cycle-adapted training plans (Pro) and daily intensity and fuelling guidance ([App Store](https://apps.apple.com/us/app/wild-ai/id1482294997)). | "Has your period started?" from the start of the range (`js/cycle/checkins.js:38-56`); Energy days offer a lighter session on period days 1–3 or after low energy or pain (flag `energyTraining`, off by default, `js/cycle/energy.js:10-17`, `js/app.js:6143-6157`). | The only training link is off. Shred's choice not to prescribe by phase is deliberate (`js/cycle/phase.js:12`), and Wild.AI is the only app here that does. | **M:** turn on Energy days (symptom-led, the user can choose or skip) after the clinical review. Don't add phase-based prescriptions. |
| 8 Week 4 | **Clue Plus:** cycle analysis (length, variability, flow graph, side-by-side cycles) and a Doctor's Report ([Clue](https://helloclue.com/articles/how-to-use-clue/how-to-use-clue-plus)). **Flo:** downloadable cycle report for a doctor ([App Store](https://apps.apple.com/us/app/flo-cycle-period-tracker/id1038369065)). | Next range or "Later than your recent cycles" (`js/cycle/predict.js:111`); doctor checks on FIGO/ACOG figures (`js/cycle/doctorchecks.js:30-38`); doctor summary on request (`js/cycle/summary.js:1-8`); history is a collapsed table (`js/cycle/ui.js:441-459`). | No "this cycle" recap when a new period starts. | **S/M:** when a new start is logged, a recap card: last cycle length, period length, where it fell against the range, and cycles counted towards the 3 the estimate needs. |

### Flow diagrams

**Clue**
```mermaid
flowchart LR
  C1["Pick mode"] --> C2["Cycle basics, bulk past cycles, birth control"] --> C3["Plus, category, save"] --> C4["Wheel: flow, window, PMS, phase explained"] --> C5["Custom reminders"] --> C6["Phase content, 3 cycles ahead"] --> C7["Better after 3 cycles"] --> C8["Analysis and Doctor's Report (Plus)"]
```

**Flo**
```mermaid
flowchart LR
  F1["Free, anonymous mode"] --> F2["7-step onboarding"] --> F3["Log last period, 70+ symptoms"] --> F4["First predictions, daily battery"] --> F5["Today content, push on by default"] --> F6["Insights (Premium)"] --> F7["New method after 3 cycles"] --> F8["Report for a doctor"]
```

**Natural Cycles**
```mermaid
flowchart LR
  N1["Subscribe and get a device"] --> N2["Set up device, stop hormonal BC"] --> N3["Temperature overnight"] --> N4["Red or Green day"] --> N5["Updated each morning"] --> N6["Many red days while learning"] --> N7["Learns in 1-3 cycles"] --> N8["Trends, cycle report"]
```

**Wild.AI**
```mermaid
flowchart LR
  W1["Pick life stage"] --> W2["Last period, cycle length, wearables"] --> W3["Daily check-in"] --> W4["Readiness score and training advice"] --> W5["Morning, evening, post-training prompts"] --> W6["Intensity and fuelling guidance"] --> W7["Cycle-adapted plans (Pro)"] --> W8["Weekly and annual reports"]
```

**Shred**
```mermaid
flowchart LR
  Z1["Home card if flag on"] --> Z2["Consent, last start date"] --> Z3["Log card"] --> Z4["Toast, early estimate or not enough data"] --> Z5["Zara in app, no closed-app reminder"] --> Z6["Range and why; cards over-promise"] --> Z7["Has it started? Energy days off"] --> Z8["Next range, doctor checks, no recap"]
```

### Top fixes for Cycle
1. **Reword the two cards that promise training and food changes (S).** They describe something the code deliberately doesn't do. It is a wording risk as well as a broken promise.
2. **QK decides the prototype status (decision).** Either clear the review and update the flag text, or switch sign-up off until then.
3. **Cycle reminders as iOS local notifications (S).**
4. **"This cycle" recap when a new period starts (S/M),** Clue-style, using data already stored.
5. **"Add past periods" at setup (S),** so the estimate can start in week 1.

---

## 6. Mental health / Mind

**Apps compared:** Calm (best reminder timing and check-ins), Headspace (fewest setup questions, documented AI safety system), Wysa (most complete crisis path).

### Step table

| Step | Best app does | Shred does | Gap | Fix |
|---|---|---|---|---|
| 1 Entry | **Wysa:** no account, pick a nickname ([ChoosingTherapy](https://www.choosingtherapy.com/wysa-app-review/)). | Mind tab with Peace, Quran, Brain (`index.html:262-266`); Home "Peace" button straight into a session (`index.html:78`, `js/app.js:527`). | None. | None. |
| 2 Setup | **Headspace:** experience, session length, one of four reasons, then *when* to meditate tied to a daily routine ([Appcues, 2018](https://goodux.appcues.com/blog/headspaces-mindful-onboarding-sequence)). **Calm:** pick goals, then "recommended for you" ([Appcues](https://goodux.appcues.com/blog/calm-app-new-user-experience)). | Optional sleep and stress scales at sign-up (`index.html:1243-1249`); Sukoon asks "What are you feeling?" with 9 goals (`js/sukoon.js:24-54`); breathing, length, tones, reciter settings (`js/calm.js:58-73`). | No "when will you do this?" question. | Covered by fix 3 below. |
| 3 First session | **Calm:** daily sessions by named teachers ([App Store](https://apps.apple.com/us/app/calm-sleep-meditation/id571800810)). | Tension 0–10 (`js/calm.js:100-118`); breathing, then Quran recitation, then a dua (`js/calm.js:155-242`); 9–10 shows the support sheet first (`js/calm.js:112-114`); "I'm not OK" always there (`js/calm.js:45`). | At parity, and a clear identity. | None. |
| 4 End of session | **Calm:** right after the first finished session it asks you to set a daily reminder, which Calm credits with a 3x retention lift (2017) ([Amplitude](https://amplitude.com/blog/meditate-every-day)). **Wysa:** mood check-in after a few chats ([ChoosingTherapy](https://www.choosingtherapy.com/wysa-app-review/)). | "How tense now?" and a toast with the drop (`js/calm.js:270-280`); 9+ opens support (`js/calm.js:281`); "Your sessions" card (`js/sukoon.js:138-149`). | No reminder ask at the moment people are most willing. | **S:** after the first finished session, "Same time tomorrow?" with a time picker, scheduled as an iOS local notification. |
| 5 Next day | **Calm:** check-in reminders at a chosen time ([Calm blog](https://www.calm.com/blog/how-are-you-feeling-a-31-day-challenge/)). **Headspace:** "Mindful Moments" notifications *(snippet)* ([Headspace](https://help.headspace.com/hc/en-us/articles/115008361068)). | No Sukoon, worry-time or gratitude reminder ("Same time tomorrow" with nothing behind it, `js/brainui.js:1102`); mind check is an in-app Home card only (`js/mind.js:8-21`, `js/memory.js:113-116`). | No return path at all. | Same fix as step 4, plus the worry-time slot (`js/brainui.js:776-782`). |
| 6 Week 1 | **Calm:** mood, sleep, gratitude check-ins with history ([Calm](https://support.calm.com/hc/en-us/articles/9699990936731-How-to-Use-Check-Ins) *(snippet)*). **Headspace:** run streak *(snippet)* ([Headspace](https://help.headspace.com/hc/en-us/articles/215730567-How-does-the-run-streak-feature-work)). | Mind-check replies built from her own numbers; "low" makes today's session lighter (`js/mind.js:24-52`, `js/app.js:5161-5164`); "struggling" adds "Let QK know" and "Find a helpline" (`js/memory.js:110-112`); gratitude streak (`js/brainui.js:1101-1102`). | "Let QK know" says "QK will know you could use some support" (`js/app.js:5165-5167`), but nothing is sent with the cloud off (`js/app.js:2440`, `js/cloud-config.js:7`). | **S, do first:** while the cloud is off, change it to "Message QK" opening WhatsApp or the share sheet, or remove it. Never say someone will know when no one will. |
| 7 Weeks 2–3 | **Calm:** 7- and 21-day programmes ([App Store](https://apps.apple.com/us/app/calm-sleep-meditation/id571800810)). **Wysa:** 32 packs of short CBT-style exercises ([ChoosingTherapy](https://www.choosingtherapy.com/wysa-app-review/)). | "Works best for you" after 2+ sessions of a goal (`js/sukoon.js:146-148`); last goal remembered (`js/calm.js:33-34`). | No structured path after session 1. | **M:** a 7-day Sukoon path (one goal a day, building on the last), using existing sessions. |
| 8 Week 4 | Personal week-4 report: **not confirmed for any of the three.** | "Your sessions" lists the last 6 with 7-session averages (`js/calm.js:81-87`); weekly snapshot keeps sleep, stress and calm count (`js/report.js:80-83`). | No 4-week view, though the data exists. | **S:** a 4-week chart of tension drop per session and weekly stress, from `S.mindLog` and the snapshots. A rare chance to be ahead of all three. |
| Safety (all steps) | **Wysa:** SOS button, AI flags a crisis and asks the user to confirm, local helplines, a safety plan built with the user, grounding, follow-up ([Wysa](https://blogs.wysa.io/blog/wysa-news/ai-detects-82-of-mental-health-app-users-in-crisis-finds-wysas-global-study-released-on-the-role-of-ai-to-detect-and-manage-distress)). **Headspace Ebb:** 7-type risk system, sends to crisis care, ends the chat ([Headspace](https://www.headspace.com/ai)). | UAE number for feeling unsafe is **998** in `js/mind.js:51` and `js/calm.js:123`, but **999** in the chat reply in all four languages (`js/chatbot.js:62-65`). Only `js/calm.js:123` lists UK/US numbers and findahelpline. | A-to-Z #7 already asks for one module. New here: the chatbot mismatch, and no safety plan. | A-to-Z #7 (one module, numbers checked by test call, see `docs/research/mind-brain-2026-11-29.md` §2.1). **M:** a simple safety plan (my warning signs, what calms me, who I call) stored on the phone and shown on "I'm not OK". |

### Flow diagrams

**Calm**
```mermaid
flowchart LR
  C1["Take a deep breath"] --> C2["Pick goals, comfort level"] --> C3["Daily Calm session"] --> C4["Set a daily reminder now"] --> C5["Check-in reminder"] --> C6["Mood check-ins, streak"] --> C7["7 and 21 day programmes"] --> C8["Week-4 report: not confirmed"]
```

**Headspace**
```mermaid
flowchart LR
  H1["Trial"] --> H2["Experience, length, reason, routine time"] --> H3["500+ sessions, recommendations"] --> H4["Mindful minutes to Health"] --> H5["Mindful Moments push"] --> H6["Run streak, self-care tracker"] --> H7["Ebb AI, coach or therapist"] --> H8["Week-4 report: not confirmed"]
```

**Wysa**
```mermaid
flowchart LR
  W1["No account, nickname"] --> W2["Pick challenges"] --> W3["Chat with the penguin"] --> W4["Mood check-in"] --> W5["Daily check-in on request"] --> W6["Journal of exercises"] --> W7["Packs, coach tasks"] --> W8["SOS and safety plan at any point"]
```

**Shred**
```mermaid
flowchart LR
  S1["Mind tab or Home Peace"] --> S2["What are you feeling? 9 goals"] --> S3["Tension, breathing, Quran, dua"] --> S4["Tension now, drop shown"] --> S5["No reminder; mind check in app"] --> S6["Mind check; Let QK know sends nothing"] --> S7["Works best for you"] --> S8["Last 6 sessions only"]
```

### Top fixes for Mind
1. **Make "Let QK know" honest while the cloud is off (S).** A message that promises a person will know, when no one will, is the most serious flow fault in this doc.
2. **One crisis-number module including the chatbot (A-to-Z #7)**, now with the `js/chatbot.js:62-65` mismatch added.
3. **Reminder ask right after the first finished session (S),** Calm-style, as an iOS local notification.
4. **4-week tension and stress chart (S)** from data already stored.
5. **Safety plan on "I'm not OK" (M),** Wysa-style.

---

## 7. Neuroscience / brain training

**Apps compared:** Lumosity (best baseline and honest index), Elevate (one score that sets difficulty and shows progress), Peak (workouts aimed at your weakest area). Lumosity's 2016 FTC settlement is the warning case for claims: the FTC said its ads claimed, without enough science, that the games delay age-related decline and protect against dementia ([FTC](https://www.ftc.gov/news-events/news/press-releases/2016/01/lumosity-pay-2-million-settle-ftc-deceptive-advertising-charges-its-brain-training-program)).

### Step table

| Step | Best app does | Shred does | Gap | Fix |
|---|---|---|---|---|
| 1 Entry | **Peak:** free part of the daily workout, Pro for more ([App Store](https://apps.apple.com/us/app/peak-brain-games-training/id806223188)). | Mind tab (`index.html:925`); Home "Brain optimisation" button (`index.html:79`). | None. | None. |
| 2 Setup | **Lumosity:** a 10-minute Fit Test of 3 games, compared with your age group ([App Store](https://apps.apple.com/us/app/lumosity-mobile/id577232024)). **Elevate:** pick skills, short games set your starting EPQ ([UNC iApps, 2015](https://iapps.web.unc.edu/?p=1064)). | No questions; Brain score "Not started" until one Speed Flash session (`js/brain.js:478-485`); plan of 10 sessions then 4-session boosters every 90 days (`js/brain.js:61-75`, `js/brainui.js:142-146`). | The first Speed Flash works as a baseline but isn't named or dated as one. | Part of fix 2 below. |
| 3 First session | **Elevate:** 3–5 games per workout ([App Store](https://apps.apple.com/us/app/elevate-brain-training-games/id875063456)). | "Your brain step today" picks one task (`js/brain.js:495-505`); Speed Flash, 24 trials, 2-down/1-up staircase (`js/brain.js:21-25`, `js/brainui.js:188-245`). | At parity. | None. |
| 4 End of session | **Lumosity:** per-game insights and play patterns ([App Store](https://apps.apple.com/us/app/lumosity-mobile/id577232024)). **Peak:** hints next to the score ([Common Sense](https://www.commonsensemedia.org/app-reviews/peak-brain-training)). | Speed level, flash ms, % right, vs last time, "Your starting point" (`js/brainui.js:247-253`); Memory Grid says "Most adults manage 5 to 7" with no source in the code (`js/brainui.js:296`). | One unsourced norm. | **S:** add a source for the 5–7 line or remove it. |
| 5 Next day | **Elevate:** Today tab with EPQ, streak, daily puzzle *(snippet)* ([Elevate](https://support.elevateapp.com/hc/en-us/articles/4402924805275-How-do-I-use-the-app)). **Peak:** Coach assigns the next workout ([peak.net](https://peak.net)). | Next step becomes "session 2 of 10" (`js/brain.js:499-500`); alertness tile "good time for it" 5–11 am (`js/brain.js:222-225`); no reminder; `brainNext` is said to be for "the Brain screen and Today" (`js/brain.js:494`) but appears only in Brain (`js/brainui.js:103`, `160`). | The plan has a schedule (2–3 a week, `js/brainui.js:145`) that nothing reminds you of. | **S:** show "Your brain step today" on Today, and remind on the plan's days and the booster date (iOS local notification). |
| 6 Week 1 | **Lumosity:** LPI per game, per area and overall, against your own baseline ([Lumosity](https://www.lumosity.com/en/science/inside-lumosity/what-is-lpi/)). **Elevate:** streak calendar ([App Store](https://apps.apple.com/us/app/elevate-brain-training-games/id875063456)). | Brain score over the last 7 days across 5 habit pillars, "Scores habits, not game points" (`js/brain.js:457-492`, `js/brainui.js:122-125`); personal bests (`js/brainui.js:112`). | Good honesty. Habits score fine, but no game-performance trend. | Part of fix 2. |
| 7 Weeks 2–3 | **Elevate:** EPQ sets difficulty and rises when you do well ([UNC iApps](https://iapps.web.unc.edu/?p=1064)). **Peak:** "Weakest Link" workouts ([App Store](https://apps.apple.com/us/app/peak-brain-games-training/id806223188)). | Difficulty adapts inside each game: staircase, grid span, tracker speed, N-back level carried over (`js/brain.js:27-45`, `77-89`, `142-143`, `325-331`); alertness vs "your usual" (`js/brain.js:213-220`). | At parity on adaptation. | None. |
| 8 Week 4 | **Elevate:** weekly reports compare performance over time ([App Store](https://apps.apple.com/us/app/elevate-brain-training-games/id875063456)). **Lumosity:** says plainly that LPI is "not a clinical diagnosis or a general intelligence score" ([Lumosity](https://www.lumosity.com/en/science/inside-lumosity/what-is-lpi/)). | "Block done. Your next booster starts <date>" (`js/brainui.js:145`); brain score always last 7 days; the weekly snapshot holds no brain fields (`js/report.js:80-83`). A lesson says "Hearing aids and glasses, when you need them, are brain protection" (`js/brain.js:433`), against the file's own rule that "the app never claims they protect the brain" (`js/brain.js:12`). | No "session 1 vs session 10" view. One claim breaks the file's own rule. | **S, do first:** reword `js/brain.js:433` (e.g. "Hearing and seeing well keeps you taking part, which studies link with healthier ageing"), through compliance-checker. **S/M:** a block-done card: Speed level at session 1 vs 10 and PVT median, with a "measures game performance only" line like Lumosity's. |

### Flow diagrams

**Lumosity**
```mermaid
flowchart LR
  L1["Free app"] --> L2["10-min Fit Test vs age group"] --> L3["Daily workout of 3 games"] --> L4["Per-game insights"] --> L5["Reminders: not confirmed"] --> L6["LPI by game, area, overall"] --> L7["Games adapt, LPI may dip on new games"] --> L8["Progress to goals; not a diagnosis"]
```

**Elevate**
```mermaid
flowchart LR
  E1["Sign up, skip paywall"] --> E2["Pick skills, games set EPQ"] --> E3["3-5 games"] --> E4["Errors, top scores (snippet)"] --> E5["Today: EPQ, streak, puzzle"] --> E6["Workout calendar"] --> E7["EPQ sets difficulty"] --> E8["Weekly reports over time"]
```

**Peak**
```mermaid
flowchart LR
  P1["Free or Pro"] --> P2["Profile, skills, Brain Map"] --> P3["Daily workout, 45+ games"] --> P4["Hints and badges"] --> P5["Coach picks next workout"] --> P6["Compare by age and job"] --> P7["Weakest Link workouts"] --> P8["Insights and stats"]
```

**Shred**
```mermaid
flowchart LR
  B1["Mind tab or Home button"] --> B2["No baseline step; 10-session plan"] --> B3["Brain step today: Speed Flash"] --> B4["Level, ms, vs last time"] --> B5["Session 2 of 10, no reminder"] --> B6["7-day habit score"] --> B7["Games adapt"] --> B8["Block done, booster date, no trend"]
```

### Top fixes for Brain
1. **Reword the "brain protection" lesson line (S),** so the file follows its own rule. The FTC case shows why.
2. **Block-done card: session 1 vs session 10 (S/M),** naming the first session as the baseline, plus a "measures game performance only" line. Save brain fields in the weekly snapshot so week 4 has something to show.
3. **Brain step on Today and reminders for the plan's own schedule (S).**
4. **Source or remove "Most adults manage 5 to 7" (S).**

---

## Overall ranked list across all seven features

The ranking weights three things: safety and wording risk first, then how many users hit the gap, then how directly it decides whether people come back in weeks 1–4. It is judgement, not measured, and nothing here has been tested with users. Items already in the A-to-Z top 10 are left out unless there is something new to add.

| # | Change | Feature | Effort | Why it ranks here |
|---|---|---|---|---|
| 1 | **Make "Let QK know" honest while the cloud is off**: open WhatsApp or the share sheet, or remove it. Never say a person will know when no one will (`js/app.js:5165-5167`) | Mind | S | A user who says they're struggling is told help is coming, and none is |
| 2 | **One crisis-number module, now including the chatbot's "UAE 999"** in all four languages (`js/chatbot.js:62-65` vs `js/mind.js:51`, `js/calm.js:123`) | Mind | S | Safety. Extends A-to-Z #7 with a mismatch it didn't list |
| 3 | **Reword the cycle cards** that promise phase-based training and food (`index.html:68`, `382`) | Cycle | S | The code deliberately does neither (`js/cycle/phase.js:12`). Wording risk plus a broken promise |
| 4 | **Reword "brain protection"** (`js/brain.js:433`) and source or remove "Most adults manage 5 to 7" (`js/brainui.js:296`) | Brain | S | Breaks the file's own rule; the Lumosity FTC case is the warning |
| 5 | **QK decides the cycle prototype status**: review done and flag text updated, or sign-up switched off until then (`js/cycle/flags.js:6` vs `js/onboarding.js:42`) | Cycle | Decision | Real users are in a feature labelled "not real client data" |
| 6 | **One shared local-notification helper**, reused by the training-reminder work already being built (A-to-Z #2), then plugged into items 7–12 | All | M (once) | Closed-app reminders are missing in 6 of 7 features, and iOS local notifications need no server. Doing it once makes each item below an S |
| 7 | **Rehab reminders on at "Start plan"**, easy off (`js/rehab-remind.js:39`) | Rehab | S | The code exists and is off by default. Missed sessions slow a rehab plan more than anything else here |
| 8 | **Rehab re-measure prompt** when a phase gate is waiting on a measure, plus outcome questionnaires at weeks 0/4/8/12 | Rehab | S | Phases can't move on without the measure, and nothing asks for it |
| 9 | **Nutrition check-in as a closed-app notification on the chosen day**, with its own switch (`js/food.js:1879-1890`) | Nutrition | S | The best nutrition step, currently invisible to a closed iPhone |
| 10 | **Starter meal reminders in week 1** until learned times exist (`js/mealremind.js:3-8`) | Nutrition | S | Week 1 has no reminders, and it's when the habit forms |
| 11 | **Mind: "Same time tomorrow?" after the first finished session** | Mind | S | Calm credits this exact moment with a 3x retention lift (2017, company figure) |
| 12 | **Cycle, brain and combine reminders**: cycle range, brain plan days and booster date, combine re-test at 4 weeks | Cycle, Brain, Lab | S each | Each feature has a schedule the user is never told about |
| 13 | **Workout "Block done" screen with a re-test** (start vs now per main lift, then continue or choose) | Workout | M | Gives week 4 a finish line; the block repeats forever today |
| 14 | **Hide dead-end sharing while the cloud is off**: rehab "Your physio's view" | Rehab | S | Same class as A-to-Z #9: a tick box that leads nowhere |
| 15 | **Ask before the combine replaces the programme** (`js/app.js:4584-4590`) | Lab | S | A silent change to the user's training |
| 16 | **Week-4 recap cards from data already stored**: cycle "this cycle" recap, brain session 1 vs 10, Mind 4-week tension chart, workout month-vs-month, nutrition "targets now fit your data" | Cycle, Brain, Mind, Workout, Nutrition | S–M each | Week 4 is where every best app shows progress. Shred has the data and shows a 7-day window |
| 17 | **Combine re-test report** (print/PDF) and **rehab weekly sessions-done line** | Lab, Rehab | M / S | Coaches and physios read reports; the user sees adherence |

**Not ranked, because they're covered elsewhere:** Home Start button, training reminders, Monday report, done-screen rating, delete-all-data (being built), exercise videos, photo server, lock-screen rest timer (A-to-Z top 10); real norms and lab-equipment checks for the combine, and medical-device work for rehab (rehab and performance comparison).

**Server-dependent:** none of items 1–17 need the server. Item 1 changes copy only, and items 6–12 use iOS local notifications.

---

## All sources (read 2026-12-06)

**1. Workout / training**
- https://help.everfit.io/en/articles/3581190-client-app-today
- https://www.garagegymreviews.com/fitbod-review
- https://www.hevyapp.com/features/workout-plan-generator/
- https://www.hevyapp.com/features/track-workouts/
- https://help.strongapp.io/article/231-rest-timer
- https://help.everfit.io/en/articles/5829094-client-app-track-a-workout
- https://gainframe.app/blog/fitbod-app-review/
- https://www.hevyapp.com/features/gym-consistency/
- https://www.hevyapp.com/features/gym-progress/
- https://www.sensai.fit/blog/fitbod-review-2026
- https://www.hevyapp.com/features/monthly-report/

**2. Nutrition**
- https://feastgood.com/?p=41479
- https://help.macrofactorapp.com/en/articles/26-how-should-i-interpret-changes-to-my-energy-expenditure
- https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718
- https://cronometer.com/blog/how-to-nutrition-report
- https://apps.apple.com/us/app/macrofactor-macro-tracker/id1553503471
- https://support.myfitnesspal.com/hc/en-us/articles/39985611667341 *(blocked today; snippet only)*
- https://blog.myfitnesspal.com/?p=27075 *(blocked today; snippet only)*
- https://help.macrofactorapp.com/en/articles/247-introduction-to-check-ins-and-coaching-modules
- https://www.prnewswire.com/news-releases/myfitnesspal-launches-weekly-habits-progress-made-simple-one-week-at-a-time-302368336.html
- https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal
- https://cronometer.com/gold/

**3. Injury rehab**
- https://www.hingehealth.com/user-manual/
- https://www.physitrack.com/en-nz/physiapp-patient-experience
- https://research.contrary.com/reports/sword-health
- https://www.oregon.gov/oha/HPA/HP/HCMOPageDocs/10.%20Appendix%2015a%20-%20Costa%2c%20F.%20et%20al.%20Impacts%20of%20Digital%20Care%20Programs.pdf
- https://www.physitrack.com/en-ie/insights/exercise-adherence-app-physical-therapy
- https://apps.apple.com/gb/app/physiapp/id1047722007
- https://pmc.ncbi.nlm.nih.gov/articles/PMC11458024/
- https://www.hingehealth.com/how-it-works/care
- https://support.physitrack.com/article/128-how-do-i-assign-a-prom-survey-to-a-patient

**4. Performance lab / athlete testing**
- https://support.vald.com/hc/en-au/articles/39464103828249 *(blocked today; snippet only)*
- https://apps.apple.com/gb/app/id1554077178
- https://apps.apple.com/gb/app/forcedecks/id1563317672
- https://valdperformance.com/vald-hub/
- https://www.cyclingnews.com/features/know-yourself-with-whoop
- https://apps.apple.com/au/app/movehealth/id1439042849
- https://apps.apple.com/gb/app/whoop/id933944389
- https://whoop.com/thelocker/new-weekly-performance-assessment *(blocked today; snippet only)*
- https://gadgetsandwearables.com/2026/05/22/whoop-strength-trainer-2/
- https://www.community.whoop.com/t/mpa-monthly-performance-assessment-update-july-2025/4821.md

**5. Menstrual cycle**
- https://apps.apple.com/us/app/clue-period-cycle-tracker/id657189652
- https://help.flo.health/hc/en-us/articles/4406826484500
- https://helloclue.com/articles/how-to-use-clue/how-to-use-clue-plus
- https://help.flo.health/hc/en-us/articles/360052675411-How-do-I-turn-off-notifications-from-Flo
- https://www.naturalcycles.com/en/how
- https://morningchalkup.com/2021/04/12/wild-ai-gives-women-a-way-to-train-with-their-menstrual-cycle/
- https://apps.apple.com/us/app/wild-ai/id1482294997
- https://apps.apple.com/us/app/flo-cycle-period-tracker/id1038369065

**6. Mental health / Mind**
- https://www.choosingtherapy.com/wysa-app-review/
- https://goodux.appcues.com/blog/headspaces-mindful-onboarding-sequence
- https://goodux.appcues.com/blog/calm-app-new-user-experience
- https://apps.apple.com/us/app/calm-sleep-meditation/id571800810
- https://amplitude.com/blog/meditate-every-day
- https://www.calm.com/blog/how-are-you-feeling-a-31-day-challenge/
- https://help.headspace.com/hc/en-us/articles/115008361068 *(blocked today; snippet only)*
- https://support.calm.com/hc/en-us/articles/9699990936731-How-to-Use-Check-Ins *(blocked today; snippet only)*
- https://help.headspace.com/hc/en-us/articles/215730567-How-does-the-run-streak-feature-work *(blocked today; snippet only)*
- https://blogs.wysa.io/blog/wysa-news/ai-detects-82-of-mental-health-app-users-in-crisis-finds-wysas-global-study-released-on-the-role-of-ai-to-detect-and-manage-distress
- https://www.headspace.com/ai

**7. Neuroscience / brain training**
- https://www.ftc.gov/news-events/news/press-releases/2016/01/lumosity-pay-2-million-settle-ftc-deceptive-advertising-charges-its-brain-training-program
- https://apps.apple.com/us/app/peak-brain-games-training/id806223188
- https://apps.apple.com/us/app/lumosity-mobile/id577232024
- https://iapps.web.unc.edu/?p=1064
- https://apps.apple.com/us/app/elevate-brain-training-games/id875063456
- https://www.commonsensemedia.org/app-reviews/peak-brain-training
- https://support.elevateapp.com/hc/en-us/articles/4402924805275-How-do-I-use-the-app *(blocked today; snippet only)*
- https://peak.net
- https://www.lumosity.com/en/science/inside-lumosity/what-is-lpi/
