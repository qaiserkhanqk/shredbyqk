# Mood check: clinician review form (QK 4.7 brief, Batch 1 item 1)

**For:** a qualified mental-health clinician practising in Pakistan (and, for the UAE launch, one registered in the
UAE). QK has onboarded a mental-health therapist (22 Dec 2026); no completed form has been received. Nothing in this form has been completed; never mark a box on
the reviewer's behalf.

**Build to review:** branch `claude/studio-47`, commit f3999fa1 or later (Mind › Brain and mood check › Mood). Synthetic
walkthrough of the flow: `tests/braincheck-ui.cjs` (21 checks, Asia/Karachi and Asia/Dubai, headless browser).

## What the app does now (to be checked)

1. The PHQ-9 and GAD-7 wording and scoring are unchanged from the published questionnaires (Kroenke 2001; Spitzer 2006).
2. Any answer above "Not at all" to PHQ-9 question 9 shows a support box **at the moment it is tapped**, before saving,
   even with every other question blank, offline, or when saving fails. It stays for the rest of the visit, even if the
   answer is changed back, and on later visits for 14 days after a saved answer above 0.
3. The support box says (verbatim): see `SUPPORT_LINE` in `js/braincheck.js`. It offers an urgent route (Help now: the
   stored emergency numbers, 1122 Pakistan, 998/999 UAE, no internet needed) and a non-urgent route (talk to someone you
   trust or a doctor).
4. When that box shows, the app does not show routine reassurance ("little low mood", "Low range") in the toast, tile or
   plan; the tile reads "Support offered: see Help now" and the plan carries "Talk to someone".
5. The app never tells the person they are or are not at risk. A single PHQ-9 answer cannot determine suicide risk
   (see the adult primary-care pathway, PMC9489622); the app only offers routes to people.
6. Another account signed in on the same phone never sees the open answers.

## Questions for the reviewer

| # | Question | Reviewer's answer |
|---|---|---|
| 1 | Is the support wording safe and appropriate for adults in Pakistan (English, and the Urdu version when supplied)? | |
| 2 | Are the urgent numbers and routes right for Pakistan and the UAE? Which local services should be added? | |
| 3 | Is keeping support visible for 14 days after a saved answer above 0 appropriate? Longer, shorter, or until the person dismisses it? | |
| 4 | Should a coach (QK) ever be told about an item-9 answer? If so, only with the person's consent, and with what response time QK can truly keep? | |
| 5 | Is any wording on the result tile, plan or toast unsafe or misleading next to an item-9 answer? | |
| 6 | Any condition under which the mood check should not be offered (age, known diagnosis, medication)? | |
| 7 | Approve for: internal testing / supervised pilot / public use (tick, or "not approved"). | |

Reviewer name, registration body and number, date, version reviewed, signature:

______________________________________________________________________________

QK switched department 12 (Mental well-being) on for client use on 22 Dec 2026, before this form was signed. Until it is
signed the evidence record says "clinical review not signed", and no app text or listing may say it was clinically reviewed.
