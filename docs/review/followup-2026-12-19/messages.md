# Follow-up 19 Dec 2026 — Phase 4: coach message delivery and satisfaction feedback

Branch `claude/fu-msgs`, from `74e95c67` (claude/final-brief, sw.js CACHE v306). Nothing deployed, nothing applied to
Supabase, no real client data. All tests use synthetic accounts and a fake server.

## What was wrong (reproduced before any change)

On 74e95c67, `syncNow()` in js/app.js fetched unread coach messages, scheduled a spoken line and a pop-up for each
(1.5 s, then every 6 s) and **sent `read_at` for all of them straight after the fetch**. So:

- the coach dashboard said "read" for messages nobody had seen (app in the background, closed, or signed out before
  the timers fired);
- a message fetched and then lost (app closed before the pop-up) could never be found again: there was no list;
- the full text (which can be private: injury, bloods) was spoken aloud by default and shown in the voice caption,
  even with the voice muted (the caption carried the text);
- the timers were never cancelled: after sign-out or an account change the previous person's message still popped up
  and was spoken.

`tests/coach-msgs.cjs` on 74e95c67: 11 of the first 14 checks failed, then it stopped (no list to click). Saved output
of that run: "read receipt sent on fetch", "spoken and popped up in the background", "nothing kept to read later".

Feedback recheck ("Was this useful?"): tapping "Not really" saved nothing until "Send" was pressed (leaving the screen
lost the negative answer), and the global "Don't ask me optional questions" setting did not apply to this question.
`tests/feedback-ui.cjs` and `tests/usage.test.mjs` failed on both before the fix.

## Findings

| Finding | Reproduced? | Before | Fix | After | Test |
|---|---|---|---|---|---|
| Read receipt sent on fetch | Yes | `read_at` set for both messages right after the GET | `read_at` only from "Mark as read" (`sendReadReceipts`); fetch sends `delivered_at` | server has `delivered_at`, `read_at` null until the member acts | tests/coach-msgs.cjs §1, §3; tests/coachinbox.test.mjs; tests/cloud-e2e.cjs |
| Scheduled pop-up/speech counted as seen | Yes | text spoken + toasted while `document.hidden` | pop-up only while the app is in front; `shownAt` recorded when it is actually put on screen | nothing shown in the background; shown on return | coach-msgs §1 |
| No way to find a message again | Yes | none | Me › Your coach › "Messages from your coach": unread and earlier messages, newest first, offline, unread count, Mark as read (each, or all); Home button "N new messages from QK" (count only) | listed, readable offline | coach-msgs §3, §4, §11 |
| Private text read aloud by default; caption showed it with sound off | Yes | `say("Message from QK. <text>")` always | default: "New message from QK." only; full text only if the member ticks "Read the whole message aloud"; sound off = nothing spoken | as described | coach-msgs §2, §9, §10 |
| Notification preference | n/a (no setting existed) | always popped up | "Show new messages as a pop-up" (on by default); off = no pop-up, message waits in the list, Home shows the count | | coach-msgs §11 |
| Timers/speech not cancelled on sign-out or account change | Yes | old account's message shown after sign-out | `cancelCoachMsgs()` (timers, a generation counter, `hush('coachmsg_')` in js/coach.js for queued/playing speech) on sign-out, sign-in, refused sign-in, session expiry (401) and account deletion; stored messages removed; every async step re-checks the account before applying | nothing of the old account shown or spoken | coach-msgs §7, §8 |
| Duplicate delivery | Partly (same rows return until read) | each sync re-toasted and re-spoke | stored once by id; popped up at most once | | coach-msgs §6; coachinbox.test |
| Delayed / failed server acknowledgement | n/a before | | receipt stays queued on the phone (`readAt` without `ackAt`), retried every sync; dashboard says "Read" only after the server took it | | coach-msgs §5 |
| Coach dashboard wording | Yes | "· read" whenever `read_at` was set (set on fetch); "QK says it when they open the app" | `coachStatus()`: "Sent, not on their phone yet" / "Delivered, not read yet" / "Read"; old server without the column: "Sent, not read yet"; send wording and the broadcast note no longer promise speech or a notification the member may have turned off | | cloud-e2e (coach page checks); coachinbox.test |
| Old server without `delivered_at` | n/a | | `Cloud.delivered()` detects 400/403 once and stops asking | messages still received and shown; no false receipt | coach-msgs §12; coachinbox.test |
| Feedback: "Not really" lost if the member left before Send | Yes | `answers: []` after leaving | saved on the tap; reason and note added to the same answer (`refine`) | one answer, reason optional | feedback-ui.cjs; usage.test.mjs |
| Feedback ignored "Don't ask me optional questions" | Yes | asked anyway | `canAsk` uses js/askbudget.js: askNone, muted topic `feedback`, "just listen" today, day one, one optional question a day; logged when shown | not asked | feedback-ui.cjs; usage.test.mjs |
| Feedback: positive answer persists at once | Already fixed | | | still passes | feedback-ui.cjs |

Screen reader: axe (WCAG 2 A/AA) on "Your coach" with two messages: 0 violations. Keyboard: Tab from the card's
heading reaches each message's "Mark as read" button newest first; each button's name says which message
("Mark as read: Physio reminder, Remember your knee check…"); after marking, focus moves to the next unread message or
the list heading. The list is a `<section>` with a heading and a `<ul>`. Not checked with VoiceOver on a real phone.

## Files changed

- js/coachinbox.js (new; added to sw.js SHELL): the four states, dedupe, per-account storage, coach wording.
- js/app.js: message part of `syncNow`, presentation, cancellation, the list and its two choices, Home count button.
  Hooks in the sign-in, sign-out, delete-account and 401 paths only.
- js/sync.js: message functions only (`markRead` comment, new `delivered`).
- js/coach.js: `hush(prefix)` and tracking of delayed lines so they can be dropped.
- index.html (list markup in #coachLink, #coachMsgHome on Home), css/styles.css (`.ci-*`).
- js/coach-page.js, js/coach-extra.js, coach.html: dashboard wording.
- js/usage.js, js/feedback-ui.js: feedback recheck.
- supabase/migrations/20261219_message_delivery.sql + rollback/20261219_message_delivery_down.sql.
- SCIENCE.md (delivery paragraph). Tests: tests/coach-msgs.cjs (new), tests/coachinbox.test.mjs (new),
  tests/cloud-e2e.cjs, tests/feedback-ui.cjs, tests/usage.test.mjs; package.json lists the new files.

Changed assertions (deliberate, dated 19 Dec 2026 in the files): cloud-e2e "QK reads the coach's message out" and
"server: message marked read" now check the pop-up, `delivered_at` without `read_at`, "Delivered, not read yet" on the
dashboard, then "Read" after Mark as read. feedback-ui: the member has already answered today's Home question, because
"Was this useful?" now shares the one-optional-question-a-day allowance.

## Migration and rollback

`20261219_message_delivery.sql`: `alter table messages add column if not exists delivered_at timestamptz` and the
column grant `update (read_at, delivered_at)`. Additive, safe to re-run. NOT applied. Not run on PGlite or a real
Supabase project in this change (PGlite is not installed here); checked only by file shape (coachinbox.test) and the
app against a fake server. Rollback file restores the `read_at`-only grant and keeps the column (drop line commented).

Order matters: `schema.sql`'s last block re-grants `update (read_at)` only, so re-running schema.sql without the
migrations afterwards removes the `delivered_at` grant. The app then gets "permission denied", stops sending
"delivered", and the dashboard says "Sent, not read yet". No error, no false receipt. (The supabase README already
says to re-run every migration after schema.sql.)

Phones on older app versions still send `read_at` on fetch. For them "Read" on the dashboard still means "fetched".
Nothing on the server can tell the two apart; it resolves as phones update. [J]

## Not done / not verified

- Real iPhone: VoiceOver reading of the list, the pop-up (`role=status` toast) and the Home count; real background
  behaviour of WKWebView (the test drives `document.hidden`; iOS may freeze timers instead, which this design
  tolerates because nothing is marked until it is on screen). Needs a phone.
- The phone notification for broadcasts (tools/push-checkins.mjs, server job) is unchanged: it still sends the title
  and text of broadcasts to phones that allowed notifications. Whether broadcast text may appear on a lock screen is
  QK's call; cheers and nudges are not pushed.
- "Message QK" chat (js/chatui.js) marks coach replies read when the chat panel is open and loads; that is on screen,
  so it was left as is.
- js/owner.js `hasData` does not count `S.coachInbox` as personal history; Phase 1 owns that file. The inbox carries
  its own account id and is never shown to another account, and is removed on sign-out, so this is safe either way.
- Demo mode (no server, the dashboard's "send to this phone"): same voice/pop-up choices; it still has no list.

## Needs QK

- Apply `20261219_message_delivery.sql` (then nothing else changes for old phones).
- Decide whether broadcast text should keep going to lock-screen notifications.
- [J] choices to confirm: 60 newest read messages kept on the phone (unread never dropped); pop-up on by default;
  full text read aloud off by default (only "New message from QK." is spoken when the voice is on); "Was this useful?"
  takes part in the one-optional-question-a-day rule but keeps its own 14-day gap instead of the weekly experiment
  limit.

## Tests run (19 Dec 2026, this branch)

| Test | Asia/Dubai | Asia/Karachi |
|---|---|---|
| tests/coach-msgs.cjs (new, browser, axe + keyboard) | 36/36 | 36/36 |
| tests/coachinbox.test.mjs (new) | 38/38 | 38/38 |
| tests/cloud-e2e.cjs (changed assertions) | all pass | all pass |
| tests/feedback-ui.cjs (2 new checks) | 14/14 | 14/14 |
| tests/usage.test.mjs (new checks) | 27/27 | 27/27 |
| tests/e2e.cjs | 374 ok, all pass | 374 ok, all pass |
| tests/coach-loop.cjs | 19/19 | 19/19 |
| tests/coach-intel-milestone.cjs | 30/30 | 30/30 |
| master-brief, usage-privacy, sync, bmcoach, set-coach, syntax (.test.mjs) | all pass | all pass |

One earlier e2e.cjs run threw while other helpers were running browser tests on the same Mac at the same time; run
again alone it passed in both time zones. The full test:e2e list was not run (shared machine rule).
