"""Reading frames: only the part the athlete trimmed to, at a rate that suits the movement, with a frame cap so a
long or high-speed clip can't run up the bill."""
import numpy as np

PRESET_HZ = {"squat": 60, "other": 60, "bowling": 120, "kick": 120, "sprint": 240}
MAX_FRAMES = 1200


def plan(native_fps, duration_s, preset, start_s=0.0, end_s=None):
    """(hz, start, end): analyse at min(native, preset) frames a second, within [start, end], at most MAX_FRAMES."""
    hz = float(min(native_fps or 30.0, PRESET_HZ.get(preset, 60)))
    start = max(0.0, float(start_s or 0.0))
    end = float(duration_s) if end_s is None else min(float(duration_s), float(end_s))
    if end <= start:
        raise ValueError("The trimmed part of the video is empty.")
    end = min(end, start + MAX_FRAMES / hz)
    return hz, start, end


def read(path, preset="squat", start_s=0.0, end_s=None, max_seconds=20.0):
    """Yields (t, rgb uint8) frames. Raises ValueError for unreadable or over-long clips."""
    import cv2

    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise ValueError("The video couldn't be read. Use MP4 or MOV.")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    n = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
    duration = n / fps if n > 0 else max_seconds
    hz, start, end = plan(fps, duration, preset, start_s, end_s)
    if end - start > max_seconds + 0.5:
        raise ValueError(f"Trim the video to {int(max_seconds)} seconds or less.")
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
    cap.release()


def meta(path):
    import cv2

    cap = cv2.VideoCapture(path)
    out = {"fps": cap.get(cv2.CAP_PROP_FPS) or 30.0, "w": int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)),
           "h": int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)), "frames": int(cap.get(cv2.CAP_PROP_FRAME_COUNT))}
    cap.release()
    return out


def first_gray(path, seconds=3.0, every=0.25):
    """A few greyscale frames from the start (for finding a checkerboard)."""
    import cv2

    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    out, i = [], 0
    while i / fps < seconds:
        ok, bgr = cap.read()
        if not ok:
            break
        if i % max(1, int(round(every * fps))) == 0:
            out.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY))
        i += 1
    cap.release()
    return out


def as_array(frames):
    ts, imgs = zip(*frames) if frames else ((), ())
    return np.asarray(ts, float), list(imgs)
