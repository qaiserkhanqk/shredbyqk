# Privacy and consent: two accounts, two devices (QK 4.7 brief, Batch 1 item 2)

21 Dec 2026. Branch `claude/studio-47`. Synthetic accounts only (`acct-A`, `acct-B`). No shared database was touched.

## What was checked here (emulated, repeatable)

| Check | How | Result |
|---|---|---|
| Food photo AI consent belongs to the account, not the phone | `tests/consent-account.test.mjs` | 64/64 pass |
| A's photo never sent under B: sign-in as B during preparation, during upload, during the busy-server retry; sign-out during the wait | same | pass |
| A's voice answer not used after B signs in | same | pass |
| 3D server consent names the account; a yes from before 20 Dec asks again | same | pass |
| Sign-out, "Delete all my data" and account deletion end the push address (offline too) | same | pass |
| Lock-screen words generic by default; B does not inherit A's detail choice; coach replies say "new message" | same | pass |
| Mood-check answers (PHQ-9) never shown to another account on the same phone | `tests/braincheck-ui.cjs` (B1-1) | 21/21 Dubai and Karachi |
| Cycle research permission separate from cycle tracking | `tests/cycle-research-consent.test.mjs` (B1-2a) | 14/14 |
| Server: row-level security with the app's real role, A cannot read or write B | `tests/account-privacy.pglite.mjs` | 21/21 |
| Server consent records, board consent, usage lifecycle | `tests/server-consent.pglite.mjs` | 149/149 |
| Pre-launch integrity, session sync rolled back first | `tests/prelaunch-integrity.pglite.mjs` | 62/62 |
| Set sync apply, rollback, re-apply | `tests/setsync.pglite.mjs` | 27/27 |

Server tests run `supabase/schema.sql` and every migration in a disposable in-memory Postgres (PGlite 19.0), then the
newest migration's re-run and its rollback. This is a rehearsal on an isolated copy, not the live database.

## Schema compared with the documented migrations

- `supabase/README.md` lists the run order (schema, then each migration oldest first). All 17 files in
  `supabase/migrations/` apply cleanly in that order in PGlite.
- **Gap: five migrations have no undo script** in `supabase/migrations/rollback/`: `20261210_bloodsplan`,
  `20261210_hybrid_runs`, `20261210_perflab`, `20261211_perflab_server`, `20261214_ai_chat_ok`. The twelve from 15 Dec
  onward each have one. Rolling back past 15 Dec today means writing SQL by hand.
- **Not checked: the live Supabase schema.** No server credentials are in this checkout and the brief says not to touch
  shared databases. Whether the live project has every migration applied is unknown. QK (or whoever holds the Supabase
  login) can check with the query in step 0 below.

## What still needs two real devices (protocol)

Pending. Nothing below has been run. Record results in the table at the end; never fill it in from the emulated runs.

**Set-up.** Two phones (iPhone 12 Pro Max with the installed build, and a second iPhone or Android browser on the same
build id). Two test accounts made for this check only (`test-a@…`, `test-b@…`), synthetic names, no real health data.

0. Live schema (Supabase SQL editor, read-only): `select table_name from information_schema.tables where table_schema =
   'public' order by 1;` and `select polname, tablename from pg_policies where schemaname = 'public' order by 2, 1;`.
   Compare with `supabase/schema.sql` plus the migrations. Note any table or policy that is missing.
1. Phone 1: sign in as A. Turn on Food AI, voice, movement analysis (3D server) and coach sharing; join the test coach.
   Take one food photo, one movement recording, and send one coach message. Confirm each reached the server.
2. Phone 1: airplane mode. Revoke, in this order: Food AI, voice, movement analysis, coach sharing. Take another food
   photo and start a movement recording (both should refuse or queue nothing).
3. Phone 1, still offline: sign out of A, sign in as B (sign-in will wait for the network: note what the screen says).
4. Reconnect. Let the app retry anything it holds. Watch for 2 minutes.
5. Check, as B on phone 1: no A meal, photo, answer, mood result, cycle entry, rehab note or coach thread on any screen;
   Ask QK does not answer from A's data; the lock screen shows no A wording.
6. Check on the server (coach dashboard as the test coach, and the Supabase table editor): no upload from step 2 under
   A or B; no row for B made from A's content; A's push address is gone.
7. Phone 2: sign in as A. A's revocations from step 2 are in force (Food AI off, voice off, movement off, not shared
   with the coach). A's earlier data is there.
8. Deletion: as A on phone 2, "Delete all my data". Confirm on the server that A's rows are gone and B's are untouched.
   Then restore from the export file (if offered) and confirm only A's data returns, under A.

| Step | Expected | Seen | Pass/fail | Who, date |
|---|---|---|---|---|
| 0 | live schema matches files | | | |
| 2 | nothing captured after revoke | | | |
| 4–6 | no revoked upload, no cross-account content | | | |
| 7 | revocations follow the account | | | |
| 8 | delete and restore keep accounts apart | | | |
