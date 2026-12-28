# Proposed Pakistan pilot

23 December 2026. A proposal only. **No one has been invited, contacted or recruited.** Nothing here starts without QK's written go-ahead and the checks in "Before anyone is invited".

## Shape

| Stage | Who | How long | Purpose |
|---|---|---|---|
| 1. Watched sessions | 5 adults, in person, one at a time | About 45 minutes each | See where a first-time user gets stuck. Nothing is measured except what they do and say |
| 2. Small pilot | Up to 50 consenting adults | 4 weeks | See whether people take a first useful action and come back |
| 3. Day-30 look | The same people | One check at day 30 | Are they still using it, and why or why not |

Stage 2 starts only after stage 1's problems are fixed and every item under "Before anyone is invited" is met. A UAE readiness review is separate and comes later; it needs its own legal and licence check.

## Who can take part

- Adults, 18 and over, living in Pakistan, who agree in writing.
- Not in stage 2: anyone under 18; anyone pregnant or within twelve weeks of birth; anyone told by a doctor not to exercise; anyone in current treatment for an eating disorder. They can still be offered the app later through the proper route. These limits are cautious judgement [J], to be confirmed by QK's clinicians.
- The mix should be about 70% women, matching the stress test. Include Urdu-first and English-first users, and at least ten on small or older phones.

## Before anyone is invited

1. A server exists, with deletion and export working end to end on a test account.
2. The exact build to be handed out has passed the full test run on a real iPhone and one mid-range Android phone.
3. Privacy notice and consent wording reviewed by a qualified Pakistan reviewer.
4. A named person answers "Human contact" requests, with stated hours. Until then the app must keep saying no person is on call.
5. Helpline numbers for Pakistan filled in by QK, or the screen states plainly that none is listed.
6. Medical rules stay in the cautious tier unless a clinician has signed the rule in the register.
7. Features with no evidence stay off or labelled: phone pulse, Biological Age, scalp findings, sleep stages.

## What is counted

Each count has a top and a bottom number. "Unknown" is reported as unknown.

| Event name | Meaning | Out of |
|---|---|---|
| `onboard_start` | Opened sign-up | People given the app |
| `plan_accept` | Accepted a first plan | `onboard_start` |
| `first_action_24h` | One useful action within 24 hours (a logged set, meal or check-in) | `plan_accept` |
| `next_action_7d` | The next agreed action done within 7 days, when the person was allowed to do it | `plan_accept`, minus people on a hold |
| `active_d7`, `active_d30` | Opened and did one action on day 7 / day 30 (±1 day) | `plan_accept` |
| `plan_change_offer`, `_accept`, `_keep`, `_undo` | The shorter-day sheet and what was chosen | Offers shown |
| `pause`, `exit`, `return` | Chose a break, left, came back | `plan_accept` |
| `stop_reason` | The reason given, in the person's words, or unknown | Pauses and exits |
| `error_seen` | A dead screen or failed save | Sessions |

Not collected: journal text, voice, photos, period records, blood values, distress words. Counts only, held on QK's own server, removed 90 days after the pilot ends [J].

## If something goes wrong

- One named person receives incident reports the same day.
- Any report of harm, a wrong urgent message, or one person seeing another's data pauses the pilot that day.
- Every incident gets a written note: what happened, who was affected, what was changed.

## Stop the pilot if

- Any person's information is shown to another person.
- Training is offered to someone on an active hold.
- The app claims a person was contacted, or a message delivered, when it was not.
- A measurement is shown as fact without its limits (pulse, age scores, skin findings).
- Records are lost.
- More than one in five watched users cannot finish a first useful action without help [J].

## What a result would and would not mean

Fifty people for four weeks can show whether the first week works and where people leave. It cannot show health benefit, and it cannot support any claim about retention in general. The 100,000-scenario simulation tests that rules hold; it is not evidence that real people stay.
