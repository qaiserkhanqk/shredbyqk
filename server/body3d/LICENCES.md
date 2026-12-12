# Licences of everything the server 3D analysis uses

Checked on **10 December 2026** against the official repositories and pages linked below. This is an engineering
check, not legal advice: have a lawyer read the SAM Licence and the CC BY-SA terms before charging for the feature.

| Part | What it does here | Licence | Commercial use | Source (checked 2026-12-10) |
|---|---|---|---|---|
| SAM 3D Body (code, commit `b5c765a`) | 3D body from each video frame | SAM Licence (Meta, 19 Nov 2025) | **Allowed, with conditions** (see below) | https://github.com/facebookresearch/sam-3d-body (LICENSE) |
| SAM 3D Body weights `facebook/sam-3d-body-dinov3` | the trained model | SAM Licence ("sam-license" on the model card); **gated**: you must accept and share your Hugging Face details | Allowed, with conditions | https://huggingface.co/facebook/sam-3d-body-dinov3 |
| MHR body model (`assets/mhr_model.pt`, shipped inside the SAM 3D Body checkpoint) | body shape and skeleton | Apache-2.0 | Yes | https://github.com/facebookresearch/MHR (LICENSE) |
| OpenSim 4.6 (conda `opensim-org/opensim`) | scaling and inverse kinematics | Apache-2.0 | Yes | https://github.com/opensim-org/opensim-core (LICENSE.txt) |
| opencap-core files: `LaiUhlrich2022.osim` (modified Rajagopal 2016), OpenPose marker set, scaling and IK set-ups (commit `e5d29f1`) | the musculoskeletal model and settings | Apache-2.0 (repository licence) | Yes | https://github.com/stanfordnmbl/opencap-core |
| detectron2 (code, commit `a1ce2f9`) | person detector code | Apache-2.0 | Yes | https://github.com/facebookresearch/detectron2 |
| ViTDet-H COCO detector **weights** (`model_final_f05665.pkl`, downloaded at first run) | finds the person in each frame | **CC BY-SA 3.0** (detectron2 MODEL_ZOO.md, "License" section) | Yes, but attribution required and **share-alike** on adapted weights | https://github.com/facebookresearch/detectron2/blob/main/MODEL_ZOO.md |
| PyTorch, torchvision | runs the model | BSD-3-Clause | Yes | https://github.com/pytorch/pytorch |
| NumPy, SciPy | maths, smoothing | BSD-3-Clause | Yes | numpy.org, scipy.org |
| OpenCV (`opencv-python-headless`) | reads video | Apache-2.0 | Yes | https://github.com/opencv/opencv-python |
| Other SAM 3D Body Python dependencies (requirements-gpu.txt: hydra, timm, pyrender, trimesh, etc.) | loading the model | MIT / BSD / Apache-2.0 (permissive) | Yes | each package's PyPI page; re-check when versions change |
| NVIDIA CUDA base image | GPU runtime | NVIDIA Deep Learning Container licence / CUDA EULA | Yes for running; redistribution limits | https://hub.docker.com/r/nvidia/cuda |

## Not used, on purpose

- **Rajagopal 2016 model from SimTK** (simtk.org/home/full_body): listed there under an "MIT Use Agreement" whose
  text needs a SimTK login to read. OpenCap's LaiUhlrich2022 (Apache-2.0 repository) is used instead.
- **MoGe-2 field-of-view model and SAM 3 / SAM 2 segmenters** (optional in SAM 3D Body): switched off to keep the
  licence list short. The default field of view is used.
- **SMPL / SMPL-X and everything built on them** (WHAM, TRAM, 4D-Humans, CameraHMR, GVHMR): non-commercial without
  a Meshcapade licence. Do not swap them in.
- **OpenCap Monocular**: no code licence seen; research comparison only.

## Things to flag (needs QK's or a lawyer's attention)

1. **SAM Licence conditions** (section 1.b): keep a copy of the licence with any copy you give out; acknowledge SAM
   in publications; comply with privacy law and trade controls; no military, weapons, nuclear or espionage uses;
   do not reverse-engineer. Meta can change the terms ("similar in spirit"), and continued use means accepting the
   change. Check sanctions rules before hosting outside the UAE/EU/US.
2. **ViTDet weights are CC BY-SA 3.0.** Running them is fine; you must credit them, and if you ever fine-tune and
   distribute them, the new weights are share-alike. To avoid this entirely set `BODY3D_DETECTOR=none` (the whole
   frame is used as the person box; works when one person fills most of the frame, as the app asks).
3. **Gated weights**: someone at Shred must accept the Hugging Face access terms with a real account. That
   acceptance is personal to that account, so use a company account.
4. **Nothing above is "non-commercial only".** The only copyleft-style term is the CC BY-SA on the detector weights.

## Keypoint front-end candidates (checked 11 December 2026; used only by server/deep's bake-off)

| Part | Licence | Commercial use | Source |
|---|---|---|---|
| SynthPose weights `stanfordmimi/synthpose-vitpose-huge-hf` / `-base-hf` | Apache-2.0 (model card) | **Unclear: treat as no.** Trained on BEDLAM (non-commercial research licence), Infinity VisionFit (Infinity AI terms) and COCO, with labels from SMPL meshes (non-commercial) | https://huggingface.co/stanfordmimi/synthpose-vitpose-huge-hf; arXiv 2406.09788 §3; https://bedlam.is.tue.mpg.de/license.html |
| Sapiens2 pose `facebook/sapiens2-pose-0.4b` / `-1b` | Sapiens2 Licence (Meta) | Allowed, with use limits: no surveillance, no biometric processing, no inferring health information without legally required consent, no unlicensed medical/health practice | https://github.com/facebookresearch/sapiens2/blob/main/LICENSE.md |
| Sapiens v1 (any) | CC BY-NC 4.0 | **No.** Not used | https://github.com/facebookresearch/sapiens |

## Two-phone path with opencap-core (checked 12 December 2026)

| Part | Licence | Commercial use | Source |
|---|---|---|---|
| opencap-core code, set-up files, LaiUhlrich2022 model (Stanford NMBL, commit e5d29f1 or later) | Apache-2.0 (single repository `LICENSE`; no separate notice in sub-folders) | Yes; keep the notice and credit Stanford/OpenCap | https://github.com/stanfordnmbl/opencap-core |
| MarkerAugmenter LSTM models (`MarkerAugmenter/LSTM/v0.3_*`, inside opencap-core) | Apache-2.0 (covered by the repository licence; no separate licence file) | Yes | same repository |
| HRNet-W48 DARK COCO-WholeBody 384×288 weights (`hrnet_w48_coco_wholebody_384x288_dark-f5726563_20200918.pth`, OpenMMLab model zoo; the model opencap-core's mmpose path uses, and the same file Shred's default already uses) | MMPose repository Apache-2.0 | **Flag.** Trained on COCO-WholeBody, whose annotations are "ONLY for research and non-commercial use" (SenseTime, CC BY-NC 4.0); commercial use of the annotations by arrangement with SenseTime. Whether that binds the trained weights is a legal question | https://github.com/open-mmlab/mmpose; https://github.com/jin-s13/COCO-WholeBody (Terms of Use) |
| Faster R-CNN R50-FPN COCO person detector (`faster_rcnn_r50_fpn_1x_coco_20200130-047c8118.pth`, MMDetection) | Apache-2.0; COCO annotations CC BY 4.0 | Yes | https://github.com/open-mmlab/mmdetection |
| OpenPose (CMU) | Non-commercial research licence | **No. Never used** (opencap-core's OpenPose option stays off) | https://github.com/CMU-Perceptual-Computing-Lab/openpose |

Credit line for the app's licences page: "Two-phone joint angles use OpenCap's open-source processing (Stanford
University, Neuromuscular Biomechanics Lab; Apache License 2.0)."
