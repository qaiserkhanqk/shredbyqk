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

## Turning chat on (nothing below has been done for you)

1. In Supabase → SQL Editor, run these if they have not been run: `20261214_ai_chat_ok.sql`, `20261225_ai_food_ok.sql`,
   `20261225_chat_claims.sql` (in `supabase/migrations`). Without the last one, two servers could both answer a message.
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
