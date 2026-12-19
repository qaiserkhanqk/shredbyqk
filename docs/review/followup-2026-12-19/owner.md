# Follow-up 19 Dec 2026 — PHASE 1: account ownership on a shared phone

Branch `claude/fu-owner` (from `claude/final-brief` 74e95c67). No production, Supabase, phone or real-client data was touched.

## Findings

| # | Finding | Reproduced? | Before | Fix | After | Test |
|---|---|---|---|---|---|---|
| O1 | The ownership check only looked at sessions, check-ins, food log, mood log, `S.bloods` and the profile name. With no name, a phone holding only a rehab programme, joint diary or review request, classes, measurements, body/bio scan, saved diet plan, worry notes, sleep, blood results (`S.longevity.bloods`, not `S.bloods`), skin, scalp/hair, family history, Apple Health imports, a menu photo awaiting upload, a coach programme or coach-edited plan, a nameless profile (age, goal) or prediction-model rows counted as **empty**, so another account could claim it and those records would sync to that account. | Yes | `owner-guard`: 24 of 38 FAIL | `js/owner.js`: every key of `S` is personal unless listed in `HARMLESS` (settings, "already shown" markers, public caches). A key counts once it holds a word, a non-zero number, a true switch or a list entry; version/timestamp leaves (`BOOKKEEPING`) and what the app writes on first start (`BOOT`, from a real fresh-boot capture) do not. | 58 of 58 pass | `tests/owner-guard.test.mjs` |
| O2 | Records kept outside `S` were invisible to the check, except the encrypted Cycle store: photos (`shred_photos`), skin/hair/scalp photo stores, rehab imaging, the private sign-up draft, Performance Lab tests kept on the phone, pulse logs, food photo, onboarding intent… | Yes (same run) | `deviceHeld` missing | `owner.deviceHeld()` probes the classified stores without decrypting (IndexedDB record counts, opened without a version so nothing is created; JSON stores that parse to empty count as empty). Any read error counts as "holds data" (fails closed). Cycle presence still comes from `hasCycleRecord` (fails closed). | pass | `owner-guard` §4, `owner-inventory` |
| O3 | A hand-kept list silently misses new departments. | — | — | `owner-inventory.test.mjs` scans the code for every key written on `S` (169 found) and every storage name (94), and fails unless each is classified as personal or harmless; also checks every personal key alone keeps the phone with its owner, an unknown new key counts as personal, and every database named by "Delete all my data" / opened by name is classified. | 9 of 9 | `tests/owner-inventory.test.mjs` |
| O4 | Sign-in race: `clVerify` awaited the Cycle check **after** the new session was set, so a sync timer could run for the new account in between. | By reading (window too short to hit reliably) | — | What is on the phone is read **before** `cloud.verify`; the claim runs synchronously after it. | covered by browser test | `tests/owner-refusal.cjs` |
| O5 | Logout during sync: `pushAll` and the rest of `syncNow` kept going after a sign-out, sending PATCH/POST and setting `lastSyncAt`; coach messages fetched before the sign-out were read out after it. | Yes (browser, base build) | 4 FAIL: 9+ requests after sign-out, `lastSyncAt` set | `owner.pin()` wraps the coach-server client: every request checks the session before it is sent and before its answer is returned; after sign-out, account change, sign-back-in or "Delete all my data" (`bump()`), work started earlier throws a quiet stale error and nothing is applied. `onSession` bumps only when the account changes (token refresh for the same account keeps running). Applied to `syncNow` (wrapper; body unchanged), `menusNow`, `clJoin`, coach-message read-outs, `myRewards`, and the chat thread (`chatui.js load`). `sync.js` unchanged. | pass | `owner-guard` §5 (fake fetch: logout mid-push, account change, late answer, re-login same account, token refresh), `owner-refusal.cjs` |
| O6 | Refusal text must not identify the owner. | Checked | text was fine | Kept `OTHER_TEXT` (no name, no record type). It now also stays on the coach card after the toast fades, and clears when the owner signs back in. | pass | `owner-guard`, `owner-refusal.cjs` |

Acceptance cases (brief PHASE 1) → where tested: every sensitive department alone (`owner-guard` §1, `owner-inventory` per key); empty profile name and no training (§1, browser); same owner (§3, browser); different owner (§3, browser); local deletion (§3, browser: after "Delete all my data" another account connects); unreadable encrypted storage (§4 fail-closed cases; Cycle `hasCycleRecord` already fails closed); logout during sync (§5, browser); account change during pending callbacks (§5); offline records awaiting upload (§5: queued records refused for another account, fine for the owner); genuinely empty device stays usable (§2: fresh-boot capture and blank store claimable).

## Inventory (what decides ownership)

Personal (any non-empty value keeps the phone with its owner) — grouped as in `owner.PERSONAL`:

| Department | Keys of `S` |
|---|---|
| Profile, goals, membership | profile (any answer other than the blank defaults), goals, goalRecords, goalNext, pendingGoal, firstChoices, qkToday, commit, signature, contactPrefs, membership, acq, acqShareAt, serviceExit, feedback, senses, longevity (incl. bloods) |
| Training, classes, sport | sessions, classes, program, customPrograms, plan, workouts, workoutNotes, exNotes, labels, loads, totals, runs/run*, walking, outside, jumps, vbt, wl, fight, athlete, combine, lab, opps, posture, gaits, knees, deep, twin … (60 keys) |
| Rehabilitation and joints | rehab, joints, jointFlags, jointKeep |
| Body measurements and scans | scans, bioScan, fitage, vitals, healthBody |
| Nutrition | food (log, plans, weights, menu photos awaiting upload), mine, ticks, bowls, gut, gutGuide, suppCheck |
| Mind and wellbeing | moodLog, mind*, brain, worry, reflect, calm, help, memory, barrier, care, reported … |
| Sleep, recovery, check-ins | readiness, checkins, checkin, checkinLog, dayBrain, pmodel, life, acts, habits |
| Blood biomarkers | bloods, bloodPlan, hormones, hearing (and longevity.bloods) |
| Skin, scalp, hair | beauty, skin, skinCheck |
| Family health | family, familyUnshare |
| Menstrual cycle | cycleFlag (+ encrypted Cycle store) |
| Device imports/exports | health, healthSaved |
| Faith practice | faith, worship, khatam, ramadanPins, reader |
| Coach communications and plans | coachProgram, assistSaid, aiChat, askLog |
| Scores | board, won, scoreCorrections, reports |
| **Any key not listed anywhere** | counts as personal (fail safe) |

Harmless keys of `S` (`owner.HARMLESS`): ownerUid, cloud (session/watermarks), calmPrefs, prefs, chatMicLang, chatSpeak, chatUnread, measure (usage counters, bound to one account in `usage.js`), weekTargets, remindShown, winsSeen, liftSeen, walkSeen, weather, weatherAsk, privateVisit, swapOff, rescueOff, labServer3d, wonSync. Ignored inside personal keys: leaves named v, at, since, remindSeen, shopsIn; first-start values food.style, opps.revs, pmodel.pred, pmodel.decisions, dayBrain.sync.

Outside `S` (`owner.STORES`): personal localStorage — shred_signup_draft, shred_perflab_v1, pulseLogs/pulseLog, qk_trackcompare_log, shred_food_photo_v1, qk_demo_chat, shred_onboard_intent, shred_cycle_setup_pending, shred_energy_lighter, shred_qk_v1_real (scenario backup of the real store); personal IndexedDB — shred_photos, shred_skin, shred_hair, shred_scalp, shred_rehab_imaging; Cycle — shred_cycle_keys, `shred_cycle_v1:`/`shred_cycle_gen:` prefixes (presence via `hasCycleRecord`); harmless — build/flag/LOD/barcode/error keys, scenario and owner-preview switches, the cue-clip studio, coach-dashboard demo and sign-in keys (`qk_demo_*`, `qk_coach_*`), and device consent switches; not storage — cache names, channels, export file-name prefixes.

## Files changed

- `js/owner.js` — default-personal rule, inventory, `deviceHeld`, `pin`/`bump`/`bumpIfChanged`/`isStale` (API `check`/`claim`/`hasData`/`OTHER_TEXT` unchanged; `vault` option kept).
- `js/app.js` — `ownerHeld()` replaces `cycleVault()`; `syncNow` → pinned wrapper + `syncPinned` (body unchanged except a stale guard on rewards, message read-outs and the catch); `menusNow`, `clJoin`, `clVerify`, `onSession`, wipe (`owner.bump()`), refusal text kept on the coach card.
- `js/chatui.js` — chat thread fetched through `pin()`, answers from an old session dropped.
- Tests: `tests/owner-guard.test.mjs`, `tests/owner-inventory.test.mjs`, `tests/owner-refusal.cjs`, fixture `tests/fixtures/owner-fresh-boot.json`; `package.json` test lists.
- No new js file (sw.js SHELL unchanged; CACHE not bumped).

## Migrations and rollback

No server or schema change. Rollback: revert the two commits; stored data is untouched (the rule only reads). Behaviour change to note: phones that were previously treated as "empty" (no name, only e.g. rehab or blood results) will now refuse a different account; the owner, or "Delete all my data", unblocks it.

## Not done / not verified

- **Consent switches are per device, not per account**: `shred_food_cloud_v1` and `shred_ai_food_ok_v1` carry over to the next account on the phone. Not changed here (needs a product decision: reset on account change, or key per owner).
- **Restore from backup** writes the store then reloads after 800 ms; an in-flight save could overwrite it. Not reproduced or changed.
- Other async paths not pinned: deep-capture uploads, Performance Lab cloud sync, board/score uploads outside `syncNow`, perflab club sharing, scan uploads started outside sync. They use `this.uid` live, so they would act for the account signed in when each request is sent; recommend routing them through `owner.pin` in a follow-up (wrapper-style, like `syncNow`).
- An owner whose server account was deleted elsewhere cannot connect a new account on this phone without "Delete all my data" (by design; no server check of "does that account still exist").
- The IndexedDB probe relies on `indexedDB.databases()` (Safari 14+/iOS 14+); where missing it fails closed (refuses another account). Needs checking on a real iPhone, including the Capacitor shell.
- Physical-device validation of the sign-in refusal and logout-during-sync paths: not done (no phone used).

## Tests run (19 Dec 2026)

| Test | Asia/Dubai | Asia/Karachi |
|---|---|---|
| owner-guard (new) | 58/58 | 58/58 |
| owner-inventory (new) | 9/9 | 9/9 |
| owner (existing) | 14/14 | 14/14 |
| sync, review-food-2 (53), review-mind-a (95) | pass | pass |
| syntax | 547 files parse | 547 files parse |
| owner-refusal.cjs (new, browser) | 16/16 | 16/16 |
| cloud-e2e.cjs (browser) | 28/28 | 28/28 |
| ux-journeys-1218.cjs (browser) | 92/92 | 92/92 |

Before the fix: owner-guard 24 of 38 FAIL; owner-refusal on the base build: B was connected to A's rehab-only phone, and after a sign-out mid-sync 9+ requests were still sent and `lastSyncAt` was set.

## Remaining async guards (fu-pin)

Branch `claude/fu-pin` (from `claude/followup-1219` b20cb71b). Closes the open item "other async paths not pinned" and checks open item 3 (restore racing a save). No server, schema, consent-switch or clinical-rule change; sw.js CACHE not bumped; no new js file.

| # | Finding | Reproduced? | Before | Fix | After | Test |
|---|---|---|---|---|---|---|
| P1 | Performance Lab screen: an answer for A arriving after B signed in was drawn (A's coach report shown to B). | Yes | FAIL | Each draw takes `owner.pin(cloud, { anon: true })`; all club-server calls go through it; a stale draw is redrawn for whoever is signed in now. | pass | `owner-async` §1a |
| P2 | "Join the club" pressed on a screen drawn for A, after B signed in: `perf_join_club` sent with B's sign-in. | Yes | FAIL | Same pin; a stale join redraws quietly. Consent buttons (`save`) guarded the same way. | pass | §1b |
| P3 | Club test through the 3D server: B signs in while A's video is worked out → A's test saved to `perf_tests` with B's sign-in. | Yes | FAIL | The 3D server upload and polls use `pin.fetch()`; the result is checked (`guard`) before anything is saved. | pass | §1c |
| P4 | Deep capture: B signs in mid-upload → remaining chunks, the job, polls, the club test (B's sign-in) all still sent; A's kept-video list written. | Yes | 5 FAIL | `send` hands its pin to the deep card: upload transport, job start and polls use `pin.fetch()`; guard before the kept list and the job. | pass | §1d |
| P5 | Upload/poll loops retried or swallowed any error, so a stale stop became 40 retries (`uploadResumable`), 6 polls (`pollJob`), 13 polls (`waitJob`). | Yes | 3 FAIL | `e.stale` is rethrown at once in `deep-upload.js`, `server3d.js pollJob`, `deep.js waitJob`. | pass | §6 |
| P6 | 3D Lab server analysis (body video): a result for A added to the phone's lab history after B signed in, with B's token on the request. | Yes | 2 FAIL | `server3d-ui.js run` pins at start (`anon`), uses `pin.fetch()`, guards before saving; a stale stop clears the status quietly. | pass | §2 |
| P7 | Coach habits / assigned programme answered after an account change were applied / offered; "Start it" on A's card after B signed in started A's programme and sent `accept_program` for B. | Yes | 3 FAIL | `owner.during()` for the fetches; the programme card keeps the pin it was fetched with and does nothing when stale. | pass | §3 |
| P8 | Chat: A's message sent with B's sign-in when the account changed during the coach-id look-up; A's coach id stored for B. | Yes | 2 FAIL | All three send paths and the "ask Muhammad now" call use `pin`; stale → nothing sent, nothing stored, no error toast. | pass | §4 |
| P9 | Coach edits for correctives, bloods plan, today's decision; 3D Lab squad save; push sign-up after joining; coach-dashboard link check. | By reading (same pattern) | — | `owner.during()` (correctives, bloods plan, brain, coach link), `squadPin` (squad save only with the session the squad list came from), `enablePush(pj.cloud)` / `owner.pin(cloud).cloud`. | pass | §5 (`during` behaviour + source checks — not end-to-end) |
| R1 | **Restore from backup** (open item 3): a sync finishing in the 800 ms before the reload wrote the old in-memory data over the backup. "Restored" was shown; after the reload the backup was gone. Real data loss. | Yes (browser) | 2 FAIL | After a successful restore write: `wiping = true; owner.bump()` (the wipe's lock: no `persist`, running work stale). | pass | `tests/owner-restore.cjs` |

New in `js/owner.js`: `pin(cloud, { anon, also })` (anon = work that may run signed out; stale once anyone signs in or out), `pin().fetch(f)` (guarded fetch for the 3D and deep servers), `during(cloud, fn)` (answer or `undefined` if the session changed or nobody is signed in).

Call sites checked and left as they are: everything inside `syncNow` (scores/board uploads, rehab share, sets, check-ins, food, menus — already pinned); `board-ui.js` leaderboard reads (own ticket re-checks account, coach, period); `joints-ui.js` review request (goes through `syncNow`); `food.js` photo read (already drops answers for another account, `current()`); `foodphoto.js`, `chatui.js play()` (see open items). Skin, scalp, hair, body-scan and rehab imaging code has no upload path at all (§9 scans 24 files). Coach dashboard modules (`coach-*.js`, coach.html) not in scope.

Files: `js/owner.js`, `js/perflab-ui.js`, `js/deep-ui.js`, `js/deep-upload.js`, `js/deep.js`, `js/server3d.js`, `js/server3d-ui.js`, `js/habits-ui.js`, `js/assign-ui.js`, `js/weaklinks-ui.js`, `js/bloodsplan-ui.js`, `js/brain-today-ui.js`, `js/chatui.js`, `js/lab-ui.js`, `js/app.js` (push pin, coach link, restore lock); tests `tests/owner-async.test.mjs` (new, unit), `tests/owner-restore.cjs` (new, browser); `package.json`.

Migrations: none. Rollback: revert the two fu-pin commits; nothing stored changes shape.

Not done / not verified:
- `foodphoto.js`: after a "busy" answer it waits up to 12 s and sends the photo once more with whoever is signed in then (the answer is already dropped by `food.js`). Low risk; not changed.
- `chatui.js play()`: the voice request for a message already on screen reads the token at tap time. Not changed.
- Deep and 3D servers: when work goes stale, the clean-up DELETE for that job is not sent (it would carry the next sign-in for the 3D server). Jobs/results then wait for the servers' own expiry (3D: up to an hour; deep: per server/deep settings). Needs QK's server settings checked.
- `board-ui.js` reads are not tied to "Delete all my data" by epoch (they check account, coach and period); the wipe signs out, so in practice covered.
- §5 coach-edit fetchers (correctives, bloods plan, today's decision), the squad save and push are covered by the `during()` behaviour tests plus source checks, not end-to-end.
- Consent switches per device (`shred_food_cloud_v1`, `shred_ai_food_ok_v1`) still carry over between accounts: unchanged, needs QK's decision.
- No real phone used: sign-out during a deep upload, a 3D analysis and a restore on an iPhone (Capacitor shell) still to check.

Tests run (19 Dec 2026, one file at a time):

| Test | Asia/Dubai | Asia/Karachi |
|---|---|---|
| owner-async (new; before the fix 24 of 37 failed) | 40/40 | 40/40 |
| owner-restore.cjs (new, browser; before: 2 FAIL) | 5/5 | 5/5 |
| owner-guard 58, owner-inventory 9, owner 14, syntax (552 files) | pass | pass |
| deep, deep-pair 23, server3d, perflab, perflab-server 7, perflab-pairing 97, perflab-weaklinks 27, habits, bloodsplan 89, weaklinks 75, chat-private 5, chatbot, push | pass | pass |
| perflab-ui.cjs 19, server3d-ui.cjs 12, owner-refusal.cjs 16, habits-ui.cjs 26 (browser) | pass | pass |
