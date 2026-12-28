"""Paired two-phone contract for the live Deep server (deep/pairing.py). Standard library only: runs without numpy."""
import unittest

from deep import pairing as P

S = "test-secret-not-real-0123456789"   # fixture only; the real one is the Modal secret shred-pairing
GOOD = {"fpsA": 30.0, "fpsB": 30.0, "offsetKnown": True, "syncFrames": 0.5, "droppedA": 0.0, "droppedB": 0.01}


def body(code, **over):
    p = {"assessmentId": "asm_001", "athleteId": "ath_007", "code": code, "views": ["side", "front"], "timing": dict(GOOD)}
    p.update(over)
    return {"uploads": [{"id": "u1"}, {"id": "u2"}], "pairing": p}


class Code(unittest.TestCase):
    def test_round_trip(self):
        c = P.issue_code("asm_001", "ath_007", 1000, S)
        self.assertEqual(P.check_code(c, "asm_001", "ath_007", 1000 + 60, S), (True, None))

    def test_fails_closed_without_secret(self):
        with self.assertRaises(ValueError):
            P.issue_code("asm_001", "ath_007", 1000, None)
        c = P.issue_code("asm_001", "ath_007", 1000, S)
        self.assertEqual(P.check_code(c, "asm_001", "ath_007", 1001, ""), (False, "no-secret"))
        self.assertEqual(P.check_code(c, "asm_001", "ath_007", 1001, "short"), (False, "no-secret"))

    def test_expiry_other_assessment_other_athlete_forgery(self):
        c = P.issue_code("asm_001", "ath_007", 1000, S)
        self.assertEqual(P.check_code(c, "asm_001", "ath_007", 1000 + P.CODE_TTL_S, S), (False, "expired"))
        self.assertEqual(P.check_code(c, "asm_002", "ath_007", 1001, S), (False, "other-assessment"))
        self.assertEqual(P.check_code(c, "asm_001", "ath_999", 1001, S), (False, "tampered"))
        self.assertEqual(P.check_code(c, "asm_001", "ath_007", 1001, S + "x"), (False, "tampered"))
        forged = c.rsplit(".", 1)[0] + "." + "0" * 32
        self.assertEqual(P.check_code(forged, "asm_001", "ath_007", 1001, S), (False, "tampered"))
        self.assertEqual(P.check_code("nonsense", "asm_001", "ath_007", 1001, S), (False, "malformed"))

    def test_bad_ids(self):
        for a, b in [("", "ath_007"), ("asm_001", ""), ("a b", "ath_007"), ("x" * 65, "ath_007")]:
            with self.assertRaises(ValueError):
                P.issue_code(a, b, 0, S)


class Gates(unittest.TestCase):
    def test_all_good(self):
        g = P.timing_gates(GOOD)
        self.assertTrue(g["sideBySide"]["allowed"] and g["timing3d"]["allowed"] and g["jointAngles3d"]["allowed"])

    def test_each_failure_withholds_3d_but_keeps_side_by_side(self):
        cases = {"timing": {"fpsA": None}, "fps-mismatch": {"fpsB": 25.0}, "offset-unknown": {"offsetKnown": False},
                 "sync-loose": {"syncFrames": 1.5}, "missing-frames": {"droppedB": 0.06}}
        for reason, over in cases.items():
            g = P.timing_gates({**GOOD, **over})
            self.assertTrue(g["sideBySide"]["allowed"], reason)
            self.assertFalse(g["jointAngles3d"]["allowed"], reason)
            self.assertEqual(g["jointAngles3d"]["reason"], reason)
        self.assertTrue(P.timing_gates({**GOOD, "droppedB": 0.06})["timing3d"]["allowed"], "dropped frames keep timing")

    def test_boundaries_follow_js(self):
        self.assertTrue(P.timing_gates({**GOOD, "syncFrames": 1})["jointAngles3d"]["allowed"])
        self.assertTrue(P.timing_gates({**GOOD, "droppedA": 0.05})["jointAngles3d"]["allowed"])
        self.assertFalse(P.timing_gates({**GOOD, "fpsB": 28.4})["timing3d"]["allowed"])  # 5.3 % apart


class Job(unittest.TestCase):
    def setUp(self):
        self.code = P.issue_code("asm_001", "ath_007", 1000, S)

    def test_good_job_labels_3d_as_estimate(self):
        ok, why, rec = P.check_paired_job(body(self.code), 1001, S)
        self.assertTrue(ok, why)
        self.assertEqual(rec["evidence3d"], P.EVIDENCE_3D)
        self.assertNotIn("validated", rec["evidence3d"].replace("not externally validated", ""))

    def test_refusals(self):
        self.assertEqual(P.check_paired_job(body(self.code), 1001, None)[:2], (False, "no-secret"))
        b = body(self.code); b["uploads"] = b["uploads"][:1]
        self.assertEqual(P.check_paired_job(b, 1001, S)[:2], (False, "two-videos"))
        self.assertEqual(P.check_paired_job(body(self.code, views=["side", "side"]), 1001, S)[:2], (False, "views-same"))
        self.assertEqual(P.check_paired_job(body(self.code, athleteId="ath_999"), 1001, S)[:2], (False, "tampered"))
        self.assertEqual(P.check_paired_job({"uploads": []}, 1001, S)[:2], (False, "bad-ids"))

    def test_withhold_drops_3d_rows_when_gates_fail(self):
        ok, _, rec = P.check_paired_job(body(self.code, timing={**GOOD, "syncFrames": 3}), 1001, S)
        self.assertTrue(ok)
        self.assertIsNone(rec["evidence3d"])
        out = P.withhold({"summary": {"rows": [{"k": "kneeL", "at": 92}]}, "deep": {}}, rec)
        self.assertEqual(out["summary"]["rows"], [])
        self.assertEqual(out["deep"]["withheld3d"], P.REASONS["sync-loose"])
        self.assertEqual(out["pairing"]["athleteId"], "ath_007")

    def test_withhold_keeps_rows_and_labels_when_allowed(self):
        _, _, rec = P.check_paired_job(body(self.code), 1001, S)
        out = P.withhold({"summary": {"rows": [{"k": "kneeL"}]}}, rec)
        self.assertEqual(len(out["summary"]["rows"]), 1)
        self.assertEqual(out["pairing"]["evidence3d"], P.EVIDENCE_3D)
        self.assertEqual(P.withhold({"x": 1}, None), {"x": 1}, "unpaired jobs untouched")

    def test_reasons_cover_every_code(self):
        for r in ["no-secret", "malformed", "tampered", "other-assessment", "expired", "bad-ids", "two-videos",
                  "views-same", "timing", "fps-mismatch", "offset-unknown", "sync-loose", "missing-frames"]:
            self.assertIn(r, P.REASONS)


if __name__ == "__main__":
    unittest.main()
