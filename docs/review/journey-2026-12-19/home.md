# Home and journey layout — client-journey brief §2 and Pass B (19 Dec 2026)

Branch `claude/j-home` (worktree `.claude/worktrees/j-home`), based on `claude/journey-1219` at 22d27c26 (sw.js CACHE
v307, not bumped). Layout and rendering only: the decision of what Home offers still comes from the existing selectors
(`today.js`, `todaycard.js`, `homeplan.js`, `activity-gate.js`), which the j-plan helper owns. Synthetic people only.

## What a client sees now

Home, top to bottom: the daily name of Allah (when on) → the date and greeting (compact) → **one** current action with
its time or amount, Start/Resume/Undo and Change in reach → a compact strip of up to three measures that have data (a new
client gets one invitation instead of eight empty rings) with **All scores** (the eight tiles and their explanations,
unchanged) and **My standing** (on request) one tap away → everything else as before (the "More for today" fold is
unchanged). Five tabs, Home in the middle, the Training calendar, quick start without an account and Cycle direct
access are unchanged.

## Findings

| # | Finding | Reproduced? | Before | Fix | After | Test |
|---|---|---|---|---|---|---|
| H1 | Home led with eight score rings and My standing before the one action; at 375×667 the action's button sat under the tab bar | Yes (before shots, `home-logs/home-journey-ui-before.txt`) | Order faith, scores, standing, action; Start at y=648, tab bar at 568 | `index.html` order; `js/scoreview.js` compact strip + All scores + My standing on request; `js/homestrip.js` | Order faith, date, action, strip; Start above the bar at 320×568, 375×667, 390×844, 430×932 | `tests/home-journey-ui.cjs` S, F1g; `tests/home-final-ui.cjs` A2–A3, F |
| H2 | New client saw empty rings and "Not ranked · Join through your coach" | Yes | 8 rings of "–", standing card on the first screen | Strip shows only measures with data; invitation otherwise; standing behind a link | "Your measures appear here after your first session, meal or check-in." Once something is logged but no measure has enough data yet: "Not enough records yet for a measure. All scores says what each one needs." | F1e, F1f, `tests/home-strip.test.mjs` 1a–1h |
| H3 | Quick-start strength showed the minute chips again on Home (a second duration prompt) | Yes | 5/10/20/30 chips on the card | Minutes behind **Change** | "20-minute strength session" · Start · Change · Undo | F1c, F1d, F1i, F1k |
| H4 | 10 minutes of strength cannot read "10-minute strength session" honestly | Yes | "won't fit 10 minutes" | Kept: the safe floor (~13 min with warm-up and main lifts) is the session planner's rule, not Home's | Honest line + the 10-minute walk alternative | F1b (accepts either); open item for j-plan / QK |
| H5 | Interrupted workout read "You have a workout in progress." with no position | Yes | "Continue workout" | `js/homeview.js` from logged sets (`wlOpen`) | "Continue set 3 of 4" · Resume, no competing start | F2a–F2d, `home-strip` 2a–2b |
| H6 | An accepted rest day still showed today's workout and Start | Yes | "Shred Circuit: Full body A, about 81 min." | Home reads the accepted change (`S.planChange`) and the plan's next training day | "Rest today. Your next session is Saturday." · Undo (Undo runs the existing undo) | F3a–F3d, 2c–2d |
| H7 | A logged lunch with no calorie target still produced "Nothing logged yet today" | Yes (F6 during the run) | `mealsToday` came only from `foodLeftToday()`, null without a target | `food.js mealsLoggedToday()` feeds the same selector input | No empty-diary claim | F4d, F6b |
| H8 | Quiet break card wording | Yes | "A quiet break: 5 minutes of slow breathing." | `homeview.quickLine` | "5 minutes of calm" · Start | F4b–F4c |
| H9 | Day done: no clear stopping point | Yes (F6) | "Today's session is done. Nice work." · See my week | `homeview.todayView` | "Your plan for today is complete." · View progress; the verified count stays as the one win | F6b–F6d |
| H10 | A hold or flag still showed points, standing and routine checks lower on Home | Partly (selectors already keep the workout off) | Standing/wins/weigh-in reachable on a hold day | `#today[data-restricted]` hides standing, points, Did you train?, workout and weigh-in cards | Only the reviewed hold message and its action | F5a–F5c |
| R1 | No receipt after an action | Yes | Home simply moved on | `js/receipt.js` + `renderReceipt` | "<Meal> saved · …" · Edit · Undo · Done; one verified fact; failed save → "not saved on this phone yet" · Retry (the meal stays in memory) | R1–R7, 3a–3h |
| T1 | Two support entries; the floating #chatFab covered the Mind tab at 375×667 and 320×568 (UXA-ED0595, UXA-1B2135) | Yes (ledger) | Talk to QK + floating Muhammad button | Talk screen gains Muhammad (labelled "the app's automated assistant, not a person", type or talk) and a separate "From your coach" card; #chatFab hidden by CSS switch | One entry on every main screen, ≥44 px, not covered; Mind tab clear; in-app routes still open Muhammad | `tests/talk-entry-ui.cjs` |
| T2 | Focus style on #talkBtn / #chatFab flagged (UXA-783ED3, UXA-37F982) | No — the `:focus-visible` rule already existed; the ledger likely judged without keyboard focus | — | none needed; #chatFab is no longer shown | Keyboard focus on Talk to QK shows a 2 px ring | talk-entry "focus ring" |
| A1 | Try something now offered Strength, Quiet, Movement; meal was a secondary "Log one meal instead" | Yes | Ghost button below | Fourth equal choice "Log a meal" (same id and handler) | Opens Nutrition on Search; no camera opens by itself; no body data asked; guest path works without an account | talk-entry "Try something now" |
| A2 | Snap is not visible after Log a meal in the test build | Yes | — | Not changed: Snap needs the photo service **and** a confirmed adult (`applyPhotoGate`) | Search leads where Snap is gated | noted in the test |
| P1 | Build my plan takes 11 taps before the first action | Yes | 11 taps (physical route, `tests/lib/signup.cjs`) | Short path behind launch switch `shortPlan` (**off by default**): About you → goal → Lifestyle (keeps the limitation question) → training → editable preview; body data, food targets, extras and bloods asked later | **7 taps** | `tests/plan-short-path-ui.cjs` |

## Real tap counts (`tests/lib/signup.cjs`, physical route, only the taps the route needs)

| Path | Taps to Home | Screens |
|---|---|---|
| Full sign-up (shipped default) | **11** | Start, About you, Body, Goal area, Lifestyle, Goal + training, Food, Extras, Bloods, Plan preview |
| Short path (`shortPlan` on) | **7** | Start, About you, Goal area, Lifestyle, Goal + training, Plan preview |
| Try something now → Strength → 20 min | 3 to a Start button on Home (unchanged) | Welcome, choice, minutes |

## Files changed

`index.html`, `css/styles.css`, `sw.js` (SHELL: `js/homestrip.js`, `js/homeview.js`, `js/receipt.js`; CACHE not bumped),
`js/app.js` (small, local: `renderTodayCard` wording adapter, `renderReceipt`, `saveOk`, Talk context, tour step),
`js/scoreview.js`, `js/quickstart-ui.js`, `js/food.js` (`mealsLoggedToday`, `removeLogged`), `js/chatui.js`
(`openAssistant`, dot on Talk to QK), `js/talk-ui.js`, `js/launch-flags.js` (`shortPlan: false`), new `js/homestrip.js`,
`js/homeview.js`, `js/receipt.js`.
Tests: new `tests/home-journey-ui.cjs`, `tests/talk-entry-ui.cjs`, `tests/plan-short-path-ui.cjs`,
`tests/home-strip.test.mjs`; `tests/lib/signup.cjs` (returns its tap count, `short` option); dated "19 Dec 2026"
updates to deliberate behaviour changes in `home-order.test.mjs`, `home-final-ui.cjs`, `todaycard-ui.cjs`,
`walk-wins-ui.cjs`, `first-screens.cjs`, `care-ui.cjs`, `helpnow-ui.cjs`, `hear-ui.cjs`, `food.e2e.cjs`,
`cloud-e2e.cjs`, `qk-firstlaunch.cjs`, `plan-acceptance.cjs`, `ux-journeys-1218.cjs`, `tests/ios/run-iphone.mjs`.
No safety assertion was weakened; tile, panel, focus, navigation and a11y checks are kept and still run.

Migrations: none.

## Screenshots

`shots/before/` (v307, before any change) and `shots/after/` (this branch): F1–F6 fixtures, receipt (R1, R2 failed
save), All scores open, and Home at 320×568, 375×667, 390×844, 430×932, 200% text and RTL.

## Tests run (20 Dec 2026, this branch)

| Test | Result |
|---|---|
| `QK-Client-Journey-Checks.mjs` Asia/Dubai and Asia/Karachi | 28 checks · 3 pass · 25 gaps in both, line for line the same as the v307 baseline (controls 26–28 pass; the gaps belong to the selector and safety helpers) |
| `tests/home-strip.test.mjs` Dubai and Karachi | 27/27 each |
| `tests/home-order.test.mjs` Dubai and Karachi | 45/45 each |
| `tests/home-journey-ui.cjs` (F1–F6, receipt, four sizes, 200% text, RTL) | 63/63 |
| `tests/talk-entry-ui.cjs` | 38/38 |
| `tests/plan-short-path-ui.cjs` | 11/11 (full 11 taps, short 7) |
| `home-final-ui` 56/56, `todaycard-ui`, `walk-wins-ui` 14/14, `ux-fold-ui` 21/21, `home-context`, `home-first-screen`, `ux-nav`, `entry-links`, `acq-decisions`, `first-screens`, `care-ui`, `helpnow-ui`, `hear-ui`, `qk-firstlaunch` 21/21, `plan-acceptance`, `ux-journeys-1218`, `food.e2e` | all pass |
| `tests/e2e.cjs` | 302 checks pass with none failing up to the quick-log section, then the file outruns the 10-minute command limit on this shared machine (the v307 base also stopped at 320 passing checks for the same reason). Two earlier runs lost the browser page mid-run while other agents' tests were running; a rerun of the same section passed. The tail of `e2e.cjs` was not reached on either branch. |

## Not done or not verified

- 10 minutes of strength: the session planner's safe floor (~13 min) means Home says "won't fit" instead of
  "10-minute strength session". Shortening the session is a training-rule decision (j-plan / QK), not layout.
- The selector asks for a due weigh-in before "done" (`todaycard.pick`); F6 seeds a weigh-in to show the complete state.
  Whether a weekly weigh-in should wait until tomorrow on a complete day is for j-plan / QK.
- An ill day seeded into `S.dayBrain.days[key].ill` is overwritten when the day brain recomputes on load; F5 uses a hold
  day (`S.holdDays`) instead. The ill-day path should be checked by j-plan with a real check-in.
- `shortPlan` ships **off**: it changes onboarding for everyone, and Cycle's private offer, sleep/stress and the bloods
  invitation then appear later instead of at sign-up. QK decides.
- Receipt covers meals (the brief's example). Workouts, check-ins and calm sessions keep their existing confirmations.
- `#chatFab` is hidden, not deleted: `barrier-ui.js`, `bloodsplan-ui.js`, `changed-ui.js` and `moodui.js` still open
  Muhammad by clicking it. Moving them to `openAssistant()` is a small follow-up.
- `tests/cloud-e2e.cjs` and `tests/ios/run-iphone.mjs` were updated but not run (need the server / a phone).
- Coverage ledger "352 controls under 44 px": only Home's action, strip, links and Talk to QK were brought to 44 px here.

## Needs QK / physio / clinician / real phone

- QK: turn `shortPlan` on (or not); the strip's goal-to-measure order [J]; the 20-minute receipt window [J].
- Real phone: Talk to QK with VoiceOver; "Talk out loud" from the Talk screen (hold-to-talk on the old button is gone).
