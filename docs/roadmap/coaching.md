# Coaching: build-out (five-star roadmap, batch 1)

Written 22 Dec 2026. Branch `claude/5s-coaching`. Scope: the coach-and-client relationship, meaning the coach
dashboard (`coach.html` and its modules), messages, assigned plans, check-ins, and what the client sees from the coach.

Status in the roadmap's own words: **built out as far as code alone can go. Not "5/5".** The remaining gaps need a
server change, an outside account, or real clients, and are listed under "Needs QK".

The comparison below is from the publicly described feature sets of Everfit, TrueCoach and Trainerize as known to the
author in mid 2026. It was not re-checked against their sites today, and none of the three was used hands-on. Treat the
competitor columns as a guide to where the gaps are, not as a verified audit of those products.

## 1. What Shred already had (from reading the code)

- **How a client joins.** The client types the coach's invite code; `js/sync.js` calls the `join_coach` server function.
- **What leaves the phone.** Numbers only, never video. Cycle information is never sent to the coach (`cycle_flag` is
  null). The weekly numbers have stress and calm removed (`coachWeek`), and the score parts have the mind part removed
  (`coachParts`). Longevity (`S.lg`), bloods and mental-health detail are not in sync.
- **What the coach sees.** A client list with status, filters and search; per client: this week's sessions, form
  score, personal bests, repeated form faults, scores, readiness and load trends, jump and Combine results, food week,
  rehab share view, care summary (skips, sore areas, rough days, a pause the client chose).
- **What the coach can do.** One-tap messages and cheers with ready-made wording and delivered/read status; a chat
  with the assistant handing messages to the coach, and a per-client off switch; broadcast to groups; assign a
  programme from the app's library (one client at a time, the client starts it with one tap); assign habits; edit the
  diet plan, correctives, blood plan and day-brain; mark a support request as seen; mark a physio review request as
  received; leaderboard and prizes; squad and Performance Lab review; menu approval.
- **Two lists that say "look here".** An Alerts card (readiness, load, jump, check-ins, each against the client's own
  baseline) and a "Needs you today" card (up to six clients plus every support request).
- **A weekly summary per client** ("This week"), ranked, with the client's check-in notes.
- **Demo mode.** With no server configured the page shows six sample clients and "this phone".

## 2. Comparison

| Area | Everfit / TrueCoach / Trainerize | Shred before | Shred now |
|---|---|---|---|
| Client list, status, search | Yes | Has | Has, plus filter by the coach's own tags |
| Triage: "who needs me today" | Yes (dashboards, "needs attention", compliance) | Partly: two separate lists, rules not shown, no "done" | **Has**: one ranked list, one row per client, rules printed on the page, done for today |
| Messages, read status | Yes | Has | Has |
| Saved message templates | Yes | Partly: fixed wording only | **Has**: the coach saves their own, `{name}` filled per client |
| Private coach notes per client | Yes | Missing | **Has** (this browser only, with a backup file; see limits) |
| Client tags / groups | Yes | Partly: fixed groups by status | **Has**: free tags, filter, tick by tag |
| Assign a programme | Yes | Has: library programmes, one client at a time | Has |
| Programme templates | Yes | Partly: the library only | **Has**: named templates (programme + note) |
| Assign to several clients | Yes | Missing | **Has**: tick clients, one send, each row explains itself |
| Coach-written custom programmes | Yes (programme builder) | Missing | Missing: needs a server column (Needs QK 3) |
| Habit assignment | Yes | Has | Has |
| Weekly check-in summary | Yes | Has | Has |
| Check-in review tracking | Yes ("reviewed", coach comment) | Missing | **Has**: mark reviewed, private line, progress count, last four weeks |
| Custom check-in forms (coach writes the questions) | Yes | Missing | Missing: needs new tables (Needs QK 4) |
| Nutrition plan / food review | Yes | Has | Has |
| Form review from video | Yes (client uploads video) | Different: on-phone camera scores, numbers only, no video leaves the phone | Unchanged, by design |
| Progress photos for the coach | Yes | Missing | Missing: a privacy decision first (Needs QK 7) |
| Auto-messages / automations | Yes | Partly: alerts, no automatic sends | Unchanged, by choice: a person sends every message |
| Scheduling, bookings, calendar | Yes | Missing | Missing (Needs QK 2) |
| Payments, packages, invoices | Yes | Missing | Missing (Needs QK 1) |
| Several coaches, roles | Yes | Missing | Missing (Needs QK 6) |
| Notes shared across the coach's devices | Yes | n/a | Missing: needs a table (Needs QK 5); backup file meanwhile |
| Coach mobile app | Yes | Partly: the dashboard is a phone-width web page | Unchanged |
| Wearable links | Yes | Partly (Apple Health; WHOOP/Oura/Garmin open) | Unchanged, another department |

## 3. What was built

Everything works with the sample clients and with real synced clients. **Nothing new is uploaded from a client's
phone**: `js/sync.js` is untouched, and no cycle, blood, Longevity or mood-detail field is read.

### 3.1 Who needs me today (`js/coach-triage.js`, card `#cdTriage`)

One row per client, most urgent first, with the client's other reasons under "Also". The rules are printed on the page
under "How this list is ranked". In order:

1. Asked for support (cannot be ticked off; it clears when marked as seen)
2. A chat message the assistant handed to the coach
3. A physio review request not yet marked as received
4. Sore area reported, or 2 or more rough days in 7 [J]
5. Readiness below their own usual 3 days running (rule already in `js/coachperf.js`)
6. 2 or more planned sessions confirmed as skipped this week (existing `MISSED_MIN`)
7. Training load ratio above 1.5 (existing rule)
8. Jump height 10% under their last three (existing rule)
9. Form score down 10 points or more [J], or a form review waiting
10. Weekly Recovery score under 50 out of 100 [J], only if they synced in the last 3 days
11. Check-ins stopped (existing rule)
12. A programme sent 3 or more days ago and not started [J]
13. Joined, not started: say hello
14. No sync for 14 days or more (existing `QUIET_ASK_DAYS`): ask, do not assume they stopped
15. A personal best to cheer

[J] marks a threshold that is coaching judgement, not a published cut-off. The three new ones are Recovery under 50,
programme waiting 3 days, and form down 10 points. The others reuse thresholds already in the code. A client on a
pause they chose is listed only for rules 1 to 3. "Done for today" hides a row until tomorrow, or until something
more urgent appears. The older Alerts and "Needs you today" cards are unchanged and still on the page.

### 3.2 Private notes and tags (`js/coach-notes.js`, in the client's panel)

Add, edit, pin and delete notes; free tags per client; tags filter the client list. Stored in one browser key,
`qk_coach_desk`, one record per coach account (and a separate one for demo), so two coaches on one computer never see
each other's notes. Classified in `js/owner.js` as coach-side storage.

**Limits, stated on the page:** the notes live in that browser only. They are not on the server, so they do not follow
the coach to another device, and clearing the browser's data (or "Delete all my data" in the app on the same browser)
removes them. The "Your desk" card saves a backup file and merges one back in; an older backup never overwrites a
newer edit. A note can hold sensitive detail about a client, so the backup file should be kept somewhere only the
coach can open.

### 3.3 Weekly review round (`js/coach-review.js`, on the "This week" card)

Each client's weekly summary gets "Mark reviewed" and a private one-line decision. The card shows "2 of 7 reviewed
this week · 5 to go", moves reviewed clients to the end, and restarts each Monday. The last four weeks' counts are
kept; twelve weeks of marks are stored.

### 3.4 Templates and several clients at once (`js/coach-templates.js`, card `#cdBulk`)

- **Saved messages.** "Save this message as a template" under the message box; the client's first name becomes
  `{name}`. Saved messages appear beside the ready-made ones for the same kind of message.
- **Programme templates.** A name, a programme from the app's library, and the note that goes with it.
- **Send to several.** Tick clients (or "Everyone", or by tag), pick the programme, one send. It uses the same call
  that already sets one client's programme, once per client, and one failure does not stop the rest. A client is left
  out, with the reason beside their name, if they are already on that programme, if the same programme is already
  waiting for them, or if they are on a pause they chose or finished by choice.

### 3.5 Files

Added: `js/coach-triage.js`, `js/coach-notes.js`, `js/coach-templates.js`, `js/coach-review.js`, `js/coach-desk.js`,
`tests/coach-triage.test.mjs`, `tests/coach-notes.test.mjs`, `tests/coach-templates.test.mjs`,
`tests/coach-review.test.mjs`, `tests/coach-desk-ui.cjs`, this document.

Changed: `coach.html` (three cards, two nav links, a tag row, a review line), `js/coach-page.js` (8 lines: import,
tag filter, three render hooks, init), `js/coach-chat.js` (one exported reader of messages waiting for the coach),
`css/coach.css`, `js/owner.js` (new key classified), `sw.js` (five files added to the precache list; cache version
not changed), `package.json` (tests registered).

Not touched: `js/app.js`, `index.html`, `js/sync.js`, anything under `supabase/`.

## 4. Test results

Run on 22 Dec 2026, time zone Asia/Dubai. Unit tests: `NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/<name>`.
Browser tests: through the shared runner, one at a time.

New tests:

| Test | Result |
|---|---|
| `tests/coach-triage.test.mjs` | 44 of 44 pass |
| `tests/coach-notes.test.mjs` | 30 of 30 pass |
| `tests/coach-templates.test.mjs` | 23 of 23 pass |
| `tests/coach-review.test.mjs` | 16 of 16 pass |
| `tests/coach-desk-ui.cjs` (browser, demo mode, phone width) | 53 of 53 pass |

The browser test also checks that demo mode makes no request outside the page, that the client app's own saved data
holds none of the coach's notes, that a typed `<b>` in a note is shown as text, that nothing is wider than the phone
screen, and that the new buttons are at least 44 px tall.

Existing tests, re-run after the change:

| Test | Result |
|---|---|
| `syntax.test.mjs` | all 575 files parse |
| `owner-inventory.test.mjs` | 9 of 9 pass |
| `lg-privacy.test.mjs` | 55 pass, 0 fail |
| `sw.test.mjs` | all pass |
| `dash`, `care`, `sync`, `foodsync`, `painsync`, `healthsync` | all pass (these print no count) |
| `coachperf` 39, `coachinbox` 38, `coach-privacy` 9, `review-coach` 39, `setsync` 34, `scoresync` 17, `workoutsync` 20, `studio-coach` 42, `set-coach` 51 | all pass |
| `coach-intel-repro`, `coach-intel-stories`, `bmcoach` | all pass |
| Browser: `coach-perf-ui` 26, `ux-fold-ui` 21, `coach-awards-ui` 11, `studio-coach-ui` 54, `habits-ui` 26, `coach-msgs` 36, `coach-loop` 19, `reword-ui` 10, `rehab-share-ui` 14 | all pass |
| `review-coach-2.test.mjs` | **28 pass, 1 fails** |

The one failure ("older server without food_days.incomplete: days still sync without it") is in food sync, not in
coaching. It fails in exactly the same way on an untouched copy of the base commit (c9d523fe), so this work did not
cause it. It was left alone and is reported to the coordinator.

Not run: the whole `npm run test:unit` and `test:e2e` chains (only the suites above), and nothing against the real
server.

## 5. Still missing, and why

| Gap | Why it was not built |
|---|---|
| Payments, packages, invoices | Needs a payment provider account, prices and a server function |
| Scheduling and bookings | Needs a calendar service or new tables, and QK's working hours |
| Coach-written custom programmes | The client only understands programme ids from the library; custom content needs a server column and a client-side reader |
| Custom check-in forms | Needs new tables and new answers leaving the phone: a privacy decision, not just code |
| Notes on every device | Needs a server table |
| Several coaches with roles | Needs a server design |
| Progress photos for the coach | Images leaving the phone: a privacy decision first |
| Automatic messages | Left out on purpose: a person sends every message, and a paused client is never nudged |

Also not done: nothing was tried against the real server (by instruction), so the send-to-several path is proven in
demo mode and by unit tests only. With real clients it calls the existing `setProgram` once per client.

## 6. Needs QK

1. **Payments.** Choose a provider that pays out to a UAE (or Pakistan) business account; Stripe is available in the
   UAE, and local options exist. Decide the packages and prices (monthly coaching, a block of sessions, a one-off
   plan), the currency, and the refund terms. Then it needs: a provider account in QK's business name, a server
   function to create a checkout and to receive the provider's payment notices, and a `subscriptions` table. No part
   of this was built.
2. **Scheduling.** Decide whether sessions are booked in the app or in an outside calendar (Calendly and Google
   Calendar both have accounts on this computer but are not signed in for this work). Needs QK's available hours,
   session lengths and cancellation rule.
3. **Custom programmes (server change).** Proposed SQL, not run:
   ```sql
   alter table coach_programs add column if not exists program jsonb;  -- a coach-written programme; null = a library id
   ```
   plus a size limit and a reader in the client app that checks every exercise against the app's own exercise list
   before showing it.
4. **Custom check-in forms (server change and a privacy decision).** Proposed SQL, not run:
   ```sql
   create table coach_forms (
     id uuid primary key default gen_random_uuid(),
     coach_id uuid not null references auth.users(id) on delete cascade,
     title text not null check (char_length(title) <= 80),
     questions jsonb not null,
     created_at timestamptz not null default now()
   );
   create table coach_form_answers (
     form_id uuid not null references coach_forms(id) on delete cascade,
     client_id uuid not null references auth.users(id) on delete cascade,
     week date not null,
     answers jsonb not null,
     created_at timestamptz not null default now(),
     primary key (form_id, client_id, week)
   );
   alter table coach_forms enable row level security;
   alter table coach_form_answers enable row level security;
   -- coach reads and writes their own forms; a client reads the forms of their own coach;
   -- a client writes only their own answers; the coach reads answers only from their own clients.
   ```
   The policies must be written against the existing coach-client link in `profiles` and tested on the local test
   database first. QK must decide which questions are allowed, because free-text answers can carry health detail that
   today never leaves the phone.
5. **Notes on the server (optional).** Proposed SQL, not run:
   ```sql
   create table coach_notes (
     id uuid primary key default gen_random_uuid(),
     coach_id uuid not null references auth.users(id) on delete cascade,
     client_id uuid not null references auth.users(id) on delete cascade,
     body text not null check (char_length(body) <= 2000),
     pinned boolean not null default false,
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now()
   );
   alter table coach_notes enable row level security;
   create policy coach_notes_own on coach_notes for all
     using (coach_id = auth.uid()) with check (coach_id = auth.uid());
   -- no policy for clients: a client can never read a note about themselves through the app.
   ```
   QK should first decide whether private notes about clients belong on a server at all: under UAE data-protection
   law a client may be entitled to ask for what is held about them, and that would include these notes. Legal check
   needed before this ships.
6. **A second coach or a physio with their own login**: who sees which clients, and who may message them.
7. **Progress photos**: whether any image may leave the phone, with what consent, and never for under-18s without a
   parent's consent.
8. **A pilot with real clients.** Three to five clients for two weeks on the real server, to answer what tests
   cannot: is the "who needs me" order the order QK would choose, are the three [J] thresholds right (Recovery under
   50, programme waiting 3 days, form down 10 points), and does the weekly review round fit how QK works.
9. **A tidy-up decision.** The page now has three "look here" cards (the new list, Alerts, "Needs you today"). The
   new list covers the other two; QK can keep all three or ask for the two older ones to be folded away.
10. **Competitor check.** If the comparison table is to be shown to anyone outside, it should first be checked against
    the three products' current sites.
