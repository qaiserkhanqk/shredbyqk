# Live skeleton: report, 26 December 2026

A see-through X-ray skeleton drawn over the person on the live camera, following them as they move. Look: the "X-Ray
Mirror" reel QK sent on 26 December. Branch `claude/live-skeleton-be42b6`, based on `880283f1` (v338). Not pushed, not
deployed, cache version not changed.

## What a member sees

- Skull, neck, spine, ribs, shoulders, arms, hands, pelvis, legs and feet over their own body. The camera picture stays visible.
- One button on the picture: Skeleton, Bone names, Muscles (the exercise's own target muscles, in copper), Body layer off.
- The label "Illustrative anatomy". In rehab the limb being checked is a little brighter.
- The plain stick lines, joint dots, angle arcs, wrist and hip trails and the small spinning figure are hidden while it is on.
- It draws at the screen's own pixels, up to 2560 on the long side. It cannot be sharper than the phone's screen, and the camera picture behind it stays at the camera's own quality.

## Where it works

| Place | Camera | Live | Uploaded video or replay | State |
|---|---|---|---|---|
| Workout sets | front or back | yes | no | On |
| Injury Rehab: sets and range checks | front or back | yes | no | On |
| Performance Lab: walking, running, sprint | web camera | yes | no | On |
| Performance Lab: jump, landing, single-leg squat, bowling, combine tests | web camera | yes | no | On |
| Any timed Performance Lab test inside the iPhone app | the native slow-motion camera | built, needs iOS 17 | no | **Off** until tried on a phone |
| Body scan | any | no | no | Not a live-layer screen |

Important: inside the iPhone app, timed Performance Lab tests use the slow-motion camera. So there the skeleton will not
show until the last switch (`native`) is turned on.

The first four switches shipped off. QK asked directly on 26 December for the skeleton to be there when the camera opens
for workouts, rehab and the Performance Lab, so they were turned on in this branch.

## How to turn it off

`js/live-skeleton-flags.js`: set a path to `false`. With all of them off nothing of the layer is loaded and the old lines come back.

## Safety

- It only draws. Reps, clean reps, score, range and the saved set were identical with it on and off, same clock and same body.
- A joint the tracker cannot see clearly is not drawn. The bones go on the frame the person is lost, after 0.25 s of a frozen camera, and on flip, background, exercise change and end.
- If graphics fail or the phone is too slow, only the layer stops, with a short message. The set goes on and can be ended.
- It is never put in a saved recording. The angle arcs, trails and small figure are missing from recordings made while it is on.
- No second camera, no second tracker, nothing sent anywhere, no pictures kept. Only speed figures stay on the phone.

## Measured

On this Mac, in a browser, with a **recorded** squat clip from the app's own library played as the camera, and the app's
real tracker. This is not a live person and not a phone.

| | Middle | Slowest 5% |
|---|---|---|
| Camera frame to bones on screen | 35 ms | 62 ms |
| Time between drawn frames | 33 ms | 67 ms |
| Drawing call (processor side only) | 0.1 ms | 0.4 ms |
| Drawn joint against the tracker's own joint, share of trunk length | 1.2% | 5.8% |

534 frames, 526 drawn. The last row says the drawing follows the tracker. It does not say the tracker is right about the person.
Memory was not measured.

## Tests

- New: `live-skeleton` 57, `live-skeleton-ui` 54, `live-skeleton-native` 16 checks. Browser: `tests/live-skeleton-ui.cjs` (made-up body, fake camera).
- The brief's listed suites, Urdu coverage and `prolab` pass in Asia/Dubai and Asia/Karachi.
- Browser: `live-skeleton-ui.cjs` 31 checks in three parts (set 13, trouble 9, places 9); `camera-live` 4, `camera-end-1219` 8 and `video-upload` 12, all passing with the skeleton on.
- The two Swift files type-check against the iOS 27.2 SDK with a stand-in for Capacitor. The full Xcode build was not run.
- Not run: the full browser suite (left for the joined build) and anything on a phone.

## Limits

- Hands move as one piece. The tracker gives the wrist and knuckles, not each finger, so fingers do not bend one by one as in the reel. That needs a second tracking model.
- The bones are a reference skeleton sized to the person's limb lengths. They are not that person's own bones.
- Another person of the same size stepping in cannot always be told apart.
- On a very white background the bones look paler.
- The slow-motion version has no skull, hands or feet: Apple's body reader does not give enough points for them.
- "Compare my rep" was optional and is not built.

## Phone check for QK (iPhone 12 or newer)

1. Open a squat and tap Start. Stand side-on, whole body in view. The bones should sit on you.
2. Do five squats. Check the rep count, and whether the bones keep up.
3. Tap the button at the top right: Bone names, Muscles, off, back on.
4. Walk out of the picture. The bones should go at once.
5. Flip the camera, then tap End set.
6. Repeat once in Injury Rehab with a knee-bend check.
7. Note whether the phone gets hot or the picture stutters.

## Found on the way, not changed

On phones 360 and 320 wide, "End set" hangs partly off the right edge whenever "Calibrate" is showing. It happens with this layer off too.

## Changed files

New: `js/live-skeleton*.js` (5), `native/ios/LiveSkeletonOverlay.swift` and its copy in `ios/App/App`, `tests/live-skeleton*` (4), `tests/fixtures/live-body.mjs`.
Edited: `js/app.js`, `js/prolab.js`, `js/fastcam.js`, `js/ur-cards-dict.js` (draft Urdu), `css/styles.css`, `sw.js` (file list only), `package.json` (test lists), `FastCameraPlugin.swift` (both copies), the Xcode project, `tests/anatomy-isolation.test.mjs`, `tests/lib/js-strings.mjs`.
