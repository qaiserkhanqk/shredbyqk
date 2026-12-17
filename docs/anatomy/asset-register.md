# Anatomy asset register

What is in the app, what was looked at and why it is or isn't used. Licences: `asset-licenses.md`. Updated 15 Dec 2026.

| Asset | Status | In the bundle | Size | Used for | Notes |
|---|---|---|---|---|---|
| BodyParts3D v4.0 bones → `models/skeleton/skeleton.glb` | **Bundled** (switch `anatomyViewer`, off) | Yes, local, cache-first after first use | 4.7 MB (237 bones, 206k triangles) | 3D replay skeleton in workouts and rehab; Performance Lab replay | Built by `tools/build-skeleton.mjs` from `tools/skeleton-bones.tsv`; licence, attribution and change record in `models/skeleton/`. Reference male skeleton; proportions follow the person (display only, ±15%). |
| BodyParts3D v4.0 heart (part-of set) → `models/heart/heart.glb` | **Bundled** (prototype switch `heartIllustration`, off) | Yes, local | 0.58 MB (69 parts, 24k triangles) | Pulse check: a real heart that squeezes once per measured beat, labelled as an illustration | Built 17 Dec 2026 by `tools/build-heart.mjs` from the 87 heart files (byte-range download, 2.2 MB; source checksums in `heart-sources.sha256`, raw files not kept). Licence, attribution and change record in `models/heart/`. Ventricle walls approximated from their cavities (RV 3 mm, LV 8 mm). Never shows anything about the user's heart. |
| Hugging Face heart data (CT/MRI segmentation sets, e.g. TotalSegmentator re-uploads), SimTK heart geometry (SimVascular cases, cv-gmodels), NIH 3D Heart Library | Evaluated 17 Dec 2026, **not used** | No | | | Hugging Face has scans, not display meshes (and several sets are NC-ND); SimTK holds simulation vessel geometry; the NIH library is mostly congenital-defect hearts. None beats BodyParts3D for a normal-heart illustration. |
| BodyParts3D lighter levels of detail → `models/skeleton/skeleton-*.glb` | See `PROGRESS.md` | | | Lower-tier phones | Same source and licence, more simplified. |
| BodyParts3D v4.0 muscles (is-a set) → `models/skeleton/muscles-*.glb` | **Bundled** (switch `anatomyViewer`, off; from 17 Dec 2026 loaded by default as the neutral whole-body layer on capable phones, bones only on the lightest detail level or if the file fails) | Yes, local | 2.3 / 1.3 / 0.8 MB by detail level (84 meshes) | Muscles the exercise trains, over the replay skeleton | Same body as the bones, so they sit on them without fitting. Not in BodyParts3D 4.0: latissimus dorsi, rectus abdominis, internal oblique, transversus abdominis; the viewer says so. |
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

## Muscle coverage audit, 17 Dec 2026 (QK master brief rev 3)

Every mesh in `models/skeleton/muscles-{high,medium,low}.glb` was listed by `muscleInventory()` in `js/muscles3d.js`
and checked against the real file by `tests/anatomy-4d.test.mjs`: **84 meshes = 42 muscles × left and right**, every
one present on both sides. They are shown together as the neutral whole-body layer (deep red, no exercise colours).

| Region | In the model (each side) | Missing (notable) |
|---|---|---|
| Head and neck | none | sternocleidomastoid, scalenes, face and jaw muscles |
| Trunk | pectoralis major (3 parts), iliocostalis lumborum and thoracis, longissimus thoracis, external oblique | latissimus dorsi, rectus abdominis, internal oblique, transversus abdominis, serratus anterior, deep spinal muscles |
| Pelvis and hip | gluteus maximus, gluteus medius | iliopsoas, adductors, gluteus minimus, tensor fasciae latae, deep hip rotators |
| Shoulder girdle | trapezius (3 parts), rhomboid major and minor, teres major, deltoid (3 parts), infraspinatus | supraspinatus, subscapularis, teres minor, levator scapulae, pectoralis minor |
| Upper arm | biceps (2 heads), brachialis, triceps (3 heads) | coracobrachialis |
| Forearm | brachioradialis, flexor carpi radialis, palmaris longus, flexor carpi ulnaris (humeral head), extensor carpi radialis longus and brevis, extensor digitorum | deep flexors and extensors, pronators, supinator |
| Hand | none | all intrinsic hand muscles |
| Thigh | rectus femoris, vastus lateralis and medialis, biceps femoris (2 heads), semitendinosus, semimembranosus | sartorius, gracilis, vastus intermedius |
| Lower leg | gastrocnemius (2 heads), soleus | tibialis anterior, fibularis (peroneal) muscles, tibialis posterior, toe flexors and extensors |
| Foot | none | all intrinsic foot muscles |

**Full-anatomy gate: FAILED** (`muscleInventory().fullAnatomy === false`, asserted in `tests/anatomy-4d.test.mjs`).
The app says "not every muscle is in the model yet" next to the muscle layer. Nothing was drawn to fill the gaps.

Why not built now: the converter (`tools/build-muscles.mjs`) exists, but the BodyParts3D **is-a** source OBJs (the set
the muscles come from) are not on this Mac; only the part-of set (bones, no skeletal muscles) is in the scratch
download. Downloading the is-a set needs QK's go-ahead. With it, rerun `tools/build-muscles.mjs` with the missing FMA
names added to `MUSCLE_PARTS`, keep the size budget (high ≤ 3.5 MB), and the gate test turns green on its own.
