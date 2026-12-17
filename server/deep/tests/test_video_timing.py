"""Frame timing in deep/video.py (QK brief section D, "Fix timing first").

Before this fix the reader timed frame i as i / nominal fps, took the clip length from the nominal frame count,
capped the analysis at 1200 frames without saying so (5 s at 240 frames a second) and never noticed repeated
pictures. Every fixture here is generated (numpy only) with a known event time. Run:
    cd server/deep && python3 -m unittest tests.test_video_timing
"""
import sys
import unittest
from fractions import Fraction

import numpy as np

from deep import video
from tests import video_fixtures as F


def run(c, preset="squat", start_s=0.0, end_s=None, **kw):
    """(frames [(t, rgb)], report) read through the pts decoder."""
    rep = {}
    out = list(video.read("clip", preset, start_s, end_s, decoder=F.FakeDecoder({"clip": c}), report=rep, **kw))
    return out, rep


def flash_t(frames):
    for t, img in frames:
        if int(img[0, 0, 0]) == F.FLASH:
            return t
    return None


class KnownEvents(unittest.TestCase):
    def test_constant_rate_event_time(self):
        c = F.constant(60, 4, event_s=2.5)
        frames, rep = run(c)
        self.assertAlmostEqual(flash_t(frames), 2.5, delta=1 / 120)
        self.assertEqual(rep["version"], video.TIMING_VERSION)
        self.assertAlmostEqual(rep["verifiedHz"], 60, delta=0.5)
        self.assertEqual(rep["mapping"]["certainty"], "pts")

    def test_endpoints_included(self):
        c = F.constant(60, 4)
        frames, rep = run(c, start_s=1.0, end_s=2.0)
        ts = [t for t, _ in frames]
        self.assertAlmostEqual(ts[0], 1.0, places=6)
        self.assertAlmostEqual(ts[-1], 2.0, places=6)
        self.assertEqual(len(ts), 61)
        self.assertEqual(rep["window"]["processed"], [1.0, 2.0])

    def test_trim_window_recorded(self):
        _, rep = run(F.constant(60, 4), start_s=0.5, end_s=3.0)
        self.assertEqual(rep["window"]["requested"], [0.5, 3.0])
        self.assertFalse(rep["truncated"])
        self.assertIsNone(rep["truncationReason"])

    def test_empty_trim_rejected(self):
        with self.assertRaises(ValueError):
            run(F.constant(60, 4), start_s=3.0, end_s=2.0)


class Irregular(unittest.TestCase):
    def test_irregular_pts_event_exact(self):
        c = F.irregular(60, 4, jitter=0.4, event_s=2.5)
        true_t = F.flash_source_time(c)
        frames, rep = run(c)
        self.assertAlmostEqual(flash_t(frames), true_t, places=4)  # the frame's own time, not i / fps
        self.assertGreater(rep["gaps"]["p95Ms"], rep["gaps"]["medianMs"])

    def test_variable_rate_event_exact(self):
        c = F.variable([(30, 2), (60, 2)], event_s=3.5)
        true_t = F.flash_source_time(c)
        frames, rep = run(c)
        self.assertAlmostEqual(flash_t(frames), true_t, places=4)
        self.assertTrue(rep["variable"])

    def test_dropped_frames_flagged_not_filled(self):
        ts = [i / 60 for i in range(240) if not 100 <= i < 105]  # five frames missing
        c = F.clip(ts)
        frames, rep = run(c)
        self.assertEqual(rep["gaps"]["count"], 1)
        self.assertAlmostEqual(rep["gaps"]["maxMs"], 6000 / 60, delta=1)
        self.assertEqual(len(frames), 235)  # nothing invented across the gap

    def test_non_zero_start(self):
        c = F.constant(60, 3, start_s=0.5, event_s=2.0)  # first frame at 0.5 s on the source clock
        frames, rep = run(c, start_s=1.0, end_s=2.0)  # trims are in player time (0 = first frame)
        self.assertAlmostEqual(rep["startOffsetS"], 0.5, places=6)
        self.assertAlmostEqual(flash_t(frames), 1.5, delta=1e-6)
        self.assertEqual(rep["window"]["processedSource"], [1.5, 2.5])

    def test_decode_order_reordered_pts(self):
        c = F.constant(60, 2, event_s=1.0)
        fr = c.frames
        c.frames = fr[:10] + [fr[11], fr[10]] + fr[12:]  # B-frame style decode order
        frames, rep = run(c)
        ts = [t for t, _ in frames]
        self.assertEqual(ts, sorted(ts))
        self.assertEqual(rep["nonMonotonic"], 1)


class Duplicates(unittest.TestCase):
    def test_upsampled_never_claims_240(self):
        c = F.upsampled(30, 240, 4, event_s=2.0)
        frames, rep = run(c, preset="sprint")
        self.assertAlmostEqual(rep["nominalHz"], 240, delta=1)
        self.assertAlmostEqual(rep["verifiedHz"], 30, delta=1)
        self.assertLessEqual(rep["selectedHz"], 30.5)
        self.assertEqual(rep["duplicateFrames"], 120 * 7)
        self.assertLessEqual(len(frames), rep["uniqueFrames"])
        self.assertFalse(rep["fineTiming"]["ok"])
        self.assertIn("120", rep["fineTiming"]["reason"])
        levels = [int(img[0, 0, 0]) for _, img in frames]
        self.assertTrue(all(a != b for a, b in zip(levels, levels[1:])))  # no repeated picture passed on

    def test_identical_adjacent_frames_counted(self):
        ts = [i / 60 for i in range(120)]
        dup = [i in (30, 31, 70) for i in range(120)]
        _, rep = run(F.clip(ts, dup=dup))
        self.assertEqual(rep["duplicateFrames"], 3)
        self.assertEqual(rep["uniqueFrames"], 117)

    def test_low_light_near_duplicates(self):
        c = F.constant(60, 2)
        p, tb, img = c.frames[40]
        noisy = c.frames[39][2].astype(int) + np.random.default_rng(0).integers(-1, 2, img.shape)
        c.frames[40] = (p, tb, noisy.clip(0, 255).astype(np.uint8))  # same picture plus sensor noise
        _, rep = run(c)
        self.assertEqual(rep["duplicateFrames"], 1)

    def test_real_240_passes(self):
        c = F.constant(240, 3, event_s=1.5)
        frames, rep = run(c, preset="sprint")
        self.assertTrue(rep["fineTiming"]["ok"])
        self.assertAlmostEqual(rep["selectedHz"], 240, delta=1)
        self.assertAlmostEqual(flash_t(frames), 1.5, delta=1 / 480)


class SlowMotion(unittest.TestCase):
    def test_metadata_maps_to_capture_time(self):
        # Recorded at 240 a second, stored for playback at 30: 1 s of action lasts 8 s on screen.
        c = F.constant(30, 8, event_s=0.5, event_on=lambda s: s / 8, tags={"com.android.capture.fps": "240.0"})
        frames, rep = run(c, preset="sprint")
        self.assertEqual(rep["mapping"]["certainty"], "metadata")
        self.assertAlmostEqual(rep["mapping"]["scale"], 1 / 8)
        self.assertAlmostEqual(rep["verifiedHz"], 240, delta=1)
        self.assertAlmostEqual(flash_t(frames), 0.5, delta=1 / 480)
        self.assertTrue(rep["fineTiming"]["ok"])
        self.assertEqual(rep["window"]["processed"][1] <= 8.0, True)  # player time kept alongside capture time
        self.assertAlmostEqual(rep["window"]["processedCapture"][1], rep["window"]["processed"][1] / 8, places=6)

    def test_no_metadata_no_guess(self):
        c = F.constant(30, 8, event_s=4.0)
        frames, rep = run(c, preset="sprint")
        self.assertEqual(rep["mapping"]["scale"], 1.0)
        self.assertAlmostEqual(flash_t(frames), 4.0, delta=1 / 60)
        self.assertFalse(rep["fineTiming"]["ok"])

    def test_caller_capture_rate_used(self):
        c = F.constant(30, 8, event_s=0.5, event_on=lambda s: s / 8)
        frames, rep = run(c, preset="sprint", capture_fps=240)
        self.assertEqual(rep["mapping"]["certainty"], "metadata")
        self.assertAlmostEqual(flash_t(frames), 0.5, delta=1 / 480)

    def test_conflicting_metadata_withholds(self):
        c = F.constant(30, 8, tags={"com.android.capture.fps": "240"})
        _, rep = run(c, preset="sprint", capture_fps=120)  # the phone says 120, the file says 240: never pick one
        self.assertEqual(rep["mapping"]["certainty"], "conflict")
        self.assertEqual(rep["mapping"]["scale"], 1.0)
        self.assertFalse(rep["fineTiming"]["ok"])


class FrameCap(unittest.TestCase):
    def setUp(self):
        self.c = F.constant(240, 10, event_s=7.0)  # the decisive event is frame 1680

    def test_truncation_is_reported(self):
        frames, rep = run(self.c, preset="sprint")
        self.assertIsNone(flash_t(frames))
        self.assertTrue(rep["truncated"])
        self.assertIn("1200", rep["truncationReason"])
        self.assertEqual(rep["frameCap"], video.MAX_FRAMES)
        self.assertEqual(rep["processedFrames"], 1200)
        self.assertAlmostEqual(rep["window"]["processed"][1], 1199 / 240, places=6)
        self.assertEqual(rep["window"]["selected"], [0.0, round(self.c.source_times()[-1], 6)])

    def test_caller_window_reaches_event(self):
        frames, rep = run(self.c, preset="sprint", start_s=6.0, end_s=8.0)
        self.assertAlmostEqual(flash_t(frames), 7.0, delta=1 / 480)
        self.assertFalse(rep["truncated"])

    def test_segments_cover_and_dedupe(self):
        frames, rep = run(self.c, preset="sprint", policy="segments")
        self.assertAlmostEqual(flash_t(frames), 7.0, delta=1 / 480)
        ts = [t for t, _ in frames]
        self.assertEqual(len(ts), len(set(ts)))
        self.assertEqual(ts, sorted(ts))
        self.assertEqual(len(ts), 2400)
        self.assertGreaterEqual(len(rep["segments"]), 2)
        for s in rep["segments"]:
            self.assertLessEqual(s["frames"], video.MAX_FRAMES)
        self.assertFalse(rep["truncated"])

    def test_reject_policy(self):
        with self.assertRaises(ValueError) as e:
            run(self.c, preset="sprint", policy="reject")
        self.assertIn("seconds", str(e.exception))

    def test_segments_still_bounded(self):
        c = F.constant(240, 20)
        _, rep = run(c, preset="sprint", policy="segments")
        self.assertLessEqual(rep["processedFrames"], video.MAX_FRAMES * video.MAX_SEGMENTS)
        self.assertTrue(rep["truncated"])


class NoInventedFrames(unittest.TestCase):
    def test_every_time_is_a_decoded_frame(self):
        c = F.irregular(120, 3, jitter=0.2)
        frames, _ = run(c, preset="bowling")
        src = set(round(t, 9) for t in c.source_times())
        for t, _ in frames:
            self.assertIn(round(t, 9), src)

    def test_lower_preset_rate_subsamples_real_frames(self):
        c = F.constant(240, 2)
        frames, rep = run(c, preset="squat")
        self.assertAlmostEqual(rep["selectedHz"], 60, delta=0.5)
        self.assertAlmostEqual(len(frames), 120, delta=2)
        src = set(round(t, 9) for t in c.source_times())
        self.assertTrue(all(round(t, 9) in src for t, _ in frames))


class OpenCVFallback(unittest.TestCase):
    """Without PyAV the reader uses OpenCV's per-frame position (ms), never frame index / nominal fps."""

    def setUp(self):
        self.real = sys.modules.get("cv2")

    def tearDown(self):
        if self.real is None:
            sys.modules.pop("cv2", None)
        else:
            sys.modules["cv2"] = self.real

    def test_vfr_through_opencv(self):
        c = F.variable([(30, 2), (60, 2)], event_s=3.5)
        sys.modules["cv2"] = F.fake_cv2({"v.mp4": c})
        rep = {}
        frames = list(video.read("v.mp4", "squat", decoder=video.Cv2Decoder(), report=rep))
        self.assertAlmostEqual(flash_t(frames), F.flash_source_time(c), delta=0.001)
        self.assertEqual(rep["mapping"]["certainty"], "decoder-ms")


class Diagnostics(unittest.TestCase):
    def test_source_times_rational(self):
        s = video.source_seconds([0, 1501, 3003], Fraction(1, 90000))
        self.assertEqual(s[1], Fraction(1501, 90000))

    def test_report_is_json_safe(self):
        import json

        _, rep = run(F.irregular(60, 2))
        json.dumps(rep)


if __name__ == "__main__":
    unittest.main()
