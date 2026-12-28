# Simplicity: the client journey (pre-launch brief §7, 20 Dec 2026)

Branch `claude/pl-simple`, from 18426465. Synthetic people only. Every number below comes from a browser script run
through the shared lock (`tests/simplicity-ui.cjs`, new) or from the existing tests named. Nothing here was measured on a
phone or with a real person; see "Needs a real person or device" at the end.

## What the client sees now, in one line each

| Question | Where it is answered | Evidence |
|---|---|---|
| What do I do today? | ONE card with ONE filled button under the date ("Start today's workout", or the rest/meal/calm choice) | H: one primary button on the first screen at 320×568, 375×667, 390×844, 430×932, new and active client (8/8) |
| How am I progressing? | The compact strip under it (≤3 measures with data; a new client gets one line, not empty rings) and "All scores" one tap away | H: "All scores" visible at all four widths |
| What next? | The week strip under today's card, and the card's own "Something changed?" | screenshots `shots/after/home-*` |
| Where do I get help? | "Talk to QK" in the header on every screen (the only support entry; the floating chat button stays retired) | K: reached by Tab with a visible ring |

Home order is unchanged and checked at every width: daily name of Allah → date → one action → progress strip → today's
wins → the rest. Tabs unchanged: Training, Nutrition | Home | Longevity, Mind. Atlas not brought back.

## Found and fixed

| # | Found | Fixed | How it was checked |
|---|---|---|---|
| S1 | At 430×932 the first-day tour (Muhammad · 1 of 3) sat on the first screen with a **second filled button** ("Next") next to "Start today's workout". Two primary actions on Home on a large phone. | The tour's Next/Got it is now a quiet button (`.ghost`), so Home keeps one primary action. `js/app.js` guideCard. | H, before: 2 filled buttons at 430 (new and active); after: 1. |
| S2 | **Keyboard focus escaped the sign-up**: with sign-up open, Tab went from "Privacy policy" straight to "Talk to QK" in the app hidden behind the overlay (real Tab presses). A keyboard or switch user could open screens under the sign-up. | While `#welcome` is open, the app behind it (`.app`, `#chatFab`, `.tabs`) is `inert`; the sheets sign-up opens (privacy, sign-in) live outside `.app` and stay usable. One observer on the `hidden` attribute covers every place that opens or closes sign-up. | K, before: 1 stop then escape to talkBtn; after: 17 stops cycling inside sign-up (Privacy · Back · name · Woman · Man · Other · age · Next), every one with a visible focus change, never escaping. |
| S3 | Runtime audit UXA-A9BB2F (LABEL_CLIPPED): the coach squad queue was an 8-column table that scrolled sideways on a phone, clipping "Squad assessments" and putting Next off screen. | On screens ≤720 px each athlete is a card, every value under its column name, Next visible. The table, caption and headers stay for screen readers (explicit ARIA roles, because Safari drops table semantics when rows are restyled). `js/move-ui.js`, `css/move.css`. | move-screens (65) and move-contract (36) unit tests pass; runtime audit after (below). |
| S4 | UXA-59C0E2 (UNREACHABLE): `section#health`, the retired Health hub, could never show ('health' already opens Longevity). A duplicate screen in the page. | Section and its render function removed; the route still opens Longevity. `HH.render` stays in js/healthhub.js for Longevity. | healthhub (52), nav-route (27) unit tests; nav-route-ui. |
| S5 | UXA-11BB7D (UNREACHABLE): `section#hearing` is the listening-practice prototype; the router correctly sends clients to Eye and ear symptoms while the `listeningPractice` switch is off, so the audit called it unreachable. | Not removed (it is a working prototype behind a switch). The section now says so (`data-proto="listeningPractice"`), and the runtime audit switches that prototype on for the visit only, checks the screen like any other and switches it off again, labelling it "prototype screen". | runtime audit after (below). |
| S6 | At 200% text on 320 px, "No wins yet today…" was squeezed to one word per line by "See my wins" beside it. | The row wraps: the line keeps its width, "See my wins" drops under it. `css/styles.css` `.hs-wins`. | screenshot `shots/after/home-200-text-375x667.png`. |
| S7 | Short path (switch `shortPlan`, off): the safety question **"Any limits on exercise?" could be skipped** — the Lifestyle screen had "Do this later", and the short path relied on it. | See "Sign-up" below: the question is now asked AND must be answered in the short path, on fewer screens. | A: 10/10 short runs record an answer; refusal check. |

Not changed, already done in the integrated build: the four helpers that clicked the retired `#chatFab`
(barrier-ui, bloodsplan-ui, changed-ui, moodui) already call `openAssistant()`.

## Sign-up: both paths, every route, real taps

Taps counted by `tests/lib/signup.cjs` in a real browser (390×844). "To preview" = from "Make my plan" to the plan
preview; Done is one more tap. Screens = sign-up screens shown before the preview. Questions = groups/fields shown.

| Route | Full: taps to preview | Full: screens | Full: questions | Short: taps | Short: screens | Short: questions |
|---|---|---|---|---|---|---|
| Physical health | 11 | 10 | 22 | 7 | 5 | 9 |
| Sport | 12 | 11 | 23 | 8 | 6 | 11 |
| Hybrid | 10 | 9 | 22 | 6 | 5 | 10 |
| Rehab | 9 | 8 | 17 | 6 | 5 | 7 |
| Wellbeing | 9 | 8 | 18 | 6 | 5 | 8 |

The short path is now **three decisions plus the preview**:
1. **About you** — age and sex (unchanged; they gate supplements, rehab and Performance Lab minors).
2. **Your goal** — area, then goal (each tap moves on by itself).
3. **Your week** — where and how often, **with "Any limits on exercise?" on the same screen** (physical and sport).
   On hybrid, rehab and wellbeing it is a one-question screen ("Before your plan") that moves on with the answer.
Then the personalised preview; a "Yes, knee" answer puts "the safety check for your knee in Rehab" first in it (checked).

Before this pass the short physical path was also 7 taps, but one of the 7 was "Do this later" on Lifestyle: **the limit
question was skipped, not answered**. Now the same 7 taps include the answer, and there is one screen fewer (5, was 6).
"Next" without an answer stays on the week, says "One answer first: any limits on exercise?" and moves focus to the
question (checked). Work, experience and shifts keep their defaults and are asked later where already built (activity on
Home via js/laterq.js, one question a day). No new question, screen or engine.

The full path is unchanged (11 taps to the preview on physical, the number the existing test pins).

**Recommendation on the default: leave `shortPlan` off for now.** The evidence for switching is synthetic only: it
saves 4 taps and 5 screens on the physical route (11 → 7, 10 → 5) and asks 9 instead of 22 questions, with every
eligibility and safety answer kept. What it gives up is body measurements, food and bloods at sign-up; those are asked
when Nutrition or Longevity needs them, and the plan shows nothing invented for them (plan-short-path-ui). Whether
fewer questions at the start means more people finish sign-up and keep going is a real-person question; the pilot
should A/B it (shortPlan per device is already supported). If QK wants one rule now: switch it on for the pilot, since
nothing safety-relevant is lost.

## Other checks (after)

| Check | Result |
|---|---|
| Primary action above the tab bar without scrolling | 320×568, 375×667, 390×844, 430×932, new and active: 8/8 |
| One primary button on the first screen | 8/8 after; 6/8 before (430 failed both) |
| Nothing scrolls sideways | 8/8 widths; 200% text; RTL (`dir=rtl`, `lang=ur`) |
| Primary button reachable and not covered at 200% text and RTL | pass, both |
| Short sign-up week screen at 200% text, 320 px | no sideways scroll |
| Keyboard, Home | 39 Tab stops, every one with a visible focus change (compared focused vs unfocused styles), none hidden under the tab bar |
| Keyboard, sign-up | 17 stops, all visible, focus stays inside sign-up (was: escaped to the app behind) |
| Back in sign-up | Back goes one screen back; back to About you keeps the typed age; reloading half way offers "Continue where you left off" |
| axe-core, Home and four sign-up screens | 0 serious or critical violations |
| Page errors | none |

`tests/simplicity-ui.cjs`: **92 of 92 pass** after. The same script against the snapshot of 18426465 ("before"):
6 of 55 failed (two primary buttons at 430 ×2, sign-up focus escape ×2, and the short-path week screen not existing).

Existing browser tests run one at a time through the lock, after the changes: see "Test runs" below.

## Runtime audit (`npm run audit:ux` parts, before = snapshot of 18426465, after = this branch)

Run through the shared lock on the same machine within the hour, while other helpers were also testing (absolute times
are noisy). Full ledgers: `simplicity-audit/before/` and `simplicity-audit/after/` (coverage-ledger.md, perf.md).

| Measure | Before | After |
|---|---|---|
| Client screens discovered / exercised | 38 / 36 (2 never shown) | 37 / 37 |
| Client controls discovered / exercised / failed | 1,095 / 798 / 1 | 1,101 / 805 / 1 |
| Navigation taps passed | 79 | 80 (0 wrong destinations) |
| Keyboard Tab stops recorded | 1,863 | 1,891 |
| Findings P1 / P2 / P3 | 0 / 1 / 3 | 0 / 1 / 1 |
| Cold start to interactive, median of 5 (worst) | 539 ms (573) | 505 ms (592) |
| Long-task time during start, median | 173 ms | 166 ms |
| Warm tab switch, settled (train/food/longevity/mind/home) | 20/33/33/33/38 ms | ~21–38 ms, same range |

Findings:
- Fixed: UXA-A9BB2F (squad queue label clipped), UXA-59C0E2 (`#health` never shown), UXA-11BB7D (`#hearing` now checked
  as a prototype screen and passes: 8 controls).
- Still there: UXA-783ED3 (P2, no focus style on Talk to QK). The journey report judged this a false alarm (a 2 px ring
  shows on a real Tab); this pass's own keyboard check (K) also records a visible change on Talk to QK. Left as is.
- New, caused by S3: UXA-322D59 (P3, PARTLY_COVERED). The squad queue is now a list of cards taller than the phone
  screen, so when it is scrolled to the middle the coach dashboard's bottom bar covers its lower corners, as with any
  long list. Nothing is hidden for good (the list scrolls), so it was left and reported rather than worked around.
- An intermediate after-run showed a P1 WRONG_DEST that came from the audit itself (after visiting the prototype screen
  with its switch on, the next screen's Back pointed at it). Fixed in the audit (start the next screen from Home), not
  in the app; the rerun above has no P1.

Startup stays near the earlier ~0.5 s to interactive.

## Test runs

Browser tests, one file at a time through the lock, on this branch (Asia/Dubai):

| Test | Result |
|---|---|
| simplicity-ui (new) | 92 / 92 |
| plan-short-path-ui | 11 / 11 (full 11 taps, short 7) |
| home-journey-ui | 63 / 63 |
| home-final-ui | 56 / 56 |
| nav-route-ui | 73 / 73 |
| talk-entry-ui | 38 / 38 |
| ux-nav | 17 / 17 |
| onboarding-ui | 41 / 41 |
| entry-links | 44 / 44 |
| acq-decisions | 30 / 30 |
| home-context | 26 / 26 |
| plan-acceptance | 66 / 66 |
| qk-firstlaunch | 21 / 21 |
| signup-nine | 38 / 38 |

Unit suite (`npm run test:unit`, every file run separately so one crash does not hide the rest; 498 files):
- Asia/Dubai: 493 pass. Failing, all identical on the untouched snapshot of 18426465:
  `voicefood`, `voicetier`, `gemini-photo` (and the skipped `foodclaude`) cannot load `@anthropic-ai/sdk`, which is not
  installed where the suite resolves modules here; `journey-trust` has 2 failing checks (36/38) on the snapshot too.
  `domaintrain-perf` failed once at load average ~300 and passed 11/11 on rerun (and on the snapshot) when load fell.
- Asia/Karachi: the same, plus `study100k-evaluator` and `study100k-ledger`, which refuse to run outside Asia/Dubai by
  design ("Run with TZ=Asia/Dubai").

## Needs a real person or device (cannot be shown by these scripts)

- **VoiceOver on an iPhone**: the squad queue cards (ARIA roles kept, but Safari's reading of block-styled tables must
  be heard), the inert app behind sign-up (VoiceOver should not reach it), and the one-question limit screen.
- **Older adults** (60+): whether "Any limits on exercise?" next to the week is noticed and understood, and whether
  one primary button is enough guidance.
- **First-time smartphone users**: whether auto-advance on the goal and the limit answer feels like a mistake
  ("I didn't press Next"), and whether "Back" is found.
- **Low-end Android**: cold start and tab switches; the earlier ~0.5 s to interactive was measured on this Mac only.
- **Slow networks**: first load and the privacy sheet (it loads privacy.html in a frame).
- **Real retention**: whether the short path increases finished sign-ups is unknown until the pilot measures it.

## Open items

1. `shortPlan` stays off (QK decision; numbers above).
2. Controls under 44 px remain from the journey report (352); not changed in this pass.
3. Tooling outside tests (`tools/shots-brain-bloods.cjs`, `tools/screens.cjs`) still points at the removed `#health`
   section; they were already stale (the hub was retired 16-17 Dec) and are not part of any suite.
4. `tests/foodclaude.test.mjs` cannot run in this environment (the `@anthropic-ai/sdk` package is not installed where
   the unit suite resolves modules); unrelated to this pass, reported, not hidden.

## Files changed

js/app.js, js/move-ui.js, css/move.css, css/styles.css, index.html, tests/lib/signup.cjs,
tests/plan-short-path-ui.cjs (dated comments; same 11/7 tap assertions, the limit check is now stricter: asked AND
answered), tests/ux-audit-runtime.cjs (dated comment: prototype screens are switched on for the visit),
tests/simplicity-ui.cjs (new), shots/before, shots/after, simplicity-audit/.
