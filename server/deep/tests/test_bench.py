"""Bench metrics and dataset discovery (pure numpy; no dataset needed)."""
import os
import tempfile
import unittest

import numpy as np

from deep import bench


class Bench(unittest.TestCase):
    def test_errors_known(self):
        e = bench.errors(np.array([1.0, -1.0, 3.0, -3.0]))
        self.assertEqual(e["mae"], 2.0)
        self.assertAlmostEqual(e["rmse"], 2.24, places=2)
        self.assertEqual(e["bias"], 0.0)
        self.assertAlmostEqual(e["loaHigh"], 1.96 * np.std([1, -1, 3, -3], ddof=1), places=1)

    def test_compare_finds_lag_and_bias(self):
        t = np.arange(0, 6, 0.01)
        knee = 50 + 40 * np.sin(2 * np.pi * 0.5 * t)
        ref = {"time": t, "knee_angle_r": knee, "hip_flexion_r": knee * 0.8}
        te = np.arange(0, 6, 1 / 30)
        est = {"t": te - 0.12, "kneeR": 50 + 40 * np.sin(2 * np.pi * 0.5 * te) + 3.0, "hipR": 0.8 * (50 + 40 * np.sin(2 * np.pi * 0.5 * te))}
        r = bench.compare(ref, est)
        self.assertAlmostEqual(r["lagS"], 0.12, delta=0.01)
        self.assertAlmostEqual(r["fields"]["kneeR"]["bias"], 3.0, delta=0.2)
        self.assertLess(r["fields"]["hipR"]["mae"], 0.5)
        p = bench.pool([r, r])
        self.assertEqual(p["fields"]["kneeR"]["trials"], 2)
        self.assertIn("sagittal", p["planes"])
        md = bench.report_md({"A": p}, {"trials": 2, "subjects": 1})
        self.assertIn("not a validation", md)
        self.assertNotRegex(md.lower(), r"\baccurate\b|\bvalidated\b")

    def test_find_trials(self):
        with tempfile.TemporaryDirectory() as root:
            def touch(*parts):
                p = os.path.join(root, *parts)
                os.makedirs(os.path.dirname(p), exist_ok=True)
                open(p, "w").close()
            touch("subject2", "OpenSimData", "Mocap", "IK", "squats1.mot")
            touch("subject2", "OpenSimData", "Mocap", "IK", "walking1.mot")
            touch("subject2", "VideoData", "Session0", "Cam1", "squats1", "squats1_syncdWithMocap.avi")
            touch("subject2", "VideoData", "Session0", "Cam3", "squats1", "squats1_syncdWithMocap.avi")
            touch("subject3", "VideoData", "Session0", "Cam1", "squats1", "squats1.avi")  # no mocap: skipped
            tr = bench.find_trials(root)
            self.assertEqual(len(tr), 1)
            self.assertEqual(tr[0]["subject"], "subject2")
            self.assertEqual(sorted(tr[0]["videos"]), [1, 3])
            self.assertEqual(bench.find_trials(root, activities=["walk"]), [])


if __name__ == "__main__":
    unittest.main()
