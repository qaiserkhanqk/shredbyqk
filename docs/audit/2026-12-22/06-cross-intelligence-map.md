# 06. Cross-department intelligence map

Audit date: 22 December 2026. Branch `claude/five-star`. Read-only.
Method: followed the imports and the stored keys (`js/owner.js`) through `js/`. Every row below names the code that was opened. Anything not opened is in section 8.

How to read the right-hand column: `file:line` or `file function()`. "grep" means the claim rests on a search for who reads a key, not on reading every caller.

---

## 1. In one page

The ten findings that matter most, most serious first.

| # | Finding | Evidence |
|---|---|---|
| 1 | **Symptom flags set in Longevity stop nothing.** The Longevity model keeps `urgentSymptom`, `exertionalSymptom` and `acuteIllness`. They only change the Longevity "next action" label. No other module reads them, so a person who reports a symptom on exertion there still gets a normal training day from every other screen. | `js/lg-model.js lgModel()` (safety object); grep for the three names finds only `lg-core.js` and `lg-model.js` |
| 2 | **Blood results change nothing except an urgent hold.** The food re-ranking, the lighter day, the deload check and the easy cardio are all built, but each runs only for a rule with a recorded clinical review, and the review list is empty. So today every accepted blood suggestion is a note. This is a sign-off gap, not a code gap. | `js/bloods-rules.js` (`REVIEWED = {}`, `RULES_REVIEW 'not-reviewed'`); `js/bloodsplan.js:303 applied()`, `:314 foodBias()`, `:350 forSession()` |
| 3 | **There are two readiness deciders, not one.** The older morning-check path (`recommendToday`) and the daily brain (`decideToday`) each decide "lighter or not" from overlapping signals, with different cut-offs. They meet only at the end, where the lowest weight wins. That is safe, but it is two specialists who do not talk; it gives two explanations for one day. | `js/app.js:1042 readyFromCheck()`, `:1051–1056 todayAdjust()`; `js/personal.js:332 combine()`; `js/load.js recommendToday()`; `js/brain-today.js decideToday()` |
| 4 | **Calorie and protein targets are blind to the rest of the app.** Targets come from the profile and the planned training days. Logged training load, sleep, cycle, blood results and readiness never move them. Rehab and a cycle window only stop a weekly cut. | `js/nutrition.js maintenance()`, `targets()` (about 1400–1570); `js/food-target.js targetOn()`; `js/adapt.js:140,167–168,179` |
| 5 | **Most of the brain's food and recovery "decisions" are sentences.** Only intensity, volume and a rest day carry a number. Eat-enough, protein, portion, vitamin D, B12, iron, sleep-early, fluids, no-HIIT and after-iftar are text; no other file reads those values, so the meal plan and the session never change. | `js/brain-rules.js` (settings table); grep for `'eat-enough'`, `'vitamin-d'`, `'no-hiit'`, `'sleep-early'`, `'suhoor-iftar'` finds no reader outside it |
| 6 | **Two separate period records.** The weight screen keeps its own period starts (`S.food.periods`). The weekly weigh-in logic uses that one. The encrypted Cycle module keeps the real log and does not feed it. A woman who logs in Cycle only gets no cycle allowance on her weekly weigh-in. | `js/food.js:2596,2629`; `js/signals.js cycle()`; `js/food.js:2467`; cycle modules import only each other (import list) |
| 7 | **Cycle reaches training only by her own tap, and reaches food not at all.** The lighter day is an offer from her own logs (good, and evidence-led). Cravings and irritability are collected but no rule uses them. The Food supplement check is handed "no cycle status", so PMOS or thyroid declared in Cycle does not gate doses there, though it does on the bloods screen. | `js/cycle/energy.js energyToday()`, `lighterToday()`; `js/app.js:1055`; node check of signals read by rules; `js/food.js:171` (`cycleStatus: () => null`), `:596`; `js/bloodsplan-ui.js:189` |
| 8 | **The AI coach is told very little.** Muhammad's context is today's workout, today's food, sessions this week, days since weigh-in, prayer times, recent check-ins, last mind log and water. Rehab is hard-coded to `null`. No blood results, no cycle, no brain decision, no Longevity. He cannot say why today is lighter. | `js/app.js:3680–3701 assistCtx()` (`rehab: null`), `:3703–3712 coachCtx()` |
| 9 | **The same thing is worked out in more than one place.** Load spike: 1.3 in the morning check, 1.5 in the brain, 1.3 "watch" and 1.5 "high" in the training-load module, 1.5 for the coach. Sleep: one shared reader, but the brain builds its own "last night" and the supplement guide uses a third, cruder measure. Water goal: two formulas. Fitness Age: two implementations and two stores. | `js/load.js loadSpike()`; `js/brain-rules.js recovery.acwr`; `js/trainload.js:29–40`; `js/coachperf.js:25`; `js/brain-signals.js:163–176`; `js/food.js:596`; `js/weekly.js:26`; `js/app.js:3711`; `js/lg-core.js:179`; `js/fitnessage.js:75` |
| 10 | **Safety mostly wins, with soft spots.** Brain safety rules beat a coach lock, cannot be undone and block any increase. An urgent blood result blocks added sets after everything else is combined. Training reminders obey the activity gate. Soft spots: the rehab and pregnancy brain rules carry no change of their own (they only block increases); the Longevity flags (finding 1); other reminders were not checked. | `js/brain-today.js decideToday()`, `undo`; `js/bloodsplan.js:379 adjust()`; `js/app.js:3518,3539`; `js/brain-rules.js rehab.protect, safety.pregnancy` (`set: {}`) |

Plain summary: the app has a real spine. Training is adjusted by readiness, load, illness, rehab, form faults, Ramadan, kit and urgent bloods, and the safety order is thought through. Around that spine sit many good modules that mostly report on themselves. Nutrition, cycle, bloods, Longevity, skin and hair read from the spine far more than they write back to it.

---

## 2. What exists: the matrix

Rows are the source department. Columns are what it could affect. Codes:

- **P** changes the plan automatically (weights, sets, exercises, food order, targets, a hold)
- **O** offers a change; the person must accept
- **W** changes wording or shows a card only
- **S** shown side by side only (a pattern or tile, no decision)
- **–** no link found
- **?** not checked

"(off)" means the link is built but is behind a switch or sign-off that is not met today.

| Source ↓ / Affects → | Today's training | Weekly plan / progression | Nutrition targets | Meal plan / food | Supplements | Home / brain cards | AI coach | Coach dashboard | Reminders |
|---|---|---|---|---|---|---|---|---|---|
| Sign-up / profile | P | P | P | P | P | W | W | S | ? |
| Morning check-in / readiness | O then P | – | – | – | – | W | S | P (triage) | – |
| Wearable (HRV, RHR, temp) | P | – | – | – | – | W | – | ? | – |
| Sleep | O / P | – | – | – | W | W | S | – | – |
| Weekly load (gym + runs) | P (via spike) | O (runs) | – (planned days only) | – | W | W | – | P (triage) | – |
| Running / hybrid | P (own caps) | O | – | – | – | W | – | ? | – |
| Form checking / weak links | P (correctives) | P | – | – | – | W | – | P | – |
| Performance Lab / jumps | P (jump fatigue; findings → correctives) | – | – | – | – | W | – | P | – |
| Rehab / joint flags | P | P (no raise, 80% return) | P (no cut) | – | – | W | – (`null`) | P | ? |
| Food log | W (low energy → one set fewer) | – | P (weekly check-in) | – | W | W | S | ? | ? |
| Micronutrients | – | – | – | ? | ? | – | – | – | – |
| Water | – | – | – | – | – | W | S | – | ? |
| Cycle (encrypted module) | O | – | – | – | P on bloods screen, – in Food | W (private) | – | – (hidden) | ? |
| Period marks on weight screen | – | – | P (keeps targets) | – | – | – | – | – | – |
| Mood / mind | – (stress ≥6 → O) | – | – | – | W | W | S | S (if shared) | – |
| Bloods | P (urgent hold); P (off) lighter day, cardio | – | – | P (off) re-rank | P (gated doses) | W | – | P | – |
| Longevity four results | – | – | – | – | – | – | – | – | – |
| Genes | – (off) | – | – | – | – | W (off) | – | – | – |
| Skin | – | – | P (pregnancy answer → no cut) | – | P (pregnancy answer → no dose) | W | – | – (hidden) | – |
| Hair / scalp | – | – | – | – | – | W | – | – (hidden) | – |
| Ramadan / faith | P | – | – | W | – | W | W | – | ? |
| Heat / travel | P (indoor or early) / W | – | – | – | – | W | – | – | – |
| Coach dashboard | P (locks, programme, edits) | P | ? | – | – | W | – | n/a | – |
| Daily brain | P | – | – | W | – | P (it is the source) | – | P (filtered) | – |

### Evidence for each non-empty cell

| Link | What the code does | Where |
|---|---|---|
| Profile → training | Goal, days, minutes, kit, pain areas and age band pick the programme and cap the session | `js/app.js:979 capToday()`, `:1058–1067 adjustKg()`; `js/personal.js canDo(), hurts()` |
| Profile → targets | Mifflin maintenance, job and steps band, planned training days × 4 kcal/kg; kidney flag sets protein 0.8 g/kg; under-18, BMI under 18.5, pregnant or breastfeeding hold a deficit | `js/nutrition.js maintenance(), deficitHeld(), targets()` |
| Profile → supplements | Age, declared medicine or condition, pregnancy and "none of these" decide whether any dose is shown | `js/supplements.js:99 doseGate()`, `:597 declaredFlags()`, `:605 contextOf()` |
| Check-in → training | Hooper-style score against own baseline; under 40 recover, under 60 adjust. A check-in alone is an offer; it applies after her tap, today only | `js/load.js readiness(), recommendToday()`; `js/app.js:1039 readyHeld()`, `:6478 appliedLevel()` |
| Check-in → coach | Readiness below usual on consecutive days puts the client on "who needs me today" | `js/coach-triage.js TRIAGE_RULES` (readiness, recovery, checkin) |
| Wearable → training | Wrist temp +0.5 °C with resting HR +5 and z ≥2 → illness rule → rest; HRV steadily low, resting HR high → lighter. Watch-measured rules apply without asking | `js/brain-rules.js safety.illness, recovery.*`; `js/brain-today.js` (needs-confirmation applies to self-report only) |
| Sleep → training | Under 6 h takes 10 points off the morning score; under 5 h the brain sets "lighter"; under 6 h the brain shows sleep-early text | `js/load.js:56,114`; `js/brain-rules.js recovery.very-short-sleep, short-sleep` |
| Sleep → supplements | "Sleep poor" (two bad weekly answers or profile sleep score ≤4) feeds the supplement guide wording | `js/food.js:596` |
| Sleep screen → anything | By its own header, the Sleep screen changes no threshold and nothing Today recommends | `js/sleep-core.js:7–12` |
| Load → training | Week against usual above 1.3 bumps the morning recommendation; above 1.5 the brain sets "volume less" | `js/load.js loadSpike()`; `js/brain-rules.js recovery.acwr` |
| Load → runs | High or watch level offers to hold the long run at last week's length. "The plan does not change by itself" | `js/trainload.js:164 runOffer()`; `js/running.js:565 loadOffer()` |
| Load → water | Training today adds two glasses to the water goal | `js/weekly.js:26 waterGoal()`; `js/food.js:1044` |
| Running → own plan | No run over 10% past the longest in 30 days; weekly step 10%, stop at 20%; slower track for injury last year, BMI, age, novice | `js/running.js:74 RULES`, `:79 slowerTrack()`; `js/run-ui.js:34` |
| Hybrid → today | Readiness level other than "go" eases today's hybrid day | `js/hybrid-ui.js:71–76`; `js/hybrid.js:486 adjustDay()` |
| Gait check → runs | Findings add drills to the run warm-up; re-check after 28 days | `js/gaitplan.js addonsFor(), applyAddons()`; `js/running.js:17` |
| Form faults → sessions | A fault seen in 2 sets within 28 days, on 2+ reps and 30%+ of reps, adds a corrective (max 3 a session) with a notice; a clean re-test removes it; coach can edit | `js/correctives-rules.js:13–18`; `js/weaklinks.js update(), forSession(), applyCoachEdits()`; `js/app.js:1079 dayItems()` |
| Performance Lab → sessions | Lab findings are read by the weak-links module, which adds the correctives | grep: `combine` read by `weaklinks.js`, `perflab-*`; `js/perflab-rules.js:145 WEAK_LINK` |
| Jump test → readiness | A fatigued jump today lowers the morning recommendation | `js/app.js:6706–6713 readyLevelNow()`; `js/load.js recommendToday()` |
| Rehab → training | Activity gate stops or limits by rehab state; no load raise for 14 days after a joint flag on that exercise; 80% for two weeks after a sore spot clears; bloods cardio is skipped in a rehab programme | `js/activity-gate.js ORDER`; `js/app.js:9348 loadHold`, `:1058 adjustKg()`; `js/bloodsplan.js:367` |
| Rehab → targets | While rehab is active the weekly check-in never suggests eating less or more steps | `js/adapt.js:140,167–168,283,297` |
| Rehab progression | Nothing unsigned can authorise a progression; symptoms more than 1 point worse block it | `js/rehab-guard.js:83 RULE_SIGNOFF`, `:115 progressionGuard()` |
| Food log → training | Low energy availability (needs body fat on file) → "eat enough" text and one set fewer | `js/brain-rules.js safety.low-energy`; `js/brain-signals.js:256–268` |
| Food log → weekly targets | Weight trend with wellbeing, strength and engagement signals decides keep, cut or raise | `js/adapt.js:171`; `js/signals.js wellbeing(), strength()` |
| Food log → supplements | Fish days and protein average shape the guide (omega-3 only when little fish is logged) | `js/food.js:594–598`; `js/supplements.js guide()` |
| Cycle → training | Low energy or pain logged today, or her own repeat in 75% of 3+ cycles, offers a lighter day (5% off, one set fewer on extras). Two switches must be on | `js/cycle/energy.js:31,49,86`; `js/app.js:1055` |
| Cycle → brain | Only "menstrual + cramps" produces a private card. The automatic pattern rule is dormant | `js/brain-rules.js cycle.period-cramps, cycle.pattern-planned` |
| Cycle → supplements | Pregnant or postpartum blocks doses; PMOS or thyroid sends to a pharmacist. Reaches the bloods screen only | `js/supplements.js:104,117`; `js/bloodsplan-ui.js:189`; `js/food.js:171` |
| Cycle → skin | Skin checks are tagged period / premenstrual / other from logged periods, with consent, for a pattern view | `js/cycle/skintags.js`; `js/beauty/patterns.js cyclePattern()` |
| Cycle impact score | By design read by no pattern, forecast or score code | `js/cycle/impact.js:1–9` |
| Mood → brain | Mood ≤2 → a card only. Stress ≥6 → lighter (as an offer when self-reported) and a Sukoon card | `js/brain-rules.js recovery.mood, recovery.stress` |
| Mood → Mind | Mood under her own normal (1.5 SD, one face lower) or low on over half of 14 days offers one Mind tool; private, never synced | `js/mind-adapt.js:1–30` |
| Bloods → training | Urgent result: no added sets for 7 days or until "seen a doctor"; brain rule sets rest. Doctor flag: no-HIIT text | `js/bloodsplan.js:370 holdActive()`, `:379 adjust()`; `js/brain-rules.js safety.urgent-bloods, safety.doctor-flag` |
| Bloods → food | Re-ranks meal options (iron-rich first and so on); amounts unchanged. Empty today (finding 2) | `js/food.js:515`; `js/bloodsplan.js:314–334` |
| Bloods → supplements | Low result with a lab range → food first, then a dose within the upper limit only for an adult with nothing declared; never over the limit with what they already take | `js/supplements.js:630 fromBloods()` |
| Bloods → brain | Only vitamin D and B12 lows produce food text; TSH feeds the hair card; ferritin is filtered out unless urgent | `js/app.js:1103`; `js/brain-rules.js bloods.*, hair.link` |
| Bloods → Longevity | Nine markers feed Biological Age; fasting labs feed Metabolic Health; an urgent result in the same draw holds the age | `js/lg-model.js:28–52` |
| Readiness → Longevity | Full check-ins feed Recovery Health; one-tap estimates excluded | `js/lg-model.js:54` |
| Skin → targets, supplements | The pregnancy answer in the skin routine reaches the shared life-stage reader, which holds a deficit and blocks doses | `js/lifestage.js:62–72`; `js/supplements.js:607`; `js/nutrition.js deficitHeld()` |
| Skin / hair → cards | Routine, persistent breakout, persistent shedding, and shedding +50% with low vitamin D, TSH out of range, protein under 60% or stress ≥5 → cards | `js/brain-rules.js skin.*, hair.*` |
| Low ferritin links | A reviewed-pending register joins low ferritin to heavy periods, tiredness and shedding as "worth raising"; never changes training | `js/connections.js:16–24` |
| Ramadan → training | Shorter cap and a lighter adjustment; after-iftar text | `js/app.js:979,1055`; `js/brain-rules.js recovery.ramadan` |
| Brain → coach | Coach sees decisions with cycle, mind, bloods, DNA, skin and hair removed | `js/brain-today.js forSync(), COACH_PRIVATE_AREAS` |
| Coach → plan | Locks, programme, corrective and blood-plan edits flow back. A coach "harder" is not applied on a flag day | `js/brain-today.js applyCoach()`; `js/weaklinks.js:279`; `js/bloodsplan.js applyCoachEdits()` |
| Gate → reminders | Training reminders skip a day the gate says no exercise | `js/app.js:3518,3539` |

Stored keys read only by their own screen (grep of `js/`): `hormones`, `hearing`, `lg`, `suppCheck`, `mindAdapt`, `vbt`, `posture`. These are islands.

---

## 3. Intelligence: the arbiters

**Who decides today's training.** One function, `todayAdjust()` (`js/app.js:1051`), combines eight voices:

1. the accepted morning check (`readyToday`)
2. her cycle lighter-day choice
3. the comeback ramp after a break
4. Ramadan
5. how the last sessions felt (`memory.sessionFeel`)
6. the learned adjustment (`learnMod.adjust`)
7. the daily brain (`planAdjust`)
8. then, wrapped round all of them, the urgent-bloods hold

`combine()` (`js/personal.js:332`) takes the lowest weight factor, lets any "lighter" voice block an added set, and passes a hold through. So conflict is settled by "the most cautious voice wins". There is no ranking between voices 1 to 7 beyond that.

**Inside the brain** (`js/brain-rules.js`, `js/brain-today.js`) the order is fixed: 1 safety, 1.5 rehab, 2 recovery, 3 bloods, 4 cycle, 5 trend, 6 cards only. Limits: two plan changes a day, three cards a day, no flip within three days. A lower tier number overrules a higher one for the same setting. Any rule at tier 2 or above blocks an increase. Self-reported recovery rules are held as an offer. A coach lock never cancels a safety rule. Safety changes have no Undo.

**The activity gate** (`js/activity-gate.js`) is one yes/no for "should the app suggest exercise now", in this order: safety stop, medical, warning, ill, hold, pause, finished, rest, recover, rehab.

**Do safety holds always win?** Inside the brain, yes. Across `todayAdjust`, yes for weight and sets, because the lowest factor wins and the bloods hold is applied last. Three cautions:

- The rehab rule and the pregnancy rule in the brain set nothing themselves (`set: {}`). They work only by blocking increases. Real rehab protection lives elsewhere (gate, `adjustKg`, `loadHold`). That is acceptable, but the brain's own "rehab" line then reads as if it acted.
- The Longevity symptom flags never reach the gate (finding 1).
- The training-load module calls itself "the lowest-priority voice" and only offers (`js/trainload.js:20–23`). Good.

**What is gathered and never used.** A one-off check of the rule table showed these signals are built each morning and no rule reads them: cravings, irritability, tiredness on its own, weight trend, mind sessions, the training-load signal (offer only), every blood marker except vitamin D, B12 and TSH, and every cycle phase except "menstrual with cramps".

**Body stress** (`js/bodyload.js`) is a summary number: HRV 40%, resting HR 30%, sleep 20%, wrist temp 10%. All four weights are marked [J]. It never feeds back into the plan except through one rule ("high on 3 of the last 5 days", [J]).

---

## 4. Cross-effects: gaps, text-only links, double counts, duplicates

### Strongest missing links

| Missing link | Why it matters | Evidence it is missing |
|---|---|---|
| Longevity symptom flags → activity gate | Safety | finding 1 |
| Logged training load → calorie target | A heavy fortnight and a missed fortnight get the same target | `js/nutrition.js maintenance()` uses planned days |
| Cycle log → weekly weigh-in | Pre-period water weight is the commonest false "you gained" | finding 6 |
| Cycle status → Food supplement check | PMOS or thyroid declared in Cycle should gate doses everywhere | `js/food.js:171,596` |
| Brain decision → AI coach | The coach voice cannot explain the plan | finding 8 |
| Rehab state → AI coach | `rehab: null` | `js/app.js:3697` |
| Cravings, irritability, cycle phase → any rule | Collected daily; nothing acts | section 3 |
| Bloods (iron, HbA1c, lipids, CRP) → anything | Built, waiting for review | finding 2 |
| Sleep screen typed nights → brain "last night" | The brain reads Health nights and check-in hours itself | `js/brain-signals.js:163–176` |
| Longevity results → plan | Metabolic Health or Fitness Age could set a cardio aim; today they end on their own screen | grep: `lg` read by `lg-model.js`, `lg-ui.js` only |
| Hormones, hearing → anything | Stored, read by one screen each | grep |
| Mind sessions → recovery | Counted, no rule | section 3 |

### Links that exist only as text

Brain settings `food.eat-enough`, `food.protein`, `food.portion`, `food.vitamin-d`, `food.b12`, `food.iron`, `recovery.sleep-early`, `recovery.fluids`, session `no-hiit`, `earlier-shorter`, `after-iftar`. All bloods "recovery" and "nudge" lines. The low-ferritin register. Skin and hair cards. The supplement guide's stress and sleep wording.

### The same signal counted more than once

One short night (under 6 h) can do all of this on the same morning:

1. take 10 points off the morning readiness score (`js/load.js:56`)
2. add a reason line to the morning recommendation (`js/load.js:114`)
3. fire the brain's short-sleep or very-short-sleep rule (`js/brain-rules.js`)
4. raise Body stress through its 20% sleep share (`js/bodyload.js`)
5. show a sleep habit card under 6.5 h (`js/brain-rules.js` habits)
6. count towards "poor wellbeing" in the weekly weigh-in (`js/signals.js:34`)
7. lower the Brain games score (`js/brain.js:497–503`)
8. lower Recovery Health in Longevity (`js/lg-model.js:54`)

The weight cut is not multiplied, because `combine()` takes the lowest factor. But the person can read the same night in up to eight places with eight sentences. Stress and soreness repeat the same way across items 1, 3, 4 and 6.

Sleep quality also sits inside both the Hooper score and Body stress's no-watch version, which is built from the same four answers.

### The same thing computed differently

| Thing | Versions | Where |
|---|---|---|
| Load spike | above 1.3 (morning check); above 1.5 (brain); 1.3 watch and 1.5 high (training load, uncoupled); 1.5 (coach) | `js/load.js`; `js/brain-rules.js`; `js/trainload.js:35–37`; `js/coachperf.js:25` |
| Last night's sleep | shared resolver; the brain's own reader; band sleep merged into the check-in; weekly "bad sleep" answer | `js/daily-inputs.js`; `js/brain-signals.js:163`; `js/load.js:98`; `js/food.js:596` |
| Readiness level | `recommendToday`; `personal.readiness` on her three taps; brain `planAdjust`; Body stress band; coach Recovery score | `js/app.js:1042–1049`; `js/bodyload.js` |
| Calorie target | base `targets(p)`; date-aware `targetOn`. The brain's portion trend compares intake with the base one | `js/brain-signals.js:248–252`; `js/food-target.js` |
| Water goal | weight × 35 ml, 8 to 16 glasses, plus 2 on a training day; the coach context repeats the formula without the plus 2 | `js/weekly.js:26`; `js/app.js:3711` |
| Fitness Age | Longevity estimate from `S.lg.fit`; older tests in `S.fitage` | `js/lg-core.js:179`; `js/fitnessage.js:75`; `js/biology.js fitage()` |
| Period record | `S.food.periods`; encrypted Cycle store | finding 6 |
| Pregnancy | resolved once from profile, skin and cycle (good); the Longevity model reads `profile.pregnant` only | `js/lifestage.js:62`; `js/lg-model.js:46,50` |

### Circular signals

None found that feed a decision back into its own input. The learned adjustment and "how the last sessions felt" both react to sessions that were already made lighter; whether they discount that was not checked.

---

## 5. Against the specialist

What each practitioner would expect, and what the code does.

| Specialist | Would expect | The app today |
|---|---|---|
| Strength coach | Readiness, load, pain and form faults shape today; one reason given | Done, and done carefully. But two deciders and two reasons (finding 3) |
| Sports scientist | One load number, one spike rule, honest about the ratio | Honest wording (`js/trainload.js:131`). Four cut-offs in four files (finding 9) |
| Nutritionist | Intake matched to actual work, cycle, bloods; low energy acted on | Targets from profile only. Low-energy rule exists but needs body fat on file and ends in a sentence plus one set fewer |
| Physiotherapist | Protection always wins; no unsigned progression | Strong: gate, guard, sign-off register (`js/rehab-guard.js`) |
| Doctor / lab | Urgent result stops escalation; nothing dosed on a bad reading | Strong: hold, conflict, stale and no-range all block. Non-urgent results change nothing yet |
| Menstrual health expert | Her own pattern, not a phase calendar; symptoms shape food and load | Training: yes, by offer, with the right citations (`js/cycle/energy.js:4–8`). Food, cravings, mood: no link |
| Psychologist | Low mood never shrinks the plan silently; support offered; private | Done: card only, private, no coach copy. Stress can lighten the day by offer |
| Dermatologist / hair | Link skin and hair to bloods, food, cycle, stress | Patterns shown side by side; one hair card joins bloods, protein and stress. Nothing flows back |
| Longevity clinician | Results lead to a plan | Four results and one next-action label. No link out, and the symptom flags stop nothing |
| Sleep | One sleep figure everywhere | Nearly: one resolver, two stragglers |

**Health honesty notes.**

- Every blood rule is marked [J] and unreviewed in the file itself. Correctly held back.
- Body stress weights, the "3 of 5 days" rule, the coach triage cut-offs and the mind-adapt numbers are labelled [J] in code.
- The 10-point sleep penalty in the morning score (`js/load.js:56`) has no citation or [J] label on the line.
- Body stress text lists "cycle phase" as a cause (`js/bodyload.js:3,189`). The cycle line is shown only for a natural cycle with luteal evidence, which is careful, but the general sentence reaches everyone.
- The acute:chronic ratio is used as a trigger in two places (1.3 and 1.5) while the training-load module says research does not agree it predicts injury. The wording is honest; the two triggers should say the same.

---

## 6. Ease

- On one morning a person can be asked "lighter today?" by up to four voices: the check-in offer, the brain's offer card, the cycle energy card and the run-load offer. Whether Home merges them was not checked.
- The brain caps itself at three cards. Cards from outside the brain (cycle, bloods notes, weak-link notices, supplement cards) are not under that cap.
- A blood suggestion can be "accepted" and then do nothing, because its rule is unreviewed. The file names these "notes only" (`js/bloodsplan.js:305`). Whether the screen says so plainly was not checked. If it does not, that is a trust problem.
- The same bad night explained in several places is noise for the user. One sentence, shown once, would be easier.

---

## 7. Ranked fixes: the smallest set of new links

| # | Fix | Size | Code alone? | Needs from QK |
|---|---|---|---|---|
| 1 | Send Longevity `urgentSymptom` and `exertionalSymptom` to the activity gate as a "medical" reason | Small | Yes | Wording checked by a clinician |
| 2 | Get the blood rules reviewed and record it in `REVIEWED`. The food ranking, lighter day and cardio then switch on with no new code | None | No | A clinician's sign-off, rule by rule |
| 3 | One readiness decision: feed the morning check's inputs into the brain as signals, or make the brain the only voice and keep `recommendToday` as its check-in rule. One reason shown | Medium | Yes | Agree which voice is "the" voice |
| 4 | One load-spike constant shared by `load.js`, the brain rule, `trainload.js` and `coachperf.js` | Small | Yes | Pick 1.3 or 1.5 and label it |
| 5 | One period source: let the weekly weigh-in read logged periods from the Cycle store (with her consent), or retire the weight-screen marks | Small to medium | Yes | A privacy decision: the Cycle store is encrypted and separate on purpose |
| 6 | Pass the Cycle status to the Food supplement check (`js/food.js:171,596`) | Small | Yes | Nothing |
| 7 | Give Muhammad today's brain reasons (non-private lines only) and the rehab state | Small to medium | Yes | Confirm what may leave the phone to the chat server |
| 8 | Make three brain food sentences act: eat-enough adds a snack slot or lifts the day's floor; protein puts high-protein options first; vitamin D and B12 reuse the existing re-rank | Medium | Yes | Nutrition sign-off; the vitamin ones wait on fix 2 |
| 9 | Let logged load (minutes × effort over 7 days) adjust the day's target, inside the existing floors | Medium | Yes | A cited rule or a [J] label |
| 10 | Use the shared sleep reader in the brain and the supplement guide; one water-goal function; one Fitness Age | Small each | Yes | Say which Fitness Age is the real one |
| 11 | Add card-only rules for cravings, irritability and premenstrual days from her own log | Medium | No | A menstrual health reviewer for the wording |
| 12 | One "lighter today?" question a morning: merge the check-in, brain, cycle and run-load offers | Medium | Yes | Nothing |

Fixes 1, 4, 6 and 10 are a day or two of work and remove the worst inconsistencies. Fix 2 is the biggest single gain and is not code. Fixes 3, 5, 7 and 8 are what would make it feel like one team.

**How far from "one team of specialists who talk to each other".** The strength coach, the physio and the lab safety officer already talk: their signals meet in one place and the cautious one wins. The nutritionist listens to the profile and the scale, not to the others. The menstrual health expert speaks only when she taps. The lab's non-urgent advice is written but muted. The longevity clinician, the dermatologist and the hormone and hearing screens keep their own notes. The AI coach has not been given the file. About six links (1, 2, 3, 5, 7, 8) close most of the distance.

---

## 8. Not checked

- `js/personal.js` beyond `combine()`: `readiness()`, `readyItems()`, `welcomeBack()` bodies.
- `js/learn*.js`, `js/memory.js sessionFeel()`: whether they discount days already made lighter.
- `js/micros.js`, `js/suppcheck.js assess()`, `js/gut.js`, `js/fueltiming.js`, `js/dietplan.js rulesOf()`: micronutrient, gut and timing links into the meal plan. The matrix marks these "?".
- `js/hair.js`, `js/scalp.js`, `js/skinroutine.js`, `js/beauty/focus.js` bodies; only headers and the brain rules were read.
- `js/lg-core.js` formulas (`biologicalAge`, `metabolicHealth`, `nextAction`); `js/fitnessage.js` and `lg-core` Fitness Age were not compared number for number.
- `js/heartplan.js`, `js/longevity-plan.js`, `js/health-record.js`, `js/family.js`, `js/hormones-ui.js` bodies.
- Reminders other than training: `js/mealremind.js`, `js/rehab-remind.js`, `js/cycle/reminders.js`, `js/push.js`, `js/localnotify.js`, and whether they respect the activity gate, illness or Ramadan.
- The chat server side (`tools/chat-assistant.mjs`) and `js/chatbot.js buildPrompt()`: what the model is finally sent.
- `js/dash.js`, `js/coachperf.js`, `js/sync.js`: exactly which fields reach the coach.
- `js/homeplan.js`, `js/today.js`, `js/homecontext.js`: whether Home merges competing offers.
- `js/brain-patterns.js`, `js/personal-model*.js`, `js/brain-outcomes.js`: the learning layer.
- Which feature switches are on in this build, beyond what the files state. Switch state was read from code defaults only.
- Nothing was run in a browser or on the phone. No tests were run. All findings are from reading code.
- Line numbers for `js/nutrition.js`, `js/brain-rules.js` and `js/load.js` rules are given by rule id or function name where the exact line was not kept.
