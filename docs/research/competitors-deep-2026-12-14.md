# How the leading apps actually work, function by function, and where Shred stands

Date: 14 December 2026. Follows `competitors-2026-12.md` (prices, UAE rules) and `adaptive-audit-2026-12-13.md` (Shred's own scores). This file does not repeat those; it looks at the **logic** inside each leader.

## How to read this file

- Every fact about another company has a link beside it. Sources are the companies' own help pages, manuals, white papers, regulator records and published studies, read on 14 December 2026.
- **"Not published"** means the company keeps that part of its method private. Nothing here is guessed.
- Some pages refused automated reading (WHOOP's blog, Fitbod's and RP's help centres). For those, the facts come from the search engine's excerpt of the same page, and the line is marked **(excerpt)**. Check the page by hand before quoting it in public.
- What Shred does is taken from the code and the 13 December audit. Four modules were added on 14 December and are in the working folder but not yet committed: `js/bodyload.js` (Body stress), `js/energy.js` (energy balance), `js/brain-outcomes.js` (did the change help?), `js/measure-quality.js` (camera quality label). None of the four has been tested on real users.
- Gap score: **Behind / Level / Ahead**, with the reason.
- The open decision D-013 (is the rehab area a medical device?) is not settled by this research. Sections 8 and 12 bear on it.

## Price and hardware at a glance

| App | Needs its own hardware? | Price | Source |
|---|---|---|---|
| WHOOP | Yes, WHOOP strap | USD 199–359 a year; blood test USD 199 each (US) | `competitors-2026-12.md`; [Fierce Healthcare](https://www.fiercehealthcare.com/health-tech/whoop-expands-advanced-labs-offering-non-members-adds-grails-multi-cancer-detection) |
| Oura | Yes, ring | Ring AED 1,599–1,999 plus about AED 30 a month | `competitors-2026-12.md` |
| Garmin | Yes, Garmin watch | Price not checked | — |
| Apple | Yes, Apple Watch | Price not checked; features are part of watchOS | [Apple](https://support.apple.com/120142) |
| Fitbit / Google | Yes, Fitbit or Pixel Watch | Google Health Premium USD 9.99 a month | [Google Store](https://store.google.com/magazine/personal_health_coach) |
| Samsung | Yes, Galaxy Watch or Ring | Price not checked | [Samsung UAE](https://www.samsung.com/ae/support/mobile-devices/how-to-check-energy-score-with-the-galaxy-ring/) |
| Fitbod | No | AED 49.99–59.99 a month (UAE) | `competitors-2026-12.md` |
| Juggernaut AI | No | USD 34.99 a month | [App Store](https://apps.apple.com/us/app/juggernautai/id1515756471) |
| RP Hypertrophy | No | USD 34.99 a month, 299.99 a year | [App Store](https://apps.apple.com/us/app/rp-hypertrophy/id1555614554) |
| Dr. Muscle | No | USD 48.99 a month, 399.99 a year | [App Store](https://apps.apple.com/us/app/id1073943857) |
| MacroFactor (food) and MacroFactor Workouts | No | USD 11.99 a month, 71.99 a year each | [App Store](https://apps.apple.com/us/app/6737156524) |
| MyFitnessPal | No | AED 36.99 a month (UAE); Premium+ about USD 99.99 a year (third-party figure) | `competitors-2026-12.md`; [MyFitnessPal](https://www.myfitnesspal.com/premium-plus) |
| Carbon | No | Sources disagree (USD 9.99–14.99 a month) | [App Store](https://apps.apple.com/app/id1437820611) |
| Natural Cycles | Thermometer, NC° Band, Oura, Apple Watch, WHOOP or Garmin | Price not found | [Natural Cycles](https://www.naturalcycles.com/devices/nc-band) |
| Function Health | No (blood draw at a lab) | USD 365 a year | [Function](https://www.functionhealth.com/article/function365) |
| Future | Reviews say an Apple Watch is used | About USD 199 a month (review sites) | [Front Desk Review](https://frontdeskreview.com/software/fitness-apps/future/) |
| Hinge, Sword, Kemtai | Tablet/sensor kits or phone camera | Sold to employers and clinics | `competitors-2026-12.md` |

---

## 1. Daily readiness and stress score

### What the leaders do and how

| App and score | Inputs | Method, as far as published | When it updates | Source |
|---|---|---|---|---|
| **WHOOP Recovery** (0–100%; red 0–33, yellow 34–66, green 67–100) | Resting heart rate, HRV, breathing rate, sleep, skin temperature, blood oxygen | Compared with the person's own baseline. WHOOP says HRV has by far the biggest influence **(excerpt)**. Weights and formula: **not published** | Once, on waking; fixed for the day | [WHOOP developer docs](https://developer.whoop.com/docs/whoop-101); [WHOOP](https://www.whoop.com/thelocker/how-does-whoop-recovery-work-101) |
| **WHOOP Strain** (0–21) | Heart-rate load and muscular load (weights, reps, sets if logged) | Not linear: 16 to 17 takes more than 4 to 5. Relative to the person's own fitness. HRV is not an input. Formula: **not published** | All day | [WHOOP developer docs](https://developer.whoop.com/docs/whoop-101); [WHOOP](https://www.whoop.com/thelocker/ask-us-anything-strain/) |
| **WHOOP Stress Monitor** (0–3) | Heart rate and HRV in the moment, plus motion to rule out exercise | Compared with a 14-day baseline **(excerpt)**. Mapping to 0–3: **not published** | Live | [WHOOP](https://www.whoop.com/de/en/the-data/) |
| **WHOOP Sleep need** | Sleep debt and the previous day's activity | Formula: **not published** | Daily | [WHOOP developer docs](https://developer.whoop.com/docs/whoop-101) |
| **Oura Readiness** (0–100; 85+ optimal, 70–84 good, 60–69 fair, under 60 pay attention) | HRV balance (about a two-week baseline), resting heart rate, time in recovery, sleep, body temperature, breathing rate | Mixes short- and long-term measures; adjusts for menstrual cycle and pregnancy; works from day one with whatever is available. Weights: **not published** | Morning | [Oura](https://support.ouraring.com/hc/en-us/articles/360025589793-Readiness-Score) |
| **Oura Daytime Stress** | Heart rate, HRV, motion, skin temperature | Only when awake and fairly still; measures body arousal, not mental stress; learns the person's baseline. Thresholds: **not published** | Through the day | [Oura](https://ouraring.com/blog/inside-the-ring-daytime-stress/) |
| **Oura Resilience** (limited → exceptional) | Daytime stress load, daytime recovery, night recovery | 14-day rolling balance; needs 5 full days in the last 14, and 10 days for a new user | Daily | [Oura](https://support.ouraring.com/hc/articles/25358829055251) |
| **Oura Symptom Radar** (no / minor / major signs) | Temperature, breathing rate, resting heart rate, HRV | Deviation from baseline; needs 7 nights in the last 14; came out of a UCSF study. Cut-offs: **not published** | Morning | [Oura](https://ouraring.com/blog/inside-the-ring-symptom-radar/) |
| **Garmin Body Battery** (5–100) | HRV, stress level, sleep quality, activity | Firstbeat engine: stress and activity drain, rest and sleep charge. Weights: **not published** | Continuous | [Garmin manual](https://www8.garmin.com/manuals/webhelp/GUID-0F89E6A5-EC1C-4382-964E-27DC4B5FC932/EN-US/GUID-87E1392B-2C55-40B7-A1FF-3AB9252DA0A0.html); [Garmin](https://www.garmin.com/en-US/blog/fitness/body-battery/) |
| **Garmin HRV status** | Overnight HRV | 7-day average against a personal range built from three weeks of sleep data: balanced, unbalanced, low; "poor" is judged against age norms | Daily | [Garmin manual](https://www8.garmin.com/manuals/webhelp/marqadventurer/EN-US/GUID-9282196F-D969-404D-B678-F48A13D8D0CB.html) |
| **Garmin Training Readiness** (1–100) | Last night's sleep score, recovery time, HRV status, acute load, 3 nights of sleep history, 3 days of stress history | Weights: **not published** | Through the day | [Garmin manual](https://www8.garmin.com/manuals/webhelp/GUID-31D23DBB-57C2-4DF7-A0C9-8D1A00AB4BE7/EN-US/GUID-C21BE0C8-A08E-4DA1-B6C6-2E0E2DDDB372.html) |
| **Apple Vitals** | Overnight heart rate, breathing rate, wrist temperature, blood oxygen, sleep length (HRV on the newest watches) | No score. A "typical range" per measure after 7 nights; an alert when **two or more** are outside it | Morning | [Apple](https://support.apple.com/120142) |
| **Apple Sleep Score** | Sleep length (50 points), bedtime consistency over 13 nights (30), interruptions (20) | Point split is published; the rules inside each part are not | Morning | [Apple](https://support.apple.com/en-is/guide/watch/apded441a669/watchos) |
| **Fitbit Daily Readiness** | HRV, resting heart rate, sleep (activity was dropped in the newer version) | Against a personal baseline; 4 days to start, two weeks recommended. Weights: **not published** | Morning | [Google](https://support.google.com/googlehealth/answer/14236710) |
| **Fitbit Stress Management Score** (1–100) | Responsiveness (heart rate, HRV, skin signal), exertion balance, sleep patterns | Once a day after waking. Weights: **not published** | Morning | [Google](https://support.google.com/fitbit/answer/14237928) |
| **Fitbit Body Response** (Sense 2) | Continuous skin-sweat sensor, heart rate, HRV, skin temperature | A classical machine-learning model trained on a staged interview-and-maths stress test; one-month baseline; switched off during exercise; cannot tell stress from excitement | Live | [Google](https://blog.google/products/fitbit/how-we-trained-fitbits-body-response-feature-to-detect-stress/) |
| **Samsung Energy Score** | Sleep, previous day's activity, sleeping heart rate and HRV | Recent values against long-term trend; weights set with age and sex. Formula: **not published** | Morning | [Samsung UAE](https://www.samsung.com/ae/support/mobile-devices/how-to-check-energy-score-with-the-galaxy-ring/); [University of Georgia](https://coe.uga.edu/news/2024-07-samsung-electronics-uga-to-develop-new-digital-health-experience/) |

**The one method that is published in detail: Firstbeat (inside Garmin).** The 2014 white paper says the engine takes beat-to-beat heart data, removes faulty beats, and works out second-by-second HRV, breathing rate (derived from the heartbeat) and oxygen use. It cuts the day into steady stretches and labels each one. Over 30% of the person's maximum oxygen use is "physical activity"; 20–30% is "daily activity". Otherwise, a low heart rate with high HRV is "recovery", and a raised heart rate with HRV below the person's resting level and breathing slow for that heart rate is "stress". Everything is scaled to the individual. The paper reports correlations of 0.40–0.50 with cortisol measures and says the method was built on more than 100,000 field recordings. [Firstbeat white paper](https://www.firstbeat.com/wp-content/uploads/2015/10/Stress-and-recovery_white-paper_20145.pdf)

### Evidence they publish

- **WHOOP sleep vs a sleep lab:** 12 adults, 86 sleeps. Sleep/wake agreement 89%, but it caught only 51% of wake time. [Miller 2020](https://pubmed.ncbi.nlm.nih.gov/32713257/). Heart rate and HRV vs ECG: 6 young adults. [Bellenger 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8160717)
- **Oura sleep stages vs a sleep lab:** 35 adults, one night; sensitivity 76–79.5%. The study was funded by Oura and run at Brigham and Women's Hospital. [Sensors 2024](https://pubmed.ncbi.nlm.nih.gov/39460013/)
- **Oura illness signs:** the TemPredict study, 63,153 people: sensitivity 82%, specificity 63% (cited in `body-load-evidence-2026-12-14.md`, [DOI](https://doi.org/10.1038/s41598-022-07314-0)).
- **Oura Daytime Stress:** Oura says it was "validated against other well-established solutions" and user surveys. No numbers or study are given. [Oura](https://ouraring.com/blog/inside-the-ring-daytime-stress/)
- **Fitbit Body Response:** a one-week real-life test is described; no sample size or accuracy figure. [Google](https://blog.google/products/fitbit/how-we-trained-fitbits-body-response-feature-to-detect-stress/)
- **Garmin:** a reviewer notes that no study has tested the daily suggested workouts, recovery time or training load. [the5krunner](https://the5krunner.com/garmin-features/training/daily-suggested-workouts/)

**The important pattern:** the leaders publish how accurate their **sensors** are. None of the sources found shows that acting on the **score** (training lighter on a red day) gives a better result. That is an open field.

### What Shred does

- **Body stress (0–100)**, each morning. Watch version: HRV 40% (half last night, half the 7-night trend), resting heart rate 30%, short sleep 20%, wrist temperature 10% (only when 0.3 °C or more above normal). Each is measured against the person's own 28-day baseline (at least 14 nights). A missing part is left out, never counted as zero.
- **No-watch version:** the same score from the morning check-in against the person's own usual (7 or more check-ins).
- It is named and worded as body strain, not mental stress, and every weight is marked research / convention / our judgement in `body-load-evidence-2026-12-14.md`.
- The daily brain then adjusts the plan with clear rules, and `brain-outcomes.js` now records in the background whether each change went well.

### Gap score: **Behind**

- **Behind** on data: leaders measure all day and night with their own sensors and have millions of users' data. Shred reads Apple Health only.
- **Level** on logic: own-baseline scoring and a 7-day HRV trend are the same ideas Garmin and Oura use.
- **Ahead** on two points: the method and weights are written down in full (every leader keeps weights private), and there is a version for people with no watch.

### To get ahead

1. Prove the decision, not the sensor: use the outcome record to show, on real clients, that a "lighter day" leads to a better next session or better attendance than carrying on. No leader was found to publish this.
2. Read WHOOP, Oura and Garmin data so Shred sits on top of their sensors instead of competing with them.
3. Copy Apple's "two or more measures out of range" rule as a cross-check before calling a day high.

---

## 2. Training progression and deloads

### What the leaders do and how

| App | Logic | Source |
|---|---|---|
| **Fitbod** | Each muscle group has a recovery figure of 0–100% from recent logged work; this steers exercise choice. Load or reps go up when sets are finished comfortably and ease when you struggle. Alternates heavier and lighter days. Recovery formula and "mStrength" calculation: **not published** **(excerpt)** | [Fitbod help](https://help.fitbod.me/hc/en-us/articles/360004429814-How-Fitbod-Creates-Your-Workout); [Fitbod](https://fitbod.me/blog/fitbod-algorithm) |
| **RP Hypertrophy** | Weight rises a few per cent a week; if the next plate jump is too big it adds a rep per set instead. After each session the lifter rates **pump, soreness and workload**. Weak pump, little soreness, "easy" → more sets next time. Strong pump, soreness that blocks recovery, "too much" → fewer. Middling → no change. Lifter can override. A cycle of about 4–6 weeks ends in a deload (reviewer's description). Exact rules: **not published** **(excerpt)** | [RP help](https://help.rpstrength.com/hc/en-us/articles/32600173777815-How-does-the-app-determine-when-to-add-weight-reps-and-sets); [Dr. Muscle review (a rival)](https://dr-muscle.com/rp-hypertrophy-app-review/) |
| **Juggernaut AI** | Powerlifting plans built on individual "volume landmarks"; adapts to daily check-ins. A user review says the readiness cap is not always applied to warm-ups. Rules: **not published** | [App Store](https://apps.apple.com/nz/app/juggernautai/id1515756471) |
| **Dr. Muscle** | Predicts the next load from logged performance; varies load and reps every session (daily undulating); uses reps in reserve; rest-pause sets; **suggests a deload when strength goes down**, or on request. Its "59% faster" claim is its own marketing | [Dr. Muscle](https://dr-muscle.com/what-makes-dr-muscle-different/); [App Store](https://apps.apple.com/us/app/id1073943857) |
| **MacroFactor Workouts** (launched January 2026) | Says plainly its progression is **rule-based, not generative AI**; widens a rep range when useful; offers static, linear, reverse and undulating rep schemes; tracks reps in reserve | [MacroFactor](https://macrofactor.com/workouts/); [MacroFactor news](https://macrofactor.com/mm-jan-2026/) |
| **WHOOP Strength Trainer** | Logged weights, reps and sets add "muscular load" to Strain | [WHOOP](https://www.whoop.com/thelocker/ask-us-anything-strain/) |
| **Apple Training Load** | Effort rating 1–10 per workout (automatic for cardio, hand-set otherwise) combined with duration; last 7 days compared with the previous 28; five bands from "well below" to "well above". A reviewer found the automatic rating was almost always 7 | [Apple](https://support.apple.com/guide/watch/apde4c07a6cf); [DC Rainmaker](https://dcrainmaker.com/2024/07/apples-training-load-vitals-watchos11.html) |

### Evidence they publish

No published trial was found showing that any of these apps' automatic progression gives better strength or muscle gain than a standard plan. Their evidence is the general training research plus their own marketing.

### What Shred does

Rule-based progression from logged sets, reps in reserve and (where used) camera speed and form; audit score 4/5. Deload and comeback logic scored 3/5: four separate triggers, and the ramp is convention. One rule now stops "lighter" and "+1 set" appearing on the same day. A human coach can override.

### Gap score: **Level**

Shred's rules are of the same kind as RP's, Dr. Muscle's and MacroFactor's, and it adds a coach. It is behind RP on one thing: RP adjusts **volume** from pump, soreness and workload, a richer signal than Shred's two session ratings. The camera "bar speed" is really wrist speed and must not be sold as bar speed.

### To get ahead

1. Merge the four deload triggers into one owner, and add a performance-drop trigger like Dr. Muscle's.
2. Add a volume rule driven by soreness and session feel (the RP idea), with the coach able to see why sets changed.
3. Back-test the progression on real logs: how often did the suggested load get completed at the target reps in reserve? Publish that number. Nobody else does.

---

## 3. Running plans

### What the leaders do and how

| App | Logic | Source |
|---|---|---|
| **Runna** (bought by Strava) | **Pace Insights:** after sessions with pace targets, it proposes new pace targets; the plan's structure stays the same and nothing changes until the runner accepts. **Plan Realignment:** appears after more than three missed workouts or a missed week; choices are to skip or move the missed work; cannot be undone. **Mileage Insights:** may ease upcoming runs after a skipped long run. **"Not Feeling 100%":** adapts sessions when unwell | [Runna: Pace Insights](https://support.runna.com/en/articles/14656203-what-are-pace-insights-and-how-do-they-work); [Runna: Realignment](https://support.runna.com/en/articles/10026375-how-to-use-the-plan-realignment-feature); [Runna: Mileage](https://support.runna.com/en/articles/18492149-runna-labs-what-are-mileage-insights); [Runna: unwell](https://intercom.help/runna/en/articles/12809806-feeling-unwell-how-to-adapt-your-training-plan); [Strava](https://communityhub.strava.com/announcements-91/big-news-strava-is-acquiring-runna-9518) |
| **TrainingPeaks** | Each session gets a stress score. **Fitness** is a long weighted average of daily scores (42 days is the usual setting), **Fatigue** a short one (7 days), **Form** = Fitness minus Fatigue. TrainingPeaks itself says Form is not a predictor of performance | [TrainingPeaks](https://www.trainingpeaks.com/coach-blog/a-coachs-guide-to-atl-ctl-tsb/); [TrainingPeaks help](https://help.trainingpeaks.com/hc/en-us/articles/204071764) |
| **Strava Fitness & Freshness** | The same family of model (Banister's 1975 impulse-response model). Load comes from power; without power, from heart rate or a perceived-effort rating, matched to the athlete's own power-to-effort relationship once 10 rides have both. Constants: **not published** | [Strava](https://support.strava.com/en-us/articles/15402032-how-fitness-freshness-is-calculated) |
| **Strava Athlete Intelligence** | Text summary after each activity that takes past efforts and elevation into account | [TechRadar](https://techradar.com/health-fitness/i-used-stravas-new-athlete-intelligence-ai-feature-for-a-week-heres-what-happened) |
| **Garmin Daily Suggested Workouts** | Uses training status, load and load focus, VO2 max, recovery time, sleep, recent workouts and thresholds; needs a week of recorded runs first; an event plan takes priority | [Garmin](https://www.garmin.com/en-GB/blog/introducing-garmins-daily-workout-suggestions-for-runners/); [Garmin manual](https://www8.garmin.com/manuals/webhelp/GUID-D3621248-CC5B-4F04-B004-6F6FD9FDFEB0/EN-US/GUID-AFECC098-0B34-4913-9944-66E8DAF64039.html) |

### Evidence they publish

The fitness/fatigue model is decades-old sports science; none of these companies was found to publish a trial of its own plan-adapting logic.

### What Shred does

Plans from a pace test, the longest run in 30 days, cadence and the event date; audit score 3/5; little re-checking against logged runs. A rolling run week was agreed on 13 December.

### Gap score: **Behind**

Runna re-checks pace after every paced run and handles missed weeks and illness. TrainingPeaks and Strava track load over six weeks. Shred does neither yet.

### To get ahead

1. Pace re-check after each paced run, offered to the runner (and the coach) to accept, as Runna does.
2. A simple load record (7 days against 28, like Apple, or fitness minus fatigue) that feeds the daily brain, so running and lifting load are counted together. None of the running apps counts gym work properly; Shred can.
3. A missed-week rule and an "unwell" rule that tie into Body stress.

---

## 4. Calorie and expenditure adaptation

### What the leaders do and how

**MacroFactor (expenditure algorithm v3)** is the leader and publishes the most. [MacroFactor](https://macrofactor.com/expenditure-v3/)

- **Principle:** energy balance. Daily burn is worked back from logged intake and the change in trend weight.
- **Inputs:** weigh-ins and food logs. v3 also estimates intake on days not logged.
- **What changed in v3:** it treats gaining and losing the same way (the older versions gave figures 0–130 kcal a day too high for most people); daily updates are about 35% smaller; real trends are picked up 1–5 days sooner; reversals 2–4 days sooner.
- **Missing data:** v2 paused at two or more missing days a week; v3 pauses only above three. Its guesses for unlogged days are off by about 13% on average, with over 90% of errors under 30%.
- **Accuracy claims:** about 10% more accurate than v2; weekly weight-change predictions about 15% better. These come from the company's own tests, the author's own three years of data and simulations. **No independent validation.**
- **Not published:** how trend weight is computed, and the core maths. The author says he will not give more detail.

**Carbon Diet Coach:** a weekly check-in (weight, hunger, how you feel, adherence) decides whether to hold, lower or raise calories; if you report not sticking to the plan it keeps targets the same. Rules: **not published**. [Carbon](https://web.joincarbon.com/); [App Store](https://apps.apple.com/app/id1437820611)

**Noom:** a behaviour programme more than an algorithm. Its main published study looked back at 35,921 users: 77.9% reported weight loss over a median 267 days, and those who logged more did better. It had no comparison group. [Chin 2016, Scientific Reports](https://pmc.ncbi.nlm.nih.gov/articles/PMC5098151)

### What Shred does

- Until 13 December: weekly calories from the weight trend only (audit 3/5, "not MacroFactor-style").
- New on 14 December, `js/energy.js`: burn = average intake − (trend-weight change × 7,700 kcal per kg), over 14–28 days. Trend weight is a weighted straight-line fit with a 14-day half-life. Days marked "I didn't log everything" are excluded. With thin data the figure is blended with the formula estimate and shown with a range. Outside 900–6,000 kcal it is treated as unknown.

### Gap score: **Behind, with the design gap now closed**

The new module uses the same principle as MacroFactor and is more open about its maths and its uncertainty. But MacroFactor has years of tuning on real users and guesses unlogged days; Shred's has only unit tests. Until it is back-tested, the "do not say like MacroFactor" rule stands.

### To get ahead

1. Back-test on the private-test clients: predicted against actual weight change at 2 and 4 weeks. MacroFactor's own figure to beat is its claimed 15% improvement in weekly error, which is internal only. An honest published error would be a first.
2. Handle unlogged days by estimate rather than exclusion once there is data to check it.
3. Use the coach: flag to the coach when the estimate and the formula disagree widely.

---

## 5. Food logging

### What the leaders do and how

| App | Logic | Source |
|---|---|---|
| **MyFitnessPal** | Premium: Meal Scan (photo), barcode scan, Voice Log (speech to text, then suggested matches). Premium+: meal planner and a "Blue Check" set of checked foods | [MyFitnessPal release](https://markets.financialcontent.com/woonsocketcall/article/gnwcq-2026-2-24-myfitnesspal-debuts-its-2026-winter-release); [MyFitnessPal](https://blog.myfitnesspal.com/meal-scan/) |
| **Cronometer** | Generic foods come from lab-analysed national databases (USDA, NCCDB and others); branded foods from labels; each entry shows its source; user submissions are checked by staff | [Cronometer](https://support.cronometer.com/hc/en-us/articles/360018239472-data-sources) |
| **MacroFactor** | Photo, describe, speak, barcode and label scan; describes its database as verified (third-party reviews) | [App Store](https://apps.apple.com/app/id1553503471) |

**Evidence:** no independent accuracy study of photo logging was found for any of them. MyFitnessPal's "most accurate serving sizes" is its own claim. [App Store](https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718)

### What Shred does

Food plan, exclusions and food memory score 4/5. The database is smaller but strong on South Asian and halal food, with regional Pakistani dishes researched (`pk-regional-foods-2026-12-10.md`). Urdu throughout. No barcode or photo logging was noted in the audit.

### Gap score: **Behind on breadth and speed of logging; Ahead for desi and halal food and Urdu**

### To get ahead

1. Do not chase database size. Own the niche: a dietitian-checked set of the 300 most-eaten desi dishes with home-cooking portions (katori, roti size), each showing its source the way Cronometer does.
2. Add voice logging in Urdu and Roman Urdu; none of the leaders offers it (MyFitnessPal lists no Urdu, `competitors-2026-12.md`).
3. Test and publish: weigh 50 real home-cooked dishes and report how far the app's figure is from the weighed one.

---

## 6. Cycle prediction

### What the leaders do and how

| App | Logic | Evidence and status | Source |
|---|---|---|---|
| **Natural Cycles** | Overnight or waking temperature feeds an algorithm that finds ovulation and gives a daily fertile / not-fertile status | The only one with a full regulatory record. FDA granted it in 2018 on a study of 15,570 women: typical-use failure 6.5 pregnancies per 100 woman-years; perfect-use about 1. Later clearances: Oura (2021), Apple Watch (2023), a pre-agreed plan for algorithm changes (2024), and a new algorithm (2026). Inner workings: **not published** | [FDA record](https://fda.innolitics.com/device/DEN170052); [Berglund Scherwitzl 2017](https://pubmed.ncbi.nlm.nih.gov/28882680/); [Contemporary OB/GYN](https://www.contemporaryobgyn.net/view/natural-cycles-receives-fda-clearance-for-ai-powered-fertility-algorithm) |
| **Clue** | Period dates only. Its contraceptive mode uses Bayesian modelling (the algorithm was bought from "Dot") and shows a high-risk window | FDA clearance K193330 (2021) after a year-long trial of over 700 women; only for ages 18–45 with regular cycles; company figures 92% typical, 97% perfect use | [TechCrunch](https://techcrunch.com/2021/03/01/clue-gets-fda-clearance-to-launch-a-digital-contraceptive/); [FDA record](https://fda.innolitics.com/device/K193330) |
| **Flo** | Described by its contractor as a neural network that cut error on irregular cycles from 5.6 to 2.6 days | No peer-reviewed study of Flo's own predictions was found. Its "90% say it is accurate" is a user survey. An independent study of 10 period apps found they gave conflicting dates | [InData Labs](https://indatalabs.com/resources/neural-network-implementation-in-healthcare-app); [Flo](https://flo.health/flo-accuracy); [UCL](https://discovery-pp.ucl.ac.uk/10136716/1/Harper_Period%20tracker%20applications-%20What%20menstrual%20cycle%20information%20are%20they%20giving%20women_VoR.pdf) |
| **Oura** | Ovulation from body signals | 1,155 cycles from 964 people: found 96.4% of ovulations, average error 1.26 days against 3.44 for the calendar method. Written by Oura staff | [JMIR 2025](https://www.jmir.org/2025/1/e60667) |
| **Apple** | Wrist temperature for looking-back ovulation estimates and next-period prediction | Apple-funded study in Human Reproduction, 2025 | [Wang 2025](https://doi.org/10.1093/humrep/deaf005) |

### What Shred does

Period-date estimate from confirmed period starts; 83.5% of real start dates fell inside its range on a held-out dataset (the only Shred feature tested on real data). The sensor-based version is switched off. No ovulation, fertility or contraception claims. Cycle details never reach the coach. The cramps card offers "keep / easier / skip" and changes nothing until she taps.

### Gap score: **Level on period dates; Behind on ovulation, by choice**

Shred's date estimate has a real held-out test, which Flo does not publish. It is not in the same category as Natural Cycles or Clue's contraceptive mode and should not try to be: that route is a medical device.

### To get ahead

1. Write up the 83.5% test properly (dataset, method, what "inside the range" means, how wide the range is) so it can be shown to a clinician or a store reviewer.
2. Stay out of fertility. The lead Shred can own is **cycle tied to training and food**, with privacy from the coach. No leader was found doing that with a human coach in the loop.
3. If the sensor version is ever switched on, test it against LH tests the way Oura did before saying anything.

---

## 7. Bloods to plan

### What the leaders do and how

| App | Logic | Source |
|---|---|---|
| **Function Health** | Yearly draw of 100+ tests with a mid-year retest of 60+; a clinician-reviewed plan; USD 365 a year | [Function](https://www.functionhealth.com/article/function365); [Athletech News](https://athletechnews.com/function-superpower-lawsuit-lab-testing/) |
| **InsideTracker** | "Optimal zones" per marker set by age, sex and activity, drawn from published studies and its own database; a biological-age score from 17 markers (men) or 13 (women); an action plan of food, exercise, supplement and lifestyle steps, 3–5 at a time. Algorithm: **not published** | [InsideTracker](https://blog.insidetracker.com/optimal-zones-versus-innerage); [InsideTracker](https://blog.insidetracker.com/your-optimal-zones-new-and-improved) |
| **WHOOP Advanced Labs** | 65 markers at Quest; each test ordered and reviewed by a licensed clinician; results sit beside strap data. USD 199 a test in the US; AED 733 in the UAE | [Quest](https://newsroom.questdiagnostics.com/2025-09-30-WHOOP-Launches-Clinician-Reviewed-Advanced-Labs,-Unlocking-a-Comprehensive-View-of-Human-Health); `competitors-2026-12.md` |
| **WHOOP Healthspan** | "WHOOP Age" from six months of sleep, activity and fitness data against public-health guidelines; "Pace of Aging" from the last 30 days; updates weekly; needs 21 recoveries in 31 days. WHOOP calls it wellness-only | [WHOOP](https://www.whoop.com/thelocker/healthspan); [WHOOP](https://www.whoop.com/thelocker/how-healthspan-on-whoop-helps-you-optimize-longevity) |
| **ZOE** (food from blood and gut tests) | Randomised trial, 347 people, 18 weeks: the personalised plan beat generic advice on weight and triglycerides; LDL cholesterol did not change significantly | [Nature Medicine 2024](https://www.nature.com/articles/s41591-024-02951-6) |

**Evidence:** InsideTracker's "60% lowered their InnerAge" is a company figure. No trial was found showing Function's or WHOOP's blood plans improve health outcomes.

### What Shred does

The user uploads results; the lab's own range is required; confirmed medicines are taken into account; supplement doses are suggested only for people with no declared condition or medicine; no iron advice; audit score 3/5 (inputs are rare; doses need a pharmacist).

### Gap score: **Behind on getting the blood drawn; Level on using the result**

The leaders own the lab logistics and a clinician's signature. Shred's rules are careful, but nobody qualified has signed them.

### To get ahead

1. Do not build a lab. Partner with a UAE lab (the earlier file lists Aden and Unilabs) so a result arrives in the app with its range.
2. Get the pharmacist and a doctor to sign the rule table, and show "reviewed by" in the app.
3. Shred's real edge: the result changes **training and food** the same week, with the coach seeing it if the client allows. Function and InsideTracker hand over a list of habits and stop there.

---

## 8. Rehab and camera movement checks

### What the leaders do and how

| App | Logic | Evidence and status | Source |
|---|---|---|---|
| **Hinge Health** | TrueMotion: a 3D model on the phone camera reading 100+ body landmarks, built to cope with camera angle and with body parts out of shot; paired with a clinical care team. Enso is a separate nerve-stimulation device | Enso is FDA-cleared, with a 36-patient randomised pilot (pain down 54.7% vs 25.3%). TrueMotion's accuracy figures are Hinge's own benchmark; no independent test was found | [Hinge](https://www.hingehealth.com/resources/articles/truemotion-turning-a-phone-camera-into-a-3d-motion-lab/); [Hinge engineering](https://rnd.hingehealth.com/blog/seeing-what-isnt-there-3d-pose-estimation); [Hinge press release](https://www.hingehealth.com/resources/press-releases/hinge-health-enso-musculoskeletal-wearable-clinical-study-nov-2021/) |
| **Sword Health** | Thrive: tablet with wide-angle cameras or motion sensors; "Phoenix" AI talks the member through the session; a physical therapist oversees | Calls its products "FDA-listed" (a registration, not a clearance). An independent 2024 review of eight virtual programmes found clinically meaningful gains and placed Sword among those that can stand in for in-person therapy for many conditions | [Sword](https://swordhealth.com/articles/introducing-phoenix); [Sword](https://swordhealth.com/solutions/thrive); [Peterson Health Technology Institute](https://phti.org/wp-content/uploads/sites/3/2024/06/PHTI-Virtual-MSK-Solutions-Assessment-Report-v1.0.pdf) |
| **Kemtai** | Phone or laptop camera; says it tracks 111 (elsewhere 113) body points | Says a peer-reviewed study compared it with a Vicon motion lab, and quotes a 2 cm average difference; the paper is not named. A hospital report describes a test on healthy adults: 12 points, 11 movements. Claims FDA-listed and CE-marked | [Kemtai](https://kemtai.com/our-computer-vision/); [Kemtai FAQ](https://eu.kemtai.com/faqs/); [ALYN Hospital](https://alyn.org/Kemtai-more-info) |

A 2025 systematic review notes how few studies check the accuracy of camera-based exercise apps at all. [PMC12098270](https://pmc.ncbi.nlm.nih.gov/articles/PMC12098270/)

### What Shred does

MediaPipe body points and a small model; knee angle about 12° off a motion-capture lab; never checked on real video against a reference (audit 2/5). New on 14 December: each recording gets a **good / fair / poor** quality label from joint visibility, frame rate, length and jitter; only "good" may be tracked over time, and fair or poor is "practice feedback". Rehab has a safety re-check question, and coach release for retakes.

### Gap score: **Behind**

The leaders have 3D models, clinicians in the loop, registrations and at least some outcome data. Shred uses a general-purpose 2D model and has no validation.

### To get ahead

1. Run the accuracy study already planned with a Dubai clinic, against a motion lab, and publish the error per joint and per movement. Kemtai's and Hinge's numbers are their own; an independent, named, published test would be stronger than either.
2. Keep the quality label. No leader was found showing the user how far to trust a single recording.
3. Settle D-013 with the lawyer before any clinic use. Until then: "exercise guidance", a physiotherapist's sign-off, and no joint-angle numbers presented as measurements.

---

## 9. Habits and behaviour change

### What the leaders do and how

| App | Logic | Evidence | Source |
|---|---|---|---|
| **Noom** | Daily lessons, logging and coaching based on psychology | 35,921 users, 77.9% reported weight loss; more logging went with better results; no comparison group | [Chin 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC5098151) |
| **Headspace** | Guided meditation courses | A review found 14 randomised trials (to May 2021): mixed results, most too small, half with a company link. A larger trial in 2,182 NHS staff found small reductions in stress against another app | [O'Daffer 2022](https://mental.jmir.org/2022/9/e40924/); [Taylor 2022](https://mhealth.jmir.org/2022/8/e31744/) |
| **Calm** | Meditation and sleep content | One randomised trial in the same review | [O'Daffer 2022](https://mental.jmir.org/2022/9/e40924/) |
| **Oura Resilience / Fitbit Stress Management** | Turn a body score into a daily nudge | See section 1 | — |
| **Everfit** | Coach assigns habits; automations ("Autoflow") schedule them | None found | [Everfit](https://help.everfit.io/en/articles/3661707-autoflow-overview) |

### What Shred does

Coach-set habit targets with automatic ticks (audit 3/5: tracks rather than adapts). Days with nothing logged are "unknown", not "missed". Mind and faith content is an equal choice; mood and mind details never reach the coach. Experiments on reminder timing scored 2/5 (four days against four cannot show anything).

### Gap score: **Level on mechanics; Behind on evidence**

Noom and Headspace have real, if imperfect, studies. Shred has none. Its "unknown is not missed" rule is better practice than the usual streak counter.

### To get ahead

1. Make habits adapt: when a habit is hit under half the time for two weeks, offer a smaller version (and tell the coach). Run reminder-timing tests for at least four weeks before drawing any conclusion.
2. Report honestly from the private test: share of clients still logging at 4, 8 and 12 weeks. That is the number Noom's study rests on.

---

## 10. AI coach and chat

### What the leaders do and how

| App | Logic | Privacy and safety statements | Source |
|---|---|---|---|
| **WHOOP Coach** (2023) | OpenAI's GPT-4 combined with WHOOP's own algorithms and the member's body data and journal | WHOOP says data is anonymised before it is sent, with no retention and no training on it (company statements reported by press) | [WHOOP](https://www.whoop.com/us/en/press-center/whoop-unveils-the-new-whoop-coach-powered-by-openai/); [OpenAI](https://openai.com/customer-stories/whoop); [Wareable](https://www.wareable.com/wearable-tech/whoop-launches-gpt-4-ai-coach) |
| **Google Health Coach** (Fitbit) | Gemini models with the person's live Fitbit or Pixel Watch data; learns stated preferences; medical records added March 2026 | Google publishes its test method: safety, helpfulness, accuracy, relevance, personalisation ("SHARP"). Says it is for general wellness, not diagnosis | [Google](https://blog.google/products/fitbit/personal-health-coach-public-preview/); [Google Research](https://research.google/blog/how-we-are-building-the-personal-health-coach/) |
| **Oura Advisor** | Turns ring data into guidance; remembers context; user picks the tone | Not found | [Oura](https://ouraring.com/blog/oura-advisor) |
| **Strava Athlete Intelligence** | Written summary after each activity | Not found | [TechRadar](https://techradar.com/health-fitness/i-used-stravas-new-athlete-intelligence-ai-feature-for-a-week-heres-what-happened) |
| **Trainerize / Everfit** | AI drafts workouts for the **coach**; Trainerize says every AI workout is a draft the coach must review | — | [Trainerize](https://www.trainerize.com/blog/ai-workout-builder/); [Everfit](https://everfit.io/ai-suite/) |

### What Shred does

"Muhammad": profile summary, last 30 messages, rules; adults-only; hands over to the coach on medical topics. The offline path scored 85.4% on a held-out test with 40 of 40 safety cases passed. The online AI path has not been evaluated. Urdu with respectful address.

### Gap score: **Behind**

Google publishes how it tests its coach; WHOOP feeds its coach continuous body data. Shred's online path has no test at all. Shred's one structural advantage is a named human coach behind the assistant.

### To get ahead

1. Build a fixed test set for the online path before any public use: safety refusals, medical hand-over, Urdu and Roman Urdu, halal and Ramadan questions, and answers checked against the person's own data. Re-run it on every change.
2. Get the AI provider's no-retention terms in writing and say so in the privacy policy; Apple rule 5.1.2 needs explicit permission before health data goes to an AI provider (`competitors-2026-12.md`).
3. Show the client when the coach has read or corrected an answer. None of the consumer assistants has a human who can do that.

---

## 11. Coach dashboard

### What the leaders do and how

| App | Logic | Source |
|---|---|---|
| **Future** | One human coach writes the plan, changes it weekly and messages the client; reviews say the coach watches Apple Watch activity | [Front Desk Review](https://frontdeskreview.com/software/fitness-apps/future/); [App Store](https://apps.apple.com/us/app/-/id1288178982) |
| **Everfit** | Text-to-workout AI builder; "Autoflow" automations for onboarding, training, messages, tasks; voice commands to assign a habit or send a message; a business dashboard (revenue, retention) in beta | [Everfit](https://everfit.io/ai-suite/); [Everfit help](https://help.everfit.io/en/articles/3661707-autoflow-overview) |
| **ABC Trainerize** | Conversational AI workout builder (launched 24 February 2026) that pulls in the client's profile and history; output is a draft | [Trainerize](https://www.trainerize.com/blog/ai-workout-builder/) |
| **TrueCoach** | Simple text-based weekly programming; entry plan USD 52.99 a month for up to 20 clients | [G2](https://www.g2.com/compare/abc-trainerize-vs-everfit-vs-truecoach) |

### What Shred does

Weekly coach summaries (audit 4/5); support requests with sent / seen status; the coach sees bloods only if the client allows; cycle, mood and mind never shown; habits reported with days actually logged; coach can release a retake after watching the video.

### Gap score: **Behind on business tools; Ahead on depth of health data and privacy walls**

The coach platforms have payments, automations, templates and AI drafting for many clients. Shred has none of that yet (payments are on the launch list). But none of them gives the coach readiness, food, bloods and rehab in one view with the client controlling what is shared.

### To get ahead

1. A "who needs me today" list: clients ranked by Body stress run, missed sessions, unlogged food and open support requests.
2. Draft-then-approve plan changes: the app proposes, the coach taps to accept. This is Trainerize's "draft, not delivery" rule applied to Shred's own engine.
3. Leave billing and marketing tools to others for now.

---

## 12. Privacy and medical status

### Where the leaders stand

| App | Status | Source |
|---|---|---|
| Natural Cycles | FDA-authorised contraceptive software; six clearances to 2026 | [Contemporary OB/GYN](https://www.contemporaryobgyn.net/view/natural-cycles-receives-fda-clearance-for-ai-powered-fertility-algorithm) |
| Clue (contraceptive mode) | FDA clearance K193330 | [FDA record](https://fda.innolitics.com/device/K193330) |
| WHOOP | ECG cleared April 2025; blood-pressure feature drew a warning letter, since closed | [Arent Fox Schiff](https://www.afslaw.com/perspectives/alerts/not-fdas-whoop-ing-boy-how-warning-letter-became-wellness-playbook) |
| Apple | Hypertension alerts FDA-cleared September 2025; it does not measure blood pressure and tells the user to confirm with a cuff for seven days | [MacRumors](https://www.macrumors.com/2025/09/12/apple-watch-hypertension-alerts-fda-clearance/) |
| Oura, Garmin, Fitbit, Samsung scores | Each says "not a medical device" | [Oura](https://support.ouraring.com/hc/articles/35593651188115/); [Garmin](https://www.garmin.com/en-SG/blog/general/body-battery/); [Google](https://blog.google/products/fitbit/personal-health-coach-public-preview/) |
| Sword, Kemtai | "FDA-listed" (registration) | [Sword](https://swordhealth.com/solutions/thrive); [Kemtai FAQ](https://eu.kemtai.com/faqs/) |

**US rule change that matters.** On 6 January 2026 the FDA revised its general-wellness guidance. Non-invasive products that estimate body measures such as blood pressure, oxygen, glucose and HRV can now count as wellness products, provided they make no claim of "clinical equivalence, clinical accuracy, or medical grade". [Arent Fox Schiff](https://www.afslaw.com/perspectives/alerts/not-fdas-whoop-ing-boy-how-warning-letter-became-wellness-playbook); [National Law Review](https://natlawreview.com/article/fda-loosens-reins-wearable-tech). This is US policy. The earlier file found no equivalent wellness exemption in the UAE.

### What Shred does

No registration or clearance. Wellness wording; a "do not say" list; lab ranges required; adults-only AI; cycle, mood and mind private from the coach; the outcome record stays on the phone; almost everything runs offline on the phone. Open: D-013, UAE health-data location (Law 2/2019), in-app account deletion, privacy policy.

### Gap score: **Behind on paper; Ahead on design**

Running on the phone and keeping sensitive items away from the coach is stronger privacy design than any cloud-first leader. But none of it is certified, and the legal questions are open.

### To get ahead

1. The lawyer's written view on D-013 and on data location.
2. A short, plain privacy page that states: no advertising trackers, no health data to ad platforms, what goes to the AI provider and under what terms. See the lessons at the end for why.
3. Consider ISO 27001 later (Flo holds it, `competitors-2026-12.md`); not now.

---

## Gap summary

| Function | Leader | Shred vs leader | Main reason |
|---|---|---|---|
| Readiness / stress | WHOOP, Oura, Garmin | Behind | Their own sensors, all-day data, sensor studies. Shred is level on logic and ahead on openness and the no-watch version |
| Training progression | RP Hypertrophy, Dr. Muscle | Level | Same kind of rules; nobody publishes outcome proof |
| Running | Runna, TrainingPeaks | Behind | No pace re-check or load model yet |
| Calories | MacroFactor | Behind (design gap closed 14 Dec) | Untested on real users |
| Food logging | MyFitnessPal, Cronometer | Behind overall; Ahead on desi, halal, Urdu | Database size and photo/barcode |
| Cycle | Natural Cycles | Level on period dates; Behind on ovulation by choice | Has a held-out test; stays out of fertility |
| Bloods | Function, WHOOP | Behind on logistics; Level on use | No lab partner or clinician signature |
| Rehab / camera | Hinge, Sword | Behind | No validation; 2D model |
| Habits | Noom, Headspace | Level on mechanics; Behind on evidence | No study |
| AI chat | Google, WHOOP | Behind | Online path untested |
| Coach dashboard | Everfit, Trainerize | Behind on business tools; Ahead on health depth | — |
| Privacy / medical | Natural Cycles, Apple | Behind on paper; Ahead on design | No sign-offs yet |

---

## Part A. The 10 highest-value things to build or prove, in order

1. **Prove that Shred's daily changes help.** Use the outcome record on the private-test clients and report: after a "lighter" day, was the next session rated better, and was attendance held? No leader was found publishing proof that acting on its score helps. This is the single claim that would put Shred ahead of WHOOP, Oura and Garmin on something that matters to a coach. (Section 1.)
2. **Run the camera accuracy study** with a Dubai clinic against a motion lab; publish error per joint. Until then camera results stay "practice feedback". (Section 8.)
3. **Get the legal and professional sign-offs:** the lawyer on D-013 and data location; physiotherapist, dietitian, pharmacist on their rule tables. Nothing public in rehab or bloods before this. (Sections 7, 8, 12.)
4. **Back-test the energy-balance estimate** on real logs and publish the error at 2 and 4 weeks. (Section 4.)
5. **Read WHOOP, Oura and Garmin data** (already on the "left to do" list of 13 December), so Shred becomes the coach layer on top of whatever the client wears. (Section 1.)
6. **Own desi and halal food:** 300 dietitian-checked dishes with home portions and sources shown, plus Urdu voice logging, plus a weighed-dish accuracy test. (Section 5.)
7. **Test the online assistant** with a fixed safety and accuracy set, including Urdu, before anyone outside the test group uses it. (Section 10.)
8. **Running: pace re-check and a load record** that counts gym and running together. (Section 3.)
9. **Coach "who needs me today" list and draft-then-approve changes.** (Section 11.)
10. **One deload owner and a volume rule from soreness and feel**, with a back-test of how often the suggested load was achieved. (Section 2.)

## Part B. What Shred already does that none of the leaders checked was found to do

"None found" means in the sources read for this file; it is not proof that nobody does it.

1. **One coach-led app across training, food, bloods, cycle, rehab, mind and habits.** Each leader covers one or two.
2. **Urdu with respectful address, halal and South Asian food, Ramadan mode, prayer-aware timing, faith content as an equal choice.**
3. **A readiness-type score for people with no watch**, measured against their own usual. Every leader's score needs its hardware.
4. **The score's weights and the evidence grade for each are written down** (research / convention / our judgement). Every leader keeps its weights private.
5. **It records whether its own changes went well**, privately on the phone.
6. **"Unknown stays unknown":** missing data is never counted as zero or as a missed day, in the score, the calorie estimate and habits.
7. **A trust label on every camera recording** (good / fair / poor) that limits what the result may be used for.
8. **Privacy walls between client and coach:** cycle, mood and mind never reach the coach; bloods only with a switch.
9. **One rule that stops "go lighter" and "do more" on the same day**, across recovery, feel, comeback, Ramadan and safety holds.
10. **Works offline on the phone** for almost everything.

## Part C. Claims the leaders got into trouble over, and the lesson for Shred

| Who | What happened | Lesson | Source |
|---|---|---|---|
| **WHOOP** (FDA, July 2025) | Launched "Blood Pressure Insights" without clearance a month after its ECG was cleared; FDA sent a warning letter calling it an unauthorised medical device. Closed June 2026 after the rules changed and WHOOP removed colour bands that looked like diagnostic categories | A number that looks like a diagnosis is treated as one. Avoid colour bands or cut-offs that copy clinical categories. Never say "clinical accuracy" or "medical grade" | [FDA warning letter](https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/whoop-inc-709755-07142025); [FDA close-out](https://fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/whoop-inc-709755-06172026); [MobiHealthNews](https://www.mobihealthnews.com/news/fda-closes-warning-letter-whoop-blood-pressure-insights-feature) |
| **Natural Cycles** (UK ASA, 2018) | A Facebook ad called it a "highly accurate, certified, contraceptive app" and "clinically tested alternative to birth control methods". Banned as misleading even though the product was certified | Being certified does not make "highly accurate" safe to say. Quote the actual figure and its conditions, or say nothing | [ASA ruling](https://www.asa.org.uk/rulings/naturalcycles-nordic-ab-sweden-a17-393896.html) |
| **Natural Cycles** (Sweden, 2018) | The medicines agency investigated after reports of unwanted pregnancies. The numbers matched the trial data, but the company had to make the risk clearer in the app | Put the limits where the user sees them, in the app, not only in the terms | [STAT](https://www.statnews.com/2018/09/11/contraception-app-natural-cycles-scrutiny-sweden/); [Full Fact](https://fullfact.org/health/natural-cycles) |
| **Flo** (US FTC, 2021) | Shared health details with Facebook's and Google's analytics tools after promising privacy. Settled: independent privacy review, and consent before sharing | Advertising or analytics code inside a health app is the usual cause. Ship none that sees health data | [FTC](https://www.ftc.gov/news-events/news/press-releases/2021/01/developer-popular-womens-fertility-tracking-app-settles-ftc-allegations-it-misled-consumers-about) |
| **Flo and Meta** (jury, August 2025) | A jury found Meta broke California privacy law by collecting menstrual data from Flo users; Flo and Google settled before trial | Liability lasts years and reaches partners. Cycle data is the most sensitive data Shred holds | [TechCrunch](https://techcrunch.com/2025/08/05/jury-rules-meta-violated-california-privacy-laws-by-collecting-menstrual-health-data-from-flo) |
| **Premom** (US FTC, 2023) | Ovulation app passed health data to third parties, including for advertising; fined USD 100,000 and barred from sharing health data for ads | Same lesson; the privacy policy must match what the code does | [FTC](https://www.ftc.gov/news-events/news/press-releases/2023/05/ovulation-tracking-app-premom-will-be-barred-sharing-health-data-advertising-under-proposed-ftc) |
| **Hume Health** (UK ASA, 17 June 2026) | Ads said a smart scale and band could show and reverse "metabolic age", match DEXA scans, predict disease and act as a "stroke detector" with "medical-grade monitoring". All upheld | The closest warning for Body stress: a wellness score must never be said to detect or predict illness. Keep "cannot tell which cause" in the wording | [ASA ruling](https://www.asa.org.uk/rulings/hume-health-llc-g26-1326177-hume-health-llc.html) |
| **ZOE** (UK ASA, 2024–25) | One ad banned for claiming a supplement had no ultra-processed ingredients; another for not saying the celebrity in it was an investor | Check every ingredient or food claim; disclose paid or invested endorsers | [ASA ruling](https://www.asa.org.uk/rulings/zoe-ltd-a24-1261050-zoe-ltd.html); [The Grocer](https://www.thegrocer.co.uk/marketing/huel-and-zoe-ads-featuring-steven-bartlett-banned-for-misleading-consumers/694376.article) |
| **Lumosity** (US FTC, 2016) | Claimed brain games improved daily performance and protected against decline, without the science; paid USD 2 million | Applies to Shred's mind, reaction and "learning" features: no claims about sharper thinking or protection from decline | [FTC](https://www.ftc.gov/news-events/news/press-releases/2016/01/lumosity-pay-2-million-settle-ftc-deceptive-advertising-charges-its-brain-training-program) |
| **Noom** (class action, 2022) | Paid USD 62 million over auto-renewals that were hard to cancel; agreed to clearer renewal terms and a separate tick-box | When payments are built: plain renewal terms and one-tap cancel | [Winston & Strawn](https://winston.com/en/class-action-insider/noom-settlement-showcases-potential-pitfalls-on-auto-renewals.html) |
| **Function Health v. Superpower** (lawsuit, January 2026) | Function sued a rival over "100+ lab tests" claims | Count claims ("65 markers", "300 dishes") must be exactly true | [Arent Fox Schiff](https://www.afslaw.com/perspectives/longevity-lens/competing-biomarker-providers-clash-function-health-sues-superpower) |

**The model to copy is Apple's hypertension alert:** cleared first, says plainly that it does not measure blood pressure, and sends the user to a cuff and a doctor. [MacRumors](https://www.macrumors.com/2025/09/12/apple-watch-hypertension-alerts-fda-clearance/)

---

## Limits of this research

- WHOOP's blog and the Fitbod and RP help centres blocked automated reading; lines marked **(excerpt)** need a manual check.
- Not found: an independent accuracy study for Hinge TrueMotion; the named Kemtai paper; Flo's own prediction study; prices for Garmin, Apple, Samsung, Natural Cycles, Runna and TrainingPeaks; any outcome trial for training-progression apps.
- Several prices come from review sites or rivals' pages and are marked as such.
- Samsung, Levels and Lumen were looked at only briefly; nothing usable on Levels or Lumen was found.
- UAE regulation was not re-researched here; see `competitors-2026-12.md`.
