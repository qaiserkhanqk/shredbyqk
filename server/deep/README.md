# Deep analysis server (Modal)

Turns one or two phone videos into **coaching and screening grade** joint-angle estimates, each with an expected
error, plus key events (reps, jump flight time, and for slow-motion sprints foot strike, ground contact time,
overstride and shin angle). The app shows the result to the **coach first** (Performance Lab); the athlete sees only
what the coach approves.

Never call the output "accurate" or "validated" in the app. The only external comparison so far is the
**public-dataset bench test** below, and that is not a validation.

## How it works

| Path | Input | Steps | Machine |
|---|---|---|---|
| **A: two phones** | two videos of the same reps (side-on + front corner) | Sapiens2 2D keypoints (inside RTMDet person boxes) → time sync from movement → calibration from the athlete's own body (or an 8 × 6 checkerboard with 3 cm squares) → triangulation → OpenCap marker augmenter (43 markers) → OpenSim scaling + inverse kinematics | T4 GPU for boxes, L4 GPU for keypoints, CPU for the rest |
| **B: one phone** | one side-on video | SAM 3D Body (MHR skeleton) → OpenSim (same model as `server/body3d`) | L4 GPU, CPU |
| **Combined** | both | each angle weighted by how much each path can be trusted for it (camera view, plane of movement, tracking); angles too uncertain to show are **left out**, so no Performance Lab rule can fire on them | CPU |

Uncertainty levels: expected error ≤ 6° "steady", ≤ 10° "rough", above that hidden. Turning (transverse) angles
from one camera are always hidden. No forces are estimated.

Code: `deep/` (pipeline, geometry, fusion, events, uploads, security), `modal_app.py` (images, GPU classes, API,
clean-up job, self-test, bench). App side: `js/deep*.js`, `js/perflab.js` (report), `js/perflab-rules.js`
(sprint rules, "what it means" lines), `js/coach-perflab.js` (uncertainty in the coach view).

## Deploy

```bash
cd server/deep && ~/.local/bin/modal deploy modal_app.py
```

Needs, in Modal: a payment method on the account (in place, with a US$30 monthly limit), the secret `shred-deep` (`DEEP_ACCESS_KEYS`, comma-separated test keys) and the secret `shred-hf`
(`HF_TOKEN`, a Hugging Face token whose account has accepted the SAM 3D Body licence). Both secrets exist.

Deployed: `https://qaiserkhanqk525--shred-deep.us-east.modal.run` (`/health` answers; calls without a key get 401). To switch the app on, set `feature: true` and that
`endpoint` in `js/deep-config.js`, then enter the test key in Settings → Deep analysis key (test) on each test phone.

Self-test (CPU only, real OpenSim and the real augmenter, about a minute):

```bash
cd server/deep && DEEP_CPU_ONLY=1 ~/.local/bin/modal run modal_app.py::selftest
```

## API (header `x-shred-key` on every call)

| Call | Does |
|---|---|
| `GET /health` | up or not |
| `POST /uploads` `{size, type, sha256}` | starts a resumable upload → `{id, chunk}` |
| `GET /uploads/{id}` | bytes received so far (to resume) |
| `PUT /uploads/{id}?offset=N` (body: bytes) | adds a chunk; 409 if `N` isn't what the server has |
| `DELETE /uploads/{id}` | throws an unfinished upload away |
| `POST /jobs` `{uploads:[{id,startS,endS}], preset, arm, heightCm, massKg, board, consent}` | checks consent and limits, starts the analysis → `{id}` |
| `GET /jobs/{id}` | `{status, step, progress}` then `{status:'done', result}` or `{status:'failed', error}` |
| `DELETE /jobs/{id}` | forgets the result (the app does this once it has it) |
| `POST /pairing` `{assessmentId, athleteId}` | two-phone pairing code for one assessment and one athlete, valid 10 minutes; 503 until the secret below exists |
| `POST /jobs` with `pairing:{assessmentId, athleteId, code, views, timing}` | a paired two-phone job: the code is checked, then the timing gates decide whether 3D angle rows are kept (labelled as an estimate) or dropped |

### Two-phone pairing (15 Dec 2026, code only: not deployed yet)

`deep/pairing.py` ties a two-phone job to one assessment and one athlete. Codes are HMAC-SHA256, keyed by
`PAIRING_SECRET` from the Modal secret **`shred-pairing`**, which QK creates himself (any random string of 16 characters
or more). Without it `/health` shows `paired: false`, `/pairing` answers 503 and paired jobs are refused; unpaired jobs
are unchanged. The timing thresholds mirror `js/capture-timing.js` (all [J], our judgement). Tests:
`cd server/deep && python3 -m unittest tests.test_pairing` (standard library only) and `node tests/deep-pair.test.mjs`
(the phone's job body read by the server's own check). The phone side is `js/deep-pair.js`, behind the `pairCapture`
switch (off). It goes live with the next `modal deploy` after QK has created the secret.

## Frame timing (deep-timing/2, 17 Dec 2026, code only: not deployed yet)

`deep/video.py` times every frame from the decoder's own presentation timestamp (exact PTS × time base with PyAV
when installed, else OpenCV's per-frame position in ms), never from `frame index / nominal fps`. Each upload keeps
three clocks: source time (container), media time (from the first frame, what trims use) and capture time (media ×
slow-motion scale, only when metadata or the phone states the filming rate). Repeated pictures are dropped, frames are
never invented, and the rate is measured from the real pictures.

- New optional request fields: `uploads[].captureFps` (the rate the phone filmed at) and `framePolicy`
  (`truncate`, default, keeps the old behaviour but says so; `segments` reads up to 4 overlapping 1200-frame windows;
  `reject` refuses a clip longer than the cap). Old clients send neither and keep working.
- New result field `info.timing` = `{version, views[], fineTiming, truncated}`; each view has requested, verified,
  nominal and container rates, unique and duplicate frames, gap sizes, clock mapping and its certainty, requested,
  selected and processed windows (source and capture time), frame cap and truncation reason. Nothing old is removed.
- Ground contact, flight and jump timings are withheld when the measured rate is under the event's need (120 Hz for
  sprint, kick and bowling), when the clock is uncertain, or when a dropped-frame gap falls inside the event. Reps
  that run into a truncated end move to `events.clippedReps`.
- **Deploy step for QK (not done):** add `av` (PyAV) to the pose, keypoint and SAM images' pip lists, redeploy, then
  check one real iPhone 240 fps and one slow-motion file with `python3 -m tools.validation.timestamps --video …`.
  Until then the server uses OpenCV's millisecond positions (`mapping.certainty = decoder-ms`).
- Reproduce the old defect locally: `python3 -m tools.timing_repro` (from `server/deep`). Tests:
  `python3 -m unittest tests.test_video_timing tests.test_timing_events`.

## Privacy

- **Consent first.** The phone sends nothing without the Performance Lab consent (adult, or a parent's for under-18s)
  plus this feature's own consent line. The server checks the consent block again (`deep/security.py`): consent
  version, age ≥ 8, a parent's consent under 18.
- **Videos are deleted after processing**, in a `finally` block, whether the job worked or not, unless the athlete
  ticked "keep my videos" (7, 30 or 90 days). A daily clean-up (`sweep`, 03:17 UTC) removes anything left over and
  anything past its keep date. Results are forgotten after 7 days, or as soon as the app has collected them.
- **Access key.** Every call needs a test key (stored on the phone only), so strangers can't use the server or run
  up the bill. Limits per key: 6 jobs an hour, 15 a day; 40 a day across all keys; 150 MB per video.
- **Nothing personal in logs.** A failed job logs only the error type, never the video or the request.
- **Later: Supabase in between.** The phone talks to Modal directly in test mode. The upload protocol is small on
  purpose so a Supabase Storage bucket (signed, resumable TUS uploads) can replace `/uploads` later, and a Supabase
  Edge Function can start jobs with the signed-in user instead of a test key.

## Phone side (Pakistan mobile data)

Clips are trimmed to at most 20 s. Normal-speed clips over 25 MB are re-recorded at 720p on the phone first;
slow-motion clips are never re-recorded (they'd lose frames). Uploads go in 4 MB pieces and pick up where they
stopped after a dropped connection (tested against a fake server that drops every other piece).

## Keypoint front-end bake-off (SynthPose, Sapiens2 vs HRNet)

Front-ends live in `deep/frontends.py`. Since 12 Dec 2026 live jobs use **Sapiens2** (QK's decision: HRNet's
COCO-WholeBody training labels are non-commercial). HRNet and SynthPose run only in the bench and bake-off; the
server refuses them for live jobs. `DEEP_KEYPOINTS=sapiens2-1b` picks the larger Sapiens2 model.
Licences: see LICENCES.md (SynthPose's training data is non-commercial; Sapiens2 has use limits).

1. Pull only the needed trials out of OpenCap's zip (standard library, no unpacking of the whole 19 GB):
   `python3 -I tools/opencap_extract.py ~/Downloads/LabValidation_withVideos.zip ~/shred-eval-data/opencap --cams 1,3 --per-activity 1`
2. Upload them: `~/.local/bin/modal volume put shred-deep-bench ~/shred-eval-data/opencap /opencap`
3. One trial first (prints its cost and the estimate): `~/.local/bin/modal run modal_app.py::bakeoff`
4. The rest, refused if the estimate is over US$10: `~/.local/bin/modal run modal_app.py::bakeoff --no-first-only`
   Results: `bench/bakeoff-summary.json` (committed) and `bench/bakeoff-results.json` (per-sample, not committed).
   Write-up: `docs/pose-frontend-bakeoff.md`.

GPU check without the dataset: `modal run modal_app.py::smoke_clip` then `modal run modal_app.py::smoke_frontends`.

## Cost per video

**Measured** (Modal billing report, 11 Dec 2026): a one-phone job on a 4 s, 30 fps test clip (keypoints on a T4,
SAM 3D Body on an L4, OpenSim on CPU), from cold, cost **US$0.046** (T4 $0.019, L4 $0.019, CPU and memory $0.008).
Timings: keypoints 36 s, 3D body 83 s, whole job 137 s, each including a cold start (and the first download of the
weights). About half of each GPU charge is start-up and the 60 s the container stays warm afterwards, so a second
video soon after costs less, and a 15 s clip costs more (keypoints and 3D body scale with the number of frames).

Estimate for a real 15 s two-phone + one-phone job: about **US$0.08–0.15** cold, less warm. On US$30 a month that is
roughly 200–350 videos. The smoke test can be rerun at any time (no personal data: it uses an example image from the
SAM 3D Body repository): `cd server/deep && ~/.local/bin/modal run modal_app.py::smoke`.

## Public-dataset bench test

`modal run modal_app.py::bench` pulls a few participants from OpenCap's lab recordings (marker-based motion capture
as the reference) into a Modal volume (never onto the Mac), runs path A, path B and the combination on each trial,
and writes `bench/RESULTS.md` (MAE, RMSE, Bland–Altman bias and 95% limits per joint and plane). Label it a
**public-dataset bench test**, not a validation.

Status: not run yet. The saved SimTK link returns SimTK's "Please agree to license" page to anything without the
browser's login session, so a server can't use it (see the hand-over notes for the options).
