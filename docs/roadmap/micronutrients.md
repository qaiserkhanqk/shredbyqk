# Micronutrients (five-star roadmap, batch 4)

25 December 2026. Branch `claude/5s-micronutrients`, from `bcd79a8c`. Benchmark: Cronometer, from its public feature
list. No score is given: a department is "built out" when every gap code can close is closed and tested, and the rest
is listed under **Needs QK**.

**Status: in progress.** The first round below is built and tested. Section 5 lists what code can still close.

## 1. What was already there (read from the code on 25 Dec)

| Area | What the code holds | Where |
|---|---|---|
| Nutrients | 19 vitamins and minerals, plus fibre and a sodium floor ("at least", never a total) | `js/micros.js`, `js/micros-main.js` |
| Data | 127 of 159 plain ingredients have figures, each from a named USDA FoodData Central row | `js/microdata.js` |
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
| Custom or doctor-set targets | has | missing | missing (section 5) |
| How complete each figure is | has, per nutrient | one figure for the whole day | **has, per nutrient** (3.3) |
| Top sources of a nutrient | has | day only | **day and 7-day average** (3.2) |
| Supplements counted with food | has | missing | **built, switched off** (3.1) |
| Upper level for food and supplements together | has | food only, 4 nutrients | **built, switched off**: 7 nutrients (3.1) |
| Foods that would close a gap | has ("Oracle") | richest dishes, not tied to the member's day | the same (section 5) |
| Packaged-food vitamins and minerals | has | missing | missing: no data source |
| Trends beyond 7 days | has | missing | missing (section 5) |

## 3. Built in this round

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

## 4. Tested

- New unit file `tests/micros-supp.test.mjs`: 32 checks, all pass. Added to the unit chain.
- Screen test `tests/micros-ui.cjs`: 47 checks, all pass (40 before, 7 new: the coverage note, the 7-day sources, and
  the supplement lines with the switch off and on).
- 26 related unit files re-run after the change (nutrition, supplements, switches, offline list, wording, syntax):
  25 pass. The one failure, `domaintrain-nutrition`, is its own speed check ("runs in under 20 s") on a machine that
  was busy with other sessions' tests; its content checks pass.
- Not tested on a phone.

## 5. Still missing that code can close (next runs)

1. Foods that would close **this member's** gap today, including plain foods (milk, egg, dahi), not only dishes.
2. Salt from packaged foods in the sodium floor. The barcode reader gets salt per 100 g, but the log entry does not
   keep it.
3. A longer trend (4 and 12 weeks) for the main eight.
4. Urdu for the card.
5. About 15 of the 32 ingredients without figures probably have a USDA row (liver, kidney, cheese, peanut butter,
   bajra and others). Each needs its row opened and checked before it goes in.
6. The supplement check still reads its "enough from food" from 10 old rows. Feeding it the full food figures would
   change supplement verdicts, so it waits for a clinician (see Needs QK).

## 6. Needs QK

- **Switch on `microsSupplements`?** It is built and tested but off. One word from you turns it on.
- **A dietitian's signature** on the food figures and reference amounts. The card says "Not yet checked by a
  dietitian" until then.
- **The Pakistan food composition table as a file**, for paneer, khoya, rohu, gur and other local foods with no USDA
  row.
- **Which reference amounts?** The card uses the US and Canadian ones and says so. WHO/FAO or a local table is your
  call, with the dietitian.
- **Vegetarian iron.** The US reference body says people who eat no meat need about 1.8 times as much iron. The app
  does not apply this. A dietitian should decide whether it should.
- **Fortified atta, oil and salt** in Pakistan and the UAE: the figures are not in the app.
- **A clinician's view** before the supplement check uses the full food figures (item 6 above).
- Two figures were written from memory by an earlier session and should be re-opened by the dietitian: the calcium
  upper level of 2,000 mg from age 51, and the fibre table by age (`docs/clinical-review/nutrition.md`).
