# Coach dashboard: one-time setup (about 10 minutes)

The app works without this. Clients' data stays on their phones until they connect to you.
Once it's set up, clients tap **Me → Your coach**, enter your invite code, and you see them on
`coach.html`. What is shared is listed in `docs/PRIVACY-POLICY.md` ("Connecting to a coach"): training, food totals and dish
names, steps, profile, pain and injury flags, weekly summaries and chats. Video and photos are not sent.

## 1. Create the project
1. Go to supabase.com and sign up (free plan is fine to start).
2. **New project.** Pick a region close to your clients (e.g. London for the UK). Save the database password somewhere safe.

## 2. Create the tables and privacy rules
1. In the project: **SQL Editor → New query**.
2. Paste the whole of `supabase/schema.sql` and press **Run**. It should say "Success". (Already set up before food tracking? Run it again: it adds the `food_days` and `places` tables and keeps your data.)

3. Then paste and run each file in `supabase/migrations/`, oldest first (blood plan, running, Performance Lab). They are safe to run again.
   **Whenever you re-run `schema.sql`, run every migration again straight after it**, in order, in the same sitting:
   `schema.sql` on its own puts back the old board and prize functions, which show members who never joined.
   Exception: `20261210_hybrid_runs.sql` stops with "policy already exists" the second time; skip it on a re-run.
   The 18 Dec 2026 files (`20261218_board_consent.sql`, `20261218_usage_lifecycle.sql`) move board consent into
   explicit memberships and add the usage tables. What they change, how to undo them and what was tested:
   `docs/launch/server-consent.md`. Undo scripts are in `supabase/migrations/rollback/`.
4. **Check the privacy rules on your real project** (optional, 2 minutes): run `node tools/rls-live.mjs some-folder`, paste each of the two files it writes into the SQL Editor and press Run, choosing **Run without RLS** if asked (that question is about the test's own temporary table). The run always ends in an "error" that carries the result, which is how it undoes its own throwaway users. A pass reads `LIVE-RESULT pass=99 fail=0` and `pass=26 fail=0`.

Signed-out visitors can read only the shared restaurant menus. `schema.sql` sets this itself, so the **Data API** boxes you tick when creating the project don't matter.

## 3. Turn on email codes
1. **Authentication → Sign In / Providers → Email**: make sure Email is enabled.
2. **Authentication → Emails → Magic Link** template: replace the body with something like
   `Your Shred by QK code is {{ .Token }}`. The app asks for the 6-digit code, so the email must show `{{ .Token }}`.
3. **You need your own email sender first.** On the free plan Supabase won't let you edit the template (step 2) until one is set under **Authentication → Emails → SMTP Settings**, and its built-in sender emails a link, not the code. Brevo or Resend have free plans.
   Supabase's built-in sender is rate-limited and meant for testing.

**The email sender, step by step (checked 18 Dec 2026).** Both Resend and Brevo want a domain you own before they send
codes to anyone: Resend's test sender (`onboarding@resend.dev`) only delivers to the address the Resend account was
made with ([Resend docs](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)), and Brevo asks for an
authenticated sending domain for Supabase ([Brevo docs](https://developers.brevo.com/docs/supabase-smtp-integration)).
So there are two stages:

*Stage 1, now, sign-in for QK only (no domain needed, about 10 minutes):*
1. Make a free account at resend.com **with the same email you'll sign in to Shred with**.
2. Resend → API Keys → Create API key (permission: Sending access). Copy it. Don't paste it in chat or in any file.
3. Supabase → Authentication → Emails → **SMTP Settings** → turn on custom SMTP, then:
   sender email `onboarding@resend.dev`, sender name `Shred by QK`, host `smtp.resend.com`, port `465`,
   username `resend`, password = the API key from step 2 ([Resend SMTP docs](https://resend.com/docs/send-with-supabase-smtp)). Save.
4. Now the template (step 2 above) can be edited: subject `Your Shred by QK code`, body
   `Your Shred by QK code is {{ .Token }}. It works for 1 hour. If you didn't ask for it, ignore this email.`
5. Sign in on the app with that email: the 6-digit code arrives. Codes to any other address are refused until stage 2.

*Stage 2, before clients sign in:* buy a domain (the app's name is still to be decided), add it in Resend → Domains,
put the DNS records Resend shows at the domain seller, wait for "Verified", then change the sender email in Supabase to
e.g. `codes@yourdomain`. Nothing in the app changes.

## 4. Make yourself the coach
1. Open `coach.html` on the live site and sign in with your email. This creates your account.
2. Back in **SQL Editor**, run this with your email:
   ```sql
   update public.profiles set role = 'coach', name = 'QK',
     invite_code = 'QK' || upper(substr(md5(random()::text), 1, 4))
   where id = (select id from auth.users where email = 'you@example.com');
   ```
3. Reload `coach.html`. Your invite code appears at the top right. Give it to your clients.

## 5. Connect the app
1. **Project Settings → API**: copy the **Project URL** and the **anon public** key.
2. Put them in `js/cloud-config.js` (or send them to me and I'll do it):
   ```js
   export const CLOUD = { url: 'https://xxxx.supabase.co', anonKey: 'eyJ...' };
   ```
   The anon key is designed to be public. The privacy rules from step 2 decide what each person can see.

## 6. Notifications when the app is closed (optional, about 5 minutes)
Check-in reminders every two weeks, and "QK updated your diet plan", reach clients' phones even when the app is closed.
1. Re-run `supabase/schema.sql` (it adds `push_subs`, `coach_plans` and two profile columns, and keeps your data).
2. On any computer with Node: `node tools/webpush.mjs keys`. It prints a public and a private key.
3. Put the **public** key in `js/cloud-config.js` → `PUSH.vapidPublicKey`.
4. GitHub → the repository → **Settings → Secrets and variables → Actions → New repository secret**, add:
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API → service_role; keep it secret),
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` (`mailto:` plus your email).
5. That's it: `.github/workflows/push.yml` runs every morning (08:30 Pakistan, 07:30 UAE) and evening. To test,
   open **Actions → Push reminders → Run workflow**.

Clients turn it on with **Remind me in the app** (Me → training reminders) after connecting to you. It works on
Android, and on iPhone once the app is added to the Home Screen (iOS 16.4 or later). Without these steps the
app still reminds them whenever it's open, and the calendar reminder works everywhere.

## What each person can see
| Who | Can see | Can change |
|---|---|---|
| Client | Only their own data and messages to them | Their own data; mark your messages read |
| Coach (you) | Only clients who joined with your code | Send cheers and nudges to your own clients |
| Anyone else | Nothing | Nothing |

These rules live in the database, so they hold even if someone edits the app. `npm run test:db` checks them
against a real Postgres. `node tests/cloud-e2e.cjs` checks the full client → coach → message loop.

## 7. Leaderboard, prizes and broadcasts (re-run the schema)
Re-run `supabase/schema.sql`. It keeps your data and adds:
- the `scores` and `rewards` tables
- the `leaderboard()` and `my_prizes()` functions
- `title` and `pushed_at` on messages
- a few profile columns: `last_train`, `nickname`, `board_hidden`, `prizes`, `lapse_sent`

After that:
- **Leaderboard.** Clients' apps send their weekly score when they sync. Ranking happens in the database, among the clients of the same coach. The board only ever shows a board name (nickname, else first name + initial, or "Anonymous") and points, never health details.
- **Prizes.** On the dashboard, under Leaderboard, set the three prizes. At the end of the month, open "This month" and press **Record** on the top 3. Their app celebrates.
- **Broadcasts.** On the dashboard, under "Send to everyone", pick a template or write your own message, choose who gets it, and press Send. The app shows it the next time it opens. With step 6 set up, the push job (now hourly) also sends it as a phone notification.

## 8. Chat with QK, and Muhammad (re-run the schema)

Clients tap **Message QK** on Today and type or talk, in any language. Muhammad, QK's assistant, replies straight
away from what the app knows about them (goal, targets, food week, weight trend, diet plan, scores, check-in), in
QK's style. Pain, injuries, medicine, pregnancy, eating problems, feeling unsafe, money and complaints go straight
to QK: Muhammad says "QK will reply to you himself. I've forwarded your message to him." and the message shows under
**Needs you** on the dashboard. QK reads every conversation on the dashboard, replies himself (Muhammad stays quiet
while QK is chatting), marks things handled, and can switch Muhammad off for any client. Muhammad never says he's a
person; if a client asks, he says he's QK's AI assistant and that QK reads every chat.

1. Re-run `supabase/schema.sql` (adds the `chats` and `assistant_off` tables and their privacy rules).
2. On the food server (tools/food-vision-server.mjs) set `SUPABASE_URL`, `SUPABASE_ANON_KEY` (to check who's asking)
   and `SUPABASE_SERVICE_ROLE_KEY` (to read the client's profile and post Muhammad's reply), plus
   `ANTHROPIC_API_KEY` and `CHAT_AI=claude` (27 Dec 2026: a key alone turns nothing on; `docs/ai/SETTINGS.md`). Without a
   server of your own, use the Supabase function `chat` instead: `docs/ai/SETTINGS.md`.
   The app calls `/chat` after each message (address in `js/cloud-config.js` → `CHAT`, or the photo server's).
3. Safety net, for a message sent while the server was down: run `node tools/chat-assistant.mjs --watch` next to the
   server (checks every 15 seconds).
4. On the dashboard, under **How he answers**, write how you talk (Muhammad also learns from your own replies).

27 Dec 2026: the paid voice below is OFF (QK). The phone listens and reads aloud by itself.

Voice: the 🎤 button types what the client says (Urdu, English, Arabic, Hindi, Punjabi) and sends it. ▶ Play on any
reply, or **Read replies aloud**, speaks it in Muhammad's voice: the server's `/chat-voice` (Gemini speech, voice
`VOICE_NAME`, default Charon), or the phone's own voice in the message's language if the server has no voice.

Cost now: `docs/ai/OWNER-REPORT.md`. The old Gemini estimate, kept for the record (approximate list prices): a reply uses about 1,500 tokens in and 100 out on Flash-Lite, roughly
$0.0003, so 10,000 messages a month is about $3. A spoken reply (about 15 seconds of audio) is roughly $0.005, so
2,000 played replies is about $10; the same reply played twice is cached.

## 8. Squad · Biomechanics Lab (re-run the schema)
Re-run `supabase/schema.sql`. It adds the `athletes` and `lab_tests` tables, which only you can read or write.

1. On the dashboard, open **Squad → Add an athlete** for each player (name, team, position, height).
2. On a laptop, open the app and sign in with your coach email (Today → Profile → Your coach → sign in; don't enter an invite code).
3. Open Tools → **3D Lab** and pick the player under **Squad athlete**.
4. Load the 2–4 videos and press Analyse. The results appear on the dashboard under Squad.

## 9. Shared menus and "Verified by the restaurant" (re-run the schema)

Paste `schema.sql` into the SQL Editor and run it again (safe to re-run). It adds:

- `menu_submissions`: menus clients photographed. A client can only add and read their own; their coach can read them, and approve or turn them down. A client can't approve their own.
- `shared_places`: menus everyone sees in search. **Anyone can read it** (restaurant menus aren't private). Only a coach can write to it, and only through `share_menu()`.

On the dashboard, **Menus to approve** lists what's waiting. Fix or remove items, then press **Approve for everyone**. To give a place the badge, open **Verified by the restaurant** and paste the sheet the restaurant sent. The sheet template is in `docs/RESTAURANT-VERIFIED.md`.

Reading a menu photo needs the photo server (`tools/food-vision-server.mjs`, `/food-menu` with `all: true`). Without it, the "Photo of the whole menu" button is hidden.

## 10. Readiness, load, jumps and assigning programmes (re-run the schema)
Paste `schema.sql` into the SQL Editor and run it again (safe to re-run). It adds:
- `profiles.perf`: each client's app writes a numbers-only summary (6 weeks of daily readiness and its four check-in
  answers, weekly training load and its ratio to the 3 weeks before, jump heights, Combine test scores, the weekly
  check-in due date). No notes or other free text. Covered by the profile rules: the client writes their own, you read your clients'.
- `coach_programs`: the programme you assign from the dashboard. You write it; the client reads it and can only mark
  it started (through `accept_program()`). Joining another coach removes the old coach's assignment.
The dashboard's Alerts card (readiness below the client's usual 3 days running, load ratio above 1.5, jump height 10%
below their last 3, missed check-ins) works from these. Servers that haven't re-run the schema just skip them.

## 11. Support requests marked as seen, and half-logged food days (re-run the schema)
Paste `schema.sql` into the SQL Editor and run it again (safe to re-run; added 13 Dec 2026). It adds:
- `profiles.support_ack_at` and `ack_support()`: the dashboard's **Mark as seen** on a client who asked for support.
  Only that client's own coach can set it, and only while a request is open; the client's app can't set it. The app
  says "Your coach has seen it" only once this is set for that request. The client can still take a request back.
- `food_days.incomplete`: days the client marked "I didn't log everything". The weekly summary never reads them as low days.
Servers that haven't re-run the schema still sync food (without the mark); **Mark as seen** shows an error until it's run.

## 12. Food from a photo, with Google Gemini (about 10 minutes)

Photos (and meal sentences or menu boards the phone couldn't read) go to a Supabase Edge Function,
`supabase/functions/food-vision`. It holds the Gemini key; the app never sees it. Only signed-in clients can use it.

1. **Get a Gemini key**: aistudio.google.com → Get API key. The free tier is fine for your own testing. Turn on billing
   (a paid key) before clients send photos: on the free tier Google may use what is sent to improve its products.
2. **Install the Supabase CLI** on a computer (`brew install supabase/tap/supabase`), then in this folder:
   ```bash
   supabase login
   supabase link --project-ref <your project ref>
   supabase functions deploy food-vision --no-verify-jwt
   # 27 Dec 2026: Claude reads photos, and only after the weighed-food test has passed (docs/ai/SETTINGS.md):
   supabase secrets set FOOD_AI=claude
   # ANTHROPIC_API_KEY goes in the dashboard: Edge Functions → Secrets. GEMINI_API_KEY + FOOD_AI=gemini is the named backup.
   ```
   `--no-verify-jwt` is deliberate: the function checks the client's sign-in itself, and the browser's first
   (CORS) request carries no token. Or paste the key in the dashboard: Edge Functions → Secrets.
3. **Nothing to change in the app**: with `CLOUD.url` and `CLOUD.anonKey` set (step 5), the app sends photos to
   `<Project URL>/functions/v1/food-vision` and the Snap button appears for signed-in clients.
4. **Check it**: sign in on the app, snap a plate. The list to check should appear in a few seconds.
   Edge Functions → food-vision → Logs shows each call (never the key).
   Run `supabase/migrations/20261227_ai_usage.sql` first: it counts each client's photos and AI chats against the monthly limits.
   Without it no photo is read. The limits and how to change them: `docs/ai/SETTINGS.md`.

A model named here must be on the approved list in `supabase/functions/_shared/ai-policy.js`, or the feature stays off.
Optional secrets (backup only): `GEMINI_MODEL` (default `gemini-3.8-flash`, the double-check), `FAST_MODEL` (default
`gemini-3.1-flash-lite`, the first answer), `RATE_PER_MIN` (default 20 per client). After changing dishes in
`js/nutrition.js`, run `node tools/make-food-catalogue.mjs` and deploy again; `npm test` fails until you do.

## One leaderboard for everyone (1 Jan 2027)
`supabase/migrations/20270101_app_board.sql` (last, after the legal answer, all 25 updates and the checks: `docs/server/go-live.md` step 1.9; it refuses to run without the security step). Until it is run the app says "The board opens soon". Names reported by three people stop showing: look at `app_board_reports`, then set `app_board_members.name_off` back to false for a name that is fine.
