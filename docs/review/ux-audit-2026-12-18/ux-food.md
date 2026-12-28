# UX audit 18 Dec 2026 · Nutrition (helper ux-food)

Branch `claude/ux-food`, cut from `6d018ef4` (sw v303). Scope: the Nutrition tab (js/food.js, js/nocal.js, the food
sheet, the diet plan, water, supplements and the Nutrition CSS). Synthetic profile and local fixtures only; every
remote call stubbed. No phone attached: nothing here is a device, VoiceOver, camera or microphone result.

## Commits (revert any one on its own, newest first)

| Commit | What |
|---|---|
| `172120bf` | Nutrition tap targets to 44 × 44 CSS px; scroll margin under the "left" bar |
| `917bfa02` | Remove the dead earlier copy of the 5 Dec food CSS block |
| `ca57415d` | Journeys: Undo after remove, one save per double tap, microphone refused; new journeys test |
| `67753237` | Calorie-free mode: no calorie figures or spoken calorie totals in Nutrition |
| `4aa5aac1` | Remaining-macros bar only on the open Nutrition screen; new isolation test |

`67753237` builds on `4aa5aac1` (the bar's calorie-free text is in `4aa5aac1`); revert them together or newest first.
No new `js/` file. `sw.js` untouched.

## Tests

| Test | Before (unchanged code) | After |
|---|---|---|
| `tests/food-bar-isolation.cjs` (new, test:e2e) | 14 failed / 21 passed | 35 / 35 pass |
| `tests/food-journeys-1218.cjs` (new, test:e2e) | double tap on Add left Nutrition, run aborted; single-tap variant 7 failed / 22 passed | 29 / 29 pass |
| `tests/nocal.test.mjs` (3 cases added) | 1 of 11 failed | 11 / 11 pass |
| `tests/food.e2e.cjs` | 206 ok, then crashed at line 714 (`.cd-row`, pre-existing; passes on the branch) | 261 ok, 0 failed |
| `tests/nutrition-overlap.cjs` | — | 44 / 44 pass |
| Unit: fooddepth 58, foodplus, foodquick, foodrank, foodsync, foodtext, foods2, food-5of5, food-search-5of5, foodmemory, foodnotes, foodvision-edge, dept-supplements 39, supp-meds 13 | — | all pass |

Not run / not mine: `tests/foodclaude.test.mjs` needs `@anthropic-ai/sdk`, not installed here. `tests/foodvoice.test.mjs`
hangs on the unchanged base copy too (stopped after 60 s); pre-existing, not caused by this branch.
During the work my first bar guard broke 4 checks in `tests/food.e2e.cjs` (the bar appeared under the finger after a
field lost focus and ate the tap); fixed before commit by holding the bar back until the next scroll.

Screenshots (same seed, route and scroll; before taken on unchanged code): `shots/ux-food/`
- `food-bar-390x844-before.png` / `-after.png`, `food-bar-375x667-before.png` / `-after.png`: the bar when scrolled
  (looks the same by design; the change is when it is allowed to show). Diary rows are now 44 px high.
- `food-nocal-bar-390x844-before.png` / `-after.png`: calorie-free mode (sign-up choice). Before: "1,640 left",
  "760 kcal", "760" on rows. After: macros only.
- `food-nocal-top-390x844-before.png` / `-after.png`: the top of Nutrition in calorie-free mode.

## Defects

### D1 · P1 · fixed — The "left" bar could paint and take taps outside its state
- Repro (before): open Nutrition, scroll until the bar shows, focus the search field (phone keyboard). The fixed bar
  painted over the field being typed into and was the element hit at its centre. Tab switching relied on the
  IntersectionObserver alone, which does not fire when the screen hides with the summary already off-screen.
- Fix: one `syncLeftBar()` decides; shown only while `#food.on`, the summary is away and no text field has focus;
  a MutationObserver on `#food`'s class re-checks in the same task the tab changes; focus listeners are on the screen
  (nothing stacks on re-render); after a field loses focus the bar waits for the next scroll. No z-index change.
- Test: `tests/food-bar-isolation.cjs` checks paint (`getClientRects` + visibility), hit target (`elementFromPoint`
  at the bar's centre and on the bottom nav) and the accessibility tree, at top / scrolled / typing / results / portion
  sheet / yesterday / 9 rapid tab switches then each other tab / back / landscape 844 × 390 and back / 20 re-renders.
- Files: js/food.js (`initPlusUI`, `renderLeftBar`). Rollback: `4aa5aac1`.
- The bar has `aria-live="off"` already; no spoken totals from it when other tabs are open (tested).

### D2 · P1 · fixed — Calorie-free mode leaked calories on Nutrition, aloud and on screen
- Repro (before): choose "Hide calories" at sign-up (`profile.noCalories`) → Nutrition showed the full calorie
  summary, because `NOCAL.on()` read only `prefs.noCalories`. With either flag: calendar cells announced
  "760 kcal eaten of 2,400"; "Likely 730–790 kcal", "of 2,400" and bare row numbers survived the text scrub; the
  portion sheet (outside `#food`) showed "100 kcal"; the bar showed "1,640 left".
- Fix: `NOCAL.on()` uses `prefs.noCalories` when it is set, else the sign-up choice (so a later "show calories" in
  Your targets still wins); the switch shows that state; calendar says "food logged" / "nothing logged"; kcal spans
  marked `.kc`; the scrub also rewrites `aria-label` / `title` and watches the portion sheet.
- Tests: `tests/nocal.test.mjs` (1/11 failed → 11/11), `tests/food-bar-isolation.cjs` calorie-free block for both
  flags (text, accessibility tree, bare numbers, portion sheet, switch state).
- Files: js/nocal.js, js/food.js. Rollback: `67753237`.

### D3 · P1 · observed, not mine (js/app.js) — Home still shows calories for the sign-up choice
- Repro: sign-up "Hide calories" on, settings flag unset → Home card reads **"2,210 kcal left"** (probe run on this
  branch). `js/app.js:6274` checks only `S.prefs?.noCalories === true`.
- Suggested fix for the app.js owner: use `NOCAL.on(S)` there. `js/evidence.js:324` already reads both flags.
- [J] Two flags mean one choice. Unifying them (migrate `profile.noCalories` into `prefs.noCalories` once) is a
  product decision; `NOCAL.on()` now gives one answer either way.

### D4 · P2 · fixed — Remove (✕) in the diary had no Undo
- Repro (before): log a food, tap ✕ → gone; nothing offered to put it back.
- Fix: the same `toastAct` Undo pattern "Ate it" already uses; Undo restores the same entry once, at its place.
- Test: journeys "remove offers Undo", "Undo puts exactly that entry back, once", "on screen and in storage".
- Files: js/food.js. Rollback: `ca57415d`.

### D5 · P1 · fixed — Double tap on Add left Nutrition
- Repro (before): portion sheet → double tap Add. One entry is saved (good), but the second tap lands on the bottom
  tab under where Add was once the sheet closes, and the client is taken to Home.
- Fix: only a second tap on the same spot (±30 px) within 400 ms is dropped; any other tap goes through. (A first
  version dropped any tap within 400 ms and broke a fast search tap in `tests/food.e2e.cjs`; narrowed before commit.)
- Test: journeys "double tap on Add saves exactly one entry" and the rest of the run staying on Nutrition.
- Rollback: `ca57415d`.

### D6 · P2 · fixed — Double taps on "Ate it" and on supplement Skip/Taken
- "Ate it": the next meal's "Ate it" is drawn where the first was; a double tap logged two meals. Now a second tap
  within 700 ms is ignored (inferred from layout; guard is covered by the existing food.e2e "Ate it" checks).
- Supplements: Undo is drawn where Skip was; a double tap skipped then un-skipped. Now a second tap on the same
  supplement within 700 ms is ignored. Test: journeys "a double tap on Skip leaves it skipped", "dose and list
  unchanged", "Undo clears the skip". No dose is ever changed by these controls.
- Rollback: `ca57415d`.

### D7 · P2 · fixed — Microphone refused gave advice that cannot work
- Repro (before, mocked recogniser returning `not-allowed`): toast "Didn’t catch anything. Tap the mic and say it
  again."; focus stayed on the mic.
- Fix: "The microphone is off for Shred. Type what you ate, or allow the microphone in your phone’s Settings.", the
  search box gets focus, nothing logged. Test: journeys "microphone refused" (3 checks). Rollback: `ca57415d`.
- Unverified on a phone: the native iOS recogniser's denied code is not exercised here.

### D8 · P2 · fixed — Nutrition tap targets under 44 × 44
- Measured at 390 × 844 before: Remove ✕ 19 × 44, food rows 40 high, Recent/Favourites "+" 36 × 36, plate-check
  − / + 34 × 34, favourite star 40 × 40, drink-family chips 40 high, meal choice 33 high. All now ≥ 44 × 44 by size
  and padding only; no font size changed. Scoped to `#food` / `#foodSheet`. Rollback: `172120bf`.
- Left as is (Keep): checkbox inputs (8 × 13) inside full-width labels — the label is the hit area.
- Not mine: shared `.sheet-back` "‹ Back" is 348 × 43 (shared sheet CSS) → for the shared-CSS owner.

### D9 · P3 · fixed — Duplicate CSS
- `css/styles.css` held the "Food additions 2026-12-05" block (through the live-dot reduced-motion rule) twice plus
  a second `.food-cal` line. Both copies top-level, same selectors, no `!important`, media or layer difference; each
  removed line has a later identical copy (checked line by line), so the later copy always won. Removed the earlier
  one; overlap and isolation tests unchanged. Rollback: `917bfa02`.

### D10 · P2 · observed, not fixed — "Log food" is under the bottom nav on a 320 × 568 phone
- Measured on first open: "+ Log food" (plan card header) top 539 px, bottom nav top 469 px → starting a log takes a
  scroll first. At 375 × 667 it sits just above the nav (523–567 vs 568); at 390 × 844 at 493. One tap on it focuses
  the search box at ≈ 90 px from the top (clear of the bar) at all three sizes.
- Not changed: moving it (or adding a second button under the summary) changes the 15 Dec launch-brief order and the
  chat button's steering in `js/chatui.js` (`#planNow [data-logfood]`), which is shared. [J] Suggested: move the
  existing button to a row directly under the day summary (brief: "date, compact remaining summary, visible Log food,
  then plan and diary") and update the chatui selector in the same change.

## Controls and placement judged

| Control | Verdict | Reason · task |
|---|---|---|
| `#foodLeftBar` (fixed "left" bar) | Repair | Right content, wrong state rules (D1). Task: check what's left while scrolling the diary. |
| `[data-logfood]` "+ Log food" in My diet plan | Keep (Move at 320 px is [J]) | One tap scrolls to and focuses search at 375 and 390. Task: begin logging. |
| `#foodAddBar` below plan and supplements | Keep | Deliberate 15 Dec launch-brief §05 order; the shortcut above gives one-tap access. Task: log food. |
| Search, then Recent/Favourites, voice, barcode in the add bar | Keep | Order already search-first; photo appears only when the photo server is set up (existing check). |
| Serving stepper and date beside Add in the portion sheet | Keep | Serving shown directly above Add; date follows the day chosen in the strip (journeys: yesterday's edit stays on yesterday). |
| Diary ✕ Remove | Repair | Now 44 × 44 with Undo (D4, D8). Task: fix a mistake. |
| Plan "Ate it" / "Swap" | Keep + guard | Undo already existed; double-tap guard added (D6). Swap keeps calories and protein (existing test). |
| Supplement Taken / Skip / Undo | Keep + guard | Separate from food logs; double-tap guard (D6); no dose change possible from here. |
| Calendar strip in calorie-free mode | Repair | Tick / dash and words instead of kcal (D2). [J] over/on colour now hidden in that mode. |
| "Voice: English only" checkbox | Keep | Label row is full width and ≥ 44 high; the small input is not the target. |
| Logged / Planned / Suggested | Keep | Diary shows logged items; plan meals "still to eat today" sit under their meal with Ate it / Swap; suggestions (protein ideas) are chips in the summary. Kept apart already (existing food.e2e checks). |

## Journeys automated (tests/food-journeys-1218.cjs unless noted)

Two cups of chai (search → sheet → + twice → Add) · change the serving from the diary · edit yesterday (stays on
yesterday, no copy on today) · remove and Undo · no results (message and a next-step button) · microphone refused ·
camera refused for barcode, then an unknown typed number (stays on the sheet, nothing logged) · double tap on Add
(exactly one entry, stays on Nutrition, survives reload) · totals agree: Nutrition "left" = Home "kcal left" =
`foodLeftToday()`, Training's `dayFigures` eaten = Nutrition eaten, weekly report average = the fixture days
(2,200 kcal) · supplement Skip double tap, dose unchanged, Undo. Ambiguous photo (three disagreeing mock reads,
consensus, nothing saved before "Log it"), water, Swap and "Ate it" Undo are covered by `tests/food.e2e.cjs`
(lines ~287–318, 411–440), green on this branch. Supplement interactions and holds: `tests/dept-supplements.test.mjs`
(39) and `tests/supp-meds.test.mjs` (13), green; no change made there.

## [J] items for QK
1. Calorie-free mode: keep or hide the over/on colour on calendar days (now hidden; a colour can still say "too much").
2. One calorie-free flag instead of two (`profile.noCalories` from sign-up, `prefs.noCalories` from Your targets).
3. "+ Log food" position for small phones (D10).

## Could not test here (no phone attached)
- **iPhone keyboard and the bar** — emulation focuses the field but has no on-screen keyboard. Manual: iPhone,
  Nutrition, scroll until the "left" bar shows, tap the search box → the bar should disappear while typing and come
  back after you scroll.
- **VoiceOver** — Manual: calorie-free on, VoiceOver on, swipe through the date strip and diary → no "kcal" or calorie
  numbers spoken; days say "food logged" / "nothing logged".
- **Microphone permission on iOS** (native Speech plugin) — Manual: Settings → Shred → Microphone off; Nutrition → "Say
  what you ate" → expect the "microphone is off" message and the search box focused.
- **Camera barcode** — Manual: deny camera, tap "Scan barcode" → message offers typing the number; allow camera, scan
  a real product, check one entry is added.
- **Real double tap on a touchscreen** — Manual: double tap Add on the portion sheet → one entry, still on Nutrition.
