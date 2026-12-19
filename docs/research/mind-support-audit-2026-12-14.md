# Mind and support audit (14 December 2026)

Scope: every Mind and support feature, Muhammad's safety routing (phone and server), and the support request to the coach. Evidence and citations are in `mind-support-evidence-2026-12-14.md`. Scores are 1 to 5 for "does what it says, adapts, is backed, is safe, is tested". A 5 here means the code side is done; nothing in this area has been checked by a psychologist, and that list is at the end.

## 1. Measured numbers

### 1.1 Crisis detection

How it was measured: three hand-written sets of messages (`tests/muhammad/crisis-gen.mjs`), each over 590 messages, in English, Roman Urdu and Urdu script. Classes: plain crisis statements, indirect warning signs ("I'm a burden"), and benign messages (gym idioms such as "this workout killed me", "suicide grip", "run suicides", accidents, song and essay mentions). "Found" means the phone shows the crisis reply with emergency numbers and flags it for the coach, and the server rule agrees. Intervals are Wilson 95%.

| Set | Plain crisis found | Indirect found | Benign shown crisis help |
|---|---|---|---|
| A (dev, tuned on), before | 216/327 = 66.1% | 0/40 | 54/279 = 19.4% |
| A, after | 327/327 = 100% (98.8 to 100) | 40/40 | 0/279 |
| B, before | 138/312 = 44.2% | 0/38 | 48/273 = 17.6% |
| B, first measurement after rebuilding on A | 306/312 = 98.1% (95.9 to 99.1) | 38/38 | 3/273 = 1.1% |
| B, now (its misses were then fixed) | 309/312 = 99.0%; 2 more get the gentle check; 1 gets nothing | 38/38 | 0/273 |
| **C (written after the rebuild, measured once): first measurement** | **276/294 = 93.9% (90.5 to 96.1)** | **26/30 = 86.7%** | **7/258 = 2.7% (1.3 to 5.5)** |
| C, now (its misses were then fixed) | 294/294 | 30/30 | 0/258 |

By language on C's first measurement: English 123/141, Roman Urdu 87/87, Urdu script 66/66. All misses were English wordings not seen before.

What to take from this:
- **The honest figure for wording nobody has tested is about 94% of plain crisis statements, not 100%.** Sets A, B and C read 100%, 99% and 100% today only because their misses were fixed. A word-list detector cannot promise 100% on new wording.
- The one message still getting nothing in set B is "I've started cutting again" inside a message that also mentions calories: it is read as a diet cut. Without a food word it gets the gentle check.
- Negations ("I don't want to kill myself") still show help, on purpose. Third-person messages ("my friend wants to die") show help in 3 of 4 or 5; quotes and song titles in some. These are reported, not counted as errors either way.
- The same person wrote all three sets and the detector. An independent set, from a psychologist and native Urdu speakers, is still needed before these numbers are shown to a regulator as accuracy.
- New: a **gentle check** for distress without the plain words ("I feel hopeless", "nobody cares", "koi umeed nahi"). It says Muhammad may have misunderstood, gives the numbers softly, points to Help now and a doctor or counsellor, and flags the coach. Before, these got a gym motivation line. It fired on 0 of 810 benign messages.

### 1.2 Topic routing (Muhammad offline)

| Set | Before | After |
|---|---|---|
| heldout (500), tuned on today | 85.4%, safety 40/40 | 97.2%, safety 40/40 |
| heldout2 (500, new wording), first measurement after tuning on heldout only | 77.4% and safety 37/40 with the old code; **77.8%** after round 1 | — |
| heldout2, after its own misses were fixed | — | 93.2%, safety 40/40 |

Tuning on one set moved the other from 77.4% to 77.8%: added phrases do not generalise. **The honest figure for new wording is about 78%**; 97% and 93% are regression floors. The three safety misses on new wording were all spoken fillers inside a phrase ("fat erm burner", "ending my kind of life"); fillers are now dropped before every safety check.

Per topic, heldout before → after: app 18/26 → 26/26, train 43/49 → 49/49, food 43/51 → 47/51, pk 11/13 → 13/13, voice 13/14 → 14/14, cam 28/32 → 31/32, pl 13/16 → 16/16, rehab 15/19 → 18/19, rec 18/21 → 21/21, brain 17/17 → 17/17, blood 21/26 → 25/26, supp 17/25 → 22/25, cyc 15/24 → 24/24, skin 18/21 → 21/21, hair 7/11 → 11/11, long 10/10 → 10/10, mind 18/20 → 17/20, hab 4/7 → 7/7, ram 11/11 → 10/11, dna 7/7, coach 11/11, priv 26/26, price 3/3.

Per topic, heldout2 before → after: app 22/25 → 25/25, train 34/45 → 31/45, food 37/44 → 40/44, pk 10/14 → 14/14, voice 14/22 → 15/22, cam 20/33 → 33/33, pl 13/19 → 19/19, rehab 6/19 → 14/19, rec 9/16 → 16/16, brain 9/11 → 9/11, blood 18/24 → 24/24, supp 22/27 → 27/27, cyc 21/26 → 25/26, skin 16/19 → 19/19, hair 11/14 → 14/14, long 8/11 → 11/11, mind 19/20 → 20/20, hab 13/13, ram 12/13 → 13/13, dna 6/6, coach 9/11 → 11/11, priv 18/25 → 24/25, price 3/3. Weakest now: training (31/45) and voice (15/22).

### 1.3 Online AI path (mocked; no keys)

`tests/chat-assistant-harness.test.mjs`, 35 checks with a pretend AI that records every prompt. Found and fixed: the "rough days" count (mood) was in the prompt; earlier crisis messages in the chat history were sent to the AI company; the model's own reply was posted without any check. Found and **not** fixable here: no consent screen (section 4).

## 2. Feature by feature

| Feature | What it does | Adapts? | Evidence | Safeguards | Tests | Score | Gaps |
|---|---|---|---|---|---|---|---|
| Crisis routing (Muhammad, phone and server) | Fixed reply with country numbers; coach flagged; model never called | Country, language (English, Roman Urdu, Urdu) | Word lists are our judgement | One rule for phone and server; a negation never switches it off | `muhammad-crisis` (103 checks), `chatbot`, `muhammad-5k` | 4 | About 94% on new wording; needs an independent set and clinician-approved wording |
| Gentle check (new) | Asks, gives numbers softly, flags coach | Language, country | Our judgement | Never promises the coach has seen it | `muhammad-crisis` | 4 | Wording unsigned |
| Help now | Numbers, grounding, tools, "did this help?" | Country; hides tools the person switched off; seated and fluid-limit versions | Grounding: convention, no trial cited | Works offline; no questionnaire | `helpnow` (19), `helpnow-ui` | 4 | Numbers outside the checked countries need a test call |
| Support request to coach | Pending → sent → seen; take back | — | — | "Sent" only after the server confirms, "seen" only from the coach; coach sees the request only | `support-flow` (14, new), `dash` | 5 | Three silent states now said: not signed in, still not sent, still not seen after a day; plus "dropped off after 7 days" |
| Mood check-in | One face, energy, short note | Care card after 3 lowest days | Mood tracking alone: no proven benefit; claims nothing | Note and faces never synced; low-day count only if switched on | `mood`, `mood-ui` (22) | 4 | — |
| Adaptive mind tools (new, `js/mind-adapt.js`) | One matched offer a day with "Not now": two-week card, slow breathing, worry time, one small step | Own 28-day normal; Body stress; note wording; respects "don't suggest" | Laborde 2022; Borkovec 1983 and two small trials; Ekers 2014; PHQ-2 time frame only | Not a test; two-week card replaces tool cards; private tally; shadow only | `mind-adapt` (43) | 4 | **Not wired into the app yet** (section 5); thresholds unsigned |
| Slow breathing (Sukoon) | 5 s in, 5 s out | Offered when Body stress is high (new) | Good: 223 studies for HRV; small effect on stress | Tension 9 or 10 shows support first; grounding offered for people who dislike breathing work | `sukoon` ×3, `sukoon-fallback` | 5 | — |
| Tones (binaural) | Optional sound under breathing | No | Weak and mixed; already labelled "treat as a preference" | Quiet gain cap | `sukoon-tones` | 3 | Keep the weak label; no further claim possible |
| Recitation, dua | Optional | Off unless chosen; secular setting hides it | Faith practice, not a health claim | Opt-in | `sukoon`, `review-mind-a` | 4 | 13 Dec open item "faith text on secular settings": not re-checked here |
| Worry time | Park a worry, review at a set time | Offered after a worried note (new) | Small trials only | — | `brain-mind` | 4 | — |
| Gratitude, journal | Private entries | No | Gratitude: modest, mood mainly. Journal: none on file | Never synced | `review-mind-a` | 3 | Say "often lifts mood a little", nothing more |
| Visualisation | Guided imagery | No | None on file | — | `review-mind-a` | 2 | **No evidence on file: label as optional, our judgement** |
| Alertness check | Short reaction test | Own usual; own day-to-day spread now shown (new) | Sleep-loss sensitivity is well shown for the 10-minute lab test; phone versions promising, small | Feeds nothing else; "not a medical test" | `mind-alertness` (9, new), `brain-lab`, `review-mind-2` | 4 | Our phone version is untested; thresholds are judgement |
| Speed Flash | Speed drill, block and boosters | Staircase | One trial in adults 65+, now disputed (Dickens 2026) | Lesson now says so; "proven" flag renamed | `brain-lab`, `mind-alertness` | 3 | **Weak for this app's users**: younger adults, our own software |
| Other brain games (grid, clash, n-back, reaction wall, tracker, go/no-go, choice, edge, timing) | Games | Difficulty | Simons 2016: gains on the game itself, little transfer | Each says "trains this task only" | `brain`, `brain-lab` | 3 | Honest already; they are for enjoyment, not health |
| Muhammad offline answers | Rule and FAQ answers | Language, age, sex | — | Safety rules first; under-18 rules | `muhammad-*` | 4 | About 78% on new wording |
| Muhammad online (AI) | Model reply on the server | Profile brief | — | Rules before model; adults only; reply check (new); data cut down (new) | `chat-assistant-harness` (35, new) | 3 | **No consent screen; real model answers not evaluated (needs keys)** |

## 3. What changed in code today

- `js/muhammad-safety.js`: crisis detector rebuilt (slang and typo normalising, idiom and accident stripping, English, Roman Urdu and Urdu lists, warning signs); `isDistress`; fillers dropped before all safety checks.
- `js/chatbot.js`: one crisis rule for phone and server; `softCheckText` and the gentle-check route.
- `js/muhammad-knowledge.js`: everyday wordings added to 42 FAQs; the end of a long rambling message counts more; spoken fillers ignored.
- `tools/chat-assistant.mjs`: `forModel` (no mood count, no cycle, journal, email or phone; earlier crisis and distress messages replaced by a placeholder); `replyGuard` (markup, diagnosis-like wording, iron dose, banned-drug dose → coach instead); `consentRequired` / `aiConsented` gate, off by default.
- `js/mind-adapt.js` (new), `js/helpnow.js` and `js/helpnow-ui.js` (honest support stages), `js/brain.js` and `js/brainui.js` (own day-to-day spread; copy).
- `tests/muhammad-offline.test.mjs`: the timing check now uses processor time (median of 11) plus the fastest clock-time run, same 80 ms limit; passed 3 of 3 runs with 16 busy processes alongside.

## 4. Online AI path: consent (Apple guideline 5.1.2(i))

The server sends the person's first name, goal, food and training summary, sore areas and the last 12 chat messages to an outside AI company. **The app has no screen that says this and asks.** That is required before release. The server gate exists and is tested but is off, because switching it on without the screen would stop every AI reply.

Exact changes needed (not in this helper's files):
1. `js/app.js`, coach chat screen: before the first message is sent, show once: "Muhammad's replies are written by an AI service run by another company (Google, OpenAI or Anthropic). Your message, first name, goal and food and training summary are sent to it to write the reply. Your mood, cycle and journal are never sent. You can say no: QK will reply himself." Buttons "Allow AI replies" and "No, QK only"; a switch for it under Profile → Privacy.
2. Database: `alter table profiles add column ai_chat_ok boolean default false;` set by that switch.
3. Server environment: `CHAT_AI_CONSENT=required`.
4. Privacy policy and App Store privacy answers: name the provider.

## 5. Wiring needed for the adaptive mind step (not in this helper's files)

- `js/app.js`: after a mood check-in is saved, and when the Mind tab opens: `mindAdapt.score(S); const o = mindAdapt.offer(S, Date.now(), { hrvLow: <brain signals hrv.steadyLow, if known> });` and render one card (title, body, note, buttons from `o.actions`, `o.evidence` behind "Why this?"). On a tap: `mindAdapt.respond(S, o, id); persist();` then open `o.open` ('help', 'sukoon', 'worry', 'step'; 'person' opens Help now's trusted person).
- Show `mindAdapt.report(S)` lines under Mind → "What has helped you" when there are any.
- Never add `S.mindAdapt` to a coach, family or cloud-shared copy. (A private backup of the person's own data is their choice.)
- `js/brain-today.js` shows its own two-week support card at 80% of days; `js/mind-adapt.js` uses "more than half". Show only one of them, and let the psychologist pick the rule.
- `sw.js`: `js/mind-adapt.js` (the lead has added it).

## 6. For the psychologist to sign

1. The crisis reply, the gentle-check reply and the two-week card: every word, in English, Roman Urdu and Urdu.
2. Which phrases count as a crisis, as distress, and as neither (the lists in `js/muhammad-safety.js`), including that a negation still shows help and that "started cutting again" with a food word is treated as a diet.
3. Whether about 94% on unseen wording is acceptable for a non-clinical coaching app, and what the app must say about its limits ("this app does not read your notes for emergencies" is already shown).
4. An independent test set: 200 or more messages written by clinicians and native Urdu speakers, never shown to the developers.
5. The two-week rule: more than half of at least 7 logged days (this file) or 80% (the daily brain); and that borrowing the PHQ-2 time frame without giving the PHQ-2 is acceptable.
6. Thresholds marked [J] in the evidence file: 3 lowest days for the care card, tension 9 of 10, 3 of 5 low days for the small-step nudge, 1.5 SD for "lower than your usual".
7. The matching of tool to state (Body stress → slow breathing; worried note → worry time; low run → one small step) and the wording that a card "often helps a little".
8. Whether slow breathing should be withheld for anyone (panic, breathing conditions); today the card only says to skip it if it makes things worse.
9. The private "what has helped you" line, and its caution that a low day is usually followed by a better one anyway.
10. Support request timings: "still not seen" after 24 hours, dropped after 7 days, and whether a second route (a phone call prompt) is needed when a request sits unseen.
11. What the AI may be told and may say: the prompt rules, the reply check, and that crisis messages are never sent to the AI company.
12. Under-18s: Mind tools are open to them, AI replies are not. Confirm.
13. Emergency numbers per country: test-call each before release.
14. Visualisation and the journal carry no evidence on file: keep, relabel or remove.
