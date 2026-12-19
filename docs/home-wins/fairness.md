# Fairness check: current season vs proposed next season

Generated 2026-12-15 by `tools/season-fairness.mjs` from synthetic members (no real data). One week, 2026-12-07 to 2026-12-13, Dubai time.

"Current" is the live weekly score (js/leaderboard.js, after tonight's bug fixes). "Proposed" is version 2 (js/season.js), off until QK publishes the rules. Both are out of 100. "Counted" is how many of the 100 points were open to that person (the rest are left out, not scored as zero).

| Member | Why it matters | Current | Proposed | Counted |
|---|---|---|---|---|
| 3-day plan, everything done | reference | 70 | 100 | 100 |
| 5-day plan, everything done | same effort, busier plan | 70 | 100 | 100 |
| 1-day plan, done | beginner / low frequency | 55 | 100 | 100 |
| Rehab only, prescribed sessions done | injured member | 40 | 100 | 100 |
| No training in plan (wellbeing only) | training left out, not zero | 40 | 100 | 70 |
| Ill Mon–Thu (hold), back Fri | pause, not punish | 40 | 100 | 100 |
| Gamer: trains twice daily, 10 calm a day, 40k steps | should not beat the reference | 70 | 100 | 100 |
| Trains as planned, logs nothing else | training only | 36 | 40 | 100 |
| Wheelchair user, steps not a goal | activity left out | 60 | 100 | 90 |
| Same as reference, reports "perfect" wellbeing | answers must not change points | 76 | 100 | 100 |

**Checks:** gaming beats the reference: no. Same effort on 1-, 3- and 5-day plans scores the same under the proposal: yes.
