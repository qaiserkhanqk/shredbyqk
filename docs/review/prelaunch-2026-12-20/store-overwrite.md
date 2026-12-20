# Store overwrite: two writers, one phone (pre-launch review, 20 Dec 2026)

Branch `claude/pl-store`. Area: `js/store.js` (the one localStorage key `shred_qk_v1` that holds the whole app state).

## Found (confirmed in a browser)

`save(s)` wrote the whole app state from this tab's in-memory copy. Whatever another writer had saved in between was
silently replaced. Reproduced with the real app in two tabs of one Chromium profile (`tests/store-twotab.cjs`, run on
the code before the fix, through the shared lock):

| check (code before the fix) | result |
|---|---|
| tab A ticks set 1, tab B (never reloaded) ticks set 2: both kept | **FAIL**: only B's set left (`[6]`) |
| tab A saves again: A's, B's and its new set kept | **FAIL**: 2 sets, B's gone again |
| tab C loaded just before tab A's write, then saves (the start-up race) | **FAIL**: 3 before, 3 after (A's set lost) |
| storage now holds another account's data; tab A ticks a set | **FAIL**: owner back to `client-a`, the other account's set overwritten |
| …tab A's records not mixed into the other account | **FAIL** |

The same applies to a meal, a reading or any other record. The start-up case in `js/app.js` is real: start-up saves
(`freezeTarget`, `ACTS.ingest`, the Home visit counter) run after `store.load()` with awaits in between.

## Fixed (smallest safe design, no new storage layer)

`js/store.js`:
- **Revision next to the state.** Every write stores `_rev` (this write) and `_parent` (the write it was based on) inside
  the same object, so they are written atomically with the data. Older app versions keep the extra keys and ignore
  them. They are stripped on load, so the in-memory state, backups and the owner check never see them. The stored
  shape is otherwise unchanged.
- **Detect the other writer.** Before writing, `save()` compares what is stored with the text this tab last read or
  wrote. If it differs, another writer got there first.
- **Merge, do not overwrite.** A three-way merge (`merge3`) against the version both started from: unchanged on one
  side → the other side's value; objects key by key; lists record by record (by `id`, else by content). Added on
  either side → kept once; removed on either side → stays removed; changed on both → this tab's version. The merged
  state is put into the live object **in place**, keeping the objects and record objects other modules hold.
- **`storage` event** (`store.watch`, installed in `js/app.js`): another tab's write is merged in as soon as it
  happens. If that write was made without seeing this tab's last write (a race across processes), the merge is stored
  again, so the losing tab's records come back.
- **Never across accounts** (`js/owner.js` rule). The copies are merged only when both are the same account's, or the
  data belonged to nobody and one side just signed in (as on one tab: the first sign-in claims what is on the phone).
  Otherwise nothing is merged or written: the tab takes the stored state and **writes nothing more until it is
  reloaded** (its open screens belong to the old data; a set ticked there would land in the other account's records,
  which the browser test caught in my first version). The same hold applies when the data was deleted in another
  window ("Delete all my data"), so the deleted history is not written back. The person sees: "Another window of the
  app now holds a different account's data. Reload this window to carry on: nothing more is saved from it." with a
  Reload button (or the "deleted" wording).
- **Restore from a backup file** uses `save(data, { replace: true })`: it replaces, never merges.
- New phone: when nothing was stored, the merge base is the blank state, so one tab's blank defaults never wipe the
  name the other tab just signed up with (caught by a unit test before shipping).

`js/app.js`: `persist()` reports the other-window case instead of the "storage full" toast; `store.watch` refreshes
Home and an open workout list when the window is visible and nobody is typing.

Not changed: sync, the owner check itself, the storage key, the stored shape (apart from the two extra keys).

## Tests (real counts)

- `tests/store-merge.test.mjs` (new, in `npm run test:unit`): **36 / 36 pass** (both zones). Two tabs, start-up race,
  deletions/edits, merge rules, owner refusal and hold, deletion elsewhere and hold, unclaimed data joining the first
  sign-in, storage event incl. a raced write, storage full, restore replace, older-version write with a stale
  revision, new phone, and save cost. On the old `js/store.js` it fails at the first check.
- `tests/store-twotab.cjs` (new browser test, two tabs + a write during start-up + another account): before the fix
  **5 of 6 data checks FAIL**; after: **all pass in Asia/Dubai and Asia/Karachi**.
- Storage-heavy browser tests, through the lock, both zones, on the final code (commit bc707a1a):

| file | Asia/Dubai | Asia/Karachi |
|---|---|---|
| store-twotab.cjs (new) | 7 ok, 0 fail | 7 ok, 0 fail |
| owner-refusal.cjs | 16 ok, 0 fail | 16 ok, 0 fail |
| worklog-ui.cjs | 25 ok, 0 fail | 25 ok, 0 fail |
| e2e.cjs | 375 ok, ALL PASS | 375 ok, ALL PASS |
| food.e2e.cjs | 263 ok, 1 fail | 263 ok, 1 fail |

  The one food.e2e failure ("supplement guide: PCOS adds myo-inositol…") fails identically on the code before this
  branch (263 ok, 1 fail): pre-existing, not touched here.
- Unit suite (all 507 files of `npm run test:unit`, each run alone so one failure does not hide the rest): Asia/Dubai
  506 pass, 1 fail (journey-trust, pre-existing); Asia/Karachi 503 pass, 4 not passing (journey-trust pre-existing;
  study100k-evaluator and -ledger refuse to run outside Dubai by design; domaintrain-perf timing flake, passed 2 of 2
  reruns). Details below.
- `tests/dept-reliability.test.mjs`: the restore pattern now also accepts `store.save(data, { replace: true })` (dated
  comment; the "a restore that cannot be saved does not say Restored" rule is unchanged).

## Start-up and save cost (measured before and after)

Same 729 KB saved state (4,000 sets, 1,500 meals, 200 check-ins), Chromium, medians of 7 cold loads per run, runs
interleaved base/new while other helpers were using the machine:

| | loadEventEnd (ms) | time in store get / set at start-up (ms) | per save (ms) |
|---|---|---|---|
| before (3 runs) | 929 · 1356 · 1403 | 0.1–0.2 / 5.0–7.8 | 7.6 · 13.7 · 13.5 |
| after (3 runs) | 1016 · 1209 · 1258 | 0.2–0.8 / 5.3–6.6 | 10.2 · 13.0 · 12.8 |

The spread between runs of the same code (±25%) is larger than any difference between before and after: start-up is
about the same. In Node, with the same state, a save costs 4.6–6.0 ms after vs 5.2–6.3 ms before, and a load 5.8 vs
4.9–5.7 ms. The extra work on a normal save is one `getItem` and a string comparison; the merge runs only when another
writer was detected.

## Limits and what is still open

- localStorage has no lock across browser processes. Two saves in the same few milliseconds from two tabs can still
  race; the `_parent` chain plus the storage event merges the losing tab's records back when the other write reaches
  it (unit-tested), but this is not a transaction. A full fix would need IndexedDB with a lock (Web Locks): a
  storage-layer rewrite, out of scope.
- A record edited in one tab and deleted in the other stays deleted (the edit is lost). The same setting changed in
  both tabs: the tab saving later wins. Records without an `id` (sets) changed in both tabs at once can appear twice.
- An older app version (before this branch) open in another tab still overwrites blindly when *it* saves; a newer tab
  merges what the older one wrote. Goes away once every open tab has updated.
- The iPhone app (Capacitor, one web view) has one writer, so the two-tab case is the PWA in a browser; the start-up
  race applies to both. Not tested on a device.
- `S.ownerUid` stays the only account marker: a phone signed out but never claimed (no owner) merges freely between
  tabs, as one tab would.

## Unrelated failures seen while testing (pre-existing, not changed)

- `food.e2e.cjs` "supplement guide: PCOS adds myo-inositol…": fails the same way on the code before this branch.
- `journey-trust.test.mjs` 2 checks ("changed to No…", "legacy record saved with at only"): fail the same way on
  the code before this branch (date-dependent).
- `domaintrain-perf.test.mjs` "monthly report under 100 ms at ×4": timing flake under machine load (25 ms × 4 ≈ 101
  ms); failed in 1 of 3 Dubai runs and 1 of 3 Karachi runs, passes alone; does not use `js/store.js`.
- `study100k-*.test.mjs` refuse to run under Asia/Karachi by design ("Run with TZ=Asia/Dubai"), which stops
  `npm run test:unit` in that zone; the remaining files were run one by one.
