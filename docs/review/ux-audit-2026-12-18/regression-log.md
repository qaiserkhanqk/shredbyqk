# Regression log: overnight UX audit, 18–19 December 2026

## Environment

- macOS (Darwin 27.2), 8 cores, shared all night with five helpers and the 100,000-person study (load average 7–53).
- Node 24.21.0. Playwright Chromium 1255 (headless). WebKit and Firefox are **not installed**: installing them is a download that was not approved tonight. Command for later: `npx playwright install webkit firefox`.
- No phone, watch, camera or screen reader was attached. Nothing here is a device result.
- Unit env: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai`. Browser env adds `AXE_PATH=…/axe-core/axe.min.js`.

## Branches and SHAs

| What | SHA |
|---|---|
| Remote `claude/integrate` when the audit started (after tonight's v300 work) | `6d018ef4` (sw v303) |
| Audit helper branches cut from | `6d018ef4` |
| Review branch `claude/ux-audit` (local only, not pushed, not merged) | see `git log -1 claude/ux-audit` (last commit before this report: `bfa27e95`) |
| `claude/integrate` pushed tonight (v300 audit fixes + twin batch; **no UX-audit changes**) | `1411b121` (sw v304) |

## Commands and results (review branch)

| Command | Result |
|---|---|
| `node tests/healthhub.test.mjs` | 52/52 pass (before and after) |
| `node tests/onboarding.test.mjs` | 23/23 pass (before and after) |
| `npm run audit:nav` (`tools/nav-audit.cjs`) | exits 0 but is **broken before and after**: its sign-up selectors are out of date, it stalls at step 2 and reports every screen except Home "not reachable". Gives no evidence either way. Replaced by `npm run audit:ux`. |
| `npm run test:unit` (runall, one file at a time) | 463/469 files pass. The 6 failures need `@anthropic-ai/sdk`, which is not installed on this Mac (photoserver, security, voicefood, foodclaude, voicetier, gemini-photo). Same 6 on the base. |
| `npm run test:e2e` (full, under study load) | 119/122 files pass on the first full run. The 3 failures were rerun alone: `signup-short` and `combine-dropjump` pass (timing); `nutrition-layout-1215` failed for a real reason: its Undo tap came 150 ms after Skip and the new 700 ms supplement double-tap guard (ux-food) ignored it. The test now waits 750 ms, with a dated note; it passes. |
| `npm run test:a11y` | included in test:e2e (pass) |
| `npm run test:journeys` | not run tonight on the review branch: it is the 100,000-journey twin check, unaffected by UI changes; the 100,000-person study ran instead on `claude/integrate`. |
| Final browser files after the last fixes | nav-fixes 14, ux-nav 17, phonefix-ui 29, onboarding-ui 41, ux-journeys-1218 85, food-bar-isolation 35, food-journeys-1218 29, ux-specialist-1218 29, home-first-screen 21, nav-route-ui 73 — all pass. |
| `npm run audit:ux` baseline (6d018ef4) | 8 P1, 262 P2, 8 P3 findings; screens 7/37 passed; controls 538/806 passed. |
| `npm run audit:ux` after the fixes | 0 P1, 6 P2, 4 P3 before the last focus-ring fix; screens 36/37 passed; controls 808/813 passed; 76/76 navigation taps landed correctly; 0 console errors; 0 remote writes. See `coverage-ledger-after.md`. |

## New tests (all in package.json)

| File | Covers | Before → after |
|---|---|---|
| `tests/nav-route.test.mjs` | Back targets, origin trail, lit tab, real-parent pop | helpers missing → 27/27 |
| `tests/nav-route-ui.cjs` | nested Back label/name/destination/scroll, Brain check origins, Cycle exit, aria-current, calendar state, page-target guard, blocked lazy chunks | 30 of 45 failed, then stopped → 73/73 |
| `tests/food-bar-isolation.cjs` | macros bar only on open Nutrition; keyboard search; tab switching; rotate; calorie-free | 14 failed → 35/35 |
| `tests/food-journeys-1218.cjs` | chai ×2, serving, yesterday, remove + Undo, mic denied, double taps | stopped at Home → 29/29 |
| `tests/nocal.test.mjs` (+3) | calorie-free mode leaks | 1 of 11 failed → 11/11 |
| `tests/ux-journeys-1218.cjs` | sign-up → first set, double-tap set, correct a set, offline relaunch, Home states, header at 150/200 %, Me account controls | 21 failed → 85/85 |
| `tests/ux-specialist-1218.test.mjs` / `.cjs` | distressed(), report wording, Help now in Mind, hearing audio, cycle-off wording, senses partials | 0–9 of each failed → 12/12 and 29/29 |
| `tests/ux-audit-followups.test.mjs` | cross-area fixes done by the integrator | 8 failed → 8/8 |
| `tests/ux-audit-runtime.cjs` (`npm run audit:ux`, not in test:e2e) | every control on 8 viewport set-ups | baseline ledger → after ledger |

## Still needs a device (manual scripts in each helper write-up)

- VoiceOver: Back labels, toast announcements, aria-current, Mute state, calendar day state.
- Real edge swipe on iPhone with a sheet open; Cycle Back by swipe.
- iOS Dynamic Type at 150 % / 200 % (we raised the root font size instead).
- iPhone keyboard with the Nutrition bar; iOS microphone refusal; barcode camera.
- First camera session: End ignored for 15 s on the first session after load (perf.md); needs a phone.
- Hearing test on real speakers/headphones, leaving mid-load and backgrounding.
- Watch sync, two devices, offline reconnect out of order.

## Replay scripts for unresolved items

There are no unresolved P0 or P1 items on the review branch. The remaining P2s (from `coverage-ledger-after.md`):

1. UXA-ED0595 / UXA-377607 — chat button over the Mind tab at 375 px and narrower: open any screen at 375×667, call `document.elementFromPoint(<Mind tab centre>)`; it returns `#chatFab`. Tap the Mind tab's middle on a 375-wide phone.
2. UXA-BD7BA9 — the chat button itself can sit under the tab bar when focused by keyboard at 375×667 on long screens (fitage): Tab until the chat button; it is partly behind the tabs.
