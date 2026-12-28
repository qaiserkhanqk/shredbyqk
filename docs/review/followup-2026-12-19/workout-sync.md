# Workout synchronisation (follow-up brief Phase 2) — 19 Dec 2026

Branch `claude/fu-wsync`, based on `74e95c67` (claude/final-brief, sw.js CACHE v306; CACHE not bumped here).

## What was wrong (reproduced on 74e95c67)

`js/sync.js pushAll` sent only sets with `s.at > mark.sessions` (and classes the same way), by upsert on
`(client_id, at, ex)`. So:

- a workout logged for yesterday after today's sync was never uploaded;
- an undone or deleted set was never removed from the server (the coach kept counting it, including as a personal best);
- an edit to reps or weight after a sync was never re-sent;
- late watch sets (older timestamps) were skipped;
- there was no revision, acknowledgement or conflict handling.

`tests/setsync.test.mjs` written first: **23 of 32 checks failed** on the old code (before output kept in the
commit message of `e7c6a1bb`).

## Findings

| # | Finding (acceptance test) | Reproduced? | Before | Fix | After | Test |
|---|---|---|---|---|---|---|
| 1 | Log, sync, undo, sync: coach must reflect the undo | Yes | set stayed on server | ledger sends a tombstone (new server) or DELETE (old server) | removed for the coach | setsync.test 1 (both servers), pglite 1 |
| 2 | Yesterday's workout after today's sync | Yes | never sent | ledger is key-based, not time-based | both reach the server | setsync.test 2, pglite 2 |
| 3 | Edit reps and weight after sync | Yes | never re-sent | content fingerprint per set → new revision | edit applied | setsync.test 3, pglite 3 |
| 4 | Several workouts on one day | No (already fine) | ok | — | ok, each set once | setsync.test 4 |
| 5 | Late Apple Watch records | Yes | skipped (older `at`) | key-based ledger; watch deletion delivered as tombstone | delivered | setsync.test 5 |
| 6 | Disconnect right after an edit | Yes | edit lost for good | op stays pending until the server confirms | sent on reconnect | setsync.test 6 |
| 7 | Retry an acknowledged operation | Partly (no op ids) | — | op id = device:key:rev:fingerprint; server recognises a retry | applied once, no conflict | setsync.test 7, pglite 7 |
| 8 | Delete offline before first upload | No (never sent) | ok | tombstone carries no numbers | never visible, numbers never leave | setsync.test 8, pglite 8 |
| 9 | Concurrent edits on two phones | Yes | last writer wins silently | sync_sets: in-order apply; later edit wins; deletion beats edit; loser kept in `session_conflicts`; phone takes the kept version and says so | newer kept, conflict recorded | setsync.test 9a/9b, pglite 9 |
| 10 | Failed operation, then restart | Partly | earlier sets lost if mark moved | ledger is saved with the state | delivered | setsync.test 10 |
| 11 | Historical correction cannot alter awarded prizes | Already protected | closed week not rewritten | unchanged: js/scoresync.js queues a correction for review; tombstone is synced | closed week untouched, correction queued | setsync.test 11 |
| 12 | Deleted workout cannot generate a coaching nudge | Yes | deleted 140 kg set → "personal best, send a cheer" | tombstones never reach coach views (RLS policy + dash.clientCard + coach-page filter) | no PB, no cheer | setsync.test 12, pglite coach view |
| — | Reconnection must never resurrect a deleted set | Yes | stale phone's upload brought it back | `kept_deleted`; old-app writes cannot clear a tombstone (trigger) | stays deleted, phone drops it | setsync.test, pglite |
| — | Old clients and old rows | n/a | — | first sync on the new version re-sends every set once (idempotent); rows with rev 0 taken over | no duplicates | setsync.test upgrade, pglite first sync |
| — | Derived facts after a synced undo | — | — | open week's points re-sent down to 0 (existing js/scoresync.js) | corrected | setsync.test (both servers) |

## Design (js/setsync.js)

- Identity: the set's own key `ex@at` = the server's primary key `(client_id, at, ex)`. Sets are edited in place
  (never re-timed), so the key is stable; no new id column was needed and old rows stay compatible.
- Ledger `S.cloud.sets = { v, uid, dev, items: { key: { h, rev, ack, srv, del, ed } } }`: `h` content fingerprint,
  `rev` local revision, `ack` revision the server confirmed, `srv` server revision (sent as `base_rev`), `ed` edit
  time. Pending = `rev > ack`; cleared only by the server's reply. A ledger for another account is discarded.
- Deletions are tombstones; confirmed tombstones are forgotten after 400 days [J].
- New server: `sync_sets` RPC, 200 rows per request [J]. Older server (404): upserts and `DELETE` per removed set.
- App: edit times stamped on set edits (`editedAt`); after a sync that took another phone's version, Home, Train and
  Progress are redrawn and a plain notice shown ("A set was also changed on another phone. The newer version was kept.").
- Apple Watch: `js/workoutsync.js` is unchanged (its tests: 20/20); its settled sets are ordinary sets here.
- Closed competition periods: unchanged path (`planUploads`/`freezeTarget` and
  `20261219_closed_period_scores.sql`); sessions never feed awards directly.

## Files changed

- `js/setsync.js` (new; added to `sw.js` SHELL), `js/sync.js` (sessions/classes section, `Cloud.syncSets`,
  `Cloud.deleteSets`; `sessionRow` now re-exported from setsync), `js/dash.js` (clientCard ignores tombstones),
  `js/coach-page.js` (drops tombstones on load), `js/app.js` (edit stamps, redraw/notice after sync, sync after an
  in-place edit), `package.json` (tests).
- `supabase/migrations/20261219_session_sync.sql` and `supabase/migrations/rollback/20261219_session_sync_down.sql`.
- Tests: `tests/setsync.test.mjs` (34 checks), `tests/setsync.pglite.mjs` (27 checks on the real SQL).

## Migration and rollback (NOT applied)

Apply `20261219_session_sync.sql` after the existing migrations. Additive: new columns on `sessions` (rev default 0),
`session_conflicts` table, `sessions_guard` trigger, `sync_sets` function, coach read policy now `deleted_at is null`.
Safe to re-run (tested). Until it is applied, the app uses the fallback (still delivers undo, edits and back-dated sets;
no conflict detection).

Rollback `rollback/20261219_session_sync_down.sql`: drops the function and trigger, **hard-deletes tombstoned rows**
(otherwise the restored coach policy would show deleted sets again), restores the old coach policy, keeps the columns
and `session_conflicts` (export before dropping by hand). Tested: after rollback the app falls back and an undo is
still delivered.

## Tests run (counts)

| Suite | Asia/Dubai | Asia/Karachi |
|---|---|---|
| setsync.test.mjs | 34/34 | 34/34 |
| setsync.pglite.mjs (PGlite in scratch) | 27/27 | 27/27 |
| closed-period-scores / server-consent / prize-offers .pglite (with the new migration in the chain) | 26/26, 149/149, 33/33 | same |
| sync, dash, scoresync (17), workoutsync (20), pastlog, worklog, owner (14), coach-privacy (9), syntax (548 files), sw, classes, leaderboard, awards (37), wording-sweep (7), master-brief (67), journeys-gaps (9), coach-intel-repro, coach-intel-stories, followups-dec13 (13), brief, history, bests, usage (16), evidence-integrity (64) | all pass | all pass |
| security.test.mjs | cannot start: `@anthropic-ai/sdk` missing from the shared node_modules (environment, not this change) | same |

Browser: see the hand-back for `tests/cloud-e2e.cjs` (run after this report was committed).

## Not done / not verified

- **Sets deleted on an older app version before this update** cannot be found (the old code kept no record); they stay
  on the server. Not cleaned automatically: reading the server and deleting what the phone lacks would wipe history on a
  new or reset phone. A coach-side cleanup needs QK's decision.
- The app does not download sets from the server, so phone A learns of phone B's newer edit only when A next sends that
  set. Two phones on one account is rare (backup restore); conflicts are recorded server-side either way.
- Conflict choice between two edits uses the phones' clocks (`edited_at`, capped at server time + 1 day) [J].
- Weekly report snapshots already saved (`S.reports`) are history and are not rewritten after a correction.
- No real phone, watch or live Supabase was used. Needs: QK to apply the migration on a test project first; a real
  iPhone + Apple Watch run once the watch bridge is wired into the app (`native/ios/WatchBridgePlugin.swift` events are
  not yet merged into `S.sessions` by js/app.js).
