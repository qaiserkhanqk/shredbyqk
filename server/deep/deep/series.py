"""Joint-angle series from OpenSim's output and the 3D keypoints, with the app's field names."""
import numpy as np

from .names import COORDS, KPI


def trunk_angles(X):
    """Trunk lean (forward +) and side-bend (left +) in degrees from keypoints X (T, J, 3) in OpenSim axes
    (Y up, X forward, Z right). Same definitions as js/lab3d.js measure() and server/body3d report.trunk_angles."""
    hip = X[:, KPI["midHip"]]
    trunk = X[:, KPI["Neck"]] - hip
    right = X[:, KPI["RHip"]] - X[:, KPI["LHip"]]
    up = np.array([0.0, 1.0, 0.0])
    right = right - np.outer(right @ up, up)
    right /= np.linalg.norm(right, axis=1, keepdims=True) + 1e-9
    fwd = np.cross(up, right)
    lean = np.degrees(np.arctan2((trunk * fwd).sum(1), trunk @ up))
    side = np.degrees(np.arctan2((trunk * -right).sum(1), trunk @ up))
    return lean, side


def from_mot(mot, ts, X):
    """{'t', field: (T,) degrees, '_hipHeight', '_wristL', '_wristR'} on OpenSim's time base."""
    t = np.asarray(mot["time"], float)
    out = {"t": t}
    for k, c in COORDS.items():
        if c in mot:
            out[k] = np.asarray(mot[c], float)
    lean, side = trunk_angles(X)
    out["trunkLean"] = np.interp(t, ts, lean)
    out["sideBend"] = np.interp(t, ts, side)
    out["_hipHeight"] = np.interp(t, ts, X[:, KPI["midHip"], 1])
    out["_wristL"] = np.interp(t, ts, X[:, KPI["LWrist"], 1])
    out["_wristR"] = np.interp(t, ts, X[:, KPI["RWrist"], 1])
    return out


def resample(S, t_new):
    """Every column of a series dict on a new time base (NaN outside the original range)."""
    t = S["t"]
    out = {"t": np.asarray(t_new, float)}
    for k, v in S.items():
        if k == "t":
            continue
        v = np.asarray(v, float)
        ok = np.isfinite(v)
        col = np.full(len(t_new), np.nan)
        if ok.sum() >= 2:
            inside = (t_new >= t[ok][0]) & (t_new <= t[ok][-1])
            col[inside] = np.interp(t_new[inside], t[ok], v[ok])
        out[k] = col
    return out
