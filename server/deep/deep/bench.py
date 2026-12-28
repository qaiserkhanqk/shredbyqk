"""Public-dataset bench test against OpenCap's lab recordings (marker-based motion capture as the reference).

This is a BENCH TEST on a public dataset, not a validation of Shred: the dataset's athletes, cameras, lighting and
movements are not ours, and the reference is the lab's own marker-based inverse kinematics. The numbers say how close
our estimates come to that reference on those recordings, per joint and plane, for path A (two phones), path B (one
phone) and the combination.

Metrics per angle: mean absolute error (MAE), root-mean-square error (RMSE), and Bland–Altman bias with 95% limits of
agreement (bias ± 1.96 SD of the differences), after a small time alignment (the estimate is slid by up to
max_lag_s to best match the reference knee curve, as the cameras and the lab clock are not perfectly in step).
"""
import math
import os
import re

import numpy as np

from .names import COORDS, PLANE

LABEL = "public-dataset bench test (OpenCap lab recordings, marker-based reference) — not a validation"
# Angles the reference and our model share (trunk lean and side-bend come from our keypoints, not from OpenSim).
FIELDS = [k for k in COORDS if not k.startswith("elbow")]


# ---------- Alignment and metrics ----------

def _on(t_src, v_src, t_dst):
    v = np.asarray(v_src, float)
    ok = np.isfinite(v)
    out = np.full(len(t_dst), np.nan)
    if ok.sum() < 2:
        return out
    inside = (t_dst >= t_src[ok][0]) & (t_dst <= t_src[ok][-1])
    out[inside] = np.interp(t_dst[inside], t_src[ok], v[ok])
    return out


def best_lag(t_ref, ref, t_est, est, max_lag_s=0.5, step_s=0.005):
    """Shift (s) to add to the estimate's clock that best matches the reference (least mean squared difference)."""
    t_ref, t_est = np.asarray(t_ref, float), np.asarray(t_est, float)
    best, best_e = 0.0, math.inf
    for lag in np.arange(-max_lag_s, max_lag_s + 1e-9, step_s):
        e = _on(t_est + lag, est, t_ref)
        d = e - np.asarray(ref, float)
        ok = np.isfinite(d)
        if ok.sum() < 10:
            continue
        m = float(np.mean(d[ok] ** 2))
        if m < best_e:
            best, best_e = float(lag), m
    return round(best, 3)


def errors(diff):
    """MAE, RMSE, Bland–Altman bias and limits of agreement for an array of differences (estimate − reference)."""
    d = np.asarray(diff, float)
    d = d[np.isfinite(d)]
    if len(d) < 2:
        return None
    bias, sd = float(np.mean(d)), float(np.std(d, ddof=1))
    return {"n": int(len(d)), "mae": round(float(np.mean(np.abs(d))), 2), "rmse": round(float(np.sqrt(np.mean(d ** 2))), 2),
            "bias": round(bias, 2), "loaLow": round(bias - 1.96 * sd, 2), "loaHigh": round(bias + 1.96 * sd, 2)}


def compare(ref, est, *, max_lag_s=0.5, align_on="kneeR"):
    """ref: {'time': array, '<opensim coordinate>': array} (mocap .mot). est: our series {'t', field: array}.
    Returns {'lagS', 'fields': {field: errors + plane}, 'diffs': {field: array}} (diffs kept for pooling)."""
    t_ref = np.asarray(ref["time"], float)
    key = align_on if align_on in est and COORDS[align_on] in ref else next((k for k in FIELDS if k in est and COORDS[k] in ref), None)
    lag = best_lag(t_ref, ref[COORDS[key]], est["t"], est[key], max_lag_s) if key else 0.0
    t_est = np.asarray(est["t"], float) + lag
    out, diffs = {}, {}
    for k in FIELDS:
        c = COORDS[k]
        if k not in est or c not in ref:
            continue
        d = _on(t_est, est[k], t_ref) - np.asarray(ref[c], float)
        e = errors(d)
        if e:
            out[k] = {**e, "plane": PLANE[k]}
            diffs[k] = d[np.isfinite(d)]
    return {"lagS": lag, "fields": out, "diffs": diffs}


def pool(trials):
    """Pool the differences of many trials (list of compare() outputs) per field, and per plane."""
    by_field, by_plane = {}, {}
    for tr in trials:
        for k, d in tr["diffs"].items():
            by_field.setdefault(k, []).append(d)
            by_plane.setdefault(PLANE[k], []).append(d)
    fields = {k: {**errors(np.concatenate(v)), "plane": PLANE[k], "trials": len(v)} for k, v in by_field.items()}
    planes = {p: {**errors(np.concatenate(v)), "trials": len(v)} for p, v in by_plane.items()}
    return {"fields": fields, "planes": planes}


def report_md(results, meta):
    """results: {'A'|'B'|'combined': pool()}. meta: dict (subjects, trials, cameras, date). Markdown for the repo."""
    lines = [f"# Deep analysis: {LABEL}", "",
             "How close Shred's estimates came to the lab's marker-based motion capture on OpenCap's public recordings. "
             "This is a bench test on someone else's data, **not a validation**: real Shred videos, phones and athletes "
             "will differ, and a clinic test is still needed before any claim.", "",
             f"Recordings: {meta.get('trials', '?')} trials from {meta.get('subjects', '?')} participants · cameras: "
             f"{meta.get('cameras', '?')} · run: {meta.get('date', '?')}.", "",
             "Errors in degrees. MAE: average size of the error. RMSE: like MAE but big misses count more. "
             "Bias and limits (Bland–Altman): the average offset, and the range that 95% of differences fall in.", ""]
    for method, label in (("A", "Path A: two phones"), ("B", "Path B: one phone"), ("combined", "Combined")):
        r = results.get(method)
        if not r:
            continue
        lines += [f"## {label}", "", "| Angle | Plane | MAE | RMSE | Bias | 95% limits | Samples |", "|---|---|---|---|---|---|---|"]
        for k in sorted(r["fields"], key=lambda x: (["sagittal", "frontal", "transverse"].index(PLANE[x]), x)):
            e = r["fields"][k]
            lines.append(f"| {k} | {e['plane']} | {e['mae']} | {e['rmse']} | {e['bias']:+} | {e['loaLow']} to {e['loaHigh']} | {e['n']} |")
        lines += ["", "| Plane | MAE | RMSE | Bias | 95% limits |", "|---|---|---|---|---|"]
        for p in ("sagittal", "frontal", "transverse"):
            if p in r["planes"]:
                e = r["planes"][p]
                lines.append(f"| {p} | {e['mae']} | {e['rmse']} | {e['bias']:+} | {e['loaLow']} to {e['loaHigh']} |")
        lines.append("")
    return "\n".join(lines)


# ---------- Finding trials in the downloaded dataset ----------

VIDEO_EXT = (".avi", ".mov", ".mp4", ".MOV", ".MP4", ".AVI")
CAM_RE = re.compile(r"(?:^|[/_])Cam(\d+)(?:[/_]|$)")


def find_trials(root, activities=None):
    """[{subject, trial, mot, videos: {cam: path}}] for every trial with a mocap IK file and at least one video.
    The layout is discovered, not assumed: a trial is a mocap '<trial>.mot' under an 'IK' folder of a 'Mocap' folder,
    and its videos are files whose path has 'Cam<N>' and whose name starts with the trial name."""
    mots, vids = {}, []
    for d, _, files in os.walk(root):
        for f in files:
            p = os.path.join(d, f)
            if f.endswith(".mot") and os.sep + "IK" in d and "Mocap" in d:
                subj = _subject(p, root)
                mots[(subj, f[:-4])] = p
            elif f.endswith(VIDEO_EXT):
                vids.append(p)
    out = []
    for (subj, trial), mot in sorted(mots.items()):
        if activities and not any(a.lower() in trial.lower() for a in activities):
            continue
        cams = {}
        for v in vids:
            if _subject(v, root) != subj or not os.path.basename(v).lower().startswith(trial.lower()):
                continue
            m = CAM_RE.search(v.replace(os.sep, "/"))
            if m:
                cams.setdefault(int(m.group(1)), v)
        if cams:
            out.append({"subject": subj, "trial": trial, "mot": mot, "videos": dict(sorted(cams.items()))})
    return out


def _subject(path, root):
    rel = os.path.relpath(path, root).split(os.sep)
    return next((r for r in rel if re.match(r"(?i)^subject\d+", r)), rel[0])
