# Measurement pipeline matrix

17 December 2026, branch `claude/ci-timing`. Read from the code, not from intentions. Line numbers are for this branch.
**Physical validation: NOT RUN — no physical data.** No mode below has been checked against a reference instrument
on real people (see `tools/validation/OPERATOR.md`). Every displayed angle or time is an estimate.

Status key: **present** = code exists and runs in the app path; **partial** = code exists but is not wired end to
end, or only part of the job is done; **absent** = no code; **unverified** = code exists but nothing shows it
behaves as intended on real devices or that its model or licence holds. A model's name appearing in code is not taken
as proof it is installed, licensed or working.

## Summary

| Mode | Model | Geometry | Timing source | Uncertainty source | Overall |
|---|---|---|---|---|---|
| 1 Live single camera | MediaPipe Pose (on device) | 2D image plane | `performance.now()` at inference | none numeric; visibility gate only | present, unverified |
| 2 Imported video (on device) | MediaPipe Pose heavy | 2D image plane | seek time / `requestVideoFrameCallback` mediaTime | none numeric | present, unverified |
| 3 Two-phone (on device, 3D Lab) | MediaPipe Pose ×2 | two-view reconstruction, optional board calibration | per-view frame times + clap / motion lag | visibility weights only | partial, unverified |
| 4 Deep server, one phone | SAM 3D Body + MHR → OpenSim | single-view 3D body model | decoded PTS (deep-timing/2) | literature prior table (judgement) | partial (not deployed), unverified |
| 5 Deep server, two phones | RTMDet + Sapiens2 → triangulation → marker augmenter → OpenSim | calibrated triangulation | decoded PTS + pairing timing gates | prior table scaled by reprojection / board / view angle | partial (pairing off, not deployed), unverified |

## 1. Live single camera (on-device coaching)

| Item | Detail | Status |
|---|---|---|
| Inputs | Phone camera stream in the web view | present |
| Model | MediaPipe Pose Landmarker lite/full/heavy, files bundled under `models/` and loaded from the app (`js/pose.js:29`); `getVideoLandmarker` (`js/pose.js:42`). Licence of the bundled `.task` files not re-checked here. | present, unverified |
| Geometry | 33 normalised 2D landmarks; angles in the image plane | present |
| Units | degrees (2D projected), rep counts | present |
| Timing source | `detectForVideo(video, performance.now())` (`js/app.js:1487`): wall clock at inference, not the camera's frame time. Rate = how fast the model keeps up. | present; not suitable for fine timing |
| Uncertainty source | None numeric. `VIS_OK = 0.5` visibility gate (`js/move-contract.js:89`), explicitly a tracking-quality signal, not an accuracy level (`js/move-contract.js:8`) | partial |
| Permissions | On device; no video leaves the phone (`js/pose.js:1`) | present |
| Fallback | Model size downgrade; withheld metrics via `move-contract` (`js/move-contract.js:140`) | present |
| Display | Live skeleton, cue text, "N clean" (`js/formscore.js`) | present |
| Downstream use | Set logging, form score, progress | present |
| Envelope | Not wired (measurement envelope is on the Deep path only) | absent |

## 2. Imported video (on device)

| Item | Detail | Status |
|---|---|---|
| Inputs | Uploaded file; iPhone app picker copies the real-speed original (`js/fastcam.js:1-6`, `uploadTimeScale` `js/fastcam.js:27`) | present |
| Model | MediaPipe Pose heavy (`js/pose.js:6`) | present, unverified |
| Geometry | 2D image plane | present |
| Units | degrees (2D), ms for timed tests | present |
| Timing source | Frame-by-frame seek: `probeInterval` (`js/videostep.js:89`), `stepPlan` (`js/videostep.js:56`, cap 1500 in `js/app.js:1456`), `seekFrame` returns the browser's `mediaTime` when reported (`js/videostep.js:71`); app uses it within 0.75 frame of the plan, else the seek time (`js/app.js:1467`); repeated frames skipped (`js/app.js:1468`). Long high-rate clips read every Nth frame **with a note** (`js/app.js:1458`). | present; real-device mediaTime behaviour unverified |
| Uncertainty source | None numeric | absent |
| Permissions | On device | present |
| Fallback | Seek timeout ends the read with what was read (`js/app.js:1464`) | present |
| Display / downstream | Timed tests (jump, landing, Combine, rehab measurements) | present |

## 3. Two-phone on device (3D Lab)

| Item | Detail | Status |
|---|---|---|
| Inputs | Two clips. iPhone app: Multipeer pairing, one record button (`js/lab-twophone.js:1-4`, `readPairClip` `js/lab-twophone.js:16`); web: two uploads | present (native plugin unverified on two real phones here) |
| Model | MediaPipe Pose per view (`js/lab-ui.js:3`) | present, unverified |
| Geometry | Orthogonal two-camera reconstruction `reconstructMulti` (`js/lab3d.js:98`); solved camera angle/tilt and checkerboard pose (`js/lab3d-calib.js:177`, `BOARD` 8×6 of 30 mm `js/lab3d-calib.js:303`) | present |
| Units | degrees (3D), cm with body-height scaling | present |
| Timing source | Per-view frame times resampled to 60 Hz (`js/lab3d.js:20`); sync by clap (`js/lab3d.js:34`) or motion lag (`js/lab3d.js:47`); paired lags from the native plugin (`js/lab-twophone.js:44`). Frame-timing truth checks exist in `js/capture-timing.js` (`effectiveRate` :30, `pairSync` :85, `gateMetrics` :141) **but no UI module imports it** (only tests and `sw.js`). | partial |
| Uncertainty source | Visibility weighting `MIN_VIS_3D` (`js/lab3d.js:95`), coverage `MIN_COVERAGE` (`js/lab3d.js:97`); no error in degrees | partial |
| Permissions | Video stays on the two phones (`js/lab-twophone.js:4`) | present |
| Fallback | Uncalibrated orthogonal assumption when the board/solve fails | present |
| Display / downstream | 3D Lab report and CSV (`js/lab3d.js:223`, `:267`), squad views | present |

## 4. Deep server, one phone (Path B)

| Item | Detail | Status |
|---|---|---|
| Inputs | One uploaded clip, resumable chunks with SHA-256 (`js/deep-upload.js`), optional on-phone trim/shrink that skips slow-motion (`js/deep-clip.js`) | present |
| Gate | `DEEP_CONFIG.feature` + access key + consent (`js/deep.js:21-40`); server consent check (`server/deep/deep/security.py`) | present |
| Model | SAM 3D Body + MHR, gated Hugging Face weights; OpenSim IK (`server/deep/deep/pipeline.py:199`; licences `server/deep/LICENCES.md`). Whether the weights load and the token's licence acceptance holds was **not** checked in this work (no live calls). | unverified |
| Geometry | Single-view 3D body model, rotation from one camera hidden (`server/deep/deep/fuse.py:15`) | present |
| Units | degrees (OpenSim coordinates), event times in s | present |
| Timing source | **New (deep-timing/2):** decoded PTS × time base, three clocks, duplicates dropped, no invented frames, verified rate, truncation stated (`server/deep/deep/video.py:25-30`, `timeline` :182, `select` :236, `timing_report` :345, `read` :354); events gated by `apply_timing` (`server/deep/deep/events.py:166`); `info.timing` in the result (`server/deep/deep/pipeline.py:230`). PyAV not in the images, so on deploy the server uses OpenCV ms positions (`mapping.certainty = decoder-ms`). | partial: code + tests only, not deployed |
| Uncertainty source | Per-plane prior SD `PRIOR_B` scaled by view angle and tracking (`server/deep/deep/fuse.py:26`, `sd_path_b` :47); "good/fair/low" bands (`fuse.py:23`, `level` :58). These priors are judgement from published work, not calibrated on Shred data. | partial (uncalibrated) |
| Permissions | Video deleted after processing unless kept (`js/deep.js:17`); coach sees first (`js/perflab.js:1-6`) | present |
| Fallback | Rows marked hidden when too uncertain (`js/deep.js:102`); event withholding as above | present |
| Display | `withUncertainty` "about N° (± M°)" (`js/deep.js:96`), `deepEvents` incl. new withheld/clipped/truncated rows (`js/deep.js:110-124`) | present |
| Downstream use | Performance Lab report → rules → coach-approved plan (`js/perflab.js:64`, `draftFor` :198); **new** `report.measurement` envelope (`js/perflab.js:79`, `js/measure-envelope.js:119`) | present (envelope additive) |

## 5. Deep server, two phones (Path A)

| Item | Detail | Status |
|---|---|---|
| Inputs | Two uploads, optional checkerboard frames (`server/deep/modal_app.py:248`), offset prior | present |
| Pairing | Server-issued signed pairing code and timing gates (`server/deep/deep/pairing.py:67`, `timing_gates` :95, `check_paired_job` :119); client `js/deep-pair.js` behind `pairCapture`, **not imported by any UI module**; needs the `shred-pairing` secret (503 without it) | partial (off) |
| Model | RTMDet boxes + Sapiens2 keypoints live (`server/deep/deep/frontends.py:29`), triangulation (`server/deep/deep/geometry.py:66`), OpenCap marker augmenter, OpenSim (`server/deep/deep/pipeline.py:80`). Licence notes incl. Sapiens2 use limits and COCO-WholeBody training-data flag in `server/deep/LICENCES.md`. | unverified |
| Geometry | Self-calibrated or board-calibrated two-view triangulation; reprojection error | present |
| Units | degrees, m, s | present |
| Timing source | Same deep-timing/2 per view + lag search (`server/deep/deep/geometry.py:111`) + pairing gates (rate mismatch, offset known, sync frames, dropped frames) | partial (not deployed) |
| Uncertainty source | `PRIOR_A` scaled by reprojection, board vs body calibration, camera angle, tracking, fast-movement factor (`server/deep/deep/fuse.py:24-45`) — judgement, uncalibrated | partial |
| Permissions / fallback | Joint angles withheld when pairing gates fail (`server/deep/deep/pairing.py:142`) | present (code) |
| Display / downstream | As mode 4 | present |

## Cross-cutting

| Component | Where | Status |
|---|---|---|
| Measurement envelope (source, trial, versions, visibility, timing, effective rate, calibration, estimate, uncertainty method, validity, use, review) | `js/measure-envelope.js`; on Deep results only (`js/perflab.js:79`) | partial (Deep path only) |
| Uncertainty method label | "uncalibrated" until a physical study calibrates it; landmark confidence refused as an error basis (`js/measure-envelope.js:28`) | present |
| Physical validation (Appendix A) | `tools/validation/` tooling, blank templates and register | NOT RUN — no physical data |
| Third-party comparator (Model Health) | `tools/validation/comparator.py` disabled stub, import format only | absent by design (disabled) |
| PyAV in server images | `server/deep/modal_app.py` pip lists | absent (deploy step for QK) |
| Real iPhone 240 fps / slow-motion timing check | `tools/validation/timestamps.py --video` | NOT RUN |
