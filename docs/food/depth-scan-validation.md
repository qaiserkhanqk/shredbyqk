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

## Owner test switch (18 Dec 2026)

For running this check on QK's phone only. Me › Settings › App health & diagnostics: tap "App version" 7 times, then tick
"Depth scan test for food portions (this phone only)" and tap "Open the depth scan test". The switch is kept on this
phone (localStorage), never synced, and does not turn the real scan on (`DEPTH_FLAGS.depthScan` stays false).

- **Plate:** one scan per reading, food on a plate of known width.
- **Before and after:** scan the empty bowl, katori or box, then the same dish with the food, without moving it. The
  food is the difference, so the dish's own depth and walls cancel out. The second scan is lined up with the first
  before subtracting.
- Each test takes three scans of the same food, then the dish name and the kitchen-scale weight. The screen shows the
  volume (ml), the highest point (mm) and how much the three scans differ; never calories.
- "Copy results" gives a CSV (date, dish, mode, scale_g, the three scans, median_ml, spread, g_per_ml). The g_per_ml
  column is the measured density that the calorie step needs.
