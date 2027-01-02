# Going live: what QK does, in order

Written 23 December 2026 (build 2, backend). This is the ordered list. It does not replace the two longer pages:
`docs/SERVER-SETUP-CHECKLIST.md` (every key and where it goes) and `supabase/README.md` (click-by-click Supabase steps).
Where a step is explained there, this page points to it.

Nothing on this page has been done for you. No account was created, nothing was deployed, and no live database was
read or changed while this was written. Every check marked **(never run)** has only been run against a stand-in on a
laptop.

**Two rules for the whole list**

- You type every password and key yourself. No key goes in chat, in the app's code, or in the repository. The one
  exception is the Supabase *publishable* key in `js/cloud-config.js`, which is made to be public.
- Do the steps in order. Each step has a check. Do not go on until the check passes.

---

## Step 0. Before anything is switched on

1. **Decide the open questions in section "Decisions only you can make"** at the bottom. Three of them change what the
   database does (run following, club athlete records, leaving a coach).
2. **Get the lawyer's answer on where health data may be stored.** The project in `js/cloud-config.js` is in Mumbai.
   The note on file (`~/business/learnings.md`) says UAE health-data law restricts storing health data outside the UAE.
   This is a legal question, not a code one. If the answer is "UAE only", the project must be re-made in another
   region before any member's data goes into it, and steps 1 to 4 are done on the new project.
3. **Clinical sign-off** is separate and comes last (your instruction). Nothing here depends on it.

## Step 1. The database (Supabase)

A project already exists (`shred-qk`, Mumbai, free plan, made 14 December 2026; its address is in
`js/cloud-config.js`). What is installed was looked at from outside on 31 December 2026: files 1 to 5 below are in, 6 onwards are not
(`docs/server/state-2026-12-31.md`).

1. Sign in to Supabase. Open the project. **Project Settings → Database → Backups**: check a backup exists, or take
   one (on the free plan: **Database → Backups** shows none; export with the dashboard's "Download" first if there is
   any real data).
2. **SQL Editor → New query.** Paste the whole of `supabase/schema.sql`. Run. It should say "Success".
3. Straight after, in the same sitting, paste and run **each file** in `supabase/migrations/`, **oldest first**.
   The file names start with the date, so the order is the order of the list:

   | Order | File |
   |---|---|
   | 1 | `20261210_bloodsplan.sql` |
   | 2 | `20261210_hybrid_runs.sql` (on a second run it stops with "policy already exists": skip it then) |
   | 3 | `20261210_perflab.sql` |
   | 4 | `20261211_perflab_server.sql` |
   | 5 | `20261214_ai_chat_ok.sql` |
   | 6 | `20261215_awards.sql` |
   | 7 | `20261215_board_privacy.sql` |
   | 8 | `20261218_board_consent.sql` |
   | 9 | `20261218_family_share.sql` |
   | 10 | `20261218_usage_lifecycle.sql` |
   | 11 | `20261219_closed_period_scores.sql` |
   | 12 | `20261219_message_delivery.sql` |
   | 13 | `20261219_prize_offers.sql` |
   | 14 | `20261219_session_sync.sql` |
   | 15 | `20261220_account_privacy.sql` |
   | 16 | `20261220_community_tz.sql` |
   | 17 | `20261220_prelaunch_integrity.sql` |
   | 18 | `20261223_hardening.sql` |
   | 19 | `20261225_ai_food_ok.sql` |
   | 20 | `20261225_chat_claims.sql` |
   | 21 | `20261225_club_a.sql` |
   | 22 | `20261225_ig_recipes.sql` |
   | 23 | `20261226_club_c.sql` |
   | 24 | `20261226_rank_exact.sql` |
   | 25 | `20261227_ai_usage.sql` |

   `20270101_app_board.sql` (the leaderboard for everyone) is **not** in this list: it is step 9 of this part, last.

   **Rule:** any time `schema.sql` is run again, run all 25 again straight after it. `schema.sql` on its own puts
   back older versions of some functions.
4. **Check 1: nobody signed out can call anything.** New query, paste, run:

   ```sql
   select p.oid::regprocedure as open_to_signed_out_visitors
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
   order by 1;
   ```

   The answer must be **one row: `beacon_position(text)`** (the live-location link a runner shares on purpose), or no
   rows if the running migration is not installed. Any other row: stop and send me the list. Before the new migration
   this list had 46 functions on a laptop copy, including the one that tries coach invite codes.
5. **Check 2: every table has privacy rules.** Run:

   ```sql
   select c.relname as table_without_row_security
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
   ```

   The answer must be **no rows**.
6. **Check 3: the privacy rules on the real project.** `node tools/rls-live.mjs some-folder` writes two files. Paste
   each into the SQL Editor and run (`supabase/README.md` step 2.4 explains the odd-looking "error" that carries the
   result). A pass reads `LIVE-RESULT pass`. **(never run on this project)**
7. Turn on email codes and your own email sender: `supabase/README.md` section 3.
8. Make yourself the coach: `supabase/README.md` section 4.

9. **Last: the leaderboard for everyone** (`20270101_app_board.sql`). Without the security step it stops with "STOP. Nothing was
   changed". If `schema.sql` and the 25 are ever run again, run it again after them. To undo only this:
   `supabase/migrations/rollback/20270101_app_board_down.sql`.

**The short way for 3 (updates 6 to 25), 4, 5 and 9, added 1 January 2027.** `node tools/leaderboard-switch-on.mjs <folder>` writes five
files: look first, save a copy, switch on, final check, undo. The switch-on file is updates 6 to 25 and then the leaderboard, in
one transaction: everything works or nothing changes. Only for the project as it was on 31 December 2026 (`state-2026-12-31.md`).
Step 0.2 (the lawyer) and check 3 still apply. Tested on a practice copy: `tests/leaderboard-switch-on.pglite.mjs`.

**What version 351 starts sending once updates 6 to 25 are in** (it syncs only for a signed-in member connected to a coach,
`js/app.js:4722`; line numbers are those of `claude/v351`):

| New on the server | Where | Health information? |
|---|---|---|
| Family history condition names, only if the member approved sharing them with the coach | `js/sync.js:497` | **Yes, new** |
| Weekly points and their parts for coached members who have not joined the coach's board (today only those who joined) | `js/sync.js:421` | Partly: points for sleep, recovery, food |
| Set edits and deletions, with a random device id | `js/sync.js:224` | Training records, already sent in an older form |
| The coach-board choice, lock-screen choice, AI food yes or no, a key on chat messages | `js/sync.js:171`, `:500`, `js/app.js:4590`, `js/sync.js:145` | No |

Already sent today, without the updates: food days, sleep, pain flags, blood plan, care summary, readiness, and rehab if shared
(`js/sync.js:372`, `:436`, `:434`, `:442`, `:507`, `:439`). So the question in step 0.2 is open now, not only after the updates.

**To undo step 18 only:** `supabase/migrations/rollback/20261223_hardening_down.sql`. It deliberately does not
re-open functions to signed-out visitors.

## Step 2. Connect the app

1. `js/cloud-config.js` already holds the project address and the publishable key. If the project was re-made
   (step 0.2), replace both. Check the key starts with `sb_publishable_`. A key starting `sb_secret_` or a
   "service_role" key must **never** go in this file. `node tests/secrets-scan.test.mjs` fails if one does.
2. If the project address is not under `supabase.co`, or any new server address is added later (chat, food photo,
   voice, the 3D server in `js/server3d.js`, error reports), add its address to the `connect-src` list in the `Content-Security-Policy` line near the top
   of `index.html`. If you forget, the app silently cannot reach it. `node tests/csp.test.mjs` fails until it is added.
3. Run `npm run test:unit`. It must pass before anything is put on the web.

## Step 3. The helper server (chat, food photo, voice)

Unchanged from `docs/SERVER-SETUP-CHECKLIST.md` sections 2 to 4: pick the AI provider, start
`tools/food-vision-server.mjs` on a host, set its secrets on the host (never in the repository), set `ALLOW_ORIGIN`
to the app's web address.

Check: open `<server address>/health`. It shows the provider and no errors. **(never run)**

## Step 4. Put the app on the web

Today GitHub Pages serves the repository folder as it is.

1. Build the smaller copy: `node tools/build-web.mjs`. It writes `dist/` and prints the sizes. It stops with
   "BUILD FAILED" if any file came out broken; if it does, do not deploy, send me the message.
2. Point the host at `dist/` instead of the repository folder. On GitHub Pages that is two lines in
   `.github/workflows/pages.yml`: add a step `- run: node tools/build-web.mjs` after `npm test`, and change
   `path: .` to `path: dist`. This was **not** changed for you, because it changes the live site on the next push.
3. If you move to Cloudflare Pages (the checklist's suggestion), the `_headers` file in `dist/` is used as it is, and
   Cloudflare compresses with Brotli, which makes the first download smaller again (figures in
   `docs/audit/2026-12-22/build2-backend.md`).
4. **Check on a real phone, first visit** (Safari, then "Add to Home Screen"): the app opens, each of the five tabs
   opens, the camera counter starts, a food photo sends, chat sends. Then switch to aeroplane mode and open it again:
   it must open. **(never run against a real host)**
5. **Check the policy is not blocking anything.** On a laptop, open the site in Chrome, open the developer console,
   use each tab once. There must be no red line containing "Content Security Policy".

## Step 5. The iPhone app

1. `node tools/build-native-web.mjs`, then `npx cap sync`, then build in Xcode (steps in `native/README.md`).
2. The iPhone copy is built **without** the Content-Security-Policy line on purpose: it has only been tried in a
   desktop browser. To try it on the phone, build once with `node tools/build-native-web.mjs --csp` and test camera
   tracking, pulse, Apple Health, chat and a food photo. If all work, tell me and it becomes the default.
3. The "must update" check does not run inside the iPhone app yet, because the app has no web address to ask. Once
   the site has its final address, tell me the address and I will point the app at
   `https://<address>/app-status.json`.

## Step 6. Notifications

`docs/SERVER-SETUP-CHECKLIST.md` section 4.5: `node tools/webpush.mjs keys`, public key into `js/cloud-config.js`,
private key into GitHub secrets only.

## Step 7. The day it is switched on

Run the list in `docs/SERVER-SETUP-CHECKLIST.md` section 5 (two phones, third device refused, Muhammad's answers,
a message about pain goes to you, food photo, notification, support request). Add these four, all **(never run)**:

1. **Two phones, same account, both edit.** On phone A log a session offline. On phone B log a different session.
   Bring A online. Both sessions must be on both phones after a sync. Nothing is lost.
2. **Chat sent twice.** Send a chat message in a lift or with a weak signal so it retries. It must appear once.
3. **Delete my account, as a coach with a client.** Make a throwaway coach and client, connect them, delete the coach
   account. It must succeed (before the new migration it was refused), and the client must still be able to sign in.
4. **Change coach.** A client connected to coach A joins coach B. Coach B must **not** see the blood plan, family
   sharing, care or Performance Lab details that were shared while A was the coach.

## Step 8. Keep it safe after launch

1. **Backups of the server.** The free Supabase plan keeps no backups you can restore. Before real members: move to a
   plan with daily backups, or schedule your own export. Decide who restores and practise it once.
2. **Force an update (the "must update" switch).** It is built and **off**. To use it: edit `app-status.json` on the
   site and set `"minBuild"` to the number of the oldest build you still allow (the build number is the number at the
   end of `CACHE` in `sw.js`, for example 322). Every phone on an older build then shows one screen: "Update now".
   Records on the phone are untouched. To switch it off again set `"minBuild": 0`. If the file is missing or broken,
   phones carry on as normal. Use it only when an old build would harm data.
3. **Error reports.** A member can open Settings → Diagnostics → "Send error report". They see exactly what is in it
   first. It holds no names, numbers, food, health records or typed text. Today it can only be shared or copied
   (to you by WhatsApp or email), because no address is set. To collect them on a server, decide where
   (see decisions), then set `ENDPOINT` in `js/error-report.js` and add that address to `connect-src` (step 2.2).
4. **Dependencies.** Run `npm audit` every month or so. Today it lists 5 findings (4 high, 1 low), all in tools used
   to build the phone app on your Mac (`@capacitor/cli` and what it uses), none in code that reaches a member's
   phone. They are fixed by upgrading `@capacitor/cli` when Capacitor publishes a fix; `npm audit fix --force` today
   would install a wrong, ancient version, so **do not run that**.
5. **Keys.** If a secret key is ever pasted somewhere it should not be, rotate it in the provider's dashboard the
   same hour. The repository is public.

---

## Decisions only you can make

Each is built up to the decision and waits there.

| # | Decision | What happens today | What I need |
|---|---|---|---|
| 1 | **Following a runner.** Anyone signed in can follow anyone and then see runs shared "with followers", with route and time. | Left as it is. | Yes or no to "the runner must approve a follower". |
| 2 | **Performance Lab athletes when an account is deleted.** | The club keeps the athlete's name, date of birth and tests. | Delete them with the account, or keep them for the club (then the policy must say so). |
| 3 | **Leaving a coach without deleting the account.** | The database function exists (`leave_coach`). No screen calls it. | Whether members get a "Leave my coach" button, and where. |
| 4 | **A crash-reporting service** (for example Sentry). | None. The hook is built and off. | Whether to use one, and which. It is a new company receiving data, so it goes in the privacy policy first. |
| 5 | **Where member-sent error reports go.** | Share or copy only. | An address on your own server, or leave as it is. |
| 6 | **Photos in the backup file.** | Offered as a tick box, off by default; never gene data or Cycle. | Keep, or change the default. |
| 7 | **Backup file password.** | Optional. With a password the file is locked (AES-256). A lost password cannot be recovered by anyone, and the app says so. | Keep optional, or make it required. |
| 8 | **Server backups and who restores.** | None on the free plan. | A plan or a schedule (step 8.1). |
| 9 | **Hosting region for health data.** | Mumbai. | The lawyer's answer (step 0.2). |
| 10 | **Web host.** | GitHub Pages, repository folder. | Stay, or move to Cloudflare Pages (smaller first download, `_headers` honoured). |

## What cannot be checked until this is live

- Anything in "Step 7".
- Whether the privacy rules behave the same on the real Supabase as on the laptop copy (`tools/rls-live.mjs`).
- Whether the real host sends the headers the service worker's safety net relies on (`docs/roadmap/reliability.md`).
- First-open time on a real phone and a real network: the figures on file come from a slowed-down desktop browser.
- The Content-Security-Policy inside the iPhone app.
- A locked backup file made on one real phone and opened on another.
