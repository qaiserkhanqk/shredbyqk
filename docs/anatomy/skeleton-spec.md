# Skeleton spec: what drives each bone

15 December 2026. The anatomical skeleton (`models/skeleton/`, BodyParts3D, 237 bones) is cut into 17 rigid
segments. This table says what turns each one, from each source the app has. **Drawing only**: nothing here is a
measurement. Reps, form checks, rehab rules and plans read the pose points and angles directly, never the skeleton
(`tests/anatomy-isolation.test.mjs`).

Left and right are always the person's own. Model axes: +X the body's left, +Y up, +Z the front, metres.

| Segment | Bones in it (summary) | Phone camera: MediaPipe Pose landmark (index) | iPhone 3D: Apple Vision joint | Performance Lab server: keypoint (MHR70 index, SAM 3D Body) | Performance Lab replay: angle (OpenSim LaiUhlrich2022 coordinate → app field) |
|---|---|---|---|---|---|
| pelvis | hip bones, sacrum, coccyx | left hip 23, right hip 24 (with shoulders 11, 12 for "up") | `leftHip`, `rightHip` (`root`) | LHip 9, RHip 10 (midHip = their mean) | `pelvis_rotation` → `pelvisRot` (turn). Forward tilt is **not sent**: it takes half the trunk lean [J], dimmed |
| lumbar | L1–L5 | halfway between pelvis and trunk | halfway | halfway | halfway between pelvis and trunk |
| torso | thoracic spine, ribs, sternum, clavicles, scapulae | shoulders 11, 12 and hips 23, 24 | `leftShoulder`, `rightShoulder` (`spine`, `centerShoulder`) | LShoulder 5, RShoulder 6, Neck 69 | `trunkLean` (forward +), `sideBend` (left +), both from Neck − midHip; `lumbar_rotation` → `separation` |
| neck | C2–C7 | halfway between trunk and head | `centerShoulder` → `centerHead` | Neck 69 | follows the trunk (not sent), dimmed |
| head | skull, mandible, C1 | nose 0, ears 7, 8 | `centerHead`, `topHead` (face slots 0–10) | Nose 0 | follows the trunk (not sent), dimmed |
| humerus L / R | humerus | 11 → 13 / 12 → 14 | `leftShoulder` → `leftElbow` / right | LShoulder 5 → LElbow 7 / RShoulder 6 → RElbow 8 | **not sent** (no shoulder coordinate in the series): hangs from the trunk, dimmed |
| forearm L / R | radius, ulna | 13 → 15 / 14 → 16 | `leftElbow` → `leftWrist` / right | LElbow 7 → LWrist 62 / RElbow 8 → RWrist 41 | `elbow_flex_l/r` → `elbowL/R` |
| hand L / R | carpals, metacarpals, phalanges | 15 → mid(17, 19) / 16 → mid(18, 20) | wrist (slots 15, 17, 19, 21 / 16, 18, 20, 22) | (wrist only) | follows the forearm |
| femur L / R | femur, patella | 23 → 25 / 24 → 26 | `leftHip` → `leftKnee` / right | LHip 9 → LKnee 11 / RHip 10 → RKnee 12 | `hip_flexion_l/r` → `hipL/R`, `hip_adduction_l/r` → `hipAddL/R` (in +), `hip_rotation_l/r` → `hipRotL/R` (in +) |
| shank L / R | tibia, fibula | 25 → 27 / 26 → 28 | `leftKnee` → `leftAnkle` / right | LKnee 11 → LAnkle 13 / RKnee 12 → RAnkle 14 | `knee_angle_l/r` → `kneeL/R` (bend +) |
| foot L / R | tarsals, metatarsals, phalanges | heel 29 → toe 31 / 30 → 32 | ankle (slots 27, 29, 31 / 28, 30, 32) | LHeel 17, LBigToe 15, LSmallToe 16 / RHeel 20, RBigToe 18, RSmallToe 19 | `ankle_angle_l/r` → `ankleL/R` (toes up +) |

Sources in the code: MediaPipe landmarks in `tools/build-skeleton.mjs` (`SEGMENTS`, `lm`); Apple joints in
`js/body3d.js` (`APPLE_JOINTS`, `TO_APP`); MHR70 indices and OpenSim coordinates in `server/deep/deep/names.py`
(`MHR70`, `COORDS`); trunk lean and side-bend in `server/deep/deep/series.py` (`trunk_angles`).

## How each source turns the bones

- **Phone camera and iPhone 3D** (workouts, home rehab; on the phone, no server): `solvePose` in
  `js/skeleton3d.js`. Each limb segment is turned so its bone lies along the line between its two points; the
  pelvis, trunk and head take a full orientation from hips, shoulders and ears. A segment whose points weren't seen
  keeps its last pose and is dimmed.
- **Performance Lab server** (coach review only, from the report already on the device): `solveFromAngles`. The
  server sends joint angles, not points, so each segment is turned by its angles in OpenSim's order (hip: flexion,
  then adduction, then rotation). Angles the server hid as too uncertain (`deep.hidden`) and angles it never sends
  are held and dimmed, and the replay is labelled "Server 3D estimate". It never calls the server.
- **Bone lengths** are the reference skeleton's, scaled whole by the person's proportions when known (scan, tape or
  the set's own 3D points; ±15%, display only). Joints only rotate; bones are never stretched out of shape.

## Not mapped, on purpose

- MHR's own body shape and mesh (SAM 3D Body output): the server keeps only keypoints and angles; no body mesh
  reaches the app.
- Spine curvature and pelvic tilt ("butt wink"): no source above measures them from one ordinary phone camera. Only
  the iPhone's 3D body tracking feeds the existing lower-back rounding check (`spineBend`).
- Shoulder blade and collarbone motion: they move with the trunk.
