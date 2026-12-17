# Anatomy asset register

What is in the app, what was looked at and why it is or isn't used. Licences: `asset-licenses.md`. Updated 15 Dec 2026.

| Asset | Status | In the bundle | Size | Used for | Notes |
|---|---|---|---|---|---|
| BodyParts3D v4.0 bones → `models/skeleton/skeleton.glb` | **Bundled** (switch `anatomyViewer`, off) | Yes, local, cache-first after first use | 4.7 MB (237 bones, 206k triangles) | 3D replay skeleton in workouts and rehab; Performance Lab replay | Built by `tools/build-skeleton.mjs` from `tools/skeleton-bones.tsv`; licence, attribution and change record in `models/skeleton/`. Reference male skeleton; proportions follow the person (display only, ±15%). |
| BodyParts3D v4.0 heart (part-of set) → `models/heart/heart.glb` | **Bundled** (prototype switch `heartIllustration`, off) | Yes, local | 0.58 MB (69 parts, 24k triangles) | Pulse check: a real heart that squeezes once per measured beat, labelled as an illustration | Built 17 Dec 2026 by `tools/build-heart.mjs` from the 87 heart files (byte-range download, 2.2 MB; source checksums in `heart-sources.sha256`, raw files not kept). Licence, attribution and change record in `models/heart/`. Ventricle walls approximated from their cavities (RV 3 mm, LV 8 mm). Never shows anything about the user's heart. |
| Hugging Face heart data (CT/MRI segmentation sets, e.g. TotalSegmentator re-uploads), SimTK heart geometry (SimVascular cases, cv-gmodels), NIH 3D Heart Library | Evaluated 17 Dec 2026, **not used** | No | | | Hugging Face has scans, not display meshes (and several sets are NC-ND); SimTK holds simulation vessel geometry; the NIH library is mostly congenital-defect hearts. None beats BodyParts3D for a normal-heart illustration. |
| BodyParts3D lighter levels of detail → `models/skeleton/skeleton-*.glb` | See `PROGRESS.md` | | | Lower-tier phones | Same source and licence, more simplified. |
| BodyParts3D v4.0 muscles (is-a set) → `models/skeleton/muscles-*.glb` | **Bundled** (switch `anatomyViewer`, off; fetched only when "Show muscles" is pressed) | Yes, local | 2.3 / 1.3 / 0.8 MB by detail level (84 meshes) | Muscles the exercise trains, over the replay skeleton | Same body as the bones, so they sit on them without fitting. Not in BodyParts3D 4.0: latissimus dorsi, rectus abdominis, internal oblique, transversus abdominis; the viewer says so. |
| BoneHub Visible Human male and female bones | Evaluated, **not bundled** | No | 890 files (STL, NURBS, CT volumes); would need the same conversion | A possible female reference skeleton (BodyParts3D has one male body only) | CC BY 4.0. Real donor CT, so the shapes are one person's, not an average. Worth adding as a second body type once QK decides; nothing downloaded beyond the file list. |
| MyoSuite muscle atlas (`fullbody_atlas_light.glb`, 10 MB, 416 muscles, 268k triangles) | Evaluated 15 Dec 2026, **not bundled** | No | 10 MB light, 27 MB HD | "Muscles targeted" teaching highlight | CC BY 4.0. Muscles carry BodyParts3D part IDs (e.g. right rectus femoris FJ1433) but were reshaped to MyoSuite's skeleton: the one part shared with our raw files (FJ1446) is 8–16% smaller per axis and about 10 cm higher and 24 cm further back, so they don't sit on our bones without per-muscle fitting. Download deleted. **Next:** take the muscles from BodyParts3D's own IS-A set, which shares our bones' coordinates and licence (no fitting), simplify to under 3 MB, attach each to its segment. Educational only: never shows effort, load or recruitment. |
| OrganUI skeleton-3d | Reference only | No | | Interaction ideas | Its model is the older CC BY-SA 2.1 JP release: not used. |
| OpenSim models | Not used in the app | No | | | No clear repository licence; the server's OpenCap model is covered by OpenCap core (Apache-2.0). |
| SAM 3D Body + MHR, ViTDet, Sapiens2 | Server only (Modal), Performance Lab only | No | | Performance Lab one-phone 3D (server estimate) | Never called from workouts or home rehab (each clip costs money). |

## Visualisation is never measurement

The skeleton is drawn from measured points; nothing drawn ever flows back. `js/skeleton3d.js` and `js/move-ui.js` read
frames and never write them; the rep engine, form rules, rehab rules and plan writers never import the skeleton
modules (checked by `tests/anatomy-isolation.test.mjs`). A segment the camera did not see is held and dimmed, never
guessed into a number.
