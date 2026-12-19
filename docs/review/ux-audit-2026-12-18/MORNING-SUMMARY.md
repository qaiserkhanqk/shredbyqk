# Morning summary: overnight UX audit, 18–19 December 2026

**Where the work is:** the local branch `claude/ux-audit` (not pushed, not merged, as the brief asked). It starts from `6d018ef4` (`claude/integrate`, service worker v303). Review folder: `docs/review/ux-audit-2026-12-18/`.

**Tested on:** Playwright Chromium only, on a Mac, at 320×568, 375×667, 390×844, 428×926, 1280×800, plus 150 % and 200 % text at 375×667. WebKit and Firefox were not installed (a download that wasn't approved). **No phone, watch, camera, microphone or VoiceOver was used**, so nothing here is a device result.

**Release recommendation:** no P0 or P1 problem is left open on the review branch, in automated Chromium checks. It is ready for QK to try on his iPhone, then merge into `claude/integrate` with a cache bump to v305. It is **not** ready for a public release until the device checks below are done and the [J] items are decided.

## The five biggest client problems found, and what happened

| # | Problem (severity) | Status | Fix |
|---|---|---|---|
| 1 | **Back buttons went to the wrong place or did nothing (P1).** Nested screens said "‹ Longevity" but went to Skin, Hair or Senses. Brain check opened from Longevity went back to Mind. Cycle's Back did nothing at all. After the first fix, the audit found two more round trips (Talk → Help now → Back went to Blood results). | Observed, then fixed | One title map and an in-memory trail. Back names its real destination, returns at the same scroll position and puts focus back on the opener. Only a real parent screen ends the trail early. |
| 2 | **Calories leaked in "Hide calories" mode (P1).** A sign-up "Hide calories" choice was ignored on Nutrition and on Home ("2,210 kcal left"). Calendar days were read aloud with kcal. The floating bar and the portion sheet showed kcal. | Observed, then fixed | One calorie-free rule (`NOCAL.on`) used on Nutrition and Home. |
| 3 | **Double taps lost or broke records (P1).** A double tap on a set's ✓ saved the set and then undid it, so nothing was kept. A double tap on Add sent the client to Home. A supplement double tap skipped and then un-skipped. | Observed, then fixed | Same-spot second taps are ignored for a short window; a deliberate later tap still works. |
| 4 | **Help was hard to reach (P1).** Help now was missing from the Brain and mood check and hidden under full-screen Mind tools. Pain help on Training sat inside a closed fold. The emergency call numbers ran off the screen at 200 % text. | Observed, then fixed | Help now on every Mind step. A pain line outside the fold. Call rows wrap. |
| 5 | **Keyboard and screen-reader users were lost (P1/P2).** No tab said which page was current. Focus landed under the tab bar on 255 controls. Toasts such as "Set 3 undone." were never announced. Three header controls showed no focus. | Observed, then fixed | `aria-current`, `aria-pressed` on calendar days, scroll padding, a polite live region for toasts, focus rings. |

Also fixed:
- **Nutrition bar:** the macros bar covered the search box while typing and took the taps.
- **Hearing test:** its sound kept playing after leaving.
- **Hard days:** a streak line appeared after a mood of 1.
- **Weekly report:** it invented a win for an empty week.
- **Cycle:** it told men and under-18s to turn on a switch they cannot see.
- **Lazy screens:** a screen that failed to load stayed blank.
- **Unknown screen ids:** they gave a blank page.
- **Header at large text:** labels ran together.
- **Me screen:** Backup and Delete were 2,000 px down.
- **Test key:** it showed in ordinary settings.
- **Undo:** removing a food had none.
- **Touch targets:** several were under 44 px.

## Audit numbers (`npm run audit:ux`, Chromium)

| | Baseline (6d018ef4) | After (review branch) |
|---|---|---|
| Findings P1 / P2 / P3 | 8 / 262 / 8 | **0** / 4 / 4 |
| Client screens passed / exercised | 7 / 37 | 36 / 37 |
| Client controls passed / exercised | 538 / 806 | 809 / 813 |
| Coach controls passed / exercised | 111 / 112 | 111 / 112 |
| Navigation taps landing where expected | 71 / 71 | 76 / 76 |
| Console errors / remote writes | 0 / 0 | 0 / 0 |

- **Coverage:** 1,240 controls were discovered: 1,106 in the client app and 134 on the coach page. 676 of them are drawn while the app runs and are missing from the starter CSV; the ledger lists them. 359 controls in the markup were never visible in the states tested (blocked). Each is listed with its screen.
- **Remaining P2s:**
  - **Focus ring on Talk to QK and the chat button.** The audit still flags it. A direct Tab check (`tools/ux-audit/focus-check.cjs`) shows the 2 px ring on both, so this looks like a measuring artefact. It needs eyes on a phone.
  - **Chat button over the Mind tab** at 375 px and narrower ([J], see below).
  - **Chat button partly behind the tab bar** when it has keyboard focus.
- **Remaining P3s:**
  - a clipped coach queue label;
  - the unreachable legacy Health section;
  - two half-covered corners.

## Tests

- **Logic suite:** 463/469 files pass. The 6 that fail need `@anthropic-ai/sdk`, which is not installed here (same as before).
- **Browser suite:** 122/122 files pass. Three failed under heavy load; two of them passed when rerun alone. The third was a real test-timing conflict with the new double-tap guard; the test now waits past the guard.
- Full details are in `regression-log.md`.

## Decisions only QK can make ([J])

1. **Hard-day rule.** Mind uses `distressed()` to hide streak lines on hard days: a mood of 2 or lower in the last 3 days, or a moderate-or-worse Brain and mood check in the last 14 days. This needs clinical sign-off.
2. **Talk after asking for a person.** The text field and Send stay on screen, but typed text is screened, then dropped. Hide them, or send?
3. **Retire the legacy Health hub?** It can never be shown; it was kept and documented.
4. **Brain check opened from a link or notification** belongs to Mind for now. Should it be Longevity?
5. **Header at large text.** The chrome now stops growing (iOS style). The alternative is icon-only tabs.
6. **Home → workout takes 2 taps** (Start opens the overview sheet, from the 4 Dec design). Keep it?
7. **Welcome back after 14+ days.** It shows only on Training. Should it also show on Home?
8. **Chat button.** It covers part of Home's main button, and part of the Mind tab on small phones. Move it, or tuck it on those screens?
9. **"+ Log food" on a 320 px phone** sits under the tab bar. Change the 15 Dec order there?
10. **One calorie-free switch.** Merge the sign-up and settings calorie-free flags into one, and keep the over/on colour hidden in that mode?
11. **Back inside one tab.** Lab → Performance Lab → Back goes to Training (the 4 Dec rule). Should it go to the previous screen instead?
12. **WebKit and Firefox.** Approve the ~300 MB download to install them, so these checks run on Safari's engine too.

## What a real person still has to check (no device tonight)

- iPhone with VoiceOver:
  - the Back labels;
  - toasts announced;
  - the current tab;
  - the calendar day;
  - Mute state.
- iPhone at large Dynamic Type: the header, the Help screen, the Me links.
- A real edge swipe with a sheet open; Cycle Back by swipe.
- The Nutrition bar with the iPhone keyboard; microphone refusal; barcode scan.
- **First camera session after opening the app:** End was ignored for 15 s and the camera stayed on 8 s after End in both audit runs (`perf.md`). This could be the pose model loading. It must be checked on the phone before clients use the camera.
- The hearing test on real speakers and headphones.
- Watch sync, two devices, offline then reconnect.

## Files in this folder

- `MORNING-SUMMARY.md`: this file.
- `coverage-ledger.*` / `coverage-ledger-after.*`: every control, before and after.
- `placement-review.md`: what moved, what stayed and why.
- `regression-log.md`: commands, counts, environment, replay steps.
- `patch-summary.md`: commits, risks, rollback, cache.
- `perf.md` / `perf-after.md`: start-up, tab switch, typing, camera teardown, leaks.
- `ux-nav.md`, `ux-food.md`, `ux-journeys.md`, `ux-specialist.md`, `ux-coverage.md`: each area's full write-up and manual device scripts.
- `shots/<area>/`: before/after screenshots.
