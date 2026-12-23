# Build 2: training, running, Performance Lab, form, rehab, coach training views

Branch `claude/5s2-training`, from `claude/five-star` at `da8da9b6`. 23 Dec 2026.

## Gap list (ranked by value to a member)

Checked against the code on 23 Dec, against the leaders named in the brief. "Has" means the app already does it.

| # | Gap | What a leader does | What the app did | Decision |
|---|---|---|---|---|
| 1 | Jump tracked by the best of the day | My Jump shows the mean of trials; research says the mean is the more sensitive number (PMID 27663764) | Saved and compared the best jump only | Build: save the day's average, compare average with average, keep the best as a record, keep old best-only records apart |
| 2 | Run changes were words only | Runna and TrainingPeaks hand over a changed session to accept | A poor check-in, heat or Ramadan printed a line; the session stayed the same | Build: a concrete changed session with Accept and Keep my plan |
| 3 | Two run calendars | One calendar everywhere | Run plan rolled from the start date; Hybrid drew Monday to Sunday | Build: Hybrid follows the rolling week (QK's model) |
| 4 | Rehab progression from range not wired | Sword and Hinge move a plan on from measured range with a clinician behind it | `js/rehab-guard.js` complete but never imported | Build: wired into the rehab check-in, acting only through its sign-off record; never signs anyone off for sport |
| 5 | Rehab adherence and function in one view | Kaia and Hinge show sessions done, pain trend and function | Has sessions by week and a dated trend. Function score lacked a "what changed" line and a see-your-physio line | Build: one summary line each, and a clear "see your physio when" list |
| 6 | Prescriptive condition rules only changed a sentence when signed | n/a (clinical) | Seven rules registered; a signature changed words only | Build: each rule changes the plan when signed; proved with a test-only reviewer |
| 7 | Pregnancy week unknown to training | n/a | Applied every limit all through | Build: read the week from Cycle when she has given it; limits stay the stricter ones; a by-week rule waits for a signature |
| 8 | Coach saw no training adherence; load label said "acute : chronic ratio" | TrainingPeaks shows planned against done | No adherence view; a one-set day would count as a session anywhere sessions are counted | Build: full, part and missed sessions per week; load shown as change in load |
| 9 | Weekly sets per muscle not in one view; citations stale | Hevy and Fitbod show sets per muscle per week | Volume by muscle existed in parts; ACSM 2009 and older guideline years cited | Build: one weekly-sets view against the 2026 ACSM figures; citations replaced after opening each |
| 10 | Changing weight mid-exercise costs a tap per set | Hevy and Strong carry a changed weight down | Each row edited alone | Build: a changed weight or reps carries to the later unticked sets that held the old value |
| 11 | Camera faults reaching correctives | n/a | To verify: every detectable fault, not only knee-cave | Verify with a test over every fault id; back rounding says 3D only |
| 12 | Performance Lab honesty | My Jump and OpenCap state method and limits | Has sample labels, method lines, own-progress-only for under-18s, retest date, report | Verify with tests; add the joint-angle line wherever an angle shows |

Already at the level of the leaders, verified, not rebuilt: one tap logs a set; rest timer starts by itself; plate calculator; last session's numbers on each row; warm-up sets; supersets; reps in reserve.

## What was built

(filled in below as each item lands)
