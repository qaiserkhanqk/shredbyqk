"""Key events from 3D keypoints in OpenSim axes (metres; Y up, X forward): reps, jump take-off and landing,
foot strikes and toe-offs, and the running numbers that follow from them (ground contact time, overstride,
shin angle at foot strike, cadence).

Contact times need a slow-motion clip: at 30 frames a second one frame is 33 ms, about a sixth of a sprinter's
ground contact. Below 100 frames a second the running numbers are left out and a note says why.
"""
import math

import numpy as np

from .names import KPI

G = 9.81


def _smooth(x, n=3):
    if len(x) < n:
        return x
    return np.convolve(np.nan_to_num(x, nan=np.nanmean(x)), np.ones(n) / n, mode="same")


def _minima(x, prominence):
    """Indices of local minima that stand at least `prominence` below their surroundings."""
    from scipy.signal import find_peaks

    idx, _ = find_peaks(-np.asarray(x, float), prominence=prominence)
    return [int(i) for i in idx]


def reps(t, X, min_drop_m=0.10):
    """Squat-style reps: the hip goes down at least min_drop_m (or a quarter of its range) and back up.
    Returns [{bottom, start, end}] in seconds."""
    hip = _smooth(X[:, KPI["midHip"], 1], 5)
    rng = np.nanmax(hip) - np.nanmin(hip)
    if not np.isfinite(rng) or rng < min_drop_m:
        return []
    out = []
    for i in _minima(hip, max(min_drop_m, 0.25 * rng)):
        s = i
        while s > 0 and hip[s - 1] >= hip[s]:
            s -= 1
        e = i
        while e < len(hip) - 1 and hip[e + 1] >= hip[e]:
            e += 1
        out.append({"bottom": round(float(t[i]), 3), "start": round(float(t[s]), 3), "end": round(float(t[e]), 3)})
    return out


def foot_height(X, side):
    """Lowest of heel and big toe above the floor, per frame (metres)."""
    s = "L" if side == "L" else "R"
    return np.fmin(X[:, KPI[s + "Heel"], 1], X[:, KPI[s + "BigToe"], 1])


def contacts(t, X, side, hz, up_thresh=0.035):
    """Ground contacts of one foot: [(i_strike, i_off)]. Floor = 5th percentile of that foot's height."""
    h = foot_height(X, side)
    floor = np.nanpercentile(h, 5)
    on = np.nan_to_num(h - floor, nan=1.0) < up_thresh
    out, i, n = [], 0, len(on)
    min_len = max(1, int(round(0.04 * hz)))
    while i < n:
        if on[i]:
            j = i
            while j + 1 < n and on[j + 1]:
                j += 1
            if j - i + 1 >= min_len and i > 0 and j < n - 1:  # whole contact inside the clip
                out.append((i, j))
            i = j + 1
        else:
            i += 1
    return out


def jump(t, X, hz, min_flight_s=0.12):
    """The longest time with both feet off the ground: take-off, landing, flight time and the flight-time jump
    height (g t^2 / 8). None when there is no such phase."""
    hL, hR = foot_height(X, "L"), foot_height(X, "R")
    floor = np.nanpercentile(np.concatenate([hL, hR]), 5)
    air = (np.nan_to_num(hL - floor, nan=0) > 0.04) & (np.nan_to_num(hR - floor, nan=0) > 0.04)
    best, i, n = None, 0, len(air)
    while i < n:
        if air[i]:
            j = i
            while j + 1 < n and air[j + 1]:
                j += 1
            if best is None or (j - i) > (best[1] - best[0]):
                best = (i, j)
            i = j + 1
        else:
            i += 1
    if not best or best[0] == 0 or best[1] == n - 1:
        return None
    # The 4 cm test only finds the jump; walk its edges back down to near the floor so take-off and landing are
    # when the feet actually leave and meet the ground (otherwise flight time, and so height, reads low).
    near = np.nan_to_num(np.minimum(hL, hR) - floor, nan=0) > 0.01
    a, b = best
    while a > 1 and near[a - 1]:
        a -= 1
    while b < n - 2 and near[b + 1]:
        b += 1
    best = (a, b)
    ft = float(t[best[1] + 1] - t[best[0]])
    if ft < min_flight_s:
        return None
    return {"takeoff": round(float(t[best[0]]), 3), "landing": round(float(t[best[1] + 1]), 3),
            "flightS": round(ft, 3), "jumpHeightCm": round(100 * G * ft * ft / 8, 1)}


def shin_angle(X, i, side):
    """Shin angle from vertical at frame i, in the athlete's forward direction (positive = ankle ahead of knee)."""
    s = side
    sh = X[i, KPI[s + "Ankle"]] - X[i, KPI[s + "Knee"]]
    return math.degrees(math.atan2(sh[0], -sh[1]))


def running(t, X, hz):
    """Foot strikes per side with ground contact time, overstride (heel ahead of the pelvis at strike, cm) and shin
    angle at strike; plus cadence. Returns dict with 'available': False and a reason when the clip can't support it."""
    if hz < 100:
        return {"available": False, "reason": "Contact times need a slow-motion clip (120 frames a second or more)."}
    steps = []
    for side in ("L", "R"):
        for a, b in contacts(t, X, side, hz):
            heel = X[a, KPI[side + "Heel"], 0]
            pelvis = X[a, KPI["midHip"], 0]
            steps.append({"side": side, "strike": round(float(t[a]), 3), "toeOff": round(float(t[b]), 3),
                          "contactMs": round(1000 * float(t[b] - t[a] + 1 / hz)),
                          "overstrideCm": round(100 * float(heel - pelvis), 1),
                          "shinDeg": round(shin_angle(X, a, side), 1)})
    steps.sort(key=lambda s: s["strike"])
    if len(steps) < 2:
        return {"available": False, "reason": "Fewer than two foot strikes were seen. Film at least three steps side-on."}
    span = steps[-1]["strike"] - steps[0]["strike"]
    cadence = round(60 * (len(steps) - 1) / span) if span > 0 else None
    med = lambda k: round(float(np.median([s[k] for s in steps])), 1)
    return {"available": True, "steps": steps, "cadence": cadence, "contactMs": med("contactMs"),
            "overstrideCm": med("overstrideCm"), "shinDeg": med("shinDeg")}


def all_events(t, X, hz, preset):
    ev = {"reps": reps(t, X)}
    j = jump(t, X, hz)
    if j:
        ev["jump"] = j
    if preset == "sprint":
        ev["running"] = running(t, X, hz)
    return ev


def _views(timing):
    if not timing:
        return []
    return [v for v in (timing if isinstance(timing, list) else [timing]) if isinstance(v, dict)]


def _spans_gap(a, b, views):
    for v in views:
        for g0, g1 in (v.get("gaps") or {}).get("intervals") or []:
            if g0 < b and g1 > a:  # the event's interval contains a missing-frame gap
                return True
    return False


def apply_timing(ev, timing, t):
    """Withhold event timings the frames can't support (timing: deep.video timing record, or one per camera).
    - running numbers need fine timing on every camera (real pictures a second, trustworthy clock);
    - the jump needs a trustworthy clock and no missing frames between take-off and landing; it keeps its one-frame
      size (frameMs) so the flight time is never shown finer than the frames allow;
    - a rep cut off by the frame cap at the end of the analysed part is moved to clippedReps, not counted.
    Without a timing record the events are returned unchanged (old behaviour)."""
    views = _views(timing)
    if not views:
        return ev
    ev = dict(ev)
    fine_bad = [v["fineTiming"]["reason"] for v in views if not (v.get("fineTiming") or {}).get("ok", False)]
    clock_bad = [v for v in views if (v.get("mapping") or {}).get("certainty") in ("conflict", "index-estimate")]
    hz = min((v.get("verifiedHz") or 0) for v in views) or None
    run = ev.get("running")
    if run and run.get("available") and fine_bad:
        ev["running"] = {"available": False, "withheld": True, "reason": fine_bad[0]}
    j = ev.get("jump")
    if j:
        if clock_bad:
            ev.pop("jump")
            ev["jumpWithheld"] = {"reason": clock_bad[0]["mapping"].get("reason") or "The video's frame times couldn't be read reliably."}
        elif _spans_gap(j["takeoff"], j["landing"], views):
            ev.pop("jump")
            ev["jumpWithheld"] = {"reason": "Frames are missing between take-off and landing, so the flight time is withheld."}
        elif hz:
            ev["jump"] = {**j, "frameMs": round(1000 / hz, 1)}
    if any(v.get("truncated") for v in views) and ev.get("reps") and len(t):
        last = float(t[-1])
        keep = [r for r in ev["reps"] if r["end"] < last - 1e-6]
        cut = [r for r in ev["reps"] if r["end"] >= last - 1e-6]
        if cut:
            ev["reps"], ev["clippedReps"] = keep, cut
    return ev
