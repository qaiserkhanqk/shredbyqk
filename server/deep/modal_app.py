"""Shred Deep analysis on Modal.

Deploy:   cd server/deep && ~/.local/bin/modal deploy modal_app.py
Selftest: cd server/deep && ~/.local/bin/modal run modal_app.py::selftest      (unit tests on the CPU image)

Functions and hardware (chosen per job, so the GPU only runs while a network runs):
  api        web endpoint (uploads, jobs)            CPU, 1 container, scales to zero
  detect     RTMDet person boxes + tracking          T4 GPU     (live jobs: both paths)
  keypoints  Sapiens2 2D keypoints in those boxes    L4 GPU     (live jobs; needs the Hugging Face token)
  pose2d     HRNet 2D keypoints + boxes              T4 GPU     (bench and bake-off only: non-commercial labels)
  body3d     SAM 3D Body 3D keypoints                L4 GPU     (path B; needs the Hugging Face token)
  process    calibration, triangulation, augmenter,  CPU x2
             OpenSim, combining, events
  sweep      daily clean-up of abandoned/expired uploads   CPU
Secrets: `shred-deep` (DEEP_ACCESS_KEYS), `shred-hf` (HF_TOKEN for the SAM 3D Body and Sapiens2 weights).
"""
import os
import time

import modal

HERE = os.path.dirname(os.path.abspath(__file__))
BODY3D = os.path.join(HERE, "..", "body3d", "body3d")
OPENCAP = "e5d29f12e725a2e14e6e4e85617834685f738753"  # stanfordnmbl/opencap-core, Apache-2.0
SAM3D = "b5c765a0d89d789985e186d396315e7590887b94"    # facebookresearch/sam-3d-body, SAM Licence

app = modal.App("shred-deep")
data = modal.Volume.from_name("shred-deep-data", create_if_missing=True)        # uploads (deleted after use)
weights = modal.Volume.from_name("shred-deep-weights", create_if_missing=True)  # model caches, no personal data
jobs = modal.Dict.from_name("shred-deep-jobs", create_if_missing=True)
counts = modal.Dict.from_name("shred-deep-counts", create_if_missing=True)
bench_vol = modal.Volume.from_name("shred-deep-bench", create_if_missing=True)  # public OpenCap recordings only
keys = modal.Secret.from_name("shred-deep")
try:
    hf = [modal.Secret.from_name("shred-hf")]
except Exception:  # noqa: BLE001
    hf = []
# Two-phone pairing codes (deep/pairing.py): QK creates the secret `shred-pairing` (PAIRING_SECRET) himself. Without it
# paired jobs are refused and everything else works as before.
try:
    pairing_secret = [modal.Secret.from_name("shred-pairing")]
except Exception:  # noqa: BLE001
    pairing_secret = []

LIMITS = {"per_hour": int(os.environ.get("DEEP_JOBS_PER_HOUR", 6)), "per_day": int(os.environ.get("DEEP_JOBS_PER_DAY", 15)),
          "global_per_day": int(os.environ.get("DEEP_GLOBAL_PER_DAY", 40))}
MAX_BYTES, CHUNK = 150 * 1024 * 1024, 4 * 1024 * 1024
RESULT_TTL_S = 7 * 24 * 3600
# DEEP_CPU_ONLY=1 lets the CPU self-test run on an account that cannot use GPUs yet (GPU classes become CPU stubs).
_CPU_ONLY = os.environ.get("DEEP_CPU_ONLY") == "1"


def _src(img, pythonpath="/srv"):
    return (img.env({"PYTHONPATH": pythonpath})
            .add_local_dir(os.path.join(HERE, "deep"), "/srv/deep")
            .add_local_dir(BODY3D, "/srv/body3d"))


web_img = _src(modal.Image.debian_slim(python_version="3.11").pip_install("fastapi[standard]==0.115.12"))

_oc = f"https://raw.githubusercontent.com/stanfordnmbl/opencap-core/{OPENCAP}"
_files = ["opensimPipeline/Models/LaiUhlrich2022.osim", "opensimPipeline/Models/LaiUhlrich2022_markers_augmenter.xml",
          "opensimPipeline/Models/LaiUhlrich2022_markers_openpose.xml", "opensimPipeline/Scaling/Setup_scaling_LaiUhlrich2022.xml",
          "opensimPipeline/Scaling/Setup_scaling_LaiUhlrich2022_openpose.xml", "opensimPipeline/IK/Setup_IK.xml",
          "opensimPipeline/IK/Setup_IK_openpose.xml"]
_aug = [f"MarkerAugmenter/LSTM/v0.3_{p}/{f}" for p in ("lower", "upper")
        for f in ("model.json", "weights.h5", "mean.npy", "std.npy", "metadata.json")]
_cpu_base = (
    modal.Image.micromamba(python_version="3.11")
    .apt_install("curl", "libgl1", "libglib2.0-0")
    .micromamba_install("opensim", "numpy<2", channels=["opensim-org", "conda-forge"])
    .pip_install("tensorflow-cpu==2.15.1", "scipy==1.13.1", "opencv-python-headless==4.10.0.84")
    .run_commands(
        "mkdir -p /assets/opensim /assets/augmenter",
        *[f"curl -fsSL {_oc}/{f} -o /assets/opensim/{os.path.basename(f)}" for f in _files],
        *[f"mkdir -p /assets/augmenter/{os.path.dirname(f).split('MarkerAugmenter/')[1]} && "
          f"curl -fsSL {_oc}/{f} -o /assets/augmenter/{f.split('MarkerAugmenter/')[1]}" for f in _aug],
        f"curl -fsSL {_oc}/LICENSE -o /assets/LICENSE-opencap-core",
        "python -c \"import opensim; print('opensim', opensim.__version__)\"",
    )
)
cpu_img = _src(_cpu_base)

pose_img = _src(
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("libgl1", "libglib2.0-0", "git")
    .pip_install("torch==2.1.2", "torchvision==0.16.2", index_url="https://download.pytorch.org/whl/cu121")
    .pip_install("mmcv==2.1.0", find_links="https://download.openmmlab.com/mmcv/dist/cu121/torch2.1/index.html")
    .pip_install("mmengine==0.10.4", "mmdet==3.2.0", "numpy<2", "opencv-python-headless==4.10.0.84", "scipy==1.13.1",
                 "json_tricks", "munkres", "xtcocotools==1.14.3", "matplotlib", "pillow")
    .pip_install("mmpose==1.3.2", extra_options="--no-deps")
    .env({"TORCH_HOME": "/weights/torch", "MPLBACKEND": "Agg"})
)

sam_img = _src(
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("git", "libgl1", "libglib2.0-0", "libegl1")
    .pip_install("torch==2.5.1", "torchvision==0.20.1", index_url="https://download.pytorch.org/whl/cu124")
    .pip_install("pytorch-lightning==2.5.1", "yacs==0.1.8", "scikit-image==0.25.2", "einops==0.8.1", "timm==1.0.15",
                 "dill==0.4.0", "pandas==2.2.3", "hydra-core==1.3.2", "pyrootutils==1.0.4", "roma==1.5.1",
                 "joblib==1.5.0", "loguru==0.7.3", "optree==0.15.0", "fvcore==0.1.5.post20221221",
                 "huggingface_hub==0.30.2", "omegaconf==2.3.0", "braceexpand==0.1.7", "webdataset==0.2.111",
                 "networkx==3.2.1", "jsonlines==4.0.0", "rich==14.0.0", "appdirs==1.4.4", "trimesh==4.6.8",
                 "numpy==2.2.6", "scipy==1.15.3", "opencv-python-headless==4.11.0.86")
    .run_commands(f"git clone https://github.com/facebookresearch/sam-3d-body.git /opt/sam-3d-body && "
                  f"cd /opt/sam-3d-body && git checkout {SAM3D}")
    .env({"PYTHONPATH": "/srv:/opt/sam-3d-body", "HF_HOME": "/weights/hf", "PYOPENGL_PLATFORM": "egl"}),
    pythonpath="/srv:/opt/sam-3d-body",
)


# Keypoint front-ends (deep/frontends.py) through Hugging Face transformers. Live jobs use Sapiens2 (QK, 12 Dec 2026);
# HRNet and SynthPose are bench-only because of their training-data licences (LICENCES.md).
FRONTEND = os.environ.get("DEEP_KEYPOINTS", "sapiens2")
kp_img = _src(
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("libgl1", "libglib2.0-0")
    .pip_install("torch==2.6.0", "torchvision==0.21.0", index_url="https://download.pytorch.org/whl/cu124")
    .pip_install("transformers==5.27.0", "accelerate==1.10.1", "safetensors", "pillow", "numpy<2.3",
                 "opencv-python-headless==4.11.0.86", "scipy==1.15.3")
    .env({"HF_HOME": "/weights/hf"})
)


def _job_set(jid, **kw):
    cur = jobs.get(jid) or {}
    cur.update(kw, updated=time.time())
    jobs[jid] = cur


# ---------- GPU: 2D keypoints ----------

@app.cls(image=pose_img, gpu=None if _CPU_ONLY else "T4", volumes={"/data": data, "/weights": weights, "/bench": bench_vol}, timeout=900, scaledown_window=60)
class Pose:
    @modal.enter()
    def load(self):
        from deep.models import Pose2D

        self.m = Pose2D()
        weights.commit()

    @modal.method()
    def run(self, path, preset, start_s=0.0, end_s=None, opts=None):
        from deep import video

        data.reload()
        bench_vol.reload()
        out = self.m.video(video.read(path, preset, start_s, end_s, **(opts or {})))
        return {k: (v.tolist() if hasattr(v, "tolist") else v) for k, v in out.items()}


# ---------- GPU: person boxes only (RTMDet), for live jobs ----------

@app.cls(image=pose_img, gpu=None if _CPU_ONLY else "T4", volumes={"/data": data, "/weights": weights}, timeout=900, scaledown_window=60)
class Detect:
    @modal.enter()
    def load(self):
        from deep.models import Boxes

        self.m = Boxes()
        weights.commit()

    @modal.method()
    def run(self, path, preset, start_s=0.0, end_s=None, opts=None):
        from deep import video

        data.reload()
        out = self.m.video(video.read(path, preset, start_s, end_s, **(opts or {})))
        return {k: (v.tolist() if hasattr(v, "tolist") else v) for k, v in out.items()}


# ---------- GPU: keypoint front-ends (Sapiens2 live; SynthPose bench-only) ----------

@app.cls(image=kp_img, gpu=None if _CPU_ONLY else "L4", volumes={"/data": data, "/weights": weights, "/bench": bench_vol},
         secrets=hf, timeout=1800, scaledown_window=60)
class Keypoints:
    frontend: str = modal.parameter(default="sapiens2")

    @modal.enter()
    def load(self):
        import torch

        from deep.frontends import Keypoints2D

        self.m = Keypoints2D(self.frontend, device="cuda" if torch.cuda.is_available() else "cpu")
        weights.commit()

    @modal.method()
    def run(self, path, preset, boxes, start_s=0.0, end_s=None, opts=None):
        """Keypoints inside the person boxes the RTMDet pass (Detect, or Pose on the bench) found for the same frames."""
        from deep import video

        data.reload()
        bench_vol.reload()
        out = self.m.video(video.read(path, preset, start_s, end_s, **(opts or {})), boxes)
        return {k: (v.tolist() if hasattr(v, "tolist") else v) for k, v in out.items()}


def pose_with_frontend(frontend=None, timing=None):
    """pose_fn for live jobs: RTMDet finds and tracks the athlete, then a commercially usable front-end (Sapiens2)
    gives the keypoints. HRNet never runs here; deep.frontends.live_frontend refuses bench-only front-ends."""
    frontend = frontend or FRONTEND
    if frontend not in ("sapiens2", "sapiens2-1b"):  # same list as deep.frontends.LIVE_OK (numpy-free here)
        raise ValueError(f"keypoint front-end {frontend!r} is bench-only")

    def run(path, preset, start_s=0.0, end_s=None, opts=None):
        t0 = time.time()
        c = Detect().run.remote(path, preset, start_s, end_s, opts)
        t1 = time.time()
        out = Keypoints(frontend=frontend).run.remote(path, preset, c["boxes"], start_s, end_s, opts)
        if timing is not None:
            timing["detectS"] = round(t1 - t0, 1)
            timing["keypointsS"] = round(time.time() - t1, 1)
        return out
    return run


# ---------- GPU: SAM 3D Body ----------

@app.cls(image=sam_img, gpu=None if _CPU_ONLY else "L4", volumes={"/data": data, "/weights": weights, "/bench": bench_vol}, secrets=hf, timeout=1200,
         scaledown_window=60)
class Body:
    @modal.enter()
    def load(self):
        from deep.models import Body3D

        self.m = Body3D()
        weights.commit()

    @modal.method()
    def run(self, path, preset, boxes, K, start_s=0.0, end_s=None, opts=None):
        import numpy as np

        from deep import video

        data.reload()
        bench_vol.reload()
        frames = list(video.read(path, preset, start_s, end_s, **(opts or {})))
        b = np.asarray(boxes, float)
        if len(b) != len(frames):
            raise ValueError("frame count changed between passes")
        ts, k70 = self.m.video(frames, b, K)
        return {"ts": ts.tolist(), "k70": k70.tolist()}


# ---------- CPU: the rest ----------

def _boards(paths, metas, focal):
    from deep import geometry as G, video

    out = []
    for p, m, f in zip(paths, metas, focal):
        K = G.intrinsics(m["w"], m["h"], focal_px=f)
        pose = None
        for g in video.first_gray(p):
            pose = G.board_pose(g, K)
            if pose is not None:
                break
        out.append(pose)
    return out


def analyse(job_id, req, paths, pose_fn, body_fn, *, hf_ok):
    """The orchestration, written against plain functions so the selftest can run it without GPUs."""
    import numpy as np

    from deep import geometry as G, pipeline, video

    preset, arm = req.get("preset", "squat"), req.get("arm", "R")
    h = float(req.get("heightCm") or 175) / 100
    m = float(req.get("massKg") or 70)
    ups = req["uploads"]
    metas = [video.meta(p) for p in paths]
    trims = [(u.get("startS", 0.0), u.get("endS")) for u in ups]
    focal = [u.get("focalPx") for u in ups]
    # Frame timing (deep-timing/2): real frame times, repeated pictures, slow-motion mapping and the frame cap, per
    # video. Optional new request fields: uploads[].captureFps (the phone's stated filming rate) and framePolicy
    # ('truncate' default, 'segments', 'reject'). Old clients send neither and get the old behaviour, now reported.
    opts = [{"policy": req.get("framePolicy") if req.get("framePolicy") in video.POLICIES else "truncate",
             "capture_fps": u.get("captureFps")} for u in ups]
    timing = [video.timing_report(p, preset, s, e, **o) for p, (s, e), o in zip(paths, trims, opts)]
    _job_set(job_id, status="running", progress=0.1, step="Finding the athlete in each video")
    cams = []
    for p, (s, e), mt, f, o in zip(paths, trims, metas, focal, opts):
        c = pose_fn(p, preset, s, e, o)
        c = {k: (np.asarray(v, float) if isinstance(v, list) else v) for k, v in c.items()}
        c["focal_px"] = f
        cams.append(c)
    _job_set(job_id, progress=0.4, step="Building the 3D body")
    a = b = None
    errors = []
    if len(paths) == 2:
        boards = _boards(paths, metas, focal) if req.get("board") else None
        try:
            a = pipeline.path_a(cams, height_m=h, mass_kg=m, preset=preset, setup_dir="/assets/opensim",
                                augmenter_dir="/assets/augmenter", boards=boards, offset_prior_s=req.get("offsetPriorS"))
        except Exception as ex:  # noqa: BLE001
            errors.append(f"Two-phone analysis: {ex}")
    if hf_ok and (len(paths) == 1 or req.get("alsoOnePhone", True)):
        _job_set(job_id, progress=0.6, step="Estimating 3D from one video")
        try:
            K = G.intrinsics(cams[0]["w"], cams[0]["h"], focal_px=focal[0])
            r = body_fn(paths[0], preset, cams[0]["boxes"].tolist(), K.tolist(), *trims[0], opts[0])
            b = pipeline.path_b(r["ts"], np.asarray(r["k70"], float), height_m=h, mass_kg=m, preset=preset,
                                setup_dir="/assets/opensim")
        except Exception as ex:  # noqa: BLE001
            errors.append(f"One-phone analysis: {ex}")
    if a is None and b is None:
        raise ValueError(errors[0] if errors else "One-phone analysis isn't switched on yet. Send two videos.")
    _job_set(job_id, progress=0.9, step="Writing the report")
    out = pipeline.combine(a, b, preset=preset, bowl_arm=arm, extra_info={"warnings": errors} if errors else None,
                           timing=timing)
    return out


@app.function(image=cpu_img, cpu=2, memory=4096, timeout=1800, volumes={"/data": data}, secrets=hf)
def process(job_id, req, owner):
    from deep import pairing, uploads

    data.reload()
    keep = (req.get("consent") or {}).get("keepVideo")
    ids = [u["id"] for u in req["uploads"]]
    try:
        paths = [uploads.assemble("/data", i, owner) for i in ids]
        data.commit()
        out = analyse(job_id, req, paths, pose_with_frontend(),
                      lambda *a: Body().run.remote(*a), hf_ok=bool(os.environ.get("HF_TOKEN")))
        out = pairing.withhold(out, req.get("pairing"))  # paired jobs: 3D only when the timing gates passed, labelled
        _job_set(job_id, status="done", progress=1.0, step="Done", result=out)
    except Exception as ex:  # noqa: BLE001  (message only: never the video, never the request body)
        msg = str(ex) if isinstance(ex, (ValueError, uploads.UploadError)) else "The analysis failed. Try again later."
        print(f"job {job_id} failed: {type(ex).__name__}")
        _job_set(job_id, status="failed", error=msg)
    finally:
        for i in ids:
            if keep:
                uploads.mark_keep("/data", i, int(req["consent"].get("keepDays") or 30))
            else:
                uploads.delete("/data", i)
        data.commit()


@app.function(image=web_img, volumes={"/data": data}, schedule=modal.Cron("17 3 * * *"))
def sweep():
    from deep import uploads

    data.reload()
    gone = uploads.sweep("/data")
    data.commit()
    now = time.time()
    for k in list(jobs.keys()):
        j = jobs.get(k) or {}
        if now - j.get("updated", now) > RESULT_TTL_S:
            jobs.pop(k, None)
    print(f"swept {len(gone)} uploads")


# ---------- Web API ----------

@app.function(image=web_img, volumes={"/data": data}, secrets=[keys, *hf, *pairing_secret], max_containers=1, scaledown_window=120)
@modal.concurrent(max_inputs=32)
@modal.asgi_app(label="shred-deep")
def api():
    import secrets as pysecrets

    from fastapi import FastAPI, Header, HTTPException, Request
    from fastapi.middleware.cors import CORSMiddleware

    from deep import pairing, security, uploads

    w = FastAPI(title="Shred Deep analysis", docs_url=None, redoc_url=None, openapi_url=None)
    origins = [o for o in os.environ.get("DEEP_ALLOW_ORIGINS", "capacitor://localhost,http://localhost,https://localhost,"
                                         "http://localhost:8080,http://127.0.0.1:8080").split(",") if o]
    w.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST", "PUT", "DELETE"],
                     allow_headers=["x-shred-key", "content-type"], max_age=600)

    def who(k):
        o = security.key_owner(k, os.environ.get("DEEP_ACCESS_KEYS"))
        if not o:
            raise HTTPException(401, "Access key missing or wrong.")
        return o

    def fail(e):
        raise HTTPException(e.status, str(e))

    @w.get("/health")
    def health():
        return {"ok": True, "paths": {"twoPhone": True, "onePhone": bool(os.environ.get("HF_TOKEN")),
                                      "paired": pairing.usable_secret(os.environ.get(pairing.SECRET_ENV))}, "chunk": CHUNK}

    @w.post("/pairing")
    async def new_pairing(req: Request, x_shred_key: str = Header(None)):
        who(x_shred_key)
        b = await req.json()
        try:
            code = pairing.issue_code(b.get("assessmentId"), b.get("athleteId"), time.time(),
                                      os.environ.get(pairing.SECRET_ENV))
        except ValueError as e:
            raise HTTPException(503 if str(e) == "no-secret" else 400, pairing.REASONS[str(e)])
        return {"code": code, "expiresInS": pairing.CODE_TTL_S}

    @w.post("/uploads")
    async def new_upload(req: Request, x_shred_key: str = Header(None)):
        o = who(x_shred_key)
        b = await req.json()
        try:
            uid = uploads.create("/data", size=b.get("size"), type_=b.get("type"), owner=o, max_bytes=MAX_BYTES,
                                 sha256=b.get("sha256"))
        except uploads.UploadError as e:
            fail(e)
        data.commit()
        return {"id": uid, "chunk": CHUNK, "received": 0}

    @w.get("/uploads/{uid}")
    def upload_status(uid: str, x_shred_key: str = Header(None)):
        o = who(x_shred_key)
        data.reload()
        try:
            return uploads.status("/data", uid, o)
        except uploads.UploadError as e:
            fail(e)

    @w.put("/uploads/{uid}")
    async def upload_chunk(uid: str, offset: int, req: Request, x_shred_key: str = Header(None)):
        o = who(x_shred_key)
        body = await req.body()
        try:
            r = uploads.put("/data", uid, o, offset, body, CHUNK)
        except uploads.UploadError as e:
            fail(e)
        data.commit()
        return r

    @w.delete("/uploads/{uid}")
    def upload_delete(uid: str, x_shred_key: str = Header(None)):
        o = who(x_shred_key)
        data.reload()
        try:
            uploads.status("/data", uid, o)
        except uploads.UploadError as e:
            fail(e)
        uploads.delete("/data", uid)
        data.commit()
        return {"deleted": True}

    @w.post("/jobs", status_code=202)
    async def new_job(req: Request, x_shred_key: str = Header(None)):
        o = who(x_shred_key)
        b = await req.json()
        ok, msg = security.check_consent(b.get("consent"))
        if not ok:
            raise HTTPException(403, msg)
        ups = b.get("uploads") or []
        if not (1 <= len(ups) <= 2):
            raise HTTPException(400, "Send one or two videos.")
        if b.get("preset") not in ("squat", "sprint", "bowling", "kick", "other"):
            raise HTTPException(400, "Unknown movement.")
        data.reload()
        for u in ups:
            try:
                st = uploads.status("/data", u.get("id"), o)
            except uploads.UploadError as e:
                fail(e)
            if st["received"] != st["size"]:
                raise HTTPException(409, "The upload isn't finished.")
        paired = None
        if b.get("pairing") is not None:
            ok, why, paired = pairing.check_paired_job(b, time.time(), os.environ.get(pairing.SECRET_ENV))
            if not ok:
                raise HTTPException(503 if why == "no-secret" else 400, pairing.REASONS[why])
        limit = security.over_limit(counts, o, **LIMITS)
        if limit:
            raise HTTPException(429, limit)
        jid = pysecrets.token_urlsafe(12)
        allowed = {k: b.get(k) for k in ("uploads", "preset", "arm", "heightCm", "massKg", "offsetPriorS", "board",
                                         "alsoOnePhone", "consent")}
        if paired:
            allowed["pairing"] = paired
        jobs[jid] = {"owner": o, "status": "queued", "progress": 0.0, "created": time.time(), "updated": time.time()}
        process.spawn(jid, allowed, o)
        return {"id": jid, "status": "queued"}

    @w.get("/jobs/{jid}")
    def job(jid: str, x_shred_key: str = Header(None)):
        o = who(x_shred_key)
        j = jobs.get(jid)
        if not j or j.get("owner") != o:
            raise HTTPException(404, "Unknown job.")
        return {k: v for k, v in j.items() if k != "owner"} | {"id": jid}

    @w.delete("/jobs/{jid}")
    def job_delete(jid: str, x_shred_key: str = Header(None)):
        o = who(x_shred_key)
        j = jobs.get(jid)
        if not j or j.get("owner") != o:
            raise HTTPException(404, "Unknown job.")
        jobs.pop(jid, None)
        return {"deleted": True}

    return w


# ---------- Self-test (runs the unit tests in the real CPU image, with real OpenSim and the real augmenter) ----------

@app.function(image=cpu_img.add_local_dir(os.path.join(HERE, "tests"), "/srv/tests"), cpu=2, memory=4096, timeout=1200)
def selftest():
    import subprocess
    import sys

    r = subprocess.run([sys.executable, "-m", "unittest", "discover", "-s", "/srv/tests", "-t", "/srv", "-v"],
                       capture_output=True, text=True, cwd="/srv")
    print(r.stdout[-20000:], r.stderr[-20000:])
    return r.returncode


# ---------- Public-dataset bench test (OpenCap lab recordings; never personal data) ----------

bench_img = _src(_cpu_base.pip_install("remotezip==0.12.3", "requests==2.32.3"))
ACTIVITY_PRESET = {"squat": "squat", "dj": "other", "sts": "other", "walk": "other", "lunge": "squat"}


@app.function(image=bench_img, volumes={"/bench": bench_vol}, timeout=6 * 3600, cpu=1, memory=2048)
def bench_fetch(url, subjects, activities):
    """Pull only the chosen subjects' videos, mocap IK and session files out of the dataset zip into the bench volume.
    Uses HTTP range requests (remotezip) when the server allows them, otherwise streams the whole zip to the volume."""
    import zipfile

    import requests

    def wanted(name):
        n = name.replace("\\", "/")
        if not any(f"/{s}/" in f"/{n}" for s in subjects):
            return False
        if n.endswith(("sessionMetadata.yaml", "sessionMetadata.yml")):
            return True
        if "/Mocap/IK/" in n or "/VideoData/" in n:
            base = n.rsplit("/", 1)[-1].lower()
            return n.endswith(".mot") or any(a.lower() in base for a in activities)
        return False

    os.makedirs("/bench/opencap", exist_ok=True)
    try:
        from remotezip import RemoteZip

        with RemoteZip(url) as z:
            names = [n for n in z.namelist() if wanted(n)]
            for n in names:
                z.extract(n, "/bench/opencap")
        how = "range requests"
    except Exception as ex:  # noqa: BLE001  (server without ranges: stream it once)
        print(f"range requests unavailable ({type(ex).__name__}); streaming the whole file")
        zp = "/bench/opencap.zip"
        with requests.get(url, stream=True, timeout=60) as r:
            r.raise_for_status()
            with open(zp, "wb") as fh:
                for chunk in r.iter_content(8 << 20):
                    fh.write(chunk)
        with zipfile.ZipFile(zp) as z:
            names = [n for n in z.namelist() if wanted(n)]
            for n in names:
                z.extract(n, "/bench/opencap")
        os.remove(zp)
        how = "full download"
    bench_vol.commit()
    return {"files": len(names), "how": how}


@app.function(image=bench_img, volumes={"/bench": bench_vol}, timeout=600)
def bench_list(activities):
    from deep import bench

    bench_vol.reload()
    return bench.find_trials("/bench/opencap", activities)


def _session_body(mot_path):
    """Height and mass from the trial's sessionMetadata.yaml (nearest one up the tree), else defaults."""
    import re

    d = os.path.dirname(mot_path)
    for _ in range(6):
        for f in ("sessionMetadata.yaml", "sessionMetadata.yml"):
            p = os.path.join(d, f)
            if os.path.exists(p):
                txt = open(p).read()
                h = re.search(r"height_m:\s*([\d.]+)", txt)
                m = re.search(r"mass_kg:\s*([\d.]+)", txt)
                return float(h.group(1)) if h else 1.75, float(m.group(1)) if m else 70.0
        d = os.path.dirname(d)
    return 1.75, 70.0


@app.function(image=bench_img, cpu=2, memory=4096, timeout=3600, volumes={"/bench": bench_vol}, secrets=hf)
def bench_trial(trial, cams):
    """One trial: path A on two cameras, path B on the first, combined; each compared with the mocap reference."""
    import numpy as np

    from deep import bench, geometry as G, osim, pipeline

    bench_vol.reload()
    vids = {int(k): v for k, v in trial["videos"].items()}
    pair = [vids[c] for c in cams if c in vids]
    if len(pair) < 2:
        return {"trial": trial["trial"], "skipped": "camera pair not in this trial"}
    preset = next((p for a, p in ACTIVITY_PRESET.items() if a in trial["trial"].lower()), "other")
    h, m = _session_body(trial["mot"])
    ref = osim.read_mot(trial["mot"])
    poses = [Pose().run.remote(p, preset) for p in pair]
    poses = [{k: (np.asarray(v, float) if isinstance(v, list) else v) for k, v in c.items()} for c in poses]
    out, a, b = {"trial": f"{trial['subject']}/{trial['trial']}", "preset": preset}, None, None
    try:
        a = pipeline.path_a(poses, height_m=h, mass_kg=m, preset=preset, setup_dir="/assets/opensim", augmenter_dir="/assets/augmenter")
        out["A"] = bench.compare(ref, a["S"])
        out["qualityA"] = a["quality"]
    except Exception as ex:  # noqa: BLE001
        out["errorA"] = str(ex)[:300]
    if os.environ.get("HF_TOKEN"):
        try:
            K = G.intrinsics(poses[0]["w"], poses[0]["h"])
            r = Body().run.remote(pair[0], preset, poses[0]["boxes"].tolist(), K.tolist())
            b = pipeline.path_b(r["ts"], np.asarray(r["k70"], float), height_m=h, mass_kg=m, preset=preset, setup_dir="/assets/opensim")
            out["B"] = bench.compare(ref, b["S"])
        except Exception as ex:  # noqa: BLE001
            out["errorB"] = str(ex)[:300]
    if a is not None or b is not None:
        c = pipeline.combine(a, b, preset=preset)
        S = {"t": c["series"]["t"], **{k: v for k, v in c["series"].items() if k != "t"}}
        out["combined"] = bench.compare(ref, S)
        out["hidden"] = c["deep"]["hidden"]
    for k in ("A", "B", "combined"):  # plain lists for the trip home
        if k in out:
            out[k]["diffs"] = {f: np.asarray(d).round(2).tolist() for f, d in out[k]["diffs"].items()}
    return out


@app.local_entrypoint()
def bench(subjects: str = "subject2,subject3", activities: str = "squat,DJ,STS", cams: str = "1,3", limit: int = 8,
          fetch: bool = True):
    """Run:  source ~/.shred-secrets && modal run modal_app.py::bench   (needs SIMTK_LINK; writes bench/RESULTS.md)."""
    import datetime
    import json

    import numpy as np

    from deep import bench as B

    subj, acts, pair = subjects.split(","), activities.split(","), [int(c) for c in cams.split(",")]
    if fetch:
        url = os.environ.get("SIMTK_LINK")
        if not url:
            raise SystemExit("SIMTK_LINK is not set: run  source ~/.shred-secrets  first.")
        print("fetch:", bench_fetch.remote(url, subj, acts))
    trials = bench_list.remote(acts)[:limit]
    print(f"{len(trials)} trials")
    res = list(bench_trial.map(trials, kwargs={"cams": pair}))
    for r in res:
        for k in ("A", "B", "combined"):
            if k in r:
                r[k]["diffs"] = {f: np.asarray(d) for f, d in r[k]["diffs"].items()}
    pooled = {k: B.pool([r[k] for r in res if k in r]) for k in ("A", "B", "combined") if any(k in r for r in res)}
    meta = {"trials": sum(1 for r in res if "combined" in r), "subjects": len({r["trial"].split("/")[0] for r in res if "combined" in r}),
            "cameras": f"Cam{pair[0]} + Cam{pair[1]} (one-phone: Cam{pair[0]})", "date": datetime.date.today().isoformat()}
    os.makedirs(os.path.join(HERE, "bench"), exist_ok=True)
    with open(os.path.join(HERE, "bench", "RESULTS.md"), "w") as fh:
        fh.write(B.report_md(pooled, meta))
    slim = [{k: v for k, v in r.items() if k not in ("A", "B", "combined")} | {k: {"lagS": r[k]["lagS"], "fields": r[k]["fields"]} for k in ("A", "B", "combined") if k in r} for r in res]
    with open(os.path.join(HERE, "bench", "results.json"), "w") as fh:
        json.dump({"meta": meta, "pooled": pooled, "trials": slim}, fh, indent=1)
    print(B.report_md(pooled, meta))


# ---------- Keypoint front-end bake-off on the OpenCap lab recordings (docs/pose-frontend-bakeoff.md) ----------

# Modal list prices used for the estimate (US$ per second; check `modal billing rates` if they change).
RATE = {"T4": 0.59 / 3600, "L4": 0.80 / 3600, "cpu_core": 0.0473 / 3600, "gib": 0.008 / 3600}


def _arrays(c):
    import numpy as np

    return {k: (np.asarray(v, float) if isinstance(v, list) and k not in ("studyNames",) else v) for k, v in c.items()}


def _dataset_calibration(pair, base):
    """The lab's own camera calibration for the two videos, if found and if the frames are the calibrated size."""
    from deep import bakeoff as BO

    files = [BO.find_camera_file(p) for p in pair]
    if not all(files):
        return None, "no camera file"
    cs = [BO.load_camera(f) for f in files]
    for c, po in zip(cs, base):
        if c["size"] and (po["w"], po["h"]) != c["size"]:
            if (po["h"], po["w"]) == c["size"]:
                return None, "video rotated against its calibration"
            c["K"] = c["K"].copy()
            c["K"][:2] *= po["w"] / c["size"][0]
    return cs, "dataset"


@app.function(image=bench_img, cpu=2, memory=6144, timeout=3600, volumes={"/bench": bench_vol}, secrets=hf)
def bakeoff_trial(trial, cams, frontends, one_phone=True):
    """One trial: path A with each front-end (lab calibration when available), path B once (SAM 3D Body does not use a
    2D front-end); each compared with the lab's mocap IK (+ knee frontal angle from the lab markers)."""
    import time as _t

    import numpy as np

    from deep import bakeoff as BO, geometry as G, osim, pipeline

    t_start = _t.time()
    bench_vol.reload()
    vids = {int(k): v for k, v in trial["videos"].items()}
    pair = [vids[c] for c in cams if c in vids]
    name = f"{trial['subject']}/{trial['trial']}"
    if len(pair) < 2:
        return {"trial": name, "skipped": "camera pair not in this trial"}
    preset = next((p for a, p in ACTIVITY_PRESET.items() if a in trial["trial"].lower()), "other")
    h, m = _session_body(trial["mot"])
    ref = osim.read_mot(trial["mot"])
    trc = BO.find_trc(trial["mot"])
    ref_trc = BO.read_trc(trc) if trc else None
    gpu = {"T4": 0.0, "L4": 0.0}
    t0 = _t.time()
    base = [_arrays(c) for c in Pose().run.map(pair, kwargs={"preset": preset})]
    gpu["T4"] += 2 * (_t.time() - t0)
    calib, cal_note = _dataset_calibration(pair, base)
    out = {"trial": name, "preset": preset, "calibration": cal_note, "frames": int(len(base[0]["ts"])),
           "hasLabMarkers": ref_trc is not None, "A": {}, "B": {}, "errors": {}}
    for fe in frontends:
        try:
            if fe == "hrnet":
                cams_fe = [dict(c) for c in base]
            else:
                t0 = _t.time()
                kp = Keypoints(frontend=fe)
                cams_fe = [_arrays(c) for c in kp.run.starmap([(p, preset, b["boxes"].tolist()) for p, b in zip(pair, base)])]
                gpu["L4"] += 2 * (_t.time() - t0)
            boards = None
            if calib:
                for c, k in zip(cams_fe, calib):
                    c["K"] = k["K"]
                boards = [(calib[0]["R"], calib[0]["t"]), (calib[1]["R"], calib[1]["t"])]
            a = pipeline.path_a(cams_fe, height_m=h, mass_kg=m, preset=preset, setup_dir="/assets/opensim",
                                augmenter_dir="/assets/augmenter", boards=boards)
            c = BO.compare(ref, ref_trc, a["S"], a["markers"])
            out["A"][fe] = {"lagS": c["lagS"], "fields": c["fields"], "quality": a["quality"],
                            "diffs": {f: np.asarray(d).round(2).tolist() for f, d in c["diffs"].items()}}
        except Exception as ex:  # noqa: BLE001
            out["errors"][f"A/{fe}"] = str(ex)[:300]
    if one_phone and os.environ.get("HF_TOKEN"):
        try:
            K = calib[0]["K"] if calib else G.intrinsics(base[0]["w"], base[0]["h"])
            t0 = _t.time()
            r = Body().run.remote(pair[0], preset, base[0]["boxes"].tolist(), np.asarray(K).tolist())
            gpu["L4"] += _t.time() - t0
            b = pipeline.path_b(r["ts"], np.asarray(r["k70"], float), height_m=h, mass_kg=m, preset=preset,
                                setup_dir="/assets/opensim")
            c = BO.compare(ref, ref_trc, b["S"], b["markers"])
            out["B"]["sam3dbody"] = {"lagS": c["lagS"], "fields": c["fields"], "quality": b["quality"],
                                     "diffs": {f: np.asarray(d).round(2).tolist() for f, d in c["diffs"].items()}}
        except Exception as ex:  # noqa: BLE001
            out["errors"]["B"] = str(ex)[:300]
    cpu_s = _t.time() - t_start
    out["gpuSeconds"] = {k: round(v) for k, v in gpu.items()}
    out["costUsd"] = round(gpu["T4"] * RATE["T4"] + gpu["L4"] * RATE["L4"] + cpu_s * (2 * RATE["cpu_core"] + 6 * RATE["gib"]), 3)
    return out


@app.function(image=bench_img, cpu=1, memory=4096, timeout=900)
def bakeoff_pool(done):
    """Pooled RMSE and bias per configuration, the Markdown table and the mean RMSE (runs where numpy is)."""
    from deep import bakeoff as BO

    configs = {}
    for r in done:
        for fe, c in r.get("A", {}).items():
            configs.setdefault(f"2-phone {fe}", []).append({"diffs": c["diffs"]})
        for fe, c in r.get("B", {}).items():
            configs.setdefault(f"1-phone {fe}", []).append({"diffs": c["diffs"]})
    pooled = {k: BO.pool(v) for k, v in configs.items()}
    return pooled, BO.table_md(pooled, list(pooled)), {k: BO.mean_rmse(v) for k, v in pooled.items()}


@app.local_entrypoint()
def bakeoff(subjects: str = "", activities: str = "squat,DJ,STS,walking", cams: str = "1,3",
            frontends: str = "hrnet,synthpose,sapiens2", per_activity: int = 1, first_only: bool = True,
            budget_usd: float = 10.0, one_phone: bool = True):
    """Front-end bake-off. Data: OpenCap trials uploaded to the shred-deep-bench volume under /opencap.
    Step 1 (default): one trial only, prints its cost and the estimate for the full run.
    Step 2: --no-first-only runs the rest, refusing if the estimate is over --budget-usd.
    Writes bench/bakeoff-results.json and prints the tables for docs/pose-frontend-bakeoff.md."""
    import datetime
    import json
    import statistics

    acts = [a for a in activities.split(",") if a]
    subj = [s for s in subjects.split(",") if s]
    pair = [int(c) for c in cams.split(",")]
    fes = [f for f in frontends.split(",") if f]
    trials = [t for t in bench_list.remote(acts) if not subj or t["subject"] in subj]
    chosen, seen = [], {}
    for t in trials:  # per_activity trials per subject and activity
        a = next((x for x in acts if x.lower() in t["trial"].lower()), "?")
        key = (t["subject"], a)
        if seen.get(key, 0) < per_activity:
            chosen.append(t)
            seen[key] = seen.get(key, 0) + 1
    print(f"{len(chosen)} trials chosen from {len(trials)} found")
    if not chosen:
        raise SystemExit("No trials found on the bench volume under /opencap.")
    os.makedirs(os.path.join(HERE, "bench"), exist_ok=True)
    path = os.path.join(HERE, "bench", "bakeoff-results.json")
    done = json.load(open(path))["trials"] if os.path.exists(path) else []
    have = {r["trial"] for r in done}
    todo = [t for t in chosen if f"{t['subject']}/{t['trial']}" not in have]
    if first_only:
        todo = todo[:1]
    elif done:
        per = float(statistics.median([r.get("costUsd", 0) for r in done if "costUsd" in r] or [0.2]))
        est = per * len(todo)
        print(f"Estimate for {len(todo)} more trials: US${est:.2f} (US${per:.3f} per trial, from the trials already run)")
        if est > budget_usd:
            raise SystemExit(f"Over the US${budget_usd:.0f} budget: stopping. Cut subjects or front-ends.")
    res = list(bakeoff_trial.map(todo, kwargs={"cams": pair, "frontends": fes, "one_phone": one_phone},
                                 return_exceptions=True))
    for t, r in zip(todo, res):
        if isinstance(r, Exception):
            done.append({"trial": f"{t['subject']}/{t['trial']}", "errors": {"run": str(r)[:300]}})
        else:
            done.append(r)
    pooled, table, means = bakeoff_pool.remote(done)
    cost = round(sum(r.get("costUsd", 0) for r in done), 2)
    meta = {"date": datetime.date.today().isoformat(), "trials": len(done), "cameras": pair, "frontends": fes,
            "estimatedCostUsd": cost,
            "label": "public-dataset bench test (OpenCap lab recordings, marker-based reference) — not a validation"}
    slim = [{k: v for k, v in r.items() if k not in ("A", "B")} |
            {s: {fe: {kk: vv for kk, vv in c.items() if kk != "diffs"} for fe, c in r.get(s, {}).items()} for s in ("A", "B")}
            for r in done]
    json.dump({"meta": meta, "pooled": pooled, "trials": done}, open(path, "w"))
    json.dump({"meta": meta, "pooled": pooled, "trials": slim}, open(os.path.join(HERE, "bench", "bakeoff-summary.json"), "w"), indent=1)
    print(json.dumps(slim[-len(todo):], indent=1)[:6000])
    print(table)
    print(means, "cost so far US$", cost)


# ---------- Smoke test: one real job on the GPUs with no personal data (an example image from the SAM 3D Body repo) ----------

@app.function(image=sam_img, volumes={"/data": data}, timeout=300)
def smoke_clip(seconds=4.0, fps=30):
    """Writes /data/smoke/clip.mp4: a still example person from the SAM 3D Body repo, gently moving (zoom), 4 s."""
    import glob
    import re

    import cv2
    import numpy as np

    allp = sorted(p for p in glob.glob("/opt/sam-3d-body/**/*.*", recursive=True) if p.lower().endswith((".jpg", ".jpeg", ".png")))
    pics = [p for p in allp if re.search(r"(?i)example|demo|sample|test|image", p) and not re.search(r"(?i)diagram|logo|teaser|arch|pipeline", p)]
    if not pics:
        raise RuntimeError("no example photo of a person in the repo: " + ", ".join(os.path.relpath(p, "/opt/sam-3d-body") for p in allp[:30]))
    img = cv2.imread(pics[0])
    h, w = img.shape[:2]
    s = 720 / max(h, w)
    img = cv2.resize(img, (int(w * s) // 2 * 2, int(h * s) // 2 * 2))
    h, w = img.shape[:2]
    os.makedirs("/data/smoke", exist_ok=True)
    out = cv2.VideoWriter("/data/smoke/clip.mp4", cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
    n = int(seconds * fps)
    for i in range(n):
        z = 1 + 0.04 * np.sin(2 * np.pi * i / n)
        M = cv2.getRotationMatrix2D((w / 2, h / 2), 0, z)
        out.write(cv2.warpAffine(img, M, (w, h), borderMode=cv2.BORDER_REFLECT))
    out.release()
    data.commit()
    return {"image": os.path.relpath(pics[0], "/opt/sam-3d-body"), "frames": n, "size": [w, h]}


@app.function(image=cpu_img, cpu=2, memory=4096, timeout=1800, volumes={"/data": data}, secrets=hf)
def smoke_job():
    """The one-phone job end to end through analyse() with the real GPU classes; returns timings and the summary."""
    import time as _t

    data.reload()
    t0 = _t.time()
    timing = {}

    pose = pose_with_frontend(timing=timing)

    def body(*a):
        s = _t.time(); r = Body().run.remote(*a); timing["bodyS"] = round(_t.time() - s, 1); return r

    req = {"uploads": [{"id": "smoke"}], "preset": "other", "heightCm": 175, "massKg": 70}
    out = analyse("smoke", req, ["/data/smoke/clip.mp4"], pose, body, hf_ok=bool(os.environ.get("HF_TOKEN")))
    timing["totalS"] = round(_t.time() - t0, 1)
    return {"timing": timing, "frontend": out["deep"].get("quality", {}).get("frontend"), "method": out["deep"]["method"], "rows": [(r["k"], r.get("max"), r.get("sd"), r.get("level")) for r in out["summary"]["rows"]],
            "hidden": out["deep"]["hidden"], "frames": out["info"]["frames"]}


@app.local_entrypoint()
def smoke():
    """modal run modal_app.py::smoke  (uses the deployed GPU classes' images; costs a few cents)."""
    print(smoke_clip.remote())
    print(smoke_job.remote())


@app.function(image=kp_img, volumes={"/data": data}, timeout=1800)
def _smoke_frontends(frontends):
    import time as _t

    import numpy as np

    base = Pose().run.remote("/data/smoke/clip.mp4", "other")
    out = [("hrnet", {"frames": len(base["ts"]), "meanConf": round(float(np.mean(base["conf"])), 3)})]
    for fe in frontends:
        t0 = _t.time()
        r = Keypoints(frontend=fe).run.remote("/data/smoke/clip.mp4", "other", base["boxes"])
        kp, conf = np.asarray(r["kp"], float), np.asarray(r["conf"], float)
        d = np.nanmean(np.linalg.norm(kp - np.asarray(base["kp"], float), axis=-1))
        out.append((fe, {"seconds": round(_t.time() - t0, 1), "frames": len(r["ts"]), "meanConf": round(float(np.mean(conf)), 3),
                         "pxFromHrnet": round(float(d), 1), "study": list(np.asarray(r.get("study", [])).shape)}))
    return out


@app.local_entrypoint()
def smoke_frontends(frontends: str = "synthpose,sapiens2"):
    """modal run modal_app.py::smoke_frontends — each optional front-end on the smoke clip (needs smoke_clip first)."""
    for name, r in _smoke_frontends.remote(frontends.split(",")):
        print(name, r)


@app.function(image=kp_img, gpu="L4", volumes={"/weights": weights}, timeout=900)
def _check_frontends_on_fixture():
    """SynthPose vs Sapiens2 on transformers' own pose test image (COCO val 4016) with its documented box."""
    import numpy as np
    from transformers.image_utils import load_image

    from deep import frontends as F
    from deep.names import KP

    img = np.asarray(load_image("https://huggingface.co/datasets/hf-internal-testing/fixtures-coco/resolve/main/val2017/000000004016.png").convert("RGB"))
    x, y, w, h = 270.8, 0.6, 294.1, 379.5
    box = np.array([x, y, x + w, y + h])
    res = {}
    for fe in ("synthpose", "sapiens2"):
        m = F.Keypoints2D(fe)
        k, s = m.image(img, box)
        res[fe] = F.to_kp(k, s, m.index)
    d = {n: round(float(np.linalg.norm(res["synthpose"][0][i] - res["sapiens2"][0][i])), 1) for i, n in enumerate(KP)}
    return {"pxBetween": d, "meanConf": {k: round(float(v[1].mean()), 2) for k, v in res.items()}, "boxH": h}


@app.local_entrypoint()
def check_frontends():
    print(_check_frontends_on_fixture.remote())
