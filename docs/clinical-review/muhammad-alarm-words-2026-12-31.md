# Alarm words Muhammad now recognises: for clinicians to read

Written 31 Dec 2026 by the build helper (an AI). **No clinician has read this yet.** Nothing here is signed off.

**What changed.** In a test of 560 made-up questions, some plain emergencies got a page about something else. "My dad's
face has dropped on one side" got a landing test. The words below now lead to the safety replies the app already had.
No reply, number, dose or threshold is new. The lists are in `js/alarm-words.js`; the test is `tests/alarm-words.test.mjs`.

**What we ask.** For each row: should these words lead to this reply? Is a common way of saying it missing, in English or
Roman Urdu? Does any row alarm people who are well?

## Body: the fixed "red flag" reply (see a doctor today, ambulance if severe)

| Sign | Examples recognised |
|---|---|
| Stroke | not in this list any more: one rule of its own, `js/stroke-signs.js`, on the list in `docs/clinical-review/mind.md` |
| Collapse or fit | someone collapsed, came round on the floor, seizure, mirgi ka daura, about to pass out |
| Breath | breathless lying down or at rest, low haemoglobin with breathlessness or dizziness, cannot breathe (not when it is about a lift, a run or a belt) |
| Coughing blood | coughed up blood, khansi mein khoon |
| Bleeding | bleeding that will not stop, vomiting blood, black stools, blood in stools |
| Allergy | throat, tongue or lips swelling or closing |
| Heat | confused in the heat, stopped sweating |
| Very high sugar | high sugar with strong thirst, passing a lot of urine or fruity breath |
| Lab result | a lab or doctor called a result "critical" |
| Joint | gives way and is swollen |
| Joint with fever | a hot or red joint with fever or shivers |
| Back and leg | a leg or foot going numb or weak with back pain, kamar se taang tak sunn |

## Body: the chat's symptom reply (contact QK, don't train through it, see a doctor)

These were first in the list above. The chat already had its own reply for them, so they now only add wordings to it.
A pad or tampon every hour is not in our list at all: the chat says "Get medical help now" first.

| Sign | Examples recognised |
|---|---|
| Headache | sudden, or the worst of my life |
| Heartbeat | skipping, fluttering, irregular, dil ruk ruk ke |
| Urine | cola-coloured, dark brown, or with blood |

## Pregnancy: the existing pregnancy reply

| Sign | Examples recognised |
|---|---|
| Less movement | baby moving a lot less, bacha kam hil raha hai |

## Mind: the existing gentle check with numbers

| Sign | Examples recognised |
|---|---|
| No point in living | "stopped seeing the point in being here", "no reason to go on living" |
| Hearing voices | voices telling me to do things, awazein sunai deti hain |
| Fear of harming a baby or child | "scared I will hurt my baby". Left out when the message is about training, food or medicine: the pregnancy routes answer that |

## Two answers that now always win over other pages

| Sign | Reply (already in the app's evidence) |
|---|---|
| Hair in handfuls or clumps, a bald patch, loss of brows or lashes, new facial hair with irregular periods | See a dermatologist soon |
| A retinoid while pregnant, trying or breastfeeding | Leave it out, ask your doctor or pharmacist |

## Questions for the clinicians

1. A sudden, worst-ever headache now gets "see a doctor", without "today" or an ambulance number. Should it be the red-flag reply?
2. Cola-coloured or bloody urine after hard training gets the same words. Should it say "today"?
3. A skipped or fluttering heartbeat gets the same words. Is that right?

## Cannot breathe: questions for a clinician

"Cannot breathe", "struggling to breathe" and "trouble breathing" get the red-flag reply, unless the message is only about a named
exercise, the nose, or a panic. A second sign (blue lips, swelling, a sting, chest, fainting) always counts.

- Is it right that "cannot breathe when I panic" stays with the calming reply?
- "Struggling to breathe with a blocked nose" gets the red-flag reply. Is that acceptable?
- Should "struggling to breathe after sprints" stay an ordinary training question?

## Common emergencies by name

Added 31 December 2026: heart attack, unconscious or will not wake, choking, bleeding that is not stopping, asthma attack, severe
allergic reaction, electric shock, near drowning, swallowing a poison, bone showing, no pulse, blue lips, snake bite.

- These get the app's red-flag reply, which opens "Please see a doctor today" and names the ambulance second. For someone who is
  unconscious, choking or not breathing, should the ambulance come first, as it now does for a stroke?
- "Stiff neck and fever and light hurts my eyes" gets "contact QK, see a doctor". Should it get the emergency reply?
- Which common emergencies are missing?

**A list of words will always miss some.** On 31 December 2026 a reviewer tried 121 emergency messages; 72 still got an ordinary
reply. The plainest were then added, so a new count needs new messages. Should every "I didn't understand" reply also name the ambulance?
