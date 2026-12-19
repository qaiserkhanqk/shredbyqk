# journey100k: the client-journey simulation

The simulation the client-journey brief (19 Dec 2026, "Required simulation after the fixes") asks for. It is separate
from `tools/study100k/` (a different, verified population and evaluator), which it does not touch.

## What it does

- Builds 100,000 **distinct** synthetic scenarios from a fixed seed (`generator.mjs`). A scenario is one synthetic
  person at one point of a journey facing one decision: persona (sex, segment, age, language, home and device time zone,
  city, device, wearable, connectivity, private mode, restriction, diet and exclusions, plan days and time, busy), stage
  (day one, week one, months 1/3/6/12, three years), a local clock (9 Nov 2026 to 2 Feb 2027, every hour) and the
  decision family's own knobs. Quotas are exact: 70 female, 28 male and 2 not-stated profiles in every block of 100;
  every family has the same share. Travel scenarios run in the destination zone (London, Riyadh, Dubai or Karachi).
- Probes the build's **real modules** (`probes.mjs`, the same entry points the brief's 28 checks call, loaded from
  `--root`), turning each scenario into in-memory phone state. No network, account, device or real data.
- Judges every observation against **independent expectations** (`expectations.mjs`), written from the brief's
  rules and its 28 checks. That file imports nothing from `js/` (a test enforces it). Each rule names one of the brief's
  ten measures and its source; rules marked `[derived]` read the brief one step further than its checks do and are
  reported separately. **Counterexample** rules check that what must stay available still is (a clean adult still sees
  doses, rehab alone does not block exercise, a normal day still allows one question, Help now stays visible…), so a fix
  that over-blocks fails too.
- Saves per run: `summary.json` (checksum, js digest, per-measure and per-rule denominators, subgroup tables),
  `verdicts.ndjson.gz` (failed rule ids per scenario), `failures.ndjson.gz` (every failing seed with the wanted value
  and the observation), `repro.json` (one greedily minimised reproduction per failing rule) and `report.md`.

The checksum covers verdicts only, so two runs of the same build give the same checksum.

## Commands

Run from a checkout of this branch (the tool), pointing `--root` at any build. Outputs go to `~/shredbyqk-journey100k/`.

```sh
# one build, 100,000 scenarios, at most 3 workers (the hard cap)
node tools/journey100k/run.mjs run --root /path/to/build --n 100000 --workers 3 --name baseline-100k

# paired: baseline against a revised build, same seed and scenarios, then the comparison
node tools/journey100k/run.mjs pair --base /path/to/baseline --cand /path/to/merged --n 100000 --workers 3 --tag final

# compare two finished runs; replay one scenario
node tools/journey100k/run.mjs compare ~/shredbyqk-journey100k/A ~/shredbyqk-journey100k/B
node tools/journey100k/run.mjs replay --root /path/to/build --id J004213
```

Tests: `tests/journey100k-generator.test.mjs`, `tests/journey100k-expectations.test.mjs` (both time zones).

## Limits

- Decisions are probed at module level (as the 28 checks are), not through rendered screens, a phone or a server.
- Many persona fields are strata for the tables; each family uses the ones its decision depends on (time zone,
  restriction, sex, age, diet and exclusions, plan days and time, connectivity as a save-and-reload round trip, stage
  as plan age). Language and device are not inputs to any probed function and only label subgroups.
- Families whose modules read the real clock (`Date.now`: Longevity rows, weekly totals, meal patterns) build their
  records relative to the real clock, so their results do not depend on the scenario clock.
- No retention, adherence or goal outcome is simulated. Any such figure would be hypothetical.
