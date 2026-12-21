# Rehab: clearing an urgent warning without a clinician (self-clear protocol)

Status: **switched on for review on 21 Dec 2026 at QK's request** ("I want you to turn on rehab. I will show it to the
physio and get it signed"). **Not yet signed.** Sign below before the pilot or any real client uses rehab.

Code: `js/rehab-flow.js`, `SELF_CLEAR`. Switching it off again: set `approved: false` there.

## What it does

An urgent or emergency warning sign in the rehab safety questions (levels `emergency` and `urgent`, `REASK_LEVELS`)
holds back rehab progression and any training suggestions everywhere in the app. Tapping "I understand" never clears it.

With this protocol on, there are two ways to clear it:

1. **Clinician** (unchanged): marked checked in clinician mode, logged under the clinician's name.
2. **Self-clear** (this protocol): the person answers the **full** safety questions again
   - on a **later calendar day** than the warning (answering again the same day never clears it), and
   - with **no** warning sign at any level.

   The warning then stops holding back other activity. It is never deleted: it stays on the programme history and the
   clinician report, with a note that it was cleared by answering the questions again.

A new warning sign in the new answers always wins and starts a new hold.

## What it does not change

- The safety questions, their wording, the warning levels and the emergency numbers.
- The advice shown when a warning sign is answered.
- Clinician-mode clearing.

## Questions for the physio

1. Is "a later calendar day" long enough, or should it be a set number of days (for example 48 hours) or
   only after the person confirms they were checked by a doctor?
2. Should some signs (for example emergency-level ones) never be self-cleared?
3. Is any wording needed on the screen when a warning is self-cleared?

## Sign-off

| Role | Name | Qualification | Signature | Date |
|---|---|---|---|---|
| Owner (corrective exercise) | | | | |
| Physiotherapist (DPT) | | | | |

After signing, fill `by`, `date` and keep `protocol` pointing at this file in `js/rehab-flow.js`.
