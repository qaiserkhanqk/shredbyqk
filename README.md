# Shred by QK

An AI coaching app with QK's avatar. It watches each client's form through the phone camera, speaks corrections in real time, counts reps, detects fatigue, screens posture and keeps clients accountable.

All video is processed **on the phone** (MediaPipe Pose) and nothing is uploaded. This matters for privacy and GDPR, and it means there are no server costs per minute of video.

## Features
- **84 exercises for every muscle group:** chest, back, shoulders, biceps, triceps, forearms, quads, hamstrings, glutes, calves, core and full body. Search them, or filter by muscle.
  - **66 have a live camera form check**, built on 20 movement patterns: squat, hinge, lunge, hip thrust, bench and press, push-up, dip, fly, row, vertical pull, curl, triceps extension, raises, calf raise, crunch, leg raise, leg extension, leg curl and plank hold.
  - **18 are voice-coached for tempo** (twists, carries, wrist curls and similar). A phone camera can't judge these reliably, so the app says so instead of showing a fake form score.
- **Live form check:**
  - Joint angles are drawn on the client's body.
  - Corrections are spoken by the coach, with rep counting.
  - Tempo, rep-speed loss and reps-in-reserve are tracked, and the set can be recorded and played back.
  - Clients can also upload a video they filmed earlier.
- **Motion tracking.** Live movement trail of the hips or bar, range of motion per rep, partial-rep and bar-path-drift detection.
- **Gait analysis.** Record 10 seconds of walking or running on the live camera, or upload a video. You get:
  - cadence, stance time, step length, knee bend, hip extension and trunk lean
  - left/right symmetry
  - pelvic drop and knee alignment (front view)
  - overstriding (running)
  - a knee-angle chart through one stride against the typical range
  - findings, each with fixes
- **Bar speed (velocity-based training):** m/s per rep, speed loss in the set, training zone, and estimated 1-rep max from your load–speed profile. Tap a 45 cm plate to calibrate.
- **Jump test:** jump height from time in the air, precision shown for your frame rate, and day-to-day readiness against your own baseline.
- **Single-leg squat knee test:** knee drift per leg (frontal plane projection angle), hip drop, and left/right difference.
- **Guided two-view posture screen:** front and side photos merged into one report.
- **Accuracy:** 3 model sizes (precise model for uploads and tests), 60 fps capture for tests, and a recording-quality score that blocks results from bad recordings.
- **Diagnostics:** export any session (body points only, no video) and replay it on a computer to find bugs. See [TESTING.md](TESTING.md).
- **Rehab programmes:** 18 named injuries and pain conditions, plus camera movement-check programmes for the knee, shoulder, ankle and hip:
  - lower back, neck
  - frozen shoulder, rotator cuff, tennis and golfer's elbow
  - hip, knee osteoarthritis, kneecap pain, jumper's knee, ACL, PCL, meniscus
  - hamstring, Achilles, ankle sprain, heel pain, shin splints

  Flow: safety check → questions about the pain → (if the person doesn't know what's wrong) a camera movement check that measures and compares sides, never naming a condition → a written plan → exercises with check-ins. Each programme has:
  - a red-flag safety screen with emergency guidance for the person's region (UAE 998, UK 999, US 911)
  - an assessment that grades how easily the pain flares (irritability) and sets the starting dose, pain limit and sessions a week
  - phased programmes passed on measured criteria: the injured side's own results, 3 separate days with next-morning checks, and for ACL at least 9 months since surgery or injury
  - pain traffic lights, with a physio review advised and progression paused after 2 flare-ups in a row
  - measurements: phone on the limb (the phone's motion sensor used as an inclinometer; offered first for knee, ankle and shoulder angles), or the camera (range of motion, hop test with left/right symmetry, calf-raise and sit-to-stand counts). Every angle test is done 3 times; the camera rejects recordings where the limb isn't side-on (3D body points) and flags tries that disagree. A change only counts as progress when it's bigger than the measurement error (`js/assess.js` MEASURE_ERROR)
  - strength checks without equipment (single-leg sit-to-stand, single-leg bridge, side plank, calf raises, arm hold), compared side to side; clinicians can add handheld dynamometer readings
  - an overall rating each week: SANE (% of normal) and, after the first week, a global rating of change. Licensed questionnaires (KOOS, ODI, QuickDASH) are not built in until a licence is confirmed
  - weekly check-ins (warning signs rechecked, function re-rated) and a programme log
  - clinician mode: a physio unlocks it on the patient's phone with their own PIN to confirm a diagnosis, set the phase, dose and pain limit, require approval for phase changes, enter dynamometer readings, and compare their goniometer with the app's reading for that patient (no study collection or export until consent and ethics approval exist); every change is logged under their name
  - a shareable progress report (text or PDF) for the physio

  Wording rule: never call it a clinic, care plan, treatment or patient file (UAE health-facility advertising and medical-device risk; compliance review 2026-11-27).

  It supports rehab and doesn't diagnose; content must be signed off by a physio before launch.
- **Cycle tracking (prototype, off by default).** Log periods, spotting and optional symptoms; a transparent next-period range from your own history; explainable personal patterns; optional reminders; encrypted on the device. Not clinically validated, not contraception. See **[CYCLE.md](CYCLE.md)**.
- **Demo modes.** A simulated athlete (hip thrust) and walker run through the real engine, so you can show clients how it works without a camera.
- **Body scan.** Shows a posture picture with joint angles and asymmetries, plus fixes, and gives body fat by the US Navy method. Readings from a smart scale or InBody can be logged.
- **Accountability.** Training plan (implementation intention), plan-aware streak, weekly goal and supportive nudges.
- **Progress.** Body-fat trend, recurring form faults and session history.

The reasoning and references for every rule are in **[SCIENCE.md](SCIENCE.md)**.

## Go live on GitHub Pages (free)
1. Create a GitHub repo and push this folder to `main`.
2. In the repo, go to Settings → Pages and set Source to **GitHub Actions**.
3. The included workflow (`.github/workflows/pages.yml`) runs the tests and publishes the app at `https://<you>.github.io/<repo>/`.
4. Open that link on your phone and use Share → **Add to Home Screen**. It then opens full-screen like an app and works offline at the gym.

## Run it locally
Camera access needs `https` or `localhost`.

```bash
npm start
```

Then open http://localhost:8080. To test on a phone, deploy the folder to any static host, such as Netlify, Vercel or Cloudflare Pages. It is a plain static site with no build step.

```bash
npm test
```

This simulates a full hip-thrust set (checks the coach's cueing logic) and a walker with a known hip restriction (checks the gait analysis).

## Make the avatar really QK
1. **Face:** Coach → Profile & coach settings → upload QK's photo.
2. **Voice, best option:** QK records each cue once as an MP3 named after its id (for example `ht_feet_far.mp3`), saves it in `audio/cues/`, and adds the id to `audio/cues/manifest.json`. The app plays QK's real voice and falls back to synthetic speech for anything not recorded. All cue ids are in `js/exercises.js` and `js/feedback.js`.
3. **Voice, cloned:** set `CONFIG.ttsEndpoint` in `js/coach.js` to your own server route that calls ElevenLabs or a similar service with QK's cloned voice. Keep the API key on the server.
4. **Video avatar (later):** a talking-head video of QK, using HeyGen **LiveAvatar** (the older Interactive Avatar SDK was retired on 31 March 2026) or pre-rendered clips.

## Code map
| File | Job |
|---|---|
| `js/pose.js` | Loads the on-device pose model and draws the skeleton |
| `js/angles.js` | Joint-angle geometry, side and view detection, smoothing |
| `js/exercises.js` | 20 movement patterns: metrics, fault rules, rep/tempo/velocity engine |
| `js/library.js` | 84 exercises mapped to patterns, muscles and equipment |
| `js/feedback.js` | Motor-learning feedback scheduler: what to say and when to stay quiet |
| `js/coach.js` | Avatar plus voice: recorded clip, then cloned TTS, then device voice |
| `js/motion.js` | Movement trails, range of motion per rep, bar-path drift |
| `js/gait.js` | Gait events, gait metrics, symmetry, findings, simulated walker |
| `js/demo.js` | Demo athletes that feed the real camera pipeline |
| `js/bodyscan.js` | Posture screen and body-fat calculation |
| `js/store.js` | Local storage (replace with a backend for the coach dashboard) |
| `js/cycle/*` | Cycle tracking prototype: model, estimate, patterns, reminders, wearables, encrypted store, evaluation harness (see [CYCLE.md](CYCLE.md)) |
