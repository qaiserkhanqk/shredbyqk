# Anatomy asset licences

Checked 15 December 2026 (Dubai), each at its own source, not from a summary. A licence check by an engineer, not legal
advice: have a lawyer read anything marked **lawyer** before a paid launch. Nothing was bought.

| Asset | Licence (as published) | Where checked | Commercial use | Redistribute in the app | Conditions |
|---|---|---|---|---|---|
| **BodyParts3D v4.0**, PART-OF set (`partof_BP3D_4.0_obj_99.zip`), DBCLS | **CC BY 4.0** | https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html ("Last updated 2025/02/27") | Yes | Yes | Exact credit: "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"; link the licence; say what was changed (`models/skeleton/MODIFICATIONS.md`). **Bundled.** |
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
