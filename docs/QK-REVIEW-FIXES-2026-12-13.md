# Safety fixes from the 13 December review

**For:** QK · **Date:** 13 December 2026 · **Branch:** `claude/qk-health-update` (not pushed, not installed)

The review kit tested 100,000 made-up adults over a year and asked for its blockers to be fixed before anything is released. You said "Yes, start fixes". This is what changed. Every fix has a test that fails if the fix is taken out. These are software fixes. No clinician has signed anything yet.

## 1. Urgent help and under-18s

| Before | Now |
|---|---|
| "I'm going to take my own life" (English, Roman Urdu, Urdu) missed the urgent help screen | All reach it, offline, before any AI. So do "end it all", "nothing to live for", "I'm not safe", "apni jaan le", "خود کو ختم" and similar |
| A denial switched off help ("I didn't faint but I want to kill myself") | The crisis check reads the whole message; a denial never hides it |
| "USA", India, Canada, Singapore, Australia, Germany showed the UAE/Pakistan numbers | Each gets its own emergency number; Saudi Arabia (no verified number in the app) gets "call your local emergency number". New "Somewhere else" chip |
| Under-18 or unknown age reached the AI when the provider wasn't Gemini | No AI for under-18s or unknown age, whichever provider. Voice (text-to-speech) on the server is adults only too |
| Help Now could say "drink water" to someone on a fluid limit, or "stand up" to someone seated | Those steps are swapped for safe ones |

## 2. Food allergies and diet

| Before | Now |
|---|---|
| "I am allergic to peanuts" was not recorded; peanut butter was suggested | Peanut (and nuts, dairy, egg, gluten, fish, shellfish, sesame, soy) kept out of the plan, protein ideas, quick extras, usual meals, "same as yesterday", saved meals and iftar picks |
| "I am not allergic to dairy" and "میں دودھ پیتا ہوں" added a dairy ban | No ban |
| An allergy sentence in Urdu also logged a glass of milk | Nothing logged |
| "I am vegan" offered egg, dairy and chicken | Vegan diet: no meat, fish, egg, dairy or honey. An unknown diet now fails safe |
| "I did not eat two rotis" logged two rotis; "two rotis and no eggs" added an egg | Nothing logged / only the rotis |
| Photo: a zero-confidence guess became a serving. Barcode: "2 bars" became 2 g, missing protein became 0 | Skipped / weight unknown / missing values stay unknown, allergen tags kept |

If a plan can't reach the protein target with the exclusions, it now shows the gap instead of adding a banned food.

## 3. Blood results and supplements

| Before | Now |
|---|---|
| Vitamin D 12 ng/mL showed as "29.95 ng/mL"; B12 150 pg/mL as "110.7 pg/mL" | Shown exactly as typed |
| A result with no unit was accepted | Refused: pick the unit |
| No printed lab range → plan changes, food changes, dose cards, "All within range" | Nothing changes. It says "needs its lab range" (typical range shown for information only) |
| Normal vitamin D got a "maintenance" dose card | No dose card |
| Unanswered medicines counted as "no medicines" | A dose needs an explicit "I have no health conditions and take no regular medicines", age 18+, and not pregnant/breastfeeding/trying. Button added on Bloods and in Food's supplement guide |
| Editing the lab range (50 → 30) kept the old one and the old actions | Replaces the result; the plan recalculates |
| After a year, old actions stuck; an urgent glucose hold expired after a week | Same as a fresh check; urgent hold stays until "I've seen a doctor about this result" or the result is deleted |
| Two vitamin A products with unknown amounts: "under the limit". Biotin: fixed pause time | "Amount not known, can't check the limit". Biotin: tell the lab and doctor |

Iron is still never suggested or dosed.

## 4. Training

- **Safety rest day comes first.** A due rehab check used to take the Home slot, so quick start offered "Start workout" on a held day (4,439 of 28,530 in the test). The hold now always wins, and quick start reads the hold itself, not the card.
- **Under-18 weights.** The 90% programme option gave a 16-year-old 30 kg when their limit was 22 kg. The 10% youth limit now applies last, after every formula and after a weight you set yourself.
- **A weight you set yourself** still passes today's safety limits (sore spot, home kit, urgent blood result).
- **Seated plans with pain.** Shoulder or wrist pain no longer gives an overhead press; knee or hip pain no longer gives leg extensions; with both, the slot becomes slow breathing.

## 5. Movement and rehab

- A video of someone **standing still** gave 100/100, 56 steps and "well aligned". Now: "We couldn't see you walking, try again".
- A leg that never stepped no longer gets "acceptable" step length.
- Two-camera lab: a **hidden knee** gave a 56° difference. Now "not measured".
- Performance Lab: hidden or missing rows no longer produce a headline or drills, and the coach release check refuses them.
- **Rehab (release blocker):** an injured left knee no longer borrows the right knee's 135° and gets cleared for squats. A skipped test cancels old readings. An urgent "I understand" from an earlier day is asked again. Acknowledging is never clearance.
- **Walking stance:** a reading outside the 57–65% range shown on screen is never shown next to "Balanced, efficient gait". It gets "outside the typical range, but only slightly (within the camera margin)".

## 6. Privacy and sleep

- **Blood results no longer go to the coach** unless you add a sharing consent (none exists yet, so coaches see none). Bloods, DNA, skin and hair reasons are private in the daily decision the coach sees: the coach sees "rest today", not why.
- **Deleting your last food** now also clears it from the coach's copy.
- **Split sleep:** 5 h + a 2.5 h block now reads 7.5 h on Home, in Health, in patterns, in the monthly report and in the personal model. Naps under 90 minutes are not added.

## Tests

- All 351 unit test files pass.
- Browser tests pass: full app journey (e2e), food, menus, onboarding, blood plan, accessibility, phone layout, privacy check, Home folding, Today card, Help Now, seated, rehab flow, Performance Lab, labs, owner preview, first launch, nine-step sign-up, care.
- The full journey also caught one more case, now fixed: a glucose result with no lab range made the Bloods headline say "all good". It now says "1 needs the lab range".
- Not run: real phones, VoiceOver/TalkBack, real cameras or wearables.
- New test files: review-mind-a, review-voice-age, review-food-exclusions, review-bloods-1213, review-move-1213, review-training, review-sleep.
- Changed on purpose, each with a comment citing the review: aigate, chatbot (test profile has an age), seated (sore wrist), master-brief (walking stance), bloods-supps, bloodsplan, brain-wiring, ferritin-status, simfix, bloodsplan-ui, foodsync, today, food.e2e (confirm button), e2e (glucose without a lab range).

## Still open

**Decisions for you**
1. **Walking stance margin.** Is a 3-point camera margin right, and should the screen show the typical range (57–65%) or the camera's range (54–68%)? For now the stricter reading wins.
2. **Blood sharing with your coach dashboard.** Coaches now see no blood results. Do you want a consent switch so a client can choose to share them?
3. **Coach override for Performance Lab retakes.** A retake can't be released. Should the coach have a manual review button?

**Needs a clinician, dietitian or pharmacist before release**
- The new urgent phrases (bilingual clinician), and the "call your local emergency number" wording.
- The five new emergency numbers (Canada 911, Australia 000, Germany 112, India 112, Singapore 995) must be checked against official sources and dated.
- A denied faint on its own no longer triggers the doctor/ambulance message.
- Supplement doses and upper limits, the vitamin D "below 50" line, the never-expiring urgent hold, the confirmation sentence.
- Food: ghee and chocolate counted as dairy, granola as gluten and honey, nut allergy also excludes peanuts. Vegan and dairy-free plans are short on protein (more plant protein foods needed).
- Movement thresholds (foot travel, minimum steps, cadence limits, camera visibility), seated exclusion swaps, youth limits.

**Not yet done (smaller)**
- Chat crisis replies still show UAE/Pakistan numbers instead of the Help Now country.
- Blood report photo reading (OCR) still guesses a unit when none is printed; the person now has to pick one.
- Barcode totals still add missing macros as 0 in one helper (nutrition.js).
- Treadmill speed is read after the gait analysis; saved rehab answers can skip the questionnaire.
- Other review items not in this round: hybrid/running set totals, the walking target after a blank week, the event taper, habit "missed" days, the reaction-task baseline, the faith text on secular settings, the weekly review during a hold, the support-request queue, the wearable device-switch baseline, the weather cache after a city change, skin and hair cards, family history, fitness age for "unknown" sex, experiment verdicts.
