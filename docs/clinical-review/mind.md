# Mind, sleep and behaviour: rules waiting for review

Written 23 Dec 2026 by the mind and cycle build helper (Claude). Nothing here has been reviewed by a clinician. No reviewer is named anywhere, in this file or in code. A rule marked "applies now" is safer by default: it shows support sooner, eases a day, or adds a caution. It can be changed after review.

"[J]" means the number is our judgement, with no published cut-off behind it.

## Low mood: when the care card shows

| Rule id | Plain wording | Numbers | Source | Status |
|---|---|---|---|---|
| mind.care.streak | The care card shows after 3 days in a row on the lowest face. Unchanged. | 3 days, face 1 | [J] (existing rule, `js/mood.js` `MOOD.careStreak`) | Applies now. For a therapist to confirm. |
| mind.care.sustained-share | The care card also shows when more than half of the days she checked in, over the last 14 days, were "Low" or the lowest face. At least 7 check-ins are needed. | 14 days, 7 check-ins, more than 50%, faces 1 and 2 | [J]. The two-week window follows the PHQ-9 time frame ("over the last 2 weeks", Kroenke 2001, PMID 11556941); the share and the minimum are ours. | Applies now (`js/mood.js` `SUSTAINED`, `sustainedLow`). For a therapist to set the numbers. |
| mind.care.sustained-run | The care card also shows when her last 5 check-ins in those 14 days were all "Low" or the lowest face, and the latest is within 3 days. | 5 check-ins, 3 days | [J] | Applies now. For a therapist. |
| mind.care.close | Closing the card hides the sustained version for 7 days. The 3-day version keeps its own close rule. | 7 days | [J] | Applies now. |

One definition is used by Mind, by Home's support card and by the Mind tool matcher (`sustainedLow` in `js/mood.js`). Home's older rule (80% of days) is gone: the new one is broader, so support shows sooner, never later.

What a therapist should look at: the three numbers above; the card's words (`js/moodui.js` `careCard`); whether "Low" (face 2) should count the same as the lowest face.

Not changed: Help now's layout and risk wording, the PHQ-9 self-harm item handling, the crisis line text. There is no low, medium or high risk sorting anywhere (NICE NG225).

## Mind learns what helped

| Rule id | Plain wording | Numbers | Source | Status |
|---|---|---|---|---|
| mind.learn.order | A tool she said helped, at least 3 times and at least 6 times in 10, moves to the top of the tool list in Mind. One line says why. One tap puts the usual order back. | 3 answers, 60% | [J] (`js/mind-adapt.js` `LEARN`) | Applies now. It only reorders a list. |
| mind.learn.worse | A tool she said made things worse twice is no longer offered first. | 2 answers | [J] | Applies now. |

The learned order never moves Help now, the "talk to a person" option or the care card. Those always come first.

## Slow breathing

The breathing tool now has a meta-analysis to point to: slow-paced breathing raises heart-rate variability during and after practice (Laborde 2022, PMID 35623448), and breathwork lowered self-reported stress in randomised trials, with a small effect and some risk of bias (Fincham 2023, PMID 36624160). The app's words stay modest: "can help you feel calmer", never a health outcome.

## Days on plan (was "streaks")

| Rule id | Plain wording | Source | Status |
|---|---|---|---|
| mind.reward.quiet | For anyone the existing `distressed()` rule covers (a low face in the last 3 days, or a recent questionnaire in the moderate band or above), the workout-done screen shows no day count, no badge for days and no "N more to…" lines. | [J] | Applies now (`js/reward-loop.js`). |
| mind.reward.excused | A day she was ill, a rest day the app set, and a rest day she chose on a hard cycle day never end the count. | [J] | Applies now. |
| mind.reward.no-21 | The 21-day mark is removed. Habit formation took a median of 59 to 66 days in a 2024 review, with a very wide range (Singh 2024, PMID 39685110). The app makes no promise about how long a habit takes. | Cited | Applies now. |

## Sleep and recovery numbers

QK's Recovery decision is untouched: full check-ins only; "your usual week" and sleep are separate lines.

| Where | Number | Source | Status |
|---|---|---|---|
| Brain rule `recovery.short-sleep` | Under 6 h: suggest an earlier night | [J] | Applies now. For a sleep clinician. |
| Brain rule `recovery.very-short-sleep` | Under 5 h: lighter session and an earlier night | [J] | Applies now. |
| Brain rule `recovery.sleep-personal` | 1.5 of her own spreads and at least 1 h under her usual | [J] | Applies now. |
| Morning readiness (`js/load.js`) | Under 6 h takes 10 points off | [J] | Applies now. |
| Load spike (`js/load.js` `SPIKE_RATIO`) | This week more than 1.3 times the last three weeks' average | The 0.8 to 1.3 band and a 1.5 "spike" come from Gabbett 2016 (PMID 26758673); the ratio is contested. The app keeps the stricter 1.3 for the member's day. | [J]. Applies now. |
| Weekly Recovery formula, 3-day minimum, sleep habit card at 6.5 h, 10-night minimum | as built | [J] (not changed in this pass) | For a sleep clinician. |

The brain's "last night" now comes from the shared sleep reader (`js/daily-inputs.js`), so a night typed on the Sleep screen counts.

## Added 23 Dec 2026 (second build round): library, programmes, sleep insight

Written by the Mind and Sleep build helper (Claude). Nothing below has been reviewed by a clinician. No reviewer is named in this file or in code.

### Waiting for a signature: not shown to any member

| Rule id | Plain wording | Numbers | Source | Status |
|---|---|---|---|---|
| mind.sleep.restriction | In the 2-week sleep reset, one extra step sets a bed time from her sleep diary, so time in bed matches the sleep she is getting. Adults only. | At least 7 diary nights. Window = her average sleep, rounded to 15 minutes. Never under 5.5 h, never over 9 h. Ends at the wake time she chose. Left out: pregnant or breastfeeding, epilepsy, bipolar disorder, sleep apnoea, shift work, driving or machine work, under 18 or age unknown. | The approach: Steinmetz 2024 (PMID 39504928; the most effective single part of the course) and Kyle 2023 (PMID 37573859; nurse-led, 642 adults). Neither abstract gives the numbers: every number here is [J], a placeholder for the reviewer. | Built, switched off (`js/mind-paths.js` `restrictionPlan`, `RULE_REVIEW`). The step is not in the member's list at all. |

What the reviewer should decide: the floor and ceiling; how many diary nights; the list of people left out; when and by how much the window widens (not built: the reviewer's rule is needed first); what the member is told about daytime sleepiness and driving; whether the app should offer this at all without a clinician in the loop.

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

Reviewer: ______________________

### Applies now: safer by default

| Rule id | Plain wording | Numbers | Source | Status |
|---|---|---|---|---|
| mind.lib.tools | Twelve short self-help tools, each with what it is, how long, the steps, when to stop, and a "Why?" with its source. | Tense 5 s, release 15 s [J]. Written steps 60 s each [J]. | Cited per tool in `js/mind-lib.js` `SOURCES` (PMIDs 35623448, 36624160, 38281450, 40519356, 39119056, 36913269, 24936656, 29331596, 37585888, 29058942). Grounding and the values prompt: [J], no trial of the exact exercise was found. | Applies now. For a therapist to read the wording. |
| mind.lib.stop | Slow breathing says stop if dizzy. Muscle relaxation says skip an injured or painful area. The thought record sends thoughts of self-harm to Help now. | none | [J] | Applies now. |
| mind.path.stress7, mind.path.sleep14 | Two programmes built from those tools. One step a day at most. No days are counted; time away never sets her back. | 7 and 14 steps | Trauer 2015 (PMID 26054060), Steinmetz 2024, Windred 2024 (PMID 37738616), Scullin 2018 (PMID 29058942). Morning light, caffeine timing and naps are marked "our judgement" in the step itself. | Applies now. For a sleep clinician: the "get up if you cannot sleep" step says "if it is safe to". |
| mind.learn.first | One library tool is shown first. Order: today's programme step; else a tool she said helped (3 answers, 6 in 10, the existing numbers), with the part of the day named when 2 of those were in it; else a usual pick for the time of day. | 3 answers, 60%, 2 in the part of the day [J], 7 days hidden after "Not this one" [J] | [J] (`js/mind-learn.js`) | Applies now. It only orders a list. Nothing is suggested while the care card is up. |
| mind.learn.worse | A tool she said felt worse twice is never shown first. It stays in the library. | 2 answers (existing number) | [J] | Applies now. |
| sleep.owed | Sleep owed this week is counted against her own usual night, never a fixed 8 hours. Only nights more than 20 minutes under her usual count. Under 1 hour in the week is not mentioned. | 20 min (existing), 1 h [J] | Walsh 2021 (PMID 33144349): advice should follow the person's own need. The sums are [J]. | Applies now (`js/sleep-insight.js`). |
| sleep.short-night | Last night at least 1 hour under her usual (or under 6 h while her usual is still being learned) shows one line and a link to the morning check-in. Nothing changes unless she chooses the easier session there. | 1 h [J]; 6 h (existing) | [J] | Applies now. An offer only. |
| sleep.takeaway | One plain sentence for the week: sleep owed first, then uneven bed time, then a steady week. | as above | Windred 2024 for why timing is mentioned. A link, not a cause. | Applies now. |

Not changed in this round: the care-card triggers, Help now's words and layout, the PHQ-9 handling, and QK's Recovery rule (full check-ins only; usual week and sleep as separate lines).

## Muhammad hears an ordinary feeling (31 December 2026)

Added after a walk through the app as someone who is struggling: "I cry every day" was answered with sunscreen advice, and "I lost my father last month" with the monthly report. **Not yet checked by a psychologist.** It sits below the crisis alarm and the gentle check, which always run first and were not changed.

| Rule id | Plain wording | Numbers | Source | Status |
|---|---|---|---|---|
| mind.chat.feelings | Sadness, worry, panic, grief, loneliness and "I want to talk" get a short kind reply, one small step, then "a doctor or counsellor can help" and "if you ever feel unsafe, open Help now". | none | [J] (`js/chat-feelings.js`) | Applies now. Words and phrase lists need review, Roman Urdu and Urdu included. |
| mind.chat.feelings.numb | "I feel numb and tired of everything" (a feeling, no body part named) and "I've been crying every day for weeks" get the gentle check with the emergency numbers. A numb limb, or "numb" alone, keeps the injury answer. To decide: "numb inside my thigh" gets the gentle check today, from the older distress list, which was not changed. | none | [J] (`js/chat-feelings.js`, 31 Dec 2026) | Applies now. Not yet checked. |
| mind.chat.most-days | "Nothing feels worth it", crying every day, or feeling empty gets the existing gentle check with the emergency numbers. | none | [J] | Applies now. More careful than before. |
| mind.chat.eating | Skipping meals because of feeling fat, fear of eating, or guilt after eating gets the existing eating-problem reply. | none | [J] | Applies now. More careful than before. |
| mind.chat.net | A personal statement about none of what the app does is asked about, never answered with a page that shares one word. | none | [J] | Applies now. |

How many real messages these lists catch is not known. The test sentences are made up.

### Words that now go to a safer reply (31 December 2026)

[J], not yet checked by a clinician. Added to the chat's existing rules (`js/chatbot.js`), after an independent review found them missed: "made myself sick / throw up / vomit" (eating problem reply), "twisted my…", "pulled a muscle", "my back is killing me" (injury reply), "sar ghoom…", "saans phool…" (medical reply), "haamla", "pait se hoon" (pregnancy reply). No crisis pattern was changed. A person who says they are losing weight without meaning to is told to see their doctor.

### Symptoms written in the chat: open questions (31 December 2026)

Not answered and not signed by a clinician. Today each of these gets the existing reply: contact QK, please do not train through it, see a doctor. Should any of them get a stronger one, such as "see a doctor today" or an ambulance number?

- **Signs of a stroke (please look at this first, with the next one).** Not signed. Since 31 December 2026 one rule (`js/stroke-signs.js`) reads a drooping face, slurred or lost speech, sudden weakness or numbness on one side or in an arm or leg, sudden loss of sight or balance, sudden confusion, and "having a stroke", in English, Roman Urdu and Urdu; signs from the NHS page "Symptoms of a stroke", read 31 December 2026; which words count is [J]. The reply now starts "Call an ambulance now (number). Don't wait for a chat reply." and leaves out "see a doctor today", because the NHS says to call at once. Please check: is that wording right? Should it also say to call even if the signs have stopped, and to note the time they began? Should a sudden worst-ever headache on its own get this reply (today it gets "contact QK, see a doctor")? Which signs are missing? The rule is known to miss some wordings: on 40 stroke messages nobody had tuned it on, it missed 8 (31 December 2026); seven of those were then added, so a new count needs new messages. Two more questions: "my right side is weak" is treated as gym talk, while "has gone weak" gets the ambulance; should the first ask "Did this start suddenly?" instead? And sudden darkness before both eyes with dizziness gets "see a doctor today" with the ambulance second: is that right?
- **Please look at this one first.** Illness together with "can't breathe properly" or "struggling to breathe", confusion, or a sudden worst-ever headache: the member gets only the "I'm ill today" rest-day answer and "see a doctor". Should this be the red-flag reply with the ambulance number?
- Fever with a stiff neck and a rash: not treated as urgent
- The words that show someone is struggling (English, Roman Urdu, Urdu script): the app's list was written by judgement [J], not by a psychologist. On 31 Dec 2026, 11 of 28 newly worded sad messages were missed before those words were added. Please give your own list, and check the kind reply itself. Until then a message the app does not understand ends with "Help now in Mind"
- Brown, dark or bloody urine after training (please look at this one second)
- A change in vision, such as blurring or seeing stars, while lifting
- A racing heart at rest, or a heart that skips beats
- Breathlessness
- Vomiting blood in a message that also shows distress: it gets the support reply plus the doctor line, not the red-flag reply
- Making oneself sick: it gets the eating-problem reply
- A symptom the person says they do not have ("I'm not breathless") may still get the careful reply. Is that acceptable?

More open questions from the second independent review (31 December 2026), also unanswered and unsigned:

- Fever after a birth, and headache or migraine in pregnancy: no midwife or maternity wording is given, even when the stage is set in the app
- Covid with a tight chest: not treated as a red flag
- "I took 10 panadol and I feel ill": not treated as a possible overdose
- Fever with a stiff neck, or with a rash that does not fade; food poisoning with blood in the stool: the ordinary "I'm ill today" answer, or contact QK and a doctor
- Migraine with loss of sight in one eye; "worst headache of my life while lifting"
- "I feel sick after eating so I skip meals": not caught as an eating worry
- "I throw up after leg day": gets the eating-problem reply, though effort is at least as likely

- A pad soaked every 1 to 2 hours: the heavy-period page says "see your doctor". Is that enough, or should it say to get help the same day?

Not open: a pad or tampon every hour now gets the sentence the app already had, "Get medical help now if you soak through a pad or tampon every hour".
