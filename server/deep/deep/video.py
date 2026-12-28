"""Reading frames with their real times (timing record version deep-timing/2, 17 Dec 2026).

Each frame is timed by its decoded presentation timestamp (pts × the stream's rational time base), never by
frame index / nominal fps. Three clocks are kept:
- source: pts × time base, as stored in the file (may not start at 0);
- media: source minus the first frame's source time; what a player shows, and what the phone's trim times use;
- capture: media mapped to real-world time. Equal to media unless the file says (or the phone says) it was filmed
  at a different rate than it plays back (slow motion). The speed is never guessed; contradictory claims withhold
  fine timing.

Repeated pictures (a 30 a second camera padded to "240", or a camera repeating frames in low light) are counted and
never passed on, so the rate reported is the rate of real pictures. No frame is ever invented or interpolated.

The 1200-frame cap per pass stays (cost). What changed: the cap is never silent. The caller can choose a window,
ask for bounded overlapping segments (deduplicated), or have an over-long window refused. Every read can fill a
JSON-safe timing record (see `read(report=...)` and `timing_report`) that goes to the app inside result.info.timing.

Thresholds marked [J] are our judgement, mirrored from js/capture-timing.js where one exists there.
"""
import math
from fractions import Fraction

import numpy as np

TIMING_VERSION = "deep-timing/2"
PRESET_HZ = {"squat": 60, "other": 60, "bowling": 120, "kick": 120, "sprint": 240}
MAX_FRAMES = 1200          # frames per analysis pass (cost limit, unchanged)
MAX_SEGMENTS = 4           # [J] at most this many bounded passes when the caller asks for segments
SEGMENT_OVERLAP_S = 0.25   # [J] overlap between segments, so an event at a boundary is seen whole in one of them
FINE_HZ = {"sprint": 120, "kick": 120, "bowling": 120}  # real pictures a second needed for fine event timing
HIGH_SPEED_OK = 0.9        # [J] as js/capture-timing.js: 90 % of the needed rate is enough
DUP_MAX = 3.0              # [J] two adjacent frames whose block means differ by at most this (0-255) are one picture
GRID = 32                  # block grid for the repeat test (noise averages out inside a block, a moving limb does not)
GAP_X = 1.5                # [J] as js/capture-timing.js: an interval over 1.5 × the usual one is a gap
VAR_CV = 0.15              # [J] as js/capture-timing.js: interval spread above this = variable frame rate
RATE_TOL = 0.05            # [J] two rates within 5 % are the same rate
CAPTURE_TAGS = ("com.android.capture.fps",)  # container tags that state the capture rate (Android slow motion)
POLICIES = ("truncate", "segments", "reject")


# ---------- decoders: info(path) -> dict; frames(path) -> (pts:int|None, time_base:Fraction|None, rgb uint8) ----------

class Cv2Decoder:
    """OpenCV (FFmpeg backend). Its per-frame position (CAP_PROP_POS_MSEC) is the frame's presentation time in
    milliseconds, so it is used as pts with a 1/1000 s time base, rounded to the microsecond. The rational stream time
    base is not available here; the record says so ('decoder-ms')."""
    name = "opencv-ms"
    certainty = "decoder-ms"

    def info(self, path):
        import cv2

        cap = cv2.VideoCapture(path)
        if not cap.isOpened():
            raise ValueError("The video couldn't be read. Use MP4 or MOV.")
        out = {"timeBase": None, "containerFps": float(cap.get(cv2.CAP_PROP_FPS) or 0) or None, "tags": {},
               "rotation": None, "frames": int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)}
        cap.release()
        return out

    def frames(self, path):
        import cv2

        cap = cv2.VideoCapture(path)
        if not cap.isOpened():
            raise ValueError("The video couldn't be read. Use MP4 or MOV.")
        tb = Fraction(1, 1_000_000)
        try:
            while True:
                ok, bgr = cap.read()
                if not ok:
                    break
                ms = cap.get(cv2.CAP_PROP_POS_MSEC)
                pts = int(round(ms * 1000)) if ms is not None and math.isfinite(ms) else None
                yield pts, tb, cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        finally:
            cap.release()


class PyAVTimesDecoder(Cv2Decoder):
    """Exact rational pts and container tags from PyAV (demuxed packets, sorted = presentation order), pictures from
    OpenCV as before (so orientation handling is unchanged). If the two disagree on the frame count, the OpenCV
    times are used and the record says why."""
    name = "pyav-pts+opencv"
    certainty = "pts"

    def info(self, path):
        import av

        out = super().info(path)
        with av.open(path) as c:
            s = c.streams.video[0]
            tags = {**{str(k): str(v) for k, v in (c.metadata or {}).items()}, **{str(k): str(v) for k, v in (s.metadata or {}).items()}}
            pts = sorted(p.pts for p in c.demux(s) if p.pts is not None)
            out.update(timeBase=s.time_base, tags=tags)
            if s.average_rate:
                out["containerFps"] = float(s.average_rate)
        self._pts = {path: (pts, s.time_base)}
        return out

    def frames(self, path):
        pts, tb = getattr(self, "_pts", {}).get(path, (None, None))
        n = 0
        for k, (p_ms, tb_ms, img) in enumerate(super().frames(path)):
            n = k + 1
            yield (pts[k], tb, img) if pts is not None and k < len(pts) else (p_ms, tb_ms, img)
        if pts is not None and n != len(pts):
            self.mismatch = f"PyAV saw {len(pts)} frames and OpenCV {n}, so OpenCV's own frame times were used."


def default_decoder():
    try:
        import av  # noqa: F401

        return PyAVTimesDecoder()
    except Exception:  # noqa: BLE001  (PyAV is optional: not in the Modal images yet)
        return Cv2Decoder()


# ---------- timing maths (pure; no decoder) ----------

def source_seconds(pts, time_base):
    """pts ticks × rational time base -> exact Fractions (None where a frame has no pts)."""
    tb = Fraction(time_base) if time_base is not None else None
    return [None if (p is None or tb is None) else Fraction(int(p)) * tb for p in pts]


def _signature(img):
    """GRID × GRID block means of the grey picture (float32), for the repeated-picture test."""
    a = np.asarray(img)
    g = a[::4, ::4].astype(np.float32)
    g = g.mean(axis=2) if g.ndim == 3 else g
    h, w = g.shape
    gh, gw = min(GRID, h), min(GRID, w)
    g = g[: h - h % gh, : w - w % gw]
    return g.reshape(gh, g.shape[0] // gh, gw, g.shape[1] // gw).mean(axis=(1, 3))


def _is_repeat(a, b):
    return a is not None and b is not None and a.shape == b.shape and float(np.max(np.abs(a - b))) <= DUP_MAX


def _num(v):
    try:
        f = float(v)
        return f if math.isfinite(f) and f > 0 else None
    except (TypeError, ValueError):
        return None


def _stats_ms(x):
    if not len(x):
        return {"count": 0, "minMs": None, "medianMs": None, "p95Ms": None, "maxMs": None}
    x = np.asarray(x, float) * 1000
    return {"minMs": round(float(x.min()), 3), "medianMs": round(float(np.median(x)), 3),
            "p95Ms": round(float(np.percentile(x, 95)), 3), "maxMs": round(float(x.max()), 3)}


def mapping(unique_media_hz, tag_fps, caller_fps, base_certainty):
    """How media time maps to capture time. Returns {certainty, scale, captureFps, source, reason}."""
    claims = [("container tag", v) for v in tag_fps] + ([("phone", caller_fps)] if caller_fps else [])
    claims = [(s, v) for s, v in claims if v]
    out = {"certainty": base_certainty, "scale": 1.0, "captureFps": None, "source": None, "reason": None}
    if not claims:
        return out
    vals = [v for _, v in claims]
    if max(vals) > min(vals) * (1 + RATE_TOL):
        out.update(certainty="conflict", reason="The file and the phone disagree on the filming rate ("
                   + ", ".join(f"{s} {v:g}" for s, v in claims) + "), so no speed is assumed.")
        return out
    c = float(np.mean(vals))
    out.update(captureFps=round(c, 3), source=" and ".join(sorted({s for s, _ in claims})))
    if not unique_media_hz or abs(c - unique_media_hz) <= RATE_TOL * unique_media_hz:
        return out  # real-time file; the claim agrees with the timestamps
    if base_certainty not in ("pts", "decoder-ms"):
        out.update(certainty="conflict", reason="A filming rate was given but the frame times are unreliable.")
        return out
    out.update(certainty="metadata", scale=unique_media_hz / c)
    return out


def timeline(recs, info, capture_fps=None, base_certainty="pts"):
    """recs: [(pts, time_base, signature)] in decode order. Returns the per-frame clocks (presentation order) and
    the clip-level facts. Raises ValueError when the frames can't be timed at all."""
    n = len(recs)
    if n < 2:
        raise ValueError("The video couldn't be read. Use MP4 or MOV.")
    src = [None if p is None or tb is None else Fraction(int(p)) * Fraction(tb) for p, tb, _ in recs]
    certainty = base_certainty
    if any(s is None for s in src):
        fps = _num(info.get("containerFps"))
        if not fps:
            raise ValueError("The video's frame times couldn't be read.")
        src = [Fraction(i) / Fraction(fps).limit_denominator(100000) for i in range(n)]  # last resort, labelled
        certainty = "index-estimate"
    non_mono = sum(1 for i in range(1, n) if src[i] <= src[i - 1])
    order = sorted(range(n), key=lambda i: (src[i], i))
    s_sorted = [src[i] for i in order]
    sig = [recs[i][2] for i in order]
    first = s_sorted[0]
    media = [float(s - first) for s in s_sorted]
    dup = [False] * n
    for k in range(1, n):
        dup[k] = s_sorted[k] == s_sorted[k - 1] or _is_repeat(sig[k], sig[k - 1])
    raw = np.diff(media)
    raw_pos = raw[raw > 0]
    nominal = 1 / float(np.median(raw_pos)) if len(raw_pos) else None
    um = np.asarray([m for m, d in zip(media, dup) if not d])
    ui = np.diff(um)
    usual = float(np.median(ui)) if len(ui) else None
    unique_media_hz = 1 / usual if usual else None
    tag_fps = [v for v in (_num((info.get("tags") or {}).get(k)) for k in CAPTURE_TAGS) if v]
    mp = mapping(unique_media_hz, tag_fps, _num(capture_fps), certainty)
    scale = mp["scale"]
    capture = [m * scale for m in media]
    ci = ui * scale
    verified = unique_media_hz / scale if unique_media_hz else None
    gaps_mask = ci > GAP_X * usual * scale if usual else np.zeros(0, bool)
    cu = um * scale
    gap_iv = [[round(float(cu[i]), 6), round(float(cu[i + 1]), 6)] for i in np.nonzero(gaps_mask)[0][:50]]
    cv = float(np.std(ci) / np.mean(ci)) if len(ci) > 1 and np.mean(ci) > 0 else None
    return {
        "order": order, "source": [float(s) for s in s_sorted], "media": media, "capture": capture, "dup": dup,
        "facts": {
            "frames": n, "uniqueFrames": int(n - sum(dup)), "duplicateFrames": int(sum(dup)),
            "nominalHz": round(nominal, 3) if nominal else None, "verifiedHz": round(verified, 3) if verified else None,
            "containerFps": _num(info.get("containerFps")), "startOffsetS": round(float(first), 6),
            "nonMonotonic": int(non_mono), "variable": bool(cv is not None and cv > VAR_CV),
            "intervalCv": round(cv, 3) if cv is not None else None,
            "gaps": {"count": int(gaps_mask.sum()), **_stats_ms(ci), "intervals": gap_iv},
            "mapping": mp,
        },
    }


def select(tl, preset="squat", start_s=0.0, end_s=None, *, max_seconds=20.0, policy="truncate", max_frames=MAX_FRAMES):
    """Which frames to analyse, as indices into the timeline's presentation order, plus the timing record."""
    if policy not in POLICIES:
        raise ValueError(f"Unknown frame policy {policy!r}.")
    f, media, cap, dup = tl["facts"], tl["media"], tl["capture"], tl["dup"]
    requested_hz = float(PRESET_HZ.get(preset, 60))
    verified = f["verifiedHz"] or 0.0
    hz = min(requested_hz, verified) if verified else requested_hz
    start = max(0.0, float(start_s or 0.0))
    end = media[-1] if end_s is None else min(media[-1], float(end_s))
    if end <= start:
        raise ValueError("The trimmed part of the video is empty.")
    if end - start > max_seconds + 0.5:
        raise ValueError(f"Trim the video to {int(max_seconds)} seconds or less.")
    eps = 1e-6
    cand = [k for k in range(len(media)) if not dup[k] and start - eps <= media[k] <= end + eps]
    if not cand:
        raise ValueError("The trimmed part of the video is empty.")
    # Sub-sample on the capture clock, taking real frames only (never interpolating).
    if verified and hz >= verified * (1 - RATE_TOL):
        picked = cand
    else:
        step = 1.0 / hz
        usual = 1.0 / verified if verified else step
        tol = 0.5 * min(step, usual)
        picked, nxt = [], cap[cand[0]]
        for k in cand:
            if cap[k] + tol >= nxt:
                picked.append(k)
                nxt = nxt + step if nxt + step > cap[k] else cap[k] + step
    truncated, reason, segs = False, None, []
    win_s = lambda n: n / hz  # noqa: E731
    if len(picked) > max_frames:
        if policy == "reject":
            raise ValueError(f"This window has {len(picked)} frames at {hz:g} a second; at most {max_frames} can be analysed. "
                             f"Choose a window of {win_s(max_frames):.1f} seconds or less around the movement.")
        if policy == "truncate":
            truncated = True
            reason = (f"Only the first {max_frames} frames ({win_s(max_frames):.2f} s at {hz:g} a second) were analysed: "
                      f"the frame cap. Choose a window of {win_s(max_frames):.1f} s or less around the movement, "
                      f"or ask for segments.")
            picked = picked[:max_frames]
            segs = [(0, max_frames)]
        else:
            ov = max(1, int(math.ceil(SEGMENT_OVERLAP_S * hz)))
            a = 0
            while a < len(picked) and len(segs) < MAX_SEGMENTS:
                b = min(len(picked), a + max_frames)
                segs.append((a, b))
                if b >= len(picked):
                    break
                a = b - ov
            covered = segs[-1][1]
            if covered < len(picked):
                truncated = True
                reason = (f"Only {MAX_SEGMENTS} segments of {max_frames} frames can be analysed; the last "
                          f"{(media[picked[-1]] - media[picked[covered - 1]]):.2f} s of the window were left out.")
                picked = picked[:covered]
    else:
        segs = [(0, len(picked))]
    first_k, last_k = picked[0], picked[-1]
    need = FINE_HZ.get(preset)
    mp = f["mapping"]
    if mp["certainty"] in ("conflict", "index-estimate"):
        fine = {"ok": False, "requiredHz": need, "reason": mp["reason"] or "The video's frame times couldn't be read "
                "reliably, so fine timing (contact, flight, release) is withheld."}
    elif need and (verified or 0) < need * HIGH_SPEED_OK:
        fine = {"ok": False, "requiredHz": need, "reason": f"Fine timing needs at least {need} real pictures a second; "
                f"this clip has about {round(verified or 0)}, so contact and flight times are withheld."}
    else:
        fine = {"ok": True, "requiredHz": need, "reason": None}
    r6 = lambda v: round(float(v), 6)  # noqa: E731
    rep = {
        "version": TIMING_VERSION, "preset": preset, "policy": policy,
        "requestedHz": requested_hz, "selectedHz": round(hz, 3),
        **{k: f[k] for k in ("verifiedHz", "nominalHz", "containerFps", "frames", "uniqueFrames", "duplicateFrames",
                             "startOffsetS", "nonMonotonic", "variable", "intervalCv", "gaps", "mapping")},
        "window": {"requested": [r6(start), None if end_s is None else r6(end_s)],
                   "selected": [r6(media[cand[0]]), r6(media[cand[-1]])],
                   "processed": [r6(media[first_k]), r6(media[last_k])],
                   "processedSource": [r6(tl["source"][first_k]), r6(tl["source"][last_k])],
                   "processedCapture": [r6(cap[first_k]), r6(cap[last_k])]},
        "frameCap": max_frames, "processedFrames": len(picked), "truncated": truncated, "truncationReason": reason,
        "segments": [{"index": i, "start": r6(media[picked[a]]), "end": r6(media[picked[b - 1]]), "frames": b - a}
                     for i, (a, b) in enumerate(segs)],
        "fineTiming": fine,
    }
    return {"picked": picked, "segments": segs, "report": rep}


# ---------- reading ----------

def _scan(dec, path, capture_fps):
    info = dec.info(path)
    recs = [(p, tb, _signature(img)) for p, tb, img in dec.frames(path)]
    note = getattr(dec, "mismatch", None)
    if note:  # the two libraries disagree: time every frame by OpenCV alone rather than mixing clocks
        dec = Cv2Decoder()
        info = {**dec.info(path), "tags": info.get("tags", {})}
        recs = [(p, tb, _signature(img)) for p, tb, img in dec.frames(path)]
    tl = timeline(recs, info, capture_fps, getattr(dec, "certainty", "pts"))
    tl["facts"]["decoder"] = getattr(dec, "name", type(dec).__name__)
    tb = info.get("timeBase")
    tl["facts"]["timeBase"] = None if tb is None else str(Fraction(tb))
    if note:
        tl["facts"]["decoderNote"] = note
    return tl, dec


def timing_report(path, preset="squat", start_s=0.0, end_s=None, max_seconds=20.0, *, decoder=None, policy="truncate",
                  capture_fps=None, max_frames=MAX_FRAMES):
    """The timing record alone (one decode pass, no pictures kept)."""
    dec = decoder or default_decoder()
    tl, dec = _scan(dec, path, capture_fps)
    sel = select(tl, preset, start_s, end_s, max_seconds=max_seconds, policy=policy, max_frames=max_frames)
    return {**sel["report"], "decoder": tl["facts"]["decoder"], "timeBase": tl["facts"]["timeBase"]}


def read(path, preset="squat", start_s=0.0, end_s=None, max_seconds=20.0, *, decoder=None, policy="truncate",
         capture_fps=None, report=None, segment=None, max_frames=MAX_FRAMES):
    """Yields (t, rgb uint8): t = capture-clock seconds from the first frame, in time order, real frames only.
    Same call shape as before; the keyword arguments are new. report: a dict filled with the timing record.
    segment: an index from report['segments'] to read only that bounded pass (with its overlap); merge the
    passes with merge_segments(). Raises ValueError for unreadable, empty or over-long windows."""
    dec = decoder or default_decoder()
    tl, dec = _scan(dec, path, capture_fps)
    sel = select(tl, preset, start_s, end_s, max_seconds=max_seconds, policy=policy, max_frames=max_frames)
    if report is not None:
        report.update(sel["report"], decoder=tl["facts"]["decoder"], timeBase=tl["facts"]["timeBase"])
    picked = sel["picked"]
    if segment is not None:
        a, b = sel["segments"][segment]
        picked = picked[a:b]
    want = {tl["order"][k]: tl["capture"][k] for k in picked}  # decode index -> capture time
    if tl["facts"]["nonMonotonic"]:
        keep = [(want[i], img) for i, (_, _, img) in enumerate(dec.frames(path)) if i in want]
        yield from sorted(keep, key=lambda x: x[0])
        return
    for i, (_, _, img) in enumerate(dec.frames(path)):
        if i in want:
            yield want[i], img


def merge_segments(parts):
    """parts: per-segment outputs [{'ts': [...], <per-frame arrays>...}] -> one output with each time once, in order."""
    seen, rows = set(), []
    for p in parts:
        ts = list(p["ts"])
        for j, t in enumerate(ts):
            key = round(float(t), 9)
            if key in seen:
                continue
            seen.add(key)
            rows.append((float(t), p, j))
    rows.sort(key=lambda r: r[0])
    keys = [k for k in (parts[0].keys() if parts else []) if k != "ts" and hasattr(parts[0][k], "__len__")
            and not isinstance(parts[0][k], (str, bytes)) and len(parts[0][k]) == len(parts[0]["ts"])]
    out = {"ts": np.asarray([r[0] for r in rows])}
    for k in keys:
        out[k] = np.asarray([np.asarray(r[1][k])[r[2]] for r in rows])
    for k in (parts[0].keys() if parts else []):
        if k not in out:
            out[k] = parts[0][k]
    return out


def meta(path):
    import cv2

    cap = cv2.VideoCapture(path)
    out = {"fps": cap.get(cv2.CAP_PROP_FPS) or 30.0, "w": int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)),
           "h": int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)), "frames": int(cap.get(cv2.CAP_PROP_FRAME_COUNT))}
    cap.release()
    return out


def first_gray(path, seconds=3.0, every=0.25):
    """A few greyscale frames from the start (for finding a checkerboard), timed by each frame's own position."""
    import cv2

    cap = cv2.VideoCapture(path)
    out, t0, last = [], None, None
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        ms = cap.get(cv2.CAP_PROP_POS_MSEC)
        t = (ms or 0.0) / 1000.0
        t0 = t if t0 is None else t0
        if t - t0 >= seconds:
            break
        if last is None or t - last >= every - 1e-6:
            out.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY))
            last = t
    cap.release()
    return out


def as_array(frames):
    ts, imgs = zip(*frames) if frames else ((), ())
    return np.asarray(ts, float), list(imgs)
