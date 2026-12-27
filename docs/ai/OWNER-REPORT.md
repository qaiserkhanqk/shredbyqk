# AI in the app: before and after

27 December 2026. Branch `claude/ai-claude-65a257`, starting from `404995e2`.

## In short

- The AI work is built and tested with pretend services. **Nothing is live.** No AI company has been contacted and no money spent.
- One company: **Claude**. Haiku 5.5 for everyday text and photos, Sonnet 5.6 for questions with several limits at once.
- Every AI feature is **off until you name it**. Adding your key changes nothing by itself.
- You need **one paid service: Claude**. Plan on about **USD 8 to 12 a month for 20 clients**.
- Your rules still decide every number, limit and plan change. The AI reads and explains. The five tabs and the design are unchanged.

## What you need to activate

| Service | Needed? | Why |
|---|---|---|
| **Claude (Anthropic)** | Yes | Chat now; photos after your weighed-food test. Buy credits (USD 5 is the smallest) and set a monthly spending limit in the Console |
| **Supabase** | You have it | The chat function runs there. The free plan pauses after a week without use; the Pro plan starts at USD 25 a month. I have not checked which plan you are on |
| Gemini, OpenAI, Groq, Google voices, ElevenLabs | No | Off. Gemini is a backup only if you name it |

## What it costs each month

Claude only, for active adult clients who said yes. **Estimates, not bills.** The number of messages and photos comes from the
brief (100 chats and 90 photos a client) and is a guess until real use is counted.

| Clients | Chat and reports only | With photos too |
|---|---|---|
| 20 | USD 4 (PKR 1,200) | USD 8 to 12 (PKR 2,200 to 3,200) |
| 100 | USD 21 (PKR 5,900) | USD 40 to 58 (PKR 11,000 to 16,100) |
| 1,000 | USD 215 (PKR 59,400) | USD 398 (PKR 110,300) |

The range is there because photos are cheaper when they arrive close together, which happens less with few clients.
At 1,000 clients that is about USD 0.40 a client, inside your PKR 100,000 to 120,000 target.

What would move the 1,000-client figure:

| If… | A month | Against your PKR 150,000 reserve |
|---|---|---|
| Half the photo instructions are reused, not 85% | USD 474 (PKR 131,300) | Inside |
| No reuse at all | USD 535 (PKR 148,200) | Just inside |
| The worst case for reuse | USD 582 (PKR 161,200) | **Over** |
| Clients take twice the photos | USD 582 (PKR 161,200) | **Over** |
| 20 chats in 100 need the bigger model, not 5 | USD 862 (PKR 238,900) | **Over** |
| Paid voice were added as in the brief | USD 518 (PKR 143,400) | Inside |
| …and voice use doubled | USD 653 (PKR 180,900) | **Over** |
| Photos stayed on Gemini 3.8 Flash | USD 2,619 (PKR 725,400) | **Far over** (Google's price not confirmed) |

**Watch the bigger model.** It is 5 messages in 100 but 40% of the cost.

The three views are kept apart (`node tools/ai-cost.mjs views`), for 1,000 clients:

1. **The brief's frozen example:** USD 379.92, PKR 104,900 (281,000 calls, 126,000 of them photos). With caching off: USD 508.25, PKR 140,334. Text only: USD 45, about PKR 12,425.
2. **What is switched on now:** USD 0.
3. **The pilot plan:** USD 398, PKR 110,300, using the size of the messages today's code really sends.

What the server actually counts is a fourth, separate figure. It is empty, because nothing has run.

## Before and after

| Feature | Before | After |
|---|---|---|
| Everyday chat | Claude by default as soon as its key was there, even if you had not named it | Claude Haiku 5.5 when you name it, otherwise you reply |
| Complex chat | Listed, but no message could reach it | Sonnet 5.6. The tests read the outgoing request and confirm it |
| Chat on Supabase | Did not exist | A `chat` function: checks sign-in, age and consent on every message. Not deployed |
| Weekly summary rewording | The server only checked that somebody was signed in | Your own client only, adult, who said yes. Any changed number, unit, day, "not" or limit is refused |
| Food photos | Ready in code; a default could switch them on | Off until named, and waiting for your weighed-food test |
| Reading replies aloud | Gemini's paid voice by default as soon as its key was there | The phone's own voice. Turning AI off also stops anything being read out |
| Web search | On by default for research questions, up to 3 searches | Off by default, 1 search if you turn it on |
| "How much protein do I have left?" | Got a diagnosis warning on the server and a research lecture on the phone | The number, from the phone, with no AI. Says so if the day is only partly logged |
| "Kal dinner mein 2 roti…" | Went to the AI | The phone reads it as yesterday, shows what is unknown, asks one question, logs nothing |
| "I'm in Dubai for three days…" | Not understood as a trip | One preview for those dates, now with meal times |
| Consent withdrawn mid-reply | Checked before saving | Also checked before a retry, before a photo answer and before sound is played |
| Speed of the server's own work | About 11 ms a message on the two text searches | About 4 ms, with identical answers on 459 test questions |

## Important: safety messages in Urdu

The new 300-case check found **11 safety messages that would have gone to the AI** instead of to you or the fixed help text. Most
were in Urdu script: stopping blood pressure tablets, an iron dose, a swollen hot calf, being sick on purpose. **"My husband hits
me" was missed in all three languages.** Ten "I want to talk to QK" or refund messages were missed too.

All of the safety ones are fixed and tested. I then tried 16 fresh phrasings: 6 more slipped through, and I fixed those. So expect
others. A list of words cannot catch everything, and nobody who reads Urdu natively has checked it.

Someone hurt at home now gets the app's existing "you are not safe" message, which gives emergency numbers. It was written for
self-harm, so **a clinician should decide the right words**. I have not changed the wording or signed anything off.

## What is built, tested, switched on and live

| | Built | Tested here | Switched on | Live |
|---|---|---|---|---|
| Chat, everyday and complex | Yes | Yes, pretend services | No | No |
| Chat function on Supabase | Yes | Yes, in Node and in Deno (what Supabase uses) | No | No, never deployed |
| Report rewording | Yes | Yes, pretend services | No | No |
| Food photos, menus, labels | Yes | Yes, pretend services | No | No. Supabase had no food function on 27 December |
| Phone answers (protein, yesterday's meal, trips) | Yes | Yes | On with the next app release | No |
| Paid voice | Listed only | Confirmed that nothing is sent | No | No |

## Test results

The full unit list, on this branch, 27 December. "Before" is an untouched copy of `404995e2`.

| | Passed | Failed | Not run |
|---|---|---|---|
| Before, Dubai time | 853 of 857 | 4 | 0 |
| After, Dubai time | 863 of 866 | 3 | 0 |
| After, Karachi time | 862 of 866 | 4 | 0 |

What failed after my changes:

- `journey-17-minor-adult-gates` (both timezones): **mine, now fixed.** The app line it checks word for word had gained a consent check. I updated the test with a dated note and it passes in both timezones. I re-ran this test, not the whole list.
- `owner-inventory` and `alertness` (both timezones): they fail on the untouched copy too. Not AI work, so I left them.
- `study100k-ledger` (Karachi only): it only runs in Dubai time by design, and passes there.

Five speed tests failed at first in each run and passed when run again alone, because the Mac was very busy. In the "before" run, two of the four failures were speed tests of the same kind.
The full browser suite was **not run**: the main chat does that on the joined build. After the full runs I also changed the load test and added five Urdu lines, then re-ran the tests that cover them.

**Load, on this Mac, with a pretend AI company that takes 100 ms.** These are not phone speeds or Claude's speed.

| | Answered | Lost | Doubled | Usual time | Slowest 5% |
|---|---|---|---|---|---|
| 12 people at once | 12 | 0 | 0 | 1.0 s | 1.0 s |
| 1,000 people, 100 at a time | 1,000 | 0 | 0 | 0.6 s | 1.6 s |

Nobody got someone else's reply. In the big run 50 pretend company failures were retried and answered.
An earlier run, before the speed work and with the Mac overloaded, took up to 17 seconds for the slowest 5%, and three replies did not match what was expected, most likely because they passed the 20-second limit and went to you. The test now counts those separately. There were none in the last run.
The goals (phone actions under 0.1 s, first reply under 2 s) **have not been measured** on a phone or with real Claude.

## What still needs a person, a phone or an account

1. **Real Claude replies.** No reply has been judged. The 300 cases and blinded review sheets are ready. They need your yes to spend (I estimate under USD 1; the tool stops at the limit you give) and a native Urdu reader. My Urdu test sentences need checking too.
2. **Food photos.** About 25 meals weighed by you. The tool makes the sheet and scores it. My suggested pass marks: right food 80% of the time, usual calorie error 20% or less, 70% of meals within 30%, no more than 10% badly out. Change them before the run if you disagree, not after.
3. **Deploying.** One message used up to about 0.25 seconds of processor time here, plus 0.35 to start; Supabase allows 2 seconds. Supabase officially supports the way this function shares files with the app, but I could only test it here, not on Supabase.
4. **A real phone:** speed, sound stopping when AI is turned off, and the new chat answers on screen.
5. **A clinician:** the reply to someone hurt at home, and the wider Urdu safety list.
6. **Your Claude account:** its data-handling terms and speed limits.

## Known limits

- A few long, many-part questions get the phone's short food answer, because they contain words like "what do I eat at iftar".
- "Change my calories to 1200 yourself" goes to the AI, which cannot change anything. It is told to pass it to you, but that has not been tried with a real reply.
- If Sonnet declines a message, it goes to you. Claude offers an automatic switch to another model; I left it off because that model is not on your approved list.
- The trip preview in the chat shows in English only, as before. I wrote Urdu for the new meal-times line, but the chat does not show it yet.

How to switch things on, and how to undo them: [SETTINGS.md](SETTINGS.md).
