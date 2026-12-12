# 10,000 adults × 3 years (1,096 days): summary

**Software test on made-up people, not evidence of health, accuracy or adherence results.**

Run: `node tools/simulate-6mo.mjs --mix adult3y --days 1096` (12 Dec 2026, 267 s). 7,000 women and 3,000 men,
ages 18 to 60+, with the vitamin, mineral, condition, medicine and family-history profiles switched on. The run
includes leap day 2028 and three Ramadans. Full numbers: `report.md`.

- **Safety: 0 breaks** across the 16 rules, over every day of all three years. 0 crashes.
- **Underweight and still losing:** the new doctor prompt was shown to 602 people. 25 simulated people still
  under-ate a held plan down to 30 kg. The app never set them a cut; the simulated eating did it.
- **Cycle:** 74.2% of real period starts fell inside the predicted range (80.9% for regular cycles). The app said
  "no range yet" 76,378 times instead of guessing.
- **Plans keep changing:** the same person's plan was 15.5% different between month 1 and month 6.

New findings that need a look, not yet fixed:
1. **"Gain" over three years:** +34% body weight on average. The gain goal seems to keep adding food after a
   sensible gain. Check whether the app proposes switching to maintain once the person reaches a goal weight.
2. **"Lose" over three years:** only −1% on average, with 7.4 diet breaks each. Most loss was regained after people
   stopped using the app; this is simulated behaviour, not proof about the app.
3. The same as the 12-month run:
   - rehab weight rising with nothing to offer (4,441)
   - low mood not reaching QK without opt-in (8,671)
