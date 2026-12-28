"""Everything after the neural networks: Path A (two phones), Path B (one phone), combining, the answer.

The GPU parts (2D keypoints, SAM 3D Body) run in separate Modal functions; this module only does maths and OpenSim,
so it runs on a cheap CPU container and in the tests (with OpenSim and the augmenter swapped for stand-ins).
"""
import math
import os
import tempfile

import numpy as np

from . import augment, events, fuse, geometry as G, osim, result, series
from .names import AUG_LOWER_IN, AUG_UPPER_IN, KP, KPI, MHR70, PLANE

CUTOFF = {"squat": 6.0, "other": 8.0, "bowling": 12.0, "kick": 12.0, "sprint": 12.0}
OPENPOSE_FILES = {"model": "LaiUhlrich2022.osim", "markers": "LaiUhlrich2022_markers_openpose.xml",
                  "scale": "Setup_scaling_LaiUhlrich2022_openpose.xml", "ik": "Setup_IK_openpose.xml"}


# ---------- small helpers ----------

def fill_and_smooth(ts, X, hz, cutoff, max_gap_s=0.5):
    """Linear fill of gaps up to max_gap_s, then zero-lag 4th-order Butterworth. X (T, J, 3). Returns X, tracked."""
    from scipy.signal import butter, filtfilt

    X = np.array(X, float)
    T = len(ts)
    ok_frames = np.isfinite(X).all(axis=(1, 2))
    tracked = float(ok_frames.mean()) if T else 0.0
    flat = X.reshape(T, -1)
    for j in range(flat.shape[1]):
        col = flat[:, j]
        ok = np.isfinite(col)
        if ok.sum() < 2:
            continue
        filled = np.interp(ts, ts[ok], col[ok])
        # only fill short gaps
        gap = ~ok
        if gap.any():
            idx = np.where(gap)[0]
            runs = np.split(idx, np.where(np.diff(idx) > 1)[0] + 1)
            for r in runs:
                if len(r) and (ts[min(r[-1] + 1, T - 1)] - ts[max(r[0] - 1, 0)]) <= max_gap_s and r[0] > 0 and r[-1] < T - 1:
                    col[r] = filled[r]
        flat[:, j] = col
    X = flat.reshape(X.shape)
    wn = min(0.99, cutoff / (hz / 2))
    if T > 15 and wn > 0:
        b, a = butter(4, wn)
        for j in range(flat.shape[1]):
            col = flat[:, j]
            ok = np.isfinite(col)
            if ok.all():
                flat[:, j] = filtfilt(b, a, col)
        X = flat.reshape(X.shape)
    return X, tracked


def to_world(X, hz):
    st = G.standing_slice(X, 0.5, hz)
    Rw, origin = G.world_frame(X, st)
    return (X - origin) @ Rw.T, Rw, st


def run_opensim(ts, markers, *, setup_dir, files, height_m, mass_kg, standing, work_dir=None):
    with tempfile.TemporaryDirectory(dir=work_dir) as tmp:
        trc = os.path.join(tmp, "markers.trc")
        osim.write_trc(trc, ts, markers)
        t0, t1 = float(ts[standing.start]), float(ts[min(standing.stop, len(ts)) - 1])
        scaled = osim.scale(setup_dir, trc, tmp, height_m, mass_kg, t0, t1, files=files)
        return osim.read_mot(osim.inverse_kinematics(setup_dir, scaled, trc, tmp, float(ts[0]), float(ts[-1]), files=files))


def angle_between_cameras(R):
    return math.degrees(math.acos(np.clip((np.trace(R) - 1) / 2, -1, 1)))


# ---------- Path A: two phones ----------

def path_a(cams, *, height_m, mass_kg, preset, setup_dir, augmenter_dir, boards=None, offset_prior_s=None,
           work_dir=None, predict=None):
    """cams: two dicts from models.Pose2D.video (+ optional 'focal_px'). Camera 1 is the reference clock.
    boards: optional [(R, t), (R, t)] checkerboard poses. Returns dict(S, X, ts, quality, sd)."""
    c1, c2 = cams
    ts = np.asarray(c1["ts"], float)
    hz = 1 / np.median(np.diff(ts))
    # 1. Synchronise camera 2 onto camera 1's clock.
    s1 = G.motion_signal(c1["kp"], c1["conf"])
    s2 = G.shift_series(c2["ts"], G.motion_signal(c2["kp"], c2["conf"]), 0.0, ts)
    lag, sync_score = G.find_lag(s1, np.nan_to_num(s2), hz, prior_s=offset_prior_s)
    kp2 = G.shift_series(c2["ts"], c2["kp"], -lag, ts)
    cf2 = np.nan_to_num(G.shift_series(c2["ts"], c2["conf"], -lag, ts))
    kp1, cf1 = c1["kp"], c1["conf"]
    # 2. Calibrate.
    K1 = np.asarray(c1["K"], float) if c1.get("K") is not None else G.intrinsics(c1["w"], c1["h"], focal_px=c1.get("focal_px"))
    K2 = np.asarray(c2["K"], float) if c2.get("K") is not None else G.intrinsics(c2["w"], c2["h"], focal_px=c2.get("focal_px"))
    if boards and boards[0] is not None and boards[1] is not None:
        R, t = G.relative_from_boards(boards[0], boards[1])
        method, metric = "checkerboard", True
    else:
        cal = G.calibrate_from_person(K1, K2, kp1, cf1, kp2, cf2)
        K1, K2, R, t = cal["K1"], cal["K2"], cal["R"], cal["t"]
        method, metric = "athlete", False
    # 3. Triangulate every frame.
    cams_krt = [(K1, np.eye(3), np.zeros(3)), (K2, R, t)]
    Ps = [G.projection(*c) for c in cams_krt]
    T, J = kp1.shape[:2]
    uv = np.stack([kp1.reshape(-1, 2), kp2.reshape(-1, 2)])
    w = np.stack([cf1.reshape(-1), cf2.reshape(-1)])
    w = np.where(w >= 0.3, w, 0.0)
    X = G.triangulate(Ps, uv, w).reshape(T, J, 3)
    reproj = G.reprojection_error(cams_krt, X.reshape(-1, 3), uv, w)
    study = _triangulate_study(c1, c2, lag, ts, Ps)  # SynthPose's anatomical markers, if this front-end gives them
    if not metric:
        f = G.metric_scale(X, height_m)
        X, t = X * f, t * f
        study = None if study is None else study * f
    # 4. Smooth, level, augment, OpenSim.
    X, tracked = fill_and_smooth(ts, X, hz, CUTOFF.get(preset, 8.0))
    Xw, Rw, st = to_world(X, hz)
    if study is not None:
        study, _ = fill_and_smooth(ts, study, hz, CUTOFF.get(preset, 8.0))
        study = (study - G.world_frame(X, st)[1]) @ Rw.T
    markers = {n: Xw[:, KPI[n]] for n in set(AUG_LOWER_IN + AUG_UPPER_IN + ["midHip"])}
    good = np.isfinite(np.stack(list(markers.values()))).all(axis=(0, 2))
    if good.sum() < hz:  # less than a second where every marker is known
        raise ValueError("The athlete wasn't seen clearly enough by both phones.")
    first, last = np.argmax(good), len(good) - np.argmax(good[::-1])
    sl = slice(first, last)
    ts_c, Xc = ts[sl], Xw[sl]
    markers = {k: np.nan_to_num(v[sl]) for k, v in markers.items()}
    aug = augment.augment(markers, height_m, mass_kg, augmenter_dir, predict=predict)
    direct = 0
    if study is not None:
        aug, direct = use_direct_markers(aug, markers, study[sl], c1["studyNames"])
    st_c = G.standing_slice(Xc, 0.5, hz)
    mot = run_opensim(ts_c, aug, setup_dir=setup_dir, files=osim.AUGMENTED, height_m=height_m, mass_kg=mass_kg,
                      standing=st_c, work_dir=work_dir)
    S = series.from_mot(mot, ts_c, Xc)
    cam_angle = angle_between_cameras(R)
    q = {"calibration": method, "reprojectionPx": round(float(np.nanmean(reproj)), 1), "camerasAngleDeg": round(cam_angle),
         "syncLagS": round(float(lag), 3), "syncScore": round(float(sync_score), 2), "tracked": round(tracked, 3), "hz": round(float(hz), 1),
         "frontend": c1.get("frontend", "hrnet"), "directMarkers": direct}
    sd = {k: fuse.sd_path_a(PLANE[k], reproj_px=q["reprojectionPx"], board=metric, cams_angle_deg=cam_angle,
                            tracked=tracked, preset=preset) for k in PLANE}
    return {"S": S, "X": Xc, "ts": ts_c, "quality": q, "sd": sd, "markers": aug}


def _triangulate_study(c1, c2, lag, ts, Ps):
    if "study" not in c1 or "study" not in c2:
        return None
    s1, w1 = np.asarray(c1["study"], float), np.asarray(c1["studyConf"], float)
    s2 = G.shift_series(c2["ts"], np.asarray(c2["study"], float), -lag, ts)
    w2 = np.nan_to_num(G.shift_series(c2["ts"], np.asarray(c2["studyConf"], float), -lag, ts))
    T, M = s1.shape[:2]
    uv = np.stack([s1.reshape(-1, 2), s2.reshape(-1, 2)])
    w = np.stack([w1.reshape(-1), w2.reshape(-1)])
    w = np.where(w >= 0.3, w, 0.0)
    return G.triangulate(Ps, uv, w).reshape(T, M, 3)


def use_direct_markers(aug, markers, study, names, min_seen=0.8):
    """Put the triangulated anatomical markers in place of the augmenter's guesses for the same landmarks.
    augment() lifts everything by one constant (floor offset); the same lift is applied here. A marker seen in fewer
    than min_seen of the frames is left to the augmenter; single missing frames take the augmenter's value.
    Returns (markers, how many were replaced)."""
    out = dict(aug)
    lift = np.nanmedian(aug["Neck"] - markers["Neck"], axis=0)
    n = 0
    for j, name in enumerate(names):
        if name not in out:
            continue
        m = study[:, j] + lift
        ok = np.isfinite(m).all(axis=1)
        if ok.mean() < min_seen:
            continue
        out[name] = np.where(ok[:, None], m, out[name])
        n += 1
    return out, n


# ---------- Path B: one phone ----------

def mhr_to_kp(K70):
    """(T, 70, 3) MHR70 -> (T, J, 3) names.KP order."""
    T = len(K70)
    X = np.full((T, len(KP), 3), np.nan)
    for n, i in MHR70.items():
        X[:, KPI[n]] = K70[:, i]
    X[:, KPI["midHip"]] = (X[:, KPI["LHip"]] + X[:, KPI["RHip"]]) / 2
    return X


def cam_to_opensim(X):
    """Camera (x right, y down, z forward) -> a right-handed frame with Y up (same as server/body3d markers.to_opensim)."""
    return np.stack([-X[..., 2], -X[..., 1], -X[..., 0]], axis=-1)


def path_b(ts, K70, *, height_m, mass_kg, preset, setup_dir, work_dir=None):
    ts = np.asarray(ts, float)
    hz = 1 / np.median(np.diff(ts))
    X = cam_to_opensim(mhr_to_kp(np.asarray(K70, float)))
    X, tracked = fill_and_smooth(ts, X, hz, CUTOFF.get(preset, 8.0))
    Xw, Rw, st = to_world(X, hz)
    good = np.isfinite(Xw).all(axis=(1, 2))
    if good.sum() < hz:
        raise ValueError("The athlete wasn't seen clearly enough in the video.")
    first, last = np.argmax(good), len(good) - np.argmax(good[::-1])
    sl = slice(first, last)
    ts_c, Xc = ts[sl], np.nan_to_num(Xw[sl])
    names = ["Neck", "RShoulder", "LShoulder", "RHip", "LHip", "RKnee", "LKnee", "RAnkle", "LAnkle", "RHeel", "LHeel",
             "RSmallToe", "LSmallToe", "RBigToe", "LBigToe", "RElbow", "LElbow", "RWrist", "LWrist", "midHip"]
    markers = {n: Xc[:, KPI[n]] for n in names}
    # One camera can't see absolute size: rescale so the legs match the athlete's height (angles don't change).
    f = G.metric_scale(Xc, height_m)
    markers = {k: v * f for k, v in markers.items()}
    Xc = Xc * f
    st_c = G.standing_slice(Xc, 0.5, hz)
    mot = run_opensim(ts_c, markers, setup_dir=setup_dir, files=OPENPOSE_FILES, height_m=height_m, mass_kg=mass_kg,
                      standing=st_c, work_dir=work_dir)
    S = series.from_mot(mot, ts_c, Xc)
    view = G.view_angle_deg(np.stack([np.zeros(3), np.zeros(3), Rw @ np.array([-1.0, 0, 0])]), np.array([1.0, 0, 0]))
    q = {"viewDeg": round(view), "tracked": round(tracked, 3), "hz": round(float(hz), 1)}
    sd = {k: fuse.sd_path_b(PLANE[k], view_deg=view, tracked=tracked, preset=preset) for k in PLANE}
    return {"S": S, "X": Xc, "ts": ts_c, "quality": q, "sd": sd, "markers": markers}


# ---------- Both ----------

def combine(a=None, b=None, *, preset="squat", bowl_arm="R", report_build=None, extra_info=None, timing=None):
    """a, b: outputs of path_a / path_b (either may be None). Returns the answer for the app.
    timing: deep.video timing records (one per uploaded video, deep-timing/2). When given, event timings the frames
    can't support are withheld (events.apply_timing) and the records go to the app in info.timing; old callers
    that pass nothing get the old answer."""
    names = None
    if report_build is None:
        from body3d.report import METRICS as names, build as report_build  # server image: the existing summary rules
    paths = [p for p, r in (("A", a), ("B", b)) if r is not None]
    ref = a if a is not None else b
    t = ref["S"]["t"]
    ser = {"A": a["S"] if a else None, "B": series.resample(b["S"], t) if b else None}
    sds = {"A": a["sd"] if a else None, "B": b["sd"] if b else None}
    S, rel = fuse.combine(ser, sds)
    hz = 1 / np.median(np.diff(ref["ts"]))
    ev = events.apply_timing(events.all_events(ref["ts"], ref["X"], hz, preset), timing, ref["ts"])
    info = {"frames": int(len(t)), "hz": round(float(hz), 1), "duration": round(float(t[-1] - t[0]), 2),
            "trackedFraction": min(r["quality"]["tracked"] for r in (a, b) if r),
            "paths": {p: r["quality"] for p, r in (("A", a), ("B", b)) if r}, **(extra_info or {})}
    if timing:
        views = timing if isinstance(timing, list) else [timing]
        info["timing"] = {"version": views[0].get("version"), "views": views,
                          "fineTiming": all((v.get("fineTiming") or {}).get("ok") for v in views),
                          "truncated": any(v.get("truncated") for v in views)}
    return result.build(S, rel, preset=preset, bowl_arm=bowl_arm, paths=paths, info=info, events=ev,
                        report_build=report_build, names=names)
