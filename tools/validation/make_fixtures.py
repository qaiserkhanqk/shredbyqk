"""Synthetic fixtures with KNOWN errors, so the analysis CLI's output can be checked. Never observed data.

    python3 -m tools.validation.make_fixtures      # rewrites tools/validation/fixtures/

Participants are invented pseudonyms (P9xx, so they can never be mistaken for a real study's P0xx). Each metric is
built as reference truth + a known bias + person offset + trial noise; expected.json records the generating values.
"""
import json
import math
import os
import random

from . import common as C

HERE = os.path.join(os.path.dirname(__file__), "fixtures")
SEED = 20261217

# metric: (task, joint, side, plane, definition, unit, truth mean, truth between-person SD, systems{name: (bias, person SD, trial SD, proportional slope)}, ref type)
METRICS = {
    "knee": ("T3", "knee flexion peak", "L", "sagittal", "flexion, straight = 0", "deg", 100.0, 10.0,
             {"qk-deep-A": (2.0, 1.0, 2.0, 0.0), "comparator-B": (-1.0, 0.5, 1.5, 0.0)}, "optical-mocap"),
    "jump": ("T4", "flight-time height", "", "", "h = g t^2 / 8", "cm", 35.0, 6.0,
             {"qk-deep-A": (1.5, 0.3, 1.0, 0.10)}, "force-plate-flight-time"),
    "contact": ("T5", "ground contact", "R", "", "strike to toe-off", "ms", 110.0, 12.0,
                {"qk-deep-A": (8.0, 2.0, 6.0, 0.0)}, "force-plate"),
}
PEOPLE = [f"P9{i:02d}" for i in range(1, 13)]
SESSIONS = ["S1", "S2"]
TRIALS = 3


def build():
    rng = random.Random(SEED)
    rows = []
    truth_p = {m: {p: spec[6] + rng.gauss(0, spec[7]) for p in PEOPLE} for m, spec in METRICS.items()}
    offs = {m: {s: {p: rng.gauss(0, v[1]) for p in PEOPLE} for s, v in spec[8].items()} for m, spec in METRICS.items()}
    n_pair = 0
    for m, (task, joint, side, plane, dfn, unit, mean, _, systems, ref) in METRICS.items():
        for p in PEOPLE:
            for s in SESSIONS:
                for t in range(1, TRIALS + 1):
                    n_pair += 1
                    pid = f"V{n_pair:04d}"
                    true = truth_p[m][p] + rng.gauss(0, 0.5)
                    for sysname, (bias, _, trial_sd, slope) in systems.items():
                        out = true + bias + offs[m][sysname][p] + rng.gauss(0, trial_sd) + slope * (true - mean)
                        status, reason, o = "measured", "", round(out, 3)
                        # Known gaps: sprint contact withheld on one trial in four (timing); one failure; one not run.
                        if m == "contact" and t == 3 and s == "S2":
                            status, reason, o = "withheld", "fine timing withheld: effective rate below 120 Hz", ""
                        if m == "knee" and p == "P901" and s == "S1" and t == 1 and sysname == "qk-deep-A":
                            status, reason, o = "fail", "server analysis failed", ""
                        if m == "jump" and p == "P912" and s == "S2":
                            status, reason, o = "not_run", "participant stopped (fatigue)", ""
                        rows.append({
                            "participant": p, "session": s, "trial": f"{task}-{t}", "paired_input_id": pid, "task": task,
                            "load_speed": "", "system": sysname, "system_version": "synthetic-1", "joint": joint,
                            "side": side, "plane": plane, "definition": dfn, "unit": unit, "event_window": "",
                            "output": o, "reference_type": ref, "reference_value": round(true, 3),
                            "difference": "" if o == "" else round(o - round(true, 3), 3), "status": status,
                            "quality": "", "reason": reason, "export_link": "",
                        })
    expected = {m: {s: {"bias": v[0], "personSd": v[1], "trialSd": v[2], "proportionalSlope": v[3]} for s, v in spec[8].items()}
                for m, spec in METRICS.items()}
    return rows, expected


TINY = [  # differences 1, −1, 2, 0 for P951..P952: MAE 1, RMSE √1.5, bias 0.5, SD √(5/3)
    ("P951", "S1", 50.0, 49.0), ("P951", "S1", 60.0, 61.0), ("P952", "S1", 72.0, 70.0), ("P952", "S1", 80.0, 80.0)]


def tiny_rows():
    return [{"participant": p, "session": s, "trial": f"T1-{i}", "paired_input_id": f"V9{i:03d}", "task": "T1",
             "system": "qk-local", "system_version": "synthetic-1", "joint": "knee flexion", "side": "L",
             "plane": "sagittal", "definition": "flexion, straight = 0", "unit": "deg", "output": o,
             "reference_type": "goniometer", "reference_value": f, "difference": o - f, "status": "measured",
             "reason": ""} for i, (p, s, o, f) in enumerate(TINY, 1)]


def timestamps_rows():
    """Two synthetic cameras: A real 240 Hz with 6 dropped frames, B 30 Hz padded to 240 (repeats), with a clap."""
    out = []
    for i in range(480):
        if 200 <= i < 206:
            continue
        out.append({"file_id": "C9-A", "pts_ms": round(1000 * i / 240, 4), "dup": 0})
    for i in range(480):
        out.append({"file_id": "C9-B", "pts_ms": round(1000 * i / 240 + 12.0, 4), "dup": int(i % 8 != 0)})
    return out


def manifest():
    return {
        "study": "SYNTHETIC-FIXTURE", "dataLabel": "synthetic", "protocolVersion": "Appendix A rev 3",
        "sessions": [{"participant": "P901", "session": "S1", "consentScope": ["capture", "analysis"], "ageBand": "25-34",
                      "setupId": "C901", "examiner": "E1"}],
        "setups": [{"setupId": "C901", "geometry": "A side-on, B front corner ~90°", "fps": {"A": 240, "B": 240},
                    "board": {"pattern": "8x6 squares / 7x5 inner corners", "measuredSquareMm": 30.1},
                    "reprojectionPx": 1.8, "knownLengthCheckCm": 0.9, "syncOffsetMs": 2.1, "driftMs": 1.0}],
        "recordings": [
            {"participant": "P901", "session": "S1", "trial": "T4-1", "pairedInputId": "V0001", "camera": "A",
             "setupId": "C901", "file": "P901_S1_T4-1_A.mov", "sha256": "0" * 64, "fps": 240, "device": "iPhone (model logged)",
             "os": "iOS (version logged)", "app": {"qk": "git SHA logged"}, "mirrored": False},
            {"participant": "P901", "session": "S1", "trial": "T4-1", "pairedInputId": "V0001", "camera": "B",
             "setupId": "C901", "file": "P901_S1_T4-1_B.mov", "sha256": "1" * 64, "fps": 240, "device": "iPhone (model logged)",
             "os": "iOS (version logged)", "app": {"qk": "git SHA logged"}, "mirrored": False}],
    }


def main():
    os.makedirs(HERE, exist_ok=True)
    rows, expected = build()
    C.write_csv(os.path.join(HERE, "synthetic_paired_long.csv"), rows, C.LONG_COLUMNS, header_note=C.SYNTHETIC)
    C.write_csv(os.path.join(HERE, "tiny_exact.csv"), tiny_rows(), C.LONG_COLUMNS, header_note=C.SYNTHETIC)
    C.write_csv(os.path.join(HERE, "synthetic_timestamps.csv"), timestamps_rows(), ["file_id", "pts_ms", "dup"], header_note=C.SYNTHETIC)
    with open(os.path.join(HERE, "expected.json"), "w", encoding="utf-8") as f:
        json.dump({"label": C.SYNTHETIC, "seed": SEED, "people": len(PEOPLE), "sessions": SESSIONS, "trials": TRIALS,
                   "metrics": expected,
                   "tinyExact": {"mae": 1.0, "rmse": math.sqrt(1.5), "bias": 0.5, "sd": math.sqrt(5 / 3)},
                   "coverage": {"contact": "12 of 72 trials withheld (S2, third trial) -> 83.3 %", "knee qk-deep-A": "1 of 72 failed",
                                "jump": "3 not_run (P912 S2; excluded from attempted)"}}, f, indent=1, ensure_ascii=False)
    with open(os.path.join(HERE, "synthetic_manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest(), f, indent=1)
    print(f"wrote {HERE}")


if __name__ == "__main__":
    main()
