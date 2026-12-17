"""Analysis CLI for the paired-results long format (Appendix A.7 C, A.8, A.9).

    python3 -m tools.validation.analyze RESULTS.csv --label synthetic --out OUTDIR
    python3 -m tools.validation.analyze RESULTS.csv --label physical --out /secure/place/outside/git

One row in RESULTS.csv per attempted trial per system per metric (columns: common.LONG_COLUMNS). For every
task × joint/side/plane/definition/unit × system × reference type it reports: people, attempted and usable trials,
coverage (denominator = every attempted trial), MAE, RMSE, bias ± SD, naive 95 % limits with approximate CIs,
participant-aware (repeated-measures) limits, a participant-level bootstrap CI of the bias, proportional bias,
test-retest ICC(A,1) with SEM and MDC95 across sessions, the difference in absolute error against any other system
measured on the same paired inputs, and the PROPOSED gate outcome. Missing values are never replaced by zero.

Outputs: register.csv (Appendix A.7 E decision register, machine columns), summary.json, summary.md. Every output
carries the data label: synthetic fixtures are marked as such; physical validation stays NOT RUN until an
operator supplies real data.
"""
import argparse
import json
import os
import sys
from collections import defaultdict

from . import common as C

MIN_PEOPLE = 10  # [J] below this a result is exploratory, whatever its numbers

# Appendix A.9 candidate gates. (family, test(group key), thresholds, what to do if not met)
GATES = [
    ("Slow sagittal ROM; squat peak knee/hip flexion and trunk lean",
     lambda g: g["unit"] == "deg" and g["plane"] == "sagittal" and g["task"] in ("T1", "T3"),
     {"mae": 5, "rmse": 7, "absBias": 3, "loa": 10, "mdc95": 8}, "Coarse feedback only; no absolute change or progression claim."),
    ("Ankle, frontal or transverse angles (exploratory)",
     lambda g: g["unit"] == "deg" and g["task"] in ("T1", "T2", "T3", "T5"),
     {"rmse": 7, "absBias": 3, "loa": 10}, "Withhold anatomical precision. Do not relabel 2D as 3D."),
    ("Gait cadence", lambda g: g["unit"] == "steps/min" and g["task"] == "T2", {"mae": 3},
     "Show coarse validated outputs only; no gait pathology diagnosis."),
    ("Gait stance percentage", lambda g: g["unit"] == "%" and g["task"] == "T2", {"mae": 3},
     "Show coarse validated outputs only; no gait pathology diagnosis."),
    ("Gait step length (scale valid)", lambda g: g["unit"] == "cm" and g["task"] == "T2", {"mae": 5},
     "Show coarse validated outputs only."),
    ("Walking contact events", lambda g: g["unit"] == "ms" and g["task"] == "T2", {"mae": 30},
     "Show coarse validated outputs only."),
    ("CMJ like-for-like airborne height", lambda g: g["unit"] == "cm" and g["task"] == "T4",
     {"mae": 2, "absBias": 1, "loa": 4, "mdc95": 3}, "Trend only if repeatable and qualified; no power or force claims."),
    ("CMJ event timing (effective ≥120 Hz)", lambda g: g["unit"] == "ms" and g["task"] == "T4", {"mae": 12},
     "Trend only if repeatable and qualified."),
    ("Sprint contact and flight (effective ≥120 Hz)", lambda g: g["unit"] == "ms" and g["task"] == "T5",
     {"mae": 10, "loa": 20}, "Withhold fine timing; qualitative cues only."),
    ("Sprint speed over a calibrated segment", lambda g: g["unit"] == "m/s" and g["task"] == "T5", {"mae": 0.2},
     "Withhold speed; qualitative cues only."),
]

KEY = ("task", "joint", "side", "plane", "definition", "unit", "system", "reference_type")
REGISTER_COLUMNS = ["data_label", "task", "metric", "side", "plane", "definition", "unit", "system", "system_version",
                    "reference_type", "n_people", "n_attempted", "n_usable", "coverage_pct", "coverage_ci",
                    "status_counts", "mae", "rmse", "bias", "sd", "bias_ci", "loa_low", "loa_high", "loa_ci",
                    "rm_loa_low", "rm_loa_high", "sd_within", "sd_between", "prop_bias_slope", "prop_bias_flag", "icc",
                    "icc_ci", "sem", "mdc95", "delta_abs_error_vs", "ux_cost", "gate_family", "gate_outcome",
                    "gate_checks", "action"]


def check_rows(rows):
    """Input problems: (errors, warnings). Errors stop the analysis."""
    errors, warnings = [], []
    if not rows:
        errors.append("No rows.")
        return errors, warnings
    missing = [c for c in ("participant", "session", "task", "system", "unit", "status", "output") if c not in rows[0]]
    if missing:
        errors.append(f"Missing columns: {', '.join(missing)}.")
        return errors, warnings
    for i, r in enumerate(rows, 2):
        s = (r.get("status") or "").lower()
        if s not in C.STATUSES:
            errors.append(f"Line {i}: status {r.get('status')!r} is not one of {', '.join(C.STATUSES)}.")
        if s == "measured" and C.num(r.get("output")) is None:
            errors.append(f"Line {i}: status measured but no numeric output.")
        if s != "measured" and C.num(r.get("output")) is not None:
            warnings.append(f"Line {i}: status {s} but an output is filled in; it is ignored (withheld values stay blank).")
        if s in ("withheld", "unsupported", "fail", "quality_abstention", "input_mismatch") and not r.get("reason"):
            warnings.append(f"Line {i}: status {s} needs a reason (A.7).")
        o, f, d = C.num(r.get("output")), C.num(r.get("reference_value")), C.num(r.get("difference"))
        if o is not None and f is not None and d is not None and abs((o - f) - d) > 1e-6:
            warnings.append(f"Line {i}: difference {d} is not output − reference ({o - f:.6g}); output − reference is used.")
        if not str(r.get("participant", "")).startswith("P"):
            warnings.append(f"Line {i}: participant should be a pseudonym such as P001, never a name.")
    return errors, warnings


def _gkey(r):
    return tuple((r.get(k) or "").strip() for k in KEY)


def _gate(g, stats, rel, bias_ci, n_people):
    for fam, test, th, if_not in GATES:
        if not test(g):
            continue
        checks, verdicts = {}, []
        for k, t in th.items():
            if k == "absBias":
                b = stats["bias"]
                if b is None:
                    v = "missing"
                elif abs(b) > t:
                    v = "fail"
                elif bias_ci and -t <= bias_ci[0] and bias_ci[1] <= t:
                    v = "pass"
                else:
                    v = "inconclusive"
                checks[k] = {"value": C.r(b), "target": t, "verdict": v}
            elif k == "loa":
                lo, hi = stats["loa"]
                v = "missing" if lo is None else ("pass" if -t <= lo and hi <= t else "fail")
                checks[k] = {"value": [C.r(lo), C.r(hi)], "target": [-t, t], "verdict": v}
            else:
                val = rel.get("mdc95") if (k == "mdc95" and rel) else (None if k == "mdc95" else stats.get(k))
                v = "missing" if val is None else ("pass" if val <= t else "fail")
                checks[k] = {"value": C.r(val), "target": t, "verdict": v}
            verdicts.append(v)
        if "fail" in verdicts:
            out = "does not meet proposed target"
        elif "inconclusive" in verdicts or "missing" in verdicts:
            out = "inconclusive"
        else:
            out = "meets proposed target"
        if n_people < MIN_PEOPLE:
            out = f"exploratory (fewer than {MIN_PEOPLE} people): {out}"
        return fam, out, checks, (if_not if "fail" in verdicts else "")
    return None, "no proposed gate for this metric", {}, ""


def analyse(rows, data_label="unlabelled"):
    errors, warnings = check_rows(rows)
    if errors:
        return {"label": C.label_for(data_label), "errors": errors, "warnings": warnings, "groups": []}
    groups = defaultdict(list)
    for r in rows:
        groups[_gkey(r)].append(r)
    # Per paired input, absolute error per system (for system-vs-system comparisons on the same inputs).
    abs_err = defaultdict(dict)  # (key without system, paired_input_id) -> {system: (participant, |err|)}
    for r in rows:
        o, f = C.num(r.get("output")), C.num(r.get("reference_value"))
        if (r.get("status") or "").lower() == "measured" and o is not None and f is not None and r.get("paired_input_id"):
            k = _gkey(r)
            abs_err[(k[:6] + k[7:], r["paired_input_id"])][k[6]] = (r["participant"], abs(o - f))
    out = []
    for key, rs in sorted(groups.items()):
        g = dict(zip(KEY, key))
        counts = defaultdict(int)
        for r in rs:
            counts[(r.get("status") or "").lower()] += 1
        attempted = [r for r in rs if (r.get("status") or "").lower() != "not_run"]
        usable = [r for r in attempted if (r.get("status") or "").lower() == "measured"
                  and C.num(r.get("output")) is not None and C.num(r.get("reference_value")) is not None]
        diffs = [C.num(r["output"]) - C.num(r["reference_value"]) for r in usable]
        by_p = defaultdict(list)
        for r, d in zip(usable, diffs):
            by_p[r["participant"]].append(d)
        stats = C.agreement(diffs)
        rm = C.repeated_loa(by_p)
        bias_ci = C.bootstrap_mean_ci(by_p)
        pb = C.proportional_bias([(C.num(r["output"]), C.num(r["reference_value"])) for r in usable])
        # Test-retest of the system's own output across sessions (reference not needed).
        ps = defaultdict(lambda: defaultdict(list))
        for r in attempted:
            o = C.num(r.get("output"))
            if (r.get("status") or "").lower() == "measured" and o is not None:
                ps[r["participant"]][r.get("session", "")].append(o)
        sessions = sorted({s for v in ps.values() for s in v})
        matrix = [[(sum(v[s]) / len(v[s])) if v.get(s) else None for s in sessions] for v in ps.values()]
        rel = C.icc_a1(matrix) if len(sessions) >= 2 else None
        icc_ci = C.bootstrap_icc_ci(matrix) if rel else None
        # Difference in absolute error against other systems on the same paired inputs (participant bootstrap).
        deltas = []
        k_wo = key[:6] + key[7:]
        others = sorted({s for (kk, _), m in abs_err.items() if kk == k_wo for s in m} - {g["system"]})
        for other in others:
            dp = defaultdict(list)
            for (kk, _), m in abs_err.items():
                if kk == k_wo and g["system"] in m and other in m:
                    dp[m[g["system"]][0]].append(m[g["system"]][1] - m[other][1])
            vals = [x for v in dp.values() for x in v]
            if vals:
                ci = C.bootstrap_mean_ci(dp)
                deltas.append({"vs": other, "pairs": len(vals), "people": len(dp), "mean": C.r(sum(vals) / len(vals)),
                               "ci": [C.r(ci[0]), C.r(ci[1])] if ci else None})
        n_people = len(by_p)
        fam, outcome, checks, action = _gate(g, stats, rel or {}, bias_ci, n_people)
        if not attempted:
            outcome, action = C.NOT_RUN if data_label != "synthetic" else "NOT RUN (no attempted trials)", ""
        elif not usable:
            outcome = "no usable pairs"
        cov = len(usable) / len(attempted) if attempted else None
        cov_ci = C.wilson(len(usable), len(attempted)) if attempted else None
        out.append({
            **g, "metric": g["joint"], "system_version": ";".join(sorted({r.get("system_version", "") for r in rs if r.get("system_version")})),
            "n_people": n_people, "n_attempted": len(attempted), "n_usable": len(usable),
            "coverage_pct": C.r(100 * cov, 1) if cov is not None else None,
            "coverage_ci": [C.r(100 * cov_ci[0], 1), C.r(100 * cov_ci[1], 1)] if cov_ci else None,
            "status_counts": dict(counts),
            "mae": C.r(stats["mae"]), "rmse": C.r(stats["rmse"]), "bias": C.r(stats["bias"]), "sd": C.r(stats["sd"]),
            "bias_ci": [C.r(bias_ci[0]), C.r(bias_ci[1])] if bias_ci else None,
            "loa_low": C.r(stats["loa"][0]), "loa_high": C.r(stats["loa"][1]),
            "loa_ci": [[C.r(a), C.r(b)] for a, b in stats["loaCi"]] if stats["loaCi"] else None,
            "rm_loa_low": C.r(rm["loa"][0]) if rm else None, "rm_loa_high": C.r(rm["loa"][1]) if rm else None,
            "sd_within": C.r(rm["sdWithin"]) if rm else None, "sd_between": C.r(rm["sdBetween"]) if rm else None,
            "prop_bias_slope": C.r(pb["slope"], 4) if pb else None, "prop_bias_flag": pb["flag"] if pb else None,
            "icc": C.r(rel["icc"]) if rel and rel["icc"] is not None else None,
            "icc_ci": [C.r(icc_ci[0]), C.r(icc_ci[1])] if icc_ci else None,
            "sem": C.r(rel["sem"]) if rel else None, "mdc95": C.r(rel["mdc95"]) if rel else None,
            "delta_abs_error_vs": deltas, "ux_cost": None,
            "gate_family": fam, "gate_outcome": outcome, "gate_checks": checks, "action": action,
            "data_label": data_label,
        })
    return {"label": C.label_for(data_label), "proposed": C.PROPOSED, "errors": [], "warnings": warnings, "groups": out}


def to_markdown(res):
    lines = [f"# Paired validation summary", "", f"**{res['label']}**", "", f"Gates: {res.get('proposed', C.PROPOSED)}.", ""]
    if res["errors"]:
        lines += ["## Input errors", ""] + [f"- {e}" for e in res["errors"]]
        return "\n".join(lines) + "\n"
    lines += ["| Task | Metric | Side | Plane | Unit | System | People | Usable/attempted | Coverage % | MAE | RMSE | Bias (95% CI) | 95% LoA | RM LoA | ICC | MDC95 | Gate |",
              "|---|---|---|---|---|---|---:|---|---:|---:|---:|---|---|---|---:|---:|---|"]
    f = lambda v: "–" if v is None else str(v)  # noqa: E731
    for g in res["groups"]:
        bci = f" ({g['bias_ci'][0]} to {g['bias_ci'][1]})" if g["bias_ci"] else ""
        lines.append(f"| {g['task']} | {g['metric']} | {g['side']} | {g['plane']} | {g['unit']} | {g['system']} | {g['n_people']} | "
                     f"{g['n_usable']}/{g['n_attempted']} | {f(g['coverage_pct'])} | {f(g['mae'])} | {f(g['rmse'])} | "
                     f"{f(g['bias'])}{bci} | {f(g['loa_low'])} to {f(g['loa_high'])} | {f(g['rm_loa_low'])} to {f(g['rm_loa_high'])} | "
                     f"{f(g['icc'])} | {f(g['mdc95'])} | {g['gate_outcome']} |")
    if res["warnings"]:
        lines += ["", "## Warnings", ""] + [f"- {w}" for w in res["warnings"][:200]]
    lines += ["", "Differences are system − reference. Coverage counts every attempted trial. Limits use 1.96 × SD (normal "
              "approximation). RM LoA = participant-aware limits (Bland & Altman 2007). A difference between two engines "
              "alone cannot show which is right."]
    return "\n".join(lines) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("results")
    ap.add_argument("--label", choices=["synthetic", "physical"], required=True,
                    help="synthetic = a generated fixture; physical = real captures (kept outside Git)")
    ap.add_argument("--out", help="folder for register.csv, summary.json, summary.md")
    ap.add_argument("--allow-repo", action="store_true", help="allow writing physical-data outputs inside a Git tree")
    a = ap.parse_args(argv)
    rows = C.read_csv_commented(a.results)
    res = analyse(rows, a.label)
    md = to_markdown(res)
    if a.out:
        if a.label == "physical" and C.inside_git(a.out) and not a.allow_repo:
            print("Refused: physical-data outputs must be written outside the Git repository.", file=sys.stderr)
            return 2
        os.makedirs(a.out, exist_ok=True)
        rows_out = [{**g, **{k: json.dumps(g[k], ensure_ascii=False) for k in ("coverage_ci", "status_counts", "bias_ci", "loa_ci", "icc_ci", "delta_abs_error_vs", "gate_checks")}} for g in res["groups"]]
        C.write_csv(os.path.join(a.out, "register.csv"), rows_out, REGISTER_COLUMNS, header_note=res["label"])
        with open(os.path.join(a.out, "summary.json"), "w", encoding="utf-8") as fh:
            json.dump(res, fh, indent=1, ensure_ascii=False)
        with open(os.path.join(a.out, "summary.md"), "w", encoding="utf-8") as fh:
            fh.write(md)
    print(md)
    return 1 if res["errors"] else 0


if __name__ == "__main__":
    sys.exit(main())
