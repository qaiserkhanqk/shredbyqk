"""Jobs: an in-memory queue with one GPU worker. Videos are deleted as soon as their frames are read (retention 0).

Nothing here logs video, file names or results: only job ids, states and timings.
"""
import logging
import os
import queue
import threading
import time
import uuid

log = logging.getLogger("body3d")


class Busy(Exception):
    pass


class RateLimited(Exception):
    pass


def _remove(path):
    try:
        os.remove(path)
    except FileNotFoundError:
        pass


class JobStore:
    def __init__(self, cfg, runner, saver=None):
        """runner(job, progress, deadline, on_frames_read) -> result dict.
        saver(user, opts, result) -> test id: Performance Lab club tests saved for the coach (body3d/perflab.py)."""
        self.cfg, self.runner, self.saver = cfg, runner, saver
        self.jobs, self.lock, self.q = {}, threading.Lock(), queue.Queue()
        self.recent = {}  # user -> [submit times]
        os.makedirs(cfg.work_dir, mode=0o700, exist_ok=True)

    # ----- submit / read -----
    def check_allowed(self, user):
        now = time.time()
        with self.lock:
            times = [t for t in self.recent.get(user, []) if t > now - 3600]
            self.recent[user] = times
            if len(times) >= self.cfg.jobs_per_hour:
                raise RateLimited()
            if self.q.qsize() >= self.cfg.max_queue:
                raise Busy()

    def new_upload_path(self):
        return os.path.join(self.cfg.work_dir, f"up-{uuid.uuid4().hex}")

    def submit(self, user, video_path, opts):
        self.check_allowed(user)
        jid = uuid.uuid4().hex
        job = {"id": jid, "user": user, "status": "queued", "progress": 0.0, "created": time.time(),
               "video": video_path, "opts": opts, "result": None, "test_id": None, "error": None, "finished": None}
        with self.lock:
            self.jobs[jid] = job
            self.recent.setdefault(user, []).append(time.time())
        self.q.put(jid)
        log.info("job %s queued", jid)
        return jid

    def get(self, jid, user):
        with self.lock:
            j = self.jobs.get(jid)
            if not j or j["user"] != user:
                return None  # someone else's job looks the same as no job
            out = {k: j[k] for k in ("id", "status", "progress", "result", "error")}
            out["testId"] = j.get("test_id")
            return out

    def delete(self, jid, user):
        with self.lock:
            j = self.jobs.get(jid)
            if not j or j["user"] != user:
                return False
            j["result"] = None
            if j["status"] in ("done", "failed"):
                del self.jobs[jid]
        return True

    # ----- worker -----
    def start(self):
        threading.Thread(target=self._worker, daemon=True, name="body3d-worker").start()
        threading.Thread(target=self._janitor, daemon=True, name="body3d-janitor").start()

    def _drop_video(self, job):
        if self.cfg.retention_seconds <= 0:
            _remove(job["video"])
            job["video_deleted"] = time.time()
        else:
            job["video_delete_at"] = time.time() + self.cfg.retention_seconds

    def run_one(self, jid):
        job = self.jobs[jid]
        job["status"] = "running"
        t = time.monotonic()
        deadline = t + self.cfg.job_timeout_seconds
        try:
            result = self.runner(job, lambda p: job.__setitem__("progress", round(min(0.99, p), 2)), deadline,
                                 lambda: self._drop_video(job))
            if job["opts"].get("perf_athlete"):
                if not self.saver:
                    raise ValueError("This test couldn't be saved for your coach. Try again.")
                job["test_id"] = self.saver(job["user"], job["opts"], result)  # saved for the coach; not sent back
            else:
                job["result"] = result
            job["status"], job["progress"] = "done", 1.0
            log.info("job %s done in %.1fs", jid, time.monotonic() - t)
        except Exception as e:  # message shown to the user only when it's one of ours
            safe = isinstance(e, ValueError) or e.__class__.__name__ in ("Deadline", "VideoError", "SaveError")
            job["status"], job["error"] = "failed", (str(e) if safe else "The analysis failed. Try another clip.")
            log.info("job %s failed (%s) in %.1fs", jid, e.__class__.__name__, time.monotonic() - t)
        finally:
            if "video_deleted" not in job and "video_delete_at" not in job:
                self._drop_video(job)
            job["finished"] = time.time()

    def _worker(self):
        while True:
            jid = self.q.get()
            try:
                self.run_one(jid)
            finally:
                self.q.task_done()

    def sweep(self, now=None):
        now = now or time.time()
        with self.lock:
            for jid, j in list(self.jobs.items()):
                if j.get("video_delete_at") and j["video_delete_at"] <= now:
                    _remove(j["video"])
                    j.pop("video_delete_at")
                    j["video_deleted"] = now
                if j["finished"] and j["finished"] + self.cfg.result_ttl_seconds <= now:
                    _remove(j["video"])
                    del self.jobs[jid]
        # Stray uploads (a crash between upload and queue): older than the retention + 1 hour.
        for f in os.listdir(self.cfg.work_dir):
            p = os.path.join(self.cfg.work_dir, f)
            if f.startswith("up-") and os.path.getmtime(p) < now - max(self.cfg.retention_seconds, 0) - 3600:
                _remove(p)

    def _janitor(self):
        while True:
            time.sleep(30)
            try:
                self.sweep()
            except Exception:
                log.exception("janitor")
