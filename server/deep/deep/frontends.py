"""2D keypoint front-ends. The live job uses Sapiens2 (QK's decision, 12 Dec 2026): HRNet's COCO-WholeBody training
labels are non-commercial, so HRNet (models.Pose2D) and SynthPose are kept for the bench and bake-off only.

- "synthpose": SynthPose (OpenCapBench, Gozlan et al. 2024, arXiv 2406.09788), a VitPose model fine-tuned to predict
  35 anatomical motion-capture markers on top of the 17 COCO keypoints. Weights stanfordmimi/synthpose-vitpose-*-hf
  (Apache-2.0 on the card; see LICENCES.md for its training data). Its markers that match OpenCap's lab markers are
  triangulated and used directly.
- "sapiens2": Meta Sapiens2 pose (308 keypoints with feet), facebook/sapiens2-pose-0.4b (Sapiens2 Licence).

Both are run through Hugging Face transformers, one image at a time, inside the person box that the RTMDet pass
already found (models.Boxes; same detector and tracker for every front-end, so a comparison only changes the keypoint
model).
"""
import numpy as np

from .names import KP, KPI, SAPIENS2, SYNTHPOSE, SYNTHPOSE_STUDY_IDX

MODELS = {
    "synthpose": "stanfordmimi/synthpose-vitpose-huge-hf",
    "synthpose-base": "stanfordmimi/synthpose-vitpose-base-hf",
    "sapiens2": "facebook/sapiens2-pose-0.4b",
    "sapiens2-1b": "facebook/sapiens2-pose-1b",
}
DEFAULT = "sapiens2"
# Front-ends whose weights and training data allow commercial use (see LICENCES.md). Only these may serve live jobs.
LIVE_OK = ("sapiens2", "sapiens2-1b")


def live_frontend(name=None):
    """The front-end a live (paying-user) job may use; refuses HRNet and SynthPose, which are bench-only."""
    name = name or DEFAULT
    if name not in LIVE_OK:
        raise ValueError(f"keypoint front-end {name!r} is bench-only; live jobs use one of {LIVE_OK}")
    return name


def to_kp(kps, scores, index):
    """(N, 2) + (N,) in a model's own order -> (J, 2) + (J,) in names.KP order (Neck, midHip from the shoulders/hips
    unless the model has its own neck point)."""
    J = len(KP)
    out, conf = np.full((J, 2), np.nan), np.zeros(J)
    for n, i in index.items():
        out[KPI[n]], conf[KPI[n]] = kps[i], scores[i]
    pairs = [("midHip", ("LHip", "RHip"))] + ([] if "Neck" in index else [("Neck", ("LShoulder", "RShoulder"))])
    for n, (a, b) in pairs:
        out[KPI[n]] = (out[KPI[a]] + out[KPI[b]]) / 2
        conf[KPI[n]] = min(conf[KPI[a]], conf[KPI[b]])
    return out, conf


def study_markers(kps, scores):
    """SynthPose output -> (M, 2) + (M,) for its markers that are OpenCap '_study' markers (order of
    names.SYNTHPOSE_STUDY_IDX)."""
    idx = list(SYNTHPOSE_STUDY_IDX.values())
    return kps[idx], scores[idx]


def xyxy_to_xywh(b):
    return [float(b[0]), float(b[1]), float(b[2] - b[0]), float(b[3] - b[1])]


class Keypoints2D:
    """frontend: a key of MODELS. video(frames, boxes) returns the same dict as models.Pose2D.video, plus 'study'
    (T, M, 2), 'studyConf' (T, M) and 'studyNames' for SynthPose."""

    def __init__(self, frontend, device="cuda"):
        import torch
        from transformers import AutoProcessor

        self.name = frontend
        self.torch = torch
        repo = MODELS[frontend]
        self.proc = AutoProcessor.from_pretrained(repo)
        if frontend.startswith("synthpose"):
            from transformers import VitPoseForPoseEstimation as M
        else:
            from transformers import AutoModelForPoseEstimation as M
        dtype = torch.float16 if device == "cuda" else torch.float32
        self.model = M.from_pretrained(repo, torch_dtype=dtype).to(device).eval()
        self.device, self.dtype = device, dtype
        self.index = SYNTHPOSE if frontend.startswith("synthpose") else SAPIENS2

    def image(self, rgb, box_xyxy):
        box = [[xyxy_to_xywh(box_xyxy)]]
        inputs = self.proc(rgb, boxes=box, return_tensors="pt").to(self.device)
        inputs["pixel_values"] = inputs["pixel_values"].to(self.dtype)
        with self.torch.inference_mode():
            out = self.model(**inputs)
        if hasattr(out, "heatmaps") and out.heatmaps is not None:
            out.heatmaps = out.heatmaps.float()
        r = self.proc.post_process_pose_estimation(out, boxes=box)[0][0]
        return np.asarray(r["keypoints"].float().cpu()), np.asarray(r["scores"].float().cpu())

    def video(self, frames, boxes):
        """frames: iterable of (t, rgb); boxes: (T, 4) xyxy from the default pass (NaN where the person was lost)."""
        J = len(KP)
        synth = self.name.startswith("synthpose")
        M = len(SYNTHPOSE_STUDY_IDX)
        ts, kps, confs, sk, sc, wh = [], [], [], [], [], None
        boxes = np.asarray(boxes, float)
        for i, (t, rgb) in enumerate(frames):
            wh = rgb.shape[1], rgb.shape[0]
            ts.append(t)
            b = boxes[i] if i < len(boxes) else np.full(4, np.nan)
            if not np.isfinite(b).all() or b[2] <= b[0] or b[3] <= b[1]:
                kps.append(np.full((J, 2), np.nan)), confs.append(np.zeros(J))
                sk.append(np.full((M, 2), np.nan)), sc.append(np.zeros(M))
                continue
            k, s = self.image(rgb, b)
            kk, cc = to_kp(k, s, self.index)
            kps.append(kk), confs.append(cc)
            if synth:
                m, ms = study_markers(k, s)
                sk.append(m), sc.append(ms)
        out = {"ts": np.asarray(ts), "kp": np.asarray(kps), "conf": np.asarray(confs), "boxes": boxes[:len(ts)],
               "w": wh[0] if wh else 0, "h": wh[1] if wh else 0, "frontend": self.name}
        if synth:
            out.update(study=np.asarray(sk), studyConf=np.asarray(sc), studyNames=list(SYNTHPOSE_STUDY_IDX))
        return out
