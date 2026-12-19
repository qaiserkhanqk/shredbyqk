"""The 3D body model. SAM3DBody wraps Meta's SAM 3D Body on a GPU; MockBody gives a made-up squat (no GPU).

Both return, per frame, the 70 "MHR70" keypoints in metres in the camera frame (x right, y down, z forward).
"""
import numpy as np

# MHR70 keypoint indices we use (sam_3d_body/metadata/mhr70.py, commit b5c765a).
MHR70 = {
    "nose": 0, "left_shoulder": 5, "right_shoulder": 6, "left_elbow": 7, "right_elbow": 8,
    "left_hip": 9, "right_hip": 10, "left_knee": 11, "right_knee": 12, "left_ankle": 13, "right_ankle": 14,
    "left_big_toe": 15, "left_small_toe": 16, "left_heel": 17, "right_big_toe": 18, "right_small_toe": 19,
    "right_heel": 20, "right_wrist": 41, "left_wrist": 62, "left_acromion": 67, "right_acromion": 68, "neck": 69,
}
N_KP = 70


class SAM3DBody:
    """Loads once per process (about 1-2 minutes, ~10 GB GPU memory for the DINOv3-H+ checkpoint)."""

    def __init__(self, hf_repo, checkpoint_dir, detector="vitdet", device="cuda"):
        import os
        import sys

        sys.path.insert(0, os.environ.get("SAM3D_SRC", "/opt/sam-3d-body"))
        from notebook.utils import setup_sam_3d_body  # from the pinned sam-3d-body checkout

        # The checkpoint is read from the local Hugging Face cache filled at build/deploy time (HF_HOME).
        self.est = setup_sam_3d_body(
            hf_repo_id=hf_repo,
            detector_name="" if detector == "none" else detector,
            fov_name="",  # no extra FOV model: fewer licences to clear; default field of view
            device=device,
        )
        self.has_detector = detector != "none"

    def detect(self, rgb):
        if not self.has_detector:
            h, w = rgb.shape[:2]
            return [np.array([0, 0, w, h], dtype=float)]
        boxes = self.est.detector.run_human_detection(rgb, det_cat_id=0, bbox_thr=0.5, nms_thr=0.3, default_to_full_image=False)
        return [np.asarray(b, dtype=float) for b in boxes]

    def infer(self, rgb, box):
        out = self.est.process_one_image(rgb, bboxes=np.asarray([box], dtype=np.float32), inference_type="body")
        if not out:
            return None
        o = out[0]
        kp = np.asarray(o["pred_keypoints_3d"], dtype=float) + np.asarray(o["pred_cam_t"], dtype=float)[None, :]
        return kp


class MockBody:
    """A person squatting, seen side-on 3.5 m away; for tests and wiring checks. Not real analysis."""

    def __init__(self, keypoints=None):
        self.keypoints = keypoints  # optional (T, 70, 3) fixture; frame i returns keypoints[i]
        self.i = 0

    def detect(self, rgb):
        h, w = rgb.shape[:2]
        return [np.array([w * 0.3, h * 0.1, w * 0.7, h * 0.95])]

    def infer(self, rgb, box):
        kp = self.keypoints[min(self.i, len(self.keypoints) - 1)] if self.keypoints is not None else None
        self.i += 1
        return kp


def load(cfg):
    if cfg.model == "mock":
        from .fixtures import squat_keypoints

        return MockBody(squat_keypoints(seconds=cfg.max_video_seconds, hz=cfg.analysis_hz)[1])
    return SAM3DBody(cfg.hf_repo, cfg.checkpoint_dir, detector=cfg.detector)
