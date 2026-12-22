# Fixes: nutrition, hydration, supplements, micronutrients

Branch `claude/5s-fix-nutrition`. Written 23 Dec 2026. Audit report: `03-nutrition-supplements.md`.
Review register: `docs/clinical-review/nutrition.md`. No clinician's name, registration or approval is recorded
anywhere. Every prescriptive rule waits for one.

Each audit finding was checked in the code before any change. All ten were real.

## The ten findings

| # | Finding | Status | What was done | Test |
|---|---|---|---|---|
| 1 | The diet plan does not know about medical conditions | **Fixed (guards live); patterns need named review** | New `js/nutrition-conditions.js`. 17 guards act now: calorie cut capped with insulin or a sulfonylurea, no fasting plan, kidney protein and no creatine or potassium push, coeliac and gout exclusions, liver kept out in pregnancy, lower-salt dishes first for blood pressure, "check with your doctor or dietitian" lines. 14 patterns are written in full and registered; none acts. The plan card says in one line which conditions it took into account. | `tests/nutrition-conditions.test.mjs`, `tests/food-care-ui.cjs` |
| 2 | Blood results do not change the food plan | **Needs named clinical review** | Not changed. The code is ready in `js/bloods-rules.js`; it needs a reviewer's name. Condition guards now run after the blood re-ordering, so a guard always wins. | existing bloods tests |
| 3 | No halal filter | **Fixed** | New `js/halal.js`. Pork and alcohol items are tagged or caught by word. Hidden by default from the plan, quick ideas, suggestions and search. "Show non-halal foods" in Food settings (default off). Search says when something was hidden. A test scans every food list, so a new pork or alcohol item fails the build until it is tagged or cleared. | `tests/halal.test.mjs`, `tests/food-care-ui.cjs` |
| 4 | Cycle and cravings do not change food advice | **Fixed** | New `js/cycle-food.js`. A day with cravings, pain, low energy or heavy bleeding gets a kind food card on Nutrition and one line on Home. No restriction, no weight or calorie talk, no phase diet. Iron-rich foods on bleeding days; a blood count and ferritin "ask a doctor" line, never an iron dose. A cravings day is never shown as "above target". The supplement check now gets the real cycle status. | `tests/food-care.test.mjs`, `tests/food-care-ui.cjs` |
| 5 | Training load does not change carbohydrate | **Fixed** | `js/nutrition-targets.js` `carbsForTraining`, used by the one day target (`js/food-target.js`). Carbohydrate moves inside the day's calories by ACSM 2016 bands; protein fixed; fat kept at 20–40%. Same every day with diabetes. One line explains it. | `tests/nutrition-targets.test.mjs` |
| 6 | Supplement contradictions | **Fixed** | Caffeine: 3 mg/kg, never over 200 mg at one time, 400 mg a day. Magnesium: one ceiling, 250 mg. Vitamin D: only for little sun or a low result; "a blood test tells you" removed. Glycine and magnesium-for-sleep no longer suggested. The gate is unchanged. File comments and `docs/bloods-rules.md` now match the code. | `tests/supplements.test.mjs`, `tests/knowledge.test.mjs`, `tests/suppcheck.test.mjs` |
| 7 | Vitamins and minerals thin; no sodium; no upper-level warning | **Partly fixed** | New `js/micro-notes.js`: a salt guide (5 g a day), a calm note when a logged day passes an upper level (calcium, zinc, selenium, iron; stricter figure), and a line saying the amounts are US and Canadian. Cannot be done in code: counting sodium (recipes hold no salt figure) and filling the missing foods (needs a licensed food table). | `tests/nutrition-targets.test.mjs` |
| 8 | The energy floor does not fire without body fat | **Fixed** | Fat-free mass is estimated from weight, height and sex when no body-fat figure is saved, at a BMI under 25 only. The floor is then 30 kcal per kg of it plus the session. It never adds food above maintenance. | `tests/nutrition-targets.test.mjs` |
| 9 | Ramadan: logging only | **Fixed** | New `js/ramadan-plan.js`: sehri, iftar and a later meal with shares of the day, the member's own plan meals placed in them, water between iftar and sehri, training timing. With diabetes, kidney disease, pregnancy or breastfeeding the app does not plan the fast and says to plan it with the doctor. | `tests/food-care.test.mjs` |
| 10 | Numbers resting on judgement or simulation | **Cannot be done in code** | Needs real members with weighed food, a Pakistani price check and a native Roman Urdu check. Every new number here is cited or marked [J] in the code and in the register. | none |

## The ranked list (section 7 of the audit)

| # | Item | Status |
|---|---|---|
| 1 | Pork and alcohol tag, halal default | Fixed (finding 3). Default is on everywhere, not by region: simpler and safer. |
| 2 | Health question at sign-up | The journey helper owns it. This branch reads flags only through `js/health-profile.js` (copied byte for byte from the journey branch). Food-only details (type of diabetes, cholesterol, gout, coeliac, IBS, breastfeeding, insulin, sulfonylurea, warfarin, levothyroxine, blood-pressure medicine) are ticked in Food settings and stored in the same `profile.healthFlags`. |
| 3 | Supplement contradictions | Fixed (finding 6). |
| 4 | Condition-aware plan rules | Guards fixed; patterns need named review (finding 1). |
| 5 | Clinician review of blood food rules | Needs a named reviewer. No code change. |
| 6 | Carbohydrate by training load | Fixed (finding 5). |
| 7 | Cycle and food | Fixed (finding 4). |
| 8 | Energy floor without body fat | Fixed (finding 8). |
| 9 | Ramadan plan | Fixed (finding 9). Iftar one-tap ideas now put the member's own regulars first. |
| 10 | South Asian BMI points (23, 27.5) | **Built, not wired.** `bmiActionPoints(p)` exists and is tested. Nutrition has no BMI risk wording to change, and using it for the protein reference weight would lower protein for some members, which is not the safer direction. Decision needed: by region or by an ethnicity question. |
| 11 | Plan solver aims for fibre and iron/calcium/B12 for vegetarians | **Not done.** It changes the solver's objective for everyone. Left for a separate, reviewed change. |
| 12 | Micronutrient cover | Partly (finding 7). |
| 13 | One water figure; fluid limit overrides the bar | Fixed. New `js/water.js`. The Food bar, the chat answer and the Ramadan day use the weekly report's own number. Kidney or heart condition, blood-pressure medicine or a doctor's limit: no goal, no push. Pregnancy +300 ml, breastfeeding +700 ml. |
| 14 | Eating-disorder safety | Partly. Calorie-free mode is now the first switch in Food settings, one tap from Nutrition. The chat hand-over is unchanged. A screening question and a stored flag were not added: that wording needs a clinical psychologist. |
| 15 | Roman Urdu and price checks | Cannot be done in code. |
| 16 | Validate burn estimate and photo portions | Cannot be done in code. The photo sheet now says estimates often come in low (Ho 2020). No accuracy figure is published. A range still shows only from the member's own weighed meals; no spread was invented. |
| 17 | Pregnancy and breastfeeding energy; over-60 protein | Over-65 protein fixed (1.2 g/kg floor, per-meal line). Pregnancy and breastfeeding energy is written as a pattern and needs named review. |

## Research points (R3) from the coordinator

1. Protein 1.6 g/kg and 1.2 g/kg from 65: the app's 1.8–2.0 g/kg target stands (above 1.6); the 65+ floor is added. Default cut is now the smaller of 20% and 500 kcal a day; fastest pace 0.7% a week (was 0.75%).
2. BMI 23 and 27.5: helper built, not wired (see item 10).
3. Caffeine 400 / 200 mg done; 200 mg a day in pregnancy is not shown because the gate gives no dose in pregnancy at all. Vitamin D upper level 4,000 IU kept. Iron: test with a doctor, never a dose.
4. About 170 kcal a day more before a period: a cravings day is not flagged as above target.
5. No period for 90 days in a cut: the cut ends and a doctor line shows (`targets.fuelHold`). The signal comes from the Cycle helper's `foodHook`; without that module on this branch the hold never fires. Kept in memory only.
6. No phase-based diets: the card follows what was logged today.
7. Photo logging runs low: said on the photo sheet.
8. Calorie tracking and eating problems: calorie-free mode moved to the top of Food settings.
9. Ramadan: performance holds on average; sleep and fluids are the weak points. Used in the Ramadan day.

## Learning (QK: "learns behaviour over time")

New `js/food-learn.js`. A food logged on 3 or more of the last 28 days leads the one-tap ideas. An idea shown on 5 days and
never picked is dropped. Each change is one sentence in Food settings with an Undo, and one switch turns it all off.
A learned change only re-orders or removes; it passes through the same rules, halal setting and condition guards as
everything else, so it cannot bring back a food a guard keeps out. Thresholds are [J].

## Ease

- Food settings is one fold on the Nutrition page: calorie-free mode, non-halal foods, health details, what the app does because of them, what it learned.
- The plan card lost a sentence. The water bar's training note and reasons are one line.
- The care card and the Ramadan day show only on days they apply; the Ramadan detail is behind a fold.
- New tap targets are 44 px.

## Hooks from the mind and cycle helper

- `foodHook(S, now)` in `js/cycle-care.js`: **wired**, through a guarded import, so this branch runs without the file. `noRedFlag` stops the "above target" line; `holdDeficit` ends the calorie cut and shows the doctor line; `askBloodCount` shows the blood count and ferritin line; `kinds` drives the food card.
- `hooks().food` in `js/brain-today-ui.js`: **`eatEnough` wired** (the day is not shown as above target). The other flags (iron, protein, vitamin D, B12, suhoor-iftar, portion, fluids) are **not wired**: the brain already shows those as its own tips.
- The supplement check now gets the real cycle status (it was `null`).

## Things to know before merging

- `js/food.js` line with the supplement-flag click still writes `profile.healthFlags` from the supplement ticks. The journey branch fixes it (`mirrorFromSupp`). Until both merge, a tap on a supplement health tick can drop a food detail ticked in Food settings.
- `js/health-profile.js` here is an earlier copy of the journey helper's file. Take five-star's version on merge: this branch uses only `healthFlagsOf`, and its `insulin` and `sulfonylurea` ids are the same.
- Food-detail ids live in `js/nutrition-conditions.js`, not in `js/health-profile.js`, so the journey helper's file merges cleanly. They could move into `CONDITIONS` later.
- New stored fields sit inside keys that are already personal (`food.showNonHalal`, `food.learn`, `profile.doctorAgreedCut`, new ids in `profile.healthFlags`). No new top-level key, so `js/owner.js` needed no entry. They travel with `profile` and `food` as before.
- `CACHE` in `sw.js` was not bumped. New files are in the precache.
- The weekly report's water score is unchanged: it already used the same number.

## Tests run (22 Dec 2026, evening)

- Every test in `test:unit`: 578 files run, 0 failed (after the last code change).
- New unit tests: `halal` 50 checks, `nutrition-conditions` 45, `nutrition-targets` 43, `food-care` 42; `health-profile` 26. All pass.
- Browser: `tests/food-care-ui.cjs` (new) 34 checks, all pass. `tests/food.e2e.cjs` 264 checks, all pass, after one deliberate update (the supplement guide no longer lists vitamin D for everyone; comment dated 23 Dec 2026).
- Not run: the other browser tests (`food-journeys-1218`, `nutrition-layout-1215`, `food-urdu-rtl`, `supp-gate-ui`, `e2e.cjs` and the rest of `test:e2e`). The shared browser queue took about 25 minutes a run.
- Not checked: Urdu strings for the new cards (they are English only), a real phone, and the merge with the journey and mind-cycle branches.
