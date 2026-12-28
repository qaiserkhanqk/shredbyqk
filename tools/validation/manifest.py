"""Manifest validator for a paired capture session (Appendix A.5 camera checklist, A.7 A/B, fair-pairing rule).

    python3 -m tools.validation.manifest MANIFEST.json

The manifest lists sessions, camera set-ups and recordings by pseudonymous ID only. It checks, before any analysis:
pseudonyms (never names), consent scope present, no identity or medical fields anywhere, SHA-256 per file, frame
rate per camera, the two views of a paired input agreeing on participant/session/trial and set-up, the A.5 source
gates (camera rate mismatch ≤ 5 %, sync and drift ≤ 1 frame, reprojection ≤ 3 px, known-length check ≤ 2 %), and that
the QK checkerboard was physically measured. Exit code 0 = no errors (warnings may remain).
"""
import argparse
import json
import re
import sys

from . import common as C

PSEUDO = re.compile(r"^P\d{3}$")
SESSION = re.compile(r"^S\d+$")
TRIAL = re.compile(r"^T[1-6](-\d+)?$")
SHA = re.compile(r"^[0-9a-f]{64}$")
FORBIDDEN = re.compile(r"(^|_)(name|first_?name|last_?name|full_?name|email|phone|mobile|dob|birth|address|face|photo|"
                       r"passport|emirates_?id|national_?id|medical|diagnos|condition|medication|notes?_?medical|"
                       r"access_?key|api_?key|secret|token|password)", re.I)
RATE_MISMATCH = 0.05   # A.5: allowable camera rate mismatch ≤ 5 %
REPROJ_PX = 3.0        # A.5 (judgement, not an external standard)
LENGTH_PCT = 2.0       # A.5 proposed known-distance error ≤ 2 %


def _walk_keys(obj, path=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield f"{path}.{k}" if path else k, k
            yield from _walk_keys(v, f"{path}.{k}" if path else k)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            yield from _walk_keys(v, f"{path}[{i}]")


def validate(m):
    errors, warnings = [], []
    if not isinstance(m, dict):
        return ["The manifest must be a JSON object."], []
    for p, k in _walk_keys(m):
        if FORBIDDEN.search(k):
            errors.append(f"{p}: identity, medical or secret fields never go in the manifest.")
    label = m.get("dataLabel")
    if label not in ("synthetic", "physical"):
        errors.append("dataLabel must be 'synthetic' or 'physical'.")
    sessions = m.get("sessions") or []
    setups = {s.get("setupId"): s for s in (m.get("setups") or [])}
    recs = m.get("recordings") or []
    if not sessions:
        warnings.append("No sessions listed.")
    for i, s in enumerate(sessions):
        w = f"sessions[{i}]"
        if not PSEUDO.match(str(s.get("participant", ""))):
            errors.append(f"{w}.participant must be a pseudonym like P001.")
        if not SESSION.match(str(s.get("session", ""))):
            errors.append(f"{w}.session must look like S1.")
        if not s.get("consentScope"):
            errors.append(f"{w}: consentScope is required before any capture (A.5).")
        if s.get("setupId") not in setups:
            errors.append(f"{w}: setupId {s.get('setupId')!r} is not in setups.")
    for sid, s in setups.items():
        w = f"setup {sid}"
        fps = s.get("fps") or {}
        vals = [C.num(v) for v in fps.values()]
        if len(vals) >= 2 and all(vals):
            if max(vals) > min(vals) * (1 + RATE_MISMATCH):
                errors.append(f"{w}: camera frame rates differ by more than 5 % ({fps}).")
        else:
            warnings.append(f"{w}: frame rate per camera not recorded.")
        board = s.get("board") or {}
        if not C.num(board.get("measuredSquareMm")):
            errors.append(f"{w}: measure the printed checkerboard squares (mean of several) and record measuredSquareMm.")
        elif abs(C.num(board["measuredSquareMm"]) - 30.0) > 0.5 and "qk" in str(board.get("system", "qk")).lower():
            warnings.append(f"{w}: QK code assumes 30 mm squares; a {board['measuredSquareMm']} mm print is exploratory only (reprint).")
        rp = C.num(s.get("reprojectionPx"))
        if rp is None:
            warnings.append(f"{w}: reprojection error not recorded.")
        elif rp > REPROJ_PX:
            errors.append(f"{w}: mean reprojection {rp} px is over {REPROJ_PX} px; recalibrate.")
        kl = C.num(s.get("knownLengthCheckCm"))
        if kl is None:
            warnings.append(f"{w}: independent known-length (1 m) check not recorded.")
        elif abs(kl) > LENGTH_PCT:  # cm error over a 100 cm object = %
            errors.append(f"{w}: known-length check off by {kl} cm on 1 m (over {LENGTH_PCT} %).")
        f = min(v for v in vals if v) if vals and any(vals) else None
        frame_ms = 1000 / f if f else None
        for k in ("syncOffsetMs", "driftMs"):
            v = C.num(s.get(k))
            if v is None:
                warnings.append(f"{w}: {k} not recorded.")
            elif frame_ms and abs(v) > frame_ms:
                errors.append(f"{w}: {k} {v} ms is more than one frame ({frame_ms:.1f} ms).")
    pairs = {}
    for i, r in enumerate(recs):
        w = f"recordings[{i}]"
        if not PSEUDO.match(str(r.get("participant", ""))):
            errors.append(f"{w}.participant must be a pseudonym like P001.")
        if not TRIAL.match(str(r.get("trial", ""))):
            errors.append(f"{w}.trial must look like T4-1 (Appendix A.6 test IDs).")
        if not SHA.match(str(r.get("sha256", ""))):
            errors.append(f"{w}.sha256 must be the 64-character hex hash of the original file (no re-encoding).")
        if "/" in str(r.get("file", "")) or "\\" in str(r.get("file", "")):
            errors.append(f"{w}.file must be a file name only, not a path.")
        if not C.num(r.get("fps")):
            errors.append(f"{w}: fps of this recording is required.")
        if r.get("setupId") not in setups:
            errors.append(f"{w}: setupId {r.get('setupId')!r} is not in setups.")
        if r.get("mirrored") is None:
            warnings.append(f"{w}: mirrored state not recorded.")
        pid = r.get("pairedInputId")
        if pid:
            pairs.setdefault(pid, []).append(r)
    for pid, rs in pairs.items():
        keys = {(r.get("participant"), r.get("session"), r.get("trial"), r.get("setupId")) for r in rs}
        if len(keys) > 1:
            errors.append(f"paired input {pid}: the views disagree on participant/session/trial/set-up (mispaired footage).")
        cams = [r.get("camera") for r in rs]
        if len(set(cams)) != len(cams):
            errors.append(f"paired input {pid}: the same camera appears twice.")
    return errors, warnings


def main(argv=None):
    ap = argparse.ArgumentParser(description="Validate a capture-session manifest (Appendix A).")
    ap.add_argument("manifest")
    a = ap.parse_args(argv)
    with open(a.manifest, encoding="utf-8") as f:
        m = json.load(f)
    errors, warnings = validate(m)
    print(C.label_for(m.get("dataLabel") if isinstance(m, dict) else None))
    for e in errors:
        print("ERROR  ", e)
    for w in warnings:
        print("warning", w)
    print(f"{len(errors)} errors, {len(warnings)} warnings")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
