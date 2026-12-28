"""Shared pieces: labels, CSV in/out, the git guard and the statistics (standard library only).

Statistics follow Appendix A.8. Where a formula is a choice, the choice is written next to it. Normal quantiles
(1.96) are used for intervals; with the small pilot samples planned, read every interval as approximate.
"""
import csv
import math
import os
import random
import statistics as st

NOT_RUN = "NOT RUN — no physical data"
SYNTHETIC = "SYNTHETIC FIXTURE — checks the tool only, not observed data. Physical validation: NOT RUN."
PROPOSED = "PROPOSED gate (Appendix A.9), not signed off by a biomechanics lead"
Z = 1.959964
STATUSES = ("measured", "withheld", "unsupported", "fail", "quality_abstention", "input_mismatch", "not_run")

# Columns of the paired-results long format (Appendix A.7 C, with combined cells split into one column each).
LONG_COLUMNS = ["participant", "session", "trial", "paired_input_id", "task", "load_speed", "system", "system_version",
                "joint", "side", "plane", "definition", "unit", "event_window", "output", "reference_type",
                "reference_value", "difference", "status", "quality", "reason", "export_link"]


def label_for(data_label):
    return SYNTHETIC if data_label == "synthetic" else ("Physical data supplied by the operator." if data_label == "physical" else NOT_RUN)


def read_csv(path):
    with open(path, newline="", encoding="utf-8") as f:
        return [{k.strip(): (v.strip() if isinstance(v, str) else v) for k, v in row.items() if k} for row in csv.DictReader(f)]


def write_csv(path, rows, columns, header_note=None):
    with open(path, "w", newline="", encoding="utf-8") as f:
        if header_note:
            f.write(f"# {header_note}\n")
        w = csv.DictWriter(f, fieldnames=columns, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow({k: ("" if r.get(k) is None else r.get(k)) for k in columns})


def read_csv_commented(path):
    """read_csv that skips leading '# ...' note lines."""
    with open(path, newline="", encoding="utf-8") as f:
        lines = [ln for ln in f if not ln.startswith("#")]
    return [{k.strip(): (v.strip() if isinstance(v, str) else v) for k, v in row.items() if k} for row in csv.DictReader(lines)]


def inside_git(path):
    """True when path is inside a Git working tree (participant data must not be written there)."""
    d = os.path.abspath(path if os.path.isdir(path) else os.path.dirname(os.path.abspath(path)) or ".")
    while True:
        if os.path.exists(os.path.join(d, ".git")):
            return True
        parent = os.path.dirname(d)
        if parent == d:
            return False
        d = parent


def num(v):
    try:
        f = float(v)
        return f if math.isfinite(f) else None
    except (TypeError, ValueError):
        return None


def r(v, nd=3):
    return None if v is None or (isinstance(v, float) and not math.isfinite(v)) else round(v, nd)


# ---------- agreement ----------

def agreement(diffs):
    """MAE, RMSE, bias, SD and naive 95 % limits with approximate CIs (Bland & Altman 1986: SE of a limit ≈
    sqrt(3 s² / n))."""
    n = len(diffs)
    if n == 0:
        return {"n": 0, "mae": None, "rmse": None, "bias": None, "sd": None, "loa": [None, None], "loaCi": None}
    bias = st.fmean(diffs)
    mae = st.fmean(abs(d) for d in diffs)
    rmse = math.sqrt(st.fmean(d * d for d in diffs))
    sd = st.stdev(diffs) if n > 1 else None
    loa = [bias - Z * sd, bias + Z * sd] if sd is not None else [None, None]
    se = math.sqrt(3 * sd * sd / n) if sd is not None else None
    ci = [[loa[0] - Z * se, loa[0] + Z * se], [loa[1] - Z * se, loa[1] + Z * se]] if se is not None else None
    return {"n": n, "mae": mae, "rmse": rmse, "bias": bias, "sd": sd, "loa": loa, "loaCi": ci}


def repeated_loa(groups):
    """Participant-aware limits (Bland & Altman 2007, several measurements per person, true value varying).
    groups: {participant: [differences]}. Variance of a single difference = between-person + within-person
    components from a one-way ANOVA on the differences."""
    g = {k: v for k, v in groups.items() if v}
    m = [len(v) for v in g.values()]
    N, n = sum(m), len(g)
    if n < 2 or N <= n:
        return None
    allv = [d for v in g.values() for d in v]
    grand = st.fmean(allv)
    ssb = sum(len(v) * (st.fmean(v) - grand) ** 2 for v in g.values())
    ssw = sum(sum((d - st.fmean(v)) ** 2 for d in v) for v in g.values())
    msb, msw = ssb / (n - 1), ssw / (N - n)
    div = (N * N - sum(x * x for x in m)) / ((n - 1) * N)
    var_b = max(0.0, (msb - msw) / div)
    sd = math.sqrt(var_b + msw)
    return {"bias": grand, "sdTotal": sd, "sdWithin": math.sqrt(msw), "sdBetween": math.sqrt(var_b),
            "loa": [grand - Z * sd, grand + Z * sd], "people": n, "measurements": N}


def bootstrap_mean_ci(groups, reps=2000, seed=7):
    """Participant-level bootstrap CI of the mean difference (people resampled, their measurements kept together)."""
    keys = [k for k, v in groups.items() if v]
    if len(keys) < 2:
        return None
    rng = random.Random(seed)
    means = []
    for _ in range(reps):
        pick = [rng.choice(keys) for _ in keys]
        vals = [d for k in pick for d in groups[k]]
        means.append(st.fmean(vals))
    means.sort()
    return [means[int(0.025 * reps)], means[int(0.975 * reps) - 1]]


def proportional_bias(pairs):
    """OLS slope of difference on the pair mean; pairs = [(output, reference)]. Flag when |slope| > 2 SE."""
    xs = [(o + f) / 2 for o, f in pairs]
    ys = [o - f for o, f in pairs]
    n = len(xs)
    if n < 3:
        return None
    mx, my = st.fmean(xs), st.fmean(ys)
    sxx = sum((x - mx) ** 2 for x in xs)
    if sxx == 0:
        return None
    b = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sxx
    a = my - b * mx
    res = [y - (a + b * x) for x, y in zip(xs, ys)]
    s2 = sum(e * e for e in res) / (n - 2) if n > 2 else 0.0
    se = math.sqrt(s2 / sxx) if sxx > 0 else None
    return {"slope": b, "intercept": a, "se": se, "flag": bool(se and abs(b) > 2 * se) or bool(se == 0 and abs(b) > 1e-9)}


# ---------- reliability ----------

def icc_a1(matrix):
    """ICC(A,1), two-way, absolute agreement, single measurement (McGraw & Wong 1996, case A,1).
    matrix: rows = people, columns = sessions (complete rows only). Returns ICC, SEM (= sqrt of the residual mean
    square) and MDC95 = 1.96 × sqrt(2) × SEM."""
    rows = [row for row in matrix if all(v is not None for v in row)]
    n = len(rows)
    if n < 2:
        return None
    k = len(rows[0])
    if k < 2:
        return None
    grand = st.fmean(v for row in rows for v in row)
    rm = [st.fmean(row) for row in rows]
    cm = [st.fmean(row[j] for row in rows) for j in range(k)]
    ssr = k * sum((x - grand) ** 2 for x in rm)
    ssc = n * sum((x - grand) ** 2 for x in cm)
    sst = sum((v - grand) ** 2 for row in rows for v in row)
    sse = sst - ssr - ssc
    msr, msc = ssr / (n - 1), ssc / (k - 1)
    mse = sse / ((n - 1) * (k - 1))
    den = msr + (k - 1) * mse + k * (msc - mse) / n
    icc = (msr - mse) / den if den > 0 else None
    sem = math.sqrt(max(mse, 0.0))
    return {"icc": icc, "sem": sem, "mdc95": Z * math.sqrt(2) * sem, "people": n, "sessions": k}


def bootstrap_icc_ci(matrix, reps=1000, seed=11):
    rows = [row for row in matrix if all(v is not None for v in row)]
    if len(rows) < 3:
        return None
    rng = random.Random(seed)
    vals = []
    for _ in range(reps):
        res = icc_a1([rng.choice(rows) for _ in rows])
        if res and res["icc"] is not None:
            vals.append(res["icc"])
    if len(vals) < reps * 0.5:
        return None
    vals.sort()
    return [vals[int(0.025 * len(vals))], vals[int(0.975 * len(vals)) - 1]]


def wilson(k, n):
    """Wilson 95 % interval for a proportion (not participant-aware; see A.8)."""
    if n == 0:
        return None
    p = k / n
    den = 1 + Z * Z / n
    c = (p + Z * Z / (2 * n)) / den
    h = Z * math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n)) / den
    return [max(0.0, c - h), min(1.0, c + h)]
