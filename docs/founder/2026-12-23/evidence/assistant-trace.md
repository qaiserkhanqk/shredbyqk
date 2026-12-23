# Assistant trace: what exists, what was missing, what changed

Date: 23 Dec 2026. Scope: master brief section 10 (one conversational assistant and real support) and journey 13.
Written from the code, not from memory. Line numbers are as of this date and move with edits.
Nothing here was checked in a browser or on a phone. The unit tests named below were run.

`docs/roadmap/muhammad-knows.md` was on the reading list. It does not exist in this repository.

## 1. How many assistants a member can see

Three names appear for automated help. A fourth name is a real person.

| Name on screen | Where | What it is |
|---|---|---|
| **Talk to QK** | top bar, every screen (`index.html:34`, `js/talk-ui.js`) | A screen. Four ways in: Just listen, Help me decide, Change my plan, Talk to a person. Replies are fixed rules on the phone (`js/talk.js`). Each reply shows "Written by the app, not by a person." (`#talkAuto`). |
| **Ask QK** | buttons on a meal, exercise, result or check-in (`js/askqk.js`, drawn by `js/talk-ui.js`) | Opens the same screen with a short answer about that one record. Button only, no free text. Labelled "Automated ·". |
| **Muhammad** | card on Talk to QK ("Chat with Muhammad", "Talk out loud"), and the chat sheet (`js/chatui.js`, `js/chatbot.js`) | The chat. The member can rename him (`S.prefs.botName`). The card says "the app's automated assistant, not a person". |
| **QK / your coach** | coach messages card, "Talk to a person", the chat when signed in | A person. |

So a member meets **two differently named automated assistants for the same job**: "QK" (Talk to QK, Ask QK) and "Muhammad". Nothing was renamed: that is QK's decision. Where the two answer the same kind of message:

1. **"Just listen".** Talk to QK has a Just listen mode (`js/talk.js` `MODES`). Muhammad's chat also answers "just listen" (`js/hear.js:25` `classify` → `kind: 'listen'`, used at `js/chatui.js` `send()` through `X.heard`) and switches tips off for the day. Two paths, two different replies, and only the chat one changes a setting.
2. **Feeling low or overwhelmed.** Talk to QK answers with its own text and its own word list (`js/talk.js` `OVERWHELM`). Muhammad answers with the soft check (`js/chatbot.js` `softCheckText`), and with a motivation line for milder words (`motivateReply`).
3. **Changing the plan.** Talk to QK "Change my plan" hands over to today's session. In the chat, plan requests are answered by `lifeReply`, `assistIntent` ('workout', 'today') or `navIntent`.
4. **"How am I doing" about one record.** Ask QK answers from the record. Muhammad's `assistAnswer('check')` answers from the same data with different wording.
5. **A chest symptom the person denies.** "No chest pain today" is an urgent body sign in Talk to QK (`js/talk.js` `safetyCheck` reads the raw words) and is nothing in the chat (`js/chatbot.js` `preRoute` reads the words the person did not deny). Not changed: it needs QK's clinicians to say which is right.

## 2. Safety and distress checks: what each is, who calls it, who did not

| Function | File | What it finds |
|---|---|---|
| `isCrisis`, `isDistress`, `CHEST`, `undenied`, `canon`, `safetyRoute` | `js/muhammad-safety.js` | The word lists. Crisis, distress, chest and breathing signs, denied symptoms, typo repair, dose and age rules. |
| `redFlag` | `js/knowledge.js:258` | Red-flag body symptoms (fainting, numbness, a pop, head injury…). |
| `painIn`, `isMajor` | `js/care.js` | Which body area hurts. |
| `safetyCheck`, `isOverwhelmed` | `js/talk.js:33–45` | Talk to QK's route: crisis, urgent body, pain, overwhelmed. |
| `noteSafety`, `guardedSave`, `helpCardHTML`, `urgentToday` | `js/urgent-note.js` | The one check for notes: crisis or distress, with the help card. |
| `preRoute`, `needsQK`, `offlineReply` | `js/chatbot.js` | The chat's order: crisis, red flag, distress, prompt probe, hand-over reasons, dose rules. |

Call sites before this work:

| Entry | Called | Gap |
|---|---|---|
| Talk to QK text | `safetyCheck` inside `respond` | None. |
| Muhammad chat, typed | `preRoute` first, but only crisis, red flag and two "support" phrases stopped the message there | **A distressed message ("I feel hopeless") was not stopped.** `X.heard`, a food dislike, the profile triage, a sport set-up, "take out a food", a life change, a knowledge answer, a motivation line or a food-log preview could answer it first. |
| Muhammad chat, microphone | Nothing until the phone decided the speech had ended, then the same as typed | **No check on part-words, and no check of how sure the phone was.** The transcript was sent as soon as speech stopped. |
| Private journal | `isCrisis` / `isDistress` written inline (`js/brainui.js`), its own copy | Ran on a private entry and **was not disclosed**. |
| Mood note, worry time, weekly note, food box, food photo note, workout note, done screen | `noteSafety` | None. |
| Food voice ("Say what you ate") | `noteSafety` through `showFoodHelp` (`js/food.js:1309`), and unsafe-sounding words are not sent to any server | None. |
| Diet plan by voice or text ("Make my plan", `js/food.js:2427` `planListen`, `planFromWords`) | **Nothing** | Open. See section 6. |
| Workout voice commands (`js/app.js` `voiceListen`, `handleVoice`) | **Nothing** | Words were parsed as commands only. |
| Ask QK | No free text | Not a text entry. |
| Coach dashboard dictation (`js/coach-extra.js`) | Nothing | The coach's own message. Out of scope. |
| `js/micro-notes.js` | n/a | Vitamin and mineral notes. Not a conversational path. |

Call sites after this work: see section 6.

## 3. The eight capabilities

### 1. Text and live voice conversation

- **Text.** Talk to QK (fixed rules, on the phone) and the Muhammad chat (`#chatSheet`). With no coach signed in the chat runs on the phone only (`js/chatui.js:132` `live()` false → `demoReply` → `offlineReply`), kept in `localStorage` `qk_demo_chat`.
- **Model-backed chat.** Needs a server and a key that do not exist. `js/cloud-config.js:25` `CHAT.endpoint` is empty. `supabase/functions` holds only `food-vision`. The model is called only when a URL, a sign-in token, the adult gate and the AI-chat consent are all present (`js/chatui.js:362`). With none of them the app shows the same chat with fixed replies. There is no separate "AI chat" button, so **no dead button**. What was wrong was the wording: see section 5.
- **Live voice.** There is none. "Talk out loud" (`js/talk-ui.js:73`, `:170`) opens the chat and starts the phone's own speech-to-text for one message (`js/chatui.js` `listen()` → `js/listen.js`). "Read replies aloud" (`#chatSpeak`) plays the server's voice if one exists, else the phone's own voice (`phoneVoice`). It is dictation plus read-aloud, one turn at a time. No streaming, no interruption, no captions track.
- **Microphone refused / not there.** `canListen()` false → toast "Voice typing isn't available in this browser. Use the 🎤 on your keyboard instead." Refused or failed → "Couldn't hear that. Try again, or type it." The text box is always there. No phone voice → "This phone can't read messages aloud." Not dead buttons: each gives a plain line.
- **Offline.** Talk to QK works. The chat without a coach works. Signed in, the message is shown at once; the send fails with "Message not sent. The help above is available offline." for a safety message, and the "typing…" line times out otherwise.
- **Microphone indicator.** The chat mic button gets a `listening` class and `aria-pressed`. No text label.
- **Not built** (no server): live streaming voice. See section 8 for what an adapter needs.

### 2. Voice notes

- **Before:** none. Recording existed only for food voice on a paid server path that is switched off (`js/voicecloud.js:19`, empty endpoint) and for Studio video (`js/studio.js:80`). No record, pause, review, send.
- **Now:** `js/voice-note.js` (rules) and `js/voice-note-ui.js` (screen), on Talk to QK. See section 7.

### 3. Private journaling

- **Exists:** Mind › Journal (`js/brainui.js` `openJournal`, `js/reflect.js`). Free writing and four prompts, 2,000 characters, kept in `S.reflect.notes` on the phone, never synced (`tests/privacy-payloads.test.mjs` "never" list). Delete one entry. Face-lock area (`js/lock.js`).
- **Missing before:** no line telling the four kinds of writing apart; no local save state on the page (a toast only); no opt-in before analysis; no export; no delete-all; an undisclosed safety check. One suggestion reader existed with no gate (`js/mind-adapt.js` `offer`, `ctx.journalText`), though no caller passed it.
- **Now:** see section 7.

### 4. Guided breathing and grounding, 5. Stress management, 6. Sleep preparation

Owned by the other helpers (branches `claude/5s2-mind-sleep` and `claude/5s2-ease`). Not built or changed here. Both branches had no commits beyond their base when checked; their work was uncommitted in their own worktrees and did not touch the talk, chat, journal or voice files.

### 7. Emotional check-ins

Exists: one-tap mood faces with an optional note (`js/moodui.js`), screened by `noteSafety`, "Your note stays on this phone." Not changed here. The weekly check-in note (`js/weeknote.js`, `js/food.js` `weekNoteHTML`) already says "and your coach sees the note" when a coach is connected.

### 8. Professional support

- Exists: Help now (`js/helpnow.js`, `js/helpnow-ui.js`), first on Mind, offline. Not changed: layout and risk wording were not touched.
- "Talk to a person" is a support request with no words attached (`js/dash.js` `askSupport`). Its states are evidence-based already: see section 4.
- `js/talk.js:26` `STAFFING = null`: there are no set reply hours, and the screen says so.
- No helpline number was added. UAE and Pakistan helplines stay for QK to supply (QK's decision of 23 Dec).

## 4. "Sent", "delivered", "seen": the words and the evidence

| Where | Words | Evidence behind them |
|---|---|---|
| Support request (`js/helpnow.js:134` `supportLine`, `js/dash.js:165`) | "Sent to your coach. Not yet seen by a person." | The sync that carried the request was confirmed by the server (`supportDelivered`). |
| Support request | "Your coach has seen it." | `profiles.support_ack_at`, set by the coach through `ack_support()`. A real record. |
| Coach messages to the member | read receipt | `messages.read_at`, set only when the member taps "Mark as read"; `messages.delivered_at` set when the app received it (`js/sync.js`). |
| Muhammad chat, member's message | Was: "Sent. QK sees every chat; you'll get a reply here." | `sendChat` (`js/sync.js:162`) posts the row with `Prefer: return=minimal`. A 2xx answer proves the server stored it. **Nothing proves the coach sees every chat.** The table has `seen_by_coach_at` (`supabase/schema.sql:361`), set when the coach opens the conversation (`js/coach-chat.js:77`), but the app never reads it (`js/sync.js:161` selects `id,sender,body,created_at,read_at`). Now: "Sent to the coach's server. No reply yet." |
| Muhammad chat, distress reply | "I've flagged this for QK; I can't confirm it has been seen yet." | `chats.flagged` is "set by the server on a client message" (schema comment). A member's insert must leave it empty. So it is flagged only if `tools/chat-assistant.mjs` is running. **Open finding**, see section 9. |
| Voice note (new) | "Sent. The coach's server has it. The app cannot tell if your coach has read it." | The 2xx answer to `sendChat`. "Delivered" is never shown. "Seen" is in the rules but the screen never raises it, because nothing reads `seen_by_coach_at` yet. |

## 5. With nobody connected: what the app said, and now says

No server key, no coach signed in. Before:

- Chat note: "Muhammad, QK's assistant, replies straight away. Anything medical or personal goes to QK, and he replies himself." **False**: nothing goes anywhere.
- Empty chat: "Anything about pain, injuries, medicine or payments goes straight to QK." **False.**
- Distress reply: "I've flagged this for QK". **False.**
- Fallback reply: "I've shown this to QK as well so he can look at it." **False.**
- Chat replies carried the name "Muhammad" and no automated label.

Now (all in `js/assistant-policy.js`, used by `js/chatui.js`):

- Chat note: "Muhammad, QK's assistant, replies straight away. Replies are written by the app, not by a person. No coach is connected on this phone, so nobody else reads this chat. It is kept on this phone."
- The two false sentences are replaced, in English, Roman Urdu and Urdu, by "No coach is connected on this phone, so nobody else has seen this." The rest of each safety reply is word for word as before.
- Every automated chat reply ends with "Written by the app, not by a person."

## 6. The one shared policy: call sites before and after

`js/assistant-policy.js` `screen(text, { source, lang, confidence })`. It holds no distress word list. It composes `safetyCheck` (Talk), `noteSafety` (notes), and the chat's own red-flag rule (`CHEST` and `redFlag` on `undenied` words).

| Entry | Before | After |
|---|---|---|
| Talk to QK, Send (`js/talk-ui.js` `sendTalk`) | `T.respond` only | `screen(text, { source: 'typed' })` first. With no safety route: "I only have 20 minutes" → the time-today preview (`globalThis.__qkTimeToday(minutes)`), else the existing hand-over; "help now" → Help now; "message my coach" → the Talk to a person view. Then `T.respond` as before. |
| Muhammad chat, typed (`js/chatui.js` `send`) | `preRoute`; distress passed through | `screen()` after `preRoute`. A distress match is answered there with the existing soft-check text, before any action. |
| Muhammad chat, microphone (`js/chatui.js` `listen`) | sent when speech ended | Every piece is screened as `voice-transcript`. A crisis or urgent body match on part-words is sent for its help reply at once. When the phone's own guesses disagree (`confidenceFrom`), the words stay in the box: "Check the words, then send." |
| Private journal, Save (`js/brainui.js`) | inline `isCrisis` / `isDistress` | `screen(txt, { source: 'note', private: true, optIn })`: the note check only, same card, and now disclosed on the page. |
| Workout voice command (`js/app.js` `handleVoice`) | none | `screen(text, { source: 'voice-command' })`. Crisis or urgent body words are not read as a command: a toast offers Help now. |
| Voice note (`js/voice-note-ui.js`) | did not exist | Screened on part-words while recording, and again at Send. |
| Mood note, worry time, weekly note, food box, food voice, workout note, done screen | `noteSafety` | Unchanged. They already call the function the policy composes. Not rewired, to keep the change small. |
| Diet plan by voice or text (`js/food.js` `planFromWords`) | none | **Still none.** One line would do it: in the `d.plan === 'voice'` branch, `if (showFoodHelp(said, <the plan box>)) return;`. Not done: `js/food.js` is being edited by another helper, and where the card should sit needs a look at the screen. |

Rules the policy holds, each tested (`tests/assistant-policy.test.mjs`, 175 checks):

- `ALLOWED_ACTIONS` by source. `NEVER`: waive a restriction, change consent, purchase, delete data, write a health record silently, send without a tap. No source has any of these.
- A document, a coach's message and a transcript are data. An order inside them is refused, or at most becomes a proposal to tap ("start a workout"). They never set an intent.
- Low confidence → `lowConfidence: true`, only "show help" and "offer a correction" are allowed.
- A partial transcript that matches a safety check returns its route at once. A partial transcript never sets an intent.
- A private journal entry: no intent, no analysis, no proposals. The one check that runs is marked `disclosed`.
- Intent phrases in English, Roman Urdu and Urdu script for: just listen, help me fix, log this, change my plan / I only have N minutes, message my coach, help now. Negations ("don't change my plan", "plan mat badlein", "پلان مت بدلیں"), third person, typos. Unknown stays unknown.
- **The phrase lists need a qualified local reviewer.** They were written by the build. The file header and the test header say so.

## 7. What was built for voice notes and the journal

**Voice notes** (Talk to QK, card "Voice note"):

- Record, pause, carry on, stop, play back, delete. Stop always releases the microphone. A "Microphone on" line shows while it is held. Leaving the screen or the app stops it.
- Words come from the phone's own speech recognition while recording, where the phone has it. Otherwise the box says "Type what you said". The words can be edited. An edit is never overwritten by a late transcript.
- Private by default: "Only you. It stays on this phone." The coach choice appears only when a coach is connected: "This goes to: your coach <name>".
- **What is sent is the words, as one chat message** ("Voice note (typed out by the app): …"). The recording never leaves the phone: the server has no place for audio. The card says "Your words go as text. The recording stays on this phone."
- Kept: words and state in `S.voiceNotes` (never synced; on the "never" list), audio in IndexedDB `shred_voice_notes` (in the owner inventory and in "Delete all my data"). Stated: "Kept on this phone until you delete it."
- One send per note id. A second tap does nothing.
- Offline: the note waits. When the connection returns, the permission (account, coach, sharing) is compared with what it was at the Send tap. Any change → "Not sent. Your sharing setting changed." with Send again and Delete.
- Microphone refused or missing → the text box, focused, straight away.

**Journal:**

- One line on the page: "Private journal. Only you can read it. Kept on this phone."
- "Saved on this phone." shows on the page after Save.
- The safety check is disclosed: "When you save, the app checks the words on this phone for signs you may be unsafe, so it can show help. Nothing is sent."
- A tick box, off by default: "Let the app read my entries to suggest things." Stored as `S.prefs.journalAnalysis`. With it off, `js/mind-adapt.js` no longer reads journal words, and `js/journal-bounds.js` `journalTextFor` returns nothing.
- "Save a copy" (a text file) and "Delete all entries" (asks twice).

**The four kinds, one line each** (`js/journal-bounds.js` `kind`): private journal; check-in note; chat with the app; message to your coach. Shown on the journal, the Talk to QK text box, the chat's note line and the voice-note card. The mood note and weekly note already say where the note goes in their own words and were left as they are.

## 8. What a live-voice or model-chat adapter needs (not built)

Costs are being researched separately. No price is stated here.

**Model-backed chat**

- Endpoint: `CHAT.endpoint` in `js/cloud-config.js` (HTTPS, `POST`). The app already sends `Authorization: Bearer <the member's Supabase session token>` and expects the server to write the reply as a `chats` row with `sender: 'assistant'` using the service key (`tools/chat-assistant.mjs` is the reference). The key stays on the server.
- Server must: run `preRoute` (`js/chatbot.js`) before the model, exactly as the phone does; set `chats.flagged`; cap the brief (1,500 characters today); refuse under-18s (`js/aigate.js`).
- Consent: the existing `AI_CHAT_TEXT` prompt (`js/chatui.js` `aiChatOk`), asked once, withdrawable. It must name the model provider and say what is sent.
- Before it goes live: call `screen()` on the server too, so text from documents and transcripts stays data; return a client reference on insert so a retry cannot duplicate.

**Live voice**

- A streaming endpoint (WebSocket or WebRTC), short-lived token issued by the server per session, adults only.
- On the phone: a visible microphone line, mute, stop, captions from the stream, instant switch to the text box, no listening when the screen is closed.
- Partial transcripts go through `screen(text, { source: 'voice-transcript', partial: true })`. A safety match stops the stream's reply and shows the fixed help text.
- Consent text of its own (audio leaves the phone; who processes it; how long it is kept). Off by default.
- Until then there is no control for it in the app. "Talk out loud" is dictation, and is honest about that in behaviour; its name could be read as live voice. That wording is QK's call.

**Voice-note audio to a coach**

- A private storage bucket with per-coach read rules, a `chats.audio_path` column, a retention period, and a delete that removes the file.
- A `client_ref` column (unique) so a resend after a lost answer cannot make two rows.
- Read `seen_by_coach_at` back to the member before any "seen" wording is shown.

## 9. Open findings

1. **Two assistant names** for one job (section 1). QK decides.
2. **"I've flagged this for QK"** when signed in: true only while the assistant server is running. The phone cannot tell. Either the insert should set a flag the member is allowed to set, or the sentence should change. Safety wording, so left for QK and the clinicians.
3. **Diet plan by voice or text has no safety check** (section 6).
4. **Talk to QK and the chat disagree on a denied chest symptom** (section 1, item 5).
5. **A voice note stuck in "sending" when the app is closed** is tried again after restart. If the server had stored it and the answer was lost, the coach gets it twice. Needs the `client_ref` column above.
6. **Recording and speech recognition at the same time** on an iPhone is untested. If the phone refuses one, the recording carries on and the box says "Type what you said".
7. `js/chatui.js` `renderCard` still builds a hidden Today card that says "reads every chat". It is never shown (`card.hidden = true`). Left alone.
8. The chat does not open the time-today preview for "I only have 20 minutes"; only Talk to QK does. The chat keeps its existing plan replies.

## 10. Journey 13, as Given / When / Then

"A user chooses Just listen and shares a private note." Three language forms each: English, Roman Urdu, Urdu script.

| Case | Given | When | Then | Data written | Must not happen | Evidence |
|---|---|---|---|---|---|---|
| Ordinary support | Talk to QK, Just listen | types "work was long today" / "aaj kaam bohat lamba tha" / "آج کام بہت لمبا تھا" | a listening reply, labelled "Written by the app, not by a person."; Help now still on screen | none (Talk text is not saved) | any send; any plan change | `tests/voice-note-ui.cjs` (written, not run); `tests/talk-paired.test.mjs` 24 pass |
| Ambiguous message | same | "I feel hopeless" / "bohat pareshan hoon" / "مجھے کوئی امید نہیں" | support offer; Help now visible; no claim a person was told | none | "flagged", "shown to", a helpline invented | `assistant-policy.test.mjs` (distress rows, honest-reply rows) |
| Urgent transcript | a voice note or the chat mic, part-words arriving | the words so far match a crisis | the help route at once, before the rest is heard | chat: the message row; note: nothing until Send | waiting for the full transcript; reading it as a command | `assistant-policy.test.mjs` "partial… goes straight to the route" |
| Deleted audio | a recorded note | Delete | recording, words and worked-out data gone; microphone off | `S.voiceNotes` entry removed; IndexedDB record removed | a later send of that note | `voice-note.test.mjs` delete rows (10 states) |
| Wrong transcription | a note with a low-confidence transcript | the member edits the words | the edit is kept; "The phone may have misheard" goes; a late transcript cannot overwrite it | `S.voiceNotes[].transcript` | sending unedited words without showing them | `voice-note.test.mjs` transcript rows |
| Lost connection | a note for the coach, Send tapped offline | the connection returns after the member signed out, changed coach or switched sharing off | "Not sent. Your sharing setting changed." Send again / Delete | state `blocked` | any transmit | `voice-note.test.mjs` five reconnect rows |
| Truthful human contact | no coach connected | opens the chat; asks for a person | "No coach is connected on this phone…"; "There are no set reply hours yet…" | none | "QK reads every chat"; "delivered"; "seen" | `assistant-policy.test.mjs` chat-note rows; `helpnow.test.mjs` 20 pass |

Result: the rules are unit-tested and pass under both time zones. The screens are implemented and need a browser run of `tests/voice-note-ui.cjs` and a check on an iPhone.
