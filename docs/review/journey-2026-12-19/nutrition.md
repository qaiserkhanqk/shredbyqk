# Client journey brief, 19 Dec 2026: Nutrition

Branch `claude/j-food`, from `22d27c26` (sw.js CACHE `shred-qk-v307`, not bumped). Scope: acceptance checks 12–15, 22,
24, 25; the brief's additional paths for `js/food.js`; feature-table rows Gut and digestion, Water/caffeine/supplements,
and Meal entry and repeats. No new dosing rule or clinical threshold was added: every gate below reuses a rule that was
already in the code (named in each row).

## Acceptance file (`QK-Client-Journey-Checks.mjs`, unchanged)

| | Asia/Dubai | Asia/Karachi |
|---|---|---|
| Before (v306 baseline, archived in `baseline/`) | 28 checks · 3 pass · 25 gaps | 28 · 3 · 25 |
| After (this branch) | 28 checks · 10 pass · 18 gaps | 28 · 10 · 18 |

Now passing: 12, 13, 14, 15, 22, 24, 25. Controls 26–28 still pass. No other check changed state (the remaining 18 gaps
belong to other parts of the brief).

## Findings

| Finding | Reproduced? | Before | Fix | After | Test |
|---|---|---|---|---|---|
| 12 Gut next idea ignores Nutrition exclusions | Yes, check 12 | Nuts + dairy + gluten kept out: "Add a small handful of nuts, or a spoon of alsi seeds on your dahi." | `gutguide.js`: every gut food maps to the Nutrition table (`GUT_REF`); `suggestable()` runs `dietplan.refAllowed` with `rulesOf(S)` (plan answers + "kept out"). An idea line shows only if every food it names is allowed, else one allowed plant from that group ("Try lehsan (garlic)…"), else the next group, else nothing. Unknown ingredients fail closed when any rule is set. | No kept-out food is named; no rules set → unchanged text. | check 12; `tests/journey-nutrition.test.mjs` (each exclusion, all three, unknown ingredient, plan answers) |
| 13 Gut plate swaps ignore exclusions | Yes, check 13 | naan → atta, cola → lassi with gluten and dairy kept out | `SWAPS` are ordered choices with the foods they name; `swapFor()` picks the first allowed (cola → "water"; white bread → "oats"); none allowed → no swap. The Swap and "Add to my plan" taps re-check (`gutguide-ui.js`, `anatomy-viewer-ui.js` via `planChipFor`); organ "foods that help" are filtered (`guideFor(organ, S)`). `gut.js` gut plan leaves out the fermented-dairy line when dairy is kept out. Ticking what was actually eaten stays unfiltered. | No kept-out swap, chip or organ food; refused tap says why. | check 13; journey-nutrition |
| 14 Under-18 age band still got doses | Yes, check 14 | `guide()` only read an exact age: band `under18` → vitamin D and omega-3 doses | One gate, `supplements.doseGate(c)`: under 18 by age **or** band, and pregnancy/breastfeeding/trying (`c.lifeStage` or the pregnant flag). Reused by `guide`, `check`, `restrictedBy`, `fromBloods` and `suppcheck.assess` (which had its own copy). Food's `suppContext` now carries `minor` and `lifeStage`, so Food and Muhammad's chat use it too; under-18 UI guards use it. Same two reasons that `restrictedBy` and the checker already used: no new rule. | No dose in guide, dose check, blood cards or checker; reason shown. | check 14; journey-nutrition (band, exact age) |
| 15 Breastfeeding still got doses | Yes, check 15 | Profile `breastfeeding: true` → doses, while `restrictedBy` said "pregnancy, breastfeeding…" | As 14. | Guide blocked with the doctor or midwife line; the saved list and its warnings stay. | check 15; journey-nutrition (breastfeeding, trying, pregnant flag) |
| 22 Zero-portion meal counted as activation | Yes, check 22 | `genuineMeal` accepted `grams: 0` | `evidence.js foodWhy()` = `recordWhy('record')` + the existing portion rule (now exported `portionOK`). Calories not required, so a deliberate calorie-free log still counts with no invented numbers. `firstaction.genuineMeal` uses it. | `invalid`, not an activation. | check 22; journey-nutrition |
| 24 Pending and deleted meals fed appearance patterns | Yes, check 24 | dairy 200 g from an unconfirmed and from a deleted meal | `evidence.js eatenFood(log)`: entries with no `foodWhy` reason, each once by `mealSig`. `beauty/patterns.lifestyleDays` reads it. | null for both | check 24; journey-nutrition (pending, deleted, demo, zero) |
| 25 One food id counted twice | Yes, check 25 | dairy 400 g, fibre 10 g from one meal id logged twice | `gutguide.week` (plants, fermented, fibre) and `gut.observation` (late meals) read `eatenFood` too. | 200 g, 5 g | check 25; journey-nutrition |
| Copying yesterday's breakfast in the evening put it in Dinner | Yes (code path `food.js` copy handler → `logItems(…, !meal)`) | "Copy to today" on one meal used the current hour's slot | The copy keeps its source slot (`keepMeals` always true). `foodquick.copyOf` and `usualMeals` read `eatenFood`, so a deleted or pending entry is never copied or offered as a usual. | Breakfast stays Breakfast; the meal picker still moves it. | journey-nutrition (copyOf slot, deleted usual) |
| One drink closed a meal | Yes (`loggedSlots` counted any entry) | A chai at breakfast time cancelled the breakfast reminder | `mealremind.mealsEaten(entries, isDrink)`: a drink alone (Nutrition dish kind `drink`, or water) is a logged item, not a completed meal; entries come from `eatenFood`. | Chai alone: reminder still due; chai + paratha: closed. | journey-nutrition |
| Skipped breakfast pushed at night | Yes, `tests/mealremind.test.mjs` | Opening the app at 9:30 pm nudged "Breakfast and lunch aren't logged yet" | `catchUp` uses the open-app window that `plan()` already had (`LATE_MAX_MIN`, 2 h after the reminder time). | Nothing from the morning at night; a lunch missed 75 min ago is still nudged. | mealremind (two assertions changed, dated, see below); journey-nutrition |
| Vitamin D read without the freshness rule | Yes (`suppContext` sorted raw `S.longevity.bloods`) | A 400-day-old, unreadable or superseded value set the dose line | `bloodsplan.freshLatest(S, id)`: `B.validLog` (confirmed, a corrected report replaces the old, removed ones gone) + latest by sample date + `STALE_DAYS` (365). Food's guide and Muhammad's answer share `suppContext`. | Old or invalid → treated as no result (generic food-first line). | journey-nutrition (confirmed, corrected, removed, 400 days, unreadable) |
| Supplements "today" summed the whole plan | Yes (`renderSuppToday` labelled `totals(mine)` "today") | "Vitamin D: 5000 IU today, above…" before anything was taken | `supplements.dayStatus`: projected (whole list, worded "a day if you take everything on your list", unchanged by Skip/Undo), taken (marked Taken that day), counts of taken, skipped and not marked. Header adds "N taken · N skipped · N not marked". | Warnings survive Skip and Undo; taken total is separate. | journey-nutrition (Skip, Taken, Undo) |
| Two Gut entries in Longevity | Yes (`lghome.records` row "Gut and digestion" + `longevity-ui` row "Gut health") | Two rows to two screens | One card "Gut health and digestion" with **Log a symptom** (symptom notes) and **Review food patterns** (the guide, with this week's plants and fermented days). Fallback row kept when the digestion view flag is off. Co-occurrence in the symptom notes already shows "n of m" and "a link in your notes, not proof". | One entry, two actions | `tests/gutguide-ui.cjs` (assertions updated, dated) |

## Changed test assertions (deliberate behaviour changes, dated comments in the files)

- `tests/mealremind.test.mjs`: "closed all day, opened 10 pm → Breakfast,Lunch" is now "nothing at night"; "no last open,
  3 pm → Breakfast,Lunch" is now "Lunch" (and "Breakfast" at 10 am). Kept invariants: dinner not yet due is not nudged,
  a recent miss is nudged once, quiet hours, Ramadan, off, never twice. Added: 3:30 pm → Lunch only; the 2-hour edge.
- `tests/gutguide-ui.cjs`: `#lgGut` is now the card's "Review food patterns" button; the title, plants and fermented
  facts are read from `#lgGutCard`; added a check that there is one Gut entry with both actions.

## Files changed

`js/evidence.js`, `js/firstaction.js`, `js/beauty/patterns.js`, `js/gutguide.js`, `js/gutguide-ui.js`,
`js/anatomy-viewer-ui.js`, `js/gut.js`, `js/dietplan.js` (`rulesOf`), `js/supplements.js` (`doseGate`, `dayStatus`),
`js/suppcheck.js`, `js/bloodsplan.js` (`freshLatest`), `js/food.js`, `js/foodquick.js`, `js/mealremind.js`,
`js/longevity-ui.js`, `css/styles.css`, `package.json` (test:unit), `tests/journey-nutrition.test.mjs` (new),
`tests/mealremind.test.mjs`, `tests/gutguide-ui.cjs`. No new js file (sw.js SHELL unchanged).

## Migrations

None. No Supabase change, no stored-data change: all fixes read existing fields.

## Not done or not verified

- `food.js` `myRules()` still builds the rules from the live Food state itself; it agrees with `dietplan.rulesOf` but was
  not refactored onto it (other helpers edit food.js; kept the change small).
- The guide's dose items for adults who have **not** confirmed "no conditions, no medicines", or who declared a condition
  (PMOS inositol), are unchanged: existing tests pin them as "ask first" with doses. Withholding those too would be a new
  rule (see QK below).
- "Meal entry and repeats" beyond the copy slot and the eaten-food filter (one review / one save / one Undo for a batch,
  consolidating input tools, chai/daal/roti/mixed-dish portion tests) was not reworked.
- Water and caffeine one-tap paths were read, not changed.
- Urdu strings for the new "taken / skipped / not marked" tally fall back to English (`food-ur.js` has no entry yet).

## Tests run (19–20 Dec 2026)

- `tests/journey-nutrition.test.mjs`: 79 passed, 0 failed in Asia/Dubai and Asia/Karachi.
- Full `test:unit` list (491 files) in both zones, run side by side: every file passes. Under that double load 12
  (Dubai) and 14 (Karachi) files hit the 120 s limit or their own speed budgets (platetrack, foodvoice, motion-train,
  kneecave, urdu-address, sim100, volume, domaintrain-*); each passed when run alone. The study100k pair needs Dubai
  and passed there. The meal-phrases lines were a runner quoting slip; they pass with their arguments (135/135, 60/60,
  40/40).
- Browser, one file at a time: `gutguide-ui.cjs` 37/37, `nutrition-layout-1215.cjs` all pass,
  `food-journeys-1218.cjs` 29/29, `longevity-layout-1215.cjs` all pass, `food.e2e.cjs` passed in Dubai and in Karachi.
  A first `food.e2e.cjs` run, made while unit tests were still running, failed 3 checks (copy count 5 → 10 among them);
  two later runs passed in full. Treat that as load flakiness to watch, not proven fixed.

## Needs QK, a clinician or a real phone

- **QK:** should personalised doses also be withheld until the person confirms "no conditions, no regular medicines"
  (today they show as "ask first" with a dose)? That is a policy change, not made here.
- **Clinician/dietitian:** wording of the gut-guide fallbacks ("Try lehsan (garlic) this week…", "Fizzy drink → water.",
  "White bread → oats.") and the fermented line without pickled vegetables when rules are set.
- **Real phone:** the merged Gut card's two buttons at 390 px and with large text; the meal-reminder catch-up on the
  native build (local notifications are scheduled by `plan()`, unchanged).
