# Grey-card camera calibration: guide, data dictionary and protocol

Version 1.0, 15 Dec 2026 (launch brief §08). **Status: package built and tested on synthetic photos only. No real photos have been taken or analysed yet.**

## Why this matters

The skin check has to correct for the camera's own noise on darker or dimmer photos. Without that correction, darker skin would score as more "textured" and "red". The correction uses a number, `NOISE_SD`, which is **1.5 now and is our guess, not a measurement**. The photos below measure it on your iPhone.

What this does and does not prove:

- One phone, one grey card, one person gives a **preliminary single-device estimate**.
- It does **not** prove the skin results are right, that they are fair across skin tones, or that they hold on other phones. Each of those needs its own test (section 5).

## 1. What you need

- **A grey card:** a matte 18% grey card. Any photography grey card works, about 10 × 15 cm or larger. It must be matte, not shiny.
- **Your iPhone:** the one the app is used on. Note its model and iOS version.
- **A table and a wall or stand:** the phone and the card must not move between photos in a series.
- **Three kinds of light:**
  - dim: a lamp in an evening room;
  - ordinary: a normal room in the daytime;
  - bright: next to a window in daylight, out of direct sun.

## 2. How to take the photos (about 15 minutes)

1. Prop the card upright against something dark, so its edge shows clearly against the background.
2. Put the phone on the table, 30–40 cm from the card, pointing straight at it. The card should fill about the middle half of the picture.
3. Open the iPhone **Camera** app in Photo mode. Do not use Portrait, Night mode, filters or zoom.
4. Tap on the card to focus. Hold your finger down until "AE/AF LOCK" appears, so the brightness stays the same.
5. **Take 5 photos without moving anything.** Wait about one second between photos. That is one *series*.
6. Do one series in each light: **dim, ordinary, bright.** That makes 15 photos.
7. Check the card has no shine or reflection on it. If it does, tilt the card slightly and start that series again.

The tool rejects a photo, and tells you why, if:

- part of the card is pure white or pure black;
- there is a reflection on the card;
- the light is uneven across the card;
- the edge of the card is blurred;
- the card is too dark or too bright to measure.

Retake that series when this happens. Nothing is filled in or guessed for a rejected photo.

## 3. Bring the photos to the Mac, privately

1. AirDrop the 15 photos to the Mac. Put them in one folder, for example `~/greycard/2026-12-20/`. HEIC, JPEG or PNG all work.
2. Copy the blank sheet `docs/skin/greycard-collection-sheet.csv` into the same folder, and fill in one row per photo (data dictionary below).
3. Run:

```bash
node tools/greycard-analyse.mjs ~/greycard/2026-12-20/greycard-collection-sheet.csv ~/greycard/2026-12-20 ~/greycard/2026-12-20/report
```

The photos never leave the Mac. They are converted in a temporary folder, which is deleted afterwards. The report is written into the `report` folder, named with the date and a fingerprint of the inputs, so the same photos always give the same report.

## 4. Data dictionary (one row per photo)

| Column | Meaning |
|---|---|
| `capture_id` | Unique name for the photo, e.g. `D1`…`D5`, `O1`…, `B1`… |
| `participant_id` | A code, not a name, e.g. `P001`. For grey-card-only series, the person who took them |
| `consent` | `yes` only if consent is recorded. Any other value means the photo is skipped |
| `series_id` | Same value for the 5 photos taken without moving anything, e.g. `S-dim-1` |
| `condition` | `dim`, `ordinary` or `bright` |
| `file` | File name in the folder, e.g. `IMG_4012.HEIC` |
| `device`, `camera`, `os`, `app_version` | e.g. `iPhone 12 Pro Max`, `wide`, `iOS 27.2`, `v258` |
| `lux`, `iso`, `exposure_s` | Optional: light meter reading, and the photo's ISO and shutter speed if known (shown under photo info) |
| `roi_x`, `roi_y`, `roi_w`, `roi_h` | Optional: the card's area in pixels. Leave blank to use the middle 40% of the photo |
| `notes` | Anything unusual |

## 5. What the report says, and what happens next

For each series, the report gives:

- the **repeat noise**: how much each pixel changes from photo to photo, in 8-bit code values, with a 95% interval;
- the **light gradient**: how uneven the light is across the card, reported separately because it is not noise;
- the **card texture**: the card's own fixed pattern, also reported separately.

The **suggested** `NOISE_SD` comes from the dim series.

- **The tool never changes the app.** A person reads the report, then changes `NOISE_SD` in `js/skincheck.js` in its own commit that names the report file, and runs `node tests/skincheck.test.mjs` (its skin-tone fairness checks included).
- **Rollback:** revert that one commit, and `NOISE_SD` goes back to 1.5.

### Still needed before any visible skin claim

The grey card covers camera noise only. Validating the skin results themselves needs:

- **Consented repeat photos** across:
  - real supported phones and their cameras;
  - lighting;
  - skin tones (Fitzpatrick I–VI or Monk scale);
  - separate sessions.
- **A fair split** by participant, with whole devices held out of tuning.
- **Measurements reported by subgroup**, each with its sample size and intervals:
  - repeatability;
  - failure and retake rates;
  - bias;
  - error against an independent reference, such as a dermatologist's graded assessment;
  - false trends.
- **A reviewer-approved limit for each claim.** Any metric without one stays hidden.

### Hair (separate protocol, same rules)

**Keep each hair photo comparable with the last:**
- the same view (top of head, part line and hairline);
- the same distance, with the phone at a marked spot;
- the same light;
- the same parting and wash interval, which is logged.

**Keep these apart:**
- image quality;
- shedding counts the person logs;
- concerns the person reports;
- trends over time.

**Test the method against:**
- changes in hairstyle, texture and colour;
- days since washing;
- a change of camera;
- how much scalp shows;
- missing logs.

**Validate it** against repeated, independently reviewed counts.

**What to report:** the earlier simulated persistent-shedding sensitivity was 51.8%. Report false alerts and the delay alongside it, and never a diagnosis from a selfie.

## 6. Privacy

- No real client photos are collected or uploaded for this without written authorisation.
- Grey-card photos contain no person.
- If client photos are ever used for validation, they stay on an encrypted local drive and are labelled by code only. Deleting a participant deletes their photos, any derived numbers, and anything queued.
