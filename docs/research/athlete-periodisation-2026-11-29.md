# Athlete periodisation spec for Shred by QK

Researched 2026-11-29. Read-only on code. Track B (B2C coaching). This is a build spec for the athlete section (`js/athletes.js`, `js/combine/`), meant to be implemented as data.

**How to read the labels**
- **[E]** Evidence. A peer-reviewed study, review or position stand, with a URL.
- **[C]** Coaching method. A named coach's published method, described in our own words, with a URL. Not trial evidence.
- **[P]** Practice. QK's own plan values: original, conservative and editable by QK. No source claims these exact numbers. They are the defaults the app runs until QK changes them.

Every number in the per-sport plans is **[P]** unless a source is cited on that line. Plans are original. No coach's programme is copied.

**Compliance note.** Public copy built from this spec goes through `compliance-checker` first. Say that an exercise "is used to reduce injury risk" or "reduced injuries in trials". Never say it "prevents injury". Injury flags send the athlete to a physio. The app does not diagnose.

---

## 0. What exists today, and the gaps this spec fills

| Area | Today (code) | Gap |
|---|---|---|
| Sports | cricket, football, hockey, MMA, boxing, padel, tennis, squash (`SPORTS` in `js/athletes.js`) | **Basketball and sprinting are missing.** Section 3 adds both. |
| Season | 3 phases: `off`, `pre`, `in`. A fixed 3, 2 or 2 days per week. Weeks are 6 or 12. | No **transition** phase, no mesocycle blocks inside a phase, no deload or taper weeks, no match-day placement, no 1-game vs 2-game week. |
| Dose | One `DOSE` table per phase × category (sets, reps, rest). | No intensity (%1RM, RIR or velocity), no plyo contact budget, no sprint dose, no progression across weeks. |
| Combine | 11 tests, 0–100 band scores, position weights, one `limiter`, `programFocus()` puts limiter work first every session (`js/combine/combine.js`). | **No maximal-strength test**, so "strong but slow" cannot be told from "weak and slow", and block choice can't use that split. No readiness re-test. Limiter work is the same in every phase. |
| Load | None. | No session RPE, no cricket ball counts, no fatigue rules. |

Design rule kept from the current code: the output is still the `programs.js` program shape (`days[].items = [id, sets, reps, rest]`), so Today, workout mode and swaps keep working. The new layer **chooses and doses the items**.

---

## 1. Periodisation model

### 1.1 Principles the model rests on

1. **Maximal strength underpins jump, sprint and change of direction, and is linked with lower injury risk.** Build it first and keep it all year. [E] Suchomel, Nimphius & Stone 2016, *Sports Med*: https://dc.etsu.edu/etsu-works/4641
2. **Train a few qualities at a time, in sequence.** Each block concentrates on one or two qualities and hands its gains on to the next. [E/C] Issurin's block model (accumulation → transmutation → realisation): https://coachsci.sdsu.edu/csa/vol161/issurin.htm and https://pmc.ncbi.nlm.nih.gov/articles/PMC6802561. Bompa's strength sequence (anatomical adaptation → hypertrophy → max strength → conversion → maintenance): https://us.humankinetics.com/blogs/excerpt/neuromuscular-adaptations-to-strength-training
3. **The framework is flexible, not rigid.** Team-sport plans bend around the fixture list. [E] NSCA team-sport periodisation supplement (Haff-based planning): https://dxpprod.nsca.com/contentassets/f9d5e4180ffe4cecb9c8ae2a6c2ac6eb/periodization-and-programming-for-team-sports_supplement.pdf
4. **In season, one strength session a week held strength and 40 m sprint for 12 weeks. One every two weeks lost both.** [E] Rønnestad et al. 2011, *JSCR*, n = 7 per group: https://pubmed.ncbi.nlm.nih.gov/21873897/
5. **Taper: cut volume about 41–60% over about 2 weeks, and keep intensity and frequency.** [E] Bosquet et al. 2007 meta-analysis: https://pubmed.ncbi.nlm.nih.gov/17762369/
6. **Deload: a planned spell of lower training stress to shed fatigue.** Usually done by cutting sets, reps or both. [E] Bell et al. 2023 Delphi consensus, coach opinion: https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/
7. **Running conditioning interferes with strength more than cycling does** (Wilson 2012: https://pubmed.ncbi.nlm.nih.gov/22002517/). A later meta-analysis found no interference for strength or size, but possible blunting of explosive strength (https://link.springer.com/article/10.1007/s40279-021-01587-7). **Rule:** in strength-emphasis blocks, prefer bike or rower conditioning on gym days, or separate the two by 6 hours or more [P].
8. **Specificity rises towards competition.** Exercises run from general to sport-specific. [C] Bondarchuk's four classes (general preparatory, specific preparatory, specific developmental, competitive): https://us.humankinetics.com/blogs/excerpt/how-to-translate-athletic-qualities-into-sport-performance. The app tags every exercise with a `class` (GP / SP / SD), and the mix shifts by phase (1.5).

### 1.2 Macrocycle (one season)

| Phase | Purpose | Typical length [P] | Blocks in order |
|---|---|---|---|
| `transition` | Recover physically and mentally; keep moving | 2–4 wk | `transition` (no structured block; 2 easy sessions a week) |
| `off` | Build capacity: muscle, tendon, max strength, aerobic base | 8–16 wk | `gpp` → `maxStrength` (→ second `maxStrength` if time allows) |
| `pre` | Turn strength into speed and power; sport-specific fitness | 4–8 wk | `strengthSpeed` → `speedStrength` → `speed` (last 1–2 wk) |
| `in` | Hold strength and power, stay fresh, keep prevention dose | the season | `maintain` (repeats), `taper` before key events |

- When the off-season is under 8 weeks, skip the second `maxStrength` block, then shorten `gpp` to 2 weeks [P].
- Combat sports have no "season". `off` = off-camp, `pre` = fight camp (about 8–10 weeks), `in` = fight week plus the taper (Section 3).
- Tournament sports (tennis, padel, squash) treat each tournament block as `in`. A week of 2+ matches counts as a congested week (1.4).

### 1.3 Mesocycle blocks

Each block lasts 3–6 weeks: build weeks, then 1 deload week (**3:1 by default, 2:1 for older or less-trained athletes**) [P]. A deload keeps intensity, cuts sets about 40–50%, and keeps plyos and sprints at about half volume [P, consistent with Bell 2023: cut sets/reps].

Velocity bands follow the most common labelling: strength-speed 0.75–1.0 m/s, speed-strength 1.0–1.3 m/s. **Sources use these two labels the other way round, so the app stores the numbers and treats the label as display text only.** VALD: https://valdperformance.com/news/understanding-velocity-zones-applying-velocity-based-training-to-program-design ; Human Kinetics: https://us.humankinetics.com/blogs/strength-conditioning-fitness/creating-powerful-athletes-using-velocity-based-training

RIR (reps in reserve) follows Helms et al. 2016: RPE 10 = 0 RIR, RPE 9 = 1 RIR. https://ro.ecu.edu.au/ecuworkspost2013/2114. Most phone users have no velocity device, so **RIR is the primary intensity control. %1RM is shown only when a 1RM or an estimate exists. Velocity is optional.**

| Block id | Emphasis | Weeks | Main lifts: sets × reps | Intensity | Power work | Plyo contacts/session | Sprint | Gym days/wk |
|---|---|---|---|---|---|---|---|---|
| `transition` | Recovery, movement variety | 2–4 | 2 × 8–10 | RIR 4+ | none | ≤ 40 low | none | 2 |
| `gpp` | Muscle, tendon, technique, aerobic base | 3–4 | 3–4 × 8–10 (tempo eccentric 3 s) | 65–75% / RIR 2–3 | med-ball throws 3 × 5 | 60–80 low | technique drills, 6–8 × 20 m at 85% | 3 |
| `maxStrength` | Maximal strength | 3–5 | 4–5 × 3–6 | 80–90% / RIR 1–2 | 3 × 3 trap-bar jump at 20–30% | 80–100 low-moderate | 6–8 × 10–20 m accel | 3 |
| `strengthSpeed` | Heavy-fast: force at moderate velocity | 3–4 | 4 × 3–5 | 70–85%, move fast; VBT 0.75–1.0 m/s | 4 × 3 loaded jumps at 30–40% / hang pull | 80–100 moderate | 6–8 × 10–30 m accel, + 2–4 sled 10–20 m | 2–3 |
| `speedStrength` | Light-fast, RFD, reactive | 3–4 | 3 × 3 (strength keep-up) | 80–85% / RIR 2 | 4–5 × 3–5 jumps at 0–20%, ballistic throws; VBT 1.0–1.3 m/s | 100–120 moderate-high | 4–6 × 20–30 m flying or build-up | 2 |
| `speed` | Max velocity, agility, sport speed | 1–3 | 2–3 × 2–3 | 85% / RIR 2 | 3 × 3 contrast pairs | 60–100 high, few contacts | 3–5 × 10–20 m fly at 95–100%, full rest | 2 |
| `maintain` | Hold strength and power in season | repeats | 2–3 × 3–5 | 80–88% / RIR 2–3, **never to failure** | 3 × 3 jumps / throws | 30–60 low-moderate | top-speed exposure once a week if the sport doesn't supply it | 1–2 (minimum 1) |
| `taper` | Freshness for a key event | 1–2 | sets −50%, load kept | as last block | half volume, kept sharp | ≤ 40 | short, sharp, full rest | 1–2 |
| `deload` | Shed fatigue (week inside a block) | 1 | sets −40–50% | keep load, RIR 3+ | half | half | half | same days, shorter |

Sources and notes on the table:
- Maximal-strength intensities are in line with dose-response meta-analyses of athletes. Peterson, Rhea & Alvar 2004 favoured higher volumes and intensities in athletes: https://pubmed.ncbi.nlm.nih.gov/16287373/. **The exact 85% / 8-set figures often quoted from it could not be confirmed from the abstract.** Treat the table's values as [P].
- Sprint doses: acceleration runs 10–50 m and max-velocity runs at 95–100% with full recovery. These are reported in a summary of Haugen et al. 2019 (*Sports Med Open*, position statement). The figures come via a secondary summary: https://pmc.ncbi.nlm.nih.gov/articles/PMC6872694 ; https://www.1080motion.com/news/the-science-and-best-practice-of-training-elite-sprinters
- Plyo contacts: 80–100 per session for beginners is the widely taught guideline (Chu & Myer): https://us.humankinetics.com/blogs/excerpt/understand-the-fundamentals-of-plyometric-training. The higher budgets are [P].

**Triphasic option [C].** For athletes with 6+ weeks in `maxStrength`, the block can run as 2 weeks eccentric emphasis (slow 4–5 s lowering), then 2 weeks isometric (2–3 s pause at the sticking point), then 2 weeks concentric (fast). This follows Dietz & Peterson's published method, described in our own words: https://elitefts.com/blogs/training/the-implementation-of-tri-phasic-periodization-for-strength-and-speed-gains. Store it as `variant: 'triphasic'` on the block, with the tempo per week. It is optional, off by default, and has no trial evidence that it beats standard loading.

**Depth-jump ceiling [C].** For explosive and reactive work, Verkhoshansky's guidance is a drop of about 0.75 m, for advanced athletes only: https://www.verkhoshansky.com/Portals/0/Presentations/Shock%20Method%20Plyometrics.pdf. **App rule:** depth jumps unlock only when the athlete is in `speedStrength` or `speed` **and** can back-squat 1.5 × bodyweight, or the Combine CMJ band is ≥ "strong". Start at 0.30 m [P].

### 1.4 Microcycles around match day

Load pattern evidence: in professional football, load falls from MD-4 to MD-1. The hardest sessions sit on MD-4 and MD-3: https://researchonline.ljmu.ac.uk/id/eprint/9011/12/Quantification_of_a_Professional_Football_Team_s.26.pdf ; https://pmc.ncbi.nlm.nih.gov/articles/PMC8805368. Congested 3–5 day microcycles compress this: https://www.termedia.pl/Characterizing-microcycles-workload-when-combining-two-days-r-nstructure-within-single-training-sessions-during-congested-fixtures-r-nin-an-elite-male-soccer-team,78,51821,1,1.html

The gym placement below is [P], built on that load shape.

**1 game a week (match Saturday):**

| Day | Pitch load (club) | App gym session |
|---|---|---|
| MD+1 | recovery / subs top-up | Off, or 20 min mobility + bike flush. Non-starters: "top-up" (sprint exposure + Session A lite) |
| MD+2 | off | Off |
| MD-4 | high (strength / duels) | **Session A, heavy**: main lower lift, Nordic, Copenhagen, upper pull |
| MD-3 | high (endurance / big spaces) | Optional extra-protect 10 min only |
| MD-2 | medium (speed / tactics) | **Session B, power**: jumps or throws, light strength, trunk. Short. |
| MD-1 | low (activation) | **Primer** 15 min: 2 × 3 jumps, 2 × 10 m sprints, band work. No fatigue. |
| MD | match | – |

**2 games a week (e.g. Sat + Wed):**
- **One gym session** only, on the first day of two or more clear days after a match (usually MD+2 of the first game = MD-2 of the second). Use Session A at reduced volume: 2 × 3 at RIR 3 [P].
- Nordic and Copenhagen move into the warm-up at minimum dose: Nordic 1–2 × 3, Copenhagen 1 × 20–30 s/side [P].
- MD-1 primer is kept. All other days are recovery.
- If 2-game weeks run 3+ in a row, keep at least 1 strength exposure a week. Under 1 a week, the Rønnestad data show losses (link in 1.1).

**Individual sports (tennis, padel, squash) and combat sports:** use the same logic, with "match day" = competition day. During tournaments: gym sessions only on non-match days, under 30 min, maintenance dose [P].

**Cricket:** multi-day games are the "match", and the day after a long bowling spell counts as MD+1. In white-ball weeks with 2–3 games, use the 2-game template.

### 1.5 Exercise class mix by phase [P, Bondarchuk-informed]

| Phase / block | GP (general) | SP (specific preparatory) | SD (specific developmental) |
|---|---|---|---|
| gpp | 60% | 30% | 10% |
| maxStrength | 50% | 35% | 15% |
| strengthSpeed | 35% | 40% | 25% |
| speedStrength / speed | 20% | 40% | 40% |
| maintain | 40% | 35% | 25% |

Examples. GP = squat, trap-bar deadlift, pull-up. SP = Bulgarian split squat, single-leg RDL, Copenhagen, landmine press. SD = med-ball scoop throw for a bowler, lateral bound for a winger, landmine punch for a boxer.

---

## 2. Definitions and training methods

| Term | Definition | How the app trains it | Source |
|---|---|---|---|
| **Rate of force development (RFD)** | How fast force rises: the slope of force over time, especially in the first 0–100 ms. Early RFD (about 0–75 ms) depends mostly on how fast the nervous system switches muscles on. | Heavy strength training **and** explosive "as fast as possible" intent both improve it. Ballistic jumps and throws, IMTP 3–5 s maximal pulls, short-contact plyos. | [E] Maffiuletti et al. 2016: https://pmc.ncbi.nlm.nih.gov/articles/PMC4875063/ |
| **Strength-speed** | Moving heavy-to-moderate loads as fast as possible (about 40–60% 1RM range for many lifts, about 0.75–1.0 m/s). Force first, speed second. | Loaded jumps 30–40%, hang pulls, fast-intent squats at 70–80%, heavy sled. | [C/E] velocity zones as in 1.3 (labels vary) |
| **Speed-strength** | Moving light loads or bodyweight very fast (0–30% 1RM, about 1.0–1.3 m/s+). Speed first. | Bodyweight jumps, light med-ball throws, band-assisted jumps, plyos. | as above |
| **Acceleration** | Raising speed from slow or stationary. Horizontal force and power matter most, and the link grows stronger at shorter distances. | 10–30 m starts from varied positions (lean, 3-point, sport stance), sled 10–20 m with light-to-moderate load, hill sprints. | [E] Haugen 2019: https://pmc.ncbi.nlm.nih.gov/articles/PMC6872694 |
| **Maximal velocity** | Top running speed. Athletes hold it for only about 10–30 m. | Flying sprints (10–20 m fly after a 20–30 m build-up) at 95–100%, full rest (about 1 min per 10 m [P]), plus wicket or mini-hurdle runs. **Weekly top-speed exposure is also hamstring protection [P]:** chronic high-speed exposure looked protective and spikes risky, in football data summarised at https://simplifaster.com/articles/hamstring-injury-prevention-holistic/ (secondary). | [E] Haugen 2019 |
| **Deceleration** | Reducing speed (braking). Peak forces arrive in under 50 ms of stance, up to 2.7× those of early acceleration. Common in the moments before non-contact ACL injuries. | Eccentric and isometric strength (eccentric squats, split-squat holds), braking drills (sprint 10 m → stop in 2–3 steps, "snap-downs"), progressing to deceleration into a cut. | [E] Harper et al. 2022: https://link.springer.com/article/10.1007/s40279-022-01693-0 |
| **Change of direction (COD)** | A **pre-planned** turn or cut (5-0-5, pro-agility). Purely physical and technical. | Planned cut drills at 45°, 90° and 180°, 5-0-5 reps, lateral bounds, plus strength and decel work. | [E] Sheppard & Young 2006: https://pubmed.ncbi.nlm.nih.gov/16882626/ |
| **Agility (reactive)** | A rapid whole-body change of speed or direction **in response to a stimulus**. Adds perception and decision-making to COD. | Mirror drills, reaction-light or partner-cue cuts, small-sided games, ball-reaction drills. **Train it only after COD technique and decel strength are in place [P].** | [E] Sheppard & Young 2006; perception-action coupling: https://pmc.ncbi.nlm.nih.gov/articles/PMC9347107 |

### 2.1 Plyometric progression

Count contacts per foot strike: a two-foot landing = 2 contacts (https://open-exam-prep.com/study-guides/nsca-cpt/mobility-bodyweight-performance/plyometrics). The vertical-jump meta-analysis favoured more than 50 jumps per session, more than 20 sessions over more than 10 weeks, and found no extra benefit from added weight: de Villarreal 2009, doi 10.1519/JSC.0b013e318196b7c6 (already in `~/business/learnings.md`).

| Level | Intensity | Examples (library id or **new**) | Contacts/session [P] (beginner cap 80–100 per Chu/Myer, link 1.3) |
|---|---|---|---|
| L1 Low | landing mechanics, no or low rebound | snap-down/stick (`dropStick`), squat jump-and-stick, pogo (`pogoJumps`) low amplitude, skipping (`yFastSkipping`) | 60–100 |
| L2 Moderate | countermovement, single responses | box jump (`yFrontBoxJump`), CMJ, lateral bound-and-stick (`yLateralBound`), skater (`skaterBounds`) | 60–100 |
| L3 Moderate-high | repeated or rebound, two-leg | continuous pogos, hurdle hops (**new `hurdleHop`**), broad-jump series (**new `broadJump`**) | 60–100 |
| L4 High | single-leg rebound, bounding | single-leg hops, alternate-leg bounding (**new `bounding`**), rebound lateral bounds | 40–80 |
| L5 Shock | depth/drop jumps | drop jump 0.30 → 0.75 m (**new `dropJump`**); gated (1.3) | 20–40 |

Progression rules [P]:
- Advance one level only after 2 sessions at the current level with clean landings (knee over toe, quiet, no valgus on the Combine landing screen).
- Never raise both contacts and level in the same week.
- In-season, use L1–L3 only. Exception: athletes whose Combine limiter is `reactive`, with no injury flag, may do L4 at ≤ 40 contacts.

---

## 3. Sport profiles and block plans

How to read each plan: `family: sets × reps @ intensity`. Frequencies are gym days per week. Exercise ids refer to the current library. **New** marks an id to add.

Every sport gets the **prevention core**, dosed by phase:

| Phase | Nordic (`nordic`) | Copenhagen (`copenhagen`) | Notes |
|---|---|---|---|
| gpp / off | 2×/wk, 2–3 × 4–6 | 2×/wk, 2–3 × 15–30 s/side (knee variant first) | build up gradually [P] |
| pre | 1–2×/wk, 2–3 × 5 | 1–2×/wk, 2 × 30 s/side | |
| in | 1×/wk, 2 × 3–5 | 1×/wk, 1–2 × 20–30 s/side | minimum dose; keep all season |

Evidence for the prevention core:
- Programmes including the Nordic: hamstring injury risk ratio 0.49 across 15 studies; 0.52 in RCTs only. https://bjsm.bmj.com/content/early/2019/02/26/bjsports-2018-100045.long
- FIFA 11+: injuries −39% (IRR 0.61) across 4 cluster RCTs in recreational and sub-elite football. https://pubmed.ncbi.nlm.nih.gov/28087568/
- Adductor Strengthening Programme (Copenhagen): lower prevalence of **self-reported groin problems** in male semi-pro football. Harøy 2019, ISRCTN98514933: https://researchprofiles.ku.dk/da/publications/the-adductor-strengthening-programme-prevents-groin-problems-amon/. Wording limits are in `learnings.md` (2026-11-28 entry).
- ACL programmes: about −50% all ACL injuries, and about −67% non-contact ACL in female athletes. https://pubmed.ncbi.nlm.nih.gov/29737024/
- Outside football, these exercises are **borrowed**. Say so in `gaps`, as the code already does.

### 3.1 Cricket (fast bowler / spinner / batter / keeper / all-rounder)

**Key qualities.** Fast bowlers: relative strength, power, braced front-leg block, trunk side-bend control, repeat sprint. Batters: rotational power, grip, repeat sprints between wickets. Keepers: squat endurance, lateral speed. Already in `docs/biomech-research/cricket.md`.

**Injury risks.** Hamstring strain is the most common. Lumbar stress injury in young fast bowlers is the most serious, especially with mixed actions (`athletes.js` intro, `cricket.md`). Also side strain and shoulder (spinners).

**Workload rules for fast bowlers.**
- Spikes in acute workload carried about 2× injury risk in the following week in elite fast bowlers: 28 bowlers, 43 seasons, RR about 2.1–2.2. Hulin et al. 2014, *BJSM*: https://research.usq.edu.au/item/q43x0/spikes-in-acute-workload-are-associated-with-increased-injury-risk-in-elite-cricket-fast-bowlers
- England development-programme bowlers: ACWR 1.09–1.42 and ≥ 1.42 were linked with higher risk. A chronic load above about 83 balls a week softened the effect. https://research.tees.ac.uk/en/publications/high-acutechronic-workloads-are-associated-with-injury-in-england/
- **ACWR is contested as a predictor.** There are statistical-artefact and ratio problems, and it adds no predictive value over simpler models: https://pmc.ncbi.nlm.nih.gov/articles/PMC7534938 ; https://pmc.ncbi.nlm.nih.gov/articles/PMC8138569. **App rule:** use it as a *planning guardrail on balls bowled*, never as an injury-risk score shown to the user.
- Juniors: the ECB 2025 directive card limits fast bowlers by age. U11 4 overs/spell & 8/day; U12–13 5 & 10; U14–15 5 & 12; U16–17 6 & 15; U18–19 7 & 18. https://www.folkestonecc.com/wp-content/uploads/2025/05/2025-ECB-Directive-Card-Fast-Bowling-Regulations.pdf. Check against the ECB Dec 2025 regulations: https://resources.ecb.co.uk/ecb/document/2025/12/16/79efc12c-b0a0-4aeb-9774-347c138e00c0/Recreational-Cricket-Safety-Regulations-Dec-2025-Update.pdf

**Bowling-load guardrail [P, built on the sources above].**
- Weekly balls = nets + matches.
- `acute` = this week. `chronic` = mean of the last 4 weeks.
- Plan next week's balls so that acute/chronic ≤ 1.3 and the week-on-week rise is ≤ 15%.
- **Amber** if > 1.3. **Red** if > 1.5, or if the bowler returns after ≥ 2 weeks off with 0 balls. On red, the app suggests a ramp: start at about 50% of the previous chronic load and add 10–15% a week.
- With a red flag, gym lower-body volume drops 30% and no new plyo level is unlocked.

**Testing battery (Combine).** Current: `cmj hops fly10 s505 nordic slHop yoyo sidePlank pushups`.
- Add `bowlKnee`, the front-knee screen (`sportsbio.js`). It is a technique flag, not scored into the limiter.
- Add `strength` (2.6) for fast bowlers.

**Block plan: fast bowler** (spinner and batter variants in the table below):

| Phase / block | Weeks | Days | Lower strength | Upper/trunk | Power | Plyo | Bowling/sprint |
|---|---|---|---|---|---|---|---|
| off · gpp | 4 | 3 | `trapBarDeadlift` 4×8 @RIR3; `bulgarian` 3×8/side; `singleLegRdl` 3×8 | `pallof` 3×10; `backExtHold` 3×30 s; `sidePlank` 3×30 s; `pronYTW` 2×8 | `yMedicineBallScoopThrow` 3×5 | L1 60 | no bowling 2–3 wk, then 2 net sessions × 18–24 balls, +10–15%/wk |
| off · maxStrength | 4+1 | 3 | `trapBarDeadlift` 5×4 @85% / RIR2; `bulgarian` 4×5; `nordic` per core | `suitcaseCarry` 3×20 m; `landminePress` 3×6 | `jumpSquat` 3×3 @20% | L2 80 | bowling chronic toward target |
| pre · strengthSpeed | 3+1 | 2–3 | `trapBarDeadlift` 4×3 @75–80% fast; `bulgarian` 3×4 | `cableChop` 3×6 | `trapBarJump` 4×3 @30%; `yMedicineBallScoopThrow` 4×4 | L2–L3 90 | run-up rhythm sprints 6×20 m |
| pre · speedStrength | 3 | 2 | `trapBarDeadlift` 3×3 @80% | `pallof` | `jumpSquat` BW 4×5; `dropStick` 3×4/side | L3 100 | `fly10` 4×, full rest |
| in · maintain | season | 1–2 | `trapBarDeadlift` 3×3 @80–85% RIR3 (MD-4 / day after rest) | `backExtHold`, `sidePlank` | `jumpSquat` 3×3 | L1–L2 ≤ 40 | bowling = match load; app tracks balls |

Other cricket roles change the emphasis only [P]:
- Spinner: more `bandER`/`wristCurl`/rotation; plyo stays at L1–L2.
- Batter (power): `mbShotPut`, `landminePunch`, `chinUp`; speedStrength block at 4 wk.
- Keeper: `gobletSquat` volume, `lateralLunge`, `cossack`, `skaterBounds`; COD/reactive work in pre.
- All-rounder: volume × 0.75 (already in the code); the bowling guardrail applies.

### 3.2 Football (GK, CB, FB, CDM, wide, ST)

**Qualities.** Repeated sprint, max speed (wide and FB have the largest sprint demands), COD and decel, jump (CB, GK), aerobic capacity (CDM). (`athletes.js`; positional high-speed differences on MD-3/MD-4: LJMU link in 1.4.)

**Injury risks.** Hamstring about a quarter of injuries; groin; ACL (decel and cut); ankle.

**Prevention.** FIFA 11+ as the warm-up 2×/wk (−39%, link above); Nordic; Copenhagen.

**Testing.** Current battery, plus `strength` (2.6) and the landing screen (`analyseLanding`) as a flag.

| Phase / block | Weeks | Days | Strength | Power / plyo | Speed / COD | Conditioning |
|---|---|---|---|---|---|---|
| transition | 2–3 | 2 | full body 2×10 RIR4 | – | – | easy bike/run 20–30 min |
| off · gpp | 3+1 | 3 | `squat` 4×8; `rdl` 3×8; `hipThrust` 3×10; `dbRow` 3×10 | L1 60–80 | accel drills 6×20 m at 85% | 2× aerobic intervals, bike preferred on gym days (Wilson 2012) |
| off · maxStrength | 3+1 | 3 | `trapBarDeadlift`/`squat` 5×4 @85%; `bulgarian` 3×5; `nordic`, `copenhagen` per core | `trapBarJump` 3×3 | 6×10–20 m accel | 2× |
| pre · strengthSpeed | 3 | 2 | `squat` 4×3 @80% fast; `singleLegRdl` 3×5 | `trapBarJump` 4×3 @30%; `yFrontBoxJump` 3×4 | `hyroxSledPush` 4×15 m; decel drill 4×3 (**new `decelStop`**) | club handles pitch fitness |
| pre · speedStrength / speed | 2–3 | 2 | `squat` 3×3 @80% | `yLateralBound` 3×4/side; `pogoJumps` 3×15 | `fly10` 4–5× (wide/FB/ST); planned cuts 45/90° 4×3 → reactive mirror (**new `mirrorDrill`**) | – |
| in · maintain (1 game) | season | 2 | MD-4: `trapBarDeadlift` 3×3 @85%; `nordic` 2×4; `copenhagen` | MD-2: `jumpSquat` 3×3; `mbShotPut` 3×3 | top speed comes from the pitch; if the player is a sub/non-starter: MD+1 top-up 3× fly | – |
| in · maintain (2 games) | – | 1 | MD-2 of game 2: 2×3 @RIR3 + prevention in warm-up | 2×3 jumps | – | – |

Positional tweaks [P]:
- CB: extra jump and neck (`neckIso`, labelled "plausible, unproven", as in the code).
- GK: shoulder (`bandER`, `landminePress`, `tgu`), lateral power.
- CDM: aerobic and trunk.
- Wide/FB: max-velocity block extended to 3 weeks; hamstring core at top dose.

### 3.3 Field hockey (GK, DEF, MID, FWD)

**Qualities.** Repeated high-intensity efforts. These rose after the 2015 change to quarters, and RSA bouts are more common than earlier estimates suggested: https://www.frontiersin.org/articles/10.3389/fspor.2021.653364/pdf. Also low-posture power and back endurance.

**Injury risks.** Ankle sprain; lower back from the crouch; hamstring; groin (`athletes.js`).

**Testing.** Current battery, plus a repeated-shuttle sprint test: 6 × 40 m was reliable in internationals (Goods 2022: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9278775/). New manual test `rsa6x40`, quality `aerobic`.

**Plan.** As football, with these changes [P]:
- `backExt`/`backExtHold` 3×/wk all year.
- Ankle balance work in warm-ups (borrowed from basketball evidence, 3.9).
- In pre, RSA conditioning: 2–3 sets of 6 × 30–40 m on 20–25 s.
- In-season: at least 1 strength session/wk (code already says so); tournament weeks get primers only.

### 3.4 MMA (striker, grappler, all-round)

**Qualities.** MMA is intermittent: bursts of high speed and power, with work:rest reported anywhere from 1:4 to 1:1 depending on how round breaks are counted. Strikers need explosive power. Grapplers need isometric and concentric strength and grip. Sources: James, Haff et al. 2016 review https://pubmed.ncbi.nlm.nih.gov/26993133/ and citing work https://pmc.ncbi.nlm.nih.gov/articles/PMC6090403.

**Conditioning approach [C].** Build the aerobic base first in off-camp, then add high-intensity, fight-specific intervals in camp. This follows Jamieson's energy-system approach, in which the aerobic system supplies a large share of energy even in short efforts and overtraining is the common camp problem: https://breakingmuscle.com/energy-system-optimization-with-joel-jamieson/ ; https://robertsontrainingsystems.com/blog/joel-jamieson-interview/. Described in our own words; not his programme.

**Injury.** Neck, shoulder, knee, hands. **Weight cutting only under medical supervision**; the code already says this.

**Testing.** Current battery. Add `strength` (2.6). `deadHang` matters most for grapplers.

| Phase / block | Weeks | Days | Strength | Power | Conditioning | Protect |
|---|---|---|---|---|---|---|
| off-camp · gpp | 3–4 | 3 | `trapBarDeadlift` 4×8; `frontSquat` 3×8; `pullUp` 4×6–8 | `mbShotPut` 3×5 | aerobic base: 2–3× 30–45 min Z2 (bike/row) + 1× tempo | `neckIso` 3×/wk; `towelPullUp`, `farmerCarry` |
| off-camp · maxStrength | 3+1 | 3 | `deadlift`/`trapBarDeadlift` 5×3–5 @85%; `imtp` 5×5 s (grappler) | `trapBarJump` 3×3 | Z2 2×; 1× alactic: 8–10 × 8–10 s all-out, 60–90 s rest | same |
| camp wk 1–4 · strengthSpeed | 4 | 2–3 | 4×3 @75–80% fast | `landminePunch` 4×4/side (striker); `jumpSquat` 4×3 @30% | rounds: 3–5 × 3–5 min at fight pace (rest 1 min); 1× alactic | neck 2×/wk |
| camp wk 5–7 · speedStrength | 3 | 2 | 3×3 @80% | `mbShotPut` 4×3; `pogoJumps` 3×15 | fight-specific intervals; work:rest from the fighter's own style (1:1 to 1:4) | |
| fight wk-2 → wk · taper | 2 | 1–2 | volume −50%, load kept | short and sharp | volume −50% (Bosquet) | |
| transition post-fight | 1–3 | 2 | light | – | easy | medical check if needed |

### 3.5 Boxing (out-boxer, pressure, power)

**Qualities.** Punch performance depends on well-developed upper- and lower-limb power: Chaabène et al. review, https://doi.org/10.1007/S40279-014-0274-7. Also a strong aerobic base for 3-min rounds.

**Injury.** Hand and wrist, shoulder, head.

**Prevention.** `eccWristExt`, `neckIso` (unproven for concussion; say so).

**Testing.** Current battery.

**Plan.** As MMA, but the conditioning uses 3-min rounds with 1-min rest (code), and grip and isometrics get less emphasis. Power family: `landminePunch`, `mbShotPut`, `yPlyoPushUp` (L2 upper-body plyo 3×5). Out-boxer: calves and reactive (`pogoJumps`) through all of camp. Taper and fight week as MMA. **No extreme weight cutting** (code).

### 3.6 Squash (attacking / retriever)

**Qualities.** Very high physiological and heat strain, lunge endurance, repeated COD, aerobic power. Elite men's matches average about 54 min and about 1,848 m covered (Turner et al. 2024 systematic review, which notes the literature is largely low quality and dated): https://shura.shu.ac.uk/34486/. Lactate pathways matter more than in other racket sports: https://link.springer.com/content/pdf/10.1007%2Fs12662-019-00610-4.pdf

**Injury.** Groin and adductors, Achilles and calf, knee, lower back.

**Testing.** Current battery.

| Phase / block | Weeks | Days | Strength | Power / COD | Conditioning |
|---|---|---|---|---|---|
| off · gpp | 4 | 3 | `reverseLunge` 3×10/side; `squat` 4×8; `seatedCalf` 3×15; `copenhagen` | L1 | aerobic intervals 2–3× (code) |
| off · maxStrength | 3+1 | 2–3 | `squat`/`trapBarDeadlift` 4×4 @85%; `bulgarian` 3×5 | `skaterBounds` 3×4 | 2× intervals 4×4 min |
| pre · speedStrength | 3 | 2 | 3×3 @80% | `yLateralBound`, `turn505` 6×; ghosting-type COD 6–10 × 20–30 s | repeated sprint |
| in / tournament · maintain | – | 1–2 | 2×3 @85% | primer | match play; hydration (indoor heat, code) |

### 3.7 Padel (left / right)

**Qualities.** Intermittent whole-body efforts: many strokes, accelerations, decelerations and COD. HR about 70–80% of max: https://hrcak.srce.hr/ojs/index.php/kinesiology/article/view/9871 ; https://www.frontiersin.org/articles/10.3389/fspor.2023.1284063/full. The research base is thin and survey-heavy (code `gaps`).

**Injury.** Elbow, shoulder, ankle; eye protection (code).

**Plan.** As tennis (3.8), with the shoulder programme 3×/wk in off-season (code), rally-length intervals of 10–15 s on with 3–5× rest, and Copenhagen kept in.

### 3.8 Tennis (aggressive / counter)

**Qualities.** Points under 10 s with 3–5× rest (code); serve power; lateral COD.

**Shoulder evidence.**
- Eccentric external-rotation strength was associated with shoulder complaints (HRR 1.3) in 301 adolescents: https://pmc.ncbi.nlm.nih.gov/articles/PMC12640280/
- Kinetic-chain, core and eccentric rotator-cuff programmes plus 4-week ramp-ups reduced overuse problems in high-performance players (review, figures as reported): https://mdpi.com/2075-4663/13/10/336
- Strength alone is not a stand-alone predictor of injury.

**Prevention.** `bandER`, `pronYTW`, `crossBody`, `eccWristExt` 2–3×/wk all year [P].

| Phase / block | Weeks | Days | Strength | Power | Conditioning |
|---|---|---|---|---|---|
| off · gpp | 4 | 3 | `trapBarDeadlift` 4×8; `bulgarian` 3×8; rows 3×10 | `mbShotPut` 3×5/side | aerobic 2× |
| off · maxStrength | 3+1 | 3 | 5×4 @85% | `yOverheadSlam` 3×4 | point-length intervals |
| pre · speedStrength | 3 | 2 | 3×3 @80% | med-ball rotational 4×3/side; `yLateralBound` | 10 s on / 30 s off × 10–15 |
| tournament · maintain | – | 1–2 | 2×3, gym volume −50% in tournament weeks (code) | primer | – |

### 3.9 Basketball (NEW sport; proposed roles: guard, wing, big)

**Qualities.** Intermittent high-intensity running, jumping and COD; HR, lactate and movement demands summarised by Stojanović et al. 2018 (25 studies): https://pubmed.ncbi.nlm.nih.gov/29039018/

**Injury.** Ankle sprain is common. Balance and ankle-stability programmes, and bracing, are the most effective measures: https://pmc.ncbi.nlm.nih.gov/articles/PMC11355145/. A 22-week balance programme reduced ankle sprains in basketball players (older, small trial; cited in that review). Also knee/ACL (ACL programme meta-analysis, link in 3) and patellar tendon.

**Prevention.** Single-leg balance + hop-and-stick 3×/wk in the warm-up [P]; landing screen; calf/tib (`calfRaise`, `tibRaise`).

**Testing.** `cmj hops s505 slHop yoyo sidePlank` + `strength`. Add **new manual `laneAgility`** later if QK wants a court test.

| Phase / block | Weeks | Days | Strength | Power / plyo | Speed / COD |
|---|---|---|---|---|---|
| off · gpp | 4 | 3 | `squat` 4×8; `rdl` 3×8; `bulgarian` 3×8; `pullUp` | L1–L2 80 | decel drills |
| off · maxStrength | 3+1 | 3 | `trapBarDeadlift` 5×4 @85% | `trapBarJump` 3×3 | accel 6×10 m |
| pre · speedStrength | 3 | 2 | 3×3 @80% | L3 100 (`pogoJumps`, `hurdleHop`), `yLateralBound` | planned → reactive cuts |
| in · maintain | season | 1–2 | 2–3×3 @85% | ≤ 40 contacts (game jumping is high) | – |

Role weights [P]:
- Guard: agility 3, speed 3, reactive 2.
- Wing: power 3, agility 2, aerobic 2.
- Big: power 3, upper 2, trunk 2, symmetry 2.

### 3.10 Sprinting (NEW sport; roles: 60–100 m, 200–400 m)

**Qualities.** Acceleration (horizontal power) and max velocity. Programmes should be individualised to the athlete's force-velocity profile (Haugen 2019: https://pmc.ncbi.nlm.nih.gov/articles/PMC6872694).

**Injury.** Hamstring above all.

**Prevention.** Nordic, `rdl`/`singleLegRdl`, `hipThrust`.

**Testing.** `cmj hops fly10 nordic slHop` + `strength` + **new `sprint30`** (accel; same two-cone camera method as fly10, from a standing start).

| Phase / block | Weeks | Days (gym) | Strength | Plyo | Track [P] |
|---|---|---|---|---|---|
| general prep · gpp | 4 | 3 | `squat` 4×6–8; `rdl`; `hipThrust`; `nordic` | L1–L2 | tempo runs, technique, accel 6–8×20 m |
| general prep · maxStrength | 4+1 | 3 | 5×3–4 @85–88% | L2–L3 | accel 10–30 m; sled |
| specific prep · strengthSpeed → speedStrength | 3+3 | 2 | 4×3 @75–80% fast → 3×3 | L3–L5 (gated) | max-V flys 3–5 × 20–30 m fly, full rest |
| competition · maintain / taper | – | 1–2 | 2×2–3 @85% | L2 low volume | race-specific; taper 1–2 wk (Bosquet) |

### 3.11 Summary: sport × #1 qualities × prehab [P from the sources above]

| Sport | Top 3 qualities | Prehab all year | Combine add |
|---|---|---|---|
| Cricket (fast) | trunk control, power, symmetry | Nordic, Copenhagen, side-bend, `pronYTW` | strength, bowling-load log |
| Football | speed, hamstring, agility | FIFA 11+, Nordic, Copenhagen | strength, landing |
| Hockey | repeat sprint, speed, agility | Nordic, Copenhagen, back ext, ankle balance | rsa6x40 |
| MMA | power, aerobic, grip/upper | neck, grip, Nordic | strength |
| Boxing | power, aerobic, reactive | wrist, neck, shoulder | – |
| Squash | aerobic, agility, symmetry | Copenhagen, calf | – |
| Padel | power, agility, reactive | shoulder, elbow, Copenhagen | – |
| Tennis | power, agility, aerobic | shoulder ER/eccentric, wrist | – |
| Basketball | power, agility, reactive | ankle balance, landing, calf/tib | strength, landing |
| Sprinting | speed, power, hamstring | Nordic, RDL | sprint30, strength |

---

## 2.6 New Combine test proposal: `strength` (needed for the decision rules)

The Combine has no maximal-strength test. Without one, the app cannot tell "needs more force" from "needs more speed".

Proposal [P]: `strength`. Manual entry, either:
- a 3–5RM (trap-bar deadlift or back squat), turned into an estimated 1RM (Epley), then into **relative strength** = e1RM ÷ bodyweight, or
- the best IMTP if the athlete has a force plate.

Bands for trap-bar or back squat, adult men: [1.25, 1.5, 1.75, 2.0] × BW. Adult women: [1.0, 1.25, 1.5, 1.75] × BW. **These are provisional and need QK review**, like the existing bands.

Quality: new `maxStrength`. Weights: 2 for most roles, 3 for fast bowlers, grapplers, CB, GK and bigs.

---

## 4. Decision rules ("the app reads the situation")

Rules run in this order. A higher rule can block a lower one. Each rule is data: `{ id, when, then, why, source }`.

### 4.1 Safety (always first)

| id | When | Then | Source |
|---|---|---|---|
| `injury.pain` | athlete reports pain ≥ 4/10 in a body area, or "can't train normally" | Remove exercises loading that area. Show "see a physio". Freeze block progression. No plyos L3+ for lower-limb pain. | [P]; app does not diagnose |
| `injury.return` | back after injury or ≥ 14 days off | Restart at `gpp` week 1 or at 50% of previous volume, whichever is lower. Bowlers: ramp from 50% of the prior chronic ball count. | [P]; spike risk, Hulin 2014 (3.1) |
| `youth.u16` | age < 16 | No band scoring (existing). No L5 plyos. Max RIR 2. Bowling limits per ECB age table. | ECB card (3.1); NSCA LTAD https://pubmed.ncbi.nlm.nih.gov/26933920/ |
| `bowl.spike` | fast bowler, planned acute/chronic balls > 1.5, or rise > 15% wk-on-wk | Cap next week's balls. Lower-body gym volume −30%. | Hulin 2014; Tees ECB study (3.1); ACWR caveats |
| `weightcut` | combat athlete, cut > 5% BW in fight week | Show medical-supervision warning; no added conditioning. | code already; [P] threshold |

### 4.2 Readiness and fatigue (per session)

Inputs: a 1–5 sleep/soreness/stress/energy check-in, optional CMJ (camera), last session RPE × minutes (sRPE load).

The mean of 3 CMJs tracks fatigue better than the best jump: Claudino et al. 2017 meta-analysis, https://pubmed.ncbi.nlm.nih.gov/27663764/. **The app stores the mean, not the best.**

| id | When | Then |
|---|---|---|
| `ready.green` | wellness ≥ 3.5 and CMJ mean ≥ baseline − 5% | Run as planned. |
| `ready.amber` | wellness 2.5–3.5, or CMJ mean 5–10% below the 28-day rolling baseline | Same exercises, sets −1, RIR +1, plyo contacts −50%, no new max-velocity work. |
| `ready.red` | wellness < 2.5, or CMJ mean > 10% below baseline, or 2 ambers in a row | Swap to recovery: mobility, bike flush, prevention core only. |
| `rir.autoreg` | top set feels easier than target RIR by ≥ 2 | Add 2.5–5% next set; if harder by ≥ 2, drop 5–10%. (Helms 2016, link 1.3) |
| `load.spike` | this week's sRPE load > 1.5 × mean of the last 4 weeks | Next week = deload-style (sets −40%). |

The 5% and 10% thresholds and the wellness cut-offs are [P] and should be tuned on real users. RIR accuracy falls when the lifter is far from failure (https://pubmed.ncbi.nlm.nih.gov/30747900/), so **RIR targets stay at 1–3, not 4+, for work sets**.

### 4.3 Match schedule

| id | When | Then |
|---|---|---|
| `sched.1game` | 1 fixture in the next 7 days | Template 1.4 (A on MD-4, B on MD-2, primer MD-1). |
| `sched.2game` | 2 fixtures in 7 days, or a gap < 4 days | One reduced A session on the first day with ≥ 2 clear days; prevention moves to warm-ups; primer kept. |
| `sched.3plus` | 3+ congested weeks in a row | Keep ≥ 1 strength exposure a week (Rønnestad 2011); if missed for 2 weeks, raise priority so the next free day is strength. |
| `sched.nonstarter` | athlete reports < 45 min played | MD+1 top-up: 3–4 × 20 m fly + Session A lite. |
| `sched.taper` | key event (final, fight, trial) flagged ≤ 14 days away | Insert `taper` (volume −41–60%, intensity kept; Bosquet 2007). |
| `sched.noseason` | no fixtures entered | Run the macrocycle by date: off → pre → in, per 1.2. |

### 4.4 Combine → next block

After each Combine (suggested at the start of off-season, mid-pre-season and every 6–8 weeks in season) [P]:

1. **Safety screens first.**
   - Asymmetry > 15% (existing rule) → `symmetry` limiter, and the next block adds unilateral work. It does **not** stop the block.
   - Landing valgus flag or bowling front-knee "collapsing" → technique work goes into every session's warm-up.

2. **Choose the block emphasis from the limiter and the strength test.**

| Limiter (existing `QUALITIES`) | `maxStrength` score | Next block emphasis |
|---|---|---|
| power / reactive / speed / agility | < 50 ("developing / solid") | `maxStrength`. Weak athletes gain speed by getting stronger first (Suchomel 2016). |
| power / speed | ≥ 75 ("strong / elite") | `speedStrength` (or `speed` if pre-season) |
| power / speed | 50–75 | `strengthSpeed` |
| reactive | ≥ 50 | `speedStrength`, plyo level +1 (if no flags) |
| agility | ≥ 50 | `speed` block with decel → planned COD → reactive agility progression |
| hamstring (Nordic angle) | any | Keep the planned block; Nordic dose goes up to the off-season dose all year; add `rdl`/`singleLegRdl` |
| groin | any | Copenhagen up a level (knee → full lever, +10 s) |
| aerobic | any | Keep the block; add 1 conditioning session (bike if strength block) |
| upper / grip / trunk | any | Keep the block; limiter exercises open each session (existing `programFocus`) |
| `maxStrength` (new) | – | `maxStrength`, extended +1–2 weeks |

3. **Phase limits override the table.**
   - In season, never start `maxStrength`. Use `maintain` with the limiter exercise first.
   - In the last 2 weeks of pre-season, no block other than `speed` or `taper`.
   - Off-season always starts with ≥ 2 weeks of `gpp`.

4. **Re-test and adjust.**
   - If the limiter's score rose ≥ 10 points since the last Combine, rotate the limiter: take the next-ranked quality.
   - If it didn't move after 2 blocks, show "ask QK" (manual review) instead of looping [P].

5. **Smallest-change rule.** One emphasis change per block. Exercise families stay; dose and order change. Athletes keep the familiar lifts, and the data stay comparable [P].

---

## 5. Data structure to implement

New module suggested: `js/periodise.js`. `athletes.js` keeps `SPORTS` (add `basketball`, `sprinting`). `combine.js` adds `strength` and `rsa6x40`.

```js
// Qualities and blocks are shared; sport files only set emphasis.
export const BLOCKS = {
  gpp:           { weeks: [3, 4], deloadEvery: 4, days: 3, emphasis: ['hypertrophy', 'tendon', 'aerobic'],
                   dose: { strength: { sets: [3, 4], reps: '8-10', rir: [2, 3], pct: [65, 75], tempo: '3-0-1' },
                           power: { sets: 3, reps: 5, load: 'mb' }, plyo: { level: [1, 1], contacts: [60, 80] },
                           sprint: { kind: 'accel', reps: [6, 8], dist: 20, pctMax: 85 },
                           classMix: { GP: 0.6, SP: 0.3, SD: 0.1 } } },
  maxStrength:   { weeks: [3, 5], deloadEvery: 4, days: 3, dose: { strength: { sets: [4, 5], reps: '3-6', rir: [1, 2], pct: [80, 90] },
                   power: { sets: 3, reps: 3, pct: [20, 30] }, plyo: { level: [1, 2], contacts: [80, 100] },
                   sprint: { kind: 'accel', reps: [6, 8], dist: [10, 20], pctMax: 95 }, classMix: { GP: 0.5, SP: 0.35, SD: 0.15 } },
                   variants: { triphasic: [{ wk: [1, 2], tempo: '5-0-1' }, { wk: [3, 4], tempo: '1-3-1' }, { wk: [5, 6], tempo: '1-0-X' }] } },
  strengthSpeed: { weeks: [3, 4], deloadEvery: 4, days: [2, 3], dose: { strength: { sets: 4, reps: '3-5', pct: [70, 85], vMean: [0.75, 1.0], intent: 'fast' },
                   power: { sets: 4, reps: 3, pct: [30, 40] }, plyo: { level: [2, 3], contacts: [80, 100] },
                   sprint: { kind: 'accel+sled', reps: [6, 8], dist: [10, 30] } } },
  speedStrength: { weeks: [3, 4], deloadEvery: 0, days: 2, dose: { strength: { sets: 3, reps: '3', pct: [80, 85], rir: 2 },
                   power: { sets: [4, 5], reps: '3-5', pct: [0, 20], vMean: [1.0, 1.3] }, plyo: { level: [3, 4], contacts: [100, 120] },
                   sprint: { kind: 'fly', reps: [4, 6], dist: [20, 30] } } },
  speed:         { weeks: [1, 3], days: 2, dose: { strength: { sets: [2, 3], reps: '2-3', pct: 85, rir: 2 }, plyo: { level: [3, 5], contacts: [60, 100] },
                   sprint: { kind: 'fly', reps: [3, 5], dist: [10, 20], pctMax: [95, 100], rest: 'full' }, cod: ['decel', 'planned', 'reactive'] } },
  maintain:      { weeks: null, days: [1, 2], minPerWeek: 1, dose: { strength: { sets: [2, 3], reps: '3-5', pct: [80, 88], rir: [2, 3], failure: false },
                   power: { sets: 3, reps: 3 }, plyo: { level: [1, 3], contacts: [30, 60] }, sprint: { kind: 'fly', reps: 3, ifSportLacks: true } } },
  taper:         { weeks: [1, 2], scale: { sets: 0.5, contacts: 0.5, load: 1.0 } },
  deload:        { weeks: 1, scale: { sets: 0.55, contacts: 0.5, load: 1.0, rirAdd: 1 } },
  transition:    { weeks: [2, 4], days: 2, dose: { strength: { sets: 2, reps: '8-10', rir: 4 }, plyo: { contacts: [0, 40] } } },
};

export const MACRO = { // per sport: phase → ordered blocks (lengths in weeks; app scales to the calendar)
  football:  { transition: ['transition'], off: ['gpp', 'maxStrength'], pre: ['strengthSpeed', 'speedStrength', 'speed'], in: ['maintain'] },
  cricket:   { transition: ['transition'], off: ['gpp', 'maxStrength', 'maxStrength'], pre: ['strengthSpeed', 'speedStrength'], in: ['maintain'] },
  mma:       { transition: ['transition'], off: ['gpp', 'maxStrength'], pre: ['strengthSpeed', 'speedStrength'], in: ['taper'] }, // pre = camp
  // ... hockey, boxing, squash, padel, tennis, basketball, sprinting
};

export const MICRO = { // match-day templates; session ids map to the existing day builder (A = heavy, B = power, P = primer)
  '1game': [{ md: -4, s: 'A' }, { md: -2, s: 'B' }, { md: -1, s: 'P' }, { md: 1, s: 'recover', nonStarter: 'topup' }],
  '2game': [{ md: 'firstWith2ClearDays', s: 'A', scale: { sets: 0.66, rirAdd: 1 } }, { md: -1, s: 'P' }],
  tournament: [{ md: 'nonMatchDay', s: 'maintain', maxMin: 30 }],
};

// Per sport × phase × block: exercise families (library ids) + any dose overrides. Families are ordered by priority.
export const SPORT_BLOCKS = {
  'cricket:fastSide': {
    gpp:           { strength: ['trapBarDeadlift', 'bulgarian', 'singleLegRdl'], trunk: ['pallof', 'backExtHold', 'sidePlank'], power: ['yMedicineBallScoopThrow'], protect: ['nordic', 'copenhagen', 'pronYTW'] },
    maxStrength:   { strength: ['trapBarDeadlift', 'bulgarian'], trunk: ['suitcaseCarry', 'landminePress'], power: ['jumpSquat'] },
    strengthSpeed: { strength: ['trapBarDeadlift', 'bulgarian'], power: ['trapBarJump', 'yMedicineBallScoopThrow'], trunk: ['cableChop'] },
    speedStrength: { strength: ['trapBarDeadlift'], power: ['jumpSquat', 'dropStick'], sprint: ['fly10'] },
    maintain:      { strength: ['trapBarDeadlift'], power: ['jumpSquat'], trunk: ['backExtHold', 'sidePlank'] },
    load: { kind: 'balls', acuteChronicMax: 1.3, redAbove: 1.5, weeklyRiseMax: 0.15 },
  },
  // ... one entry per sport:role; roles without an entry fall back to the role picks already in athletes.js
};

export const PREVENTION = { // dose by phase, applied to every sport whose protect list includes the id
  nordic:     { off: { perWk: 2, sets: [2, 3], reps: '4-6' }, pre: { perWk: [1, 2], sets: [2, 3], reps: '5' }, in: { perWk: 1, sets: 2, reps: '3-5' } },
  copenhagen: { off: { perWk: 2, sets: [2, 3], hold: [15, 30] }, pre: { perWk: [1, 2], sets: 2, hold: 30 }, in: { perWk: 1, sets: [1, 2], hold: [20, 30] } },
};

export const PLYO_LEVELS = [ // contacts per session [min, max]; gate = condition to unlock
  { level: 1, ids: ['dropStick', 'pogoJumps', 'yFastSkipping'], contacts: [60, 100] },
  { level: 2, ids: ['yFrontBoxJump', 'yLateralBound', 'skaterBounds'], contacts: [60, 100] },
  { level: 3, ids: ['hurdleHop', 'broadJump'], contacts: [60, 100] },
  { level: 4, ids: ['bounding'], contacts: [40, 80], gate: 'noLowerLimbFlag' },
  { level: 5, ids: ['dropJump'], contacts: [20, 40], gate: 'squat>=1.5BW || cmjBand>=strong', dropM: [0.3, 0.75] },
];

export const RULES = [ // evaluated in order; `stop: true` blocks later rules of the same target
  { id: 'injury.pain', when: { painMax: { gte: 4 } }, then: { removeArea: true, freezeBlock: true, plyoMax: 2, show: 'seePhysio' }, stop: true },
  { id: 'bowl.spike', when: { sport: 'cricket', role: /^fast|allrounder/, acwrBalls: { gt: 1.5 } }, then: { capBalls: 'chronic*1.3', lowerVolume: 0.7 } },
  { id: 'ready.amber', when: { any: [{ wellness: [2.5, 3.5] }, { cmjDrop: [0.05, 0.10] }] }, then: { setsDelta: -1, rirAdd: 1, contacts: 0.5, noMaxV: true } },
  { id: 'ready.red', when: { any: [{ wellness: { lt: 2.5 } }, { cmjDrop: { gt: 0.10 } }, { amberStreak: { gte: 2 } }] }, then: { session: 'recovery' } },
  { id: 'sched.2game', when: { fixturesIn7d: { gte: 2 } }, then: { micro: '2game' } },
  { id: 'sched.taper', when: { keyEventInDays: { lte: 14 } }, then: { insertBlock: 'taper' } },
  { id: 'combine.next', when: { combineDone: true }, then: { chooseBlock: 'limiterMatrix' } }, // section 4.4 matrix as data
];

export const LIMITER_MATRIX = [ // section 4.4 step 2
  { limiter: ['power', 'reactive', 'speed', 'agility'], maxStrength: { lt: 50 }, block: 'maxStrength' },
  { limiter: ['power', 'speed'], maxStrength: { gte: 75 }, block: 'speedStrength' },
  { limiter: ['power', 'speed'], maxStrength: [50, 75], block: 'strengthSpeed' },
  { limiter: ['reactive'], maxStrength: { gte: 50 }, block: 'speedStrength', plyoLevelDelta: 1 },
  { limiter: ['agility'], maxStrength: { gte: 50 }, block: 'speed', cod: ['decel', 'planned', 'reactive'] },
  { limiter: ['hamstring'], block: 'keep', prevention: { nordic: 'off' } },
  { limiter: ['groin'], block: 'keep', prevention: { copenhagen: 'levelUp' } },
  { limiter: ['aerobic'], block: 'keep', addConditioning: 1, modality: 'bikeIfStrengthBlock' },
  { limiter: ['maxStrength'], block: 'maxStrength', extendWeeks: [1, 2] },
  { limiter: ['upper', 'grip', 'trunk', 'symmetry'], block: 'keep' },
];
```

**Athlete state** that the engine needs (persist alongside the current saved programme id):
```js
{ sport, role, phase, block, blockWeek, seasonDates: { offStart, preStart, inStart, keyEvents: [] },
  fixtures: [{ date, minutesPlayed }], combine: { date, results, profile }, cmjBaseline: [/* 28 days */],
  wellness: [{ date, sleep, soreness, stress, energy }], sessions: [{ date, rpe, minutes }],
  balls: [{ date, count }] /* fast bowlers */, flags: { pain: [{ area, score, date }] } }
```

**Build order suggested** [P]:
1. `BLOCKS` + `MACRO` + deload/taper scaling inside `buildProgram` (no UI change).
2. `strength` Combine test + `LIMITER_MATRIX`.
3. Fixture entry + `MICRO` placement.
4. Readiness check-in + CMJ baseline.
5. Bowling-ball log.
6. Basketball and sprinting.

`buildProgram(sport, role, phase, lib, focus)` can keep its signature by adding an optional `opts = { block, week, micro, readiness }`.

---

## 6. Open questions for QK (not decided here)

1. The provisional `strength` bands and the readiness thresholds (5% and 10% CMJ, wellness cut-offs) need QK's sign-off.
2. Whether to show ACWR numbers to bowlers at all, or only "plan" guidance. The recommendation here is guidance only.
3. Basketball and sprinting roles and weights.
4. Whether triphasic is offered at all (`variant`, off by default).
5. Every public sentence built from Sections 3–4 goes through `compliance-checker`, especially injury-reduction wording and the basketball ankle claims.

## 7. Evidence limits

- Most prevention evidence is from football and is borrowed by the other sports.
- Maintenance evidence is one small study (n = 7 per group, 12 weeks).
- The ACWR is disputed.
- Velocity-zone labels are inconsistent between sources.
- Several dose figures are from coaching texts (Chu/Myer, Verkhoshansky, Dietz), not trials.
- Squash and padel literature is thin and of low quality.
- None of the plan values in Section 3 have been tested as a package.
