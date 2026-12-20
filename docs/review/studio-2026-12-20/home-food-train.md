# Studio: Home, Nutrition, Train and their sub-screens (20 Dec 2026)

Area `home-food-train`, branch `claude/st-home`. Brief §04 (Home), §05 (Nutrition), §06 (Training, substitutions;
Performance Lab not included). Behind the Studio gate (`?qkTheme=studio` or the owner switch `studioShell`, off).

## How it is built

- `js/studio-home-model.js`: the decisions, pure and unit-tested (week-strip states, the one primary action, the
  commitments denominator, steps / meal budget / sleep / Fitness Age lines, the small win, the next set, units).
- `js/studio-home.js`: one Studio block at the top of each of the eight screens. Loaded with `import()` only when the
  gate is open. Every number is read from the person's stored records through the existing accessors
  (`OPP.range`, `dayFigures`, `foodLeftToday`, `dayTotals`, `DIN.sleepRecent`, `liveFitAge(visibleTests())`,
  `dayWins/toCelebrate`, `suppGate`, `wlPlan`, `videoFor`). Every button runs the classic handler (the classic Today
  button, `resumeWorkout`, the workout ✓, `#busyBtn`, `#painBtn`, the food add bar, `[data-meto]`), so routing, consent,
  safety flows, undo and duplicate guards are the classic ones. No second engine, no new tab.
- `css/studio-home.css`: every rule scoped to `html[data-qk-theme="studio"]` (a unit test checks each selector). The
  file is injected by the module, so the shared `css/studio.css` and `js/studio-shell.js` are untouched.
- `js/app.js` (append-style): `studioPaint(id)` at the end of `tab()`, `studioRepaint()` in `persist()` and after the
  Today card, so any change, correction or deletion recalculates the open screen. Both return at once when the gate is
  closed. `sw.js`: the two new modules added to the offline shell (the existing `tests/sw.test.mjs` requires it).
- No image, video or 3D loads with these pages. Home's hero is typographic; Nutrition's hero is a drawn neutral plate.

## Route table

| Route | Status | Primary action | Data source | Flag | Test | Outstanding dependency |
|---|---|---|---|---|---|---|
| today (Home) | working | One action: safety (urgent note → Help; rehab safety-stop/medical/warning → Rehab) > active (resume workout with the exact set count; rehab today) > agreed follow-up (rehab morning check-in) > next scheduled (the classic Today button, proxied) | OPP.range, sessions, dayFigures, foodLeftToday, DIN.sleepRecent, liveFitAge, dayWins | studio gate | studio-home.test.mjs, studio-home-ui.cjs | Coach-assigned habits are not yet counted in the commitments ring (no stable per-day "agreed" record found); follow-ups other than the rehab morning check-in (coach assignment, blood retest) still show only in their classic cards |
| food (Nutrition) | working | Log a meal: opens recent and favourites first (the classic add panel); photo, search, barcode, voice, by hand and My recipes one tap away | dayTotals, foodLeftToday, #waterNow, suppGate | studio gate | both | The app keeps no meal photos (a photo is read, then dropped), so the hero is always the neutral plate. Showing the real last meal needs a consented photo store |
| train | working | Start and log sets (the classic start: resume, Start or the overview) | dayItems, plannedSets, wlPlan, sessions, OPP.range | studio gate | both | Week strip shows this week; older weeks stay in the classic history |
| workout | working | Log set = the classic ✓ of the next row (patch 03 Keep/Accept/Edit and the first-set feel follow) | the rendered worklog row, wlPlan | studio gate | studio-home-ui.cjs, train-flow.cjs | — |
| hybrid | illustrated (summary line only; classic screen below) | classic | — | studio gate | studio-home-ui.cjs | Full Studio layout of the hybrid week not built |
| progress | working (summary + backup, data sources, delete first) | Back up / Data sources / Delete data (classic `[data-meto]`) | — | studio gate | studio-home-ui.cjs | — |
| report | working (period and coverage line; classic report below) | classic | OPP.summary of last week | studio gate | studio-home-ui.cjs | The line covers training days; food and sleep coverage stay in the classic report |
| board | working (purpose and privacy line; classic board below) | Privacy (opens the classic privacy fold) | #bJoin state | studio gate | studio-home-ui.cjs | — |

## Brief checks covered

- Strip: Monday to Sunday, every day said in words (aria-label plus a visible legend): done (with "2 sessions"),
  upcoming, rest (and "held for safety"), rescheduled (moved here / moved to another day), missed ("you said you
  missed it" or "planned, not logged"), no plan. Selecting a day shows its view with "Back to today" and "Open in Train".
- Ring: the exact denominator ("1 of 2 done"); rest, held or paused days add nothing; unplanned extras never count
  against the person. The checklist links each item to where it is done and offers the classic receipt's Undo.
- Goal-neutral mode (`nocal.on`): no calorie figure on Home or Nutrition; meals are counted instead.
- One small win, celebrated once: `toCelebrate` with the same `winsSeen` list classic uses, remembered when shown;
  after that it stays as a quiet fact; undoing the action removes the record and so the win.
- Missing data is a visible gap ("No step data for today yet", "No sleep recorded for last night"), never 0. Fitness
  Age only when `liveFitAge` returns an estimate, labelled "estimate".
- Nutrition: one value (left, above, logged, or meals in calorie-free mode), then protein, carbs, fat, water; same
  totals as the diary, Home and Coach (`dayTotals`, `chatFoodToday`), checked in the browser test. Supplements line is
  `suppGate().sentence` (the shared doseGate). Photo route: the existing flow, which stages and asks before writing.
- Pakistani / UAE foods: the existing search finds roti, biryani, daal, chicken tikka, dates (khajoor), karak chai and
  chai (unit test). "Two cups of chai, one tsp sugar each" works with the existing My recipes: milk and sugar rows
  with grams (editable), two servings, sweetener swappable (sugar → gur) or removed. 1 level tsp sugar ≈ 4.2 g (USDA
  FoodData Central, granulated sugar household measure). Nothing new was needed.
- Train: first exercise still needing a set, set n of N, last successful load (last working set before today),
  proposed load (`wlPlan` → `rxFor`, with its safety caps), reps, rest, a large Log set button, kg/lb (the classic
  `#pUnit` setting). With pain on the lift or a restricted day the proposal is never above last time. Technique clip
  only from `js/exvideos.js` for that exact exercise, loaded on request (`preload="none"`), credit kept.
  "Equipment unavailable" opens the classic same-muscles swap sheet (or its honest "No close alternative").
  "This hurts" stops the rest timer and opens the classic pain flow. The rest timer is labelled a guide.
- Log set guard: a second tap within 800 ms [J] is the same tap (the Studio button moves to the next set at once, so
  without it a double tap logged two sets — found by the browser test).

## Tests

See the final report for counts. Unit: `tests/studio-home.test.mjs` (both zones, in `npm run test:unit`). Browser:
`tests/studio-home-ui.cjs` (classic unchanged; Studio journeys; 20 enter/exit cycles; time-zone change; screenshots
of the eight routes at 320/375/390/402/430 into `shots/home-food-train/`, browser emulation, not device results).
Existing `tests/studio-shell-ui.cjs`, `train-flow.cjs`, `food.e2e.cjs`, `home-final-ui.cjs` run through the lock.
