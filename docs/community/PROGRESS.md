# Community brief 03: progress

Short working notes so another session can pick this up. The brief is at
`/Users/qaiserkhan/shredbyqk-briefs/community-brief-03.md`. The founder report is `docs/community/FOUNDER-REPORT.md`
(written last).

Branch `claude/community-brief-03-173141`, base `bcd79a8c` (build v332). Local commits only. Nothing pushed.

## Where things are

| Part | Files | State |
|---|---|---|
| Switches (all off) | `js/community/flags.js` | done |
| Stage A server | `supabase/migrations/20261225_club_a.sql`, `rollback/20261225_club_a_down.sql` | done, tested in PGlite |
| Stage A rules | `js/community/club.js`, `club-accept.js`, `plan-test.js`, `change-review.js`, `challenge.js`, `api.js` | done |
| Stage A screens | `js/community/club-ui.js` (member), `club-coach.js` (coach page) | done |
| Stage B rules | `js/community/life-event.js`, `budget.js`, `comeback.js` | written by a helper; no screens; off |
| Stage C | `supabase/migrations/20261226_club_c.sql`, `js/community/goal.js`, `simplify.js`, `local-updates.js` | written by a helper; no screens; off |
| Baseline | `tests/club-baseline.cjs`, `docs/community/baseline/` | recorded on the untouched base |

## Edits to files that existed before (keep these small)

- `js/app.js`: one marked block near the end ("Community (Implementation Brief 03"). Loads `club-ui.js` only when the
  per-device key `shred_club_flags_v1` exists.
- `js/coach-page.js`: one marked line at the end, same rule.
- `js/owner.js`: `'club'` added to the personal keys list (so sign-out and account switch clear it), and the switch
  key `shred_club_flags_v1` listed as harmless device storage.
- `js/store.js`: `club` added to the list of state keys made on first use (the existing guard
  `tests/store-recover.test.mjs` requires it).
- `sw.js`: community files added to the file list; cache name v333.
- `package.json`: new tests added to `test:unit` and `test:e2e`.

Nothing in `js/decision.js`, `js/decision-ui.js`, `js/twin/*` or Home was edited. Community calls their public
functions only.

## How to run the checks

```
export NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules
# PGlite is not a project dependency. Install once in a scratch folder:
#   mkdir -p /tmp/pg && (cd /tmp/pg && npm init -y >/dev/null && npm i @electric-sql/pglite)
TZ=Asia/Karachi node tests/club.test.mjs            # Stage A rules
TZ=Asia/Karachi node tests/club-b.test.mjs          # Stage B rules
PGLITE_DIR=/tmp/pg node tests/club-a.pglite.mjs     # Stage A server, real schema
PGLITE_DIR=/tmp/pg node tests/club-c.pglite.mjs     # Stage C server
TZ=Asia/Dubai node tests/club-baseline.cjs          # nothing changed with the switches off
PGLITE_DIR=/tmp/pg TZ=Asia/Karachi node tests/club-ui.cjs   # Stage A end to end, real server functions
```

Without `PGLITE_DIR` the PGlite tests print SKIPPED. That is "not verified", not a pass.

## Things learned the hard way

- `npm run test:db` cannot run on this Mac (no Postgres, Docker or Supabase CLI). `tests/rls.sh` drops and recreates
  fixed database names, so only run it on a disposable local instance.
- A Postgres function that raises an error rolls back its own writes. The join attempt counter therefore returns a
  refusal instead of raising.
- Playwright's page clock reads Node's clock when it is installed. `tests/club-ui.cjs` sets Node's clock to the fixed
  test instant only while a database call runs.
- The test sign-up helper pins the full sign-up. Do not pass `short: true`.
- `tests/lab-twophone.test.mjs` printed "ALL PASS" on the base and then did not exit for 25 minutes in one run here
  (machine busy with other sessions). Run the unit suite test by test with a time limit if that recurs.

## Cautious choices made without asking QK

See the "Choices made for you" list in the founder report.
