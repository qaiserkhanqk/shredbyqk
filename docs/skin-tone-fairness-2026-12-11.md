# Skin-tone fairness check: skin check and fingertip heart rate (11 Dec 2026)

Branch `claude/fx-skintone`. Context: `docs/skin-hair-cycle-resources-2026-12-11.md`.

## Summary

- **Biggest problem found, now fixed: the skin check's light check turned deep skin away.** It judged the face's own
  brightness (L* 38–82). A face with Monk 8–10 skin in good light sits at about L* 14–30, so it was called "Too dark";
  very fair skin (Monk 1–4, about L* 87–94) was called "Too bright". A check that fails the light test is saved but
  left out of every comparison, trend and pattern, so for deep skin the feature quietly did almost nothing.
  On the 452 SCIN photos the "too dark" rate went from 4–10% (Monk 1–6) and 29–46% (Monk 7–10) to a flat 8–12% in
  every band.
- **Second problem, mostly fixed: camera noise read as "texture" on darker skin.** The analysis brings every face to the
  same grey, which brightens a darker raw face more, and brightens the camera's noise with it. The same flat face read
  "visible texture" 8 on Monk 5 and 55 on Monk 9 in the test face; now 8 and 39 (worst case, no exposure help from the
  phone). With normal phone auto-exposure the spread across Monk 1–10 is now 14–15 (was 14–26).
- **Progress photos (skin page):** the "too dark" cut-off refused 10–15% of deep-skin photos and 1–2% of lighter ones;
  now 0–2% in every band.
- **Fingertip heart rate / HRV:** cannot be tested with photos. Its checks are relative (ratios, beat-to-beat
  consistency), and the fingertip pad has little melanin on any skin tone. No code change made; real-person testing
  across tones is still needed (see below).
- **Redness, tone, shine, spots:** these were already relative to the person's own face in that photo (the design is
  sound). Redness has a known physical limit: melanin masks redness, so it will read lower on deeper skin. That is
  stated, not fixed.

## Licences

| Item | Verdict |
|---|---|
| Google SCIN dataset | **Allowed for internal testing by a commercial company.** Governed by the "SCIN Data Use License" in `google-research-datasets/scin` (LICENSE). It is CC BY 4.0-style: worldwide, royalty-free; reproduce, share and adapt, with **no non-commercial clause**. Conditions: attribution if shared, and **never try to re-identify** anyone (that ends the licence). The MIT label on the HawkFranklin re-upload was ignored. |
| Monk model `haic-hmgu/monk-skin-tone-prediction-swin-t` | Weights and code are CC BY 4.0, **but** the card itself flags that its ImageNet starting weights carry non-commercial terms, its training images come from Fitzpatrick17k and DermNet under their own terms, and its labels were made by GPT-4.1. No source paper is named (it cites the CORAL and CORN ordinal-regression methods, arXiv 1901.07884 and 2111.08851, and is a by-product of `haic-hmgu/dermatology-captioning-12b`). **Not run:** commercial use is unclear, and SCIN already has human Monk labels. |

## Method

1. **What each feature computes** (all on the phone, nothing uploaded):
   - `js/skincheck.js` (skin check): MediaPipe face landmarks → 7 zones → white balance by the face's own median →
     CIELAB → scores for uneven tone, redness, shine, texture, dark spots, small dark dots, small red spots, under-eye
     darkness. Every colour score is relative to the person's own face in that photo. The **light check** and the
     **"similar light"** test used absolute L* values, the noise handling did not exist.
   - `js/skinzones.js`: the four-zone map; re-labels skincheck scores (no new pixel maths).
   - `js/skinface.js`: the provider wrapper (on-device). `js/skin.js`: progress-photo brightness check (mean luma
     0–255; refused under 60). `js/skinroutine.js`, `js/skincare.js`: questionnaires and routines, no camera maths.
2. **Synthetic faces** (no real person): the test face from `tests/fixtures/skinface.mjs`, and a soft-shaded patch with
   three small red spots, each rendered at the ten Monk reference colours with camera noise (2 code values). Two
   exposures: "reflectance" (the Monk colour as is, a worst case) and "auto-exposure" (face pushed towards L* 55, like a
   phone; gain capped at 4×).
3. **SCIN subset**: 452 photos stratified by the human Monk label (US graders, India graders as fallback); genital and
   buttock cases excluded. Per tone: 55 each for Monk 1–7, 54 for Monk 8, 11 for Monk 9, 2 for Monk 10 (that is all
   SCIN has). Images resized to 240 px with macOS `sips`, then **Shred's own code** (`scoreZones`, `lightCheck`,
   `skin.js` `lightCheck`) was run on the central 70% of each photo as one zone. Scripts kept outside the data folder;
   the data was treated as untrusted. SCIN tone labels were used directly (the Monk model was not run).
4. Before/after runs used the original `js/skincheck.js` from `origin/claude/integrate` (with only the `scoreZones`
   export added) and the fixed file.

## Results

### SCIN, per Monk band (452 photos, 0 crashes, 0 "not enough skin")

| Monk band | n | median raw L* | "Too dark" before → after | Progress photo refused before → after |
|---|---|---|---|---|
| 1–2 | 110 | 59 | 4% → 10% | 2% → 0% |
| 3–4 | 110 | 55 | 10% → 12% | 1% → 0% |
| 5–6 | 110 | 51 | 10% → 12% | 1% → 0% |
| 7–8 | 109 | 44 | **29% → 12%** | **10% → 2%** |
| 9–10 | 13 | 39 | **46% → 8%** | **15% → 0%** |

"Too dark" now means lost shadow detail, so it hits dim photos of any skin about equally (the small rise for Monk 1–2
is genuinely dim photos that the old rule let through because fair skin stayed above L* 38).

SCIN photos are close-ups of skin conditions with backgrounds, not faces at the skin check's scale, so the **score
levels** on them (tone and shine near 100 everywhere, uneven-light flags 42–61%) describe the photos' content, not the
face check. One trend is worth watching: "small dark dots" (20 → 100) and "visible texture" (11 → 50) still rise from
Monk 1–2 to 9–10 after the fixes. The noise correction did not explain it (tested: a noise-aware dot threshold
changed it by under 5 points), so it is either real content (conditions, hair, zoom) or a genuine tendency of the dot
detector on deeper skin. **Only real face photos across tones can settle this.**

### Synthetic patch (same "face" at every Monk colour, noise 2)

| Exposure | Monk | raw L* | Light before | Light after | Texture before → after | Redness before → after |
|---|---|---|---|---|---|---|
| reflectance | 1 | 93 | bright | bright | 7 → 7 | 1 → 1 |
| reflectance | 4 | 87 | bright | ok | 8 → 8 | 1 → 1 |
| reflectance | 5 | 77 | ok | ok | 10 → 10 | 1 → 1 |
| reflectance | 6 | 55 | ok | ok | 15 → 14 | 2 → 2 |
| reflectance | 7 | 42 | ok | ok | 21 → 15 | 4 → 4 |
| reflectance | 8 | 30 | dark | ok | 30 → 16 | 7 → 6 |
| reflectance | 9 | 21 | dark | ok | 40 → 15 | 11 → 10 |
| reflectance | 10 | 14 | dark | dark | 52 → 15 | 16 → 15 |
| auto-exposure | 1–8 | 55 | ok | ok | 14–15 → 14–15 | 2 → 2 |
| auto-exposure | 9 | 42 | ok | ok | 19 → 14 | 3 → 3 |
| auto-exposure | 10 | 32 | dark | ok | 26 → 14 | 6 → 6 |

(Monk 1–3 reflectance renders are truly over L* 92 with no exposure help, so "bright" there is reasonable.)

Test face from the unit tests (noise the same on all three channels), texture Monk 1 → 10: before 4, 4, 4, 5, 8, 17,
26, 40, 55, 73; after 4, 4, 4, 5, 8, 17, 22, 30, 39, 50. Under-corrected on purpose (see NOISE_SD below): the
correction is set so it never removes real texture in either noise model tested.

## Fixes (with tests)

All in `js/skincheck.js` unless stated; tests in `tests/skincheck.test.mjs` and `tests/skin.test.mjs`.

1. **Light check no longer depends on skin tone.** "Too dark" = more than 10% of face pixels at 12/255 or below, or L*
   under 20. "Too bright" = more than 4% clipped, or L* over 95. `lightStats` now also returns `crushed`. **Signed off by QK, 12 Dec 2026.**
2. **Uneven light and "similar light" are compared as light ratios**, not raw L* gaps (the same lamp to one side
   makes a smaller L* gap on darker skin, so uneven light was under-detected and similar-light tolerance was looser
   for deeper skin). Scaled so a face at L* 62 keeps the old limits (10 and 8). **Signed off by QK, 12 Dec 2026.**
3. **Camera-noise correction** (`noiseExcess`): for a face darker in the raw photo than L* 55, the extra noise the
   normalisation adds is taken off texture and redness and added to the dark-dot thresholds. Faces at or above that
   exposure are untouched; nothing is ever added. **[J] `NOISE_SD = 1.5`** code values is an assumption.
   **Provisional (12 Dec 2026):** it stays at 1.5 for now and is to be replaced once QK takes a grey-card photo (a
   plain grey card on QK's iPhone in dim light), which gives the measured value.
4. **`scoreZones`** exported (the pixel maths after zoning), so this fairness check runs the production code.
5. `js/skin.js` progress photos: "too dark" cut-off 60 → **40** (Signed off by QK, 12 Dec 2026); the comparison with the person's own first photo
   is unchanged.

Wording untouched: no disease names, no diagnose/treat/cure, no accuracy claims.

## Fingertip heart rate and HRV (`js/hr.js`, `js/vitals.js`)

What the code does: flash on, fingertip over the lens; mean red (and green) per frame; detrend, peak-find, template
beat timing; heart rate from 15 s, HRV only from 60 s at 55+ fps with at most 10% irregular beats. Live tips
(`signalQuality`) are advice only and never stop a reading.

Literature (via PubMed):
- Melanin absorbs light, so the pulsing part of the signal is weaker on deeper skin; a Monte Carlo study of wrist
  wearables put the loss at up to 32–61% depending on the device (Ajmal et al. 2021, Biomed Opt Express,
  [doi:10.1364/BOE.439893](https://doi.org/10.1364/BOE.439893)).
- Face-video pulse needed at least 100 lux to work equally across all skin tones (Couderc et al. 2022, Cardiovasc
  Digit Health J, [doi:10.1016/j.cvdhj.2022.08.003](https://doi.org/10.1016/j.cvdhj.2022.08.003)).
- Large recent face-video study: heart-rate error non-inferior across light, medium and dark skin (Liao et al. 2026,
  Nature, [doi:10.1038/s41586-026-10507-6](https://doi.org/10.1038/s41586-026-10507-6)).
- A wrist PPG device kept pulse-rate and beat-interval error consistent across Fitzpatrick groups during interval
  training (Vijgeboom et al. 2024, Biomed Eng Online,
  [doi:10.1186/s12938-024-01309-w](https://doi.org/10.1186/s12938-024-01309-w)).
- Review of PPG noise sources including skin tone (Kim et al. 2022, Biosensors,
  [doi:10.3390/bios12100863](https://doi.org/10.3390/bios12100863)).

Would Shred's checks cope? Probably yes for heart rate, with one caution:
- The fingertip pad (palm side) carries little melanin on any skin tone, and the flash shines through it, so the
  skin-tone effect should be much smaller than on the wrist or face.
- Every gate is relative: finger detection uses red-to-green ratios, quality uses beat-to-beat consistency, and the
  flat-signal guard is tiny (SD > 0.001). None scales with how strong the pulse is.
- Caution: the live "Pulse too faint" tip fires when the swing is under 0.4% of the brightness. A weaker pulse on
  deeper skin would see this tip more often. It is advice only, so readings still complete.
- No code change made. Suggested later, only if real testing shows a gap: keep the auto torch-dimming already in
  place, and if "too faint" shows often, let the HR reading run 15 s longer before giving up. The validation pairs
  screen (phone vs chest strap) should record the person's skin tone (self-reported Monk) so the gap can be measured.

## Limits

- No real face photos were tested. SCIN photos are body close-ups, so they test the light checks and that the code runs,
  not face-level score accuracy. Monk 9–10 has only 13 photos.
- The synthetic patches are idealised; real skin, make-up, beard and phone processing differ.
- `NOISE_SD` and the new light thresholds were set on synthetic images; none of this is validated on people.
- `NOISE_SD = 1.5` is provisional until QK's grey-card photo (see fix 3).
- Hair photos (`js/hair.js` `lightCheck`, cut-off 60) had the same absolute-brightness pattern with dark hair.
  Changed on 12 Dec 2026: see "Hair photos" below.

## Hair photos (12 Dec 2026)

The parting photo check used the mean brightness of the whole picture (under 60 = "too dark"). A close-up of black or
dark brown hair is mostly dark pixels, so well-lit photos were turned away. It now uses the same relative-light
approach as the skin check, through one shared helper in `js/skin.js` (`photoLight`, `exposureIssue`,
`lightDiffers`), used by both `js/skin.js` and `js/hair.js`:

- "Too dark" = more than 10% of the picture at 12/255 or below (lost shadow detail, the same rule as the face
  check), or the lightest 2% of the picture (scalp along the parting, skin, surroundings) under 60. The mean
  brightness is no longer used for "too dark". **The fix is signed off by QK (12 Dec 2026); 10%, 12, 2%, 60 stay provisional [J] until checked on real photos.**
- "Too bright" = mean brightness over 215 (unchanged).
- "Different from your first photo" = mean brightness more than 25% away from the first photo (unchanged; already a
  ratio, so it does not depend on hair colour).
- Skin progress photos (`js/skin.js` `lightCheck`) give the same results as before: under 40 too dark, over 215 too
  bright.

Tests: `tests/hairlight.test.mjs` (dark hair in good light passes, dark hair in poor light is still flagged, light
hair passes, skin results unchanged). The hair cut-offs were set on synthetic pictures only, not on real photos of
people.

## Attribution

- SCIN: Ward, A. et al. "Creating an Empirical Dermatology Dataset Through Crowdsourcing With Web Search
  Advertisements", JAMA Network Open 7(11):e2446615 (2024), doi:10.1001/jamanetworkopen.2024.46615. Data used under the SCIN Data Use
  License, https://github.com/google-research-datasets/scin. Images were resized for analysis; none are redistributed.
  No re-identification was attempted.
- Monk Skin Tone scale: Ellis Monk, Google (CC BY 4.0), https://skintone.google. Reference colours used for the
  synthetic tests.
- Monk model card reviewed (not used): https://huggingface.co/haic-hmgu/monk-skin-tone-prediction-swin-t.
- Literature retrieved via PubMed (DOIs above).

Data and scripts (not in the repo): `/Users/qaiserkhan/shred-eval-data/scin/` (452 images, about 700 MB, plus 240 px
copies) and `/Users/qaiserkhan/shred-eval-scripts/` (`scin_pick.py`, `harness.mjs`, `summarise.mjs`, `bright.mjs`,
results JSON).

## Update, 27 Dec 2026 (live scanner)

The texture and small-dark-dot figures above are out of date. Both still read too high on deeper skin, so they are now
withheld when the face's own brightness in the picture is under L* 55 [J]. Shine was fixed as well (Monk 7 and 8 on SCIN:
100 to 54 overall). Where texture is still shown it reads about 10 points higher on Monk 5 to 8. Details and open gaps:
`docs/skin-scanner/README.md`.
