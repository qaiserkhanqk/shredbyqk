"""The two neural networks, each loaded once per GPU container.

- HRNet-W48 (DARK) trained on COCO-WholeBody, through MMPose (Apache-2.0), with MMDetection's RTMDet person
  detector (Apache-2.0). Gives 2D keypoints with a confidence per point, including heels and toes.
- SAM 3D Body (SAM Licence) with the MHR body model (Apache-2.0): 3D keypoints from one image. Its own detector
  (detectron2 ViTDet, CC BY-SA weights) is NOT used: the person boxes come from the RTMDet pass above.
"""
import numpy as np

from .names import KP, KPI, WHOLEBODY

HRNET = "td-hm_hrnet-w48_dark-8xb32-210e_coco-wholebody-384x288"
DETECTOR = "rtmdet_m_8xb32-300e_coco"


def wholebody_to_kp(kps, scores):
    """(133, 2) + (133,) COCO-WholeBody -> (J, 2) + (J,) in names.KP order (Neck, midHip = averages)."""
    J = len(KP)
    out, conf = np.full((J, 2), np.nan), np.zeros(J)
    for n, i in WHOLEBODY.items():
        out[KPI[n]], conf[KPI[n]] = kps[i], scores[i]
    for n, (a, b) in (("Neck", ("LShoulder", "RShoulder")), ("midHip", ("LHip", "RHip"))):
        out[KPI[n]] = (out[KPI[a]] + out[KPI[b]]) / 2
        conf[KPI[n]] = min(conf[KPI[a]], conf[KPI[b]])
    return out, conf


def iou(a, b):
    x0, y0, x1, y1 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, x1 - x0) * max(0.0, y1 - y0)
    ua = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / ua if ua > 0 else 0.0


class Tracker:
    """Follows one person: the largest at the start, then the best overlap. Never jumps to a bystander."""

    def __init__(self, min_iou=0.2, max_lost=15):
        self.box, self.lost, self.min_iou, self.max_lost = None, 0, min_iou, max_lost

    def pick(self, boxes):
        if not len(boxes):
            self.lost += 1
            return None
        if self.box is None:
            i = int(np.argmax([(b[2] - b[0]) * (b[3] - b[1]) for b in boxes]))
        else:
            scores = [iou(self.box, b) for b in boxes]
            i = int(np.argmax(scores))
            if scores[i] < self.min_iou:
                self.lost += 1
                if self.lost > self.max_lost:
                    self.box = None
                return None
        self.box, self.lost = list(map(float, boxes[i][:4])), 0
        return i


class Pose2D:
    def __init__(self, device="cuda"):
        from mmpose.apis import MMPoseInferencer

        self.inf = MMPoseInferencer(pose2d=HRNET, det_model=DETECTOR, det_cat_ids=[0], device=device)

    def video(self, frames):
        """frames: iterable of (t, rgb). Returns dict(ts, kp (T,J,2), conf (T,J), boxes (T,4), w, h)."""
        tr, ts, kps, confs, boxes, wh = Tracker(), [], [], [], [], None
        J = len(KP)
        for t, rgb in frames:
            wh = rgb.shape[1], rgb.shape[0]
            res = next(self.inf(rgb[..., ::-1].copy(), return_vis=False, bbox_thr=0.5, nms_thr=0.3))
            people = res["predictions"][0] if res["predictions"] else []
            bxs = [p["bbox"][0] for p in people]
            i = tr.pick(bxs)
            ts.append(t)
            if i is None:
                kps.append(np.full((J, 2), np.nan)), confs.append(np.zeros(J)), boxes.append([np.nan] * 4)
                continue
            k, c = wholebody_to_kp(np.asarray(people[i]["keypoints"], float), np.asarray(people[i]["keypoint_scores"], float))
            kps.append(k), confs.append(c), boxes.append(list(map(float, bxs[i][:4])))
        return {"ts": np.asarray(ts), "kp": np.asarray(kps), "conf": np.asarray(confs), "boxes": np.asarray(boxes),
                "w": wh[0] if wh else 0, "h": wh[1] if wh else 0}


class Boxes:
    """Person boxes only: RTMDet (MMDetection, Apache-2.0; COCO detection labels CC BY 4.0), same tracker as Pose2D.
    The live job uses this with Sapiens2 keypoints, so HRNet (COCO-WholeBody, non-commercial labels) never runs."""

    def __init__(self, device="cuda"):
        from mmdet.apis import DetInferencer

        self.inf = DetInferencer(model=DETECTOR, device=device)

    def video(self, frames, min_score=0.5):
        """frames: iterable of (t, rgb). Returns dict(ts, boxes (T,4) xyxy, NaN where the athlete was lost, w, h)."""
        tr, ts, boxes, wh = Tracker(), [], [], None
        for t, rgb in frames:
            wh = rgb.shape[1], rgb.shape[0]
            p = self.inf(rgb[..., ::-1].copy(), return_vis=False, no_save_pred=True)["predictions"][0]
            bxs = [list(map(float, b[:4])) for b, lab, s in zip(p["bboxes"], p["labels"], p["scores"])
                   if int(lab) == 0 and float(s) >= min_score]
            i = tr.pick(bxs)
            ts.append(t)
            boxes.append([np.nan] * 4 if i is None else bxs[i])
        return {"ts": np.asarray(ts), "boxes": np.asarray(boxes, float).reshape(-1, 4),
                "w": wh[0] if wh else 0, "h": wh[1] if wh else 0}


class Body3D:
    def __init__(self, hf_repo="facebook/sam-3d-body-dinov3", device="cuda"):
        from sam_3d_body import SAM3DBodyEstimator, load_sam_3d_body_hf

        model, cfg = load_sam_3d_body_hf(hf_repo, device=device)
        self.est = SAM3DBodyEstimator(sam_3d_body_model=model, model_cfg=cfg, human_detector=None,
                                      human_segmentor=None, fov_estimator=None)

    def video(self, frames, boxes, K=None):
        """frames: (t, rgb); boxes: (T, 4) from Pose2D (NaN = athlete not seen). Returns (ts, (T, 70, 3)) metres,
        camera frame (x right, y down, z forward), NaN where the athlete wasn't seen."""
        import torch

        cam = None if K is None else torch.as_tensor(np.asarray(K, np.float32))[None]
        ts, out = [], []
        for (t, rgb), b in zip(frames, boxes):
            ts.append(t)
            if not np.isfinite(b).all():
                out.append(np.full((70, 3), np.nan))
                continue
            r = self.est.process_one_image(rgb, bboxes=np.asarray([b], np.float32), cam_int=cam, inference_type="body")
            if not r:
                out.append(np.full((70, 3), np.nan))
                continue
            o = r[0]
            out.append(np.asarray(o["pred_keypoints_3d"], float) + np.asarray(o["pred_cam_t"], float)[None])
        return np.asarray(ts), np.stack(out)
