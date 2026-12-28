# Nutrition · Snap your meal (QK final brief §6): helper report, 19 Dec 2026

Branch `claude/fb-nutrition`, from `claude/final-brief` at `5a617201`. Not pushed or merged.

## Defects: how each was reproduced, fixed and tested

| Defect | Reproduced | Fix | Test |
|---|---|---|---|
| One serving × "A quarter" became ½ (`js/food.js` share handler: `Math.max(0.5, Math.round(sv × f × 2) / 2)`) | `tests/snap-review-1219.cjs` on the untouched tree: 2 passed, 3 failed (logged 0.5 servings, 223 kcal instead of 111.5). Output in `nutrition-quarter-repro-before.txt` | `js/portion.js` `applyShare`: each share is a fraction of the photo's amount, applied once, with no half-serving rounding; grams scale with it | `tests/portion.test.mjs`; `snap-review-1219.cjs` (quarter through draft, log, storage, diary, edit sheet) |
| Half, then A quarter, compounded | share applied to the current amount | the photo's amount is kept per dish (`snap.base`); a correction in the editor becomes the new whole amount | portion + snap-review + `food.e2e.cjs` ("A quarter after Half = 1 katori") |
| − at ¼ jumped to ½ (card stepper and portion sheet: floor of 0.5) | unit test of the old rule | `stepServings`: half steps, ¼ floor, − never increases | portion.test (8 values), snap-review (card and edit sheet) |
| Sheet step rounded typed grams to whole grams and kept a stale weighing | code review | `scaleGrams` (no rounding), weighing cleared when the amount changes | snap-review (300 g → − → 150 g) |
| Unknown-only photo showed "Added to today" with a 0 kcal card | snap-review | "No dish identified", nothing logged, Search for it (fills the search) | snap-review |
| A late answer after Cancel, a newer photo, or an account switch could still place a card | snap-review | `activeRead` token, account check, Cancel while reading; the double-check never replaces a card that was touched or partly logged | snap-review |
| Date changed while a photo was read moved the meal to the new day | snap-review | the day is fixed when the photo is taken | snap-review (Dubai and Karachi) |
| A failed save still removed the draft | snap-review (`setItem` throws) | if `persist()` fails, the meal goes back into the draft with a message | snap-review |
| Offline only offered search | snap-review | Try again keeps the photo, plus Search | snap-review |
| Calorie-free mode relied on the scrub pass for the review card | snap-review | the card is built with no kcal at all (protein shown instead), including the Log button and aria labels | snap-review |
| Depth portions on in v304 (`depthPortion: true`) | `tests/fooddepth.test.mjs` asserted on | `depthPortion: false`; capture stays on; `reviewedPortion` gate (one food only) | fooddepth.test (20 new checks) |
| Silent 260 mm plate | fooddepth.test | no default: saved size or the measured plate edge, otherwise no volume | fooddepth.test |
| One volume spread across several foods | code review | single-food only in `reviewedPortion` | fooddepth.test, snap-review (daal + 2 roti keep the photo's amounts) |
| Missing confidence map read as "sure" | code review | missing means unsure, and `captureProblem` asks for a retake | fooddepth.test |
| A capture problem dropped depth silently | code review | Retake or Photo only; the reason shows under "How this was worked out" | `tests/foodcam-ui.cjs` (new checks) |
| Remaining bar: the sheet and fields outside `#food` were ignored | code review | hidden when any text field has focus, a sheet or the camera is open, or the keyboard shrinks the viewport | snap-review (5 tab switches, sheet, focused field) at 390 and 320 |

## Not tested here (device)

iPhone 12 Pro Max depth capture, including the new Swift `motionMm`/`tiltSpreadDeg` fields (not compiled here); a phone
without depth; Android; mobile Safari or Chrome on a phone (keyboard and `visualViewport` behaviour). The logic is covered
by unit tests and Chromium.

## Changes by file

- `js/portion.js` (new): serving arithmetic: `applyShare`, `stepServings`, `scaleGrams`, `SHARES`. Added to the `sw.js` SHELL list (CACHE line unchanged).
- `js/food.js`: review-before-log rewrite of `runPhoto`/`place`/`renderSnap`/`onSnapClick`: drafts until Log meal, `activeRead` and account guards, Cancel while reading, Try again, a failed save keeps the draft, Undo toast after logging, guard against a double tap, unknown-only search, one question at a time (share, then amount, then who cooks), "How this was worked out" (measured / estimated volume / grams / energy), Estimated label or a range only when calibrated, calorie-free card built without kcal; `stepServings` in the card and the portion sheet; editor corrections reset a draft's base; depth goes only through `reviewedPortion`; Home `#snapMeal` handler and gate removed; Add by hand; remaining-bar rules; protein ideas moved from the day summary to the daily card; shorter no-server message; read-only `snapDraft()` export for tests.
- `js/fooddepth.js`: `depthPortion: false`; `captureProblem`; LIMITS for frames, motion, tilt spread, rim arcs and dish width [J]; no 260 mm default in `heapVolume`/`mealVolume`; volume is measured from the dish's own centre; only confident cells count; `widthMm`/`insideDepthMm`/`profile` reported apart; `coverage` returned; `reviewedPortion`; stricter `fromNative`, `kcalFrom` and `depthPortion`.
- `js/foodcam-ui.js`: no second camera from a double tap; shutter disabled until the camera starts; 8 s start limit [J]; Cancel during the permission prompt stops the camera; closes when the app goes to the background; focus goes back to Snap; shorter tip with rim and table guidance; Retake / Photo only with the reason kept.
- `native/ios/FoodDepthPlugin.swift`: scan also returns `motionMm` and `tiltSpreadDeg` (camera positions per frame). Not compiled or run here.
- `js/bowl-ui.js`: input clears a stale result; picking a bowl redraws it (both ported); shorter intro, validation disclosure kept.
- `index.html`: Nutrition add bar moved under the day summary; Snap first and full width; search; voice, barcode and Add by hand; Home `#snapMeal` removed (only that element).
- `css/styles.css`: Snap primary in the add bar, source details, pressed share answer, Atlas "Explore a portion" (a generic bowl) hidden on Nutrition.
- `js/food-ur.js`: Urdu for the three new strings.
- `docs/food/depth-scan-validation.md`: the 19 Dec 2026 validation gate, capture contract and study design.
- Tests: new `tests/portion.test.mjs` and `tests/snap-review-1219.cjs` (both in package.json); `tests/fooddepth.test.mjs` (+20 checks, depthPortion assertion changed with a dated comment, 260 mm passed explicitly); `tests/foodcam-ui.cjs` (fake plugin reports motion, waits for the shutter, + Retake/Photo only checks); `tests/food.e2e.cjs` (Log meal, share stays pressed, + quarter-after-half, Home button removed, plan order); `tests/nutrition-layout-1215.cjs` (new order; Snap above the fold, supplements one screen down). Every changed assertion has a dated 19 Dec 2026 comment.

## Reference patch 28bc5749

Ported: the `activePhotoRead` and account guard idea; Cancel while reading; `snap.touched` on edits; weighing cleared on serving change; `captureProblem` (plane, metadata, frames, confidence size, whole rim, arcs, coverage); confidence-only centre and shape; centred `heapVolume`; `mealVolume` with the measured edge and width and inside depth; stricter `fromNative`, `kcalFrom` and `depthPortion`; the `reviewedPortion` gate; the foodcam-ui rewrite (no reopen, disabled shutter, timeout, Retake/Photo only, late-start stop, visibility close, focus return); unknown-only Search; bowl-ui stale-result clearing.
Adapted: error texts kept with their guidance (the patch's terse versions dropped useful steps); the capture problem goes on as a labelled photo estimate; `reviewedPortion` takes a `flags` argument so the default switch is tested off.
Rejected: its share and step code (keeps the quarter bug, `Math.max(0.5, …)`); `depthPortion` left on; its proto-flags/Atlas defaults (not this area, and too permissive); bowl-ui dropping the "synthetic only: not checked against weighed meals" disclosure; no test assertion from the patch was taken over without review.

## Tests run (all one at a time, Chromium, NODE_PATH and AXE_PATH as in the shared rules)

Unit (TZ=Asia/Dubai): portion 33/0 (also 33/0 with TZ=Asia/Karachi); fooddepth 78/0; calibrate all pass; foodsync all pass; nocal 11/0; syntax 550 files parse.
Browser (TZ=Asia/Dubai): snap-review-1219 67/0 (also 67/0 with TZ=Asia/Karachi); food.e2e 264 ok / 0 fail; foodcam-ui 27/0; nutrition-layout-1215 32/0; food-bar-isolation 35/0; nutrition-overlap 44/0; nocal-ui 7/0; bowl-ui 18/0; food-journeys-1218 29/0; onboarding-ui 41/0. None skipped.

Screenshots: `shots/nutrition/nutrition-top-390.png`, `nutrition-top-320.png`, `review-card-390.png`.

## [J] decisions and blocked items

- [J] Capture limits: at least 6 of 12 frames; motion ≤ 25 mm; tilt spread ≤ 6°; rim seen in 12 of 12 arcs; dish 60–360 mm across. Gate: 95% coverage and a density from ≥ 3 weighings. Camera start limit 8 s. Keyboard = viewport below 75% of the window. ¼ serving is the smallest amount.
- [J] Study pass mark in docs/food/depth-scan-validation.md: QK must agree it before the study starts.
- [J] The share applies to the photo's amount; a correction in the editor becomes the new whole amount; card − / + clears the share mark.
- At 320 × 568 the Snap button starts just above the tab bar (the day summary's four macro bars take two rows); fully on screen at 390 × 844.
- Atlas "Explore a portion" is hidden on Nutrition with CSS only; the cleaner fix (drop `food` from `routes` in `js/atlas-v2/host.js`) belongs to whoever owns Atlas.
- Blocked: device runs (iPhone 12 Pro Max LiDAR, a phone without depth, Android, mobile web); compiling the Swift change; the weighed-meal study itself (needs QK, a scale and real meals). No density table from real meals yet.
