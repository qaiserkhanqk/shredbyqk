# 01 · The member's journey, and everything the app tracks and remembers

Audit date: 22 December 2026. Branch `claude/five-star` (a0ef560c). Read-only. No tests, builds or browser runs were made.
Every claim below names the file and line I read. Where I did not open the code it says "not checked".

How I worked: I read the sign-up, Home, check-in, reminder, return, weekly review, backup and delete code by hand. For the memory map I ran one small script that lists, for every key in `js/owner.js`, which files write it and which read it. That script only sees the usual spellings (`S.key`, `s.key`, `st.key`). I checked the surprising results by hand. Anything I did not check by hand is marked "script only".

---

## 1. In one page

The ten most important findings, most serious first.

1. **Sex and age can be skipped at sign-up, and the app then treats the person as an adult man.** "Next" on the About screen moves on whether or not gender and age are filled in (`js/app.js:7323-7325`; `applyAbout` just returns when gender is missing, `js/app.js:7005`). The blank profile starts with `sex: 'male'` (`js/store.js:5`). The under-18 lifting limits only apply when an age is stored (`isYouth`, `js/youth.js:14`). An age under 13 is thrown away without a word and the person carries on with age unknown (`js/app.js:6989`, `7001`). So a 15-year-old girl who skips the screen gets adult male rules. The AI gate is the one part that fails safe: unknown age means no AI (`js/aigate.js:22-27`).

2. **"Any limits on exercise?" is used once and then forgotten.** The answer is stored as `profile.limitation` (`js/app.js:7146-7151`). It is read when the first programme is picked (`js/app.js:7450`), on the plan preview (`7511`) and by quick-start easy movement (`7730`). Nothing else in the app reads it (search of all `js/` files). The daily workout works around `profile.pain`, which is a different field, and sign-up does not copy the limitation into it. A member who says "yes, my knee" can still be given knee-loading moves later, unless the first programme happened to avoid them. How `recommendProgram` uses the injury list: not checked.

3. **The short sign-up never asks for height or weight, and Home never asks later.** The short path is live for everyone (`shortPlan: true`, `js/launch-flags.js:31`). It skips the Body, Food, Mind and Bloods screens (`js/app.js:7225`, `7325`, `7401`). The one-a-day Home questions cover activity, sleep, diet style, stress, posture, training style, sport and bloods, but not height or weight (`js/laterq.js:5-15`). Without weight above 30 kg, height above 120 cm and age 14 or over there is no calorie or protein target at all (`js/nutrition.js:1433-1435`). Whether the Nutrition tab itself asks: not checked.

4. **The weekly review looks for sleep in the wrong place.** It counts sleep entries in `S.mindLog` (`js/weekreview.js:49`). That list is only written at sign-up and by the one-off Home question (`js/app.js:1213`, `7438`). Nightly sleep lives in `S.sleepLog` (`js/sleep-core.js:99-100`) and in the morning check-in (`S.readiness`). So the review will say "Not sure yet about sleep (logged on fewer than 3 nights)" every week, however much sleep the member logs (`js/weekreview.js:61`).

5. **Members with no name never see the Monday "last week in 3 numbers" card.** The card needs `profile.name` (`js/app.js:466`). The short sign-up made the name optional (`js/app.js:7026`, comment "the short sign-up makes the name optional"). The Monday notification does allow a nameless member (`js/app.js:486`). So the phone says "Your week in review is ready" and Home shows nothing.

6. **Several sign-up answers are stored and never used.** Shift pattern (`profile.shifts`, written `js/app.js:7170`, no reader). Wellbeing time of day (`profile.wellbeing.time`, written `7186`, only redrawn on the same screen). The optional email (`profile.email`, written `7649`, no reader; the code comment says "kept on this phone only; nothing is sent anywhere"). `profile.minutesWanted` is read twice (`7450`, `7536`) but no question sets it. `S.pelvicTilt` is saved after a posture measure (`js/app.js:3097`) and never read.

7. **The app has three "memories" and only one of them changes training.** (a) `js/learn.js` reads the logs and does change load and sets (`js/app.js:1055`). (b) The personal model `S.pmodel` is in shadow mode: "it does not change the plan" (`js/personal-model-app.js:4`). (c) "What QK remembers" (`S.remember`) holds what the member said in their own words, but only the Talk screen and the coach copy read it (`js/talk-ui.js:6`, `js/sync.js:12`). A stated preference or barrier there does not shape a workout, a meal or a reminder.

8. **Rules that change load or wording carry no citation and no [J] label.** `js/learn.js` eases load 5–10% or adds a set from fixed cut-offs (lift trend −3%, reps in reserve under 1, 35% slow-down, 90% of sessions kept; lines 136-163): no source, no [J]. The same is true of the follow-up timings in `js/memory.js` (pain asked after 3 days then every 7), the one-tap mapping of "Great / OK / Rough" to four made-up scale numbers (`js/readyone.js:8-12`), the reminder pause after 2 misses (`js/reminders.js`), and the meal reminder rule (`js/mealremind.js`). Newer files (`js/barrier.js`, `js/youth.js`, `js/usage.js`, `js/mind-return.js`) do label their numbers [J]. See section 5 for health wording.

9. **"Coming back after a gap" is handled by five separate rules that do not agree.** Home's line uses 7 days (`js/homecontext.js:74`). Mind uses 7 days and promises never to count the days (`js/mind-return.js:4-5`). The barrier card uses 14 days (`js/barrier.js:43`). The follow-up card says "We missed you last week" after one empty calendar week (`js/memory.js`, rule 5). The coach line counts the days out loud: "It's been 9 days. No guilt, just restart." (`js/app.js:1154`). `js/barrier.js:14` says "No streaks, no shame" while `store.streak` and "N days on plan. This is who you are now." are still in use (`js/store.js:267-277`, `js/app.js:1150`).

10. **The Me screen is one very long page.** The Profile and Settings screen (`index.html:1014` onward) holds about 2,400 words of fixed text, 153 buttons, 76 inputs and 20 fold-outs. Backup, delete, coach account, AI consent, reminders, data sources and diagnostics all live there. By contrast the sign-up screens are short (7 to 110 words each) and Home's fixed text is about 70 words.

What works well, in brief: the check-in no longer saves untouched sliders as answers (`js/checkin-entry.js`); a poor check-in offers an easier session and changes nothing until the member taps (`js/checkin-entry.js:33-37`); Home picks one main card by a written safety order (`js/homeplan.js:16-25`); optional questions share one daily allowance and are off on day one (`js/askbudget.js`); lock-screen notifications say only "Shred" unless the member chooses detail (`js/localnotify.js:31-45`); delete is thorough and the screen text is honest about what it does not delete (`index.html:1260-1264`, `js/app.js:5219-5238`).

---

## 2. What exists

Key to the "Status" notes: **live** = runs for everyone now. **switch** = behind a launch switch or setting. **server** = needs the coach server or an account. **native** = iPhone app only.

### 2a. The journey

| Feature | What it takes in | What it works out | What it changes elsewhere | What it remembers (stored key) | Evidence in code |
|---|---|---|---|---|---|
| First open | Nothing | Shows the welcome screen unless `profile.name` or `profile.signedUp` exists | Three choices: Try something now, Build my plan, Sign in | Nothing yet | `js/app.js:7026-7032`; `index.html:1596-1602` |
| Try something now (quick start) | One of four choices (strength, quiet, easy movement, log a meal), minutes 5/10/20/30, or a typed line in English or Roman Urdu | A one-day session. Pain words in the typed line stop auto-start | Sets a temporary programme; Home shows the quick-start card until full set-up | `profile.signedUp`, `quickStart`, `startedAt`; `S.qkToday`, `S.firstChoices`, `S.timeCap` only if "Remember on this phone" is ticked (off by default) | `js/quickstart.js` (parse, tempStrength, moveRecord); `js/quickstart-ui.js:6`, `47`; `index.html:1605-1621` |
| Sign-up, short path (live, **switch** `shortPlan` on) | Name (optional), gender, age; route (physical, sport, hybrid, rehab, wellbeing); route questions; limits on exercise (must answer); where you train; days a week | Recommends a programme and a week | Sets area, focus, goal; athlete or hybrid set-up; plan days; weekly goal | `profile.gender`, `sex`, `age`, `ageBand`, `ageSetAt`, `area`, `focus`, `goal`, `limitation` or `limitationNone`, `trainPlace`, `daysWanted`, `injuryArea`, `wellbeing.priority`; `S.athlete`, `S.hybrid`, `S.program`, `S.plan.days` | `js/app.js:7000-7016`, `7102-7114`, `7146-7151`, `7240-7253`, `7316-7325`, `7566-7587`; `js/launch-flags.js:13-17` |
| Sign-up, full path (**switch** off = this path) | All of the above plus height, weight, units, work type, experience, shifts, diet style, eat more on training days, pace, allergies, no-calorie mode, weigh-in day, sleep 1–10, stress 1–10, Cycle offer, watch or ring, bloods | Calorie estimate on the preview when weight is given | Step band from job type; food plan; allergen filter | `heightCm`, `weightKg`, `units`, `workType`, `stepsBand`, `trainingAge`, `shifts`, `dietStyle`, `trainShift`, `pace`, `noCalories`, `sleepScore`, `stressScore`; `S.food.allergyState`, `restrict.avoid`, `adapt.checkinDow`; `S.mindLog` | `js/app.js:7126-7170`, `7355-7362`, `7378-7441`; `index.html:1555-1745` |
| Plan preview and acceptance | "Use my plan", "Decide later", optional email, day chips | Checks the draft is complete and not stale; refuses during a live workout | Applies the programme once; milestones; one onward screen (rehab first, then Cycle, sleep, sport, posture, else Home) | `profile.planAcceptedAt`, `fullSetup`, `planDeferred`, `email`; draft in `shred_signup_draft` | `js/app.js:7598-7680`; `js/homeplan.js:91-98`; `js/signup-draft.js` |
| Resume a part-done sign-up | Stored draft for the same account | Which screen to reopen | "Continue" button on welcome; "Finish setting up your plan" on Home | `shred_signup_draft` (localStorage) | `js/app.js:7685-7700`; `index.html` `#obFinishSetup` |
| Under-18 handling | Age in years | Age counted forward from the day it was entered | Blocks anything sent to an AI server; raises heavy rep targets to 6–8 and caps weight jumps at 10%; Cycle tracking stays off; no calorie deficit | `profile.age`, `ageSetAt`, `ageBand` | `js/aigate.js:8-38`; `js/youth.js:1-35`; `js/onboarding.js:20,40`; `js/nutrition.js:1542-1545` |
| Parent consent | Parent or guardian name | Whether a video may be sent | Performance Lab only. The main app has no parent step, by design | `parentConsentAt`, `parentConsentBy` on the athlete record | `js/perflab.js:22`, `49-58`, `349`; `js/onboarding.js` (header comment, read in full) |
| One question a day on Home | One tap, or "Not now" | Which question is due; two "Not now" answers stop it | Fills level, step band, sleep score, diet style, stress score, training style, sport; opens posture or bloods | `profile.laterQ`, `profile.asked` | `js/laterq.js:5-37`; `js/app.js:1183-1225` |
| First-day tour | Taps | Three short tips (Home, Talk to QK, the tabs) | Nothing | Not checked which key marks it done | `js/app.js:343-347` |
| Home: the one main card | Hold, rehab, workout in progress, check-in result, plan days, hour, calm focus | One step: hold → rehab morning check → continue workout → recover → done → calm → rehab → workout → rest | Chooses between the quick-start card and the Today card; safety, rehab and recovery always win | Nothing stored; rebuilt each time | `js/today.js:17-81`; `js/homeplan.js:16-25`; `js/homecontext.js:38-62` |
| Home: order and time of day | Hour | Greeting by Morning / Afternoon / Evening. From 18:00 to 04:00 the evening mood check goes ahead of "How do you feel today?". After 21:00 a trained day reads "done" | One secondary card shows; the rest fold into "More for today" | Nothing | `js/app.js:1378-1379`; `js/homeplan.js:27-50`; `js/today.js:21`, `47-52` |
| Daily check-in (one tap) | Great / OK / Rough | Maps to four scale numbers marked as an estimate | Sets today's advice; an easier session is offered, never forced. Left out of trends, baselines and the weekly Recovery number | `S.readiness` (entry with `feel`, `est: true`) | `js/readyone.js:8-19`, `22-31`; `index.html` `#readyCard` |
| Daily check-in (four questions) | Sleep quality, tiredness, stress, soreness (1–7), hours of sleep | Readiness score out of 100; reasons; full or partial | Only moved sliders are saved. All four needed to count for weekly Recovery | `S.readiness` (`detailed` or `partial`), `S.readyOffer` (day she accepted the easier session) | `js/checkin-entry.js:15-40`; `js/app.js:6440-6475` |
| Training reminders | Plan days and time; permission | 30 minutes before; none 23:00–08:00; stop after 2 ignored planned days; none on a hold or pause | Calendar file (any phone); iPhone local notification (**native**); in-app alert when open | `profile.remind`, `S.prog.remindSince`, `S.remindShown` | `js/reminders.js:17-106`; `js/app.js:3503-3509` |
| Other reminders | Each feature's own settings | Fixed blocks of notification ids per feature | Nutrition check-in, Cycle, Sukoon, brain booster, combine re-test, bloods, morning temperature, monthly report, next walk, medicines, meals, rehab | Per feature | `js/localnotify.js:15-26`; `js/mealremind.js:1-20`; `js/rehab-remind.js:1-12` |
| Push while the app is closed | Sign-in and a coach link | Subscribes the phone | Daily check-in reminders and "QK updated your plan" from the coach server (**server**; needs a push key in `cloud-config.js`) | Push address on the server | `js/push.js:1-36` |
| Lock-screen wording | "Show detail" choice per account | Generic line unless chosen | All notifications | `S.prefs.lockDetail` | `js/localnotify.js:27-45` |
| "What got in the way?" | Confirmed skips only (2 in 14 days) | One optional question; a "just today" change or a "going forward" proposal with preview and undo | May change plan days or minutes only on acceptance | `S.barrier` (not synced) | `js/barrier.js:1-60` |
| Returning after a gap | Dates of last records | See finding 9 | Welcome-back line on Home, card in Mind, barrier "Welcome back", "We missed you", come-back load ramp | `S.mindPlus.backSeen`, `S.barrier.welcomed`, `S.memory.done` | `js/homecontext.js:74-95`; `js/mind-return.js`; `js/barrier.js:43`, `320`; `js/memory.js`; `js/app.js:1055` (`personal.welcomeBack`) |
| Follow-up card ("Checking in") | Pain flags, rough days, bests, skips, missed week, travel, Ramadan, one month, reminder time | At most one card; each shown once | Buttons can swap an exercise, mark pain better or worse | `S.memory.done`, `S.memory.said` | `js/memory.js:14-75`; `js/app.js:8008-8025` |
| Weekly review (four lines) | Sessions, plan changes, weigh-ins, sleep (see finding 4), quick-start choices | What changed, what helped, what is uncertain, one optional next step; 110 words at most | Shown in the Learn view. Points to a doctor under BMI 18.5 or for a falling weight under 18 | Nothing stored | `js/weekreview.js:1-75`; `js/learn-ui.js:117` |
| Monday report | Last week's sets, scores, food, walks | Snapshot per week; three numbers for Home; one focus | Report screen; Home card (needs a name, finding 5); Monday 09:00 notification (**native**, only with reminders on) | `S.reports`, `S.totals`, `S.prog.weekMomentDone` | `js/report.js:1-12`, `122`; `js/report-ui.js:1-18`; `js/app.js:462-490` |
| Send my week to QK | Tap | A text summary | Share sheet or clipboard; nothing sent by the app itself | Nothing | `js/app.js:5266-5274` |
| Backup | Tap | One JSON file: everything in the app state plus personal records kept beside it; sign-in tokens and watch-read data left out | Offered once on Home after the first real workout | `S.prog.backupOffered` | `js/app.js:5196-5201`, `5240-5252`; `js/owner.js:137-150` |
| Restore | A backup file | Checks it is a Shred backup | Replaces all data on the phone, then reloads | — | `js/app.js:5253-5265` |
| Delete all data on this phone | Typing DELETE | — | Removes every database, all stored keys, caches and pending notifications; drops the push address first | Nothing left | `js/app.js:5219-5238`; `index.html:1260-1264` |
| Delete coach account | Confirm box | — | Server account and its data removed. Phone data stays (**server**) | `S.serviceExit` | `js/app.js:3980-3985`; `js/sync.js:92` |
| Membership | Nothing | Shows details only from a real billing source | None. There is no billing code; nothing writes `S.membership` except test fixtures | `S.membership` (read only), `S.contactPrefs` | `js/membership.js:1-25` (stub by its own header) |

### 2b. The memory map

How to read it. **Decides** = some rule reads it and changes what the member is given. **Shown** = only displayed back. **Kept** = written and nothing reads it. Counts are from the script unless a line number is given.

**Profile and goals**

| Key | Written by | Read by | Used for |
|---|---|---|---|
| `profile` | Sign-up, Me, Nutrition, quick start (17 files) | 111 files | Decides almost everything. Field detail in section 3 |
| `goals` | `js/acts.js:203` | `js/acts.js` only | Decides the walk habit line |
| `goalRecords`, `goalNext` | `goalrecord.js`, `membership.js` | barrier, usage, talk | Decides goal-reached flow |
| `pendingGoal` | `js/app.js:8911-8924` | same | Decides the weight-goal chat |
| `firstChoices`, `qkToday` | `js/quickstart-ui.js:47` | learn-ui, weekreview | Shown; one line in the weekly review. Only saved with "Remember" on |
| `commit` | `js/motivate.js:28` | `motivate.js` | Decides this week's target and "weeks kept" |
| `signature` | `js/app.js:9129` | `js/app.js:9130-9131` | Shown (movement comparison) |
| `contactPrefs` | `membership.js` | membership, remember | Decides how often the team checks in |
| `membership` | Nothing in the app | membership, usage, motivate | Stub until billing exists |
| `acq`, `acqShareAt`, `serviceExit`, `feedback` | entry-ui, acquisition, app, usage | same | Measurement only |
| `longevity`, `senses` | bloods-ui, senses-ui | 33 files / 3 files | Decides (other departments) |

**Training and classes**

| Key | Written by | Read by | Used for |
|---|---|---|---|
| `sessions` | app, run-ui, setsync | 62 files | Decides load, streak, scores, reports |
| `classes`, `program`, `plan`, `customPrograms` | app, quickstart, learn-ui | 16 / 17 / 26 / 3 files | Decides |
| `loads`, `feels`, `muscleFeel`, `prog`, `opps`, `oppLog`, `opportunities`, `planChange`, `todaySwap`, `timeCap`, `trainPick`, `easyMoves`, `wl`, `workouts` | app and helpers | 1–9 files each | Decides (script only, except `muscleFeel` `js/app.js:1011`, `feels` `js/app.js:1055`) |
| `workoutNotes` | `js/app.js:8129` | `urgent-note.js:87`, coach summary | Decides urgent-word check; Shown |
| `exNotes` | `js/app.js:8818` | `js/app.js:8472`, `8809` | Shown |
| `hybrid`, `athlete`, `combine`, `lab`, `jumps`, `sprints`, `vbt`, `fight`, `gaits`, `knees`, `romTyp`, `posture`, `weakLinks`, `trials`, `deep`, `twin`, `validation`, `experiment`, `trainAsk`, `perflabCovers`, `labels`, `totals`, `run`, `runs`, `runRamp`, `walking`, `outside`, `burns`, `sweat`, `coachPhoto` | Their own screens | 1–9 files each | Belong to other audits; script only |
| `runSegments`, `runGear`, `runWeekGoal`, `runPrivacy`, `runSocial` | `js/hybrid-ui.js:27-29`, `329`; `runprivacy.js:57`; `runsocial.js:15` | same files | Used through helper functions the script missed. Detail not checked |
| `hybridOffer` | Never set; only deleted (`js/app.js:7109`) | — | Dead entry |
| `hybridDraft`, `runRoutes`, `runGearDefault` | No writer found | No reader found | Dead entries (script only) |
| `pelvicTilt` | `js/app.js:3097` | Nothing | Kept |

**Rehab, body, nutrition** (other audits own these; listed for completeness, script only)

| Key | Written by | Read by |
|---|---|---|
| `rehab`, `joints`, `jointFlags`, `jointKeep` | app, rehab screens | 27 / 9 / 5 / 1 files |
| `scans`, `bioScan`, `fitage`, `vitals`, `healthBody` | app, scan screens | 16 / 3 / 4 / 11 / 2 files |
| `food`, `mine`, `bowls`, `gut`, `gutGuide`, `suppCheck` | food screens | 61 / 4 / 3 / 3 / 2 / 1 files |
| `ticks` | — | Supplement ticks are really at `S.food.supp.ticks` (`js/food.js:659`); the top-level entry looks unused |

**Mind and wellbeing**

| Key | Written by | Read by | Used for |
|---|---|---|---|
| `moodLog` | moodui, mood | 18 files | Decides care card, patterns, reports |
| `calm`, `reflect`, `worry`, `mind`, `mindPlus`, `brain`, `brainCheck` | Mind screens | 4–17 files | Decides Mind suggestions; return card |
| `mindLog` | Sign-up and one Home question (`js/app.js:1213`, `7438`) | `js/weekreview.js:49` only | Wrong source for weekly sleep (finding 4) |
| `mindReply` | app | `js/memory.js:110` | Decides one follow-up card |
| `mindShare`, `mindTools`, `mindPending`, `mindAdapt`, `moodCare`, `moodSkip`, `calmRemind`, `help` | Mind and help screens | 1–8 files | Decides (script only) |
| `memory` | `js/app.js:8016-8021` | `memory.js:19`, `care.js:148` | Decides which follow-up has been asked |
| `care` | `js/care.js` | app, care | Decides the one check-in a day; heard phrases. Not synced except a summary |
| `remember` | `js/remember.js` (via Talk) | talk-ui, sync | Shown; shared with coach only at scope "share". Not used by any plan rule (finding 7) |
| `barrier` | barrier, barrier-ui, membership | app | Decides plan exceptions and proposals |
| `reported` | connections | connections | Script only |

**Sleep, recovery and daily check-ins**

| Key | Written by | Read by | Used for |
|---|---|---|---|
| `readiness` | app, readyone | 39 files | Decides today's advice and offer; trends; reports |
| `readyOffer` | app | `checkin-entry.js:40` | Decides whether the easier session applies today |
| `checkins` | app | 13 files | Decides food check-in, evidence; only the time goes to the server |
| `checkin` | app | app | Today's working copy |
| `checkinLog` | Old data only; moved into `readiness` at start (`js/readyone.js:42-56`) | memory, mind, dash, food | Legacy |
| `dayBrain` | brain-today | 18 files | Decides today's settings (other audit) |
| `pmodel` | `personal-model-app.js:24` | brain-patterns, learn-ui | Shown. Shadow mode: does not change the plan |
| `modelCoverage` | health-ui | personal-model-app | Decides which sources the model may read |
| `life` | `js/lifelog.js:19` | brain-report, care, learn | Shown (lifelong record), one care follow-up |
| `acts` | `js/acts.js` | acts, wins | Decides walk wins |
| `habits` | habits-ui | habits, dash, sync, report | Decides the tick list; synced to coach |
| `sleepLog` | `js/sleep-core.js:99-114` | sleep-ui, daily-inputs | Decides sleep inputs. Not read by the weekly review |

**Other departments** (script only): `bloods`, `bloodPlan`, `hormones`, `hearing` (read inside `js/hearing-ui.js:22`), `lg`, `beauty`, `skin`, `skinCheck`, `family`, `familyUnshare`, `cycleFlag`, `health`, `healthSaved`, `faith`, `worship`, `khatam`, `ramadanPins` (`js/app.js:768`), `reader`, `coachProgram`, `assistSaid`, `aiChat`, `askLog`, `board`, `won`, `scoreCorrections`, `reports`.

**Harmless settings**: `ownerUid`, `cloud`, `prefs`, `calmPrefs`, `chat*`, `measure`, `weekTargets`, `compTz`, `remindShown`, `winsSeen`, `liftSeen`, `walkSeen` (`js/app.js:426-430`), `weather`, `weatherAsk`, `swapOff`, `rescueOff`, `labServer3d`, `wonSync`. `privateVisit` is only ever deleted (`js/app.js:365`): a leftover.

**Kept outside the main state** (`js/owner.js:105-132`): the sign-up draft, launch-switch overrides, the unreadable-data copy, photo databases (`shred_photos`, `shred_skin`, `shred_hair`, `shred_scalp`, `shred_rehab_imaging`) and the encrypted Cycle store. Photos are not in the backup file (stated in `js/skincheck-ui.js:10`; other photo stores not checked).

### 2c. What leaves the phone

Only when the member has signed in and linked a coach (**server**). From `js/sync.js:288-463` and the pinned lists in `tests/privacy-payloads.test.mjs:118-127`, `201-204` (test read, not run).

| Sent | Detail | Evidence |
|---|---|---|
| Training sets | Each set | `js/sync.js` `pushSets` |
| Check-ins | The time only, no answers | `js/sync.js:307` |
| Food | Day totals, places, a week summary, last food time | `js/sync.js:314-329` |
| Profile basics | Name, goal, sex, age, area, weekly goal, plan, programme, last seen | `js/sync.js:449-456` |
| Scores and weekly report | Mind part, stress and calm removed first | `js/sync.js:369-376` |
| Habits, pain flags, sleep baseline, performance, correctives, blood plan, brain summary | Fixed fields | `js/sync.js:379-393` |
| Care summary | Counts, plus any memory the member marked "Share with my coach" | `js/sync.js:455`; `js/remember.js:192` |
| Rehab | Only if shared | `js/sync.js:400-417` |
| Board | Only with consent; nickname | `js/sync.js:337-356` |
| App opened | One "open" event per start | `js/sync.js:129`; `js/app.js:3996` |
| Usage counts | Only if "Share usage counts" is on (off by default) | `js/usage.js:1-4` |
| Never sent | Cycle (`cycle_flag` is always null), hormones, mood and mind entries, family, skin and hair, scans and vitals, faith, gut and supplements, AI chat, the remember store unless shared, bloods unless sharing is switched on | `js/sync.js:392`; `tests/privacy-payloads.test.mjs` NEVER list |

Separate from the coach server: "AI replies from Muhammad" sends the message, first name, goal and a food and training summary to an AI company when switched on (`index.html` settings text near line 1250). Adults only (`js/aigate.js`). The sending code itself: not checked.

---

## 3. Intelligence

### Facts about the person that change what they are given

| Fact | What it changes | Evidence |
|---|---|---|
| Route chosen at sign-up | Which programme family, whether food is asked, Home's focus, the first screen after set-up | `js/app.js:7102-7114`; `js/homeplan.js:91-98`; `js/today.js:53-65` |
| Days a week, where they train | Programme pick, plan days, weekly goal | `js/app.js:7450`, `7582-7583` |
| Experience (full path only) | Programme pick; hybrid running level | `js/app.js:7195`, `7450` |
| Age | AI on or off; youth rep and load limits; Cycle offer; no calorie deficit under 18; weekly review wording | `js/aigate.js`; `js/youth.js`; `js/app.js:7400`; `js/weekreview.js:68-70` |
| Sex | Calorie formula and floor; Cycle eligibility | `js/nutrition.js:1436`, `1542` |
| Today's check-in | Advice, readiness score, an offered easier session, Home's step | `js/app.js:6440-6475`; `js/today.js:39-46` |
| Logged training history | Ease or push (`learn.adjust`), come-back ramp, light weeks, muscle-feel set changes | `js/app.js:1055`, `1011`, `3136-3146`; `js/learn.js:158-163` |
| Usual meal times | When a meal reminder fires (needs 5 logged days) | `js/mealremind.js:3-7` |
| Usual training hour | A follow-up asking to move the reminder (8+ sessions in 4 weeks) | `js/memory.js` rule 8 |
| Confirmed skips and their reason | A fitted proposal (shorter, other kit, fewer days) | `js/barrier.js` |
| Step band (from job or Home question) | Daily burn in the calorie sum | `js/nutrition.js:1440` |
| Sleep and stress scores from sign-up | Supplement context; Mind line on the preview; a starting "recovery level" that the ease rule ignores | `js/food.js:595-596`; `js/learn.js:69`, `139` |

### Facts collected that change nothing, and should

| Fact | Where it stops | What it should do |
|---|---|---|
| Limitation area ("yes, my knee") | Programme pick and quick start only | Feed the same list the workout builder works around, and offer the rehab check |
| Shift pattern | Stored, never read (`js/app.js:7170`) | Move reminder times and training slots on shift days, or stop asking |
| Wellbeing time of day | Stored, never read (`js/app.js:7186`) | Time the calm reminder and Home's calm step |
| Email | Stored, never read (`js/app.js:7649`) | Pre-fill sign-in, or do not ask |
| Work type | Only sets the step band and one line of preview text (`js/app.js:7168`, `7519`) | Could shape session length and desk-posture work |
| Things said in "What QK remembers" | Shown and shared only | A stated preference or barrier should reach the plan |
| Personal model links (`S.pmodel`) | Shown only (shadow mode) | A decision for QK: when is a learned link strong enough to act on |
| Logged nights (`S.sleepLog`) | Not read by the weekly review | Replace the `mindLog` read |
| Quick-start choices with "Remember" off | Gone when the app closes | Tell the member plainly, or keep the minutes choice at least |

### Things the app should remember and does not

- Height and weight on the short path (finding 3).
- Whether the member is under 13, or declined to give an age. There is no stored "age not given" state to act on.
- That a limitation was declared, once the first plan is accepted.
- A single definition of "last active day" (finding 9).

---

## 4. Cross-effects

| From | To | Path | State |
|---|---|---|---|
| Check-in | Training | Check-in → advice → offered easier session → applied on tap → today's weights | Works (`js/checkin-entry.js:33-40`; `js/app.js:1052-1055`) |
| Check-in | Home | Readiness level → Home context → main card and wording | Works (`js/homecontext.js:38-62`) |
| Rehab | Home and reminders | Active or paused rehab → restricted day → no training reminder, no walk push | Works (`js/reminders.js:51-58`; `js/homecontext.js:49-52`) |
| Safety hold (illness, urgent bloods) | Home, training | Hold beats every other step, including a half-done workout | Works (`js/today.js:27-34`) |
| Cycle | Training | "Lighter today" joins the same load sum | Works at the join (`js/app.js:1055`); Cycle side not checked |
| Ramadan, travel | Training, follow-ups | Load change; "Eid Mubarak" and "Welcome back from your trip" cards | Works (`js/app.js:1055`; `js/memory.js` rule 6) |
| Blood plan | Training | Urgent result: no added sets that week | Works at the join (`js/app.js:1055` `bpUI.adjust`) |
| Sign-up sleep and stress | Supplements, Mind preview | `sleepScore`, `stressScore` | Works, thin (`js/food.js:595-596`) |
| Sign-up limitation | Daily training | — | **Missing** (finding 2) |
| Sleep log | Weekly review | — | **Missing** (finding 4) |
| "What QK remembers" | Any plan | — | **Missing** (finding 7) |
| Shifts | Reminders, plan | — | **Missing** |
| Quick-start minutes | Weekly review | `firstChoices` → "short sessions still counted" | Works only with "Remember" on (`js/weekreview.js:48`) |
| Sign-up | Nutrition targets on the short path | — | **Missing** until height and weight are given elsewhere (finding 3) |
| Age | Cycle, AI, youth limits | One stored age read in three places | Works when age is given; fails open for training when it is not (finding 1) |

---

## 5. Against the specialist

**A good coach at a first meeting.** They would not start without knowing age and sex, and they would write the bad knee at the top of the programme card. The app lets both slide (findings 1 and 2). They would also weigh and measure, or say why not; the short path does neither and does not come back to it (finding 3). On the other hand, the app is better than most coaches at not over-asking: one question a day, none on day one, two "not now" answers and it stops (`js/laterq.js:27-35`; `js/askbudget.js`).

**A behaviour-change psychologist.** They would approve of: asking "what got in the way?" only after a confirmed skip, never after silence (`js/barrier.js:3-6`); one optional question a day; reminders that stop after two ignored days (`js/reminders.js`); no day-counting in the Mind return card. They would object to the mixed voice on lapses: one part of the app says "no streaks, no shame", another says "It's been 9 days" and "The rule is never miss twice" (`js/app.js:1153-1154`), and a third keeps a streak ring (`js/app.js:1386`). They would also ask for one owner of the come-back message so that two or three do not arrive in the same visit.

**A clinician reviewing the wording.** Statements made as fact with no source in the code:
- "Five minutes of slow breathing helps your body switch from training to recovery." (`js/today.js:45`, `51`)
- "Recovery is where the progress is made." and "Muscles rebuild between sessions." (`js/today.js:48`; `js/homeplan.js:68`)
- "Recovery is where the muscle is built." (`js/app.js:1152`)
- "Winding down helps recovery." (`js/homeplan.js:58`)
These are mild and broadly accepted, but the house rule is a citation or a [J] label, and they have neither.

**Thresholds with no citation and no [J] label** (files checked for either marker; none found):
- `js/learn.js`: stages at 14 days / 6 sessions and 28 days / 12 sessions; ease at trend −3%, reps in reserve under 1, slow-down 35%, sleep under 6 hours; push at 90% kept; load 0.95 / 0.90; one set more or fewer.
- `js/memory.js`: pain asked after 3 days then weekly; best counted at +0.5%; reminder-time rule at 1.5 hours and 8 sessions.
- `js/readyone.js:8-12`: the numbers behind Great / OK / Rough. They are marked as estimates and kept out of trends, which is the right handling, but the mapping itself is unlabelled.
- `js/reminders.js`: 30-minute lead, quiet hours 23:00–08:00, pause after 2 misses.
- `js/mealremind.js`: 14-day look-back, 5 logs, 45-minute grace.
- `js/motivate.js`, `js/today.js` (21:00 "late"), `js/store.js` streak rule.
- `js/weekreview.js:68`: the BMI 18.5 cut-off is standard but uncited here.
- `js/rehab-remind.js:1-3` quotes a trial ("16% vs 34% dropout") with no reference.

Labelled properly: `js/youth.js` (two position statements with DOIs, limits marked [J]), `js/barrier.js`, `js/usage.js`, `js/mind-return.js`, `js/homecontext.js`, `js/firstaction.js`. The check-in scale cites Saw 2016 in `js/personal.js:19`.

**What only real members or clinicians can settle.** Whether the 5–10% ease rule in `js/learn.js` helps or just under-loads people. Whether the one-tap check-in is honest enough to steer a session. Whether under-18s should be allowed in at all without a parent step in the main app. Whether two ignored reminders is the right point to go quiet.

---

## 6. Ease

Word counts are of the fixed text in `index.html` for each screen (tags and comments stripped). Text drawn by code is extra and not counted.

| Screen | Fixed words | Buttons | Inputs | Note |
|---|---|---|---|---|
| Welcome (`#obStart`) | about 37 | 4 | 0 | Clear |
| Try something now (`#qkStart`) | about 42 | 10 | 2 | Four choices, four minute chips, a typed box and a tick box on one card. The "Remember on this phone" tick is off by default and its effect is easy to miss |
| About you (`#obAbout`) | about 15 | 1 | 1 | Short, but nothing is required (finding 1) |
| Route, goal, sport, role, injury, wellbeing | 7 to 18 each | drawn by code | 0 | Short |
| Lifestyle (`#obLife`) | about 25 | 2 | 0 | Short path shows only the limits question |
| Training (`#obTrain`) | about 43 | 1 | 0 | Fine |
| Body (`#obBody`, full path) | about 99 | 8 | 5 | The heaviest question screen |
| Food (`#obFood`, full path) | about 44 | 2 | 2 | Diet style, training-day shift, pace, allergies and weigh-in day on one screen |
| Mind (`#obMind`, full path) | about 60 | 5 | 0 | Two 1–10 scales, a Cycle offer and "watch or ring?" together |
| Bloods (`#obBloods`, full path) | about 30 | 3 | 0 | Fine |
| Plan preview (`#ob3`) | about 109 | 13 | 5 | Three ways out (Use my plan, Decide later, Skip the email), day chips, an email box and a name box. The busiest step, at the moment of commitment |
| Home (`#today`) | about 72 | 25 | 0 | 53 named blocks can appear. The fold keeps one secondary card up (`js/homeplan.js:48-50`) |
| Me: Profile and Settings (`index.html:1014` on) | about 2,390 | 153 | 76 | 20 fold-outs. See finding 10 |

Steps. Short path: welcome → about → route → one route screen → training (with the limits question) → preview → Use my plan. About six screens. Full path adds body, lifestyle, food, mind and bloods: about eleven. These are counts from the screen order in `js/app.js:7051`, `7076`; I did not tap through.

Jargon and wording seen on the journey:
- "Answer all four questions (counts for your weekly Recovery)" (`index.html` `#morningCheck`). A new member does not know what "weekly Recovery" is.
- "HRV" on the Home button "Measure HRV · 1 min".
- The readiness score shows as "62/100" with no line saying what moves it, beyond the reasons list.
- Two delete actions with similar names: "Delete all data on this phone" and "Delete my coach account". The screen text does explain the difference (`index.html:1260-1264`), which is good; they sit far apart on a long page.
- The backup card in Settings does not say the file can be read by anyone who holds it. The one-off Home card does (`js/app.js:5246`).
- The delete step is typed ("DELETE"); the coach-account delete is a plain browser confirm box (`js/app.js:3982`). Different weights for similar harm.

---

## 7. Ranked fixes

| # | Fix | Size | Code alone? | Needs from QK |
|---|---|---|---|---|
| 1 | Make gender and age required on the About screen (with "prefer not to say" for gender). Remove the `male` default; treat unknown sex and age as unknown everywhere. Say clearly what happens under 13 | Medium | Yes for the screen. The under-13 rule is a decision | Minimum age, and whether under-18s need a parent step in the main app |
| 2 | Carry the sign-up limitation into the list workouts work around, and offer the rehab safety check when the answer is "yes" | Medium | Yes | Confirm with the physio which areas map to which avoided moves |
| 3 | Add height and weight to the Home one-a-day questions (or ask on first opening Nutrition) | Small | Yes | None |
| 4 | Point the weekly review at the sleep log and full check-ins, not `mindLog` | Small | Yes | None |
| 5 | Let the Monday card show for members with no name (use the same test as the notification) | Small | Yes | None |
| 6 | Stop asking shift pattern, wellbeing time and email, or wire each to one real effect | Small to medium | Yes | Choose: remove or use |
| 7 | One come-back rule: one gap length, one message a visit, one voice (no day counts) | Medium | Yes | The gap length and the wording |
| 8 | Decide what "streak" means or retire it; align `store.streak`, the ring and "weeks kept" | Small | Yes | The decision |
| 9 | Add a source or a [J] label to every number in `learn.js`, `memory.js`, `readyone.js`, `reminders.js`, `mealremind.js`, `motivate.js`, `today.js`; add sources for the recovery and breathing lines | Medium | Partly | Sign-off on each judgement number; references for the claims |
| 10 | Let confirmed preferences and barriers in "What QK remembers" reach the plan (for example "mornings only", "no barbell") | Large | Partly | Which kinds of statement may change a plan without a coach |
| 11 | Split the Me page: Profile, Privacy and data, Reminders, Coach, Advanced | Large | Yes | Agree the grouping |
| 12 | Plan preview: move the email and name to after acceptance; keep two buttons | Small | Yes | None |
| 13 | Say on the backup card that the file is readable; consider a password | Small (text) / medium (password) | Yes | Whether a password is wanted |
| 14 | Remove dead inventory entries (`hybridOffer`, `hybridDraft`, `runRoutes`, `runGearDefault`, `privateVisit`, top-level `ticks`) and either use or stop saving `pelvicTilt` | Small | Yes | None |
| 15 | Decide when the personal model may act, with a written evidence bar | Large | No | The rule, and real member data to test it |
| 16 | Make "Remember on this phone" clearer on quick start, or keep the minutes choice by default | Small | Yes | The default |

---

## 8. Not checked

- I ran nothing: no unit tests, no browser tests, no build, no phone. Every statement is from reading code. Line numbers in `js/app.js` are from long lines I often read only the first 400–900 characters of; detail past that point was not seen.
- The memory map script misses reads through other variable names and helper functions. Rows marked "script only" were not confirmed by hand.
- `recommendProgram` (how the injury list shapes the first programme): not found, not read.
- Whether the Nutrition tab asks for height and weight when they are missing.
- Where and when notification permission is first asked; the full body of `js/reminders.js` past line 95, `js/mealremind.js` past line 30 and `js/rehab-remind.js` past line 22.
- `js/entry-ui.js`, `js/acquisition.js` (campaign links and invitations), `js/usage.js` beyond its header, `js/habits.js`, `js/goals.js`, `js/acts.js`, `js/wins.js`, `js/reward-loop.js`, `js/signals.js`, `js/daily-inputs.js`, `js/brain-today.js`, `js/brain-patterns.js`, `js/personal-model.js` (the model's own rules), `js/lifelog.js` and `js/care.js` past their headers, `js/weekly.js`, `js/weekly-summary.js`, `js/report.js` past their headers, `js/lock.js`, `js/homecard.js`, `js/homeview.js`, `js/homestrip.js`, `js/todaycard.js`, the first-day tour's stored state, and the "Did you train?" card.
- The Sign in path (email code) beyond `js/sync.js:88-92`, and the coach server itself. Nothing about whether a server, keys or accounts are set up.
- The AI reply path and exactly what it sends.
- The Cycle store, photo stores and whether each is in the backup file (only the skin check's own statement was read).
- The Studio shell (`studioShell` switch is on): how it re-orders or re-skins Home. All Home findings are from the classic markup in `index.html` and `js/app.js`.
- The service worker, storage limits and what happens when the phone is full, beyond the save-failed messages in sign-up.
- Existing reviews in `docs/review/` and `docs/roadmap/privacy.md` were not read, so some findings here may already be known.
- Real behaviour over time: whether members answer the daily question, ignore reminders, or return after gaps. Only live use can show that.
