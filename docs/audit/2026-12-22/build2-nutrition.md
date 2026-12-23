# Build 2: Nutrition

Branch `claude/5s2-nutrition`. Written 23 Dec 2026. Benchmarks: MyFitnessPal and Cronometer (database and
micronutrients), MacroFactor (adaptive targets and logging speed).

## Gap list, ranked by value to the member

| # | Gap against the benchmarks | State before | What this build does | Left open |
|---|---|---|---|---|
| 1 | **Vitamins and minerals are thin** (Cronometer shows 80+ nutrients from sourced tables) | 74 of 159 ingredients had a micronutrient row | 117 rows from USDA FoodData Central, each with its FDC id; 127 of 159 ingredients covered with the older rows. The card leads with the eight main ones, fibre and sodium; "Why?" fold; reference intakes and upper levels cited | 32 ingredients have no sourced row (list below). They need the Pakistan table or UK CoFID |
| 2 | **No salt figure** | Sodium was "not in our data" for every day | The sodium the foods themselves carry is shown as "at least N mg", with the salt it equals and the 2,000 mg guide. Cooking and table salt are not counted and the line says so | A true daily total needs salt per recipe. No source gives that for home cooking; it would have to be measured |
| 3 | **Logging takes more taps than MacroFactor** | See the tap table | "Again" strip in search: a food eaten before, with last time's amount, in one tap | A barcode scan is still 3 taps (the camera step cannot be removed) |
| 4 | **The weekly adjustment does not say why** (MacroFactor shows its working) | Title and message only | One "Why:" line on every check-in, the rule holding the target is named, the limits are one fold away, a missed check-in and a plateau get a kind line | None in code |
| 5 | **Day brain food flags not shown** | Only `eatEnough` was wired | All eight show as one-line tips with "Not today"; guards remove the ones a condition rules out | None in code |
| 6 | **Condition patterns stop at wording** | 14 patterns re-ordered plan foods once signed; numbers were not wired | Each pattern's full effect is built behind its signature: ordering, even carbohydrate, fibre aim, sodium guide, extra energy in pregnancy and breastfeeding, a plan-card line. A test proves each switch | 14 signatures (dietitian). Sheet: `docs/clinical-review/nutrition.md`, Part B and B2 |
| 7 | **Eating out gives a budget, not a choice** | Day shape and budget only | Searching a restaurant shows up to three dishes that fit what is left today. A day tagged Travel gets a calm card | 159 of 12,423 menu items have the restaurant's own numbers; the rest are recipe estimates, and each row says which |
| 8 | **Plans ignore fibre, iron and B12** | Solver aimed at calories and protein only | Fibre line under every plan. Vegetarian and vegan plans lead with the option that has more iron and B12 when two options are the same size and protein | Solver amounts are unchanged by design |
| 9 | **Portions are grams or household measures only** | Household chips | Hand measures from the British Dietetic Association sheet on the portion sheet | Only foods the BDA sheet covers |
| 10 | **Photo estimate caveat was folded away** | Inside a fold | The snap card says in plain view that photo estimates often come in low and how to raise a portion | No accuracy figure, by rule |
| 11 | **Pakistan and UAE food database** | 159 ingredients, 1,085 dishes, 2,254 places, 12,423 menu items | Audited. No dish or restaurant figure was added, because none could be opened and cited per item in this session | See "Food database" below |

## Taps for the five commonest logs

Counted on 23 Dec 2026, after the Nutrition tab is open. Typing counts as one step.

| Log | Before | Now |
|---|---|---|
| A usual breakfast | 1 tap (the "One tap" chip, once eaten on two days) | 1 tap |
| Same as yesterday | 1 tap (a meal or the whole day) | 1 tap |
| A home dish by search | type + 2 (result, then "Add") | type + 1 when eaten before ("Again") |
| A restaurant dish | type + 2 (menu item, then "Add") | type + 1 when eaten before ("Again") |
| A packaged item by barcode | 3 taps (Scan, camera reads it, "Add") | 3 taps; 1 tap from "Again" or Recent once eaten |

Already in the app and checked, not rebuilt: recent and favourites first with a one-tap "+", copy a meal or a whole
past day to today, saved meals, edit in place, household measures.

## Food database

- **What exists:** 159 ingredients (per 100 g: energy, protein, carbohydrate, fat, fibre), 1,085 dishes built as
  recipes of those ingredients, 2,254 places with 12,423 menu items, of which 159 carry the restaurant's own published
  numbers.
- **What was added:** micronutrients for 43 more plain ingredients, each from a USDA FoodData Central record opened on
  22–23 Dec 2026, FDC id stored on the row (`tools/microdata-pick.json`, `js/microdata.js`). Values are per 100 g.
  Rows for enriched bread leave iron, calcium, folate and three B vitamins empty, because Pakistani and UAE flour is
  not enriched the US way.
- **What was not added, and why:** no new dish, restaurant item or Pakistan-specific ingredient value. The Food
  Composition Table for Pakistan (2019) and UK CoFID could not be opened as a table in this session, and no value was
  written from memory. Halal tags are unchanged and `tests/halal.test.mjs` passes.
- **Ingredients still without a micronutrient row (32):** vermicelli, chana daal, fish (rohu or sole), paneer, khoya,
  mixed vegetables, spices, whey, cheese slice, evaporated milk, date syrup, cornflakes, peanut butter, cane juice,
  sausage, mascarpone, tortilla chips, granola, chocolate sauce, berries, soya chunks, liver, kidney, halloumi,
  burrata, acai, frozen yogurt, bone marrow, gur, qurut, bajra, tinda, watermelon, dark chocolate, olive oil, and the
  branded chocolate bars. A day that leans on these shows "not in our data", never a zero.
- **Estimates are marked:** a dish's micronutrients are worked out from its ingredients and the card says so. A raw
  weight worked out from a cooked hand measure says "about".

## Adaptive targets: what was checked

Read `js/adapt.js` and `js/nutrition.js` end to end. No threshold, step size or guard was changed. Still in force:
the condition holds, the safety floor, the energy floor for training, the 500 kcal cap on a cut, steps of at most
300 kcal with a 600 kcal total, the cycle hold, the Ramadan hold, and 7 logged days of 14 before any change.
New, all display only (`js/adapt-reason.js`): the "Why:" line, the named hold, the limits fold, the line after a
missed check-in, and the plateau line.

One thing to know: two older guards in `js/nutrition.js` still use weight and height together in their maths (the
no-cut hold at a low weight for height, and the protein reference weight at a high one). They are safety rules, they
show no such figure or word to the member, and this build did not touch them. Moving them to waist-to-height is a
clinical change and belongs with the body-measures work.

## Calorie-free mode

Every new line was checked with the mode on. "Again" chips show the amount only. Restaurant picks rank by protein and
carry no calorie figure. The check-in "Why:" line, the plan lines, the tips and the travel card hold no calorie
number. The limits fold has its own wording for the mode. The "keep to your target" tip is not shown.

## New files

`js/micros-main.js`, `js/plan-micros.js`, `js/adapt-reason.js`, `js/food-tips.js`, `js/hand-portions.js`,
`js/log-speed.js`, `js/eatout-picks.js`, `js/nutrition-patterns.js`, `js/food-build2-ui.js`;
tests `tests/nutrition-build2.test.mjs`, `tests/nutrition-patterns.test.mjs`, `tests/food-build2-ui.cjs`.
Thin hooks only in `js/food.js`, `js/nutrition.js`, `js/food-prefs-ui.js`, `index.html`, `sw.js`, `package.json`;
one CSS block at the end of `css/styles.css`. One stored field inside `S.food` (`tipsOff`); two optional profile
fields (`dueDate`, `babyBorn`) that are asked for only after the matching pattern is signed.
