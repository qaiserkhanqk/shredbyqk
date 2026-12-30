# Twin coordinator: rule register

Register version 1 · decision version 2 (`js/decision.js` `DECISION_VERSION`) · joined-up planning consent version 1 (`js/twin-consent.js` `PLAN_CONSENT_VERSION`) · 25 Dec 2026.

These are software rules about order, permission and safety routing. None is a clinical threshold. Clinical thresholds live with their departments and are listed in `REQUIREMENTS.md` with their sources.

Labels: **[J]** engineering judgement, no outside source. **[Q]** decided by QK, with the date. **[B]** required by the Digital Twin brief of 25 Dec 2026.

Reviewer, date and approval are left blank on purpose. Nobody has signed this register.

| ID | Rule | Where | Label | Test | Reviewer | Date |
|---|---|---|---|---|---|---|
| TC-01 | If the activity check does not answer, training, rehab starts, step challenges and plan changes are not offered. Help, logging, history and calm stay open. | `js/decision.js` `decide` (`unchecked`) | [B] | `tests/decision-v2.test.mjs`, `tools/twin-sim.mjs` urgent-first | | |
| TC-02 | An urgent finding in any department closes activity everywhere until it is cleared by the department or by a doctor's clearance. | `js/exercise-safety.js` `setUrgent`, `doctorHold` | [B] | `tests/urgent-sources.test.mjs` | | |
| TC-03 | The urgent record carries the department's short name, the time and the level. Never a value, marker or symptom. | `js/exercise-safety.js` `setUrgent` | [B] | `tests/urgent-sources.test.mjs` | | |
| TC-04 | A new urgent finding ends an earlier doctor's clearance. | `js/exercise-safety.js` `setUrgent` | [J] | `tests/urgent-sources.test.mjs` | | |
| TC-05 | Starting rehab is blocked by: no safety check, a doctor's hold, a safety stop, a medical hold, a rehab warning. A rest day or a poor check-in does not block rehab. | `js/decision.js` `REHAB_STOPS` | [J] | `tests/decision-v2.test.mjs` | | |
| TC-06 | A poor morning check-in is an offer, never a hold. | `js/activity-gate.js` (unchanged) | [Q] 22 Dec 2026 | `tests/activity-gate.test.mjs` | | |
| TC-07 | Only an action named in the list can be permitted. Unknown names are refused. | `js/decision.js` `can` | [B] | `tests/decision-v2.test.mjs` | | |
| TC-08 | Sleep, food, water and mood are not read for planning unless the member allowed that category. | `js/app.js` `joinedFacts`, `js/twin-coord.js` `collect` | [B] | `tests/twin-consent.test.mjs`, twin-sim consent-off | | |
| TC-09 | Cycle, pregnancy, blood results, blood pressure, Longevity, genes, skin, supplements, eyes and ears are never joined into planning, whatever is allowed. | `js/twin-consent.js` `NEVER_JOINED` | [B] and [Q] (privacy guards) | `tests/twin-consent.test.mjs`, `tests/lg-privacy.test.mjs` | | |
| TC-10 | Safety advice does not depend on the joined-up planning choice. | `js/twin-coord.js` `collect` (restrictions always pass) | [B] | twin-sim consent-off | | |
| TC-11 | The older "Review my body" consent (version 1, read-only) is never treated as a yes to joined-up planning. | `js/twin-consent.js` `permission` | [B] | `tests/twin-consent.test.mjs` | | |
| TC-12 | Turning joined-up planning off clears today's derived task list and any pending joined suggestion. It deletes no record. | `js/twin-consent.js` `withdraw` | [B] | `tests/twin-consent.test.mjs` | | |
| TC-13 | A missing input stays missing. It is never read as zero and never as "fine". A missing food log is not a missed meal. | `js/twin-adapters.js` | [B] | `tests/twin-adapters.test.mjs`, twin-sim missing-not-zero | | |
| TC-14 | A hand-in for another member, from the future, or past its expiry is refused and changes nothing. | `js/twin-coord.js` `contribution`, `collect` | [B] | `tests/twin-coord.test.mjs`, twin-sim other-subject | | |
| TC-15 | The same facts in any order give the same decision. | `js/twin-coord.js` `collect` (sorted), `js/decision.js` hash | [B] | twin-sim order-free | | |
| TC-16 | Reading the decision or any view writes nothing. | `js/decision.js` `decide`, views | [B] | twin-sim read-only | | |
| TC-17 | A task is completed only by its own department's record. A tap in the Twin cannot complete it. | `js/twin-coord.js` `transition`, `planTasks` | [B] | `tests/twin-coord.test.mjs` | | |
| TC-18 | A task whose action is blocked is never offered as the next step and has no Open button. | `js/twin-coord.js` `rank`, `js/twin-home.js` | [B] | `tests/twin-home.test.mjs`, `tests/twin-home-ui.cjs` | | |
| TC-19 | The check-in question is not asked while training is off, or once the session has started. | `js/twin-adapters.js` | [J] | `tests/twin-adapters.test.mjs` | | |
| TC-20 | A today-only change can be accepted once. A preview cannot be accepted after a restriction, a plan edit, a coach lock, another account or midnight. | `js/decision.js` `applyTime` | [B] | `tests/decision.test.mjs`, twin-sim stale-cannot-commit, one-effect | | |
| TC-21 | The dispatcher runs only registered operations with valid arguments, once per key, with a time limit, bounded retries and no loops. A late answer for an old revision is dropped. | `js/twin-coord.js` `makeDispatcher` | [B] | `tests/twin-coord.test.mjs` | | |
| TC-22 | The coach sees the two session lengths for today and who chose them. Never a reason, a restriction or a department. | `js/decision.js` `forCoach` | [Q] (conditions not sent to coach) | `tests/privacy-payloads.test.mjs`, twin-sim coach-allowlist | | |
| TC-23 | Rewards, challenges, leaderboard tips and notifications never decide readiness. When anything is unknown they do not promote activity. | `js/decision.js` `forShared` | [B] | `tests/decision-v2.test.mjs` | | |
| TC-24 | A stretch class and a voice-guided set ask the hard stops at the tap. | `js/app.js` `startClass`, `startGuided` | [J] | browser check pending (see `PROGRESS.md`) | | |
| TC-25 | Talk does not offer to change today's session while training is off. | `js/app.js` `initTalk` `changePlan` | [J] | browser check pending | | |
| TC-26 | The weekly twin suggestion speaks of "planned sessions" only to a member who has a plan. | `js/twin/lab-core.js` `coordinated` | [B] | `tests/tw-twin-regressions.test.mjs` | | |
| TC-27 | No score, percentage, risk colour, organ or hormone claim appears on the "Why today?" sheet. | `js/twin-home.js` | [B] | `tests/twin-home.test.mjs` | | |
| TC-28 | 29 Dec 2026: a private page (Cycle, blood results, Longevity, genes, skin and hair) may send the Twin one result word when the member ticks that page. TC-09 stands for every detail. An earlier choice never counts as a yes. Pregnancy is never sent. | `js/twin-consent.js` `RESULT_CATEGORIES`, `js/dept-verdicts.js` | [Q] 29 Dec 2026 ("Yes, result only") | `tests/twin-consent.test.mjs`, `tests/twin-supervise.test.mjs` | | |

## Changing a rule

1. Change the code and its test in one commit.
2. Raise `DECISION_VERSION` when the meaning of a stored decision changes; raise `PLAN_CONSENT_VERSION` when what joined-up planning may use widens (members are then asked again).
3. Add a row here; do not edit an old row's meaning.
4. Run `node tools/twin-sim.mjs` in both time zones and keep the two result files.
