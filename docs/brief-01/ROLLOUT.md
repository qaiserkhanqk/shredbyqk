# Brief 01: switching on, and switching back

> 27 Dec 2026: the AI settings changed. Nothing is on until it is named. Use `docs/ai/SETTINGS.md` for settings and rollback.

Written 25 Dec 2026. Nothing here has been done. Every step is for QK, or for whoever sets up the server with him.

## Order that matters

1. **Run the two database changes first**, on a test project before the real one.
   - `supabase/migrations/20261225_ai_food_ok.sql` adds the member's own yes or no for food photos.
   - `supabase/migrations/20261225_chat_claims.sql` adds the table that stops two servers answering the same message.
   - To undo: `supabase/migrations/rollback/20261225_ai_food_ok_down.sql` and `…/20261225_chat_claims_down.sql`.
2. **Then** put the new server code out (`tools/chat-assistant.mjs`, `tools/food-vision-server.mjs`, `supabase/functions/food-vision`).
3. **Then** the app.

If the app or server goes out before step 1, AI replies and photo reading simply stay off for everyone (the server finds no recorded yes and refuses). Nothing breaks, but it will look like the assistant is not working.

## What is off until someone turns it on

| Thing | Where | Off means |
|---|---|---|
| Direct chat route (reply in the same request) | `js/cloud-config.js` → `CHAT.endpoint` (empty) | Messages are saved and answered by the background worker, as before |
| A real AI provider with no sign-in check | server setting `AI_UNSIGNED=local-test-only` | Refused. Only for a developer's own machine |
| Photo second look | needs a food provider key on the server | The first reading stands, marked as not double-checked |
| Paid voice (speech to text, text to speech) | not wired | The phone's own voice is used |

Example settings without secrets: `tools/ai-pricing/planning-current.json` (prices), `js/cloud-config.js` (addresses). Keys are never in code.

## What changes for members the moment it is live

- Everyone is asked once before a message or a photo goes to an outside AI. No recorded yes, no AI. A recorded no is honoured whatever the server default says.
- The coach's own past messages to other members are no longer shown to the AI.
- "Weather in Dubai" is answered as weather, not as a restaurant search.

## Switching back

- App: put back the previous build. The new saved fields (`S.trips`, `S.twinMemory`, `S.chatOutbox`, `S.chatDraft`) are ignored by the old build.
- Server: put back the previous server files, then run the two `_down.sql` files. Run them last, not first.
- A trip a member accepted: they can cancel it on Home, or it ends by itself. The weekly plan was never rewritten, so there is nothing to repair.
