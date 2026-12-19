# English voice food logging on Android (plan, no code yet)

iOS comes first (see the iOS-first decision). This note is what the Android port needs so that English voice logging
works the same way: a wrong food is never logged.

## What is shared (no Android work)

- `js/voicetier.js` and `js/voicetier-ui.js` decide SURE / UNSURE / NOT CAUGHT from the words heard. They are plain
  JavaScript and run the same in the Android WebView.
- `js/voicevocab.js` builds the word list from the dish list (`buildVocab()`): dish names, alias words, everyday
  sentences ("I had a plate of nihari") with weights, the hardest desi words with pronunciations, and a hash of the list.
- The Claude fallback for unsure foods (`js/foodcloud.js`) and its rule (only a dish in the app's list can become SURE).

## What the Android plugin needs (Speech plugin, Kotlin)

The JS side already calls `Speech.listen({ lang, english, hints, … })` and `Speech.prepareVocab({ data })`. Android
should answer the same calls:

1. **English lane.** With `english: true`, one recogniser only: `en-IN`, or `en-US` if the phone has no `en-IN`. No
   Hindi lane.
2. **n-best.** Ask for `RecognizerIntent.EXTRA_MAX_RESULTS = 5` and send the other results as `nbest` in the `final`
   event, and per-word alternatives (if the engine gives them) as `wordAlts`. They only feed "Did you mean" choices.
3. **Speech biasing (Android 13+).** `SpeechRecognizer` on Android 13 (API 33) and later accepts biasing strings:
   - On-device recogniser (`SpeechRecognizer.createOnDeviceSpeechRecognizer`, API 31+): pass the words as
     `RecognizerIntent.EXTRA_BIASING_STRINGS` (API 33+). Use `hints` from `Speech.listen` (the hardest desi words,
     up to 100) plus the dish names from `prepareVocab` data (top phrases by count). Keep the list short: very long
     lists are cut or ignored by some engines.
   - Check `SpeechRecognizer.isOnDeviceRecognitionAvailable(context)` and that the `en-IN` model is installed
     (`checkRecognitionSupport`, API 33+); if not, offer `triggerModelDownload` once and fall back to the normal
     recogniser without biasing.
   - Pronunciations: Android has no public API for custom pronunciations; skip `terms`.
4. **prepareVocab.** On Android, store the hash and the chosen biasing list (top ~500 phrases by count) and answer
   `{ ready: true }`; nothing needs building. Below Android 13 answer `{ ready: false, reason: 'needs-android-13' }`.

## How to check it

- Run `node tools/eval-voicetier.mjs <phrases.json> <android-transcripts.jsonl>` on the same recordings used for
  iOS (tools/eval-stt on the `claude/fx-aieval` branch) once Android transcripts exist. The number to watch is
  "SURE-but-wrong": it must stay at 0.
- Then the found-as-SURE count, with and without biasing.
