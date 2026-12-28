# Studio assets: credits and status

Added 20 Dec 2026 for the Studio preview (QK Wellness Lab brief). Loaded only when a Studio page asks for them;
the classic app never requests this folder. No text is baked into any image: labels are semantic UI.

| File | Source | Status |
|---|---|---|
| `home-run.webp` | QK kit `v2/assets/run.webp`, resized to 720 px, WebP q60 | Generated still. **Concept art, not a client.** Replace with commissioned, consented photography (kit SHOT-LIST.md, Home). |
| `train-dumbbell.webp` | QK kit `v2/assets/back.webp`, 720 px, q60 | Generated still. **Concept art, not a client.** |
| `food-tikka-bowl.webp` | QK kit `v2/assets/meal.webp`, 720 px, q60 | Generated still. **Concept art, not a client's meal.** Never present it as an analysed or logged meal; label it "Example image". |
| `brain-top.webp` | QK kit `v2/assets/brain.webp`, 720 px, q60 | Generated illustration. **Illustrative, not the client's brain**, not a scan. |
| `health-body.webp` | QK kit `v2/assets/body.webp`, 720 px, q60 | Generated illustration. **Illustrative anatomy, not the client's body.** No organ grading may be drawn on it. |
| `rehab-leg.webp` | QK kit `v2/assets/leg.webp`, 720 px, WebP q60 (20 Dec 2026, health · brain · rehab) | Generated still. **Concept art, not a client's leg.** Labelled on screen "Illustration, not your leg". |
| `heart-still.webp` | QK kit `v2/assets/heart.webp`, 600 px, WebP q60 (20 Dec 2026) | Generated still. **Concept art.** The labelled still for the illustrative heart view and its lost-context fallback. |

## Font

`fonts/inter/Inter-400.woff`, `fonts/inter/Inter-700.woff`: Inter by The Inter Project Authors, SIL Open Font License 1.1
(`fonts/inter/OFL.txt`, kept with the files). Copied unchanged from the kit (`v2/assets/400Regular.woff`, `700Bold.woff`).

## Not copied here (for the page helpers)

- 4D anatomy (kit `v2/ui/anatomy4d.js`, `leg4d.js`): based on [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/),
  © The Database Center for Life Science, **CC BY 4.0**. Keep this attribution, and the provenance inside the JS files, with
  any port. Load only on request; never in the shell.
  20 Dec 2026: the Studio knee view (`js/studio-4d.js`) draws the app's existing BodyParts3D models through `js/skeleton3d.js`
  and `js/muscles3d.js`; the credit shows under the view.
- Exercise clips: by [Your Move](https://ymove.app) (ymove). **Confirm rights before public release.** Keep the credit link.
  The app's existing clips and credits are in `js/exvideos.js`.
- Other generated stills in the kit (heart, leg, organ sheets, portraits): concept art, not a client. Copy only when a page
  uses them, compress, and add a row above.
