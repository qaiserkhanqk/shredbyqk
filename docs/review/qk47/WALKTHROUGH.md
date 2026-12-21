# Mobile walkthrough of the default build (QK 4.7 brief, deliverable 4)

21 December 2026 · branch `claude/studio-47` · cache `shred-qk-v311`.

**What these pictures are.** Each one is the real app code on this branch, running in a headless Chromium browser on
this Mac, sized like a phone (390×844, double density, touch on), in the Asia/Karachi time zone, with the **shipped
defaults**: Studio look and the short sign-up, no test switches. The person, "Ayesha", is synthetic, and so are her
answers and the one saved night. **These are not screenshots of the installed iPhone app**, and none of them is a
mock-up. Made with `tools/walkthrough.cjs` (re-run it to reproduce them).

| # | Screen | What to look at |
|---|---|---|
| 1 | ![](walkthrough/01-first-visit-welcome.png) | **First visit.** Two ways in: try something without an account, or build a plan. Camera privacy line and privacy policy on the first screen. |
| 2 | ![](walkthrough/02-home-after-short-sign-up.png) | **Home after the short sign-up.** Today's workout and one main button. Steps, meals and sleep say "no data yet" instead of showing a made-up zero. |
| 3 | ![](walkthrough/03-training.png) | **Training.** First exercise, set 1 of 4, proposed weight with "No earlier set", and "This hurts" next to the start button. |
| 4 | ![](walkthrough/04-nutrition.png) | **Nutrition.** "0 kcal logged", water, one main button. Supplements say no dose is shown without an age on file. |
| 5 | ![](walkthrough/05-mood-check-support-at-answer-time.png) | **Mood check, item 9 answered "Several days"** (synthetic). The support box appears as soon as that answer is tapped, before the check is finished (B1-1): UAE and Pakistan emergency numbers, "talk to someone today", stored on the phone. |
| 6 | ![](walkthrough/06-brain-sleep-tile-with-the-night-date.png) | **Brain sleep tile** with a device night that ended three days ago: titled "Latest night saved", "woke Dec 18, 2026 (3 days ago)", "No night saved since then" (B1-5). Before the fix it said "Last night". |
| 7 | ![](walkthrough/07-chat-answered-in-urdu.png) | **Chat in Urdu.** Written to in Urdu script, Muhammad answers in Urdu with the workout. Urdu lines now run right to left, including the one starting with "QK" (B2-2). Exercise names stay in English, left to right. |
| 8 | ![](walkthrough/08-nutrition-in-urdu.png) | **Nutrition in Urdu**, using the page's own اردو button: the page turns right to left. The walkthrough found three faults here, now fixed (B2-4): the water figure read "L / 2 L 0", English sentences showed their full stop first, and the day strip opened on 8–14 December with today off screen. Most of this page's text is still English. |

**Where Urdu is supported today:** chat replies (Urdu script, Roman Urdu), the Nutrition page and Urdu food search, the
mood check's crisis line, and short spoken workout cues (Settings, "Coaching voice language"). The rest of the app is in
English. The Urdu wording was written by Claude and still needs a native speaker's check (noted in
`js/assist-i18n.js`).

**Seen while making it (for QK, not changed):**
- The first session offered after the short sign-up is "Shred Circuit: Full body A, about 81 min". That is long for a
  first session with no training history; worth a look at how the short path picks session length.
- Dates on the Studio health pages follow the phone's own date format (`js/studio-health.js`, `fmtDay` uses the
  device locale), so this US-English browser shows "Dec 18, 2026", while most of the app fixes British order
  ("Monday 21 December"). On a phone set to British or Pakistani English both read day-first. One format everywhere is a
  small follow-up.

## What still needs a real phone, a clinician or real people

| Check | Who / what | Why the browser can't settle it |
|---|---|---|
| The same eight screens on the installed app (iPhone 12 Pro Max, UDID on file) and a named low-cost Android | QK, on device | Capacitor wrapper, real fonts, safe areas, notch, keyboard |
| Cold and return start, 20 runs per phone, slow-4G profile | QK + tester | Real CPU, storage and service-worker cache (see `BATCH2.md` section 2) |
| VoiceOver and TalkBack through sign-up, Home, logging a meal, the mood-check support box and Help now | A screen-reader user | Spoken order and labels, including Urdu |
| Largest text size and reduced motion | Tester | Layout at accessibility text sizes |
| Thumb tap accuracy on the 44 px controls and the remaining 20 smaller ones | 5+ people | Real fingers, one-handed use |
| Urdu wording and right-to-left reading in chat and Nutrition | A native Urdu reader | Tone, everyday words, line order |
| Mood check wording and the support box | Qualified mental-health clinician (`mood-check-clinician-review.md`) | Clinical sign-off |
| Two accounts on two phones (`privacy-two-accounts.md`) | QK + one test account holder | Real server and devices |
| Camera form checks, rehab self-clearance | Motion lab / physiotherapist | Accuracy and safety need people and sign-off |
