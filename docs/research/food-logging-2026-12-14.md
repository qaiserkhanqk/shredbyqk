# Food logging against MyFitnessPal and Cronometer: measured, then improved (14 December 2026)

The competitor review scored Shred "behind" on food logging. This file measures the gap first, records what was
changed that day, and states what code cannot fix.

Tools: `tools/food-eval.mjs` (run `node tools/food-eval.mjs --misses`). Test: `tests/food-search-5of5.test.mjs`.
Search list: `tests/fixtures/food-queries-300.txt`.

## 1. How it was measured

- **300 searches were written before the search was measured or changed**, and the list was not edited afterwards.
  English (60), Roman Urdu desi dishes (80), Urdu script (40), UAE restaurant and chain items (40), branded staples
  (40), misspellings (40). Each has a pattern that the **name** of a result must match.
- A search **succeeds** when a matching food is in the top 5; "first" means it is the first result.
- The list is ours (written by the build assistant from how people type food names). It is not a sample of real
  users' searches. When real search logs exist the measurement should be repeated on them. **[our judgement]**

## 2. Before → after

### What the app holds

| | Before | After | Note |
|---|---|---|---|
| Foods a search can return | 2,248 | 2,258 | 732 dish models, 353 chain items (4 countries), 1,014 Indian recipes (INDB), 159 plain ingredients. MyFitnessPal lists about 14 million, mostly user-entered; Cronometer about 1 million, lab-sourced |
| With a fibre figure | 84% | 84% | Chain items have none (the chains do not publish it) |
| With vitamins and minerals | 0 | 10 (0.4%) | See section 5. Cronometer tracks about 84 nutrients for most foods. **This is the largest remaining gap** |
| With a named source per item | 0 dishes (sources are named per table in the file headers) | + 10 new items, each with its own record number | Rule from 14 Dec: every new item carries its source and "needs dietitian check" |

### Can people find the food? (300 held-out searches)

| List | Before: first | Before: top 5 | After: first | After: top 5 | Found nothing, before → after |
|---|---|---|---|---|---|
| English (60) | 90% | 90% | 97% | 98% | 3 → 0 |
| Roman Urdu desi dishes (80) | 90% | 91% | 94% | 95% | 4 → 0 |
| Urdu script (40) | 63% | 63% | 98% | 98% | 13 → 0 |
| UAE restaurants and chains (40) | 78% | 83% | 85% | 93% | 7 → 1 |
| Branded staples (40) | 15% | 15% | 70% | 73% | 32 → 4 |
| Misspellings (40) | 35% | 35% | 98% | 98% | 24 → 0 |
| **All 300** | **67%** | **68%** | **91%** | **93%** | 83 → 5 |

Of the 21 still missed: 5 are found but spelt differently from the pattern written beforehand (for example "Bun
kebab" for "bun kabab", "Americano" for "black coffee"); the list was left as written. 3 are dishes the app does not
have ("daal chawal" as one plate, arayes, pepperoni and margherita pizza by name). 11 are brands with no generic
equivalent in the app (Red Bull, Milo, Tang, Vimto, Weetabix, Kinder Bueno, laban, protein bars, digestive biscuits,
7UP as its own item, Coke Zero). 2 are loose matches that are wrong.

### Steps to log (read from the code, not timed with users)

| Way of logging | Taps | Status |
|---|---|---|
| "Your usual" chip (a meal eaten on 2+ days in the last 30) | 1 | Already there (`js/foodquick.js`) |
| Copy a meal or the whole of yesterday | 1–2 | Already there |
| A saved meal ("Ammi's daal chawal") | 1–2 | Already there |
| Favourites and recent foods | 2 | Already there |
| Search, pick, log | typing + 2 | Already there; now finds 93% instead of 68% |
| Say or type a whole meal ("do roti aur chicken karahi") | 1 + speech, then 1 | Already there (`js/foodtext.js`) |
| Quick add (calories only) | 2 + typing | Already there |
| Recipe builder ("My recipes") | several, once | Already there (`js/foodplus-ui.js`) |
| Barcode | 1 + scan + 1 | There, **needs the network**: see section 6 |
| Plain ingredient without a scale | was: type grams | **New**: tap a household measure (section 4) |

MyFitnessPal and Cronometer have the same shortcuts. Shred's gap was never the number of taps: it was finding
the food and what is known about it.

## 3. What changed in the search

File: `js/nutrition.js` (`search`, `spellFix`) and `js/foodrank.js` (`rewrites`, word tables).

The strict search is unchanged and still comes first: every typed word must be in the name. Only when it finds
fewer than 3 foods are looser readings added, in this order, **each marked "Closest match for …" on screen**:

1. Urdu script read as the Roman Urdu or English word the list uses (115 food words; a native speaker should check them).
2. Known other spellings and brand words that have a generic food ("kadhai" → karahi, "coca cola" → cola, "lays" → crisps).
3. A spelling fix: the nearest word in the food list, by sound first and then by letters, never changing more than a
   third of the word ("biryanni" → biryani; "milo" is not turned into "malida").
4. Fewer words: small words ("ki", "with") and words nothing matches (a brand or place name) are dropped.

Two guards keep "unknown stays unknown":

- A word that changes the food is never dropped: "zero", "diet", "light", "skimmed", "decaf", "free". "Coke zero"
  finds nothing, not the sugary cola.
- A looser result is always labelled, so a wrong guess is visible as a guess.

These rules are **our judgement**, tuned on nothing but the before-run misses; the after-numbers above are on the
same held-out list, so they are a fair first measure but a fresh list (or real searches) is the real test.

## 4. Household measures

Dishes already used the units people use (roti, katori, plate, glass, piece) with grams shown. Plain ingredients
could only be logged in grams. Now (`ingUnits` in `js/nutrition.js`, chips in the food sheet):

| Food | Measures | Basis |
|---|---|---|
| Oil, ghee, butter, olive oil | teaspoon 4.5 g, chammach (tablespoon) 13.5 g | **Convention**: 5 ml and 15 ml spoons at about 0.9 g per ml; the same figures the meal reader already used |
| Milk, dahi, cream, coconut milk, cane juice | chammach 15 g, katori 150 g, cup 240 g, glass 250 g | **Convention**: about 1 g per ml |
| Nuts, dates, dried apricot, cereal, crisps | mutthi (handful) 30 g | **Convention** already used by the meal reader; hands differ |
| Everything else (rice, flour, meat, vegetables) | grams only | A spoon or katori of these varies too much to state without a measured source |

A dietitian should check these. A measured local source for household measures would be better than convention.

## 5. Vitamins and minerals: "not known" is never 0

- 10 foods now carry calcium, potassium, magnesium, sodium, zinc, iron, vitamins A, C, D, B12 and folate, from the
  table they came from. Where that table has no figure the value is stored as **not known** and shown as
  "Not known: vitamin C, vitamin D, folate". A real zero in the table is shown as 0.
- Every other food says: "Vitamins and minerals: not known for this food yet. They are left out of your totals, not
  counted as zero."
- Iron is stored but not shown, because the product rule is that the app never advises on iron.
- **Not done:** vitamins and minerals for the other 2,248 foods. The plain ingredients and the dish models are built
  from USDA FoodData Central figures, so the fix is to import the full SR Legacy table (public domain) and work each
  dish's figures out from its ingredients, then show daily totals with a "known for X% of what you logged" line.
  That needs a bulk download, which was not done without the owner's go-ahead.

## 6. Barcode: honest status

- The code path exists (`js/barcode.js`): scan with the phone camera where the browser supports it (Chrome on
  Android; the iOS app uses the native scanner), or type the number.
- Product data comes from **Open Food Facts**, licence **ODbL**: the data may be stored and reused, with credit
  ("© Open Food Facts contributors") and with any improved copy of the database shared under the same licence.
- **It needs the network.** A product is looked up online the first time and then kept on the phone, so a
  product scanned before works offline; a new one does not.
- What the server needs for a dependable service: (1) a nightly or weekly copy of the Open Food Facts export for the
  UAE, Pakistan, the UK and the US, served from our own domain, so scanning does not depend on their public server
  and its rate limits; (2) the ODbL credit on the product screen and in the app's notices; (3) a way for users to
  report a wrong label, since entries are crowd-typed (this is the same weakness MyFitnessPal has); (4) fields for
  vitamins and minerals kept as "not known" when the label has none.
- Coverage of Gulf and Pakistani products in Open Food Facts has not been measured here.

## 7. Foods added, with their sources

All from USDA FoodData Central, SR Legacy (public domain), fetched from the FoodData Central service on 14 December
2026. Each record number is stored with the item (`ING_META` in `js/nutrition.js`). **Every item is marked "needs
dietitian check".**

| Item in the app | USDA record | FDC ID | kcal / protein / carbs / fat / fibre per 100 g |
|---|---|---|---|
| Watermelon (tarbooz) | Watermelon, raw | 167765 | 30 / 0.6 / 7.6 / 0.2 / 0.4 |
| Dark chocolate (70–85% cocoa) | Chocolate, dark, 70-85% cacao solids | 170273 | 598 / 7.8 / 45.9 / 42.6 / 10.9 |
| Olive oil | Oil, olive, salad or cooking | 171413 | 884 / 0 / 0 / 100 / 0 |
| Chocolate wafer bar (KitKat) | Candies, KIT KAT Wafer Bar | 167992 | 518 / 6.5 / 64.6 / 26 / 1 |
| Chocolate peanut caramel bar (Snickers) | Candies, MARS SNACKFOOD US, SNICKERS Bar | 169589 | 491 / 7.5 / 61.5 / 23.8 / 2.3 |
| Caramel biscuit bar (Twix) | Candies, MARS SNACKFOOD US, TWIX Caramel Cookie Bars | 168768 | 502 / 4.9 / 64.8 / 24.8 / 1.1 |
| Chocolate nougat caramel bar (Mars / Milky Way) | Candies, MARS SNACKFOOD US, MILKY WAY Bar | 168756 | 456 / 4 / 71.2 / 17.2 / 1 |
| Milk chocolate (Dairy Milk, Galaxy type) | Candies, milk chocolate | 167587 | 535 / 7.7 / 59.4 / 29.7 / 3.4 |
| Coconut chocolate bar (Bounty type) | Candies, MOUNDS Candy Bar | 168759 | 493 / 4.6 / 58.9 / 26.6 / 3.7 |
| Chocolate sandwich biscuit (Oreo type) | Cookies, chocolate sandwich, with creme filling, regular | 172718 | 464 / 5.2 / 71 / 19.1 / 2.9 |

Limits to state plainly:

- The branded bars are **US products**. The bar sold in the UAE or Pakistan can differ; the app says "check the label".
  The Mars-type bar uses the US Milky Way record and the Bounty-type bar uses Mounds (dark chocolate), as the nearest
  records in that table. A dietitian may prefer to remove these two.
- These packaged items carry **no allergen tags** (milk, peanuts, gluten), like the chocolate and hazelnut-spread
  entries that were already there. The diet-plan exclusion logic was not touched. See the report for the change needed.
- **No desi or halal dish was added.** The rule is a cited composition source per item (Pakistan Food Composition
  Table 2019, IFCT 2017, USDA). Those tables could not be opened and checked item by item in this session, and
  figures were not written from memory. Fourteen more staples (energy drink, diet cola, milk powder, laban,
  Weetabix, instant noodles, broccoli, and others) were queued and not added because the USDA service stopped
  answering (its hourly limit for unregistered use); they need a free key from the owner or a later run.

## 8. Items for review

- **Dietitian:** the 10 new foods; the household measures; whether "Closest match" results are acceptable for
  packaged foods; whether the Mars-type and Bounty-type entries should stay.
- **Native Urdu speaker:** the 115 Urdu food words in `js/foodrank.js`.
- **Owner:** go-ahead for the USDA bulk import (vitamins and minerals) and for a server copy of Open Food Facts.
