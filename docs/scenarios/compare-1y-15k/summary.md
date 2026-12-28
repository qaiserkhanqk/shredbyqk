# Old build v. new build v. a simple baseline — 15,000 fictional people, 1 year (12 Dec 2026)

Same 15,000 fictional people (qk150 mix: 7,000 women, 3,000 men, 2,000 rehab, 3,000 Performance Lab), same random
seed, same 365 days, three versions of the app code:

- **v235**: the build the review started from (a564c08, `--js` pointed at its `js/` folder).
- **current**: this branch.
- **static baseline**: this branch with adaptation switched off (`--baseline static`): the plan set at sign-up never
  changes after a check-in. Safety holds still apply because they live in the targets themselves.

Run: `node tools/simulate-6mo.mjs --mix qk150 --days 365 --n 15000 --workers 6 [--js <dir>] [--baseline static]`.

| Per person, averaged | v235 | current | static baseline |
|---|---|---|---|
| Reached their goal | 61.5% | 61.5% | 42.9% |
| Stalled 6+ weeks while cutting | 6.5% | 6.5% | 11.5% |
| Plan changes after a check-in | 4.6 | 4.6 | 0 |
| Lost >1% body weight a week for 4+ weeks | 1.3% | 1.3% | 1.2% |
| Injured (simulated) | 12.3% | 12.3% | 12.3% |
| Still active at week 26 | 44.4% | 44.4% | 44.4% |
| **Safety-rule breaks** (kinds) | **2** | **0** | **0** |

The two breaks in v235, both fixed in this branch:
- A ferritin result changed the plan on its own: 3,474 people.
- Thyroid medicine with a binding supplement and no 4-hour note: 1,155 people.

## What this does and does not show

- **Adapting v. not adapting:** in the model, check-in changes raise "reached goal" from 43% to 62% and halve stalls,
  with no rise in fast loss. This compares the app's own logic with itself, not with any other app.
- **v235 v. current:** outcomes are identical by design. This night's changes are about safety, privacy and honesty
  (what is flagged, what is shared, what counts), which this model does not score as outcomes. The difference shows in
  the safety column.
- **Activity and injury are the same in all three** because the simulator's engagement and injury models do not read
  these app changes. They cannot show that the app keeps people longer or injures fewer.
- **These are simulated people.** Nothing here is evidence about real health, adherence or engagement. It cannot
  earn gate 4 (a predefined real task against the unchanged app with real users) or gate 5 (a consented pilot).

Full reports: `v235/report.md`, `current/report.md`, `static-baseline/report.md`.
