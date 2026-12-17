# Camera angles against motion capture: how to run the benchmark

**Status (3 December 2026): tool built and tested on synthetic data; not yet run on real people.** The data needs a
SimTK account, a licence click-through and about 20 GB of free disk, which only QK can arrange.

## What it measures
The app's own pose model (`vendor/vision_bundle.mjs`, `models/pose_landmarker_heavy.task`) and its own angle code
(`js/angles.js`) run over real iPhone videos, and the knee and hip angles are compared frame by frame with marker motion
capture of the same movement. Result: mean absolute error, bias (app minus mocap), RMSE and the error at the deepest
point of each repetition, per camera angle, with the number of people behind each figure.

## Dataset
OpenCap lab validation (Uhlrich et al. 2023, PLoS Comput Biol, doi 10.1371/journal.pcbi.1011462).
- 10 people (6 women); squats, sit-to-stand, drop jumps, walking; normal and altered versions.
- 5 iPhones at −70°, −45°, 0°, +45°, +70°; marker mocap, force plates, OpenSim joint angles.
- File: `LabValidation_withVideos.zip` (19,051 MB) at https://simtk.org/frs/?group_id=2385, Apache 2.0.
  Needs a SimTK login and the licence accepted. Keep the data outside this repository.

## Run
```
NODE_PATH=<playwright node_modules> node tools/mocap-bench/opencap.mjs <unzipped folder> --trials squats,STS > docs/mocap-bench-opencap.md
```
Single video: `tools/mocap-bench/landmarks.cjs <video> <out.json>`, then `tools/mocap-bench/compare.mjs <out.json> <ik.mot>`.
The comparison logic is tested in `tests/mocap-bench.test.mjs` (known angles, a 0.7 s clock offset, 2° noise, guessed
frames, negative and radian mocap conventions).

## Targets from published work
- OpenCap, two phones: 4.5° mean absolute error (doi 10.1371/journal.pcbi.1011462).
- OpenCap Monocular, one phone: about 4.8° (preprint, arXiv 2603.24733, not peer reviewed).
- Three-camera MediaPipe vs Vicon, squat and lunge: 6.4° (doi 10.3390/s26216773).
- Single-camera MediaPipe knee valgus on landing: 18.8–19.7° off in absolute value, change valid (doi 10.1016/j.heliyon.2024.e36338).

## Known limits
- The app's angles are 2D. Only the side-on cameras (±70°) match how the app asks people to film.
- OpenSim hip flexion is thigh against pelvis; the app's is thigh against trunk, so part of any hip bias is definition.
- The zip layout is taken from the authors' code and not yet checked; the runner searches for files and lists anything it
  cannot find instead of guessing.
- Ten lab participants, healthy adults. Not a clinical validation and not the app's accuracy for its users.
