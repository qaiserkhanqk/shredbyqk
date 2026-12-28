# Server 3D analysis (Tier B)

One phone video goes in. You get back joint-angle curves and a summary, using the same field names as the app's
two-camera lab (`js/lab3d.js`). This is the commercially clean stack from
`RESEARCH-3D-BIOMECH-2026-12-10.md`: **Meta SAM 3D Body + MHR + OpenSim**. Licences: [LICENCES.md](LICENCES.md).

**Status: built and tested with the GPU model and OpenSim stood in for. Not deployed. Never run on a GPU.**
The results are estimates (coaching and screening grade). Nothing here has been checked against lab motion capture.

## How it works

1. **Upload.** The app sends the side-on video. The server stores it in a private temporary file.
2. **Frames.** OpenCV reads the video at 30 frames a second (`BODY3D_HZ`). The video file is then **deleted at once**
   (`BODY3D_RETENTION_SECONDS=0`, the default). The frames stay in memory only.
3. **One person.** The person detector finds people in each frame. The largest person at the start is the athlete,
   and the tracker follows them by overlap. It never jumps to a bystander. (`body3d/tracking.py`)
4. **3D body.** SAM 3D Body runs on that person's box. It returns 70 "MHR70" keypoints in metres. (`body3d/model.py`)
5. **Smoothing.** Gaps up to 0.5 s are filled. Then a zero-lag 4th-order Butterworth filter is applied: 6 Hz for
   squats, 12 Hz for sprints, kicks and bowling. (`body3d/smoothing.py`)
6. **Markers.** Keypoints become OpenCap's OpenPose-style markers (Neck, RHip, RKnee and so on, plus midHip) in
   OpenSim axes, corrected for phone tilt (`pitchDeg`). They are written to a `.trc` file. (`body3d/markers.py`)
7. **OpenSim.** The LaiUhlrich2022 full-body model (OpenCap's modified Rajagopal 2016) is scaled to the athlete.
   It uses their height and mass and the 0.5 s where the knees are straightest. Then inverse kinematics runs over
   the whole clip, the same way opencap-core does it. (`body3d/ik.py`)
8. **Report.** Knee, hip and elbow bend, hip in/out and turn, ankle bend, hip–shoulder separation (lumbar rotation),
   trunk lean and side-bend. You get min, max, range and the value at the key moment (deepest point or ball
   release), left/right differences, flags and notes. (`body3d/report.py`)

Every working file (the `.trc`, the scaled model, the `.mot`) is in a temporary folder that is removed when the
job ends. Results stay in memory for 1 hour (`BODY3D_RESULT_TTL_SECONDS`), or until the app deletes them.

## API

All `/body3d/jobs` calls need `Authorization: Bearer <Supabase access token>`. This is the app's sign-in, the
same check as `tools/food-vision-server.mjs`. Without `SUPABASE_URL` and `SUPABASE_ANON_KEY`, the server refuses
every job. (For local wiring only, `BODY3D_DEV_NO_AUTH=1` lets requests through without sign-in.)

Performance Lab club tests: with `BODY3D_PERFLAB_WRITE=1` and `SUPABASE_SERVICE_ROLE_KEY` set (environment only), a job
sent with `perfAthlete=<athlete id>` is saved for the club coach through the database function
`perf_server_add_test` (`supabase/migrations/20261211_perflab_server.sql`), which re-checks club membership and
consent for the signed-in user. The job then returns only `testId`, never the result. Off by default; without the
flag the result comes back to the app as before. Code: `body3d/perflab.py`; tests: `tests/test_perflab_write.py`.

| Call | Body | Answer |
|---|---|---|
| `POST /body3d/jobs?preset=squat&heightCm=178&massKg=75&pitchDeg=0&arm=R` (optional `thighM`, `shankM`, `upperArmM`, `forearmM`: LiDAR-measured lengths in metres) | the raw video, `Content-Type: video/mp4` or `video/quicktime` | `202 {"id","status":"queued"}` |
| `GET /body3d/jobs/<id>` | | `{"id","status":"queued|running|done|failed","progress","result"?,"error"?}` |
| `DELETE /body3d/jobs/<id>` | | forgets the result now |
| `GET /body3d/health` | | `{"ok","model","queue"}` |

`result` contains:
- `engine`: the name shown in the app
- `summary`: `preset`, `key`, `rows[{k,name,min,max,range,at}]`, `asym`, `flags`, `notes`
- `series`: a time `t` plus one array per field
- `info`: `frames`, `hz`, `duration`, `trackedFraction`, `scaledFrom` (`lidar` when the phone's measured leg length
  rescaled the markers before OpenSim scaling, else `height`), `legScale`

Presets are the lab's: `squat`, `bowling`, `sprint`, `kick` and `other`.

**Limits:**

| Setting | Default |
|---|---|
| Upload size (`BODY3D_MAX_BYTES`) | 80 MB |
| Clip length (`BODY3D_MAX_SECONDS`) | 20 s |
| Analyses per user per hour (`BODY3D_JOBS_PER_HOUR`) | 6; more gets 429 |
| Queued jobs (`BODY3D_MAX_QUEUE`) | 20; more gets 503 + Retry-After |
| Time per job (`BODY3D_JOB_TIMEOUT`) | 600 s |

A user who asks for someone else's job gets 404.

**Logging.** The server logs only the method, the route template (`/body3d/jobs/:id`), job ids, states and timings.
It never logs the query, headers, body, file names or results. A test checks this.

## Run the tests (no GPU, no OpenSim needed)

```sh
cd server/body3d
python3.11 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m unittest discover -s tests -t .      # 18 tests; the 3 video ones need ffmpeg
```

The `opensim` Python package comes only from conda, so on a Mac without conda the tests use a stand-in
(`tests/fake_opensim`). The stand-in records the calls, writes a real `.mot` file and works the angles out
geometrically from the `.trc`. The tests therefore check the file round trip, the scaling window, the call
sequence and the angle mapping. They do **not** check OpenSim's own fitting. That is check 3 below, on the server.
SAM 3D Body is replaced by fixture keypoints of a synthetic squat with known angles (`body3d/fixtures.py`).

## Deploy (what QK must do)

1. **Hugging Face access.** With a company Hugging Face account, open
   https://huggingface.co/facebook/sam-3d-body-dinov3, accept the SAM Licence form and wait for approval. Then make
   a read token (Settings → Access Tokens). The weights can't be downloaded without this, so they are not in the repo.
2. **A GPU host** with the NVIDIA container toolkit. An NVIDIA L4 (24 GB) is enough; A10G (24 GB) also works.
   Choose a region your lawyer approves for health-adjacent video. UAE data residency is an open question.
3. **Build and start:**
   ```sh
   docker build -t shred-body3d server/body3d
   docker run --gpus all -p 8790:8790 -v body3d-models:/models \
     -e HF_TOKEN=<read token> -e SUPABASE_URL=https://<project>.supabase.co -e SUPABASE_ANON_KEY=<anon key> \
     -e ALLOW_ORIGIN=<the app's origin> shred-body3d
   ```
   The first start downloads about 4 GB of weights into the `/models` volume. After that, `HF_TOKEN` can be removed.
4. **HTTPS in front.** Use a load balancer or Caddy/nginx with a certificate. Keep upload limits at 80 MB or more.
5. **Check on the server before switching on in the app:**
   1. `curl https://<host>/body3d/health`
   2. Run the unit tests inside the container, with the real `opensim` installed:
      `docker run --rm shred-body3d python -c "import opensim; print(opensim.__version__)"`
   3. Upload a 5 s side-on squat clip (yours, with consent) and check the knee curve looks right. Then run
      Shred's bench test on the OpenCap public dataset (research plan, section 6) **before** any accuracy wording.
6. **App.** Set `SERVER3D_CONFIG.endpoint` in `js/server3d.js` to `https://<host>/body3d/jobs` and
   `SERVER3D_CONFIG.feature` to `true`. Also turn on the app's Supabase sign-in (`js/cloud-config.js`).
7. **Privacy policy and consent.** Add the upload to the privacy policy (what is sent, where, deleted after reading,
   results kept 1 hour). Run the app wording through compliance-checker.

## Cost estimate (not measured: no GPU run yet)

| Item | Estimate |
|---|---|
| A 10 s clip at 30 Hz | 300 frames |
| ViTDet-H detection + SAM 3D Body body-only inference | about 0.3–0.5 s per frame on an L4 → about 2–3 min of GPU |
| OpenSim scale + IK | about 10–30 s of CPU |
| GPU rent | L4 about US$0.45–0.85/h; A10G (AWS g5.xlarge) about US$1.0/h |
| **Per video** | **about US$0.02–0.05** of GPU time |
| Always-on GPU, used or not | about US$330–730 a month |

Use a scale-to-zero GPU service (for example RunPod Serverless or Modal) until there is steady demand. Each cold
start then adds 1–2 minutes to load the model.

**Cheaper per video:**
- Analyse squats at 15 Hz (`BODY3D_HZ=15`).
- Use `BODY3D_DETECTOR=none` (no detector pass; also removes the CC BY-SA weights).

## Known limits

- Knee valgus and shoulder rotation aren't produced: the model's knee is a hinge. Hip in/out is shown instead.
- Trunk lean and side-bend depend on the phone's tilt. The app can send `pitchDeg` from the gravity sensor; it
  doesn't yet (it sends 0).
- Hip bend here is the thigh against the pelvis. The two-camera lab measures the thigh against the trunk.
- Results are in memory: a restart loses jobs that haven't finished, and the app shows "try again".
