"""Generated video fixtures for the frame-timing tests. numpy and the standard library only: no real video files.

A fixture is a list of decoded frames (presentation timestamp in ticks, rational time base, tiny RGB picture) plus
the container's claims (nominal frame rate, tags). Each unique picture is a different flat grey level, repeated
frames are exact copies, and one frame carries a bright "flash" at a known event time, so a test can check which
time the reader reports for that event.

Two fake decoders read the same fixture:
- FakeDecoder: the interface deep.video uses for PyAV (pts + time base per frame).
- fake_cv2(): a stand-in OpenCV module (VideoCapture, CAP_PROP_*, cvtColor), so the reader that existed before the
  timing fix (frame index / nominal fps) can be run against the same frames and its error measured.
"""
import types
from fractions import Fraction

import numpy as np

FLASH = 250
TB = Fraction(1, 90000)  # a common MP4/MOV video time base


class Clip:
    def __init__(self, frames, container_fps, tags=None, rotation=0):
        self.frames = frames                # [(pts:int, tb:Fraction, rgb uint8 (8,8,3))] in decode/presentation order
        self.container_fps = container_fps  # what the container claims (OpenCV CAP_PROP_FPS)
        self.tags = dict(tags or {})
        self.rotation = rotation

    def source_times(self):
        return [float(p * tb) for p, tb, _ in self.frames]


def _img(v):
    return np.full((8, 8, 3), int(v), np.uint8)


def clip(times_s, *, event_s=None, dup=None, container_fps=None, tb=TB, tags=None, event_on="source"):
    """times_s: presentation time of every decoded frame (seconds, source clock). dup[i] True = frame i repeats the
    previous picture exactly. event_s: the flash goes on the first unique frame at or after this time (event_on
    'source' = on the source clock, or a callable mapping source seconds to the clock the event is defined on)."""
    times_s = [float(t) for t in times_s]
    dup = list(dup) if dup is not None else [False] * len(times_s)
    frames, level, prev, flashed = [], 0, None, False
    to_clock = event_on if callable(event_on) else (lambda s: s)
    for i, t in enumerate(times_s):
        pts = int(round(Fraction(t).limit_denominator(10 ** 9) / tb))
        if dup[i] and prev is not None:
            img = prev.copy()
        else:
            level = (level + 37) % 200 + 10  # 10..209: never the flash level
            img = _img(level)
            if event_s is not None and not flashed and to_clock(t) >= event_s - 1e-9:
                img, flashed = _img(FLASH), True
        frames.append((pts, tb, img))
        prev = img
    if container_fps is None:
        span = times_s[-1] - times_s[0]
        container_fps = (len(times_s) - 1) / span if span > 0 else 30.0
    return Clip(frames, container_fps, tags)


def constant(hz, seconds, start_s=0.0, **kw):
    n = int(round(hz * seconds))
    return clip([start_s + i / hz for i in range(n)], **kw)


def irregular(hz, seconds, jitter=0.3, seed=3, **kw):
    """Intervals of 1/hz ± jitter (fraction), always increasing."""
    rng = np.random.default_rng(seed)
    n = int(round(hz * seconds))
    d = (1 + jitter * (rng.random(n - 1) * 2 - 1)) / hz
    return clip(np.concatenate([[0.0], np.cumsum(d)]).tolist(), **kw)


def upsampled(real_hz, container_hz, seconds, **kw):
    """A real_hz camera padded to container_hz by repeating pictures (an 'upsampled' stream)."""
    n = int(round(container_hz * seconds))
    rep = container_hz // real_hz
    return clip([i / container_hz for i in range(n)], dup=[i % rep != 0 for i in range(n)], **kw)


def variable(parts, **kw):
    """parts: [(hz, seconds)] back to back, e.g. [(30, 2), (60, 2)]."""
    ts, t0 = [], 0.0
    for hz, sec in parts:
        n = int(round(hz * sec))
        ts += [t0 + i / hz for i in range(n)]
        t0 += n / hz
    total = sum(int(round(hz * s)) for hz, s in parts)
    kw.setdefault("container_fps", total / t0)  # the average a container reports
    return clip(ts, **kw)


def flash_source_time(c):
    for p, tb, img in c.frames:
        if int(img[0, 0, 0]) == FLASH:
            return float(p * tb)
    return None


class FakeDecoder:
    """The decoder interface deep.video.read() accepts: info(path) and frames(path) -> (pts, time_base, rgb)."""
    name = "fake-pts"

    def __init__(self, clips):
        self.clips = clips
        self.opened = 0

    def info(self, path):
        c = self.clips[path]
        return {"timeBase": c.frames[0][1], "containerFps": c.container_fps, "tags": dict(c.tags),
                "rotation": c.rotation, "frames": len(c.frames)}

    def frames(self, path):
        self.opened += 1
        for p, tb, img in self.clips[path].frames:
            yield p, tb, img.copy()


def fake_cv2(clips):
    """A minimal OpenCV stand-in over the same fixtures (BGR pictures, CAP_PROP_POS_MSEC = pts in ms)."""
    m = types.SimpleNamespace(CAP_PROP_FPS=5, CAP_PROP_FRAME_COUNT=7, CAP_PROP_FRAME_WIDTH=3, CAP_PROP_FRAME_HEIGHT=4,
                              CAP_PROP_POS_MSEC=0, COLOR_BGR2RGB=4, COLOR_BGR2GRAY=6)

    class VideoCapture:
        def __init__(self, path):
            self.c = clips.get(path)
            self.i = 0
            self.ms = 0.0

        def isOpened(self):
            return self.c is not None

        def get(self, prop):
            if prop == m.CAP_PROP_FPS:
                return float(self.c.container_fps)
            if prop == m.CAP_PROP_FRAME_COUNT:
                return float(len(self.c.frames))
            if prop in (m.CAP_PROP_FRAME_WIDTH, m.CAP_PROP_FRAME_HEIGHT):
                return 8.0
            if prop == m.CAP_PROP_POS_MSEC:
                return self.ms
            return 0.0

        def read(self):
            if self.i >= len(self.c.frames):
                return False, None
            p, tb, img = self.c.frames[self.i]
            self.i += 1
            self.ms = float(p * tb) * 1000.0
            return True, img[..., ::-1].copy()

        def release(self):
            pass

    def cvtColor(img, code):
        if code == m.COLOR_BGR2GRAY:
            return img.mean(axis=2).astype(np.uint8)
        return img[..., ::-1].copy()

    m.VideoCapture = VideoCapture
    m.cvtColor = cvtColor
    return m
