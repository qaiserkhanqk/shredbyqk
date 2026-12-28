# UX audit 18 Dec 2026: daily journeys (helper ux-journeys)

Branch `claude/ux-journeys`, cut from `6d018ef4`. Stage 3 of the brief (daily journeys) and the placement rows for
the header, onboarding, Home, Training, workout, rehab entry, Me (account control) and retention.

Everything below was measured in Chromium (Playwright) with synthetic members, a fixed clock (Wed 16 Dec 2026,
14:00 Dubai) and every remote call stubbed. No phone, VoiceOver, camera or watch was used: nothing here is a device
result.

## How it was measured

- `tests/ux-journeys-1218.cjs` (new, in `test:e2e`) with helpers in `tests/lib/journeys.cjs`.
- Hit areas are measured, not read from CSS: from the control's centre, walk out until `elementFromPoint` stops
  landing on it (so `::after` hit extensions count and anything covering the control does not).
- "First screen" means 375 × 667 with nothing scrolled; the fixed tab bar's top edge is the bottom of the usable area.
- Large text is emulated by setting the root font size to 150 % / 200 % (the app sets `text-size-adjust: 100%`,
  so this is the closest browser stand-in; real iOS Dynamic Type was not tested).

**Test counts.** The final version of `tests/ux-journeys-1218.cjs` on the unchanged app (`6d018ef4`): 61 ok, 21 FAIL
(one of the 21, C4 "hold", was a seeding race in the test helper, fixed in the helper, not the app: see "Test
harness" below). After the fixes: 85 ok, 0 FAIL, plus two `info` lines for [J] items. The first draft of the file
reported 29 failures; two of its checks (C2/C3) counted the rounded corners of a button as "covered", which was a
measuring error, and were corrected before any fix was made.

## Defects

| # | Sev | Status | What | Fix commit |
|---|-----|--------|------|------------|
| 1 | P1 | fixed | Rapid double tap on a set's ✓ logged the set and undid it straight away | `426a4dc1` |
| 2 | P1 | fixed | Pain → help from Training only through "Change programme" (replacing the programme) | `7cc26695` |
| 3 | P2 | fixed | Talk to QK 90 × 40 on every screen; Me settings rows 24 px tall | `bc0353a9` |
| 4 | P2 | fixed | Header and tabs collide at 150 % / 200 % text | `7695c2ac` |
| 5 | P2 | fixed | Mute does not expose its state | `bc1c7e98` |
| 6 | P2 | fixed | Workout list opens with set 1's ✓ under the tab bar | `426a4dc1` |
| 7 | P2 | fixed | Me: account controls 780 px+ down; test key in the ordinary list; wipe label reads like account deletion | `a76d4a68` |
| 8 | P3 | observed | Completed + optional Name-of-Allah card: Home's button bottom 2 px under the tab bar; chat button over its right end | not fixed, [J] 3 |
| 9 | P3 | observed | 30 days away: Home leads with the full 57-min session; the welcome-back card is only on Training | not fixed, [J] 2 |

### 1. Rapid double tap: logged then undone (P1, fixed)

Repro (before): start today's workout, log set 1, then tap set 3's ✓ twice 120 ms apart at the same point.
Result: toast "Set 3 undone.", no set saved. The first tap logs and re-renders the row as "Undo set 3"; the second
tap lands on the same button and undoes. A real person double-tapping (gloves, sweat, a laggy phone) loses the set
without noticing. Playwright's `dblclick` (a few ms apart) happened to save one set because the row re-rendered in
between; 120 ms, which is a normal human double tap, did not.
Fix: a second tap on the same row within 600 ms is ignored; a later deliberate tap still undoes (checked: D5).
Tests: D4 (sets 2 and 3), D5. Before: D4 set 3 FAIL. After: ok. Files: `js/app.js` (✓ handler).
Rollback: `git revert 426a4dc1` (also reverts #6).

### 2. Pain → safe route only via "Change programme" (P1, fixed)

Repro (before): sign up on the physical route, open Training. The Rehab tile is hidden (correct: no rehab plan), and
the only rehab entry, "Pain or injury? Rehab, step by step", is inside the closed "Change programme" fold, below the
gym/hybrid/sport programme choices. Home has "Get help now" (emergency) and "Something changed? → unwell or pain"
(works, E3), but Training, where someone stops because a knee hurts, had no visible way that did not read as
"replace my programme".
Fix: a quiet line after the fold, "Something hurts? Pain or injury help", opening Rehab (safety questions first).
Hidden when a rehab plan is already on Training, exactly like the line in the fold (same `applyToolPrefs` rule).
The line in the fold is kept (`tests/phonefix-ui.cjs`, `ease-ui.cjs`, `train-flow.cjs` rely on it).
Tests: E1, E2. Before: FAIL, FAIL. After: ok, ok. Files: `index.html`, `js/app.js` (`applyToolPrefs`).
Screens: `shots/ux-journeys/train-pain-before.png` → `train-pain-after.png`. Rollback: `git revert 7cc26695`.

### 3. Shared controls under 44 px (P2, fixed)

Measured at 375 × 667 (elementFromPoint):

| Control | Before | After |
|---|---|---|
| `.linkbtn` on Home, Training, Nutrition, Me | ≥ 44 × 44 (the existing `::after` extension) | unchanged |
| `.chip` | ≥ 44 tall with `::after` | unchanged |
| Tabs | ≥ 48 tall | unchanged |
| Me button, Mute | 44 × 44 | unchanged |
| **Talk to QK** | **90 × 40** (every screen) | 90 × 44 |
| **Me → settings rows** (11 of 12: Membership, What QK remembers, Training days, Data sources, Apple Health, Profile & coach, Make it yours …) | **306 × 24** | 306 × 44 |

Fix: `min-height: 44px` on `.talk-btn` and `#progress summary`. Text unchanged. Tests: A1, A2 (three screens), A3.
Before: A1, A3 FAIL. After: ok. Files: `css/styles.css`. Rollback: `git revert bc0353a9`.

### 4. Header and tabs at large text (P2, fixed)

Before, at 320 × 568 and 375 × 667 with 150 % and 200 % root text: tab labels overflowed their buttons and ran into
each other ("TrainingNutrition", "Longevity" over Home's label); the wordmark was cut to "HEALTH" or "HEA"; Me's
small label sat on the date line. Every control stayed reachable at its centre and the page never scrolled sideways.
At 100 % (including 320 × 568) there was no problem.
Fix: tab labels and the header controls stop growing at a fixed size, as the iOS tab and navigation bars do;
`min()` keeps every size identical at normal text. Page text still scales.
Tests: B1–B3 at four sizes. Before: B2/B3 FAIL at 320 @150 %, 320 @200 %, 375 @200 %. After: ok.
Screens: `header-200pct-before.png` → `header-200pct-after.png`. Rollback: `git revert 7695c2ac`.

### 5. Mute does not announce its state (P2, fixed)

Before: `aria-label` flipped between "Mute coach voice" and "Unmute coach voice", no `aria-pressed`. Now one name,
"Mute coach voice", and `aria-pressed` true/false, set on start-up from the saved setting (kept after a relaunch).
Test: A4. Before FAIL, after ok. Files: `index.html`, `js/app.js` (`applyMute`). Rollback: `git revert bc1c7e98`.

### 6. First set below the tab bar when the workout opens (P2, fixed)

Before: Home → Start → overview sheet → Start opened the workout list with set 1's ✓ at y = 730 (tab bar at 579):
the person had to scroll before the first tap. Now the first set is brought just into view; rows scrolled into view
(on open, and after each tick) keep clear of the tab bar (`scroll-margin`).
Test: D2. Before FAIL (730 > 579), after ok. Screens: `workout-open-before.png` → `workout-open-after.png`.
Rollback: `git revert 426a4dc1`.

### 7. Me → account control (P2, fixed)

Before: Me opened on charts; Settings at y ≈ 783, Data sources 1047, Backup 2034, "Delete all my data" 2554; an
ordinary client saw "Deep analysis key (test)" in the middle of their settings; the wipe card's title read like
account deletion, while account deletion is a separate button under Your coach.
Fix: a short row under the title, "Data sources · Back up · Delete data" (Membership and Settings links were
already there): each opens its card at the top and moves focus to its heading. Wipe card renamed "Delete all data on
this phone". The test key card moves inside "App health & diagnostics"; its show/hide logic (`js/deep-config.js`,
`tests/deep.test.mjs`) is untouched. Studio stays behind its existing `qk_studio` switch.
Tests: F1–F4. Before: F1, F3, F4 FAIL. After: ok. Screens: `me-top-*.png`, `me-settings-*.png`.
Rollback: `git revert a76d4a68`.

### 8. Completed day: Home's button meets the tab bar; chat button on it (P3, observed)

With a session saved today and the optional Name-of-Allah card on, "Weigh in" (the check-in-day action) ends at
y = 581, 2 px under the tab bar's top (579); its centre is well above, so it is tappable without scrolling. The round
chat button sits over its right end (also over the right end of "Start today's workout" in some states).
`js/chatui.js` moves the chat button off main buttons on Training and Nutrition but deliberately not on Home
(its comment: Home's overlap is "a separate decision"). Not changed: [J] 3. Screen: `home-completed-before.png`
(unchanged in `-after`).

### 9. Returning after 30 days (P3, observed)

Home leads with "Start today's workout … about 57 min" and "Something changed?". The "Welcome back. What fits this
week? Same as before / Fewer days for now / Talk to QK" card (`js/barrier.js`) shows only on Training. No shame
wording anywhere on Home after 3, 7 or 30 days away (G1, C8). Not changed: [J] 2.

## Journeys (after the fixes)

| Journey | Result |
|---|---|
| Home → first set | 2 taps (Start → sheet → Start; the overview sheet is QK's 4 Dec design, [J] 1); set 1 on screen, no scroll |
| Log a set | 1 tap; rapid double tap saves exactly one set |
| Correct a just-logged set | the logged row keeps its kg/reps boxes; typing new reps updates the saved set in place (no extra tap to open it) |
| Rest timer interrupted | 30 s with the page hidden: timer still shown ("Rest Ready +15 s Skip") |
| Offline relaunch | sets and the correction still saved; Home leads with "Continue workout" |
| Resume | Continue opens the same exercise with the next set on screen |
| Finish | Finish → summary → Continue returns to Training |
| Pain → safe route | Training: one tap from the new line; Home: Something changed? → Unwell or pain |
| Me → account controls | one tap each to Data sources, Back up, Delete data, Membership |

Home first screen at 375 × 667: new, rest, safety hold, completed, missed week, returning and active each show
exactly one primary card. Hold: "Recovery day … Calm now", no workout words, no Start anywhere on the first screen,
no "Something changed?". New: "Building your baseline", no win shown. Completed: "Today's session is saved" plus the
check-in action, no second Start. Active: "Continue workout". "Something changed?" and its Undo are covered by
`tests/something-changed.cjs` (not changed here).

## Controls: decisions

| Control | Decision | Reason |
|---|---|---|
| Talk to QK | Repair | 40 px tall; now 44 |
| Help now (Home "Get help now") | Keep | Emergency fold on Home; Talk to QK opens the Talk screen (listen, decide, change plan, a person). Distinct labels and places |
| Me button | Keep | 44 × 44, reachable at every size |
| Mute | Repair | State now in `aria-pressed` |
| Wordmark | Keep | Shortened by ellipsis at its own end; no longer cut mid-word at large text |
| Tabs | Repair | Label size capped at large text; five tabs, Home centre, unchanged |
| Me → Membership / Settings links | Keep | Already at the top |
| Me → Data sources / Back up / Delete data | New (Merge into the existing top links row) | Account control one tap from Me |
| "Delete all my data" | Rename → "Delete all data on this phone" | Reads apart from "Delete my coach account" and from backup |
| "Deep analysis key (test)" | Move → inside App health & diagnostics | Tester-only; logic unchanged |
| Studio card | Keep | Already hidden unless `qk_studio` is switched on |
| "Pain or injury?" in Change programme | Keep | Plus the new line outside the fold |
| ✓ on a workout set | Repair | Double-tap guard |
| Chat button on Home | Keep for now | [J] 3 |

## [J] items (need QK)

1. **Home → workout is 2 taps**: Start opens the session overview sheet, then Start again. This is QK's 4 Dec
   design (see the overview sheet). Making Start go straight to set 1 would meet the brief's "one tap where safety
   allows"; the sheet is where the plan is shown first. Left as is.
2. **Welcome back on Home** after 14+ days: show the "What fits this week?" choice on Home instead of (or before) the
   full-length session? Today it is on Training only.
3. **Chat button over Home's main button** (right end, some states). Options: tuck it on Home as on
   Training/Nutrition (`js/chatui.js` MAIN list) or lift Home's card. `js/chatui.js` says Home was left out on
   purpose; `tests/food.e2e.cjs` opens chat from Home.
4. **Large text**: the tab bar and header now stop growing at about 12–15 px. If QK wants the chrome to grow with
   text, the alternative is icon-only tabs at large sizes with a long-press label (iOS style).

## Cross-area findings (not mine to change)

- Toasts (`#toast`) have no `role="status"`/`aria-live`, so "Set 3 undone." and similar are not announced. Shared
  UI; needs one owner.
- `tests/phonefix-ui.cjs` fails on `6d018ef4` already: Longevity's heart tile opens `vitals`, the test expects
  `heart` (ux-specialist).
- The workout screen's sticky "‹ Training" pill covers the title once the list scrolls (see `workout-open-after.png`):
  back/nav styling belongs to ux-nav.

## Existing tests re-run (one at a time, after the fixes)

`worklog-ui` all pass · `ease-ui` 22/22 · `train-flow` all pass · `ux-nav` all pass · `home-first-screen` all pass ·
`something-changed` all pass · `coach-intel-milestone` 30/30 · `phonefix-ui` 28/29: the one failure ("every
Longevity tile goes where its label says": the heart tile opens `vitals`) fails the same way on the unchanged
`6d018ef4`, so it is not from this branch; Longevity belongs to ux-specialist. Unit: `syntax` (549 files parse),
`deep`, `hair` pass.

## Could not be tested here

No phone is attached. Manual script for QK or a tester on an iPhone (iOS 17+), the installed app:

1. Settings → Accessibility → Display & Text Size → Larger Text, set to the largest non-accessibility size. Open the
   app: the five tab labels and the header (wordmark, Talk to QK, Me, Mute) must not overlap. Repeat at the largest
   Accessibility size.
2. VoiceOver on: swipe to Mute. It should read "Mute coach voice, toggle button, not selected"; double-tap; it should
   read "selected". Close and reopen the app: still "selected".
3. Start today's workout. Without scrolling, double-tap set 1's ✓ quickly: one set saved (count "1/…" sets at the
   top), not "Set 1 undone".
4. Log a set, lock the phone 30 s during rest, unlock: the rest timer is still running.
5. Airplane mode on, force-quit, reopen: Home says "Continue workout"; tap it: the same exercise, next set on screen.
6. Training → bottom: "Something hurts? Pain or injury help" opens Rehab's safety questions.
7. Me: tap "Delete data": the delete card opens at the top; with VoiceOver, focus lands on its heading.

## Test harness

`tests/lib/journeys.cjs` `seed()` first wrote only `localStorage`; once (the "before" run) the app's own save
overwrote the seed before the reload, so the safety-hold member started without a hold and Home showed a workout.
Re-run 3 times on both the old and new code with a direct check: the hold always showed (Recovery day, Calm now).
`seed()` now writes the live state (`window.__shred.S`), as other tests do. Not an app defect.

## Files

New: `tests/ux-journeys-1218.cjs`, `tests/lib/journeys.cjs` (test helpers, not app code; no `js/` file added, so
`sw.js` is unchanged). Changed: `index.html`, `js/app.js`, `css/styles.css`, `package.json` (`test:e2e`).
