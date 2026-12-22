# One-page decision for QK (QK 4.7 brief, deliverable 1)

21 December 2026 · branch `claude/studio-47` · build: see the last commit on the branch (cache `shred-qk-v311`), cut
from `claude/studio` 2b12b641 (v309) and merged with ca99f180 (v310). Not pushed, not deployed.

## The answer in one paragraph

The five moments the brief named where the app could mislead someone are fixed and each has a test that failed on the
v309 build and passes now: support at the moment of a self-harm answer, cycle research kept separate from tracking, a
warm-up no longer counting as a workout, one meal figure everywhere with hidden calories really hidden, and the rehab
page and sleep tile showing only what belongs to the plan and the night. Batch 2 also raised 119 small controls to QK's 44 px tap floor (139 → 20 left) and fixed the line order of Urdu chat
replies. The 100,000-person comparison (simulated, 365 days, two scenario sets) found every simulated outcome identical to the
old build, with no errors; it does not reach the fixed areas, so it shows no regression, not that the fixes work
(`REGRESSION-100K.md`). None of this is a score. Under the brief's own
rules a department reaches 4.7 only when real people finish its tasks and a reviewer signs it, and no person, device
or reviewer has been involved yet.

## Numbers (denominator 25)

| | Count |
|---|---|
| Departments confirmed at 4.7 or higher | **0 of 25** |
| Departments confirmed at 4.8 or higher | **0 of 25** |
| Candidates for 4.7 (real-user evidence in hand) | 0 of 25 |
| Blocked for client use | 0 of 25: QK switched 12 Mental well-being on (22 Dec 2026) after onboarding a therapist; `mood-check-clinician-review.md` is not signed yet |
| Weakest department (v309 baseline) | 03 Micronutrients, 18 Hearing and vision, 25 Speed and accessibility: 2.0 each |

## Unresolved critical cases

1. **Mood check** has no clinical sign-off (the code defect is fixed). QK has onboarded a therapist and switched it on (22 Dec 2026); the review form is not signed yet.
2. **First visit is slow**: 368 code files (7.0 MB, 2.4 MB compressed) load before the first screen. In a browser on
   slow 4G with a slowed CPU, the first usable button appears after **14.7 s** with the live site's compression, and
   41.2 s without it (that is the recorded 42.7 s). The proposed goal is 5 s. Phones not yet measured (`BATCH2.md`).
3. **Rehab self-clearance** is switched on for review but unsigned (`docs/rehab/self-clear-protocol.md`), and clinician
   mode trusts a PIN set on the patient's own phone, so a clinician's identity is never verified.
4. **Live server schema** has not been compared with the migration files (no credentials here); five early migrations
   have no undo script.
5. **13 older unit checks fail on this branch** (all about counting a workout as done; `CHANGELOG.md` B1-3, "Open").
   They wait on decision 4 below; nothing was loosened to make them pass.
6. **The shipped default journey** (Studio + short sign-up) is not walked end to end by the main journey tests, which
   were written for the full sign-up. See `BATCH2.md`.

## The next decisions for QK (three from the brief, plus one this work raised)

1. **Choose and send the reviewers.** The onboarded mental-health therapist for the mood check (form ready to send), a physiotherapist to
   sign or reject self-clearance, a dietitian for the four Pakistani meals. Nothing can reach 4.7 without them.
2. **Decide how clinicians are identified.** Keep the PIN (and keep saying "not verified"), or fund a clinician account
   checked against the PMDC / DHA / DOH registers before a clinician can clear a warning.
3. **Approve the first-visit speed work** (splitting the start-up code so the first screen loads a fraction of the
   7 MB), then the 20-cold-start measurement on a named low-cost Android and the iPhone.

4. **Decide when a planned workout counts as done.** (a) Only when the workout is finished (one rule for calendar, Home,
   rewards and the learning model; logged sets with no Finish show as "started, resume?"), or (b) whenever working sets
   were logged (only a warm-up alone stops counting). The branch does (a); 13 older checks assume (b).

Details: `CHANGELOG.md` (each defect), `EVIDENCE-RECORDS.md` (25 rows), `privacy-two-accounts.md`, `BATCH2.md`,
`REGRESSION-100K.md`, `WALKTHROUGH.md`, `RELEASE.md`.
