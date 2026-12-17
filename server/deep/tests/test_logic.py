"""Fusion, events, uploads, access and consent: pure Python, no OpenSim."""
import math
import os
import tempfile
import unittest

import numpy as np

from deep import events, fuse, security, uploads
from deep.names import KPI
from deep.pipeline import cam_to_opensim, fill_and_smooth
from tests.synth import body_cam1


class Fuse(unittest.TestCase):
    def S(self, v, n=50):
        return {"t": np.arange(n) / 30.0, "kneeL": np.full(n, v), "hipRotL": np.full(n, v), "_hipHeight": np.zeros(n)}

    def test_inverse_variance(self):
        S, rel = fuse.combine({"A": self.S(100.0), "B": self.S(110.0)},
                              {"A": {"kneeL": 4.0, "hipRotL": 7.0}, "B": {"kneeL": 8.0, "hipRotL": 11.0}})
        self.assertAlmostEqual(S["kneeL"][0], (100 / 16 + 110 / 64) / (1 / 16 + 1 / 64))
        self.assertAlmostEqual(rel["kneeL"]["sd"], round(math.sqrt(1 / (1 / 16 + 1 / 64)), 1))
        self.assertEqual(rel["kneeL"]["sources"], ["A", "B"])
        self.assertIn("_hipHeight", S)

    def test_rotation_from_one_camera_hidden(self):
        S, rel = fuse.combine({"B": self.S(10.0)}, {"B": {"kneeL": 5.0, "hipRotL": 5.0}})
        self.assertFalse(rel["hipRotL"]["shown"])
        self.assertTrue(rel["kneeL"]["shown"])

    def test_disagreement_inflates(self):
        S, rel = fuse.combine({"A": self.S(80.0), "B": self.S(110.0)},
                              {"A": {"kneeL": 4.0, "hipRotL": 7.0}, "B": {"kneeL": 5.0, "hipRotL": 11.0}})
        self.assertGreaterEqual(rel["kneeL"]["sd"], 15.0)
        self.assertEqual(rel["kneeL"]["level"], "low")
        self.assertFalse(rel["kneeL"]["shown"])

    def test_view_matters(self):
        side = fuse.sd_path_b("sagittal", view_deg=90)
        front = fuse.sd_path_b("sagittal", view_deg=0)
        self.assertLess(side, front)
        self.assertLess(fuse.sd_path_b("frontal", view_deg=0), fuse.sd_path_b("frontal", view_deg=90))
        self.assertGreater(fuse.sd_path_a("sagittal", cams_angle_deg=10), fuse.sd_path_a("sagittal", cams_angle_deg=60))
        self.assertGreater(fuse.sd_path_a("sagittal", preset="sprint"), fuse.sd_path_a("sagittal", preset="squat"))


def world(X):
    from deep.pipeline import to_world
    Xo = cam_to_opensim(X)
    return to_world(Xo, 30)[0]


class Events(unittest.TestCase):
    def test_squat_reps(self):
        ts, X = body_cam1(seconds=7.5)
        Xw = world(X)
        r = events.reps(ts, Xw)
        self.assertEqual(len(r), 3)
        for i, rep in enumerate(r):
            self.assertAlmostEqual(rep["bottom"], 1.25 + 2.5 * i, delta=0.1)

    def test_jump(self):
        hz = 120
        ts = np.arange(0, 2, 1 / hz)
        X = np.zeros((len(ts), len(KPI), 3))
        lift = np.where((ts > 0.8) & (ts < 1.25), 0.5 * 9.81 * (0.225 ** 2 - (ts - 1.025) ** 2), 0.0)
        for n in KPI:
            X[:, KPI[n], 1] = 0.05 + lift
        j = events.jump(ts, X, hz)
        self.assertIsNotNone(j)
        self.assertAlmostEqual(j["flightS"], 0.45, delta=0.05)
        self.assertAlmostEqual(j["jumpHeightCm"], 100 * 9.81 * 0.45 ** 2 / 8, delta=4)

    def run_sim(self, hz):
        ts = np.arange(0, 2, 1 / hz)
        X = np.zeros((len(ts), len(KPI), 3))
        speed, step_t, contact = 6.0, 0.25, 0.12
        X[:, :, 0] = (speed * ts)[:, None]
        X[:, KPI["midHip"], 1] = 0.95
        for k, side in enumerate(("L", "R")):
            phase = (ts + k * step_t) % (2 * step_t)
            on = phase < contact
            hgt = np.where(on, 0.0, 0.15)
            for p in ("Heel", "BigToe", "Ankle"):
                X[:, KPI[side + p], 1] = hgt + (0.08 if p == "Ankle" else 0.0)
                X[:, KPI[side + p], 0] = speed * ts + np.where(on, 0.25 - speed * phase, 0.0)
            X[:, KPI[side + "Knee"], 1] = 0.5
            X[:, KPI[side + "Knee"], 0] = X[:, KPI[side + "Ankle"], 0] - 0.05
        return ts, X

    def test_running_needs_slow_motion(self):
        ts, X = self.run_sim(30)
        self.assertFalse(events.running(ts, X, 30)["available"])

    def test_running(self):
        ts, X = self.run_sim(240)
        r = events.running(ts, X, 240)
        self.assertTrue(r["available"], r)
        self.assertAlmostEqual(r["contactMs"], 120, delta=12)
        self.assertAlmostEqual(r["cadence"], 240, delta=15)
        self.assertGreater(r["overstrideCm"], 15)
        self.assertGreater(r["shinDeg"], 0)


class Smooth(unittest.TestCase):
    def test_fill_short_gap_only(self):
        ts = np.arange(0, 4, 1 / 30)
        X = np.tile(np.sin(ts)[:, None, None], (1, 2, 3))
        X[30:33] = np.nan       # 0.1 s gap: filled
        X[60:90] = np.nan       # 1 s gap: left empty
        Y, tracked = fill_and_smooth(ts, X, 30, 6.0)
        self.assertTrue(np.isfinite(Y[30:33]).all())
        self.assertTrue(np.isnan(Y[60:90]).all())
        self.assertLess(tracked, 0.8)


class Uploads(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp()

    def test_resume_and_assemble(self):
        blob = os.urandom(10_000)
        import hashlib
        uid = uploads.create(self.root, size=len(blob), type_="video/mp4", owner="o", max_bytes=1 << 20,
                             sha256=hashlib.sha256(blob).hexdigest())
        uploads.put(self.root, uid, "o", 0, blob[:4000], 4096)
        with self.assertRaises(uploads.UploadError) as e:
            uploads.put(self.root, uid, "o", 3000, blob[3000:6000], 4096)  # overlap after a dropped connection
        self.assertEqual(e.exception.status, 409)
        st = uploads.status(self.root, uid, "o")
        self.assertEqual(st["received"], 4000)  # the phone resumes from here
        uploads.put(self.root, uid, "o", 4000, blob[4000:8000], 4096)
        uploads.put(self.root, uid, "o", 8000, blob[8000:], 4096)
        p = uploads.assemble(self.root, uid, "o")
        self.assertEqual(open(p, "rb").read(), blob)
        uploads.delete(self.root, uid)
        self.assertFalse(os.path.exists(os.path.dirname(p)))

    def test_owner_and_limits(self):
        uid = uploads.create(self.root, size=10, type_="video/mp4", owner="o", max_bytes=100)
        with self.assertRaises(uploads.UploadError):
            uploads.status(self.root, uid, "someone-else")
        for kw in ({"size": 1000}, {"type_": "image/png"}):
            with self.assertRaises(uploads.UploadError):
                uploads.create(self.root, **{"size": 10, "type_": "video/mp4", "owner": "o", "max_bytes": 100, **kw})
        with self.assertRaises(uploads.UploadError):
            uploads.status(self.root, "../../etc", "o")

    def test_damaged(self):
        uid = uploads.create(self.root, size=4, type_="video/mp4", owner="o", max_bytes=100, sha256="0" * 64)
        uploads.put(self.root, uid, "o", 0, b"abcd", 10)
        with self.assertRaises(uploads.UploadError) as e:
            uploads.assemble(self.root, uid, "o")
        self.assertEqual(e.exception.status, 422)

    def test_sweep(self):
        old = uploads.create(self.root, size=4, type_="video/mp4", owner="o", max_bytes=100, now=1000)
        kept = uploads.create(self.root, size=4, type_="video/mp4", owner="o", max_bytes=100, now=1000)
        uploads.mark_keep(self.root, kept, 30)
        gone = uploads.sweep(self.root, now=1000 + 2 * 86400)
        self.assertIn(old, gone)
        self.assertNotIn(kept, gone)


class Security(unittest.TestCase):
    def test_key(self):
        self.assertIsNone(security.key_owner("", "abc"))
        self.assertIsNone(security.key_owner("abd", "abc"))
        self.assertIsNone(security.key_owner("abc", ""))
        o = security.key_owner("abc", "xyz, abc")
        self.assertTrue(o.startswith("k-"))
        self.assertNotIn("abc", o)

    def test_consent(self):
        base = {"consent": True, "consentVersion": 1, "ageYears": 30}
        self.assertTrue(security.check_consent(base)[0])
        self.assertFalse(security.check_consent({**base, "consent": False})[0])
        self.assertFalse(security.check_consent({**base, "consentVersion": 0})[0])
        self.assertFalse(security.check_consent({**base, "ageYears": None})[0])
        self.assertFalse(security.check_consent({**base, "ageYears": 15})[0])
        self.assertTrue(security.check_consent({**base, "ageYears": 15, "parentConsent": True})[0])
        self.assertFalse(security.check_consent({**base, "ageYears": 6, "parentConsent": True})[0])
        self.assertFalse(security.check_consent({**base, "keepVideo": True})[0])
        self.assertTrue(security.check_consent({**base, "keepVideo": True, "keepDays": 30})[0])

    def test_limits(self):
        c = {}
        for _ in range(3):
            self.assertIsNone(security.over_limit(c, "o", per_hour=3, per_day=10, global_per_day=100, now=7200))
        self.assertIsNotNone(security.over_limit(c, "o", per_hour=3, per_day=10, global_per_day=100, now=7200))
        self.assertIsNone(security.over_limit(c, "o", per_hour=3, per_day=10, global_per_day=100, now=7200 + 3600))
        self.assertIsNotNone(security.over_limit(c, "p", per_hour=3, per_day=10, global_per_day=4, now=7200 + 3600))


if __name__ == "__main__":
    unittest.main()
