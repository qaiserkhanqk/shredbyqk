# Digital Twin brief: progress

Branch `claude/twin-coordinator`, cut from `claude/five-star` at `bcd79a8c` (v332). Cache is now v333. Not pushed. Not installed. Synthetic data only.

Status words: **done** (built and its test passes), **partly** (built, a named part is open), **waiting** (depends on something named), **not started**.

## Containment and the shared decision

| Item | Status | Evidence |
|---|---|---|
| Kit baseline on v332, both time zones | done | every audited fault reproduced before any change |
| One urgent-finding record any department can raise | done | `tests/urgent-sources.test.mjs` |
| Decision fails closed when the safety check is missing | done | `tests/decision-v2.test.mjs` |
| Rehab start and step challenges are their own actions | done | `tests/decision-v2.test.mjs` |
| Home no longer feeds the decision from the drawn page | done | `homeCandidate()`; `tests/home-first-screen.cjs` |
| Contract A (department hand-ins), B (decision), C (tasks) | done | `tests/twin-coord.test.mjs`, `tests/twin-adapters.test.mjs` |
| Dispatcher | done for opening a task's screen | `tests/twin-home.test.mjs` (double tap, unknown operation, another member, a restriction that arrived later); no state-changing operation is registered, on purpose: departments keep writing their own records |
| Joined-up planning choice, per category, versioned, off by default | done | `tests/twin-consent.test.mjs` |
| "Why today?" on Home | done | `tests/twin-home.test.mjs`, `tests/twin-home-ui.cjs` (both time zones) |
| Urdu for all new wording | done | `tests/ur-coverage.test.mjs` |
| Class start and voice-guided set ask the hard stops | done | `tests/twin-consistency.cjs` (a class starts on an ordinary day and does not with an urgent finding) |
| Talk asks the decision before a plan change | done | `tests/twin-consistency.cjs` |
| Leaderboard and reminders follow an urgent finding | done | `tests/tw-shared-surfaces.test.mjs` (they already read the same gate; now proved for all five sources) |
| Rehab start paths ask `start-rehab` at the tap | done | `rehabStopGuard()` in `js/app.js`; `tests/rehab-flow-ui.cjs` |
| Weekly twin suggestion reconciled with the daily decision | partly | it reads the gate and the plan; it does not read today's task list |
| Cache invalidation on account switch, withdrawal, midnight | partly | withdrawal and midnight are in the decision's hash; account switch relies on the stored member id, with no separate test |
| Seeded 100,000-scenario run, 15 rules, both time zones | done | `tools/twin-sim.mjs`, `sim-100k-Dubai.json`, `sim-100k-Karachi.json`; six planted faults were each caught |
| Cross-screen consistency test | done | `tests/twin-consistency.cjs` (both time zones) |

## The 20 repairs

| # | Requirement | Owner | Status |
|---|---|---|---|
| 01 to 04 | Bloods, blood pressure, supplements, kidney and vitamin D | `claude/tw-labs` | merged; see `REQUIREMENTS.md` |
| 05 to 08, 19 | Life stages, maternal warnings, hormones, consent and calories, period estimates | `claude/tw-stage` | merged; see `REQUIREMENTS.md` |
| 09, 10, 14, 15 | Crisis routing, exercise and age, energy availability, sleep / HRV / cognition | `claude/tw-mind` | merged; see `REQUIREMENTS.md` |
| 11, 12, 13, 16, 20 | Rehab hot joint, camera, loading, skin, eyes / ears / family | `claude/tw-move` | merged; see `REQUIREMENTS.md` |
| 17 | Twin regressions (G02b, G07, G14) | this chat | done: `tests/tw-twin-regressions.test.mjs`, `tests/master12-g-twin.test.mjs` 32 pass, 0 gap |
| 18 | Longevity and genetics preservation | this chat | done: `tests/tw-req18-preserve.test.mjs`. DNA carries weight 0 in every score (`js/specialist.js`). The day planner's optional DNA weighting (about 30% falling to about 10% by week 12, `js/brain-signals.js`) is labelled a judgement, is off unless chosen, and sits in the lowest rule tier, below every safety rule |

## Documents

All written: `FOUNDER-REPORT.md`, `REQUIREMENTS.md`, `CLINICIAN-QUEUE.md`, `RULE-REGISTER.md`, `DEVELOPER-MAP.md`, `VALIDATION-PLAN.md`.

## Verification

- Full unit suite: Dubai 716 of 716; Karachi 713 of 716 (two Dubai-only by design; one speed check failed under load and passes when run alone on a quiet machine).
- Full browser suite: 182 of 188 first time; five corrected and passing on rerun; `tests/e2e.cjs` passed in full (378 checks) when run alone on a quiet machine.
- Kit probes after the merge: no audited fault reproduces, both time zones. Science checks: 13 OK, 1 review (explained in `REQUIREMENTS.md`).
- No clinician has reviewed anything here. No register is filled.
