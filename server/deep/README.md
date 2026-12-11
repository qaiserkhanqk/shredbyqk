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
| **A: two phones** | two videos of the same reps (side-on + front corner) | HRNet-W48 2D keypoints (MMPose, with RTMDet person boxes) → time sync from movement → calibration from the athlete's own body (or an 8 × 6 checkerboard with 3 cm squares) → triangulation → OpenCap marker augmenter (43 markers) → OpenSim scaling + inverse kinematics | T4 GPU for keypoints, CPU for the rest |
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

Needs, in Modal: a **payment method on the account** (Modal refuses GPU functions without one, even on the free
US$30 a month), the secret `shred-deep` (`DEEP_ACCESS_KEYS`, comma-separated test keys) and the secret `shred-hf`
(`HF_TOKEN`, a Hugging Face token whose account has accepted the SAM 3D Body licence). Both secrets exist.

The address is `https://<workspace>--shred-deep.modal.run`. To switch the app on, set `feature: true` and that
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

## Cost per video

To be filled in from the Modal dashboard after the first real jobs (Modal won't run GPU functions yet; see Deploy).
Estimate from Modal's list prices (T4 about US$0.59 an hour, L4 about US$0.80 an hour, CPU about US$0.05 per core-hour):
a 15 s, 30 fps two-phone job is roughly 1–2 GPU-minutes of keypoints plus 2–3 CPU-minutes of OpenSim, so about
**US$0.03–0.06**; adding the one-phone path adds about 1–2 L4-minutes (**about US$0.02–0.03**). The first job after
a quiet spell also pays a cold start (models loading) of about a minute. On US$30 a month that is several hundred
videos. Measured numbers replace these once jobs have run.

## Public-dataset bench test

`modal run modal_app.py::bench` pulls a few participants from OpenCap's lab recordings (marker-based motion capture
as the reference) into a Modal volume (never onto the Mac), runs path A, path B and the combination on each trial,
and writes `bench/RESULTS.md` (MAE, RMSE, Bland–Altman bias and 95% limits per joint and plane). Label it a
**public-dataset bench test**, not a validation.

Status: not run yet. The SimTK download needs a logged-in session that has accepted the dataset licence, so the
saved link can't be used by a server (see the hand-over notes for the options).
