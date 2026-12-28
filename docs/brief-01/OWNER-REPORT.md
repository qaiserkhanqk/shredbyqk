# Brief 01: owner report

Faster everyday use, one coordinated plan, lower AI costs.
Written 25 Dec 2026 for QK. Plain words; the detail is in the files named.

## 1. What was reviewed

- Branch: `claude/brief-01-fast-cost-3848c3` (local only, not pushed).
- Started from: `a5c873cb` (the Digital Twin merge, app version 333).
- Head commit: see the last line of this report (seven commits on top of the base).
- The older branches the brief names (`claude/integrate` at `bc81e98`, `claude/studio` at `67ac1a2`) are history. The work was done on the current base above.

## 2. Where each thing stands

Four different words are used on purpose. They do not mean the same thing.

| | Implemented | Tested on this Mac | Tested on a real phone | Live for members |
|---|---|---|---|---|
| Private chats, consent and age checked on the server | Yes | Yes | No | No |
| Weather is not a restaurant search; recipe drafts; photo second look | Yes | Yes | No | No |
| Chat message states, retry, offline queue, "last synced" line | Yes | Yes (unit and browser) | No | No |
| Chat worker: many members at once, no double replies | Yes | Yes (simulated) | n/a | No |
| Trip journey: Accept / Review / Keep current | Yes | Yes (unit and browser) | No | No |
| Typed Twin proposals and personal memory | Yes (see note) | Yes | No | No |
| AI cost model and provider routing rules | Yes | Yes | n/a | No |
| Two database changes | Written | **Not run** | n/a | No |
| Paid voice (speech to text, read aloud) | Costed only | No | No | No |

Note on memory: the memory module is built and tested, and the trip uses the proposal rules. Memory is **not yet fed by the app's logs** and has no screen. It is the interface, ready for the next step. Nothing is remembered about anyone today because of it.

Nothing was deployed, pushed, published or sent. No paid provider was called. No real member data was used.

## 3. What actually changed

### Privacy and safety (brief section 2)

- **Other members' messages no longer reach the AI.** The server used to paste the coach's past replies to *other* members into the prompt as "QK's own words". That is removed. A test puts unique marker words in one member's chat and proves they never appear in another's prompt, cache or log.
- **Consent and age are checked on the server before every outside call.** Chat needs the member's own recorded yes. Food photos need their own, separate yes. No age on file, a recorded no, or a withdrawn yes all stop the call. This no longer depends on a server setting being present.
- **The food photo provider is no longer chosen by "whichever key happens to be set".** It is named.
- **"Weather in Dubai"** used to be read as "find restaurants in Dubai". It is now recognised as weather.
- **A recipe with missing amounts** is kept as a draft and says what is missing, instead of guessing.
- **Photo second look**: the first reading is shown at once; the more careful reading replaces it only if it belongs to the same photo, the same member, and nothing was edited in between.

### Speed and the offline path (sections 3 and 5)

- Each chat message shows its own state: waiting, offline, sending, delivered, being looked at, not sent (with "Try again").
- Unsent messages and the half-typed draft are kept on the phone and survive a restart.
- The chat used to ask the server for news every 3 seconds, always. It now asks quickly only while a reply is owed, slows down when idle, and stops when the app is hidden or offline.
- Restaurant lists load when the phone is idle, not in front of the first screen.
- Home shows one "last synced" line: synced, waiting, offline or never.
- The server worker handles members side by side instead of one after another, with a lock per conversation so two servers never answer the same message.

### One coordinated plan (section 4)

- **Typed proposals** (`js/twin-proposals.js`). A department hands in a proposal that says who it is from, what it rests on, which dates and fields it touches, why, how sure it is, when it lapses and whether the member allowed it. The order of authority is fixed: safety, clinician, coach, the member's own choice, a supported observation, a softer preference. Anything a model wrote can only ever rank as a preference. One issue leads to one reduction: tiredness cannot shorten training *and* cut food.
- **Personal memory** (`js/twin-memory.js`). Dated facts with a source, a confidence, a count and an expiry. What the member said outranks any pattern. One skipped breakfast is an offer to ask, never "dislikes breakfast". A missing log is never evidence. Members can correct or delete a fact, and a deleted pattern is not quietly learned again.
- **The trip journey** (`js/trip.js`). See section 6.
- The evidence stages in `js/learn.js` are unchanged and re-checked: 14 days and 6 training days; 28 days and 12.

This extends the existing coordinator. No second decision engine, queue or storage system was added. The only writer of a today-only change is still `js/barrier.js`.

### Cost and routing (section 6)

- `tools/ai-policy.mjs`: which kind of request may go to which provider, a usage meter, and a limit on how many run at once.
- `tools/ai-cost.mjs`: a cost calculator you can run. Prices live in dated sheets, not in code.

## 4. Timings, before and after

**Read this first.** This Mac was very busy with other test runs the whole time (load between 30 and 110, where about 8 is normal). Every figure below was taken in those conditions. They show direction, not what a member will feel. Nothing was measured on a real phone.

| What | Before | After | How measured |
|---|---|---|---|
| 12 members write at once, AI takes 0.1 s each | about 1.4 to 1.8 s to answer all | about 0.24 to 0.74 s | Simulated provider. 12 different replies, no duplicates, both times |
| 1,000 members write at once, 3% failures, one server dies, one noisy account | not possible to complete cleanly | 1,000 of 1,000 conversations answered; about 754 model calls; half answered within about 16 s, 95% within about 21 s | Simulated, one process, this busy Mac |
| One member sends 41 messages in a burst | 28 model calls, two servers on the same chat | 5 model calls, one server | Simulated |
| Chat asks the server for news | every 3 s, always | 2 s rising to 30 s while a reply is owed; 30 s rising to 2 min idle; never when hidden or offline | By design, unit tested |
| Answer made on the phone ("stop asking about my weight") | not measured | 96 ms | Browser test, this busy Mac |
| Trip preview after "tomorrow" | did not exist | 303 ms | Browser test, this busy Mac |
| Cold open to first usable screen | not measured | 14.8 s | Browser test, this busy Mac. **Not representative** |
| Warm open | not measured | 15.3 s | Same. **Not representative** |

Honest misses:

- **Opening the app was not made measurably faster, and I could not measure it fairly.** The app loads 565 separate files on open. On a phone the saved copy hides most of that after the first visit. The real fix is to bundle the files and load screens only when opened. That is a larger piece of work and was not done here.
- The brief's targets (ordinary taps under 100 ms, a first useful chat answer within 2 s) are **not confirmed**. The two local figures above are inside them, on a slow machine, which is encouraging and nothing more.
- CPU and memory were not measured in the browser.

## 5. AI cost: measured against modelled

**Nothing here is measured from real use.** No provider was called. Every figure is the brief's own assumptions about message sizes, multiplied by a price sheet.

Run it yourself: `node tools/ai-cost.mjs` (add `--sheet tools/ai-pricing/planning-current.json` for today's prices).

| Scenario, one month | USD | PKR (approx.) |
|---|---|---|
| The brief's design: cheap model for routine chat, caching on, captions, voice billed | 379.92 | 105,000 |
| Same, caching gives nothing back | 508.25 | 140,000 |
| Same, caching costs more and never pays | 552.35 | 153,000 |
| Photos double | 472.09 | 130,000 |
| Voice doubles | 515.42 | 142,000 |
| Everything on the best model | 1,486.67 | 411,000 |
| **How the app is wired today** (current photo model prices, no caching, no captions, no billed voice) | **1,861.75** | **516,000** |
| **The same from 1 Jan 2027**, when one model's opening price ends | **3,515.50** | **974,000** |

What this means, plainly:

- The brief's design sits near the PKR 100,000 to 150,000 reserve. It only does so **if** caching works and the cheap model is used for routine chat.
- The app as wired today would cost several times the reserve at the same usage. **Photos are almost all of it.**
- One price in the sheet (Gemini 3.1 Flash-Lite) could not be confirmed and is marked so. One price rise date comes from a single source. Check both before relying on the totals.
- The sizes of messages and photos are the brief's guesses. The meter in `tools/ai-policy.mjs` will give real ones once a provider is connected.

## 6. The trip, step by step

A member types to Muhammad: **"I'm going to Dubai for three days and won't have a gym."**

1. Muhammad asks one thing only: "Which day do you leave?" It does not guess a date.
2. The member says "tomorrow". Muhammad shows **one** card for those three days:
   - Training: the sessions that fall on those days use the kit they have with them, same muscles. Any sore area they declared is still worked around.
   - Movement: a walk on the other days, as long or short as suits.
   - Food: targets stay the same. Eating-out ideas stay halal and leave out what they avoid.
   - Recovery: keep usual sleep times. If the time difference is known it is stated as a fact (Dubai is one hour behind Karachi).
   - Reminders: gym reminders go quiet for those days only.
3. Three buttons: **Accept**, **Review**, **Keep current**.
   - **Review** shows it day by day.
   - **Keep current** changes nothing at all.
   - **Accept** saves one record. It works with no connection and says so.
4. On each trip day, when the app is opened, today's session switches to the travel kit. It is left alone if the session is already done or started, if the coach set that day, if the member already changed today themselves, or if anything says training should stop.
5. If the coach edits the weekly plan while they are away, that edit stands. The trip never rewrote the plan, so there is nothing to put back.
6. When the dates pass, the usual plan is simply there. Home says "Welcome back".
7. **Cancel** is on Home and on the chat card. Today goes back to the usual session unless it is already done.

Also covered by tests: saying the same trip twice gives one trip; a second trip that overlaps is pointed out before anything changes and takes the shared days only on Accept; a preview goes stale after a day or when the plan changes, and a fresh one is shown; another account on the same phone cannot accept it; trips over three weeks are sent to the coach instead.

What the trip does **not** do yet: it does not change food targets, does not suggest specific restaurants, and does not tell the coach. It works when the app is opened; nothing runs while the phone is closed. The preview is in English only.

## 7. Tests

All figures are from this Mac on 25 Dec 2026, with the machine very busy. Synthetic members only.

### The full unit list

| Run | Tests | Pass | Fail |
|---|---|---|---|
| Old code (`a5c873cb`), Dubai time | 716 | 708 | 8 |
| This branch, Dubai time | 727 | 716 | 11 |
| This branch, Karachi time | 727 | 714 | 13 |

The 11 new tests are the `brief01-*` ones. What failed on this branch, and why:

| Test | Old code | This branch | What it is |
|---|---|---|---|
| `sim100`, `domaintrain-training`, `-nutrition`, `-skin`, `-mind`, `-perf` (6) | fail | fail | Speed limits ("under 20 s") missed because the Mac was busy. The checks inside pass |
| `sync-timeout`, `build-web` | fail | pass | Same cause. They happened to pass the second time |
| `study100k-evaluator`, `study100k-ledger` | n/a | fail in Karachi only | They print "Run with TZ=Asia/Dubai" and stop. By design, not from this work |
| `platetrack` | pass | stopped at the 15-minute cap in the full run; **passes when run alone** (11 minutes here, 6.5 on the old code straight after) | Image-tracking sums that none of this work touches. Slow because of load |
| `privacy-minor-gates`, `owner-inventory`, `journey-16-return-leave`, `journey-17-minor-adult-gates` (4) | pass | **failed, then fixed** | Real faults from my changes. See below |

**The four real faults the full run caught, all fixed and re-run in both time zones:**

1. A new chat helper file named the AI address without an age check of its own. It now refuses by itself for under-18s and unknown age.
2. Four new kinds of saved data (unsent messages, the typed draft, trips, memory) were not on the list that "Delete all my data" and the account-change guard use. They are now listed as personal.
3. I had reworded the line that keeps gym reminders off a held day. The original line is back; trip days are filtered separately.
4. I had dropped the second half of an age-and-consent check on one request. It is back as written.

No safety check was weakened, no test deleted, no limit raised. Tests whose expected values changed on purpose carry a dated comment saying why (all from the privacy work: the server now needs a recorded yes, and other members' messages are no longer in the prompt).

After those fixes the four tests, the trip test and the chat tests were re-run in both zones and pass. **The whole list was not run a third time** after the fixes; the nine affected tests and the guard tests were.

### The brief's named checks

| Check | Old code | This branch (Dubai and Karachi, same result) |
|---|---|---|
| `muhammad-5k --full` | 4,778 of 5,000; safety 803 of 803; 1 check failed | 4,782 of 5,000; safety 803 of 803; all pass |
| `run-heldout --set heldout2 --topics` (500 unseen cases) | 93.2%; safety 40 of 40 | 93.2%; safety 40 of 40 |
| `learn`, `twin-lab`, `chat-assistant-harness`, `chat-private`, `chat-medicine-route`, `chatbot`, `foodvision-edge`, `foodplus`, `dietplan` | pass | pass (inside the unit list) |
| 12 members, 0.1 s provider | 12 replies, slower | 12 different replies, no duplicates, faster (section 4) |
| 1,000 members at once | n/a | 1,000 of 1,000 answered (section 4) |
| 100,000 synthetic journeys (`journey100k-*`, `study100k-*`) | pass | pass in Dubai time, kept apart from the load test. These are made-up people; they say nothing about real members staying |

### Browser tests

| Test | Result |
|---|---|
| `tests/brief01-fast.cjs` (new: the trip through the real chat and Home) | 16 of 16 journey checks pass. A seventeenth check was my own mistake (it assumed the restaurant lists never load; they load by themselves when the phone is idle) and is now a recorded figure. Run once, Dubai time, before that edit |
| `tests/cloud-e2e.cjs` (the app against a pretend server) | 32 of 34. Two checks I changed on purpose both pass. "Coach sees the client" fails on the old code too. "Coach inbox says it needs you" passed on the old code and failed here: the page is read one second after a reload that was taking about twelve; the very next step clicks that inbox row and passes. I believe it is timing but **have not proved it**. Run it alone on a quiet machine |
| The other 186 browser tests | **Not run.** At this load each takes many minutes and most would time out. This is the largest gap in the testing |

### Not checked at all

- Anything on a real phone.
- Voice.
- The two database changes.
- Any live AI provider.
- Accessibility with a screen reader. The new buttons are ordinary buttons and the status lines announce themselves, but nobody listened to them.
- Urdu on the trip card (English only).

## 8. What is still needed from you, or from a server

1. **A test Supabase project**, to run the two database changes and their undo files. They have never been run.
2. **A real iPhone pass** of: chat states on poor signal, the trip from chat to Home, voice (tap, hold, a 3-second pause, no double send). Voice was not checked at all in this work.
3. **A provider connected in a test setting**, to replace the cost guesses with metered figures and to check the two uncertain prices.
4. **A decision on photos.** They drive the cost. Options: a cheaper model for the first reading, a daily limit per member, or reading on the phone first. This is yours to choose; nothing was changed.
5. **A decision on bundling the app's files**, the real fix for opening speed.
6. **Urdu wording for the trip card.** It needs someone who writes Urdu to approve it; I did not invent it.
7. Brief 02 (Instagram recipes) is on its own branch. Both changed `sw.js`, `package.json`, `js/app.js`, `js/chatui.js`, `js/food.js`, `js/foodplus.js` and `index.html`. Joining them is a careful merge, not done here. Take the higher cache number plus one.

Seen in passing and not fixed (outside this brief):

- A day-plan title can mention peanut butter for a member with a nut allergy. The items are nut-free; only the title is wrong. Reported by the Brief 02 session too.
- Four tests already failed before this work began: `master12-f-food`, `review-food-2`, `journey-01-guest-once`, `journey-04-six-facts-one-choice`.

## 9. Commands to reproduce

```bash
export NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules
```

```bash
TZ=Asia/Dubai node tests/brief01-trip.test.mjs
```

```bash
TZ=Asia/Karachi node tests/brief01-trip.test.mjs
```

```bash
TZ=Asia/Dubai node tests/brief01-fast.cjs
```

```bash
node tests/brief01-chat-worker.test.mjs
```

```bash
node tests/brief01-chat-load.test.mjs
```

```bash
node tools/ai-cost.mjs --sheet tools/ai-pricing/planning-current.json
```

```bash
TZ=Asia/Karachi npm run test:unit
```

To see an older test fail on the old code, point it at a checkout of `a5c873cb`: `B01_ROOT=/path/to/old node tests/brief01-chat-isolation.test.mjs`.

Switching on and switching back: `docs/brief-01/ROLLOUT.md`.

## 10. Cautious choices I made without asking

- A real AI provider with no sign-in check is refused unless the server says `AI_UNSIGNED=local-test-only`.
- Consent is needed even if the server setting for it is missing.
- The direct chat route stays off (`CHAT.endpoint` is empty).
- A trip never starts on a guessed date.
- A trip longer than 21 days is not handled automatically. [J]
- A pattern needs 3 different days in 21 before it counts, is never more than 70% sure, and lapses after 60 days. A stated fact is asked again after a year. [J]
- A preview is good for 24 hours. [J]
- No emergency numbers, clinician approvals or consents were invented. No clinical review register was touched.

[J] means my judgement, not a cited source. Change them freely.

---
Branch `claude/brief-01-fast-cost-3848c3`. The head commit is the one that contains this file: `git log -1 --format=%h -- docs/brief-01/OWNER-REPORT.md`.
