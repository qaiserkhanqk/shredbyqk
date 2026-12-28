"""Performance Lab, written by the server (off unless BODY3D_PERFLAB_WRITE=1, SUPABASE_URL and
SUPABASE_SERVICE_ROLE_KEY are all set).

When the app sends a club test (perfAthlete=<athlete id>), the finished result is turned into the coach's report here
(same shape as js/perflab.js buildReport) and saved straight into perf_tests through the database function
perf_server_add_test (supabase/migrations/20261211_perflab_server.sql). That function re-checks, for the signed-in
user, the same rules as the app's own insert: club staff or the athlete themselves, and upload consent. The result is
then NOT sent back to the phone, so the athlete only ever sees what the coach approves. The coach's dashboard drafts
the findings from the rule table when it opens the test (js/perflab-cloud.js).

The service key is read from the environment only. It is never logged, never sent to the app and never stored in
the repository. Standard library only.
"""
import json
import math
import re
import urllib.request

UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
PRESET_NAMES = {"squat": "Squat", "sprint": "Sprint", "bowling": "Fast bowling", "kick": "Kick", "other": "Other movement"}
HEADLINE = {"squat": ["kneeL", "kneeR", "trunkLean"], "sprint": ["hipL", "hipR", "trunkLean"],
            "bowling": ["sideBend", "separation", "kneeL", "kneeR"], "kick": ["hipL", "hipR", "separation"],
            "other": ["kneeL", "kneeR", "trunkLean"]}
ENGINE = "SAM 3D Body + OpenSim (server)"


class SaveError(Exception):
    """Shown to the athlete as is: no detail from the database."""


def enabled(cfg):
    return bool(cfg.perflab_write and cfg.supabase_url and cfg.supabase_service_key)


def athlete_id(value):
    v = (value or "").strip().lower()
    return v if UUID.match(v) else None


def _fin(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def _thin(arr, n=120):
    if not isinstance(arr, list):
        return []
    step = max(1, math.ceil(len(arr) / n))
    return [round(v * 10) / 10 if _fin(v) else None for i, v in enumerate(arr) if i % step == 0]


def build_report(result, preset="squat", arm="R"):
    """Same fields as js/perflab.js buildReport: numbers only, curves thinned to 120 points."""
    s, ser = (result or {}).get("summary") or {}, (result or {}).get("series") or {}
    curves = {}
    if isinstance(ser.get("t"), list):
        curves = {k: _thin(v) for k, v in ser.items()}
    key = s.get("key")
    info = (result or {}).get("info")
    return {
        "preset": preset, "presetName": PRESET_NAMES.get(preset, PRESET_NAMES["other"]), "arm": arm,
        "engine": ((result or {}).get("engine") or {}).get("name") or ENGINE,
        "key": {"label": key.get("label"), "t": key.get("t")} if key else None,
        "rows": [{"k": r.get("k"), "name": r.get("name"), "min": r.get("min"), "max": r.get("max"), "range": r.get("range"),
                  "at": r.get("at")} for r in s.get("rows") or []],
        "sides": [{"name": x.get("name"), "left": x.get("left"), "right": x.get("right"), "diff": x.get("diff"), "pct": x.get("pct")}
                  for x in s.get("asym") or []],
        "flags": list(s.get("flags") or []), "notes": list(s.get("notes") or []), "curves": curves,
        "info": {"frames": info.get("frames"), "duration": info.get("duration"), "trackedFraction": info.get("trackedFraction")} if info else None,
    }


def key_numbers(report):
    out = []
    for k in HEADLINE.get(report.get("preset"), HEADLINE["other"]):
        r = next((x for x in report["rows"] if x["k"] == k), None)
        v = r and (r["at"] if r.get("at") is not None else r.get("max"))
        if r and _fin(v):
            out.append({"k": k, "label": r["name"], "v": round(v)})
    return out


def _post(url, headers, body):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.load(r)


def save(cfg, user, opts, result, post=None):
    """Save one finished test for the coach. Returns the new test id. Raises SaveError (nothing saved)."""
    aid = opts.get("perf_athlete")
    if not (enabled(cfg) and aid and UUID.match(str(user or ""))):
        raise SaveError("This test couldn't be saved for your coach. Try again.")
    report = build_report(result, opts.get("preset", "squat"), opts.get("bowl_arm", "R"))
    args = {"uid": user, "aid": aid, "preset": report["preset"], "engine": report["engine"][:80],
            "key_numbers": key_numbers(report), "report": report}
    headers = {"apikey": cfg.supabase_service_key, "authorization": f"Bearer {cfg.supabase_service_key}",
               "content-type": "application/json"}
    try:
        tid = (post or _post)(f"{cfg.supabase_url}/rest/v1/rpc/perf_server_add_test", headers, args)
    except Exception:  # never echo the database's message (it could name the athlete or the club)
        raise SaveError("This test couldn't be saved for your coach. Check the club consent and try again.") from None
    if not isinstance(tid, str) or not UUID.match(tid):
        raise SaveError("This test couldn't be saved for your coach. Try again.")
    return tid
