# Live skeleton: report, 26 December 2026

A see-through X-ray skeleton drawn over the person on the live camera, following them as they move. Look: the "X-Ray
Mirror" reel QK sent on 26 December. Branch `claude/live-skeleton-be42b6`, based on `880283f1` (v338). Not pushed, not
deployed, cache version not changed. Now follows brief version 2.

## Brief version 2: what was added

- **Reference.** Hashem Al-Ghaili's X-Ray Mirror (revision `ffc9ead`) was read, not run, and nothing was copied from it: no code, models, face tracker or settings. The same ideas were already here: each bone spans two tracked joints, the drawing is pinned to where the tracker saw the body in the picture, light smoothing, and letting go quickly. Its MIT notice is not needed because no code is reused. Its BodyParts3D files (its README says CC BY-SA 2.1 Japan) are not in the app.
- **QK's own bones.** `models/skeleton/manifest.json` records them as BodyParts3D 4.0 from the database's own site under CC BY 4.0, with the credit line and the simplification noted. This was checked against the project's records only. The licence page was not opened again today.
- **Focus, optional, in Injury Rehab.** The same button offers Focus: a soft round window on the chosen joint and side. It follows the joint, fades near the edge of the picture, and goes when the joint is not seen. In a range check it uses the side picked there; in a set it uses the plan's area and injured side. With no side chosen it is not offered, except for the back. There is none for the neck, wrist or hand.
- **Hold to compare, optional, on the set summary.** Holding a button pauses the set's own recording and lays the bones on that same picture. Letting go removes them. No new page. It needs the recording, so it is not offered when none was made. The recording has the plain lines drawn in it, so they show both ways.
- **Unplanned movement.** A made-up body side-steps, stops dead halfway down a squat, reverses, turns and walks out. The bones stay within 12% of trunk length of the true leg joints (10% at the stop) in 19 of 20 frames, typically rest within 3% after the stop, and are gone after the exit. This is a calculation, not a person.
- **QK's filming steps:** `QK-FILMING-STEPS.md`. No real-phone clip exists yet, so the brief's first acceptance test is **not met**.

## What a member sees

- Skull, neck, spine, ribs, shoulders, arms, hands, pelvis, legs and feet over their own body. The camera picture stays visible.
- One button on the picture: Skeleton, Muscles (the exercise's own target muscles, in copper), Focus (rehab), Body layer off. Bone names were removed on 27 December, at QK's request, to leave the body clear.
- Each department opens its own way until the person picks another view there (27 December): a workout lights the working muscles, a rehab check looks at the injured joint (the whole skeleton if no side is chosen, or if the set works another part), and the Performance Lab shows the skeleton.
- "On this phone only" and "Illustrative anatomy" sit under the picture. The "Live, points, fps" line goes once the person is found.
- The label "Illustrative anatomy". In rehab the limb being checked is a little brighter.
- The plain stick lines, joint dots, angle arcs, wrist and hip trails and the small spinning figure are hidden while it is on.
- It draws at the screen's own pixels, up to 2560 on the long side. It cannot be sharper than the phone's screen, and the camera picture behind it stays at the camera's own quality.

## Where it works

| Place | Camera | Live | Replay | State |
|---|---|---|---|---|
| Workout sets | front or back | yes | no | On |
| Injury Rehab: sets and range checks | front or back | yes | no | On |
| Performance Lab: walking, running, sprint | web camera | yes | no | On |
| Performance Lab: jump, landing, single-leg squat, bowling, combine tests | web camera | yes | no | On |
| Any timed Performance Lab test inside the iPhone app | the native slow-motion camera | yes, needs iOS 17 | no | On since 26 December, at QK's request, to try on their iPhone. **Not tried on a phone yet** |
| Set summary | the set's own recording | no | yes, while the button is held | On |
| Body scan | any | no | no | Not a live-layer screen |

Important: inside the iPhone app, timed Performance Lab tests use the slow-motion camera. That one has its own switch
(`native`). If it misbehaves on the phone, turn that one off and the rest stays on.

The first four switches started off. QK asked directly on 26 December for the skeleton to be there when the camera opens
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

- New: `live-skeleton` 63, `live-skeleton-ui` 68, `live-skeleton-native` 16 checks. Browser: `tests/live-skeleton-ui.cjs` (made-up body, fake camera).
- The brief's listed suites, Urdu coverage and `prolab` pass in Asia/Dubai and Asia/Karachi.
- Browser: `live-skeleton-ui.cjs` 36 checks in four parts (set 13, trouble 9, places 10, compare 4); `camera-live` 4 and `camera-end-1219` 8, all passing with the skeleton on. `video-upload` 12 passed before the version 2 additions and was not run again.
- The two Swift files type-check against the iOS 27.2 SDK with a stand-in for Capacitor. The full Xcode build was not run.
- Not run: the full browser suite (left for the joined build) and anything on a phone.

## Limits

- Hands move as one piece. The tracker gives the wrist and knuckles, not each finger, so fingers do not bend one by one as in the reel. That needs a second tracking model.
- The bones are a reference skeleton sized to the person's limb lengths. They are not that person's own bones.
- Another person of the same size stepping in cannot always be told apart.
- On a very white background the bones look paler.
- The slow-motion version has no skull, hands or feet: Apple's body reader does not give enough points for them.
- "Compare my rep" was optional and is not built.

## Phone check for QK

See `QK-FILMING-STEPS.md`.

## Found on the way, not changed

On phones 360 and 320 wide, "End set" hangs partly off the right edge whenever "Calibrate" is showing. It happens with this layer off too.

## Changed files

New: `js/live-skeleton*.js` (6), `native/ios/LiveSkeletonOverlay.swift` and its copy in `ios/App/App`, `tests/live-skeleton*` (4), `tests/fixtures/live-body.mjs`.
Edited: `js/app.js`, `js/prolab.js`, `js/fastcam.js`, `js/ur-cards-dict.js` (draft Urdu), `css/styles.css`, `sw.js` (file list only), `package.json` (test lists), `FastCameraPlugin.swift` (both copies), the Xcode project, `tests/anatomy-isolation.test.mjs`, `tests/lib/js-strings.mjs`.
