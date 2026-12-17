"""Event timings the frames can't support are withheld (deep.events.apply_timing), segment merging, and the
versioned payload: old callers (no timing record) get exactly the old events. numpy + standard library only."""
import unittest

import numpy as np

from deep import events, video
from tests import video_fixtures as F


def rec(c, preset, **kw):
    r = {}
    list(video.read("c", preset, decoder=F.FakeDecoder({"c": c}), report=r, **kw))
    return r


RUN = {"available": True, "steps": [], "cadence": 180, "contactMs": 120.0, "overstrideCm": 10.0, "shinDeg": 5.0}
JUMP = {"takeoff": 1.0, "landing": 1.4, "flightS": 0.4, "jumpHeightCm": 19.6}


class ApplyTiming(unittest.TestCase):
    def test_no_record_unchanged(self):
        ev = {"reps": [], "running": dict(RUN), "jump": dict(JUMP)}
        self.assertEqual(events.apply_timing(ev, None, np.arange(10)), ev)

    def test_upsampled_withholds_running(self):
        r = rec(F.upsampled(30, 240, 4), "sprint")
        ev = events.apply_timing({"reps": [], "running": dict(RUN)}, r, np.arange(10) / 30)
        self.assertFalse(ev["running"]["available"])
        self.assertTrue(ev["running"]["withheld"])
        self.assertIn("120", ev["running"]["reason"])

    def test_real_240_keeps_running(self):
        r = rec(F.constant(240, 3), "sprint")
        ev = events.apply_timing({"reps": [], "running": dict(RUN), "jump": dict(JUMP)}, r, np.arange(10) / 240)
        self.assertTrue(ev["running"]["available"])
        self.assertAlmostEqual(ev["jump"]["frameMs"], 4.2, places=1)

    def test_one_bad_camera_withholds(self):
        good, bad = rec(F.constant(240, 3), "sprint"), rec(F.constant(30, 3), "sprint")
        ev = events.apply_timing({"reps": [], "running": dict(RUN)}, [good, bad], np.arange(10))
        self.assertFalse(ev["running"]["available"])

    def test_conflicting_clock_withholds_jump(self):
        r = rec(F.constant(30, 8, tags={"com.android.capture.fps": "240"}), "other", capture_fps=120)
        ev = events.apply_timing({"reps": [], "jump": dict(JUMP)}, r, np.arange(10))
        self.assertNotIn("jump", ev)
        self.assertIn("reason", ev["jumpWithheld"])

    def test_gap_inside_flight_withholds_jump(self):
        ts = [i / 120 for i in range(480) if not 140 <= i < 150]  # 1.17-1.25 s missing
        r = rec(F.clip(ts), "other")
        ev = events.apply_timing({"reps": [], "jump": dict(JUMP)}, r, np.asarray(ts))
        self.assertNotIn("jump", ev)
        ev2 = events.apply_timing({"reps": [], "jump": {**JUMP, "takeoff": 2.0, "landing": 2.4}}, r, np.asarray(ts))
        self.assertIn("jump", ev2)

    def test_clipped_rep_at_cap(self):
        r = rec(F.constant(240, 10), "sprint")
        t = np.arange(1200) / 240
        reps = [{"bottom": 1.0, "start": 0.5, "end": 1.5}, {"bottom": 4.8, "start": 4.5, "end": float(t[-1])}]
        ev = events.apply_timing({"reps": reps}, r, t)
        self.assertEqual(len(ev["reps"]), 1)
        self.assertEqual(len(ev["clippedReps"]), 1)


class Segments(unittest.TestCase):
    def test_merge_dedupes_overlap(self):
        c = F.constant(240, 10)
        dec = F.FakeDecoder({"c": c})
        r = {}
        list(video.read("c", "sprint", decoder=dec, report=r, policy="segments"))
        parts = []
        for i in range(len(r["segments"])):
            fr = list(video.read("c", "sprint", decoder=dec, policy="segments", segment=i))
            ts = np.asarray([t for t, _ in fr])
            parts.append({"ts": ts, "kp": ts[:, None] * 2, "w": 8})
            self.assertLessEqual(len(fr), video.MAX_FRAMES)
        m = video.merge_segments(parts)
        self.assertEqual(len(m["ts"]), 2400)
        self.assertTrue(np.all(np.diff(m["ts"]) > 0))
        self.assertTrue(np.allclose(m["kp"][:, 0], m["ts"] * 2))
        self.assertEqual(m["w"], 8)


if __name__ == "__main__":
    unittest.main()
