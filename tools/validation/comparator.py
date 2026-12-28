"""Optional comparator interface for a third-party engine (e.g. the Model Health SDK). DISABLED.

There is no SDK call here and there never will be a simulated one: no verified SDK build, no written terms and no
signed evaluation exist (Appendix A.10, "Current recommendation: parallel pilot / retain in-house"). The adapter only
defines the shape a future engine must fit, and imports results the operator exported from the vendor's own tool,
in the documented format (COMPARATOR-IMPORT.md), into the paired long format for tools.validation.analyze.

    python3 -m tools.validation.comparator import VENDOR.csv CROSSWALK.json OUT.csv [--system modelhealth]
"""
import argparse
import json
import math
import sys

from . import common as C


class ComparatorDisabled(RuntimeError):
    pass


class Comparator:
    """The adapter a swappable engine must implement. QK's plans, rules and rehab logic never depend on it."""
    id = "base"
    enabled = False
    why_disabled = "No comparator engine is configured."

    def available(self):
        return {"enabled": self.enabled, "reason": None if self.enabled else self.why_disabled}

    def analyse(self, recording, **kw):  # noqa: ARG002
        raise ComparatorDisabled(self.why_disabled)


class ModelHealthComparator(Comparator):
    id = "modelhealth"
    enabled = False  # switch only after A.10 mandatory gates (access, terms in writing, data handling) are signed off
    why_disabled = ("Disabled: no verified SDK build, no written terms or data-processing agreement, and no signed "
                    "evaluation (Appendix A.10). Import the vendor's own exports instead.")


IMPORT_COLUMNS = ["paired_input_id", "participant", "session", "trial", "task", "vendor_metric", "value", "unit",
                  "status", "reason", "vendor_version", "export_sha256"]
ALLOWED_UNITS = {("rad", "deg"): 180 / math.pi, ("deg", "deg"): 1.0, ("m", "cm"): 100.0, ("cm", "cm"): 1.0,
                 ("s", "ms"): 1000.0, ("ms", "ms"): 1.0, ("m/s", "m/s"): 1.0, ("steps/min", "steps/min"): 1.0, ("%", "%"): 1.0}


def load_crosswalk(path):
    """{vendor_metric: {joint, side, plane, definition, unit, sign (+1/-1), source}}. Renames, documented sign
    flips and unit conversions only: offsets or fitted factors are refused (no axis fitting to erase bias, A.7)."""
    with open(path, encoding="utf-8") as f:
        cw = json.load(f)
    for k, v in cw.items():
        bad = set(v) - {"joint", "side", "plane", "definition", "unit", "sign", "source"}
        if bad:
            raise ValueError(f"crosswalk {k}: only renames, sign and unit are allowed (got {sorted(bad)}).")
        if v.get("sign", 1) not in (1, -1):
            raise ValueError(f"crosswalk {k}: sign must be +1 or -1.")
        if not v.get("source"):
            raise ValueError(f"crosswalk {k}: cite the vendor documentation that defines this metric (source).")
    return cw


def import_rows(rows, crosswalk, system="modelhealth"):
    out, problems = [], []
    for i, r in enumerate(rows, 2):
        cw = crosswalk.get(r.get("vendor_metric", ""))
        base = {"participant": r.get("participant"), "session": r.get("session"), "trial": r.get("trial"),
                "paired_input_id": r.get("paired_input_id"), "task": r.get("task"), "system": system,
                "system_version": r.get("vendor_version"), "export_link": r.get("export_sha256"), "reference_type": "",
                "reference_value": "", "difference": ""}
        if cw is None:
            out.append({**base, "joint": r.get("vendor_metric"), "status": "unsupported", "output": "",
                        "reason": "No verified definition crosswalk for this vendor metric; not comparable."})
            continue
        conv = ALLOWED_UNITS.get((r.get("unit"), cw["unit"]))
        status = (r.get("status") or "measured").lower()
        v = C.num(r.get("value"))
        if conv is None:
            problems.append(f"Line {i}: unit {r.get('unit')!r} cannot be converted to {cw['unit']!r}.")
            status, v = "input_mismatch", None
        if status == "measured" and v is None:
            status = "withheld"
        row = {**base, "joint": cw["joint"], "side": cw.get("side", ""), "plane": cw.get("plane", ""),
               "definition": cw.get("definition", ""), "unit": cw["unit"], "status": status,
               "output": "" if v is None or status != "measured" else round(v * conv * cw.get("sign", 1), 6),
               "reason": r.get("reason") or ("" if status == "measured" else "withheld by the vendor export")}
        out.append(row)
    return out, problems


def main(argv=None):
    ap = argparse.ArgumentParser(description="Import vendor exports (documented format) into the paired long format.")
    sub = ap.add_subparsers(dest="cmd", required=True)
    im = sub.add_parser("import")
    im.add_argument("vendor_csv")
    im.add_argument("crosswalk")
    im.add_argument("out")
    im.add_argument("--system", default="modelhealth")
    sub.add_parser("status")
    a = ap.parse_args(argv)
    if a.cmd == "status":
        print(json.dumps(ModelHealthComparator().available()))
        return 0
    if C.inside_git(a.out):
        print("Refused: imported vendor results are participant data; write them outside the Git repository.", file=sys.stderr)
        return 2
    rows, problems = import_rows(C.read_csv_commented(a.vendor_csv), load_crosswalk(a.crosswalk), a.system)
    C.write_csv(a.out, rows, C.LONG_COLUMNS)
    for p in problems:
        print("warning", p)
    print(f"wrote {len(rows)} rows")
    return 0


if __name__ == "__main__":
    sys.exit(main())
