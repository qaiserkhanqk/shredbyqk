# Will the coaching-intelligence and 3D anatomy brief improve Shred? (17 December 2026)

Short answer: **yes, mostly**. It fixes real mistakes in how the app judges people, and it lifts the 3D viewer
from "technically working" to something a client would want to look at. Some of it can only be finished with real
people, devices and QK's own decisions, and some of it is deliberately deferred.

## What clearly improves the app

| Part of the brief | Why it matters | Confidence |
|---|---|---|
| Never count silence as a missed workout | The app's "What got in the way?" logic counts any planned day without a log as missed. A late Watch sync, a rest week or a phone left at home looks like failure. The brief's own test found six "missed" days for someone who simply hadn't logged. False alarms are the fastest way to make a client feel judged. | High: this is a confirmed logic problem |
| One-off changes don't rewrite the plan; Undo can't wipe a later edit | Today a "just today" answer can change the recurring schedule, and Undo can overwrite a newer change. Both make the plan feel unstable and untrustworthy. | High: reproduced in code |
| "Something changed?" instead of daily decisions | Most days the right answer is "do the plan". One quiet button for exceptions keeps the coach-led feel and removes decision fatigue. | Medium-high: sound design; real benefit needs a pilot |
| Coach inactivity view split by reason | "3 days without opening the app" is not the same as "missed sessions". The coach's needs-attention list becomes fairer and less noisy. | High |
| 3D anatomy: muscles + bones by default, no lime wedges, better framing and lighting | The showcase review found the current look small, cluttered (arcs, lime legs) and inconsistent in wording. This is the single most visible upgrade. | High for looks; accuracy is unchanged (drawing never alters measurements) |
| Time-linked replay (phases, angle trace, scrubbing) | Lets a coach and client find "the bottom of the squat" or "landing" in one tap. | Medium-high |
| Video timing fix on the GPU server | Slow-motion clips longer than 5 seconds are silently cut at 1,200 frames, and timing uses nominal frame rate. That's a real data-integrity bug for sprints and jumps. | High |
| "What QK remembers", Just listen / Help me decide / Talk to a person | Clients feel heard and in control of what's remembered; privacy is clearer. | Medium: value depends on use |
| Membership shown honestly, same care for every tier | Protects trust and fairness. There's no billing system in the app yet, so it can only show an honest "not available yet" plus test fixtures. | Medium |

## What it can't prove on its own

- Retention or results gains: only a real pilot can show those (the brief says so too).
- Measurement accuracy: needs the paired physical validation in Appendix A (lab or reference equipment).
- Phone performance of the new 3D look: needs QK's iPhone.
- Clinical sign-offs for rehab rules, and QK's owner decisions on prizes and memberships.

## Deliberately not built now

The brief itself defers the separate team platform, messaging infrastructure, email or video campaigns, billing
changes and sales funnels.

## How we'll measure "how good it has got"

A before/after test on 200 seeded synthetic people (`tools/eval-coach-intel.mjs`), run on the starting code and on the
finished code:
- false "missed" alarms;
- real skips caught;
- recurring plan changes proposed from silence;
- stale Undo overwriting a newer edit;
- a one-off change rewriting the week;
- coach "inactive" flags for people who were only syncing late or resting.

Plus the acceptance-story tests, and a before/after 3D comparison from the real app. These are synthetic checks of
logic and visuals, not evidence of real-world benefit.
