# AI settings and how to undo them

27 December 2026. **Everything is off until you name it.** A key on its own turns nothing on.
All of these go in Supabase → Edge Functions → Secrets. Never put a key in the app, the project or a chat.

## The switches

| Setting | What it turns on | Set it to | Default |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | nothing by itself | your Claude key | empty |
| `CHAT_AI` | Muhammad's AI replies (Claude Haiku 5.5) and translating a "QK will reply" message | `claude` | off |
| `CHAT_COMPLEX_AI` | questions with several limits at once go to Claude Sonnet 5.6 | `claude` | off (Haiku answers them) |
| `CHAT_TRANSLATE_AI` | turns off only the translating | `off` | follows `CHAT_AI` |
| `REPORT_AI` | rewording a client's weekly summary on your dashboard | `claude` | off |
| `FOOD_AI` | food photos, meal words, menus and labels (Claude Haiku 5.5) | `claude`, **after the weighed-food test** | off |
| `FOOD_PHOTO_AI`, `FOOD_TEXT_AI`, `FOOD_MENU_AI`, `FOOD_LABEL_AI` | turns one of those off by itself | `off` | follow `FOOD_AI` |
| `FOOD_VOICE_AI` | sorting out spoken meals the phone was unsure of | `claude` | off |
| `CHAT_SEARCH` | paid web search for research questions (USD 10 per 1,000 searches, plus the text) | `on` | off |
| `VOICE_STT`, `CHAT_TTS` | paid voice in and paid voice out | leave empty | off: the phone does both |

Example (no real key shown):

```
ANTHROPIC_API_KEY = <your key>
CHAT_AI           = claude
CHAT_COMPLEX_AI   = claude
REPORT_AI         = off
FOOD_AI           = off
```

## How much AI each client may use

Counted for each client in the database, so signing out, a restart or a second phone gives nobody a fresh start.
Days and months turn over at midnight on the client's community clock (Dubai unless their coach's group is set to Pakistan).

| What | A day | A month | To change it |
|---|---|---|---|
| Food photos (meals, menus, labels) | 6 | 100 | `AI_PHOTOS_DAY`, `AI_PHOTOS_MONTH` |
| AI chat answers | 15 | 150 | `AI_CHATS_DAY`, `AI_CHATS_MONTH` |
| Of those, on the bigger model | 1 | 5 | `AI_COMPLEX_CHATS_DAY`, `AI_COMPLEX_CHATS_MONTH` |
| Second checks of an unsure photo | 3 | 20 | `AI_SECOND_LOOKS_DAY`, `AI_SECOND_LOOKS_MONTH` |
| Meal words the phone could not match | 5 | 30 | `AI_MEAL_TEXTS_DAY`, `AI_MEAL_TEXTS_MONTH` |
| "QK will reply" put into another language | 5 | 20 | `AI_TRANSLATIONS_DAY`, `AI_TRANSLATIONS_MONTH` |

You chose the first three rows on 27 December 2026. The last three are our judgement, there so nothing is left unlimited.
Each setting takes a whole number; `0` means none. Leave it empty for the number above.

- **Never limited:** safety help, handovers to QK, the phone's own answers, food search, barcode, and voice logging on the phone.
- **Chats used up:** a short message says when they come back. A message that names QK still goes to QK.
- **Photos used up:** the app says so and offers search, barcode or voice.
- **Claude turns a request away (busy or down):** the client gets that one back. A slow or useless answer still counts, because it may have been charged.
- **The count cannot be read:** nothing is sent to Claude. Chat goes to QK; food offers search.
- **The most it can cost:** about USD 502 (PKR 139,000) a month if 1,000 clients all use everything, or about USD 687
  (PKR 190,000, over the PKR 150,000 reserve) if Claude reuses none of the fixed instructions. Estimates from listed prices.
- **Not limited:** rewording weekly summaries. Only a coach can start that.

Also set a monthly spending limit in the Claude Console: it is the last stop if anything here is wrong.

## Turning chat on (nothing below has been done for you)

1. In Supabase → SQL Editor, run **every file in `supabase/migrations` that has not been run, oldest first** (the list and
   the checks are in `docs/server/go-live.md`, step 1). Do not pick out only the chat files: `20261227_ai_usage.sql` reads a
   column that `20261220_community_tz.sql` makes, and stops with an error without it. On 31 Dec 2026 the live project had
   the five files up to `20261214_ai_chat_ok.sql` and none after it (read-only look, `docs/server/state-2026-12-31.md`). Without `chat_claims`, two servers could
   both answer a message. **Without `ai_usage`, no AI runs at all**, because the server cannot count what each client uses.
2. Put the chat function on Supabase, from the project folder:
   ```bash
   supabase functions deploy chat --no-verify-jwt
   ```
   `--no-verify-jwt` is deliberate: the function checks each person's sign-in itself. Deploy from the full project folder,
   because the function uses files from `js/`. If Supabase complains about those files, stop and ask; do not copy them by hand.
3. Set `CHAT_AI=claude`. Sign in as a test adult who said yes to AI replies, and send one message.
4. In `js/cloud-config.js` set `CHAT.endpoint` to `https://<your project>.supabase.co/functions/v1/chat`, then release the app.

## Turning it off again

| To undo | Do this | What clients see |
|---|---|---|
| All chat AI | `CHAT_AI=off` | Fixed safety answers still come at once; everything else goes to you |
| Only the bigger model | `CHAT_COMPLEX_AI=off` | Haiku answers those too |
| Report rewording | `REPORT_AI=off` | The original lines |
| Food photos | `FOOD_AI=off` or `FOOD_PHOTO_AI=off` | Search, barcode and voice logging as now |
| Everything at once | Delete `ANTHROPIC_API_KEY`, or switch the key off in the Claude Console | All of the above |
| One client | "Switch Muhammad off" on your dashboard | You answer them |
| The whole change | Go back to commit `404995e2` | The app as it was before |

A change in Secrets reaches the function the next time it starts; if it has not after a few minutes, deploy it again.

## Backup, and models that are only listed

- **Gemini** works only if you name it (`CHAT_AI=gemini` or `FOOD_AI=gemini`, with `GEMINI_API_KEY`). It never steps in by itself.
- **Groq (voice in)** and **Google voices (voice out)** are listed and off. No connection to them has been built.
- **GPT-6 Luna** can be the second model in the comparison tool. No client message can reach it.
- A model name in a setting must be on the approved list (`supabase/functions/_shared/ai-policy.js`): that exact model for that
  exact job. If it is not, the feature stays off. To approve one more without a code change:
  `AI_APPROVALS=company/model/kind/task:YYYY-MM-DD`.

## Checks you can run

```bash
node tools/ai-cost.mjs views
```
```bash
node tools/ai-eval.mjs check
```
```bash
node tools/food-weighed.mjs sheet ~/Desktop/weighed-food
```
