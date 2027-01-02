# The early signal: night signs off the member's own normal

Written 1 Jan 2027. For a doctor to read and answer in one sitting. QK has switched this on.

**Nobody has reviewed these rules yet.** The "Reviewed by" column is empty on purpose. Only QK may fill it, with a
named clinician's own answer. The app never fills it in.

## What it is, and is not

When two of three night signs have been off the member's own normal for two nights, Home offers an easier day. It never
stops a session, never says the member is or will be ill, and gives no cause. The separate illness rule
(`safety.illness`: wrist temperature up 0.5 °C and resting heart rate up 5 bpm) is unchanged and always wins.

What the member reads: "Two of your night signs have been off your normal two nights running. Want an easier day? Ask a
doctor about anything that worries you." Buttons: Keep plan, Review an easier option, Skip.

Every size is a judgement [J]. The studies support the direction and the use of a personal baseline, not these numbers.

| Id | What the rule does | Evidence | Reviewed by |
|---|---|---|---|
| `early.signs` | Needs two of: resting heart rate up, HRV down, wrist temperature up. | Heart rate up and HRV down with illness: Natarajan 2020, doi 10.1038/s41746-020-00363-7. Two of three, and temperature as the third: [J] | |
| `early.size` | Each sign at least 1.25 SD from normal. Smallest SD used: 2 bpm, 7% for HRV, 0.15 °C. Temperature also at least 0.2 °C up. | [J] | |
| `early.nights` | Two nights running. One night never counts. | [J] | |
| `early.normal` | Normal is the 28 nights before those two, same device, at least 14 nights. Otherwise silent. | Personal baseline: Mishra 2020, doi 10.1038/s41551-020-00640-6. 28 and 14: [J] | |
| `early.cycle` | For a member who may have a natural cycle (not recorded as male, under 55, not in a logged period; a hormonal method is no exception) each sign must be clearly bigger: 4 bpm, 2 SD for HRV, 0.5 °C. | The second half of the cycle raises heart rate and wrist temperature: Goodale 2019, doi 10.2196/13404. The sizes: [J] | |
| `early.quiet` | Silent for under-18s, in pregnancy, with heart-rate or blood-pressure medicine, when the member says they feel ill, for the days just after, when training is stopped, and when today is already lighter. After an answer, silent for the next two days. | [J] | |
| `early.cause` | The card gives no cause. | Stress, alcohol and travel set off similar alerts: Alavi 2022, doi 10.1038/s41591-021-01593-2 | |

## What is not known

- It has only been run on made-up numbers, never on real members or a real illness. How often it is right is unknown.
- It will miss illnesses. A quiet card does not mean the member is well, and the app must never say so.
- For many women it speaks rarely, because of `early.cycle`. The stronger existing rules still apply to them.

## Questions for the doctor

1. Is offering an easier day on this pattern reasonable, and is the wording right?
2. Are the sizes in `early.size` and `early.cycle` sensible?
3. Should anyone else be left out, for example people with a heart condition or a long-term illness?
