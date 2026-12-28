"""HTTP API (standard library only).

  POST   /body3d/jobs?preset=squat&heightCm=178&massKg=75&pitchDeg=0&arm=R   body: the video (Content-Type video/*)
         -> 202 {"id", "status": "queued"}
  GET    /body3d/jobs/<id>  -> {"id", "status": queued|running|done|failed, "progress", "result"?, "testId"?, "error"?}
         With perfAthlete=<athlete id> and BODY3D_PERFLAB_WRITE=1 the result is saved for the club coach
         (body3d/perflab.py) and only "testId" comes back: the athlete's phone never receives the full result.
  DELETE /body3d/jobs/<id>  -> forget the result now
  GET    /body3d/health     -> {"ok", "model", "queue"}

Every job request needs "Authorization: Bearer <Supabase access token>" (the app's sign-in). No request body,
file name or result is ever written to the log.
"""
import json
import logging
import os
import re
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from . import auth, perflab
from .jobs import Busy, RateLimited

log = logging.getLogger("body3d")
JOB = re.compile(r"^/body3d/jobs/([0-9a-f]{32})$")
PRESETS = {"squat", "bowling", "sprint", "kick", "other"}


def _num(q, k, lo, hi, default):
    try:
        v = float(q.get(k, [default])[0])
    except (TypeError, ValueError):
        return default
    return v if lo <= v <= hi else default


def parse_opts(query):
    q = parse_qs(query)
    preset = q.get("preset", ["squat"])[0]
    return {
        "preset": preset if preset in PRESETS else "other",
        "height_m": _num(q, "heightCm", 100, 230, 175) / 100,
        "mass_kg": _num(q, "massKg", 25, 250, 70),
        "pitch_deg": _num(q, "pitchDeg", -45, 45, 0),
        "bowl_arm": "L" if q.get("arm", ["R"])[0] == "L" else "R",
        "segments": _segments(q),
        "perf_athlete": perflab.athlete_id(q.get("perfAthlete", [""])[0]),
    }


def _segments(q):
    """LiDAR segment lengths sent by the phone (all optional). Out-of-range values are dropped."""
    from .markers import SEGMENTS
    out = {}
    for k, (lo, hi) in SEGMENTS.items():
        v = _num(q, k, lo, hi, None)
        if v is not None:
            out[k] = v
    return out or None


def make_handler(cfg, store, model_name="sam3d", fetch_user=None):
    class H(BaseHTTPRequestHandler):
        server_version = "body3d"
        protocol_version = "HTTP/1.1"

        def log_message(self, fmt, *args):  # never the URL query, headers or body
            route = "/body3d/jobs/:id" if JOB.match(urlparse(self.path).path) else urlparse(self.path).path[:40]
            log.info("%s %s", self.command, route)

        def _send(self, code, obj=None, extra=None):
            body = json.dumps(obj if obj is not None else {}).encode()
            self.send_response(code)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(body)))
            self.send_header("cache-control", "no-store")
            self.send_header("access-control-allow-origin", cfg.allow_origin)
            for k, v in (extra or {}).items():
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(body)

        def _user(self):
            return auth.user_id(cfg, self.headers.get("authorization"), fetch=fetch_user)

        def do_OPTIONS(self):
            self.send_response(204)
            self.send_header("access-control-allow-origin", cfg.allow_origin)
            self.send_header("access-control-allow-methods", "GET, POST, DELETE, OPTIONS")
            self.send_header("access-control-allow-headers", "authorization, content-type")
            self.send_header("access-control-max-age", "600")
            self.send_header("content-length", "0")
            self.end_headers()

        def do_GET(self):
            path = urlparse(self.path).path
            if path == "/body3d/health":
                return self._send(200, {"ok": True, "model": model_name, "queue": store.q.qsize()})
            m = JOB.match(path)
            if not m:
                return self._send(404, {"error": "not found"})
            user = self._user()
            if not user:
                return self._send(401, {"error": "sign in needed"})
            j = store.get(m.group(1), user)
            if not j:
                return self._send(404, {"error": "not found"})
            out = {k: v for k, v in j.items() if v is not None}
            return self._send(200, out)

        def do_DELETE(self):
            m = JOB.match(urlparse(self.path).path)
            user = self._user()
            if not m or not user:
                return self._send(404 if user else 401, {"error": "not found" if user else "sign in needed"})
            return self._send(200 if store.delete(m.group(1), user) else 404, {})

        def do_POST(self):
            u = urlparse(self.path)
            if u.path != "/body3d/jobs":
                return self._send(404, {"error": "not found"})
            user = self._user()
            if not user:
                self.close_connection = True
                return self._send(401, {"error": "sign in needed"})
            ctype = (self.headers.get("content-type") or "").split(";")[0].strip().lower()
            if not ctype.startswith("video/"):
                self.close_connection = True
                return self._send(415, {"error": "send the video as video/mp4 or video/quicktime"})
            try:
                n = int(self.headers.get("content-length") or 0)
            except ValueError:
                n = 0
            if n <= 0:
                self.close_connection = True
                return self._send(411, {"error": "length required"})
            if n > cfg.max_upload_bytes:
                self.close_connection = True
                return self._send(413, {"error": f"video too large (max {cfg.max_upload_bytes // 1048576} MB)"})
            try:
                store.check_allowed(user)
            except RateLimited:
                self.close_connection = True
                return self._send(429, {"error": "too many analyses this hour"}, {"retry-after": "600"})
            except Busy:
                self.close_connection = True
                return self._send(503, {"error": "busy"}, {"retry-after": "60"})
            path = store.new_upload_path()
            fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            got, t0 = 0, time.monotonic()
            try:
                with os.fdopen(fd, "wb") as fh:
                    while got < n:
                        chunk = self.rfile.read(min(1 << 20, n - got))
                        if not chunk:
                            break
                        fh.write(chunk)
                        got += len(chunk)
                        if time.monotonic() - t0 > 300:
                            break
            except Exception:
                got = -1
            if got != n:
                os.remove(path)
                self.close_connection = True
                return self._send(400, {"error": "upload incomplete"})
            opts = parse_opts(u.query)
            if opts.get("perf_athlete") and not perflab.enabled(cfg):
                opts["perf_athlete"] = None  # server writes are off: the app saves the test itself, as before
            try:
                jid = store.submit(user, path, opts)
            except (Busy, RateLimited):
                os.remove(path)
                return self._send(503, {"error": "busy"}, {"retry-after": "60"})
            return self._send(202, {"id": jid, "status": "queued"})

    return H


def serve(cfg, store, model_name):
    httpd = ThreadingHTTPServer((cfg.host, cfg.port), make_handler(cfg, store, model_name))
    log.info("body3d listening on :%d (model %s, retention %ds)", cfg.port, model_name, cfg.retention_seconds)
    httpd.serve_forever()
