# Audit of the app's adaptive features, 13 Dec 2026

Read-only audit. 66 unit test files run: 65 pass, and muhammad-offline fails some runs on a timing check only. Timings below come from small test scripts. Not checked: browser tests, real phones, cameras, wearables, and the server's AI replies.

**Summary:** almost all of the adapting is done by clear rules that run on the phone, measured against each person's own baselines, with strong safety checks. That is a good base for a coach-led product. Very little has been checked against real people's results. The only adaptive feature tested on real data is the period-date estimate (83.5% of real start dates fell inside its range on a held-out dataset). The learning model runs in the background only and changes nothing.

| Function | Adapts from | Rating /5 | Biggest gap |
|---|---|---|---|
| Daily brain (today's plan) | Wearable baselines, check-in, training load, food, heat, bloods, cycle | 3 | One low-HRV day triggers a lighter session; never checks whether its changes helped; most rules need a watch |
| Plan merging (todayAdjust) | Brain, learning stage, session feel, readiness | 2 → fixed 13 Dec | "Lighter" and "+1 set" could appear on the same day |
| Weight progression | Logged sets, reps in reserve, camera speed and form | 4 | The camera's "bar speed" is really wrist speed |
| Readiness and session feel | 3-tap check-in, 2 session ratings | 3 | Scoring not validated |
| Deload and welcome back | Weeks trained, resets, rough days, breaks | 3 | Four separate sources, and the ramp is convention, not research |
| Session time fitting | Time cap, last shortened runs | 4 | The 10% regrowth is a default, not research |
| Hybrid, running, walking, season plans | Pace test, longest run in 30 days, cadence, event date | 3 | Little re-checking against logged runs |
| Weekly calories (adapt.js) | Weight trend, food days logged | 3 | No energy-balance estimate (not MacroFactor-style) |
| Diet plan and exclusions | Likes, diet, allergies, targets | 4 | Vegan protein shortfall; allergen list not signed off by a dietitian |
| Food memory | Food log (30-day half-life), swaps, dislikes | 4 | Evidence is coach practice |
| Blood plan and supplements | Lab results with lab range, confirmed medicines | 3 | Inputs are rare; doses need a pharmacist |
| Cycle date estimate | Confirmed period starts | 4 | The sensor-based estimate has only synthetic tests (switched off) |
| Recovery signals | Apple Health | 3 | iPhone with a wearable only |
| Personal model and patterns | Daily logs, counted links | 2 | Background only; one link; no false-link control outside cycle links |
| Experiments | Reminder timing vs sessions done | 2 | 4 days against 4 days can't support a result |
| Habits | Coach targets, automatic ticks | 3 | Tracks rather than adapts |
| Joint flags and automatic correctives | Flags, camera faults, tests | 3 | Relies on camera faults that aren't validated |
| Camera form and rehab model | MediaPipe body points, small model | 2 | Never checked on real video against a reference |
| Gait, lab, Performance Lab, rehab range | Video, phone sensor, server 3D | 2 | About 12° knee error vs a motion-capture lab |
| Muhammad (chat assistant) | Profile summary, last 30 messages, rules | 3 | Offline held-out test 85.4%, safety 40/40; the AI path has not been evaluated |
| Coach summaries | Weekly logs | 4 | — |

**Speed:** the daily brain takes 1.1 ms per call; progression 1.6 ms over 600 sets; a diet plan 7.5 ms (17 ms for vegan). Everything above runs offline on the phone except Performance Lab and Muhammad's AI replies.

**Top improvements, most effective first:**
1. One owner for "lighter vs more": drop added sets on any flagged day. Done 13 Dec.
2. Record each change the brain made against what happened next, and score it, in the background first.
3. Steadier recovery trigger: use a 7-day HRV average, or require 2 low days in a row.
4. Run the camera accuracy check that's already built, and keep camera-driven correctives as "practice" until it passes.
5. An energy-balance calorie estimate, and a richer daily check-in for people without a watch.

**Do not claim in marketing:**
- "accurate" or "validated" for camera, gait, joint angles, phone HRV or jumps
- "diagnose", "detect illness", "clinical", "medical-grade" or "physio-approved"
- "AI coach that learns you"
- "adaptive like MacroFactor"
- supplement or blood plans presented as medical guidance
- ovulation, fertility or contraception
- "experiments prove what works for you"
- results within timeframes

**Accurate wording:** "adjusts to your own data with clear rules and a real coach in the loop".
