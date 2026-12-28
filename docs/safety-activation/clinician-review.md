# Rehab rules waiting for a physiotherapist (safety brief, phase 1)

**Status: not signed. No name, registration or approval is recorded here, and none may be filled in by the app or by an assistant.** The live rehab sign-off of December 2026 stands. This page lists only what changed on 27 December 2026, or what the brief asked a clinician to decide. Until each is decided, the app takes the cautious side described under "Now".

[J] = judgement, with no published number behind it.

| # | Question | Now, until decided | Where | To decide |
|---|---|---|---|---|
| 1 | **QA-029. Equal is not the same as strong.** Ankle sprain, ankle instability and wrist sprain finish on left-against-right comparisons only. Two equally weak sides pass. | The last phase shows "Strength confirmed by a physio" and does not finish until a clinician approves it in Clinician mode. The person can still end the programme. | `js/rehab.js` evaluatePhase | A minimum for each test below, or that the approval step stays |
| 2 | **How old may finishing evidence be?** | 42 days [J]. Only results from this episode count. | `js/ir-safety.js` EVIDENCE_FRESH_DAYS | Days for pain, strength, movement and activity score |
| 3 | **QA-040. Swollen joints.** | One "yes" (or "not sure") to three or more swollen joints, or the same joints on both sides, asks for an assessment before a programme starts, unless a doctor has already assessed it. With a second sign: a doctor within 2 weeks. [J] | `js/rehab.js` INFLAM_SCREEN | Which signs count alone, and how fast each should be seen |
| 4 | **QA-021. Old scan reports.** | A restriction in a report over 183 days old still holds until a clinician lifts it, or its own stated time limit has passed. The draft scan rules stay unsigned. | `js/rehab-scan-rules.js`, `js/rehab-limits.js` | Which restrictions may end by time alone, and when |
| 5 | **QA-016. Nordic curls after ACL surgery.** | Hidden unless the graft is recorded as patellar or quadriceps tendon, or a clinician allowed them. **No screen records the graft today, so they are hidden for every ACL-surgery member.** | `js/rehab.js` phaseExercises | Who records the graft; the earliest phase for each graft |
| 6 | **QA-025. Pain after a session.** | Pain during, pain after and the next morning are three separate answers, and each must pass. A blank is asked for, never read as zero. | `js/rehab.js` evaluatePhase | Whether "after" uses the same limit as "during" |
| 7 | **When does a flare-up clear?** | After one later session that settled, with its next-morning answer. A pain note alone does not clear it. [J] | `js/ir-safety.js` unresolvedRed | One settled session, or more |

## Row 1: values needed

Leave blank if no minimum should be used.

| Programme | Test used in the last phase | Minimum for the injured side | Unit | Differs by age, sex or sport? |
|---|---|---|---|---|
| Ankle sprain | Single hop, tape-measured | | | |
| Ankle sprain | Side hops in 30 seconds | | | |
| Ankle sprain | Figure-of-8 hop time | | | |
| Ankle instability | Side hops in 30 seconds | | | |
| Ankle instability | Figure-of-8 hop time | | | |
| Wrist sprain | Pain-free grip | | | |

These programmes also compare sides but have at least one other measure, so they were left unchanged. Please say if any needs a minimum too: frozen shoulder, rotator cuff, AC joint, shoulder instability, tennis elbow, golfer's elbow, ACL (surgery and no surgery), PCL, MCL, hamstring, Achilles (both kinds), calf strain, after ankle fracture, after cuff repair, after meniscus repair.

## Sign-off (for the clinician to complete by hand)

Name: ____________  Registration body and number: ____________  Date: ____________  Rows agreed / changed: ____________
