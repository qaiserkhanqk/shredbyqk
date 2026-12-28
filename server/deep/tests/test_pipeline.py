"""End to end after the networks, with REAL OpenSim and the REAL OpenCap augmenter (the Modal CPU image).
Skipped where those aren't installed. The athlete is synthetic (server/body3d fixture: knee, hip and trunk angles known)."""
import os
import unittest

import numpy as np

from tests.synth import body_cam1, truth, two_cameras

try:
    import opensim  # noqa: F401
    import tensorflow  # noqa: F401
    HAVE = os.path.isdir("/assets/opensim")
except Exception:  # noqa: BLE001
    HAVE = False


@unittest.skipUnless(HAVE, "needs OpenSim, TensorFlow and /assets (Modal CPU image)")
class Pipeline(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from deep import pipeline
        from body3d.fixtures import squat_keypoints

        cls.P = pipeline
        ts, k70 = squat_keypoints(seconds=7.5, hz=30, noise_m=0.005)
        cls.b = pipeline.path_b(ts, k70, height_m=1.8, mass_kg=80, preset="squat", setup_dir="/assets/opensim")
        ts1, X = body_cam1(seconds=7.5)
        cams, obs = two_cameras(X, angle_deg=60, px_noise=1.0)
        for o in obs:
            o["ts"] = ts1
        cls.a = pipeline.path_a(obs, height_m=1.8, mass_kg=80, preset="squat", setup_dir="/assets/opensim",
                                augmenter_dir="/assets/augmenter")

    def mae(self, S, key, fn):
        t = np.asarray(S["t"])
        tr = np.array([truth(x)[fn] for x in t])
        v = np.asarray(S[key], float)
        return float(np.nanmean(np.abs(v - tr)))

    def test_path_b_knee(self):
        e = self.mae(self.b["S"], "kneeR", "knee")
        print(f"path B knee MAE on synthetic squat: {e:.2f}")
        self.assertLess(e, 5)

    def test_path_a_knee(self):
        e = self.mae(self.a["S"], "kneeR", "knee")
        print(f"path A knee MAE on synthetic squat: {e:.2f}; quality {self.a['quality']}")
        self.assertLess(e, 10)  # the augmenter was trained on real bodies; the stick figure is a rough test

    def test_combined_answer(self):
        from body3d.report import build

        out = self.P.combine(self.a, self.b, preset="squat", report_build=build)
        self.assertEqual(out["deep"]["method"], "combined")
        self.assertTrue(out["summary"]["rows"])
        for row in out["summary"]["rows"]:
            self.assertIn(row["level"], ("good", "fair"))
            self.assertNotIn(row["k"], out["deep"]["hidden"])
        self.assertEqual(len(out["deep"]["events"]["reps"]), 3)
        self.assertNotIn("_hipHeight", out["series"])
        import json
        json.dumps(out)  # must be plain JSON for the app


if __name__ == "__main__":
    unittest.main()
