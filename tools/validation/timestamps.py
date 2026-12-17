"""Timestamp diagnostics for capture files (Appendix A.5 camera checklist; same thresholds as js/capture-timing.js and
server/deep/deep/video.py).

    python3 -m tools.validation.timestamps TIMESTAMPS.csv [--sync SYNC.csv] [--label synthetic|physical]
    python3 -m tools.validation.timestamps --video A.mov --video B.mov      # reads pts with a local ffprobe

TIMESTAMPS.csv columns: file_id, pts_ms[, dup] (dup = 1 where the encoder repeated the picture).
SYNC.csv columns: file_id, event, t_ms (e.g. the clap before and after the movement, read on each camera).
For each file: frames, unique pictures, nominal and effective (unique) rate, duplicates, gaps and their sizes,
variable rate, out-of-order or repeated timestamps. For a pair: rate mismatch, sync offset at each clap, drift, and
the A.5 source gates. Local only: nothing is uploaded.
"""
import argparse
import json
import shutil
import statistics as st
import subprocess
import sys
from collections import defaultdict

from . import common as C

DUP_MS = 0.5        # [J] as js/capture-timing.js
GAP_X = 1.5         # [J]
VAR_CV = 0.15       # [J]
RATE_MISMATCH = 0.05  # A.5
DROP_MAX = 0.05     # A.5: paired 3D dropped frames ≤ 5 %


def diagnose(ts_ms, dup=None):
    n = len(ts_ms)
    if n < 2:
        return {"frames": n, "assessed": False, "reason": "Too few frames."}
    dup = list(dup) if dup else [0] * n
    out_of_order = sum(1 for i in range(1, n) if ts_ms[i] <= ts_ms[i - 1])
    order = sorted(range(n), key=lambda i: ts_ms[i])
    t = [ts_ms[i] for i in order]
    d = [dup[i] for i in order]
    raw = [b - a for a, b in zip(t, t[1:]) if b - a >= DUP_MS]
    uniq = [t[0]]
    dups = 0
    for k in range(1, n):
        if d[k] or t[k] - uniq[-1] < DUP_MS:
            dups += 1
        else:
            uniq.append(t[k])
    ui = [b - a for a, b in zip(uniq, uniq[1:])]
    usual = st.median(ui) if ui else None
    gaps = [g for g in ui if usual and g > GAP_X * usual]
    missing = sum(max(0, round(g / usual) - 1) for g in gaps) if usual else 0
    cv = (st.pstdev(ui) / st.fmean(ui)) if len(ui) > 1 and st.fmean(ui) > 0 else None
    return {
        "frames": n, "assessed": True, "uniqueFrames": len(uniq), "duplicates": dups,
        "nominalHz": C.r(1000 / st.median(raw), 2) if raw else None, "effectiveHz": C.r(1000 / usual, 2) if usual else None,
        "frameMs": C.r(usual, 3), "gaps": len(gaps), "missingFramesEstimate": missing,
        "missingFraction": C.r(missing / (len(uniq) + missing), 4) if usual else None,
        "largestGapMs": C.r(max(gaps), 3) if gaps else None, "variable": bool(cv is not None and cv > VAR_CV),
        "intervalCv": C.r(cv, 3), "outOfOrder": out_of_order, "startMs": t[0], "durationMs": C.r(t[-1] - t[0], 3),
    }


def pair(a, b, sync_a=None, sync_b=None):
    """a, b: diagnose() results; sync_*: {event: t_ms} on each camera's own clock."""
    res = {"rateMismatch": None, "offsetsMs": {}, "driftMs": None, "gates": {}}
    if a.get("effectiveHz") and b.get("effectiveHz"):
        res["rateMismatch"] = C.r(abs(a["effectiveHz"] - b["effectiveHz"]) / min(a["effectiveHz"], b["effectiveHz"]), 4)
    common = sorted(set(sync_a or {}) & set(sync_b or {}), key=lambda e: (sync_a or {})[e])
    for e in common:
        res["offsetsMs"][e] = C.r(sync_b[e] - sync_a[e], 3)
    if len(common) >= 2:
        res["driftMs"] = C.r(res["offsetsMs"][common[-1]] - res["offsetsMs"][common[0]], 3)
    frame = max(a.get("frameMs") or 0, b.get("frameMs") or 0) or None
    g = res["gates"]
    g["rateMismatch≤5%"] = None if res["rateMismatch"] is None else res["rateMismatch"] <= RATE_MISMATCH
    g["drift≤1 frame"] = None if res["driftMs"] is None or not frame else abs(res["driftMs"]) <= frame
    g["missing≤5% each"] = all((x.get("missingFraction") or 0) <= DROP_MAX for x in (a, b))
    g["no repeated pictures"] = (a.get("duplicates") or 0) == 0 and (b.get("duplicates") or 0) == 0
    res["pass"] = g["rateMismatch≤5%"] is not None and all(v is not False for v in g.values())
    return res


def ffprobe_pts(path):
    exe = shutil.which("ffprobe")
    if not exe:
        raise SystemExit("ffprobe not found; export pts to CSV instead.")
    out = subprocess.run([exe, "-v", "error", "-select_streams", "v:0", "-show_entries", "frame=pts_time",
                          "-of", "csv=p=0", path], capture_output=True, text=True, check=True).stdout
    return [float(x) * 1000 for x in out.split() if x.strip() not in ("", "N/A")]


def main(argv=None):
    ap = argparse.ArgumentParser(description="Frame timestamp diagnostics (Appendix A).")
    ap.add_argument("timestamps", nargs="?")
    ap.add_argument("--sync")
    ap.add_argument("--video", action="append", default=[])
    ap.add_argument("--label", choices=["synthetic", "physical"], default=None)
    a = ap.parse_args(argv)
    files = defaultdict(lambda: ([], []))
    if a.timestamps:
        for r in C.read_csv_commented(a.timestamps):
            files[r["file_id"]][0].append(float(r["pts_ms"]))
            files[r["file_id"]][1].append(int(float(r.get("dup") or 0)))
    for v in a.video:
        files[v] = (ffprobe_pts(v), [])
    diag = {k: diagnose(t, d) for k, (t, d) in files.items()}
    sync = defaultdict(dict)
    if a.sync:
        for r in C.read_csv_commented(a.sync):
            sync[r["file_id"]][r["event"]] = float(r["t_ms"])
    out = {"label": C.label_for(a.label), "files": diag}
    ks = list(diag)
    if len(ks) == 2:
        out["pair"] = pair(diag[ks[0]], diag[ks[1]], sync.get(ks[0]), sync.get(ks[1]))
    print(json.dumps(out, indent=1, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
