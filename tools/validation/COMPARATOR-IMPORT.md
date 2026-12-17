# Comparator import format (third-party engine, e.g. Model Health) — DISABLED

**Status: NOT RUN — no physical data. The comparator is disabled.** `comparator.ModelHealthComparator` makes no
network calls and returns no results. It stays off until Appendix A.10's mandatory gates are met: access to a working
SDK build, written terms (licence, data processing, retention, deletion, sub-processors, cross-border transfer),
security review, and a signed evaluation. No result is ever simulated in its place.

Until then, the only way a comparator's numbers enter the analysis is the vendor's **own export**, converted with
`python3 -m tools.validation.comparator import VENDOR.csv CROSSWALK.json OUT.csv` (output refused inside Git).

## VENDOR.csv (one row per paired input × vendor metric)

| Column | Meaning |
|---|---|
| `paired_input_id` | The same ID QK's row uses for these exact files (fair-pairing rule, A.7). |
| `participant`, `session`, `trial`, `task` | Pseudonyms and A.6 test IDs (P001, S1, T3-1, T3). |
| `vendor_metric` | The vendor's own metric name, unchanged. |
| `value` | Number as exported, or blank when the vendor withheld or failed it. Never 0 for missing. |
| `unit` | `rad`, `deg`, `m`, `cm`, `s`, `ms`, `m/s`, `steps/min`, `%`. |
| `status` | `measured` (default), `withheld`, `fail`, `quality_abstention` …; blank value + measured becomes `withheld`. |
| `reason` | Vendor's reason for a non-measured row. |
| `vendor_version` | SDK/app/model version string from the export. |
| `export_sha256` | Hash of the raw export file, so the original can be re-checked. |

## CROSSWALK.json

```json
{ "knee_angle_r": { "joint": "knee flexion peak", "side": "R", "plane": "sagittal",
                    "definition": "flexion, straight = 0", "unit": "deg", "sign": 1,
                    "source": "vendor documentation section that defines knee_angle_r" } }
```

Only renames, a documented sign flip (`sign: -1`) and unit conversion are allowed. Offsets, scale factors or any
fitted transform are refused: the appendix forbids fitting axes to erase bias. A vendor metric with no crosswalk entry
is imported as `unsupported` (counted against coverage, never compared). Every entry must cite its `source`.
