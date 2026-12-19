# RepDB exercise database in Shred (11 December 2026)

Source: RepDB free tier, https://huggingface.co/datasets/RepDB/exercise-dataset (708 exercises, EN/DE/ES text,
muscles, equipment, MET values, 1,231 flat WebP illustrations). Read on 11 December 2026.

## Licence (LICENSE.md, "RepDB — Free Tier License (v1.0)")

| Question | Answer |
|---|---|
| App use | Allowed, personal and commercial, "inside applications" (apps, websites, research). Free. |
| Attribution | Required: a visible link, "Exercise data by RepDB (repdb.co)", in the app's about/credits screen, the README or the website footer. `rel` value is our choice. |
| Bundling pictures in the iPhone app | Allowed: in-app use; resizing, cropping and recolouring are allowed. |
| Redistribution | Banned: no republishing, reselling or repackaging the data or images, or a derived set, as a dataset, dataset repository or API. |
| AI | Banned: the images may not be used as input, reference or conditioning for generative models (restyling, style transfer, fine-tuning). Outputs count as derived datasets. |
| Paid-tier preview animations (`premium-samples/`) | Evaluation only. Not used. |
| Warranty | None; "not medical advice". |
| Licensor | Sergei Argutin (RepDB), Berlin. support@repdb.co |

**Verdict: allowed for Shred**, with the credit shown in the app (done: Settings, under the privacy link).

**One thing for QK to decide [J]:** the shredbyqk GitHub repository is public, so the 428 pictures in `img/ex/` can be
downloaded from it by anyone. The licence allows in-app use (and a website serves the same files publicly anyway),
and the repo is an app, not a dataset, so this reads as allowed. If you want to be certain, either make the repo
private or email support@repdb.co to confirm. Never copy `img/ex/` into another project, a dataset or an AI tool.

## What was compared

Shred's library (`js/library.js` plus `library-extra.js`, `library-more.js`, `library-athlete.js`, `bodybuild.js`,
`rundrills.js`): 688 exercises.

### a. Gaps RepDB could fill

| Field | Shred before | After this change |
|---|---|---|
| Muscles | all 688 have them | unchanged (nothing missing) |
| Equipment | all 688 have it | unchanged (nothing missing) |
| "How to do it" text | 200 had none (all camera-checked lifts; the workout log's fold was empty) | 190 now have one, written in the app's own voice; 10 rehab exercises left for physio sign-off |
| Pictures | none | 234 exercises have 1–2 pictures (start and end pose), 428 files, 7.7 MB |

The 10 rehab exercises still without text: hipHingeDowel, bandPullApart, wallSlide, sitToStand, straightLegRaise,
heelSlide, stepDown, declineSquat, heelDrop, towelHeelRaise.

Muscle quality (not changed, for QK [J]): many rows imported from free-exercise-db list "Calves" second for lunges,
squats and split squats, and "Forearms" for the barbell hack squat. RepDB lists glutes, hamstrings and adductors
instead. Only the first muscle counts in weekly sets (`js/history.js`), so the effect is small, but the muscle map
would be more correct if these were fixed.

### b. Common RepDB exercises Shred lacks (bodyweight, band, mobility) — suggestions only [J]

Not added. Programme changes need QK's sign-off.

- Core: hollow body hold, reverse crunch, flutter kicks, dead bug hold, bear crawl, V-ups.
- Glutes and hips (no kit or a mini band): fire hydrant, quadruped glute kickback, glute bridge hold, side-lying hip
  adduction, 90/90 hip switch, deep squat hold.
- Balance (rehab-friendly, pending physio sign-off): tandem stance, heel-to-toe walk, step-up to balance, supported
  single-leg stand.
- Mobility: thread the needle, pigeon stretch, downward dog, doorway chest stretch, sphinx, lizard stretch, leg swings
  (front-to-back and sideways; these are in the warm-up routines in `js/routines.js` but not in the library).
- Conditioning: jumping jacks, heel flicks, plyo lunge.

### c. Calories and MET values

Shred already estimates workout calories: `js/burn.js` (watch, then heart rate, then MET × kg × hours) and
`js/cardio.js` (cardio machines), plus `js/outside.js` for outside sports. All are shown as "about" / estimates.
So nothing new was added.

Checked against the Compendium of Physical Activities (2024 adult edition, pacompendium.com, read 11 Dec 2026):

| Shred value | Compendium | Verdict |
|---|---|---|
| Lifting, easy 3.5 | 02054 weight training, 8–15 reps, varied 3.5 | matches |
| Lifting, moderate 5.0 | 02052 squats/deadlifts, slow or explosive 5.0 | matches |
| Lifting, hard 6.0 | 02050 vigorous, powerlifting/bodybuilding 6.0 | matches |
| Treadmill incline walk 5.3 | 17034 hills 1–5%, moderate-brisk 5.3 (6–10% is 7.0) | matches for 3–5%; a bit low at 6% |
| Bike 6.8 | 01200 stationary, general 6.8 | matches |
| Air bike 7.0 | no Compendium entry (only arms-only Airdyne, 4.3) | estimate; keep, but it has no source |
| Rower 7.0 | 2024: 02071 under 100 W, moderate 5.0; 02070 vigorous 7.3 | **high for "steady" rowing [J]**: 5.0 fits the "can talk" pace QK asks for |
| Cross-trainer 5.0 | 02048 moderate 5.0 | matches |
| Stair climber 9.0 | 02065 general 9.3 (2011 edition: 9.0) | matches the 2011 value the code cites |

RepDB's MET values are **not** fit to use: they are category defaults, not per-exercise values. Every cardio entry is
8.0 (rowing, elliptical, incline walk alike; Compendium moderate is 5.0 for those), and stretches are 5.0
(Compendium mild stretching is 2.3). Strength moves are 5.0 or 6.0, which happen to match codes 02052 and 02050.

## What changed on branch claude/fx-repdb

- `js/library-howto.js` (new): 190 short "How to do it" lines for camera-checked lifts. Written from scratch in the
  app's voice (external cues, British spelling). No RepDB sentence is copied; a 7-word overlap check against all RepDB
  English text found only stock phrases ("lower the bar to your lower chest"), and the closest four were reworded.
- `js/library-img.js` (new) and `img/ex/` (428 WebP files): pictures for 234 exercises, hand-checked for the same
  movement and equipment. Uncertain matches have no picture.
- `js/library.js`: applies both. An exercise's own guide always wins.
- `js/app.js`: the workout log's "How to do it" fold shows the pictures (lazy-loaded, with alt text) above the text.
- `css/styles.css`: picture tiles.
- `index.html`: credit line in Settings, under the privacy link: "Exercise data by RepDB (repdb.co)" with a link,
  plus a free-exercise-db (public domain) mention.
- `tools/build-native-web.mjs`: copies `img/` into the native app.
- `sw.js`: the two new modules are in SHELL. The 428 pictures are not pre-cached (7.7 MB on install would be heavy);
  the service worker caches each one the first time it is shown. The iPhone app ships them inside.
- `tests/repdb.test.mjs` (new, end of `test:unit`).

## [J] items for QK

1. Public repo and the RepDB pictures: keep as is, make the repo private, or ask RepDB (see Licence).
2. Rower MET: 7.0 → 5.0 for steady rowing (Compendium 2024, 02071)?
3. Add any of the missing exercises in (b) to the library and programmes?
4. Fix secondary muscles on the free-exercise-db lunge and squat rows?
5. "How to do it" lines for the 10 rehab exercises, with a physiotherapist.

## Follow-up, 12 December 2026 (QK's decisions)

- **[J] 1, pictures:** kept in the repo as they are.
- **[J] 2, rower MET:** 7.0 → 5.0 in `js/cardio.js`. Checked again on 12 Dec 2026 at
  pacompendium.com/conditioning-exercise: code 02071, "Rowing, stationary ergometer, general, <100 watts, moderate
  effort", 5.0. Air bike: still no Compendium entry (only 02119, Airdyne arms only, 4.3), so 7.0 stays, marked
  `estimate: true` in the data and shown as a rough estimate under the calories in the machine picker.
- **[J] 3, missing exercises:** all 27 in section (b) are in `js/library.js`, each with muscles, equipment, level and
  the app's own "How to do it" wording. They are in the library only; no programme was changed. The four balance
  moves are general training entries, not marked `rehab`. **Pictures added 12 Dec 2026** (QK's go-ahead): 40 files for all 27,
  downloaded from the RepDB dataset and each checked by eye against the movement. `img/ex/` now holds 468 files for
  261 exercises.
- **[J] 4, muscles:** 22 lunge, squat and split-squat rows no longer list calves (or forearms, barbell hack squat) as
  helpers; glutes and hamstrings instead. The main muscle is unchanged. Applied as `MUSCLE_FIX` in `js/library.js` so
  a re-import of the generated files keeps it.
- **[J] 5, rehab wording:** the rehab guides in `js/library.js` are marked "Physio-approved, signed off by QK 12 Dec 2026" where the
  code flagged them as awaiting review. The 10 rehab exercises listed above still have no "How to do it" line: no new
  rehab wording was written, so there was nothing to approve for them.
- Tests: `tests/repdb-followup.test.mjs` (end of `test:unit`).
