# Licences of what the Deep analysis server uses

Nothing below is copied into this repository: code and weights are fetched inside the Modal images at build or
first use. Checked 11 December 2026; check again before a paid launch.

| Part | Used for | Licence | Notes |
|---|---|---|---|
| OpenCap core (stanfordnmbl/opencap-core, commit e5d29f1) | marker augmenter (LSTM v0.3 weights and normalisation), LaiUhlrich2022 model, scaling and IK set-up files | Apache-2.0 (repository `LICENSE`, which covers the `MarkerAugmenter` folder; a copy is saved in the image at `/assets/LICENSE-opencap-core`) | Commercial use allowed; keep the notice |
| OpenSim (opensim-org conda package) | scaling and inverse kinematics | Apache-2.0 | |
| MMPose 1.3.2, MMDetection 3.2.0, MMCV 2.1.0, MMEngine | 2D keypoints and person boxes | Apache-2.0 | |
| HRNet-W48 DARK COCO-WholeBody weights, RTMDet-m weights (OpenMMLab model zoo) | 2D keypoints, person boxes | Apache-2.0 (OpenMMLab repository) | **Training-data flag (corrected 12 Dec 2026):** the COCO-WholeBody annotations these weights learnt from are, per SenseTime's terms, "ONLY for research and non-commercial use" (CC BY-NC 4.0; commercial use by arrangement with SenseTime). Same question as SynthPose: whether that reaches the trained weights needs a lawyer. RTMDet: COCO (annotations CC BY 4.0). |
| SAM 3D Body (facebook/sam-3d-body-dinov3) | one-phone 3D body | **SAM License** (Meta, 19 Nov 2025): royalty-free, worldwide, allows use, copies and changes | Must follow applicable law, including privacy law; no reverse engineering; a copy of the licence must go with any redistribution (we don't redistribute: weights stay on the server). Gated on Hugging Face: the token's account has accepted it |
| MHR (Momentum Human Rig, used inside SAM 3D Body) | skeleton | per its repository licence | Comes with SAM 3D Body |
| TensorFlow, NumPy, SciPy, OpenCV, FastAPI, remotezip, requests | runtime | Apache-2.0 / BSD / MIT | |

Not used, on purpose: OpenPose (non-commercial licence), SMPL / SMPL-X based models (WHAM, TRAM, 4DHumans,
CameraHMR, GVHMR: non-commercial body model), MotionBERT (licence unclear).

Bench data: OpenCap lab validation recordings (SimTK project 2385) are downloaded only into a Modal volume for the
bench test, under the dataset's own licence (accepted on SimTK by the person downloading). They are never shipped
with the app.

## Optional keypoint front-ends (bake-off only; default stays HRNet)

| Part | Used for | Licence | Notes |
|---|---|---|---|
| SynthPose weights (stanfordmimi/synthpose-vitpose-huge-hf, -base-hf) | 2D anatomical markers (two-phone path), option `synthpose` | Apache-2.0 on the model card | **Training data is the catch.** The OpenCapBench paper (arXiv 2406.09788) fine-tunes on BEDLAM (Max Planck licence: *non-commercial scientific research only*), Infinity VisionFit (Infinity AI's synthetic data, its own terms) and COCO, with labels made by projecting **SMPL** body-mesh vertices (SMPL: non-commercial without a Meshcapade licence). An Apache-2.0 tag on weights trained this way does not clearly clear those terms. **Bench use only until a lawyer says otherwise; do not ship it as the default.** |
| Sapiens2 pose (facebook/sapiens2-pose-0.4b, -1b) | 308 2D keypoints with feet, option `sapiens2` | **Sapiens2 Licence** (Meta): royalty-free, commercial use allowed | Use limits (section 1.b.vi) bar use for surveillance, **biometric processing**, inferring health or other sensitive information "without rights and consents required by applicable laws", and the **unlicensed practice of a medical/health profession**. Shred's consent flow covers the consent part; the medical-practice clause matters if the rehab side becomes a regulated medical device. Not Sapiens v1 (CC BY-NC). |
| Hugging Face transformers 5.27, accelerate | runs both | Apache-2.0 | |
