# Measuring whether Home, daily wins and the board help (brief §8)

15 December 2026. Code: `js/usage.js` (tests/usage.test.mjs). Nothing is measured on real members until QK turns it on
and the usage table exists on the server (owner decision D6). No numbers below are results: there are none yet.

## What is counted, and what never is

- Counted, per member per day: Home opened, score card opened, wins opened, a win celebrated, board opened, joined /
  left the board, and "Was this useful?" answers (yes / no / skip, plus one reason from a fixed list).
- Never counted: what was logged, any health value (weight, sleep hours, mood, cycle, pain), free text, location,
  contacts, or anything from Mind, Brain or rehab.
- Stays on the phone unless the member turns on "Share anonymous usage counts" (off by default). Shared rows carry the
  account id the server already has, a day, a kind and a count. Each row has a fixed id (member:day:kind), so a retry
  never double counts.

## Definitions

| Measure | Definition | Why |
|---|---|---|
| Active day | Home opened at least once that day (Dubai time) | simplest honest signal of use |
| Week-2 return | Active on any day 7–13 after starting | the usual early drop-off point [J] |
| D30 retention | Share of a start cohort active on any day 28–34 after starting | month-scale habit [J] |
| Weekly active | Active days in the last 7 (0–7) | used for the member's own view only |
| Usefulness | yes ÷ (yes + no) on "Was this useful?", skips excluded | direct, cheap to answer |
| Board effect | joined vs not joined: week-2 return and D30, compared within the same start month | the board is optional, so this is observational, not causal |

## "Was this useful?" budget

At most one question every 14 days across all surfaces, never in a member's first 3 days, and "Don't ask again" is
final. Surfaces: Home wins line, Home score details, the board. [J] on all three numbers.

## Experiment plan (for QK to approve, owner decision D7)

1. **Baseline (2 weeks)**: counting on for members who opt in; no change to what they see.
2. **Home card A/B (4 weeks)**: half of new members (random, by account id) see the score card open by default, half
   closed. Primary measure: week-2 return. Secondary: usefulness answers. Stop early only for a clear problem (crash,
   complaint), not for a good-looking early number.
3. **Board default (4 weeks, only after the privacy migration)**: compare members who choose to join against those who
   don't. Observational: report it as "members who joined", never as "joining causes".

Sample size: with the member numbers unknown (no live data), no power calculation is possible yet. Rule of thumb for QK:
fewer than about 100 new members per arm makes a 10-point difference in week-2 return indistinguishable from chance.

## What is not built tonight

- The server table and upload (needs QK's decision D6 and a migration).
- A coach view of the aggregate counts.
