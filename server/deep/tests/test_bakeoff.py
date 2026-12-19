"""Front-end bake-off helpers (pure numpy; no dataset, no GPU)."""
import os
import pickle
import tempfile
import unittest

import numpy as np

from deep import bakeoff as B, frontends as F, pipeline
from deep.names import KPI, SYNTHPOSE_NAMES, SYNTHPOSE_STUDY_IDX


def _leg(side, knee_dx, T=4):
    """Straight vertical leg (Y up, +X towards the athlete's left), knee moved sideways by knee_dx metres."""
    s = -1 if side == "R" else 1
    H = np.tile([s * 0.1, 1.0, 0.0], (T, 1))
    A = np.tile([s * 0.1, 0.1, 0.0], (T, 1))
    K = np.tile([s * 0.1 + knee_dx, 0.55, 0.0], (T, 1))
    other = np.tile([-s * 0.1, 1.0, 0.0], (T, 1))
    return {f"{side}Hip": H, f"{side}Knee": K, f"{side}Ankle": A, ("LHip" if side == "R" else "RHip"): other}


class Fppa(unittest.TestCase):
    def test_straight_leg_is_zero(self):
        for side in "RL":
            self.assertTrue(np.allclose(B.knee_fppa(_leg(side, 0.0), side), 0.0, atol=1e-6))

    def test_knee_towards_midline_is_positive_on_both_sides(self):
        for side in "RL":
            inward = 0.05 if side == "R" else -0.05  # right knee moves left (+X), left knee moves right (-X)
            v = B.knee_fppa(_leg(side, inward), side)
            self.assertTrue((v > 5).all(), (side, v))
            self.assertTrue((B.knee_fppa(_leg(side, -inward), side) < -5).all())

    def test_known_angle(self):
        # knee 0.05 m sideways at mid-height of a 0.9 m leg: 2 * atan(0.05 / 0.45)
        v = B.knee_fppa(_leg("R", 0.05), "R")
        self.assertAlmostEqual(float(v[0]), 2 * np.degrees(np.arctan(0.05 / 0.45)), places=3)

    def test_up_axis_found_in_a_z_up_frame(self):
        mk = {k: v[:, [0, 2, 1]] for k, v in _leg("R", 0.05).items()}  # same leg, stored Z-up
        mk.update({k: v[:, [0, 2, 1]] for k, v in _leg("L", -0.05).items() if k != "RHip"})
        up = B.detect_up(mk)
        self.assertTrue(np.allclose(up, [0, 0, 1], atol=1e-6))
        self.assertGreater(float(B.knee_fppa(mk, "R", up=up)[0]), 5)

    def test_lab_markers_with_harrington_hip(self):
        T = 3
        mk = {"r.ASIS_study": np.tile([-0.12, 1.0, 0.1], (T, 1)), "L.ASIS_study": np.tile([0.12, 1.0, 0.1], (T, 1)),
              "r.PSIS_study": np.tile([-0.05, 1.02, -0.06], (T, 1)), "L.PSIS_study": np.tile([0.05, 1.02, -0.06], (T, 1)),
              "r_knee_study": np.tile([-0.14, 0.5, 0.0], (T, 1)), "r_mknee_study": np.tile([-0.04, 0.5, 0.0], (T, 1)),
              "r_ankle_study": np.tile([-0.13, 0.08, 0.0], (T, 1)), "r_mankle_study": np.tile([-0.05, 0.08, 0.0], (T, 1))}
        pts = B.leg_points(mk, "R")
        self.assertIsNotNone(pts)
        hjc = pts[0][0]
        self.assertLess(hjc[0], 0)       # right side
        self.assertLess(hjc[1], 1.0)     # below the ASIS
        self.assertTrue(np.isfinite(B.knee_fppa(mk, "R")).all())


class Files(unittest.TestCase):
    def test_read_trc_mm(self):
        txt = ("PathFileType\t4\t(X/Y/Z)\tx.trc\n"
               "DataRate\tCameraRate\tNumFrames\tNumMarkers\tUnits\tOrigDataRate\tOrigDataStartFrame\tOrigNumFrames\n"
               "100\t100\t2\t2\tmm\t100\t1\t2\n"
               "Frame#\tTime\tA\t\t\tB\t\t\n\t\tX1\tY1\tZ1\tX2\tY2\tZ2\n\n"
               "1\t0.00\t1000\t2000\t3000\t1\t2\t3\n2\t0.01\t1000\t2000\t3000\t\t\t\n")
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "x.trc")
            open(p, "w").write(txt)
            t, mk = B.read_trc(p)
        self.assertEqual(list(mk), ["A", "B"])
        self.assertTrue(np.allclose(mk["A"][0], [1, 2, 3]))
        self.assertTrue(np.isnan(mk["B"][1]).all())
        self.assertAlmostEqual(t[1], 0.01)

    def test_camera_pickle_numpy_only(self):
        good = {"intrinsicMat": np.eye(3) * 1000, "rotation": np.eye(3), "translation": np.array([[100.0], [0], [2000]]),
                "imageSize": np.array([[1080], [1920]])}
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "cameraIntrinsicsExtrinsics.pickle")
            pickle.dump(good, open(p, "wb"))
            c = B.load_camera(p)
            self.assertTrue(np.allclose(c["t"], [0.1, 0, 2.0]))  # mm -> m
            self.assertEqual(c["size"], (1920, 1080))

            class Evil:
                def __reduce__(self):
                    return (os.system, ("echo pwned",))

            pickle.dump({"x": Evil()}, open(p, "wb"))
            with self.assertRaises(pickle.UnpicklingError):
                B.load_camera(p)

    def test_relative_pose(self):
        def rot(a):
            c, s = np.cos(a), np.sin(a)
            return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])

        c1 = {"R": rot(0.3), "t": np.array([0.1, 0, 2.0])}
        c2 = {"R": rot(-0.9), "t": np.array([-0.4, 0.1, 3.0])}
        R, t = B.relative_pose(c1, c2)
        Xw = np.array([0.2, 0.5, 0.7])
        x1 = c1["R"] @ Xw + c1["t"]
        self.assertTrue(np.allclose(R @ x1 + t, c2["R"] @ Xw + c2["t"]))


class Frontends(unittest.TestCase):
    def test_synthpose_to_kp(self):
        k = np.arange(52 * 2, dtype=float).reshape(52, 2)
        s = np.linspace(0.5, 1, 52)
        kp, conf = F.to_kp(k, s, F.SYNTHPOSE)
        self.assertTrue(np.allclose(kp[KPI["RHeel"]], k[SYNTHPOSE_NAMES.index("r_calc")]))
        self.assertTrue(np.allclose(kp[KPI["Neck"]], (k[5] + k[6]) / 2))
        self.assertTrue(np.isfinite(kp).all())
        m, ms = F.study_markers(k, s)
        self.assertEqual(m.shape, (len(SYNTHPOSE_STUDY_IDX), 2))

    def test_sapiens2_uses_own_neck(self):
        k = np.random.default_rng(0).normal(size=(308, 2))
        kp, _ = F.to_kp(k, np.ones(308), F.SAPIENS2)
        self.assertTrue(np.allclose(kp[KPI["Neck"]], k[69]))
        self.assertTrue(np.allclose(kp[KPI["LWrist"]], k[62]))

    def test_direct_markers_replace_augmenter_guess_with_same_lift(self):
        T = 10
        markers = {"Neck": np.zeros((T, 3))}
        lift = np.array([0.0, 0.3, 0.0])
        aug = {"Neck": markers["Neck"] + lift, "r_knee_study": np.full((T, 3), 9.0), "C7_study": np.full((T, 3), 7.0)}
        names = ["r_knee_study", "C7_study"]
        study = np.zeros((T, 2, 3))
        study[:, 0] = [0.1, 0.5, 0.0]
        study[:, 1] = np.nan  # never seen: stays with the augmenter
        study[3, 0] = np.nan  # one missing frame: augmenter's value there
        out, n = pipeline.use_direct_markers(aug, markers, study, names)
        self.assertEqual(n, 1)
        self.assertTrue(np.allclose(out["r_knee_study"][0], [0.1, 0.8, 0.0]))
        self.assertTrue(np.allclose(out["r_knee_study"][3], 9.0))
        self.assertTrue(np.allclose(out["C7_study"], 7.0))


class LiveFrontend(unittest.TestCase):
    def test_live_default_is_sapiens2(self):
        self.assertEqual(F.DEFAULT, "sapiens2")
        self.assertEqual(F.live_frontend(), "sapiens2")
        self.assertEqual(F.live_frontend("sapiens2-1b"), "sapiens2-1b")

    def test_bench_only_frontends_refused_for_live_jobs(self):
        for name in ("hrnet", "synthpose", "synthpose-base"):
            with self.assertRaises(ValueError):
                F.live_frontend(name)


class Pool(unittest.TestCase):
    def test_pool_and_table(self):
        tr = [{"diffs": {"kneeR": np.array([1.0, -1.0, 3.0]), "kneeFrontalR": np.array([2.0, 2.0])}},
              {"diffs": {"kneeR": np.array([1.0])}}]
        p = B.pool(tr)
        self.assertEqual(p["kneeR"]["trials"], 2)
        self.assertEqual(p["kneeFrontalR"]["bias"], 2.0)
        md = B.table_md({"hrnet": p}, ["hrnet"])
        self.assertIn("Knee frontal angle", md)
        self.assertIn("| Knee flexion R |", md)


if __name__ == "__main__":
    unittest.main()
