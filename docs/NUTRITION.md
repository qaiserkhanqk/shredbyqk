# Food tracking for desi food: which database, and why a database alone isn't enough

## The short answer

No free database gets Pakistani and Indian home and restaurant food right on its own. The data exists for **ingredients**, and partly for **standard Indian recipes**. What's missing is the thing that matters most: **how much oil or ghee went in, and how much of the katori was meat**.

So Shred uses three free sources, plus its own dish models on top:

| Source | What it gives | Licence | Used for |
|---|---|---|---|
| **Desi dish models** (`js/nutrition.js`, written for this app) | 113 Pakistani, Indian, fast-food, café and street-food dishes as recipes: meat, masala, and fat by who cooked it | Ours | Everything people eat most: karahi, qorma, nihari, haleem, biryani, pulao, daal, cholay, roti, paratha, naan, kebabs, samosa, pakoray, chai, lassi, sweets |
| **Indian Nutrient Databank (INDB)**, 2024 | 1,014 standard Indian recipes, per 100 g and per serving, built on ICMR-NIN IFCT 2017 | Open access paper and data on GitHub; **no licence file** (see below) | Search for anything the dish models don't cover (dhokla, upma, idli, regional sabzis…) |
| **USDA FoodData Central** (SR Legacy) | Raw ingredients: meat, flours, lentils, oils, dairy, vegetables | Public domain (CC0) | The ingredient values inside every dish model; searchable ingredients |

### What we looked at and didn't pick

- **USDA FoodData Central alone.** Excellent, free and CC0, but its desi dishes are few and American-style ("chicken curry, NFS").
- **Open Food Facts.** Good for **packaged** food with barcodes (Shan masala, Nestlé, biscuits). Licence ODbL, which requires sharing changes to the database. It's worth adding later as a barcode scanner. It has no home or restaurant cooking.
- **ICMR-NIN Indian Food Composition Tables 2017 (IFCT).** The best lab data for South Asian raw foods. The book and data have to be requested from NIN and aren't openly licensed for redistribution. INDB is built from it, so we get its values that way.
- **Food Composition Table for Pakistan (2001, University of Agriculture Peshawar / UNICEF).** Pakistan's only national table. It's old, covers raw foods rather than dishes, and isn't available as a clean download. A revision was planned around 2015, but we found no sign it was published.
- **MyFitnessPal / Nutritionix / FatSecret.** Mostly user-entered for desi food: ten versions of "chicken karahi" from 180 to 700 kcal. They're paid APIs with terms that don't allow copying the data.

## Why INDB can't be used blindly

1. **It has no Pakistani staples.** There's no nihari, haleem, karahi, chapli kebab or cholay, and only two biryanis.
2. **Its recipes are textbook home cooking** from Indian cookery manuals: modest oil, no restaurant or wedding versions.
3. **For deep-fried foods it counts all the frying oil as eaten.** A potato samosa comes out at **577 kcal per 100 g** (a real one is about 260–300). The import marks 71 such recipes as fried, and the app warns on them and points to its own fried-food model.

We use INDB as a **cross-check**. On 9 dishes the two share, our home-style models land within 25% of INDB per 100 g, and the median gap is about 10% (`tests/nutrition.test.mjs`).

**Licence:** the INDB GitHub repository has no licence file. The paper is open access. Before a commercial launch, email the authors (Jaacks lab, University of Edinburgh / Anuvaad Solutions) for written permission, or replace INDB with your own recipes. The dish models and USDA data don't depend on it.

**INDB approval:** none recorded yet

To record one, replace that line with: `approved by <who gave permission> on <YYYY-MM-DD>, kept at <where the written permission is>`. Until then, or until `tools/indb.json` says `"include": false`, `node tools/indb-launch-check.cjs` fails. With `include` false, every build (`tools/build-web.mjs`, `tools/build-native-web.mjs`, `tools/build-site.cjs`) publishes an empty recipe list: search shows the app's own dishes and plain ingredients, and a meal logged earlier keeps its saved figures.

## How a desi estimate is computed

Each dish is a recipe for one standard serving:

```
chicken karahi, 1 katori (≈200 g cooked)
  meat:   110 g raw chicken (edible part, bone not counted)
  base:   80 g tomato, 8 g ginger, garlic, chilli and masala
  fat:    oil — home 14 g · restaurant 28 g · shaadi/dhaba 36 g
```

The user (or the photo step) answers only what a person can tell:

| Question | Effect |
|---|---|
| **How much?** In rotis, katori, plate or pieces, with grams shown | Scales everything |
| **Who cooked it?** Home, restaurant, or shaadi/dhaba/street | Picks the fat grams: the biggest single source of error |
| **Meat or gravy?** Mostly gravy, even, or mostly meat | More meat means more protein and less gravy, so less oil |
| **Oil you can see?** Less, normal, or oil on top (tarri) | ×0.7 / ×1 / ×1.4 on the fat |
| **Size** (roti, paratha), **ghee or butter on top** | Breads |

The result always shows:
- calories with a **likely range** (about ±1 SD, from portion, fat and meat-share uncertainty)
- protein, carbs, fat and fibre
- **where the calories come from**, e.g. "Oil: 42 g, 61% of the calories"

Telling people the oil is most of the calories is often the most useful thing the app can say.

The app remembers each person's answers per dish. If your karahi is always from a restaurant, it starts there next time.

## Photo recognition that gives the same answer twice

The old ChatGPT feature asked the model for calories. A language model **samples** its answer, so the same plate gave different numbers. The new design:

1. The model only **identifies and measures**. It picks dish ids from our catalogue (a strict JSON schema with an enum), counts portions in our units, and reports visible cues (meat share, oil on top, restaurant or home setting). It is told not to give calories.
2. The server asks it **3 times in parallel**, and the app keeps the **consensus**: a dish must appear in at least half the answers, portion is the median, and cues are the majority.
3. **Calories come from the dish models**, so the same dish and portion always give the same number.
4. Results are **cached by a SHA-256 hash of the image**, so the same photo always gives the same answer, on the phone and on the server.
5. If the answers disagree, the app says **"Please check"**, and every dish can be changed in two taps. The cooking style it can't see is marked "probably restaurant" until you confirm it.

Run the server (`tools/food-vision-server.mjs`) with any one of these keys; it has no dependencies. **Gemini has a free tier**, good for testing. On the free tier Google may use what you send to improve its products, so switch to a paid key (Gemini, Claude or OpenAI) before real clients upload meal photos:

```bash
GEMINI_API_KEY=... node tools/food-vision-server.mjs
```


```bash
ANTHROPIC_API_KEY=... node tools/food-vision-server.mjs
```

```bash
OPENAI_API_KEY=... OPENAI_MODEL=gpt-4o node tools/food-vision-server.mjs
```

Then set `PHOTO_CONFIG.endpoint` in `js/foodphoto.js`. Keep the key on the server, never in the app.

## FatSecret and MyFitnessPal

- **FatSecret's** API is free, including for commercial use, but its terms allow keeping its data for at most 24 hours (except fields marked storable, like the food ID). Copying it into our own database isn't allowed. It *can* be used as a live fallback search through the same server, with only the food ID saved in the log.
- **MyFitnessPal** has no public API: access is partner-only and its licence is personal use. Its data can't be extracted.
- Their desi entries are mostly typed in by users anyway, which is the problem this app solves.

## No weighing: one-tap photos and the weekly report

Clients don't weigh anything. A photo is logged in one tap, and each dish can be fixed with a tap. One photo is roughly ±25–30% for curries and much better for counted items (rotis, kebabs, pieces). Across a week the errors partly cancel. The weigh-ins then show whether the logs run high or low: the report works out real maintenance calories from the logs and the scale (`js/weekly.js`).

The weekly report:
- opens with what went well
- gives at most two things to add next week (protein, veg and fruit, water, dairy, iron for women, fibre, fish, or one easy swap when cutting), with the nutrients each brings and a desi way to do it
- adds gentle notes about vitamin D and B12 tests

During rehab it never pushes a calorie cut.

## Places: chains, restaurants and carts

No public database lists Pakistani restaurant and cart menus with nutrition. `js/menus.js` seeds:
- the big chains
- well-known desi restaurants
- the street-food formats every cart sells

Every item points at a dish model with that place's portion and oil level. When a chain publishes official values, add them as `official` on the item and they replace the estimate. Clients add their own places with **Add a place**: they pick the closest dish, so the numbers stay realistic. Places are stored on the phone for now. With a backend, places added by one client could be shared with all (after QK reviews them).

## Calories that keep up with the body

**Starting target** (`maintenance()` and `targets()` in `js/nutrition.js`):
- **Resting burn:** Mifflin-St Jeor, from weight, height, age and sex.
- **Daily movement, by job:** desk or student ×1.2, on their feet ×1.35, physical work ×1.5.
- **Training:** each session adds about 4 kcal per kg, spread over the week. Training days default to the client's training plan.
- **Goal:** −20% to lose, +10% to gain. Protein is 2.0 g/kg when losing and 1.8 g/kg otherwise.
- **Floor:** never below 90% of resting burn, and never below 1,500 kcal (men) or 1,200 kcal (women).

**Weekly check-ins** (`js/adapt.js`; every two weeks until December 2026). Bodies adapt: a lighter body burns less, so a target that worked stops working. Every 7 days the app asks for a morning weigh-in and reads the trend from the last 2–3 weeks of weigh-ins, ignoring day-to-day water swings. Then it offers a small next step, and the client chooses:

| Last two weeks | What QK offers |
|---|---|
| Cutting, weight held steady | First, kindly: walk 2,000 more steps a day (food stays the same). Or eat 150 kcal less, or give it two more weeks |
| Cutting, losing 0.15–1% of body weight a week | Keep going as is, or one small step: 1,500 more steps or 100 kcal less |
| Cutting, losing over 1% a week | Eat 150 kcal more to protect muscle |
| Bulking, not gaining / gaining over 0.6% a week | 150 kcal more / 100 kcal less |
| Maintaining, drifting more than 0.3% a week | ±100 kcal (or more steps if drifting up) |

Guardrails:
- Changes are capped at ±600 kcal in total.
- "Eat less" is never offered below the floor or during rehab.
- Messages are worded to motivate, never to blame.

Reminders reach the phone even when the app is closed. Web Push (`js/push.js`, `tools/webpush.mjs`, `tools/push-checkins.mjs`) runs from a daily GitHub Actions job, with no server to keep running; setup is in supabase/README.md, step 6. There's also an in-app notice and an optional weekly calendar reminder. QK sees each client's last check-in choice on the dashboard.

**Weight graph:** every weigh-in is kept, with ranges of 1 month, 3 months, 1 year and all time, a 7-day smoothed trend line, and the change over the range and since the client started.

## Diet plans

The questionnaire QK used to send by form is now in the app (Food → Your diet plan). It asks:
- what the client eats (everything, no beef, chicken and fish only, vegetarian with or without eggs)
- meals a day (3, 4 or 5)
- the breakfasts, lunches, dinners and snacks they like
- anything they can't eat (dairy, gluten, nuts, eggs)

Plans start from what Pakistanis actually eat. Research on everyday eating (Gallup Pakistan, dietitian and coach pages) shaped the meals:
- **Breakfast:** paratha and anda, anda and roti, bread with peanut butter and eggs, chana chaat, lassi. Oats, cereal and dahi bowls are there for those who like them.
- **Lunch and dinner:** roti or chapati with chicken tikka, boti, seekh, karahi, salan, qeema, daal or sabzi. There's also a biryani day, plus salad and raita.
- **Snacks:** chai with nuts, fruit, boiled eggs, chana chaat.
- **Choosing foods:** the client picks from chips like "BBQ (tikka, boti, seekh)" or "Karahi", and each chip covers the matching foods.

`js/dietplan.js` then builds the plan:
- **Each meal gets a share of the day's targets** (calories, protein, carbs, fat from Mifflin-St Jeor).
- **Each meal offers up to 3 options of the same size**, built from foods the client likes.
- **Every food gets an exact amount on real portion steps**: 25 g of chicken, whole eggs, whole rotis, half katoris. A small search finds the amounts closest to the calories and protein first, then carbs and fat.
- **Meat is given raw**, with the cooked weight beside it, plus the oil to cook it in.
- **Values come from the same USDA ingredients and home-cooked dish models as the rest of the app.** "I ate this" therefore logs exactly what was planned.
- **Tests check the results** for five client types (`tests/dietplan.test.mjs`): calories within 8% of target, diet and allergies respected, and logged numbers equal to planned numbers.

QK sees each client's plan (calories, protein, meals) on the coach dashboard. QK editing a client's plan from the dashboard is the next step. It needs a coach-writable table, because today the database only lets coaches send messages.

## Say where you ate it

Clients can say or type where the food came from, and every dish in the sentence takes that place's portion, oil level and official numbers (`js/foodtext.js`, tested in `tests/placemeal.test.mjs`):

| Said | Logged as |
|---|---|
| "Nagina se anda shami burger khaya" | Nagina Burger Point's anda shami burger |
| "Ravi restaurant se chicken karahi aur 2 naan" | Ravi's karahi and 2 of Ravi's naans |
| "big mac from mcdonalds" | McDonald's Big Mac, official values |
| "zinger burger from Burger Hub" (not on their menu) | A zinger cooked restaurant-style, labelled Burger Hub |
| "beef burger at Johnny Rockets" (not in the database) | Restaurant-style, with the place's name kept |
| "ghar ka daal chawal" / "karahi from a dhaba" | Home cooking / dhaba oil levels |

## Scores (Today, and per client on the dashboard)

`js/scores.js` works out each score over the last 7 days, so one bad meal or night doesn't swing it.

| Score | From | Unlocks after |
|---|---|---|
| Nutrition | calories near target (35%), protein (30%), veg and fruit (20%), logging (15%) | 3 logged days |
| Recovery | full morning check-ins only (all four: sleep, tiredness, stress, soreness), same rule as Longevity's Recovery Health; "compared with your usual week" and sleep on separate lines, nothing subtracted (QK decision 22 Dec 2026) | 3 full check-ins in 7 days |
| Activity | steps against the step goal (8,000 a day until a check-in sets one) | 3 days of steps |
| Workout | training days vs plan (50%), clean reps (25%), strength trend (25%) | the first workout |
| Health | the others, weighted: nutrition 30%, workout 25%, recovery 25%, activity 20% | 2 of the above |
| Fitness age | an estimate from age, sex, waist, resting heart rate and training (HUNT Fitness Study, Nes et al. 2011) | waist + resting HR measured |

**Colours:**
- **75+ green, "Strong".**
- **50–74 amber, "Building".**
- **Under 50 red, "Needs attention".** It always comes with the one fix that would raise it most ("Fix first: aim for 7–8 hours…").

Why this differs slightly from a plain "red = danger":
- **The word.** Red says "Needs attention", not "danger". It motivates without frightening anyone off the app.
- **Missing data is grey.** A new client sees "not enough data yet", never red for something they haven't logged.
- **A score turns red only on a pattern**, over 7 days, never from one day.
- **One fix, the most useful one.** Not a list of everything wrong.

Fitness age is labelled as an estimate everywhere and is not a medical test. QK sees each client's score chips, and a health chip in the client list.

## Signals, not paperwork

The app reads the small signals a coach watches, from what clients already do (`js/signals.js`). Nothing extra to type:

| Signal | Comes from | What changes |
|---|---|---|
| Logging | food logs, weigh-ins, sessions, morning cards | A warm "no catching up needed" line after 3 quiet days. A check-in with few logs says it's reading the scale, not the meals |
| Sleep and stress | the one-tap morning "How do you feel?" card | A stall during a rough week: no cut; keep the plan and protect sleep |
| Strength | the best lift of each exercise, last 2 weeks vs the 4 before | Losing weight while lifts drop 5%+: a little more food is offered first |
| Cycle (women, opt-in, one tap a month, stays on the phone) | "Period started today" | A stall in the week before or the first days of a period: nothing changes ("water weight, not fat") |

QK sees logging, sleep, rough mornings and strength on the dashboard. The cycle is never synced.

**Notifications stay few.** Clients choose under Your targets → Reminders from QK:
- **Just the essentials** (the default): the weekly check-in, and QK's plan updates.
- **A gentle nudge too:** adds at most one reminder a week, only after 3 days without logging food, never on a check-in day. The wording never blames.
- **Off.**

Whatever they choose, they never get more than one notification a day; QK's plan update beats a check-in, which beats a nudge.

## QK edits plans on the dashboard

Each client's plan shows on the coach dashboard. QK can do all of this, and every total updates as he types:
- change any amount
- remove a food
- add a food from the plan list
- write a note

When QK saves, the client's app shows "Edited by QK" with the note, and they get a notification. The app never overwrites QK's version with its own: not when the client's targets change, and not when they ask for other options.

## The UAE

For clients in Dubai, Abu Dhabi and Sharjah:
- **36 Gulf, Levantine, Iranian and cafeteria dishes** are modelled from their ingredients, the same way as the desi ones. They include mandi, machboos, kabsa, harees, hummus, mutabbal, falafel, manakish, shish tawook, mixed grill, koobideh, karak chai, luqaimat and Kerala parotta. The UAE build-ups were checked against published values where they exist (Saudi MOH, FatSecret, USDA hummus and tabbouleh).
- **15 café and chain foods** were added too, including lattes, Spanish latte, Iced Capp, croissant and toum.
- **89 places with 358 items are in `js/places-uae.js`.** Of these:
  - **30 are chains.** Dubai requires calories on chain menus, but most chains don't publish them online. Only 18 items have official values so far (Papa John's UAE, Calo, Kcal, Five Guys, two McDonald's UAE items via a third-party calculator, one Zaatar w Zeit item). The rest are marked `check`, to fill in from the menus or the delivery apps.
  - **59 are local places:** Ravi, Karachi Darbar, Al Ustad, Bait Al Mandi, Al Fanar, Logma, Al Mallah and more.
- **When the client's city is in the UAE, UAE branches and places come first**, and Pakistani ones come first in Pakistan.
- **Menu calories from clients.** UAE menus must show calories, so when an item has no official number, clients can type in the one on the menu. That number is used for the item from then on, and it syncs to QK for review, so the chain list fills in as clients eat. The one official number is split into protein, carbs and fat the way the dish model splits them.

## Portion standards (QK's calibration, November 2026)

Every common dish was re-checked against published recipes and measured portions. The standards the app uses:

| Food | One serving | kcal |
|---|---|---|
| Roti / chapati | 80 g | ~200 |
| Naan | 140 g | ~411 |
| Puri | 65 g | ~241 |
| Halwa puri plate (2 puri, halwa, cholay) | 400 g | ~1,145 |
| Chicken tikka, leg piece (quarter) | 160 g | ~349 |
| Chicken tikka, chest piece (quarter, bigger) | 190 g | ~406 |
| Seekh kebab | 70 g | ~214 |
| Shami kebab | 75 g | ~221 |
| Samosa | 100 g | ~288 |
| Biryani / pulao plate | 350 g | by recipe |
| Meat curry katori | 240 g | by recipe |
| Daal katori | 200 g | by recipe |
| Gulab jamun (one) | | ~121 |

Typed and spoken units follow the same numbers: "ek katori" is 240 g of curry, "ek plate" is 300 g, and a "mutthi"
(handful) is 30 g. Protein targets for clients with a BMI over 30 use a reference weight (the weight at BMI 25 plus
40% of the rest), and protein never goes over 35% of the day's calories.

## Fewer taps (November 2026)

Logging often matters more than logging in detail (Harvey 2019), so the same meal never has to be typed twice:

- **One tap** on Food: your usual meals for this time of day (eaten on 2+ days in the last 30, with your own portions),
  "Same as yesterday", your saved meals, and in Ramadan iftar staples.
- **Saved meals**: "Save meal" on any meal ("Ammi's daal chawal"); search finds it by name or by any dish in it.
- **Earlier days**: ‹ › on Today's food goes back up to 6 days. Log there, copy a meal or a whole day to today, or tick
  "I didn't log everything" so that day doesn't drag your weekly averages down.
- **Which meal?** on every food sheet: lunch logged at 7 pm stays lunch. Gallery photos are logged when they were taken.
- **Shared plates**: "hum 4 the, karahi aur 2 roti" divides the pot dishes (karahi, biryani, daal, salan) by 4 and keeps the
  rotis you counted. Every meal with a pot dish has a "Shared?" picker too.
- **Anything else?** after a meal: one tap for chai, a cold drink, raita, an extra roti, mithai, fries or salad (the
  things photos and memory miss most; AI photo apps under-read meals by about 250–345 kcal).
- **Protein left** from 2 pm, with 2–3 desi ways to close it; a **fibre** bar (14 g per 1,000 kcal).
- **Weekend line** in the weekly report when Fri–Sun runs 300+ kcal above weekdays.
- **Ramadan**: meals become Sehri, Iftar and Late; the check-in never cuts calories during Ramadan and doesn't read the
  usual 1–1.5 kg dip (which mostly returns after Eid) as progress.
- **Snap the menu**: on a place's item, 📷 reads the printed calories off a menu board (UAE menus must show them).
- **Share to Shred** (Android): share a meal photo from the gallery or WhatsApp; the "Log a meal" app shortcut opens Food.

## Western and café food

64 Western dishes (breakfasts, steaks, pastas, salads, sandwiches, Asian café plates, desserts and coffee), each modelled
on a Pakistani café portion and checked against USDA FoodData Central, UK CoFID or the chain's published values (the
reference is beside each dish in js/nutrition.js). 167 more cafés and restaurants in Islamabad, Lahore and Karachi
(js/places-isb.js, places-lhe.js, places-khi.js), 879 menu items, each with its source link. Places marked `check` were
weakly sourced or may have closed.

December 2026: 73 more dish models for items menus had been mapping to the nearest thing — café drinks (cortado,
pour-over, iced matcha, matcha frappé, large bubble tea), bakery and desserts (Danish, pastel de nata, éclair, baklava,
Umm Ali, tres leches, gelato, frozen yogurt), Japanese, Chinese and Thai plates (sashimi, nigiri, sushi platter, udon,
Peking duck, khao suey, tom kha, hotpot), tapas and grills (burrata, arancini, patatas bravas, Adana, plov, lobster),
and desi specials (mutton nihari, Hyderabadi / Sindhi / Bombay biryani, Memon akhni, Bohri kari chawal and khichda,
magaz, gurda kapura, takatak, namkeen gosht, whole lamb sajji per kg, masala dosa, medu vada). New raw ingredients
(brain, kidney/kapura, roast duck, lobster, tuna, halloumi, burrata, couscous, phyllo, açaí, frozen yogurt, bone marrow)
are USDA SR Legacy / FoodData Central or label values. Each restaurant-style serving is range-checked in
tests/nutrition.test.mjs.

## Diet breaks (December 2026)

A diet break is 1–2 weeks eating at **maintenance** with the same protein and training, then back to the cut.

**The evidence.** MATADOR (Byrne 2018, men with obesity): alternating 2 weeks cutting with 2 weeks at maintenance lost
more fat than cutting straight through, and kept more off six months later (small trial). ICECAP (Peos 2021,
resistance-trained): 1-week breaks every 3 weeks gave the same fat loss and muscle as a continuous cut, with less hunger
and irritability after the breaks. Dr Layne Norton's position: breaks aren't a metabolic trick; their value is
psychological and for adherence, they aren't needed while someone loses steadily and feels fine, leaner dieters need them
sooner, and a break means maintenance calories, "no more, no less". The scale usually rises 0.5–1.5 kg during a break:
water and glycogen, not fat.

**How the app does it (js/phase.js).**
- It knows the phase (cutting, diet break, maintaining, building) and how many weeks the current cut has run.
- The interval starts at 6 weeks for lean clients (BMI under 22, 21 for women), 8 for most, 12 for BMI 27+.
- "QK suggests" (default): from 2 weeks before the interval, when the client's own signals slide (short sleep or rough
  mornings, lifts down 5%+, weight stalled while logging well, logging dropping off): two signals before the interval,
  one at it, or none after interval + 4 weeks of cutting. Never in the first 4 weeks, when gaining (logging comes first),
  in Ramadan, in rehab, or without targets. "Planned" gives one at each interval; "Off" never.
- Length: 1 week, or 2 after 12+ weeks of cutting or for BMI 27+ (MATADOR).
- **Only real cut weeks count.** A logged week (4+ days with 600+ kcal, at least one Fri–Sun) counts as cutting
  only if it averages 10% or more under maintenance. Weeks with too little logging get the benefit of the doubt.
- **Weekends that undo the week.** When, over 2+ well-logged weeks, weekdays are in a deficit but Fri–Sun runs 400+
  kcal higher and pulls the week back over the line, no break is offered: the client isn't really dieting, so a break
  fixes nothing. The client sees "Your weekends" with three choices: give Sat + Sun more with the same weekly total
  (+300, or +500 when the gap is 800+; the existing bigger-meal days), plan one meal out ahead, or accept slower progress.
  Each snoozes the card (3, 2 or 4 weeks). The coach sees "Weekends cancel the deficit" in the client's Phase row.
- Calories: the real maintenance from the client's logs and scale when known, else the formula's maintenance with the
  same check-in adjustment the cut had; protein stays at the cut level. It's offered as the first check-in choice and on
  the Food screen; "Not now" waits two weeks.
- During the break the check-in changes nothing, and weigh-ins from the break and the week after are left out of trends.
- **Learning:** three weeks after each break QK compares weight trend, logging and lifts with before the break. If it
  helped, the next one comes a week sooner; if it made no difference, two weeks later (6–16 weeks).
- The coach sees the phase on the dashboard ("Cutting, week 9 · breaks every ~8 weeks"), and the chat assistant knows it.

## MyFitnessPal's ease, MacroFactor's method (December 2026)

From the comparison in `docs/research/nutrition-compare-2026-12-05.md`. QK's rule: don't crowd the Food tab, and put choices that need the client's answer in sign-up. Logic is in `js/foodplus.js` (tested by `tests/foodplus.test.mjs`); the sheets are in `js/foodplus-ui.js`.

**On the Food tab, nothing new until it's used**
- **Four fixed meals.** Breakfast, Lunch, Snack and Dinner (Sehri, Iftar and Late in Ramadan) are always shown with their kcal and **+ Add**. "+ Add" sends what's added next to that meal. An empty meal shows the plan's meal under it.
- **The add panel** appears only when search is tapped or "+ Add" is used: Quick add, My recipes, Scan a label, ★ Favourites and Recent (tap to open, + to log in one tap). Star any food in its sheet.
- **A thin "left" bar** (kcal, protein, carbs, fat left) appears at the top once the numbers scroll out of view.
- **No guilt.** "Over" in a warning style is gone: it says "Above", and "That's fine: QK looks at your week, not one day."
- **Logging streak** by the "Today's food" title: days in a row with anything logged, never "days on target".
- **Plate check** (QK, 5 Dec 2026: replaces "photos log straight away"). After a photo, a typed or a spoken meal, one card lists each dish with its amount and kcal, − and +, tap to fix and ✕ to take it off. Nothing is saved until **Log it**; Cancel saves nothing. Photo dishes wait in `staged` (js/food.js), not in the log, so the diary, totals and calibration never see an unchecked plate. Barcode, Quick add, recents and plan meals still log in one tap.
- **Foods high in a nutrient** (iron, calcium, fibre, vitamin D, B12): chips inside "Carbs, fat, fibre". Per-portion values from USDA FoodData Central, daily amounts from NIH ODS. Vegetarian plans hide meat.
- **Shopping list** on the diet plan card: 3 or 7 days of the plan's first options, home dishes broken into raw ingredients, by aisle, with share or copy.

**Your own foods.** Quick adds, label foods and recipes are stored as products in `S.food.custom` (synced) and registered on start, so the log, edits and the weekly report treat them like barcode foods. One serving is stored as `per100` with `servingG` 100 (quick adds and recipes). Label scan uses the photo server's `/food-label` route (`readLabel` in `tools/food-vision-server.mjs`): it reads the printed numbers only, never guesses, and the client checks them before saving. Labels whose calories and macros don't add up (more than 25% off) get a warning; over 950 kcal per 100 g is refused.

**The method**
- **Weekly check-ins** on a weekday the client picks (Your targets, or "pick a day" in the weight card; at least 4 days after the last one), or 7 days after the last. After a calorie or step change, the next week only lets it settle ("Letting last week's change settle"): a change needs about two weeks to show on the scale.
- **Burn.** Average daily burn = average intake on fully logged days (last 21 days, at least 7, days marked incomplete left out) − the weight trend × 7,700 kcal/kg ÷ 7. Shown in the check-in and the weight card, with the change since the last check-in (stored in `adapt.history[].burn`). Wording: "The app works it out from what you logged and your weight trend" (not "QK": automatic changes must not read as a coach's). Never "accurate".
- **Trend weight** next to the scale weight: the 7-day average, also listed for recent weigh-ins.
- **Diet style** (sign-up, and Your targets): balanced (default, the old 27% fat), more protein (×1.15, up to 40% of kcal), lower carb (40% fat), lower fat (20% fat). Calories never change; protein never drops; kidney flag gets no protein boost. The diet plan is rebuilt when it changes.
- **Training-day calories** (sign-up, and Your targets): about 10% more on training days, rest days give the same total back; neither day moves more than 10%, rest days never go under the floor.
- **Shaadi or dawat** (in "Weight, weekly report and targets"): up to +1,000 kcal on the day; up to 5 days before give at most 12% each, starting the day after it's planned. Protein stays the same. Held targets (under 18, pregnancy, rehab holds) and diet breaks are never reshaped.

## Pace, bigger-meal days, patterns, step-up, period days (December 2026)

QK approved these on 5 Dec 2026 ("all 5", plus "build both" from `docs/research/nutrition-personalisation-2026-12-05.md`). Logic in `js/foodweek.js`, `js/foodplus.js` (`bigDayKcal`), `js/nutrition.js` (`PACES`, `paceDeficit`) and `js/adapt.js`; tested by `tests/foodweek.test.mjs`.

- **Pace of loss** (Your targets, and the sign-up food step when the goal is losing): relaxed 0.25%, steady 0.5%, faster 0.75% of body weight a week, at 7,700 kcal per kg, never more than 30% under the burn. No pace = the usual 20%. The safety floor, under-18 / underweight / pregnancy holds, rehab, Ramadan and the ±600 check-in cap still apply. A dated goal weight (`goalPlan`) wins over the pace.
- **Bigger-meal days** (Your targets, or one tap from "Your patterns"): up to 2 weekdays get +200, +300 or +500 kcal; the other days each give the same total back, at most 12% each and never under the floor. Applied after training-day calories and before shaadi/dawat budgets. Protein stays the same. Today's line says why the number moved.
- **Your patterns**: a weekday logged at least twice in the last 4 weeks, over the day's target by 150+ each time and 250+ on average, with the meal behind it. Offers the bigger-meal day as the fix.
- **What your week was made of**: top 3 calorie and protein sources of the last 7 days (3+ logged days), as % of the week; at most one like-for-like desi swap (`SWAPS`: bread for bread, drink for drink), only between two dish models, with the saving worked out from those models at the logged portions. Shown in the check-in card and folded into the weekly report. Worded as a number ("would be about 180 kcal less a day"), never a rule.
- **After the goal: a gradual step up.** When the 7-day average weight reaches `goalPlan.targetKg`, the check-in offers +150 kcal a day (less if the burn is closer), then another each week while the trend holds (no settle week for these steps). It stops when the trend climbs more than 0.15% a week, when it reaches the estimated burn, or at the ±600 cap. "Stay at these calories" switches the goal to maintain and keeps the number exactly. Never in rehab.
- **Days before a period** (women only, off by default, on the phone only): the client marks the day, or a logged period start within 7 days after a weigh-in, or the cycle so far, tags it (`cycleTag` in js/signals.js, computed each time, never stored on the weigh-in). The trend skips tagged weigh-ins when the others still cover 10+ days, and a rise on them never lowers targets. Wording: "the scale can read higher on these days", with no claims about water or hormones.

## Making it more accurate over time

- **Weigh real plates.** Order or cook each top dish a few times, weigh the katori, and skim and weigh the oil. Then adjust the fat grams in `DISHES`. This is the single biggest accuracy gain, and the tests show how far each change moves away from INDB.
- **QK's own recipes.** Add your meal plans as dish models (exact grams), so clients following them log with zero error.
- **Barcode scanning** with Open Food Facts for packaged food.
- **Let users save their own recipes** from ingredients (the engine already supports it: a recipe is just ingredients and fat).

## How Shred compares (November 2026)

Facts about other apps come from their store listings and press coverage (see the sources in the chat history), not from testing them side by side. "Not mentioned" means their listing doesn't describe it, not that it's missing.

| | **Shred** | **Calorify** (PK) | **Kalorist** (PK) | **MyFitnessPal** | **HealthifyMe** | **MacroFactor** |
|---|---|---|---|---|---|---|
| Desi dishes | 113 recipe models + 1,014 INDB recipes | 750+ home and street dishes | Desi foods | User-entered | Large Indian database | Generic |
| Oil, who cooked it, meat vs gravy | **Yes, with a range** | Not mentioned | Not mentioned | No | Not mentioned | No |
| Restaurants and carts | 45 chains (170 items, 20 with official values) + 259 local places in 11 cities (646 items); clients add their own | **223 chains / 12,500+ items** | Local cafés | Large, mostly Western | Indian chains | Few |
| Photo logging | One tap, same answer every time, learns your portions | Not mentioned | Not mentioned | Meal Scan + Cal AI | Snap | Yes |
| Say it / type the meal (Urdu, Roman Urdu) | **Yes** | Not mentioned | Not mentioned | English voice | Ria AI chat | Text describe |
| Barcode | Yes (Open Food Facts) | Not mentioned | Not mentioned | Yes | Yes | Yes |
| Calories needed, from weight trend | Yes | Not mentioned | Not mentioned | No | No | **Yes** |
| Weekly coaching report | **Wins first, two additions, nutrients, rehab-aware** | Not mentioned | KalCoach AI | Basic reports | Coach (paid) | Weekly check-in |
| Coach sees clients' food | **Yes (QK's dashboard)** | No | No | Friends only | Paid coaches | No |
| Training, form camera, rehab | **Yes** | No | No | Basic | Workouts | No |
| Urdu interface | Food screen | Not mentioned | Not mentioned | No | Hindi | No |
| Published accuracy check | Recipe models vs 20 published values: 10% median | Labels each value official / derived / estimated | Not mentioned | Third-party tests | 60–70% recognition at launch | Third-party tests |

### Where Shred is ahead
- It estimates the oil, the main source of error in desi food, and says so ("Oil: 42 g, 61% of the calories").
- Photos give the same answer every time and learn each person's portions from weighings.
- You can log a whole meal by saying or typing it in Roman Urdu or Urdu.
- Food, training, rehab and coaching are in one app. QK sees each client's food week next to their training, and the weekly report is written to motivate, not to judge.

### Where it is still behind
- **Restaurant coverage.** Calorify has about 70 times more menu items. Closing the gap is data work: collect chain menus (foodpanda pages, menus) and map each item to a dish model, as `js/menus.js` does. Client-added places, reviewed by QK, help grow it.
- **Proof of accuracy on desi plates.** The tooling exists (weigh-to-calibrate and the CSV export). The 50–100 plate study itself still has to be done with a scale and real food.
- **Packaged food breadth.** Open Food Facts covers fewer Pakistani products than MyFitnessPal's 20 million entries. FatSecret's live fallback helps.
- **Untested pieces.** The native steps plugins are uncompiled. Photo recognition and FatSecret haven't run against the live services yet.

## Shared menus (December 2026)

**Menu from photos, approved by QK.** In Food → "+ Add a place or menu item", a client can take a **Photo of the whole menu** (a printed menu, a board, or a delivery-app screenshot).

- The photo server reads each item's name, its price, and calories only where they're printed. Nothing is estimated at this step.
- The app ties each line to the closest dish model, using the same reader as typed meals: "Chicken Karahi (half)" is a chicken karahi, and "Seekh Kabab (4 pcs)" is 4 kebabs.
- On a menu, "half" or "full" next to a karahi or handi means half a kilo or a kilo (2.8 or 5.6 servings, as the built-in menus count them).
- A line the reader can't place gets a sound-alike guess at most. It's left unticked and marked "check".
- The client can add more pages, untick wrong lines or change a dish, then send it. They can log from it straight away; it shows "Waiting for QK".

On the dashboard, **Menus to approve** lists what's waiting. QK can change a dish, type printed calories, remove an item, then press **Approve for everyone** or **Don't share** (with an optional note to the client).

- Approved menus reach every user, signed in or not, marked "Approved by QK". Printed calories count as official for those items; the rest use the dish estimate.
- The client is told which way QK decided. If QK approved it, their own copy is removed because the shared one replaces it.

**Verified by the restaurant.** QK pastes the sheet a restaurant sends (one item a line: name, kcal, then protein, carbs and fat if given).

- The place gets a "✓ Verified by the restaurant" badge, and its numbers replace the estimates.
- When protein, carbs or fat weren't given, the calories are split the way the dish usually splits them.
- A shared place with the same name and city as one already in the app replaces it: its items come first and the rest stay.
- Verified places rank slightly higher in search. The template for restaurants is in docs/RESTAURANT-VERIFIED.md.

**Data.** `menu_submissions` and `shared_places` in supabase/schema.sql, plus `share_menu()`, which only a coach can call. Everything is cleaned before it's stored and when it's read (js/menushare.js): known dishes only, calories between 20 and 5,000, at most 150 items.

## Domain training, 10 Dec 2026

1,000 synthetic people (`makeProfiles` in `tools/sim100/personas.mjs`) went through the real nutrition logic. The checker is `tools/domaintrain/nutrition.mjs` and the test is `tests/domaintrain-nutrition.test.mjs`.

**What it checks**

- **Daily targets.**
  - Resting burn matches Mifflin-St Jeor (Frankenfield 2005).
  - The deficit is no more than 30% of maintenance and no faster than about 1% of body weight a week (ACSM 2009). A gain is 0–15% over maintenance.
  - The floors hold: 1,200 kcal (women) / 1,500 kcal (men), and 90% of resting burn.
  - Protein is 1.2–2.4 g per kg, using the reference weight above BMI 30 (Morton 2018; ISSN 2017).
  - Energy availability stays at or above 30 kcal per kg of fat-free mass on a cut (IOC REDs 2023).
  - There is no cut for under-18s (Lloyd 2014), in pregnancy, while breastfeeding, or at BMI under 18.5.
  - Macros add up, and none of the numbers is NaN.
- **Ramadan.**
  - No meal reminders while fasting.
  - A back-logged Sehri or Iftar is not stamped inside the fast. This is checked against `js/prayer.js` for 11 Pakistani and Gulf cities, Ramadan 2026–2030.
- **Meal plans.**
  - Foods come from the dish database, within ±10% of calories.
  - Diet and allergies are checked against each dish's own ingredients, not its hand-written tags.
  - Everything is halal.
  - Lunch and dinner don't lead with the same food, and no food leads more than half of a week of plans.
- **Food log.** 136 new phrases (`tools/domaintrain/foodlog-cases.json`): fractions, grams and ml, multi-item meals, Urdu script and Gulf dishes.

**Changes**

- [J] **Breastfeeding.** Breastfeeding now holds the calorie cut, as pregnancy does. The no-cut text already said so, but the code only checked pregnancy.
- [J] **Allergy tags.** Diet-plan foods now also carry the allergy tags of their ingredients. Before this:
  - Dahi in the tikka, boti and biryani marinades wasn't caught by "dairy".
  - Egg and cream in reshmi kebab weren't caught, nor the egg in shami kebab.
  - Soya and tofu had no soy tag.

  Fish and Soy were added to "Anything you can't eat?".
- [J] **Default Iftar and Sehri log times.** The default Iftar log time is now 19:00 (was 18:00, which is before Maghrib for much of Ramadan in Karachi, Quetta and the Gulf). The default Sehri time is now 03:30. `timeFor` also takes the day's fasting times when they are known.
- [J] **Meal-plan variety.**
  - Lunch and dinner look at up to six candidates and keep three that lead with different foods.
  - Day to day, the lead rotates among options within 10% of the meal's calories.
- [J] **Protein vs calories.** A protein-boosted plan is not used if it is more than 10% over the calories and the first plan wasn't. The plan then says plainly that protein is short.
- [J] **The "can't reach the target" note.** It is worked out again after the options are reordered.
- [J] **Vegetarian leads.** Options within 3 g of the meal's protein count as level, and the one with fewer calories leads (paneer or tofu, not a larger bowl of daal at the same protein).
- [J] **Food-log reading.**
  - "quarter" and "chauthai" mean ¼, and glued units ("200g", "500ml") are read.
  - Two amounts with their own foods ("1 samosa 2 pakoray") are split.
  - "pita" is Arabic bread, and laban is salted lassi.
  - Flavoured shakes are milkshakes.
  - "kele" and "date" are read.
  - A bare ingredient with no dish of its own ("10 badam", "2 tbsp honey") is asked about rather than guessed as badam doodh or a honey paratha.

**Known and left:**

- Days of 1,400 kcal or less split into five meals can come out more than 10% over, because one roti, egg and chai already fill a small meal.
- On narrow diets with a high protein target, chicken breast still leads lunch and dinner on some days.
- Under 14, there are no adult targets, by design.

There is no whey or plain-nuts dish yet, so "ek scoop whey" isn't caught.

**Not verified:**

- The app's cycle setting "breastfeeding" isn't yet copied into the profile's `healthFlags`.
- `food.js` doesn't yet pass the day's fasting times to `timeFor`.

## Vitamins and minerals, plain-food search, diary export (22 Dec 2026)

Five-star roadmap, batch 1. The full audit, the comparison with MyFitnessPal and Cronometer, the test results and the
"Needs QK" list are in `docs/roadmap/nutrition.md`. In short:

- **Vitamins and minerals** (`js/micros.js`, `js/microdata.js`, `js/micros-ui.js`). A dish's amounts are added up
  from its recipe's raw ingredients, using USDA FoodData Central rows named by FDC ID. 19 nutrients against the
  Dietary Reference Intakes for the person's age and sex. A food that can't be read this way (Indian recipe list,
  packaged food, a restaurant's own numbers) adds nothing and is named; a nutrient shows a number only when at least
  60% of the logged energy has a figure for it `[J]`. Sodium is never added up, because the recipes hold no salt.
  The card is the fold "Vitamins and minerals" on Food; the portion sheet carries one line.
- **Search** (`js/foodrank.js` `PLAIN_AS`, `js/nutrition.js` `search`). "anda", "doodh", "pyaz", "curd", "nimbu pani"
  and the like open with the plain food. "Paneer shaslik/tikka" is read as paneer shaslik or paneer tikka.
- **Diary export** (`js/foodexport.js`). A CSV made on the phone; empty cell = not in our data.

To add an ingredient's vitamins and minerals: add `id: [FDC ID, note]` to `tools/microdata-pick.json`, fetch the USDA
row, and run `node tools/build-microdata.mjs <responses…>`. The build stops if the USDA food's energy, protein and fat
do not agree with the app's ingredient row.
