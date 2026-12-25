# The Twin as coordinator: developer map

Branch `claude/twin-coordinator`, cut from `claude/five-star` at `bcd79a8c` (service worker v332). 25 Dec 2026.
Written while implementing. Each row was read in the code, not assumed.

## The flow

member event → permission and source checks → department contributions → the safety gate → one decision → permitted tasks and views → the owning department's own record → a new decision.

| Step | Where | What it does |
|---|---|---|
| Facts for today | `js/app.js` `decisionFacts()`, `joinedFacts()`, `homeCandidate()` | Gathers plain facts from stores. No screen state. |
| Restrictions | `js/activity-gate.js` `activityGate()` | The one answer on activity for a day. Only ever restricts. |
| Urgent findings | `js/exercise-safety.js` `setUrgent / clearUrgent / urgentOpen` | A department records "an urgent finding is open". Name of the department, time and level only. |
| Contributions (contract A) | `js/twin-adapters.js` `contributions()` → `js/twin-coord.js` `contribution()`, `collect()` | Validates each department's hand-in. Refuses another member's, a future or expired one, and anything not permitted. |
| Permission | `js/twin-consent.js` `permission()`, `grant()`, `withdraw()` | The separate, versioned, per-category choice for joined-up planning. |
| Decision (contract B) | `js/decision.js` `decide()`, `remember()`, `can()` | One dated, versioned record per member and day. Version 2. |
| Tasks (contract C) | `js/twin-coord.js` `planTasks()`, `reconcile()`, `transition()`, `rank()`; `js/decision.js` `answerTask()` | Today's list by department, with valid moves only. |
| Dispatcher | `js/twin-coord.js` `makeDispatcher()` | Sends a task to its department: registered operations, validated arguments, bounded retries, timeout, no duplicates, no loops, late answers dropped. |
| Views | `js/decision.js` `forHome`, `forTalk`, `forTwin`, `forWhy`, `forShared`, `forCoach` | The same record, filtered for who is looking. |
| The member's screen | `js/twin-home.js` ("Why today?"), `js/decision-ui.js` (minutes sheet) | Draws the record. Asks `can()` again at every tap. |

## What changed in the old flow, and why

| Old behaviour (v332) | Where | Now |
|---|---|---|
| Home's drawn card (`lastCard`) was an input of the decision, so the answer depended on which screen was drawn last. | `js/app.js` `renderTodayCard0` wrote `lastCard`; `decisionFacts` read it | `homeCandidate()` works the next step out from facts. Home and the decision both read it. `lastCard` is removed. The weigh-in is asked of `weighInToday()`, not of the page. |
| A missing gate (`gateNow()` returned `null` after an error) meant "exercise allowed". | `js/decision.js` `decide`: `exerciseOff = gate ? !gate.exercise : false`; `timeProposal`, `invalidate` | No gate → reason `unchecked`: exercise, rehab start, step challenge and plan changes are blocked; help, logging, history and calm stay. `HARD_STOPS` in `js/app.js` includes `unchecked`. |
| Rehab was one generic "care" action, never blocked. | `js/decision.js` `ACTIONS.rehab` | `rehab` (open the page) stays care. New `start-rehab` is blocked by `REHAB_STOPS` (`unchecked`, `doctor`, `safety-stop`, `medical`, `warning`). New `step-challenge` follows `gate.steps`. |
| `action in ACTIONS` accepted inherited names such as `constructor`. | `js/decision.js` `can()` | Own-property check. Found by `tests/decision-v2.test.mjs`. |
| A stretch class and the voice-guided set started with no hold check. | `js/app.js` `startClass`, `startGuided` | `hardStopGuard()` and `holdGuard()` at the tap. |
| The weekly twin suggestion said "planned sessions" to someone with no plan. | `js/twin/lab-core.js` `coordinated` | `plan` (true / false / unknown) is passed from `twinHost.plan()`. |
| Each tap on the weekly twin choice added a row. | `js/twin/twin-ui.js` `onRespond` | One operation key per suggestion (`responseOpId`). |
| The live sleep route kept 55 nights, so the 90-day and 365-day views were withheld. | `js/twin/host.js` `sleepRows` | The source in use is chosen from the last 55 days; that source's nights reach back 730 days. Nothing is filled in. |

Writers kept on purpose: `js/barrier.js` `applyToday / undoToday` and `js/plan-ledger.js` remain the only writers of a today-only change; `js/decision.js` `applyTime` calls them. `js/brain-today.js` still decides the day plan and `js/activity-gate.js` still owns restrictions. No second engine was added.

## Departments

"Own facts" need no cross-department permission. "Joined-up" facts are refused unless the member allowed that category. "Private" departments never send a value; they can only close activity through the gate.

| Department | Entry points read | What it hands in | Permission | Actions it owns | Safety route | Test | Fallback when absent |
|---|---|---|---|---|---|---|---|
| Training | `programDay()`, `dayItemsRaw()`, `obLiveWorkout()` | Session planned / in progress / done, minutes | Own | `start-workout`, `next-set`, `shorter-today`, `move-today` | Gate | `tests/twin-adapters.test.mjs`, `tests/decision-v2.test.mjs` | "No gym session planned today" |
| Running | `runMod.runningDays()` via `alsoToday()` | Run planned / done | Own | `start-workout` | Gate | `tests/decision-also.test.mjs` | Nothing sent |
| Rehab | `S.rehab.active`, `COND` via `alsoToday()` | Rehab planned / done | Own | `start-rehab`, `rehab` | Gate reasons `safety-stop`, `medical`, `warning`; `js/rehab-flow.js` `syncJointUrgent` → `setUrgent('joint')`; `rehabStopGuard()` asks `start-rehab` at the tap | `tests/decision-v2.test.mjs`, `tests/tw-rehab.test.mjs` | Nothing sent |
| Check-in | `todayCheck()`, `dayBrainUI.current()` | Answered, or one question while it can still shape the session; day-plan changes as a fact | Own | `check-in` | Day-plan hold reaches the gate as `hold` | `tests/twin-adapters.test.mjs` | "No check-in today" |
| Coach | `brain.locked` | "Your coach set today's session" | Own | none (a lock blocks `shorter-today`, `move-today`) | A lock never forces activity | `tests/decision.test.mjs` | Nothing sent |
| Your time | `S.opps.ex[day]` | Minutes chosen today | Own | `shorter-today` | n/a | `tests/decision-time.cjs` | Nothing sent |
| Sleep | `DIN.sleepByWakeDay()` | Last night, source and quality, or "no sleep recorded" | Joined-up (`sleep`) | none | none | `tests/twin-adapters.test.mjs`, `tests/twin-home-ui.cjs` | Not read at all without permission |
| Food and water | `mealsLoggedToday()` | Meals logged, or "nothing logged (not a missed meal)" | Joined-up (`food`) | `log-food` | none | same | Not read without permission |
| Mind | `DIN.moodByDay()` | "You rated your mood today" (never the rating in a shared view) | Joined-up (`mind`) | `calm`, `talk`, `help` | Crisis routing is its own path (requirement 09) | same | Not read without permission |
| Blood results | none read by the Twin | nothing | Private | none | `js/bloodsplan.js` `syncBloodsUrgent` → `setUrgent('bloods')`; kidney review `syncRenalReview` | `tests/tw-bloods-urgent.test.mjs`, `tests/tw-kidney-vitd.test.mjs` | Absent |
| Blood pressure / Longevity | none read by the Twin (privacy guard `tests/lg-privacy.test.mjs`) | nothing | Private | none | `js/lg-model.js` `syncBpUrgent` → `setUrgent('bp')` (re-read at start through `js/longevity-ui.js`); Longevity symptom flags via `doctorHold()` | `tests/tw-bp.test.mjs` | Absent |
| Cycle, pregnancy | none read by the Twin | nothing | Private | none | `js/maternal-urgent.js` `syncMaternalUrgent` → `setUrgent('maternal')` | `tests/tw-maternal.test.mjs`, `tests/tw-lifestage.test.mjs` | Absent |
| Genes, skin and hair, supplements | none read by the Twin | nothing | Private | none | none | requirements 16, 18 | Absent |
| Eyes and ears | none read by the Twin | nothing | Private | none | `js/senses.js` `syncSensesUrgent` → `setUrgent('senses')` | `tests/tw-senses.test.mjs` | Absent |
| Rewards, leaderboard, challenges, notifications | read `forShared()` or `activityGate()` | consume only | n/a | none: they never decide readiness | "promote: false" when anything is unknown | `tests/decision-v2.test.mjs`, `tests/activity-gate.test.mjs` | Do not promote |
| Watch | not present in this build (no watch target in `ios/`) | n/a | n/a | n/a | n/a | n/a | Recorded as absent |
| Community, fasting schedules, environment | not wired to the Twin in this build | n/a | n/a | n/a | n/a | n/a | Recorded as absent |

## Start-up

Each department that can hold an urgent finding re-reads its own record once when the app opens (`js/app.js`, just before `TWH.initTwinHome`): joint, eyes and ears, maternal, bloods, kidney review, and blood pressure (through Longevity's own module, 1.2 seconds after start, because only Longevity's modules may read Longevity data). One failing does not stop the others.

## Privacy boundaries kept

- `tests/lg-privacy.test.mjs`: only the Longevity modules and `js/exercise-safety.js` read `S.lg`. The Twin files do not.
- `tests/privacy-payloads.test.mjs`: health data stays on the phone. `forCoach()` is an allowlist of five keys.
- The urgent record holds `{ at, level }` under the department's short name. It never holds a value, a marker or a symptom. The general hold line names nothing.
- The existing "Review my body" consent (version 1, read-only) is never read as a yes to joined-up planning.

## Roll-back

- The safety changes (fail-closed gate, rehab and step actions, urgent record, start guards) are not behind a switch, on purpose.
- "Why today?" is one button (`#tcWhyToday` in `index.html`) and one module (`js/twin-home.js`). Removing the button hides the screen; the decision is unaffected.
- Joined-up planning is off for everyone until they choose. `TWC.withdraw()` clears derived state only.
- To return to v332 entirely: check out `claude/five-star` at `bcd79a8c`. Stored `S.decision.tasks`, `S.twin.plan` and `S.profile.exSafety.urgent` are ignored by v332 code and harmless.
