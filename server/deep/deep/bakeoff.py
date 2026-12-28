"""Keypoint front-end bake-off on OpenCap's lab recordings (public-dataset bench test, not a validation).

For every trial and set-up (two phones = path A, one phone = path B) and every front-end, the OpenSim joint angles are
compared with the lab's marker-based inverse kinematics:
- knee, hip and ankle flexion (sagittal), and hip adduction (frontal): straight from the two .mot files;
- knee frontal-plane angle ("knee cave"): the OpenSim model's knee has one degree of freedom, so neither IK file has a
  knee frontal angle. It is computed the same way from both sides' 3D markers instead: the knee frontal-plane
  projection angle (FPPA) between thigh and shank, in the plane facing the pelvis, positive = knee inside the
  hip-to-ankle line (valgus). Reference: the lab's marker file (.trc); ours: the markers OpenSim was given.
Per joint: RMSE and bias (mean of ours − lab), after the small time alignment in bench.compare.
"""
import io
import math
import os
import pickle
import re

import numpy as np

from . import bench

LABEL = "public-dataset bench test (OpenCap lab recordings, marker-based reference) — not a validation"
JOINTS = ["kneeR", "kneeL", "hipR", "hipL", "ankleR", "ankleL", "hipAddR", "hipAddL", "kneeFrontalR", "kneeFrontalL"]
TITLE = {"knee": "Knee flexion", "hip": "Hip flexion", "ankle": "Ankle flexion", "hipAdd": "Hip adduction (frontal)",
         "kneeFrontal": "Knee frontal angle / knee cave (FPPA)"}


# ---------- Reading the dataset ----------

def read_trc(path):
    """OpenSim/Vicon .trc -> (time (T,), {marker: (T, 3)} in metres). Units from the header (mm or m)."""
    with open(path) as fh:
        rows = fh.read().split("\n")
    units = rows[2].split("\t")[4].strip().lower() if len(rows) > 2 and len(rows[2].split("\t")) > 4 else "m"
    scale = 0.001 if units.startswith("mm") else 1.0
    names = [n.strip() for n in rows[3].split("\t")[2:] if n.strip()]
    data = []
    for r in rows[5:]:
        if not r.strip():
            continue
        vals = r.split("\t")
        data.append([float(v) if v.strip() else np.nan for v in vals[:2 + 3 * len(names)]])
    width = 2 + 3 * len(names)
    data = np.array([d + [np.nan] * (width - len(d)) for d in data], float)
    t = data[:, 1]
    return t, {n: data[:, 2 + 3 * i:5 + 3 * i] * scale for i, n in enumerate(names)}


class _NumpyOnly(pickle.Unpickler):
    """The dataset's camera files are Python pickles. A pickle can run code when loaded, so only the classes a
    dictionary of numpy arrays needs are allowed; anything else stops the load."""
    ALLOWED = {("numpy.core.multiarray", "_reconstruct"), ("numpy._core.multiarray", "_reconstruct"),
               ("numpy", "ndarray"), ("numpy", "dtype"), ("numpy.core.multiarray", "scalar"),
               ("numpy._core.multiarray", "scalar"), ("collections", "OrderedDict"), ("builtins", "float"),
               ("builtins", "int"), ("builtins", "list"), ("builtins", "dict"), ("builtins", "tuple")}

    def find_class(self, module, name):
        if (module, name) in self.ALLOWED:
            return super().find_class(module, name)
        raise pickle.UnpicklingError(f"refused to load {module}.{name} from a camera file")


def load_camera(path):
    """OpenCap cameraIntrinsicsExtrinsics.pickle -> dict(K (3,3), R (3,3), t (3,) metres, size (w, h) or None)."""
    with open(path, "rb") as fh:
        d = _NumpyOnly(io.BytesIO(fh.read()), encoding="latin1").load()
    K = np.asarray(d.get("intrinsicMat"), float)
    R = np.asarray(d.get("rotation"), float)
    t = np.asarray(d.get("translation"), float).reshape(3)
    if np.abs(t).max() > 50:  # OpenCap stores millimetres
        t = t / 1000.0
    size = d.get("imageSize")
    size = tuple(int(v) for v in np.asarray(size).reshape(-1)[:2][::-1]) if size is not None else None
    return {"K": K, "R": R, "t": t, "size": size}


def relative_pose(cam1, cam2):
    """Camera 2's pose in camera 1's frame (x2 = R x1 + t), from two world-to-camera extrinsics."""
    R = cam2["R"] @ cam1["R"].T
    return R, cam2["t"] - R @ cam1["t"]


def find_camera_file(video_path):
    """Nearest cameraIntrinsicsExtrinsics.pickle for the camera that recorded video_path (same 'Cam<N>' folder)."""
    m = bench.CAM_RE.search(video_path.replace(os.sep, "/"))
    d = os.path.dirname(video_path)
    for _ in range(6):
        for root, _, files in os.walk(d):
            for f in files:
                p = os.path.join(root, f)
                if f.lower().startswith("cameraintrinsicsextrinsics") and f.endswith(".pickle"):
                    mm = bench.CAM_RE.search(p.replace(os.sep, "/"))
                    if m and mm and mm.group(1) == m.group(1):
                        return p
        d = os.path.dirname(d)
    return None


def find_trc(mot_path):
    """The lab marker file for a mocap IK file: same trial name, .trc, under a 'MarkerData' folder."""
    trial = os.path.basename(mot_path)[:-4]
    d = os.path.dirname(mot_path)
    for _ in range(5):
        d = os.path.dirname(d)
        for root, _, files in os.walk(d):
            if "MarkerData" in root and "Mocap" in root and trial + ".trc" in files:
                return os.path.join(root, trial + ".trc")
    return None


# ---------- Knee frontal-plane projection angle ----------

def _pick(markers, *names):
    low = {re.sub(r"_study$", "", k).lower().replace(".", "_"): v for k, v in markers.items()}
    for n in names:
        v = low.get(n.lower().replace(".", "_"))
        if v is not None:
            return np.asarray(v, float)
    return None


def _harrington(rasis, lasis, rpsis, lpsis, side):
    """Hip joint centre from the pelvis markers (Harrington et al. 2007, J Biomech 40:595), metres."""
    mid_a, mid_p = (rasis + lasis) / 2, (rpsis + lpsis) / 2
    z = rasis - lasis
    pw = np.linalg.norm(z, axis=1, keepdims=True)
    z = z / pw
    x = mid_a - mid_p
    x = x - (x * z).sum(1, keepdims=True) * z
    pd = np.linalg.norm(x, axis=1, keepdims=True)
    x = x / pd
    y = np.cross(z, x)
    s = 1.0 if side == "R" else -1.0
    return mid_a + x * (-0.24 * pd - 0.0099) + y * (-0.30 * pw - 0.0109) + z * s * (0.33 * pw + 0.0073)


def leg_points(markers, side):
    """(hip centre, knee centre, ankle centre, pelvis right->left unit axis) for one leg, from either lab-style
    markers (ASIS/PSIS, lateral + medial knee and ankle; hip centre from RHJC if present, else Harrington) or video
    keypoints (RHip/RKnee/RAnkle). Any missing -> None."""
    s, o = side.lower(), "l" if side == "R" else "r"
    knee, mknee = _pick(markers, f"{s}_knee", f"{side}_knee", f"{s}knee"), _pick(markers, f"{s}_mknee", f"{side}_mknee")
    ankle, mankle = _pick(markers, f"{s}_ankle", f"{side}_ankle"), _pick(markers, f"{s}_mankle", f"{side}_mankle")
    rasis, lasis = _pick(markers, "r_ASIS", "RASIS"), _pick(markers, "L_ASIS", "LASIS")
    if all(v is not None for v in (knee, mknee, ankle, mankle, rasis, lasis)):
        hjc = _pick(markers, f"{side}HJC", f"{s}_HJC")
        if hjc is None:
            rpsis, lpsis = _pick(markers, "r_PSIS", "RPSIS"), _pick(markers, "L_PSIS", "LPSIS")
            if rpsis is None or lpsis is None:
                return None
            hjc = _harrington(rasis, lasis, rpsis, lpsis, side)
        return hjc, (knee + mknee) / 2, (ankle + mankle) / 2, lasis - rasis
    S = "R" if side == "R" else "L"
    hip, k, a = _pick(markers, f"{S}Hip"), _pick(markers, f"{S}Knee"), _pick(markers, f"{S}Ankle")
    other = _pick(markers, ("LHip" if side == "R" else "RHip"))
    if any(v is None for v in (hip, k, a, other)):
        return None
    lr = other - hip if side == "R" else hip - other
    return hip, k, a, lr


def knee_fppa(markers, side, up=(0.0, 1.0, 0.0)):
    """Knee frontal-plane projection angle (degrees) per frame, positive = valgus (knee inside the hip-ankle line).
    'up' is the vertical axis of the markers' frame (OpenSim: +Y)."""
    pts = leg_points(markers, side)
    if pts is None:
        return None
    H, K, A, lr = pts
    up = np.asarray(up, float)
    lr = lr - (lr @ up)[:, None] * up
    lr = lr / np.linalg.norm(lr, axis=1, keepdims=True)

    def proj(P):  # onto the frontal plane: (towards the left side, up) coordinates
        return np.stack([(P * lr).sum(1), P @ up], axis=1)

    h, k, a = proj(H), proj(K), proj(A)
    th, sh = h - k, a - k
    cosang = (th * sh).sum(1) / (np.linalg.norm(th, axis=1) * np.linalg.norm(sh, axis=1))
    ang = 180.0 - np.degrees(np.arccos(np.clip(cosang, -1, 1)))
    # Knee's sideways offset from the hip-ankle line, towards the body's midline = valgus (+).
    ha = a - h
    u = (k - h) - ((k - h) * ha).sum(1, keepdims=True) / (ha * ha).sum(1, keepdims=True) * ha
    medial = 1.0 if side == "R" else -1.0  # lr points right->left, so the right knee's medial side is +lr
    sign = np.sign(u[:, 0] * medial)
    return ang * np.where(sign == 0, 1.0, sign)


def detect_up(markers):
    """The markers' vertical axis: the average direction from the ankle centres to the hip centres (works whichever
    way up the lab or our pipeline stored them)."""
    v = []
    for side in ("R", "L"):
        p = leg_points(markers, side)
        if p is not None:
            d = np.nanmean(p[0] - p[2], axis=0)
            if np.isfinite(d).all():
                v.append(d)
    if not v:
        return np.array([0.0, 1.0, 0.0])
    u = np.mean(v, axis=0)
    return u / np.linalg.norm(u)


def add_fppa(series, markers, t=None):
    """Adds kneeFrontalR/L (degrees) to a series dict {'t', field: array}; markers sampled at series['t'] or t."""
    out = dict(series)
    up = detect_up(markers)
    for side in ("R", "L"):
        v = knee_fppa(markers, side, up=up)
        if v is not None:
            if t is not None and len(t) != len(out["t"]):
                v = np.interp(out["t"], t, v)
            out[f"kneeFrontal{side}"] = v
    return out


# ---------- Comparing and reporting ----------

def compare(ref_mot, ref_trc, est_series, est_markers, max_lag_s=0.5):
    """bench.compare on the IK angles, plus the knee frontal angle from both sides' markers (same time shift)."""
    c = bench.compare(ref_mot, est_series, max_lag_s=max_lag_s)
    if ref_trc is None or est_markers is None:
        return c
    t_ref, mk_ref = ref_trc
    est = add_fppa({"t": np.asarray(est_series["t"], float)}, est_markers)
    t_est = np.asarray(est["t"], float) + c["lagS"]
    up_ref = detect_up(mk_ref)
    for side in ("R", "L"):
        k = f"kneeFrontal{side}"
        r = knee_fppa(mk_ref, side, up=up_ref)
        if k not in est or r is None:
            continue
        d = bench._on(t_est, est[k], t_ref) - r
        e = bench.errors(d)
        if e:
            c["fields"][k] = {**e, "plane": "frontal"}
            c["diffs"][k] = d[np.isfinite(d)]
    return c


def pool(trials):
    """trials: compare() outputs. Pooled RMSE and bias per joint (all samples of all trials together)."""
    by = {}
    for tr in trials:
        for k, d in tr["diffs"].items():
            by.setdefault(k, []).append(np.asarray(d, float))
    return {k: {**bench.errors(np.concatenate(v)), "trials": len(v)} for k, v in by.items() if bench.errors(np.concatenate(v))}


def table_md(pooled, configs):
    """pooled: {config: {joint: errors}}. One row per joint, RMSE and bias per config."""
    head = "| Joint | " + " | ".join(f"{c} RMSE | {c} bias" for c in configs) + " |"
    lines = [head, "|---|" + "---|---|" * len(configs)]
    for j in JOINTS:
        base = re.sub(r"[RL]$", "", j)
        cells = []
        for c in configs:
            e = pooled.get(c, {}).get(j)
            cells += [f"{e['rmse']:.1f}" if e else "–", f"{e['bias']:+.1f}" if e else "–"]
        lines.append(f"| {TITLE.get(base, base)} {j[-1]} | " + " | ".join(cells) + " |")
    return "\n".join(lines)


def mean_rmse(pooled_cfg, joints=JOINTS):
    v = [pooled_cfg[j]["rmse"] for j in joints if j in pooled_cfg]
    return round(float(np.mean(v)), 2) if v else math.nan
