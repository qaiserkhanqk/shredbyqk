# Adaptive engine: what was built and what the year test shows (12 December 2026)

Branch `claude/qk-health-review`, on top of the ChatGPT-review safety fixes. Inputs:
- ChatGPT's "Adaptive Intelligence Engine" master prompt.
- The QK-Year-Study package: 1,000 invented adults over 365 days, generator and results.

**Everything below comes from invented people.** It shows how the software behaves. It does not show health
benefit, medical accuracy, or how real clients in Pakistan or the UAE behave.

## 1. The two safety findings: fixed, and proven on the full year

| Finding | Old app (study's own run) | This branch (same generator, same 1,000 people) |
|---|---|---|
| Illness + coach lock: no rest day in the plan | 631 of 631 days (231 people) | **0 of 631** |
| "We've lightened today" shown, plan not lighter | 162 of 910 messages (60 people) | **0 of 833** |

What changed:
- **Coach lock.** A coach lock can still freeze ordinary changes. It can no longer cancel a safety rule (illness,
  urgent bloods, heat). On those days the Home screen and every workout start path show "Rest today". This was
  done earlier today.
- **"We've lightened today".** The heads-up message is now written after all the competing rules, locks, the 2-a-day
  cap and any Undo have been applied.
  - It says "We've lightened today" only when today's final plan really is lighter.
  - If the plan stayed the same it says "Today's plan is unchanged, so go by how you feel".
  - A future day is described as planned ("We've planned a lighter Tuesday"), not as already done.
  - On a safety rest day, no optional tips are shown.
- **Other plan changes in the year replay.** Of 365,000 decisions, 1,123 changed compared with the old app:
  - **631** are the illness + lock days, which now rest.
  - **375** are coach-locked days where an existing safety rule now applies instead of being cancelled by the lock:
    "check with your doctor first, so no hard intervals" (277) and "you're eating too little, so eat enough and do one
    set fewer" (98). Locked days with no safety signal did not change.
  - **117** are days where the "harder days" pattern now really lightens today, instead of only saying so.
  - **QK's decision (12 Dec): heads-up only.** The cycle pattern now never lightens a day by itself
    (`CYCLE_AUTO_LIGHTER = false` in `js/brain-today.js`). The card says "Go by how you feel: you can choose a lighter
    session any day", so these 117 days stay as planned.
- **Permanent test.** The study's own generator is now in the repo (`tools/yearstudy/sim/`), and
  `tests/yearstudy-safety.test.mjs` replays the named cases on every test run: PK0001 day 180, PK0002 days 176 and
  291, PK0601 day 185.
  - On the old code, 7 of its 8 checks fail.
  - On this branch, all 8 pass.

## 2. The personal model (new): how the app now learns

New files: `js/personal-model.js` (the learning) and `js/personal-model-app.js` (connects it to the app's logs).

It is built on the app's existing systems, not beside them:
- **Inputs.** It reads the logs the app already keeps: check-ins, mood log, Apple Health / Health Connect nights and
  HRV, and the training log.
- **Screen.** Results appear on the existing "What QK has learned" card on Progress.
- **Plan.** The daily plan is still decided only by the existing daily brain.

| What the brief asked for | What it does |
|---|---|
| Four memory layers | Every signal has a last-7-days, 8–56-day, 2–6-month and 6+-month view. Older days count for less, and the fade speed depends on the signal: habits fade fastest (3 weeks), mood and energy next (4 weeks), sleep and HRV slowest (6 weeks). Safety facts never fade. |
| Personal baselines | A median and spread from the last 8 weeks, shown only after 14 days of logs. Each signal also reports how much is missing, how fresh it is, and a plain confidence word. |
| Missing ≠ failed | An unlogged workout or walk counts as unknown. A missing value is never treated as zero. |
| Patterns that come and go | "Short nights → low energy" is checked every week, on the last 8 weeks and on the longer history. It must hold for two weeks in a row before it is shown, then it fades, retires, and can come back. |
| The person is in charge | Every insight has "That's right", "Not right" or "Hide". "Not right" keeps it hidden for 90 days. "My schedule changed" overrides earlier timing estimates. |
| Predictions | "Will a planned session at this time get done": the chance, horizon, how many days it is based on, expiry and limits. With too little data it says so instead of giving a number. |
| Scored predictions | Every prediction is scored against what actually happened next, and against a model frozen after 30 days. |
| Time-of-day offers | Only with 8 weeks of clear, consistent evidence, and never twice within 8 weeks. Always an offer, never an automatic move. **Switched off** (`suggest: false`) until privacy and clinical review. |
| How mature the model is | Levels 1–5 per area (recovery, wellbeing, training), from evidence only. 200 days with no logs is still level 1. |
| "What I've learned about you", "No longer true", "How your plan has evolved" | Added to the existing Progress card, each with its evidence and dates. |
| Privacy | Everything stays on the phone (`S.pmodel`, about 21 KB per person). It is never in the coach copy (tested), and not sent to analytics or any AI service. Switching off a data source deletes those values from the model and re-learns without them, so they cannot come back. Deleting the account removes it. |
| Feature flag and rollback | `LEARN_FLAGS` in `js/personal-model.js`: `enabled` (set false to switch it off completely), `shadow` (learn and show, never change plans) and `suggest` (off). The plan never depends on it, so switching it off is safe at any time. |

## 3. Year test: old app (A) vs a simple fixed rule (B) vs the new model (C)

- **Data.** The same 1,000 invented people and days as the study.
- **How each day was scored.** Each day's guess was made before that day's result was read.
- **Development and evaluation halves.** The people were split into two halves of 500, alternating blocks of four.
  The numbers below are from the **evaluation half**. The development half gave almost identical numbers, so the
  new model is not tuned to one group.
- **Command.** `node tools/yearstudy/engine-eval.mjs <work-dir>`.

**Short nights → low energy** (125 people in each group):

| | A old app | B fixed rule | C new model |
|---|---|---|---|
| A new link appears on day 183: found by day 365 | 125/125 | 10/125 | 119/125 |
| …median days to first find it | 118 | 152 | **49** |
| …median days to 14 days in a row | 132 | 156 | **62** |
| No link at all: people ever wrongly flagged | 1/125 | 1/125 | 1/125 |
| …total wrongly flagged days | 3 | 3 | 42 |
| A steady link: still shown on day 365 | 125/125 | 125/125 | 125/125 |
| A link that disappears: median days to drop it | 62 | 95 | **42** |
| …still shown on day 365 | 0/125 | 4/125 | 1/125 |

**Will the planned walk get done?** 98,524 scored opportunities from day 31. Brier score: lower is better, 0.25 is a coin toss.

| | Score |
|---|---|
| Frozen after the first 30 days | 0.254 |
| All history, equal weight | 0.228 |
| **New model** | **0.206** (18.7% lower error than frozen) |

- **Per group.** For people whose routine flipped from morning to evening, the new model scores 0.199 against 0.293
  frozen. For people whose routine never changed, plain all-history is slightly better (0.183 vs 0.186), and so it
  is for sparse loggers. We report this rather than hide it.
- **Calibration.** When it says 30–90% it is close to what happens. Its rare lowest guesses (under 1% of guesses)
  are too low: it says 17% and 33% happens.
- **Cost.** About 0.1 seconds of phone time per person per year of data, and about 21 KB stored. No server and no
  AI calls.

**Honest trade-off.** The new model finds a new link 2–3 times faster, and drops an old one faster. In exchange, one
no-link person carried a wrong flag for longer: 42 flagged days against 3. This is why it stays in shadow mode and
shows nothing as advice until a real pilot measures false alerts.

**Demonstration (PK0767, invented).** Run `node tools/yearstudy/demo-person.mjs <work-dir> PK0767`. Each checkpoint
uses only days up to that point:
- **Day 60:** a morning time first becomes offerable (13 of 16 mornings, 5 of 19 evenings).
- **Days 196–230:** after the routine flips on day 183, the offer stops.
- **Day 275:** an evening time becomes offerable (16 of 20 evenings, 6 of 25 mornings).
- **Day 196:** the family update goes only to the private "discuss with your doctor" list. Nothing in the plan
  changes.

## 4. What was not built (and why)

- **Family health history.** The app has no family-history feature yet. The study's design is sound: optional,
  "unknown", "none known" and "skipped" kept separate, and no inherited conditions assumed. It needs its own screen,
  plus privacy and clinical review. **Next priority.**
- **Server database, WHOOP, Oura and encryption at rest.** The model stays on the phone, which is the
  privacy-preserving default. Server tables and new device connections are separate projects.
- **More predictions.** Built: session and walk completion, and time-of-day offers. Cravings, cycle symptoms and
  disengagement are not built yet. Cycle patterns stay in the existing daily brain, which now cannot claim a lighter
  day it didn't give.
- **A real outcome loop.** "How your plan has evolved" records each plan change and whether a session was logged that
  day. It does not yet adjust the plan from those outcomes. That needs the shadow numbers from a real pilot first.

## 5. Before anything reaches real clients

1. Physio/clinical sign-off on the safety-rest behaviour and the emergency-stop change.
2. A privacy review of `S.pmodel` (what it stores, deletion, export), and a check of the Pakistan and UAE rules.
3. A consented pilot in shadow mode. Predictions are logged but never shown as advice. Compare them against the
   fixed rule with an outcome chosen in advance (for example, false-alert rate and withdrawals), and stop if the
   burden rises.
4. Only then turn on `suggest`, for time-of-day offers only, with confirm, decline, snooze and undo.

## 6. Tests

New:
- `tests/personal-model.test.mjs`: 37 checks.
- `tests/personal-model-ui.cjs`: 10 checks in a browser.
- `tests/yearstudy-safety.test.mjs`: 8 checks; fails on the old code, passes here.

Existing suites run on this branch: daybrain, simfix, review-1212, sim100, daybrain-ui and compat-check, all
passing. The full suite results are in the session report.
