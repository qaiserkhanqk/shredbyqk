# Food photo calories on weighed plates: Shred v. Nutrition5k (11 December 2026)

## In plain English

**How far off is Shred?** On 60 weighed cafeteria plates, Shred's photo estimate was off by **133 kcal per plate on average,
which is 60% of the average plate (220 kcal)**. The typical (median) miss was 104 kcal. Only 13 of 60 plates (22%) came
within 20% of the true calories. It overestimated 39 plates and underestimated 21; on average it read 21 kcal high, but
that hides two opposite errors: small plates were read far too high, and the biggest plates far too low.

That 60% is about the same as the paper's "always guess the average plate" baseline (60.2%). On this food, Shred's photo
estimate does no better than a fixed guess.

**Why so poor here?** Nutrition5k is a US office cafeteria: bacon, egg whites, melon, rocket, roast vegetables, almonds.
Shred's 732-dish catalogue is mostly Pakistani, Indian and Gulf food. Only 6 of 60 plates could be described entirely with
close catalogue matches, and 12 of 60 had something the app could not name at all ("other"), which it does not count.
So this test mostly measures the catalogue's fit, not Shred's design. It does not tell you how Shred does on a plate of
biryani. Still, it shows four real problems (below).

**Is any published model better?** Yes, much better on this dataset. Google's own model was off by 26% from one RGB
photo, and the best published models are off by about 15% (one RGB photo with depth estimated from it, or a depth
camera). Those models are trained on this same cafeteria's food. Shred never saw it.

**Could Shred use one?** No. None of the published models has released weights (checked: the Nutrition5k repository has
data and an evaluation script, no model; the 2023 DPF-Nutrition paper releases neither code nor weights). They are trained
only on US cafeteria food, so they would not know nihari from haleem. DPF-Nutrition also starts from Food2K weights,
whose licence would need checking before any commercial use. Food-101-trained models are off-limits for licence reasons.
What Shred *could* use is the Nutrition5k data itself (CC BY 4.0, commercial use allowed) to check and tune its portion
reading, provided it is credited.

## Four problems this test exposed (no app code was changed)

1. **Unnamed food counts as zero.** Bacon, sausage, almonds, tuna mayo, tofu, olives and chia pudding fell to "other".
   The app logs nothing for them and asks the person to search. Plates with an "other" item were read 219 kcal low on
   average. The worst: bacon and sausage (689 kcal true) logged as 0; almonds, apple and salad (605 kcal) logged as 102.
2. **Half a serving is the smallest amount.** `consensus()` rounds every portion up to at least 0.5 servings. Four
   strawberries (12 kcal) became half a plate of fruit chaat (67 kcal); a handful of spinach (2 kcal) became half a plate of
   kachumber (12 kcal). Every one of the 12 smallest plates except one was read high (mean true 22 kcal, mean read 88 kcal).
3. **Recipe dishes add what isn't there.** The closest catalogue match often brings oil, sugar or chicken that the plate
   didn't have: plain cauliflower read as mix sabzi (cooked in oil), dressed lettuce read as chicken Caesar salad
   (38 kcal true, 246 read), plain melon read as fruit chaat.
4. **Dense food is under-read.** Nuts, bacon, cream cheese and mayo-based salads carry many calories in little space. The
   five biggest-calorie plates were read 148 kcal low on average.

## Results

60 plates, one overhead photo each. Calorie error is the paper's metric: mean absolute error (MAE) and MAE as a percentage of
the mean true value.

| | Plates | Mean true kcal | Calorie MAE | MAE % of mean | Median miss | Within ±20% | Mean bias | Read high / low |
|---|---|---|---|---|---|---|---|---|
| All | 60 | 220 | 133 kcal | **60.5%** (95% bootstrap range 48–75%) | 104 kcal | 22% | +21 kcal | 39 / 21 |
| Catalogue covers the whole plate | 6 | 143 | 91 kcal | 63.5% | 60 kcal | 33% | +51 kcal | 4 / 2 |
| Catalogue does not | 54 | 229 | 138 kcal | 60.3% | 109 kcal | 20% | +18 kcal | 35 / 19 |
| Plates with an "other" item | 12 | | | 68.5% | | | −219 kcal | |
| Plates with 150 kcal or more | 32 | | | 49.1% | | 34% | | |

Mass (Shred reports grams for each dish it names): MAE 74 g, **39.9%** of the mean plate (186 g), 95% range 32–49%.

By calorie size (12 plates in each fifth of the test set):

| Fifth | Mean true kcal | Calorie MAE | MAE % | Mean bias |
|---|---|---|---|---|
| 1 (smallest) | 22 | 73 | 331% | +66 |
| 2 | 75 | 92 | 123% | +34 |
| 3 | 184 | 133 | 72% | +83 |
| 4 | 296 | 105 | 35% | +70 |
| 5 (largest) | 526 | 265 | 50% | −148 |

Catalogue fit: 126 food items named across 60 plates; 14 items (on 12 plates, 20%) fell to "other". The most-used fallbacks
were generic: "salad (kachumber)" for every leafy salad, "mix sabzi" for every cooked vegetable, "fruit chaat" for any fruit.
Only 6 plates (rice, apple, scrambled eggs, a bowl of carrot-onion-tomato salad, pizza with a cookie) had close matches for
everything, too few to say whether a close match helps.

## Compared with published results on Nutrition5k

| Method | What it sees at test time | Calorie MAE | MAE % | Mass MAE % | Weights released? |
|---|---|---|---|---|---|
| Always predict the mean (paper's baseline) | nothing | 150.8 kcal | 60.2% | 58.5% | n/a |
| **Shred (this test)** | one overhead RGB photo; never trained on this food | **133 kcal** | **60.5%** | **39.9%** | n/a |
| Thames et al. 2021, 2D direct prediction | one RGB frame from the side-angle videos (not the overhead camera); trained on Nutrition5k | 70.6 kcal | 26.1% | 18.8% | No |
| Thames et al. 2021, depth as 4th channel | overhead RGB + depth camera | 47.6 kcal | 18.8% | 18.9% | No |
| Thames et al. 2021, volume scalar | overhead RGB + volume from the depth camera | 41.3 kcal | 16.5% | 13.7% | No |
| Thames et al. 2021, portion independent | RGB **plus the true plate weight** (predicts kcal per gram only) | 24.1 kcal | 9.5% | n/a | No |
| Shao et al. 2023, RGB-D Nutrition | overhead RGB + depth camera | 38.5 kcal | 15.0% | 10.8% | Not found |
| Shao et al. 2022, Swin-Nutrition (as re-run by Han et al.) | one RGB photo | 41.5 kcal | 16.2% | 13.7% | Not found |
| Han et al. 2023, DPF-Nutrition | one overhead RGB photo; depth is estimated from it | 37.9 kcal | **14.7%** | 10.6% | No (none mentioned) |

Human estimates (Thames et al., 10 simple plates, mass only): non-nutritionists 53% off, nutritionists 41%. Shred's
40% mass error is in the same range, on harder plates.

**Read the comparison with care.** The published models were trained on about 4,000 plates from the same two cafeterias,
with the same plates, lights and camera; they learn this cafeteria's portions. Shred was tested on food it was not built
for, and on a sample of 60 (the range on its 60.5% is 48–75%), not the full test set. Thames et al.'s RGB result uses video
frames from the side, not the overhead photo used here. The portion-independent 9.5% is not a like-for-like number: it
is given the true weight. Han et al. used the dataset's own split without cleaning; other papers clean out bad records,
so their figures differ slightly.

## Method

- **Data.** Nutrition5k metadata (`dish_metadata_cafe1.csv`, `dish_metadata_cafe2.csv`) and the official test list
  `dish_ids/splits/rgb_test_ids.txt` (708 dishes with calories above zero), read from the public bucket
  `storage.googleapis.com/nutrition5k_dataset`. The full dataset was not downloaded.
- **Sample.** Seed 20261211. The test dishes were sorted by true calories and cut into five equal fifths; 12 were drawn at
  random from each, skipping any without an overhead photo. Only the 60 overhead RGB photos
  (`realsense_overhead/<dish>/rgb.png`, 640×480) were fetched, to a scratch folder outside the repo, with 0.5 s between
  requests; they were deleted afterwards. The photos were renumbered in random order.
- **Recognition step.** No API key is on this machine, so, as in `docs/PHOTO-TEST.md`, Claude (in the development
  session) played the recognition step. It used the server's prompt rules, the full 732-dish catalogue and the server's
  JSON answer (dish, alternative, servings, meat share, oil, confidence, setting, scene). Each photo was looked at and
  answered before any true value was opened; every answer was written to a file first. One answer per photo was given.
  (The live app asks once and, when unsure, twice more, keeping the majority.) Every plate was answered "setting:
  unsure", "scene: plate", since a plain plate on a scale shows no restaurant or home cues; the app then uses home-style oil.
  This is not the exact model the server calls (Claude Sonnet by default), so treat the numbers as indicative.
- **Calories.** The answers went through the app's real code: `consensus()` (js/foodphoto.js), the options `js/food.js`
  uses when it logs a photo for a new user (style from setting, else home; medium size; no learned portion factor), and
  `estimate()` (js/nutrition.js). "Other" items add nothing, as in the app.
- **Coverage.** When answering, each item was marked "close" if the catalogue dish really is that food, else "loose".
  "Covered" plates have every item close and no "other".

Reproduce: `tools/eval-food-n5k.mjs` (the header gives the commands). Answers and per-plate results stayed in the scratch
folder; only these totals are kept here.

## Limits

- 60 plates, one tester, one answer per plate; the 95% range on the headline is wide (48–75%).
- The recognition step was Claude in a development session, not the production server call.
- Stratifying by calorie size gives each fifth equal weight; the mean plate here (220 kcal) is a little below the paper's
  test set.
- Nutrition5k's own values come from USDA figures for each weighed ingredient, so they have their own small errors.
  A few look odd (one plate of egg whites weighs 472 g), and were kept as published.
- US cafeteria food only. Nothing here says how Shred does on desi or Gulf plates; that needs a weighed set of those dishes
  (the app's own weigh-and-photo study, `studyCSV()` in js/calibrate.js, is built for this).

## Licence and credit

Nutrition5k is released by Google under Creative Commons Attribution 4.0 (CC BY 4.0), which allows commercial use with
credit. Cite: Thames, Q., Karpur, A., Norris, W., Xia, F., Panait, L., Weyand, T. and Sim, J. *Nutrition5k: Towards
Automatic Nutritional Understanding of Generic Food.* CVPR 2021. arXiv:2103.03375.
Data: github.com/google-research-datasets/Nutrition5k. No images or per-dish data from it are stored in this repository.

Other sources: Han, Y. et al. *DPF-Nutrition: Food Nutrition Estimation via Depth Prediction and Fusion.* Foods 12(23):4293,
2023 (arXiv:2310.11702), which also tabulates Shao et al.'s RGB-D Nutrition (2023) and Swin-Nutrition (2022).
