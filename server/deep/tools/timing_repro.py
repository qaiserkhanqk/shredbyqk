"""Reproduces the frame-timing defect of the reader used before 17 Dec 2026 (deep/video.py at ef35a58) on generated
fixtures, next to the current reader. No video files, no network: numpy + the standard library.

    cd server/deep && python3 -m tools.timing_repro

The legacy functions below are copied verbatim (only cv2 is passed in) so the numbers stay reproducible after the fix.
"""
import json

from deep import video
from tests import video_fixtures as F

# ---- legacy reader, verbatim from deep/video.py at ef35a58 ----
PRESET_HZ = {"squat": 60, "other": 60, "bowling": 120, "kick": 120, "sprint": 240}
MAX_FRAMES = 1200


def legacy_plan(native_fps, duration_s, preset, start_s=0.0, end_s=None):
    hz = float(min(native_fps or 30.0, PRESET_HZ.get(preset, 60)))
    start = max(0.0, float(start_s or 0.0))
    end = float(duration_s) if end_s is None else min(float(duration_s), float(end_s))
    if end <= start:
        raise ValueError("The trimmed part of the video is empty.")
    end = min(end, start + MAX_FRAMES / hz)
    return hz, start, end


def legacy_read(cv2, path, preset="squat", start_s=0.0, end_s=None, max_seconds=20.0):
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    n = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
    duration = n / fps if n > 0 else max_seconds
    hz, start, end = legacy_plan(fps, duration, preset, start_s, end_s)
    step, next_t, i = 1.0 / hz, start, 0
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        t = i / fps
        i += 1
        if t + 1e-6 < next_t:
            continue
        if t > end:
            break
        next_t += step
        yield t, cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
# ---- end legacy ----


def _flash(frames):
    return next((t for t, img in frames if int(img[0, 0, 0]) == F.FLASH), None)


def cases():
    return {
        "event after frame 1200 (240 fps, 10 s, event at 7.0 s)": (F.constant(240, 10, event_s=7.0), "sprint", {}),
        "variable rate (2 s at 30 + 2 s at 60, event at 3.5 s)": (F.variable([(30, 2), (60, 2)], event_s=3.5), "squat", {}),
        "irregular timestamps (60 fps ±40 %, event near 2.5 s)": (F.irregular(60, 4, jitter=0.4, event_s=2.5), "squat", {}),
        "30 fps padded to 240 (duplicates), event at 2.0 s": (F.upsampled(30, 240, 4, event_s=2.0), "sprint", {}),
        "slow motion 240 stored at 30 (event at capture 0.5 s)": (
            F.constant(30, 8, event_s=0.5, event_on=lambda s: s / 8, tags={"com.android.capture.fps": "240"}), "sprint", {}),
        "non-zero start (first frame at 0.5 s, event at source 2.0 s)": (F.constant(60, 3, start_s=0.5, event_s=2.0), "squat", {}),
    }


def main():
    rows = []
    for name, (c, preset, kw) in cases().items():
        cv2 = F.fake_cv2({"c": c})
        old = list(legacy_read(cv2, "c", preset, **kw))
        rep = {}
        new = list(video.read("c", preset, decoder=F.FakeDecoder({"c": c}), report=rep, **kw))
        truth = F.flash_source_time(c)
        rows.append({
            "case": name, "trueEventSourceS": truth,
            "legacy": {"frames": len(old), "lastS": round(old[-1][0], 4) if old else None,
                       "eventS": None if _flash(old) is None else round(_flash(old), 4), "claimedHz": min(c.container_fps, PRESET_HZ[preset])},
            "fixed": {"frames": len(new), "lastS": round(new[-1][0], 4) if new else None,
                      "eventS": None if _flash(new) is None else round(_flash(new), 4), "verifiedHz": rep["verifiedHz"],
                      "selectedHz": rep["selectedHz"], "truncated": rep["truncated"], "fineTiming": rep["fineTiming"]["ok"],
                      "mapping": rep["mapping"]["certainty"]},
        })
    print(json.dumps(rows, indent=1))


if __name__ == "__main__":
    main()
