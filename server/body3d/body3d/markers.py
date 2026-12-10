"""MHR70 keypoints -> the OpenPose-style marker names of OpenCap's LaiUhlrich2022 marker set -> a .trc file."""
import math

import numpy as np

from .model import MHR70

# Marker names from opencap-core opensimPipeline/Models/LaiUhlrich2022_markers_openpose.xml (commit e5d29f1).
MARKERS = {
    "Neck": "neck", "RShoulder": "right_shoulder", "LShoulder": "left_shoulder", "RHip": "right_hip",
    "LHip": "left_hip", "RKnee": "right_knee", "LKnee": "left_knee", "RAnkle": "right_ankle", "LAnkle": "left_ankle",
    "RHeel": "right_heel", "LHeel": "left_heel", "RSmallToe": "right_small_toe", "LSmallToe": "left_small_toe",
    "RBigToe": "right_big_toe", "LBigToe": "left_big_toe", "RElbow": "right_elbow", "LElbow": "left_elbow",
    "RWrist": "right_wrist", "LWrist": "left_wrist",
}
NAMES = list(MARKERS) + ["midHip"]


def level(kps, pitch_deg=0.0):
    """Undo the phone tilting down by pitch_deg (rotation about the camera's x axis). kps: (..., 3) camera frame."""
    p = math.radians(-pitch_deg)
    c, s = math.cos(p), math.sin(p)
    out = np.array(kps, float)
    y, z = out[..., 1].copy(), out[..., 2].copy()
    out[..., 1], out[..., 2] = y * c - z * s, y * s + z * c
    return out


def to_opensim(kps):
    """Camera (x right, y down, z forward) -> OpenSim (X forward-ish, Y up, Z right-ish), a proper rotation.
    The pelvis is free in OpenSim, so which way the athlete faces doesn't change the joint angles."""
    k = np.asarray(kps, float)
    return np.stack([-k[..., 2], -k[..., 1], -k[..., 0]], axis=-1)


def marker_array(kps_os):
    """(T, 70, 3) OpenSim frame -> (T, M, 3) in NAMES order."""
    cols = [kps_os[:, MHR70[MARKERS[n]]] for n in MARKERS]
    cols.append((kps_os[:, MHR70["left_hip"]] + kps_os[:, MHR70["right_hip"]]) / 2)
    return np.stack(cols, axis=1)


def write_trc(path, ts, markers, names=NAMES):
    ts = np.asarray(ts, float)
    rate = 1 / np.median(np.diff(ts)) if len(ts) > 1 else 30.0
    T, M = markers.shape[:2]
    lines = [
        f"PathFileType\t4\t(X/Y/Z)\t{path.rsplit('/', 1)[-1]}",
        "DataRate\tCameraRate\tNumFrames\tNumMarkers\tUnits\tOrigDataRate\tOrigDataStartFrame\tOrigNumFrames",
        f"{rate:.4f}\t{rate:.4f}\t{T}\t{M}\tm\t{rate:.4f}\t1\t{T}",
        "Frame#\tTime\t" + "\t\t\t".join(names) + "\t\t",
        "\t\t" + "\t".join(f"X{i + 1}\tY{i + 1}\tZ{i + 1}" for i in range(M)),
        "",
    ]
    for f in range(T):
        lines.append(f"{f + 1}\t{ts[f]:.5f}\t" + "\t".join(f"{v:.6f}" for v in markers[f].reshape(-1)))
    with open(path, "w") as fh:
        fh.write("\n".join(lines) + "\n")


def read_trc(path):
    """(ts, names, markers (T, M, 3)). Used by the tests' stand-in OpenSim."""
    with open(path) as fh:
        rows = fh.read().split("\n")
    names = [n for n in rows[3].split("\t")[2:] if n]
    data = [r.split("\t") for r in rows[6:] if r.strip()]
    ts = np.array([float(r[1]) for r in data])
    vals = np.array([[float(v) for v in r[2:2 + 3 * len(names)]] for r in data]).reshape(len(data), len(names), 3)
    return ts, names, vals


def standing_window(ts, kps_os, seconds=0.5):
    """Time range where the knees are straightest (used to scale the model to the athlete)."""
    def knee(h, k, a):
        u, w = h - k, a - k
        cos = (u * w).sum(-1) / (np.linalg.norm(u, axis=-1) * np.linalg.norm(w, axis=-1) + 1e-9)
        return 180 - np.degrees(np.arccos(np.clip(cos, -1, 1)))

    m = MHR70
    bend = (knee(kps_os[:, m["left_hip"]], kps_os[:, m["left_knee"]], kps_os[:, m["left_ankle"]]) +
            knee(kps_os[:, m["right_hip"]], kps_os[:, m["right_knee"]], kps_os[:, m["right_ankle"]])) / 2
    dt = np.median(np.diff(ts)) if len(ts) > 1 else 1 / 30
    n = max(1, min(len(ts), int(round(seconds / dt))))
    avg = np.convolve(bend, np.ones(n) / n, mode="valid")
    i = int(np.argmin(avg))
    return float(ts[i]), float(ts[i + n - 1])
