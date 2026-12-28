"""The answer sent to the app. Same shape as server/body3d (engine, summary, series, info) so the Performance Lab
(js/perflab.js buildReport / draftFor) uses it unchanged, plus a `deep` block: method, per-angle reliability,
hidden angles and key events. Angles judged unreliable are left out of the summary and series, so no Performance
Lab rule can fire on them; the coach can still see that they were hidden and why."""
import math

import numpy as np

from . import ENGINE

NOTES = [
    "Estimate from the app's server (Deep analysis). Each angle shows its expected error; angles with a large expected "
    "error are hidden.",
    "Coaching and screening grade. Not a medical test.",
]
METHOD = {("A",): "two-camera", ("B",): "one-camera", ("A", "B"): "combined"}
METHOD_TEXT = {"two-camera": "Two phones (calibrated, OpenCap-style markers + OpenSim)",
               "one-camera": "One phone (SAM 3D Body + OpenSim)",
               "combined": "Two phones and one-phone 3D, combined per angle"}


def _r(v):
    return None if v is None or not math.isfinite(v) else round(float(v), 1)


def build(S, rel, *, preset, bowl_arm, paths, info, events, report_build, names=None):
    """report_build: server/body3d report.build (keeps the summary rules in one place). names: body3d report.METRICS
    (plain names, so the coach sees "Hip turn, left" rather than a key, also for angles that were hidden)."""
    rel = {k: ({**r, "name": names[k]} if names and k in names else r) for k, r in rel.items()}
    hidden = sorted(k for k, r in rel.items() if not r["shown"])
    shown = {k: v for k, v in S.items() if k not in hidden}
    summary = report_build(shown, preset=preset, bowl_arm=bowl_arm)
    summary["notes"] = list(NOTES)
    for row in summary["rows"]:
        r = rel.get(row["k"])
        if r:
            row["sd"], row["level"] = r["sd"], r["level"]
    method = METHOD[tuple(sorted(paths))]
    series = {k: [None if not math.isfinite(x) else round(float(x), 1) for x in np.asarray(v, float)]
              for k, v in shown.items() if not k.startswith("_")}
    return {
        "engine": {**ENGINE, "name": f"Deep analysis: {METHOD_TEXT[method]}"},
        "summary": summary,
        "series": series,
        "info": info,
        "deep": {"method": method, "methodText": METHOD_TEXT[method], "reliability": rel, "hidden": hidden,
                 "events": events, "grade": "coaching and screening grade estimate"},
    }
