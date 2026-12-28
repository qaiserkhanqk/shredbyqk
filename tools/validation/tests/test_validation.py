"""Appendix A tooling against synthetic fixtures with known errors. Standard library only.
    python3 -m unittest tools.validation.tests.test_validation      (from the repo root)
"""
import json
import math
import os
import subprocess
import sys
import tempfile
import unittest

from tools.validation import analyze, comparator, common as C, export_anon, make_fixtures, manifest, timestamps

FX = os.path.join(os.path.dirname(__file__), "..", "fixtures")
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))


def groups(path):
    res = analyze.analyse(C.read_csv_commented(path), "synthetic")
    return res, {(g["task"], g["system"]): g for g in res["groups"]}


class Stats(unittest.TestCase):
    def test_tiny_exact(self):
        res, g = groups(os.path.join(FX, "tiny_exact.csv"))
        x = g[("T1", "qk-local")]
        self.assertAlmostEqual(x["mae"], 1.0)
        self.assertAlmostEqual(x["rmse"], round(math.sqrt(1.5), 3))
        self.assertAlmostEqual(x["bias"], 0.5)
        self.assertAlmostEqual(x["sd"], round(math.sqrt(5 / 3), 3))
        self.assertAlmostEqual(x["loa_low"], round(0.5 - C.Z * math.sqrt(5 / 3), 3))
        self.assertTrue(x["gate_outcome"].startswith("exploratory"))
        self.assertIn("SYNTHETIC", res["label"])

    def test_icc_known(self):
        # perfect agreement across sessions -> ICC 1, SEM 0
        r = C.icc_a1([[1, 1], [2, 2], [3, 3]])
        self.assertAlmostEqual(r["icc"], 1.0)
        self.assertAlmostEqual(r["sem"], 0.0)
        # McGraw & Wong worked shape: a constant session shift lowers absolute agreement below 1
        r2 = C.icc_a1([[1, 3], [2, 4], [3, 5], [4, 6]])
        self.assertLess(r2["icc"], 1.0)

    def test_repeated_loa_wider_with_person_effects(self):
        g = {"A": [1.0, 1.2, 0.8], "B": [-1.0, -0.8, -1.2], "C": [0.1, 0.0, -0.1]}
        rm = C.repeated_loa(g)
        self.assertGreater(rm["sdBetween"], rm["sdWithin"])

    def test_wilson(self):
        lo, hi = C.wilson(9, 10)
        self.assertTrue(0.5 < lo < 0.9 < hi <= 1.0)


class KnownErrors(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.res, cls.g = groups(os.path.join(FX, "synthetic_paired_long.csv"))
        with open(os.path.join(FX, "expected.json"), encoding="utf-8") as f:
            cls.exp = json.load(f)

    def test_fixture_matches_generator(self):
        rows, _ = make_fixtures.build()
        self.assertEqual(len(rows), len(C.read_csv_commented(os.path.join(FX, "synthetic_paired_long.csv"))))

    def test_bias_recovered_within_ci(self):
        for (task, sysname, metric) in (("T3", "qk-deep-A", "knee"), ("T3", "comparator-B", "knee"), ("T5", "qk-deep-A", "contact")):
            x = self.g[(task, sysname)]
            true = self.exp["metrics"][metric][sysname]["bias"]
            self.assertLessEqual(x["bias_ci"][0] - 0.5, true, (task, sysname))
            self.assertGreaterEqual(x["bias_ci"][1] + 0.5, true, (task, sysname))

    def test_coverage_counts_every_attempt(self):
        c = self.g[("T5", "qk-deep-A")]
        self.assertEqual((c["n_usable"], c["n_attempted"]), (60, 72))
        self.assertEqual(c["coverage_pct"], 83.3)
        k = self.g[("T3", "qk-deep-A")]
        self.assertEqual((k["n_usable"], k["n_attempted"]), (71, 72))
        j = self.g[("T4", "qk-deep-A")]
        self.assertEqual(j["n_attempted"], 69)  # not_run rows are not attempts
        self.assertEqual(j["status_counts"]["not_run"], 3)

    def test_proportional_bias_flagged(self):
        self.assertTrue(self.g[("T4", "qk-deep-A")]["prop_bias_flag"])

    def test_jump_gate_fails_on_bias(self):
        j = self.g[("T4", "qk-deep-A")]
        self.assertEqual(j["gate_checks"]["absBias"]["verdict"], "fail")
        self.assertIn("does not meet", j["gate_outcome"])
        self.assertTrue(j["action"])

    def test_reliability_reported(self):
        k = self.g[("T3", "qk-deep-A")]
        self.assertGreater(k["icc"], 0.8)
        self.assertAlmostEqual(k["mdc95"], round(C.Z * math.sqrt(2) * k["sem"], 3), places=2)

    def test_engine_delta_on_same_inputs(self):
        d = self.g[("T3", "qk-deep-A")]["delta_abs_error_vs"][0]
        self.assertEqual(d["vs"], "comparator-B")
        self.assertEqual(d["people"], 12)
        self.assertIsNotNone(d["ci"])

    def test_bad_status_is_an_error(self):
        rows = C.read_csv_commented(os.path.join(FX, "tiny_exact.csv"))
        rows[0]["status"] = "ok"
        self.assertTrue(analyze.analyse(rows)["errors"])

    def test_missing_never_zero(self):
        rows = C.read_csv_commented(os.path.join(FX, "tiny_exact.csv"))
        rows[0].update(status="withheld", output="", reason="timing")
        x = analyze.analyse(rows, "synthetic")["groups"][0]
        self.assertEqual(x["n_usable"], 3)
        self.assertEqual(x["coverage_pct"], 75.0)

    def test_cli_writes_labelled_outputs(self):
        with tempfile.TemporaryDirectory() as d:
            rc = analyze.main([os.path.join(FX, "synthetic_paired_long.csv"), "--label", "synthetic", "--out", d])
            self.assertEqual(rc, 0)
            with open(os.path.join(d, "register.csv"), encoding="utf-8") as f:
                self.assertTrue(f.readline().startswith("# SYNTHETIC FIXTURE"))
            self.assertTrue(os.path.exists(os.path.join(d, "summary.md")))

    def test_physical_output_refused_inside_git(self):
        out = os.path.join(ROOT, "tools", "validation", "data", "x")
        self.assertEqual(analyze.main([os.path.join(FX, "tiny_exact.csv"), "--label", "physical", "--out", out]), 2)
        self.assertFalse(os.path.exists(out))


class Manifest(unittest.TestCase):
    def setUp(self):
        with open(os.path.join(FX, "synthetic_manifest.json"), encoding="utf-8") as f:
            self.m = json.load(f)

    def test_synthetic_manifest_valid(self):
        errors, _ = manifest.validate(self.m)
        self.assertEqual(errors, [])

    def test_names_and_medical_fields_refused(self):
        self.m["sessions"][0]["fullName"] = "x"
        self.m["sessions"][0]["medical_notes"] = "x"
        errors, _ = manifest.validate(self.m)
        self.assertGreaterEqual(len([e for e in errors if "identity" in e]), 2)

    def test_mispaired_views_refused(self):
        self.m["recordings"][1]["trial"] = "T4-2"
        errors, _ = manifest.validate(self.m)
        self.assertTrue(any("mispaired" in e for e in errors))

    def test_gates(self):
        s = self.m["setups"][0]
        s["fps"] = {"A": 240, "B": 120}
        s["reprojectionPx"] = 4.0
        s["driftMs"] = 9.0
        errors, _ = manifest.validate(self.m)
        self.assertTrue(any("5 %" in e for e in errors))
        self.assertTrue(any("reprojection" in e for e in errors))
        self.assertTrue(any("driftMs" in e for e in errors))

    def test_consent_and_hash_required(self):
        del self.m["sessions"][0]["consentScope"]
        self.m["recordings"][0]["sha256"] = "abc"
        errors, _ = manifest.validate(self.m)
        self.assertTrue(any("consent" in e for e in errors))
        self.assertTrue(any("sha256" in e for e in errors))


class Timestamps(unittest.TestCase):
    def test_fixture_pair(self):
        rows = C.read_csv_commented(os.path.join(FX, "synthetic_timestamps.csv"))
        by = {}
        for r in rows:
            by.setdefault(r["file_id"], ([], []))
            by[r["file_id"]][0].append(float(r["pts_ms"]))
            by[r["file_id"]][1].append(int(r["dup"]))
        a = timestamps.diagnose(*by["C9-A"])
        b = timestamps.diagnose(*by["C9-B"])
        self.assertAlmostEqual(a["effectiveHz"], 240, delta=0.5)
        self.assertEqual(a["gaps"], 1)
        self.assertEqual(a["missingFramesEstimate"], 6)
        self.assertAlmostEqual(b["nominalHz"], 240, delta=0.5)
        self.assertAlmostEqual(b["effectiveHz"], 30, delta=0.5)  # repeats never count as real pictures
        p = timestamps.pair(a, b, {"clap1": 100.0, "clap2": 1900.0}, {"clap1": 112.0, "clap2": 1915.0})
        self.assertEqual(p["offsetsMs"]["clap1"], 12.0)
        self.assertEqual(p["driftMs"], 3.0)
        self.assertFalse(p["gates"]["rateMismatch≤5%"])
        self.assertFalse(p["pass"])

    def test_out_of_order(self):
        d = timestamps.diagnose([0, 16.7, 50.0, 33.3, 66.7])
        self.assertEqual(d["outOfOrder"], 1)


class Export(unittest.TestCase):
    def test_anonymise(self):
        rows = [{"participant": "P001", "name": "A Person", "email": "a@b", "age": "31", "notes": "knee pain",
                 "export_link": "/Users/x/data/P001_S1.mov", "output": "92"}]
        out, dropped = export_anon.anonymise(rows, b"k" * 16)
        o = out[0]
        self.assertNotIn("name", o)
        self.assertNotIn("email", o)
        self.assertNotIn("notes", o)
        self.assertEqual(o["age_band"], "25-34")
        self.assertEqual(o["export_link"], "P001_S1.mov")
        self.assertTrue(o["participant"].startswith("X") and "P001" not in o["participant"])
        self.assertEqual(out[0]["participant"], export_anon.anonymise(rows, b"k" * 16)[0][0]["participant"])
        self.assertNotEqual(out[0]["participant"], export_anon.anonymise(rows, b"z" * 16)[0][0]["participant"])
        self.assertIn("name", dropped)

    def test_refuses_inside_git_and_without_key(self):
        env = {**os.environ, "VALIDATION_SALT": "0123456789abcdef"}
        src = os.path.join(FX, "tiny_exact.csv")
        r = subprocess.run([sys.executable, "-m", "tools.validation.export_anon", src, os.path.join(ROOT, "x.csv")],
                           cwd=ROOT, env=env, capture_output=True, text=True)
        self.assertEqual(r.returncode, 2)
        env.pop("VALIDATION_SALT")
        with tempfile.TemporaryDirectory() as d:
            r = subprocess.run([sys.executable, "-m", "tools.validation.export_anon", src, os.path.join(d, "x.csv")],
                               cwd=ROOT, env=env, capture_output=True, text=True)
            self.assertEqual(r.returncode, 2)


class Comparator(unittest.TestCase):
    def test_disabled_no_calls(self):
        c = comparator.ModelHealthComparator()
        self.assertFalse(c.available()["enabled"])
        with self.assertRaises(comparator.ComparatorDisabled):
            c.analyse("anything")

    def test_import_format(self):
        cw = {"knee_angle_r": {"joint": "knee flexion peak", "side": "R", "plane": "sagittal", "definition": "flexion, straight = 0",
                               "unit": "deg", "sign": 1, "source": "vendor docs section (cite)"}}
        rows = [{"paired_input_id": "V1", "participant": "P001", "session": "S1", "trial": "T3-1", "task": "T3",
                 "vendor_metric": "knee_angle_r", "value": str(math.pi / 2), "unit": "rad", "status": "measured", "vendor_version": "x"},
                {"paired_input_id": "V1", "participant": "P001", "session": "S1", "trial": "T3-1", "task": "T3",
                 "vendor_metric": "mystery", "value": "3", "unit": "deg"}]
        out, problems = comparator.import_rows(rows, cw)
        self.assertAlmostEqual(out[0]["output"], 90.0)
        self.assertEqual(out[1]["status"], "unsupported")
        self.assertEqual(problems, [])

    def test_crosswalk_refuses_fitting(self):
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump({"k": {"joint": "knee", "unit": "deg", "offset": 4.2, "source": "x"}}, f)
        try:
            with self.assertRaises(ValueError):
                comparator.load_crosswalk(f.name)
        finally:
            os.unlink(f.name)


class Templates(unittest.TestCase):
    def test_templates_blank_and_labelled(self):
        d = os.path.join(os.path.dirname(__file__), "..", "templates")
        for name in os.listdir(d):
            with open(os.path.join(d, name), encoding="utf-8") as f:
                lines = [ln for ln in f.read().splitlines() if ln.strip()]
            self.assertIn("NOT RUN", lines[0], name)
            self.assertEqual(len(lines), 2, f"{name} must hold a header only")
        with open(os.path.join(d, "C_paired_results_long.csv"), encoding="utf-8") as f:
            self.assertEqual(f.read().splitlines()[1].split(","), C.LONG_COLUMNS)

    def test_register_all_not_run(self):
        rows = C.read_csv_commented(os.path.join(os.path.dirname(__file__), "..", "decision-register.csv"))
        self.assertTrue(rows)
        self.assertTrue(all(r["gate_outcome"] == "NOT RUN" for r in rows))
        self.assertTrue(all(not r["n_people"] for r in rows))


if __name__ == "__main__":
    unittest.main()
