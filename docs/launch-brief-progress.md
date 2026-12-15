# Launch brief (QK Health final build prompt): progress

Started 15 December 2026 on branch `claude/qk-health-update`, from `claude/integrate` at `2de4584` (cache v257).
This file is the resume point if a session ends. Newest work at the bottom of each section.

Rules followed throughout: no deploy, no push, no messages sent, no real health records, no unvalidated logic
switched on. Five tabs and route ids unchanged. Touch targets 44 px. Tests are never relaxed to hide a conflict:
an assertion changes only where the brief deliberately changes behaviour, with a dated note in the test.

## B1 defects from the audit

| Item | State | Where |
|---|---|---|
| Beginner final load cap (10/15/20 kg went to 12.5/17.5/22.5) | Fixed, test added | `js/progression.js`, `tests/qk-1215-progression.test.mjs` (commit `cd42a9c`) |
| Uncertain meals still offering a calorie cut | Fixed, test added | `js/adapt.js`, `js/food.js`, `tests/food-5of5.test.mjs` (`cd42a9c`) |
| Pregnancy and urgent holds taking effect at once | Fixed in the app: pregnancy from the skin questions and the cycle life-stage answer now reaches the safety rule; the 10-minute cache refreshes when any safety answer changes | `js/brain-signals.js`, `js/brain-today-ui.js`, `tests/qk-1215-safety-now.test.mjs` (`cd42a9c`) |
| Re-tracing the 10 urgent-bloods cases in the 3-year study | Not done | QK said not to re-run the 100k study; the study tooling (`tools/study3y/plugins.mjs`) is unchanged |

## Screens

| Part of the brief | State | Commit |
|---|---|---|
| Sign-up plan step under 40 words (was 98) | Done: today's plan in view; week, reasons, other plans, day picker and extras under one "Your week" fold | `b55b352` |
| §04 Training order: date and Today, the week, the day's workout/steps/calories, today's workout and Start, then the programme; check tools under "More training tools" | Done, `tests/train-layout-1215.cjs` (390×844 and 320×568) | `1a79dc6` |
| §05 Nutrition: date and progress, My diet plan (next meal, Ate it with Undo, Swap, other meals with status), My supplements inline (Taken, Skip, time, Undo), then logging, the food log, water and steps, and the rest | Done, `tests/nutrition-layout-1215.cjs` | `a2da68b` |
| §03 Role visibility through one shared decision (`js/trainmode.js` eligibility): stale "sport", old sign-up area or old athlete plan never beats a later opt-out | Done, `tests/trainmode.test.mjs`, `tests/roles-1215.cjs` | `a2da68b` |
| §06 Longevity items 1–3: Your next step (reason, Not now), What changed (≤2, period, freshness, source), Your health records | Done, `tests/lghome.test.mjs`, `tests/longevity-layout-1215.cjs` | `668ffc4` |
| Offline shell includes the new module; cache v258 | Done | `3587ae8` |

| §06 Mind: one tab, "Mental Health" and "Brain Optimisation", last choice remembered on this phone; Help now, Peace and Quran above both | Done, `tests/mind-choice-1215.cjs` | `5ae806b` |
| §06 Brain Optimisation: today's practice (purpose, duration, Start/Continue), programme and next session, practice library, history and habit score last; "Done for today" with one result | Done, same test | `5ae806b` |
| §07 Check-in "How are you feeling?" with Skip and "I need support"; unsafe mood notes and journal entries bring help on the spot (no one told); care card claims coach visibility only with opt-in | Done, `tests/mind-checkin-1215.cjs` | `e4d0c2c` |
| §07 Shadow evaluation tooling: person split, chronological, equal burden, unknown ≠ negative, subgroup tables; proposed rule off; thresholds null | Done, `tools/mind-shadow-eval.mjs`, `tests/mind-shadow.test.mjs`, `docs/mind/shadow-evaluation-protocol.md` | `e4d0c2c` |
| §08 Grey-card calibration package: owner guide, collection sheet, data dictionary, quality checks with retake reasons, private analysis (sips, temp files deleted), versioned report, rollback; never edits NOISE_SD | Done, `tools/greycard-analyse.mjs`, `tests/greycard*.test.mjs`, `docs/skin/greycard-calibration.md` | `e904889` |
| §09 Repeated friction: one optional "What got in the way?", one proposed change, Accept/Undo, Not now, Don't ask again | Done, `tests/barrier.test.mjs`, `tests/retention-1215.cjs` | `ef4de9e` |
| §10 Scorecard: locked 20-criterion matrix for 23 departments, scoring rules, report | Done, `tools/scorecard.mjs`, `docs/launch/scorecard.md` | `be30ba5` |

## Not done (and why)

| Part | Why |
|---|---|
| §06 Longevity item 4: coordinated insulin-resistance / inflammation review | Needs a clinician-reviewed rule; nothing to switch on |
| §07 Real evaluation of prompt rules | Needs reviewer-set thresholds and opt-in labels from real people |
| §08 Real calibration | Needs QK's grey-card photos (guide in `docs/skin/greycard-calibration.md`); skin/hair validation needs consented photos and a dermatologist reference |
| §09 Week 1, weeks 2–4, 5–12, long break, goal achieved | Not checked against the brief's wording in this pass; pending in the scorecard |
| §09 Human acceptance tasks (Pakistan, UAE) | Needs real participants; the developer can't be the tester |
| Home screen order | Not changed in this pass |
| Scorecard | Every department is blocked: most criteria need people, devices or specialist review |

## Longevity route map (§06)

The grid of equal tiles becomes three parts: Your next step, What changed (at most two), Your health records.
Every earlier destination stays reachable from a labelled row:

| Row | Opens (screen id) | Was |
|---|---|---|
| Heart and recovery | `vitals` (Body check: resting pulse, HRV) | Heart tile |
| Blood work and metabolic health | `bloods` | Blood results tile |
| Cycle (when it applies) | `cycle` | Home card only |
| Family history (adults) | `family` | Family history tile |
| Genes (information only, greyed, never a button) | none | Genes tile, kept after Family history at QK's request (13 Dec) |
| Skin | `skin` | Skin tile |
| Hair | `hair` | Hair tile |
| Fitness age | `fitage` | Fitness age tile, and the settings link under it |
| Body composition | `bodycomp` | Body composition tile |

The brief names a "sleep and recovery" row. The Body check screen holds pulse and HRV, not sleep, so the row is called
"Heart and recovery". Sleep itself is logged in the morning check-in on Home; there is no sleep record screen yet.
The brief's coordinated insulin-resistance / inflammation review (§06 item 4) needs a clinician-reviewed rule that the
app does not have, so it is not built and nothing is switched on.

## Measured, not claimed

- Nutrition at 390×844 with a four-meal plan and six saved supplements: the first supplement (with its dose warning
  in full) ends about 5 px above the fixed tab bar. Larger text sizes or Urdu will push it below; the warning is never
  shortened to fit.
- Nothing here was tested on a physical phone yet.
