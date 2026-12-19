# Food depth scan: what has to pass before it is switched on

QK, 18 Dec 2026: "when they take the picture, the camera scans the food and tells the calories, the depth of the bowl or
food. This way, it will increase its accuracy."

**State:** built and switched **off** (`DEPTH_FLAGS.depthScan` in `js/fooddepth.js`, which also needs
`BOWL_FLAGS.myBowl` in `js/bowl.js`). The photo guess (`js/foodphoto.js`) is unchanged and remains what people use.
The maths passes synthetic tests (`tests/fooddepth.test.mjs`). The phone part (`native/ios/FoodDepthPlugin.swift`)
compiles but has **not been run on a phone** yet.

Why off: the brief's rule is no switching on unchecked measurements. A depth number looks exact. If it is wrong, it
misleads more than the photo guess, which people already treat as a rough guide.

## How it works

1. **Phones:** only iPhones with LiDAR (12 Pro and Pro Max and later Pro models) and recent iPad Pros. Other phones
   keep the photo path. QK's iPhone 12 Pro Max has LiDAR.
2. The person points the phone at the meal from about 30 cm, taps the middle of the dish, and holds still for
   about 2 seconds while 12 depth frames are read.
3. The phone finds the table and builds a height map: how high the food stands above the table on a 4 mm grid.
4. **Plate:** volume = the space between the food's surface and the plate's surface (taken from the plate's empty rim).
   **Saved bowl or katori:** the bowl is scanned empty once; afterwards the food's surface gives the fill height and the
   person's own fill marks (or the bowl's size) give the millilitres.
5. Millilitres to grams needs a **documented density** for that dish as cooked. The app has no density table yet,
   so until one is sourced the scan abstains and asks for a household measure. Grams become calories through the
   dish the photo recognised (`js/nutrition.js`).
6. Each step can say "can't tell": too close or too far, tilted, the table not found, shiny or hidden food, readings
   that disagree, or food heaped above a bowl's rim.

## Known limits (from how depth sensors work)

- LiDAR depth on an iPhone is low resolution (256 × 192). Small, thin or flat foods (roti, a spread of chutney) do not
  stand out from the plate. Roti stays a count, not a volume.
- Shiny gravies and clear liquids reflect the laser poorly, so those cells come back low-confidence.
- The sensor only sees the top surface. Food under a heap or hidden inside a deep bowl is filled in from the bowl's
  shape, never from the camera.
- Volume is not weight: rice that is packed down weighs more for the same volume. That is why density must be
  documented per dish, and why the plan below weighs real meals.

## The check that switches it on (weighed meals)

All of the following must hold. The thresholds are **[J]** judgement and must be agreed with QK before the test starts.

| Step | What | Pass |
|---|---|---|
| 1 | 10 common dishes (rice, daal, chicken salan, sabzi, chana, biryani, dahi, oats, fruit chaat, pasta), each in 3 portion sizes, on a plate and in 2 saved bowls | 90 scans |
| 2 | Each portion weighed on a kitchen scale (to 1 g) before scanning; density per dish = weighed grams ÷ measured volume (water displacement or a measuring jug), with the method written down | a density table with sources |
| 3 | Scan each portion 3 times by 2 different people | repeatability: 3 scans within 10% of each other in 9 of 10 cases |
| 4 | Compare scanned grams to scale grams | median absolute error ≤ 15% and no dish worse than 25% |
| 5 | Compare to the photo guess on the same meals | the depth scan has a smaller median error than the photo guess, or it stays off |
| 6 | Record phone model, distance, light, plate and bowl type for every scan | failures traced to a cause, and the app refuses those cases |

Until step 5 shows that it beats the photo guess, the app does not claim this improves calorie estimates.

## To build on the phone

`native/ios/FoodDepthPlugin.swift` is in `ios/App/App/`, registered in `MainViewController.swift` and added to the
Xcode project. Build and install as usual (see the native app notes). The camera permission text already covers the
camera. Nothing is recorded, and no depth data leaves the phone.

## In the normal Snap, automatically (18 Dec 2026, replaces the owner test screen)

QK: "I don't want an additional step for my clients ... I wanted it when they turn on the camera to take a picture of
their food." So there is no setting and no separate screen.

- On an iPhone with LiDAR the Snap button opens the depth camera (`js/foodcam-ui.js`). One tap takes the photo and the
  depth together. "Normal camera" is always there; other phones open the normal camera as before.
- The photo is recognised as before (`js/foodphoto.js`). The depth gives the meal's food volume: a plate or a bowl is told
  apart from the rim's height (`shapeOf`); a bowl's inside is taken as round-bottomed (`bowlGuess`, the biggest unknown).
- `depthCapture` is ON: the volume is kept on each entry (`depthMl`, `depthShape`, `depthDishes`). No image or depth map
  is stored. `depthPortion` is OFF: the photo still sets the portion and the calories.

### The comparison test: photo against depth

It runs on the normal weighing flow, so it needs no extra screen: snap a meal with the depth camera, log it, tap it and
enter "Weighed it?" grams. `compareStudy` (`js/calibrate.js`) then compares, for every weighed single-dish depth snap:

- **photo error:** the photo's grams against the scale;
- **depth error:** volume × a density learned from the person's OTHER weighed meals of the same kind (never the meal
  being judged) against the scale.

Me › Nutrition › Your portions shows both medians. The CSV export has `depth_ml`, `depth_shape` and `dishes_in_snap`
columns at the end.

**Pass mark ([J], `DEPTH_PASS`):** 30 compared meals across 10 dishes, depth's median error 15% or less, no meal worse
than 25%, and depth's median lower than the photo's on the same meals. Only then is `depthPortion` switched on. With it
on, the photo still names the dishes and splits a mixed plate; depth sets the total (`depthPortion`).

**Needed first:** the photo path itself needs the recognition server (`PHOTO_CONFIG.endpoint`, Gemini key on the server).
Without it, Snap says photo recognition isn't switched on, on every phone.

## Learn my dishes (18 Dec 2026)

The biggest unknown in a one-snap bowl reading is the bowl's inside shape, guessed from its rim as a round-bottomed
bowl. In simulation a flat-bottomed steel katori (a common shape) was misread by 45–86% that way.

- **Learning:** snapping a katori or bowl **empty** with the depth camera records its floor height at every distance
  from its centre (5 mm rings). It is kept on the phone (`S.food.myDishes`, up to 12 [J]); no image is kept, and the
  empty photo is not sent to the photo server. "Read the photo anyway" is offered in case the scan was wrong.
- **Using it:** a later bowl whose rim matches (within 4 mm of height and 8 mm of radius [J]) is measured as the food's
  surface minus that dish's own floor, point by point (`bowlKnown`, method `depth-bowl-known`). Under 1.5 mm is taken as
  sensor noise [J]; under 15 ml is "empty" [J].
- **Off-centre dishes:** every reading is measured from the dish's own middle (the centre of everything standing 3 mm
  above the table), not the middle of the guide circle.
- **Simulated results** (`tests/fooddepth.test.mjs`, ±1.5 mm noise): learned katori within about 1–3% at 10, 25 and
  38 mm fill and when set 16 mm off-centre; the round-bowl guess on the same katori: −45% to −86%.
  **These are simulations, not real scans.** Real ones add tilt, shiny steel and steam.
- **The comparison:** each weighed meal records `depth_method` (learned dish, guessed bowl, or plate) in the study CSV,
  so the weighed check can show learned dishes separately from guessed ones. Depth still does not set portions
  (`depthPortion` stays off) until that check passes.

## 19 Dec 2026: the validation gate (QK final brief §6)

**What changed.** The v304 build had both `DEPTH_FLAGS.depthCapture` and `DEPTH_FLAGS.depthPortion` on (QK's 18 Dec
"switch on every feature"), although no weighed-meal check had run. Capture and diary influence are now separate:

| Switch | State | What it does |
|---|---|---|
| `depthCapture` | ON | The photo and the depth are taken together on a LiDAR iPhone. The review card shows what was measured (the width across the rim) and the estimated volume, labelled as such. Nothing in the diary changes. |
| `depthPortion` | **OFF** | Depth may change an amount only through `reviewedPortion` (`js/fooddepth.js`): switch on, `compareStudy` verdict `depth-better`, **one food only**, a measured volume (a plate, or a bowl with its saved empty profile), 95% of the food seen [J], a clear photo, and a density from 3 or more of the person's weighings of that kind. It stays off until the study below passes, and goes on as a code change, never a phone setting. |

**Capture contract** (`captureProblem`, `js/fooddepth.js`; native fields in `native/ios/FoodDepthPlugin.swift`). Every scan
must carry: a table plane; cell size, distance and tilt within limits; at least 6 of 12 frames [J]; a confidence map
the same size as the height map (missing = unsure, never "sure"); camera motion ≤ 25 mm and tilt spread ≤ 6° over the
frames [J] (`motionMm`, `tiltSpreadDeg`, added to the plugin on 19 Dec 2026; **not yet run on a phone**); the whole rim
seen all round (12 of 12 arcs) with some table outside it; a dish 60–360 mm across [J]; and 70% of the food area
confident. Any failure gives one short cue and two choices: **Retake**, or **Photo only**, which goes on as a photo
estimate with the reason kept and shown under "How this was worked out".

**Removed assumptions.** A plate's size was silently taken as 260 mm when unknown. Now it is the saved plate size or the
plate's edge measured in the same scan; with neither, there is no volume. One volume is never spread across several
foods: a mixed plate keeps the photo's amounts. A filled bowl's floor is never claimed as seen: its inside depth is
reported only from a saved empty profile. Calibration (saving a bowl) is offered, never required.

### Study design (what must pass before `depthPortion` is switched on)

**Question.** On meals weighed on a scale, does the production depth method give grams closer to the scale than the
photo-only estimate, on meals it has never seen?

**Same rules in the study and the app.** The study calls the same functions the app calls (`captureProblem`,
`mealVolume`, `reviewedPortion`, `densityFor`), with the same limits, on the exported scans. A scan the app would refuse
is counted as a refusal in the study, not dropped.

**Held out, no leakage.** Densities and any correction factor are learned only from a training set of meals. The test
set is fixed before the comparison runs and is never used to tune limits, densities or thresholds. Splits are by
**meal and by day** (no portion of the same cooked pot in both sets), and, for the repeatability analysis, by person.
`compareStudy` already leaves out the meal being judged when it learns a density; the held-out test goes further.

**Errors are kept unrounded.** Per meal: signed error = (method grams − scale grams) ÷ scale grams, stored to full
precision in the CSV; rounding happens only in the final table.

**Report, for photo-only and for depth on the same meals:**
- bias (mean signed error) and median absolute error;
- tail errors: 90th percentile and worst meal;
- coverage: the share of meals where each method gave an answer;
- failures: refusals and crashes, each with its cause (plane, frames, motion, tilt, distance, coverage, rim, size);
- repeatability: 3 scans of the same plate by 2 people, the spread between scans;
- every figure broken down by **vessel** (flat plate, thaal, steel katori, ceramic bowl, glass), **device** (iPhone 12
  Pro Max and any other LiDAR model used) and **dish**.

**Dishes that must be in the test set** (at least 3 portion sizes each, home and restaurant where it matters):
biryani; daal (thin and thick); roti (counted, not measured, as a control); chicken karahi; mixed plates (rice with
salan, roti with sabzi); oily gravies (the shiny-surface case); liquids (lassi, soup); and shared servings (a pan for the
table, where the share question matters more than the volume).

**Pass [J], to agree with QK before the test starts:** on the held-out set, depth's median absolute error lower than
photo-only's, its 90th-percentile error no worse, coverage at least 80%, and no dish where depth is worse than the
photo by more than 10 points. Then only the single-food path is switched on; mixed plates keep the photo amounts.

**Not run yet.** No weighed-meal study has been run and no phone has run the new motion fields. Nothing here is a result.
