"""How much to trust each angle, and how to combine the two paths.

Each path gives each angle an expected error (one standard deviation, degrees). It starts from published errors of
similar methods against marker motion capture and is made worse by what we can see went badly in this clip.
These are planning numbers (estimates of the estimate), not measured errors for Shred: the bench test
(bench/README.md) and, later, a clinic study replace them.

Published starting points (degrees, all joints in the plane named):
- Path A, two calibrated phones (OpenCap, Uhlrich 2023, PLOS Comput Biol): mean 4.5 overall; sagittal about 4,
  frontal about 5, rotation about 7.
- Path B, one phone (SAM 3D Body + OpenSim, CVBW 2026): knee 4.3-5.5, hip flexion 5-8, hip adduction 6-8,
  hip rotation 8-9.5; worse when the camera doesn't face the plane.

Levels shown in the app: up to 6 degrees "good", up to 10 "fair", above 10 "low" (hidden: the coach can open it).
Rotation from one camera is always hidden (research note section 2: don't report it from one phone).
"""
import math

import numpy as np

from .names import PLANE

GOOD, FAIR = 6.0, 10.0
PRIOR_A = {"sagittal": 4.0, "frontal": 5.0, "transverse": 7.0}
# Path B by view: (filmed side-on, filmed front-on). Interpolated by the camera's view angle.
PRIOR_B = {"sagittal": (5.0, 8.0), "frontal": (8.0, 6.0), "transverse": (11.0, 11.0)}
FAST = {"sprint", "kick", "bowling"}  # untested in published work: assume worse
FAST_FACTOR = 1.3


def sd_path_a(plane, *, reproj_px=5.0, board=False, cams_angle_deg=60.0, tracked=1.0, preset="squat"):
    """Expected error of a Path A angle. reproj_px: mean reprojection error; cams_angle_deg: angle between the two
    phones' viewing directions (30-90 is good for triangulation)."""
    sd = PRIOR_A[plane]
    sd *= 1.0 if board else 1.25            # calibrated from the body, not a board
    sd *= max(1.0, reproj_px / 8.0)         # keypoints that don't agree between phones
    if cams_angle_deg < 25:
        sd *= 2.0                           # phones nearly side by side: depth is poorly fixed
    elif cams_angle_deg > 150:
        sd *= 1.3                           # facing each other: some joints hidden from both
    sd /= max(0.5, min(1.0, tracked))
    if preset in FAST:
        sd *= FAST_FACTOR
    return sd


def sd_path_b(plane, *, view_deg=90.0, tracked=1.0, preset="squat"):
    """Expected error of a Path B angle. view_deg: 90 = filmed side-on, 0 = filmed front-on (or from behind)."""
    side, front = PRIOR_B[plane]
    a = math.radians(max(0.0, min(90.0, view_deg)))
    sd = side * math.sin(a) ** 2 + front * math.cos(a) ** 2
    sd /= max(0.5, min(1.0, tracked))
    if preset in FAST:
        sd *= FAST_FACTOR
    return sd


def level(sd):
    return "good" if sd <= GOOD else "fair" if sd <= FAIR else "low"


def combine(series, sds, *, single_camera=None):
    """series: {'A': S_a, 'B': S_b} on the same time base (either may be missing); sds: {'A': {k: sd}, 'B': {...}}.
    Returns (S, reliability) where reliability[k] = {sd, level, plane, sources, weightA, disagreeDeg?, shown}."""
    paths = [p for p in ("A", "B") if series.get(p) is not None]
    if not paths:
        raise ValueError("No analysis path produced angles.")
    t = series[paths[0]]["t"]
    S, rel = {"t": t}, {}
    keys = sorted({k for p in paths for k in series[p] if k in PLANE})
    for k in keys:
        have = [p for p in paths if k in series[p] and np.isfinite(series[p][k]).any()]
        if not have:
            continue
        plane = PLANE[k]
        if len(have) == 1:
            p = have[0]
            v, sd = np.asarray(series[p][k], float), sds[p][k]
            info = {"sources": [p], "weightA": 1.0 if p == "A" else 0.0}
        else:
            a, b = np.asarray(series["A"][k], float), np.asarray(series["B"][k], float)
            sa, sb = sds["A"][k], sds["B"][k]
            wa, wb = 1 / sa ** 2, 1 / sb ** 2
            both = np.isfinite(a) & np.isfinite(b)
            v = np.where(both, (wa * a + wb * b) / (wa + wb), np.where(np.isfinite(a), a, b))
            sd = math.sqrt(1 / (wa + wb))
            d = float(np.sqrt(np.nanmean((a - b)[both] ** 2))) if both.any() else 0.0
            expected = math.sqrt(sa ** 2 + sb ** 2)
            info = {"sources": ["A", "B"], "weightA": round(wa / (wa + wb), 2), "disagreeDeg": round(d, 1)}
            if d > 2 * expected:  # the two methods disagree more than their own errors explain
                sd = max(sd, d / 2)
                info["note"] = "The two methods disagreed on this angle."
        lv = level(sd)
        shown = lv != "low"
        if plane == "transverse" and info["sources"] == ["B"]:
            shown, lv = False, "low"
        rel[k] = {"sd": round(sd, 1), "level": lv, "plane": plane, "shown": shown, **info}
        S[k] = v
    for p in paths:  # helper columns (hip height, wrists) from the best available path
        for k, v in series[p].items():
            if k.startswith("_") and k not in S:
                S[k] = v
    return S, rel
