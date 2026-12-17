"""Paired-input contract (movement brief P01-P03): what the server may compute from two phones, metric family by family."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from body3d import paired  # noqa: E402


def ts(n=300, hz=60.0, drop=()):
    return [round(i * 1000 / hz, 3) for i in range(n) if i not in set(drop)]


def good(**over):
    m = {"consent": True, "clockOffsetMs": 12.0, "syncMs": 4.0, "calib": {"ok": True, "reprojPx": 1.2},
         "a": {"view": "side", "timestampsMs": ts()}, "b": {"view": "front", "timestampsMs": ts()}}
    m.update(over)
    return m


class Paired(unittest.TestCase):
    def test_3d_angles_refused_while_not_built(self):
        r = paired.check_manifest(good())
        self.assertFalse(paired.RECONSTRUCTION_BUILT)
        self.assertEqual(r["gates"]["jointAngles3d"], "withheld")
        self.assertIn("not-built", r["faults"])
        self.assertEqual(r["gates"]["timing3d"], "ok")
        self.assertEqual(r["gates"]["sideBySide"], "ok")
        self.assertTrue(r["accepted"])

    def test_no_consent_nothing(self):
        r = paired.check_manifest(good(consent=False))
        self.assertFalse(r["accepted"])
        self.assertEqual(r["faults"], ["consent"])

    def test_bad_manifest(self):
        self.assertFalse(paired.check_manifest(None)["accepted"])
        self.assertFalse(paired.check_manifest({"a": {}, "consent": True})["accepted"])
        r = paired.check_manifest(good(a={"view": "ceiling", "timestampsMs": ts()}))
        self.assertIn("manifest", r["faults"])
        self.assertEqual(r["gates"]["sideBySide"], "withheld")

    def test_loose_sync_withholds_alignment_only(self):
        r = paired.check_manifest(good(syncMs=40.0))  # 40 ms > one frame at 60 Hz
        self.assertIn("sync-loose", r["faults"])
        self.assertEqual(r["gates"]["timing3d"], "withheld")
        self.assertEqual(r["gates"]["singleViewA"], "ok")
        self.assertEqual(r["gates"]["singleViewB"], "ok")

    def test_unknown_offset(self):
        m = good(); del m["clockOffsetMs"]
        r = paired.check_manifest(m)
        self.assertIn("offset-unknown", r["faults"])
        self.assertEqual(r["gates"]["timing3d"], "withheld")

    def test_rate_mismatch(self):
        r = paired.check_manifest(good(b={"view": "front", "timestampsMs": ts(150, 30.0)}))
        self.assertIn("fps-mismatch", r["faults"])
        self.assertEqual(r["gates"]["timing3d"], "withheld")

    def test_padded_clip_counts_unique_pictures(self):
        # A "60 fps" file that repeats each 30 fps picture.
        t = []
        for i in range(150):
            t += [i * 1000 / 30, i * 1000 / 30]
        self.assertAlmostEqual(paired.effective_rate(t)["effectiveHz"], 30.0, delta=0.5)

    def test_missing_frames(self):
        r = paired.check_manifest(good(a={"view": "side", "timestampsMs": ts(drop=range(100, 130))}))
        self.assertIn("missing-frames-a", r["faults"])
        self.assertEqual(r["gates"]["timing3d"], "withheld")
        self.assertEqual(r["gates"]["singleViewA"], "ok")

    def test_same_view(self):
        r = paired.check_manifest(good(b={"view": "side", "timestampsMs": ts()}))
        self.assertIn("views-same", r["faults"])

    def test_bad_calibration_reason(self):
        r = paired.check_manifest(good(calib={"ok": True, "reprojPx": 9}))
        self.assertIn("calib-invalid", r["faults"])
        self.assertTrue(all(isinstance(x, str) and x for x in r["reasons"]))

    def test_thresholds_match_phone(self):
        here = os.path.dirname(os.path.abspath(__file__))
        with open(os.path.join(here, "..", "..", "..", "js", "capture-timing.js"), encoding="utf-8") as f:
            js = f.read()
        for name, val in (("DUP_MS", "0.5"), ("GAP_X", "1.5"), ("FPS_RATIO", "0.05"), ("SYNC_FRAMES", "1"), ("REPROJ_PX", "3"), ("DROP_3D", "0.05")):
            self.assertRegex(js, rf"const {name} = {val};", name)
            self.assertEqual(float(getattr(paired, name)), float(val))


if __name__ == "__main__":
    unittest.main()
