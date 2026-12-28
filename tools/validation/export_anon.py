"""Anonymised exporter (Appendix A.7: "never include names, faces, medical notes or access keys in shared analysis
data"; "separate identity linkage").

    python3 -m tools.validation.export_anon IN.csv OUT.csv [--salt-env VALIDATION_SALT] [--keep-notes]

- drops every identity, contact, medical, free-text and secret column (see DROP);
- re-keys participant pseudonyms with a keyed hash (HMAC-SHA256, key from an environment variable, never stored), so
  a shared file cannot be joined back to the study's own P-numbers without the key;
- turns ages into bands and file paths into bare file names;
- refuses to write inside a Git working tree, so participant-level data can't land in the repository.
Synthetic fixtures can be exported for testing with --synthetic (still refused inside Git unless --allow-repo).
"""
import argparse
import hashlib
import hmac
import os
import re
import sys

from . import common as C

DROP = re.compile(r"(name|email|phone|mobile|dob|birth|address|face|photo|passport|emirates|national_?id|medical|"
                  r"diagnos|condition|medication|access|api_?key|secret|token|password|device_?serial|imei|ip_?addr|"
                  r"gps|location|examiner)", re.I)
NOTES = re.compile(r"(note|comment|free_?text|remark)", re.I)
ID_COLS = ("participant", "pseudonym")


BANDS = [(18, "under 18"), (25, "18-24"), (35, "25-34"), (45, "35-44"), (55, "45-54"), (65, "55-64")]


def band(age):
    a = C.num(age)
    if a is None:
        return ""
    return next((label for top, label in BANDS if a < top), "65+")


def rekey(pid, key):
    if not pid:
        return ""
    return "X" + hmac.new(key, pid.encode(), hashlib.sha256).hexdigest()[:10]


def anonymise(rows, key, keep_notes=False):
    out, dropped = [], set()
    for r in rows:
        o = {}
        for k, v in r.items():
            lk = k.lower()
            if lk in ID_COLS or lk.startswith("participant"):
                o[k] = rekey(v, key)
            elif lk in ("age", "age_years"):
                o["age_band"] = band(v)
                dropped.add(k)
            elif DROP.search(lk) or (NOTES.search(lk) and not keep_notes):
                dropped.add(k)
            elif lk in ("file", "path", "export_link", "output_export_link") and v:
                o[k] = os.path.basename(str(v).replace("\\", "/"))
            else:
                o[k] = v
        out.append(o)
    return out, sorted(dropped)


def main(argv=None):
    ap = argparse.ArgumentParser(description="Anonymised export of a results or session CSV (Appendix A.7).")
    ap.add_argument("inp")
    ap.add_argument("out")
    ap.add_argument("--salt-env", default="VALIDATION_SALT", help="environment variable holding the hashing key")
    ap.add_argument("--keep-notes", action="store_true", help="keep free-text notes (only after reading every one)")
    ap.add_argument("--synthetic", action="store_true", help="the input is a synthetic fixture")
    ap.add_argument("--allow-repo", action="store_true")
    a = ap.parse_args(argv)
    key = os.environ.get(a.salt_env, "").encode()
    if len(key) < 16:
        print(f"Refused: set {a.salt_env} to a private key of 16+ characters (kept outside the data and Git).", file=sys.stderr)
        return 2
    if C.inside_git(a.out) and not (a.synthetic and a.allow_repo):
        print("Refused: exports must be written outside the Git repository (no participant data in Git).", file=sys.stderr)
        return 2
    rows = C.read_csv_commented(a.inp)
    out, dropped = anonymise(rows, key, a.keep_notes)
    cols = []
    for r in out:
        cols += [k for k in r if k not in cols]
    C.write_csv(a.out, out, cols, header_note=C.SYNTHETIC if a.synthetic else "Anonymised export; identity linkage kept separately.")
    print(f"wrote {len(out)} rows; dropped columns: {', '.join(dropped) or 'none'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
