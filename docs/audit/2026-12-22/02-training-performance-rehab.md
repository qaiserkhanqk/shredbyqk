# Audit 02 · Training, performance and rehab

Date: 22 December 2026. Branch `claude/five-star` at 4b89cbb0. Read-only audit. Nothing in the app was changed.

Judged against: a strength and conditioning coach, a sports scientist, a physiotherapist.

How to read the evidence column. `file:line` means the line was opened. **(me)** = read by the lead auditor. **(sub)** = read by one of four helper readers working under this audit (camera, Performance Lab, rehab, running and coach dashboard); the most serious of their claims were re-checked and are marked **(me, re-checked)**. Two claims were also run as small one-off checks and are marked **(run)**.

---

## 1. In one page

The ten findings that matter most, most serious first.

1. **An active rehab programme does not change the gym session.** Starting rehab does not mark the area as sore, so no exercise is swapped. The file written to hold or change gym work during rehab (`rehab-guard.js`) is not loaded by the app. A red pain day in rehab reaches the Home card but not the workout. The app's own goal text promises swaps that do not happen. *(grep of every importer of `rehab-guard`: only `sw.js:284`, tools and tests; writers of `profile.pain`: `app.js:7787, 7953, 8028, 8065`, `talk-ui.js:201`, none from rehab; `app.js:1043`; `goals.js:45` (sub))* (me, re-checked)

2. **The injury a person names at sign-up is ignored.** Sign-up stores "Knee" or "Lower back". The programme chooser only understands "knee", "back" and four others in lower case, so it drops the answer. The answer is also never copied to the sore-area list that drives daily swaps. *(`app.js:7149, 7450`; `programs.js:473`; `rehab.js:1191`; `personal.js:104–111`)* (me) (run: the chooser returns the same plan with zero swaps for `['Knee']` and two swaps for `['knee']`)

3. **"Starting" at sign-up does not switch on the beginner protections.** Sign-up saves `trainingAge`. The beginner weight cap (10% a jump), the cautious first month, the "stop two reps short" rule and the lighter first dumbbells all read a different field, `experience === 'new'`, which is only set in Profile. A true beginner who never opens Profile gets intermediate progression rules. *(`app.js:7169` vs `app.js:3156, 8240, 8431`, `personal.js:187`; `index.html:1157`; `trainingAge` is read nowhere outside sign-up: grep)* (me)

4. **The sore-area map is thin, and it is the only thing that protects a joint in the gym.** Six areas only: shoulder, knee, back, elbow, wrist, hip. No ankle, foot, shin, hamstring, calf, groin or neck. Knee pain does not remove squats, leg press or running; shoulder pain does not remove pull-ups or lateral raises. *(`personal.js:104–118` (me); exercise-level detail (sub))*

5. **Camera knee-cave never reaches the corrective plan, and the corrective rules are unsigned.** Knee-cave is saved as a "check", the corrective engine reads only "faults", so that corrective cannot fire from a filmed set. Rounded-back faults need 3D and do not fire on a phone. All 11 corrective rules carry "[J] needs QK's sign-off" yet are live with no switch. *(`app.js:2322–2323`, `weaklinks.js:61`, `correctives-rules.js:4, 13–18, 42–43`)* (sub)

6. **Performance Lab's report shows invented sample numbers, and "sent to coach" is not sent.** The server path is off, so the lab test falls back to a sample result and a demo club. "Send my whole-body report to my coach" saves to the phone only and still says sent. 16 and 17 year olds are scored on adult bands. The bands themselves are marked "not a validated norm". *(`server3d.js:10–21`, `perflab.js:425–475`, `combine/ui.js:650–661`, `combine/combine.js:7–9, 28–63, 206–218`)* (sub)

7. **Two readiness answers can disagree on the same morning.** The Home card weighs the check-in, the watch, today's jump test, the rehab pain light and the load spike. The code that actually lightens the workout weighs the check-in and load only. Three different "load jumped" rules also exist (over 1.3, over 1.5, and a banded ratio). Load itself is only known when the person rates a session; a ticked run adds nothing. *(`app.js:6441–6448` vs `app.js:1041–1049`; `load.js:76–83`; `brain-rules.js:71`; `trainload.js:1–23`; `run-ui.js:209–228` (sub))* (me)

8. **Blood results do not shape training yet, except to stop increases.** The lighter day for low iron, easy cardio for sugar and lipids, and the weekly deload check exist in code, but every blood rule is recorded as "not reviewed", so none is applied. What is live: an urgent result means no heavier weights and no added sets until a doctor is seen, and the daily brain sets a rest day. This is honest. It is not "plans built from blood reports". *(`bloods-rules.js:25, 102–109`; `bloodsplan.js:303, 350–392`; `app.js:3174–3179`; `brain-rules.js:53`)* (me)

9. **Pregnancy, sex and cycle barely touch training.** Pregnancy changes the core finisher and the last-set rule and blocks increases. It does not swap any other exercise, cap load, or change running or correctives. Sex changes nothing in programme, load or progression. Cycle offers a lighter day from her own logs only (deliberate, cited), never automatically. *(`corework.js:40–58`, `worklog.js:197–203`, `brain-rules.js:56`; grep of `pregnan` in `personal.js`, `progression.js`, `programs.js`, `running.js`, `hybrid.js`, `exercises.js`, `weaklinks.js`: no hits; `cycle/energy.js:1–17, 86–89`; `brain-today.js:184`)* (me)

10. **Rehab runs as self-service with no named clinician in the code record.** The person picks one of 53 programmes from a list. Urgent red flags can be acknowledged and the plan started. The pain traffic light gives advice but does not change the dose. The sign-off record in code has the physio's name empty and says the rules were not reviewed one by one. The stand-alone run plan has the same blind spot from the other side: it ignores rehab, readiness, sleep, heat and Ramadan. *(`app.js:5326–5350, 5453–5485`, `rehab.js:341–351, 435–1092`, `rehab-guard.js:83–97`, `running.js:26–85`)* (sub)

**What is solid.** The weight-progression engine is careful and cited. Light weeks have one owner. When several things want an easier day, the lightest wins and a safety hold always wins. Under-18 limits, the missed-day rule, Ramadan, the welcome-back ramp and the urgent-bloods hold are all real code that changes the session.

---

## 2. What exists

| Feature | What it takes in | What it works out | What it changes elsewhere | What it remembers | Evidence |
|---|---|---|---|---|---|
| Programme choice at sign-up | Goal, where they train, days wanted, minutes wanted, training age, injury area | For three goals (lose fat, muscle, recomposition): one best fit and up to four others, with which answer ruled plans out. For every other goal: one fixed programme per goal, always the beginner version if there is one | Sets the active programme and training days after "Use my plan" | `profile.goal`, `trainPlace`, `daysWanted`, `minutesWanted`, `trainingAge`, `limitation` | `programs.js:316–342, 461–518`; `app.js:7446–7467` (me) |
| Programme library | – | 30 built-in programmes in 8 collections; each new record carries sets a week, minutes, effort, recovery week, swaps. A validator checks blank days, unknown exercises, kit, duration | Train tab | `S.program`, `S.customPrograms` | `programs.js:17, 302–311, 408–442` (me) (run: 30) |
| Exercise library | – | 720 entries: 395 gym, 131 stretch, 64 plyometric, 42 Olympic, 36 Pilates, 23 run, 19 cardio, 10 HYROX. Every entry has muscles and equipment; 242 have a movement pattern | Swaps, kit filter, sore-area filter | – | `library.js` (run: counted from `LIB`) |
| Days-a-week re-packing | Programme, days 3–6 | Same weekly sets in fewer or more sessions; cap of 10 hard sets per muscle per session | Session list | `S.plan.days` | `frequency.js:15–50` (me, header and signatures only) |
| Today's session | Programme day, kit, sore areas, things to avoid, BMI, age, experience, muscle-feel answers, missed days, time cap, readiness, correctives, blood plan, goal | The final exercise list with sets and reps | Workout screen, Home | Memo key lists what can change the day | `app.js:997–1079, 1004` (me) |
| Core finisher | Any gym day; pregnant or after a birth | McGill's three plus one abs move, about 7 minutes; pregnancy version drops lying-on-back and crunch moves | Appended to every gym day | – | `corework.js:1–58`; `app.js:991–996` (me) |
| Next weight ("next-load") | Past sets, planned scheme, reps in reserve, slowing, light week, beginner flag, under-18 flag, micro plates | Same, up, hold, light, or a 10% reset after two misses; linear, then heavy/medium/light wave after a stall; double progression for dumbbell, machine and small lifts | Target shown on every exercise; coach weekly lines | `S.sessions`, `S.prog.override`, `S.prog.resets` | `progression.js:34–256`; `app.js:3154–3173` (me) |
| Strength programmes' % wave | Week of the 4-week block | 75%, 82.5%, 90%, 75% of estimated max | Target weight | `S.program.blockStart` | `app.js:3128, 3151–3152` (me) |
| Light weeks | Block week, weeks trained, resets, rough check-ins, age, learned pattern | One decision: week 4 of a block, every 7 training weeks (5 if aged 50+), or two resets in three weeks; fatigue and plateau are offered, not forced | Same weights, about two-thirds of the sets | `S.prog.lightAt`, `lastDeload`, `lightOfferAt` | `personal.js:369–449`; `app.js:3126–3149` (me) |
| Workout "done" rule | Sets logged against sets planned | All planned working sets logged = done, no tap. Finish tapped with at least one working set = done. Warm-ups only = stopped | Calendar, Home, rewards, coach summary | `S.wl`, `S.opportunities` (last 400) | `workout-evidence.js:76–108`; `app.js:8355–8368, 8849–8862` (me) |
| Last-set rule | Under 18, rehab active, pregnant, sore area, hold day, heavy barbell lift, beginner | "Stop with 2 good reps left" or "as many good reps as you can" | Text on the last set; whether "to failure" may be picked | – | `worklog.js:197–207`; `app.js:8431` (me) |
| Morning check-in (4 items) | Sleep quality, fatigue, soreness, stress, hours slept, resting heart rate from a watch | A 0–100 score against the person's own 7+ day normal, else fixed cut-offs | Home card; an **offer** of an easier session | `S.readiness` | `load.js:18–60, 102–131` (me) |
| Three-tap check-in | Sleep, soreness, energy | Go, easy (5% lighter, one set fewer on extras) or rest (10% lighter, one set fewer); own normal after 10 answers | Same offer | `S.readiness`, `S.readyOffer`, `S.checkin` | `personal.js:25–77`; `app.js:1036–1049` (me) |
| Session load | Minutes × effort (0–10) per rated session | Week total, monotony, strain, this week against the last three | Home card; one brain rule (one set fewer on extras over 1.5) | `S.loads` | `load.js:63–83`; `app.js:4131, 6872`; `brain-rules.js:71` (me) |
| Combined gym + run load | Rated gym, class and run sessions | Week, ratio two ways, fitness and fatigue direction | Display and an offer only. Changes no plan | – | `trainload.js:1–23, 131–186` (me header; body (sub)) |
| Daily brain | Watch data, check-in, load, food log, bloods, cycle, rehab, heat, Ramadan, mood | Up to two plan changes and three cards a day, by fixed priority: safety, rehab, recovery, bloods, cycle, trend | Today's load and sets through the same path as readiness | Brain state per day (key not checked) | `brain-rules.js:1–150`; `brain-today.js:89–136, 186–195, 252–259` (me) |
| Muscle feel | Easy / Just right / Too much per muscle after a workout | ±1 set per answer, capped ±2 in the month, on the first exercise for that muscle | Next sessions' sets | Muscle-feel list (key not checked) | `musclefeel.js:1–70` (me) |
| Stalled lift | Best estimated max per day | No gain of 1% across 3 sessions → offer a 10% reset or a swap | Offer | – | `musclefeel.js:72–90` (me) |
| Learned pattern | 2–4+ weeks of sets, check-ins, food, weigh-ins | "Ease" (5–10% lighter) or "push" (one more set on extras) | Today's load and sets | – | `learn.js:1–40, 136–164` (me) |
| Welcome-back ramp | Days since last session | Gap of 14+ days: 90%, 85% or 75% for 2–4 sessions | Today's load | `S.sessions` | `personal.js:308–330` (me) |
| Missed day | Chosen weekdays, log | The more important of the missed and next session runs today; the other is dropped this week | Rotation | `S.program.log` | `programs.js:278–290` (me) |
| Under-18 limits | Age | Heavy 1–5 rep sets become 6–8; weight jumps capped at 10%; sets end 2–3 reps short | Items and targets | – | `youth.js:1–37` (me) |
| Heavier clients | BMI 30+ | Jumps and high-impact moves swapped; first month fewer sets | Items | `profile.lowImpact` | `heavier.js:1–33`; `personal.js:185–196` (me) |
| Ramadan | Ramadan mode | Same load, one set fewer on extras, 45-minute cap, train after iftar | Items | – | `personal.js:462–465`; `app.js:979`; `brain-rules.js:79` (me) |
| Cardio finisher | Goal | Lose 20 min, recomposition 15, muscle 10; not on athlete, rehab or run plans | Appended | – | `app.js:1108–1116` (me) |
| Run plan | Time trial, weekly km, age, BMI, injury last year, level | Paces from the time trial, weekly build, cut-back every 4th week, taper | Run screen only | Plan with `startedAt` | `running.js:26–85, 420` (sub) |
| Hybrid (gym + run) | Gym days, run days, priority, readiness | A week solved for both; hard run km × 0.85 or a set fewer on an "adjust" day | Hybrid week | Hybrid config | `hybrid.js:1–32, 231–334, 486–507` (sub) |
| Camera form coach | Phone camera | Reps, depth, tempo, faults per rule, a form score | Set record; "slowing" adds 45 s rest and marks a grind | `S.sessions` (`faults`, `checks`, `vl`) | `pose.js:8–31`, `exercises.js:1015–1460`, `feedback.js:122–127` (sub) |
| Bar speed | Camera | Mean speed per rep, zones | Display only | `S.vbt` | `app.js:5056–5081`, `vbt.js` (sub) |
| Auto-correctives | Faults in 2+ reps and 30% of a set, in 2 sets within 28 days | Up to 3 corrective moves a session, re-check in 3–4 weeks | Added to the day with a notice; Undo 8 weeks, Not now 2 weeks | Weak-link state (key not checked) | `correctives-rules.js:13–18`, `weaklinks.js` (sub); `app.js:1089–1095` (me) |
| Athlete programmes | Sport (14), role (46 in all), season phase, level tier, Combine limiter | A gym programme in the same shape as the others, with its own deloads every 4 weeks at 60% of sets | Active programme | `S.athlete` | `athletes.js:1–30, 452–470`; `periodise.js:36–37` (me) (run: 14 sports) |
| Athlete Combine | Phone-timed jump, sprint, change of direction, Nordic, typed-in field tests | Provisional bands, a limiter, position weighting | Limiter → athlete programme after a yes; jump → readiness; coach alert at −10% | `S.jumps`, Combine store | `combine/combine.js`, `jump.js:3–12, 159–185`, `app.js:4151–4177` (sub) |
| Performance Lab | Video; server off | Sample report when no server | Coach-approved report stands correctives down | – | `perflab.js:304–312, 425–475` (sub) |
| Deep analysis | Video sent to a server | Server result | Report | Per-phone key | `deep-config.js:3–5`, `deep.js:31–45` (sub) |
| Rehab | Area, red-flag answers, condition picked from a list, weekly check-in, pain scores | Phase, phase checks, pain light, pause after two reds | Rehab tab; step challenge off; last-set rule; brain blocks increases | `S.rehab.active` | `rehab.js` (sub); `brain-signals.js:432–433`, `app.js:6428–6431` (me) |
| Coach dashboard | Synced weekly summaries | Triage list, readiness, one load figure, form faults, pain, rehab if shared | Coach can assign a library programme, edit correctives, lock or lighten today, set habits, diet, blood plan, message | Coach notes in the coach's own browser only | `sync.js`, `coach-brain.js:41–69`, `coach-triage.js` (sub, line numbers not re-verified) |

Split by state:

- **Live on the phone, no server:** everything in the table except the rows below.
- **Behind a switch or a review record:** blood-plan training changes (off until a clinician is named per rule); automatic cycle-day lightening (`CYCLE_AUTO_LIGHTER = false`); energy-day offers (need cycle tracking on).
- **Sample or demo data:** Performance Lab report and club; coach dashboard fallback data.
- **Needs a server, key or account:** Performance Lab server path, Deep analysis (video leaves the phone), coach sync, run social.

---

## 3. Intelligence

For each feature: the personal facts that change the output, and the ones that do not but should.

### Programme choice

- **Changes it:** goal; where they train (gym, dumbbells, bands, nothing); days; minutes (a plan more than 5 minutes over is removed); training age.
- **Does not, but should:**
  - **Injury.** The code path exists and works with the right word. Sign-up sends the wrong word. (Finding 2.)
  - **Age and sex.** Not read. A 62-year-old and a 22-year-old with the same answers get the same plan on day one. Age only acts later (first month, light-week spacing).
  - **All goals outside the main three.** Strength, powerlifting, glutes, Olympic lifting, jumping, home, core: one fixed programme each, no use of days, minutes or kit beyond a home check. *(`app.js:7454`; `programs.js:352–356`)*
  - Sign-up always asks for the beginner version (`pickProgram(goal, true)`), even for someone who answered "Advanced". *(`app.js:7454`)*

### Exercise selection and swaps

- **Changes it:** kit today, including a travel set-up; the six sore areas; things the person asked to avoid; BMI 30+ (impact); under 18 (heavy rep ranges); pregnancy (core finisher only).
- **Does not, but should:** rehab condition; sign-up injury; ankle, hamstring, groin, calf, neck; pregnancy for anything but the finisher; training age for exercise difficulty beyond the first month.
- A heavy 3–5 rep slot swapped to a non-barbell move becomes 6–10 reps. Labelled judgement, with a citation for the rep range. *(`personal.js:133–168`)*

### Sets, reps, load, progression

- **Changes it:** the person's own logged sets; reps in reserve; camera "slowing"; whether every planned set was done (weight only rises then); micro plates; the unit; a weight they set themselves (still passed through the day's safety limits); under 18; `experience === 'new'`.
- **Does not, but should:**
  - **Age.** No slower progression for older lifters beyond light-week spacing.
  - **Sex.** Same jump sizes for everyone (5 / 2.5 / 2.5 / 1 kg). A 2.5 kg jump on an overhead press is a large jump for a lighter lifter unless micro plates are switched on by hand.
  - **Sleep, check-in, cycle, bloods.** These change *today's* weight by a percentage. They do not change the *next target* the engine sets, except the urgent-bloods hold. This is a defensible design; it should be stated.
- Thresholds with no citation and no [J] label: `CLEAN_OK = 0.8`, `GRIND = 0.3`. *(`progression.js:71–72`)* The jump caps and youth caps are labelled [J].
- Hand-logged sets count as "form unknown" and never block a rise. Reasonable; a coach should know it.

### The "done" rule

- **Changes it:** sets logged in this workout; the exercise list as it stands after swaps.
- Finish after one working set records "completed", by QK's rule of 22 December. The weight engine still refuses to raise a lift unless all its planned sets were hit, so the looser rule does not leak into progression. *(`app.js:8856–8861`; `progression.js:143–150`)*
- **Risk:** the coach's weekly summary counts that session as completed. A client doing one set a day reads as fully adherent. The dashboard should show sets done against sets planned.

### Weekly load

- **Changes it:** only sessions the person rated for effort.
- **Does not, but should:** sets × reps × weight is known for every logged lift and is not used for load. Runs ticked off a plan carry no minutes or effort. GPS runs default to effort 5. Heart rate is never recorded on a run.
- **Limited by:** nothing automatic. Over 1.3 gives "adjust" on the Home card; over 1.5 trims one set from the extras through the brain; the combined load module only offers. No weekly cap on sets per muscle exists beyond 10 per session when re-packing days.

### Readiness

- **Changes it:** today's answers; the person's own history; hours slept; watch heart rate if connected.
- Since 22 December a poor check-in is an **offer**. Nothing changes until she taps "easier", for today only, with Undo. Illness, urgent bloods and watch-based rules still act on their own. *(`app.js:1036–1040`; `brain-today.js:186–195`)*
- **Does not, but should:** today's jump test and the rehab pain light are fed to the Home card and not to the session. *(Finding 7.)*

### Running, hybrid, cardio

- **Changes it:** time trial, weekly km, age (max heart rate and a slower track at 45+ for novices), BMI 30+, an injury in the last year, level.
- **Does not, but should:** readiness, sleep, heat, Ramadan, rehab, sex, cycle. The stand-alone plan is a fixed calendar. Hybrid does read readiness but leaves out the watch and the rehab light. *(`hybrid-ui.js:48`)* (sub)
- The plan uses a 10% weekly rule while its own header cites a trial showing the rule made no difference. That is honest, but the screen should call it a cautious default. *(`running.js:74–85`; `sessioncap.js:18–20` (me))*
- Dead code: heat allowance, heat band, easy share. *(`running.js:67–71, 222, 226–232`)* (sub)

### Camera, bar speed, correctives

- **Changes it:** what the camera sees in this set. Correctives also read kit, sore areas, avoid list, impact, rehab area, and whether a coach report covers the area.
- **Does not, but should:** age, sex, level, pregnancy. No under-18 gate or consent step on the camera coach. Set-up checks are mostly spoken; only "map me first" blocks a set.
- **Wording beyond the method** (all sub):
  - Knee-cave text states ligament load. *(`exercises.js:268–270`)*
  - Knee test gives angles to 0.1° and names a muscle cause. *(`kneetest.js:69, 75`)*
  - Bar speed says "±0.05 m/s" with no test behind it. *(`app.js:2096, 5079`)*
  - "Reps left in the tank" from video is shown although `set-coach.js:9` says the app does not estimate this.
- Bar-speed zones and minimum-speed table have no per-value citation. *(`vbt.js`)*

### Performance Lab and Combine

- **Changes it:** sex (bands), sport and position (weights), the person's own past jumps.
- **Does not, but should:** age within adults; body mass for sprint and jump bands; injury history; current rehab; training age. 16–17 on adult bands.
- No best-of-three, no warm-up standard, no familiarisation trial, no stated reliability. Typed-in field tests have no plausibility check. Flying 10 m assumes the person measured 10 m and tapped twice. Landing text says "under 30°" where the rule is 15°. *(`screens.js:74` vs `:19`)* (sub)
- Two "change since last time" systems: one tests against noise, one shows raw differences. *(`perflab-history.js:14–21` vs `combine/ui.js:223–224`)* (sub)

### Rehab

- **Changes it:** the condition picked, red-flag answers, phase checks, pain scores, weekly check-in.
- **Does not, but should:** sex, sport, cycle, sleep, bloods, age beyond what a condition's own text says. Graft type and vertebral fracture are never asked though filters for them exist. *(`rehab.js:935, 1757–1770`)* (sub)
- Built but never shown: programme notices and education text. *(`rehab.js:1536–1547`)* (sub)
- `nextReviewAt` is written and never read. *(`rehab.js:1652`)* (sub)

### Coach dashboard

- **Sees:** weekly summaries, readiness, one blended load figure, form faults, sore areas, rehab only if shared.
- **Does not see:** per-set log, running, cycle (sent as `null` on purpose), the reason behind a private change (cycle, mood, bloods are hidden by an allow-list). *(`brain-today.js:262–272` (me); `sync.js:392` (sub))*
- **Can do:** assign a library programme (client must accept), edit correctives, lock the plan or set lighter or recovery for today, habits, diet, blood plan, messages.
- **Cannot do:** write a programme, set a load, override a light week. A coach lock never lifts a safety hold. *(`brain-today.js:100–102, 118–128`)* (me)
- Triage thresholds are uncited. Coach notes live in the coach's browser only. *(`coach-triage.js:6–34`)* (sub)

---

## 4. Cross-effects

### What each department actually does to training

| From | Changes the session in code? | How | Only displayed | Evidence |
|---|---|---|---|---|
| **Sleep** | Yes, three ways | Under 6 h takes 10 points off the check-in score. Watch sleep under 5 h → 5% lighter. Under 6 h with steady-low HRV → 5% lighter and one set fewer. Typed sleep alone → offer only | Under 6 h alone: "bed 30 minutes earlier" card | `load.js:56`; `brain-rules.js:65–69`; `brain-today.js:193` (me) |
| **Recovery (HRV, heart rate, soreness, fatigue)** | Yes | Steady-low HRV or raised resting heart rate → 5% lighter. Soreness 6+ → one set fewer (offer if self-report only). Temperature plus heart rate up → rest day, a hold | Body-stress score never acts alone; 3 high days of 5 → an offer | `brain-rules.js:49–52, 65–70, 93–99` (me) |
| **Cycle phase** | Only by her tap | She logs low energy or pain, or her own past cycles show a repeat at this point (3+ cycles, 75%) → offer of 5% lighter and one set fewer on extras. Period with cramps → private offer. No phase-based plan | Phase is never guessed from dates | `cycle/energy.js:1–68, 86–89`; `brain-rules.js:110–117`; `brain-today.js:184` (me) |
| **Pregnancy / after a birth** | A little | Core finisher changed; last set stops 2 short; no increases that day; energy offers paused | No change to other exercises, loads, runs, correctives | `corework.js:40–58`; `worklog.js:201`; `brain-rules.js:56`; `cycle/energy.js:27, 51` (me) |
| **Blood results** | Urgent only | Urgent result → rest day from the brain, no weight above last time, no added sets, until "I've seen a doctor" | Lighter day (iron), easy cardio (sugar, lipids), deload check (CRP): shown as notes because no rule is approved. Vitamin D and B12 → food tips only | `bloodsplan.js:303, 350–392`; `bloods-rules.js:102–109`; `app.js:3174–3179`; `brain-rules.js:53, 108–109` (me) |
| **Nutrition** | One rule | Low energy availability from the food and training logs → "eat enough" and one set fewer on extras, and no increases | Protein under 60% of days → snack tip. Calories over target → portion tip. A diet break or a deficit does not change volume | `brain-rules.js:57, 122–123`; `brain-signals.js:251–268` (me) |
| **Mood and stress** | Stress only | Stress 6+ of 7 → 5% lighter (offer if self-report only) plus a breathing card | Low mood → a Mind card. No training change | `brain-rules.js:74–75, 82–83, 91–92` (me) |
| **Rehab** | Barely | Blocks any "push harder" that day; last set stops 2 short; bloods cardio not added on a rehab programme; step challenge off; correctives are told the rehab area | Pain light and phase on Home. No exercise swap, no load cap, no hold. See finding 1 | `brain-rules.js:60`; `brain-today.js:93, 104`; `worklog.js:200`; `app.js:1089–1095`; `activity-gate.js` (sub) |
| **Sore area (Profile or chat)** | Yes, the real lever | Swaps listed moves, adds two gentle moves per area, and brings the lifts back at 80% for two weeks after it clears. Re-asked every 14 days | – | `personal.js:104–168, 357–360`; `app.js:1058–1068`; `memory.js:153` (me) |
| **Age** | Yes, in four places | Under 18: rep floor, 10% cap, further from failure. 50+: cautious first month, light week every 5 weeks. Running: max heart rate; slower build at 45+ for novices | Not used in programme choice or jump size | `youth.js`; `personal.js:187–188`; `running.js:74–85` (sub) |
| **Sex** | No | – | Combine bands; cycle features | grep of `profile.sex` in `app.js` (me) |
| **BMI 30+** | Yes | Impact moves swapped; fewer sets in month one; slower run build | – | `heavier.js:21–32`; `personal.js:187` (me) |
| **Heat** | Gym only | 40 °C+ → 5% lighter, train indoors or early. Weather is off by default; no humidity | Runs are not changed | `brain-rules.js:58, 80`; `weather.js` (sub) |
| **Ramadan** | Yes | One set fewer on extras, 45-minute cap, after-iftar note | Stand-alone runs unchanged | `personal.js:462–465`; `app.js:979` (me) |
| **Camera faults** | Yes | Correctives added with a notice; "slowing" adds rest and marks a grind for the weight engine | Bar speed | `feedback.js:122–127`; `progression.js:96–117` (me, sub) |
| **Combine** | Yes, athletes only | Limiter opens every gym day of the athlete programme after a yes; jump drop feeds readiness on Home | No link to weekly load, rehab or non-athlete plans | `athletes.js:452–458` (me); `app.js:4151–4177` (sub) |

### What training writes back

- To nutrition: session energy for the energy-availability check; goal-based cardio minutes. *(`brain-signals.js:260–268`)*
- To the daily brain: adherence, stalled lifts, session effort, corrective re-checks due. *(`brain-signals.js:278–291`)*
- To the coach: weekly lines of what changed and why. *(`app.js:3228–3231`)*
- To rehab: nothing. A hard leg day is invisible to the rehab plan.
- To cycle: "training felt harder" is one of the three categories her pattern finder reads. *(`cycle/energy.js:26`)*

### Missing links, in order of harm

1. Rehab → gym exercise selection and load.
2. Sign-up injury → programme and daily swaps.
3. Sign-up experience → beginner rules.
4. Rehab pain light and jump test → the session (they stop at the Home card).
5. Readiness, heat, Ramadan and rehab → the stand-alone run plan.
6. Logged sets → weekly load (so load exists without a rating).
7. Pregnancy → exercise selection.
8. Gym and run load → rehab dose.
9. Combine and screens → non-athlete programmes.

### Where two systems can disagree, and what the code does

| Disagreement | How the code resolves it | Verdict | Evidence |
|---|---|---|---|
| Readiness says go, **rehab says hold** | It does not. Nothing in rehab can hold a gym session. The brain's rehab rule only stops increases | **Unresolved. Gym wins by default** | `brain-rules.js:60`; finding 1 |
| Home card says "adjust" (rehab red, jump down, watch), session unchanged | Two separate calls with different inputs | **Unresolved** | `app.js:6441–6448` vs `1043` |
| Check-in poor, no device | Held as an offer; she decides; today only; Undo | Resolved on purpose (22 Dec) | `brain-today.js:89–92, 186–195` |
| Several things want an easier day (check-in, cycle choice, comeback, Ramadan, last two sessions hard, learned pattern, brain) | One function: lightest load wins, fewest sets wins, any hold wins and leaves only mobility and rehab moves | Resolved | `personal.js:332–340`; `app.js:1051–1056` |
| One thing says push (sessions felt easy, learned pattern, trend) while another says ease | "Push" is dropped on any day with a safety or recovery flag; easier always beats harder | Resolved | `brain-today.js:93, 104`; `personal.js:332–340` |
| Coach locks the plan, safety rule fires | Safety stays. Coach "harder" on a flag day becomes "as planned" | Resolved | `brain-today.js:100–128` |
| Urgent blood result, engine wants more weight | Weight held at last time; no added sets | Resolved | `app.js:3174–3179`; `bloodsplan.js:386–391` |
| Her own chosen weight, sore-area cap | Her weight still passes the day's caps; under 18 never above 10% over last time | Resolved | `app.js:3159–3169` |
| Her own chosen weight, comeback ramp | Comeback ramp is skipped for a weight she set | Resolved, by choice | `app.js:1055` (`o.own`) |
| Five light-week triggers | One owner, spaced apart, never two back to back | Resolved | `personal.js:413–449` |
| Block week-4 deload and athlete deload | Athlete programmes use their own (every 4 weeks, 60% of sets); gym blocks skip them | Resolved | `app.js:3133`; `periodise.js:37` |
| Three load-spike rules (1.3, 1.5, banded) | Each acts on a different screen. They can say different things in the same week | **Unresolved** | `load.js:76–83`; `brain-rules.js:71`; `trainload.js` |
| Two readiness scales (4-item and 3-tap) | Mapped onto one; the personal 3-tap result can only make the day easier | Resolved | `app.js:1041–1049` |
| "Finish" says completed, progression says sets missed | Kept separate: credit for showing up, no weight rise | Resolved | `app.js:8856–8861`; `progression.js:143–150` |
| Correctives and a rehab area or a coach report | Correctives are told the rehab area and whether a coach report covers it; a coach-approved report stands them down | Partly checked | `app.js:1089–1095` (me); `weaklinks.js:137` (sub) |
| Muscle-feel says add sets in a light week | Light weeks ignore it | Resolved | `musclefeel.js:1–9` |
| Hybrid week (Monday) and run plan week (rolling from start date) | Two calendars. Hybrid is also computed as week 1 | **Unresolved** | `app.js:1124`; `running.js:420` (sub) |
| Bloods cardio and the goal-based finisher | Bloods cardio is skipped if the day already has cardio; finisher is added after | Resolved | `bloodsplan.js:363–367`; `app.js:1108–1116` |

---

## 5. Against the specialist

### Strength and conditioning coach

**Would recognise as sound**
- Linear progression, then a heavy/medium/light wave after a stall, double progression on small lifts. Weight rises only when all planned sets are hit. 10% back-off after two misses. Citations in the file header.
- A planned light week with one owner and sensible spacing.
- Rep floor and small jumps for under-18s, citing the youth position statements.
- A comeback ramp after two weeks off.
- Programme records that are validated for kit, duration and duplicates.

**Would stop and correct**
- No real intake. A coach asks about injury, training history and age and then acts on all three. Here injury is dropped, experience is saved to the wrong place, and age waits for week one. (Findings 2, 3.)
- Only three goals get a fitted plan. The other sixteen get one fixed programme.
- No starting-weight test. First session says "pick a weight you can lift 8 times". Then one reps-in-reserve question. *(`app.js:3200, 3219`)*
- Jump sizes are the same for all body sizes and both sexes.
- No weekly set target per muscle that adapts beyond ±2 from muscle feel. No per-muscle weekly ceiling.
- Sport programmes: 14 sports and 46 roles exist, but level tier, days and the Combine limiter are the only personal inputs. No injury history, no match-load input beyond match days.
- Speed zones and "reps left" from a phone camera are presented with more confidence than the method earns.

**Only real clients can settle**
- Whether the 20% / 10% jump caps and the wave trigger suit novices in practice.
- Whether "Finish = done" hurts adherence data for coaching.
- Whether seven weeks between light weeks is right for this population.

### Sports scientist

**Sound**
- Session load as minutes × effort with the original citations. Monotony and strain.
- The acute:chronic ratio is called a prompt, not a predictor, in the code and in the user text. *(`trainload.js:9–12, 131`)*
- Readiness against the person's own normal once 7 days exist. HRV only acts when low across several nights.
- Jump height from flight time with a stated error of about ±4 cm at 30 frames a second.

**Would stop and correct**
- Load data is incomplete by design: unrated sessions and ticked runs are missing. A ratio built on that is fragile. The combined module refuses to guess when too many are unrated, which is right; the older Home figure does not.
- Three spike thresholds.
- Combine: no best-of-three, no standard warm-up, no reliability figure, adult bands for 16–17, sex-only bands marked "not a validated norm", raw differences shown as change.
- Performance Lab sample numbers on a real user's screen.
- Sprint timing by two taps over an assumed distance should be labelled a rough practice timer.
- Fixed thresholds with no citation or [J]: `CLEAN_OK`, `GRIND`, coach triage numbers, bar-speed table, tempo-slowing 25% / 30%.

**Only equipment can settle**
- Phone jump, speed and angle readings against a force plate, timing gates and a lab camera system. No such comparison is in the repo that this audit saw.

### Physiotherapist

**Sound**
- A thorough red-flag screen with emergency numbers for the UAE and Pakistan.
- Phased programmes with entry checks. ACL return-to-sport criteria.
- A pain traffic light with a morning-after check. Two reds pause progression.
- Rest-day holds for illness.

**Would stop and correct**
- Rehab and gym run side by side with no link. This is the first thing a physio would ask about. (Finding 1.)
- Self-diagnosis from a list of 53 conditions. No clinician confirms the pick. Clinician mode is a PIN typed on the patient's own phone.
- Urgent flags can be acknowledged and the plan started.
- Pain light changes advice, not the dose.
- Sore-area map: six areas, and loaded knee and shoulder moves left in.
- Outcome scores are display only. The Oxford scores use placeholder questions under the licensed name. *(`joints-proms-data.js:1–22`)* (sub)
- The rep-quality model for rehab is trained on public lab datasets of healthy and patient reps; it has not been tested on these users. *(`rehab-model.js:1–76`)* (sub)
- The code's sign-off record is empty: physio name null, "rules were not reviewed one by one", self-clear `signed: false`, scan review on with no names. *(`rehab-guard.js:83–97`, `rehab-flow.js:139`, `rehab-scan-rules.js:16–20`)* (sub) QK's standing note says the rules were signed off by QK and reviewed by a DPT physio. If so, the record in code should say who and when. A regulator reads the record.

**Only a clinician can settle**
- Every phase criterion, pain limit and stop rule. Whether self-service start is acceptable for each condition. The open business decision D-013 (is the rehab area a medical device) sits over all of this.

---

## 6. Ease

| Screen | Element | Problem | Evidence |
|---|---|---|---|
| Workout, exercise target | "Why" line under the target | Long sentences that explain engine logic ("No increase this week: please see your doctor about your blood result first"; "Weight set by you, lowered today: …"). Good content, too long for mid-set. One short line and a "why?" tap would do | `app.js:3165–3178` (me) |
| Today | Notes stacked from readiness, cycle, comeback, Ramadan, feel, learned pattern, brain, bloods | Up to eight notes can be joined into one paragraph | `app.js:1051–1056`; `bloodsplan.js:390` (me) |
| Home | Check-in card and brain cards | Two readiness systems, each with its own "easier" offer. A person can meet the same offer twice | `app.js:6483–6485`; `brain-rules.js:105–106` (me) |
| Home | "Body stress", "training points", "monotony", "strain" | Sports-science words with no plain meaning beside them | `bodyload.js:25`; `app.js:6872` (me) |
| Sign-up | Experience, then Profile "Lifting experience" | Asked twice in different words; only the second one counts | `app.js:7155–7169`; `index.html:1157` (me) |
| Sign-up plan | "Compare plans" | Good: says which answer ruled plans out. Only shown for three goals | `app.js:7470–7477` (me) |
| Light week | "Light week" target | Clear. Keeps the weight, cuts the sets, says so | `app.js:3197–3198` (me) |
| Camera set-up | Spoken checks | Mostly spoken, not blocking. A person in a noisy gym misses them | `lockon.js`, `accuracy.js:58–75` (sub) |
| Camera results | Angles to 0.1°, "±0.05 m/s" | False precision. Round and say "estimate" | `kneetest.js:69`; `app.js:5079` (sub) |
| Combine report | Band names and position weights | Reads as a validated profile. The "not a validated norm" line is in code comments, weaker on screen | `combine/combine.js:7–9` (sub) |
| Rehab start | Condition list | 53 names, many clinical. No "not sure" path that ends at a clinician | `app.js:5326–5350` (sub) |
| Rehab | Phase checks and outcome scores | Many numbers, none of which change what the person does | (sub) |
| Run | GPS run | Stops when the phone locks; nothing tells the runner | `hybrid-ui.js:217–223, 264` (sub) |
| Workout complete | Reward screen | Rich; confetti only for a real best. Fine | `done-ui.js:1–7` (me) |

Jargon worth replacing on first sight: e1RM, RIR, deload, monotony, strain, acute:chronic, VDOT, RSI, limiter, valgus.

---

## 7. Ranked fixes

Size: small = under a day; medium = a few days; large = a week or more. "Code alone" = no outside person needed.

| # | Fix | Size | Code alone? | Needs from QK |
|---|---|---|---|---|
| 1 | Map the sign-up injury area to the sore-area key, pass it to the programme chooser, and add it to `profile.pain` | Small | Yes | Nothing |
| 2 | Set `experience = 'new'` when sign-up says "Starting" (and decide for "Returning"); remove the double question | Small | Yes | One decision: does "Returning" count as new for the first month |
| 3 | Make rehab act on the gym: on rehab start, mark the area sore; wire `rehab-guard` (or retire it) so a paused or red rehab day holds loaded work for that area | Medium | Code, then physio review of the hold rules | Physio to confirm which lifts each condition blocks |
| 4 | Pass the same inputs (watch, jump, rehab light) to the session as to the Home card, or make one function serve both | Small | Yes | Nothing |
| 5 | Widen the sore-area map: ankle and foot, hamstring, calf, groin, neck, shin; review knee and shoulder lists | Medium | Draft in code; needs physio | Physio review of each list |
| 6 | Save camera knee-cave where the corrective engine can read it, or state that it is a screen only | Small | Yes | Sign off the 11 corrective rules or put them behind a switch |
| 7 | Performance Lab: label sample results as samples or hide the report until the server path is on; fix the "sent to coach" message; put 16–17 on youth handling | Small | Yes | Decide whether the server path goes live |
| 8 | Pregnancy: exercise rules beyond the core finisher (lying on the back, impact, heavy bracing, running), each with a source | Medium | No | A women's-health physio or obstetric source |
| 9 | One load-spike rule and one wording, used by Home, the brain and the combined module | Small | Yes | Pick the threshold or keep it as a prompt |
| 10 | Feed logged sets and ticked runs into load so it exists without a rating; ask for effort once at Finish | Medium | Yes | Nothing |
| 11 | Stand-alone run plan reads readiness, rehab, Ramadan and heat, at least as an offer | Medium | Yes | Nothing |
| 12 | Fill the rehab and corrective sign-off records in code with name, registration and date, rule by rule | Small code, real work outside | No | The physio's name, number and dated review |
| 13 | Blood-plan training rules: get each one reviewed so they can leave "notes only" | Small code | No | A named doctor per rule |
| 14 | Fitted plans for goals outside the main three (strength, glutes, home, athletic) | Large | Mostly | Coaching review of each catalogue |
| 15 | Use age and body mass in day-one volume and in jump size; default micro plates for small lifts | Medium | Yes | Agree the rule, label [J] or cite |
| 16 | Coach dashboard: sets done against planned, per-lift log, running | Medium | Needs server | Decide what a coach may see |
| 17 | Combine: best of three, standard warm-up, reliability figure, one "change" method, youth bands | Medium | Partly | Validation data from real athletes |
| 18 | Round camera numbers, add "estimate", remove ligament-load and muscle-cause wording, cite or label the bar-speed table | Small | Yes | Nothing |
| 19 | Add [J] or a citation to `CLEAN_OK`, `GRIND`, tempo-slowing cut-offs and coach triage numbers | Small | Yes | Nothing |
| 20 | Rehab pain light changes the dose (hold, step back) instead of advice only; urgent red flags block the start | Medium | No | Physio rules |
| 21 | Shorten workout "why" lines; merge the two "easier session" offers into one | Small | Yes | Nothing |
| 22 | Validate phone jump, sprint and angle readings against lab equipment and publish the error | Large | No | Access to a force plate, gates and a lab; Loughborough-type partner |

---

## 8. Not checked

- **Not run:** browser tests, the unit suite, any build. No behaviour was observed on a phone. Every statement is from reading code, plus three one-off reads of pure modules.
- **Read by helpers, not by the lead auditor:** all of `rehab.js` detail, `exercises.js` fault rules, `combine/*`, `perflab*.js`, `running.js`, `hybrid*.js`, `sync.js`, coach dashboard files. Coach-dashboard line numbers were read from a working copy and not re-verified.
- **Not opened at all:** `rehab.js` lines 630–737, 829–927, 1806–1883; `rheum.js`, `care.js`, `bodymap.js`; `rom.js`, `limb.js`, `gait.js`, `gaitplan.js`, `replay-pose.js`, `lift-compare.js`; native iOS camera code; `lab3d`, `fuse3d`, `skeleton3d` bodies; server Python; whether database migrations are deployed; `periodise.js`, `frequency.js`, `sessioncap.js`, `trainmode.js`, `volume.js`, `bodyload.js` beyond headers and exported names; `athletes.js` beyond lines 1–30 and 452–470; `set-coach.js`; `reprange.js`; `sportdepth.js`; `warmup.js`; the docs under `docs/roadmap/` and `docs/research/`.
- **Stored keys not confirmed:** muscle-feel list, weak-link state, daily-brain state, run and hybrid plan stores.
- **Citations:** file headers were read; no paper was looked up to confirm it says what the header claims.
- **Sign-off status:** this audit reports what the code records say. It did not see any signed document outside the repo.
- **Business memory:** `~/business/decisions.md` was searched for training and rehab items; D-013 (is the rehab area a medical device) is open and blocking for clinic sales. `~/business/learnings.md` was not updated, because this audit may only write inside `docs/audit/2026-12-22/`.
- **Not read, by rule:** `~/.shred-secrets`, anything under `~/shredbyqk-data`.
