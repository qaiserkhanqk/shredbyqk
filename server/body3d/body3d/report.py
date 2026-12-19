"""Joint-angle series and the summary, using the same field names as the app's lab (js/lab3d.js) where they exist."""
import math

import numpy as np

from .model import MHR70

# OpenSim coordinate (LaiUhlrich2022, degrees, flexion +) -> the app's field name.
COORDS = {
    "kneeL": "knee_angle_l", "kneeR": "knee_angle_r", "hipL": "hip_flexion_l", "hipR": "hip_flexion_r",
    "elbowL": "elbow_flex_l", "elbowR": "elbow_flex_r", "separation": "lumbar_rotation", "pelvisRot": "pelvis_rotation",
    # Extra from the 3D model (no field in the two-camera lab):
    "hipAddL": "hip_adduction_l", "hipAddR": "hip_adduction_r", "hipRotL": "hip_rotation_l", "hipRotR": "hip_rotation_r",
    "ankleL": "ankle_angle_l", "ankleR": "ankle_angle_r",
}
METRICS = {
    "kneeL": "Knee bend, left", "kneeR": "Knee bend, right", "hipL": "Hip bend, left", "hipR": "Hip bend, right",
    "elbowL": "Elbow bend, left", "elbowR": "Elbow bend, right", "trunkLean": "Trunk lean (forward +)",
    "sideBend": "Trunk side-bend (left +)", "separation": "Hip–shoulder separation", "pelvisRot": "Pelvis rotation",
    "hipAddL": "Hip in/out, left (in +)", "hipAddR": "Hip in/out, right (in +)", "hipRotL": "Hip turn, left",
    "hipRotR": "Hip turn, right", "ankleL": "Ankle bend, left", "ankleR": "Ankle bend, right",
}
# Same movement presets as js/lab3d.js. Knee valgus and shoulder rotation aren't produced by this model
# (the knee is a hinge; there is no separate shoulder-line angle), so hip in/out is shown instead for squats.
PRESETS = {
    "squat": ("Squat / landing", "deepest", ["kneeL", "kneeR", "hipL", "hipR", "trunkLean", "hipAddL", "hipAddR", "sideBend"]),
    "bowling": ("Cricket: fast bowling", "release", ["elbowL", "elbowR", "kneeL", "kneeR", "sideBend", "trunkLean", "separation"]),
    "sprint": ("Sprint / acceleration", "none", ["kneeL", "kneeR", "hipL", "hipR", "trunkLean", "separation"]),
    "kick": ("Football: kicking", "none", ["kneeL", "kneeR", "hipL", "hipR", "separation", "trunkLean", "sideBend"]),
    "other": ("Any movement", "none", ["kneeL", "kneeR", "hipL", "hipR", "elbowL", "elbowR", "trunkLean", "sideBend", "separation"]),
}
NOTES = [
    "Estimate from one camera, processed on the app's server. Angles are about ±5–10° in published tests of "
    "similar methods; turning and side-to-side angles are less reliable than bending seen side-on.",
    "Hip bend here is the thigh against the pelvis (the two-camera lab measures thigh against trunk), so the numbers differ.",
    "Coaching and screening grade. Not a medical test.",
]


def trunk_angles(kps_os):
    """Trunk lean (forward +) and side-bend (left +) from the 3D keypoints, defined as in js/lab3d.js measure()."""
    m = MHR70
    hip = (kps_os[:, m["left_hip"]] + kps_os[:, m["right_hip"]]) / 2
    trunk = kps_os[:, m["neck"]] - hip
    right = kps_os[:, m["right_hip"]] - kps_os[:, m["left_hip"]]
    up = np.array([0.0, 1.0, 0.0])
    right = right - np.outer(right @ up, up)
    right /= np.linalg.norm(right, axis=1, keepdims=True) + 1e-9
    fwd = np.cross(up, right)  # facing direction (OpenSim: Y up x Z right = X forward)
    left = -right
    lean = np.degrees(np.arctan2((trunk * fwd).sum(1), trunk @ up))
    side = np.degrees(np.arctan2((trunk * left).sum(1), trunk @ up))
    return lean, side


def series(ts, mot, kps_os):
    t = np.asarray(mot["time"], float)
    out = {"t": t}
    for k, c in COORDS.items():
        if c in mot:
            out[k] = np.asarray(mot[c], float)
    lean, side = trunk_angles(kps_os)
    out["trunkLean"] = np.interp(t, ts, lean)
    out["sideBend"] = np.interp(t, ts, side)
    m = MHR70
    out["_hipHeight"] = np.interp(t, ts, (kps_os[:, m["left_hip"], 1] + kps_os[:, m["right_hip"], 1]) / 2)
    out["_wristL"] = np.interp(t, ts, kps_os[:, m["left_wrist"], 1])
    out["_wristR"] = np.interp(t, ts, kps_os[:, m["right_wrist"], 1])
    return out


def _r(v):
    return None if v is None or not math.isfinite(v) else round(float(v), 1)


def build(S, preset="squat", bowl_arm="R"):
    name, key, keys = PRESETS.get(preset, PRESETS["other"])
    t = S["t"]
    ki, label = None, None
    if key == "deepest":
        ki, label = int(np.argmin(S["_hipHeight"])), "Deepest point"
    elif key == "release":
        ki, label = int(np.argmax(S["_wristL" if bowl_arm == "L" else "_wristR"])), "Ball release (bowling hand highest)"
    rows = []
    for k in keys:
        if k not in S:
            continue
        v = S[k][np.isfinite(S[k])]
        if not len(v):
            continue
        rows.append({"k": k, "name": METRICS[k], "min": _r(v.min()), "max": _r(v.max()), "range": _r(v.max() - v.min()),
                     "at": None if ki is None else _r(S[k][ki])})
    asym, flags = [], []
    for a, b, nm in (("kneeL", "kneeR", "Knee bend"), ("hipL", "hipR", "Hip bend")):
        if a in keys and a in S and b in S:
            A, B = float(np.nanmax(S[a])), float(np.nanmax(S[b]))
            d, pct = abs(A - B), round(abs(A - B) / max(1, max(A, B)) * 100)
            asym.append({"name": nm, "left": _r(A), "right": _r(B), "diff": _r(d), "pct": pct})
            if d >= 10 and pct >= 10:
                flags.append(f"{nm}: about {round(d)}° difference between left and right. Worth checking strength and "
                             f"mobility on the {'left' if A < B else 'right'}.")
    if preset == "bowling" and ki is not None:
        e = "elbowL" if bowl_arm == "L" else "elbowR"
        if e in S:
            hz = 1 / np.median(np.diff(t)) if len(t) > 1 else 30
            fr = max(0, ki - round(0.15 * hz))
            before = float(np.max(S[e][fr:ki + 1]))
            ext = before - float(S[e][ki])
            flags.append(f"Bowling elbow: straightened about {round(ext)}° in the last 0.15 s before release. One camera "
                         "can't judge this reliably: screening only, official tests use accredited labs.")
    return {
        "preset": name,
        "key": None if ki is None else {"i": ki, "t": _r(t[ki]), "label": label},
        "rows": rows, "asym": asym, "flags": flags, "notes": NOTES,
    }


def public_series(S):
    """The time series sent to the app (1 decimal place, no internal helper columns)."""
    return {k: [None if not math.isfinite(x) else round(float(x), 1) for x in v] for k, v in S.items() if not k.startswith("_")}
