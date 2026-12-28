# Consent, notifications and pauses (pre-launch brief §5, decisions H and I)

20 Dec 2026 · branch `claude/pl-consent` (from 18426465) · nothing pushed, deployed or applied to any database.

## In one paragraph

Consent to send food photos and words to an AI service used to live in phone storage, so the next person who signed
in on the same phone inherited it. It now belongs to the account that gave it. A photo read, a busy-server retry, a
voice transcription and a 3D server upload are all tied to the account that started them: a sign-out, another
account or a withdrawn yes stops the send, stops the retry and drops a late answer. Signing out also ends the
phone's push address, which before this kept delivering the old account's coach messages to the new person's lock
screen. Every notification the app makes, and every web push from the coach server, now says only "Shred" and a
plain line unless the person chose detailed previews for their own account. During a pause the person chose, the
optional reminders stop; safety, medicine, rehab, cycle, self-set reminders, coach replies and plan changes continue.

## What I found

1. **Food AI consent leaked across accounts.** `shred_food_cloud_v1` and `shred_ai_food_ok_v1` were phone-wide
   (listed as harmless device keys in `js/owner.js`), so a second person on the phone had already "agreed".
2. **The busy-server retry (`js/foodphoto.js postBusyAware`) never re-checked anything.** After a 503 it waited and
   sent the same photo again, whoever was signed in by then. Menu, label and text reads had the same shape.
3. **Cloud voice (`js/food.js cloudHeard`)** used a transcription that came back after a sign-out or account change.
4. **3D server consent (`S.labServer3d`)** was a phone setting, so A's yes let B's side video go to the server.
5. **Push addresses outlived the account.** `push_subs.endpoint` is the primary key with "own row" RLS. A sign-out left
   A's row; B's upsert of the same address was refused by RLS, so A's reminders, coach replies and broadcasts kept
   arriving on B's lock screen (reproduced in PGlite, part 1 of `tests/account-privacy.pglite.mjs`).
6. **Lock-screen text carried personal data:** the first name ("Time to train, …", "Training soon, …"), the day's
   exercises, coach broadcast titles and bodies, "QK replied" plus the first 140 characters of the reply, cycle
   reminder wording, the daily Name, and a service-worker fallback with a weigh-in instruction.
7. **Pauses were half done.** The earlier brief held training reminders (`js/activity-gate.js`) and the server's
   quiet-day nudge, but not meal reminders, the weekly check-in reminder (the open item in
   `docs/review/followup-2026-12-19/lifecycle.md`), the habits reminder, the week-in-review note, brain/combine/report
   reminders, the server's check-in push or broadcasts.

## What I changed (extending the existing owner guard; no second guard)

| Area | Change | Files |
|---|---|---|
| Consent record | `consentOf` / `consentSet` (per account; legacy yes → "unconfirmed"; legacy no kept) and `stampFor` / `stampedFor` for single settings | `js/owner.js` |
| Food AI | Stored per account; `stillAllowed(uid)` = same account, adult, still agreeing; the old phone-wide photo yes no longer counts by itself | `js/foodcloud.js`, `js/foodphoto.js`, `js/app.js` (getUid/getCloud) |
| Photo reads | `photoPin()` (built on `owner.pin`): checked after preparing, before sending, before the retry and on every answer; same for refine, menu, label and text reads | `js/foodphoto.js` |
| Voice | Voice fallback and cloud transcription pinned to the account that started recording | `js/foodcloud.js`, `js/food.js` |
| 3D server | The yes names the account; another account or a pre-20-Dec yes is asked again | `js/server3d.js`, `js/server3d-ui.js`, `js/lab-ui.js` |
| Push address | Sign-out, "Delete all my data" and account deletion remove the server row (best effort, with the leaving session) and unsubscribe the phone; a refused sign-in also ends any address; `push_claim` moves an address left behind to whoever is signed in now | `js/push.js`, `js/sync.js`, `js/app.js`, migration |
| Lock screen (H) | `lockText()` in `js/localnotify.js`: generic unless the person ticked "Show what each reminder or message says on the lock screen" (kept per account). Applied to every local notification site (training, training soon, week note, rehab, meals, check-in, habits, daily Name, cycle, brain/combine/report/Sukoon channels) | `js/localnotify.js`, `js/app.js`, `js/food.js`, `js/habits-ui.js`, `js/cycle/ui.js`, `index.html` |
| Web push (H) | `forLockScreen()`: generic unless `profiles.push_detail` is true; coach reply and broadcast words never sent by default; service-worker fallback generic | `tools/push-checkins.mjs`, `sw.js` |
| Pause (I) | `optionalHeld(S)` added to `js/motivate.js` next to `outreachHold` (same rule, not a new engine). Holds: meal reminders, weekly check-in reminder, habits reminder, week note, brain/combine/report reminders. Server: `pausedByChoice` holds check-in push and broadcasts | `js/motivate.js`, `js/food.js`, `js/habits-ui.js`, `js/app.js`, `tools/push-checkins.mjs` |

Kept on during a pause, on purpose: medicine, rehab and cycle reminders; reminders the person set themselves (Sukoon,
daily Name); the rest timer; safety messages; a coach reply to the person's own message; a change to their plan.

## Migration

`supabase/migrations/20261220_account_privacy.sql` (additive, re-runnable, **not applied**):
`profiles.push_detail boolean not null default false` and `push_claim(endpoint, p256dh, auth)` (security definer,
authenticated only, caller is always `auth.uid()`). Rollback `rollback/20261220_account_privacy_down.sql` removes the
function and keeps the column and people's choices. Per-account food AI consent itself needs no table: it is stored
per account on the phone, and nothing on the server reads it yet (see open items).

## Consent review (the 13 the brief lists)

Device permission (camera, microphone, notifications, Health) is the operating system's and stays separate in every
row: granting the camera never counts as consent to upload, and a consent never asks for a permission by itself.

| Data | Where the consent lives | Per account after this? |
|---|---|---|
| Meal photos, food AI | `shred_food_cloud_v1`, per account | Yes (fixed here) |
| Voice (cloud transcription) | `S.food.cloudVoice` (personal state, owner-guarded) + food AI record; requests pinned | Yes |
| Skin, hair/scalp photos | Stay on the phone (`shred_skin`, `shred_hair`, `shred_scalp`, personal stores); no upload path (owner-async test) | Yes (owner guard) |
| Body scans (3D server) | `S.labServer3d`, now names the account | Yes (fixed here) |
| Rehab images | Imaging records stay on the phone; coach sharing is per item in `S.rehab` | Yes (owner guard) |
| Mental-health data | `mind*`, `moodLog`, `mindShare` in personal state | Yes (owner guard) |
| Menstrual data | Encrypted Cycle store with its own consent (`M.hasConsent`); owner guard fails closed | Yes |
| Medical documents (bloods, PDFs) | Read on the phone into `bloods`, personal state | Yes (owner guard) |
| Wearable connections | OS Health permission (device) + `health` personal state | Device permission is per phone by nature (see open items) |
| Coach sharing | Sign-in session (`S.cloud`), per-item shares, `withShared` memory | Yes |
| Family health | Approved snapshot only (`family.js shareForSync`), personal state | Yes |
| Usage sharing | `js/usage.js` binds it to one account (earlier brief) | Yes |
| Lock-screen detail | `S.prefs.lockDetail`, stamped with the account | Yes (new) |

## Tests (synthetic accounts only)

- New `tests/consent-account.test.mjs`: **64 passed, 0 failed** (Asia/Dubai). Covers per-account consent, legacy
  unconfirmed, withdrawal kept, sign-out/switch during preparation, upload, the 503 retry and the answer, withdrawal
  during the wait, voice answer after a switch, 3D consent, push sign-out (online and offline), generic local and web
  notification text, and pause holds on the phone and the server.
- New `tests/account-privacy.pglite.mjs`: **21 passed, 0 failed**. Reproduces the push-address leak on the 19 Dec
  schema, then checks the migration, RLS, re-run and rollback. SKIPPED without PGlite (as the existing PGlite tests).
- Changed, with dated comments: `tests/foodclaude.test.mjs` (a legacy photo yes is now asked again, as the brief
  requires), `tests/leaderboard.test.mjs` (a broadcast's words appear only for a client who chose detail), and the
  consent fixture in `tests/food.e2e.cjs`, `tests/foodcam-ui.cjs`, `tests/snap-review-1219.cjs`.
- Full unit suite: see "Suite runs" at the end.

## Open items

- **QK:** apply `20261220_account_privacy.sql` when the server is set up (until then the app falls back to the old
  upsert and still ends its address at sign-out; the push job sends generic words to everyone, because the column is
  missing and it retries without it).
- **Server-side food AI consent:** the food-vision function does not check consent; the phone does. Enforcing it on
  the server (like `ai_chat_ok`) would need a column and the function to read it for signed-in callers. Not done.
- **Device needed:** the native iPhone notification text could not be checked on a lock screen here; the code path
  uses the same `lockText`. A habits reminder already scheduled as a daily repeat when a pause begins is cancelled at
  the next app start, not instantly.
- **Wearables:** Apple Health permission is per phone, not per account; a second person on the phone can read
  Health data the first allowed. The owner guard keeps the imported records with their owner, but the permission
  itself can only be changed by the person in iOS Settings.
- `S.prefs.runCloud` (run social) is read but nothing sets it yet; when a switch is built it must use `stampFor`.

## Suite runs

`npm run test:unit` (501 commands), Asia/Dubai and Asia/Karachi, machine load average 56–219 (other helpers running):

- Everything passes except these, none caused by this branch (each checked against base 18426465 in a scratch copy):
  - `tests/domaintrain-perf.test.mjs`: "food search: one letter" and "monthly report" over the 100 ms budget at ×4
    (25–50 ms measured). Timing under heavy load; base fails the same way under the same load (3 alternating runs
    each: base 30–44 ms, branch 30–50 ms). Neither path is touched here. Needs a re-run on a quiet machine.
  - `tests/journey-trust.test.mjs`: 2 failures ("dated today" vs "Yesterday"); base fails identically today. A date
    boundary in that test, not this branch.
  - `tests/study100k-evaluator.test.mjs`, `tests/study100k-ledger.test.mjs` in Karachi: they refuse to run outside
    Asia/Dubai by design (exit 2, "Run with TZ=Asia/Dubai"); they pass in Dubai.
- Because the chain stops at the first failure, the 200 commands after `domaintrain-perf` were run one by one in both
  zones with the same environment (script: `consent-rest.sh` in the session scratchpad).

Browser tests: **not run.** The fixtures in `tests/food.e2e.cjs`, `tests/foodcam-ui.cjs` and
`tests/snap-review-1219.cjs` were updated to the per-account consent record, but the shared browser lock was held by
other helpers' full `e2e.cjs` runs for about 50 minutes, so they never started. Run them one at a time with
`run-browser.sh` before merging.

