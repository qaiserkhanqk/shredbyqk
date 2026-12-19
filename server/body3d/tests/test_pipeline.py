"""Pipeline with the GPU model mocked: fixture keypoints -> tracking -> smoothing -> TRC -> (stand-in) OpenSim -> angles."""
import os
import sys
import unittest

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "fake_opensim"))
sys.path.insert(0, os.path.dirname(HERE))

import opensim  # noqa: E402  (the stand-in)
from body3d import ENGINE, markers, pipeline, report  # noqa: E402
from body3d.fixtures import squat_keypoints, truth  # noqa: E402
from body3d.model import MHR70, MockBody  # noqa: E402
from body3d.smoothing import fill_gaps  # noqa: E402
from body3d.tracking import OnePersonTracker  # noqa: E402

SETUP = os.path.join(HERE, "..", "opensim_setup")


class Pipeline(unittest.TestCase):
    def run_fixture(self, noise=0.0, gaps=(), **kw):
        ts, kps = squat_keypoints(seconds=7.5, hz=30, noise_m=noise)
        kps = kps.copy()
        for g in gaps:
            kps[g] = np.nan
        return ts, pipeline.analyse_keypoints(ts, kps, setup_dir=SETUP, hz=30, **kw)

    def test_angles_match_truth(self):
        ts, out = self.run_fixture(noise=0.01, height_m=1.8, mass_kg=80)
        s = out["series"]
        t = np.array(s["t"])
        k_true = np.array([truth(x)["knee"] for x in t])
        h_true = np.array([truth(x)["hip"] for x in t])
        lean_true = np.array([truth(x)["trunkLean"] for x in t])
        for key, tr, lim in (("kneeR", k_true, 3), ("kneeL", k_true, 3), ("hipR", h_true, 3), ("trunkLean", lean_true, 3)):
            mae = np.mean(np.abs(np.array(s[key]) - tr))
            self.assertLess(mae, lim, f"{key} mean error {mae:.2f}")
        self.assertLess(np.mean(np.abs(np.array(s["elbowR"]) - 90)), 6)
        self.assertLess(np.mean(np.abs(np.array(s["sideBend"]))), 2)

    def test_opensim_called_like_opencap(self):
        self.run_fixture(height_m=1.8, mass_kg=80)
        sc, ik = opensim.calls["scale"], opensim.calls["ik"]
        self.assertEqual((sc["height"], sc["mass"]), (1.8, 80))
        self.assertTrue(sc["gm"]["ModelFileName"].endswith("LaiUhlrich2022.osim"))
        self.assertTrue(sc["gm"]["MarkerSetFileName"].endswith("LaiUhlrich2022_markers_openpose.xml"))
        t0, t1 = sc["ms"]["TimeRange"]
        self.assertLess(truth((t0 + t1) / 2)["knee"], 2, "scaled on a standing moment")
        self.assertAlmostEqual(t1 - t0, 0.5, delta=0.05)
        self.assertTrue(opensim.calls["ik_generic_setup"].endswith("Setup_IK_openpose.xml"))
        self.assertEqual(ik["t0"], 0.0)

    def test_lidar_segments_rescale_markers_not_angles(self):
        _, plain = self.run_fixture(height_m=1.8)
        self.assertEqual(plain["info"]["scaledFrom"], "height")
        ts, kps = squat_keypoints(seconds=7.5, hz=30)
        kps_os = markers.to_opensim(markers.level(fill_gaps(ts, kps)[1], 0))
        m = MHR70
        th = np.nanmedian(np.linalg.norm(kps_os[:, m["right_knee"]] - kps_os[:, m["right_hip"]], axis=-1))
        sh = np.nanmedian(np.linalg.norm(kps_os[:, m["right_ankle"]] - kps_os[:, m["right_knee"]], axis=-1))
        seg = {"thighM": round(float(th) * 1.1, 3), "shankM": round(float(sh) * 1.1, 3)}  # the phone says 10% longer legs
        self.assertAlmostEqual(markers.leg_scale(kps_os, seg), 1.1, delta=0.03)
        _, out = self.run_fixture(height_m=1.8, segments=seg)
        self.assertEqual(out["info"]["scaledFrom"], "lidar")
        self.assertAlmostEqual(out["info"]["legScale"], 1.1, delta=0.03)
        for k in ("kneeR", "hipR"):  # rescaling changes the model's size, not the angles
            self.assertLess(np.nanmax(np.abs(np.array(out["series"][k], float) - np.array(plain["series"][k], float))), 1.0)
        self.assertIsNone(markers.leg_scale(kps_os, {"thighM": 0.9, "shankM": 0.9}))  # implausible: ignored
        self.assertIsNone(markers.leg_scale(kps_os, None))

    def test_summary_fields_like_app_lab(self):
        _, out = self.run_fixture(preset="squat")
        rep = out["summary"]
        self.assertEqual(out["engine"]["name"], ENGINE["name"])
        self.assertEqual(rep["preset"], "Squat / landing")
        self.assertEqual(rep["key"]["label"], "Deepest point")
        row = {r["k"]: r for r in rep["rows"]}
        self.assertEqual(set(row) >= {"kneeL", "kneeR", "hipL", "hipR", "trunkLean"}, True)
        self.assertAlmostEqual(row["kneeL"]["at"], 100, delta=3)
        self.assertAlmostEqual(row["kneeL"]["max"], 100, delta=3)
        self.assertEqual(rep["flags"], [])  # symmetrical athlete: nothing flagged
        for text in rep["notes"] + rep["flags"]:
            self.assertNotRegex(text.lower(), r"\baccurate|validated|diagnos|treat|cure")

    def test_asymmetry_flagged(self):
        ts, kps = squat_keypoints(seconds=7.5, hz=30)
        kps = kps.copy()
        # Right knee bends less: pull the right hip/knee towards a straighter leg on the deep frames.
        m = MHR70
        kps[:, m["right_knee"], 0] -= 0.12 * (kps[:, m["right_knee"], 0] - kps[:, m["right_ankle"], 0] > 0.05)
        out = pipeline.analyse_keypoints(ts, kps, setup_dir=SETUP, hz=30)
        self.assertTrue(any(f.startswith("Knee bend") for f in out["summary"]["flags"]), out["summary"]["asym"])

    def test_short_gaps_filled_long_gaps_refused(self):
        _, out = self.run_fixture(gaps=[slice(40, 46)])
        self.assertLess(out["info"]["trackedFraction"], 1)
        with self.assertRaises(ValueError):
            self.run_fixture(gaps=[slice(40, 80)])

    def test_mock_model_and_tracking(self):
        ts, kps = squat_keypoints(seconds=3, hz=30)
        frames = [(t, np.zeros((360, 640, 3), np.uint8)) for t in ts]
        got_ts, got = pipeline.keypoints_from_frames(frames, MockBody(kps))
        self.assertTrue(np.allclose(got, kps))
        tr = OnePersonTracker()
        a = tr.update([[0, 0, 10, 10], [100, 100, 300, 400]])
        self.assertEqual(list(a), [100, 100, 300, 400])  # the biggest person
        b = tr.update([[0, 0, 10, 10], [105, 102, 302, 405]])
        self.assertEqual(list(b), [105, 102, 302, 405])  # follows them, not the bystander
        self.assertIsNone(tr.update([[0, 0, 10, 10]]))  # athlete gone: lost, not swapped

    def test_tilt_and_axes(self):
        up_cam = np.array([[0.0, -np.cos(np.radians(20)), -np.sin(np.radians(20))]])
        lev = markers.level(up_cam, 20)
        self.assertTrue(np.allclose(lev, [[0, -1, 0]], atol=1e-9))
        R = np.stack([markers.to_opensim(e) for e in np.eye(3)])
        self.assertAlmostEqual(np.linalg.det(R), 1.0)

    def test_trc_round_trip(self):
        import tempfile

        ts, kps = squat_keypoints(seconds=1, hz=30)
        M = markers.marker_array(markers.to_opensim(kps))
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "m.trc")
            markers.write_trc(p, ts, M)
            t2, names, M2 = markers.read_trc(p)
        self.assertEqual(names, markers.NAMES)
        self.assertTrue(np.allclose(M, M2, atol=1e-5))
        self.assertIn("midHip", names)


if __name__ == "__main__":
    unittest.main()
