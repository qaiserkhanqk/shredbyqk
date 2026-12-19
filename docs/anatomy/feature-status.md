# Anatomy and body profile: feature status

15 December 2026. Every item says how it was checked. "Fixtures" means made-up data in tests; nothing here has run
on a real phone yet, and no real person's recording was used.

| Feature | Status | Switch | How it was checked |
|---|---|---|---|
| Anatomical 3D skeleton in the set replay (BodyParts3D, 237 bones) | Built, **off** | `anatomyViewer` | skeleton3d unit tests; move-ui and move-app browser tests with software WebGL2; screenshots in `docs/validation/2026-12-15-movement/skeleton-3d/` |
| Lighter skeleton levels (medium, low) picked per device, drop a level after slow playback | Built, off (part of the viewer) | `anatomyViewer` | Unit tests (level choice, slow-frame rule, loader fetches only the chosen file). **Not measured on a phone**: frame rate, memory and battery still need QK's iPhone |
| Skeleton drawn to the person's proportions (scan, tape or the set's own 3D points), ±15%, display only | Built, off | `anatomyViewer` | proportions unit tests; long vs short femur screenshots (made-up) |
| Tape-measure step on the Biomechanics Scan; judging limits follow the tape | Built, **off** | `bodyTape` | bodytape unit tests, bodytape-ui browser test (on and off) |
| Proportion-aware judging (squat and lunge lean, pressing depth, lockouts) | **Live already** (from the existing scan) | none | bodymap, bioscan tests. Evidence mixed for the femur-lean link: labelled [J] with citations in `js/bodymap.js` |
| Rehab and workout joint inspection: isolate the main joint, ghost the rest, draw the rep counter's measured range | Built, off | `anatomyViewer` | skeleton3d arc tests; move-ui browser test; screenshot `isolated-knee.png` (made-up squat) |
| Rehab movement check in 3D: after a camera check (knee bend, knee straightening, hip forward lift) "View in 3D" opens the check's skeleton with the joint isolated and the check's own number drawn as an arc; other camera checks get the plain replay. Frames in memory only, dropped when the plan opens | Built, off | `anatomyViewer` | move-screens unit checks (romInspect, button only for a measured check with frames); rehab-3d-ui browser test, on and off (made-up knee-bend frames fed through the same save path as a camera check, `window.__shred.romSample`, demo devices only); screenshot `user-journeys/rehab-7-check-in-3d.png`. **The live camera path (frames kept during a real check) has not run with a person on a phone** |
| Performance Lab 3D replay for coaches from the server's stored angles | Built, off | `anatomyViewer` | skeleton3d angle-pose tests (joint positions for known angles); perflab-replay-ui (no network call, label, credit); screenshot `perflab-replay.png` (made-up angles) |
| Measurement kept separate from drawing | Enforced by test | n/a | anatomy-isolation: no measuring module imports drawing code; drawing never changes frames or the scan |
| Muscles-targeted overlay in the set replay: "Show muscles" draws "muscles this exercise usually works" from the library (main target solid, others see-through), named in words; never measured activation | Built, off | `anatomyViewer` | muscles3d unit tests (groups, words, file sizes, skin weights, muscles sit on their bones); move-ui browser test (on, one file fetched, red pixels, off); screenshots `muscles-*.png`: standing front, mid-squat side, deepest frame front and three-quarter (made-up squat). Lats and rectus abdominis are not in the model and are named as missing |
| Female or second reference skeleton (BoneHub Visible Human) | **Not built** | n/a | Licence checked (CC BY 4.0); waits on QK's decision |
| "Butt wink" (pelvic tuck) from one ordinary phone camera | **Not possible** with current trackers | n/a | MediaPipe gives two hip points and no lumbar curve; only the iPhone's 3D tracking feeds the existing lower-back rounding check |
| Server (GPU) calls from workouts or home rehab | **None, by design** | n/a | perflab-replay-ui checks no server call during replay; the replay reads only the stored report |

Licences: `asset-licenses.md`. Assets: `asset-register.md`. Mapping between trackers: `skeleton-spec.md`.

## Added 17 December 2026 (brief §9 leftovers)

| Feature | Status | Switch | How it was checked |
|---|---|---|---|
| Close-up: Skull and jaw, Spine, Left hand, Right hand, Feet; the camera follows the region as the body moves | Built, off | `anatomyViewer` | skeleton3d region tests; move-ui browser test; screenshots `skeleton-3d/closeup-*.png` (made-up squat) |
| Selfie mirror: front-camera recordings replay mirrored, as the person saw themselves, with a toggle; left/right in all words and numbers stay the body's own | Built, off | `anatomyViewer` | move-ui browser test (drawing flipped, label not); measurement side unaffected (move-contract Q01) |
| Performance Lab: joint movement paths with gaps where parts were held, dashed comparison with the athlete's previous test of the same kind (matched by share of the movement), per-frame "Held or not measured" label, per-angle confidence line | Built, off | `anatomyViewer` | skeleton3d paths/match/held tests; move-ui and perflab-replay-ui browser tests; screenshots `paths-squat.png`, `compare-squat.png` |
| 100 mount/destroy cycles on one root leave one viewer; one click moves it one frame | Tested | n/a | move-ui browser test |
| Better lighting and material for close-ups | Done 17 Dec 2026 (see below) | `anatomyViewer` | new studio shader |

## Added 17 December 2026 (QK master brief rev 3: professional 3D anatomy and motion over time)

All behind `anatomyViewer` (still off for users; on in `move-preview.html` and the tests). Comparison pictures from
the review build, synthetic fixture: `comparison-2026-12-17/index.md`.

| Feature | Status | How it was checked |
|---|---|---|
| Default: muscles and bones together, neutral colours, real depth; no lime, no highlight, no arc in any default state (gym, rehab, demo, paused, 2D fallback) | Built | anatomy-4d browser test (pixel checks), move-ui, rehab-3d-ui |
| One layer control: Combined / Muscles / Bones; see-through slider so bones show through | Built | move-ui, anatomy-4d |
| Muscles without a toggle on capable phones; bones only on the lightest detail level or when the file fails, and it says so | Built | anatomy-4d (missing-file case) |
| Exercise targets only on request, neutral legend in words | Built (gym) | move-ui |
| Arc replaced by "Measure knee": a thin neutral line, the number outside the body. One wording everywhere: "Knee bend: 112° (0° = straight)" (gym, rehab, lab readout, `romInspect`) | Built | anatomy-4d unit + browser, move-screens, rehab-3d-ui, body3d-lab |
| Studio look: graphite backdrop and horizon, floor rings, contact shadow, ivory bone, deep red muscle with faint fibre grain, soft key/fill, restrained cool rim, matte | Built | comparison pictures; iPhone 12 Pro Max frame rate **not yet measured on the phone** |
| One fixed framing for the whole recording (feet, hands, head), larger on portrait phones; Zoom +/−, wheel and pinch aim at the measured joint, the close-up region or the traced knee; front, side, rear, oblique | Built | anatomy-4d unit (every frame in view) + browser (camera still across reps, knee in view at 3.2×) |
| One clock: anatomy, video, angle trace with moving cursor, phase loop, elapsed "x s of y s"; scrubbing the trace scrubs the replay | Built | anatomy-4d |
| Squat reps and Descent / Bottom / Ascent from the frames (gym squats, Performance Lab squat, demo) | Built | anatomy-4d unit + browser |
| Data-type label: full 3D / two cameras / one camera estimated depth / angle-driven illustration / flat / demo; nothing says "recorded" except the recording camera's own view | Built | anatomy-4d |
| "Tracking unsure here": bone-length jumps and impossible joints grey the body and the span on the trace | Built | anatomy-4d unit + browser |
| Performance Lab: arms hang straight down when no shoulder angles are sent, labelled illustrative; a sent shoulder angle is used | Built | anatomy-4d unit, perflab-replay-ui |
| Lab (`lab-ui.js`) result through the shared viewer, 2D canvas kept as fallback | Built | **no browser test of the lab route yet** |
| Full anatomy (every muscle region) | **Gate failed**: hands, feet, head/neck have no muscles; see `asset-register.md` | anatomy-4d unit |
