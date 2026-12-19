"""All settings come from environment variables, read once. Defaults are safe: retention 0, sign-in required."""
import os
from dataclasses import dataclass, field


def _int(name, default):
    try:
        return int(os.environ.get(name, default))
    except ValueError:
        return default


def _float(name, default):
    try:
        return float(os.environ.get(name, default))
    except ValueError:
        return default


@dataclass
class Config:
    port: int = field(default_factory=lambda: _int("PORT", 8790))
    host: str = field(default_factory=lambda: os.environ.get("HOST", "0.0.0.0"))
    allow_origin: str = field(default_factory=lambda: os.environ.get("ALLOW_ORIGIN", "*"))
    # Sign-in: the app's Supabase project. Without both, the server refuses jobs unless BODY3D_DEV_NO_AUTH=1.
    supabase_url: str = field(default_factory=lambda: (os.environ.get("SUPABASE_URL") or "").rstrip("/"))
    supabase_anon_key: str = field(default_factory=lambda: os.environ.get("SUPABASE_ANON_KEY") or "")
    dev_no_auth: bool = field(default_factory=lambda: os.environ.get("BODY3D_DEV_NO_AUTH") == "1")
    # Performance Lab: the server saves club tests for the coach itself (body3d/perflab.py). Off unless the flag is 1
    # and the service key is set. The service key bypasses the database's privacy rules: environment only, never logged.
    perflab_write: bool = field(default_factory=lambda: os.environ.get("BODY3D_PERFLAB_WRITE") == "1")
    supabase_service_key: str = field(default_factory=lambda: os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or "", repr=False)
    # Seconds the uploaded video is kept after its frames are read. 0 = deleted straight away (default).
    retention_seconds: int = field(default_factory=lambda: _int("BODY3D_RETENTION_SECONDS", 0))
    # Seconds a finished result is kept for the app to collect, then forgotten.
    result_ttl_seconds: int = field(default_factory=lambda: _int("BODY3D_RESULT_TTL_SECONDS", 3600))
    max_upload_bytes: int = field(default_factory=lambda: _int("BODY3D_MAX_BYTES", 80 * 1024 * 1024))
    max_video_seconds: float = field(default_factory=lambda: _float("BODY3D_MAX_SECONDS", 20.0))
    analysis_hz: float = field(default_factory=lambda: _float("BODY3D_HZ", 30.0))
    job_timeout_seconds: int = field(default_factory=lambda: _int("BODY3D_JOB_TIMEOUT", 600))
    max_queue: int = field(default_factory=lambda: _int("BODY3D_MAX_QUEUE", 20))
    jobs_per_hour: int = field(default_factory=lambda: _int("BODY3D_JOBS_PER_HOUR", 6))
    work_dir: str = field(default_factory=lambda: os.environ.get("BODY3D_WORK_DIR", "/tmp/body3d"))
    # Model: "sam3d" on a GPU box; "mock" for tests and wiring checks (made-up squat, no GPU).
    model: str = field(default_factory=lambda: os.environ.get("BODY3D_MODEL", "sam3d"))
    hf_repo: str = field(default_factory=lambda: os.environ.get("BODY3D_HF_REPO", "facebook/sam-3d-body-dinov3"))
    checkpoint_dir: str = field(default_factory=lambda: os.environ.get("BODY3D_CHECKPOINT_DIR", "/models/sam-3d-body-dinov3"))
    # "vitdet" (detectron2 weights, CC BY-SA 3.0, see LICENCES.md) or "none" (whole frame; one person filling the frame).
    detector: str = field(default_factory=lambda: os.environ.get("BODY3D_DETECTOR", "vitdet"))
    # OpenSim files (fetched by fetch_assets.sh from opencap-core at a pinned commit).
    opensim_dir: str = field(default_factory=lambda: os.environ.get("BODY3D_OPENSIM_DIR", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "opensim_setup")))


def load():
    return Config()
