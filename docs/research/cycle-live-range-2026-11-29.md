# Cycle range that updates through the cycle (2026-11-29)

**What it does.** From the first day of her estimated range, if no period is logged, the app adds one line under the
range: "Updated today: no period logged yet, so the likely window is now today to X, most likely around Y." It is
recalculated every day. The range shown at the start of the cycle does not change. After the last day of her range
there is no live window; the app says "later than your recent cycles" as before. Code: `liveOffsets()` in
`js/cycle/predict.js`. Idea: Li et al. 2021, JAMIA (predictions conditional on the cycle so far).

**Measured on real cycles.** Marquette Menstrual Cycle Data (Fehring 2012), 140 women, 1,351 cycles, 6,032
in-range days with the period not yet started. `node tools/live-range-eval.mjs <csv>`.

| | Holds the real start | Width | "Most likely" misses by |
|---|---|---|---|
| Live window | 82.3% | 5.13 days | 1.85 days |
| What is left of the original range | 82.8% | 5.63 days | 1.94 days |

**Read this honestly.** The gain is small: about half a day narrower and about 0.1 day closer, at the same
reliability. The visible benefit is that "most likely" is never a date in the past. The spread was set on this same
dataset (development group), so this is not a held-out result, and it is women with fairly regular cycles in one US
study. On 400 generated women that include irregular groups, the live window held the start 71.6% of the time in
6.1 days (the rest of the original range: 73.2% in 6.6 days).

**Not done.** No fertile window, ovulation day or phase-based training rule (evidence and regulation: see
`cycle-audit-2026-11-29.md` section 3).
