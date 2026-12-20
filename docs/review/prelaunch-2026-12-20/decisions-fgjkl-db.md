# Decisions F, G, J, K, L and the database/sync review (§10), 20 Dec 2026

Branch `claude/pl-decide2` (from 18426465). Synthetic data only. No migration was applied to any real Supabase project;
everything server-side was run in a throwaway in-memory Postgres (PGlite). Nothing was pushed or deployed.

## G. Urgent rehab warnings (safety first)

**Found (reproduced in code):**
- An emergency or urgent "yes" in the start questions, answered with "OK, I'll get checked first" or the stop sheet's
  "OK", saved nothing. The sheet closed and training, steps, reminders and the leaderboard carried on as before.
- A programme paused by a warning sign could be ended with "End programme"; the pause went with it.
- On a later day, answering the start questions again with no sign cleared an urgent warning by itself
  (`resolveFlag('safety-recheck')`, `carryFlag`).

**Fixed (js/rehab-flow.js, js/activity-gate.js, js/app.js):**
- Every emergency or urgent sign is written to the person's rehab record (`S.rehab.warning`) *before* they choose, at
  the start questions and at all three pause points (session stopped, weekly check-in, discharge check). "OK", closing
  the sheet, ending the programme or restarting the app never removes it.
- `SELF_CLEAR` (frozen, `approved: false`) records that no clinician has approved a self-clearance protocol. Until one is,
  `safety-recheck` resolves nothing (`why: 'clinician-needed'`), a replacement plan carries the open warning, and the
  "Answer the safety questions again" button is not shown. Only clinician mode clears it, under the clinician's name,
  also when no programme is running (new block in the no-programme clinician sheet).
- `activityGate` now holds training and step challenges for the person's open warning even without a programme.
- Rehab screen shows the warning card (date, the questions answered yes, the existing advice, the emergency number for
  emergencies via `flagAdvice`, and "until a physio or doctor has checked this"). Pakistan 1122 / UAE 998 logic untouched.
- "Soon" and "assess" stay advice only (unchanged rule, tested).

**Tests changed deliberately (dated comments):** `tests/journey-trust.test.mjs` (two checks expected later-day
self-clearance; now expect `clinician-needed` and an open carried warning) and `tests/journey-trust-ui.cjs` (sections 4-5
rewritten: no self-clear button, still held two days later, still held after "End programme", "OK" at the start keeps the
hold across a reload). This is QK's stricter rule, not a relaxation.

## F. Rehab sharing and review requests

**Found:** "End programme" moved a shared programme to history with `share.on` still true; the share card (the only way
to remove the copy) disappeared; the log never said sharing stopped. No coach "acknowledge" existed.

**Fixed:**
- `endShare` (js/rehab-share.js): ending stops all future sharing by default, logs it, and keeps what the coach already
  received under the same permissions (no silent deletion). The end sheet offers "Also delete the copy they already have";
  later, the rehab screen offers "Delete their copy" for an ended programme (`endedCopies`, `removeEndedCopy`). Confirmed
  removals are recorded on the ended programme too.
- Coach "Mark as received" (coach dashboard, js/coach-rehab.js + js/coach-page.js) → `ack_review(cid, rid, rrev)`
  (security definer: own coach only, only the request id and a revision the server holds). The member's app reads it
  (`Cloud.reviewAck`, 404-tolerant) and says: received only, "not a review by your physio, and it does not clear you to
  train". `reviewStates` keeps **received / reviewed / cleared** apart: received = coach mark for the current revision;
  reviewed = a clinician-mode entry after the request; cleared = clinician resolution or restart. None implies another and
  none changes `activityGate` (tested). An edited request is a new revision and is no longer "received".

## J. Community time zones

Existing competition-tz-1219 work kept (explicit zones, coach board on the community clock). Added, in the existing
engine (js/periods.js, not a new one):
- `profiles.community_tz` on the coach's row (`'Asia/Dubai'` default, `'Asia/Karachi'`), `my_community_tz()` for members
  (migration `20261220_community_tz.sql`). Members cannot change their community's zone.
- Phone: `setCommunityZone` logs a change that takes effect when the running week closes **in the old zone**; a new member
  with no scores sent takes it at once. `compDayKey` dates every instant exactly once; Karachi → Dubai floors the hour
  between Karachi and Dubai midnight to the new Monday so nothing lands in a closed week. `weekScore`, `compRecords`
  (`dayOf`), `planUploads`, `freezeTarget`, the member board request and the coach board use it. Travel never matters:
  the phone clock is never used.
- No duplicate rewards: weeks and board months keep their Monday keys; rewards stay unique per (member, month).
- No unfair loss: server locks/grace stay on Dubai (20261219_closed_period_scores, 20261215_awards), which for a Pakistan
  community is one hour *later* than its own midnight, so a late upload is still accepted. Documented in the migration.
- **Not done:** no coach-page control to set the zone yet (QK sets `community_tz` on the coach profile; one SQL line or a
  later settings control). Server-side locks are not per-community (deliberately conservative, see above).

## K. Workout deletions from old app versions

- `legacyCandidates` (js/setsync.js) finds only ambiguous rows: live on the server, no operation id, unknown to this
  phone's ledger, missing here, and inside the span this phone holds sets for. A reinstalled/empty phone is never asked.
- One question in Settings (coach card): "Keep them" (default, remembered) or "Review" → tick → remove. Removal is an
  ordinary tombstone through `sync_sets` against the server's revision, op id `…:legacy-del`.
- Server (`20261220_prelaunch_integrity.sql`): `session_archive` keeps the numbers of **every** deletion with a reason
  (audit trail); `restore_set()` undoes one for 30 days [J]; Settings shows "Undo" for 30 days. A member's raw API
  DELETE now becomes an archived tombstone (account deletion cascades and service-role deletes unchanged).
- Older clients: unaffected (they never read these fields; their plain upsert onto a tombstone no longer writes numbers).

## L. Cycle privacy switch

The existing `S.prefs.cycleHidden` rule had no control anywhere, and hiding it would have removed the only way in.
Now: one switch in the Cycle screen itself, "Show Cycle on Home and in Longevity" (no new tab). Off: not on Home, not in
Longevity, not offered at sign-up; records kept. Anyone who tracks or has saved periods still reaches Cycle from Me
(`cycleEntry`) and can switch it back. Under-18 rule unchanged. The separate "Hide details on Home" button stays.

## §10 Database review

Reviewed `20261219_session_sync.sql`, `20261219_message_delivery.sql` and rollbacks. Findings fixed in the new additive
migration `20261220_prelaunch_integrity.sql` (+ rollback):
1. Old-app upsert on a tombstone wrote numbers into it → guard now keeps a tombstone empty.
2. Members could clear, back-date or future-date `read_at`/`delivered_at` → set once, clamped to [created_at, now()],
   read implies delivered. Old apps' "read on fetch" still accepted (cannot be told apart; [J], as before).
3. Raw DELETE through the API removed rows with no trace → archived tombstone.
4. Coach acknowledgement table + RPC (F).
Every trigger checks that the 19 Dec columns/functions exist, so applying in the wrong order or rolling back a 19 Dec
migration first never breaks writes (tested). Order to apply: 20261219_* first, then the two 20261220 files.

## Tests (real counts, this branch)

- `tests/decisions-fgjkl.test.mjs`: 65 passed, 0 failed (Asia/Dubai and Asia/Karachi).
- `tests/prelaunch-integrity.pglite.mjs` (PGlite 19.0): 62 passed, 0 failed. Covers order/re-run/rollback/older server,
  received ≠ review, receipts, tombstones/archive/restore/API delete/account deletion, community zone, and through the
  app's own js/setsync.js: several workouts a day, edit and undo, back-dated, late watch workout, offline queue,
  interrupted upload (reply lost), duplicates, overlapping syncs (background/foreground), backup/restore conflict, poor
  network, account switch, two accounts on one phone, sign-out during sync, reinstall, the older-version question.
- Existing PGlite suites with the new migration in the chain: setsync 27/27, closed-period-scores 26/26,
  prize-offers 33/33, server-consent 149/149.
- Browser (run-browser.sh, one at a time): `tests/journey-trust-ui.cjs` 20 of 20 (Asia/Dubai). A first run failed at
  the new "OK at the start" step because remembered answers open the quick check instead of the full questions; the test
  now clears them (dated comment).
- Whole unit suite, every command run separately (501 commands) in Asia/Dubai and Asia/Karachi. First pass found three
  regressions of mine, fixed and re-run green: `scoring-regressions` (Karachi: weekScore must date `ws` as before, 14/14
  now), `owner-inventory` (new `compTz` key classified, 9/9), `journey-longevity` (Me's Cycle rule follows decision L,
  dated, 51/51). Remaining failures are not from this branch, each reproduced on the untouched base (18426465):
  - 6 files need `@anthropic-ai/sdk`, not installed in the test node_modules (photoserver, security, voicefood,
    foodclaude, voicetier, gemini-photo): environment.
  - `journey-trust.test.mjs` 37/39 in both zones: senses "changed to No … dated today" and "legacy record saved with at
    only" compare the real clock with a fixed date (same 2 fail on base).
  - `domaintrain-perf` (Dubai run only): "monthly report under 100 ms at ×4" timing under parallel load; fails on base too
    and passes alone (11/11).
  - `study100k-evaluator`, `study100k-ledger` (Karachi run only): refuse to run outside Asia/Dubai by design.

## Needs a real phone

Push/background fetch timing, iOS app suspension mid-request, real network loss on cellular, an actual Apple Watch
workout arriving late through HealthKit, Keychain/backup restore across devices, and reinstall with iCloud restore. The
code paths are simulated above; behaviour of iOS itself is not.

## Needs QK / a clinician

- A named clinician must approve a self-clearance protocol before `SELF_CLEAR` is turned on (it never turns on itself).
- QK: apply the 20261219 migrations, then `20261220_prelaunch_integrity.sql` and `20261220_community_tz.sql`; set
  `community_tz = 'Asia/Karachi'` on Pakistan coaches' profiles.
- QK: 30-day restore window [J] and the archive's retention (no automatic purge yet).
