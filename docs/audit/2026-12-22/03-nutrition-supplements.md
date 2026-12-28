# Audit 03: Nutrition, hydration, supplements and micronutrients

Date: 22 Dec 2026. Branch `claude/five-star`. Judged against a registered dietitian / sports nutritionist.
Method: I read the code named in brackets. I ran no tests and changed nothing. Anything I did not open is listed in section 8.

Labels used: **(a)** the code does this now · **(b)** behind a switch or gate · **(c)** sample or unvalidated data · **(d)** needs a server, key or account.

---

## 1. In one page

The ten most important findings, most serious first.

1. **The diet plan does not know about medical conditions.** The plan builder has no rule for diabetes, high blood pressure, PCOS/PMOS, kidney or heart disease. It solves for calories, protein, carbs and fat only. A person on diabetes medicine gets the same plan shape as anyone else. The only condition that changes a food target is kidney disease (protein drops to 0.8 g/kg), and that is ticked inside the supplement settings, not in a health question. (`js/dietplan.js` solve/makePlan; `js/nutrition.js:1559-1561`; `js/food.js:182`)

2. **Blood results do not change the food plan today.** The rules exist (low iron → kaleji, qeema, cholay first; high HbA1c → less sugar, more daal; high LDL → less fried). But every rule is marked "not reviewed by a clinician", and since today only a reviewed rule may change the plan. The review list is empty. So blood results give notes and a doctor line only. This is the safe choice. It also means "plans built from blood reports" is not live. (`js/bloods-rules.js:23, 111-113`; `js/bloodsplan.js:303, 315`; `js/food.js:515`)

3. **No halal filter.** The diet rules know beef, red meat, fish, egg, dairy and nine allergens. There is no pork or alcohol tag. The food list contains at least four bacon or ham items (for example "BBQ Bacon Cheeseburger", "Ham and Bean soup"). They can appear in search. For members in Pakistan and the UAE this is a trust problem. (`js/dietplan.js` DIET_RULES / ING_TAGS; `js/food-chains.js:174`; `js/foods-indb.js:493, 911`)

4. **Cycle phase and cravings do not change food advice.** She can log cravings and appetite. The app uses them for patterns ("your cravings rise in the 5 days before your period") and for skin. Nothing in Nutrition reads them. The only cycle link to food is that pre-period weigh-ins are not used to cut calories. No iron-rich food prompt around the period, no craving plan, no carb or magnesium food guidance. (`js/adapt.js` `w.cyc`; `js/hormones.js:158-160`; `js/cycle/energy.js`: training only)

5. **Training load does not change carbohydrate.** Calories shift ±10% on training days only if the person switched "training-day shift" on at sign-up. Protein never moves. Carbs per kg are never set from session type, length or weekly load. A rest-day lifter and a two-a-day footballer with the same weight, job and goal get the same daily macros. Meal *timing* around the session is good; the *amount* is not periodised. (`js/food-target.js:35`; `js/foodplus.js:80-86`; `js/fueltiming.js`)

6. **The supplement gate works, but the dose table is still provisional and has two contradictions.** No dose is shown unless the person is 18+, not pregnant/breastfeeding/trying, has ticked no condition and no medicine, and has pressed "none apply". That matches the policy. But: (i) caffeine is suggested at 3 mg/kg (240 mg at 80 kg) while the checker's single-dose ceiling is 200 mg; (ii) magnesium's ceiling is 250 mg in one table and 350 mg in two others; (iii) vitamin D is offered to every untested adult with the line "A blood test tells you your level", which goes against the Endocrine Society 2024 advice already in the business learnings file; (iv) glycine 3 g has no paper cited. The header says "PROVISIONAL until the clinical team approves it". (`js/supplements.js:91-133, 177-243, 250-261, 340-348`)

7. **Vitamins and minerals are honest but thin.** About half the plain ingredients have figures (USDA). Restaurant items, packaged foods and the 1,014 Indian-databank recipes add nothing. Sodium is never counted. There is no warning for eating too much of anything. No sugar, saturated fat, omega-3 or iodine. The reference amounts are American, not adjusted for South Asian diets. The app never says "you are low", which is correct for a food log. It has not been checked by a dietitian. (`js/micros.js:1-22, 52, 166`; `docs/roadmap/nutrition.md`)

8. **The relative-energy-deficiency floor mostly does not fire.** The 30 kcal/kg lean-mass floor on calories needs a body-fat figure. Without it the floor is zero and only the general floor applies (1,200 women / 1,500 men, or 90% of resting burn). Most members will not enter body fat. The daily "brain" does have a fallback check (food left after training under resting burn), which is good, but it is a note, not a target change. (`js/nutrition.js:1426-1432`; `js/brain-signals.js:253-268`)

9. **Ramadan is handled for logging, not for the plan.** Meals become Sehri, Iftar and Late; times follow sunset; the weekly calorie check holds; meal reminders pause. But the diet plan builder has no Ramadan shape, water has no fasting-hours plan, and the one-tap Iftar ideas are dates, pakora, samosa and fruit chaat. Two of the four are deep-fried. (`js/foodquick.js:25-52`; `js/food.js:2711, 2804`; no Ramadan code in `js/dietplan.js`, `js/weekly.js`, `js/hydration.js`)

10. **Several numbers still rest on judgement or simulation.** The calorie-burn estimate was back-tested on simulated people only. "Rare or costly" food lists for Pakistan are the developer's guess. Roman Urdu food names are not native-checked. Depth-scan portions did not beat the plain photo and stay off. Photo and voice logging need the server and a Gemini key. None of this is hidden in the code comments, but a member cannot see it. (`js/energy.js` header; `js/dietplan.js` LOCAL; `js/foodrank.js`; `js/fooddepth.js:9-14`; `js/foodphoto.js:20-37`)

**What is solid:** calorie maths and its safety holds; the weekly check-in logic; allergy and diet exclusions that fail closed; the supplement eligibility gate; the interaction checks; iron never dosed; no deficit for under-18s, underweight, pregnancy or breastfeeding; calorie-free mode; the eating-problem handover in chat.

---

## 2. What exists

| Feature | Takes in | Works out | Changes elsewhere | Remembers | Evidence in code |
|---|---|---|---|---|---|
| Maintenance calories | weight, height, age, sex, job, steps, dieting history | Mifflin-St Jeor resting burn × job factor (1.2/1.35/1.5) or steps band; ×0.95 / 0.92 if recently or long dieted | Base for every target | `S.profile` | `js/nutrition.js:1414, 1433-1450` (a) |
| Goal calories | goal, pace, goal weight plan | −20% lose, +10% gain; or pace 0.25/0.5/0.75% of body weight a week, capped at 30% of burn | Targets, plan, scores | `profile.dietGoal`, `pace`, `goalPlan` | `js/nutrition.js:1492-1513` (a) |
| Safety holds on a deficit | age, BMI, life stage, diet break, weight trend | No deficit under 18, BMI under 18.5, pregnant, breastfeeding, on a diet break; "still losing" alert when underweight and trend ≤ −0.2 kg/wk | Goal set to maintain | — | `js/nutrition.js:1453-1490` (a) |
| Calorie floors | sex, resting burn, body fat % | Floor = larger of 1,200 F / 1,500 M and 0.9 × resting burn; plus 30 kcal/kg lean mass + session energy **only if body fat is given** | Caps the deficit | — | `js/nutrition.js:1419-1432` (a) |
| Protein, carbs, fat | weight, goal, BMI, diet style, kidney tick | Protein 1.8 g/kg (2.0 on fat loss or recomp), reference weight if BMI over 30, max 35% of kcal; kidney 0.8 g/kg; fat 20–40% by style; carbs = remainder | Plan, protein nudges, scores | `profile.style`, `healthFlags` | `js/nutrition.js:1517-1565` (a) |
| Goal-weight planner | current and goal weight, date, BMI | Safe weekly rate bands by BMI, max 1.5 kg/wk, flags plans under 800 kcal as supervised-only; gain pace unrated | Calories via `goalPlan` | `profile.goalPlan` | `js/goalweight.js` (a) |
| Training-day shift | today trained?, training days a week | ±10% calories, same weekly total; protein unchanged | Today's target | `profile.trainShift` | `js/foodplus.js:80-86`; `js/food-target.js:35` (b: off unless chosen) |
| Big days and events | planned event, date | Saves up to 12% over up to 5 days, max 1,000 kcal | Daily target | `S.food.events`, `profile.bigDays` | `js/foodplus.js` (a) |
| Weekly check-in | weigh-ins (10+ days), food log, steps, rehab, Ramadan, sleep, strength, cycle tag | Hold, cut 100–150, add 100–300, or raise steps; total change capped ±600 | Calorie target; steps target | `S.food.adapt` | `js/adapt.js`; `js/food.js:2448-2466` (a) |
| Gain review | weeks gaining, % gained | Review at 12 weeks or 5% of body weight | Prompt to hold or go on | `S.food.adapt` | `js/adapt.js` GAIN_REVIEW (a) |
| Burn from your own log | food log + weight trend | Intake − trend × 7,700 kcal/kg, shrunk toward the formula when data is thin | Shown as "your burn as your log shows it" | — | `js/energy.js`; `js/foodplus.js` burnEstimate (c: validated on simulated people only) |
| Diet plan builder | targets, diet type, allergens, dislikes, likes, meals a day, country, budget | Portions per meal by hill-climb on kcal (×3), protein (×3), carbs (×1), fat (×1.5); protein boost for vegetarians | "My diet plan", swaps, grocery list | `S.food.plan`, `planAnswers`, `restrict`, `dislikes` | `js/dietplan.js`; `js/food.js:505-527` (a) |
| Taste memory | log, picks, swaps, "I don't eat X" | Re-orders plan options; never changes amounts | Plan order, suggestions | `S.food.memEvents`, `dislikes` | `js/foodmemory.js` (header only); `js/food.js:497-516` (a) |
| Meal timing | wake, sleep, session time, split | Clock times; more carbs before and after training; caffeine cut-off 6 h before bed; fluid 5–10 ml/kg; 30–60 g/h carbs for sessions ≥75 min | Plan shows times and notes | `profile.routine` | `js/fueltiming.js` (a; needs routine told to the coach chat) |
| Food search | typed text | Tiered name match; own foods rise within a tier; Roman Urdu side names | Log | — | `js/foodrank.js:1-16` (a) |
| Barcode | barcode number | Open Food Facts lookup; label sanity check | Log; cached product | `shred_barcodes_v1` | `js/barcode.js` (d: needs internet; open database, variable quality) |
| Photo logging | photo | Model names dishes from the app's own list and counts portions; calories come from the app's recipes | Log | cache by image hash | `js/foodphoto.js:1-37` (d: Supabase function + Gemini key; adults only) |
| Depth portions | LiDAR depth | Measured and stored; does **not** set the portion | Nothing yet | on the log entry | `js/fooddepth.js:9-14`; `js/food.js:1828` (b: `depthPortion` off) |
| FatSecret search | typed text | Live fallback | Log | not kept (24 h licence) | `js/fatsecret.js` (d: server + key; endpoint empty) |
| Ramadan mode | Ramadan switch, prayer times | Sehri / Iftar / Late slots; Iftar stamped after sunset | Check-in hold; reminders paused | `profile.ramadan` | `js/foodquick.js:25-52`; `js/personal.js:464` (a) |
| Vitamins and minerals | logged dishes with ingredient lists | 19 nutrients per day and week vs US reference amounts; shows share of food it could read (needs 60%) | Display only; "rich in" food ideas | — | `js/micros.js` (a; c: not dietitian-checked) |
| Water | weight, trained today | 35 ml/kg, min 2 L, max 4 L, +0.5 L on a training day | Weekly report; skin and hair pattern engine | `S.food.water[day]` | `js/weekly.js:25-29`; `js/food.js:1043-1068` (a) |
| Session hydration | weight, minutes, heat, sport, illness, flags | Fluid before/during, sodium 0.5–0.7 g/L, sweat test | Chat reply and sport screens only | — | `js/hydration.js`; `js/app.js:8936-8938, 9118` (a) |
| Supplement guide | age, life stage, flags, goal, training days, protein average, fish days, sleep, stress, vitamin D result | List of items; dose only if the gate passes | Chat (Muhammad) reads the same list | `S.food.supp` | `js/supplements.js:177-243`; `js/food.js:584-604` (a) |
| My supplements | what they take, dose, time | Each dose vs a known range; totals vs upper limits; clashes | Warnings | `S.food.supp.mine`, `ticks` | `js/supplements.js:250-348, 428-517` (a) |
| Supplements from bloods | blood result band, eligibility, current stack | Food first; top-up dose only when low, eligible, fresh and not conflicting; never over the upper limit after what they already take; retest date | Card in bloods | — | `js/supplements.js:526-697` (a; table awaits compliance review) |
| "Check what I take" | products and reasons | One verdict per ingredient from a 25-row evidence table | Display only | `S.suppCheck` | `js/suppcheck.js:130-236, 368+` (a) |
| Gut guide | food log | Plants this week toward 30; fermented days; plate builder | Display | (not checked) | `js/gutguide.js:1-16` (a) |
| Digestion log | after-meal comfort | Counts; at most one suggested change | Display | (not checked) | `js/gut.js:1-22` (a: flag now on; header still says clinician review pending) |
| Skin and hair links | water, refined carbs and sugar, dairy, sleep, cycle | Patterns in her own records, with evidence strength | Skin/hair cards | — | `js/beauty/patterns.js:1-30`; `js/beauty/focus.js` (a) |
| Calorie-free mode | switch | Hides every calorie number | Food screens, weekly report | `prefs.noCalories` | `js/nocal.js`; `js/food.js:175` (a) |
| Eating-problem safety | chat text | Refuses extreme requests; hands to QK; doctor line | Chat only | — | `js/chatbot.js:39-42, 459, 514`; `js/muhammad-safety.js:233-269` (a) |

---

## 3. Intelligence

For each feature: what personal facts change the output, and what should but does not.

**Calories.** Changes with: weight, height, age, sex, job or steps, goal, pace, dieting history, BMI, life stage, under 18, body fat (floor only), goal-weight date, weight trend, logged food, rehab, Ramadan, short sleep, strength drop, pre-period weigh-ins. Does not change with: training volume or sport, blood results, declared conditions (other than life stage), menopause, thyroid, medicines that affect appetite or weight (for example GLP-1 drugs, steroids), ethnicity-specific BMI cut-offs (South Asian thresholds of 23 and 27.5 are not used; the code uses 18.5, 25, 30).

**Protein.** Changes with: weight, goal, BMI over 30, calorie ceiling, kidney tick, diet style. Does not change with: age over 60 (no higher per-meal target), vegetarian protein quality, rehab or injury, pregnancy (stays at 1.8 g/kg at maintenance; no trimester figure), training type.

**Carbs and fat.** Change with: diet style only. Do not change with: training load, session type, diabetes, PCOS/PMOS, high triglycerides, cycle phase.

**Diet plan.** Changes with: targets, diet type, nine allergens, refused foods, dislikes, liked foods, taste history, meals a day, country, budget, daily routine. Does not change with: any medical condition, blood results (gated off), Ramadan, cycle phase, fibre or micronutrient needs, sodium, glycaemic load, gut symptoms, rehab.

**Vitamins and minerals.** Change with: sex, age, pregnancy (reference amounts; liver dishes hidden). Do not change with: vegetarian diet (iron ×1.8 not applied), heavy periods, blood results, sun exposure.

**Water.** Changes with: weight, trained today. Does not change with: climate or forecast heat (deliberate: "temperature alone never sets an amount"), session length, sweat-test result, Ramadan, pregnancy or breastfeeding, kidney or heart fluid limits (the limit is respected in a heat note in `js/brain-today.js:68`, but the water bar in Food still shows 35 ml/kg).

**Supplement guide.** Changes with: age, life stage, nine flags, medicines from the health profile, goal, training days, 7-day protein average, fish days, sleep, stress, vitamin D result, vegetarian. Does not change with: what micronutrients the food log shows (only the "check what I take" screen uses it, and only 10 older nutrient rows per today's roadmap note), sun exposure in practice (the `lowSun` flag exists but vitamin D is offered to all untested adults anyway).

**Weekly check-in.** This is the most personal part of Nutrition. It reads eight signals before touching calories and refuses to cut when data is thin (under 7 logged days of 14), during rehab, in Ramadan, before a period, after a rough week of sleep, or when portions were unsure.

---

## 4. Cross-effects

| From | To nutrition | What happens | Code path | Gap |
|---|---|---|---|---|
| Training days | Calories | ±10% on training days, if switched on | `food-target.js:35` → `foodplus.js:86` | Off by default; no carb periodisation |
| Training session today | Water | +0.5 L | `food.js:1043` → `weekly.js:26` | Not scaled by minutes or heat |
| Training time of day | Meal timing | Carbs moved around the session | `food.js:509` → `fueltiming.js` | Only if routine was told in chat |
| Training load (minutes, watch burn) | Safety note | Low energy availability flag in the daily brain | `brain-signals.js:253-268` | Does not raise the target |
| Strength trend | Calories | −5% strength → +100 kcal | `adapt.js` strength-drop | Good |
| Rehab | Calories | No cut during rehab | `food.js:2448` → `adapt.js` | No protein rise, no healing-nutrient advice |
| Sleep | Calories | Sleep under 6 h + flat weight → hold, not cut | `signals.js` wellbeing → `adapt.js` rough-week | Good |
| Sleep, stress | Supplements | Magnesium, glycine, theanine, ashwagandha suggested | `food.js:594-596` → `supplements.js guide` | Magnesium for sleep is offered although the app's own evidence table rates that evidence "low to very low" (`suppcheck.js` magnesium row) |
| Cycle | Calories | Pre-period weigh-ins never trigger a cut | `adapt.js` `w.cyc` | Only link |
| Cycle symptoms (cravings, appetite) | Food | None | — | Missing |
| Cycle status (PMOS, pregnant, breastfeeding, thyroid) | Supplements, deficit | Blocks doses; holds deficit | `supplements.js:597-603`; `nutrition.js:1453` | PMOS does not change carbs or plan |
| Blood results | Diet plan order | Coded, but gated off until a clinician signs each rule | `bloods-rules.js:111-113`; `food.js:515` | Needs sign-off |
| Blood results | Supplements | Low vitamin D, B12, omega-3, magnesium, folate → food list + gated top-up; iron, thyroid, liver, kidney, potassium → doctor only | `supplements.js:526-697` | Kidney result (eGFR, creatinine) does not set the kidney protein rule |
| Weight change | Calories | Weekly check-in; gain review; "still losing" alert | `adapt.js`; `nutrition.js:1474` | Good |
| Mood | Food | None directly. Low mood is followed up by the care engine | `care.js` | No link to under-eating patterns |
| Goals | Everything | Goal sets deficit, protein, pace | `nutrition.js` | Sport-specific goals (for example a fight weight cut) not checked |
| Food log → Skin, hair | Patterns | Water, refined carbs, dairy vs her own skin scores | `beauty/patterns.js`, `beauty/focus.js:71-76` | Honest about weak evidence |
| Food log → Gut | Plants count, fermented days | | `gutguide.js` | — |
| Food log → Brain | Calories, protein, energy availability, weight trend signals | | `brain-signals.js:247-272` | — |
| Declared conditions (health profile) | Food | Only medicines → "meds" flag for supplements | `supplements.js:597-603` | Conditions do not reach the plan |

---

## 5. Against the specialist

What a registered dietitian or sports nutritionist would do that the app does not.

- **Take a medical and medicine history first, then set the diet.** The app asks about conditions inside the supplement card. A dietitian would not write a plan for a person with diabetes, kidney disease, high blood pressure, gout, IBS, coeliac disease or a history of an eating disorder from the same template. The app has allergens and diet types only.
- **Screen for eating-disorder risk at intake.** The app reacts to words in chat. It has no screening question (for example SCOFF) and no rule that turns calorie-free mode on, or holds a deficit, after an eating-problem flag. I found no stored flag (`chatbot.js:39` is a pattern match that leads to a handover).
- **Set carbohydrate by the work.** Sports nutrition standards give 3–12 g/kg by training load. The app sets carbs as "what is left".
- **Use South Asian BMI cut-offs.** Most members are South Asian. Risk rises at BMI 23, not 25.
- **Check fibre, sodium, saturated fat, sugar, calcium, iron and B12 as part of the plan, not only as a read-out.** The plan solver ignores them. Fibre has a target (14 g per 1,000 kcal, `foodquick.js:190`) but the builder does not aim for it.
- **Plan Ramadan properly.** Sehri composition for a long fast, fluid plan between Iftar and Sehri, training time, and what to do for people with diabetes who fast (which is a medical decision).
- **Adjust for pregnancy by trimester and for breastfeeding.** The app holds the deficit and blocks doses, which is safe. It adds no extra energy or nutrient guidance.
- **Older adults.** No higher protein per meal, no vitamin D or B12 emphasis from age.
- **Weigh the evidence consistently.** The guide suggests magnesium, glycine and theanine for sleep. The app's own evidence table says the magnesium-for-sleep trials are low quality. A specialist would not recommend both ways.
- **Sign the work.** Every nutrition rule is unsigned. The files say so themselves: supplements "PROVISIONAL", blood rules "not reviewed", micronutrients "not yet checked by a dietitian".

Where the app is at or above common practice: refusing to cut on thin data; holding during rehab, Ramadan and pre-period water weight; never dosing iron; adding up the same nutrient across products before judging; saying "unknown" instead of guessing; no number for under-18s.

**Health honesty: wording or numbers beyond the method**

| Where | Issue |
|---|---|
| `supplements.js` vitamin D in the guide | Offered to all untested adults; "A blood test tells you your level" nudges routine testing. Endocrine Society 2024 advises against routine testing in healthy adults under 75. |
| `foodplus.js` NUTRIENTS vitamin D note | Same "a blood test tells you if you need a supplement" line. |
| `supplements.js` caffeine | 3 mg/kg suggested vs 200 mg single-dose maximum in the same file. |
| `supplements.js` magnesium | 250 mg vs 350 mg ceiling in different tables. |
| `supplements.js` glycine | "small trials", no paper identified. |
| `bloods-rules.js` optimal bands | Vitamin D "optimal" 75–150 nmol/L, B12 over 221, LDL under 3.0, HDL by sex, omega-3 index 8%: all [J], none reviewed. "Optimal" is a strong word for unreviewed bands. |
| `nutrition.js` kidney 0.8 g/kg | Sensible and worded with "the kidney doctor sets the real number", but no source noted beside it. |
| `nutrition.js` SESSION_KCAL_PER_KG = 4, job factors, dieted 0.95/0.92 | Sources not seen beside the constants in the lines I read. |
| `adapt.js` margins 10% / 15%, MIN_LOG_DAYS 7 of 14, step sizes | Labelled [J]. Fine, but they drive real calorie changes. |
| `weekly.js` water 35 ml/kg | Cites EFSA 2010 adequate intakes, which are per person, not per kg. The per-kg rule is convention. The Food screen (2–4 L) and the chat reply (`hydration.js` 1.6–2.0 L women, 2.0–3.0 L men) give different daily figures. |
| `energy.js` burn estimate | Validated on simulated people only. |
| `gut.js` | Header says switched off until clinician review; the flag is now on by owner decision. Wording review still outstanding. |
| `beauty/patterns.js` | Good practice: states evidence strength and "not proof". |

---

## 6. Ease

- **Health questions are in the wrong place.** "Anything the app should know?" (kidney, pregnant, medicines, thyroid…) sits inside My supplements on the Nutrition tab (`food.js:182`). A person who never opens supplements never answers it. It should be one question at sign-up that feeds food, supplements and training.
- **Three places hide calories.** Sign-up "Hide calories", Nutrition → Your targets → Calorie-free, and the profile. The code had to patch a conflict (`nocal.js:10-13`).
- **Your targets has many fields.** Weight, height, age, sex, goal, job, dieted, style, pace, training shift and more (`food.js:414`, `1088`). A coach understands them; a member may not know "training-day shift" or "dieted before".
- **Supplements show in up to four places.** The guide, My supplements, Check what I take, and cards from bloods. Each has its own wording for the same gate. One screen with tabs would read more simply.
- **Micronutrient screen needs explaining to be used.** "Share of your food we could read", "before cooking", AI versus RDA. Honest, but heavy. A single traffic-light free line ("we could read 7 of 10 foods today") would do.
- **Jargon seen in member-facing strings:** "energy available after training … kcal per kg of lean mass" (`brain-signals.js:263`), "EPA + DHA", "upper limit", "RAE".
- **Meal timing needs the chat.** The routine is only captured if told to Muhammad (`food.js:509`). There is no simple "when do you train?" picker in Nutrition that I saw.
- **Water.** Tap per 250 ml is simple. The goal changes silently on training days with a small grey note.

I did not open `index.html` or run the app, so layout and step counts are from the render code only.

---

## 7. Ranked fixes

| # | Fix | Size | Code alone? | Needs from QK |
|---|---|---|---|---|
| 1 | Add a pork and alcohol tag and a "halal only" default (on for Pakistan and UAE) across search, plan, photo and restaurant lists | Small | Yes | Confirm default is on |
| 2 | Move the health question to sign-up; one stored answer feeding food, supplements, training and water | Medium | Yes | Wording sign-off |
| 3 | Fix the supplement contradictions: one caffeine ceiling, one magnesium ceiling, cite or drop glycine, change vitamin D to risk-based (low sun, covered dress, darker skin, veiled, indoor work) and remove "a blood test tells you" | Small | Yes, then review | Clinical and compliance sign-off of the table |
| 4 | Condition-aware plan rules: diabetes and PMOS (lower glycaemic load, carbs spread), high blood pressure (lower-salt dish choices), kidney (already protein; add "follow your renal dietitian"), each as "choose and order", never as treatment | Large | No | A dietitian to write and sign; decision D-013 style clearance |
| 5 | Get a named clinician to review the blood food rules so they can go live (the code is ready) | Small in code | No | Clinician name, date, record in `bloods-rules.js` |
| 6 | Carbohydrate by training load: g/kg bands by weekly minutes and session type, protein fixed, same weekly calories | Medium | Yes | Approve the bands (ACSM 2016) |
| 7 | Cycle and food: iron-rich meals offered in period week, craving-day snack ideas inside her targets, no calorie change. Reads the cravings she already logs | Medium | Yes | Wording review by a women's-health clinician |
| 8 | Energy-availability floor without body fat: estimate lean mass from sex, height, weight (with a wide margin) so the floor is never zero | Small | Yes | Accept an estimate labelled as such |
| 9 | Ramadan plan: Sehri/Iftar plan shape in the builder, fluid plan between Iftar and Sehri, better one-tap Iftar ideas (dates, water, soup, fruit chaat, grilled items), a doctor line for diabetes | Medium | Mostly | Review by someone who coaches through Ramadan |
| 10 | South Asian BMI cut-offs (23, 27.5) for risk wording and reference weight | Small | Yes | Confirm for which members (by ethnicity question or region) |
| 11 | Plan solver aims for fibre and vegetables, and prefers iron/calcium/B12-rich options for vegetarians | Medium | Yes | — |
| 12 | Micronutrient cover: finish the remaining ingredients, add sodium estimates with a clear "about", add upper-level notes for food + supplements together | Large | Partly | Dietitian check; Pakistani food composition table if one can be licensed |
| 13 | One daily water figure everywhere; fluid-limit flag overrides the water bar | Small | Yes | — |
| 14 | Eating-disorder safety: optional screening question; after an eating-problem flag, offer calorie-free mode and pause deficits until QK reviews | Medium | Yes | Clinical psychologist wording |
| 15 | Native-speaker check of Roman Urdu food names; price check of the "rare or costly" lists in Pakistan | Small | No | A Pakistani reviewer |
| 16 | Validate the burn estimate and photo portions on real members with weighed food | Large | No | Real clients, kitchen scales, consent |
| 17 | Pregnancy and breastfeeding energy and nutrient guidance; over-60 protein | Medium | No | Clinician sign-off |

---

## 8. Not checked

- I did not run the app, any test or the browser. Screen layout, step counts and what a member actually sees are inferred from render code.
- `index.html` and `coach.html` not opened (only grepped).
- `js/food.js`: read about 400 of 2,980 lines (targets form, plan, supplements context, water, Ramadan lines, restrictions, memory card). Usual meals, saved meals, voice logging, recipe builder, CSV export, the portion sheet and the supplement screens' full wording were not read.
- `js/dietplan.js`: read about half. Template contents and every `ING_TAGS` entry were not read line by line; the "no pork tag" finding is from a grep of this file and the food data, not a full read.
- `js/micros.js` and `js/microdata.js`: header and exports only. Coverage figures (74 of 159 ingredients, 19–20 nutrients) are from today's `docs/roadmap/nutrition.md`, not counted by me.
- `js/suppcheck.js`: table and the first part of `assess` read; the verdict logic after line 420 and the source list (`SRC`) not read. I did not verify any PMID or DOI against PubMed.
- `js/energy.js`, `js/foodmemory.js`, `js/foodquick.js`, `js/gut.js`, `js/gutguide.js`, `js/fooddepth.js`, `js/barcode.js`, `js/fatsecret.js`, `js/foodphoto.js`: headers and selected lines only.
- Not opened at all: `js/foodcloud.js` (beyond grep), `js/foodtext.js`, `js/voicefood.js`, `js/dietvoice.js`, `js/eatout.js`, `js/menus.js` and the restaurant data, `js/mealremind.js`, `js/periodise.js`, `js/burn.js`, `js/fightcamp.js` (weight cuts), `js/youth.js`, `js/lifestage.js`, `js/skincare.js`, `js/hair.js`, `js/phase.js`, `js/portion.js`, `js/quantity.js`, `js/foodexport.js`, the Supabase `food-vision` function, the coach dashboard's plan editor, and all tests.
- Whether cloud sync or the coach can write `profile.healthFlags` or a custom plan: not checked.
- Whether the Supabase project in `js/cloud-config.js` is live and the Gemini key is set: not checked (needs the server).
- Food counts (732 dishes, 353 chain items, 1,014 Indian recipes, 12,423 menu items) are from the roadmap note, not counted.
- Arabic and Urdu wording quality: not checked.
- UAE health-claim compliance of any string: not assessed here; the code itself says the supplement table still needs a compliance review.
- Correction to an early working note: I first believed the kidney protein rule was unreachable. It is reachable: ticking "Kidney disease" in the supplement settings writes `profile.healthFlags` (`js/food.js:182`).
