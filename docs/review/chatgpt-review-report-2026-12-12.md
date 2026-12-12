# Report: checking ChatGPT's "QK Health Master Prompt" against the real app

**Date:** 12 December 2026
**Checked against:** build v224 (commit `985955c`, the exact version ChatGPT named)
**Branch:** `claude/qk-health-review`
**Method:** every claim was reproduced in code with fictional test data, or traced line by line. Nothing was guessed. No real client data, uploads or paid server jobs were used.

---

## The short answer

ChatGPT's review is **mostly right, and worth acting on**. Of the 14 specific problems it named, **11 are real bugs**, 2 are partly true, and 1 is wrong. We also found 4 extra problems it missed.

The rest of the document (sections 03 to 06) is a **wish-list and roadmap**, not bugs: a learning engine, a "What QK has learned about you" view, 90-day Apple Health import, a weekly review, and a digital QK voice. Most of it is good direction, but it is months of work, and the safety and privacy fixes have to come first.

---

## 1. Fix first: safety and privacy (real, reproduced)

| # | Problem | What actually happens | Why it matters |
|---|---|---|---|
| 1 | **Cycle data reaches the coach** | When a client is linked to a coach, the coach's copy of the monthly report includes a **"Cycle" card (cycle length 29 days, "cramps")**. The coach's team view even has a "Cycle" sort button. The daily plan sent to the coach carries the rule name `cycle.period-cramps`, the flag `safety.pregnancy`, and the note "Not raised: pregnancy". The irregular-periods flag is also sent automatically, and the client is never told. | The privacy page promises period and cycle data is **never** sent to a coach. As things stand, that promise is broken. This is the most urgent item. |
| 2 | **A coach lock overrides illness** | If the coach has locked or set today's plan, an "I'm ill" check-in is ignored, and the client gets the full planned session. If the coach chose "harder", the illness rest is also wiped. | A sick client is told to train. A coach should be able to make a day easier, never cancel a safety rest. |
| 3 | **"Rest day" still builds a lifting session** | An illness rest day turns into "90% weights, one set fewer". One tap on Undo brings back the full plan. | Rest should mean no loaded lifting, and a safety change shouldn't have an Undo. |
| 4 | **Home disagrees with the brain** | On an illness day the brain card says "Recovery day" while the big Home button says "Start today's workout" (or "Continue workout"). | The user has to decide which part of the app to trust. |
| 5 | **Emergency rehab warnings can be ticked past** | For emergency signs (suspected blood clot, cauda equina, aneurysm), the user can tick "I choose to continue" and then gets a full rehab programme. Progression is not paused. | **This was your decision on 10 December** (a hard stop was replaced with advice plus a logged choice). I've kept it as your call. But for the **emergency tier only** I'd recommend going back to a hard stop: these are 999/A&E situations, and a rehab app that builds a programme afterwards is hard to defend under the medical-device standard you want. "Urgent" and "soon" can keep the choice. |
| 6 | **Rehab model mode hides safety faults** | In "model" mode (sit-to-stand, side goblet squat, curl), rule faults, including top-priority ones like rounding the back, are downgraded to a quiet "worth a look" note. | A safety cue gets softened by a general classifier. Fix: never downgrade priority-1 faults. |

## 2. Fix next: honest measurements and feedback

| # | Problem | What actually happens |
|---|---|---|
| 7 | **One tap stored as four ratings** | Tapping "Rough" saves sleep quality 6, fatigue 6, stress 5, soreness 6, as if the person answered four questions. The coach summary, trends, monthly report and pattern finder all treat these as real answers. |
| 8 | **Walking analysis contradicts itself** | When only one leg is visible, it says "your left and right sides are well matched" and also "only your left leg was seen". With a red (out-of-range) stance time, it still says "all measures are inside typical ranges". |
| 9 | **Front-view "wrong view" cue** | Front and side views share one voice ID. Once you record "Turn side-on", front-view exercises will tell people to turn side-on. |
| 10 | **Rest-timer recordings never play** | The rest timer uses a new ID every time, and "Rest over. Go when you're ready." doesn't match the Studio line "Rest over. Let's go again." So your recordings (and the Urdu version) are never used. |
| 11 | **November report peeks into December** | November's cycle length is worked out using a period that started in December. |

## 3. Smaller issues we found (ChatGPT didn't mention these)

- **Deep analysis, deleting data:** an athlete can't delete a kept video early or withdraw Deep consent. When a job fails or times out, the app doesn't ask the server to delete the result (it expires after 7 days).
- **Workout list frozen at start:** if the plan changes after a workout starts (time cap or brain), removed exercises stay in the list.
- **Blood review "tick all" button:** one tap confirms every extracted value, and units can't be corrected at review.
- **Performance Lab "Send to my coach"** uses the old server route, which is switched off, so it falls back to a sample with invented numbers. Make sure that sample can never look like a real result.
- **Small text bugs:** "cramps (1 days)"; two stale code comments (HRNet, "OFF by default").

## 4. Where ChatGPT was wrong or out of date

- **"60 → 20 minutes isn't applied to the real session":** not true. All 26 long programme days were tested with a 20-minute cap, and every one fitted. (The only gap is the frozen list after the start, above.)
- **"Users get nothing personal for six weeks":** not true. Week-one facts like "3 of 4 sessions this week", protein days and wake-time spread already exist. Only the deeper personal patterns need 28 days over 6 weeks, which is a sensible safeguard. A separate "emerging observations" view would be new work, not a fix.
- **Blood reports changing the plan before confirmation:** not true. Nothing read from a report counts until the person ticks it and gives a sample date.
- **Camera needs the microphone for cues:** not true. The camera asks for video only.
- **What's fine as is:** Sapiens2 is the live keypoint model, videos are deleted after processing, nothing user-facing claims "validated" or "lab-grade", and the rehab model falls back to rules when it can't see the body.

## 5. The rest of ChatGPT's plan (sections 03–06)

This part is a roadmap. My honest view:

- **Good and worth doing later:** the "accept / change / decline / postpone" action with follow-up; the scheduling example (noticing that evening sessions get moved to mornings); the "Still learning" / "Emerging" / "Recurring" evidence labels; a weekly review; separate private and coach-safe reports.
- **Already partly built:** the daily brain, pattern engine, cycle diary, blood plan, monthly report, Studio voice, Performance Lab and Biomechanics Scan.
- **Be careful:** it asks for "a handoff for independent review by GPT-6.3 Astra". That's for the person doing the review, not the app. It also asks to "continue without waiting for my approval", which conflicts with how you've asked me to work on clinical and live switch-ons.

## 6. My recommendation

1. **Now (one focused build):** fix items 1–4 and 6, plus item 5 if you agree. Each fix gets a test using the exact case ChatGPT described, so it can't come back. These change what the app does for safety and privacy, not how it looks.
2. **Then:** items 7–11 and the smaller issues.
3. **Later, as features:** the learning loop, "What QK has learned about you", and the weekly review, built on the fixed foundation.

Nothing has been changed in the app yet. This branch contains only this report and ChatGPT's original text (`docs/review/chatgpt-master-prompt-2026-12-12.txt`).

---

## 7. What was fixed (12 December 2026, branch `claude/qk-health-review`)

QK asked for the safety fixes first, then the rest of the report's fixes. Commits `da64c33`, `accadaf` and `0cd44be`.

| Item | Status | What changed |
|---|---|---|
| 1 Cycle data to coach | **Fixed** | Coach copy of the brain uses an explicit allowlist: training, form, cardio, food totals, habits and biomechanics only (matches privacy.html). No cycle card, cramps, rule names, pregnancy flag, iron tip, mood, Apple Health sleep or HRV. Coach note is generic. `cycle_flag` is always sent as empty, which also clears old values on the next sync. The phone keeps the full private report. |
| 2 Coach lock vs illness | **Fixed** | A coach lock or override never cancels a safety rule. A coach can make a day easier, not harder or less safe. |
| 3 Rest day built a lifting session | **Fixed** | Illness or urgent bloods = a "hold": only stretches and rehab moves remain, and there's no Undo on safety changes. |
| 4 Home disagreed with the brain | **Fixed** | On a hold, Home says "Rest today" (no Start, Continue or Train anyway; "End workout" if one is half done). Start, resume, deep links and voice all check the hold. A cold start waits for today's decision first. |
| 5 Emergency rehab signs | **Fixed (your earlier choice changed for the emergency tier only)** | Emergency signs stop the flow again, with advice and the emergency number. Urgent and "soon" signs keep the logged choice to continue. |
| 6 Model softening safety faults | **Fixed** | Priority-1 faults are never downgraded by the form model. |
| 7 One tap stored as four ratings | **Fixed** | Stored as one answer (marked as an estimate). It still shapes today's plan, but trends, baselines, patterns, the monthly report and the coach summary leave it out. A detailed check-in replaces it and keeps the one-tap word. Older entries are recognised. |
| 8 Walking analysis contradictions | **Fixed** | Positive summary only when every measure is in range and both legs were seen. One leg: one-leg wording, no left/right claim. A red measure gets a "recheck" note and no plan change. |
| 9, 10 Voice cue IDs | **Fixed** | Separate front and side "wrong view" recordings. Rest-timer cues use fixed IDs with a separate cooldown. Spoken text matches Studio and the Urdu version (with aap). The check-in line with a live number no longer uses a fixed recording. Studio no longer lists a line twice. |
| 11 November peeking into December | **Fixed** | Each month's cycle card uses only what was known by that month's end. |
| Deep: delete / withdraw | **Fixed** | The server is asked to delete the job on failure, timeout or lost connection too. Athletes can delete kept videos early and withdraw the feature's agreement. |
| Workout list frozen at start | **Fixed** | Resuming follows today's current plan. Exercises that were removed drop out unless sets were already logged on them. |
| Perf Lab sample | **Fixed** | Labelled "invented numbers" everywhere, and never sent to the coach's server. |
| Wording | **Fixed** | Expected errors are described as "from published studies, not yet checked on Shred's own tests". Stale comments corrected. |
| Blood "tick all" | **Left as is** | It's an explicit "I've checked them" statement. Changing it is your product call. |

**Tests.** `tests/review-1212.test.mjs` (33 checks) replays each case from ChatGPT's review. Updated tests: daybrain, simfix, sim100 checker, daybrain-ui, rehab-flow-ui and e2e. These now expect the safer behaviour; none were weakened to pass.

**Not done here (needs you or a later step):**
- **The cache version bump and phone install.** The merge session owns version numbers (now v225). This branch touches `js/app.js` near the Home card the merge session just changed, so merging needs care.
- **Old coach-server rows.** Existing server rows may still hold cycle data from before. The next sync from each phone overwrites them. A one-off server clean-up would need your approval and is not run here.
- **Clinical review.** Physio sign-off on the emergency-tier change, and the walking norms (the test walker's stance of 67% sits outside the 57–65% range).
- **Everything in section 5** (the learning loop, the "what QK has learned" view, the weekly review) remains feature work.
