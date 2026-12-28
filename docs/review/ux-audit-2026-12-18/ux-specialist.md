# UX audit, 18 Dec 2026: specialist screens (stage 4)

Helper: ux-specialist. Branch `claude/ux-specialist`, cut from `6d018ef4`. Not pushed.

Scope: Longevity and its rows (bloods, family, body and heart, skin and hair, gut and senses), Mind (brain, Brain and mood check content, calm, help), reading and faith, Cycle content, Talk, report and board, 3D atlas, movement, athlete, watch/sync (phone side), coach page. The router, Back wiring, Nutrition, Home, Training, onboarding, Me and header belong to other helpers and are only noted here.

How it was checked: Chromium (Playwright) at 390×844 and 375×667 with synthetic accounts and fixed clock (16 Dec 2026, 14:00 Dubai). Remote calls blocked or faked. `tools/ux-specialist-sweep.cjs` opened all 30 screens at both sizes and recorded every visible control, its size, its `data-go` target, unnamed controls, overflow, word-list hits and page errors. Before-screenshots were taken from unchanged code (`BASE=HEAD` overlay) at the same seed, size, route and scroll.

No usability scores are given. Nothing was run on a phone, with VoiceOver, a camera, a watch or real audio output.

## Sweep result (both sizes, blank synthetic account)

- 0 bad `data-go` targets, 0 page errors on all 30 screens.
- Every Longevity tile opens its own screen: Heart → vitals, Bloods, Family, Skin, Hair, Gut, Brain check, Senses, Fitness age, Body → bodycomp; the Gut card opens the gut guide sheet; "Explore body systems" opens the Atlas.
- Small targets (under 44 px) are common on the specialist screens: bloods 82, hair 55, senses 34, skin check 29, Brain and mood check 26, skin and skin routine 24. Most are 40 px chips, 33×32 "More" toggles and native checkboxes. Recorded, not changed (see "Not changed" below).
- Word list: "diagnosis" appears only in protective lines such as "Not a diagnosis" (longevity, bloods, bodycomp, skin routine). Keep: they deny a diagnosis, and the rule names "diagnose". "accurate" appeared on vitals and coach; both fixed (D1, D5).

## Defects

### D1. Mind: Help now not one tap away on every Mind step. P1, fixed
- Repro: Mind › Brain and mood check: no Help now link above the check or beside the questions. Mind › any full-screen tool (journal, gratitude, breathing): the overlay covers the app header, so Help now cannot be reached without closing the tool first.
- Fix: Help now in the Brain and mood check head and beside the questions; Help now in the full-screen tool's top bar (closes the tool, opens Help). Both 44 px.
- Test: `tests/ux-specialist-1218.cjs` Mind sections. Before 3 pass / 11 fail of 14; after 16/16.
- Files: `index.html`, `js/braincheck-ui.js`, `js/brainui.js`, `css/styles.css`. Rollback: revert `efd4a6cd`.
- Screens: `shots/ux-specialist/braincheck-before.png` / `-after.png`, `mind-journal-before.png` / `-after.png`.

### D2. Support links 32 px tall. P2, fixed
- Repro: Peace › "Need support?" measured 104×32. A generic `.linkbtn { min-height: 32px }` later in the stylesheet overrode `.support-top`.
- Fix: `.linkbtn.support-top { min-height: 44px }`. Test: same file, before fail, after pass. Rollback: `efd4a6cd`.
- Screens: `calm-before.png` / `calm-after.png`.

### D3. Streak lines shown on a very low day. P2, fixed
- Repro: log mood 1, then save gratitude: "That is day one. Same time tomorrow." / "4 days in a row." The Mind tile showed the streak too.
- Fix: new `distressed(S)` in `js/mood.js` (latest mood in the last 3 days at 2 or below, or a Brain and mood check in the last 14 days banded moderate or worse). When true, the save line is "Small things count. Come back to this whenever it helps." and the tile drops the streak. A good day is unchanged.
- Tests: `tests/ux-specialist-1218.test.mjs` 9 unit cases (before: not exported; after 9 pass), browser checks in `ux-specialist-1218.cjs`. Rollback: `efd4a6cd`.
- **[J1]** the two thresholds (mood ≤2 within 3 days; PHQ band moderate+ within 14 days) are judgement, not cited. Needs product/clinical sign-off.

### D4. Hearing in noise kept playing after you left. P1, fixed
- Repro: start the test, leave the screen while the noise file loads → the noise starts on whatever screen you are on (1 looping source left). Start, then send the app to the background → noise keeps playing. Stop button 32 px.
- Fix: a start token cancels a start that resolves after you left; leaving or going to the background stops the noise, drops the partial run (unscored) and offers Start again with a short note. Stop 44 px.
- Test: `ux-specialist-1218.cjs` hearing section 2/6 before, 6/6 after; `tests/hearing-ui.cjs` 11/11, `hearing.test.mjs` 15/15 still pass.
- Files: `js/hearing-ui.js`. Rollback: revert `48deb59f`. Real audio routing on a phone: unverified (script M2).

### D5. "accurate" on vitals and coach. P3, fixed
- Vitals: "How close is this to a clinic reading?", "Less reliable if your heartbeat is irregular." (`efd4a6cd`).
- Coach page: "How accurate is QK?" → "How often is QK right?" (`b6a139fa`). Unit check 9/10 before, 10/10 after.
- Still open: `js/app.js` ~2765 vitals fail message "too low for an accurate result" (app.js not owned; for ux-journeys or the router owner).

### D6. Weekly report invented a win. P2, fixed
- Repro: new account, Progress › Week in review, last week: "✓ You showed up and opened the app. That is where it starts." The account did not exist that week; with nothing logged the line is not true either.
- Fix: a week before sign-up says "This week was before you joined. Your wins start from your first week."; an empty week says "Nothing logged this week. One session, check-in or meal next week starts this list."
- Test: `ux-specialist-1218.test.mjs` report checks 0/2 before, 2/2 after; `tests/report.test.mjs` passes. File `js/report.js`. Rollback: revert `664e5226`.
- Screens: `report-before.png` / `report-after.png`.

### D7. Cycle off: told to "turn it on in Profile". P2, fixed
- Repro: Cycle with tracking off showed only "Period tracking is switched off. Turn it on in Profile." For a man the Profile switch is hidden; for under-18s it is locked; for an adult woman it is a detour when Cycle has its own consent step.
- Fix: if Me's "Private tools: Cycle" button would show (adult woman who has not hidden Cycle; the same rule as `drawMeCycle`), the screen says "Period tracking is off. Nothing about your cycle is saved." with one button "See how it works, then choose", which opens Cycle's own consent step. Tracking stays off until she agrees there. Everyone else sees "Period tracking is off." only. No eligibility, consent or flag rule changed.
- Test: `ux-specialist-1218.cjs` cycle section 1/4 before, 4/4 after. `cycle-ui-flow.cjs` 28/28, `onboarding-ui.cjs` 41/41 still pass. File `js/cycle/ui.js`. Rollback: revert `2c1a991d`.
- Screens: `cycle-off-before.png` / `cycle-off-after.png`.

### D8. Mouth, eyes and ears summed up a part-answered area. P2, fixed
- Repro: answer one "Mouth and teeth" question "No"; the result tile said "Nothing stands out" for the whole area.
- Fix: an area with some answers says "1 of 5 answered" until every question is answered; then "Nothing stands out" or "N to work on" as before.
- Test: `ux-specialist-1218.cjs` senses section 1/2 before, 2/2 after. File `js/senses-ui.js`. Rollback: revert `3d46f215`.
- Screens: `senses-before.png` / `senses-after.png`.

### D9. Test fixed, not the app: phonefix-ui tile map
`tests/phonefix-ui.cjs` "every Longevity tile goes where its label says" failed on the baseline because its map lacked the Gut tile (which does open `#gut`). Added `gut: 'gut'` with a dated comment (`214fa26d`). Now 29/29.

## Findings not fixed (for other owners or for QK)

- **F1. Talk to a person, after asking (P2, observed) [J2].** After "Ask a person to get back to me", Talk still shows a field "Anything you want to say first (stays on this phone)" and a button labelled **Send**. Text typed there is screened for safety, then cleared: not sent, not kept. Suggest either hiding the field once asked, or a label that says what happens. Needs a product call because the field is also the crisis-word screen. File `js/talk-ui.js` (mine), left unchanged.
- **F2. Back labels (ux-nav).** Skin routine and skin check say "‹ Longevity" but return to Skin; Scalp returns to Hair; Hearing to Senses. Cycle Back target null. The sticky Back button overlaps the first heading when scrolled (seen on senses-after.png).
- **F3. `js/app.js` vitals fail text** says "accurate" (see D5).
- **F4. Small targets (P3).** Chips 40 px and "More" toggles 33×32 across bloods, hair, senses, skin check, Brain and mood check. A shared CSS change (`.chip`, `.mchip`, `.lp-more`) would touch every screen including ones other helpers own; left for the integrator.
- **F5. Atlas without WebGL (P3, observed).** The static fallback's Close / zoom / Reset buttons are small and unstyled. `js/atlas-v2/viewer.js` is a minified bundle; not edited.

## Placements judged

| Row | Control / placement | Decision | Reason |
|---|---|---|---|
| Longevity | Tile grid, each tile → own screen | Keep | all 11 tiles open the matching screen at both sizes |
| Longevity | "Your picture" rows; Apple Health row on the website | Keep | the row says "Only in the Shred app on iPhone" and opens Progress › Apple Health card, which explains why a website can't connect; it is not counted in "N of M connected" |
| Longevity | "Not a diagnosis" lines | Keep | protective wording |
| Bloods / family | Upload first, "What should I test?" open | Keep | primary action first; chip row scrolls sideways by design |
| Body and heart | vitals explanation | Rename | "accurate" removed (D5) |
| Skin and hair | Skin check, routine, scalp entries | Keep | open the right screens; Back wording is ux-nav's (F2) |
| Gut and senses | Senses result tiles | Repair | D8 |
| Gut and senses | Hearing in noise | Repair | D4 |
| Mind | Help now on Brain and mood check and in full-screen tools | Move/Repair | D1 |
| Mind | Gratitude streak lines | Repair | D3 |
| Mind | Brain and mood check, interrupted | Keep | interrupted check saves no score (tested) |
| Mind | Calm "Need support?" / "Need support now?" | Keep, enlarged | D2 |
| Reading and faith | Reader, Quran | Keep | opt-in, opens, no errors at either size |
| Cycle | Off state | Repair | D7 |
| Cycle | Home card, consent, under-18 lock, men hidden | Keep | unchanged rules; flows pass `cycle-ui-flow` and `onboarding-ui` |
| Talk | Support status ("You asked for support… Not sent: you are not signed in") | Keep | states pending/delivered/seen honestly |
| Talk | Field + "Send" after asking | [J] | F1 |
| Report | "Last week / This week so far" | Keep | the period is explicit |
| Report | Empty-week win | Repair | D6 |
| Board | "This month · prizes" / "This week", privacy fold | Keep | explicit period; private by default |
| 3D atlas | open/close, Escape, route switches ×3, no WebGL | Keep | 0 dialogs left after repeated switches; context-loss handled; static views without WebGL; play is user-started |
| Coach | Order: Alerts, Needs you today, This week, then team, messages | Keep | outstanding items first |
| Coach | Client name beside each action ("Send to Jon", "Check in ›") | Keep | identity shown with the action |
| Coach | Change client quickly (tap two "Needs you" rows) | Keep | detail shows the second client |
| Coach | Broadcast | Keep | preview, recipient list and count, confirm before send; demo skips the network |
| Coach | "How accurate is QK?" | Rename | D5 |
| Coach | Jump-link bar wider than 390 px | Keep | horizontal scroller by design |

## Not tested here (no hardware). Manual scripts, all unverified

- **M1 Camera (gait, scan, skin check, scalp, combine, Performance Lab):** on iPhone, open each, allow camera, record one rep or photo, leave mid-capture with the Home tab, come back. Expect: camera light off after leaving; no partial result saved or scored; Start offered again.
- **M2 Audio (Hearing in noise, Sukoon/calm):** wired and Bluetooth headphones. Start Hearing, press the side button to lock mid-test. Expect: noise stops; unlock shows "The test stopped when you left the app"; no saved run. Repeat with an incoming call.
- **M3 Watch sync:** pair a watch, end a workout on the watch, open the app. Expect: one session (not two) with the watch named as source and a "last synced" time; turn Bluetooth off, expect an honest "out of date" with a way to fix.
- **M4 WebGL on device:** open Explore body systems, rotate, pinch-zoom, Reset, switch tabs five times, lock and unlock. Expect smooth return, no blank canvas, no growing memory in Xcode's gauge. Repeat with Reduce Motion on.
- **M5 VoiceOver:** Brain and mood check, swipe through: Help now is read first; each answer chip reads its pressed state.

## Tests run (this branch)

- Unit: `ux-specialist-1218.test.mjs` 12/12; report, mood, braincheck, brain-mind, brain, wording-sweep 7/7, reflect, sw, dept-mind 26, helpnow 19, hearing 15, rundrills, syntax (549 files): all pass.
- Browser, one at a time: `ux-specialist-1218.cjs` 29/29; `hearing-ui.cjs` 11/11; `nav-fixes.cjs` pass; `mood-ui.cjs` pass; `mind-checkin-1215.cjs` pass; `cycle-ui-flow.cjs` 28/28; `onboarding-ui.cjs` 41/41; `phonefix-ui.cjs` 29/29 (28/29 before D9).

New js files: none. New tool: `tools/ux-specialist-sweep.cjs`. `sw.js` unchanged.
