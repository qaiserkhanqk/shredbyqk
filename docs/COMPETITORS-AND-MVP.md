# Competitors and the MVP

**Date:** 2026-12-03. **Sources:**
- live-web research from today: `docs/research/competitors-2026-12-03.md`, covering WHOOP, Strava, Clue, Fitbod, Future, TrainingPeaks, Hinge Health, Sword Health, Headspace, Wysa, Calm and Cal AI, with retention benchmarks;
- research from 30 Nov: `docs/research/competitors-hubfit-macrofactor-mfp-2026-11-30.md` and `competitors-opencap-flo-2026-11-30.md`.

Every price and claim below has its URL in those files. Nobody installed these apps for this review, so the sources are public pages, App Store listings and reviews only.

## The market in five lines

1. **Retention is terrible everywhere.**
   - Health and fitness apps keep 3–5% of users at day 30 (AppsFlyer via Business of Apps; UXCam 2026).
   - About 70% quit within 100 days (Kidman et al., JMIR 2024, 18 studies).
   - The best apps keep 8–12% at day 30.
   - Any Shred plan has to start from this, not from hope.
2. **Why people quit, in order (JMIR 2024):**
   - the app is confusing;
   - motivation fades or the goal is reached;
   - bugs;
   - content not personal enough;
   - tedious logging and hidden costs;
   - privacy worries.
3. **Billing anger beats feature anger.** Auto-renewal after cancelling and price rises with nothing new (Calm, WHOOP, Fitbod, Cal AI). Apple pulled Cal AI in April 2026 over misleading paywalls.
4. **Health claims draw regulators.**
   - The FDA warned WHOOP about blood-pressure "insights" in 2025 and closed the warning in June 2026 once WHOOP removed colour bands that hinted at a diagnosis.
   - Wysa's "Breakthrough" designation is not a clearance, and its consumer app calls itself wellness only.
5. **The big players are consolidating:**
   - Garmin bought TrainingPeaks and TrainHeroic;
   - Sword agreed to buy Headspace;
   - MyFitnessPal bought Cal AI;
   - Strava owns Runna.

   WHOOP is investing in the UAE: Mubadala money, an office, Arabic, and blood tests through Unilabs at about AED 733.

## Who does what

| App | Training | Food | Rehab | Cycle | Mind | Human coach | Camera | UAE price / year |
|---|---|---|---|---|---|---|---|---|
| MyFitnessPal | – | Y (≈20M foods) | – | – | – | – | photo log (Cal AI) | AED 184.99 |
| MacroFactor | separate app | Y, weekly algorithm check-in | – | – | – | – | – | ≈$72 (US) |
| HubFit | Y | Y | – | – | – | **Y, the coach's own tool** | – | coach pays $39–419/mo |
| WHOOP | strain/recovery | blood tests | – | blood panel (US) | – | – | – | AED 699–1,379 |
| Strava | endurance (Runna) | – | – | – | – | – | – | AED 229.99 |
| Fitbod | strength | – | – | – | – | – | – | AED 309.99–399.99 |
| Future | Y | some | – | – | – | **Y** | – | $99–199/mo; not in the UAE store |
| TrainingPeaks | endurance | – | – | – | – | hired separately | – | ≈$135 |
| Clue / Flo | – | – | – | **Y** | mood log | – | – | AED ≈128–150 (Clue) |
| Hinge / Sword | some | – | **Y** | pelvic | Sword Mind | **Y (physio)** | Hinge camera / Sword sensors | employer-paid, US |
| Headspace / Calm / Wysa | – | – | – | – | **Y** | Wysa therapist add-on | – | AED 173–350 |
| **Shred** | Y (sport and position plans, season planner, fight camp) | Y (desi food, Roman Urdu, two-weekly check-in) | Y | Y | Y | **QK** | form, posture, body scan | not decided |

## Where Shred is ahead

1. **Breadth with a real coach on top.**
   - No app found covers training, food, rehab, cycle and mind together.
   - The only ones with a human on top of software are Hinge and Sword (physios, US employer contracts only) and Future (US$99+ a month, not in the UAE store).
   - QK in the loop is the moat. The software alone is not.
2. **Desi food and Roman Urdu.** Nobody else estimates oil and cooking style, or understands "daal chawal" typed in Roman Urdu.
3. **Safety rules that hold.** The 6-month simulation (`docs/SCENARIOS-6-MONTHS.md`) checks this every day for every simulated person:
   - nobody was taken below the calorie floor;
   - no under-18, pregnant or underweight person was given a deficit;
   - every crisis message reached QK with an emergency number;
   - every red-flag symptom got a doctor line, after today's fixes.

   Most consumer apps have no such tests.
4. **Video never leaves the phone.** The camera features run on the phone. OpenCap and many others upload.
5. **Cycle features are free.** Flo and Clue moved features behind a paywall and users are angry. Shred's cycle tracking is free and stays on the phone.
6. **Sport-specific plans.** Cricket bowler or batter, football position, MMA style, squash, hockey, HYROX, marathon, each with a season plan. Fitbod and Future are general gym apps.

## Where Shred is behind

1. **No server, so no QK.** Without the server, Muhammad's messages, the comeback push and QK's dashboard do not reach anyone. Today the app tells a struggling person "I've shown this to QK" when nothing was sent (see the review). Every competitor with a coach has this working. **This is the largest gap.**
2. **No payments, no packages.** HubFit has Stripe on day one. Shred has no way to charge.
3. **Food database depth.** MyFitnessPal has about 20 million items. Shred uses Open Food Facts plus a fallback. It is fine for desi meals and thin for UAE supermarket barcodes.
4. **Check-in rhythm is fixed at two weeks.** MacroFactor lets people pick a weekly day. HubFit lets the coach set the rhythm per client.
5. **No intake form, health questionnaire (PAR-Q) or waiver.** HubFit has these. A paying coaching client should sign one.
6. **No wearables.** WHOOP, Strava and TrainingPeaks read heart rate, sleep and training load. Shred asks for readiness by hand. Apple Health import is not built.
7. **Too much app.** There are 21 screens, 176 JS files and about 41,000 lines. Several screens are three or more phone screens tall (see `docs/HONEST-REVIEW.md`). "Confusing" is the first reason people quit (JMIR 2024).
8. **Regulatory status is unknown.** Rehab with camera-set phase gates and clinician mode looks like a medical device under UAE law (decision D-013, open). WHOOP shows what happens when a regulator decides a feature is medical.

## The MVP

**The MVP is the app QK's paying coaching clients use between sessions, and nothing else.** It is not a consumer app competing with MyFitnessPal or WHOOP. With a client cap of about 8 (D-012), the app's job is to:
- keep those 8 people training and eating to plan;
- warn QK early when someone is slipping;
- save him time on check-ins.

That needs four things to work very well:
1. Today's training for their sport.
2. Food logging that understands desi meals.
3. The two-weekly weight check-in.
4. Muhammad, with every hard message going to QK.

All four need the server, so the server is part of the MVP.

### Keep

| Feature | Why |
|---|---|
| Sign-up (shortened), Today, Train, Food | The daily loop. Every retained user in the simulation lives here. |
| Programmes by sport, position and goal; readiness questions | The thing nobody else does for cricket, MMA, squash or hockey. |
| Two-weekly weight check-in (`adapt.js` + `phase.js`), safety floor, held-cut rules | Checked every day for every simulated person: zero safety breaks after today's fixes. It is the coach's core job, automated safely. |
| Diet breaks | They kept 6-month cutters going in the simulation. There are two separate systems today (`heavier.js` and `phase.js`); merge them into one. |
| Muhammad with handover to QK | Only once the server exists. Offline, the reply must not claim it reached QK. |
| Care check-ins (one a day) | Cheap. The simulation proved they never double up. |
| Cycle tracking (opt-in) | Free, on the phone, and changes training. Half the clients may be women. |
| Fight camp (for MMA clients) | Small, and it refuses unsafe cuts. |
| QK's dashboard | Without it there is no coach. |
| Server, sign-in, push, payments | Prerequisites, not features. |

### Hide behind "More" or a QK switch

| Feature | Why |
|---|---|
| Posture photo and body scan | Useful in a first session with QK. Not a daily feature. |
| Longevity score, FitAge, vitals | Interesting once. No action follows from them day to day. |
| Brain, calm, reader | Fine for the few who want them. They add tabs everyone else must skip. |
| Season planner detail | Keep the plan running automatically. Show the full calendar only to athletes who ask. |

### Cut from the MVP (keep the code, ship it later)

| Feature | Why |
|---|---|
| **Rehab area, camera movement check, clinician mode** | D-013 is open: it probably needs registration as a medical device. The simulation also found that rehab rightly blocks food cuts and extra steps, but then nobody is told, so injured clients gain weight unchecked (686,626 check-ins with nothing to offer in 800,000 people; a 16-year-old in the walk-through gained 12.3%), and 34,633 of 219,801 rehab plans got stuck in phase 1 because a camera or strength test was never done. Rehab is the biggest legal and product risk. |
| Athlete Combine, biomechanics lab, gait | Impressive, unvalidated (no accuracy study), and an accuracy claim invites the same trouble WHOOP had. |
| Skin, Qur'an reader, report builder | Off-mission for a coaching client. |
| Gen Z slang mode as the default for low mood | It sends "Trust the process, king. 👑" in reply to "I'm so depressed, nothing is working". Keep the slang for hype, never for low mood. |

### What to copy from competitors, in priority order

1. HubFit's missed-check-in ladder: nudge, then QK calls, then a short form. Shred re-asks but never escalates.
2. MacroFactor's "pick your check-in day".
3. HubFit's intake questionnaire, health questionnaire (PAR-Q) and signed waiver at sign-up.
4. Apple Health import for steps and weight. It is cheap and removes the most tedious logging.

### Do not copy

- A trial that quietly becomes a yearly charge (Flo, MyFitnessPal, WHOOP, Calm complaints, and Apple removed Cal AI over it).
- Moving free features behind a paywall later (the Clue backlash).
- Any number that looks like a diagnosis, such as WHOOP's blood-pressure bands. Camera angles stay as angles, never conditions.

## Pricing note (not a decision)

Pricing is still to confirm in CLAUDE.md. For scale, UAE App Store prices per year:
- consumer apps: AED 130–400;
- WHOOP: AED 700–1,400;
- human-coached apps: US$99–199 a month.

Shred sits on top of QK's coaching. The app is part of the coaching fee, not a separate subscription. Pricing it like Fitbod would undersell the coach.
