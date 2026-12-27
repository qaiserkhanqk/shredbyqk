# Server set-up checklist: everything needed when the server is added

Written 29 November 2026. Keep this as the single list. Detailed steps for Supabase are in
`supabase/README.md`; this page says what to get, where each key goes, and what each one switches on.

The app works today with no server: everything stays on the phone. The server adds the things in section 1.

## 1. What the server switches on

| Feature | Needs |
|---|---|
| Sign-in by email code, same profile on a new phone, two-device limit | Supabase |
| Coach dashboard (`coach.html`): see clients, send cheers, edit plans | Supabase |
| Chat with QK, and Muhammad answering open questions | Supabase + AI key + the server running |
| Muhammad's science-backed answers with sources (supplements, trends, research) | AI key from Google Gemini or Anthropic Claude (these two can search the web) |
| Food from a photo | Supabase + a Gemini key (runs as a Supabase Edge Function: `supabase/README.md` step 9) |
| Meal descriptions the phone could not understand | Supabase + a Gemini key (same Edge Function) |
| Notifications when the app is closed (check-ins, Friday weekend question, evening check-in, comeback message) | Supabase + push keys + GitHub secrets |
| Muhammad speaking in QK's own voice for open answers | ElevenLabs (optional; the recorded Studio lines need no server) |
| Wider packaged-food search | FatSecret (optional) |
| Steps read automatically from Apple Health and Health Connect | The store app, not a server: Xcode and an Apple Developer account (iPhone), Android Studio and a Google Play developer account (Android). Steps in `native/README.md` |

## 2. Accounts to create (you create them; I never type passwords or keys)

1. **Supabase** (database and sign-in). supabase.com. Pick a region near clients. Save the database password.
2. **An AI provider.** One is enough:
   - **Google Gemini** (the default in the code, and the cheapest). Use a **paid** key before real clients send
     photos or messages: on the free tier Google may use what is sent to improve its products.
   - or **Anthropic Claude**, or **OpenAI**. OpenAI cannot do the live research search in this build.
3. **A host for the server** (one small always-on Node 18+ service). Any host that runs `node` works.
4. **ElevenLabs** (optional): only to clone QK's voice for open answers. Only QK may clone QK's voice.
5. **FatSecret Platform** (optional): client id and secret for the extra food search.
6. **A domain** (optional but recommended before launch), and Cloudflare Pages if the site moves off GitHub Pages.

## 3. Keys and where each one goes

**In the app (public, safe to commit): `js/cloud-config.js`**

| Value | From |
|---|---|
| `CLOUD.url`, `CLOUD.anonKey` | Supabase → Project Settings → API (Project URL, anon public key) |
| `PUSH.vapidPublicKey` | `node tools/webpush.mjs keys` (the public one) |
| `CHAT.endpoint` | `https://<project>.supabase.co/functions/v1/chat` once the `chat` function is deployed (or your own server's address + `/chat`) |

Food photos need no app setting: with `CLOUD` set, the app uses the Supabase Edge Function `food-vision`.
The Claude key goes in **Supabase → Edge Functions → Secrets** as `ANTHROPIC_API_KEY`. A key alone turns nothing on: each feature
has its own switch in the same place (`docs/ai/SETTINGS.md`). Photos wait for the weighed-food test.

**On the server (secret, never in the app or the repository)**

| Setting | What it is |
|---|---|
| `SUPABASE_URL` | same Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → API → service_role. Bypasses the privacy rules: server only |
| `SUPABASE_ANON_KEY` | the anon key (the server checks each client's sign-in with it) |
| `ANTHROPIC_API_KEY` | the Claude key (27 Dec 2026). `GEMINI_API_KEY` only if the named backup is wanted |
| `CHAT_AI`, `CHAT_COMPLEX_AI`, `REPORT_AI`, `FOOD_AI` | `claude` turns that feature on; empty or `off` keeps it off (`docs/ai/SETTINGS.md`) |
| `ALLOW_ORIGIN` | the app's web address (so only the app can call the server) |
| `PORT` | the port the host gives (default 8787) |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | not used now (paid voice is off, 27 Dec 2026) |
| `FATSECRET_CLIENT_ID`, `FATSECRET_CLIENT_SECRET` | optional: extra food search |

Optional tuning (leave unset to start): `CHAT_MODEL`, `CHAT_FALLBACK_MODEL`, `CHAT_TIMEOUT_MS`,
`CHAT_SEARCH` (`on` allows paid web search; off by default), `CHAT_SEARCH_MAX` (searches per question, default 1, at most 3),
`CHAT_SEARCH_TIMEOUT_MS`, `GEMINI_MODEL`, `FAST_MODEL`, `AI_CONCURRENCY`, `MAX_QUEUE`, `RATE_PER_MIN`, `VOICE_NAME`.

**In GitHub (repository → Settings → Secrets and variables → Actions)** for the notification job:
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
(`mailto:` + your email). Optional: `PUSH_TZ`.

## 4. Order of work

1. Supabase: create the project, run `supabase/schema.sql`, turn on email codes, make yourself the coach
   (`supabase/README.md` sections 1 to 4).
2. Put the Supabase URL and anon key in `js/cloud-config.js`.
3. Start the server on the host: `node tools/food-vision-server.mjs` with the settings in section 3.
   It serves photos (`/food-vision`), meal text (`/food-text`), chat (`/chat`), voice and `/health`.
4. Put the server address in `js/foodphoto.js` (and `CHAT.endpoint` if it is a different address).
5. Notifications: `node tools/webpush.mjs keys`, public key into `js/cloud-config.js`, the rest into GitHub secrets.
6. Optional: ElevenLabs voice id, FatSecret keys.

## 5. Checks to run the day it is switched on (none of these can be run before the keys exist)

- `GET /health` on the server shows the provider and no errors.
- Sign in by email code on two phones; a third device is refused.
- Send Muhammad an everyday question, then "should I take creatine?": the second answer must show how strong the
  evidence is and a **Sources** list with working links. **The live search has never been run against a real key.**
  It is tested only with a stand-in. If the links are missing, tell me the provider and I will check the request.
- A message about pain, medicine or pregnancy must go to QK, not be answered.
- Food photo: three real plates. Notification: Actions → Push reminders → Run workflow.
- `tests/rls.sh` (privacy rules) and `tests/cloud-e2e.cjs` against the real project.
- Support request: on a client phone, Help now → "Let QK know"; on the dashboard press **Mark as seen**; after the next
  sync the phone says "Your coach has seen it". Then "Take back my request" on a new one removes it from the dashboard.
- Load test before launch: `docs/LOAD-TESTING.md`.

## 6. Things that still need you or your professionals before clients use it

- Privacy policy and terms (health data, UAE and Pakistan), reviewed by the lawyer.
- The physio, gynaecologist and doctor reviews of the rehab, cycle and nutrition wording.
- Whether the app counts as a medical device (open decision D-013).
- A person aged 16 to 29 to check the Gen Z lines; a native Urdu and Hindi speaker to check those lines.
- Cost: every open chat answer, research search, photo and cloned-voice reply is paid per use. Check each provider's
  current price page and set a monthly cap in each account before launch. No prices are written here because they change.

## 7. Built and waiting for the server

Email sign-in with a two-device limit, real push notifications, Muhammad's research answers, food from a photo,
QK's cloned voice for open answers.

## 8. Needs building on the server: proper Urdu and English speech (added 2026-11-30)

Why: no iPhone has an Urdu speech recogniser. Today the app listens with the iPhone's Hindi and English (India)
recognisers side by side and keeps the one it was surer of (native/ios/SpeechPlugin.swift), then turns Hindi letters into
Roman Urdu. It is much better than before but still mishears mixed Urdu–English ("yaar Muhammad, maine aaj…"), and a
misheard meal means wrong calories. (Chat food is never logged without a tap, so a mishearing can be fixed first.)

To build when the server exists:
1. A `/transcribe` endpoint: the phone records the audio while listening (M4A, mono, 16 kHz), uploads it, and gets back
   text. Candidate models, all of which handle Urdu and Urdu–English mixing: OpenAI `gpt-4o-transcribe` /
   Whisper, Google Speech-to-Text `ur-PK`, Azure Speech `ur-PK`. Ask for Roman Urdu output (or transliterate).
2. Keep the on-phone recogniser for the live words while speaking (instant); replace the final text with the server's
   when it arrives (usually 1–2 s). Without signal, the on-phone text is used.
3. Muhammad's replies matching the person's style (casual, Gen Z or formal, in their language) come from the AI
   model on the server (tools/chat-assistant.mjs); on the phone he uses short fixed replies.
Keys: one speech key (OpenAI, Google or Azure) in the server's secrets, never in the app.
Cost: roughly US$0.003–0.006 per minute of speech at 2026 list prices (check before choosing).
