# Technology and cost sheet

23 December 2026. All unit prices were read on that date from the provider's own page; links are in the "Cost inputs" tables of `research/nutrition.md`, `research/mind-sleep-voice.md` and `research/labs-devices-platform.md`. The Claude prices were re-opened a second time at https://platform.claude.com/docs/en/models/haiku-5-5/overview.

**Nothing here was bought, connected or signed up for.** The monthly figures are arithmetic from published unit prices and my own usage assumptions. The assumptions are marked [J]. They are estimates, not quotes and not measured use.

## Rank: build, buy, license or defer

| Need | Verdict | Why | How it would plug in | Risk | Fallback |
|---|---|---|---|---|---|
| Daily decision, plan changes, safety gate | Build (done, ours) | No competitor exposes this; it is the product | `js/decision.js` over existing modules | Ours to maintain | n/a |
| Assistant text replies | Buy per use: Claude Haiku 5.5 behind our own server | Cheapest published tier that reads images; no training on API data by default is to be confirmed in the terms before use | The app calls our server; the server holds the key; the phone never does | Needs a server and a signed data agreement | Phone-only preview answers from the record (already works) |
| Meal photo reading | Buy per use: same model | About US$0.0004 a photo by arithmetic, against about €0.008 for LogMeal, whose terms allow training on submitted photos | Same server route; result always confirmed by the user | No independent test on Pakistani or Gulf food for any product | Typed and spoken entry (already works) |
| Local food numbers | License or replace | The 1,014 INDB recipes have no licence file. Written permission from the authors, or replace them | Data file swap | Shipping in a paid app is not clearly permitted | USDA FoodData Central (CC0) plus our own weighed meals |
| Urdu speech to text | Buy per use, after a listening test | Google Cloud lists ur-PK; Deepgram lists Urdu; ElevenLabs puts Urdu in its 25–50% word-error band | Server route; audio deleted after text is confirmed | Quality on real Pakistani speech is unknown | Typing; the on-phone recogniser where it exists |
| Urdu spoken replies | Defer | Only ElevenLabs v3/v4 lists Urdu; Google has Indian Urdu voices only; this is the largest cost line | n/a | Cost and voice fit | Text replies |
| Sleep staging from sound | Defer | Asleep sends audio features to its servers all night; no independent study; price by quote | n/a | Privacy, battery | The sleep diary (already works) |
| Face-video pulse (WellTra type) | Defer | Claims conflict; no evidence for its numbers; price by quote | n/a | Misleading measurement | Leave out |
| Skin analysis API (Perfect Corp) | Defer | Cloud only, so face photos leave the phone; the "95%" is repeatability; one study shows 69% agreement with a dermatologist | n/a | Privacy; overclaim | Private photo diary and visit summary (built today) |
| Dermatology and other clinical opinions | Stay external: handoff | A licensed clinician must review; no commercial link exists | Export a visit summary the user carries | None taken on | n/a |
| iPhone health data | Build: HealthKit direct | Free, on the phone; needs a native bridge | Capacitor plugin | Apple asks a legal entity to submit health apps | Manual entry |
| Wearable clouds (WHOOP, Oura, Garmin) | Defer | WHOOP terms bar medical-device and medical-advice use; Oura bars charging users and caps at ten users; Garmin by quote | n/a | Terms conflict with the rehab direction | HealthKit |
| Aggregator (Terra) | Defer | US$399–499 a month; data held in the EU by default | n/a | Cost; another party holds health data | HealthKit |
| Fitbit, Google Fit | Leave out | Fitbit Web API switched off 2 Nov 2026; Google Fit closed to new sign-ups | n/a | n/a | n/a |
| Quran text and audio | Buy (free) only with a server | Terms forbid bundling at build time; offline copy needs a sync every seven days | Server-held secret | Not phone-only | Current bundled pages need a licence check against those terms |
| Prayer times | Build | `adhan-js` (MIT) runs on the phone; Karachi method 18°/18° | Library | No official UAE angle was found | User-set method |

## What was actually connected

Nothing. No vendor was contacted, no key was created, no adapter was switched on. The recorded decision for this round is **"no vendor justified yet"**: the server that would hold a key does not exist, and section 05 of the brief allows that outcome. The one adapter worth building first is the assistant and meal-photo route to Claude Haiku 5.5, because it serves two features with one agreement.

## Unit costs used

| Item | US$ | How it was worked out |
|---|---:|---|
| Assistant turn, Claude Haiku 5.5 | 0.00040 | 2,000 tokens in × $0.10 + 400 out × $0.50, per million [J token counts] |
| Assistant turn, Claude Sonnet 5.6 | 0.00800 | same tokens × $2 / $10 |
| Meal photo, Claude Haiku 5.5 | 0.00042 | 1,296 image tokens (published for 1000×1000 px) + 400 in, 500 out [J] |
| Meal photo, Claude Sonnet 5.6 | 0.00840 | same tokens × $2 / $10 |
| Voice note to text, per minute, Deepgram Nova-3 pre-recorded | 0.00430 | published |
| Voice note to text, per minute, Google Cloud Speech v2 (ur-PK) | 0.01600 | published, first 500,000 minutes a month |
| Urdu spoken reply, per 1,000 characters, ElevenLabs v3/v4 | 0.08000 | published |

Newer Claude models count about 30% more tokens for the same text than older ones. Token counts from older tests will understate cost.

## Use assumed per client per month [J]

| | Low | Typical | High |
|---|---:|---:|---:|
| Assistant turns | 10 | 40 | 150 |
| Meal photos | 5 | 30 | 90 |
| Voice-note minutes | 5 | 20 | 60 |
| Spoken-reply characters (thousands) | 0 | 5 | 20 |

These are my guesses. No real use has been measured. Replace them after the pilot.

## Monthly usage cost, US$ (estimate)

Three mixes. **Lean**: Haiku for text and photos, Deepgram for voice notes, no spoken replies. **Urdu-first**: Haiku, Google ur-PK speech to text, ElevenLabs spoken replies. **Premium**: Sonnet instead of Haiku, otherwise as Urdu-first.

| Mix | Clients | Low | Typical | High | Typical per client |
|---|---:|---:|---:|---:|---:|
| lean | 100 | 2.76 | 11.46 | 35.58 | 0.1146 |
| lean | 1,000 | 27.60 | 114.60 | 355.80 | 0.1146 |
| lean | 10,000 | 276.00 | 1,146.00 | 3,558.00 | 0.1146 |
| urdu-first | 100 | 8.61 | 74.86 | 265.78 | 0.7486 |
| urdu-first | 1,000 | 86.10 | 748.60 | 2,657.80 | 0.7486 |
| urdu-first | 10,000 | 861.00 | 7,486.00 | 26,578.00 | 0.7486 |
| premium | 100 | 20.20 | 129.20 | 451.60 | 1.2920 |
| premium | 1,000 | 202.00 | 1,292.00 | 4,516.00 | 1.2920 |
| premium | 10,000 | 2,020.00 | 12,920.00 | 45,160.00 | 1.2920 |

What the table shows: model text and photos are small. Spoken Urdu replies are most of the Urdu-first cost. Moving to the larger model multiplies the model part by twenty.

## Fixed costs

| Item | Price | Status |
|---|---|---|
| Apple Developer Program | US$99 a year | published |
| Google Play registration | US$25 once | published |
| Server, database, storage, push | unknown | Not priced in this round. No server exists yet; see the server set-up checklist |
| Clinician review time | unknown | QK has licensed clinicians; no rate is recorded |
| FatSecret Premier (Pakistan, UAE data), Garmin, Asleep, Sleep Cycle SDK, WellTra SDK, Perfect Corp units | quote required | Not requested; no vendor was contacted |

## Dates that matter

- Gemini 3.8 Flash doubles in price on 1 January 2027.
- OpenAI retires its older speech and small text models between 6 January and 26 February 2027. Do not build on them.
- Three prices looked low to the researcher and need a second read before anyone budgets on them: ElevenLabs Scribe ($0.20 an hour), ElevenLabs Flash ($0.04 per 1,000 characters) and Google WaveNet ($4 per million characters).
- Azure Speech prices could not be opened. They are unknown.
