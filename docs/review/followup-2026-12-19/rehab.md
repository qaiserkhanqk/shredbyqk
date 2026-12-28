# Follow-up 19 Dec 2026 — Phase 3: physio review requests and rehab sharing consent

Branch `claude/fu-rehab`, from `claude/followup-1219` at 74e95c67 (sw.js CACHE v306, not bumped here).
Regression test: `tests/rehab-delivery.test.mjs` (44 checks), added to `test:unit`. It was written and run against
the unchanged app first; the old behaviour is reproduced below, then the fix.

## Findings

| Finding | Reproduced? | Before (unchanged app) | Fix | After | Test |
|---|---|---|---|---|---|
| Review request edited while its earlier wording uploads is marked sent; server has only the old text | Yes | R1: phone "Knee swelling, worse on stairs" marked sent, server "Knee swelling"; R1b: status "sent" while server had old text | Each request has an immutable `id` and a `rev` that rises on every edit. Sync acknowledges only the `{id, rev}` it sent (`ackReview`). A newer wording stays waiting and is resent in the same sync (up to 3 passes) as the same request | R1, R1b pass: newer wording delivered, or left waiting if the resend fails; one request, same id | rehab-delivery R1, R1b |
| Repeated submit | Already fine for duplicates; now also no new revision | One request | A tap with identical words is not a new revision | One upload across two syncs | R2 |
| Failure during delivery / offline restart | Already fine | Waiting kept | Unchanged behaviour, now revision-based; older saved requests read as revision 1 (sent if they had a sent date) | Pass | R3, R4 |
| Reply arriving after an account change counted as sent | Yes | R5 failed | Reply applied only if `cloud.uid` and `S.ownerUid` are still the account the upload was made for | Pass | R5 |
| Late acknowledgement of an obsolete revision | Not possible before (no revisions) | – | Late or older acks never undo a newer one; acks for another request change nothing | Pass | R6 |
| Truthful wording | Partly | "Request saved …", "Sent to your physio" without any rule tying it to the server | `reviewStatus`: "Saved on this phone on …, waiting to send" / "Sent to your physio on …. That means it reached the app's server; it does not mean your physio has read it yet." Never "seen" | Pass | R7, joints-ui.cjs |
| Sharing off → on before sync deleted the new record | Yes | S1: server record gone after sync (upload, then stale delete) | Consent decisions carry `share.rev`; a removal made stale by a newer "share" is dropped; removals run before uploads | Record stays | S1 |
| Off → on while the deletion is on the network | Yes | S4: record gone until some later sync | Each step is rechecked against the latest decision; a change during a call is handled in the next pass of the same sync | Shared again by end of sync | S4 |
| Repeated consent changes queued one removal per tap | Yes | S5: 4 queued removals | One removal per programme and account (`decideShare`) | 1 queued; end state follows the last decision | S5 |
| On → off before or during upload | Already fine | No upload / copy removed in the same sync | Kept; now explicit and revision-checked | Pass | S2, S3, S9 |
| Account change during transmission | Already fine in the tested path | – | Rehab work stops when the account changes; a removal is kept for the account it belongs to (`owner`) and never run under another | Pass | S6 |
| Confirmed withdrawal not visible as confirmed | Yes (no status existed) | – | `share.ack` records what the server last confirmed; `shareStatus` → shared / sending / removing / removed / off, shown on the rehab share card | Pass | S7, S8 |
| Legacy queued removal (bare programme id) | – | – | Still runs | Pass | S10, rehab-share PH-4 |

Also: joining a different coach now queues a removal of the shared copy (`decideShare`), in addition to the server's
`join_coach` delete, so an older server without that delete still removes it. The coach dashboard notes
"reason updated by the client" when a request has more than one revision.

Unchanged on purpose: emergency guidance and urgent routes (the ambulance line and REVIEW_NOTE on the request screen),
all rehab clinical rules, the consent sheet wording.

## Files changed
- `js/joints.js` — request identity/revision, `reviewToSend`, `ackReview`, `reviewStatus`; `markReviewsSent` kept for older callers (now revision-based).
- `js/joints-ui.js` — status line from `reviewStatus`; toast "Saved on this phone. Waiting to send."
- `js/rehab-share.js` — `setShare` keeps `rev`/`ack`/`owner`; new `decideShare`, `shareWork`, `dropStale`, `ackShareUpload`, `ackShareRemoval`, `shareStatus`.
- `js/sync.js` — rehab sharing and review sections only.
- `js/app.js` — share sheet and join-coach use `decideShare`; share card text from `shareStatus`.
- `js/coach-rehab.js` — "reason updated" marker.
- `tests/rehab-delivery.test.mjs`, `package.json`.

## Tests (both time zones)
| Suite | Asia/Dubai | Asia/Karachi |
|---|---|---|
| rehab-delivery.test.mjs (44 checks) | 44/44 | 44/44 |
| Unit files touching sync / rehab / joints / rehab-share (57 files, incl. all rehab*, joints, sync, family-share, review-coach-2, usage-privacy, workoutsync) | 57/57 | 57/57 |
| Browser: joints-ui.cjs (29) | pass | pass |
| Browser: rehab-share-ui.cjs | pass | pass |

## Migrations and rollback
None. `profiles.review_request` (jsonb) simply carries two extra keys (`id`, `rev`); old dashboards ignore them.
Phone data is upgraded in place on read (`ensure`, legacy unshare strings). Rollback: revert the commit; an older app
reads the new review objects fine (it uses `at`, `reason`, `sentAt`). But an older app would send a delete for an
object entry in `rehab.unshare` that matches nothing and then clear the queue, so a removal still queued at rollback
time would be lost. Roll back only after a sync has emptied the queue (share card not showing "deleted at the next
sync"), or turn sharing on and off again on the older version.

## Not done / not verified
- The server cannot tell the phone that the physio has read a request; no such column exists, so the app never says it.
  A coach-side "acknowledge" (like `support_ack_at`) would need a migration and a decision from QK.
- Ending a programme while it is shared leaves the last shared copy on the server (unchanged behaviour); the share
  card is not reachable afterwards. QK to decide whether ending should also stop sharing.
- Not tested against a real Supabase server or on a real phone; the fake server in the test models upsert/delete by
  client and programme only, not RLS or the `join_coach` function.
- Account-ownership rules for the whole sync (Phase 1) are another helper's work; this change only stops rehab and
  review work at an account change and never applies a stale reply.
