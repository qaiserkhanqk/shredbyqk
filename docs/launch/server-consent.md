# Server consent and prize eligibility (brief §1B)

18 Dec 2026. Branch `claude/s1b-server`. **Nothing here has been applied to the live Supabase project.**

## What was wrong

These problems were found by reading the code. The test below reproduces each one in a disposable database (5 of 5):

1. **A score row counted as consent.** `20261215_board_privacy.sql` ran
   `update profiles set board_opt_in = true where exists (scores …)`. Anyone who had ever synced a score was put on
   the board, whether they had chosen to join or not. Re-running that file (the README says migrations are safe to
   re-run) puts people back on after they have left.
2. **`my_prizes()` did not check the board.** Any member of a coach saw the coach's prize list, including members
   who had never joined.
3. **The flag was not tied to a community.** `board_opt_in` stayed true when a member moved to another coach, so
   they appeared on the new coach's board without being asked.
4. **A stale phone could re-enrol someone.** The last column write won. A phone that had not caught up could turn
   the flag back on after the member had left on another phone.
5. **Awards were never run against a database.** `award_set` looked up `request_key` across all coaches, so one
   coach's retry could return another coach's award. A coach could also write `rewards` directly and skip the
   eligibility check.
6. **No table for the new usage and lifecycle rows.** `js/usage.js` prepares them (`uploadRows`, `milestoneRows`),
   but nothing on the server stores them, and no code in `js/` uploads them yet.
7. Also found: `js/coach-extra.js` treated a missing `board_opt_in` as "joined" (`?? true`). With an older server
   that fails open.

## What changed

### `supabase/migrations/20261218_board_consent.sql` (new, forward only)

- **`board_members`** holds one row per join and leave: the member, the community (coach), named or anonymous, the
  moment of the choice, the consent wording version, and a request key so a retry is recognised. There is at most one
  active row per member. Row-level security lets a member read their own rows and a coach read their own community's
  rows. Nobody can write rows directly; only the server functions can.
- **`board_consent(state, choice_at, key, version)`** is the only way to join, change or leave. It returns `joined`,
  `left`, `not_joined`, `stale` (an older choice than one the server already has), `clock` (the choice is dated more
  than a day ahead [J]), `stale_version` (agreed to older wording), or `no_community`. A choice made before the
  member joined their current coach is `stale`. Leaving always works, and is applied once.
- **Leaving with the older app still works.** The older app writes `board_opt_in = false`, and a trigger turns that
  into a leave. Writing `true` has no effect. Changing coach ends the membership.
- **Upgrade:** every `board_opt_in = true` row from the backfill becomes a `legacy_unconfirmed` audit row, not an
  active one. **[J] owner decision: legacy flags are not grandfathered.** Members who really joined are put back at
  their next sync. Their phone still holds the explicit choice, and the new app sends it with `board_consent`.
- **`leaderboard`, `leaderboard_v2`, `board_ranked`** list only active members of the viewer's community. Weeks
  before the join week are not counted, and the month average starts at the join week. [J] The join week counts in
  full, because a week is the smallest unit the server has.
- **`my_prizes()`** returns prizes only to a member who is on the board now.
- **`award_set`** awards only members who were on the board before the month ended and still are. Request keys
  are checked only within the coach's own awards. A trigger blocks a coach from writing a new live award for an
  ineligible member directly. **Existing awards are kept** for audit. They can still be marked as given, and the
  member still sees their own award history.

### `supabase/migrations/20261218_usage_lifecycle.sql` (new)

- `usage_consents` (one row per sharing period, with when it started and when it was revoked), `usage_counts` (fixed
  event names, a date and a whole-number count), and `lifecycle_events` (a fixed milestone name and a timestamp).
  There are **no free-text, photo, symptom, health-value or note columns.** The test checks the column list.
- Each row's id is fixed by its content (account, period, day, kind), so a retry or a second upload replaces the
  same row and never double counts.
- Row-level security: own rows only. Rows are accepted only during an open sharing period and only from when it
  started. Coaches cannot read them. `usage_revoke()` closes a period. Deleting the account deletes the rows.
- The app does **not** upload these yet. Wiring an uploader is a separate, reviewed step.

### App

- `js/sync.js`: it sends the board choice with `board_consent` first. A 404 means an older server, so it falls back
  to the 15 Dec `board_opt_in` column path. If that column is also missing, the existing fail-closed path runs: no
  score rows, and the removal shows as unconfirmed. A 500 or a network error is retried at the next sync and is not
  treated as an old server.
- `js/comprules.js`: `boardChoice()` and `serverPrivate()`. When the server holds a later or stricter answer, the
  phone also goes private, drops the cached rank and records why. That only applies to the choice the reply was asked
  about, so a rejoin made while the reply was in flight still wins.
- `js/board-ui.js`: one extra sentence on the private card when the server made the phone private.
- `js/coach-extra.js`: a missing `board_opt_in` now means "not joined" (`=== true`).

## How to apply (QK, on the Supabase project, when ready)

1. Back up the database first: Dashboard, Database, Backups.
2. In the SQL Editor, run `supabase/migrations/20261218_board_consent.sql`, then
   `supabase/migrations/20261218_usage_lifecycle.sql`. The first one stops with a clear message if the 15 Dec board
   and awards migrations are missing.
3. Then ship the app build that contains the `sync.js` change. Until members update their app, older apps keep
   working. Those members drop off the board until they update, which fails closed.
4. From now on, **whenever `schema.sql` is re-run, re-run every migration straight after it**. `schema.sql` on its
   own restores the old, ungated board and prize functions. Skip `20261210_hybrid_runs.sql` on a re-run, because it
   stops with "policy already exists". That file was left as it is, since applied migrations are not rewritten.

## How to roll back

- `supabase/migrations/rollback/20261218_board_consent_down.sql` restores the 15 Dec board, prize and award functions.
  It keeps `board_members` for audit and keeps `board_opt_in` false for everyone, so the rolled-back board is empty
  until people rejoin. That fails closed. An optional block at the end switches the board off completely. **Do not
  re-run `20261215_board_privacy.sql` after a rollback**, because its backfill would put score holders back on.
- `supabase/migrations/rollback/20261218_usage_lifecycle_down.sql` stops any new usage rows and keeps stored ones.
  Full removal is commented out, because it deletes data. That is QK's call.

## What was tested, and where

| Where | What | Result |
|---|---|---|
| PGlite (Postgres 19 in WebAssembly), on this Mac | `tests/server-consent.pglite.mjs`: the five defects on the 15 Dec server; the upgrade (old schema, old migrations and synthetic rows, then the new files); an empty database; re-running every file on both; the rollback and re-apply; the usage tables | 5/5 defects reproduced; 149 pass, 0 fail |
| Node, no database | `tests/usage-privacy.test.mjs` (fake servers: new, 404, old, offline, error); `tests/awards.test.mjs`; `tests/dept-ranking.test.mjs` | all pass |

The journeys covered are: anonymous, named, opted out, never joined, rejoined, switched community, wrong
community, switched account on one phone, signed-out visitor, stale phone, delayed retry of an old join, a clock far
ahead, older consent wording, duplicate award, award retry with the same key, another coach's key, an open month, a
direct `rewards` write, and an award kept after the winner leaves. The synthetic accounts use
`@test.invalid` addresses. No real data was used.

Run it:

```
mkdir -p /tmp/pg && (cd /tmp/pg && npm init -y >/dev/null && npm i @electric-sql/pglite)
PGLITE_DIR=/tmp/pg node tests/server-consent.pglite.mjs
```

Without PGlite it prints `NOT RUN`, which is not a pass. With `REQUIRE_PGLITE=1` (CI and full runs) it fails instead. PGlite is not a project dependency.

## Still unverified on a real Supabase project

- **Supabase's own roles and grants.** The test uses a small stand-in: the `anon`, `authenticated` and
  `service_role` roles, `auth.uid()` read from a session setting, and Supabase-style default grants. It does not
  test PostgREST, real JWTs, the `supabase_admin` owner, or Supabase's exact default privileges.
- **Postgres version.** PGlite runs Postgres 19; the project may run an older major version. The SQL avoids anything
  version-specific, but it has not been run there.
- **The app against a live server.** The fallback paths (404, missing column) were tested with fake clients, not
  against PostgREST's real error responses.
- **Data volume.** Nothing was timed with real numbers of members or scores.
- `tests/rls.sql` (needs a real Postgres through `tests/rls.sh`) was not run here. It loads `schema.sql` only, so it
  still expects the old ungated `my_prizes()`. Update it when it is next run against a real database.

## Owner decisions in this change [J]

- Legacy `board_opt_in` flags are not treated as consent. Members rejoin from their phone's explicit choice.
- A choice dated more than one day ahead of the server clock is refused.
- The week a member joins counts in full on the board.
- If two phones disagree, the most recent choice wins, and a leave is never undone by an older join.
- Usage counts are capped at 10000 of one kind per day, and format versions at 1–100 (sanity limits).

## Monthly prize offers (18 Dec 2026, V300 audit Phase 2)

**The defect.** A coach had one prize list (`profiles.prizes`, "for this month"). When the coach confirmed last
month's winners, the dashboard sent the current list's text, and `award_set` stored it. So a new month's description
could become an older month's award terms. `tests/prize-offers.pglite.mjs` part 1 reproduces it.

**What `supabase/migrations/20261219_prize_offers.sql` does.** It is additive, safe to re-run, and NOT applied.

- `prize_offers` keeps one description per coach, board month and place, with a version and an audit trail (`prize_offer_audit`).
- Coaches write offers through `prize_offer_set`.
  - A closed month cannot be changed.
  - A place that already has a confirmed or given award cannot be changed.
- An older app that still writes `profiles.prizes` updates only the current month's offers.
- `award_set` takes the prize from the offer for that month and place. The text the app sends is ignored.
- A confirmation with no offer is recorded without a prize. If the app sent text, the award is marked `needs_clarification` and the text is kept in `terms_note`.
- A direct write to `rewards` from an app cannot change the prize of a confirmed or given award.
- Legacy records:
  - The current `profiles.prizes` list is copied to the current board month only.
  - Outstanding legacy awards (under review or confirmed) are flagged `needs_clarification`, and their text is kept.
  - Given and withdrawn awards are kept as recorded.
  - `award_terms_clarify` lets the coach record the real terms once, with an audit row.
- `my_prizes()` returns this board month's offers, and only to members on the board.
- These stay as they were: eligibility, the 24-hour grace, three places, one live award per place (so a second confirmation for a place fails), withdrawal and the audit trail.
- Fulfilment is not blocked by unclear terms. [J] The flag stays until clarified.

**Apply.** Run it after `20261218_board_consent.sql`, in the SQL editor, when QK decides.

**Roll back.** Run `supabase/migrations/rollback/20261219_prize_offers_down.sql`.

- It restores the 18 Dec `my_prizes` and `award_set` and removes the new triggers and functions.
- It keeps the offers, their audit and the new `rewards` columns, so the migration can be applied again.
- An optional block at the end drops the data. Export it first.
