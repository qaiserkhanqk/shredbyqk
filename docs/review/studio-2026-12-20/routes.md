# Studio route inventory (20 Dec 2026)

Built from the checkout at `claude/studio` (base 93abcb3f + kit patches 01–03 + the Studio shell), not from the kit.
Sources: `index.html` (37 `section.screen`, sheets, top bar), `js/app.js` (`tab(id, how)`, deep links, notifications),
`js/healthhub.js` (`TABS`, `litTab`, `backTarget`, `ROUTE_TITLE`), `js/scanprivacy.js` (face-lock), `js/studio-shell.js`.
Page helpers: read this with `README.md` in this folder.

## How routing works (keep it)

- One router: `tab(id, how)` in `js/app.js`. `how` = `'tab'` (tab bar, clears the back stack), `'link'` (deep link,
  clears it), `'back'`, or nothing (forward: pushes `{from, to, y, focus, date}` via `HH.forward`). Studio adds no router;
  the Coach button calls the same `tab('talk', 'tab')`.
- Every entry path (tap, deep link, notification, restored route, `window.__shred.tab`, Back) passes through `tab()`, which:
  maps an unknown/non-screen id to Home; ends a running camera session; sends `hearing` to `senses` when
  `listeningPractice` is off; asks the face lock for `skin, skincheck, skinroutine, hair, scalp, scan` (area photos) and
  `cycle` (area cycle); leaves the twin/anatomy viewer, the board's late replies and Home's tour; sets Back buttons
  (`setBacks`, names from `ROUTE_TITLE`, Studio renames Longevity→My Health, Training→Train); lights one tab
  (`HH.litTab`, Studio: `studioLit`); lazy-loads the screen module with a retry box (`routeLoad`).
- Back: each screen's `> .back[data-back]` resolves through `HH.backTarget(id, staticParent, entry)`: the screen that
  opened it if known, else the static parent below. Focus and scroll are restored from the stack entry.
- Lit tab: `HH.litTab(id, from)`: a screen lights its hub; a shared screen (Brain check) lights the hub it came from.
  Under Studio, Mind-group screens light My Health and `talk` lights Coach.

## Entry points outside the tab bar

| Entry | Where | Opens | Notes |
|---|---|---|---|
| `?tab=` food, train, today, progress, calm, brain, mind, health, longevity, combine, cycle, rehab | app.js ~6805 | that screen (`mind` → brain via `canonicalTab`) | only when signed up (`joined()`); otherwise Welcome. Checked in classic and Studio by `tests/studio-shell-ui.cjs` |
| `?calm` or `#calm` | app.js ~6802 | Calm, starts a breath at once | quick start counted when `usageEvents` on |
| `?food=snap` / `?food=shared` | app.js ~6807, food.js 348 | Nutrition, camera or the shared photo | share target POST `/share-meal` in sw.js redirects to `?food=shared`; photo is adults-only (`aigate`) |
| `?start=today` | app.js ~6809 | Home, starts today's session if a programme is active | |
| `?report=1` | brain-today-ui.js 43 | Mind's report | |
| `?scenario=…&week=` | app.js 329 | owner scenario loader | owner/dev only |
| `?demo` | app.js 1502 | demo mode | dev only |
| `?studio=1` / `?studio=0` | app.js ~6677 | **the recording Studio tool** (`qk_studio`) | unrelated to the Studio look; left alone |
| `?qkTheme=studio` / `?qkTheme=classic` | app.js 304, js/studio-shell.js | Studio look for this load / force classic | not stored |
| campaign links (`?…` and `#link-preview`) | js/entry-ui.js | normal start, code wiped from the address bar | behind `entryLinks` |
| notification `extra.url` `?tab=` | app.js ~5746 | that tab through `tab()` | native local notifications |
| top bar `#talkBtn` (Talk to QK) | index.html 33 | `talk` | the one persistent support entry, every screen |
| top bar `#meBtn` | index.html 35 | `progress` (Me: account, settings, privacy, backup, delete) | profile tools live here in both looks |
| Home faith card `#faithCard` | index.html 49 | (card on Home) | opt-in in Settings (`#faithShow`); unchanged by Studio |
| `coach.html` | separate page | coach console | not part of the client shell |

Overlays (not routes; they sit over the current screen and close back to it): `#setup` (exercise setup sheet),
`#rsheet` (reading sheet, own Back), `#chatSheet`, `#calmSheet`, `#foodSheet`, `#privacySheet`, `#done` (workout done
dialog), `#live` / `#summary` (camera session and set summary, full screen, tabs hidden), `#welcome` (sign-up).

## Routes → Studio journeys

Parent tab = the Studio tab that lights (`studioLit`). Status is what the route does **today** in this checkout:
**working** (real data and flow), **illustrated** (real flow, picture is a drawing), **simulated** (demo/practice data),
**unavailable** (hidden for clients), **awaiting review** (built, held until a named sign-off). No route has a Studio
page yet: every one renders its classic page with the Studio tokens and the area accent when the gate is open.

| ID | Studio tab | Top task | Primary action | Data source | Studio visual treatment (brief) | Empty state | Back | Status |
|---|---|---|---|---|---|---|---|---|
| `today` | Home | see today's one step | Start today's step (`#tcBtn`/`#hwStart`) | `S` (plan, sessions, food, wins), daybrain | calendar strip, one step, wins, compact scorecard; mint | new member: invitation to build the plan | — (root) | working |
| `train` | Train | do today's session | Start / next exercise | programme, `S.sessions`, progression, set-coach | warm session portrait, week strip, next exercise; amber | no programme: build plan | — (root) | working |
| `workout` | Train | log sets | log set (Keep/Accept/Edit after first set, patch 03) | `S.sessions`, set-coach calibration | large set logger, rest, safe change flow | — | train | working |
| `hybrid` | Train | coordinate lifts and runs | move a day | hybrid week (`js/hybrid*`) | one weekly strip | no hybrid plan | train | working |
| `perflab` | Train | club test task list | film a test | perflab queue | task list, capture quality, coach feedback | no tasks | train | working (coach review is human) |
| `lab` | Train | two-camera capture | calibrate, record | biomech lab | two synced views, reviewed reconstruction | not calibrated: no 3D | train | working (prototype grade) |
| `combine` | Train | one athletic test | attempt | combine results | one test, attempts | no attempts | train | working |
| `gait` | Train | movement test | record | gait records | guided capture, synced playback | no tests | train | working |
| `scan` | Train | standing photo | take photo (face-lock: photos) | scan photos (private) | photo guide, matched comparison | no photos | train | working |
| `rehab` | Train (copper accent) | rehab plan | today's rehab | `S.rehab`, rehab rules (signed), scan tick-list | location, symptoms, completion, next review | start a programme | train | working; **scan tick-list rules awaiting review** (fail closed, patch 01) |
| `food` | Nutrition | log a meal | Snap / add (`#foodPhotoBtn`) | food log, targets | meal close-up, editable portions, macros; olive | nothing logged today | — (root) | working (photo: adults only) |
| `longevity` | My Health | my check-up | open a measure | longevity-ui, bloods, devices | dated baseline, change, review; blue-green; Studio shortcuts row (Mind, Blood results, Brain check, Help now) | no data: what to add first | — (root) | working |
| `health` | My Health | health directory | open a section | healthhub rows | reuse existing directory | — | — (no Back; tab bar) | working |
| `bloods` | My Health | blood results | import / confirm | bloods records (private fold in anatomy viewer, patch 01) | confirm import, priorities, organ or list | no results: add | longevity | working |
| `family` | My Health | family history | add relative | family records | relationship + unknown | none added | longevity | working |
| `bodycomp` | My Health | measurements | add measurement | bodycomp records | grouped by method | none | longevity | working |
| `fitage` | My Health | aerobic fitness | add test | fitness inputs | source, trend, limits | too little input: no estimate | longevity | working |
| `vitals` | My Health | today's readings | add reading | vitals, devices | time-stamped, source, previous | none / stale marked | longevity | working |
| `skin` | My Health | photos by date | compare | skin photos (face-lock) | matched photos, slider | none | longevity | working |
| `skinroutine` | My Health | routine | tick checklist | routine | editable checklist | none | skin | working |
| `skincheck` | My Health | face scan | scan (camera) | camera, private save | permission, framing, retake | denied: exit | skin | working |
| `hair` | My Health | hair by month | add photo | hair photos (face-lock) | region by month | none | longevity | working |
| `scalp` | My Health | scalp photos | guided photo | scalp photos | parting, lighting, angle | none | hair | working (prototype switch `scalpScanner`) |
| `gut` | My Health | symptom timeline | log | gut log | private timeline + meal context | none | longevity | working |
| `senses` | My Health | eye/ear concerns | log a concern | senses log | vision and hearing separate | none | longevity | working |
| `hearing` | My Health | listening practice | practise | — | internal gate | — | senses | **unavailable** to clients (`listeningPractice` off → `senses`) |
| `cycle` | Home | cycle log | log day (face-lock: cycle) | cycle store | private log, trends on request | not tracking: offer | today | working (adult women, consent) |
| `brain` | My Health (Mind) | mind today | check-in | brain-today, mood | lateral brain, focus/energy/sleep; steel | first day | — (root in classic) | working; Studio: reached from My Health shortcuts and any old link |
| `braincheck` | My Health | short check | start (`#brainCheckGo`) | brain check history | one voluntary task | unfinished stays incomplete | brain (or opener) | working |
| `calm` | My Health | quiet exercise | begin | — | one exercise, pause, exit | — | brain | working |
| `reader` | My Health | read Quran | resume | `data/quran` | calm Arabic, resume | — | brain | working |
| `quran` | My Health | memorise | next step | quran progress | single step | — | brain | working |
| `help` | My Health | urgent help | call / text | reviewed local numbers (works offline, no AI) | very few choices | — | brain | working; one tap from Mind, My Health shortcuts, Coach (`#talkSafety`) and Brain check |
| `talk` | Coach | ask, decide, change plan, a person | ask | talk-ui, coach inbox | one assistant, evidence; lilac | first visit: the four modes | today | working; Help now first in `#talkSafety` |
| `progress` | Home (Me) | progress, account | settings, privacy, backup, delete | `S`, devices | personal progress, achievements, sources | new: invitations | — | working |
| `report` | Home | week in review | read | week summary | weekly + monthly comparison | not enough days: said so | progress | working |
| `board` | Home | leaderboard | opt in/out | board (late replies cancelled) | consistency, optional peers | opted out | progress | working |

## Brief appendix ↔ checkout

All 37 appendix IDs exist in this checkout with the same responsibility; none was renamed. `health` remains a
directory screen (no tab of its own, opened from Home rows); `progress` remains Me, opened from the top bar in both looks.
Not in the appendix but present: overlays listed above, `coach.html`.

## Tests that pin this table

- `tests/studio-shell.test.mjs` (unit): gate, five destinations, lit tab for all 37, area accents, CSS scoping, contrast.
- `tests/studio-shell-ui.cjs` (browser): classic unchanged and loads nothing Studio; Studio by URL and by owner switch;
  every old deep link opens the same screen as classic; 37 screens open; urgent help from Mind, My Health and Coach;
  Back from Blood results; no sideways scroll at 320/375/390/402/430.
- Existing: `tests/nav-route-ui.cjs` (Back names, origins, aria-current, unknown ids, lazy-load retry).
