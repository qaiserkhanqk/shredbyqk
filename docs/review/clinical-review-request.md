# Clinical review request: Shred app wording (12 Dec 2026)

**For:** a licensed clinician (mental health for part A, a GP or haematology-aware doctor for part B).
**From:** QK. **Status:** not yet sent. Nothing below has had clinical review.
**What is asked:** for each item, mark *approve*, *change to …*, or *remove*, and answer the questions. The app will
not show these to real clients until they are signed off. The text is quoted exactly as the app shows it today.

---

## A. Help now and "What would help right now?" (Mind tab, chat header)

Source: `js/safety.js`, `js/helpnow.js`, `js/helpnow-ui.js`.

**A1. Emergency numbers** (shown as call links; saved on the phone so they work offline):

| Country | Shown |
|---|---|
| UAE | Ambulance 998, Police 999 |
| Pakistan | Rescue (ambulance) 1122, Police 15. Note shown: 1122 covers all of Punjab but only parts of other provinces |
| UK | Emergency 999, Samaritans 116 123 (any time) |
| USA | Suicide and crisis line 988, Emergency 911 |
| Elsewhere | findahelpline.com |

Questions:
1. Are these numbers and labels correct today, and is any service's opening hours or coverage misdescribed?
2. Should a UAE mental-health support line be listed in addition to the ambulance? If so, which (number and hours)?
3. Same question for Pakistan.

**A2. What the screen promises.** Exact lines:
- "This app does not read your notes or check-ins for emergencies, and your coach is not told anything unless you choose to."
- "QK would see only that you asked for support. Not your notes, moods or what you wrote."
- After asking QK for support: "Not yet seen by a person. If you need help now, call a number above."
- "Self-help tools, not treatment. Answers stay on this phone."

Question 4: is anything here misleading, missing, or likely to delay someone getting urgent help?

**A3. "What would help right now?"** choices, in order: "I need help now", "Write it down, just for me", "Ground
myself for a minute (no breathing exercise)", "Sort out a worry", "One small next step", "Rest. Nothing to do",
"Reach someone I trust". Small steps offered include "Step outside or open a window for two minutes", "Wash your face
with cool water", "Send one message to someone you like", "Put on one song you know well", "Stand up and stretch your
arms". After a tool the app asks "Did this help?". If the answer is "worse" it stops that tool and says: "Let's stop
that one. Here is something different, or reach a person."

Questions:
5. Is "I need help now" first, and one tap from Mind and chat, enough?
6. Are any of the self-help steps unsuitable for someone in acute distress?
7. Should a "worse" answer do more than offer a different tool or a person?

**A4. Not yet built, needs your guidance:** grief, anger and loneliness pathways; Urdu wording of all of the above
(the app addresses adults as *aap*); any licensed questionnaire (none is used).

---

## B. Low ferritin: "How this connects" (Bloods page and a Today card)

Source: `js/connections.js` (each entry marked `reviewer: 'pending'`, expiry 30 Jun 2027). This describes the build
being installed on 12 Dec (branch `claude/integrate`), which adds the under-18 and pregnancy limits, shows the flag only
against the lab's own range, and removes liver from the food ideas.

What the app does with a ferritin result below the **lab's own** range:
- It never doses or starts iron, never diagnoses, and never changes training or meals by itself.
- It uses only what the person ticked under "Noticed any of these lately?": "More tired than usual", "Workouts feel
  harder", "More hair shedding", "Heavier periods". The periods option appears only for people who track periods, and
  is removed if they switch cycle links off.
- A lighter training day is offered only to someone who ticked tiredness or harder workouts, and only as their choice.

| Entry | Exact wording shown | App action |
|---|---|---|
| Lab flag | "Your report flags low ferritin." | professional review |
| Heavier periods | "You mentioned heavier periods. That can be one possible source of iron loss, worth raising." | ask if useful |
| Tiredness | "You mentioned tiredness." | offer a choice (lighter day) |
| Hair shedding | "You mentioned hair shedding." | ask if useful |
| Acne | none: shown under "What this doesn't mean" as no reliable evidence | insufficient evidence |
| Mood | none: ferritin is not used to explain mood, periods or mental health | do nothing |

With nothing ticked, the Today card says: "Your report flags low ferritin. Worth asking your doctor about it. Nothing
in your training changes." With ticks: "Your report flags low ferritin. You also mentioned [what they ticked]. Would
you like a short summary to take to your doctor?"

The doctor summary lists the result and date, the lab range, haemoglobin if present, what the person noticed with
dates, and questions: "What could explain a low ferritin for me?", "Do I need any other tests, for example a full blood
count?", "Could heavier periods be part of this?" (only if ticked), "Should I change anything in my training while this
is looked at?" (only if tiredness was ticked). It ends "Written by me with the Shred app. Not a diagnosis."

Food ideas shown: "Daal, cholay or rajma with lemon, guava or an orange on the side", "Palak with something rich in
vitamin C", "Chai or coffee an hour away from meals, not with them", with "Food ideas only. Ask your doctor before
taking iron." (Liver was removed on 12 Dec.)

Questions:
8. Is any wording above a medical claim that needs changing?
9. Is "one possible source of iron loss, worth raising" acceptable for heavier periods?
10. Is a voluntary lighter training day reasonable while a low ferritin is looked at, for someone who feels tired?
11. Should the card also show for a ferritin inside the lab range but under 50 µg/L? (Today it does not.)
12. Is excluding acne and mood correct?
13. Which groups should not see this at all? (Today: under-18s and anyone who has said they are pregnant or
    breastfeeding.)

---

**Reply to QK with the item numbers.** Once signed off, each entry's `reviewer` field is set to the reviewer's name
and date, and the expiry is set from your advice.
