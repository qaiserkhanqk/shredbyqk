# Brief 02 · how food data moves, before and after

25 December 2026. Base: `claude/five-star` at `a5c873cb`. Section 1 of the brief.

## Before this brief

| Step | Where | What it does |
|---|---|---|
| Day target | `js/food-target.js:33` `targetOn(S, key, now)` | Energy and macro target for one date. Training days come from the member's schedule. |
| Body targets | `js/nutrition.js:1555` `targets(profile)` | The underlying target. Returns `proteinHeld` when the protein figure is withheld. |
| Food table | `js/nutrition.js:26` `ING`, `:1206` `estimateIng`, `:1235` `estimateProduct` | QK's own numbers per ingredient and per logged product. |
| Day plan | `js/dietplan.js:451` `makePlan(answers, T, seed)` | One day of meals, each with up to four options, built to the target. |
| Rules | `js/dietplan.js:271` `allowed(food, answers)` | Halal by default, diet, allergies, dislikes. Fails closed. |
| Re-check | `js/dietplan.js:636` `retotal`, `:659` `sanitizePlan` | Totals from items; a plan from outside is rebuilt from known foods only. |
| Storage | `S.food.plan` | **One** plan for every day. No dates. |
| Screen | `js/food.js:1280` `renderPlanToday`, `:604` `planSwaps` | Today's meals, swap, "Ate it". |
| Meal out | `js/food.js` `outDayPlan` | A reshaped day when a wedding or dawat is planned. |
| Shopping | `js/foodplus.js:262` `groceryList(plan, days)` | That one day multiplied by the number of days. |
| Own recipes | `js/foodplus.js:166` `recipeProduct` | A recipe the member types in. Not touched by this brief. |
| Muhammad | `js/food.js:877` `chatFoodToday`, `js/assist.js` | Reads today's plan. |
| Coach | `js/sync.js:342`, `js/dash.js:327` | Sends `S.food.plan` as `diet_plan`. |
| Server | `supabase/functions/food-vision` | Photo reading only. No plan is kept on the server. |

Two limits mattered. A "week" was one day repeated. And both `retotal` and `sanitizePlan` dropped any item whose id was not in `FOODS`, so a recipe from outside could not survive a save.

## After this brief (all of it behind switches that are off)

```
Instagram message ──signed──▶ ig-webhook (handler.js)
                               │ checks signature on the raw bytes, recipient, age, repeats
                               │ unlinked sender: nothing stored
                               ▼
                         igshare.js queue ──▶ worker ──▶ recipe-reader.js (caption text only)
                               │                           no health data, no account id
                               ▼
                 /list (owner only: facts, link, state; no caption, no sender)
                               │
phone ◀────────────────────────┘
  js/ig-store.js   applySync → S.food.ig.shares
  js/recipe-outcome.js  resolve(share, rules) → A / B / C / D     (decided on the phone, with the member's rules)
  js/recipe-ref.js      makeRef → { rid, ver, name, yield, ings, fp }   (QK's food table does the sums)
  js/weekplan.js        planWeek → draft (7 dates) → approve → S.food.week
                        resolveDay(S, key) ← every reader asks this
```

| Reader | Now reads |
|---|---|
| Food tab, today's plan | `js/food.js:3039` `dayPlan()` → the week for that date, else the meal-out day, else `S.food.plan` |
| Swap on the Food tab | `WEEK.swapsFor` and `WEEK.placeOption` when a week covers today |
| "Ate it" | Logs the recipe's own product (`igr-<id>-v<n>`), registered by `registerShared()` (`js/food.js:3041`) |
| Shopping list | `WEEK.weekGrocery` → `groceryFromGrams` (`js/foodplus.js:277`), from the week's own items |
| Muhammad | `chatFoodToday`, `chatWeekSaves`, `chatWeekSwap` in `js/food.js`; intents `saves-meal`, `week-swap` in `js/assist.js:46` |
| Twin | One line, `planned-meal`, in `js/twin-adapters.js:54`, only with the member's food permission |
| Coach's plan | `weekOnCoachPlan` in `js/app.js`: a coach's plan ends the member's week |

A recipe item in a plan is `{ id: 'rx:<rid>@<ver>', amount: servings, rx: <reference> }`. `retotal` and `sanitizePlan` now keep it only if the reference checks (shape, bounds, fingerprint, every ingredient in QK's table). If it does not check, the whole option is dropped. It is never kept as a meal with no calories.

## What is not routed through the resolver yet

- The coach's view still receives `S.food.plan` (`js/sync.js:342`, `js/dash.js:327`). A week needs a new column on the server, which this brief may not add to a live database.
- Meal reminders and the Home screen read what the Food tab publishes for today. They were not changed and were not separately tested with a week in use.
- The member's data export does not yet include `S.food.week` as its own section (it is inside the saved state, so a full backup has it).
