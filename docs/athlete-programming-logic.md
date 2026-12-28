# Athlete programming logic

Written 2026-12-09 in answer to QK's feedback (item 14, QK-FEEDBACK-2026-12-09.md): too few sessions, too little conditioning, too little volume for professionals, no weightlifting in pre-season, and "where did the logic come from, UKSCA?".

Code: `js/athletes.js` (`WEEK`, `OLY`, `CONDITIONING`, `DOSE`, `buildProgram`), `js/library-athlete.js` (new items), `js/periodise.js` (blocks). Tests: `tests/athprog.test.mjs` (every sport × position × phase × level against the ranges in section 3).

Markers used below: **[E]** backed by the cited evidence or guideline. **[J]** coaching judgement: a reasonable choice inside the evidence, not taken from a source. QK should review every [J].

---

## 1. How it worked before this change (honest account)

| What | Before | Where the number came from |
|---|---|---|
| Sessions a week | Off-season 3, pre-season 2, in-season 2, taper 2, return to play 3. Same for every athlete. | **No source.** Hard-coded in `buildProgram`. SCIENCE.md repeated it. Nothing tied it to level or to a guideline. |
| Sets × reps | `DOSE` table: off 4×5–6 strength, 3×5 power; pre 3×3–5 strength, 4×3–5 power; in 2×3–5; taper 2×2–3. | **No source.** Practice-based choices. The season blocks in `periodise.js` are marked [P] (practice) in docs/research/athlete-periodisation-2026-11-29.md. |
| Conditioning | One item (8–20 min or "N rounds") added to one or two gym days. | **No source** for the dose. The item choice per position was reasoned from the sport's demands. |
| Weightlifting | Hang power clean off-season and pre-season, clean pull in-season, sets of 3 (added 2026-12-06 from QK). One derivative a week in pre-season. | QK's UKSCA training; Suchomel et al. 2015 and 2017 for the derivatives. |
| Level | Asked at sign-up (pro, semi-pro, club, school) and shown on the label. **It did not change the programme.** | – |
| UKSCA | **Nothing was taken from a UKSCA document.** UKSCA publishes no sport-by-sport prescriptions. Its Core Text (Section 4) gives planning principles (needs analysis, plan–do–review, periodisation as planned variation), not session counts. | See section 6. |

So QK's reading was right: the old template was a generic 2–3 day week, and amateurs and professionals got the same one.

---

## 2. What the evidence says (and does not say)

| Question | Finding | Source | Marker |
|---|---|---|---|
| Sessions a week by season | Resistance training off-season 4–6 days, pre-season 3–4, in-season 1–3, post-season 0–3. | NSCA, Essentials of Strength Training and Conditioning (season table), summarised in NSCA Coach 9.2 (Bonder & Shim): https://nsca.com/contentassets/6aed7b59b3b14393963319e30ff16c9e/nsca-coach-9.2--final--bonder.pdf | [E] guideline, expert consensus rather than trials |
| Sessions a week by training status | Beginner 2–3, intermediate 3–4, advanced 4–7 a week. | NSCA Essentials (training-status table), same summary | [E] guideline |
| Dose for athletes vs recreational lifters | Meta-analysis: largest strength gains in athletes at about 85% 1RM, 2 days a week per muscle group, 8 sets per muscle group (about 16 sets a muscle a week). Recreational lifters: about 80% 1RM, 2 days, 4 sets. | Peterson, Rhea & Alvar 2004, doi:10.1519/R-12842.1; Peterson et al. 2005, doi:10.1519/R-16874.1 | [E] |
| How little holds strength in-season | One session a week kept strength and sprint in professional footballers over 12 weeks; one every two weeks lost them. | Rønnestad et al. 2011, doi:10.1519/JSC.0b013e31822dcd96 | [E] |
| Taper | Cut volume by about 40–60%, keep intensity, keep frequency, about 8–14 days. | Bosquet et al. 2007 (meta-analysis), PubMed 17762369 | [E] |
| Weightlifting derivatives | Pulling derivatives (clean pull, jump shrug, hang high pull, mid-thigh pull) train the triple extension without the catch; they can be emphasised or reduced across the year. | Suchomel, Comfort & Stone 2015, doi:10.1007/s40279-015-0314-y | [E] review |
| …does it help jumping | Weightlifting raised vertical jump more than traditional resistance training (about 5%) and about as much as plyometrics. | Hackett et al. 2016 (meta-analysis), doi:10.1136/bjsports-2015-094951 | [E] |
| …loads | Jump shrug and hang high pull have different load-absorption demands; jump shrug is light (about 30–45% of hang clean). | Suchomel, Lake & Comfort 2017, doi:10.1519/JSC.0000000000001634 | [E] |
| …what professional coaches do | 52 pro soccer S&C coaches: hang clean the most used weightlifting exercise; time and fixtures the main barriers. | Weldon et al. 2021, doi:10.5114/biolsport.2021.99328 | [E] survey of practice |
| Football weekly pattern | Big-5-league practitioners: sprinting and eccentric hamstring work dosed by days between matches. | McCall et al. 2020 (Delphi), doi:10.1007/s40279-020-01315-7; Douchet et al. 2023, doi:10.5114/biolsport.2023.119988 | [E] consensus of practice |
| Aerobic intervals for team sport | 4 × 4 min at 90–95% HRmax, twice a week for 8 weeks, raised VO2max and match running in junior footballers. | Helgerud et al. 2001, doi:10.1097/00005768-200111000-00019 | [E] |
| Choosing interval formats | Long intervals, short intervals (15/15, 30/30), repeated sprints and sprint interval training target different systems; match the format to the sport. | Buchheit & Laursen 2013 Part I and II, doi:10.1007/s40279-013-0029-x, doi:10.1007/s40279-013-0066-5 | [E] review |
| Cricket | Franchise S&C practice survey. | Pote, King & Christie 2020, doi:10.17159/2078-516X/2020/v32i1a7786; Pote & Christie 2016, doi:10.1519/JSC.0000000000001432 | [E] practice |
| MMA | Strength, power and anaerobic measures separate levels; grapplers lean on maximal strength, strikers on speed. | James et al. 2016 (systematic review), doi:10.1007/s40279-016-0493-1 | [E] |
| Boxing | Physiology of amateur boxing (three-minute rounds, high anaerobic demand on an aerobic base). | Chaabène et al. 2015, doi:10.1007/s40279-014-0274-7 | [E] review |
| Padel, tennis, squash | Short high-intensity bursts on an aerobic base; work-to-rest patterns by sport. | Cádiz Gallardo et al. 2023 (systematic review), doi:10.3389/fpsyg.2023.1149295 | [E] |
| Squash injuries | 76% of injuries in English professionals were lower-limb. | Horsley et al. 2020, doi:10.1016/j.ptsp.2020.07.009 | [E] |
| Field sports deceleration | Decelerations are more frequent than accelerations in team sports. | Harper et al. 2019, doi:10.1007/s40279-019-01170-1 | [E] |
| Distance runners | Strength training 2–3 times a week alongside running; running economy improved 2–8%. | Blagrove et al. 2018, doi:10.1007/s40279-017-0835-7 | [E] |
| HYROX | Endurance-dominant (about 86 min in simulation); VO2max and endurance volume linked to time. | Brandt et al. 2025, doi:10.3389/fphys.2025.1519240 | [E] single study |
| Strength and endurance in one week | Interference is smaller when sessions are separated, and with cycling rather than running. | Wilson et al. 2012 (meta-analysis), doi:10.1519/JSC.0b013e31823a3e2d | [E] |

**What there is no evidence for:** an exact number of sessions for each level of each sport, or an exact split between gym and conditioning days. Those are [J] below, kept inside the NSCA ranges.

---

## 3. The new week: by level and phase

Training level is a new choice on the programme screen (Recreational / Competitive amateur / Professional). Sign-up level maps to it: professional → Professional; semi-pro, club or academy, school or university → Competitive amateur; a new "Recreational" sign-up option → Recreational. Semi-pro goes to amateur because most semi-pros also work [J]. Saved programmes keep their id; only the week changes.

### Sessions a week (field, court and combat sports)

| Phase | Recreational | Competitive amateur | Professional | Basis |
|---|---|---|---|---|
| Off-season | 3 gym (one ends with conditioning) | 3 gym + 1 conditioning | 4 gym + 2 conditioning | NSCA off-season 4–6 resistance days; advanced 4–7 [E]. Split [J]. |
| Pre-season | 2 gym + 1 conditioning | 3 gym + 1 conditioning | 3 gym + 2 conditioning | NSCA pre-season 3–4 [E]; more conditioning as matches approach [J]. |
| In-season | 2 gym | 2 gym (one ends with conditioning) | 2 gym + 1 conditioning top-up | NSCA in-season 1–3; one a week holds strength (Rønnestad 2011) [E]. The top-up is for weeks with one match or few minutes played [J]. |
| Taper / peak | 2 short | 2 short | 2 short | Bosquet 2007 [E]. |
| Return to play | 3 | 3 | 3 | Same for every level: pace set by the injury, not the level [J]. |

Endurance roles (marathon, HYROX): 2–3 gym days plus the run (and station) days already in the plan; professionals get one more easy run in off-season, pre-season and in-season [J]. Blagrove 2018: 2–3 strength sessions a week [E].

### Day layouts

| Day | Contents | Used in |
|---|---|---|
| Strength A | Heavy hinge, the role's main lifts, an upper pull and press (up to 5 lifts), trunk, one prevention exercise. | Off-season, all levels |
| Power + protect | A movement drill, a weightlifting derivative, 2 jumps or throws, up to 3 prevention exercises. | Off-season, all levels |
| Strength B | A drill, single-leg strength, a pull, a jump, trunk, prevention. | Off-season, all levels |
| Strength C | Weightlifting pull, upper pull and press, a second pull and press, trunk, prevention. | Off-season, professional |
| Power A | Drill, weightlifting derivative, heavy hinge and main lift (fewer sets than off-season), up to 3 jumps, trunk, prevention. | Pre-season |
| Speed + protect | Two drills, a second derivative, strength, upper pull and press, a jump, prevention. | Pre-season |
| Power B | Drill, a third derivative (professional), single-leg strength, pull, jump, trunk, prevention. | Pre-season, amateur and professional |
| Maintain A | Short and heavy, about 4 days before a match: weightlifting pull, hinge, main lift, a jump, trunk, prevention. | In-season |
| Maintain B | About 2 days before a match: drill, (jump shrug for professionals), strength, pull, prevention, a jump. | In-season |
| Sharpen A / B | Few sets, heavy and fast; B is a primer. | Taper |
| Conditioning A / B | A drill, the sport's conditioning (section 4), trunk, prevention. | Off-season and pre-season |
| Conditioning top-up | The sport's short conditioning, trunk, prevention. Not the day before a match. | In-season, professional |

Match-day placement (MD-4 heavy, MD-2 power, MD-1 primer) comes from `periodise.microcycle` [J, consistent with McCall 2020].

### Sets × reps × intensity per exercise (unchanged `DOSE` table)

| Phase | Strength | Power / jumps | Weightlifting | Trunk | Prevention | Basis |
|---|---|---|---|---|---|---|
| Off-season | 4 × 5–6, about 80–85% 1RM, 1–2 reps in reserve | 3 × 5 | 3 sets of 3 | 3 × 10/side | 3 × 6 | Peterson 2004: about 85% 1RM for athletes [E]; reps and sets [J] |
| Pre-season | 3 × 3–5, about 85–90% | 4 × 3–5 | 4 × 3 | 3 × 8/side | 2 × 6 | Strength tapers as power rises (Suchomel 2016 sequencing, in docs/research/athlete-periodisation-2026-11-29.md) [E/J] |
| In-season | 2 × 3–5, heavy, 1–2 in reserve | 3 × 3 | 3 × 3 | 2 × 8/side | 2 × 5 | Low volume, keep load (Rønnestad 2011) [E] |
| Taper | 2 × 2–3 | 2 × 3 | 2 × 2 | 1 × 8/side | 1 × 5 | Bosquet 2007 [E] |
| Return to play | 3 × 8–10, comfortable | 2 × 3 | none | 2 × 8/side | 3 × 8 | [J], cleared athletes only |

When the athlete follows the season plan, the block (GPP, max strength, strength-speed and so on) sets the sets and reps instead (`periodise.js`); every 4th week is a deload at about 60% of the sets (Bell 2023 Delphi) [E].

### Weekly working sets (documented ranges, tested)

Gym sets only (strength, power, weightlifting, trunk, prevention); conditioning and drills are not counted. These are what the template produces and what `tests/athprog.test.mjs` enforces.

| Phase | Recreational | Competitive amateur | Professional | Endurance roles |
|---|---|---|---|---|
| Off-season | 30–70 | 35–75 | 55–100 | 30–50 |
| Pre-season | 25–55 | 40–75 | 45–85 | 15–35 |
| In-season | 15–30 | 15–30 | 20–35 | 10–25 |
| Taper | 4–12 | 5–12 | 5–12 | 3–12 |
| Return to play | 20–45 | 20–45 | 20–45 | 25–40 |

For scale: Peterson 2004's athlete dose (about 16 sets a muscle group a week) across the 4–5 big movement groups is about 60–80 sets [E]; the professional off-season sits around that. Recreational is lower by design [J].

---

## 4. Conditioning by sport

| Group | Off-season (aerobic base) | Pre-season (the sport's work-to-rest pattern) | In-season top-up (pro) | Why | Source |
|---|---|---|---|---|---|
| Football, hockey | 4 × 4 min hard / 3 min easy; 30/30 × 12 | 30/30 + repeated sprints (2 × 6 × 30 m); 15/15 + 5-0-5 turns | 15/15 × 14 | Repeated high-speed running and turns on an aerobic base | Helgerud 2001; Buchheit & Laursen 2013; Harper 2019 [E]; doses [J] |
| Cricket | 4 × 4 min; 30/30 | 5-0-5 turns + repeated sprints; 15/15 + sprints | 15/15 | Repeated runs between the wickets; fast bowlers' spells | Pote 2016, 2020 [E]; doses [J] |
| Tennis, padel | 4 × 4 min; 30/30 | Court bursts (15 s on, 10 s off, 2 × 8) + 5-0-5; 15/15 + court bursts | Court bursts | Rallies of about 5–15 s with short rests | Cádiz Gallardo 2023 [E]; doses [J] |
| Squash | 4 × 4 min; ghosting | Ghosting + court bursts; 15/15 + 5-0-5 | Ghosting | Longer rallies, high aerobic demand, lunging | Cádiz Gallardo 2023; Horsley 2020 [E]; doses [J] |
| MMA | 4 × 4 min; bike intervals | Fight rounds (5 × 5 min, bursts inside each round); bike sprint intervals + sprawls | Fight rounds | Five-minute rounds, repeated bursts, grappling | James 2016 [E]; doses [J] |
| Boxing | 4 × 4 min; bike intervals | Bag rounds (6 × 3 min); bike sprint intervals + pogo jumps | Bag rounds | Three-minute rounds | Chaabène 2015 [E]; doses [J] |
| Marathon, HYROX | Their own run and station days (unchanged) | – | – | Endurance-dominant | Blagrove 2018; Brandt 2025 [E] |

Sprint interval training on the bike (4 × 30 s all-out, 3½ min easy) is used for combat sports because cycling interferes less with lower-body strength (Wilson 2012) [E].

---

## 5. Weightlifting derivatives

| Level | Off-season | Pre-season | In-season | Taper |
|---|---|---|---|---|
| Recreational | Jump shrug | Jump shrug | Jump shrug | – |
| Competitive amateur | Hang power clean | Hang power clean, jump shrug | Clean pull | Jump shrug |
| Professional | Hang power clean, hang high pull | Hang power clean, push press, jump shrug | Clean pull, jump shrug | Jump shrug |

Always sets of 3 (2 in the taper); none in return to play. Recreational lifters get the jump shrug because it has no catch, so there is less to learn [J, Suchomel 2015]. In-season uses pulls (no catch) for less fatigue around matches [J, Suchomel 2015]. Endurance roles get none [J]. New library items: Jump Shrug, Hang High Pull.

---

## 6. Did any of this come from UKSCA?

No, not before this change, and not directly now. UKSCA does not publish sport prescriptions. What it gives, and what this design follows:

- Core Text Section 4, planning an effective S&C programme: needs analysis, plan–do–review, periodisation as planned variation. https://cdn.uksca.org.uk/assets/pdfs/UkscaIqPdfs/section-4-planning-an-effective-strength-and-conditioning-programme-637952036673729196.pdf
- UKSCA-IQ, planning and programming periodisation (members only): https://www.uksca.org.uk/uksca-iq/article/181/planning-and-programming-periodisation

The session numbers come from the NSCA ranges (section 2); the rest is marked [E] or [J] above. QK, as a UKSCA-trained coach, is the right person to sign off the [J] items.

---

## 7. Per sport, per phase

Generated from the code (`buildProgram`), so it matches what the app builds. Sessions are "gym + conditioning (+ run days)".

#### Cricket

Positions: Fast bowler: side-on action; Fast bowler: front-on action; Fast bowler: mixed action; Spin bowler; Batter: explosive / power hitter; Batter: conventional / technical; Wicketkeeper; All-rounder. Numbers below are the range across positions.

| Phase | Rec sessions (gym + cond) | Amateur | Pro | Weekly gym sets (rec / am / pro) | Weightlifting (pro) | Conditioning (pro) |
|---|---|---|---|---|---|---|
| Off-season | 3 | 3 + 1 | 4 + 2 | 36–62 / 38–68 / 58–99 | Hang Power Clean, Hang High Pull | Long Intervals (4 × 4 min) (4 rounds); 30/30 Intervals (12 rounds) |
| Pre-season | 2 + 1 | 3 + 1 | 3 + 2 | 28–49 / 44–70 / 49–79 | Hang Power Clean, Jump Shrug, Push Press | 5-0-5 Turns (8 rounds); Repeated Sprints (2 × 6 × 30 m) (12 rounds); 15/15 Intervals (14 rounds); Sprints (8 × 20 s) (8 rounds) |
| In-season | 2 | 2 | 2 + 1 | 18–25 / 18–25 / 22–32 | Clean Pull, Jump Shrug | 15/15 Intervals (14 rounds) |
| Taper / peak | 2 | 2 | 2 | 7–9 / 9–11 / 9–11 | Jump Shrug | one piece at the end of a gym day |
| Return to play | 3 | 3 | 3 | 22–40 / 22–40 / 22–40 | – | one piece at the end of a gym day |

#### Football

Positions: Goalkeeper; Centre-back; Full-back / wing-back; Defensive midfielder; Central midfielder (box-to-box); Attacking midfielder (number 10); Winger; Striker. Numbers below are the range across positions.

| Phase | Rec sessions (gym + cond) | Amateur | Pro | Weekly gym sets (rec / am / pro) | Weightlifting (pro) | Conditioning (pro) |
|---|---|---|---|---|---|---|
| Off-season | 3 | 3 + 1 | 4 + 2 | 49–59 / 52–65 / 80–96 | Hang Power Clean, Hang High Pull | Long Intervals (4 × 4 min) (4 rounds); 30/30 Intervals (12 rounds) |
| Pre-season | 2 + 1 | 3 + 1 | 3 + 2 | 33–45 / 53–66 / 60–75 | Hang Power Clean, Jump Shrug, Push Press | 30/30 Intervals (12 rounds); Repeated Sprints (2 × 6 × 30 m) (12 rounds); 15/15 Intervals (14 rounds); 5-0-5 Turns (8 rounds) |
| In-season | 2 | 2 | 2 + 1 | 18–25 / 18–25 / 25–32 | Clean Pull, Jump Shrug | 15/15 Intervals (14 rounds) |
| Taper / peak | 2 | 2 | 2 | 7–9 / 9–11 / 9–11 | Jump Shrug | one piece at the end of a gym day |
| Return to play | 3 | 3 | 3 | 31–40 / 31–40 / 31–40 | – | one piece at the end of a gym day |

#### Field hockey

Positions: Goalkeeper; Defender; Midfielder; Penalty-corner specialist (drag-flicker); Forward. Numbers below are the range across positions.

| Phase | Rec sessions (gym + cond) | Amateur | Pro | Weekly gym sets (rec / am / pro) | Weightlifting (pro) | Conditioning (pro) |
|---|---|---|---|---|---|---|
| Off-season | 3 | 3 + 1 | 4 + 2 | 50–65 / 53–68 / 81–99 | Hang Power Clean, Hang High Pull | Long Intervals (4 × 4 min) (4 rounds); 30/30 Intervals (12 rounds) |
| Pre-season | 2 + 1 | 3 + 1 | 3 + 2 | 28–43 / 45–64 / 52–73 | Hang Power Clean, Jump Shrug, Push Press | 30/30 Intervals (12 rounds); Repeated Sprints (2 × 6 × 30 m) (12 rounds); 15/15 Intervals (14 rounds); 5-0-5 Turns (8 rounds) |
| In-season | 2 | 2 | 2 + 1 | 17–25 / 17–25 / 22–32 | Clean Pull, Jump Shrug | 15/15 Intervals (14 rounds) |
| Taper / peak | 2 | 2 | 2 | 5–9 / 7–11 / 7–11 | Jump Shrug | one piece at the end of a gym day |
| Return to play | 3 | 3 | 3 | 32–40 / 32–40 / 32–40 | – | one piece at the end of a gym day |

#### MMA

Positions: Striker; Grappler / wrestler; All-rounder. Numbers below are the range across positions.

| Phase | Rec sessions (gym + cond) | Amateur | Pro | Weekly gym sets (rec / am / pro) | Weightlifting (pro) | Conditioning (pro) |
|---|---|---|---|---|---|---|
| Off-season | 3 | 3 + 1 | 4 + 2 | 51–55 / 57–61 / 88–92 | Hang Power Clean, Hang High Pull | Long Intervals (4 × 4 min) (4 rounds); Bike Intervals (8 rounds) |
| Pre-season | 2 + 1 | 3 + 1 | 3 + 2 | 40–46 / 61–67 / 71–77 | Hang Power Clean, Jump Shrug, Push Press | Fight Rounds (5 × 5 min) (5 rounds); Sprint Intervals (bike) (4 rounds) |
| In-season | 2 | 2 | 2 + 1 | 23 / 23 / 30 | Clean Pull, Jump Shrug | Fight Rounds (5 × 5 min) (5 rounds) |
| Taper / peak | 2 | 2 | 2 | 9 / 11 / 11 | Jump Shrug | one piece at the end of a gym day |
| Return to play | 3 | 3 | 3 | 34–37 / 34–37 / 34–37 | – | one piece at the end of a gym day |

#### Boxing

Positions: Out-boxer; Pressure fighter; Power puncher. Numbers below are the range across positions.

| Phase | Rec sessions (gym + cond) | Amateur | Pro | Weekly gym sets (rec / am / pro) | Weightlifting (pro) | Conditioning (pro) |
|---|---|---|---|---|---|---|
| Off-season | 3 | 3 + 1 | 4 + 2 | 43–52 / 49–58 / 80–89 | Hang Power Clean, Hang High Pull | Long Intervals (4 × 4 min) (4 rounds); Bike Intervals (8 rounds) |
| Pre-season | 2 + 1 | 3 + 1 | 3 + 2 | 40–46 / 60–67 / 69–76 | Hang Power Clean, Jump Shrug, Push Press | Bag Rounds (6 × 3 min) (6 rounds); Sprint Intervals (bike) (4 rounds) |
| In-season | 2 | 2 | 2 + 1 | 21–23 / 21–23 / 28–30 | Clean Pull, Jump Shrug | Bag Rounds (6 × 3 min) (6 rounds) |
| Taper / peak | 2 | 2 | 2 | 7–9 / 9–11 / 9–11 | Jump Shrug | one piece at the end of a gym day |
| Return to play | 3 | 3 | 3 | 28–34 / 28–34 / 28–34 | – | one piece at the end of a gym day |

#### Padel

Positions: Left side (revés); Right side (drive). Numbers below are the range across positions.

| Phase | Rec sessions (gym + cond) | Amateur | Pro | Weekly gym sets (rec / am / pro) | Weightlifting (pro) | Conditioning (pro) |
|---|---|---|---|---|---|---|
| Off-season | 3 | 3 + 1 | 4 + 2 | 59–62 / 65–68 / 96–99 | Hang Power Clean, Hang High Pull | Long Intervals (4 × 4 min) (4 rounds); 30/30 Intervals (12 rounds) |
| Pre-season | 2 + 1 | 3 + 1 | 3 + 2 | 39–47 / 60–68 / 69–77 | Hang Power Clean, Jump Shrug, Push Press | Court Bursts (16 rounds); 5-0-5 Turns (8 rounds); 15/15 Intervals (14 rounds) |
| In-season | 2 | 2 | 2 + 1 | 22–25 / 22–25 / 29–32 | Clean Pull, Jump Shrug | Court Bursts (16 rounds) |
| Taper / peak | 2 | 2 | 2 | 7–9 / 9–11 / 9–11 | Jump Shrug | one piece at the end of a gym day |
| Return to play | 3 | 3 | 3 | 40 / 40 / 40 | – | one piece at the end of a gym day |

#### Tennis

Positions: Aggressive baseliner / serve-and-volley; All-court player; Counter-puncher / defensive. Numbers below are the range across positions.

| Phase | Rec sessions (gym + cond) | Amateur | Pro | Weekly gym sets (rec / am / pro) | Weightlifting (pro) | Conditioning (pro) |
|---|---|---|---|---|---|---|
| Off-season | 3 | 3 + 1 | 4 + 2 | 54–62 / 60–68 / 91–99 | Hang Power Clean, Hang High Pull | Long Intervals (4 × 4 min) (4 rounds); 30/30 Intervals (12 rounds) |
| Pre-season | 2 + 1 | 3 + 1 | 3 + 2 | 43–48 / 64–69 / 73–78 | Hang Power Clean, Jump Shrug, Push Press | Court Bursts (16 rounds); 5-0-5 Turns (8 rounds); 15/15 Intervals (14 rounds) |
| In-season | 2 | 2 | 2 + 1 | 23–25 / 23–25 / 30–32 | Clean Pull, Jump Shrug | Court Bursts (16 rounds) |
| Taper / peak | 2 | 2 | 2 | 9 / 11 / 11 | Jump Shrug | one piece at the end of a gym day |
| Return to play | 3 | 3 | 3 | 34–40 / 34–40 / 34–40 | – | one piece at the end of a gym day |

#### Squash

Positions: Attacking player; Retriever / attritional. Numbers below are the range across positions.

| Phase | Rec sessions (gym + cond) | Amateur | Pro | Weekly gym sets (rec / am / pro) | Weightlifting (pro) | Conditioning (pro) |
|---|---|---|---|---|---|---|
| Off-season | 3 | 3 + 1 | 4 + 2 | 52–59 / 58–65 / 89–96 | Hang Power Clean, Hang High Pull | Long Intervals (4 × 4 min) (4 rounds); Squash Ghosting (6 rounds) |
| Pre-season | 2 + 1 | 3 + 1 | 3 + 2 | 43 / 60–64 / 69–73 | Hang Power Clean, Jump Shrug, Push Press | Squash Ghosting (6 rounds); Court Bursts (16 rounds); 15/15 Intervals (14 rounds); 5-0-5 Turns (8 rounds) |
| In-season | 2 | 2 | 2 + 1 | 22–25 / 22–25 / 29–32 | Clean Pull, Jump Shrug | Squash Ghosting (6 rounds) |
| Taper / peak | 2 | 2 | 2 | 7–9 / 9–11 / 9–11 | Jump Shrug | one piece at the end of a gym day |
| Return to play | 3 | 3 | 3 | 34–40 / 34–40 / 34–40 | – | one piece at the end of a gym day |

#### Marathon

Positions: First marathon; Racing a time; Ultra / trail. Numbers below are the range across positions.

| Phase | Rec sessions (gym + cond) | Amateur | Pro | Weekly gym sets (rec / am / pro) | Weightlifting (pro) | Conditioning (pro) |
|---|---|---|---|---|---|---|
| Off-season | 2 + 2 run | 3 + 2 run | 3 + 3 run | 33–36 / 39–45 / 39–45 | – | Easy Run (30–45 min easy); Long Run (60–75 min easy) |
| Pre-season | 2 + 3 run | 2 + 3 run | 2 + 4 run | 18–29 / 18–29 / 18–29 | – | Easy Run (30–45 min easy); Tempo Run (20–30 min steady-hard); Long Run (75–120 min easy); Interval Run (6 × 2 min) (6 × 2 min hard) |
| In-season | 2 + 2 run | 2 + 2 run | 2 + 3 run | 12–17 / 12–17 / 12–17 | – | Easy Run (30–45 min easy); Long Run (75–120 min easy); Tempo Run (20–30 min steady-hard) |
| Taper / peak | 2 + 2 run | 2 + 2 run | 2 + 2 run | 4–7 / 4–7 / 4–7 | – | Easy Run (30–45 min easy); Long Run (75–120 min easy); Tempo Run (20–30 min steady-hard) |
| Return to play | 3 + 2 run | 3 + 2 run | 3 + 2 run | 32–34 / 32–34 / 32–34 | – | Easy Run (30–45 min easy); Long Run (75–120 min easy) |

#### HYROX

Positions: Open; Pro; Doubles / relay. Numbers below are the range across positions.

| Phase | Rec sessions (gym + cond) | Amateur | Pro | Weekly gym sets (rec / am / pro) | Weightlifting (pro) | Conditioning (pro) |
|---|---|---|---|---|---|---|
| Off-season | 2 + 2 run | 3 + 2 run | 3 + 3 run | 36 / 42 / 42 | – | Easy Run (30–45 min easy); Sled Push (4 × 12.5 m) (1 round); Wall Balls (100 reps) (1 round); Rowing (1000 m) (1 round); Interval Run (6 × 2 min) (6 × 2 min hard) |
| Pre-season | 2 + 3 run / 2 + 2 run | 2 + 3 run / 2 + 2 run | 2 + 4 run / 2 + 3 run | 23–27 / 23–27 / 23–27 | – | HYROX Run (1 km) (1 km); SkiErg (1000 m) (1 round); Sled Pull (4 × 12.5 m) (1 round); Sled Push (4 × 12.5 m) (1 round); Burpee Broad Jump (80 m) (1 round) |
| In-season | 2 + 2 run | 2 + 2 run | 2 + 3 run | 15–18 / 15–18 / 15–18 | – | HYROX Run (1 km) (1 km); Sandbag Lunges (100 m) (1 round); Wall Balls (100 reps) (1 round); Easy Run (30–45 min easy); Rowing (1000 m) (1 round) |
| Taper / peak | 2 + 2 run | 2 + 2 run | 2 + 2 run | 7–9 / 7–9 / 7–9 | – | HYROX Run (1 km) (1 km); Sandbag Lunges (100 m) (1 round); Wall Balls (100 reps) (1 round); Easy Run (30–45 min easy); Rowing (1000 m) (1 round) |
| Return to play | 3 + 2 run | 3 + 2 run | 3 + 2 run | 29–31 / 29–31 / 29–31 | – | Easy Run (30–45 min easy); Sled Push (4 × 12.5 m) (1 round); Wall Balls (100 reps) (1 round); Rowing (1000 m) (1 round); Interval Run (6 × 2 min) (6 × 2 min hard) |

---

## 8. Open questions for QK

1. Is 4 gym + 2 conditioning right for professional off-season, or should conditioning be combined into gym days (5 sessions)?
2. Should semi-pro map to Professional rather than Competitive amateur?
3. Conditioning doses (rounds, work-to-rest) are [J]. Adjust per sport if your experience differs.
4. Hang high pull and jump shrug loads: the guide says start light (about 30–45% of the hang clean for the jump shrug). Do you want percentages shown?
5. Running and HYROX: a professional extra easy run was added. Confirm.

## 9. Domain training, 10 Dec 2026

`tools/domaintrain/training.mjs` runs 1,000 synthetic profiles (`makeProfiles` in `tools/sim100/personas.mjs`: 160 under 18,
714 with a time cap, 25% with a sore area, nine equipment set-ups) through the same pipeline as Today's workout
(`pickProgram` → `frequency.adapt` → `personal.startItems` → `personal.personalDay` → `reprange.fitItem` →
`youth.youthItems` → `pairUp`/`fitTo`). It also runs 720 progression cases, 21 light-week cases, every athlete
sport × role × phase (200) and 3,780 hybrid weeks. Test: `tests/domaintrain-training.test.mjs`.

**Checks:** equipment, sore areas, sets per muscle per session (≤ 12) and per week (≤ 30; ≤ 20 for people new to lifting,
except a specialisation programme's focus muscle) [J], 4+ weekly sets for chest, back and quads on muscle goals [J], time
cap (strict since 11 Dec; +5 min before), the main lift never dropped, goal fit (a heavy ≤6-rep lift on strength goals when a barbell is there; 80%+
of sets in 4–30 reps on muscle goals), under-18 limits, progression steps, light-week timing, library tags and swaps.
Sources: Schoenfeld 2017 (doi:10.1080/02640414.2016.1210197) and Pelland 2024 (SportRxiv, weekly sets dose–response) for
volume; Schoenfeld 2017 (doi:10.1519/JSC.0000000000002200) for loads across 6–30 reps; Faigenbaum 2009 NSCA youth position
statement (doi:10.1519/JSC.0b013e31819df407) and Lloyd 2014 consensus (doi:10.1136/bjsports-2013-092952) for under 18s.

**Found and fixed (1,089 findings → 49, all in two known limits):**

| Finding | Before | After | Fix |
|---|---|---|---|
| Sore-area moves needing a band given to people without one | 521 | 0 | `personalDay` picks the area's moves this set-up allows, with no-equipment fallbacks (`PAIN[area].alt`) |
| Heavy barbell slot swapped for dumbbells kept 3–5 reps (e.g. a 3-rep goblet squat) | 310 | 0 | 6–10 reps after such a swap [J] |
| Under-18 loaded sets of 1–5 reps | 191 | 0 | `js/youth.js`: 6–8 reps [J] |
| Under-18 weight jumps over 10% (20 → 25 kg squat) | 40 | 0 | `nextFor({ youth })`: micro plates, else same weight + 1 rep [J] |
| Programme exercises with no home swap (curls with bands only, presses with no equipment, Olympic lifts with no barbell, HYROX stations) | 67 | 0 | 7 exercises added (pike push-up, band curl, towel curl, dumbbell hang power clean, snatch, push press, farmers carry); nearest-kind fallback: Olympic → plyometric, HYROX → cardio/plyometric/gym [J] |
| Time cap dropped real lifts or emptied a day (sore-area moves counted as the two "main lifts") | 42 | 0 | `fitTo` protects the first two real exercises and the sore-area moves; then sore-area moves to 1 set, main lifts to 2 [J] |
| Gym day over a 30–45 min cap | 14 | 0 | same |

**Known, not fixed (on 10 Dec):** runs and HYROX sessions over a short cap (28) and muscle goals with no equipment or bands
only (21). Both fixed on 11 Dec (section 10). No violations in progression, light weeks, the athlete builder
(per-muscle sets, after leaving out drills and sprints) or the hybrid week's own rules.

## 10. The two known limits, fixed (11 Dec 2026)

The 1,000-profile run now allows no known limits: 49 findings → 0, and the time cap is strict (no session over the cap;
it was cap + 5 min). For QK to sign off: every [J] below.

### Short time cap on run and HYROX days (`js/sessioncap.js`, used by Today's workout and the test)

Before: the general cap only cut sets, so a 30-minute cap gave a 60-minute long run, and a long run placed after lifts
("Lift + long run") was silently dropped. The length estimate also timed a 1 km run at 4 seconds and a 250 m ski at
15 minutes; distances now count about 5.5 min per km (at least 30 s), and interval runs count rounds × (work + rest).

1. **Easy and long runs get shorter, never faster.** The run is cut to what fits and keeps its intent: the note says to
   stay at talking pace and not speed up to make up the distance. Shortest worthwhile: long run 20 min, easy run 15,
   tempo 10 [J]; below that only when nothing else fits, never under 10 [J]. Extras on the day (plank, calf raises) are
   trimmed first.
2. **The long run can move.** When another training day this week has time for the full long run (the minutes set per
   weekday), the note names that day [J]. Today still gets the shortened run, so nothing is missed if they can't move it.
3. **A run the programme does as its own session** ("later in the day or the next morning") is fitted to the cap on its
   own, after the lifts are fitted; it is no longer dropped.
4. **HYROX keeps run-then-station.** First rounds come down (interval runs not below 3 rounds or half, HYROX blocks not
   below 2 rounds) [J]; then stations go from the end, at least one stays [J]; then runs drop to 500 m, a shorter
   compromised-running block with the same run-into-station rhythm [J]. On a lifting day, HYROX stations are treated as
   accessories (the main lifts stay).
5. **Weekly running comes back gradually.** After a shortened run, that run grows about 10% a week (at least 1 minute),
   interval and HYROX rounds by one a week, until it is back to full [J]. A step needs 5+ days since the last one;
   the record is forgotten after 6 weeks [J]. The usual guide is no more than about 10% more running a week; in one
   trial, novices on 10% and 24% weekly increases had similar injury rates (Buist 2008,
   doi:10.1177/0363546507307505), so this is a cautious default, not a proven limit. Under 18s: same rules.
6. **The guided timer runs today's dose** (the plan's minutes or rounds), not the library default. Before, the long run
   timer always ran 60 minutes, even when the plan said 50.

### Muscle building with no equipment or bands only (`js/bodybuild.js`)

Before: Anywhere Burn (fat-loss circuit) or Band Strong (three easy full-body days), 2–3 hard sets a week for chest or
back. Now muscle goals (build muscle, recomposition, bigger, aesthetic, power building) training at home with nothing get
**Bodyweight Builder**, and with bands **Band Builder**: 4-day upper/lower, re-packable to 3–6 days.

- **Weekly hard sets:** chest 12–13, back 14–16, quads 16–17, hamstrings 9 (above the app's minimum of 4, under the
  month-one limit of 20) [J]. Muscle grows across a wide range of loads when sets are close to failure (Schoenfeld 2017,
  doi:10.1519/JSC.0000000000002200; Lasevicius 2018, doi:10.1080/17461391.2018.1450898); push-ups can match the bench
  press for chest growth at matched effort (Kikuchi & Nakazato 2017, doi:10.1111/1440-1681.12804).
- **Keeping bodyweight sets hard:** 3-second lowering and pauses, 1.5 reps, sets stopping 1–2 reps short of failure, and
  harder versions: deficit, archer and pseudo-planche push-ups; rear-foot-raised split squats on a chair, shrimp squats
  and assisted pistols; table rows and towel door rows; Nordic lowering; feet-raised pike push-ups [J]. Band Builder adds
  band push-ups, chest press, seated rows, pulldowns, split squats and the existing band moves.
- **Easier start:** people new to training, 50+ or BMI 30+ get the easier version of the hardest moves in month one
  (archer and pseudo-planche → wide push-up, deficit → push-up, feet-raised pike → pike, shrimp and pistol → walking
  lunge) [J].
- **Under 18:** the programme has no loaded sets, so `js/youth.js` rep limits don't change it; sets stop 2–3 reps short of
  failure instead of 1–2 [J].
- **New exercises (17)**, each with a no-equipment swap and a sore-area rule (knee and hip: shrimp, pistol; wrist:
  archer, pseudo-planche, feet-raised pike; shoulder: pseudo-planche, feet-raised pike; elbow: chair dip, band pushdown).
  Camera checks only where an existing check fits the same movement: deficit and band push-ups (push-up), table row and
  band seated row (row, as for the inverted and cable rows), chair dip (dip), chair and band split squats (lunge). The rest
  are voice-guided.


## 11. Sprint strength: calves, hip flexors and adductors (11 Dec 2026)

**Signed off by QK, 12 Dec 2026:** all six [J] items in this section.

Why: sprint and speed programmes had Nordics, RDLs, hip thrusts, calves and Copenhagen work, but no loaded hip-flexion
exercise, and the field-sport speed day had no sprint-specific strength. Three papers, all checked on PubMed:

| Finding | Source | Marker |
|---|---|---|
| Up to about 7 m/s, speed rises mainly through the calves (soleus, gastrocnemius) giving support force and a longer stride; above it, through the hip muscles (iliopsoas, gluteus maximus, hamstrings) swinging the legs faster (higher step rate). | Dorn, Schache & Pandy 2012, J Exp Biol, doi:10.1242/jeb.064527 (PMID 22573774); data simtk.org/projects/runningspeeds | [E] modelling of measured running in 9 people |
| Quadriceps brake and support early in stance; soleus and gastrocnemius propel and support late in stance; the arms give under 1% of the push and mainly balance the legs' rotation. | Hamner, Seth & Delp 2010, J Biomech, doi:10.1016/j.jbiomech.2010.06.025 (PMID 20691972); simtk.org/projects/runningsim | [E] one muscle-driven simulation |
| In a predictive simulation, top sprint speed was most sensitive to hip-flexor strength, then hip adductors, then plantarflexors; quads and hamstrings < 1%. | Yang, Lin & Pandy 2026, Ann Biomed Eng, doi:10.1007/s10439-026-04184-9 (PMID 42189432); simtk.org/projects/predict_sprint | **Simulation only.** No training trial yet. Shown to users as "a model, not yet a training study". |

What changed:

1. **New exercises** (`js/library-athlete.js`): Banded Standing Hip Flexion (band or low cable, knee to hip height fast,
   2 s down) and Banded Psoas March (lying, band round both feet). No camera check for either. [J]
2. **Field-sport speed day** (`js/athletes.js`, `SP` day, pre-season): roles in football, hockey and cricket whose top two
   movement demands include straight-line sprinting get banded hip flexion, Copenhagen plank and single-leg calf raise,
   at the pre-season prevention dose (2 sets; bodyweight rep range from `fitReps`). Excluded: goalkeepers, wicketkeepers,
   attacking midfielders, hockey defenders, racket and combat sports (short footwork bursts, not straight sprints).
   Copenhagen is not doubled where the sport already has it. The programme's "How it works" says why. [J] for: which
   roles, the pre-season speed day only (not off-season or in-season), and the dose.
3. **Sprint and speed running plan** (`js/running.js`, `strengthWeek('sprint')`): banded hip flexion added to Nordic,
   RDL, hip thrust, straight-knee calf raise and Copenhagen. A plan note (`SPRINT_WHY`) explains calves for acceleration,
   hip flexors and adductors for top speed, arms for balance. [J] for adding a sixth exercise to two sessions a week.
4. **Speed block in hybrid weeks** (`js/run-adapter.js`): acceleration day ends with single-leg calf raises 3 × 10 each
   leg; top-speed day adds banded hip-flexor raises 2 × 8 each leg after the Nordics. [J]
5. **Sprint check add-ons** (`js/rundrills.js`, `js/gaitplan.js` mapping unchanged): the "front thigh stays low" finding
   now offers banded hip flexion (evidence "some", why says simulation) and the psoas march (coaching). The camera
   thresholds are not touched. [J] for linking that finding to hip-flexor strength.
6. **Why-lines** for the calf, Copenhagen and hip-flexor items, and Muhammad's answers (`js/knowledge.js`
   `sprintMuscles`, `js/muhammad-knowledge.js` `train.sprintmuscles`, English and Roman Urdu with "aap"-style neutral
   verbs). They explain the science only.

**Not claimed:** that hip-flexor training makes anyone faster. The direct evidence is a simulation; the observational
model says which muscles do the work, not what training changes. If a training study appears, update the marker.
