"""Paired two-phone upload for the live Deep server (QK movement brief, 15 Dec 2026, P01-P03).

The Deep server already runs a two-phone path (two uploads per job: side first, front second; see README). This module
adds the paired-assessment contract on top of it, so a two-phone job is tied to ONE assessment and ONE athlete, and
its 3D output carries an honest evidence label:

  * Pairing code: the server issues it (POST /pairing) and checks it on the job. It is an HMAC-SHA256 over the
    assessment id, the athlete id and the expiry, keyed by PAIRING_SECRET from the Modal secret `shred-pairing`,
    which QK creates himself. No secret on the server means paired jobs are refused (fail closed); unpaired jobs are
    unchanged.
  * Timing gates: the same thresholds as js/capture-timing.js and server/body3d/body3d/paired.py (all our judgement
    [J]). Side-by-side review is always allowed; lined-up timing and two-camera 3D only when the clocks are synced
    within one frame, the rates match and few frames are missing.
  * Evidence label: two-camera 3D from this server is an ESTIMATE that has not been compared against a lab reference
    for this app ("tested with fixtures", not "externally validated"). The label travels with the job.

Pure functions: the secret, the clock and the job body are passed in. No file or network access.
"""
import hashlib
import hmac
import math
import re

SECRET_NAME = "shred-pairing"   # Modal secret QK creates; this code only reads the env var it provides
SECRET_ENV = "PAIRING_SECRET"
CODE_TTL_S = 10 * 60            # [J] a pairing code lasts ten minutes (as js/pair-session.js PAIR_TTL_MS)
MIN_SECRET_LEN = 16             # a shorter secret is treated as missing

# Mirrors js/capture-timing.js and server/body3d/body3d/paired.py. [J] = our judgement, not a published standard.
FPS_RATIO = 0.05   # [J] cameras more than 5 % apart in rate are unequal
SYNC_FRAMES = 1    # [J] clock sync looser than one frame cannot line frames up
DROP_3D = 0.05     # [J] more than 5 % missing frames withholds 3D angles

EVIDENCE_3D = "two-camera estimate; tested with fixtures, not externally validated"
_ID = re.compile(r"^[A-Za-z0-9_-]{4,64}$")

REASONS = {
    "no-secret": "Two-phone pairing is not set up on the server yet.",
    "malformed": "The pairing code is not valid.",
    "tampered": "The pairing code is not valid for this athlete.",
    "other-assessment": "The pairing code belongs to a different assessment.",
    "expired": "The pairing code has expired. Pair the phones again.",
    "bad-ids": "The assessment or athlete is missing.",
    "two-videos": "A paired assessment needs exactly two videos.",
    "views-same": "Both phones filmed from the same side.",
    "timing": "The two phones' frame times were not sent.",
    "fps-mismatch": "The two cameras recorded at different frame rates.",
    "offset-unknown": "The two phones' clocks were not lined up.",
    "sync-loose": "The two phones' clocks were lined up less closely than one frame.",
    "missing-frames": "A camera dropped too many frames for 3D.",
}


def _fin(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def usable_secret(secret):
    return isinstance(secret, str) and len(secret) >= MIN_SECRET_LEN


def _sig(assessment_id, athlete_id, exp, secret):
    msg = f"pc1|{assessment_id}|{athlete_id}|{exp}".encode()
    return hmac.new(secret.encode(), msg, hashlib.sha256).hexdigest()[:32]


def issue_code(assessment_id, athlete_id, now, secret, ttl_s=CODE_TTL_S):
    """'pc1.<assessment>.<exp>.<sig>' bound to the athlete, or raises ValueError (no secret, bad ids)."""
    if not usable_secret(secret):
        raise ValueError("no-secret")
    if not (_ID.match(str(assessment_id or "")) and _ID.match(str(athlete_id or ""))):
        raise ValueError("bad-ids")
    exp = int(now + ttl_s)
    return f"pc1.{assessment_id}.{exp}.{_sig(assessment_id, athlete_id, exp, secret)}"


def check_code(code, assessment_id, athlete_id, now, secret):
    """(ok, reason). Fails closed without a usable secret."""
    if not usable_secret(secret):
        return False, "no-secret"
    p = str(code or "").split(".")
    if len(p) != 4 or p[0] != "pc1" or not p[2].isdigit():
        return False, "malformed"
    _, aid, exp, sig = p
    if aid != assessment_id:
        return False, "other-assessment"
    if not hmac.compare_digest(sig, _sig(aid, athlete_id, int(exp), secret)):
        # Same assessment, signature wrong: a forged code or one issued for a different athlete (can't tell which).
        return False, "tampered"
    if not now < int(exp):
        return False, "expired"
    return True, None


def timing_gates(timing):
    """timing: {fpsA, fpsB, offsetKnown, syncFrames, droppedA, droppedB} (dropped as fractions 0..1).
    Returns {sideBySide, timing3d, jointAngles3d: {allowed, reason}}."""
    out = {"sideBySide": {"allowed": True, "reason": None}}
    t = timing if isinstance(timing, dict) else {}
    fa, fb = t.get("fpsA"), t.get("fpsB")
    if not (_fin(fa) and _fin(fb) and fa > 0 and fb > 0):
        r = "timing"
    elif abs(fa - fb) / max(fa, fb) > FPS_RATIO:
        r = "fps-mismatch"
    elif t.get("offsetKnown") is not True:
        r = "offset-unknown"
    elif not (_fin(t.get("syncFrames")) and t["syncFrames"] <= SYNC_FRAMES):
        r = "sync-loose"
    else:
        r = None
    out["timing3d"] = {"allowed": r is None, "reason": r}
    da, db = t.get("droppedA"), t.get("droppedB")
    if r is None and not (_fin(da) and _fin(db) and max(da, db) <= DROP_3D):
        r = "missing-frames"
    out["jointAngles3d"] = {"allowed": r is None, "reason": r}
    return out


def check_paired_job(body, now, secret):
    """For a /jobs body with a 'pairing' block. Returns (ok, reason, pairing_record).
    pairing: {assessmentId, athleteId, code, views: [viewA, viewB], timing: {...}}."""
    p = body.get("pairing") if isinstance(body, dict) else None
    if not isinstance(p, dict):
        return False, "bad-ids", None
    aid, ath = str(p.get("assessmentId") or ""), str(p.get("athleteId") or "")
    if not (_ID.match(aid) and _ID.match(ath)):
        return False, "bad-ids", None
    ok, why = check_code(p.get("code"), aid, ath, now, secret)
    if not ok:
        return False, why, None
    if len(body.get("uploads") or []) != 2:
        return False, "two-videos", None
    views = p.get("views") or []
    if len(views) != 2 or views[0] == views[1]:
        return False, "views-same", None
    gates = timing_gates(p.get("timing"))
    rec = {"assessmentId": aid, "athleteId": ath, "views": list(views), "gates": gates,
           "evidence3d": EVIDENCE_3D if gates["jointAngles3d"]["allowed"] else None}
    return True, None, rec


def withhold(result, rec):
    """Apply the gates to a finished result: drop 3D angle rows when 3D was not allowed, and label what is kept."""
    if not rec:
        return result
    r = dict(result or {})
    r["pairing"] = {"assessmentId": rec["assessmentId"], "athleteId": rec["athleteId"], "gates": rec["gates"],
                    "evidence3d": rec["evidence3d"]}
    if not rec["gates"]["jointAngles3d"]["allowed"]:
        reason = REASONS[rec["gates"]["jointAngles3d"]["reason"]]
        r["summary"] = {**(r.get("summary") or {}), "rows": []}
        r["deep"] = {**(r.get("deep") or {}), "withheld3d": reason}
    return r
