# Fixes: sign-up, profile, Home, memory and the shared health profile

Branch `claude/5s-fix-journey`. Written 23 Dec 2026. Answers the audit report `01-journey-tracking-memory.md`.

How to read this. Each finding is marked **Fixed** (how, and the test that proves it), **Already fine**,
**Not done** (why) or **Needs a named reviewer** (the id in `docs/clinical-review/journey.md`).
[J] means "the app's own judgement, not a study". No clinician's name or approval is recorded anywhere: nobody has
reviewed these rules yet.

---

## Built first (other areas depend on it)

### The shared health profile: `js/health-profile.js`

**Fixed.** One reader for every condition or medicine a person has declared anywhere in the app:
`healthFlagsOf(S)`, `hasFlag(S, id)`, `CONDITIONS`. It joins the four places a declaration can live and decides
nothing by itself. Each department keeps its own rule and reads the flag here.
Test: `tests/health-profile.test.mjs` (26 checks).

### The medical-conditions question (QK's instruction)

**Fixed.** One step, `obHealth`, on both the short and the full sign-up, just before the plan.

- "Do you have any medical conditions or take regular medicines?" with tap chips: diabetes, high blood pressure,
  heart condition, kidney disease, thyroid, PCOS, asthma, anaemia, joint or back problem, liver, pregnant or
  breastfeeding, other. A medicines box. "None" is one tap and moves on by itself.
- PCOS and pregnancy are not shown to men. Pregnancy is not shown to under-18s.
- "Skip for now" is stored as **not answered**, never as "none". Home asks once more, later, kindly. After that it
  stops asking. Supplement doses stay hidden until the person answers.
- It writes the existing flag storage, so every current reader keeps working.
- Me → Health and devices → **Health profile** lets the person change it at any time.
- Health answers stay on the phone. `tests/privacy-payloads.test.mjs` has a new block that proves the conditions, the
  medicines text and the safety answers are in no upload (49 checks pass).

Tests: `tests/health-intake.test.mjs` (49), `tests/health-signup-ui.cjs` (browser, 53 checks).
Review: J-HEALTH-1, J-HEALTH-2.

---

## The ten findings

### 1. Sex and age could be skipped; the person was then treated as an adult man

**Fixed.**

- The About screen now needs both answers. "Other or prefer not to say" is a full answer for the first.
- **Under 13:** sign-up stops with a kind message ("Shred is for ages 13 and over…") and keeps nothing. The age box
  in Me refuses under 13 too. Under-18 rules are exactly as before.
- **Sex not given:** the stored default is kept so older code still runs, but a new mark (`profile.sexGiven`) says
  whether the person ever answered. Where it is false, the calorie estimate uses the midpoint of the two equation
  constants and says so. Nobody is silently a man.
- **Age unknown:** the stricter under-18 training limits apply until an age is given. Home asks once, kindly.

Tests: `tests/person.test.mjs` (39), `tests/health-signup-ui.cjs`, `tests/onboarding-ui.cjs` (the old "skipping is
fine" case was rewritten, with a dated comment, because the behaviour changed on purpose).
Review: J-AGE-1, J-AGE-2, J-SEX-1.
Member-visible: sign-up is three taps longer (gender is required; health; safety).

### 2. "Any limits on exercise?" was used once and forgotten

**Fixed.** I checked how the workout builder reads it: it reads `profile.pain` (keys: shoulder, knee, back, elbow,
wrist, hip). Sign-up stored `profile.limitation = { area: 'Knee' }`, a label the builder never matched. The answer
is now carried into `profile.pain`, the same list "Anything hurting?" in Me edits, so it can be seen and un-ticked.
Changing the answer takes back only what it added. Areas the builder has no list for (neck, thigh, shin, ankle and
foot, general) change no exercise; the plan says so and points to the Rehab safety check.
Tests: `tests/limits.test.mjs` (16), `tests/health-signup-ui.cjs` (knee shows under "Anything hurting?").
Review: J-LIMIT-1 (the area map needs the physio's eye).

### 3. The short sign-up never asks height or weight

**Fixed.** The first need for them (the calorie target in Nutrition) now asks for just the missing ones in one step.
The plan preview says "No calorie target yet: add your weight in Nutrition." instead of showing a number built on a
guess.
Test: `tests/health-signup-ui.cjs` ("one step: only weight and height are asked").

### 4. Weekly review looked for sleep in the wrong place

**Already fine.** Fixed on the base branch before this work (commit 44421207).

### 5. No Monday card for members with no name

**Already fine.** Fixed on the base branch (commit 44421207).

### 6. Sign-up answers that were stored and never used

**Fixed.** One by one (`js/signup-uses.js`, test `tests/signup-uses.test.mjs`, 12 checks):

| Answer | What happens now |
|---|---|
| `shifts` (shift pattern) | **No longer asked.** Nothing read it and no rule was ready for it. The row is hidden; old answers are kept. |
| `wellbeing.time` (morning or evening) | **Used.** It sets the first time offered for the Sukoon reminder (07:30 or 20:30, [J]). The person can change it. |
| `minutesWanted` | **Dead reads removed.** Nothing ever wrote it. |
| `pelvicTilt` | **Used.** The last reading is shown beside the next one ("Last time: …"). |
| `email` | **Used.** It pre-fills the sign-in box, on the phone only. It is not sent anywhere by this change. |

### 7. Three memories, only one changed anything ("learns behaviour over time")

**Fixed, within the limits the brief set** (small, explained, reversible, never above a safety hold).

- **The log-based learner (`js/learn.js`) is now guarded** (`js/learn-guard.js`). A learned "push" (one more set) is
  dropped while any hold is on, while a health condition on the careful list is declared, or when the member has
  switched learned changes off. A learned "ease" is kept. The app never adds work above a hold or a condition.
- **A switch:** Me → Training days and reminders → "Adjust my plan from what the app learns". Off means the plan
  stays as written.
- **What the member told the coach (`S.remember`) now reaches the plan, by offer only.** If an active note says
  mornings or evenings suit them, Home shows one small card: "Set your usual training time to the morning (07:00)?"
  with their own words quoted and "Nothing changes unless you accept." Accept, Not now, and Undo afterwards. Nothing changes without a tap. It is never shown during a hold, never
  on day one, and it uses the one-question-a-day budget.
- **The personal model** stays in shadow mode for load. Its one live suggestion (time of day) now shows on Home through
  the same card and the same rules, instead of only inside the Learn view.

Tests: `tests/learn-guard.test.mjs` (47).
Review: J-HEALTH-3, J-LEARN-1, J-LEARN-2, J-LEARN-3.
**Not done:** letting the personal model change load. The audit says this needs a written evidence bar and real
member data (ranked fix 15). That is QK's and a coach's decision, not code.
**Not done:** free-text notes such as "no barbell" changing exercises. Only the narrow morning/evening wording is
read, on purpose: a wrong guess from free text is worse than no guess.

### 8. Uncited numbers

**Fixed (labelled).** Every cut-off in `js/learn.js`, `js/memory.js`, `js/readyone.js`, `js/reminders.js`,
`js/mealremind.js`, the "late" hour in `js/today.js` and the streak rule in `js/store.js` now carries [J] in the code,
with what it decides. One real source was added: BMI under 18.5 in the weekly review (WHO Technical Report 894,
PubMed 11234459). The safety check cites the ACSM screening update (PubMed 26473759,
doi:10.1249/MSS.0000000000000664) for its topics only; the wording is the app's own.

Five Home lines stated a body effect as fact with no source. They now say only what the plan says:

| Was | Now |
|---|---|
| "Recovery is where the muscle is built." | "Enjoy the rest day." |
| "Recovery is where the progress is made." | "Rest is part of the plan." |
| "…slow breathing helps it switch to recovery." | "…slow breathing is a calm way to start." |
| "…helps your body switch from training to recovery." | "…is a calm way to finish the day." |
| "Muscles rebuild between sessions." / "Winding down helps recovery." | "Rest days are part of the plan." / "Time to wind down." |

**Not done:** `js/motivate.js` holds counts of sessions and weeks only (no health cut-off), so nothing was labelled
there.

### 9. Five "coming back" rules that did not agree

**Fixed.** One rule in `js/return-rule.js`: a week or more with nothing recorded is a return (7 days, [J]); one way of
counting (whole calendar days); one voice.

- Home, Mind and the "What fits this week?" card all read that one number. The card used 14 days before; it now uses 7.
- One message a visit: when the "What fits this week?" card is due, the "We missed you last week" follow-up waits.
- The coach line on Home no longer counts. "It's been 9 days. No guilt, just restart." is now "Welcome back. One short
  session today is a good start." "The rule is never miss twice" is gone.
- **Streak wording:** "12 days on plan. This is who you are now." is removed from the Home coach line. The data is kept.

Tests: `tests/return-rule.test.mjs` (19); `tests/goal-retention-1218.test.mjs` updated with a dated comment (7 days now
gives the card; a new check proves 6 days does not).
Review: J-RETURN-1.
**Not done, needs QK's decision (ranked fix 8):** the streak number still shows on the workout-done screen, the ring
and the badges ("7-day streak"). Those are celebrations a member may like. The audit asks QK to decide what "streak"
means or retire it. I left them and did not guess.
**Left alone on purpose:** the come-back load ramp after 14, 28 and 56 days (`js/personal.js`). It is a training rule.

### 10. The Me screen was one very long page

**Fixed.** Settings is now six rows that open, most-used first (`js/me-sections.js`):

1. Training days and reminders
2. Health and devices
3. You and your coach
4. Membership
5. Preferences
6. Your data and privacy

Nothing was removed. Every card and control was moved, not copied, so every id and every handler is unchanged. The
quick links at the top of Me ("Data sources", "Back up", "Delete data", "Membership") open the right section.

Measured on first view, same build, 390 px wide, signed-up member, old layout against new:

| What is visible before anything is opened | Before | After |
|---|---|---|
| Settings part: words | 239 | 18 |
| Settings part: controls (buttons, links, inputs, rows that open) | 21 | 6 |
| Whole Me screen: words | 297 | 76 |
| Whole Me screen: controls | 29 | 14 |

The audit's figures (about 2,400 words, 153 buttons) counted everything on the page, including what sits inside closed
folds. That total is unchanged on purpose: nothing was removed. What changed is how much a person meets at once.

Test: `tests/me-sections-ui.cjs` (browser): six rows; all closed at first; every id that was on Me before is still
there; the same number of controls plus the five new section rows; no id twice; 44 px rows; links from elsewhere open
the right section.
For other browser tests the shared fixture opens the sections (`qk_meopen`), as `qk_unfold` does for other folds.
**Not done:** the progress charts above Settings were not regrouped. They are already partly folded ("More progress").

---

## The exercise-safety question (asked for in the task)

**Fixed.** One short check on the same sign-up step and in Me → Health profile, in the app's own words:

- A doctor has told me not to exercise
- Chest pain, fainting or unusual breathlessness when active
- Ill with a fever now
- None of these (one tap)

"Yes" to either of the first two holds training and step challenges through the existing activity gate, with
"Please see a doctor before training". The hold stays until the member records "A doctor has cleared me to exercise"
(with a confirm). Un-ticking the answer does not lift it. That is no weaker than the existing holds. Fever uses the
existing ill-day hold for that day. The Longevity flags `exertionalSymptom` and `acuteIllness` are set from the same
answers. `urgentSymptom` is read by the hold but this screen does not set it: none of the three questions means
"urgent symptom now", and Help now already covers that.
Tests: `tests/exercise-safety.test.mjs` (38), `tests/activity-gate.test.mjs` (55), `tests/lg-privacy.test.mjs` (57),
`tests/health-signup-ui.cjs`.
Review: J-SAFE-1, J-SAFE-2, J-SAFE-3.

---

## Added for the training and longevity helpers (coordinator's note, 23 Dec 2026)

1. **Training's flags are now written.** Ticking Diabetes brings up "Insulin" and "Sulfonylurea tablets". Ticking
   Joint or back problem brings up "Osteoporosis or low bone density", "Joint replacement" and "Arthritis". They
   appear only after the parent chip is ticked, in sign-up and in Me, so the first view of the step is no longer.
   Stored in `S.profile.healthFlags`; read through `healthFlagsOf`. Review: J-HEALTH-4.
2. **`exerciseCleared`.** The "A doctor has cleared me to exercise" record now also stores this flag. It is offered
   in Me → Health profile when a hold is on, or when any condition is declared. Same confirm as before. The member
   can remove it ("Remove 'a doctor has cleared me'"). A new "yes" on the safety check removes it. Review: J-SAFE-4.
3. **Which key "None" uses.** An explicit "None" sets **both** `S.food.supp.confirmedNone = true` and
   `S.profile.healthConfirmedNone = true`. So the Longevity test (`any flag, or S.food.supp.confirmedNone === true`)
   already reads it. One thing to know: after a clearance record with no condition left, `exerciseCleared` alone is a
   flag, so "any flag is present" is true for that person.
4. **A written "no".** `js/health-profile.js` here now carries the same rule as the merged file: a stored `'no'` or
   `'false'` in `S.profile.health` is not a declared flag. `answerState` and `cautious` follow it. No test here
   assumed otherwise.

Tests: `tests/health-intake.test.mjs` (now 57), `tests/exercise-safety.test.mjs` (now 48), `tests/health-signup-ui.cjs`.

## The audit's ranked fixes, one line each

| # | Fix | Status |
|---|---|---|
| 1 | Gender and age required; no male default; under 13 | Fixed (finding 1) |
| 2 | Limitation into workouts; offer the rehab check | Fixed (finding 2) |
| 3 | Ask height and weight when first needed | Fixed (finding 3) |
| 4 | Weekly review sleep | Already fine |
| 5 | Monday card without a name | Already fine |
| 6 | Unused answers: use or stop asking | Fixed (finding 6) |
| 7 | One come-back rule | Fixed (finding 9) |
| 8 | Decide what "streak" means | Coach line fixed; the rest needs QK's decision |
| 9 | Source or [J] on every number | Fixed (finding 8) |
| 10 | Confirmed preferences reach the plan | Partly: time of day, by offer (finding 7) |
| 11 | Split the Me page | Fixed (finding 10) |
| 12 | Plan preview: move email and name after acceptance | Not done. It changes the sign-up order that some seventy browser tests walk; it needs its own pass. |
| 13 | Backup card: say the file is readable | Fixed (one sentence on the card). A password was not added: that is QK's decision. |
| 14 | Remove dead inventory entries | Not done. `js/owner.js` is a shared file and the entries do no harm; `pelvicTilt` is now used. |
| 15 | When may the personal model act | Not code. Needs QK and a coach (see finding 7). |
| 16 | "Remember on this phone" on quick start | Not done. Needs QK's choice of default. |

---

## What the research reports add (R1, R2, R3, master report)

- R3 suggests one plain sign-up question about past or current eating problems, leading to calorie-free mode. **Not
  built here.** It is a new clinical gate and belongs with the nutrition and mind work, with a named reviewer.
- R1 and the master report: no screening test predicts injury. The safety check here makes no such claim. It asks,
  and holds; it does not score.
- Master report item "Starting at sign-up did not switch on the beginner protections" belongs to the training area.
  Not touched here.

## What a member will notice

1. Sign-up asks for gender (with "prefer not to say") and age, and will not go on without them.
2. Under 13: sign-up stops kindly.
3. One new step before the plan: health conditions, then a three-line safety check. Both have a one-tap "None".
4. A "yes" to the doctor or chest-pain question holds training until they record a doctor's clearance.
5. A declared sore area now changes which exercises the daily workout picks.
6. Adults who answer "None" see supplement doses without a second confirmation; people who skip do not.
7. Nutrition asks for weight and height in one step when it first needs them.
8. Shift pattern is no longer asked.
9. Home may show one small "Set your usual training time to the morning (07:00)?" card, with Undo.
10. With a declared condition or a hold, the app no longer adds an extra set by itself.
11. Coming back after a week: one "Welcome back" message, no day counts. The "What fits this week?" card now comes
    after 7 days, not 14.
12. Five Home lines are plainer (table above).
13. Settings is six rows that open. A new switch: "Adjust my plan from what the app learns".
14. The backup card says the file is not locked.

## Tests

- All unit tests (`test:unit`, 582 commands): 581 pass. The one that fails is the speed test (`tests/perf`), which
  runs over its limit when other helpers' tests share the machine; it failed the same way before this work.
- Browser tests run and passing (36 files): health-signup-ui, me-sections-ui, e2e, a11y, bloodsplan-ui,
  onboarding-ui, plan-acceptance, plan-short-path-ui, signup-short, signup-nine, signup-branches, simplicity-ui,
  hybrid-ui, rehab-journey, screens-flow, sport-levels, supp-gate-ui, food.e2e, menus.e2e, cloud-e2e, home-context,
  ux-nav, ux-journeys-1218, something-changed, coach-msgs, care-ui, health-ui, mood-ui, picture-ui,
  coach-intel-milestone, goal-present-1218, mind-plus-ui, retention-1215.
- Browser tests that fail, and fail the same way on the commit this branch started from (checked by running them
  there): `ease-ui` (Mind is 3.20 screens tall, limit 2.5), `ease-audit` (two filled buttons on Longevity),
  `privacy-page` (heading count 23 against 24), `studio-coach-ui` (15 of 16). None is in this area.
- **Not run:** the other 120 or so browser files. One browser runs at a time across all helpers and the queue was
  long. The coordinator should run the whole `test:e2e` after merging.
