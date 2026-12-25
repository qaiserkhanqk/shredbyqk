# Prospective validation plan (Pakistan and the UAE)

Draft for QK and the clinicians. Nothing in this plan has started. No member is enrolled. No ethics approval has been sought or given. This document does not claim that any rule in the app has been checked against real people.

## What has been shown so far, and what has not

| Shown | Not shown |
|---|---|
| The software keeps its own rules across 100,000 seeded synthetic days in two time zones (`tools/twin-sim.mjs`). | That any rule is right for a real person. |
| Each audited fault in the kit is reproduced before the change and no longer reproduces after it (`REQUIREMENTS.md`). | That the thresholds suit Pakistani or Emirati populations, laboratories or units. |
| The blood-based age arithmetic agrees with the published two-stage formula on 1,000 synthetic panels. | That the result means anything for an individual's health, lifespan or organs. |
| Period-estimate windows on synthetic histories (requirement 19). | Accuracy for real members, for ovulation, or for irregular cycles in these two countries. |

## Questions a study would need to answer

1. **Safety routing.** When the app says "see a doctor before training" or "get help now", was that the right call? Measure: agreement with an independent clinician's reading of the same inputs. Report missed urgent cases and unnecessary holds separately. A missed urgent case is the more serious error.
2. **Laboratory rules.** Do unit handling, sample type, age and reference ranges match what laboratories in Karachi, Lahore, Islamabad, Dubai and Abu Dhabi actually print? Collect blank report formats first. No patient data is needed for this step.
3. **Blood pressure.** Do home readings entered in the app route the same way a clinician would route them? Include pregnancy and people already on treatment.
4. **Life stage and cycle.** How wide must the window be to include the next period for a stated share of members, by regularity group? Report absolute date error, share within two days, coverage, width and withheld cases separately.
5. **Rehab holds.** Do the hot-joint and warning-sign stops agree with a physiotherapist's examination on the same day?
6. **Joined-up planning.** Does offering a shorter session after a short night change anything a member cares about (sessions finished, soreness, how they feel)? This is a product question and needs its own consent.

## Design outline

- Observational first. No rule is changed for study members. The app's output is recorded beside a clinician's independent judgement.
- Two sites to start: one in Pakistan, one in the UAE. Each needs a named licensed clinician as lead.
- Adults only for the first study. Under-18s only later, with a parent's consent and the regulator's view.
- Sample size is set by the rarest event that matters (an urgent finding). A statistician must set it; no number is proposed here.
- Pre-register the measures and the stopping rules before the first member.

## Approvals needed before anything starts

| Item | Who | State |
|---|---|---|
| Ethics review in Pakistan (institutional review board of the lead site) | QK and the site lead | not requested |
| Ethics review in the UAE (the relevant authority for the emirate and site) | QK and the site lead | not requested |
| Whether the app is a medical device in each country (decision D-013) | QK with regulatory counsel | open |
| Data protection review for health data leaving the phone for a study | QK with counsel | not started |
| Named clinical leads, with registration numbers | QK | not named |
| Member information sheet and consent wording, English and Urdu | clinicians, then QK | not drafted |

## What the app already provides for a study

- Every decision has an id, a date, a version and the departments it used (`js/decision.js`).
- The rule register is versioned (`RULE-REGISTER.md`).
- Health data stays on the phone by default. A study export would be a new, separate, consented feature. It is not built.

## What must never be claimed from this plan

Accuracy, clinical validation, diagnosis, treatment benefit, years of life, organ age, retention or engagement in real members.
