# UX audit 18–19 Dec 2026: navigation and router (helper ux-nav)

Branch `claude/ux-nav`, cut from `6d018ef4` (sw v303). Not pushed, not merged. No phone, VoiceOver, camera or watch
results are claimed: everything below was checked in Chromium (Playwright) at 375×667 with synthetic accounts.

Scope: the brief's "Fix these first" table (eight rows) and "Implementation rules for navigation".
Files changed: `js/app.js` (router, Back, lazy screens, calendars), `js/healthhub.js` (route helpers, hubOf, comments),
`js/backnav.js` (edge swipe with a sheet open), `index.html` (four attributes), new tests `tests/nav-route.test.mjs`
and `tests/nav-route-ui.cjs` (both in `package.json`). No new `js/` file, so `sw.js` is unchanged; `CACHE` not bumped.

## Commits (each can be reverted on its own, newest last)

| Commit | What |
|---|---|
| `66663a23` | Route helpers in js/healthhub.js: one title map, in-app trail, Back target, lit tab for a shared screen; Brain check belongs to Mind by default; obsolete four-tab comments replaced with history |
| `d5aecee3` | Edge swipe with a sheet open closes the sheet instead of leaving the screen under it |
| `2d553038` | A lazy screen module that failed to load is fetched again next time (was cached as a rejection forever) |
| `cf7c72d3` | Training calendar `aria-pressed` for the picked day; Home week shows for a running plan alone |
| `40b1b739` | Router: Back names/targets, trail, one `aria-current="page"`, Cycle Back, page-target guard, inline Try again/Back, Weekly mood check opens its questions; browser test |

To roll back everything: revert `40b1b739`, `cf7c72d3`, `2d553038`, `d5aecee3`, `66663a23` in that order.

## Findings and fixes (the eight rows)

### 1. Nested Back says "‹ Longevity" but goes to Skin / Hair / Senses: P1, fixed
- Repro (HEAD): Longevity › Skin › Your routine. Back reads "‹ Longevity", aria name "‹ Longevity", goes to Skin.
  Same for Skin check, Hair › Scalp photos, Mouth, eyes and ears › Hearing.
- Cause: `setBacks` labelled with `HUB_NAME[to] || HUB_NAME[hubOf(to)]`, so any Longevity child named its hub.
- Fix: one route-title map (`ROUTE_TITLE` in js/healthhub.js) and `backTarget()`: the visible text and the accessible
  name ("Back to Skin") come from the real destination; an unknown destination says "Back", never a wrong name.
  Scroll on return is restored (existing js/backnav.js memory, now checked), and focus goes back to the control that
  opened the screen.
- Test: nav-route-ui "skin → skinroutine … Back reads ‹ Skin", accessible name, destination, scroll (4 pairs ×4 checks).
  HEAD: 8 of the 16 failed (label and name); now all pass.
- Also: the Week in review Back said "‹ Progress" (an old name) and reset the trail; it is now "‹ Me" and a real Back.

### 2. Brain check: origin lost, wrong tab lit: P1, fixed
- Repro (HEAD): Longevity › Brain check tile › Back went to Mind. Entering from Mind lit Longevity.
- Fix: forward moves record where they came from (a small trail: screen id, scroll y, a focus selector for the
  opening control, Training's picked day; capped at 20; nothing typed, nothing health-related, never in the URL,
  history or analytics). Back pops once. A shared screen (`SHARED.braincheck = [brain, longevity]`) lights the tab it
  was opened from; otherwise its own tab. Brain check moved to Mind in `hubOf` (it is listed as a Mind tool and its
  Back default was already Mind).
- Weekly mood check: the Mind button promises "4 questions". On HEAD the first open showed them, but after one check
  was saved the next tap landed on the Brain check page without the form (a detour). The button now carries
  `data-bcopen="phq4"` and the router opens the four questions once Brain check has drawn. Checked twice in a row.
- Test: both Mind buttons, the Longevity tile (two rounds, alternating with Mind), direct entry, reload, repeated
  switches. HEAD: 14 failed; now all pass.
- **Deep-link fallback (documented choice):** a link or notification (`?tab=`, a notification tap, `__shred.tab(id,'link')`)
  starts a fresh trail: the screen opens with its parent as Back (its `data-back`) and lights its own tab
  (Brain check → Mind). The app still opens on Home after a reload (it never restored screens), so a stale trail
  cannot survive a reload.

### 3. Cycle Back inert by tap and swipe: P1, observed then fixed
- Searched all runtime bindings: the Cycle `.back` had no `data-back` and nothing bound it, so the shared handler
  ignored a tap and the edge swipe (which only clicks a Back with routing attributes) did nothing.
- Fix: `data-back="today"` (its default parent) plus the trail, so it says and goes "‹ Home", "‹ Me" or "‹ Longevity"
  depending on where Cycle was opened.
- Test (adult woman, tracking on): from Home tap and swipe; decline (Back from the consent screen) stores no consent
  and the consent screen shows again; from Me (Private tools: Cycle); from the Longevity Cycle row by swipe;
  switching tracking off while Cycle is open returns to Home with no Cycle card. HEAD: the run stopped at
  "tapping Back returns to Home" (still on Cycle). Now all pass.

### 4. Selected state: P1, fixed
- HEAD: tab buttons only got a class; no `aria-current` anywhere. Training dates had `aria-current="date"` on today
  and the picked day only as a CSS class.
- Fix: exactly one `aria-current="page"`: on the lit tab, or on the Me button on the Me screen (Home's tab button
  keeps its lit look there, as before). Training date buttons say `aria-pressed="true|false"`; today keeps
  `aria-current="date"`; Home's week also says `aria-current="date"` on today.
- Test: each of the five tabs and Me; yesterday picked while today stays today (one pressed, one today). HEAD: 6
  failed (tabs); calendar checks not reached. Now all pass.

### 5. Nutrition remaining-macros bar: P1 risk, not reproduced; finding for the Nutrition owner
- `js/food.js` and CSS are outside my files. Fresh probe (scratch `foodbar.cjs`, 375×667, new man aged 34): top,
  scrolled, rapid tab switching, Home, previous day, landscape. The bar never drew (class `off`), never overlapped the
  tab bar and was never hit-testable. No page errors.
- Inferred, not a visible defect today: the IntersectionObserver keeps toggling `#foodLeftBar.hidden` while Nutrition
  is not showing (it read `hidden:false` on Home). It is masked by the screen being off and by `.off`. Recommend a
  route guard in the observer callback (only act while `#food` is `.on`) and one observer per page, in js/food.js.
  Duplicate style blocks named by the brief were not changed.
- Not tested: keyboard search open, portion sheet, calorie-free toggle with targets set (manual script below).

### 6. Home week vs Training calendar: P2, fixed
- HEAD: Home's week needed a programme or a real session; Training also accepts a running plan. A run-only account
  saw Training's calendar but no week on Home.
- Fix: same eligibility (`S.run?.plan` added). Run days are named in Home's labels. Tapping a Home day opens the same
  day in Training (picked and pressed). Default flags unchanged (`homeCalendar` stays as it was).
- Test: programme member: Home › yesterday opens Training on yesterday; run only: both show the week. HEAD: not
  reached (run stopped at row 3). Now pass. New/paused/returning accounts: covered only by the eligibility rule being
  the same expression as Training's; not separately seeded (see "not tested").

### 7. Page targeting: P2, fixed
- HEAD: `tab('toast')` hid every screen and showed the toast element's parent page blank.
- Fix: only an element with class `screen` is a page; anything else, or unknown, opens Home (with a console warning).
  Aliases kept: health → Longevity, mind → Mind, me/settings → Me.
- Test: `toast`, an unknown id, health, me, mind. Now pass.

### 8. Lazy screen fails to load: P2, fixed
- HEAD: memoized imports (`x ||= import()`) kept a rejected promise forever; renders had no catch → blank page until
  a full reload, no message.
- Fix: a failed import is forgotten so the next try fetches again (module init still runs once, so no duplicate
  listeners). Each lazy screen draws through `routeLoad`: only the newest request may draw, and only while that
  screen is showing. On failure an inline `role="alert"` card says "This page didn't load" with Try again and Back.
  It does not take focus. A late load after leaving changes nothing.
- Test: block js/gut-ui.js: alert with both buttons, no focus; Try again while offline keeps one alert; after
  reconnecting Try again draws Gut; Back leaves; Senses delayed 1.5 s and left before it loaded: screen unchanged,
  focus untouched, next visit draws once. Now pass. Screenshots: `shots/ux-nav/lazy-fail-before.png` (blank) and
  `-after.png`.

## Navigation rules implemented
- One title map; forward moves record origin, focus selector, Training's picked date and scroll; Back pops once.
- Sheets close before leaving: an edge swipe with a sheet open closes the sheet (Escape path each sheet already has);
  a link inside the result sheet closes it before the screen changes.
- Workout-specific Back and the no-swipe screens (live, workout, setup) are unchanged.
- No sensitive values in URLs, analytics or history: the trail holds screen ids, a number and a selector, in memory only.
- No duplicate listeners: all new handling lives in the existing click handler; the retry card's buttons are
  per-card and removed with it.

## Controls judged
| Control | Decision | Why |
|---|---|---|
| Nested Back buttons (Routine, Skin check, Scalp, Hearing) | Repair | Wrong label and name |
| Brain check Back | Repair | Wrong destination from Longevity |
| Cycle Back | Repair | Inert |
| Week in review "‹ Progress" | Rename | Old name; now "‹ Me" |
| Bottom tabs | Keep | Added aria-current only |
| Training calendar day buttons | Keep | Added aria-pressed |
| Home week strip | Keep | Eligibility aligned |
| Weekly mood check (Mind) | Repair | Detour after the first check |
| #health screen (Health hub) | Keep for now, [J] Retire | Unreachable since 17 Dec (health → Longevity); its Recent changes moved to Mind; HH.render still unit-tested |

## [J] items for QK
- [J] Retire the unreachable Health hub screen and `HH.render` once you confirm nothing should come back from it.
- [J] Brain check's home tab when opened from a link or notification: Mind (chosen). Say if it should be Longevity.

## Test counts (before → after)
| Check | Before (HEAD 6d018ef4) | After |
|---|---|---|
| node tests/healthhub.test.mjs | 52 pass | 52 pass |
| node tests/onboarding.test.mjs | 23 pass | 23 pass |
| node tests/nav-route.test.mjs (new) | fails (helpers missing) | 24 pass |
| tests/nav-route-ui.cjs (new) | 30 of 45 failed, then stopped | 73 pass |
| tests/nav-fixes.cjs | 14 ok | 14 ok |
| tests/ux-nav.cjs | 17 ok | 17 ok |
| tests/onboarding-ui.cjs | 41 ok | 41 ok |
| tests/phonefix-ui.cjs | 28 ok, 1 FAIL | 28 ok, 1 FAIL (same, pre-existing) |
| tests/train-flow.cjs | not run | 130 ok |
| tests/running-ui.cjs | not run | 35 ok |
| node tests/syntax.test.mjs | not run | 549 files parse |
| npm run audit:nav | exit 0, sign-up stuck at "ob2", every screen but Home "not reachable" | same (pre-existing; unaffected by these changes) |

Pre-existing, not changed by me: phonefix "every Longevity tile goes where its label says" fails because the gut tile
is missing from the test's expected map (the tile is correct). tools/nav-audit.cjs signs up with stale selectors and
reports every screen unreachable; it should use tests/lib/signup.cjs. Both left for the test owners.

## Not tested here, with manual scripts
- Device, VoiceOver, real edge swipe, rotation on a phone: no phone attached.
  Script: with VoiceOver on, open Longevity › Skin › Your routine; the Back button should read "Back to Skin";
  swipe from the left edge on Cycle opened from Home and from Me; each returns to where it was opened.
- New, paused and returning accounts on Home's week: seed each, check Home's week shows exactly when Training's
  calendar does, tap a past day and confirm Training opens on it.
- Nutrition bar: with targets set, scroll Nutrition until the bar shows, open search from the keyboard, open a
  portion sheet, switch tabs quickly, toggle calorie-free mode; the bar must never show outside Nutrition or over the
  tab bar.
