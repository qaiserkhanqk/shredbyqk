"""Performance Lab server writes (body3d/perflab.py): off by default, the service key goes only to the database, the
result never goes back to the phone, and a failed save tells the athlete nothing about the database. Standard library
only (runs without numpy or the GPU model)."""
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

from body3d import perflab  # noqa: E402
from body3d.config import Config  # noqa: E402
from body3d.jobs import JobStore  # noqa: E402

USER = "11111111-1111-1111-1111-111111111111"
ATHLETE = "22222222-2222-2222-2222-222222222222"
TEST = "33333333-3333-3333-3333-333333333333"
KEY = "service-key-for-tests-only"
RESULT = {"engine": {"name": "SAM 3D Body + OpenSim (server)"},
          "summary": {"key": {"label": "Deepest point", "t": 1.5},
                      "rows": [{"k": "kneeL", "name": "Knee bend, left", "min": 9, "max": 88, "range": 79, "at": 88},
                               {"k": "kneeR", "name": "Knee bend, right", "min": 10, "max": 102, "range": 92, "at": 102},
                               {"k": "trunkLean", "name": "Trunk lean (forward +)", "min": 4, "max": 48, "range": 44, "at": 48}],
                      "asym": [{"name": "Knee bend", "left": 88, "right": 102, "diff": 14, "pct": 14}],
                      "flags": ["Knee bend: about 14° difference"], "notes": []},
          "series": {"t": [i / 30 for i in range(300)], "kneeL": [float(i % 90) for i in range(300)]},
          "info": {"frames": 300, "duration": 10, "trackedFraction": 1}}


def cfg(on=True):
    c = Config()
    c.supabase_url, c.supabase_service_key, c.perflab_write = "https://x.supabase.co", KEY if on else "", on
    return c


class Write(unittest.TestCase):
    def test_off_by_default(self):
        self.assertFalse(perflab.enabled(Config()))
        self.assertFalse(perflab.enabled(cfg(on=False)))
        self.assertTrue(perflab.enabled(cfg()))

    def test_key_not_in_repr(self):
        self.assertNotIn(KEY, repr(cfg()))

    def test_athlete_id_must_be_a_uuid(self):
        self.assertEqual(perflab.athlete_id(ATHLETE.upper()), ATHLETE)
        self.assertIsNone(perflab.athlete_id("1; drop table perf_tests"))
        self.assertIsNone(perflab.athlete_id(""))

    def test_report_matches_the_app(self):
        r = perflab.build_report(RESULT, "squat", "R")
        self.assertEqual(r["presetName"], "Squat")
        self.assertEqual(len(r["curves"]["t"]), 100)  # 300 points thinned to at most 120
        self.assertEqual(r["sides"][0]["diff"], 14)
        self.assertEqual([k["k"] for k in perflab.key_numbers(r)], ["kneeL", "kneeR", "trunkLean"])

    def test_save_calls_the_function_with_the_service_key(self):
        calls = []

        def post(url, headers, body):
            calls.append((url, headers, body))
            return TEST

        tid = perflab.save(cfg(), USER, {"perf_athlete": ATHLETE, "preset": "squat", "bowl_arm": "R"}, RESULT, post=post)
        self.assertEqual(tid, TEST)
        url, headers, body = calls[0]
        self.assertTrue(url.endswith("/rest/v1/rpc/perf_server_add_test"))
        self.assertEqual(headers["apikey"], KEY)
        self.assertEqual(body["uid"], USER)
        self.assertEqual(body["aid"], ATHLETE)
        self.assertNotIn("draft", body)

    def test_failed_save_says_nothing_about_the_database(self):
        def post(url, headers, body):
            raise RuntimeError("perf_athletes row for Jane Doe at Club X: No upload consent")

        with self.assertRaises(perflab.SaveError) as e:
            perflab.save(cfg(), USER, {"perf_athlete": ATHLETE}, RESULT, post=post)
        self.assertNotIn("Jane", str(e.exception))

    def test_refuses_when_off_or_not_signed_in(self):
        with self.assertRaises(perflab.SaveError):
            perflab.save(cfg(on=False), USER, {"perf_athlete": ATHLETE}, RESULT, post=lambda *a: TEST)
        with self.assertRaises(perflab.SaveError):
            perflab.save(cfg(), "dev", {"perf_athlete": ATHLETE}, RESULT, post=lambda *a: TEST)


class Jobs(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.c = cfg()
        self.c.work_dir = self.tmp.name

    def tearDown(self):
        self.tmp.cleanup()

    def run_job(self, opts, saver):
        store = JobStore(self.c, lambda job, progress, deadline, read: (read(), RESULT)[1], saver)
        path = store.new_upload_path()
        with open(path, "wb") as fh:
            fh.write(b"video")
        jid = store.submit(USER, path, opts)
        store.run_one(jid)
        return store.get(jid, USER)

    def test_club_test_result_is_not_sent_back(self):
        saved = []
        j = self.run_job({"perf_athlete": ATHLETE, "preset": "squat"}, lambda u, o, r: saved.append(r) or TEST)
        self.assertEqual(j["status"], "done")
        self.assertIsNone(j["result"])
        self.assertEqual(j["testId"], TEST)
        self.assertEqual(len(saved), 1)

    def test_save_failure_fails_the_job_without_the_result(self):
        def saver(u, o, r):
            raise perflab.SaveError("This test couldn't be saved for your coach. Try again.")
        j = self.run_job({"perf_athlete": ATHLETE, "preset": "squat"}, saver)
        self.assertEqual(j["status"], "failed")
        self.assertIsNone(j["result"])
        self.assertIn("coach", j["error"])

    def test_ordinary_job_still_returns_its_result(self):
        j = self.run_job({"perf_athlete": None, "preset": "squat"}, None)
        self.assertEqual(j["status"], "done")
        self.assertEqual(j["result"], RESULT)
        self.assertIsNone(j["testId"])


if __name__ == "__main__":
    unittest.main()
