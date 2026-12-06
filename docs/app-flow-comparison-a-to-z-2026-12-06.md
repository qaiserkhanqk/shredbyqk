# Shred vs the best fitness and health apps: the user flow from A to Z (2026-12-06)

**Internal doc. Research only: no app code changed.** Public-facing wording that comes from this doc must go through compliance-checker first.

**What this covers.** It follows one new user from download to month three, step by step. Each step has four parts:
- **Best app:** the strongest app at that step and what it does, with a link.
- **Shred today:** what Shred does, with `file:line`.
- **Gap.**
- **Fix:** effort S / M / L, and what it changes for the user.

The doc ends with the **top 10 changes for someone in their first two weeks**.

**Shred version.** `origin/main` at `46a2d89` (`sw.js` cache `shred-qk-v190`). All line numbers refer to that commit.

**Builds on, without repeating:**
- [`docs/research/nutrition-compare-2026-12-05.md`](research/nutrition-compare-2026-12-05.md): Nutrition tab, field by field.
- [`docs/rehab-and-performance-comparison-2026-12-06.md`](rehab-and-performance-comparison-2026-12-06.md): rehab against medical-grade apps, and the athlete lab.
- [`docs/research/competitors-2026-12-03.md`](research/competitors-2026-12-03.md): WHOOP, Fitbod, Future, Headspace and others, plus retention benchmarks.
- The Everfit training comparison (`docs/research/everfit-training-compare.md`, on branch `claude/modest-mestorf-c5111c`, not merged). Two of its top items are now on main:
  - the overview sheet before a workout (`openOverview`, `js/app.js:2132-2177`)
  - "Continue workout" after the app is closed (`S.wl`, `js/app.js:5150-5160`)

**About the sources.**
- Every competitor fact has a link, read on 2026-12-06.
- Some help centres block automated reading: Hevy, Fitbod, WHOOP, Headspace and Calm. Facts taken from a search-engine summary of one of their pages are marked *(snippet)*. Check those pages by hand before repeating the claim anywhere public.
- "Not confirmed" means no public source was found.

**Wording rules for this doc.** It does not say Shred is accurate, validated or approved, or that anything treats or cures. Links between data are called "patterns", never "causes".

---

## The whole journey on one page

| # | Step | Best app | Where Shred stands |
|---|---|---|---|
| 1 | Download and sign-up | Fitbod / MacroFactor | No account. Everything is on the phone. Nothing is backed up unless the user makes a file. |
| 2 | Onboarding questions | MacroFactor | Up to 14 screens, branching by goal. Good depth, and a plan at the end. |
| 3 | Permissions | Not confirmed for any app | None asked at onboarding. Each is asked when first used. |
| 4 | First day on Home | Everfit "Today" | Many cards. The Start button is on another tab. |
| 5 | Choosing a programme | Fitbod (auto) / Hevy (routines) | Assigned automatically from the answers. Clients can't browse. |
| 6 | Logging sets | Hevy | At parity: Previous, kg, reps, ✓, set types, feel → RIR. |
| 7 | Rest timer | Hevy / Strong | Background alert on iOS. No lock-screen Live Activity, no Watch. |
| 8 | Warm-ups | Hevy / Strong | A warm-up set suggestion and a warm-up routine. |
| 9 | Form and how-to | Hinge Health (form) / Everfit (video) | Camera form check (rare). **No exercise videos or images.** |
| 10 | Finishing | Hevy | Strong reward screen. The rating sits behind a second step. |
| 11 | Food search | Cronometer (quality) / MFP (size) | Desi dish models, INDB, places, FatSecret fallback. |
| 12 | Barcode | Cronometer (free) | Free, Open Food Facts. |
| 13 | Photo logging | MacroFactor / MFP | Built, but **the server is off on main**, so the button is hidden. |
| 14 | Adaptive targets | MacroFactor | Weekly weigh-in check-in on a chosen day, using a 2–3-week trend. |
| 15 | Readiness | Oura | One tap or a 20-second check, plus Health after 14 days. |
| 16 | Apple Health | Oura | Reads HRV, sleep and heart rate. Writes workouts. Doesn't read or write weight or food. |
| 17 | Mind | Headspace / Calm | Breathing, Quran, journal, brain games. No daily mood log. Crisis numbers don't match each other. |
| 18 | Progress | Hevy | A rich Progress screen. No CSV or PDF export. |
| 19 | Reminders | Oura (data-driven) / Calm (chosen time) | Meal and habit reminders are local. Training reminders only fire while the app is open. Push is off on main. |
| 20 | Habits and streaks | Trainerize / Hevy | Streaks and badges. Habits can only come from a coach. |
| 21 | Coach link | Everfit / Trainerize | An email code plus an invite code. The coach can't assign training or forms. The cloud is off on main. |
| 22 | Settings and privacy | Apple guidelines | Settings sit under Progress. **No delete-all-data, no privacy policy link.** |
| 23 | After week two | Hevy (social) / MacroFactor (weekly check-in) / Oura (reports) | Monthly block refresh and a Monday report. No end-of-programme step and no friends. |

**Context for the "after week two" rows.** Health and fitness apps keep only about 3–8% of users at day 30 ([Business of Apps](https://businessofapps.com/data/health-fitness-app-benchmarks)). About 70% stop within 100 days, and the reason most often given is a confusing experience ([Kidman et al., JMIR 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11694054/)). So the ranking at the end weights the first two weeks heavily.

---

## A. Download, sign-up and onboarding

### A1. Account and sign-up

**Best app: Fitbod, with MacroFactor close behind.**
- Fitbod on the web: onboarding comes first and the account comes after. The first workout is already built and waiting on the Workout tab ([Fitbod help](https://help.fitbod.me/hc/en-us/articles/30721771750039-Getting-Started-with-Fitbod-A-New-User-s-Guide) *(snippet)*).
- MacroFactor: Sign in with Apple, Google or email, then an optional Apple Health sync ([Feastgood walkthrough](https://feastgood.com/?p=41479)).
- Why order matters: Duolingo moved sign-up to after the first lesson and daily active users went up about 20% ([First Round Review](https://review.firstround.com/the-tenets-of-a-b-testing-from-duolingos-master-growth-hacker/)).

**Shred today.**
- There is no account. All data lives in localStorage key `shred_qk_v1` (`js/store.js:3-12`).
- The last onboarding step asks for "Email, to save your plan" (`index.html:1259`). The email is only stored on the phone, for future sign-in (`js/app.js:4676-4679`).
- Sign-in through Supabase is coach-link only, and it's off on main: `CLOUD.url` and `anonKey` are empty (`js/cloud-config.js:6-10`).
- There's no paywall or trial anywhere.

**Gap.**
- The order is already right: value comes before any account.
- The risk is the reverse. "Email, to save your plan" suggests the plan is saved somewhere, but losing or replacing the phone loses everything. The only backup is a manual JSON file (`index.html:887-895`).
- Kidman lists lost data as one of the six main reasons people quit.

**Fix (S).**
- Reword the email line so it doesn't promise a save, for example "Email, so QK can reach you".
- After the first finished workout, offer "Back up to iCloud Files" using the existing backup.
- *User change:* no false sense of safety, and an easy backup before there's much to lose.

**Fix (L, later).** A real account (Sign in with Apple plus the existing email code) with cloud backup. This also unlocks the coach link and push. It's blocked on the server set-up QK still has to do.

### A2. Onboarding questions

**Best app: MacroFactor.**
- About 9 profile questions, then an expenditure estimate the user can override, short nutrition lessons, 3 goal questions and 5 diet questions. A plan is ready at the end, in about 10 minutes ([Feastgood](https://feastgood.com/?p=41479), [MacroFactor help](https://help.macrofactorapp.com/en/articles/70-set-a-manual-initial-expenditure-estimate)).
- Fitbod asks for goal, experience, equipment and split, then session preferences ([Garage Gym Reviews](https://www.garagegymreviews.com/fitbod-review)).

**Shred today.**
- `OB_STEPS` lists 14 screens (`js/app.js:4455`) and branches by focus (`js/app.js:4464`). There's a "Step i of n" counter (`js/app.js:4466`).
- Questions cover: focus, goal, sport and position (athletes), injury area (rehab), where you train and days, about you, body, posture opt-in, activity, food, mind, and a "Your plan" summary (`js/app.js:4624-4672`).
- The programme comes from `pickProgram` (`js/programs.js:298-301`). Days are re-packed by `freq` (`js/app.js:4629-4634`).

**Gap.**
- About as deep as MacroFactor, and broader because it covers mind and rehab.
- Two weak points:
  - The plan summary is the only "aha" moment. Nothing explains why the numbers are what they are, which MacroFactor does with its short lessons.
  - Posture and mind screens on the physical path add length before the user has seen any training.

**Fix (S).**
- On the "Your plan" screen, add one line of reasoning per target, for example "≈2,150 kcal = your estimated burn minus 400 for fat loss", reusing the numbers from `nutrition.js:798-826`.
- Move the posture opt-in to after the first workout.
- *User change:* fewer screens before the plan, and the plan feels made for them.

### A3. Permission prompts

**Best app.** Not confirmed for any app; none of the help centres say when each prompt appears. Apple's guidance is to ask in context.

**Shred today.** Nothing is asked at onboarding:
- Camera on first use (`js/app.js:984-989`).
- Notifications from opt-in buttons only (`js/app.js:2252-2258`, `js/app.js:350`), plus the rest timer on first rest (`js/app.js:5284`).
- Health only from the Settings card (`js/health-ui.js:21-35`).

**Gap.**
- Asking in context is right.
- But Apple Health sits only in Settings, so most people will never connect it. The readiness pattern then has no wearable data. It needs 14 days anyway (`js/health.js:12-19`), so a late connection wastes those days.

**Fix (S).**
- Add one "Connect Apple Health so QK can read your sleep and heart rate" card on Home on day 1–2 (iOS only), dismissible.
- *User change:* the 14-day baseline starts on day 1 instead of whenever they find Settings.

---

## B. First day on Home

**Best app: Everfit "Today".**
- It's the first screen every time. The day's workout card with **Start Workout**, or "Rest day", is at the top.
- Tasks, steps and food sit below it, and only if the coach uses them ([Everfit help](https://help.everfit.io/en/articles/3581190-client-app-today), [walkthrough](https://help.everfit.io/en/articles/5555389-onboarding-walkthrough-for-client)).
- Fitbod opens straight onto the generated workout ([Garage Gym Reviews](https://www.garagegymreviews.com/fitbod-review)).

**Shred today.** Home (`index.html:37-84`) stacks these, in order:
- greeting and prayer line
- Muhammad's 3-day tour (`js/app.js:5777-5789`)
- Name of Allah card (`js/app.js:311-314`)
- Ramadan card
- score (hidden on day 1, `js/app.js:677`)
- "How do you feel today?"
- a **one-line** link to today's workout (`js/app.js:4270-4280`)
- a one-line Nutrition link (`js/app.js:4258-4267`)
- coach habits, worry time, cycle, bloods, chat, recovery and memory cards
- `#lifeCards` (`js/app.js:5577-5613`)
- three quick buttons

Start itself lives on Training (`index.html:129`). The code says this is deliberate (`index.html:60-61`).

**Gap.**
- On day 1 there's no single obvious next action.
- The workout, which is the reason most people downloaded the app, is a one-line link halfway down. Faith and wellbeing cards sit above it.
- Everfit and Fitbod both put "do today's session" first.

**Fix (S).**
- On days with a session, make the Today workout line a full card with its own **Start** button. It calls `openOverview` with the session name, exercise count and minutes, and sits directly under the greeting.
- On rest days it says "Rest day: walk or stretch".
- Keep the Name of Allah card, but under it.
- *User change:* one tap from opening the app to the first set.

---

## C. The first workout

### C1. Choosing a programme

**Best apps: Fitbod for automatic plans, Hevy for choosing yourself.**
- Fitbod builds each session from goal, equipment and per-muscle recovery ([Fitbod blog](https://fitbod.me/blog/how-fitbods-ai-knows-exactly-when-you-should-lift-heavier-and-when-to-recover/)).
- Hevy Trainer (Pro) asks goal, experience, equipment, frequency, duration and emphasis ([Hevy help](https://help.hevyapp.com/hc/en-us/articles/38385724273047-Hevy-Trainer-Explained-How-It-Builds-Your-Workout-Program) *(snippet)*).

**Shred today.**
- Assigned from the onboarding answers (`js/app.js:4626-4634`), out of 20 programmes (`js/programs.js:13-221`).
- The programme browser and "Build your own" are hidden from clients (`index.html:139`).

**Gap.**
- None for a coached product; being assigned is the point.
- One small gap: a beginner can't see why this programme was picked or what the weeks ahead look like.

**Fix (S).**
- One line in the programme hero: "Picked for: muscle · 3 days · gym · new to lifting". Tapping it shows the 4-week block outline.
- *User change:* trust in the plan without opening the full library.

### C2. Logging sets

**Best app: Hevy.**
- A PREVIOUS column and set types (normal, warm-up, drop, failure).
- Opt-in RPE.
- Supersets, a plate calculator, and live PR alerts as sets are ticked ([Hevy features](https://www.hevyapp.com/features/track-workouts/)).

**Shred today.** Mostly at parity (`renderWorkLog`, `js/app.js:5221-5263`):
- Set / Previous / kg / Reps / ✓, with a set-type toggle.
- An optional feel row (Easy / Good / Hard / Max, mapped to RIR 4 / 2.5 / 1 / 0).
- "🏆 New best" (`js/app.js:5183-5186`).
- A stall prompt (`js/app.js:5195-5203`) and a joint-pain swap prompt (`js/app.js:5204-5214`).
- "Start light" for first-time lifts (`js/app.js:1991-1992`).

**Gap.** No plate calculator and no supersets. Both are minor for beginners.

**Fix (S).**
- A plate calculator button on barbell rows (uses the existing micro-plate setting, `index.html:770-850`).
- *User change:* fewer wrong-weight sets for new gym-goers.

### C3. Rest timer

**Best app: Hevy, with Strong level with it.**
- The timer starts when a set is ticked.
- A lock-screen Live Activity with ±15 s and Skip; sets can even be completed from the lock screen ([Hevy](https://www.hevyapp.com/?p=10631)).
- Strong has had a Live Activity and Dynamic Island since v6.5.0 ([App Store](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)).
- Both have Apple Watch apps.

**Shred today.**
- Starts on tick, with Skip, +15 s, default 90 s, and a spoken "Rest over" (`js/app.js:5265-5274`).
- In the native iOS app, a local notification fires when rest ends (`js/app.js:5277-5288`).

**Gap.** No Live Activity or lock-screen countdown, and no Watch. A user who locks the phone between sets sees nothing until the notification arrives.

**Fix (M).**
- A small Swift ActivityKit plugin showing the countdown on the lock screen and Dynamic Island.
- *User change:* the phone can stay in a pocket between sets.
- Watch: L, later.

### C4. Warm-ups

**Best apps: Hevy and Strong.** Both have a warm-up set calculator: ramp sets added to the exercise with an adjustable formula ([Hevy](https://www.hevyapp.com/features/track-workouts/), a Pro feature; [Strong](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)).

**Shred today.**
- A warm-up set suggestion inside the log (`js/app.js:5215-5220`).
- A "Warm up first" checkbox that runs a warm-up routine (`js/app.js:2132-2186`).

**Gap.** None worth ranking. Shred offers both a general warm-up and ramp sets, and Hevy charges for the calculator.

### C5. Form, camera and how-to

**Best apps: Hinge Health for live form feedback, Everfit for video.**
- Hinge gives "instant feedback on your exercise form" with audio and visual cues ([Hinge](https://www.hingehealth.com/how-it-works/exercise-therapy/)).
- Everfit can auto-play exercise videos during a workout ([Everfit help](https://help.everfit.io/en/articles/5829094-client-app-track-a-workout)).
- PhysiApp narrates a video for every exercise, and they work offline ([App Store](https://apps.apple.com/gb/app/physiapp/id1047722007)).

**Shred today.**
- Live camera form check per exercise with MediaPipe on the phone, rep counts, cues and a "Was QK right?" label (`js/app.js:5424`, `js/app.js:1475-1490`).
- "Just start moving" recognises the exercise (`index.html:117`).
- How-to is **text only** (`js/app.js:5241`). `VIDEOS` is an empty array (`js/videos.js:5-7`), across about 630 library entries.

**Gap.**
- The biggest content gap in the training flow.
- Every training and rehab competitor shows the movement.
- A beginner reading "hinge at the hips, soft knees" for the first time is likely to get it wrong or skip the exercise.
- The camera check is a real strength, but it can't stand in for seeing the lift first.

**Fix (M for the first 40, L for all).**
- Film QK doing the ~40 exercises used in the first month of the 20 programmes: short, silent, loopable, filmed from the side.
- Show them at the top of "How to do it", and as a thumbnail on the overview sheet.
- *User change:* first-session confidence, and fewer swaps out of exercises the user didn't understand.
- Note: the rehab doc ranks rehab videos as its #2 gap too. Film the overlap once.

### C6. Finishing

**Best app: Hevy.**
- Before saving: name, volume, sets, editable duration, photos, notes.
- After saving: workout number, weekly streak, PR highlights and share cards ([Hevy](https://www.hevyapp.com/features/track-workouts/)).
- Everfit uses a single result screen with a difficulty rating and a comment ([Everfit help](https://help.everfit.io/en/articles/5829094-client-app-track-a-workout)).

**Shred today.**
- `showDone` shows total kg as real-world objects, PBs, badges, streak, weekly goal, unlocks and Share (`js/done-ui.js`, `js/reward-loop.js`).
- It then asks about muscle feel and joint pain and offers a cool-down (`js/app.js:2205`). The fallback sheet has the rating (`js/app.js:2211-2221`).
- The workout is written to Apple Health (`js/app.js:5297-5300`).

**Gap.** Richer than Hevy on rewards. The Everfit doc's point still stands, though: the "how was it" rating is a second stop, and it's the signal progression needs most.

**Fix (S).**
- Put Too easy / Just right / Too hard as one row on the done screen itself, above Share.
- *User change:* one fewer tap, and a reliable signal for next week's weights.

### C7. Progression and an interrupted workout

**Best app: Fitbod.** It adjusts load and reps from how the last session went, gated by muscle recovery and logged reps in reserve ([Fitbod blog](https://fitbod.me/blog/how-fitbods-ai-knows-exactly-when-you-should-lift-heavier-and-when-to-recover/)). Hevy keeps an unsaved workout on the phone so it can be resumed ([Hevy help](https://help.hevyapp.com/hc/en-us/articles/38223672272791-What-will-happen-to-my-information-if-I-uninstall-and-reinstall-the-Hevy-app) *(snippet)*).

**Shred today.**
- Progression per lift: linear, then a wave, double progression for accessories, autoregulation from reps, speed and form, and a 10% back-off after two misses (`js/progression.js:1-16`).
- 4-week blocks with a deload (`js/app.js:1925-1928`).
- An unfinished workout survives closing the app (`js/app.js:5150-5160`).

**Gap.** None. At least as detailed as Fitbod, apart from the per-muscle recovery map (see H).

---

## D. Nutrition logging

The field-by-field comparison is in `docs/research/nutrition-compare-2026-12-05.md`. Only the flow-level points are here.

### D1. Search and database

**Best apps: Cronometer for quality, MyFitnessPal for size.**
- Cronometer: "over 1M lab-analyzed or verified foods" from NCCDB, USDA and others ([Cronometer](https://cronometer.com/gold/), [data sources](https://support.cronometer.com/hc/en-us/articles/360018239472-data-sources)).
- MFP: "20.5M+ foods", crowd-sourced ([App Store](https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718)).
- MacroFactor: 1.36M verified ([MacroFactor](https://macrofactor.com/macrofactor/)).

**Shred today.**
- About 312 desi dish models, with calories computed from ingredients and oil (`js/nutrition.js:1-8`).
- 1,013 Indian Nutrient Databank rows (`js/foods-indb.js:1-4`).
- UAE and Pakistan restaurant chains and street places (`js/menus.js`, `js/places-*.js`).
- A FatSecret fallback through a server (`js/fatsecret.js:1-3`).
- Typed or spoken meals in English, Roman Urdu and Urdu (`js/foodtext.js:1-3`).

**Gap.**
- For desi home cooking Shred has a pattern the global apps don't: oil-aware dish models.
- For packaged Western foods it depends on Open Food Facts and FatSecret.
- No further ranking here; see the 12-05 doc.

### D2. Barcode

**Best app: Cronometer.** Its barcode scanner is free. MFP has kept barcode Premium-only since October 2022 ([MFP blog](https://blog.myfitnesspal.com/barcode-scan-moving-to-myfitnesspal-premium/), [MFP Premium](https://www.myfitnesspal.com/premium)).

**Shred today.** Free, through Open Food Facts, with BarcodeDetector or the native iOS scanner (`js/barcode.js:1-58`).

**Gap.** None. Worth saying in marketing that it's free, after compliance review.

### D3. Photo logging

**Best apps: MacroFactor and MFP.**
- MacroFactor has AI photo, text and speech logging plus a label scanner ([App Store](https://apps.apple.com/us/app/macrofactor-macro-tracker/id1553503471)).
- MFP has Meal Scan (Premium) and AI Coach "Log My Meals" ([App Store](https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718)).
- Cronometer's Photo Log is Gold-only ([Cronometer](https://cronometer.com/gold/)).

**Shred today.**
- The model only picks dish IDs and portions; the app computes the calories (`js/foodphoto.js:1-13`).
- `PHOTO_CONFIG.endpoint` is empty on main (`js/foodphoto.js:17`), so Snap is hidden (`js/food.js:179`) and a "needs its server" note shows (`js/food.js:1382-1384`).
- The quick button on Home still says "Snap meal" (`index.html:76-80`).

**Gap.**
- The feature people now expect most from a calorie app exists but can't be used.
- On Home, the "Snap meal" quick button may lead to a dead end.

**Fix.**
- S: hide the Home "Snap meal" button while the endpoint is empty.
- M: deploy `tools/food-vision-server.mjs` (it's on QK's server checklist).
- *User change:* no dead-end button now; photo logging once the server is up.

### D4. Plan and adaptive targets

**Best app: MacroFactor.**
- A weekly check-in on a day the user chooses recalculates expenditure from intake and trend weight. It can be declined or done as a "Fast Check-In" ([MacroFactor help](https://help.macrofactorapp.com/en/articles/247-introduction-to-check-ins-and-coaching-modules)).
- It's "adherence neutral": no red numbers for going over ([App Store](https://apps.apple.com/us/app/macrofactor-macro-tracker/id1553503471)).
- MFP Premium+ adds a meal planner with grocery sync ([MFP](https://www.myfitnesspal.com/premium-plus)).

**Shred today.**
- Targets from BMR/TDEE with a safety floor and protein per kg (`js/nutrition.js:798-826`).
- A weekly weigh-in check-in reads a 2–3-week trend and offers a kcal or steps change (`js/adapt.js:1-8`).
- A diet plan in exact grams that the coach can edit (`js/dietplan.js:1-8`, `js/sync.js:59`).
- Quick Add, a grocery list and a 21-day trend weight (`js/food.js:1645`).

**Gap.** Close to MacroFactor in design. The 12-05 doc already ranks the remaining wording items (no-guilt colours, trend next to each weigh-in).

---

## E. Recovery, readiness and Apple Health

### E1. Readiness

**Best app: Oura.**
- A 0–100 score from recovery, sleep and body-balance contributors.
- It shows a score from day 1 using population averages, and labels contributors that are still learning: HRV balance needs about 2 weeks ([Oura](https://support.ouraring.com/hc/en-us/articles/360025589793-Readiness-Score), [baseline](https://support.ouraring.com/hc/en-us/articles/360058599753)).
- Its bands come with plain advice ("under 70: prioritise rest").
- Apple's Vitals app takes another approach: it alerts only when **several** overnight metrics fall outside a typical range learned over 7 nights ([Apple](https://support.apple.com/120142)).

**Shred today.**
- One-tap feel (Great / OK / Rough) plus an optional 20-second morning check (`js/app.js:4290-4301`).
- `recommendToday` turns these into a score out of 100 with reasons (`js/app.js:4187-4208`).
- Fingertip camera HRV (`js/vitals.js:1-13`).
- Health data only moves Today to "go lighter", and only after 14 days (`js/health.js:12-19`).

**Gap.**
- The design is careful and already matches Apple's "never one metric alone" idea.
- What's missing is Oura's "still learning" label. A user in week 1 doesn't know Health will matter later, or when.

**Fix (S).**
- Under the readiness card, while the baseline builds: "Learning your normal: day 4 of 14 from Apple Health".
- *User change:* a reason to keep the watch on and come back.

### E2. Apple Health

**Best app: Oura.**
- Writes active energy, heart rate, mindful minutes, sleep, steps, weight and workouts.
- Reads activity, body measurements, weight, sleep and workouts ([Oura](https://support.ouraring.com/hc/en-us/articles/360025438734)).

**Shred today.**
- Reads resting HR, HRV, sleep, breathing rate, wrist temperature (cycle only), workout heart rate and kcal, and outside workouts (`js/health.js:5-33`, `js/health.js:333-353`).
- Writes strength workouts and active kcal (`ios/App/App/HealthPlugin.swift:19`, `138-150`).
- Doesn't read **body weight**. Doesn't write weight, food or mindful minutes.

**Gap.**
- People with smart scales already have their weight in Health, yet Shred asks them to type it again for the weekly check-in, which drives `adapt.js`.
- Sukoon sessions don't count as Mindful Minutes, which Headspace and Calm both write ([Headspace App Store](https://apps.apple.com/us/app/headspace-sleep-meditation/id493145008), [Calm help](https://support.calm.com/hc/en-us/articles/115005140814-Apple-Health) *(snippet)*).

**Fix (M).**
- Read body mass, so the weekly check-in pre-fills.
- Write mindful minutes after Sukoon.
- *User change:* one less thing to type each week, and Sukoon shows in the Health app.

---

## F. Mind and wellbeing

**Best app: Headspace for safety and short sessions; Calm for the daily ritual.**
- Headspace: sessions from 3 minutes. Onboarding asks experience level to set the length of the first sessions ([Appcues](https://goodux.appcues.com/blog/headspaces-mindful-onboarding-sequence)). A public crisis-resources page lists 150+ countries ([Headspace](https://www.headspace.com/mental-health-resources)).
- Calm: a fresh 10-minute Daily Calm, and Check-Ins for mood, sleep and gratitude ([Calm help](https://support.calm.com/hc/en-us/articles/9699990936731-How-to-Use-Check-Ins) *(snippet)*).

**Shred today.**
- Mind tab: Peace, Quran, Brain optimisation (`index.html:259-276`).
- Sukoon: breathing at about 6 a minute, optional tones, recitation, dua (`js/calm.js:1`).
- Worry time, grounding, three good things and a private journal (`js/reflect.js:1-4`).
- Quran reader and memorisation (`js/reader.js:1-4`).
- Seven brain games and a reaction lab (`js/brain.js:108-196`).
- Name of Allah and Ramadan mode (`js/dailyname.js`, `js/ramadanworship.js:1-10`).
- Mind check-ins are triggered by poor sleep or stress (`js/mind.js:1-10`).
- Safety: a high-tension support screen (`js/calm.js:113-122`) and self-harm phrase detection in the chatbot with emergency numbers (`js/chatbot.js:26`, `61-66`).

**Gaps.**
1. **Emergency numbers don't match.**
   - `js/mind.js:51` says the UAE number is 998.
   - `js/chatbot.js:62` says 999.
   - Both are real UAE numbers (998 ambulance, 999 police), but a person in crisis should see one consistent message. Headspace keeps one resources page.
2. **No daily mood log or chart.** Calm's check-in is its daily habit hook. Shred only asks when sleep or stress is already bad, so there's no pattern to show later.

**Fix (S).**
- Put the emergency numbers in one shared module, used by `mind.js`, `chatbot.js`, `calm.js` and `sukoon.js`. Show both UAE numbers with labels ("999 police · 998 ambulance") plus findahelpline.com (`js/app.js:4956`).
- *User change:* the same clear help everywhere.

**Fix (M).**
- A one-tap mood check-in folded into the existing Home "How do you feel today?" card, with a 4-week mood line on Progress next to sleep.
- *User change:* in week 3 they can see patterns between sleep, training and mood. Show them as patterns, not causes.

---

## G. Progress, history and reports

**Best app: Hevy.**
- PRs per exercise, each linked to its workout.
- A body diagram of sets per muscle, 14 body measurements, and one progress photo a day with side-by-side compare.
- A monthly report and Year in Review ([Hevy](https://www.hevyapp.com/features/gym-progress/)).
- Export: Profile → Settings → Export & Import, with separate workout and measurement files. It also imports Strong's CSV ([Hevy help](https://help.hevyapp.com/hc/en-us/articles/38001424401943-How-to-Import-Strong-App-CSV-Files-and-Export-Your-Data-in-Hevy) *(snippet)*).
- Oura's reports unlock on a schedule: weekly after 2 weeks, monthly after a month ([Oura](https://support.ouraring.com/hc/en-us/articles/360046061373)).

**Shred today.** The Progress screen (`index.html:685-760`) covers:
- this week, weekly report, rewards, photos (IndexedDB, Face lock), "What QK has learned"
- lifelong record (`js/lifelog.js`), weak points, strength chart, volume, form score, 12-week consistency, body fat, training load, walk card

Also:
- PRs from the log (`js/bests.js`).
- A Monday report (`js/report.js:1-4`).
- Share text and a JSON backup (`js/done-ui.js:146-151`, `index.html:887-895`).

**Gap.**
- Richer than Hevy for a coached user.
- Missing:
  - a CSV export a user can open in a spreadsheet or move to another app
  - a "first monthly report" moment
- Moving data out is also a PDPL portability right ("structured and machine-readable", Art. 14; [DLA Piper](https://www.dlapiperdataprotection.com/?t=law&c=AE)).

**Fix (S).**
- "Export workouts (CSV)" and "Export food (CSV)" next to Backup.
- *User change:* their data is theirs, and it's one of the pieces needed for the privacy work in J.

---

## H. Reminders and habits

**Best apps.**
- **Oura** ties reminders to the user's data: a bedtime card an hour before a suggested window, after 2 weeks of data ([Oura](https://support.ouraring.com/hc/en-us/articles/360025445154-Bedtime-Guidance)).
- **Calm and Headspace** use a time the user picks ([Calm](https://support.calm.com/hc/en-us/articles/360008620774-How-to-Set-Reminders) *(snippet)*).
- **Trainerize** has habits with streaks and badges inside coaching ([Trainerize](https://www.trainerize.com/features/)).
- **Hevy** uses a forgiving weekly streak: one workout a week counts, and a missed week can be restored by back-dating ([Hevy help](https://help.hevyapp.com/hc/en-us/articles/34467766576279-How-to-Get-Your-Weekly-Streak-Back-in-the-Hevy-App) *(snippet)*).
- **Evidence:** the effect of a nudge fades over weeks. HeartSteps walking prompts started at +271 steps and declined ([PubMed](https://pubmed.ncbi.nlm.nih.gov/30192907/)). A wellbeing-app push made engagement within 24 h 3.9% more likely, also fading ([JMIR mHealth 2018](https://mhealth.jmir.org/2018/11/e10123/)). Reminders tailored to the person are one of the factors linked to better adherence ([JMIR 2022](https://jmir.org/2022/5/e35371/PDF)).

**Shred today.**
- **Training reminders:** an `.ics` calendar file, plus an in-app alert **only while the app is open** (`js/reminders.js:1-6`, `js/app.js:2245-2273`).
- **Native local notifications:** rest timer, meals at the person's usual times with quiet hours 23:00–08:00 (`js/mealremind.js:1-9`), and a daily habits reminder (`js/habits-ui.js:90-101`).
- **Push to a closed app** (check-in day, 3 quiet days, broadcasts) is built (`tools/push-checkins.mjs`), but `PUSH.vapidPublicKey` is empty on main (`js/cloud-config.js:13-15`).
- **Streaks and badges:** `store.streak` (`js/app.js:695`), badges from 3 to 365 days (`js/reward-loop.js:9`), weekly promise with a comeback card (`js/motivate.js:1-6`).
- **Habits** can only come from a coach (`js/habits.js:1-13`).

**Gaps.**
1. **No reminder on training days for a self-serve user.** Meals get a local notification and training doesn't. The calendar file only helps people who import it.
2. **A daily streak punishes rest days** for someone training 3 days a week. Shred's weekly promise (`motivate.js`) is the forgiving model; check which streak the done screen shows first.
3. No self-created habits.

**Fix (S).**
- Schedule a local notification on each chosen training day at the user's usual training time, reusing the `mealremind.js` scheduling and quiet hours.
- Stop after 2 ignored reminders in a row, and offer to move the day. This allows for fading effects.
- *User change:* the most direct nudge toward session 2 and session 3.

**Fix (S).** Lead the done screen and Home with "weeks kept" rather than a day streak for anyone training fewer than 5 days.

---

## I. Coach link and coach dashboard

**Best apps: Everfit, with Trainerize level with it.**
- Everfit: a "Download Client App" email with a magic link that opens the App Store and then logs in automatically ([Everfit help](https://help.everfit.io/en/articles/12381427-demo-client-experience-guideline)).
- Everfit coaches get check-in forms, voice-note messages, automations, payments, and a check-in dashboard with client status from 4 signals ([Everfit](https://www.everfit.io), [dashboard](https://help.everfit.io/en/articles/14495409-introducing-coach-check-in-dashboard-beta)).
- Trainerize: invite email with reminders on days 2 and 7, compliance tags, scheduled forms, and phased programmes delivered automatically ([Trainerize](https://www.trainerize.com/features/), [v6.2.1](https://www.trainerize.com/blog/new-features-added-to-trainerize-see-whats-new-in-version-6-2-1)).

**Shred today.**
- The client goes to Me → Your coach: email → 6-digit code → coach invite code (`index.html:858-868`, `js/app.js:2455-2481`). The card is hidden unless the cloud is set up (`js/app.js:2457`).
- Sync is numbers only: sets, check-ins, food totals, scores, habits and diet plan (`js/sync.js:1-5`).
- `coach.html` has "Needs you today", the week, messages, client filters (Inactive / Slipping / On track), broadcast, leaderboard and the squad lab (`coach.html:24-125`).
- The coach can assign a diet plan and habits.
- The coach **can't assign or edit training** or send **custom check-in forms**.
- The AI assistant Muhammad answers chat and hands sensitive topics to QK (`js/chatbot.js:1-13`).

**Gap.**
- The whole coach loop is off on main until the server is set up. Once it's on:
  - linking takes four steps against Everfit's one link
  - the coach can't change a client's training, which is the core of what a strength coach does
- The "Slipping" filter is a good match for Everfit's status dashboard.

**Fixes.**
- **M:** a coach invite link (`/join?code=…`) that pre-fills the invite code, so the client only enters their email code. *User change:* linking in one tap from WhatsApp.
- **L:** coach programme assignment, meaning a picker of the 20 programmes plus a day swap, written through `sync.js`. *User change:* QK can adjust a client's training without being in the room.
- **M, later:** custom check-in questions on the weekly check-in.

---

## J. Settings and privacy

**Best practice (Apple rules, PDPL).**
- **Apple 5.1.1(v):** an app that creates an account must offer account deletion inside the app, and deactivation alone "is insufficient" ([guidelines](https://developer.apple.com/app-store/review/guidelines/), [deletion guidance](https://developer.apple.com/support/offering-account-deletion-in-your-app/)).
- **Apple 5.1.3:** HealthKit data may not be used for advertising, and health data may not be stored in iCloud ([guidelines](https://developer.apple.com/app-store/review/guidelines/)).
- **UAE PDPL** gives rights to access, portability and erasure, with one month to respond. Health data held onshore also falls under Federal Law No. 2 of 2019, which restricts storing it outside the UAE ([DLA Piper](https://www.dlapiperdataprotection.com/?t=law&c=AE), [u.ae](https://u.ae/en/about-the-uae/digital-uae/data/data-protection-laws)).
- **Oura Circles** let the member choose exactly which scores to share ([Oura](https://ouraring.com/blog/introducing-oura-circles)).

**Shred today.**
- Settings sit at the bottom of Progress, behind the "Me" button (`index.html:30`, `index.html:769-910`): training days, Health, Name of Allah, profile and coach, "Make it yours", backup, diagnostics.
- Food targets live separately in the Nutrition fold (`index.html:222-253`).
- Data is on the phone. Cycle data is encrypted separately (`js/app.js:4383-4384`). Photos are in IndexedDB.
- There's no delete-all-data control, no privacy policy or terms link, and no consent screen beyond the camera line (`index.html:1270`).

**Gap.**
- Today, with no account, Apple's deletion rule doesn't strictly apply.
- But App Store review asks for a privacy policy URL for every app, and health apps get extra scrutiny.
- PDPL erasure applies as soon as anything reaches the server (the coach link).
- A user also has no single place to wipe the phone's data.

**Fixes.**
- **S:** "Delete all my data on this phone", with a typed confirm, that clears localStorage, IndexedDB and the encrypted cycle store. Plus a privacy-policy link in Settings and on the last onboarding screen. *User change:* clear control and trust.
- **M, before the coach link goes live:**
  - server-side delete through Supabase
  - a consent screen listing exactly what the coach will see (sync is numbers only, `js/sync.js:1-5`, so say so)
  - a check on where the Supabase project is hosted, given the UAE health-data law
  - *User change:* they know what the coach sees, and they can take it back.
- The privacy policy text itself is public-facing, so it goes through compliance-checker.

---

## K. What keeps people coming back after week two

**Best apps.**
- **MacroFactor:** the weekly check-in is a built-in reason to open the app each week ([MacroFactor help](https://help.macrofactorapp.com/en/articles/247-introduction-to-check-ins-and-coaching-modules)).
- **Hevy:** a feed of people you follow with likes and comments, plus a monthly report ([Hevy help](https://help.hevyapp.com/hc/en-us/articles/35688036014231-Hevy-App-Social-Guide-Connect-Follow-and-Share-Your-Workouts) *(snippet)*, [features](https://www.hevyapp.com/features/gym-progress/)). It claims 15M+ lifters ([App Store](https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350)).
- **Fitbod:** a per-muscle recovery map (0–100% over about 12 days) that also chooses the next workout ([Fitbod help](https://help.fitbod.me/hc/en-us/articles/360006269014-Muscle-Recovery) *(snippet)*).
- **WHOOP:** a Monday weekly performance assessment ([WHOOP](https://whoop.com/thelocker/new-weekly-performance-assessment) *(snippet)*).
- **Oura:** reports that unlock on a schedule, and Circles of up to 20 people ([Oura reports](https://support.ouraring.com/hc/en-us/articles/360046061373), [Circles](https://ouraring.com/blog/introducing-oura-circles)).
- **Future:** a human coach with weekly check-ins, and it dropped its AI coach in June 2026 to focus on human coaches ([Athletech](https://athletechnews.com/future-pulls-the-plug-on-ai-personal-training-commits-to-human-coaches/)).

**Shred today.**
- **Monthly refresh:** every 28 days `rollMonth` builds "Month N", rotating accessories and rep ranges and adding weak points, with a "Month N is ready" card (`js/app.js:2315-2335`, `js/refresh.js:1-10`).
- **Auto-adjusted days per week** with an undo (`js/app.js:2290-2300`).
- **Weekly loops:** the Monday report (`js/report.js`), the weigh-in check-in (`js/adapt.js`) and the hunger check (`js/app.js:5603-5605`).
- **Muhammad:** a 3-day tour, care follow-ups such as "How's the knee?" (`js/memory.js`, `js/care.js:1-9`), and local answers (`js/assist.js:1-8`).
- **Social and rewards:** a leaderboard with coach prizes (`js/leaderboard.js:1-3`), walking journeys (`js/walk-rewards.js`), badges.
- There's no end-of-programme step: blocks keep rolling. There are no friends or feed.

**Gaps.**
1. **Week 2 has no single "come back" moment.** The Monday report exists but arrives quietly. WHOOP and MacroFactor make the weekly moment the event.
2. **No month-1 milestone.** "Month 2 is ready" arrives with nothing showing what month 1 achieved.
3. **No small social circle.** The leaderboard is all clients ranked. Oura Circles and Hevy follows are small, chosen groups. For QK's audience a "training buddy" link fits better than a public feed.

**Fixes.**
- **S:** make the Monday report a full-screen moment the first time the app opens on Monday: 3 numbers, one pattern ("you trained 3 of 3 days and your squat went up 5 kg"), and one thing to do this week. Send it as a local notification on Monday morning. *User change:* a weekly reason to open the app, in week 2 when drop-off is steepest.
- **S:** a "Month 1 done" screen before "Month 2 is ready": sessions done, best lifts then vs now, photos side by side if any. *User change:* visible proof at the point many people quit.
- **M:** a training buddy, meaning pair with one friend through the coach server and see each other's "trained today" ticks only. *User change:* light accountability without a public feed. Needs the cloud.

---

## Top 10 changes, ranked by impact in the first two weeks

The ranking weights two things: how early in the journey the gap hits, and how directly it decides whether session 2 and session 3 happen. It's judgement, not measured. Nothing here has been tested with real users.

| # | Change | Effort | What it changes in weeks 1–2 | Section |
|---|---|---|---|---|
| 1 | **Start card on Home**: a full Today workout card with its own Start button at the top of Home on training days, and "Rest day" otherwise | S | One tap from opening the app to the first set, every day | B |
| 2 | **Training-day reminder**: a local notification at the usual time on each chosen day, stopping after 2 ignored | S | The direct nudge to session 2 and 3, which the app has for meals but not training | H |
| 3 | **Exercise videos** for the ~40 first-month exercises (QK, silent, loopable) | M | Beginners see the lift before trying it. Shared with the rehab #2 gap | C5 |
| 4 | **Monday report moment**: full screen on first open on Monday, plus a morning notification | S | A weekly reason to come back, in week 2 when drop-off is steepest | K |
| 5 | **"Learning your normal" on readiness** and a Connect Apple Health card on day 1–2 | S | The 14-day baseline starts on day 1, and users know why to keep the watch on | A3, E1 |
| 6 | **Rating on the done screen** (Too easy / Just right / Too hard, no second sheet) | S | A reliable signal for next week's weights, with one fewer tap | C6 |
| 7 | **One emergency-number module** used everywhere, both UAE numbers labelled | S | A safety fix: the same clear help wherever distress shows up | F |
| 8 | **Honest saving**: reword "Email, to save your plan", offer a backup after workout 1, and add "Delete all my data" and a privacy-policy link | S | No false sense the data is saved, and visible control | A1, J |
| 9 | **Hide dead-end buttons**: hide "Snap meal" while the photo server is off, and deploy the server when QK can | S → M | No broken first impression in Nutrition | D3 |
| 10 | **Lock-screen rest timer** (ActivityKit Live Activity) | M | The phone stays in a pocket between sets, as in Hevy and Strong | C3 |

**Just outside the top 10:**
- weeks-kept streak for anyone training under 5 days (H)
- weight read from Apple Health (E2)
- mood check-in and chart (F)
- CSV export (G)
- coach invite link and coach programme assignment (I), which matter once the cloud is live but don't affect a self-serve user in week 1

**Server-dependent items.** Photo logging, push, the coach link and a training buddy all need the server set-up QK still has to do (see `docs/SERVER-SETUP-CHECKLIST.md`). Items 1–8 work on the phone today.

---

## All sources (read 2026-12-06)

**Training and coaching:**
- [Fitbod: getting started](https://help.fitbod.me/hc/en-us/articles/30721771750039-Getting-Started-with-Fitbod-A-New-User-s-Guide)
- [Fitbod: muscle recovery](https://help.fitbod.me/hc/en-us/articles/360006269014-Muscle-Recovery)
- [Fitbod: how progression works](https://fitbod.me/blog/how-fitbods-ai-knows-exactly-when-you-should-lift-heavier-and-when-to-recover/)
- [Garage Gym Reviews: Fitbod review](https://www.garagegymreviews.com/fitbod-review)
- [Hevy: track workouts](https://www.hevyapp.com/features/track-workouts/)
- [Hevy: gym progress](https://www.hevyapp.com/features/gym-progress/)
- [Hevy: rest timer Live Activity](https://www.hevyapp.com/?p=10631)
- [Hevy: uninstall and reinstall](https://help.hevyapp.com/hc/en-us/articles/38223672272791-What-will-happen-to-my-information-if-I-uninstall-and-reinstall-the-Hevy-app)
- [Hevy Trainer explained](https://help.hevyapp.com/hc/en-us/articles/38385724273047-Hevy-Trainer-Explained-How-It-Builds-Your-Workout-Program)
- [Hevy: import and export](https://help.hevyapp.com/hc/en-us/articles/38001424401943-How-to-Import-Strong-App-CSV-Files-and-Export-Your-Data-in-Hevy)
- [Hevy: weekly streak](https://help.hevyapp.com/hc/en-us/articles/34467766576279-How-to-Get-Your-Weekly-Streak-Back-in-the-Hevy-App)
- [Hevy: social guide](https://help.hevyapp.com/hc/en-us/articles/35688036014231-Hevy-App-Social-Guide-Connect-Follow-and-Share-Your-Workouts)
- [Hevy on the App Store](https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350)
- [Strong on the App Store](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)
- [Everfit: client app Today](https://help.everfit.io/en/articles/3581190-client-app-today)
- [Everfit: client onboarding walkthrough](https://help.everfit.io/en/articles/5555389-onboarding-walkthrough-for-client)
- [Everfit: track a workout](https://help.everfit.io/en/articles/5829094-client-app-track-a-workout)
- [Everfit: demo client experience](https://help.everfit.io/en/articles/12381427-demo-client-experience-guideline)
- [Everfit: check-in dashboard](https://help.everfit.io/en/articles/14495409-introducing-coach-check-in-dashboard-beta)
- [Everfit](https://www.everfit.io)
- [Trainerize: features](https://www.trainerize.com/features/)
- [Trainerize v6.2.1](https://www.trainerize.com/blog/new-features-added-to-trainerize-see-whats-new-in-version-6-2-1)
- [Athletech: Future drops AI training](https://athletechnews.com/future-pulls-the-plug-on-ai-personal-training-commits-to-human-coaches/)
- [First Round Review: Duolingo A/B testing](https://review.firstround.com/the-tenets-of-a-b-testing-from-duolingos-master-growth-hacker/)

**Nutrition:**
- [Feastgood: MacroFactor walkthrough](https://feastgood.com/?p=41479)
- [MacroFactor: manual expenditure estimate](https://help.macrofactorapp.com/en/articles/70-set-a-manual-initial-expenditure-estimate)
- [MacroFactor: check-ins and coaching modules](https://help.macrofactorapp.com/en/articles/247-introduction-to-check-ins-and-coaching-modules)
- [MacroFactor](https://macrofactor.com/macrofactor/)
- [MacroFactor on the App Store](https://apps.apple.com/us/app/macrofactor-macro-tracker/id1553503471)
- [MyFitnessPal on the App Store](https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718)
- [MyFitnessPal Premium](https://www.myfitnesspal.com/premium)
- [MyFitnessPal Premium+](https://www.myfitnesspal.com/premium-plus)
- [MyFitnessPal: barcode moving to Premium](https://blog.myfitnesspal.com/barcode-scan-moving-to-myfitnesspal-premium/)
- [Cronometer Gold](https://cronometer.com/gold/)
- [Cronometer: data sources](https://support.cronometer.com/hc/en-us/articles/360018239472-data-sources)

**Recovery, wellbeing, rehab and reminders:**
- [Oura: Readiness Score](https://support.ouraring.com/hc/en-us/articles/360025589793-Readiness-Score)
- [Oura: baseline](https://support.ouraring.com/hc/en-us/articles/360058599753)
- [Oura: Apple Health](https://support.ouraring.com/hc/en-us/articles/360025438734)
- [Oura: Bedtime Guidance](https://support.ouraring.com/hc/en-us/articles/360025445154-Bedtime-Guidance)
- [Oura: reports](https://support.ouraring.com/hc/en-us/articles/360046061373)
- [Oura Circles](https://ouraring.com/blog/introducing-oura-circles)
- [Apple: Vitals app](https://support.apple.com/120142)
- [WHOOP: weekly performance assessment](https://whoop.com/thelocker/new-weekly-performance-assessment)
- [Headspace on the App Store](https://apps.apple.com/us/app/headspace-sleep-meditation/id493145008)
- [Headspace: mental health resources](https://www.headspace.com/mental-health-resources)
- [Appcues: Headspace onboarding](https://goodux.appcues.com/blog/headspaces-mindful-onboarding-sequence)
- [Calm: check-ins](https://support.calm.com/hc/en-us/articles/9699990936731-How-to-Use-Check-Ins)
- [Calm: Apple Health](https://support.calm.com/hc/en-us/articles/115005140814-Apple-Health)
- [Calm: reminders](https://support.calm.com/hc/en-us/articles/360008620774-How-to-Set-Reminders)
- [Hinge Health: exercise therapy](https://www.hingehealth.com/how-it-works/exercise-therapy/)
- [PhysiApp on the App Store](https://apps.apple.com/gb/app/physiapp/id1047722007)
- [HeartSteps study (PubMed)](https://pubmed.ncbi.nlm.nih.gov/30192907/)
- [JMIR mHealth 2018: push notifications](https://mhealth.jmir.org/2018/11/e10123/)
- [JMIR 2022: adherence factors](https://jmir.org/2022/5/e35371/PDF)

**Privacy and benchmarks:**
- [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [Apple: offering account deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app/)
- [DLA Piper: UAE data protection](https://www.dlapiperdataprotection.com/?t=law&c=AE)
- [u.ae: data protection laws](https://u.ae/en/about-the-uae/digital-uae/data/data-protection-laws)
- [Business of Apps: health and fitness benchmarks](https://businessofapps.com/data/health-fitness-app-benchmarks)
- [Kidman et al., JMIR 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11694054/)
