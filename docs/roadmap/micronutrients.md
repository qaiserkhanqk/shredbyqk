# Micronutrients (five-star roadmap, batch 4)

25 December 2026. Branch `claude/5s-micronutrients`, from `bcd79a8c`. Benchmark: Cronometer, from its public feature
list. No score is given: a department is "built out" when every gap code can close is closed and tested, and the rest
is listed under **Needs QK**.

**Status: built out (26 Dec 2026). Merged into `claude/five-star`.** Everything that code can close without an outside
account, a licensed data file or a clinician is built and tested (rounds 1 and 2, both 25 December), behind seven
switches that are off and wait for QK (section 7). The last two look-ups (cornflakes and whey powder) were done on
26 December: no USDA row agrees with the app's own figures for either, so both stay "not in our data" and a test holds
that (section 4.6). The rest of what is left needs a person or a file (sections 6 and 7).

## 1. What was already there (read from the code on 25 Dec)

| Area | What the code holds | Where |
|---|---|---|
| Nutrients | 19 vitamins and minerals, plus fibre and a sodium floor ("at least", never a total) | `js/micros.js`, `js/micros-main.js` |
| Data | 127 of 159 plain ingredients had figures, each from a named USDA FoodData Central row (133 after round 2) | `js/microdata.js` |
| Reference amounts | By sex and five age bands from 14, with pregnancy and breastfeeding tables. Dietary Reference Intakes (US National Academies; NIH Office of Dietary Supplements tables) | `js/micros.js` `referenceFor` |
| Unknown is never zero | Under 60% of the day read: "not in our data". Under 90%: "at least". The card names the foods it could not read | `js/micros.js` `dayMicros`, `shareLine` |
| 7-day average | Needs 3 complete food days | `js/micros.js` `weekMicros` |
| Where it came from | Top three foods eaten, per nutrient (day view only, before today) | `dayMicros().top` |
| Dishes with the most of a nutrient | From the app's own recipes, with the member's diet and allergy rules; liver left out in pregnancy | `richIn`, `offerRule` |
| Upper levels | Calcium, zinc, selenium, iron, from food only | `js/micro-notes.js` |
| Supplements | Checked on their own screen ("Check what I take"), never joined to the food figures | `js/suppcheck.js` |

## 2. Against Cronometer

| Feature | Cronometer | Shred before today | Shred now |
|---|---|---|---|
| Number of nutrients | about 84 | 19 + fibre + sodium floor | the same |
| Targets by age, sex, pregnancy, breastfeeding | has | has | has |
| Custom or doctor-set targets | has | missing | **built, switched off** (4.5) |
| How complete each figure is | has, per nutrient | one figure for the whole day | **has, per nutrient** (3.3) |
| Top sources of a nutrient | has | day only | **day and 7-day average** (3.2) |
| Supplements counted with food | has | missing | **built, switched off** (3.1) |
| Upper level for food and supplements together | has | food only, 4 nutrients | **built, switched off**: 7 nutrients (3.1) |
| Foods that would close a gap | has ("Oracle") | richest dishes, not tied to the member's day | **built, switched off** (4.1) |
| Packaged-food vitamins and minerals | has | missing | sodium only: **built, switched off** (4.2). Other nutrients: no data source |
| Trends beyond 7 days | has | missing | **built, switched off**: 4 and 12 weeks (4.3) |

## 3. Built in round 1

### 3.1 Supplements beside the food figures (switch `microsSupplements`, OFF)

New file `js/micros-supp.js`. With the switch on:

- Opening a nutrient shows one extra line: "Your supplements add about 25 µg a day (Vitamin D3). This is not in the
  food figure above." The row's own number stays food only. The two are not merged, because a label amount and a
  figure added up from raw recipe ingredients are not like for like.
- One line appears when food and supplements **together** pass an upper level and neither does alone. Example: 1,500 mg
  of calcium from food and a 1,200 mg tablet. Before today neither screen could see this.
- It uses the supplement check's own reader, so IU, unclear label lines and "at least" behave the same on both screens.

Limits kept on purpose:

- Vitamin A is left out. The food figure includes carotene from vegetables; the upper level is for retinol only.
- Magnesium and folic acid get no combined line. Their upper levels are for supplements alone, which "Check what I
  take" already checks.
- No line under 18, in pregnancy or while breastfeeding.
- It never suggests or doses a supplement.

Numbers used. Nothing new was introduced; each was already in the app with its source:

| Nutrient | Upper level, food and supplements together | Source as held in the code |
|---|---|---|
| Calcium | 2,500 mg (2,000 mg from age 51) | NASEM 2011; EFSA 2012 (`js/micro-notes.js`) |
| Zinc | 25 mg | EFSA; the US level is 40 mg (`js/micro-notes.js`) |
| Selenium | 255 µg | EFSA 2023 (`js/micro-notes.js`) |
| Iron | 40 mg | EFSA 2024 safe level (`js/micro-notes.js`) |
| Vitamin D | 100 µg | EFSA (`js/suppcheck.js`) |
| Vitamin E | 300 mg | EFSA (`js/suppcheck.js`) |
| Vitamin B6 | 12 mg | EFSA (`js/suppcheck.js`) |

### 3.2 The 7-day view now says where each nutrient came from

`weekMicros` returns the top three foods per nutrient, per day on average. The screen already knew how to draw them.

### 3.3 Each nutrient says how much of the food it was read from

Opening a row now shows "Read from about 72% of what you logged, by energy." Before, only one figure for the whole day
was shown, and vitamin C, thiamin and folate (marked "before cooking") never told the member a part was unread.

### 3.4 Upper levels are adult levels

A 16-year-old with a high-zinc day was shown the adult upper level. The published levels for 14 to 18 are lower and
the app holds no table for them, so under 18 there is now no upper-level line at all.

### 3.5 Labels on three numbers that had none

- "At least" under 90% read: now one named rule, `PARTIAL_UNDER`, marked [J].
- The 3% cut for naming an unread ingredient on the portion sheet: marked [J].
- The fall-back figures used only to order vegetarian plan options (iron 18 mg, B12 2.4 µg): marked with their source.

## 4. Built in round 2 (the "still missing" list of round 1)

Each item below is behind its own switch, **off** as shipped, so nothing a member sees has changed. The one exception
is 4.6 (six more ingredients have figures), which is data and cannot be switched.

### 4.1 Foods for the nutrients her own week runs under (switch `microsGapFoods`, OFF)

New file `js/micros-gap.js`. Under the rows, on the day view and the 7-day view:

- "Under the reference amount this week", then up to three of the eight main nutrients, furthest under first, each
  with her 7-day average and the reference amount: "Calcium: about 310 mg a day on average, of 1000 mg."
- Under each, up to three everyday foods with the most of it in one usual portion, with "Find it". They come from the
  app's own plan food list (`js/dietplan.js` `FOODS`: eggs, dahi, daal, roti, fruit, the home dishes), each at the
  portion the plan itself starts from. Plain foods are included, not only dishes. Every figure is the card's own
  arithmetic on the USDA rows already in the app. No value was added for this.
- Food only. It never names a supplement, a dose or a product. No line says the member is low in anything: it compares
  her food log with a general amount, and says that only a blood test and a doctor can show what the body holds.

Rules that only ever remove a food:

- Her diet, allergies, halal setting and condition food rules, through the same check every other suggestion uses.
- Kidney disease: no foods at all, one line pointing to the kidney doctor or dietitian.
- A blood-pressure medicine that can raise potassium: no potassium foods. Warfarin: no vitamin K foods.
- Foods the condition rules already hold back (salty dishes for blood pressure, red meat for gout).
- Pregnancy: no liver dish. Whey powder and cooking oil are never listed.
- A food is never listed if one portion alone would pass the adult upper level for that nutrient.

Numbers used:

| Number | Value | Label |
|---|---|---|
| "Under" means below this share of the reference amount | 80% | [J]. Reasoning: most US reference amounts are set at about 1.2 times the average requirement, so 80% is roughly that requirement. The app holds no table of average requirements, so this is judgement, not a published cut-off |
| The figure must be read from this much of the logged food | 90% | [J], the card's existing "at least" line (`PARTIAL_UNDER`). A figure that is only a floor is never called under |
| Complete food days needed | 3 of the last 7 | [J], the card's existing rule (`WEEK_MIN_DAYS`) |
| Nutrients shown at once; foods per nutrient | 3; 3 | [J] |
| A food needs figures for this much of its own calories | 80% | [J], the card's existing rule for ranking a dish (`RICH_MIN_SHARE`) |
| Vitamin D line: "few foods hold much vitamin D, and the skin makes it in sunlight" | | NIH Office of Dietary Supplements, vitamin D fact sheet. Written from memory of that sheet, not re-opened today: the dietitian should confirm it |
| Kidney, potassium, warfarin rules | | The app's existing condition rules (`js/nutrition-conditions.js`: KDIGO 2024, PMID 38490803; ESC 2024, PMID 39210715; Violi 2016, PMID 26962786). "No foods at all with kidney disease" is [J], the cautious reading of the first |

### 4.2 Salt from packaged food in the sodium line (switch `microsPackagedSodium`, OFF)

- A scanned product's label gives salt per 100 g. From today the log entry keeps that figure as sodium (`sodiumMg`),
  whether the switch is on or off, so the history is there on the day it is switched on. An older entry is worked out
  again from the saved product.
- With the switch on, the sodium line counts it and says how much came from labels: "at least 1,240 mg (about 3.1 g of
  salt): 180 mg from the labels of packaged food you logged, the rest from the foods themselves." Cooking and table
  salt are still not counted, so the line still says "at least".
- A label with no salt figure adds nothing and is never counted as zero.

| Number | Value | Source |
|---|---|---|
| Salt on a label to sodium | divide by 2.5 | Regulation (EU) No 1169/2011, Annex I ("salt" means sodium × 2.5). Open Food Facts, where the labels come from, follows it |

### 4.3 Week by week: 4 and 12 weeks (switch `microsTrend`, OFF)

New file `js/micros-trend.js`. A third view on the card, "Weeks", for the eight main nutrients: one bar a week against
the reference amount, with the figures written out underneath (4 weeks) or a short summary (12 weeks).

- Every week is the 7-day average's own arithmetic, so the coverage rules are the same: complete food days only, 3 a
  week, 60% of the food read for a figure, "at least" under 90%.
- A week with fewer than 3 complete days has **no** bar and reads "too few days". It is never drawn as a small number.
- It says how many of the weeks have a figure. It draws no trend line and gives no verdict (no "better" or "worse").

| Number | Value | Label |
|---|---|---|
| Spans | 4 and 12 weeks | [J], a month and a quarter |

### 4.4 Urdu for the card (switch `microsUrdu`, OFF)

New file `js/micros-ur.js`: 157 entries of Urdu covering every line the card can show, including the new blocks above.

**This Urdu has not been read by a native reader.** It was written with the app on 25 December 2026. It is marked so
in the code (`MICROS_UR_REVIEWED = false`), in the switch list, and on the card itself, which says in Urdu under
"Why?" that the translation has not been checked. It must not be described as reviewed until QK's Urdu reader has
read it.

- Address is "aap" throughout. Sentences were worded so the verb does not depend on whether the reader is a man or a
  woman, where that was possible.
- Figures and units (mg, µg, g), food and dish names, product names and the names of sources stay as they are.
- It is kept out of the app-wide Urdu dictionary on purpose, so that nothing changes while the switch is off.

### 4.5 A target from her own doctor or dietitian (switch `microsDoctorTargets`, OFF)

New file `js/micros-target.js`. This was in the comparison table of round 1 but not in its list. Opening a nutrient
offers one field: "Has your doctor or dietitian given you a different daily target?" The row, and the foods block, are
then measured against her figure, the row is marked "your own target", and a line names both figures.

- The app never suggests, changes or approves the figure.
- It refuses a figure more than ten times the general amount or under a tenth of it ([J]: far more likely a typing slip
  or the wrong unit), and a figure above an adult upper level the app already holds (calcium, zinc, selenium, iron:
  sources in section 3.1). Each refusal gives the reason and asks her to check with her doctor.
- "Use the general amount" removes it. With the switch off a saved target is ignored.
- The target is kept in the phone's saved state (`S.food.microTargets`). Whether it follows a member to a new phone
  was not checked.

### 4.6 Six more ingredients have figures (no switch: data)

133 of 159 plain ingredients now have figures (127 before). Each new row was fetched from USDA FoodData Central on
25 December 2026 and is taken only because its calories, protein and fat match the app's own ingredient row.

| Ingredient | USDA row (FDC ID) | Note shown with it |
|---|---|---|
| Evaporated milk | Milk, canned, evaporated, with added vitamin D and without added vitamin A (171276) | vitamin D left out, because the row has it added |
| Peanut butter | Peanut butter, chunk style, with salt (174265) | an unsalted jar has far less sodium |
| Tortilla chips | Tortilla chips, yellow, plain, salted (173143) | flavoured chips differ |
| Chocolate syrup | Beverages, chocolate syrup (174117) | |
| Frozen yoghurt | Frozen yogurts, vanilla, soft-serve (168815) | |
| Bone marrow | Caribou, bone marrow, raw (169800) | the only bone marrow row USDA holds; it lists iron and little else, so most rows stay "not in our data" |

Round 1 guessed "about 15" could be added. Six could be matched to one USDA row. The rest cannot be, for these reasons:

- **Blends in the app, so no single row:** liver (the mean of chicken and lamb liver), kidney, cheese slice, berries,
  sausage, fish (rohu or sole), mixed vegetables, masala. Adding one would mean averaging or picking for the member,
  which the build rule forbids. A dietitian can choose one row for each.
- **Granola:** the only USDA row with matching figures is a granola bar, not loose granola. Left out.
- **Cornflakes and whey powder:** looked up on 26 Dec 2026 (USDA FoodData Central search, SR Legacy only). No row
  passes the build rule (energy within 6%, protein and fat within 1.5 g of the app's own row), so neither has a row:
  - Cornflakes (app: 357 kcal, 7.5 g protein, 0.4 g fat): the only cornflakes row is "Cereals ready-to-eat, RALSTON
    Corn Flakes" (FDC 174648): 384 kcal, 5.9 g, 0.91 g. It also has iron and vitamins added (iron 19.4 mg per 100 g),
    which a box sold in Pakistan or the UAE may not match.
  - Whey powder (app: 400 kcal, 80 g, 6 g): "Beverages, Protein powder whey based" (FDC 173180): 352, 78.1, 1.56;
    "Whey protein powder isolate" (FDC 173177): 359, 58.1, 1.16; "ABBOTT, EAS whey protein powder" (FDC 173167):
    385, 66.7, 5.13. None agrees.
  Held by `tests/micros.test.mjs`. A dietitian can choose a row, or the member's own tub or box label can be the source.
- **From Indian or label sources, no USDA row:** paneer, khoya, bajra, tinda, gur, chana dal, soya chunks, qurut, date
  syrup, cane juice, halloumi, burrata, mascarpone, açaí, vermicelli. These need the Pakistan or Indian table as a file.

### 4.7 The supplement check and the full food figures (switch `suppCheckFullFood`, OFF, **clinician first**)

"Check what I take" still reads "You likely get enough from food" from 10 plain foods. The wiring to read it from
every recipe ingredient with a figure is now in place (`js/suppcheck.js` `foodIntake`), behind a switch that is off.
It would say "enough from food" more often for vitamin B12, magnesium and zinc, which changes supplement verdicts.
**It must stay off until a clinician has agreed it.** Nothing about the check changes while it is off (tested).

## 5. Tested

All runs were on 25 December 2026, on a machine that was busy with other sessions' tests the whole time.

**Round 2, new unit files** (all added to the unit chain in `package.json`):

| File | Checks | Pass | Fail |
|---|---|---|---|
| `tests/micros-gap.test.mjs` | 34 | 34 | 0 |
| `tests/micros-trend.test.mjs` | 19 | 19 | 0 |
| `tests/micros-sodium.test.mjs` | 20 | 20 | 0 |
| `tests/micros-ur.test.mjs` | 23 | 23 | 0 |
| `tests/micros-target.test.mjs` | 22 | 22 | 0 |

**Changed unit files:** `tests/micros.test.mjs` 88 of 88 (83 before, 5 new for the six ingredients);
`tests/suppcheck.test.mjs` 622 of 622 (6 new for the switched-off wiring). `tests/micros-supp.test.mjs` (round 1) 32 of 32.

**Screen test** `tests/micros-ui.cjs`: 88 of 88 (47 before, 41 new: every new switch off and on, the foods block for
a vegan with a nut allergy and for kidney disease, the 4 and 12 week views, the label sodium, the doctor's target
field, and the card in Urdu). The accessibility scan on the open card found nothing.

**Related unit files re-run on the final code, 51 in all: 50 pass, 1 fails on its speed check only.**

- Pass (checks): supplements 65, dept-supplements 39, tw-supplements-rx 17, nutrition 133, nutrition-build2 78,
  nutrition-conditions 45, nutrition-patterns 51, nutrition-safety 20, nutrition-targets 43, journey-nutrition 79,
  launch-flags 28, store-merge 40, store-recover 30, store-safety 32, sw 14, sw-update 33, barcode 12, dietplan 57,
  fooddays 44, foodexport 23, foodsync 19, foodweek 46, food-5of5 57, food-care 42, food-search-5of5 33,
  foodclaude 53, fooddepth 79, foodmemory 22, foodnotes 20, foodplus 54, foodquick 37, foodrank 42, foods2 37,
  foodsearch-plain 74, foodtext 75, foodvision-edge 26, foodvoice 17, ur-coverage 55, wording-sweep 7,
  no-bmi-wording 7, privacy-payloads 52, syntax (all 738 app files parse: see the note below), plus the eight files in
  the tables above.
- **Fails: `domaintrain-nutrition`, 12 pass, 1 fail.** The one failure is its own speed check, "runs in under 20 s":
  it took 126 s in the batch and 38 s run by itself, with the machine's load between 28 and 60. Its 12 content checks
  pass. The test was not edited. Round 1 saw the same.
- `syntax`: `tests/syntax.test.mjs` checks the 738 app files one at a time and, on this machine today, had not
  finished after 40 minutes. The same check (`node --check` on each of the 738 files) was run six at a time and
  finished: all 738 parse. An earlier run of the test file itself, part-way through this work, did finish and passed.
- `wording-sweep` failed once during the run and was fixed at the cause: a note I wrote said "yogurt" and the app's
  rule is British spelling. The note now says "yoghurt"; the test passes 7 of 7.

**Other screen tests:** `tests/food.e2e.cjs` 265 checks, all pass, on the second run. The first run stopped after 147
passing checks when a page reload took over 30 seconds (machine load about 60); nothing had failed.
`tests/food-urdu-rtl.cjs` 11 of 11.

**Round 1, earlier the same day, for the record:** `micros-supp` 32 of 32, `micros-ui.cjs` 47 of 47, and 25 of 26
related unit files (the one failure was the same `domaintrain-nutrition` speed check).

**Not tested:**

- Nothing was run on a phone.
- The Urdu was not read by anyone who reads Urdu. The tests check that every line has Urdu and keeps its figures,
  not that it reads well.
- The full unit suite (about 690 files) and the other 140 or so screen tests were not run: only the files above.
- Whether a doctor's target follows a member to a second phone.
- The 4 and 12 week view with a real member's months of logging: the tests use made-up logs of a few weeks.
- Open Food Facts was not called. The label sodium was tested with a made-up product in the shape that service returns.

## 6. Still missing

Nothing here can be closed by code alone. Each item needs a person or a file.

1. **Local foods with no figures** (paneer, khoya, rohu, gur, bajra and the others in 4.6): needs the Pakistan or
   Indian food composition table as a file.
2. **Blended ingredients** (liver, kidney, cheese, berries, sausage, fish): a dietitian picks the USDA row for each.
3. **Cornflakes and whey powder:** looked up on 26 Dec; no USDA row matches (4.6). A dietitian picks a row, or the label is used.
4. **Vitamins and minerals of packaged food other than salt:** labels do not carry them, so there is no source.
5. **A native reader for the Urdu** (4.4) before `microsUrdu` is switched on.
6. **A clinician** before `suppCheckFullFood` is switched on (4.7).
7. **Not checked on a phone.** Every test here ran in a desktop browser at phone size.
8. More nutrients than 19 (Cronometer shows about 84): the USDA rows hold more, but each new one needs a reference
   amount and a dietitian's view. Not started.

## 7. Needs QK

**Switches, all built, tested and off. One word each turns one on:**

| Switch | What the member would see | Before switching on |
|---|---|---|
| `microsSupplements` | her supplements beside the food figures (round 1) | your decision |
| `microsGapFoods` | everyday foods for the nutrients her week runs under | your decision; the dietitian should see the 80% line |
| `microsTrend` | the "Weeks" view, 4 and 12 weeks | your decision |
| `microsPackagedSodium` | label salt of scanned food in the sodium line | your decision |
| `microsDoctorTargets` | a field for her own doctor's target | your decision |
| `microsUrdu` | the card in Urdu | **a native Urdu reader first** |
| `suppCheckFullFood` | "enough from food" said more often in the supplement check | **a clinician first** |

**People and files only you can bring:**

- **A dietitian's signature** on the food figures and reference amounts. The card says "Not yet checked by a
  dietitian" until then. The dietitian should also look at: the 80% line in 4.1, the vitamin D sentence in 4.1, and
  which USDA row to use for each blended ingredient (4.6).
- **A native Urdu reader** for `js/micros-ur.js` (157 entries).
- **A clinician's view** before the supplement check uses the full food figures (4.7).
- **The Pakistan food composition table as a file**, for paneer, khoya, rohu, gur and other local foods with no USDA
  row.
- **Which reference amounts?** The card uses the US and Canadian ones and says so. WHO/FAO or a local table is your
  call, with the dietitian.
- **Vegetarian iron.** The US reference body says people who eat no meat need about 1.8 times as much iron. The app
  does not apply this. A dietitian should decide whether it should.
- **Fortified atta, oil and salt** in Pakistan and the UAE: the figures are not in the app.
- Two figures were written from memory by an earlier session and should be re-opened by the dietitian: the calcium
  upper level of 2,000 mg from age 51, and the fibre table by age (`docs/clinical-review/nutrition.md`).
