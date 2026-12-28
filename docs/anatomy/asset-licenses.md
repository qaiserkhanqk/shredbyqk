# Anatomy asset licences

Checked 15 December 2026 (Dubai), each at its own source, not from a summary. A licence check by an engineer, not legal
advice: have a lawyer read anything marked **lawyer** before a paid launch. Nothing was bought.

| Asset | Licence (as published) | Where checked | Commercial use | Redistribute in the app | Conditions |
|---|---|---|---|---|---|
| **BodyParts3D v4.0**, PART-OF set (`partof_BP3D_4.0_obj_99.zip`, bones and, since 17 Dec 2026, organs) and IS-A set (`isa_BP3D_4.0_obj_99.zip`, muscles), DBCLS | **CC BY 4.0** | https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html ("Last updated 2025/02/27") | Yes | Yes | Exact credit: "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"; link the licence; say what was changed (`models/skeleton/MODIFICATIONS.md`). **Bundled.** |
| **BodyParts3D v4.0 heart**, PART-OF set (87 heart files from `partof_BP3D_4.0_obj_99.zip`, 17 Dec 2026) | **CC BY 4.0** | Same licence page as above (checked 15 Dec 2026); README_e.html confirms CC BY 4.0 for 4.0 | Yes | Yes | Same exact credit, shown under the heart and in the credits line; changes in `models/heart/MODIFICATIONS.md`; source checksums `heart-sources.sha256`. **Bundled** (flag off). |
| Older BodyParts3D releases (as bundled by OrganUI, see below) | CC BY-SA 2.1 Japan (share-alike) | OrganUI README credit line | Yes, with share-alike | Only under share-alike | **Not used.** The app's bones are converted from v4.0 directly, never from a third party's GLB. |
| **BoneHub Visible Human 3D models** (huggingface.co/datasets/BoneHub/visible-human-3d-models) | CC BY 4.0 (dataset card); source CT from the NLM Visible Human Project via University of Denver (CC BY 4.0, Andreassen et al. 2023, doi:10.1038/s41597-022-01905-2) | Hugging Face API card data and README | Yes | Yes | Credit BoneHub and the University of Denver source. CT of two real (deceased) donors: treat with the respect due to donor material; never present as the user's bones. **Evaluated, not bundled** (see register). |
| **MyoSuite rendering assets** (huggingface.co/datasets/myohub/myosuite-assets): muscle atlas GLBs | CC BY 4.0 (dataset card); geometry from BodyParts3D (CC BY 4.0) via human-atlas (MIT); skin in `composite/` from MakeHuman/MPFB (CC0) | Hugging Face API card data and README | Yes | Yes | Keep the BodyParts3D attribution plus the MyoSuite credit; list changes. **Evaluated, not bundled yet** (see register). |
| **MyoSuite** code (github.com/MyoHub/myosuite) | Apache-2.0 | GitHub licence API | Yes | Yes | Keep the notice. Not used in the app (no simulation runs on the phone). |
| **OrganUI skeleton-3d** (github.com/organui/skeleton-3d) | Code MIT; its bundled model BodyParts3D under CC BY-SA 2.1 JP | GitHub licence API and README | Code yes | Code yes; model only under share-alike | **Not used.** Its interaction ideas (isolate a bone, ghost the rest, regional views) informed ours; no code or model copied. |
| **OpenSim models** (github.com/opensim-org/opensim-models) | No repository-wide licence file (GitHub reports none; `LICENSE.txt` and `LICENSE` both 404) | GitHub API and raw files | **Unclear per model** | Not without each model's own terms | **Not used in the app.** The server uses only the LaiUhlrich2022 model through OpenCap core (Apache-2.0), see `server/deep/LICENCES.md`. |
| **SAM 3D Body** weights (facebook/sam-3d-body-dinov3), with the **MHR** body rig | SAM License (Meta): royalty-free, commercial use allowed | `server/deep/LICENCES.md` (checked 11 Dec 2026) | Yes | Not redistributed: weights stay on the server | Follow privacy law; no reverse engineering; licence copy goes with any redistribution. Performance Lab only. |
| ViTDet-H detector weights (detectron2 model zoo), SAM 3D Body's default person finder | **CC BY-SA 3.0** | `server/body3d/LICENCES.md` | Yes, with share-alike | Not redistributed (server only) | Share-alike may reach outputs: **lawyer**. `BODY3D_DETECTOR=none` removes it. Performance Lab only. |
| Sapiens2 pose (Meta), live server keypoints | Sapiens2 Licence | `server/deep/LICENCES.md` | Yes | Not redistributed | Bars unlicensed practice of a medical profession and biometric use without consent: **lawyer** if rehab becomes a regulated device. |

Not used, on purpose: Z-Anatomy and the SimTK full-body models (QK's instruction, 15 Dec 2026), SMPL/SMPL-X based
bodies (non-commercial), OpenPose (non-commercial).

## Downloads, 17 Dec 2026 (QK's go-ahead, relayed by the "App integration testing" session)

| What | Source | Size | SHA-256 | Licence | Kept | Imported into the app |
|---|---|---|---|---|---|---|
| BodyParts3D 4.0 is-a set, `isa_BP3D_4.0_obj_99.zip` (server date 27 Nov 2026) | https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/ (official DBCLS archive) | 142,717,267 bytes | `ac7d9ab0b3d75b4c75445f0f39e3782f309bbb321d2191f449773107ae504793` | CC BY 4.0, rechecked at https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html on 17 Dec 2026 (page saved with the archive) | Outside the repo, in its own folder: `~/shredbyqk-assets/bodyparts3d-isa-4.0/` (zip, parts lists, licence page, `SHA256SUMS`, `README.md`) | 206 OBJ files (99 muscles, both sides), converted by `tools/build-muscles.mjs` into `models/skeleton/muscles-*.glb`; changes in `models/skeleton/MODIFICATIONS.md` items 9 and 10 |
| `isa_element_parts.txt`, `isa_parts_list_e.txt` | same | 1,142,159 and 128,086 bytes | `a3de7442…0cbeaf`, `ab7796de…780513` (full values in `SHA256SUMS`) | CC BY 4.0 | same folder | Used to look up the file IDs; not shipped |

Nothing ambiguous was imported: every file comes from the one archive under one licence, with the exact credit already in
the app (viewer footer and the GLB `copyright` field). One label in the parts list is wrong (flexor pollicis brevis,
left and right swapped); the mesh was placed by its geometry and the fix is recorded in `MODIFICATIONS.md` item 10.

Text, not an asset: the plain "What it does" lines for the added muscles (`MUSCLE_FACTS` in `js/anatomy-viewer.js`) are
written in our own words from OpenStax *Anatomy and Physiology 2e*, chapter 11 (Betts et al., 2022, CC BY 4.0,
https://openstax.org/books/anatomy-and-physiology-2e/pages/11-introduction). Shown as reference, pending physiotherapist review.

## Organ layer, 17 Dec 2026 (part-of archive kept, behind `organViews`, off)

| What | Source | Size | SHA-256 | Licence | Kept | Imported into the app |
|---|---|---|---|---|---|---|
| BodyParts3D 4.0 part-of set, `partof_BP3D_4.0_obj_99.zip` (server date 27 Nov 2026) | https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/ (official DBCLS archive). The copy is the one downloaded on 15 Dec 2026 for the bones; its size matched the server's on 17 Dec 2026 and `unzip -t` found no errors | 64,785,437 bytes | `1fba9424c85fafa28ccebf939fd4a6b36cce216f51ae5936f790b0419cccee11` | CC BY 4.0, rechecked at https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html on 17 Dec 2026 ("Last updated : 2025/02/27"; page saved with the archive) | Outside the repo, in its own folder: `~/shredbyqk-assets/bodyparts3d-partof-4.0/` (zip, parts lists, licence page, `SHA256SUMS`, `README.md`) | 87 OBJ files (8 organs), converted by `tools/build-organs.mjs` into `models/skeleton/organs-*.glb` (1.02 / 0.59 / 0.33 MB); changes in `models/skeleton/MODIFICATIONS.md` item 11 |
| `partof_element_parts.txt`, `partof_parts_list_e.txt` | same (sizes match the server) | 651,179 and 59,351 bytes | `3f5f6df1…bf88ea`, `92240805…eebd` (full values in `SHA256SUMS`) | CC BY 4.0 | same folder | Used to look up the file IDs; not shipped |

Same archive, licence and credit as the bones. Every left/right file was checked against its geometry; none was
mislabelled. The thyroid gland is not in BodyParts3D 4.0, so it is not drawn; a source for it is still to find.
The organ layer is reference anatomy only and stays behind `organViews` (off) until clinical review.
