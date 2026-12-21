# Batch 2: the default journey, cold start and tap targets (QK 4.7 brief)

21 Dec 2026, branch `claude/studio-47`. Everything here is **headless-browser emulation on this Mac**, not a device
result. Device budgets need the named phones (see "Still needs a device" at the end).

## 1. Journeys: which combinations ran

The shipped default is Studio look + short sign-up (`js/launch-flags.js`: `studioShell: true`, `shortPlan: true`).
Most browser tests pin the classic look + full sign-up (`tests/browser.cjs`). `SHRED_LAUNCH_FLAGS` (new) pins the two
mixed combinations. Runner: `/private/tmp/.../matrix.sh` (one browser at a time). Counts are checks passed / failed;
"stopped" means the file ended early on an exception.

| Combination | Time zone | e2e | journey-all | home-journey-ui | journey-plans-ui | journey-trust-ui | food-journeys-1218 | journey-longevity-ui |
|---|---|---|---|---|---|---|---|---|
| **Studio + short (shipped default)** | Asia/Dubai | 4 / 1, stopped | 0 / 0, stopped | 4 / 5, stopped | 0 / 0, stopped | 0 / 0, stopped | 0 / 0, stopped | 0 / 1, stopped |
| Studio + short (shipped default) | Asia/Karachi | 4 / 1, stopped | 0 / 0, stopped | 4 / 5, stopped | — | — | — | — |
| Classic + full (test pin) | Asia/Dubai | 118 / 0, stopped* | 15 / 0 | 63 / 0 | 7 / 0 | 20 / 0 | 29 / 0 | 12 / 0 |
| Studio + full | Asia/Dubai | 118 / 0, stopped* | 3 / 0, stopped | 4 / 5, stopped | — | — | — | — |
| Classic + short | Asia/Dubai | 4 / 1, stopped | 0 / 0, stopped | 11 / 1, stopped | — | — | — | — |

\* stopped at the cycle pattern card, which B1-2a now shows only after research permission; `tests/e2e.cjs` was updated
(dated) to grant it first. Re-run results are in section 1b.

**What this shows.** The seven journey files were written for the full sign-up and the classic screens. On the shipped
default they stop at the first step that differs: the full sign-up's height/weight step (`[data-hu=ftin]`) and body
step (`#obBodySkip`) do not exist on the short path, and Studio replaces the classic training calendar (`#trainCal`)
and Home cards with its own week row (`css/studio-home.css`), so clicks on the classic elements time out. These are
test-coverage gaps, not app defects found by these files. **The default journey is therefore covered only by the files
written for it**: `tests/braincheck-ui.cjs` (21/21), `tests/rehab-region-b15.cjs` (20/20), `tests/studio-shell-ui.cjs`,
`tests/plan-short-path-ui.cjs`, `tests/studio-health-ui.cjs` (74/74, Studio via `?qkTheme=studio`). Rewriting the seven
journeys for the short path and Studio screens is the next Batch 2 task (proposed, not done).

## 1b. e2e after the cycle-permission update

`tests/e2e.cjs` (classic + full sign-up pin, Asia/Dubai), after granting research permission (dated change):

| Build | Run | Result |
|---|---|---|
| 2b12b641 (v309) | 1 | 374 / 374, ALL PASS |
| this branch | 1 | 138 passed, then stopped at "simultaneous save + delete" (two tabs: A deletes everything while B taps "Period started"; B's button was redrawn away before the click landed) |
| this branch | 2 | **375 / 375, ALL PASS** (374 + the new "no pattern card before permission") |

The stop in run 1 is a timing race inside that two-tab test (the click and the other tab's redraw race), not a change
in what is saved: run 2 passed every check in that block, including "nothing survives". It is recorded, not hidden: the
test should wait for B's button before racing A's delete (follow-up; the test was not loosened here).

## 2. Cold start

`tools/coldstart-profile.cjs` (new), 3 runs each, median and slowest. Phone viewport 390×844, CPU slowed 4×, slow 4G
(150 ms round trip, 1.6 Mb/s down). "First usable action": the sign-up's first button visible and enabled **with the app
running** (first visit), or the opened screen's first control (return). Raw numbers: `coldstart-2026-12-21.json`.

| Serving | Visit | Median | Slowest | Requests | Transferred |
|---|---|---|---|---|---|
| plain (HTTP/1.1, no compression, no cache) — how the recorded 42.7 s was measured | first | 41.2 s | 41.3 s | 386 | 7.9 MB |
| plain | return, signed in, nothing cached | 41.4 s | 41.5 s | 386 | 7.9 MB |
| production-like (HTTPS, HTTP/2, gzip; bandwidth and round trip shaped by the server) | first | **14.7 s** | 14.7 s | 386 | 2.86 MB |
| production-like | return, signed in, nothing cached | 15.0 s | 15.9 s | 386 | 2.86 MB |

**Reading it.** The recorded 42.7 s is reproduced (41.2 s) only by serving the files uncompressed over HTTP/1.1. GitHub
Pages, which serves the live app, sends them gzipped over HTTP/2: about 14.7 s. That is close to the floor set by the
download itself (2.86 MB at 1.6 Mb/s is 14.3 s), so on a slow phone network the first visit is limited by **how much
code loads before the first screen**, not by the number of files. The proposed 5-second goal needs the first screen's
code under about 0.8 MB compressed, about a quarter of today's.

**Not measured.** A warm return (code already in the browser or the service-worker cache): Chromium does not reuse its
cache over the local test certificate, and the service worker is blocked in these tests, so no warm figure is claimed.
On a phone, `sw.js` serves app code **network-first** when online, so every online open asks the server for all 386
files again (answered from the browser cache or with short "not modified" replies); only offline opens use the cache
directly. That has to be measured on the phone.

**What would move it (proposed, not done here).**
1. Split the start-up graph: `js/app.js` (872 KB) statically imports 367 other files, including the food database
   (`food.js` 272 KB, `nutrition.js` 262 KB, `food-chains.js` 162 KB), rehab (207 KB), the chat knowledge base
   (117 KB) and the exercise library (184 KB). Load each with `import()` when its screen first opens; keep the
   sign-up, Home and Help now in the first load. Help now and offline must keep working (tests: `helpnow`, `sw`).
2. Then decide the service worker strategy for app code: keep network-first (every deploy on the next open) or serve
   from cache and update in the background (fast return, the deploy lands one open later). A product decision for QK.
3. Measure on the named phones (20 cold starts each, 75th percentile).

## 3. Tap targets

`tools/tap-audit.cjs` (new): shipped defaults (Studio + short sign-up), a synthetic person, 390×844 viewport, the
welcome screen and 14 main screens. A control counts as small when its shorter side is under 44 CSS px (QK's floor;
Apple's guideline is 44 pt). A check box or radio is measured by its label, which is its real tap area. Inline links in a
sentence are listed apart. Raw lists: `tap-audit-before.json`, `tap-audit-after.json`.

| Screen | Controls | Under 44 px, v309 | Under 44 px, this branch |
|---|---|---|---|
| Welcome | 5 | 0 | 0 |
| Today (Home) | 42 | 0 | 0 |
| Training | 30 | 2 | 2 |
| Nutrition | 98 | 2 | 0 |
| Longevity | 30–31 | 0 | 0 |
| Mind | 48 | 1 | 0 |
| Brain | 48 | 1 | 0 |
| Mood check | 33 | 26 | 7 |
| Rehab | 47 | 25 | 5 |
| Cycle | 2 | 0 | 0 |
| Health | 30–31 | 0 | 0 |
| Report | 4 | 3 | 0 |
| Settings | 138 | 60 | 4 |
| Calm | 31 | 8 | 2 |
| Help now | 20 | 11 | 0 |
| **All** | **~607** | **139** | **20** |
| Under 24 px | | 5 | 5 |

**What changed.** Height only, in shared CSS: answer chips, filter chips, week days, text buttons and switch rows now have
a 44 px minimum (B2-1 in `CHANGELOG.md`). Nothing moved, no wording changed.

**The 20 still under 44 px.**
- 7× the "More" summary on the mood check: 44 px tall but 33 px wide (a short word). [J] left as is; a wider hit area
  would overlap the row's own text. Needs a thumb test.
- 4× pain sliders on Rehab (16 px tall track): the thumb you drag is the target, not the track. Device check.
- 3× inline video credits ("Exercise video by …"): links inside a sentence, which WCAG 2.5.8 exempts.
- 3× "Before past flares"-style disclosure rows (24 px) on Rehab and Calm: next fix (same CSS rule for `summary`).
- 2× Side / Front view buttons in Settings (40 px), 1× unit chip on Training (43 px).

**Browser tests after the CSS change.** `home-journey-ui` 37/0 (Dubai, classic pin) and `e2e` (classic pin), plus the
default-flag files: see section 1. Four files run with default flags forced on (`mood-ui`, `plan-short-path-ui`,
`talk-entry-ui`, `studio-shell-ui`) stopped at the full sign-up's `#obBodySkip`, which the short path doesn't show. That
is the same coverage gap as section 1, not the CSS. Each was re-run its own way: results in section 3b.

## 3b. Re-runs after the CSS and Urdu fixes

Each file run its own way (its own flag pin), after the CSS (B2-1), Urdu chat (B2-2) and Urdu Nutrition (B2-4)
changes. Browser emulation, Asia/Dubai unless stated.

| File | Result |
|---|---|
| `e2e.cjs` (classic pin) | 375 / 375 |
| `home-journey-ui.cjs` | 37 / 37 |
| `mood-ui.cjs` (Karachi) | all pass |
| `plan-short-path-ui.cjs` (Karachi) | 11 / 11 |
| `talk-entry-ui.cjs` (Karachi, includes the chat) | 38 / 38 |
| `studio-shell-ui.cjs` (Karachi) | 35 / 35 |
| `food-urdu-rtl.cjs` (new, default flags) | old build 7 / 11; branch 11 / 11 in Karachi and Dubai |
| `food.e2e.cjs` | 264 / 264 |
| `food-journeys-1218.cjs` | 29 / 29 |
| `nutrition-layout-1215.cjs` | 32 / 32 |
| `first-screens.cjs` | 34 / 34 |
| `food-bar-isolation.cjs` | 35 / 35 |
| `snap-review-1219.cjs` | 44 passed, no failures |

Unit, after the same changes: `assist-lang` (6 new checks), `assist`, `chat-assistant-harness`, `syntax` (567 files),
`wording-sweep`, `sw`: all pass.

## Still needs a device

- Cold and return start on a named low-cost Android phone and the iPhone 12 Pro Max, same slow-4G profile, at least 20
  cold starts each, 75th percentile reported per device (proposed goal: first action 5 s cold, 2.5 s return).
- VoiceOver (iPhone) and TalkBack (Android) on: sign-up, Home's main action, logging a meal, the mood check's support
  box, Help now. Large text (iOS largest accessibility size), keyboard focus order, reduced motion, Urdu right-to-left
  where Urdu is shown (chat replies, crisis line, Urdu food search).
- Tap accuracy with a thumb on the controls this audit raised to 44 px.
