"""HTTP API: sign-in, limits, ownership, video deletion and no video in the logs. The GPU model is mocked."""
import http.client
import json
import logging
import os
import sys
import tempfile
import threading
import time
import unittest
from http.server import ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "fake_opensim"))
sys.path.insert(0, os.path.dirname(HERE))

from body3d import pipeline  # noqa: E402
from body3d.config import Config  # noqa: E402
from body3d.fixtures import squat_keypoints  # noqa: E402
from body3d.jobs import JobStore  # noqa: E402
from body3d.server import make_handler, parse_opts  # noqa: E402

TOKENS = {"tok-a": "11111111-1111-1111-1111-111111111111", "tok-b": "22222222-2222-2222-2222-222222222222"}
SECRET = b"VIDEO-BYTES-MUST-NOT-BE-LOGGED"


class Logs(logging.Handler):
    def __init__(self):
        super().__init__()
        self.lines = []

    def emit(self, r):
        self.lines.append(self.format(r))


class Api(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.cfg = Config()
        self.cfg.work_dir, self.cfg.supabase_url, self.cfg.supabase_anon_key = self.tmp.name, "https://x.supabase.co", "anon"
        self.cfg.dev_no_auth, self.cfg.max_upload_bytes, self.cfg.jobs_per_hour = False, 1000, 3
        self.cfg.retention_seconds = 0
        self.seen_video = []

        def runner(job, progress, deadline, on_frames_read):
            with open(job["video"], "rb") as fh:
                self.seen_video.append(fh.read())
            on_frames_read()
            self.assertFalse(os.path.exists(job["video"]) and self.cfg.retention_seconds == 0)
            if job["opts"]["preset"] == "other":
                raise ValueError("No athlete found. The whole body should be in view the whole time.")
            ts, kps = squat_keypoints(seconds=5, hz=30)
            return pipeline.analyse_keypoints(ts, kps, setup_dir=os.path.join(HERE, "..", "opensim_setup"), hz=30,
                                              preset=job["opts"]["preset"], height_m=job["opts"]["height_m"])

        self.store = JobStore(self.cfg, runner)
        self.store.start()
        H = make_handler(self.cfg, self.store, "mock", fetch_user=lambda t: TOKENS.get(t))
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.logs = Logs()
        logging.getLogger("body3d").addHandler(self.logs)
        logging.getLogger("body3d").setLevel(logging.INFO)

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        logging.getLogger("body3d").removeHandler(self.logs)
        self.tmp.cleanup()

    def req(self, method, path, body=None, token="tok-a", ctype="video/mp4"):
        c = http.client.HTTPConnection("127.0.0.1", self.httpd.server_address[1], timeout=20)
        h = {"content-type": ctype}
        if token:
            h["authorization"] = f"Bearer {token}"
        c.request(method, path, body=body, headers=h)
        r = c.getresponse()
        data = r.read()
        c.close()
        return r.status, (json.loads(data) if data else {}), r

    def wait(self, jid, token="tok-a"):
        for _ in range(200):
            s, j, _ = self.req("GET", f"/body3d/jobs/{jid}", token=token)
            if j.get("status") in ("done", "failed"):
                return j
            time.sleep(0.05)
        self.fail("job never finished")

    def test_full_job(self):
        s, j, _ = self.req("POST", "/body3d/jobs?preset=squat&heightCm=181", body=SECRET)
        self.assertEqual(s, 202)
        res = self.wait(j["id"])
        self.assertEqual(res["status"], "done")
        self.assertEqual(res["result"]["engine"]["name"], "SAM 3D Body + OpenSim (server)")
        self.assertEqual(res["result"]["summary"]["key"]["label"], "Deepest point")
        self.assertEqual(self.seen_video, [SECRET])
        self.assertEqual([f for f in os.listdir(self.tmp.name) if f.startswith("up-")], [], "video deleted")
        text = "\n".join(self.logs.lines)
        self.assertNotIn(SECRET.decode(), text)
        self.assertNotIn("heightCm", text)
        self.assertNotIn("181", text)

    def test_sign_in_and_ownership(self):
        self.assertEqual(self.req("POST", "/body3d/jobs", body=SECRET, token=None)[0], 401)
        self.assertEqual(self.req("POST", "/body3d/jobs", body=SECRET, token="forged")[0], 401)
        s, j, _ = self.req("POST", "/body3d/jobs", body=SECRET)
        self.wait(j["id"])
        self.assertEqual(self.req("GET", f"/body3d/jobs/{j['id']}", token="tok-b")[0], 404, "someone else's job")
        self.assertEqual(self.req("DELETE", f"/body3d/jobs/{j['id']}")[0], 200)
        self.assertEqual(self.req("GET", f"/body3d/jobs/{j['id']}")[0], 404, "forgotten after delete")

    def test_no_auth_configured_refuses(self):
        self.cfg.supabase_url = ""
        self.assertEqual(self.req("POST", "/body3d/jobs", body=SECRET)[0], 401)

    def test_limits(self):
        self.assertEqual(self.req("POST", "/body3d/jobs", body=b"x" * 1001)[0], 413)
        self.assertEqual(self.req("POST", "/body3d/jobs", body=SECRET, ctype="image/png")[0], 415)
        for _ in range(3):
            self.assertEqual(self.req("POST", "/body3d/jobs", body=SECRET)[0], 202)
        s, _, r = self.req("POST", "/body3d/jobs", body=SECRET)
        self.assertEqual(s, 429)
        self.assertTrue(r.getheader("retry-after"))
        self.assertEqual(self.req("POST", "/body3d/jobs", body=SECRET, token="tok-b")[0], 202, "per user")

    def test_failure_message_and_video_deleted(self):
        s, j, _ = self.req("POST", "/body3d/jobs?preset=other", body=SECRET)
        res = self.wait(j["id"])
        self.assertEqual(res["status"], "failed")
        self.assertIn("whole body", res["error"])
        self.assertEqual([f for f in os.listdir(self.tmp.name) if f.startswith("up-")], [])

    def test_retention_window(self):
        self.cfg.retention_seconds = 60
        s, j, _ = self.req("POST", "/body3d/jobs", body=SECRET)
        self.wait(j["id"])
        self.assertEqual(len([f for f in os.listdir(self.tmp.name) if f.startswith("up-")]), 1, "kept while retained")
        self.store.sweep(now=time.time() + 61)
        self.assertEqual([f for f in os.listdir(self.tmp.name) if f.startswith("up-")], [])

    def test_health_and_cors(self):
        s, j, _ = self.req("GET", "/body3d/health", token=None)
        self.assertEqual((s, j["ok"]), (200, True))
        s, _, r = self.req("OPTIONS", "/body3d/jobs", token=None)
        self.assertEqual(s, 204)
        self.assertIn("authorization", r.getheader("access-control-allow-headers"))


class Options(unittest.TestCase):
    def test_lidar_segments_parsed_and_checked(self):
        o = parse_opts("preset=squat&heightCm=181&thighM=0.45&shankM=0.43&upperArmM=0.31&forearmM=0.9")
        self.assertEqual(o["height_m"], 1.81)
        self.assertEqual(o["segments"], {"thighM": 0.45, "shankM": 0.43, "upperArmM": 0.31})  # forearm 0.9 m dropped
        self.assertIsNone(parse_opts("preset=squat")["segments"])
        self.assertIsNone(parse_opts("thighM=abc")["segments"])


if __name__ == "__main__":
    unittest.main()
