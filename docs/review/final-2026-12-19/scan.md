# Area `scan`: guided skin and hair scans, scan privacy, Atlas removal

Final brief §5 "Skin and hair · a real guided scan" (steps 1–4, Face, Scalp, Privacy and validation) and "Remove Atlas comprehensively". 19 Dec 2026.

**Branch:** `claude/fb-scan`, started from `claude/final-brief` 5a617201. Code commit `ea28862987fbff6fecdc41a57a5ad48a5c960d40`; this report is in the commit after it. Committed locally only: nothing pushed or merged, `sw.js` `CACHE` line not changed.

## What a person sees now

- **Skin** opens on a "Scan face" card: one button, the date and first line of the last saved scan (or "No saved scans yet."), and links to "Your routine ›" and "History and skin type ›". Tapping Scan face opens the camera straight away. The intro article is gone.
- **Face scan:** one live instruction at a time (for example "Fit your face in the oval.", "Too dark…", "Hold still."). Progress reads "Clear frames: n of 3" and counts only usable frames.
  - When three independent frames are in, the camera turns off and the result shows on the person's own capture, with faint zone outlines and a Zones / Original toggle.
  - It shows up to three short lines, and one tap on a zone gives one observation, its limit and one safe next step.
  - Below: Save / Discard / Retake, plus a separate tick, "Also keep the photo on this phone".
  - A poor scan shows one reason and Retake, and nothing else.
  - If there is no camera, the screen says so and offers the skin questions instead.
- **Hair** opens on a "Scan scalp" card: the newest comparable result in words, one button, and links to "Hair routine" and "History".
  - The scalp screen also opens on "Scan scalp". The camera is the back camera with the 5-second timer, and the guided views are parting, hairline (front), crown and temples.
  - The hair-against-scalp answer sits on that card. Scalp skin is not read until it is answered.
  - A poor photo gives one reason and Retake. A usable photo shows what is visible in words ("Light specks are visible near your part. Check this spot in daylight."), the look-alikes (lint, dust, residue, glare) and that nothing here measures density, loss or regrowth. Then Save / Discard / Retake.
- **Atlas** and the skin cross-section are gone from every screen.

## Changes, file by file

| File | Change |
|---|---|
| `js/skinscan.js` (new) | Pure face-scan maths: `FACE_SCAN` settings, each with a [J] note; `frameQuality` checks pose, motion, exposure, glare, evenness, sharpness, distance, centring and coverage; `signature`/`isRepeat` drop repeated video frames; `aggregate` takes the median of ≥3 independent frames, withholds unstable zones and gives one reason when the scan is poor; `canSave`/`toCheck` throw on a poor scan; `usableChecks`, `comparableBefore`, `zoneNote`, `resultLines`, `SCAN_LIMIT`. |
| `js/scanprivacy.js` (new) | One locked-screen list (`lockAreaFor`); `cameraSession` with a generation guard (a late grant is stopped at once; a revoked track ends the scan); `wipeVisuals` (streams, canvases, object URLs, images, videos); `deleteAll` (reports failures); `idbRequest` (rejects on error); `autoStop` (background, page hide, timeout). |
| `js/skincheck-ui.js` | Rewritten as the guided scan: uses the two modules above, saves only on Save, keeps the photo only by a separate choice, deletes per scan, makes no breakout guess from photos, sets skin type from answers only, uses only good-quality saved scans downstream, and reports deletes honestly. |
| `js/skin-ui.js` | First card is "Scan face" with the last saved good scan and the secondary links. IndexedDB helpers reject on error; "Delete all my skin photos" removes only what was really deleted and says when some could not be. |
| `js/skincheck.js` | Shine sign is labelled "Visible shine". |
| `js/skinzones.js` | Column labels: "Visible shine" and "Small red spots" (ids unchanged). |
| `js/skinroutine.js` | Red spots in a photo are observation only (`observeOnly`): they never add a breakouts concern, BPO or adapalene. |
| `js/skinroutine-ui.js` | Zone label "small red spots". |
| `js/skincare.js` | `suggestType` ignores photo zones: skin type comes from the questionnaire only. |
| `js/picture.js` | The "Face scan" row counts only good-quality checks. |
| `js/scalp.js` | Specks card is `SPECKS_TEXT`/`SPECKS_LIMIT`, with no shampoo or medicated care. Shine card says "Visible shine". `readout` has no scalp-showing, parting-width or redness lines. `skinChange` uses words only and has no redness line. `skinNow` uses the newest crown or parting scan only and never backfills from an older one. `skinBefore` compares the same view only. `SKIN_WHY.tone`. `RULES` 3→4, so old saved photos are re-read under the tone rule. |
| `js/scalp-ui.js` | Shared camera session, auto-stop and clean-up. Repeated burst frames are rejected (raw-pixel test shared with the face scan). One live instruction instead of a checklist. A poor photo gives one reason and Retake only. Tone must be confirmed before scalp skin is read. Result tiles and comparisons use words only. Discard. An honest wipe. Opens on "Scan scalp" and auto-opens the camera when arriving from Hair. |
| `js/hair-ui.js` | "Scan scalp" card with the newest comparable result and secondary links. The duplicate scanner button is removed. `clearAll` rejects on error, and a failed delete says so. |
| `js/app.js` | Lock is checked inside `tab()` for every route (deep link, restored route, `__shred.tab`, back), using the shared list. Sign-out and person switch call `leaveSkinCheck`/`leaveScalp` and sign-out re-locks. Atlas imports, routes and the tissue mount are removed. `retireLegacyFlags()` runs at start. |
| `js/proto-flags.js` | `atlasV2` and `skinTissue3D` removed. `atlasOn()` is always false. `RETIRED_FLAGS` and `retireLegacyFlags()` strip the saved switches and the `qk_atlas` tab latch. |
| `js/asset-registry.js` | The Atlas models are `gate: 'retired'`. `usable()` excludes retired items. The `skin-block` entry is removed. `RETIRED_PATHS` and `isRetiredPath()` added. |
| `js/move-ui.js`, `js/brain-today-ui.js`, `js/twin/twin-ui.js`, `js/twin/view.js`, `js/ownerpreview.js` | Atlas buttons, explore links, systems list and the owner-preview switch removed. |
| `js/atlas-v2/{host,reuse,viewer}.js`, `js/skin3d.js`, `js/skin3d-worker.js` | Deleted. `models/atlas-v2/*` stays on disk with its CREDITS as a licence record but is never shipped or requested. |
| `index.html` | `#skTissue`/`#hrTissue` removed. The face camera card now holds one status line, a progress line and Cancel (checklist, auto tick and Take photo removed). The Skin check heading is now "Scan face". |
| `css/styles.css` | `.sc-checks` replaced by `.sc-links` (inline secondary links) and `.sc-progress`. |
| `sw.js` | SHELL drops the five retired files and adds `js/skinscan.js`, `js/scanprivacy.js`. The `RETIRED` pattern answers 410 for retired paths before any cache lookup. `CACHE` is not changed. |
| `tools/build-native-web.mjs` | The iOS bundle copy skips `isRetiredPath` files. |
| `package.json` | `test:unit` adds `skinscan`, `scanprivacy`, `scanscalp` and `atlas-retired` (replacing `skin3d`). `test:e2e` adds `atlas-retired-ui`. Deleted tests are removed from the lists. |
| Tests | New: `tests/skinscan.test.mjs`, `tests/scanprivacy.test.mjs`, `tests/scanscalp.test.mjs`, `tests/atlas-retired.test.mjs`, `tests/atlas-retired-ui.cjs`. Rewritten: `tests/skincheck-ui.cjs`. Updated with dated comments: `tests/scalp-ui.cjs`, `tests/longevity-clinic-ui.cjs`, `tests/longevity-plan.test.mjs`, `tests/skincheck.test.mjs`, `tests/skinroutine.test.mjs` (3 checks added), `tests/twin-lab.test.mjs`. Deleted with the features: `tests/skin3d.test.mjs`, `tests/skin3d-ui.cjs`, `tests/atlas-v2.test.mjs`, `tests/atlas-v2-ui.cjs`. |

## Reference patch `ref/wellness-patch` (28bc5749): what I took and why

- **Ported:** Atlas removal in `brain-today-ui`, `move-ui`, `ownerpreview`, `twin/view` and `twin/twin-ui`; `asset-registry` retired gate plus `usable()`; `sw.js` SHELL removal of the Atlas and skin3d files; the `app.js` Atlas and tissue removal.
- **Adapted:**
  - `proto-flags` `atlasOn → false`: I added `retireLegacyFlags`, because the patch left old saved switches and the `?atlas=1` latch in storage.
  - `LOCK_FOR` gaining skincheck/skinroutine: moved into the shared `lockAreaFor` and checked inside `tab()`, not only on taps.
  - `skincheck.stableZones`: became `skinscan.aggregate`, with repeated-frame rejection, the covered and light-changed reasons, and no result below 3 steady zones.
  - The `skincheck-ui` 3-frame capture, session token and leave-clears-result: rebuilt on `cameraSession`/`autoStop`/`wipeVisuals`.
  - `scalp.js` `photoFlakes` text: my wording follows the brief's example sentence, with no product.
  - `hair-ui` and `skin-ui` "Scan …" cards.
- **Rejected:**
  - The `sw.js` CACHE bump (the integrator's job).
  - `app.js` bowls, homeBoard and localHelp hunks (outside this area).
  - The patch's permissive feature defaults (untouched here; `LEARN_FLAGS.suggest` and `CYCLE_AUTO_LIGHTER` not touched).
  - Its altered tests: I wrote my own. No assertion was removed without a dated reason (see below).

## Defects: how each was reproduced, fixed and tested

Each was shown failing before the fix.

| Defect | Reproduced | Fixed | Test (after) |
|---|---|---|---|
| Atlas restorable by an old saved flag, `?atlas=1` or the tab latch; client entry points; retired files in SHELL; iOS bundle shipped them | `tests/atlas-retired.test.mjs` crashed: missing exports, entry points present | flags/latch stripped, gate always off, entry points and files removed, SW 410, builder filter | atlas-retired 35/0; atlas-retired-ui 11/11 (real SW; old cache seeded; zero retired requests reach the server) |
| Photo red spots added a breakouts concern, BPO and adapalene | skinroutine 3 checks FAILED | `observeOnly` rule | skinroutine all pass |
| Photo shine changed the questionnaire skin type | skincheck camHint assertion | `suggestType` ignores zones (assertion changed with a dated comment: deliberate) | skincheck all pass |
| Face scan scored and saved a single frame, even in bad light (`lightOk:false` was saved and used) | skinscan first run 35/3 (labels), then the old `analyse()` always pushing a check (code read, removed) | guided 3-frame `aggregate`, `canSave`/`toCheck` throw on poor, downstream uses `usableChecks` | skinscan 38/0; skincheck-ui: "still one saved check (a poor scan created nothing)", "an older poor-light check is not listed or used" |
| Lock only on taps, not on direct routes; sign-out left scans live; IDB helpers resolved on error; "deleted" shown after a failed wipe; no late-grant guard, auto-stop or clean-up | scanprivacy 14 passed / 13 failed | `lockAreaFor` in `tab()`, leave on sign-out and switch, rejecting helpers, honest deletes, `cameraSession`/`autoStop`/`wipeVisuals` | scanprivacy 27/0; skincheck-ui lock, leave, late-grant and no-camera checks pass |
| Scalp: shampoo/zinc/selenium from pixels; pixel counts; "Scalp showing"/"Parting width"/redness numbers; older readable reading shown for a newer unreadable scan; guessed hair tone | `tests/scanscalp.test.mjs` run against the pre-change `js/scalp.js` (copied from HEAD): **1 passed, 15 failed** | wording constants, readout/skinChange trimmed, `skinNow`/`skinBefore`, `SKIN_WHY.tone`, `RULES` 4 | scanscalp 16/0; scalp-ui 41/41 |
| Frozen camera feed counted as evidence | design gap (no repeat test) | raw-pixel `isRepeat` on face frames and scalp burst | skinscan R2/G1; scalp-ui still-camera check uses per-frame noise |

**Changed assertions (deliberate behaviour changes, each with a dated 19 Dec 2026 comment):**

- `tests/skincheck.test.mjs`: the photo no longer tips skin type.
- `tests/twin-lab.test.mjs` L3: atlasV2 check swapped for existing flags.
- `tests/scalp-ui.cjs`:
  - flag-off now set explicitly, because `scalpScanner` defaults on since ec8a43c5 and the old flag-off check could not pass;
  - one instruction instead of the checklist;
  - a poor photo gives one reason;
  - no share/width/redness numbers;
  - views named instead of counted;
  - still-camera frames get faint per-frame noise.
- `tests/longevity-clinic-ui.cjs`: no guessed tone.
- `tests/longevity-plan.test.mjs`: speck words, plus a new "never says flaking" assertion.
- `tests/skincheck-ui.cjs`: rewritten for the guided flow. Its coverage of recommendations, quiz, pregnancy, worries, ingredient checker, under-18s, poor-light history, delete and "Delete all my data" is kept. Halal toggling, the seeded 8-check patterns run and the `#scSince` sparkline check were not carried over (they are covered by unit tests `skincheck`/`beauty`).

## Tests run

Commands:

- unit: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=… node tests/X.test.mjs`
- browser: the same plus `AXE_PATH=…`, one at a time, then `git checkout -q -- docs`

| Test | Asia/Dubai | Asia/Karachi |
|---|---|---|
| skinscan | 38 passed, 0 failed | 38 / 0 |
| scanprivacy | 27 / 0 | 27 / 0 |
| scanscalp | 16 / 0 | 16 / 0 |
| atlas-retired | 35 / 0 | 35 / 0 |
| skincheck, skinroutine, skin, hair, hairlight | all pass | all pass |
| scalp | 60 / 0 | 60 / 0 |
| twin-lab | 49 pass | 49 pass |
| twin | 47 pass | not run |
| twin-records | 30 pass | not run |
| ownerpreview | 39 / 0 | 39 / 0 |

**Full `test:unit` list (473 commands) in Dubai:** 462 passed and 11 failed in one loop, with a 300 s limit per file and browser runs going on the same machine. Each of the 11 was then run again on its own:

- **`longevity-plan.test.mjs`: a real failure from my change.** Two assertions expected the old wording ("Many specks", and "flaking" in the summary). I changed them deliberately, with a dated comment, to "Many visible" and "light specks (check in daylight)". I also added an assertion that the summary never says "flaking". The banned-words checks are unchanged. Now 17 passed, 0 failed (Dubai and Karachi).
- **`meal-phrases.mjs` ×3:** my loop passed their arguments as part of the file name. Run correctly, all three exit 0.
- **`platetrack`:** hit the 300 s limit in the loop; on its own: "all pass".
- **`foodvoice`, `domaintrain-nutrition`:** exit 0 on their own.
- **`domaintrain-training`:** 52 / 0 on its own.
- **`domaintrain-skin`:** 20 / 0 on its own.
- **`domaintrain-mind`:** 14 / 0 on its own.
- **`domaintrain-perf`:** still 9 passed, 2 failed on its own: timing budgets for food search (227 ms on the ×4 phone scale) and the monthly report (443 ms). Neither touches a file in this area, and I did not run it on the base commit, so I cannot say whether it fails there too.

**Browser runs:**

| Test | Result |
|---|---|
| `skincheck-ui.cjs` | all 45 checks pass |
| `scalp-ui.cjs` | 41 of 41 |
| `atlas-retired-ui.cjs` | 11 of 11 |
| `longevity-clinic-ui.cjs` | all scalp, hair and skin checks pass (13). It then stops on a Brain/PHQ "See my result" click timeout, outside this area: no file I touched renders `#bcForm`. |
| `hair-ui.cjs` | 24 of 25. The miss is "Longevity shows a Hair button" after a fixed 300 ms wait; `scalp-ui` reaches the same buttons with a 15 s wait. Timing on the Health tab, outside this area. Neither was re-run on the base commit. |

## Screenshots

All under `docs/review/final-2026-12-19/shots/scan/`:

- `skin-390.png`, `skin-320.png`
- `face-result-390.png`, `face-history-390.png`
- `scalp-0-hair-390.png`, `scalp-1-start.png` … `scalp-7-red-flag-doctor.png` (428-wide, the scalp test's device)

## Per-scanner table

| Scanner | What it measures | What it estimates | What it cannot determine | What still needs validating |
|---|---|---|---|---|
| Face scan (front camera, 3 frames) | Light level and evenness, glare share, face pose (tilt, turn, pitch), distance and centring, motion between frames, fine detail (sharpness), skin-pixel coverage per zone | Per-zone visible signs relative to the person's own face: visible shine, uneven tone, redness and pigment contrast, small red spots and dark dots (counts), visible pores. Only zones steady across frames are shown. | Oil production, hydration, inflammation, acne or any condition, what a spot is, anything under the surface, skin type (questionnaire only) | Thresholds on real phones and skin tones (sharpMin, glareMax, dupMax, spreadMax, zonesMin) against consented reference images; agreement with a dermatologist's grading; repeatability (same face, same light, two scans) |
| Scalp scan (back camera, timer, burst) | Sharpness, exposure, light and colour cast against the first photo of that view, stillness, line-up with the last photo, framing (background share) | On crown and parting close-ups, after the hair-against-scalp answer: light specks visible (bands) and visible shine (bands), in words | Dandruff versus lint, dust, residue or glare; hair density, loss or regrowth; follicle counts; redness or inflammation; oil production | Speck and shine bands on real close-ups across hair and scalp tones; false specks from grey hair; repeatability month to month; whether the tone answer is enough for "they look alike" cases |
| Ingredient checker (unchanged) | Text matching of the pasted list | Flags relevant to the person's answers | Concentration, formulation, product safety | Coverage of INCI synonyms (outside this area) |

## [J] decisions (engineering settings, need real-device calibration)

- **Face scan:** frames 3, minGapMs 250, dupMax 0.1, stillMax 6, sharpMin 0.6, glareMax 0.04, zonesMin 5, spreadMax 25, zonesShownMin 3, showMin 25, timeoutMs 60 s. Each has a note in `FACE_SCAN_NOTES`.
- **Scalp:** existing `CUT`/`SKIN_CUT`/`BANDS` values kept. Burst repeat test uses the face `dupMax`. Scalp auto-stop 90 s.
- **Navigation:** the "open the camera on arrival" intent is honoured within 4 s of the tap.
- **Old scans:** checks saved before today with `lightOk:false` are hidden and never used.
- **Photo keeping:** keep-photo is off by default and asked at Save.

## Blockers and items for QK or a clinician

- **Device:** none of this was run on QK's iPhone (installing is not allowed in this task). Camera behaviour, the iOS permission prompt and sharpness thresholds need a phone run.
- **Clinician:** a dermatologist should review the zone notes and limits in `js/skinscan.js` (`LIMITS`, `zoneNote`), the scalp wording, and the decision to show no redness reading.
- **Data:** consented reference face and scalp images across skin tones are needed to validate the per-scanner table above.
- **Licence:** `models/atlas-v2/` files are kept on disk with CREDITS only as a licence record. QK can decide whether to delete them from the repo.
- **Unit run:** `domaintrain-perf` still misses two timing budgets (food search, monthly report). Neither is in this area and I did not check the base commit. Everything else in `test:unit` passes when run on its own.
