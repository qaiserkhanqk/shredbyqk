# Follow-up brief (19 Dec 2026): founder report

Written 20 Dec 2026. Branch `claude/followup-1219`, local only. Nothing was pushed, deployed, migrated on a live server or
sent to anyone. Every figure below comes from a run on this Mac; where something did not run, it says so.

Area reports, with full before/after tables and reproductions:
[owner](owner.md) · [workout sync](workout-sync.md) · [rehab](rehab.md) · [messages](messages.md) ·
[nutrition](nutrition.md) · [acquisition](acquisition.md) · [lifecycle and time zones](lifecycle.md) · [study](study.md)

## 1. Starting point

- Branch `claude/final-brief`, commit **74e95c67** (the version pushed to GitHub for the Codex review), cache **v306**.
- Ending: commit **a094c331** on `claude/followup-1219`, cache **v307**. 36 commits (not counting merges), 93 files.

## 2. Already resolved (checked, not rebuilt)

Each was tested against 74e95c67 before any change, and stays covered by a test:
- Several workouts on one day were already counted once each (workout sync, test 4).
- Repeated rehab review submits did not duplicate; failure during delivery kept the request waiting (rehab R2–R3).
- Opening the app never counted as progress; the maintenance choice already survived reloads and a second phone
  (lifecycle L2, L5).
- A double-tapped Continue or safety answer already recorded once (acquisition).

## 3. Newly fixed

| Area | What was wrong | Now |
|---|---|---|
| Ownership (Phase 1) | A shared phone holding only rehab, photos or other records outside the profile looked "empty", so a second account could sign in over it; a sync or a delayed answer could finish for the account that had just signed out | Every record the app keeps counts (a test scans the code for every stored key: 169 keys, 94 stores). Answers that arrive after an account change are dropped. Sign-out stops sync, messages and speech |
| Workout sync (Phase 2) | Undo, edits, back-dated sets and late Apple Watch records never reached the coach; an edit lost to a dropped connection was lost for good | A per-set ledger with revisions and deletions; nothing is marked sent until the server confirms |
| Rehab (Phase 3) | A request edited while the older wording uploaded was marked sent with the old text; a reply after an account change counted | Requests carry revisions; the status line says exactly what the server has |
| Coach messages (Phase 4) | "Read" was recorded when the phone fetched a message; pop-ups and speech ran with the app in the background; private text was read aloud by default; no list to find a message again | "Delivered" and "read" are separate; read only when the member marks it; a message list in Me › Your coach; speech says "New message from QK" unless the member opts in |
| Nutrition (Phase 5) | The coach card averaged days the client marked incomplete, printed "(0%)" for missing data, and counted deleted entries | One definition of a complete day, used by the app and the coach card |
| Acquisition (Phase 6) | One "Build my plan" tap recorded two routes; a returning referral wiped an earlier "yes" to consent; the link preview wrote data | One decision, one event; consent is never undone by an unticked box; the preview is read-only |
| Lifecycle (Phase 7) | A background sync counted as "opened the app"; paused clients still got inactivity outreach; an old Finish overrode a newer goal | Fixed, and the 100,000-scenario journey suite found one more instance ("Did you train?" after Finish), fixed on the journey branch |
| Time zones (Phase 8) | Leaderboard rows used the phone's day, not the community's | Rows use the community clock |
| Study (Phase 10) | The study could not see any of these failure types | 15 new probe families; evaluator 2.2.0 |

## 4. Files

New: `js/setsync.js`, `js/coachinbox.js`, `js/confirm.js`, `js/fooddays.js`, `js/coach-food.js`,
`tools/study100k/followup.mjs`, two migrations and their rollbacks (§12). Main changes in `js/app.js`, `js/owner.js`,
`js/usage.js`, `js/leaderboard.js`, `coach.html`. Full lists are in each area report.

## 5. Before and after

Each area report has a table: finding, reproduced or not, before, fix, after, and the test that proves it. Every
fix had a failing test first.

## 6. Test counts

| Suite | Asia/Dubai | Asia/Karachi |
|---|---|---|
| Logic (`test:unit`) | **490 of 490** | 488 of 490: the 2 left are study tests that run only in Dubai time by design (they pass there) |
| Screens (`test:e2e`, full run) | 131 of 132 | 128 of 132 |
| The failures, rerun alone | gut guide: passes | Mind recent changes: passes. Copy lunch: passes. Rehab emergency card: **the app was right** (Pakistan time shows Rescue 1122), and the test accepted only UAE numbers. Test fixed (a094c331), now passes in both zones. Light-week check (e2e.cjs): the timeout was the machine being busy. Rerun alone in Pakistan time, **all 374 checks pass** (20 Dec 2026). |

The screen failures that passed alone came from load: browser suites from two branches ran side by side on an
8-core Mac. The copy-lunch check also depends on the clock (which meal slot "now" is).

## 7. Outstanding failures

None that reproduces on its own, apart from any the pending rerun in §6 shows.

## 8. Simulation (100,000 people, 365 days, paired)

Run in full: central set, seed 20261217, 100,000 people each on the old (74e95c67) and new build. 0 app exceptions in
either. The pair is deterministic: the old build's checksum matches its earlier run.

| Defect family | Old | New |
|---|---:|---:|
| History not synced (HIST) | 20,001 | 0 |
| Deletions not delivered (DEL) | 13,921 | 0 |
| Watch records skipped (WEAR) | 20,006 | 0 |
| Nutrition miscounted (NUTR) | 14,946 | 0 |
| Physio request wording (PHYS) | 20,119 | 0 |
| Sharing consent (SHARE) | 11,921 | 0 |
| Account ownership (ACCT) | 15,084 | 0 |
| Message receipts (MSG) | 13,476 | 0 |
| Acknowledgements (ACK) | 20,057 | 0 |
| Onboarding events (ONB) | 10,066 | 0 |
| Interrupted work (INT) | 8,259 | 0 |
| Graduates returning (GRAD) | 20,119 | 10,054: a definition QK needs to settle, not a defect |

Calendar, feedback and exit families: 0 in both builds. Outcome classes (activation, retention, goals) are identical
between the two builds, as they should be for a reliability fix. Two server functions do not exist on the stand-in
server, so the study measured the older-server path for them; the new-server path is covered by the database tests.
These are synthetic people: the study shows the code behaves, not that real clients will stay.

## 9. Acquisition funnel

One exposure, landing, route and consent decision per real choice, deduplicated by a decision id, including on reload
and returning links. Events are kept on the phone only in this build; nothing is uploaded. Not checked with two real
accounts on a phone.

## 10. Retention and maintenance

- "Opened the app" now means opened, not synced.
- A chosen pause or Finish stops inactivity outreach.
- A newer goal ends an old Finish.
- Maintenance stays chosen.

Open item: a Pakistan community would still be scored on Dubai days. No Karachi community exists today, but one
needs a community time-zone setting before it launches.

## 11. Satisfaction measurement

- Message read receipts are now true: read means the member marked it.
- Feedback "no" answers are kept, not overwritten.
- The confirmation-style experiment is built but switched off, with its analysis plan written down first
  ([lifecycle](lifecycle.md)).

No real satisfaction data exists yet.

## 12. Privacy, consent and migrations

- Consent cannot be undone by accident.
- Spoken messages are private by default.
- Refusal text never names the other account.
- **Still open:** the food-photo and AI-food consent switches belong to the phone, not the account, so they carry over
  to the next person who signs in on it. This needs QK's decision.

| Migration | What | Applied? | Rollback |
|---|---|---|---|
| `20261219_session_sync.sql` | Set revisions, a deletion marker, a conflict table, the `sync_sets` function | **No.** Tested on a local copy of Postgres | `rollback/20261219_session_sync_down.sql`. It removes deleted sets for good, so export first |
| `20261219_message_delivery.sql` | A `delivered_at` column and its update grant | **No** | `rollback/20261219_message_delivery_down.sql` |

Until they are applied the app uses its older-server path. Run every migration again after `schema.sql`, or the
"delivered" grant is lost. The app then fails safe: no false receipts.

## 13. Phone checks still needed

On a real iPhone, with test accounts:
- Two accounts on one phone: refusal, sign-out during a sync, and the storage probe inside the app shell.
- Undo and edit of a set reaching the coach after the session migration.
- A late Apple Watch workout.
- Message list and pop-up with VoiceOver.
- App backgrounding while a message is due.
- Rehab review request and its status line.

## 14. Launch blockers

1. Apply both migrations on a **test** Supabase project and run the phone checks in §13.
2. QK decisions:
   - Do graduates who train again count as returning?
   - Should consent switches be per account?
   - Can an "I didn't log everything" day still earn a leaderboard food day?
   - Should ending a rehab programme stop sharing it?
   - Should the coach be able to acknowledge a physio review request? (This needs a migration.)
   - May broadcast text show on a lock screen?
   - How should sets deleted on older app versions be cleaned up?
3. A community time-zone setting before any non-Dubai community.

## 15. Readiness

- **Internal testing (QK and test accounts): ready**, once the migrations are on a test project.
- **Controlled pilot (a handful of real clients): not yet.** First the phone checks in §13 and the QK decisions in §14,
  above all per-account consent on shared phones.
- **Public release: no.** It needs the pilot's evidence, the clinical sign-offs already on record, and the regulatory
  work QK is doing.
