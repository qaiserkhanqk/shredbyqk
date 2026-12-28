# Domain training, 10 Dec 2026 (claude/fx-domaintrain)

Large scenario sets through the real rule engines, each with a test that fails on a new kind of finding.
Run any department: `node tools/domaintrain/run.mjs training|perf`; the others through their tests.

| Department | Runner | Test | Scenarios | Details |
|---|---|---|---|---|
| Workouts and programming | `tools/domaintrain/training.mjs` | `tests/domaintrain-training.test.mjs` | 1,000 profiles, 3,884 days, 720 progression, 200 athlete, 3,780 hybrid | docs/athlete-programming-logic.md §9 |
| Nutrition | `tools/domaintrain/nutrition.mjs` | `tests/domaintrain-nutrition.test.mjs` | 1,000 profiles, 120 meal plans, 136 food-log phrases | docs/NUTRITION.md "Domain training" |
| Skin and hair | `tools/domaintrain/skin.mjs` | `tests/domaintrain-skin.test.mjs` | 44,204 quick / 175,120 full | docs/skin-evidence.md §9 |
| Mind and habits | `tools/domaintrain/mind.mjs` | `tests/domaintrain-mind.test.mjs` | 2,520 | docs/brain-rules.md "Habit evidence" |
| Efficiency | `tools/domaintrain/perf.mjs`, `startperf.cjs` | `tests/domaintrain-perf.test.mjs` | 6 hot paths, 4 cold loads | below |

## Efficiency

Medians on a laptop × 4 (Chrome DevTools "mid-tier mobile" CPU slowdown) for a mid-range phone [J]; budget 50 ms.

| Function | Before | After |
|---|---|---|
| Food search, one letter (ranks ~3,000 names) | ~126 ms | ~40–46 ms |
| Food search, typical query | ~13 ms | ~7–10 ms |
| Brain `decideToday` (6 months of data) | ~30 ms | unchanged |
| Monthly report | ~30–35 ms | unchanged |
| Plan generator (one person, all days) | ~13 ms | unchanged |
| Search index build at start-up | ~20 ms (~80 ms phone) | 0 (built on first search) |

Fixes: the search index in `js/nutrition.js` is built on first use; `js/foodrank.js` memoises each name's normalised
parts. App start in Chromium at 4× throttle (`node tools/domaintrain/startperf.cjs`, `BASE_REF=<commit>` for before):
DOMContentLoaded about 2.3–3.1 s both before and after; the test machine's load average was 20+, so the difference is
inside the noise. Not measured on a real phone.
