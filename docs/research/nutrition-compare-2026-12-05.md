# Nutrition tab: MyFitnessPal, MacroFactor and other top apps vs Shred

Written 5 December 2026. This is research and a proposal only. No app code was changed.

**Sources.** Only public pages were used: official sites, help centres and App Store listings. Nobody signed up, so no tap counts were measured on a phone. Each fact has its link; "INFERRED" means a page didn't say it outright. Where the brief says "Have", that comes from reading Shred's code on `main` at `0c9823f`: `js/food.js` `renderFood()`, `js/foodquick.js`, `js/adapt.js`, `js/weekly.js`, and `docs/NUTRITION.md`.

QK's brief: MacroFactor's science, with MyFitnessPal's ease of use.

---

## 1. What each app is known for

**MyFitnessPal: the easy, familiar diary**
- The day is split into meals: breakfast, lunch, dinner and snacks.
- Over 20.5 million foods. Free search and logging. Barcode, photo, voice and Quick Add need Premium. https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718, https://www.myfitnesspal.com/premium
- Has a recipe importer that works from a web link. https://support.myfitnesspal.com/hc/en-us/articles/360032623231-How-does-the-Recipe-Importer-in-the-iOS-and-Android-apps-work
- Premium+ adds a meal planner and a grocery list. https://www.myfitnesspal.com/premium-plus
- **Warning from MFP itself.** In April 2026 it replaced the Diary with a "Today" screen and hid the meals behind "View All". Reviews dropped sharply, and users say it takes more taps. https://piunikaweb.com/2026/04/24/myfitnesspal-new-update-complaints/ **Lesson: never hide the meal list or add taps to logging.**

**MacroFactor: the science**
- Works out your real daily burn ("expenditure") from what you logged and how your weight trend moved. Targets update at a **weekly** check-in. https://macrofactor.com/macrofactor/
- **"Adherence neutral":** it never punishes you for going over. The maths just updates. https://help.macrofactorapp.com/en/articles/247-introduction-to-check-ins-and-coaching-modules
- Programme styles: balanced, low fat, low carb, keto. Protein from low to extra high. Calories can be spread evenly or moved onto chosen days. https://help.macrofactorapp.com/en/articles/34-what-are-the-different-program-options-in-coached-mode
- Logging works on a timeline by hour, and it learns your usual foods for each hour. https://macrofactor.com/timeline-based-food-logger/
- AI photo results land on an editable "Plate" before they are saved. https://help.macrofactorapp.com/en/articles/258-ai-food-logging
- Nutrition-label scan, and a custom food made from two photos. https://macrofactor.com/mm-july-2026/
- Also has trend weight, micronutrient targets, logging streaks, widgets and an Apple Watch app. https://macrofactor.com/macrofactor/, https://macrofactor.com/apple-watch/

**Others**
- **Cronometer:** the "Oracle" suggests foods high in a nutrient you are short on, and targets can differ by weekday. https://cronometer.com/gold
- **Carbon:** the check-in asks how fully you tracked, and holds your targets when logging was partial. A weekly calorie planner gives more on event days and rebalances the rest of the week. There's a "remaining macros" bar. https://help.joincarbon.com/en/articles/6004812-weekly-check-in, https://apps.apple.com/us/app/carbon-macro-coach-tracker/id1437820611
- **Lose It!:** a daily calorie "budget" and a logging streak. https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629

---

## 2. What Shred already has

Shred is already ahead of both apps on desi food:
- oil and "who cooked it" in every estimate
- Roman Urdu and Urdu typing and voice
- restaurants and carts
- shared plates
- Ramadan meals
- QK sees each client's food on the dashboard

Shred already matches these top-app features:
- "Eaten / Left" at the top, plus calorie and protein bars. Carbs, fat and fibre sit in a fold.
- One-tap photo, then fix any dish. Voice, typing, barcode (Open Food Facts) and search.
- Usual meals for this time of day, "Same as yesterday", saved meals, copying a meal or a whole day, and going back 6 days.
- "I didn't log everything": that day doesn't drag your averages down, like Carbon's partial-week rule.
- Targets that adapt to your weight trend, at a check-in **every two weeks** (`js/adapt.js`).
- A weekly report that works out your maintenance from your logs and scale weight, and opens with what went well.
- A weight graph with a 7-day smoothed trend.
- Water, the protein-left nudge with desi ideas, diet breaks, and a diet plan built from foods you like.

---

## 3. What we could add

Effort: **S** = a day or less, **M** = a few days, **L** = a week or more, or native iPhone work.

### A. MyFitnessPal-style ease of use

| # | Addition | Shred today | Effort | Why |
|---|---|---|---|---|
| A1 | **The day as four fixed meals**: Breakfast, Lunch, Snack and Dinner are always shown, each with its kcal and a **+ Add** button. Ramadan switches them to Sehri, Iftar and Late. | A meal only appears once something is logged in it. "Add food" is the big photo button and search at the top. | M | This is MFP's best-loved pattern. "+ Add" under Lunch logs straight to lunch, with no "Which meal?" question. Its removal caused MFP's 2026 backlash. |
| A2 | **A sticky "left" bar.** While scrolling or searching, a thin bar shows kcal, protein, carbs and fat left. | The numbers sit only at the top of the page. | S | Carbon's "remaining macros" toolbar. You see what's left while choosing food. |
| A3 | **Quick Add**: type just calories, or calories plus protein, carbs and fat. | None. | S | For a label you're holding or a meal with no match. Every top app has it. |
| A4 | **Favourites (star)** on any food, plus a "Recent" list in search. | Usual meals, which are learned, and saved meals. No star. | S | Faster than search for foods eaten now and then. |
| A5 | **Check the photo or sentence before saving**: one "Plate" screen with every dish, the amount and the kcal, then "Log it". | Logs straight away; you fix it afterwards. | M | MacroFactor's Plate. Fewer wrong entries, and it's clear what was understood. |

### B. MacroFactor-style science

| # | Addition | Shred today | Effort | Why |
|---|---|---|---|---|
| B1 | **Weekly check-in instead of every two weeks**, on a day the client picks. Show "Your burn: about 2,450 kcal a day, up 60 since last week", with a small graph. | Every 14 days. The maintenance number is buried in the weekly report's notes. | M | MacroFactor's core. A visible "burn" makes the target change make sense. Keep Shred's guardrails: the floor, rehab, Ramadan, and the ±600 kcal cap. |
| B2 | **Adherence-neutral wording everywhere**: no red "Over", just "1,950 eaten, 150 above today's target, fine, the weekly numbers handle it". | The top of the page shows "Over" in a warning style. | S | MacroFactor's no-guilt design. People keep logging on bad days, and that is the data the burn estimate needs. |
| B3 | **Trend weight next to every weigh-in**: "Scale 82.1 · trend 81.4". | The trend line is on the graph, but there's no number per day. | S | Stops panic over one high morning. |
| B4 | **Diet style**: balanced (default), higher protein, lower carb, lower fat. Protein stays fixed. | Fixed split. Protein 2.0 g/kg when losing, 1.8 otherwise. | M | MacroFactor and Carbon both offer it. Many desi clients want "less roti, more protein". The diet plan (`js/dietplan.js`) must follow the chosen split. |
| B5 | **More on training days**: move some calories onto training days, with the same weekly total. | The same target every day. | M | MacroFactor's calorie distribution and Cronometer's weekday targets. It ties Nutrition to Training. |
| B6 | **A weekly budget for a dawat or wedding**: "Shaadi on Saturday" adds calories that day and takes a little from the other days. Protein stays fixed. | Only the weekend line in the weekly report. | M | Carbon's weekly planner, made desi. Weddings and dawats are the biggest real-life gap. |

### C. From other top apps

| # | Addition | Shred today | Effort | Why |
|---|---|---|---|---|
| C1 | **Scan a nutrition label** to create a packaged food: photo of the front, photo of the label. | Barcode via Open Food Facts. "Snap the menu" reads calories off a menu board. | M | MacroFactor's two-photo custom food. Fixes Shred's thin Pakistani packaged-food coverage. The menu-reading code is a starting point. |
| C2 | **My recipes**: add the ingredients and the number of servings once ("Ammi's chicken pulao, serves 6"), then log one plate. | Saved meals and built-in dish models, but no client recipe builder. | M | MFP and MacroFactor both have it. Home cooking is most desi eating. Reuse the dish-model maths in `js/nutrition.js`. Importing from a web link (MFP) is a later step. |
| C3 | **Foods high in what you're short on**: tap iron, calcium, fibre or vitamin D and see 3 desi foods for it. | The weekly report suggests up to two nutrients to add. The protein-left nudge exists. | M | Cronometer's Oracle. Only for nutrients where the dish models have trustworthy values. Check this first. |
| C4 | **Logging streak**: counts days with anything logged, never "days on target". | Streaks exist for training. None for food. | S | MacroFactor, MFP and Lose It! all have one. It stays adherence-neutral because it rewards logging, not perfection. |
| C5 | **Grocery list from the diet plan**: one week's shopping, grouped as meat, dairy, atta and rice, vegetables. | The diet plan gives exact amounts. No list. | M | MFP Premium+ feature. It turns QK's plan into a shopping trip. |
| C6 | **Home-screen widget**: kcal and protein left, plus a "Log a meal" button. Later, the Apple Watch. | None. There is an app shortcut on Android. | L | MacroFactor and MFP. Native iOS widget work (WidgetKit), outside the web code. |

### Not recommended
- **The hour-by-hour timeline.** MacroFactor's own users call it a learning curve, and meals are what MFP users and desi eaters think in. Shred already learns the usual foods for each time of day.
- **A fasting timer.** Weak evidence beyond plain calorie control. Ramadan is already handled.
- **Hiding the diary behind a "Today" summary.** That is MFP's 2026 mistake.
- **Paywalling the barcode scanner.** It is the most-hated limit in MFP's reviews.

---

## 4. Recommended first batch

These are the cheapest changes with the most effect for everyday clients. Each is a day or two of work.

1. **A1** The day as four fixed meals, each with + Add.
2. **B2** No-guilt wording (drop the red "Over").
3. **B3** Trend weight next to every weigh-in.
4. **A3** Quick Add.
5. **C4** Food logging streak.
6. **A2** Sticky "left" bar.

**Second batch: the MacroFactor core**
- **B1** weekly check-in with a visible burn
- **B4** diet style
- **B5** training-day calories
- **B6** dawat and wedding budget

**Third batch**
- **C2** My recipes
- **C1** label scan
- **A5** Plate check
- **C3** nutrient foods
- **C5** grocery list

**Later:** **C6** widget and Watch.

**Wording rule for every change.** Say "works out your burn from your logs and your weight", never "accurate". Say "science-based method" only where a source is cited.
