"""Resumable uploads, stored as numbered parts in a folder (a Modal Volume in test mode).

Protocol (designed so Supabase Storage's resumable TUS upload can replace it later without changing the jobs):
  POST   /uploads                      {size, type, sha256?} -> {id, chunk}
  GET    /uploads/{id}                 -> {received, size}      (where to resume after a dropped connection)
  PUT    /uploads/{id}?offset=N        body = next bytes; only accepted when N == received (no gaps, no overlaps)
  POST   /jobs                         {uploads: [id, ...], ...} -> assembles, then deletes the parts
Parts and assembled videos are deleted after processing unless the athlete asked to keep the video.
"""
import hashlib
import json
import os
import re
import secrets
import shutil
import time

ID = re.compile(r"^[A-Za-z0-9_-]{16,64}$")
TYPES = {"video/mp4", "video/quicktime", "video/webm"}


class UploadError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def _dir(root, uid):
    if not ID.match(uid or ""):
        raise UploadError(404, "Unknown upload.")
    return os.path.join(root, "uploads", uid)


def _meta(d):
    try:
        with open(os.path.join(d, "meta.json")) as fh:
            return json.load(fh)
    except FileNotFoundError:
        raise UploadError(404, "Unknown upload.")


def _parts(d):
    return sorted(f for f in os.listdir(d) if f.startswith("part-"))


def received(d):
    return sum(os.path.getsize(os.path.join(d, f)) for f in _parts(d))


def create(root, *, size, type_, owner, max_bytes, sha256=None, now=None):
    if type_ not in TYPES:
        raise UploadError(415, "Use an MP4 or MOV video.")
    if not isinstance(size, int) or size <= 0:
        raise UploadError(400, "Missing video size.")
    if size > max_bytes:
        raise UploadError(413, "The video is too large.")
    uid = secrets.token_urlsafe(18)
    d = _dir(root, uid)
    os.makedirs(d)
    meta = {"size": size, "type": type_, "owner": owner, "sha256": sha256, "created": now or time.time()}
    with open(os.path.join(d, "meta.json"), "w") as fh:
        json.dump(meta, fh)
    return uid


def status(root, uid, owner):
    d = _dir(root, uid)
    m = _meta(d)
    if m["owner"] != owner:
        raise UploadError(404, "Unknown upload.")
    return {"id": uid, "received": received(d), "size": m["size"]}


def put(root, uid, owner, offset, data, max_chunk):
    d = _dir(root, uid)
    m = _meta(d)
    if m["owner"] != owner:
        raise UploadError(404, "Unknown upload.")
    have = received(d)
    if offset != have:
        raise UploadError(409, f"Resume from byte {have}.")
    if not data or len(data) > max_chunk:
        raise UploadError(400, "Chunk is empty or too large.")
    if have + len(data) > m["size"]:
        raise UploadError(400, "More bytes than the declared size.")
    tmp = os.path.join(d, f".tmp-{offset:012d}")
    with open(tmp, "wb") as fh:
        fh.write(data)
    os.replace(tmp, os.path.join(d, f"part-{offset:012d}"))
    return {"id": uid, "received": have + len(data), "size": m["size"]}


def assemble(root, uid, owner):
    """Join the parts into video.<ext>; check size and (if given) SHA-256. Returns the path."""
    d = _dir(root, uid)
    m = _meta(d)
    if m["owner"] != owner:
        raise UploadError(404, "Unknown upload.")
    if received(d) != m["size"]:
        raise UploadError(409, "The upload isn't finished.")
    ext = {"video/quicktime": ".mov", "video/webm": ".webm"}.get(m["type"], ".mp4")
    path = os.path.join(d, "video" + ext)
    h = hashlib.sha256()
    with open(path, "wb") as out:
        for f in _parts(d):
            with open(os.path.join(d, f), "rb") as fh:
                b = fh.read()
            h.update(b)
            out.write(b)
    for f in _parts(d):
        os.remove(os.path.join(d, f))
    if m.get("sha256") and h.hexdigest() != m["sha256"]:
        os.remove(path)
        raise UploadError(422, "The video arrived damaged. Send it again.")
    return path


def delete(root, uid):
    shutil.rmtree(_dir(root, uid), ignore_errors=True)


def mark_keep(root, uid, keep_days):
    d = _dir(root, uid)
    m = _meta(d)
    m["keepUntil"] = time.time() + keep_days * 86400
    with open(os.path.join(d, "meta.json"), "w") as fh:
        json.dump(m, fh)


def sweep(root, *, now=None, unfinished_s=24 * 3600):
    """Delete abandoned uploads after a day, and kept videos once their keep period ends. Returns ids removed."""
    now = now or time.time()
    base = os.path.join(root, "uploads")
    gone = []
    if not os.path.isdir(base):
        return gone
    for uid in os.listdir(base):
        d = os.path.join(base, uid)
        try:
            m = _meta(d)
        except UploadError:
            shutil.rmtree(d, ignore_errors=True)
            gone.append(uid)
            continue
        until = m.get("keepUntil")
        if (until and now > until) or (not until and now - m["created"] > unfinished_s):
            shutil.rmtree(d, ignore_errors=True)
            gone.append(uid)
    return gone
