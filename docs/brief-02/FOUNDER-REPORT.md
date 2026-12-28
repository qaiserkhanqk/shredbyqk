# Brief 02 · Instagram recipes → Nutrition → a seven-day plan

Report for QK. 25 December 2026. Branch `claude/brief-02-ig-recipes-be1bc3`, built on `claude/five-star` at `a5c873cb`. Committed on this computer only. Nothing was pushed, deployed or sent.

## The short version

- A client can send a recipe post to QK's Instagram inbox and see it in Nutrition as a measured recipe, a QK version, an idea, or "not for your plan". **This works on this computer with made-up, locally signed messages. It has never met a real Instagram account.**
- "Plan my week" builds seven real dates, each to that day's own target, and uses the recipes the client sent. **This works today and does not need Instagram.**
- Everything is switched off. With it off, an existing account behaves as before. That is tested.
- Meta has to approve QK's app before any client message can arrive. Only QK can start that.

## One Reel, start to Tuesday lunch

All of this is the run in `tests/ig-e2e.test.mjs`, and on screen in `tests/ig-journey-ui.cjs`. Test data throughout.

1. **Food tab.** A new card: "From Instagram" and "My week of meals". (`shots/journey-01-food-tab-card.png`)
2. **Consent.** Plain words. It says QK works out its own food numbers and never calls a recipe halal or allergy-safe from how it looks. (`journey-02-consent.png`)
3. **A code.** `QK-` and eight characters. Good for ten minutes. Works once. The client never types an Instagram password into QK. (`journey-03-code.png`)
4. **The client sends the code from Instagram.** The app then asks "Is this your Instagram?" and shows only the last three digits of the account's id. (`journey-04-confirm.png`)
5. **The client shares a chicken karahi Reel to QK.** Caption: serves 4, 1 kg boneless chicken, 300 g tomatoes, 400 g dahi, 280 g onion, 40 g oil. Meta delivers it twice; it is stored once.
6. **It appears as "Recipe from your share".** QK's own table gives 1,600 kcal for the pot before oil and 353.6 kcal for the oil. One serving of four is **488.4 kcal**. Half a serving is **244.2 kcal**. (`journey-05-recipes-you-sent.png`)
7. **Plan my week.** A preview of seven dates. Nothing changes until "Use this week". Karahi is Monday's dinner. Its leftovers are Tuesday's lunch. (`journey-06-week-preview.png`)
8. **Use this week.** Stored once, even on a double tap. An Undo is offered. (`journey-07-week-in-use.png`)
9. **Tuesday.** The Food tab shows Tuesday's own meals. Lunch is the karahi: ½ serving 244.2 kcal + 2 rotis 401.2 kcal + salad 23.7 kcal = **669.1 kcal**.
10. **"Ate it".** The diary entry is the recipe's own entry, so the diary, the day total and the plan show the same figure. Logging it counts as "cooked". A save alone never does.
11. **Shopping list.** Built from the same meals. (`journey-08-shopping-list.png`)
12. **Later the client adds a dairy allergy.** The karahi has dahi. It moves to "Not for your plan" and is taken out of the days still to come.

## Example week (calculated by the code from the fixtures)

Made-up member: man, 30, 80 kg, 178 cm, losing fat, trains Monday, Wednesday, Friday. Three shares: the karahi above, a beef bhuna with amounts, and a biryani caption with no amounts. Week of Monday 28 December 2026, which crosses into 2027. Figures are kcal.

| Date | Target | Planned | Protein | Breakfast | Lunch | Snack | Dinner |
|---|---|---|---|---|---|---|---|
| Mon 28 Dec (training) | 2,260 kcal, 144 g | 2,167 (96%) | 139 g (97%) | Bread, peanut butter and eggs, 525 | Chicken boti, 639 | Fruit and nuts, 333 | **Chicken karahi (your share), 669** |
| Tue 29 Dec | 2,260, 144 g | 2,197 (97%) | 127 g (88%) | Bread, peanut butter and eggs, 584 | **Chicken karahi (your share, leftovers), 669** | Fruit and nuts, 320 | **Chicken biryani (QK version), 624** |
| Wed 30 Dec (training) | 2,260, 144 g | 2,180 (96%) | 126 g (87%) | Bread, peanut butter and eggs, 525 | Chicken boti, 639 | Fruit and nuts, 343 | **Beef bhuna (your share), 672** |
| Thu 31 Dec | 2,260, 144 g | 2,270 (100%) | 130 g (90%) | Peanut butter toast, 582 | **Beef bhuna (your share, leftovers), 672** | Fruit and nuts, 361 | Daal moong, 655 |
| Fri 1 Jan (training) | 2,260, 144 g | 2,256 (100%) | 143 g (100%) | Anda and roti, 558 | Chicken breast, 695 | Fruit and nuts, 323 | Daal masoor, 680 |
| Sat 2 Jan | 2,260, 144 g | 2,246 (99%) | 169 g (118%) | Bread, peanut butter and eggs, 584 | Daal moong, 655 | Fruit and nuts, 320 | Chicken tikka, 687 |
| Sun 3 Jan | 2,260, 144 g | 2,255 (100%) | 140 g (97%) | Bread, peanut butter and eggs, 584 | Daal moong, 677 | Fruit and nuts, 320 | Chicken breast, 674 |

Every day is inside the tolerances the day plan already used: 90% to 110% of energy and at least 85% of protein. A share is only placed where the day still passes with it. One that would pull a day under is left out, and the preview says so.

This member's training-day and rest-day targets come out the same here because the existing target code gives them the same energy; the macro split differs. That is existing behaviour, not something this brief changed.

## Shopping-list proof

`tests/weekplan.test.mjs` builds a week with one pot of karahi (800 g chicken, four servings) eaten as one serving on Monday and one as Tuesday's leftovers, plus 150 g of chicken breast on Wednesday.

- Chicken needed: 200 + 200 + 150 = **550 g**. The list shows "550 g" on one line.
- Wednesday's chicken is swapped for daal through the same swap the screen uses. The list shows **400 g**.
- A pot cooked once and eaten twice is bought once. "Cooking for four" multiplies the list, not the client's own portion.

In the example week above the list comes to 1.71 kg of chicken, from the same items.

## The batch of 50

`tests/ig-batch.test.mjs` sends 50 signed events through the real intake, worker, reader and phone store. The numbers below are counted from what comes out. They are compared with the brief's figures at the end, not written into the code.

| | Count |
|---|---|
| Events delivered | 50 |
| Duplicate deliveries recognised | 7 |
| Unique posts stored | **43** |
| Complete recipes (measured) | 15 |
| No amounts, QK has a measured version | 10 |
| Inaccessible or unclear | 8 |
| Not food | 5 |
| Against this member's rules | 5 |
| Eligible choices for the planner | **25** |
| Duplicates among them | **0** |

## Test results

Run on 25 December 2026. The Mac was heavily loaded by other chats' test runs the whole time, which matters for the time-limit tests below.

**New tests for this brief** (same result in Asia/Dubai and Asia/Karachi)

| Test | Checks | Result |
|---|---|---|
| `tests/recipe-share.test.mjs` (reader, reference, outcomes) | 70 | pass |
| `tests/weekplan.test.mjs` (week, resolver, shopping list) | 80 | pass |
| `tests/ig-webhook.test.mjs` (intake, signed fixtures) | 73 | pass |
| `tests/ig-batch.test.mjs` (50 events, phone store) | 42 | pass |
| `tests/ig-e2e.test.mjs` (whole journey, everything-off check) | 30 | pass |
| `tests/ig-journey-ui.cjs` (the real screens in a browser) | 28 | pass |

295 unit checks in each time zone, and 28 browser checks.

**The full unit list** (721 test files, run one at a time, in each time zone)

| | Asia/Dubai | Asia/Karachi |
|---|---|---|
| Passed first time | 714 | 714 |
| Failed first time | 7 | 7 |

Every one of the fourteen, by name:

| Test | Zone | What happened | After |
|---|---|---|---|
| `wording-sweep` | Dubai | **Mine.** It flagged "greek yogurt" and "food color" in the reader's word list. Those are words the reader must recognise in other people's captions; they are never shown. | Allowed for those two exact strings in that one file, with a dated note in the test. Passes in both zones. |
| `owner-inventory` | Dubai | **Mine.** Four new browser-storage names were not classified. | Classified in `js/owner.js` (three as switches, the test account name as personal). Passes in both zones. |
| `domaintrain-training` | both | Time limit only ("under 20 s"). | Run alone: fails on this branch (28 s) **and on `a5c873cb` (59 s)** in Dubai; passes on both in Karachi. |
| `domaintrain-nutrition` | both | Time limit only ("under 20 s"). | Run alone: passes here in Dubai, fails here in Karachi (27 s); **fails on `a5c873cb`** in Dubai (24 s). |
| `domaintrain-perf` | both | Speed budgets only (food search, daily decision, monthly report). | Run alone: fails on this branch **and on `a5c873cb`**, in both zones, on the same budgets. |
| `domaintrain-skin` | Dubai | Time limit only. | Run alone: passes. |
| `domaintrain-mind` | both | Time limit only. | Run alone: passes. |
| `sim100` | Karachi | Time limit only ("under 60 s", took 147 s). | Run alone: passes. |
| `study100k-evaluator`, `study100k-ledger` | Karachi | Stop at once in Karachi time. | The same **on `a5c873cb`**. They pass in Dubai. Known: they are written for Dubai time. |

So: two failures were caused by this brief and are fixed. Every other failure is a time limit on a busy computer or a known Dubai-only test, and each was seen on the base commit too or passes when run alone. No test was deleted, no limit was raised, no check was loosened. One test was changed on purpose (`wording-sweep`, the two words above), with a dated comment.

The guards pass in both zones: `secrets-scan`, `lg-privacy`, `privacy-payloads`, `ur-coverage`, `syntax`.

**Browser tests that touch Food, plans, the Twin and Muhammad** (19 files, one at a time)

- 16 passed first time: `food-build2-ui`, `food-journeys-1218`, `food-urdu-rtl`, `food-care-ui`, `food-bar-isolation`, `foodcam-ui`, `menus.e2e`, `nutrition-layout-1215`, `nutrition-overlap`, `bloodsplan-ui`, `journey-plans-ui`, `plan-short-path-ui`, `twin-home-ui`, `twin-consistency`, `ur-cards-ui`, `coach-desk-ui`.
- `food.e2e` and `plan-acceptance` timed out loading a page the first time. Run alone they pass (265 and 66 checks).
- `e2e.cjs` stops at a camera step. No check fails; a click times out. It does the same **on `a5c873cb`** (run twice there, twice here). The local notes already say this file fails on a loaded Mac. The 45 to 58 checks before that point pass. The checks after it did not run, here or on the base commit, so that part of the file is **not verified** for this branch.

**Rerun and fix, 26 December 2026**

- **Fixed:** a client with a nut allergy could see the meal title "Bread, peanut butter and eggs" on a nut-free meal. It now says "Bread and eggs". The fault was there before this brief. A new check in `tests/dietplan.test.mjs` covers every title that names nuts or peanut butter; it fails on `a5c873cb` and passes here in both zones.
- **45 unit files that touch food and plans**, both zones: 41 pass. Four fail here and on `a5c873cb`, and are not in the unit list: `journey-01-guest-once`, `journey-04-six-facts-one-choice`, `master12-f-food`, `review-food-2`.
- **Time-limit tests:** `domaintrain-skin`, `-mind` and `sim100` pass in both zones. `domaintrain-training` and `-nutrition` sit on their 20-second limit and pass or fail from run to run. `domaintrain-perf` passed once in five runs. Limits were not changed.
- **Browser, on a heavily loaded Mac:** `food.e2e` and `plan-acceptance` timed out again. `e2e.cjs` had three failed checks not seen the day before: `demo set: 10 reps, 7 clean`, `summary: rep count can be corrected`, `setup: shows last time's weight`. **The cause is not known.** The comparison with `a5c873cb` was stopped before it gave a result; the joined build's browser run will check them.

**Not run:** the other 170 browser files, Firefox and WebKit, the iPhone build, and anything that needs a database.

## Reader usage per 50 shares

As shipped: **no AI provider is called.** The reader is ordinary code on QK's server. For the batch of 50 it read 39 captions (43 unique posts less 4 with no caption). Cost: none beyond the function running.

If the optional AI reader were ever turned on, and only for clients who agreed: in this batch it would be asked **14** times, for the captions that name a dish or ingredients but leave gaps. About 11,300 characters sent in all (roughly 3,000 tokens), and at most 900 tokens back each time. It is sent the caption only. This was counted with a stand-in that answers nothing. No provider was called and no price was looked up, so no money figure is given.

## What works today, what is gated, what has not been tested

**Works today on this computer, with tests**

- The reader, in English, Roman Urdu and Urdu script. It refuses to guess: no amount, no cut of meat, raw or cooked not stated, a sauce it cannot measure → not a measured recipe.
- The four outcomes, decided on the phone with the client's own rules.
- The recipe reference that survives save, reload and plan checks, and is dropped whole if it has been altered.
- The week: seven dates, locks, swaps, leftovers, meals already eaten, weddings and dawats, travel days, tight budget, coach's plan wins, two phones, undo.
- The shopping list from the week.
- Muhammad: "which of my saves can I have for dinner?" and "swap Tuesday's lunch", with one approval. English only.
- The Twin is told one plain line about a planned meal, only with the client's food permission.
- The whole webhook: challenge, signature on raw bytes, secret change-over, wrong recipient, replays, repeats, pairing, rate limits, queue, retries, disconnect, delete, export.

**Built, switched off, waiting on something outside**

- Real messages from Instagram: needs Meta's approval. See below.
- Old saves by Meta's transfer: one closed interface. Hidden.
- The AI reader: off. Needs QK's decision and a line in the privacy policy.

**Not tested, and why**

| Item | Why |
|---|---|
| The database tables and their access rules (`20261225_ig_recipes.sql`, `tests/ig-recipes-rls.sql`) | No Postgres on this computer. |
| The database store inside the function (`restStore`) | Same. Tests use a memory store with the same interface. |
| The function running on Supabase's own runtime | Not deployed. |
| A real delivery from Meta, a real signature, a real Reel caption | No app, no account. |
| The AI reader against a real provider | No paid calls allowed. |
| Urdu for the new screens and for Muhammad's two new answers | Not written. The new screens are English only. |
| The coach's view of a week | The coach still receives the ordinary plan. A week needs a new column on the live database. |
| Meal reminders and Home with a week in use | Not changed, not separately tested. |
| iPhone build | Not rebuilt. Browser only. |

## Per market

| Capability | Pakistan | UAE |
|---|---|---|
| Send a recipe post to QK, see it in Nutrition | Locally tested. Awaiting external approval. | Locally tested. Awaiting external approval. |
| Connect by code | Locally tested. Awaiting external approval. | Locally tested. Awaiting external approval. |
| Seven-day plan from shares | Locally tested. Needs no approval. | Locally tested. Needs no approval. |
| Old saves in bulk | Awaiting external approval. Hidden. | Awaiting external approval. Hidden. |
| Reading a Reel's video or sound | Unavailable. | Unavailable. |
| Verified with a real account | No. | No. |

Meta's pages do not say whether Instagram messaging for apps is open in either country. See `META-REQUIREMENTS.md`.

## What only QK can do

1. Decide whether to go ahead with Meta at all.
2. Make QK's Instagram a professional account, if it is not one.
3. Create the Meta app and ask for `instagram_business_basic` and `instagram_business_manage_messages`. Expect App Review, with a screen recording of the flow.
4. Verify the business with Meta. Needed for review, and for any transfer of old saves.
5. Add this feature to the privacy policy, with a lawyer. Decide how long a caption is kept.
6. Run the database file on a test project and run the access-rule test there.
7. Set the server secrets. The names are in `SETUP.md`. The values never go in code.
8. Decide whether the AI reader is ever turned on.
9. Have someone write and check the Urdu.
10. Look at one planned week and say whether the portions and pairings are what a coach would give.

## Things found on the way (not fixed here)

- Fixed on 26 December: a day-plan title could say "Bread, peanut butter and eggs" for a client with a nut allergy, on a meal with no peanut butter in it. It now says "Bread and eggs".
- Under heavy load the first unit test (`tests/syntax.test.mjs`) took over fifteen minutes. It passed.

## Overlap with Brief 01

- `js/foodplus.js`: only the shopping-list functions changed (`groceryList` now ends in a shared `groceryFromGrams`; `groceryText` takes an optional title). `recipeProduct` and photo refinement were not touched.
- `js/food.js`: small hooks only (which plan a date uses, swap, shopping button, three chat helpers, the new card).
- `js/dietplan.js`: `retotal` and `sanitizePlan` let a checked recipe item through. New exports beside them.
- Expect merge conflicts in `sw.js` (file list and cache name `shred-qk-v334`), `package.json` (test lists, appended at the end), `css/styles.css` (appended at the end) and `index.html` (one line).
