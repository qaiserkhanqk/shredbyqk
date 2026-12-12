# Ease-of-use benchmark: Training and Rehab (12 Dec 2026)

**Why this exists.** QK finds the app confusing. This compares Shred, side by side, with the one consumer app most praised
for ease of use in each of two departments: (A) training and workout logging, (B) rehab and movement assessment. The aim
is inspiration for our own flow, not a copy. Patterns are described in words; no screens, artwork or copy are reproduced.

**How it was done.**
- Benchmarks: public sources only (App Store listings, official sites, help centres, user manuals, reviews), read on
  12 Dec 2026. Nobody installed anything. Anything that could not be checked is marked **NF** (not found).
- Shred: read from the code in this worktree (`index.html`, `js/app.js`, `js/trainmode.js`, `js/hybrid-ui.js`,
  `js/weaklinks-ui.js`, `js/done-ui.js`, `js/rehab.js`, `js/today.js`). Nothing was run on a phone, so "needs a scroll"
  is an estimate from the page order, not a measurement.
- A "tap" is one press of a button. Scrolling and typing are noted separately.

**One caution about the evidence.** No independent, measured usability test comparing these apps was found. Most
"best app" articles are written by the apps themselves or by affiliates. The choices below rest on store ratings at
volume, how fully the flow is documented in public, and what reviewers repeat.

---

## Part A · Training and workout logging

### A1. The benchmark: Hevy (runner-up: Strong)

| App | Evidence | Why it is or isn't the benchmark |
|---|---|---|
| **Hevy** (primary) | 4.9 from about 109K ratings on the US App Store; the listing shows no award badge. Its listing says: "Log weights, reps, duration, and RPE in seconds." https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350 | Top-tier rating at volume, and every step of its logging flow is documented in public feature pages, so it can be compared step by step. Shred's own code comments already name it as a reference. |
| **Strong** (runner-up) | 4.9 from about 109K ratings on the US App Store; no award shown. Its listing claims "the simplest interface of any fitness app in the App Store." https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577 | The reviewers' pick for the barest, fastest logger. Less of its flow is documented in public, so it is the runner-up. |
| Fitbod | Described in comparisons as a workout generator first and a logger second; one roundup lists 4.8 from about 270K US ratings (second-hand figure, not checked on the store). https://www.jefit.com/blog/fitbod-vs-strong-vs-jefit-vs-hevy | Closest to Shred's "the app plans it" idea, but not the one praised for logging ease. Worth a later look for plan explanation. |
| Everfit (named by QK) | A coach platform. Its client flow is documented: Today screen → Start Workout → workout details → Start Workout → tick sets → save → rate difficulty. https://help.everfit.io/en/articles/5829094-client-app-track-a-workout and https://help.everfit.io/en/articles/5635436-walkthrough-today-screen | Shred's Training already follows this shape (one card, one Start, an overview, then the sets). Small public rating base and no ease-of-use praise found, so it is a reference, not the benchmark. |
| Ladder | Finalist for iPhone App of the Year in Apple's 2025 App Store Awards (Tiimo won; Strava won the Apple Watch award). https://developer.apple.com/app-store/app-store-awards-2025 | The only training app found with recent Apple recognition. Its in-app flow could not be documented from public sources (NF). |

Sources on the general split (Strong = barest logger, Hevy = logger with free tier and social, Fitbod = automation):
https://www.jefit.com/blog/fitbod-vs-strong-vs-jefit-vs-hevy (vendor-written, read with care).

### A2. Hevy's flow, from public sources

**Main (Workout) screen, top to bottom.** A "Start Empty Workout" button at the top; a "New Routine" button; then the
person's saved routines, grouped in folders, each with a "Start Routine" button.
https://www.hevyapp.com/features/gym-routines/ and https://www.hevyapp.com/features/track-workouts/
- Whether the app opens on this tab: NF. Exact order of every element on the tab: NF beyond the above.

**Taps from opening the app to the first set.** Workout tab (1) → Start Routine (2) → the set list is open, with a
running stopwatch. Ticking the first set is tap 3. Finding the routine may need a scroll.
https://www.hevyapp.com/features/gym-routines/

**How a set is logged.** Each exercise is a small table. One row per set: set number, what you did last time, weight,
reps, and a tick. If the exercise was done before, the sets, weight and reps are filled in from last time and can be
changed. Tapping the "previous" value copies it into the row. Tapping the tick completes the set. Tapping the set number
changes its type (normal, warm-up, drop set, failure). "Add Set" sits under the rows; swipe a row to delete it.
https://www.hevyapp.com/features/track-workouts/ and https://www.hevyapp.com/features/track-exercises/

**What happens after a set.** Ticking a set starts the rest timer for that exercise. It can be lengthened or shortened
by 15 seconds, changed per exercise, or switched off, and the phone notifies when rest is over. A new personal record
is announced at the moment the set is ticked. https://www.hevyapp.com/features/workout-rest-timer/ and
https://www.hevyapp.com/features/track-workouts/

**Top of the workout screen.** Duration, sets completed and total volume, always visible.
https://www.hevyapp.com/features/track-workouts/

**Finishing.** "Finish" in the top corner → a save screen (name, duration, optional photo and note) → a completion
screen with the workout's count, the weekly streak, any records, and a share option.
https://www.hevyapp.com/features/track-workouts/

**How progress is shown.** Profile tab → Statistics: a body diagram of muscles trained in the last 7 days, sets per
muscle group, most-logged exercises, and per-exercise pages (heaviest weight, estimated one-rep max, best set,
history). Graphs are free for three months of history. https://www.hevyapp.com/features/gym-performance/

**How the next step is always obvious.** During a workout the only repeated action is "fill a row, tap the tick"; the
next unticked row is the next step. Outside a workout the first thing on the Workout tab is a start button.

**Sign-up questions for training.** NF. Hevy is a logger: comparisons note it does not write the programme unless the
separate Hevy Trainer is used. https://www.jefit.com/blog/fitbod-vs-strong-vs-jefit-vs-hevy

**The design patterns that make it easy.**
1. **One job per screen.** The Workout tab starts workouts. The workout screen logs sets. Statistics live elsewhere.
2. **The row is the form.** Weight, reps and the tick sit on one line; there is no separate "log" screen.
3. **Last time is always in view,** beside the boxes, and one tap copies it.
4. **Nothing to type on a normal day.** Rows arrive filled in.
5. **The tick does three things at once:** saves the set, starts the rest timer, and checks for a record.
6. **A three-number header** (time, sets, volume) answers "how far am I?" without a tap.
7. **Extras are hidden behind the thing they belong to:** set type behind the set number, rest length behind the timer.
8. **The reward comes after the work,** on its own screen, and is short.

### A3. Shred's Training flow today, from the code

**What opens first.** The app opens on Home, not Training. Home has, in order: greeting, daily name card (when on),
first-day tour, weekly moment, score card, "How do you feel today?" (3 buttons plus 2 links), health nudge, a one-line
training summary, then the filled "Start today's workout" button, then food, and many optional cards
(`index.html` 37–100). The start button comes after the score and readiness cards, so it probably needs a scroll.

**Training screen, top to bottom, for a gym programme on a training day** (`index.html` 106–232; `renderHero`,
`renderNext`, `renderTrain` in `js/app.js`):
1. Title "Your programme".
2. Programme line: name, month and week, sessions done this week, today's session. Opens the full week.
3. Today's workout card: eyebrow, session name, a sub-line, the filled Start button, and sometimes a second link.
4. "Fixes the app added" card (only when there are any).
5. Posture card (until done).
6. "Check yourself": body map, test how you move, check how you stand (3 tiles, always shown).
7. Day calendar strip: two weeks back, one week ahead.
8. History line (after the first workouts).
9. Where you train: Gym / Home / Travel.
10. This week's sessions.
11. Rehab tools or Performance lab tools (only for people who chose them).
12. "Single exercises": camera start, search box, a row of muscle chips, "Browse all exercises".
13. "Change programme" fold (gym, hybrid, performance lab, pain or injury).

**Count of visible controls on that screen (estimate from the markup):** about 12 buttons and fields before counting
chips and calendar days; about 20 muscle chips and about 21 calendar days on top. Roughly 50 tappable things on one
scrolling page, of which one starts today's workout.

**Taps from opening the app to the first set.**

| Route | Taps | Notes |
|---|---|---|
| Home → "Start today's workout" → overview sheet "Start workout" → set list → tick | **2 to the set list, 3 to the first logged set** | Probably one scroll on Home. Same count as Hevy. |
| Training tab → today's card Start → overview "Start workout" → tick | 3 to the set list, 4 to the first logged set | |
| Coached mode (not the default) | More | A warm-up class runs first, then a phone set-up screen before every exercise. |

The overview sheet between the two Start buttons shows: Start, an optional "How do you feel today?", QK's plan for
today (weights, time cap 30/45/60, notes, changes), a camera line and a "Trained without the app?" fold
(`openOverview`, `js/app.js` 2609).

**How a set is logged** (`renderWorkLog`, `js/app.js` 6443). The same table idea as the benchmark: Set · Previous ·
weight · Reps · ✓, with weights filled in from the plan. Tick to log; tick again to undo. On top of that, each
exercise card can also show: a history link on the name, Form check, Swap, a first-time note, the person's own note, a
joint-pain line with up to three links, a "stuck for 3 sessions" line with three links, a warm-up suggestion with two
links, a "How to do it" fold, "+ Add set" and "+ Note". The warm-up is the first card in the list.

**After a set.** A rest bar (time, +15 s, Skip), a lock-screen timer on iPhone, a voice cue at ten seconds, a "New
best" line when earned, and an optional four-button "How did it feel?" under the row just ticked.

**Header.** Sets done, volume, time, and a rest-timer switch, plus a help line for the first two workouts.

**Finishing** (`showDone`, `js/done-ui.js`). One long screen: workout number and minutes, a headline, kg lifted with
a count-up, calories, an everyday-object comparison, four stats, personal bests, badges, streak and weekly dots,
unlocks, month and lifetime totals, walking progress, a "next time" teaser, then the rating, a note for QK, muscle and
joint questions, and the cool-down offer.

**Progress.** Spread over four places: the History line on Training (calendar and muscles hit), the Progress screen
(rings, weekly report, leaderboard, rewards, charts), the day calendar on Training, and each exercise's own history.

**Sign-up questions that shape training** (`index.html` 1348–1383): how active a normal day is, main focus, goal,
where you train and equipment, what kind of training, days a week, sport and position (athletes), injury area
(rehab). The programme is then chosen for the person; they do not browse programmes.

### A4. Side by side: Hevy vs Shred Training

| | Hevy (benchmark) | Shred today |
|---|---|---|
| **First screen** | The Workout tab is a start page: start buttons and your routines. | Home is a health dashboard; the workout button sits below the score and readiness cards. Training is a second, long page. |
| **Taps to start** | 2 to the set list, 3 to the first logged set. | 2 and 3 from Home (with a scroll); 3 and 4 from Training. More in coached mode. |
| **Between Start and the sets** | Nothing. | An overview sheet with the plan, a mood question, a time cap and two side doors. |
| **Logging a set** | One row, one tick. Previous value beside it. | The same row and tick. But up to nine other links and notes can share the card. |
| **Feedback after a set** | Rest timer starts; record alert when earned. | Rest timer, voice cue, record line, and an optional feel question. |
| **Finishing** | Short save screen, then a short completion screen. | One long screen with about fifteen blocks, with the questions at the bottom. |
| **Progress view** | One place: Statistics. | Four places. |
| **Hidden vs shown** | Extras sit behind the item they change. | Many extras are shown on the page by default (tests, calendar, library, search, chips). |
| **Wording and tone** | Plain labels, few sentences. | Friendly and clear, but many sentences per screen; the same idea ("start") appears on three buttons in a row. |

**Where Shred is already ahead.** The app plans the session and the weights, so the person does not build a routine.
It suggests swaps for a sore joint, offers a step back when a lift is stuck, and adds a warm-up. The work is to keep
these and show them only when they apply.

### A5. What to take as inspiration: Training (ranked)

| # | What changes on screen | Why it is easier | Size | Risk |
|---|---|---|---|---|
| 1 | **Start goes straight to the set list.** The overview's content (plan notes, time cap, "how do you feel") becomes a slim, collapsible strip at the top of the set list. | Removes one screen and one decision before the first set. One Start, not two. | Medium | People who liked reading the plan first must still find it; keep the strip open on the first three workouts. |
| 2 | **Training shows one card and one fold on a training day.** Today's workout card first; programme line second; everything else (check yourself, calendar, where you train, single exercises, change programme) behind a single "More" row. | Cuts about 50 tappable things to about 5. The next step is the only filled button. | Medium | Tools become one tap further away. QK asked on 12 Dec for "Check yourself" to stay visible: keep that one row, fold the rest. Needs QK's decision. |
| 3 | **Put "Start today's workout" at the top of Home on a training day,** above the score and readiness cards. | The most common daily action needs no scroll. | Small | Home was designed to be "about the person" (QK, 4 Dec). Needs QK's decision. |
| 4 | **One line of help per exercise card, the rest behind "⋯".** Show only the highest-priority notice (joint pain first, then stuck lift, then warm-up); Form check, Swap, Note and How-to move into one menu. | The card reads as a table again: rows and ticks. | Medium | A joint-pain notice must never be hidden; it stays first in the priority order. |
| 5 | **Highlight the next row.** The next unticked set gets a clear outline, and the list scrolls to it after each tick and after rest. | "What now?" is answered without reading. | Small | Low. Check it does not fight the keyboard when a weight is being edited. |
| 6 | **Split the finish screen in two.** Screen one: three numbers, any personal bests, and the one question "How was it?". Screen two (optional, "See more"): badges, comparisons, totals, walking, stretch. | The question that changes the next plan is seen and answered; the celebration stays for those who want it. | Medium | The reward moment matters to some users; keep it one tap away, not removed. |
| 7 | **One "Progress" door from Training.** A single line that opens calendar, muscles and lift history together, replacing the calendar strip and History line on the page. | One place to look, as in the benchmark. | Medium | The calendar strip was added at QK's request (5 Dec). Needs QK's decision. |
| 8 | **Make the weight on each row tappable to copy "previous".** | Matches a habit lifters already have; saves typing when the plan and last time differ. | Small | Could confuse "plan" with "last time"; label the two clearly. |

---

## Part B · Rehab, physical therapy and movement assessment

### B1. The benchmark: Hinge Health (runner-up: Kaia Health)

| App | Evidence | Why it is or isn't the benchmark |
|---|---|---|
| **Hinge Health** (primary) | 4.9 from about 182K ratings on the US App Store, Medical category. Reviewers shown call the videos easy to follow. https://apps.apple.com/us/app/hinge-health/id1429270372 | Highest rating at the largest volume found, and its member flow is laid out screen by screen in a public user manual. |
| **Kaia Health** (runner-up) | 4.7 from about 7.2K ratings on the US App Store; sessions described as 10–15 minutes. https://apps.apple.com/us/app/kaia-health/id1100673977 | Same short-daily-session idea. Reviewers shown wanted to remove exercises they cannot do and could not; a useful warning. Less public detail. |
| Sword Health | Described as sensor-guided sessions with live feedback. https://www.physitrack.com/insights/hinge-health-vs-sword-health (written by a competitor) | Member flow not documented in public sources read (NF). |
| Physitrack / PhysiApp | Clinician-prescribed exercise app. | Not assessed here; it is a clinic tool, not a consumer-led flow (NF). |

Important difference: Hinge Health is paid for by employers and health plans and comes with a human care team
(https://www.hingehealth.com/how-it-works/exercise-therapy/). Shred has no clinician unless one uses clinician mode.
Take the flow as inspiration, not the staffing.

### B2. Hinge Health's flow, from public sources

Main source: the member user manual, https://www.hingehealth.com/user-manual/ (the last 3% of the page was not read).

**Sign-up.** A web questionnaire of about ten minutes: account, personal details, where the pain is (up to three
areas), how it affects the person, and the activities they want to focus on.

**First session in the app (about ten minutes).** Three guided stretches, each rated Easy, Moderate or Hard; a
confirmation that the programme is set; then a weekly goal, with a recommended number already selected. The first daily
playlist arrives the next day.

**Home screen, top to bottom.** A "Today" header with one large playlist card (Start or Continue); a weekly-goal card
showing progress such as 1 of 3 and the current streak; then "browse more exercises". When today's playlist is done, a
bonus-session card takes its place.

**Taps from opening the app to the first exercise.** Playlist card (1) → an overview listing duration, equipment and
exercises → Begin (2) → the first exercise's intro, which can start by itself after 15 seconds. **2 to 3 taps.**

**What a session is.** A daily playlist of about 10 to 15 minutes: the exercises, then sometimes a check-in, a health
log, a short article or a questionnaire. The official site says: "Most sessions take 15 minutes or less to complete."
https://www.hingehealth.com/how-it-works/exercise-therapy/

**How an exercise is "logged".** It is not typed. Audio and video guide each repetition and a counter shows progress
(for example 1 of 8). The app prompts the change of side halfway. A pause menu offers restart, skip, the instruction
video and end session. With the optional camera feature switched on, dots show the tracked body points, a ring turns
green when a repetition is complete, and spoken cues comment on form; the manual states no person views the video and
it can be turned off at any time. Recent release notes add on-screen help for placing the phone.
https://apps.apple.com/us/app/hinge-health/id1429270372

**Feedback after.** Per exercise, "too easy" or "too hard", which changes later sessions (the manual notes it cannot be
undone). Periodically: rate each chosen activity from 0 to 10, and rate pain over the last 24 hours for each area.

**How progress is shown.** The weekly-goal card on Home; a Progress tab with weekly progress, total sessions, streak
(counted in weeks the goal was met, not days) and a calendar; and achievement badges. A release note mentions
personalised insights and refreshed movement assessments on the Progress tab.

**How the next step is always obvious.** There is one card for today. It says Start, then Continue, then is replaced
when done. Partial progress still counts towards the week.

**Safety.** The manual lists who should not use the programme (for example recent surgery or trauma in the area, signs
that need a doctor, under 18), says to stop at severe pain or loss of function, to skip any position that feels
unsteady, and that a doctor's instructions come first. Where these appear in the app's screens: NF.

**The design patterns that make it easy.**
1. **One card for today.** The home screen's main object is today's session, with one verb on it.
2. **A session is a playlist.** The person presses start once and is carried from exercise to exercise.
3. **Preview, then begin.** Time, equipment and the exercise list are shown before anything starts.
4. **The app counts; the person moves.** No typing during exercise.
5. **Small, fixed questions at fixed moments.** Easy/hard per exercise; pain and activity ratings on a schedule.
6. **A weekly goal the person chose,** with a default offered, and partial sessions counting.
7. **Assessment is folded into the first session** as three rated movements, not a separate test battery.
8. **The camera is optional and explained,** with a tutorial and an off switch.

### B3. Shred's Rehab flow today, from the code

**Where Rehab lives.** Rehab is a screen reached from Training. For someone who did not choose rehab at sign-up:
Training tab → "Change programme" fold → "Pain or injury?". For someone who did, or who has a plan running, the Training
card's button opens it (`renderNext`, `js/app.js` 5283; `js/today.js`). Home has no rehab start button; its training
line opens Training.

**Starting a programme, top to bottom** (`index.html` 778–797; `renderRehab`, `js/app.js` 4258):
1. Back link, title.
2. One line saying what the rehab area is and is not.
3. "How rehab works" fold (four steps).
4. "Where does it hurt?": 13 area chips in a sideways-scrolling row.
5. A "Camera movement check" card for that area.
6. A heading for people whose physio or doctor has already named the problem, and a list of named conditions for the area (60 conditions in
   `js/rehab.js` across the areas).

**Then, in sheets:**
- **Step 1, safety check** (`openSafety`): every question needs a Yes or No. A knee condition has 15 to 16 questions,
  plus a question on whether a physio or doctor has already named the problem, plus age and surgery questions when they apply.
- **Step 2, about your pain** (`openAssessment`): two sliders and three or four choices, all pre-set, plus an optional
  fold with a goal, days a week, up to three activities to rate, and usual morning stiffness.
- **Step 3, movement check** (`openScreenRunner`): several short camera or phone-on-limb tests, each with "too painful"
  and "can't get into position" ways out.
- **Plan** (`showPlan`): what was measured, the pain limit, sessions a week, phase 1 exercises, then "Start programme".

**Taps from opening the app to the first rehab exercise.**

| Situation | Taps | Notes |
|---|---|---|
| First time, no plan, did not pick rehab at sign-up | **About 27 at the least** | 3 to reach Rehab, 2 to pick area and route, about 17 safety answers plus Continue, 1 for the pain step with defaults, 1 to start the plan, 2 to open and start the first exercise. Camera tests add more. |
| Plan already running | **4** | Training tab (or Home's training line) → card button → scroll to "Today's exercises" → exercise row → Start on the set-up screen. |

The safety answers are most of the first-time count. They are there on purpose and are not a target for removal.

**The programme screen once a plan is running, top to bottom** (`renderRehabDashboard`, `js/app.js` 4538):
1. Up to five prompt cards, when they apply: physio review advised, a safety banner, "first: measure your range",
   morning check, weekly check-in due, "only one measurement left".
2. Programme card: phase name and goal, phase dots, "this week: N of M sessions", four facts (level, pain limit,
   sessions, next check-in), status line, Share report, Clinician mode.
3. Extra programme cards for some conditions.
4. **Today's exercises**: a range line, a "what changed" fold, the exercise rows, a red "Stop: something feels wrong"
   button and the filled "Check in after today's session" button, then the last traffic-light result.
5. Quick checks for this phase (Yes/No rows).
6. Clinician sign-offs.
7. "To move to the next phase" checklist, with Measure and Enter buttons.
8. "Tests and scores" fold: measurements, strength checks, overall rating, questionnaire scores, daily activities,
   pain chart.
9. Physio sharing, reminders, programme log, about the condition, sources, step back a phase, end programme, and a
   closing line on what the app does not do.

**Count of visible controls (estimate):** with a five-exercise phase and one prompt card, about 20 to 25 buttons
before any fold is opened. The exercise list, the thing done every session, starts after two or more cards.

**How an exercise is done.** Each exercise is opened by itself from the list (`[data-train]` → `openSetup`): a set-up
screen, then the camera form check, a tempo coach, or a timer. There is no single "start today's session" that carries
the person through the list. (Some conditions have class-style sessions in the extra cards.)

**Feedback after.** A separate button opens the session check-in: two 0–10 sliders (highest pain during, pain now),
then Save. The result is a green, amber or red line with one sentence of advice, spoken as well. A morning question
follows the next day.

**Progress.** Phase dots, sessions this week, the phase checklist, and charts inside the "Tests and scores" fold.

**Sign-up question for rehab:** injury area (`index.html` 1383). The rest is asked inside Rehab.

### B4. Side by side: Hinge Health vs Shred Rehab

| | Hinge Health (benchmark) | Shred today |
|---|---|---|
| **First screen** | Home is today's session card and the weekly goal. | Rehab is inside Training. The programme screen opens with prompts and a facts card; exercises come after. |
| **Taps to start (plan running)** | 2 to 3. | 4, with a scroll. |
| **First-time set-up** | About 10 minutes of questions on the web, then about 10 minutes in the app with three rated movements. | Safety check (15+ answers), pain questions, camera or phone measurements, then the plan: about 27 taps at the least, in three sheets. |
| **Doing the exercises** | Press start once; the app moves through the playlist and counts. | Open each exercise from the list, set up, do it, come back, open the next. |
| **Feedback after** | Easy/hard per exercise; pain and activity ratings on a schedule. | Two pain sliders behind a separate button; a traffic-light line; a morning question. |
| **Progress view** | Weekly goal on Home; a Progress tab with calendar and streak of weeks. | Phase dots, a checklist for the next phase, charts in a fold. |
| **Hidden vs shown** | One card shown; everything else behind tabs. | Sharing, clinician mode, checklists, reminders, log and sources all on one page. |
| **Wording and tone** | Short, everyday words; one verb per card. | Careful and honest, with more reading: several sentences on most cards, and measurement terms on the main page. |
| **Safety** | Listed in the manual; in-app placement NF. | Asked before anything starts, repeated weekly, with a stop button beside the exercises. |

**Where Shred is already ahead for its purpose.** The safety check comes first and cannot be skipped. Progress to the
next phase depends on checks, not on the calendar. There is a stop button next to the exercises and a pain limit the
person can see. None of the changes below weaken these.

### B5. What to take as inspiration: Rehab (ranked)

Ground rules for every item: the safety check stays complete and stays first; the stop button and pain limit stay in
view; no points, streak pressure or rewards are attached to safety answers or pain ratings; nothing promises a result.

| # | What changes on screen | Why it is easier | Size | Risk |
|---|---|---|---|---|
| 1 | **A "Today's session" card at the top of the programme screen,** with one filled Start button: "5 exercises · about 12 min · pain limit 4/10". Prompt cards (morning check, weekly check-in) sit above it only when due. | The thing done every session is the first thing seen. One verb. | Small | Safety prompts must still come first when due; keep them above the card. |
| 2 | **Start runs the exercises one after another** (preview list → first exercise → next), with the "Stop: something feels wrong" button on every step and a skip that asks why (too painful / can't get into position / no time). | Removes the open-close-open loop; the person follows, not navigates. | Large | The stop button and pain reminders must be on every step. A skip for pain must feed the same rules as today's check-in. Needs physio review of the order and rest between exercises. |
| 3 | **The session ends in the check-in.** After the last exercise the two pain sliders appear by themselves, then the traffic-light line. | The check-in that drives progression is no longer a separate button people can miss. | Small | Do not pre-fill a low pain number that can be saved unread; require each slider to be touched. |
| 4 | **Three tabs on the programme screen: Today, Progress, Plan.** Today = prompts, session card, last result. Progress = phase dots, next-phase checklist, measurements and charts. Plan = facts, reminders, sharing, clinician mode, log, sources, end programme. | Same content, a third of it on screen at once. | Medium | When a next-phase check or a safety item is due it must show on Today, not only in a tab. |
| 5 | **Safety check one question per screen,** large Yes/No, a progress line ("4 of 16"), same wording and same number of questions. | Sixteen small rows in one sheet is the hardest screen in the flow; one at a time is slower to mis-tap and easier to read. | Medium | No question may be dropped, merged or defaulted. Tap count stays about the same on purpose. Regulatory wording must be kept exactly; needs compliance review. |
| 6 | **Rehab reachable in one tap for anyone:** a quiet "Pain or injury?" row on Training outside the "Change programme" fold, and a rehab line on Home when a plan is running. | Today a new user needs three taps and must guess that rehab is under "Change programme". | Small | Adds one row to a page we are trying to shorten (see A5 item 2); place it inside the single "More" list at the top. |
| 7 | **A quick "easier / about right / harder" after each exercise** in the session flow, recorded for the person and their physio. | Gives a simple voice per exercise, as the benchmark does. | Medium | It must not change dose or phase by itself. Progression stays with the existing pain and phase rules until a physio signs off any new rule. |
| 8 | **Weekly session goal shown as "2 of 3 this week" on the Today card,** counting part-done sessions, with weeks-on-plan rather than a daily streak. | A gentle, forgiving target; no penalty for a flare-up day. | Small | Keep it informational. No badges tied to pain scores or to training through pain. |

**A lesson from the runner-up.** Reviewers of Kaia Health asked to remove exercises they cannot do and could not
(https://apps.apple.com/us/app/kaia-health/id1100673977). Shred already has "too painful" and "can't get into
position" in its movement check; item 2 carries that into every session.

---

## Summary numbers

| | Benchmark | Shred today |
|---|---|---|
| Training: taps to the set list | Hevy: 2 | 2 from Home (with a scroll), 3 from Training |
| Training: taps to the first logged set | Hevy: 3 | 3 from Home, 4 from Training |
| Training: tappable things on the main screen | NF (start buttons and routines) | About 50 |
| Rehab: taps to the first exercise, plan running | Hinge Health: 2 to 3 | 4, with a scroll |
| Rehab: first-time set-up | About 20 minutes, three rated movements | About 27 taps at the least, plus camera tests |

The tap counts are closer than the feeling of confusion suggests. The gap is mostly **what else is on the screen**
while the person looks for the one button, and, in rehab, **having to drive the session by hand**.

## Items that could not be verified (NF)

- Whether Hevy opens on the Workout tab, and the full order of that tab.
- Hevy's sign-up questions.
- Where Hinge Health shows its safety information inside the app, and the exact form of its pain scale.
- Sword Health's and Ladder's in-app flows.
- Any independent, measured usability comparison of these apps.
- Shred's scroll positions on a real phone (read from code order only).

## Sources

- Hevy, App Store listing: https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350
- Hevy, logging: https://www.hevyapp.com/features/track-workouts/
- Hevy, previous values: https://www.hevyapp.com/features/track-exercises/
- Hevy, rest timer: https://www.hevyapp.com/features/workout-rest-timer/
- Hevy, routines: https://www.hevyapp.com/features/gym-routines/
- Hevy, statistics: https://www.hevyapp.com/features/gym-performance/
- Strong, App Store listing: https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577
- Comparison of Fitbod, Strong, Jefit and Hevy (vendor-written): https://www.jefit.com/blog/fitbod-vs-strong-vs-jefit-vs-hevy
- Everfit, track a workout: https://help.everfit.io/en/articles/5829094-client-app-track-a-workout
- Everfit, Today screen: https://help.everfit.io/en/articles/5635436-walkthrough-today-screen
- Apple, 2025 App Store Awards: https://developer.apple.com/app-store/app-store-awards-2025
- Hinge Health, App Store listing: https://apps.apple.com/us/app/hinge-health/id1429270372
- Hinge Health, user manual: https://www.hingehealth.com/user-manual/
- Hinge Health, exercise therapy: https://www.hingehealth.com/how-it-works/exercise-therapy/
- Kaia Health, App Store listing: https://apps.apple.com/us/app/kaia-health/id1100673977
- Hinge Health vs Sword Health (written by Physitrack, a competitor): https://www.physitrack.com/insights/hinge-health-vs-sword-health
