# Safety and privacy: what leaves the phone, who can see it, what is proven

Five-star roadmap, batch 2. Written 22 Dec 2026 on branch `claude/5s-privacy` (base `ffd2ba7c`).
Benchmark: Apple Health's posture (kept on the device by default, clear consent, easy export and deletion).

This page is built from the code, not from other documents. Every cell says where it was read (`file:line`) or says
"not found". Three read-throughs (outbound requests, SQL, escaping) were done by helper agents; where a line was not
re-opened by the author afterwards it is marked *(read-through)*. Nothing here was checked against the real server,
a real phone or a real account: see "Not verified".

Status words used: **proven** = a test in this repo fails if it breaks; **read** = seen in code, no test;
**open** = a gap that is still there; **[J]** = a judgement, not a sourced fact.

---

## 1. The short version

1. **The sync is narrower than the worst case, and now proven.** A made-up member with a marked record in every
   personal key of the app's own inventory is synced against a fake server; cycle, hormones, blood values, Longevity,
   DNA and specialist notes, mood detail, mind tools, family history, skin and hair, scans, vitals, Apple Health,
   faith, gut and the AI chat do not appear in any request (45 checks, `tests/privacy-payloads.test.mjs`).
2. **The privacy policy in the repo does not match the code in at least seven places**, and it is still a template
   with unfilled blanks. The largest: Deep analysis uploads workout video to a server in the United States while the
   policy and an in-app line say video is never sent. These are the top findings (section 4). They need QK and a
   lawyer, not code.
3. **Seven software faults were fixed**, each with a test that failed first (section 6).
4. **The server rules could only be read, not run.** Every one of the 54 tables has row-level security switched on in
   the SQL files, and no coach policy reaches another coach's clients. Five holes are listed with proposed SQL
   (section 5). Whether the live server matches these files is not known.

---

## 2. Data map

Device storage: unless a row says otherwise, records live in the app state `S`, saved as one JSON text in
`localStorage['shred_qk_v1']` (`js/store.js:4`), unencrypted, inside the app's own storage area. The inventory of keys is
`js/owner.js:46-62` (personal keys of `S`) and `js/owner.js:105-127` (storage outside `S`).

Export: "Save backup file" writes `S` to a JSON file (`js/app.js:5158`, `backupData`), without Apple Health readings and,
from this branch, without sign-in tokens and with the personal records kept outside `S`. Delete: "Delete all my data"
(`js/app.js:5181-5199`) deletes every app database by name, clears localStorage, sessionStorage and Cache Storage, and
cancels pending native notifications. Server copy: "Delete my coach account" calls `delete_my_account`
(`js/sync.js:68`, `supabase/schema.sql:622-627`). The two are separate buttons; the local delete does not delete the
server copy (stated in `privacy.html:82`).

Who can read on the server: "member" = the signed-in owner of the row; "their coach" = the one coach whose id is in
`profiles.coach_id` (`supabase/schema.sql:138` and the per-table policies listed in section 5).

| Category | On the device | Uploaded? (function → table) | What gates the upload | Server readers (SQL files) | Export | Delete |
|---|---|---|---|---|---|---|
| Profile (name, nickname, goal, sex, area, age, weekly goal) | `S.profile` (`js/owner.js:47`) | Yes. `pushAll` → `profiles` (`js/sync.js:423-432`) | Signed in and joined a coach; no separate switch | member; their coach, every column (`schema.sql:106,108,138`) | backup file | local wipe; server by account delete |
| Training sets | `S.sessions` | Yes. `pushSets` → `rpc/sync_sets` → `sessions` (`js/sync.js:269`, `175`) | as above | member; their coach (`schema.sql:142,144`) | backup file | local wipe; `deleteSets` (`js/sync.js:184`); account delete |
| "Trained without the camera" check-ins | `S.checkins` = `{at}` (`js/app.js:1408`) | Yes, the time only → `checkins` (`js/sync.js:283`, fixed here) | as above | member; their coach (`schema.sql:147,149`) | backup file | as above |
| Food (days, dishes, places, diet plan, week summary) | `S.food` | Yes → `food_days`, `places`, `profiles.diet_plan/food_week/last_food` (`js/sync.js:296-305`) | as above | member; their coach (`schema.sql:158-164`) | backup file | as above |
| Food photos, menus, labels | not kept as files; answer cache `localStorage['shred_food_photo_v1']` (`js/foodphoto.js:114`) | Photo → app's food server → Google Gemini (`supabase/functions/food-vision/handler.js:57` *(read-through)*); menus for review → `menu_submissions` (`js/sync.js:152`) | per-account food-AI consent (`js/owner.js:223-240`), adults only (`js/aigate.js:34-42`) | menus: member; their coach (`schema.sql:529-535`); approved menus: anyone, even signed out (`schema.sql:553`) | cache in backup file (from this branch) | local wipe |
| Water | inside `S.food.water` | Daily totals inside food days (`js/sync.js:296`) | as food | as food | backup file | as food |
| Steps | `S.food.steps`; Apple Health readings in `S.health.data` | Daily step count inside food days and scores; raw Apple Health readings are not uploaded (proven) | as food | as food | steps in backup; Apple Health readings left out (`js/app.js:5158`) | local wipe |
| Morning check-ins (sleep, tiredness, stress, soreness, sleep hours) | `S.readiness` | **Yes, per day, six weeks** → `profiles.perf` (`js/coachperf.js:52`, `js/sync.js:362`); sleep averages → `profiles.sleep` | no separate switch | their coach | backup file | local wipe; account delete |
| Mood log (faces, energy, notes) | `S.moodLog` (`js/mood.js:6`) | Only a count of low days in a row, inside `profiles.care` (`js/mood.js:98`, `js/dash.js:208`) | `profile.shareMoodLow === true` (off by default) | their coach | backup file | local wipe |
| Mind tools, worry, reflection, journal | `S.mind*`, `S.worry`, `S.reflect`, `S.calm` | No (proven). Weekly report is sent without its stress and calm parts (`js/sync.js:251,352`); score parts without the mind part (`js/sync.js:253`) | none needed | n/a | backup file | local wipe |
| Support request ("ask my coach to get in touch") | `S.mindShare` | Yes, as part of `profiles.care` (`js/dash.js:208`, `js/sync.js:430`) | the member presses the button | their coach | backup file | local wipe |
| Menstrual cycle | encrypted store: IndexedDB `shred_cycle_keys` (stores `keys`, `records`, `meta`; `js/cycle/store.js:51-55`), AES-GCM with a key that cannot be exported; `S.cycleFlag` holds a flag only | **No.** `cycle_flag` is always sent as `null` to clear any older server copy (`js/sync.js:368`, proven) | none (never sent) | column exists on `profiles`; holds null | its own export file (`js/cycle/store.js:250`, `js/cycle/ui.js:807`); not in the backup file | local wipe (database deleted by name) |
| Hormone strips, temperature | `S.hormones` | No (proven) | n/a | n/a | backup file | local wipe |
| Blood results | `S.longevity.bloods`, plan in `S.bloodPlan` | The **plan** (marker name, low/high band, the change made, retest date), never the values, never ferritin → `profiles.blood_plan` (`js/bloodsplan.js:388`, `js/sync.js:365`) | `profile.shareBloods !== false`: **on unless switched off** | their coach | backup file | local wipe; account delete |
| Longevity results, hearing | `S.lg`, `S.longevity`, `S.hearing` | No (proven) | n/a | n/a | backup file | local wipe |
| DNA / specialist notes | inside `S.longevity` | No (proven) | n/a | n/a | backup file | local wipe |
| Family history | `S.family` | Only an approved share → `profiles.family_share` (`js/family.js:302`, `js/sync.js:417-420`) | the member approves a share; withdrawal sends null | their coach | backup file | local wipe |
| Rehab programme, pain, symptom diary | `S.rehab`, `S.joints`, `S.jointFlags` | Only a programme the member shared → `rehab_records` (`js/rehab-share.js:131,149`, `js/sync.js:375-390`); joint-pain flags from the end of a workout, 14 days → `profiles.pain_flags` (`js/sync.js:357`); a physio review request the member sent (`js/sync.js:396-400`) | share decision per programme; pain flags have no switch | shared record: member and the coach it was shared with (`schema.sql:505,507`) | backup file | local wipe; `deleteRehab` (`js/sync.js:162`) |
| Rehab scan pictures | IndexedDB `shred_rehab_imaging` (`js/rehab-imaging-ui.js:9`) | No | n/a | n/a | **not in the backup file** (open) | local wipe (missing before this branch) |
| Progress, skin, hair, scalp photos | IndexedDB `shred_photos`, `shred_skin`, `shred_hair`, `shred_scalp` | No | n/a | n/a | **not in the backup file** (open) | local wipe |
| Camera video and body points | not stored; analysed frame by frame on the phone (MediaPipe files are local *(read-through)*) | **Deep analysis only:** video + height, weight, age → Modal, US-East (`js/deep-config.js:3-4`, `js/deep.js:31-45`, `js/deep-upload.js:28-31` *(read-through)*) | access key on the phone + Performance Lab consent (adult's own, or a named parent's under 18) + Deep consent tick (`js/deep.js:31-36`) | the Modal service; not in the SQL files | n/a | server keeps or deletes per `keepVideo` (`js/deep.js:40-45`); not verified |
| Performance Lab athletes (name, date of birth, team, parent's name) | `localStorage['shred_perflab_v1']` (`js/perflab.js:18`) | Yes when signed in → `perf_athletes`, `perf_tests` (`js/perflab-cloud.js:23-50`) | `uploadGate` (`js/perflab.js:46-50`) | club staff; the athlete (`migrations/20261210_perflab.sql:103-171`) | backup file (from this branch) | local wipe; **server rows survive account delete** (section 5, H2) |
| Coach notes about a client | coach's browser only: `localStorage['qk_coach_desk']` (`js/owner.js:122`) | No | n/a | n/a | coach's own export (`shred-coach-desk`) | coach clears the browser |
| Messages (coach chat, Muhammad the AI assistant) | `S.aiChat`, `S.askLog` | Yes → `chats` (`js/sync.js:138`); the server passes recent messages and a profile summary to an AI service (`privacy.html:44`) | joined a coach; AI chat is adults only (`js/chatui.js:355,404`) and has its own switch | member; their coach (`schema.sql:370-381`) | local copy in backup file | account delete; **no delete for single messages** (open) |
| Things the app remembers | `S.remember` | Only items the member marked "Share with my coach" (`js/remember.js:185-190`, `js/sync.js:430`) | per item | their coach | backup file | local wipe |
| Leaderboard / community scores | `S.board`, `S.reports` | Board choice (`js/sync.js:126-129`); nickname, hidden flag, last training day (`js/sync.js:313`); weekly points and parts without the mind part → `scores` (`js/sync.js:347`) | board choice; a member who has not joined is sent as hidden (proven) | member; their coach; other members only through the `leaderboard` function (`schema.sql:285,287`, `migrations/20261218_board_consent.sql:67,69`) | backup file | account delete |
| App opens | not stored | Yes → `events` (`js/sync.js:105`) | signed in | member; their coach (`schema.sql:152,154`) | n/a | account delete |
| Usage counts | `S` | **Not uploaded**: the switch exists, the sender (`js/usage.js:319`) is never called *(read-through)* | n/a | tables exist (`migrations/20261218_usage_lifecycle.sql`) | backup file | local wipe |
| Pulse readings, tracker comparison log | `localStorage['pulseLogs']`, `['pulseLog']` (`js/vitals.js:118-119`), `['qk_trackcompare_log']` (`js/arlive.js:195`) | No | n/a | n/a | backup file (from this branch) | local wipe |
| Error log | `localStorage['shred_errors_v1']` (`js/diagnostics.js:17`) | No (proven: no network call in that file) | n/a | n/a | "Export errors" file | local wipe |
| Sign-in tokens | `S.cloud.session` | sent as the Authorization header | n/a | n/a | **left out of the backup file from this branch** | sign-out, local wipe |

The upload map inside `tests/privacy-payloads.test.mjs` (the `UPLOADS` list) is the machine-checked version of the
"Uploaded?" column: a new key that starts leaving the phone fails that test until it is added on purpose.

---

## 3. Every outbound destination

From the read-through of `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, image and script sources, and the
Content-Security-Policy. Line numbers marked *(read-through)* were not re-opened.

| Destination | What is sent | When | Named in `privacy.html`? |
|---|---|---|---|
| Supabase project (Mumbai region per `js/cloud-config.js:6-7`) | everything in the "Uploaded?" column above | signed in and joined a coach | as "[HOSTING PROVIDER] in [HOSTING REGION]": blanks not filled (`privacy.html:72,74`) |
| Google Gemini, through the app's food server | meal, menu or label photo; typed meal text; the member's usual foods | food AI used, adults only, consent given | as "[AI PROVIDER]": blank (`privacy.html:47`) |
| AI service for the coach chat | recent messages, first name, goal, food and training summary | chat with Muhammad, adults only | as "[AI PROVIDER]": blank (`privacy.html:44`) |
| **Modal (United States), Deep analysis** | **workout video**, height, weight, age, consent block | Performance Lab → Deep analysis, key + consents | **No. The policy says video is not sent anywhere (`privacy.html:36,41`)** |
| **Supabase, Performance Lab tables** | athlete name, date of birth, team, position, height, parent's name, test reports | Performance Lab used while signed in | **No** |
| **api.open-meteo.com** | latitude and longitude rounded to 0.1 degree (about 10 km, `js/weather.js:16-22`) | weather switched on; works signed out | **No. `privacy.html:65` says location "is not sent anywhere"** (written for prayer times) |
| world.openfoodfacts.org | the barcode number (`js/barcode.js:7`) | barcode scan | Yes |
| fonts.googleapis.com, fonts.gstatic.com | the request itself (IP address, browser) | every start with a connection | Yes |
| Quran audio hosts (everyayah.com, verses.quran.com / quran.foundation) | the request itself | faith audio played | **No** *(read-through)* |
| Apple speech recognition | the spoken audio | voice input on iPhone | Yes |
| Apple Health | reads steps, sleep, heart data; **writes workouts, weight and meal macros** (`ios/App/App/HealthPlugin.swift:41,46-49`, `js/healthsync.js:128,179-181` *(read-through)*) | member allowed it | Partly. `privacy.html:58` says it writes workouts and calories and "nothing else" |
| wa.me (WhatsApp share link) | the "tests to request" text from the bloods page (`js/bloods-ui.js:193` *(read-through)*) | the member taps share | No (the member's own action) |
| Supabase functions `food-voice-parse`, `food-menu`, `food-label` | text or photo | called by the app (`js/food.js:2239`, `js/foodphoto.js:233,241` *(read-through)*) | functions are **not in the repo**: the calls fail or reach something not reviewed here |

No analytics, advertising or crash-report SDK is referenced anywhere (proven, `tests/privacy-logs.test.mjs`). Web push is
off (`vapidPublicKey` empty *(read-through)*). FatSecret, OpenAI voice, the 3D server and text-to-speech endpoints are
present in code and empty in configuration *(read-through)*.

**Content-Security-Policy.** `coach.html:7` has one (`default-src 'self'; script-src 'self'; object-src 'none';
base-uri 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com;
img-src 'self' data: blob:; connect-src 'self' https://*.supabase.co`). Its only loose source is `'unsafe-inline'` for
styles, which the page needs while it uses `style="…"` attributes. **`index.html` has none** (open, section 7).

---

## 4. Top findings, ranked by risk

These are differences between what the code does and what the member is told. None is fixed in code: each is a
decision about wording, consent or whether the feature should be on.

1. **Deep analysis sends workout video to a server in the United States; the policy and the app say video is never
   sent.** Code: `js/deep-config.js:3` (`feature: true`, "QK approved going live, 12 Dec 2026") and `:4` (Modal,
   us-east). Text: `privacy.html:36` ("Video is not recorded or sent anywhere"), `privacy.html:41` ("Never sent to a
   coach: camera video"), and an in-app line at `index.html:1316` *(read-through)*. The feature has three gates (key,
   Lab consent, Deep consent) and under-18s need a named parent (proven, `tests/privacy-minor-gates.test.mjs`), so
   nobody is uploaded without a tick. The fault is that the policy is wrong, the processor is not named, and health-
   related video of possibly a minor crosses a border with no stated basis.
2. **Performance Lab keeps children's names, dates of birth and a parent's name on the server; the policy does not
   mention the Performance Lab at all.** `js/perflab-cloud.js:36,50`; `migrations/20261210_perflab.sql:27-34`. And
   those rows are not removed when the athlete deletes their account (section 5, H2).
3. **The policy says individual check-in answers are never sent; the code sends them.** `privacy.html:41` ("your
   individual check-in answers (only the counts and averages listed above are sent)") against `js/coachperf.js:52`
   (`perfSummary`: each morning's sleep quality, tiredness, **stress**, soreness and sleep hours for six weeks →
   `profiles.perf`, `js/sync.js:362`). The weekly report is carefully sent without stress (`js/sync.js:251`), so the
   two paths contradict each other. Either the coach's performance view loses the daily stress answer, or the policy
   and the coach-connect note say it is shared.
4. **The blood plan goes to the coach unless the member switches it off.** `js/bloodsplan.js:388` (`shareBloods ===
   false` is the only stop). No values and never ferritin (proven), but the marker names and "low/high" are health
   data. Recorded as a QK decision of 13 Dec 2026 in code comments. Recommendation [J]: ask once, off until answered,
   the same way low-mood sharing works.
5. **Weather sends rounded location to a third party that the policy does not name**, next to a policy sentence that
   says location is not sent anywhere. `js/weather.js:19-22`, `privacy.html:65`.
6. **The privacy policy is an unfilled template.** `[APP NAME]`, `[COMPANY/LEGAL NAME]`, `[CONTACT EMAIL]`,
   `[AI PROVIDER]`, `[HOSTING PROVIDER]`, `[HOSTING REGION]`, `[RETENTION PERIOD]`, `[MINIMUM AGE]`, the under-18 rule
   and the cross-border basis are placeholders (`privacy.html:25-26,44,47,68,72,74`). The code already answers three
   of them: Supabase in Mumbai, Google Gemini, Modal in the United States.
7. **Coach-visible fields the policy list does not name** (`privacy.html:40`): approved family-history share, items
   marked "share with my coach", the physio review request and its reason, corrective exercises added, the day
   decision (`profiles.brain`), push-detail choice, confirmed skips and pauses, fitness age. The in-app coach-connect
   note (`index.html:1195` *(read-through)*) leaves them out too.
8. **Apple Health: the app writes weight and meal macros; the policy says it writes workouts and calories and nothing
   else.** `privacy.html:58`.
9. **On iPhone the in-app policy page may be blank**: `tools/build-native-web.mjs:11` does not copy `privacy.html`
   into the native bundle *(read-through; not run)*.
10. **"Share usage counts" does nothing**: the switch is shown and nothing is uploaded. Harmless for privacy, but the
    screen promises something the code does not do.

---

## 5. SQL review (read only; nothing was run)

Files: `supabase/schema.sql` and 17 files in `supabase/migrations/`. A script over those files finds 54 `create table`
statements and 54 matching `enable row level security` statements: **every table has row-level security switched on.**
One table (`join_attempts`) has no policy on purpose: only the `join_coach` function writes to it.

Coach reach, per policy text:

| Tables | Policy (file:line) | Can a coach read beyond their own clients? |
|---|---|---|
| `profiles` | own (`schema.sql:106,108`); "coach reads clients" `coach_id = auth.uid()` (`:138`) | No. But the coach reads **every column** of a client's row, including `blood_plan`, `family_share`, `care`, `perf`, `review_request` (H3) |
| `sessions`, `checkins`, `events`, `food_days`, `places`, `scores`, `form_labels`, `score_corrections`, `session_conflicts` | own + "coach reads …" through `is_my_client` (`schema.sql:142-164,285-287,423-425`) | No |
| `rehab_records` | own; coach only when `shared_with = auth.uid()` **and** still the client's coach (`schema.sql:505,507`) | No. A previous coach loses access on a coach change (`schema.sql:247-249`) |
| `chats`, `messages` | client reads own; coach reads and writes for own clients (`schema.sql:168-174,370-381`) | No |
| `coach_plans`, `coach_habits`, `coach_programs`, `coach_correctives`, `coach_bloodplan`, `coach_brain`, `assistant_off` | coach writes for own clients; client reads own | No |
| `menu_submissions`; `shared_places` | client and coach (`schema.sql:529-535`); anyone reads shared (`:553`) | Shared places are public by design, including to signed-out callers |
| `push_subs`, `session_archive`, `usage_*`, `lifecycle_events`, `review_acks` | own (coach reads review acks only) | No |
| `perf_*` | club staff and the athlete (`migrations/20261210_perflab.sql:103-171`) | Staff see their own club |
| `rewards`, `prize_offers`, audits, `board_members` | coach reads own; member reads own | No |
| `run_*`, `shared_runs` | own, followers and club mates (`migrations/20261210_hybrid_runs.sql:169-191`) | See H1 |

Clients cannot change their own `role`, `coach_id` or `invite_code` (`protect_profile` trigger, `schema.sql:124-136`).

### Holes found (proposed SQL is in "Needs QK"; none was applied)

- **H1. Shared runs can be read by any signed-in user who follows the runner or joins the same club, and both are
  self-service.** `can_see_run` (`migrations/20261210_hybrid_runs.sql:77-82`) allows a follower; "own follows"
  (`:169`) lets anyone create a follow with no approval by the person followed. Route and time of a run can show where
  someone lives. Applies only if that migration is installed.
- **H2. "Delete my account" does not delete everything.** `delete_my_account` (`schema.sql:622-627`) deletes the
  `auth.users` row and relies on cascades. `perf_athletes.user_id` is `on delete set null`
  (`migrations/20261210_perflab.sql:30`), so the athlete's name, date of birth, tests and released reports stay with
  the club. `rewards.confirmed_by` (`migrations/20261215_awards.sql:15`) and `score_corrections.reviewed_by`
  (`migrations/20261219_closed_period_scores.sql:42`) reference `profiles` with no `on delete` rule, so deleting a
  **coach** account that confirmed a reward would be refused by the database. `join_attempts` and the audit tables
  keep rows *(read-through)*. The policy (`privacy.html:82`) says deletion removes "everything stored with it".
- **H3. A coach reads every column of a client's profile, and a client cannot leave a coach.** There is no
  "leave coach" function; the only ways out are joining another coach or deleting the account. On a coach change the
  new coach immediately reads `blood_plan`, `family_share`, `care` and `perf` that were shared while the previous coach
  was connected (rehab records are the one thing cleared, `schema.sql:247-249`).
- **M4. `join_coach` can be called without signing in, and the hourly limit then never triggers.**
  `schema.sql:222-253`: only `grant … to authenticated`, no `revoke … from public, anon`. Postgres lets everyone
  execute a function unless that is revoked. With no user id the attempt counter (`where uid = auth.uid()`) is always
  zero, so coach invite codes can be guessed without limit; a hit returns the coach's name. `schema.sql` has 12
  `revoke` statements in all, so other functions may be open in the same way *(read-through)*.
- **M5. Running `schema.sql` again undoes later protections** where a migration replaced a policy or function that
  `schema.sql` also defines (for example the two "coach reads sessions" policies, `schema.sql:144` and
  `migrations/20261219_session_sync.sql:60`) *(read-through)*.
- Lower: age is self-declared and client-writable (`profiles.age`); default name is the first part of the email
  address; `session_archive` has no purge; chats and messages cannot be deleted one by one; `shared_places.approved_by`
  is readable by anyone *(all read-through)*.

No test pins these policy texts beyond the ones that already exist (`tests/review-coach-2.test.mjs:101-105`,
`tests/rehab-traceability.test.mjs:14`, `tests/family-share.test.mjs:103`, `tests/coachinbox.test.mjs:73-75`). No new
pinning test was added: pinning text that is about to be changed by the proposed SQL would only get in the way.
`tests/rls.sql` and `tests/perflab-rls.sql` exist and need a Postgres to run; they were not run.

---

## 6. What was fixed on this branch (failing test first, then the smallest change)

| # | Fault | Fix | Test |
|---|---|---|---|
| 1 | Check-in rows uploaded the whole stored object (`data: c`). Today that is only `{at}`, but anything a later version kept beside it would have gone to the coach unnoticed | send `{ at }` only (`js/sync.js:281-283`) | `tests/privacy-payloads.test.mjs` |
| 2 | Coach page printed client-written values from shared rehab records, the symptom diary and menu calories without escaping; weekly goal and fault counts could be text from client-written JSON. A client could put markup on the coach's screen (the page's policy stops scripts, not fake forms or links) | `esc()` on every value (`js/coach-rehab.js`), on the calories box (`js/coach-menus.js:61`); numbers forced to numbers (`js/dash.js:53,66`) | `tests/coach-escape.test.mjs` (8) |
| 3 | A crafted backup file or stored copy with a `__proto__` key changed every object in the app when restored or merged ("prototype pollution") | `safeParse` drops the key at every depth; the in-place merge skips it and reads own values only (`js/store.js:38-43,190-196`); restore uses it (`js/app.js:5215`) | `tests/store-merge.test.mjs` (+4, 40 in all) |
| 4 | Spoken words (voice food logging, voice notes) and measured leg lengths were written to the device log | log the length and language only (`js/listen.js:37,47`); log the event only (`js/app.js:2418`) | `tests/privacy-logs.test.mjs` (6): reads all 212 console calls |
| 5 | "Delete all my data" did not name `shred_rehab_imaging`: on a browser without `indexedDB.databases()` the rehab scan pictures survived | added to the list (`js/app.js:5181`) | `tests/owner-inventory.test.mjs` (+2, 11 in all); browser test C |
| 6 | The backup file left out personal records the app keeps outside its state (Performance Lab athletes, pulse readings, tracker comparison log, food photo answers, sign-up draft), although "Delete all my data" removes them and the owner check counts them | `exportOutside` / `restoreOutside` in `js/owner.js`, used by backup and restore (`js/app.js:5158,5216,5221`). Restore accepts only inventory keys and only text, so a crafted file cannot set a switch or the app lock | `tests/privacy-export.test.mjs` (14); browser test B |
| 7 | The backup file contained the sign-in tokens (`S.cloud.session`): anyone holding the file could act as the account | tokens left out (`js/app.js:5158`). **Behaviour change:** after restoring a backup the person signs in again | `tests/privacy-export.test.mjs`; browser test B |

Also: `.gitignore` now covers `.DS_Store`, `.env.*`, `*.p8`, `*.p12`, `*.pem`, `*.key`, `*.mobileprovision`,
`*.keystore`, `*.jks` (no tracked file matched).

Not changed: rehab rules, layouts, the service worker, the cache version.

---

## 7. What the tests now prove

New on this branch (6 files, 115 checks, plus 6 checks added to two existing files):

| Rule from the brief | Test | Checks | What it proves |
|---|---|---|---|
| (a) sensitive fields never in an upload unless their own switch is on | `tests/privacy-payloads.test.mjs` | 45 | A member with a marked record in every personal key; all requests of a full `pushAll` read back. Eleven "never" categories absent; ferritin and raw blood values absent with the switch on or off; each of bloods, low-mood, "share with my coach" opens only its own category; nothing sent when signed out; the tables and `profiles` columns written are a pinned list |
| (b) nothing sensitive in the console or an analytics object | `tests/privacy-logs.test.mjs`; console capture inside the payload test | 6 + 2 | Static read of all 212 console calls: none logs the app state, a personal key or spoken words; no analytics or crash SDK is referenced; the error log file makes no network call. **Limit:** it reads source text; it does not run every screen |
| (c) leaderboard payloads carry only what they need | `tests/privacy-payloads.test.mjs` (section 4) | 6 of the 45 | score rows: 8 allowed fields; parts are numbers, never the mind part; board profile update: nickname, hidden, last training day; a member who has not joined is sent as hidden. Existing: `tests/board-privacy.test.mjs` (23) |
| (d) delete clears every inventory key and every database | `tests/owner-inventory.test.mjs` (+2); `tests/privacy-delete-export.cjs` part C | 11; 7 of 23 | Every personal database is deleted by name; in Chromium with `indexedDB.databases()` removed, no marked record is left in localStorage, sessionStorage, Cache Storage or any of 7 databases |
| (e) a second account sees nothing of the first | `tests/privacy-delete-export.cjs` part D; existing `tests/owner-refusal.cjs`, `tests/owner-guard.test.mjs` (58), `tests/consent-account.test.mjs` (64) | 5 of 23 | While the first person's records are on the phone the second account is refused (existing test). After the delete the second account connects, and nothing of the first is in storage, on screen or in any request |
| (f) export holds everything in the inventory and nothing from another account | `tests/privacy-export.test.mjs`; `tests/privacy-delete-export.cjs` part B | 14; 7 of 23 | All 51 keys of the stored state are in the downloaded file as stored; records kept outside the state are in it; Apple Health readings, tokens, the app lock and switches are not. **Not in the file:** photos and the Cycle store (section 8) |
| (g) under-18 rules at the gates | `tests/privacy-minor-gates.test.mjs`; existing `tests/aigate.test.mjs` (37), `tests/perflab.test.mjs` (65), `tests/deep.test.mjs` (62) | 19 | Lab and Deep analysis: refused at 16 without a named parent, allowed with one, refused with age unknown; a parent's agreement in the Lab does not open other AI features; the 3D server is adults only; every file that names an AI endpoint has an age gate (one sender is gated at its single caller) |
| injection | `tests/coach-escape.test.mjs`; `tests/store-merge.test.mjs` (+4) | 8; 40 | see section 6, rows 2 and 3 |

Run results are in the hand-back report for this branch (unit: every command in `test:unit`; browser: the new test
and five existing ones through the shared runner).

---

## 8. Still open (code could close these; not done here)

1. **`index.html` has no Content-Security-Policy.** Not added, because a wrong policy breaks the app on the phone
   (camera models, WebAssembly, workers, the native wrapper) and that cannot be tested from here. Proposed, to try on
   a test build first:
   `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob: https://everyayah.com https://verses.quran.com https://verses.quran.foundation; worker-src 'self' blob:; connect-src 'self' https://<project>.supabase.co https://api.open-meteo.com https://world.openfoodfacts.org https://<deep-host>.modal.run https://everyayah.com https://verses.quran.com; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'`.
   There are no inline scripts or `on…=` handlers in `index.html` *(read-through)*, so `script-src 'self'` should hold.
2. **`window.__shred = { S, CONFIG, … }` is set in every build** (`js/app.js` near line 7670 *(read-through)*; several
   browser tests use it). Any script that ran in the page could read the whole state. With no third-party script
   loaded this adds little today; it should be test-only once a policy is in place.
3. **Photos and the Cycle store are not in the backup file.** Cycle has its own export; progress, skin, hair, scalp
   and rehab scan pictures have none. "Export everything" is a feature, not a fix: listed for QK.
4. **Restore accepts any JSON with a `sessions` list** (`js/app.js:5216`). The `__proto__` hole is closed; there is
   still no check of shapes or sizes, and a backup made before this branch still carries tokens.
5. **Other escaping gaps** *(read-through, not fixed)*: assistant name printed raw (`js/chatui.js:142,164`); JSON
   placed in single-quoted attributes (`js/food.js:1333,1336`, `js/foodplus-ui.js:123`); an image source from stored
   text (`js/hybrid-ui.js:308`). Each module has its own `esc`; some do not escape `'`. About 190 `innerHTML` writes in
   `js/app.js` were not traced one by one.
6. **For the service-worker owner:** a push message's `url` is opened without checking it is the app's own
   (`sw.js:598-611` *(read-through)*).
7. **For the design owner:** the in-app coach-connect note should list what section 4 item 7 lists, once QK decides.
8. **Calls to three server functions that are not in the repo** (`food-voice-parse`, `food-menu`, `food-label`).
9. **The app state in localStorage is not encrypted.** Only the Cycle store is. On iPhone the app's storage is
   protected by the phone's own lock; in a browser it is readable by anything with access to the profile.

---

## 9. Not verified

- **The real server.** No request was made to the real Supabase project. Whether its policies, functions and grants
  match the SQL files, whether every migration was applied, and in what order, is unknown.
- **The iPhone app.** Not built, not installed. WKWebView storage, the Keychain, what the native log keeps, and
  whether `privacy.html` is in the bundle were not looked at on a device.
- **Backups.** Not checked on a device. The note on file (`~/business/learnings.md`, 2026-12 entries on HealthKit)
  says normal app storage, including the web view's databases, is in the iPhone's iCloud backup by default, so a copy
  can outlive "Delete all my data" until the next backup replaces it. The policy says so (`privacy.html:82`). Apple's
  review rule 5.1.3(ii) bars storing personal health information in iCloud: whether the app's storage should be marked
  "do not back up" is a question for the native build (open).
- **The Modal service and the food server in production**: what they keep, for how long, and their logs.
- **Postgres tests** (`tests/rls.sql`, `tests/perflab-rls.sql`) were not run.
- **Console check is static.** It reads call sites; a value passed through a variable with an innocent name would
  not be caught.
- Lines marked *(read-through)* come from the helper read-throughs and were not re-opened by the author.

---

## 10. Needs QK

**Decisions (each changes code or text once made)**

1. Deep analysis: keep it on? If yes, the policy and `index.html:1316` must say that video is uploaded, to whom and
   where, and for under-18s on what basis. If not decided, switch `js/deep-config.js:3` off until it is.
2. Daily check-in answers to the coach (item 3 above): stop sending the stress answer, or say it is sent.
3. Blood plan sharing: on unless switched off (today), or asked once and off until answered.
4. What a coach should see of a client's profile, and whether a member can leave a coach without deleting the account.
5. Weather: name Open-Meteo in the policy, or drop the feature.
6. Minimum age, and the under-18 rule for connecting to a coach (the policy has a blank; the code's rule is
   "Performance Lab with a parent's agreement, other AI adults only").
7. Retention: how long the server keeps data after last use; whether `session_archive`, chats and messages are purged.
8. "Export everything" including photos and Cycle: wanted?
9. Restoring a backup now needs a fresh sign-in (section 6, row 7). Say if the old behaviour is wanted back.

**Legal and regulatory (a lawyer, not code)**

10. Review the finished policy against the UAE rules for health data. Note already on file
    (`~/business/learnings.md`): health data in the UAE sits under Federal Law No. 2 of 2019 (ICT in health fields)
    rather than the general data law, and that law restricts storing or moving health data outside the UAE. Mumbai
    hosting, Google Gemini and Modal in the United States are all outside the UAE. Free zones (DIFC, ADGM) and Dubai
    Health Authority rules differ again.
11. Pakistan: the rules for members there were not researched for this page. A lawyer should state the current
    position before the app is offered there.
12. A data-processing agreement with each processor: Supabase, Google (Gemini), Modal, and Apple where relevant.
13. Children's data: Performance Lab stores under-18s' names and dates of birth with a parent's typed name as the
    record of agreement. Whether a typed name is enough, and how a parent withdraws, needs advice.
14. A breach plan: who is told, within what time, and who decides.
15. D-013 (is Shred Rehab a medical device) stays open; this work does not settle it. If it is, the data map above
    and the proven tests are inputs to the technical file.
16. Fill the blanks in `privacy.html` (`:25-26,44,47,68,72,74`).

**Proposed SQL (not run, not applied; to be reviewed and tested on a copy first)**

```sql
-- M4: only signed-in users may try a coach code
revoke execute on function public.join_coach(text) from public, anon;
-- and inside the function, first line:  if auth.uid() is null then raise exception 'not signed in'; end if;

-- H2: account deletion removes Performance Lab rows and no longer blocks on coach references
--   (decide first: should a club keep an athlete's tests after the athlete deletes their account?)
alter table public.perf_athletes drop constraint perf_athletes_user_id_fkey,
  add constraint perf_athletes_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade;
alter table public.rewards drop constraint rewards_confirmed_by_fkey,
  add constraint rewards_confirmed_by_fkey foreign key (confirmed_by) references public.profiles (id) on delete set null;
alter table public.score_corrections drop constraint score_corrections_reviewed_by_fkey,
  add constraint score_corrections_reviewed_by_fkey foreign key (reviewed_by) references public.profiles (id) on delete set null;
-- (constraint names are the Postgres defaults; check the real names with \d before running)

-- H3: leave a coach without deleting the account; clear what was shared for that coach
create or replace function public.leave_coach() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from public.rehab_records where client_id = auth.uid();
  delete from public.coach_plans where client_id = auth.uid();
  update public.profiles set coach_id = null, blood_plan = null, family_share = null, review_request = null, care = null, perf = null
    where id = auth.uid();
end $$;
revoke execute on function public.leave_coach() from public, anon;
grant execute on function public.leave_coach() to authenticated;
-- (protect_profile blocks a client changing coach_id directly; this function must be allowed through it the same
--  way join_coach is. The same column clearing belongs in join_coach when the coach changes.)

-- H1: a follow needs the runner's approval before it opens their runs
alter table public.run_follows add column if not exists accepted_at timestamptz;
-- and in can_see_run: … where follower = auth.uid() and followee = owner and accepted_at is not null
```
