# Brief 02 · what Meta's own documents say

Read on **25 December 2026** from Meta's developer documentation (developers.facebook.com) and help pages. Meta changes these pages often. Read them again on the day the app is submitted.

Each line is marked:

- **VERIFIED**: the page says it in words, on the date above.
- **NOT VERIFIED**: the page does not say it, says it only for Messenger, or could not be opened. The code does not rely on it.

No Meta app was created. No account was connected. Nothing was submitted.

## Webhook

| Point | Status | What the code does |
|---|---|---|
| Subscription check: `hub.mode=subscribe`, `hub.verify_token`, echo `hub.challenge` | VERIFIED | `challenge()` in `supabase/functions/_shared/igshare.js` |
| Header `X-Hub-Signature-256: sha256=<hex>`, HMAC-SHA256 with the App Secret | VERIFIED | `verifySignature()` |
| The signature is over the **raw** body | NOT VERIFIED in those words | The code signs and checks the raw bytes, never re-serialised JSON. This is the safe reading. |
| Which secret applies under "Instagram API with Instagram Login" (Instagram app secret or Meta app secret) | NOT VERIFIED | Two secrets can be set at once (`IG_APP_SECRET`, `IG_APP_SECRET_PREVIOUS`). Try each on the first real delivery. |
| Answer 200 quickly; failed deliveries are retried for up to 36 hours | VERIFIED | The webhook only stores and queues. Reading happens in the worker. Deliveries dated more than 48 hours ago are ignored as replays (36 hours of retries plus a margin; the margin is a judgement). |
| One request may batch up to 1,000 updates; the server must remove duplicates | VERIFIED | Body limit, per-message id, and one share per post per owner. |
| Payload: `object: "instagram"`, `entry[].id`, `entry[].time`, `messaging[]` with `sender.id`, `recipient.id`, `timestamp`, `message.mid`, `text`, `attachments[]` | VERIFIED | `readEvents()` |
| Flags `is_echo`, `is_deleted`, `is_unsupported` | VERIFIED | Echoes and unsupported messages make nothing. A deleted message removes its share. |
| Attachment types `share` (older form, removal announced), `ig_post`, `ig_reel`, `reel`, `post`, `story_mention` | VERIFIED | `ig_post`, `ig_reel`, `reel`, `post` and `share` are taken. Story mentions and photos are not. |
| A shared post carries `payload.url` | VERIFIED (Instagram pages) | Used as the link back, only when it is an `https://www.instagram.com/` address. |
| `payload.title` holds the caption for `ig_post` | VERIFIED | The caption is the only text read. |
| `payload.title` holds the caption for `ig_reel` | NOT VERIFIED | If Meta sends no caption for Reels, the share shows as "Needs more detail: Instagram did not pass on the caption". Nothing is guessed. |
| `reel_video_id`, `id` on the attachment | NOT VERIFIED for Instagram (documented for Messenger) | Used as the post's identity when present; otherwise the post address is. |
| A media file address may be left out for copyrighted video | VERIFIED | No video or audio is fetched at all. Video reading is switched off and cannot be switched on in this build. |

## Permissions and review

| Point | Status |
|---|---|
| Instagram Login path: `instagram_business_basic`, `instagram_business_manage_messages` | VERIFIED |
| Facebook Login path: `instagram_basic`, `instagram_manage_messages`, `pages_manage_metadata`, `pages_read_engagement`, `pages_show_list` | VERIFIED |
| QK's account must be a professional account (business or creator) | VERIFIED |
| Standard Access covers QK's own account and people with a role on the app; the app must be Live to receive webhooks | VERIFIED |
| Whether Standard Access delivers messages from **ordinary clients**, or Advanced Access (App Review) is needed | NOT VERIFIED. Assume App Review is needed. |
| The 24-hour window for replying to a client's message | VERIFIED. QK's app never sends Instagram messages, so it does not arise. |
| Availability of the messaging API in Pakistan and the UAE | NOT VERIFIED. No page lists either country as excluded or included. |

## Old saves

| Point | Status |
|---|---|
| An API that reads a person's Saved posts | NOT VERIFIED. No such endpoint was found. The app does not claim to read Saved. |
| Meta's data-portability transfer can send a person's saved posts (`IG_SAVED`) to a third party the person chooses | VERIFIED as a product. It needs: a verified Business Manager, a published privacy policy, a security assessment (Data Transfer Initiative trust registry, level 2) and Meta's approval in advance. |
| That transfer being available to people in Pakistan or the UAE | NOT VERIFIED |

So the app has one closed interface for a transfer (`transferCapability`, `intakeTransfer`). It answers "not available" for both markets. The "Older saves" line is hidden unless the switch is on **and** the server says a market is approved.

## What this means per market

| Capability | Pakistan | UAE |
|---|---|---|
| Client sends a recipe post to QK's inbox, and it appears in Nutrition | Locally tested with signed fixtures. Awaiting external approval. | Same |
| Pairing a client's Instagram to their QK account by code | Locally tested. Awaiting external approval. | Same |
| Bulk transfer of old saves | Awaiting external approval. Hidden. | Same |
| Reading the video or audio of a Reel | Unavailable. Not built. | Same |
| Any of the above verified with a real account | No | No |
