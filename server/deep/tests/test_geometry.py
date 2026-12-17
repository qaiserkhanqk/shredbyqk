import math
import unittest

import numpy as np

from deep import geometry as G
from deep.names import KPI
from tests.synth import body_cam1, two_cameras


class Geometry(unittest.TestCase):
    def test_triangulation_exact(self):
        ts, X = body_cam1(seconds=2.5)
        cams, obs = two_cameras(X)
        Ps = [G.projection(*c) for c in cams]
        uv = np.stack([o["kp"].reshape(-1, 2) for o in obs])
        Y = G.triangulate(Ps, uv).reshape(X.shape)
        self.assertLess(np.nanmax(np.abs(Y - X)), 1e-6)

    def test_triangulation_ignores_unweighted(self):
        ts, X = body_cam1(seconds=1.0)
        cams, obs = two_cameras(X)
        Ps = [G.projection(*c) for c in cams]
        uv = np.stack([o["kp"].reshape(-1, 2) for o in obs])
        w = np.ones(uv.shape[:2])
        w[1, :5] = 0
        Y = G.triangulate(Ps, uv, w)
        self.assertTrue(np.isnan(Y[:5]).all())
        self.assertTrue(np.isfinite(Y[5:]).all())

    def test_lag_found(self):
        hz = 60
        t = np.arange(0, 10, 1 / hz)
        rng = np.random.default_rng(3)
        a = np.abs(np.sin(t * 2.4)) + 0.3 * np.abs(np.sin(t * 5.1 + 1)) + rng.normal(0, 0.02, len(t))
        lag = 0.4
        b = np.interp(t - lag, t, a)  # b(t + lag) == a(t)
        got, score = G.find_lag(a, b, hz)
        self.assertAlmostEqual(got, lag, delta=1.5 / hz)
        self.assertGreater(score, 0.8)
        got2, _ = G.find_lag(a, b, hz, prior_s=0.35)
        self.assertAlmostEqual(got2, lag, delta=1.5 / hz)

    def test_calibrate_from_person(self):
        ts, X = body_cam1(seconds=7.5)
        K = G.intrinsics(1080, 1920)
        errs = {}
        for ang in (30, 45, 55, 60, 75, 90):
            cams, obs = two_cameras(X, angle_deg=ang, px_noise=1.0)
            kp2 = obs[1]["kp"].copy()
            kp2[-1] = np.nan  # as after a sub-frame sync shift: this once flipped the 8-point answer to a wrong pose
            cal = G.calibrate_from_person(K, K, obs[0]["kp"], obs[0]["conf"], kp2, obs[1]["conf"])
            R_true = cams[1][1]
            err = math.degrees(math.acos(np.clip((np.trace(cal["R"].T @ R_true) - 1) / 2, -1, 1)))
            t_true = cams[1][2] / np.linalg.norm(cams[1][2])
            errs[ang] = (round(err, 2), round(float(cal["t"] @ t_true), 3), round(float(cal["K2"][0, 0]), 0))
        print("calibration (rotation error deg, t agreement, focal) by camera angle:", errs)
        for ang, (err, tdot, _) in errs.items():
            self.assertLess(err, 3.0, f"{ang} deg apart: rotation error {err}")
            self.assertGreater(tdot, 0.99, f"{ang} deg apart: direction {tdot}")

    def test_metric_scale(self):
        ts, X = body_cam1(seconds=2.5)
        f = G.metric_scale(X * 3.0, 1.80)
        legs = (0.45 + 0.43)
        self.assertAlmostEqual(f * 3.0 * legs, G.LEG_FRACTION * 1.80, places=2)

    def test_world_frame(self):
        ts, X = body_cam1(seconds=2.5)
        Rw, o = G.world_frame(X, slice(0, 5))
        Xw = (X - o) @ Rw.T
        up = Xw[:, KPI["Neck"]] - (Xw[:, KPI["LAnkle"]] + Xw[:, KPI["RAnkle"]]) / 2
        self.assertGreater(up[0, 1], 0.9)  # neck above ankles
        self.assertLess(abs(np.nanmin(Xw[:, [KPI["LHeel"], KPI["RHeel"]], 1])), 0.02)  # floor at heel level
        right = Xw[0, KPI["RHip"]] - Xw[0, KPI["LHip"]]
        self.assertGreater(right[2], 0)  # Z points to the athlete's right

    def test_board_points(self):
        p = G.board_points()
        self.assertEqual(p.shape, (35, 3))
        self.assertAlmostEqual(p[:, 0].max(), 0.18)

    def test_boards_relative(self):
        R1, t1 = np.eye(3), np.array([0, 0, 3.0])
        Ry = G.rodrigues([0, math.radians(50), 0])
        R2, t2 = Ry, np.array([0.5, 0, 3.2])
        R, t = G.relative_from_boards((R1, t1), (R2, t2))
        X = np.array([0.1, 0.2, 0.0])
        self.assertTrue(np.allclose(R @ (R1 @ X + t1) + t, R2 @ X + t2))

    def test_view_angle(self):
        side = np.eye(3)  # camera looks along world z
        self.assertAlmostEqual(G.view_angle_deg(side, np.array([1.0, 0, 0])), 90.0, places=3)
        self.assertAlmostEqual(G.view_angle_deg(side, np.array([0, 0, -1.0])), 0.0, places=3)


if __name__ == "__main__":
    unittest.main()
