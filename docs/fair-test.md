# The fair test of One Scan

Written 1 Jan 2027. Status: **not started**. Nobody has been scanned, no pass marks exist, and there are no results.

It answers one question: how often are the posture, movement, face and hair scans right, for different people, phones and light?

## Before the first person

- [ ] The specialists choose the pass marks (page 2 below). These must be dated at least a day before the first scan.
- [ ] A licensed adviser in the country of the test checks the consent form (page 3) and says whether ethics approval is needed.
- [ ] Measuring tool for posture and the moves (a goniometer and an inclinometer), clip-on lens for hair, printed Monk skin tone card.
- [ ] Emergency plan: number to call, nearest hospital, first aider present, injury cover confirmed.
- [ ] Two phones. A window with daylight and a lit room.
- [ ] On the computer: `node tools/fair-test.mjs --start`, then type the agreed marks into the file it makes.

Nobody in this test may ever be used to train a model. Keep its folder separate.

## Who

| Part | Who says what is right | People [J] |
|---|---|---|
| Posture | Physio with a measuring tool, same visit | 30 |
| Face | Two skin doctors, separately | 100 |
| Hair | Hair specialist with a clip-on lens | The same 100 |
| Moves | The same physio with the same tools, plus a coach who watches | The same 30 |

[J] = a judgement, not from a study. Adults only. Look for about 50 people in each skin tone band (Monk 1 to 4, 5 to 7, 8 to 10). With 100 people in all, some bands will stay too small to compare, and the report will say so.

With 100 people, a true wrong-refusal rate near 5% is known to about 2% to 11%.

## One visit

1. The person reads and signs the form. After the first save, write the code it shows on the form and on the person's copy. Keep forms away from the phones, and never put a filled-in form in the project folder, which is public.
2. **Measure first, scan second.** The physio writes down the posture angles, and the hair specialist the lens readings, before any scan. Nobody measuring may look at the phone.
   - **For the moves:** the physio first decides if slow squats and bends are fine for this person today. Leave the moves out for pregnancy, pain, an injury, a heart condition, dizziness, age 65 or over, or a doctor's limit. If unsure, leave them out.
   - Then the person holds each position while the physio measures: their deepest comfortable squat (knee bend, back lean, shin lean), their deepest hinge (hip bend), arms straight overhead, and arms out and up. Straight joints count as 0. Use the side that will face the phone, and the higher arm for arms out and up. Rest after this.
3. Phone 1, daylight: Settings, Teach the app, Mark other people's videos, turn on "Fair test: never used for training", then Scan a person. Tick the physio's box only if the moves are fine for them. The box clears itself for every scan.
   - The coach stands where they can see the person, not the phone, and writes down: how many side-on squats, whether the heels rose, and whether the knees moved inwards in the squats facing the phone.
4. Mark each part when the button asks. Type the written measurements. If the app refuses, mark that too, then scan again.
5. Scan a second time, same phone and light, without moving the phone.
6. Repeat in room light, then with phone 2 if there is time. On phone 2, type the code from phone 1, so they count as one person.
7. One more face scan with something covering it: glasses, a mask or a hand. This checks that the app refuses.

Mark the first scan of each person before doing another. It is the one that counts most.

Skin doctors mark on the phone that holds the pictures, under "Second look", one as Marker A and one as Marker B. Neither sees the other's answers or what the app found. Where they differ, a third marks as C.

## Afterwards

1. Export clips, then on the computer: `node tools/clip-mark-import.mjs <file> --out ~/shred-eval-data/fair-test`
2. `node tools/fair-test.mjs`
3. If someone stops: remove their code on every phone, export again and import into the same folder. Then delete all older export files by hand.

It shows head counts only until the planned number is in and every picture is marked. That is deliberate: looking early and stopping on a good day gives a false answer.

**Pass** means the whole likely range is inside the mark. **Fail** means all of it is outside. Anything else is "not sure".

## What it cannot tell you

- Whether the scan helps anybody, or finds any condition. It does neither.
- Anything about under-18s.
- Hair widths in millimetres. The app reads a share of the picture, so the test only asks whether it puts people in the same order as the lens.
- All of the eight moves. Standing still has nothing to measure, and how high the heels went has no unit, so the coach only says whether they rose.
- Whether a small gap in the moves is the app's or the person's. Nobody squats to exactly the same depth twice. The two scans in a row show how much people vary by themselves.
- A fully blind squat count: the phone counts aloud, so the coach hears it.
- How good the posture findings in words are. Only the angles are scored.
- Whether a sharper still picture would help. The app can't save one yet.

---

# Page 2. Pass marks, for the specialists to fill in

Leave blank until the named specialist decides. Claude has not suggested any numbers.

| Question | Mark | Chosen by | Date |
|---|---|---|---|
| Posture: most degrees off, on average | | | |
| Posture: most degrees between two scans of the same person | | | |
| Moves: most degrees off, on average | | | |
| Moves: most degrees between two scans of the same person | | | |
| Moves: fewest squat counts right (%) | | | |
| Moves: fewest seen, when heels rose or knees moved inwards (%) | | | |
| Moves: fewest "not reported", when they didn't (%) | | | |
| Face: most clear faces wrongly refused (%) | | | |
| Face: most covered faces let through (%) | | | |
| Face: fewest signs found, when the doctors saw them (%) | | | |
| Face: fewest "not shown", when the doctors saw nothing (%) | | | |
| Hair: lowest match with the lens, parting (0 to 1) | | | |
| Hair: lowest match with the lens, crown (0 to 1) | | | |

Also to agree: today two lens readings within 10% of each other count as the same. That 10% is a judgement.

---

# Page 3. Consent form, draft

**Draft only. Not checked by a lawyer. Do not use until a licensed adviser has approved it, in a language the person reads.**

**Testing an app's body scan**

We are checking how often an app's posture, movement, face and hair scans are right. It is not a medical check, and you will not get a diagnosis.

- You must be 18 or over. You can say no, or stop at any time, without giving a reason. It will not affect your coaching, treatment or job.
- We will scan you standing, and scan your face and the top of your head. Specialists will measure your posture and hair.
- If the physio agrees it is fine for you today, we will also ask you to do slow squats, bends and reaches, about a minute for each scan, __ scans with rests, after holding a few positions to be measured. Stop if anything hurts or you feel dizzy, breathless or have chest pain, and tell us at once. You can skip this part. In an emergency we will call __________. If you are hurt later, contact __________. Injury cover: __________ (say so if there is none).
- We leave the slow moves out if you are 65 or over. Tell us first if you are pregnant, in pain, injured, dizzy, have a heart condition, or have been told by a doctor to limit exercise.
- We keep: points showing your joints, the app's results, the specialists' measurements and answers, the phone used and the light. If you agree below, we also keep pictures of your face and scalp, and your skin tone and hair type. If you don't, we only do the posture scan and, if you agree, the slow moves.
- Your pictures are filed under a code, but your face can still be recognised.
- Who sees them: __________ Where they are kept: __________ For how long: __________
- We will not use them to train a computer model, put them online or use them in adverts.
- To stop, contact __________ and give your code. We will delete your scans, pictures and measurements within __________ days. Results already counted without your name or picture may stay.

Please tick each one you agree to:

- [ ] I am 18 or over.
- [ ] I agree to be scanned and measured, and to my joint points being kept.
- [ ] I agree to do the slow moves.
- [ ] I agree to pictures of my face and scalp being kept and seen by the people named above.

Name __________ Signature __________ Date __________

Code (staff) __________ Person in charge of the information: __________
