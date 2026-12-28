# Placement review: overnight UX audit, 18–19 December 2026

Rule followed: compare the current rendering first, keep a placement that works, change only what reduces confusion or effort, rerun the same task. The full per-control tables, with reasons, are in each area's write-up: `ux-nav.md`, `ux-food.md`, `ux-journeys.md`, `ux-specialist.md`. The machine-checked list of every control is `coverage-ledger.md` (baseline) and `coverage-ledger-after.md` (after).

Before/after pictures (same fixture, viewport, route and scroll) are in `shots/<area>/<name>-before.png` / `-after.png`.

## What moved or changed, and the task it helps

| Control | Decision | Before → after | Task improved | Cost to other tasks | Evidence |
|---|---|---|---|---|---|
| Back on Skin routine, Skin check, Scalp, Hearing | Rename + Repair | "‹ Longevity" (going to Skin/Hair/Senses) → "‹ Skin" etc., same name read aloud, same scroll, focus back on the opener | going back one step | none | shots/ux-nav/back-label-* |
| Brain check Back | Repair | from Longevity went to Mind and lit Mind → returns to where it was opened, that tab stays lit | checking mood from Longevity | none | shots/ux-nav/braincheck-from-longevity-* |
| Cycle Back | Repair | inert → "‹ Home / ‹ Me / ‹ Longevity" by origin | leaving Cycle | none | nav-route-ui.cjs |
| Lazy screen that fails to load | Repair | blank page → inline "This page didn't load" with Try again and Back | recovering offline | none | shots/ux-nav/lazy-fail-* |
| "Something hurts? Pain or injury help" (Training) | Move (added outside the fold) | only inside closed "Change programme" → also a line on Training itself | pain → safe route | one more line on Training | shots/ux-journeys/train-pain-* |
| Me account links | Move (index added) | Backup and Delete were 2,000+ px down → a row under the title links Data sources, Back up, Delete data | Me → account control | one row | shots/ux-journeys/me-top-*, me-settings-* |
| "Deep analysis key (test)" | Move | in the ordinary settings list → inside App health & diagnostics (show/hide logic unchanged) | keeps test tools out of client paths | none | ux-journeys.md |
| "Delete all my data" | Rename | → "Delete all data on this phone" (reads apart from "Delete my coach account") | not confusing wipe with account deletion | none | ux-journeys.md |
| Nutrition "left" bar | Repair | drew over the search box while typing and took the taps → only on open Nutrition, summary scrolled away, no field focused | logging food | none | shots/ux-food/food-bar-* |
| Calorie-free mode on Nutrition and Home | Repair | kcal still shown on calendar (read aloud), bar, portion sheet and Home → hidden everywhere | calorie-free clients | none | shots/ux-food/food-nocal-* |
| Diary ✕ Remove | Repair | no Undo, small → 44 px with Undo | fixing a mistake | none | food-journeys-1218.cjs |
| Talk to QK, Me settings rows, sheet Back | Repair | 40 px / 24 px / 43 px → 44 px (text unchanged) | tapping reliably | none | ux-journeys-1218.cjs |
| Header and tabs at 150 % / 200 % text | Repair | labels ran together, wordmark cut, Me over the date → chrome stops growing at a fixed size (page text still scales) | larger-text users reach every tab and Me | tab labels do not grow past the cap ([J]: icon-only alternative) | shots/ux-journeys/header-200pct-* |
| Help now in Mind tools | Repair | not reachable from Brain and mood check and full-screen tools → on every step | urgent help | none | shots/ux-specialist/braincheck-*, calm-* |
| Gratitude streak line on a hard day | Repair | "4 days in a row. Same time tomorrow." after mood 1 → no streak line | no pressure on distressed users | none | shots/ux-specialist/mind-journal-* |
| Weekly report win | Repair | invented "You showed up" for an empty week → nothing claimed | trust | none | shots/ux-specialist/report-* |
| Cycle off state | Repair | told men/under-18s to turn on a hidden switch → eligible adults get one button to Cycle's consent; others are not told | cycle consent | none | shots/ux-specialist/cycle-off-* |
| Senses result | Repair | part-answered area said "Nothing stands out" → "1 of 5 answered" | honest results | none | shots/ux-specialist/senses-* |
| Emergency call rows | Repair | ran past the screen edge at 200 % → label wraps, number stays whole | calling for help at large text | none | coverage-ledger-after.md |
| Keyboard focus | Repair | 255 controls scrolled under the tab bar → scroll padding clears it; Home tab, Talk to QK, chat button now show a focus ring | keyboard and switch users | none | coverage-ledger-after.md |

## What stayed, and why (one reason each)

| Area | Kept | Reason |
|---|---|---|
| Navigation | Five tabs, Home in the centre, Me beside the avatar | Already reachable at every size tested; only `aria-current` added. |
| Home | One leading card per state | Checked for new, rest, active, safety hold, completed, missed week, returning: exactly one main action each, no workout pitch during a hold. |
| Home → workout | 2 taps (Start opens the overview sheet) | QK's 4 Dec design; the sheet carries the safety and swap choices. [J] |
| Training calendar | Above day details | Already in place; day state now announced (`aria-pressed`, today `aria-current="date"`). |
| Nutrition | Log-food bar below plan and supplements | Deliberate 15 Dec order; the shortcut above gives one-tap access. |
| Nutrition | Search first, then recent/favourites, voice, barcode | Order already matches the brief; photo appears only when the photo server is set up. |
| Nutrition | Logged / Planned / Suggested | Already kept apart (diary, "still to eat today", chips). |
| Longevity | Tile grid, each to its own screen | All 11 tiles open the matching screen at both phone sizes. |
| Bloods / family | Upload first | Primary action first; chips scroll sideways by design. |
| Mind | Brain and mood check, interrupted | An interrupted check saves no score (tested). |
| Reader / Quran | Opt-in, unchanged | Opens without errors at both sizes; faith content stays optional. |
| Cycle | Consent, under-18 lock, hidden for men | Rules unchanged; flows pass `cycle-ui-flow` and `onboarding-ui`. |
| Talk | Support status lines | States pending / delivered / seen honestly. [J] what the field does after a person is asked. |
| Report / board | "Last week / This week so far", "This month · prizes / This week" | The period is explicit; board private by default. |
| 3D atlas / replay | Open/close, route switches, no-WebGL fallback | No dialogs or contexts left after repeated switches; play is user-started. |
| Coach page | Alerts → Needs you today → This week; name beside each action; broadcast preview | Outstanding items first, identity with the action, confirm before send. |
