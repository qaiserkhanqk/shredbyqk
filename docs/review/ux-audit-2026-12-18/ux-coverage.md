# UX coverage: audit tooling, coverage ledger and performance (helper "ux-coverage")

Branch `claude/ux-coverage`, cut from `6d018ef4`. This helper built the audit tools and ran the baseline. It changed no
app code. The findings below are handed to the helpers who own those files (nav, food, journeys, specialist).

## What was built

| file | what it does | run |
|---|---|---|
| `tools/ux-audit/inventory.mjs` | Rebuilds the static control inventory from `index.html` and `coach.html` (screens and sections, including the legacy Health section; buttons, inputs, selects, summaries, links, text areas; hidden ancestry; closed folds; `data-*` routing) and compares it with the starter sheet `QK-Control-Inventory.csv` (made for ceec89a). | `node tools/ux-audit/inventory.mjs --csv <starter> [--out <dir>]` |
| `tools/ux-audit/route-graph.mjs` | Route graph: every navigation edge from markup (`data-go`, `data-tab`, `data-tabgo`, `data-back`, `data-home`, `data-mindview`, `href`), JS templates and calls (`tab(…)`, `go(…)`, `go:` objects, `onclick` wiring), deep links (`?tab=`, `?calm`, `?food=`, `?start=`), notifications (`sw.js`, `js/localnotify.js`) and the coach page; expected destination per control, aliases (`health`→`longevity`, `mind`→`brain`, `me`→`progress`) and the tab each screen lights. | `node tools/ux-audit/route-graph.mjs [--out <dir>]` |
| `tests/ux-audit-runtime.cjs` | Runtime audit (Chromium, synthetic people made by the real sign-up, every remote request answered locally) and the performance pass. Writes the coverage ledger and perf report. | `npm run audit:ux` (env `OUT=<dir>`, default `/private/tmp/claude-501/s/487708574527/scratchpad/ux-coverage/run`) |

`npm run audit:ux` runs all three; it is not part of `test:e2e`. Options: `PHASES=coverage` or `PHASES=perf`,
`AUDIT_QUICK=1` (two viewports, eight screens), `AUDIT_BUDGET_MIN` (coverage time budget, default 20 min; viewports not
started in time are listed as not run), `E2E_BROWSER=webkit|firefox` once those browsers are installed. The baseline
took about 9 minutes on the shared Mac (up to 16 minutes while the other helpers were running suites).

No new `js/` files. No app files changed.

## Baseline results (this branch, 6d018ef4 app code)

Committed: `coverage-ledger.md`, `.csv`, `.json` and `perf.md`, `perf.json` in this folder; the static inventory, the
starter diff and the route graph in `coverage/`.

Run: 515 s, Chromium 159, 8 viewport configurations (320×568, 375×667, 390×844, 428×926, 1280×800, 375×667 at 150%
and 200% text, and 390×844 for the active member), all completed. 28 requests left the app, all GET and answered
locally; 0 writes. 0 console or page errors.

| | discovered | exercised | passed | failed | blocked | excluded |
|---|---|---|---|---|---|---|
| Client screens (37 sections + Welcome) | 38 | 37 | 7 | 30 | 0 | 1 (legacy Health) |
| Coach page | 1 | 1 | 0 | 1 | 0 | 0 |
| Client controls | 1100 | 806 | 538 | 268 | 337 | 0 |
| Coach controls | 134 | 112 | 111 | 1 | 22 | 0 |

Totals reconcile: exercised = passed + failed; markup rows = seen + blocked + excluded (see the ledger). By role:
first-run 5 controls (all pass), new member 799, active member 795, coach demo 112. 71 navigation taps, all passed.
1915 keyboard focus stops recorded. Findings: P1 8, P2 262, P3 8 (nav 17, journeys 31, specialist 230 by screen; 255 of
them are one root cause, focus under the tab bar).

### Starter sheet comparison

501 client controls in today's markup (305 buttons, 102 inputs, 42 selects, 40 summaries, 11 links, 1 text area), the
same total as the starter sheet. 499 match; 2 "added" and 2 "removed" are one pair seen twice: the quick-log `kg+` and
`r+` buttons (`#qlog`, `data-ql="kg+"` / `data-ql="r+"`), which the starter sheet recorded with the text `'+`. Moved: 0.
The coach page has 15 sections and 57 controls in markup. 599 client controls and 77 coach controls exist only at run
time (drawn by JS from data) and so are not in the starter sheet; the ledger lists them by screen and list template.

### Route graph

362 edges, 0 with an unknown target. Two screens have no static way in: `health` (the legacy Health section: every
`tab('health')` is turned into Longevity by `canonicalTab`, so the section is never shown) and `gut` (opened only from
the Longevity list in `js/lghome.js` when its flag is on; the runtime audit reaches it directly).

## Findings

Severity follows the brief (P0 privacy/unsafe bypass/lost records/wrong client; P1 broken primary journey, incorrect
return or inaccessible essential control; P2; P3). Status: observed = seen by the runtime audit and checked by hand
in the code; inferred = seen by the audit only. Stable IDs come from the ledger (same ID on any branch while the defect
remains). None is fixed on this branch: the owners named below hold those files tonight.

| ID | sev | owner | status | finding |
|---|---|---|---|---|
| UXA-4ED519 | P1 | nav | observed | **Cycle's Back button does nothing.** `#cycle > .back` ("‹ Home") is shown by `js/app.js` (`$('#cycle .back').hidden = false`) but has no `data-back`, `data-tabgo` or handler, so two taps leave you on Cycle. Only the tabs get you out. |
| UXA-A86524, UXA-FC382C, UXA-E40660, UXA-43EEEC | P1 | nav | observed | **Back says "Longevity" but goes to a sub-screen.** On Your skin routine, Skin check (→ Skin), Scalp (→ Hair) and Hearing (→ Senses), `setBacks` in `js/app.js` relabels the button with the tab name (`HUB_NAME[hubOf(to)]`) when the target is not a tab. The markup already says "‹ Skin"; the relabel overwrites it. |
| UXA-452D9F | P1 | nav | observed | Skin routine → "Take the skin check" → Back lands on Skin, not on the routine you came from, and the label says Longevity. |
| UXA-B54D85 | P1 | nav | observed | Weekly report → leaderboard → Back ("‹ Me") lands on Me, not the report. Same-tab rule in `setBacks` (both screens light Home). |
| UXA-D45E55 | P1 | nav | observed | **No tab carries `aria-current="page"`.** The lit tab is shown only by the `on` class, so a screen reader hears five equal buttons. |
| FOCUS_HIDDEN (255 controls, 30 screens) | P2 | nav (CSS) | observed | **Keyboard focus lands under the bottom tab bar.** One root cause: the page has no `scroll-padding-bottom`, so Tab scrolls the next control just into view, which on every long screen is under the fixed `.tabs` bar (WCAG 2.4.11). Screenshot: `shots/ux-coverage/focus-under-tabs-before.png` (the focused Weekly report card half under the tabs at 375×667). Suggested repair: `html { scroll-padding-bottom: calc(<tab bar height> + env(safe-area-inset-bottom)); scroll-padding-top: <header height> }`. Each control has its own ID in the ledger so the fix can be checked control by control. |
| UXA-11B74B, UXA-783ED3, UXA-37F982 | P2 | nav | observed | No visible focus change on the Home tab, Talk to QK and the chat button (outline, shadow, background and border identical focused and unfocused). |
| UXA-ED0595 | P2 | nav | inferred | At 375×667, 320×568 and 200% text the chat button covers the centre of the Mind tab on Nutrition (hit test). Not confirmed by eye. |
| UXA-B6206A, UXA-631A0F | P2 | specialist | inferred | At 200% text the two call links in "Talk to someone now" on the Help screen run past the right edge (417 px wide on a 375 px screen). Help is a safety screen: worth a manual check. |
| UXA-16D018 | P3 [J] | nav | observed | Lab → Performance Lab → Back goes to Training, not back to Lab. This is the one-tab rule written on 4 Dec ("within one tab, back means that tab"); the label is honest. Whether Back should return to the previous screen inside a tab is QK's call. |
| UXA-59C0E2 | P3 [J] | nav | observed | Legacy Health section (`#health`, an empty shell that `renderHealthHub` in `js/app.js` still fills) can never be shown. Retire it, or keep it for a later decision. |
| UXA-A9BB2F | P3 | journeys | inferred | Coach page, move queue: the "Squad assessments …" row text is wider than its box at phone widths. |
| PARTLY_COVERED (5) | P3 | specialist | inferred | At 200% text, two Calm tools buttons sit half under the tab bar when scrolled to the middle; the Help call links half off-screen (above). |
| below 44×44 | design target | all | measured | 391 of 918 runtime controls are under 44 px in at least one viewport (most on Hair, Skin check, Senses, Rehab, Skin routine, Mind check). 14 are under 24 px in one dimension (rehab sliders `#jd_pain` etc. 16 px high, the credits links on Me, `#labBoardLink`); none fails WCAG 2.5.8 once its spacing is counted. Per-control sizes are in the CSV (`minW`, `minH`, `below44In`). |

Navigation taps: 71 real touch taps on navigation controls (data-go, tabs, tab-go, Back, Home; first, middle and last of
each repeated list) at 390×844 for the new and the active member, plus the coach page anchors. All 71 landed where the
route graph says.

### Performance (390×844, 5 runs each; see perf.md)

All on the shared Mac, headless, files served from disk (no network), so compare runs, not devices.

| measure | median | worst |
|---|---|---|
| Cold start to Home shown and ready (= interactive: no long task after) | 1235 ms | 1292 ms |
| Long-task time during start | 423 ms | 434 ms |
| Warm tab switch, first frame (Training / Nutrition / Longevity / Mind / Home) | 30 / 36 / 25 / 26 / 32 ms | 42 / 38 / 30 / 29 / 43 ms |
| Keystroke to next frame, food search (20 keys) | 33 ms | 513 ms |
| Tab key focus move to frame | 26 ms | 39 ms |
| Camera start (fake camera) to live track | 35 ms | 512 ms |
| Camera End to all tracks stopped | 273 ms | 448 ms (4 of 5 runs) |

- **First live camera session blocks the page** (P2, inferred, headless software GL): on the first run after load the
  page did not respond to End for over 15 s and the camera track stayed live 8 s after End (in both baseline runs);
  runs 2–5 stopped in 0.2–0.5 s. Likely the pose model loading on the main thread. Needs a phone check.
- **A WebGL context outlives its canvas** (P3): after the camera runs, one context from Training is on a detached
  canvas and not released (`loseContext` not called).
- **Home redraws 60 times a second while idle** (P3 [J]): the faint sparks behind every screen (`js/hero.js`, `ambient`)
  run an animation frame loop whenever a hero canvas is visible; it stops for reduced motion and hidden pages. A battery
  cost against a design choice: QK's call.
- No leaks found when every screen is opened twice: no growth in window/document listeners, intervals, audio or WebGL
  contexts on the second visit; 0 live media tracks after leaving screens; the 8 intervals all start on Home.
- The slowest keystroke took about half a second (513 ms, 1 of 20) while food results were being drawn.

The perf numbers are from a perf-only rerun after a measurement fix (the keystroke listener was being added once per
run); the coverage numbers are from the full run before it. The first-camera stall appeared in both runs.

### Keep / Move / Rename / Merge / Repair / Retire

| control | judgement | reason | task |
|---|---|---|---|
| Five bottom tabs | Keep + Repair | QK's five tabs; every tap landed right. Add `aria-current="page"` and a visible focus style. | finding your place |
| Cycle "‹ Home" | Repair | Dead button. Give it `data-back="today"` (or the hub it opens from). | leaving Cycle |
| Back on Skin routine, Skin check, Scalp, Hearing | Rename | Label must name where Back goes ("‹ Skin", "‹ Hair", "‹ Senses"), which the markup already does. | going back one step |
| Back after Weekly report → leaderboard | Repair | Return to the report you came from. | reading the weekly report |
| Chat button (`#chatFab`) | Move (small screens) | Covers the Mind tab's centre at 375×667 and narrower (inferred). | switching tabs |
| Legacy Health section | Retire [J] | Never shown; Longevity replaced it. | none |
| Back inside one tab (Lab → Performance Lab) | Keep [J] | Honest label, follows the 4 Dec rule; QK to decide. | going back one step |

## Not tested here, and why

| what | missing | manual script |
|---|---|---|
| WebKit and Firefox | Not installed (only Chromium is in `~/Library/Caches/ms-playwright`). Installing them is a ~0.5 GB download that needs QK's approval. | `npx playwright install webkit firefox`, then `E2E_BROWSER=webkit npm run audit:ux` and `E2E_BROWSER=firefox npm run audit:ux`. |
| iPhone, VoiceOver, Dynamic Type, the on-screen keyboard | No phone attached. Larger text was simulated by raising the root font size (rem sizes grow; the fixed 15 px body text does not). | On an iPhone SE and a 14 Pro: Settings → Accessibility → Larger Text at the largest size; open Help and check both call links are fully visible; with VoiceOver on, swipe to the tab bar and listen for "selected" on the current tab. |
| Real camera | Chromium's fake camera only. | On a phone: Training → squat → Start camera; End; check the camera light goes off within two seconds. |
| Controls that save, send, delete, pay or start media | Excluded on purpose (no force-clicks, no remote writes). Covered by the other helpers' journey tests. | – |
| States | New member with a plan and an active member only. Not here: safety hold, rehab active, cycle tracking on, coach-linked, expired trial, offline, empty and very long lists. 337 markup controls were never visible in these states; the ledger lists each with its screen. | Seed each state with the fixtures in `tests/lib/` and rerun `npm run audit:ux`. |

## Rollback

Tooling and docs only. Revert the branch's commits (`git log 6d018ef4..claude/ux-coverage`); nothing in the app depends on them.
