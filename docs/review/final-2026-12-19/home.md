# Home and navigation — QK final brief §4 (19 Dec 2026)

Helper area: `home`. Branch `claude/fb-home`, from `claude/final-brief` at `5a617201`. Not pushed, not merged.
Head SHA: see the commit that adds this file (`git log -1 claude/fb-home`).

## What Home is now

Top to bottom, on every width:

1. **Daily name of Allah** (`#faithCard`): first, compact one-row card. Arabic marked `lang="ar" dir="rtl"`. The verse,
   help text and reminder stay one tap away. Hidden only by the existing rules (Hide, or a secular calm choice).
2. **Your scores** (`#scoreCard`): one grid of eight tappable tiles: Health, Nutrition, Activity, Workout, Sleep,
   Recovery, Brain, Fitness age (Fitness age is left out when the member hid it). At most four across; with large text
   the tiles get fewer and wider. No new metric: Sleep is the average of the hours typed on the morning card (the same
   nights Brain already reads), Brain is the existing habit score, Fitness age the dated estimate.
   - Missing = a neutral dash and "no data yet" for screen readers. 0 shows only for an observed 0.
   - A tap opens one panel: **From** (source), **Time** (window), one reason, **Next step** with one button, and
     **Something wrong?** (where to correct it). Focus stays on the tile; `aria-expanded` says which tile is open.
   - Sleep reads "Sleep duration … hours", "Duration only, not sleep quality". Brain reads "Brain habits … A habit
     measure … It does not test memory or thinking". Fitness age reads "estimate N years … an estimate in years".
3. **My standing** (`#homeStanding`): this week's and this month's points and rank together, each period labelled
   with its dates, headed "Points, not health scores". States read differently: not linked to a coach ("Not ranked",
   join through your coach), private ("Private · points only"), rank hidden, offline (saved rank marked "saved,
   offline", or "Offline" with nothing saved), stale (older than 6 h: "as of …"), unavailable ("Rank not available
   yet"). No rank is ever invented. A rank saved under another account or coach community is refused
   (`js/boardstate.js` `usable`, read-only). The gap line ("12 points behind #3") is the board's own saved text, shown
   only with a usable rank. No other member's name is read or stored by Home.
4. **Today's priorities**: one primary card (quick-start card *or* Today card, never both), then at most two short
   actions ("Change today's session", "Finish setting up your plan"). Work in progress shows "Continue workout".
   Then today's wins (`#homeWins`), the week strip, the tour, the greeting, and the rest as before.

The permanent "Get help now" card is gone from ordinary Home, with its start-up DOM writes. Help stays in Mind (Help
now), in Talk, and in the contextual urgent routes. The Urdu crisis line moved to the Help screen (`#helpUr`,
`dir="rtl" lang="ur"`), filled from `js/safety.js`. Membership → "Get help" now opens the Help screen.

Navigation: the five labelled bottom tabs stay (Training, Nutrition, Home, Longevity, Mind); Me stays for settings.
From 900 px the same `<nav>` becomes a labelled left rail (CSS only: one navigation, same buttons, same
`aria-current`). No drawer.

## Changes, file by file

- `index.html` — Home order: faith → `#scoreCard` → new `#homeStanding` → priorities → new `#homeWins` → greeting
  (moved down, orb 44 px); `#qkHelp` removed; `#helpUr` added to the Help screen.
- `css/styles.css` — compact faith row; score grid, tiles, panel; My standing; Home gap 10 px; left rail ≥ 900 px.
- `js/homecard.js` — `standing()` takes the account and coach and refuses others' saved ranks; `homeSummary` adds
  the standing state, online flag and period dates; new `scoreTiles()` and `standingView()` (pure data).
- `js/scoreview.js` — `renderScores` (grid + one panel, focus kept), `renderStanding`, `renderScoreCard` draws the
  grid, standing and wins into their own boxes; the old ring/helix/details layout removed.
- `js/app.js` — compact faith markup; removed the `#qkHelpLine`/`#qkHelpUr` writes; Help screen fills `#helpUr`;
  `renderHomeScore` passes `uid`, `online` and the two new boxes; `homeLead` passes recovery/restriction.
- `js/homeplan.js` — `primaryCard` lets a recovery day or a restriction beat the quick-start card.
- `js/today.js` — the hold step carries `strict` (one field).
- `js/todaycard.js` — a strict hold says "Rest today." with no walk or mobility suggestion.
- `js/talk-ui.js` — Membership "Get help" opens the Help screen.
- `tests/home-order.test.mjs` (new), `tests/home-final-ui.cjs` (new), `package.json` (both added).
- Updated for the deliberate change, each with a dated comment: `tests/home-first-screen.cjs`,
  `tests/home-context.cjs`, `tests/ux-journeys-1218.cjs`, `tests/todaycard-ui.cjs`, `tests/ux-nav.cjs`,
  `tests/feedback-ui.cjs`, `tests/walk-wins-ui.cjs`.

## Reference patch (28bc5749) — reviewed hunk by hunk

| Hunk | Decision | Why |
|---|---|---|
| index.html: score card straight after the faith card | Adapted | Kept, plus separate `#homeStanding` and `#homeWins` so the brief's order (standing before priorities, wins after) holds |
| index.html: remove `#qkHelp` | Ported | Brief: no permanent help card |
| index.html: hero below the tour, orb 44 | Ported | Nothing above the daily name |
| index.html: remove `#snapMeal` | Rejected | The Nutrition helper owns the duplicate camera button; left untouched |
| css: `.hs-grid` 4 columns, 3 under 22 rem | Adapted | At most 4 across, rem-based min width so large text gets fewer, wider tiles |
| css: `.hs-metric` 46 px rings, compact faith, `.hs-stand` | Adapted | 36 px rings and tighter padding to keep the priorities card on the first screen at 390 × 844 |
| scoreview: eight tiles with aria labels and a detail panel | Adapted | Data moved into `homecard.scoreTiles` (testable); panel gained source, window, action and correction route |
| scoreview: Sleep tile from Brain's sleep pillar points | Rejected | Shows points labelled as duration; now the average hours typed, with "h" |
| homecard: uid/coach check on cached rows, `privateBoard` | Adapted | Uses the board owner's `usable()` read-only; private/hidden/unlinked states kept distinct |
| homecard: `leader` points | Rejected | Needs a live board refresh; Home shows only the saved standing and its saved gap line |
| board-ui: `refreshHomeBoard` / `leaveHomeBoard` | Rejected | Board logic belongs to another helper; Home is read-only on standings |
| app.js: remove `localHelp`/`qkHelp` writes | Ported | Kept the import for the Help screen's Urdu line |
| app.js: Atlas, skin3d, bowls rename, `LOCK_FOR` | Rejected | Outside Home; other helpers' areas |
| talk-ui: `go('help')` | Ported | |
| tests/wellness-home.test.mjs | Adapted into `tests/home-order.test.mjs` | Order, no help card, help link, Talk route, eight tiles, Sleep duration label, hidden Fitness age, other account/coach refused, hidden rank shows no rank. Not ported: camera button, Atlas and board-refresh assertions (other owners) |

## Defects

| # | Defect | Reproduced | Fixed | Test |
|---|---|---|---|---|
| H1 | A quick-start member on a recovery day (check-in "rough", readiness recover) got the quick-start card with "Strength … Start workout": `primaryCard` only knew about a hold | Base: `primaryCard({qkShown:true, kind:'calm', recovery:true})` → `qkToday`; `home-order` 5a–5b failed before the fix; on the base copy `home-final-ui` C1–C2 fail (quick-start card leads, offering "Strength") | `primaryCard` takes `recovery`/`restricted` from the Home context | `home-order` 5a–5c; `home-final-ui` C1–C2 |
| H2 | A strict medical hold (paused rehab, ill day, pause) still said "A walk or gentle mobility is plenty." on the Today card, although `today.js` withholds it | Base: `pick({step: nextStep({hold, holdStrict:true})}).line` → walk text; `home-order` 5d failed before the fix | `today.js` passes `strict`; `todaycard.js` says "Rest today." | `home-order` 5d–5e |
| H3 | Home's standing ignored the account and coach: a rank saved under another account or coach community showed on Home | Base: `homeSummary({…, uid:'someone-else'})` with another coach → rank 4 shown | `standing()` uses `boardstate.usable` when the account is known | `home-order` 4d–4e |
| H4 | Permanent "Get help now" card on every Home, written at start-up; Membership "Get help" opened Home's card | Base: `home-final-ui` A1 shows `qkHelp` second on Home | Removed; Urdu line on Help; Talk route to Help | `home-order` 2a–2e; `home-final-ui` A12–A13 |
| H5 | Home order: priorities, tour and calendar above the score card; Brain, Sleep and Fitness Age hidden behind Details | Base: `home-final-ui` A1–A5, A7 fail | New order and grid | `home-order` 1a–1e, 3a–3l; `home-final-ui` A1–A11, F |

Back cases (§4) re-verified in the browser on this branch, all passing: Cycle from Home, Me and Longevity (tap and
swipe), Brain check from Mind and Longevity (and link, reload), Skin → Routine, Skin → Scan, Hair → Scalp, Senses →
Hearing, stale/unknown route ids, failed lazy import with Try again and Back (`tests/nav-route-ui.cjs`, 73/73).
Added: Home → leaderboard → Back says "‹ Home" and returns (`home-final-ui` B3–B4); Cycle opened from a link (bare)
shows a named Back and leaves Cycle (D1–D2). Nothing still failed, so no router change was needed.

## Tests

Unit: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=<zone> node tests/X.test.mjs`. Browser: the same plus
`AXE_PATH=…/axe.min.js`, one at a time, then `git checkout -q -- docs`.

| Test | Dubai | Karachi |
|---|---|---|
| tests/home-order.test.mjs (new) | 45/45 pass | 45/45 pass |
| homeplan 19 · homecontext 23 · today 23 · activity-gate 46 · goal-retention-1218 48 · review-1212 33 · security 13 · wins, todaycard, boardstate (assert style) · domaintrain-mind 14 | all pass | all pass (domaintrain-mind's 10 s timing check failed once at 11.2 s while a browser test ran alongside; 14/14 alone) |
| review-food-2, safety, urgent-notes, and the 13 unit tests that read index.html / styles.css | all pass | — |
| tests/home-final-ui.cjs (new) | 55/55 pass | 55/55 pass |
| tests/nav-route-ui.cjs (Back cases) | 73/73 pass | — |
| tests/home-first-screen.cjs | all pass (21 checks) | — |
| tests/home-context.cjs | all pass | — |
| tests/todaycard-ui.cjs | all pass | — |
| tests/ux-nav.cjs | all pass | — |
| tests/ux-fold-ui.cjs | 21/21 | — |
| tests/ux-journeys-1218.cjs | all pass | — |
| tests/feedback-ui.cjs | 12/12 | — |
| tests/walk-wins-ui.cjs | 14/14 | — |
| tests/home-present-1217.cjs | all pass | — |
| tests/e2e.cjs | 57 ok, then stops with a TimeoutError at line 221 (two-view scan toast) | — |

`tests/e2e.cjs` stops at the same line with the same 57 checks on the untouched base copy (5a617201): not caused by
this branch (camera scan step), reported, not fixed here.

On the base copy the new browser test fails where the defects were: A1–A3, A5, A7 (order, tiles, Sleep label), C1–C2
(recovery day: the quick-start card led with "Strength / A quiet break / A walk"), E1, E3 (no rail at 1024 px).

## Screenshots

`docs/review/final-2026-12-19/shots/home/`: `before-390x844.png`, `before-320x568.png` (base), and after:
`after-320x568.png`, `after-375x667.png`, `after-390x844.png`, `after-430x932.png`, `after-landscape-844x390.png`,
`after-390-200pc-text.png`, `after-390-rtl.png`, `after-390-tile-open.png`, `after-1024-rail.png`.

## [J] decisions and items for QK

- **[J] 375 × 667 first screen.** With the brief's order (name, scores, standing, then priorities) the primary card
  *starts* on the first screen of a 375 × 667 phone and its button is one short scroll away; from 390 × 844 the
  button stays on the first screen. Three older assertions were changed on purpose (dated 19 Dec 2026). If QK wants
  the button on the first screen of small phones too, the option is a one-line My standing on short screens.
- **[J] Sleep tile** = average of the hours typed on the morning card over the last 7 days, shown once 2 mornings
  have hours (the rule `js/brain.js` already uses). Duration only; no quality score invented.
- **[J] Stale rank** = older than 6 h (`STALE_MS`, existing [J] value in `js/homecard.js`).
- **[J] Home does not fetch the leaderboard.** It shows the last standing saved by the board screen; a fresh rank
  needs the board opened. Whether Home should refresh in the background is for the board owner.
- **[J] Restriction beats quick start.** Any restriction in the Home context (hold, rehab plan active, activity gate)
  makes the Today card lead, so the quick-start card's Start never shows on a restricted day.
- Tile colours use the existing score bands (75 / 50) already in `js/scores.js`; no new threshold.
- Camera: Home's `#snapMeal` button was left untouched for the Nutrition helper.
- `sw.js` CACHE untouched; no new `js/` files.
