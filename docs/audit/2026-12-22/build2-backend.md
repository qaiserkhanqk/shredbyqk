# Build 2: backend, reliability and privacy; longevity depth

23 December 2026. Branch `claude/5s2-longevity-backend`. Part B (bloods, Biological Age, skin, hair, genes) was built
on `claude/5s2-longevity-partb` and merged in; its own write-up is `build2-longevity.md`.

Nothing here was deployed. No account was made. No live database was read or changed. `~/.shred-secrets` was not read.

## Gap list (written first, then worked through)

| # | Gap found | State now |
|---|---|---|
| A1.1 | One corrupt record in a list could stop the app reading its whole store. | **Fixed.** Bad records are left out, the rest load, the original is kept as a copy, the member is told. |
| A1.2 | The backup file was not locked. Anyone holding the file could read it. | **Fixed.** Optional password; the file is then encrypted (AES-256-GCM, key from the password by PBKDF2-SHA-256, 600,000 rounds). The app says a lost password cannot be recovered. |
| A1.3 | Restore replaced everything without showing what was in the file, and accepted another account's backup. | **Fixed.** Restore shows what the file holds and what it replaces, offers "Save what is here first", and refuses another account's file while this phone holds data. |
| A1.4 | Photos were in no backup. | **Built, off by default.** A tick box adds progress, skin, hair, scalp and rehab-scan photos. Never gene notes or Cycle. QK decision whether to keep. |
| A2.1 | A chat message whose reply was lost could be stored twice on retry. | **Fixed.** Each message carries a key; the database keeps one. Works against an older database too. |
| A2.2 | "App opened" events could repeat. | **Fixed.** One per minute, keyed. |
| A2.3 | 46 of 71 database functions could be called by someone not signed in, including the one that tries coach invite codes. | **Fixed in a migration, not applied anywhere.** After it, one function is open, on purpose (the live-location link). |
| A2.4 | A coach with any client could not delete their own account. | **Fixed in the same migration.** Found by the new SQL test. |
| A2.5 | Deleting a coach who had confirmed a reward or reviewed a score was refused by the database. | **Fixed in the same migration.** |
| A2.6 | A new coach could read what a member had shared with the previous coach. | **Fixed in the same migration.** Blood plan, family sharing, review request, care, Performance Lab and support flags are emptied when the coach changes. |
| A2.7 | A member cannot leave a coach without deleting the account. | **Half built.** The database function exists. No screen calls it: QK decision. |
| A2.8 | Anyone can follow a runner and then see runs shared with followers. | **Not changed.** QK decision (approval by the runner, or not). |
| A2.9 | Club athlete records stay after the athlete deletes their account. | **Not changed.** QK decision. |
| A3.1 | First open on a weak signal took about a minute. | **Partly fixed.** 61.0 s to 44.0 s in the same test, by a web build that removes comments and indentation. Not live: the host must be pointed at it (go-live step 4). |
| A3.2 | No test paired an old build with a new site, database or backup file. | **Fixed.** `tests/old-client.test.mjs`. |
| A4.1 | No way for a member to send what went wrong. | **Built.** Settings, Diagnostics, "Send error report". The member reads it first. Nothing personal is in it. Share or copy only; no server address is set. |
| A4.2 | No third-party crash reporting. | **Hook built, off.** QK decision. |
| A4.3 | No way to force an old build to update. | **Built, tested, off.** `app-status.json` holds `minBuild: 0`. |
| A5.1 | The main page had no Content-Security-Policy. | **Fixed for the website.** Removed from the iPhone copy until tried on a phone. |
| A5.2 | Seven places printed stored text into the page without escaping it. | **Fixed.** Assistant name (2 places), JSON written into button attributes (4), run photos (1). |
| A5.3 | A push notification could open any web address. | **Fixed.** Only pages of the app. |
| A5.4 | A huge file chosen as a blood report, menu photo or backup was read whole into memory. | **Fixed.** Refused first, with a plain reason. |
| A5.5 | No automatic check for secrets in the repository. | **Fixed.** `tests/secrets-scan.test.mjs`, in the unit run. Nothing found, in files or in history for the shapes checked. |
| A5.6 | Dependencies not checked. | **Checked, not changed.** 5 findings, all in Mac build tools. See below. |
| A6 | No single ordered go-live list. | **Written.** `docs/server/go-live.md`. |

## A1. Data on the phone

**Store** (`js/store.js`). The five record lists (sessions, scans, check-ins, readiness, classes) now drop an entry that
is not a record, keep the rest, and report how many were dropped. The unreadable original is kept as a copy before
anything is written. `tests/store-safety.test.mjs` (32 checks) covers: a save that never lands; a value cut off at any
point; a full disk (the save is refused, the last save is byte for byte the same, the new work stays in memory, one
save writes it once there is room); a corrupt record; data from an old build and from a newer build; two builds open
at once; a change of account in another window; "Delete all data" in another window; a restore.

**Backup file** (`js/backup-file.js`, `js/backup-photos.js`, `js/backup-ui.js`). Without a password the file is the
same plain file older builds wrote, so they can still read it. With a password the records are encrypted in the
browser's own cryptography (WebCrypto): a random 16-byte salt and 12-byte nonce per file, the header bound to the
contents so it cannot be swapped, a floor of 100,000 rounds so a tampered file cannot ask for a weak key. The password
must be 8 characters or more. Wrong password, damaged file, too large, made by a newer build, not a backup: each has
its own plain message. `tests/backup-file.test.mjs` (55), `tests/backup-ui.cjs` (31, real browser, 375 x 667).

Judgement [J]: 600,000 rounds follows OWASP's 2023 guidance for PBKDF2-SHA-256. It was not re-opened today.

## A2. Sync and the database

**Sync** (`js/sync.js`). `tests/sync-resilience.test.mjs` (33) runs the real sync code against a stand-in server:
offline (nothing leaves, nothing is marked sent); back online (everything arrives once); replies lost on the way back
(the repeats add no rows); a server error (not marked sent, delivered next time); two phones on one account (sets held
by both are stored once, a set changed on the second phone is still one row); retries wait 20, 40, 80, 160 seconds,
then 5 minutes, with a random spread of at most a fifth, one retry queued at a time, cancelled by a success or a
sign-out. Every table a sync writes is written with a key, none by plain insert.

What "two devices edit" means here: records merge by their own id; nothing is lost when both phones add. If both
phones change the **same** record, the later sync wins. There is no screen that asks the member which to keep.

**What leaves the phone.** `tests/privacy-payloads.test.mjs` (50) still passes unchanged. The new chat key is the
message's own id on the phone: no new personal data. The error report and backup keys never leave unless the member
sends the file herself.

**Row-level security.** Reviewed by loading `schema.sql` and all 18 migrations into a local Postgres (PGlite) with
stand-ins for Supabase's roles, then reading the catalogue rather than the SQL text
(`tests/hardening.pglite.mjs`, 49). Found: 54 tables, all with row security on. One, `join_attempts`, has no policy,
which means nobody can read or write it through the API; only the join function does. 46 of 71 functions could be run
signed out, 25 of them with the database owner's rights. `supabase/migrations/20261223_hardening.sql` closes them and
fixes A2.4 to A2.7. It can be run twice. It skips parts whose tables are not installed. Undo script:
`supabase/migrations/rollback/20261223_hardening_down.sql`.

One existing test line was changed on purpose (comment dated 23 Dec 2026 in `tests/server-consent.pglite.mjs`): a
signed-out visitor asking for the leaderboard is now refused outright instead of getting an empty answer.

## A3. First open and updates

Measured with `tools/startup-measure.cjs`: real app, 390 x 844, processor slowed 4x, 400 ms round trip, 400 kbit/s,
text compressed (gzip) as a real host does, a member who has signed up. Raw results:
`build2-backend-startup-before.json`, `build2-backend-startup-after.json`.

| | Before (repository as served today) | After (`node tools/build-web.mjs`) |
|---|---|---|
| First open, nothing on the phone: first paint | 2.8 s | 2.4 s |
| Home usable | **61.0 s** | **44.0 s** |
| Requests before usable (JavaScript) | 444 (441) | 444 (441) |
| Sent before usable | 2,854 kB | 2,039 kB |
| JavaScript before compression | 7,820 kB | 5,841 kB |
| Second open (app installed, online): usable | 1.9 s | 2.2 s |
| Open with no signal: usable | 1.9 s | 2.2 s |
| First tap after usable | 0.6 to 0.75 s | 0.8 to 0.95 s |

The roadmap's figure was 55 s with 385 files; the app has grown to 441 files since, so "before" was measured again.
The second-open and tap differences are within what this test varies by from run to run; one run each.

**Cause.** Not the number of requests and not the processor. At 400 kbit/s, 2.85 MB takes 57 s to arrive whatever
else happens. Everything the app needs to show Home is fetched before Home shows: 441 files. So the only thing that
shortens the first open is sending fewer bytes.

**Fix built.** `tools/build-web.mjs` copies the site to `dist/` and removes comments and indentation from the app's own
JavaScript and CSS (`tools/lib/strip-js.mjs`). No names are shortened and no code is moved, so files, imports, the
service worker and the offline copy behave as before. It stops if any file no longer parses, if a file the service
worker keeps is missing, or if the build name was lost. Proof it changes nothing else (`tests/build-web.test.mjs`, 35):
19 awkward cases give the same result before and after; all app files still parse; every stripped line is an original
line in the original order; and every module that can be loaded outside a browser exports the same data stripped as
not. The browser walk (`tests/csp.cjs`, 39) was also run against the stripped copy: all pass.

**Not measured, computed:** with Brotli compression (Cloudflare Pages does this; GitHub Pages does not) the stripped
start-up JavaScript is about 1.7 MB, which is about 37 s on the same link.

**Not done, and why.** Loading the food tables, menus, rehab rules and exercise library on first use instead of at
start would cut the most. `js/app.js` imports 27 names from `js/food.js` alone and calls them directly, so this
is a restructure of the shared files, which the brief rules out. Images are not part of the first open (none are
requested before Home). Heavy 3D, camera and PDF code already loads on first use.

**The iPhone app is not affected by any of this.** Its files are inside the app. The minute applies to a first visit
to the website on a weak signal.

**Updates and old clients.** `tests/sw-update.test.mjs` (33, existing) covers install, update, failed downloads and
offline. New: `tests/old-client.test.mjs` (27): an old build on the phone with a new site (the open app gets only its
own old files until the member accepts the update; then every file is new); the must-update file is never answered
from the phone's copy; status files in shapes from the future never block; a push pointing at another site opens the
app instead; backup files across builds (old plain file restores; a locked file shows an old build nothing it could
mistake for records; a file from a newer build is refused with "update the app"); an old build writing to the new
database.

## A4. Errors and the update switch

**Error report** (`js/error-report.js`). The app already kept its last 50 errors on the phone. The report is built
from a fixed list of fields. Messages are scrubbed: quoted text, links, emails, long tokens, capitalised words that
are not on a list of technical words, non-English text and every digit are removed. The member reads the exact text
before choosing Share or Copy. `ENDPOINT` is empty, so nothing can be posted anywhere; a `setReporter` hook exists
for a crash-reporting service and nothing calls it. `tests/error-report.test.mjs` (53); in the browser inside
`tests/csp.cjs`.

**Must update** (`js/must-update.js`, `app-status.json`). The site serves `{ "minBuild": 0 }`. A build older than
`minBuild` shows one screen with one button, "Update now"; the app behind it cannot be reached; records on the phone
are untouched. A missing or broken file, no signal, or a build with no number: the app carries on. The service worker
never keeps this file. `tests/must-update.test.mjs` (45); in the browser inside `tests/csp.cjs` (on, off, broken).
Inside the iPhone app the check does not run yet: it needs the site's final address.

## A5. Security

**Content-Security-Policy** (`index.html`). Scripts: the app's own files and WebAssembly only; no inline script, no
code from text, no script from another site. Sending: only Supabase, Open-Meteo (weather), Open Food Facts (barcodes),
Modal (deep analysis), and the three Quran audio hosts. Frames: the app, YouTube (no-cookie) and Vimeo for coach video
links. Styles allow inline styles, because the page has 220 of them. Pictures and media allow any `https` address,
because a coach may link a video or picture. `tests/csp.test.mjs` (22) checks the policy and that every server address
in the app's configuration fits it. `tests/csp.cjs` (39, real browser) walks sign-up, the five tabs, Me, chat and 14
lazily loaded screens with no refusals, compiles the camera models' WebAssembly, and proves the policy refuses an
injected inline script, an inline handler, a `javascript:` link, a script from another site, `eval`, a send to an
unlisted host and a foreign frame.

Limits, stated plainly: tested in desktop Chromium only. The iPhone copy has the line removed
(`tools/build-native-web.mjs`; `--csp` keeps it) until someone tries it on a phone. `frame-ancestors` cannot be set
from a page; it needs a header from the host, which GitHub Pages cannot send.

**What the policy changed in the tests.** Two things, both deliberate and dated in the files. (1) Fifteen browser
tests load the accessibility checker by adding a script to the page; the policy refuses that. `tests/browser.cjs` now
runs a test's own tool through the debugger instead. The policy stays on in every browser test. (2) Three tests used
a made-up address, `srv.test`, for the 3D server; the app may no longer send there, so they use
`srv-test.modal.run`. The same will be true in real life: when the 3D server, a chat server, a food-photo server or a
voice server gets a real address, it must be added to the policy (go-live step 2.2).

**Free text and imports.** Blood report PDFs over 25 MB, pictures over 40 MB and backups over the cap are refused
before reading (`js/import-guard.js`; limits are judgement [J]). Blood report text was already shown escaped only.
Backups are parsed with `__proto__` dropped at every depth and restore only names on an allow-list. The four escaping
gaps from the privacy review are closed and a test keeps them closed. A sweep for inline handlers, `javascript:`
links, `eval` and code-from-text in app code found none.

Not done: a field-by-field review of every free-text input in the app. The sweep above is by pattern, and the policy
is the backstop.

**Secrets.** `tests/secrets-scan.test.mjs` scans every tracked text file for private keys, Supabase secret keys, AWS,
Google, Stripe, GitHub, Slack, OpenAI, Anthropic, Modal, Twilio and SendGrid key shapes, service-role tokens, `.env`
and key files. None found. Git history was searched once for four of those shapes: none found. The key in
`js/cloud-config.js` is the publishable kind.

**Dependencies.** `npm audit`, 23 Dec 2026: 5 findings (4 high, 1 low) in `@capacitor/cli`, `native-run`, `plist`,
`tar`, `minimatch`. All are tools that run on QK's Mac to build the phone app. None is in code a member's phone runs.
The offered automatic fix would install a wrong version of `@capacitor/cli`, so nothing was changed.

## Decisions for QK

Listed with what each needs in `docs/server/go-live.md`, "Decisions only you can make" (10 rows).

## Tests (final runs, 23 Dec 2026, on the merged branch, Dubai time)

- Unit, whole `test:unit` list: **611 of 611 files pass.** The first run after the merge had 2 failures: two older tests
  looked for the restore code in `js/app.js`, and it had moved to `js/backup-ui.js`. Both now check it where it lives
  (dated comments). The local-database tests (PGlite) are part of this list.
- Browser, one at a time, 44 files: 41 pass, 1 has one failing check from before this work, 2 could not run. Passing: `backup-ui` 31, `csp` 39 (and 39 again on the stripped copy),
  `longevity-depth-ui` 45, `labs-ui` 20, `bloodsplan-ui` 65, `e2e` 378, `food.e2e` 265, `food-journeys-1218` 29,
  `reliability-sw` 22, `reliability-data` 41, `cloud-e2e`, `coach-loop` 19, `coach-msgs` 36, `coach-intel-milestone` 30,
  `home-journey-ui` 63, `journey-longevity-ui` 12, `onephone-report-pdf-ui`, `skincheck-ui`, `genes-ui`, `signup-short`,
  `talk-entry-ui` 38, `studio-shell-ui` 35, `video-upload` 12, `rehab-scan-ui`, `rehab-share-ui`, `sukoon-fallback` 5,
  `entry-links`, `hybrid-ui`, `server3d-ui` 12, `fuse3d-ui` 22, `perflab-ui` 19, `perflab-history-ui`, `a11y` 34,
  `bodyload-ui`, `bowl-ui` 18, `micros-ui` 36, `move-ui` 69, `qk-1214-sets`, `running-ui`, `something-changed`,
  `replay-gap` 29.
- `first-screens`: 33 pass, 1 fails ("Training rest day: its button is above the tab bar", 3 px). It failed the same
  way before this branch's work; not touched.
- `heart-ui` and `camera-pulse` did not run: they need a generated video file and are not in the test lists.
- **Not run:** the other 170 or so browser files in `test:e2e`. The files chosen were every one that injects a tool
  into the page, every one that uses a pretend server address, and the main journeys.
