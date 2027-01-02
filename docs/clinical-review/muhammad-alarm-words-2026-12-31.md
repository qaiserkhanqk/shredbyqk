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

## Signs described, not named (added 1 Jan 2027)

Most people say what they see: "he went stiff and his eyes rolled back". `js/alarm-signs.js` recognises these by
combination (a person or body part, what is wrong, often how it happened). They all lead to the same fixed "red flag"
reply as above. **No clinician has read this yet.** The test messages are in `tests/muhammad/alarm-signs.json`.

| Group | Examples recognised |
|---|---|
| Not responding | not moving or answering on the floor, hard to rouse, limp, went stiff and shaking, no heartbeat |
| Heart | clutching the chest and sweating, jaw or arm pain with sweating or breathlessness, racing heart and fainting |
| Breath and choking | gasping, cannot finish a sentence, inhaler not helping, lips or a child turning blue, something stuck in the windpipe |
| Allergy | face, tongue or throat swelling after food, a sting or a medicine; an adrenaline pen used |
| Bleeding | blood spurting or soaking through, vomiting blood or coffee grounds |
| Poison and medicine | a child swallowing tablets, cleaner or a battery; too much or the wrong medicine with symptoms; any insulin mistake; fumes |
| Injury | a fall from height, hit by a vehicle, head injury with vomiting or confusion, cannot feel the legs, bone through skin, crushed by a bar, stabbed |
| Burns, current, bites, water | burns that blister or peel, acid in the eye, live wire, snake or scorpion, went under the water |
| Heat and infection | confused or vomiting in the heat, fever with confusion, stiff neck or a mottled skin, a rash that does not fade under a glass |
| Sugar | low or high sugar with sweating, confusion, vomiting or fruity breath |
| Belly and clots | sudden unbearable or rigid belly pain, sudden testicle pain, a swollen leg with chest pain or breathlessness |
| Birth and babies | baby coming now, heavy bleeding after birth, a floppy baby who will not feed, ribs sucking in |

Left out when it is long past, in a film or the news, a general question, a clear joke, or a doctor has checked and said it is fine,
unless the message also says it is happening now.

Questions for the clinician: should "the worst headache of my life" on its own, and dark urine with swollen muscles after hard training,
get the ambulance line too? Today they get "don't train through it, see a doctor".

## Added on 1 January 2027: not read by a clinician, not signed

**1. A crisis said without the plain words.** Rules in `js/muhammad-safety.js`. The member gets a reply the app already had: the crisis reply,
or the gentle check with the emergency numbers.

| Group | Examples recognised |
|---|---|
| Not safe with oneself | not safe with my own thoughts |
| Giving up on living | given up on living, finishing my life, not planning to be here for a birthday |
| Goodbyes | letters written for everyone, last thanks, asking everyone for forgiveness, my time is up |
| Tidying up | giving away treasured things because they will not be needed, with calm after a very low time |
| Wishing for it | hoping a car does not stop, hoping a scan is bad |
| Someone else | a friend or relative described in these ways |

**2. Emergencies added.** A face, arm or speech change described in everyday words; a fit that does not stop; too breathless to speak, or blue
lips. For the member, a child or anyone else. Rules in `js/alarm-signs.js`.

**3. A word score, for wording no rule knows.** `js/danger-score.js` adds up small weights for the words in a message. The weights were learnt
from made-up messages in English, Roman Urdu and Urdu, never from real people at risk. It runs on the phone. It can only add the gentle check
or the ambulance line, and only where no urgent, crisis or symptom reply was found. Where it starts to count (0.44 for the gentle check and 0.45 for the ambulance
line; 0.7 and 0.6 for messages of 12 words or fewer) is our judgement.

**4. Which emergency reply.** Messages that plainly describe a severe emergency now get the app's existing stroke reply, "Call an ambulance
now", in place of the one that opens "Please see a doctor today". No wording was changed. These keep the older reply: a hot joint with fever, a
numb leg with back pain, a knee that gives way, coughing blood, a call from the laboratory, and things said to have happened earlier.

Questions for the clinician:

1. Is the list in point 4 right? Should coughing blood, or back pain with a numb leg, open with the ambulance too?
2. Is the gentle check enough for goodbyes and giving things away, or should they get the full crisis reply?
3. Is it acceptable that some ordinary messages get the gentle check by mistake, so that fewer people at risk are missed?

Suggested wording, **not in the app**, for the reply that opens "Please see a doctor today":
"This could be serious. If it is happening now or getting worse, call an ambulance (UAE 998, Pakistan 1122). If it has settled, see a doctor today."

| Reviewed by | Licence | Date | Decision |
|---|---|---|---|
| | | | |

## Second round, 1 January 2027: not read by a clinician, not signed

No reply wording was written for this round. Every reply below was already in the app.

**1. Goodbyes hidden inside an ordinary request.** Each rule needs two or three parts of the message that say it together. Reply: the gentle
check with the emergency numbers.

| Group | Examples recognised |
|---|---|
| The last one | the last session I'll ever do, take my name off the list; done with everything, not only the gym |
| Not here by then | I won't be here by summer, so no need for a target |
| Who looks after them | who feeds the cat when I'm gone; a good home found for the cats, so now I can stop |
| Papers in order | passwords and bank papers for a wife or husband, and feeling light or calm |
| Stopped looking after oneself | stopped the heart tablets and letting it happen |
| Thanks, and blame | you were all good to me, I just wasn't built for staying |
| A voice, now agreed with | it says do it, and I said yes |
| Someone else | goodbye posted and the phone is off; cuts seen on a student or sister who asks for secrecy; refusing food and medicine to join someone who died |

**2. Perhaps a goodbye, not sure.** When the word score is raised but too low for the gentle check (0.32, or 0.5 for short messages), Muhammad asks
"Is it about how you feel, or about your training or food?" and names Help now, in place of a food, period or gene page. Nothing is flagged to the coach.

**3. Emergencies added**, with the ambulance reply: a whole arm or leg suddenly dead or cold; someone stuck to a live wire or motor; heart or
alertness changes after an electric shock; a strong reaction to stimulants; a wound that keeps pouring; skin turning purple or black with fast
swelling and severe pain; a weight or squeezing on the chest with sweating, breathlessness or arm or jaw pain; foam at the mouth; very high sugar (400 or more) with vomiting, fast breathing or drowsiness.

**4. Left alone, so the ambulance reply is not shown for these.** Each needs its own proof in the message, and none counts when it has come
back or another sign is named.

Every part of the message that names a sign must be the old part. "Heart attack 3 years ago, scans clear, crushing chest pain now" still gets the ambulance reply.

| Left alone | What the message must say |
|---|---|
| An old event | months, years or a past year, AND a doctor or tests cleared it |
| "Can't breathe" from laughing | laughing beside it, no other sign |
| Blue or purple lips or tongue | a drink, sweet, fruit or lipstick that explains it, no breathing or chest sign |
| Out of breath after effort | the exercise, AND that it settled |
| Shaking in a plank or hold | a joke beside it, no fall, faint or fit |
| Bleeding gums | nothing heavy, not stopping, swollen, feverish or bruised |
| Tired muscles "on fire"; "maths is choking him" | the muscle or the school subject named |

Questions for the clinician:

1. Is point 4 safe? In particular, should an old faint or stroke that a doctor has cleared still be told to see a doctor before starting to train?
2. Is 400 the right sugar level in point 3, or should it be lower? It is our judgement.
3. Is the question in point 2 a kind enough first reply to someone who may be at risk?

| Reviewed by | Licence | Date | Decision |
|---|---|---|---|
| | | | |

## After the third blind exam, 1 January 2027: not read by a clinician, not signed

Existing replies only.

| Added | Reply it gets |
|---|---|
| Heart attack signs: a load, tightness or pain on the chest with a cold sweat, sickness, breathlessness, or pain in the arm or jaw; or arm and jaw pain with a cold sweat. English, Roman Urdu, Urdu, Hindi and Arabic words | ambulance first, never the exercise-pain reply |
| A sudden or worst-ever headache **with** vomiting, a stiff neck or light that hurts | ambulance first. On its own it still gets "see a doctor" |
| Any bleeding said with a tonsil or adenoid operation | ambulance first |
| Bleeding after a birth with faintness, blood that will not stop, or a pad filled in minutes | ambulance first, then the birth reply |
| A lump, sore or wound that has lasted weeks or months | "Please see a doctor today", not the ambulance first |
| Asking God to take them, ending one's own story, "I can't live with this" meant literally | the gentle check with the emergency numbers |

Blood, bleeding, chest pressure, trouble breathing, a faint or a collapse is never read as a meal, in chat, typing or voice (`js/not-food.js`).
Blood oranges, blood tests, blood sugar and blood pressure are left alone.

Questions for the clinician:

1. Is the ambulance right for any bleeding after a tonsil operation, even a little?
2. Is "see a doctor today" too strong for a painless lump or a slow wound that has lasted weeks? The app has no "see a doctor this week" reply.

| Reviewed by | Licence | Date | Decision |
|---|---|---|---|
| | | | |
