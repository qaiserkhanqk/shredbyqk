"""Paired-input contract for two-phone Performance Lab recordings (QK movement brief, 15 Dec 2026, P01-P03).

The server today reads ONE side-on video per job (see README). This module is the contract for a paired upload: it
checks a manifest describing two recordings and says, metric family by metric family, what the server may compute.
It never pretends to do more than it can:

  * Side-by-side review and single-view 2D measures: allowed per camera when that camera's timing can be read.
  * Lined-up timing between the views: only when the clocks are synced within one frame, rates match and no frames
    are missing.
  * Calibrated 3D joint angles from two views: REFUSED. There is no calibration or two-view reconstruction on this
    server yet, so the answer is "withheld" with that reason, whatever the manifest says. RECONSTRUCTION_BUILT must be
    switched on in code (with tests) before that can change.

The thresholds mirror js/capture-timing.js exactly so the phone and the server give the same answer. All are our
judgement [J], none come from a published standard. Pure functions; no file, network or clock access.
"""
import math

CONTRACT = "paired-1"
RECONSTRUCTION_BUILT = False  # two-view calibration + triangulation is not implemented here

DUP_MS = 0.5       # [J] same picture if closer than half a millisecond
GAP_X = 1.5        # [J] an interval over 1.5 x the usual one hides a missing frame
FPS_RATIO = 0.05   # [J] cameras more than 5 % apart in rate are unequal
SYNC_FRAMES = 1    # [J] clock sync looser than one frame cannot line frames up
REPROJ_PX = 3      # [J] calibration above 3 px mean reprojection error is not used
DROP_3D = 0.05     # [J] more than 5 % missing frames withholds 3D angles
MAX_FRAMES = 200_000
VIEWS = {"front", "side", "rear", "left", "right", "diagonal"}

REASONS = {
    "manifest": "The upload description is incomplete.",
    "timing-a": "Camera A's frame times could not be read.",
    "timing-b": "Camera B's frame times could not be read.",
    "fps-mismatch": "The two cameras recorded at different frame rates.",
    "offset-unknown": "The two phones' clocks were not lined up.",
    "sync-loose": "The two phones' clocks were lined up less closely than one frame.",
    "missing-frames-a": "Camera A dropped frames.",
    "missing-frames-b": "Camera B dropped frames.",
    "views-same": "Both phones filmed from the same side.",
    "calib-invalid": "The cameras were not calibrated well enough for 3D.",
    "not-built": "Two-camera 3D is not available on this server yet.",
    "consent": "There is no current consent for this athlete.",
}


def _fin(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def _median(xs):
    s = sorted(x for x in xs if _fin(x))
    if not s:
        return None
    m = len(s) // 2
    return s[m] if len(s) % 2 else (s[m - 1] + s[m]) / 2


def effective_rate(ts):
    """Unique pictures per second and dropped-frame count, as js/capture-timing.js effectiveRate."""
    if not isinstance(ts, list) or len(ts) < 2 or len(ts) > MAX_FRAMES or not all(_fin(t) for t in ts):
        return {"assessed": False}
    uniq = [ts[0]]
    for t in ts[1:]:
        if abs(t - uniq[-1]) >= DUP_MS:
            uniq.append(t)
    ui = [b - a for a, b in zip(uniq, uniq[1:])]
    usual = _median(ui)
    dur = ts[-1] - ts[0]
    if not usual or dur <= 0:
        return {"assessed": False}
    dropped = sum(max(1, round(d / usual) - 1) for d in ui if d > GAP_X * usual)
    return {"assessed": True, "effectiveHz": round((len(uniq) - 1) / (dur / 1000) * 10) / 10, "dropped": dropped, "unique": len(uniq)}


def check_manifest(m):
    """m: {"a": {"view", "timestampsMs", "fps"?}, "b": {...}, "clockOffsetMs"?, "syncMs"?, "calib"?, "consent": bool}.
    Returns {"contract", "accepted", "faults", "reasons", "gates": {sideBySide, singleViewA, singleViewB, timing3d,
    jointAngles3d}}. accepted is False only when nothing at all could be shown."""
    faults = []
    if not isinstance(m, dict) or not isinstance(m.get("a"), dict) or not isinstance(m.get("b"), dict):
        return _out(["manifest"], {})
    if m.get("consent") is not True:
        return _out(["consent"], {})
    a, b = m["a"], m["b"]
    for side, cam in (("a", a), ("b", b)):
        if cam.get("view") not in VIEWS:
            faults.append("manifest")
    ra, rb = effective_rate(a.get("timestampsMs")), effective_rate(b.get("timestampsMs"))
    if not ra["assessed"]:
        faults.append("timing-a")
    if not rb["assessed"]:
        faults.append("timing-b")
    fa = a.get("fps") if _fin(a.get("fps")) else ra.get("effectiveHz")
    fb = b.get("fps") if _fin(b.get("fps")) else rb.get("effectiveHz")
    if _fin(fa) and _fin(fb) and abs(fa / fb - 1) > FPS_RATIO:
        faults.append("fps-mismatch")
    rates = [r for r in (ra.get("effectiveHz"), rb.get("effectiveHz"), fa, fb) if _fin(r) and r > 0]
    frame_ms = 1000 / min(rates) if rates else None
    if not _fin(m.get("clockOffsetMs")):
        faults.append("offset-unknown")
    elif _fin(m.get("syncMs")) and frame_ms and m["syncMs"] > SYNC_FRAMES * frame_ms:
        faults.append("sync-loose")
    if ra.get("dropped"):
        faults.append("missing-frames-a")
    if rb.get("dropped"):
        faults.append("missing-frames-b")
    if a.get("view") and a.get("view") == b.get("view"):
        faults.append("views-same")
    c = m.get("calib")
    if not isinstance(c, dict) or c.get("ok") is not True or not (_fin(c.get("reprojPx")) and c["reprojPx"] <= REPROJ_PX):
        faults.append("calib-invalid")
    if not RECONSTRUCTION_BUILT:
        faults.append("not-built")
    heavy = any(r.get("assessed") and r["dropped"] / max(1, r["unique"] + r["dropped"]) > DROP_3D for r in (ra, rb))
    align = not any(f in faults for f in ("timing-a", "timing-b", "fps-mismatch", "offset-unknown", "sync-loose", "views-same", "manifest"))
    missing = "missing-frames-a" in faults or "missing-frames-b" in faults
    gates = {
        "sideBySide": "ok" if ra["assessed"] and rb["assessed"] and "manifest" not in faults else "withheld",
        "singleViewA": "ok" if ra["assessed"] and "manifest" not in faults else "withheld",
        "singleViewB": "ok" if rb["assessed"] and "manifest" not in faults else "withheld",
        "timing3d": "ok" if align and not missing else "withheld",
        "jointAngles3d": "ok" if align and not heavy and "calib-invalid" not in faults and "not-built" not in faults else "withheld",
    }
    return _out(faults, gates)


def _out(faults, gates):
    full = {k: gates.get(k, "withheld") for k in ("sideBySide", "singleViewA", "singleViewB", "timing3d", "jointAngles3d")}
    return {"contract": CONTRACT, "accepted": any(v == "ok" for v in full.values()), "faults": faults,
            "reasons": [REASONS[f] for f in faults], "gates": full}
