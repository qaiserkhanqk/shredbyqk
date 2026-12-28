# Mind: five-star build-out

Branch `claude/5s-mind`, built on `6204b280` (`claude/five-star`). 22 December 2026.
Benchmarks: Headspace, Calm and Wysa, **from their public feature sets as known to the builder, from memory; not
re-checked online for this document**. Treat the competitor columns as a reasonable picture, not as evidence.
Rule from the roadmap: this department is called **"built out"**, not "5/5". No score is awarded from code alone.

Nothing in this work changes, moves, folds, restyles or rewords the "Help now" screen, an emergency number, any
self-harm or risk wording, the support sheet in Peace, or any rule that decides when support shows. No mood rule was
changed. No questionnaire or score was added. No sign-off or review status was changed in either direction.

## 1. What was already there (audit of the code, not a guess)

Read: `js/mood.js`, `moodui.js`, `mind.js`, `mind-adapt.js`, `mindview.js`, `reflect.js`, `calm.js`, `sukoon.js`,
`helpnow.js`, `helpnow-ui.js`, `safety.js`, `urgent-note.js`, the Mind parts of `brainui.js`, `braincheck.js`,
`healthhub.js`, `today.js`, `app.js` and `index.html`, and the tests under `tests/mood*`, `tests/sukoon*`,
`tests/helpnow*`, `tests/mind-*`, `tests/reflect*`.

| Area | What the code does | Where |
|---|---|---|
| Help now | First button on Mind, above everything. A screen with emergency numbers and steps; works offline; no questionnaire. A "What would help right now?" card sits under it. | `js/helpnow.js`, `helpnow-ui.js`, `safety.js`, `index.html` |
| Daily mood check-in | Five faces, three energy levels, one optional line (120 characters). Today only. "Skip" and "I need support" are on the card. A note is checked for risk wording before it is saved. | `js/mood.js`, `moodui.js` |
| What low mood does | Three lowest days in a row: a care card from Muhammad, closable. A longer pattern adapts suggestions (`mind-adapt.js`). The coach sees only a count of low days, and only if the person switched sharing on. | `js/mood.js` `careDue`, `forSync`; `js/mind-adapt.js` |
| Mood chart | Bars for 7 or 30 days, and patterns after 14 days. | `js/moodui.js`, `js/mood.js` `patterns` |
| Weekly mood check | A button opens a four-question check with a plan. It existed before this work and was not touched. | `index.html` `#moodCheckGo`, `js/braincheck.js` |
| Recent changes | Mood and sleep this week against last week, as averages. | `js/healthhub.js` `renderRecent` |
| Peace (Sukoon) | Paced breathing timer: 2, 3, 5 or 10 minutes; tension 0 to 10 before and after; a support sheet first at 9 or 10; sound or vibration cue; reduced motion (fade, no scaling); background tones; history and a four-week view; a daily reminder. Two patterns: 5 in 5 out, and cyclic sighing. | `js/calm.js`, `js/sukoon.js` |
| Faith content | Recitation and dua in Peace: offered as a choice, off until chosen, and off entirely after "leave faith out". | `js/calm.js` `faithOn`, `secular` |
| Reflection | Three good things, a private journal (four prompts, 2,000 characters, delete, risk check), visualisation, worry time, 5-4-3-2-1 grounding. | `js/reflect.js`, `js/mind.js`, `js/brainui.js` |
| Privacy | All of it lives in `S` on the phone. It is in the backup file and removed by "Delete all my data". Sync leaves mood detail, stress, calm and notes out. | `js/owner.js`, `js/sync.js`, `docs/roadmap/privacy.md` |

Gaps found in the audit:

1. Two advice cards tell people to "breathe in for 4 seconds and out for 6" and say the Peace page has a timer
   (`js/braincheck.js`, `js/heartplan.js`). The timer had no such pattern.
2. A note written on an earlier day could never be read again. Only today's showed.
3. The chart could not show an earlier week, and nothing described a week in words.
4. The app suggests "a 20-minute wind-down tonight" (`js/brain-rules.js`) and says "Time to wind down" on Home at
   night. There was no routine to follow.
5. Nothing greeted someone who came back after time away.
6. A new person saw one line about the chart and nothing about what the week view would be.
7. Faith wording reached people who had not chosen it, in two places: "Alhamdulillah for…" on the gratitude sheet
   (everyone), and "a short recitation and a dua" on the Home calm card (anyone whose focus is calm).
8. There was no way to save one's own mood log as a readable file. The backup file holds it, but as raw data.

## 2. Feature table against Headspace, Calm and Wysa

| Feature | Headspace | Calm | Wysa | Shred before | Shred now |
|---|---|---|---|---|---|
| Crisis help one tap away | SOS sessions; signposting | signposting | SOS screen with helplines and grounding | Yes, first on Mind, offline | Unchanged |
| Daily mood check-in | Yes | Yes | Yes | Yes | Unchanged |
| Mood history to read back | Yes | Yes | Yes | Chart only; old notes unreadable | **Week by week, with notes** |
| Week described in plain words | Partly | Weekly view | Partly | No | **Yes, no verdicts** |
| Remove an old note | Not known | Yes | Not known | No (today's only) | **Yes; the check-in stays** |
| Save own mood log | Not known | Not known | Not known | Raw backup only | **Text or spreadsheet file** |
| Paced breathing timer | Yes | Yes, several patterns | Yes | 2 patterns | **5 patterns** |
| Breath-hold patterns (box, 4-7-8) | Yes | Yes | Yes | No | **Yes, with a caution** |
| Reduced-motion breathing | Not known | Not known | Not known | Yes | Yes, covers the new patterns |
| Evidence shown beside a pattern | No | No | Some | Yes for the two | **Yes for all five, with its limits** |
| Wind-down routine | Yes (audio) | Yes (audio) | Sleep tools | A suggestion only | **A five-step checklist, no audio** |
| Sleep stories, sleep music | Yes | Yes | Yes | No | No (needs licensed audio) |
| Guided meditations, courses | Yes, large library | Yes, large library | Yes | No | No (needs recorded audio) |
| Journal or reflection | Limited | Yes | Yes, in chat | Yes | Unchanged; wind-down opens it |
| Gratitude | Yes | Yes | Yes | Yes | Unchanged, faith line now opt-in |
| AI chat for low mood | Yes (Ebb) | No | Yes, the core | No | No (needs clinical review) |
| Human coach or therapist | Yes, some markets | No | Yes, paid | No | No (needs a partner) |
| Coming back after a gap | Reminders | Reminders, streaks | Check-in message | Nothing | **A welcome-back card, no guilt** |
| Streaks | Yes | Yes | No | No | No, on purpose |
| Faith content | No | No | No | Yes, opt-in | Opt-in, two leaks closed |
| Data kept on the phone | No, account | No, account | Anonymous account | Yes | Yes, new data too |

"Not known" means the builder does not know, not that the feature is absent.

## 3. What was built

Five new files, all logic outside the shared files:

| File | What it holds |
|---|---|
| `js/mind-breath.js` | Three more patterns, the pacer for breath holds, sources, the caution. Pure. |
| `js/mind-week.js` | The week view in words, how far back the log goes, removing a note, the text and CSV copies. Pure. |
| `js/mind-winddown.js` | The five steps, which night a moment belongs to, ticks, the wording. Pure. |
| `js/mind-return.js` | Last Mind activity, when the welcome-back card shows, putting it away. Pure. |
| `js/mind-plus-ui.js` | Draws the three cards. No rules of its own. |

Hooks in shared and existing files (all thin, each with a dated comment):

- `index.html`: two empty hosts. `#mindBack` sits between the help card and the mood check-in. `#mindPlus` sits under
  "Recent changes". Both are below the Help now button.
- `js/app.js`: one import, one `initMindPlus(...)`, one `renderMindPlus()` in the Mind branch, and `faith` added to
  the facts the Home card reads. The last line is still `globalThis.__shredGuard?.booted();`.
- `css/styles.css`: one block appended at the end.
- `sw.js`: five precache entries. `CACHE` was not bumped.
- `package.json`: four unit tests and one browser test added.
- `js/sukoon.js`: `PATTERNS` gains the three patterns; `breathAt` hands patterns with a hold to the new pacer. The
  two older patterns and their pacer are untouched.
- `js/calm.js`: the pattern note and the caution under "Breathing style"; the word "Hold" with seconds left; a hold
  plays no chime; `startCalmNow` accepts a goal for that visit only.
- `js/brainui.js`: the gratitude line shows "Alhamdulillah for…" only when faith content is chosen; the journal can
  open on a named prompt.
- `js/today.js`: the Home calm card names the recitation and dua only when chosen.
- `js/owner.js`: `mindPlus` added to the personal-data list under "mind and wellbeing".
- `tests/privacy-payloads.test.mjs`: `mindPlus` added to the "never sent" list (a key added, nothing relaxed; dated
  comment in the file).

### What changes on the screen

1. **Peace, Settings, Breathing style.** Three more choices: "Longer breath out: 4 s in, 6 s out", "Box breathing",
   "4-7-8". Each shows one line on what the evidence is and how thin it is. The two with holds show a caution. During
   a session the screen says "Hold · 3" and counts down. With reduced motion the circle fades and never scales.
2. **Mind, "Your week".** Seven day cells, Monday to Sunday. Then plain lines: "3 check-ins so far this week.", "Most
   often: Okay (2 days).", "From Okay (Mon) to Good (Wed).", "Also this week: 1 breathing session." Earlier and Later
   move week by week. "Day by day" shows each day's word, energy and note. "Remove note" asks once, then removes the
   words and keeps the check-in. "Save a copy of my mood log" saves a text or spreadsheet file.
3. **Mind, "Wind down for sleep".** A fold with five steps: lights low; write tomorrow's list (opens the journal on
   that prompt); slow breathing for five minutes (opens Peace on the night goal); three good things (optional); phone
   down. It opens by itself from 21:00 to 04:00. No count of nights is kept on screen.
4. **Mind, "Welcome back".** After seven days with nothing done in Mind, one card: "Nothing to catch up on. What you
   saved before is still here, on this phone. Start wherever suits you today." Two buttons: "Two minutes of slow
   breathing" and "Not now". It never says how long it has been. It is not drawn while the low-mood care card is up.
5. **Empty state.** A new person sees what "Your week" will show and that one tap starts it.
6. **Faith wording.** Someone who has not chosen faith content no longer sees "Alhamdulillah for…" on the gratitude
   sheet, or "a short recitation and a dua" on the Home calm card. Someone who chose it sees both as before.

### Saved data

One new key, `S.mindPlus`: `{ wind: { nights: { 'YYYY-MM-DD': [step ids] } }, backSeen: time }`. Up to 60 nights.
The breathing choice uses the existing `S.calmPrefs.breath`. Removing a note edits the existing `S.moodLog`.

- **Stays on the phone.** Sync does not read it. `tests/privacy-payloads.test.mjs` runs the real sync with a marked
  record in every personal key and checks nothing from `mindPlus` leaves. `tests/mind-return.test.mjs` checks that no
  sync or coach file names it and that no new file makes a network call.
- **In the backup file and the wipe.** `mindPlus` is in `js/owner.js` `PERSONAL`, so "Save backup file" includes it
  and "Delete all my data" removes it with the rest of `S`. `tests/owner-inventory.test.mjs` enforces the list.
- **Nothing new for a coach.** No coach view was touched.

### Numbers and their sources

Sources were looked up on PubMed on 22 December 2026. [J] marks a judgement with no trial behind it.

| Number | Value | Source |
|---|---|---|
| 4 s in, 6 s out | 6 breaths a minute, longer breath out | Rate: the Peace timer's existing basis (SCIENCE.md §10). Longer breath out felt more relaxing in 30 adults: Van Diest et al. 2014, [doi:10.1007/s10484-014-9253-x](https://doi.org/10.1007/s10484-014-9253-x). The exact 4:6 split is the one the app's advice cards already name; the study used a stronger split. **[J]** |
| Box breathing | in, hold, out, hold, equal | Balban et al. 2023, [doi:10.1016/j.xcrm.2022.100895](https://doi.org/10.1016/j.xcrm.2022.100895): five minutes a day for a month improved mood; cyclic sighing did most. The trial set the count per person; 4 s is the usual count. **[J]** |
| 4-7-8 | 4 in, hold 7, 8 out | The counts define the pattern. Vierra, Boonla and Prasertsri 2022, [doi:10.14814/phy2.15389](https://doi.org/10.14814/phy2.15389): lower heart rate and systolic pressure straight afterwards in 43 healthy young adults. No longer-term data. The app says the evidence is thin. |
| Breath-hold caution | wording | **[J]**. Needs a clinician's eye. See Needs QK. |
| Writing tomorrow's list | 5 minutes | Scullin et al. 2018, [doi:10.1037/xge0000374](https://doi.org/10.1037/xge0000374): 57 young adults, one night in a sleep laboratory; fell asleep sooner than after writing about finished tasks. |
| Wind-down breathing | 5 minutes | The Peace timer's existing default. Not new. |
| Night hours | 21:00 to 04:00 | The hours Home already uses (`js/todaycard.js`). Not new. |
| Step order | list, breathing, phone last | **[J]** |
| Nights kept | 60 | **[J]**, housekeeping only |
| Welcome-back gap | 7 days | **[J]**, the same number Home uses (`js/homecontext.js` `RETURN_DAYS`). It decides when a greeting shows, nothing else. |
| Week | Monday to Sunday | The app's existing convention. |

A search for a meta-analysis of slow-paced breathing returned nothing usable, so none is cited.

## 4. Test results

Commands (from the worktree root):

```
NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/<name>.test.mjs
/private/tmp/claude-501/s/487708574527/scratchpad/run-browser.sh "$PWD" tests/<name>.cjs Asia/Dubai
```

New tests, all in `package.json` (`test:unit` or `test:e2e`):

| Test | What it proves | Result |
|---|---|---|
| `tests/mind-breath.test.mjs` | The two older patterns are unchanged. Each new pattern keeps its counts, the circle never jumps, a hold keeps the level and counts down, every pattern has a looked-up source, the caution shows for holds only, a hold plays no "breathe out" chime, the support step before a session is untouched. | 36 of 36 pass |
| `tests/mind-week.test.mjs` | Monday-to-Sunday weeks across month and year ends, the plain lines, 800 generated weeks with no verdict, advice, guilt or clinical word, removing a note leaves the low-mood run, the care card and the coach count identical, CSV cells that look like formulas are made plain text. | 38 of 38 pass |
| `tests/mind-winddown.test.mjs` | Which night 01:30 belongs to, the night hours match Home, ticks and unticks, 60 nights kept, a damaged record reads as empty, no count of nights, no cure or therapy wording, the evidence stated at its real size. | 32 of 32 pass |
| `tests/mind-return.test.mjs` | The 7-day gap, counted in calendar days; nothing for a new person; put away until the next gap; never while the care card is due; no guilt wording. Also: `mindPlus` is on the personal-data list, no sync or coach file reads it, no new file makes a network call, Help now is above both hosts, no filled button or overlay is added, nothing new carries faith wording, and the two faith fixes hold. | 45 of 45 pass |
| `tests/mind-plus-ui.cjs` (browser) | The real screens at 390 px: empty state, the week and its history, remove a note in two taps, 44 px tap targets, the saved files, wind-down by day, at night and after midnight, welcome back and its position, the care card case, the five patterns in Peace, a box session with reduced motion, the faith wording with and without the choice, no page errors. | 59 of 59 pass |

Existing tests re-run after the change:

| Test | Result |
|---|---|
| `npm run test:unit` (551 test files) | 550 pass. 1 fails: `tests/domaintrain-perf.test.mjs`, "monthly report under 100 ms at ×4". See below. |
| `tests/syntax.test.mjs`, `sw.test.mjs`, `sw-update.test.mjs` | pass (new files are in the precache; `CACHE` not bumped) |
| `tests/owner-inventory.test.mjs`, `privacy-export.test.mjs`, `coach-privacy.test.mjs` | 11 of 11, 14 of 14, 9 of 9 pass |
| `tests/privacy-payloads.test.mjs` | 45 of 45 pass on all but 2 of about 80 runs. See below. |
| `tests/sukoon.test.mjs`, `sukoon-audio`, `sukoon-tones`, `mood`, `reflect`, `helpnow` (19), `mind-adapt`, `dept-mind` (26), `brain-mind` | pass |
| Browser: `mood-ui.cjs`, `helpnow-ui.cjs`, `sukoon-fallback.cjs`, `mind-choice-1215.cjs`, `mind-recent-1217.cjs`, `mind-checkin-1215.cjs` | all pass |

Two failures that are not from this work, reported plainly:

- **`tests/domaintrain-perf.test.mjs`** times the monthly report against a 100 ms budget. It failed at 105 to 146 ms.
  The machine was running several other test suites at once (load average 13 to 16). The same test on the untouched
  base commit, run in turn with this branch under the same load, gave the same times (base 116, 125, 146, 312, 136;
  this branch 123, 118, 143, 109, 98). On a quieter moment the base measured 93 to 96 ms, so the test sits close to
  its limit. This work does not touch the monthly report. The test and its limit were left alone.
- **`tests/privacy-payloads.test.mjs`** failed twice in about 80 runs on "no blood value leaves with the switch off". The
  captured failure shows the check matched the text `26.663Z`, the seconds of a timestamp, against the marker value
  `6.66`. It is a chance collision in the test, about once in fifty runs, and it does not involve Mind data. The
  test belongs to the blood-report work, so it was left alone. See Needs QK.

The browser test waited up to 30 minutes for the shared lock on each run, so it was run three times in all: twice
with failures that were faults in the test itself (a wrong selector, a hidden element measured), then clean.

Bugs the new tests found in the new code, and fixed: a damaged wind-down record crashed the card (now reads as
empty); an opened "Day by day" fold closed when moving through a week with no check-ins (folds now stay open).

### What the tests cannot show

- How any of this feels on a real iPhone. Nothing was installed on a phone.
- Whether the vibration for a hold is felt, and how the cue sounds with a hold in the cycle.
- Whether a share sheet appears for the saved file on iOS. The browser test saw a download; on a phone
  `navigator.share` is tried first.
- Whether the wording lands well with members. That needs people, not tests.

## 5. Still missing

| Missing | Why it was not built |
|---|---|
| Guided meditations and courses | Needs recorded, licensed audio and a qualified teacher. |
| Sleep stories, sleep music, soundscapes | Needs an audio licence. |
| Chat for low mood (Wysa's core, Headspace's Ebb) | Needs clinical review, safety testing and a server. Not a thing to add quietly. |
| Human coach or therapist sessions | Needs a partner and licences. |
| Body scan, progressive muscle relaxation with a voice | Needs audio. A text version is possible; ask if wanted. |
| Wind-down reminder at a chosen time | A notification is a shared-file change in the reminders code; left for QK to ask for. |
| Wind-down linked to the existing habit tick | The habit card and this routine do not know about each other yet. |
| Mood history in Urdu | No Urdu text was added in this work, so there was no "aap" wording to check. |
| "Your week" updating the moment a journal note is saved | It updates the next time Mind opens. |
| A monthly or yearly view | The week view and the 30-day chart cover it for now. |

## 6. Not verified

- Competitor features: from memory, not checked online.
- The four studies: titles, journals and DOIs were confirmed on PubMed. The papers were not read in full; the
  one-line summaries in the code come from the abstracts.
- The full browser suite (`npm run test:e2e`) was not run; only the Mind tests listed above.
- Nothing was checked on a device, in the iOS build, or with VoiceOver.
- Dark and light contrast of the new cards was not measured; they reuse existing colours and classes.

## 7. Needs QK

1. **Therapist sign-off is still open** on the mood rules and on the weekly four-question mood check. Nothing here
   changes them. The week view and the export were written to stay clear of them: no score, no verdict.
2. **The breath-hold caution** is a judgement: "If you feel dizzy, tingly or short of breath, stop and breathe
   normally. If you are pregnant or have a heart or lung condition, choose a pattern without holds." A doctor or the
   physio should read it. If it is not approved, the two patterns with holds can be removed in one line
   (`EXTRA_PATTERNS` in `js/mind-breath.js`).
3. **Two faith-wording fixes were made** (gratitude sheet, Home calm card). Please confirm that is what you want.
4. **Two faith items were left alone and need your decision.** The "Quran" button sits at the top of Mind for
   everyone (a reviewed decision of 15 December). The gratitude tile uses a 🙏 icon for everyone. Under a strict
   reading of "faith is opt-in", both could be argued either way.
5. **Wind-down overlaps the Sleep department.** Another helper is working on Sleep. The routine lives in Mind and
   only opens existing tools. Decide where it should live in the end.
6. **Audio.** Headspace and Calm are mostly audio. Shred's Mind tab has none of its own beyond tones and the opt-in
   recitation. That is a licence and a budget decision.
7. **A flaky privacy test.** `tests/privacy-payloads.test.mjs` can fail by chance when a timestamp's seconds read
   `6.66` (see Test results). Whoever owns the blood-report tests should tighten that pattern. Not changed here.
8. **Regulators.** The app text says the wind-down "is not treatment for a sleep problem" and that the mood copy is
   "not a test result or an assessment". If Mind is ever in scope of the medical-device file, these lines and the
   four citations should go to whoever writes that file.
