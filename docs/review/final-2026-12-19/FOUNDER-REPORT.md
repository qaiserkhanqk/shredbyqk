# QK final brief: founder report

19 December 2026 (Pakistan time). Brief: `QK-Claude-Code-Final.md` with `QK-Claude-Handoff.zip`. Working branch
`claude/final-brief`. Local only: nothing pushed, deployed, migrated, installed on a phone, messaged or bought. All
testing used synthetic people.

## 1. Builds

| | Commit | App version |
|---|---|---|
| Reviewed snapshot (the brief's "before") | `bc81e98d` | sw v304 |
| Start of this work: integrate `94a11bb3` + `claude/ux-audit` (the v305 phone build) | `5a617201` | v305 |
| Frozen for the "after" study | `514d1348` | v306 |
| End of this work | `a9309f28` (plus the commit that adds this report) | v306 |

Commits after the study freeze change only the Nutrition double-tap guard, the short-phone add-bar CSS, tests and the
nav audit. None of them is used by the simulator.

First-parent history `bc81e98d..HEAD`, oldest first:
`94a11bb3` study finding I · `5a617201` ux-audit merge · `4b0bdc84` evaluator 2.1.2 · `26e48b52` camera ·
`27dbfa73` eye and ear · `7c9eb066` nutrition · `ae0741b7` nav audit · `cf8e397d` scans and Atlas · `71b1fe93` Home ·
`d3fad631` evidence · `12fa4a29` v306 · `514d1348` · `02d14cd5` · `7c9372be` · `849258dc` · `a9309f28` (double-tap guard narrowed, §10).

Size: `5a617201..HEAD` 180 files, +7,003 / −2,812 (57 app files in js, css, index.html, sw.js, supabase and native).
`bc81e98d..HEAD` is 264 files, mostly the ux-audit's committed review screenshots and ledgers.

## 2. The reference patch

`reference/QK-Wellness-Fixes.patch` applied cleanly to `bc81e98d` (`git apply --check` exit 0) and is kept only as a
reference commit, `ref/wellness-patch` `28bc5749`. It was never applied wholesale. Each area took reviewed hunks only.
Rejected everywhere: the quarter-serving arithmetic, `depthPortion` and `hearingCheck` on by default, the permissive
proto-flag and Atlas defaults, its CACHE bump and its altered tests. Per-area port/adapt/reject lists are in each area
report (§9).

## 3. What changed, by section of the brief

### §1 and §5 QK Atlas removed, guided skin and hair scans
- Atlas, the skin cross-section and their routes, buttons and five JS files are gone from the client app. `atlasOn()`
  is always false. Old saved flags and the `?atlas=1` latch are stripped at start-up. The service worker answers 410 for
  retired paths before any cache lookup, tested with a seeded old cache: no retired request reaches the server. The iOS
  bundle skips them. Shared skeleton and heart models still load.
- Skin opens on one **Scan face** button and Hair on **Scan scalp**: one instruction at a time, only usable frames
  counted ("Clear frames: n of 3"). A poor scan gives one reason and Retake and saves nothing. The result is shown on
  the person's own photo, with one observation, its limit and a safe next step per zone. Keeping the photo is a separate
  tick, off by default.
- Wording: "Oil" is now "Visible shine". Photo red spots never add breakout treatments. Skin type comes from the
  questions only. Scalp gives no shampoo or medicated advice from pixels and no scalp-showing, parting or redness
  numbers. Specks read as something to check in daylight, with look-alikes named.
- Privacy: the Face ID lock is checked inside `tab()` for every route (links, restored screens, `__shred.tab`). Sign-out
  and person switch clear scan screens. Camera streams, canvases and object URLs are released on exit and on
  backgrounding.

### §3 P0 Eye and ear symptoms
- A lone Yes to sudden sight loss or severe eye pain shows **"Seek emergency care now."** first. Sudden hearing loss shows
  **"Get medical help immediately."** Flashes, floaters, a shadow or a painful red eye show **"Get urgent eye care
  today."** The message has role=alert and is focused. Tiles, plans and practice are hidden while it shows. It holds on
  reload, offline, a direct link and in the Longevity records row. Answers save at once.
- No all-clear: "Nothing stands out" is gone. The combined eye question is split. An old combined Yes is treated as
  urgent [J].
- The hearing exercise is renamed **Listening practice** and switched off for clients (`listeningPractice`, default off;
  an old `hearingCheck:true` cannot turn it on), and its route is guarded. All dB cut-offs, better/worse rules, baselines
  and number-based referrals are removed. If switched on internally it requires headphones, comfortable volume and a
  quiet place, stops on Stop, Back, backgrounding or an urgent answer, and saves only a complete run.
- "The checks clinics add" is now "Eye and ear symptoms". Validation plans: `docs/validation/vision-plan.md`,
  `docs/validation/hearing-plan.md`.

### §3 P0 Evidence, competition and records
- One rule, `recordWhy` in `js/evidence.js`, is used by coaching, competition (`compWhy` is the same function) and
  reports. Drafts, deleted records, zero or negative portions, non-numeric calories, blank meals and unfinished classes
  no longer count.
- An early-ended calm timer no longer counts as done (kept as `started`). Pending meals no longer meet a meal day (kept
  as `pending`). Home said "1 win today · You logged your meals to plan" for two pending meals; it no longer does.
- Sets are counted once (watch copies) and on the session's intended day.
- **Closed periods:** the `|| i < 2` shortcut in `planUploads` is removed. At 23:59:59 Dubai on the last day the change
  is still sent; from midnight it waits for review. An additive server migration
  `supabase/migrations/20261219_closed_period_scores.sql` (with rollback) queues late changes instead of rewriting.
  **It is not applied.**
- Illness holds follow the member's own day; points stay on the Dubai clock.
- `scoringV2` (launch switch) and `SCORING.v2From` stay separate. With `v2From` empty, everything scores under v1. The
  competition version is now 3.

### §4 Home and navigation
- Home order: **Allah's name** (compact) → **one grid of 8 score tiles** (Health, Nutrition, Activity, Workout, Sleep,
  Recovery, Brain, Fitness age) → **My standing** (weekly and monthly points and rank with dates, "Points, not health
  scores") → **Today's priorities** (one primary card plus at most two links).
- Missing data shows a dash, never an invented 0. A tile opens where the number comes from, the window, one reason, one
  action and where to correct it.
- The permanent **"Get help now" card is removed**. Help stays in Mind, Talk and urgent routes, and the Urdu crisis line
  moved to the Help screen.
- A rank saved under another account or coach is refused. A recovery day or any restriction now beats the quick-start
  "Strength" card, and a strict medical hold says only "Rest today."
- Five tabs unchanged; from 900 px the same nav becomes a left rail.

### §6 Nutrition: Snap your meal
- **Quarter serving is exactly 0.25** (`js/portion.js`): kcal, protein, storage, sync, diary (¼ katori), edit and
  re-save. Half then quarter no longer compounds. − at ¼ never rises.
- Nothing is logged before **Log meal**. Late photo answers are cancelled after Cancel, a newer photo or an account
  switch. A double tap logs once and, since the merge, no longer opens Add by hand underneath (found and fixed during
  integration). Undo is offered in a toast.
- A photo with no identified dish logs nothing and offers search. Calorie-free mode shows no kcal on the review card.
- **`depthPortion` is off.** Depth can change an amount only through `reviewedPortion`: switch on, study passed, one food,
  measured volume, 95% seen, and a density from at least 3 weighings. The silent 260 mm plate default is gone.
- Layout: Snap is first and full width, then search, voice, barcode and a new **Add by hand**. The duplicate Home camera
  button is removed and the Atlas portion button is hidden. On short screens the add bar tightens so search stays on
  the first screen.

### §7 Camera
- The pose model now loads when the setup screen opens, instead of after Start with the camera already open.
- End during a slow (cold) model load turns every camera track off within 1 s and nothing restarts afterwards.
  `startLive` checks its own session after every wait.
- A route change while live ends the session as End does (the set is kept). `pagehide` stops all tracks.
- Test: `tests/camera-end-1219.cjs`, 8 checks, written failing first (3 of 8 failed before).

## 4. Journeys verified (browser, synthetic people)

| Journey | Evidence |
|---|---|
| Short sign-up to Home | nav audit: 11 taps, lands on Home; `signup-short` 19/19 |
| Start today's workout from Home | nav audit: 1 tap |
| Ask Muhammad / log a meal by search / enter weight | 3 / 3 / 4 taps |
| Snap a meal, correct to a quarter, log, edit, undo | `snap-review-1219` 68/68 |
| Eye/ear urgent answer, reload, offline, direct link | `hearing-ui` 55/55, `senses-safety` 15/15 |
| Face and scalp scans, poor-scan retake, privacy lock | `skincheck-ui` 45/45, `scalp-ui` 41/41, `scanprivacy` 27/27 |
| Atlas cannot return (old flags, `?atlas=1`, old cache) | `atlas-retired-ui` 11/11, `atlas-retired` 35/35 |
| Home order, tiles, standing states, help removed, rail | `home-final-ui` 55/55 (Dubai and Karachi) |
| Calm, meals, wins and closed weeks | `evidence-integrity` 64/64, `evidence-ui` 9/9, `closed-period-scores` 26/26 |
| Camera End, leave while live | `camera-end-1219` 8/8, `camera-live` 4/4 |
| Main end-to-end | `e2e.cjs` 374 ok, run alone |
| Longevity clinic, hair | `longevity-clinic-ui` 24/24, `hair-ui` 25/25 |
| Accessibility | `test:a11y` 32/32 |

Rehab and cycle tracking are not reachable for the audit's physical-route test person. That is expected: rehab needs
the rehab route and cycle tracking needs consent.

## 5. Route and control inventory (`npm run audit:ux`, chromium, 8 viewports, 3 roles)

| app | screens found / exercised / passed / failed / excluded | controls found / exercised / passed / failed / blocked |
|---|---|---|
| client | 38 / 36 / 36 / 0 / 2 | 1,097 / 805 / 802 / 3 / 335 |
| coach | 1 / 1 / 0 / 1 / 0 | 134 / 112 / 111 / 1 / 22 |

Static markup: 503 client controls (168 seen at runtime, 335 blocked behind roles, consent or routes) plus 594 drawn by
JS. Reconciles. Full ledger: `docs/review/final-2026-12-19/ux-coverage/`.

Open findings:
- **P2:** no visible keyboard focus on `#talkBtn` and `#chatFab`.
- **P2:** Mind tab reported covered by the chat button on the Quran screen after scrolling (375×667, 320×568). Checked
  by hand at 375×667 on Home, Quran, Mind and Training: the button ends 7 px above the tab and a tap reaches Mind. Not
  reproduced in normal use, so no layout change was made.
- **P3:** one clipped label on the coach move queue.
- **P3:** `health` and `hearing` are aliases for Longevity and Eye and ear symptoms, by design.

## 6. Study (§8)

Manifest digest `6d1a6fe32e6dc921…` (matches the handoff). Seed 20261217, central settings, Asia/Dubai, 100,000 people
per run, evaluator **v2:2.1.2** for both versions. Four runs: `bc81e98d` and the merged app, each at 365 and 1,095
days. All complete, 0 harness errors, 0 app exceptions.

**Evaluator repairs (2.1.1 → 2.1.2):**
- The **47 false habit wins** came from three causes: truth skipped a Sunday when the person left or paused that day; the
  app kept counting evidence after a goal was withdrawn (an app bug, fixed in `js/goalrecord.js`); and a pause after
  reaching the target. Replayed: 19 TP, 28 TN.
- The **11 = 2,718 − 2,707** gap: 8 sessions-a-week and 3 quiet-breaks misses, because the old truth did not reset a
  streak during absences. With 2.1.2 all 58 disputed habit cases agree with the app.
- **Measured missed wins** (squat, weight, 5 km): sampled cases with records after reaching the goal all show the app's
  own evidence never met the target (withdrawn after reach, fewer than 3 weigh-ins in 7 days, runs under 5 km). They are
  now labelled **"no qualifying evidence"**, not app misses.
- Required replays (`tests/study100k-habit-truth.test.mjs`): QK015498 TP, QK001534 TP, QK000043 "no evidence", plus
  QK000094, QK069052, QK090495, QK007541. 7/7.

**Paired result, same evaluator:**

| Outcome | Before | After |
|---|---:|---:|
| Active at 1 year | 16,195 | 16,195 |
| Active at 3 years | 18,640 | 18,640 |
| Goal achieved by deadline | 6,578 | 6,578 |
| Not active at day 30 | 20,213 | 20,213 |
| Activity recognition (all rows) | – | identical |
| Goal wins correctly recognised | 6,218 | 6,166 |
| False goal wins | 28 | **0** |
| Correct "not met" | 15,308 | 15,336 |
| No qualifying evidence | 2,707 | 2,759 |

Person-level check: exactly 71 people changed, all with a **withdrawn** goal. 28 false wins became correct "not met"
(19 sessions-a-week, 9 quiet breaks). 52 measured goals (21 squat, 22 weight, 9 5 km) that the old app credited from
records logged after withdrawal are now judged only on evidence from before it. The 3-year run shows the same counts.

What this does and does not show: the simulator's people behave the same under both versions, so these runs measure
how correctly the app records and recognises, not whether the UI changes keep people longer. No retention or
satisfaction effect can be claimed from them.

**Exact-day versus rolling activity** (both versions identical; 52,417 started; everyone starts on Monday 4 Jan 2027,
so exact-day counts follow the weekday):

| Day | Acted that exact day | Acted in the 7 days to that day | Active (28-day rule) |
|---|---:|---:|---:|
| 1 | 2,054 | 21,779 | 20,744 |
| 7 | 17,908 | 31,015 | 30,986 |
| 30 | 8,775 | 23,015 | 30,345 |
| 90 | 455 | 15,695 | 19,300 |
| 365 | 1,946 | 13,476 | 16,195 |
| 730 | 5,894 | 14,599 | 17,314 |
| 1,095 | not observed (last simulated day is 1,094) | – | 18,640 |

Reports: `~/shredbyqk-study100k/v2/reports/final-pair-365/` and `final-pair-1095/` (CSV files and an offline
dashboard).

## 7. Scanners

| Scanner | Measures | Estimates | Cannot determine | Status |
|---|---|---|---|---|
| Face scan (front camera, 3 frames) | light, glare, pose, distance, motion, sharpness, zone coverage | visible shine, uneven tone, redness and pigment contrast, small spots, visible pores, relative to the person's own face; steady zones only | oil, hydration, inflammation, acne or any condition, skin type | on; needs phone run, dermatologist review, consented reference images |
| Scalp scan (back camera, burst) | sharpness, exposure, colour cast, stillness, line-up, framing | light specks and shine in words, after the tone answer | dandruff vs lint or residue, density, loss, regrowth, redness | on; same validation needs |
| Food photo | dish identity via the photo server | portions from the photo, reviewed by the person before logging | exact grams or calories | Snap shows only with the server and an adult |
| Food depth (LiDAR) | captured volume, plate edge, coverage, motion, tilt | nothing applied | portion size | **off** until a weighed-meal study passes |
| Movement camera | pose landmarks, reps, range | form cues | injury or diagnosis | End and leave fixed; cold start needs a phone check |
| Listening practice | none for clients | none | hearing level | **off** for clients |
| Eye and ear symptoms | answers only | none | any diagnosis | urgent-first wording; clinician review pending |

## 8. Tests

| Suite | Result |
|---|---|
| `test:unit` (Dubai), 478 files | 477 passed, 1 failed (`twin-records` G4, an old flag assumption, fixed in `514d1348` and passing since) |
| `test:unit` (Karachi) | see §10 |
| `test:e2e`, 128 files, first full run | 121 passed, 7 failed. Each failure was resolved and its file passes alone. Two real defects fixed (double tap, short-phone search); four tests updated for the new layouts; three were load flakes (`e2e.cjs`, `signup-short`, `food.e2e`) |
| `test:e2e`, final full run | see §10 |
| `test:a11y` | 32/32 |
| `tests/hearing-ui.cjs` | 55/55 |
| `tests/longevity-clinic-ui.cjs` | 24/24 |
| `audit:nav` | runs again (it stuck on a removed sign-up step); results in §4 |
| Skipped | none in these runs. `study100k-*` tests skip without the local manifest |

Known items that fail in the same way on the version before this work:
- `twin-records` J6 fails under Karachi time.
- `domaintrain-perf` timing budgets fail under load.
- `study100k-ledger` must run in Dubai, by design.

Every changed assertion carries a dated 19 Dec 2026 comment and states the deliberate change. No safety assertion was
weakened.

## 9. Area reports and screenshots

In `docs/review/final-2026-12-19/`:
- area reports: `senses.md`, `evidence.md`, `home.md`, `scan.md`, `nutrition.md`;
- before and after shots under `shots/<area>/` (Home at 320, 375, 390, 430, landscape, 200% text, RTL and the
  1024 px rail);
- the nav audits and the coverage ledger.

## 10. Final test run

All runs on `claude/final-brief`, on this Mac, with no network services (mocked server, synthetic accounts).

| Suite | Time zone | Result | Notes |
|---|---|---|---|
| test:unit (478 files) | Dubai | 477 passed, 1 failed | The failure was `twin-records` G4, a test still expecting listening practice on by default. Fixed (`514d1348`); the file passes alone. |
| test:unit (478 files) | Karachi | 475 passed, 3 not passed | `twin-records` J6 fails: it fails the same way on `5a617201`, before this work, and is listed under risks. `study100k-evaluator` and `study100k-ledger` are **skipped by design**: they refuse to run outside Dubai time ("Run with TZ=Asia/Dubai") because the study is pinned to Dubai; both pass in Dubai (14/14 and 11/11). |
| test:e2e (128 files) | Dubai | 127 passed, 1 failed | `foodcam-ui` "LiDAR: run completed" timed out. **Real bug, found and fixed**, see below. Rerun alone after the fix: 27 checks, 0 failed. |
| audit:nav | Dubai | pass | Sign-up 11 taps; Muhammad 3, meal search 3, weight 4, today's workout 1. Rehab and cycle sit behind their route and consent gates by design. |
| test:a11y | Dubai | 32/32 | |
| hearing-ui.cjs | Dubai | 55/55 | |
| longevity-clinic-ui.cjs | Dubai | 24/24 | |
| home-final-ui.cjs | Karachi | 55/55 | |

Skipped tests, counted separately: 2 (the two Dubai-only study files under Karachi time). No safety assertion was
weakened; every changed assertion carries a dated "19 Dec 2026" comment saying what changed on purpose.

**The bug the last run found.** The double-tap guard added in `02d14cd5` swallowed *any* tap on Nutrition for half
a second after Log meal. Opening the camera again straight after logging was ignored. Since `a9309f28` it swallows
only one finger tap that lands within 40 px of the Log meal tap (the second half of a double tap). Taps elsewhere,
keyboard presses and scripted clicks pass through. Rechecked: `foodcam-ui` 27/27, `snap-review-1219` 68/68
(including "double tap on Log meal opens nothing else"), `food.e2e` passed.

Load flakes seen in earlier full runs, each passing alone: `e2e.cjs` (374 ok), `signup-short` (19/19), `food.e2e`.
`domaintrain-perf` timing can fail when the machine is busy; it predates this work.

## 11. Risks and rollback

- **Rollback:** every area is one merge commit on `claude/final-brief`; `git revert -m 1 <merge>` removes one area. The
  server migration has a rollback script and is not applied. Switches: `listeningPractice` (off), `depthPortion` (off),
  `scoringV2` and `SCORING.v2From` unchanged.
- **Behaviour changes members will notice:** Home order; no help card; Atlas gone; scan results without percentages; a
  small-phone Home where the primary button is one short scroll down at 375×667 (the brief's order; a one-line standing
  on short screens would fix it if wanted).
- **Old app versions** can still rewrite last week's score until the migration is applied.

## 12. Decisions

**Internal testing (QK and staff, synthetic or own data): ready**, once QK installs this build. No open P0 or P1 in the
tested paths.

**Pilot with real members: not yet.** Needs:
1. the closed-period migration applied in Supabase, and a coach screen for `score_corrections` (the table and review
   function exist; the screen does not);
2. a phone run of the face and scalp scans, the camera cold start and the LiDAR capture on QK's iPhone;
3. clinician review of the urgent eye and ear wording and care routes (UAE 998, Pakistan 1122) and of the scan wording,
   by an ophthalmologist or ENT doctor and a dermatologist.

**Public launch: not yet.** Additionally needs:
- consented face and scalp reference images across skin tones to validate scan thresholds;
- the weighed-meal study before depth portions can be switched on;
- translations reviewed by a medical translator (Urdu in the "aap" form);
- the DHA and advertising permissions noted in the business file.

**Missing:**
- devices: an iPhone run of this build, Android and a phone without LiDAR;
- credentials: Supabase access to apply the migration;
- reviews: clinicians and dermatologist;
- licences: confirm whether to delete the retired Atlas model files kept in the repo as a licence record.

No completion percentage or readiness score is given: the evidence is the tables above.
