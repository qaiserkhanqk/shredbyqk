# Rehab vs medical-grade rehab apps, and the athlete lab vs performance labs (2026-12-06)

QK asked: compare our injury rehab with the medically graded rehab apps and say what's missing and how to make it
medical grade; then compare the athlete side with the performance-lab tools athletes use.

Sources: two web research passes (every fact has a URL in `~/business/learnings.md`, entries dated 2026-12-06) and an
inventory of this repo at `2c30708`. "Vendor" = the company's own claim.

---

## Part 1 · Injury rehab

### What "medical grade" actually means

It is not a feature list. The apps people call medical grade have four things we don't, and one we do:

1. **A regulatory status for their intended use.**
   - Sword (and Kaia, which Sword bought in Jan 2026): FDA-listed "measuring exerciser", Class II, 510(k)-exempt.
   - Kaia also has a permanent German DiGA listing, so doctors can prescribe it.
   - Physitrack: EU Class I software.
   - Kemtai: FDA-listed and CE.
   - Flok Health (UK): EU **Class IIa**, cleared to triage and treat on its own, and live in 11 NHS regions.
   - Hinge Health says its app needs no FDA clearance. The FDA wrote to it in April 2025 asking why.
2. **A quality system.**
   - What's needed: ISO 13485 QMS, IEC 62304 software lifecycle, ISO 14971 risk file, IEC 62366 usability, and post-market surveillance.
   - Exer Labs had an FDA exemption and still got a warning letter (Feb 2025). It claimed to "diagnose and treat", and it had no design controls or CAPA.
3. **Clinical evidence.** Small RCTs are the norm, about 140–162 people:
   - Hinge: knee, outcome measured with KOOS.
   - Sword: back pain, as good as in-person physio, with half the dropout.
   - Kaia: back pain, effect size about 0.27.
4. **A licensed clinician in the loop.**
   - Hinge and Sword assign their own physios.
   - Physitrack and Kemtai sell to clinics, whose clinicians prescribe.
   - Flok is the exception: AI-led, with human oversight, under a Class IIa mark.
5. **Data handling.** Sword and Hinge hold HITRUST and SOC 2; Physitrack holds ISO 27001. **Ours is local-only on the phone, which fits UAE Federal Law 2/2019 (health data stays in the UAE) better than any cloud app.**

So no wording or feature can make the rehab area medical grade by itself. What features can do is make it **ready for
the clinic testing QK has planned**, and ready for the paperwork that follows.

### Where we stand, side by side

| | **Ours** | Hinge | Sword/Kaia | Physitrack | Kemtai | Flok |
|---|---|---|---|---|---|---|
| Conditions | **57 programmes, 13 areas**, incl. 5 post-op | Back, joints, pelvic | Back, joints, pelvic | Any (clinic builds) | Any (clinic builds) | Back, neck, shoulder, knee |
| Red-flag screening | **Per area, GIRFT cauda equina, DVT/PE, inflammatory screen, weekly re-screen, local emergency numbers** | Clinician intake | Clinician intake | Clinician | Clinician | Automated, Class IIa |
| Measurement | Camera ROM + **phone-on-limb inclinometer** (5 joints) + hop/strength tests | Phone camera 3D | Inertial sensors + tablet | None | Camera | Phone |
| Published accuracy | **None yet** (synthetic tests; study blocked on ethics approval) | Not in degrees | Form agreement only (Kaia) | n/a | Vicon study, no figures | Company survey |
| Outcome measures | PSFS, SANE, GROC (free) | KOOS, VAS | Disability, pain, mood | Licensed PROM library | ? | ? |
| Progression | **Criteria gates: pain (Silbernagel), weeks, LSI, strength, hop tests, ACL quad 70%/90% + 9 months** | Not published | PT decides | Clinician | Clinician | Not published |
| Exercise content | 110 rehab exercises, **text guides only** | Videos | Videos + sensor feedback | **18,000+ videos, 15+ languages** | 2,000+ | Video |
| Clinician | Clinician mode **on the patient's phone**, PIN, audit log, unverified identity | Own PTs, chat, video | Own PTs, AI summaries | Clinic portal | Clinic portal | AI + oversight |
| Reminders | Care nudges; **no rehab push reminders** | Yes | Yes | Yes | Yes | Yes |
| Report | Text + print-to-PDF | Portal | Portal | PDF, portal | Portal | NHS records |
| Regulatory | Not registered | Contested with FDA | FDA-listed, DiGA | CE Class I | FDA-listed, CE | **CE Class IIa + CQC** |

**What we already do better than most:** the breadth of programmes, how deep the red-flag screening goes, published progression
criteria (nobody else publishes theirs), the phone-on-limb ROM, which is more accurate than a camera for gating, and local-only data.

### What's missing, ranked by how much it blocks the clinic test

| # | Gap | Why it matters | Fix |
|---|---|---|---|
| 1 ◐ | **No real-person accuracy data** — **software part shipped 2026-12-06** (branch `claude/rehab-physio`): clinician mode exports the app-vs-goniometer pairs as CSV for the study. The study itself still needs ethics approval and real patients. | Nobody publishes phone ROM error in degrees. Being first would put us ahead of Kaia, Kemtai and Hinge on evidence. | Run the TESTING.md study as soon as ethics approval comes: goniometer pairs in clinician mode. Wire up the `agreementCsv` export button (it's built but deliberately hidden) for the study only. |
| 2 | **No exercise videos or images** | Every competitor has them. Text-only instructions are a safety and adherence gap. | Film QK doing the 110 rehab exercises (short, silent, loopable). `js/videos.js` is ready and empty. |
| 3 ◐ | **Clinician identity not verified** — **short-term part shipped 2026-12-06** (branch `claude/rehab-physio`): every report, shared record and export lists who used clinician mode as "entered in clinician mode, not verified by the app". No licence number is taken, because the app can't check one. The long-term fix (a clinician account with a licence a person checks) is not built. | A report that looks clinician-signed is the biggest impersonation and liability risk. | Short term: keep "entered in clinician mode, not verified". Later: a clinician account with a DHA/MOHAP/PMDC licence number checked by QK, plus a remote clinician view (see #6). |
| 4 ✅ | **Red-flag list incomplete** — **shipped 2026-12-06** (branch `claude/rehab-red-flags`): aortic aneurysm, PMR, gout, hip AVN, blood thinners, full cervical arterial list, under-18 gate, discharge screen, plus a mid-session stop that pauses the programme until a clinician restarts it. Sources and tests: `docs/rehab-design-history.md` RF-1…RF-10. | The accuracy audit lists aortic aneurysm, polymyalgia rheumatica, gout, hip avascular necrosis, bleeding on blood thinners, the full cervical vascular list, and no under-18 gate or discharge screen. | Add them, each with a cited source, before the clinic test. |
| 5 ✅ | **No licensed outcome measures** — **shipped 2026-12-06** (branch `claude/rehab-outcomes`): the patient or clinician enters the total score from their own licensed form for LEFS, KOOS, HOOS, ODI, NDI, QuickDASH, VISA-A, VISA-P or ACL-RSI. The app checks the range, says whether the change reaches the published MCID, shows who entered each score, and puts it all on the report. No questionnaire items are copied into the app (LEFS reprints need the holder's permission; ODI and QuickDASH need paid licences). `docs/rehab-design-history.md` OM-1…OM-5. | Clinics and payers expect KOOS/HOOS, ODI, NDI, QuickDASH, LEFS, VISA-A/P, ACL-RSI. ODI and QuickDASH need commercial licences (QuickDASH about CAD 1,250/yr). | Add the free ones first: NPRS is already in, and LEFS/NDI/VISA after checking licences. Buy ODI/KOOS licences only when a clinic pilot is agreed. |
| 6 ✅ | **No remote clinician view** — **shipped 2026-12-06** (branch `claude/rehab-physio`): the patient opts in per programme (consent logged), and the record syncs to `rehab_records`, readable only by the coach they had joined. The coach dashboard shows it read-only and exports CSV/JSON; the patient can export too. Server region is a hosting decision, not code. Tests: `tests/rehab-share.test.mjs`, `tests/rehab-share-ui.cjs`, `tests/rls.sql`. | Every competitor's physio sees patients remotely. Ours needs the phone in hand. | A read-only clinician page fed by the patient's consented share link, with data kept in a UAE region. This conflicts with local-only, so make it opt-in per patient. |
| 7 ✅ | **No rehab push reminders** — **shipped 2026-12-06** (branch `claude/rehab-reminders`): the patient picks days and a time; the app reminds on session days, the next morning and when the weekly check-in is due (local notifications on iPhone, in-app on the web). No reminders while paused; the lock screen only says "Rehab". Tests: `tests/rehab-reminders.test.mjs`, `tests/rehab-reminders-ui.cjs`. | Adherence is what Sword's trial won on (dropout 16% vs 34%). | Session-day and next-morning reminders through the existing reminders.js. |
| 8 ◐ | **No quality system** — **design-history part shipped 2026-12-06** (branch `claude/rehab-traceability`): `docs/rehab-design-history.md` traces every rehab requirement to its source, code, test and hazard, with an ISO 14971-style risk table (probability and residual risk left open for the physio). `tests/rehab-traceability.test.mjs` in `npm test` fails if a link breaks. A full QMS (ISO 13485 procedures, document control, CAPA) is organisational work, not code. | The Exer lesson: an exemption doesn't remove the QMS duty. | Start a lightweight design-history file now: requirements → tests → risk table (ISO 14971 style) per rehab feature. The existing test suite is half of it already. |
| 9 ◐ | **No camera checks for upper back, wrist/hand, pelvis, shoulder rotation** — **shoulder rotation and wrist shipped 2026-12-06** (branch `claude/rehab-limb`): phone-on-limb shoulder turn out/in (lying, arm at 90°) and wrist bend down/up, on frozen shoulder, rotator cuff, the shoulder movement check, wrist sprain and De Quervain's. Not on shoulder instability or after cuff repair. Upper back and pelvis stay self-report, as planned. Tests: `tests/rehab-limb.test.mjs`, `tests/rehab-limb-ui.cjs`. | Several programmes run on self-report only. | Phone-on-limb for shoulder rotation and wrist (more accurate than a camera). Keep self-report for the rest. |
| 10 ✅ | **16% of plans stall in phase 1 waiting for a camera test** — **shipped 2026-12-06** (branch `claude/rehab-reminders`): each unmet angle check offers "Measure" and "Enter a reading"; typed-in readings count where camera readings count, and the clinician's goniometer reading (Clinician mode) counts everywhere. Same tests. | Drop-off. | Offer the phone-on-limb or entered-test alternative inside the gate. |

**Wording rule while unregistered** (Exer warning letter, EDE rules): the app measures and suggests exercises. It never says
it diagnoses, treats or finds "the problem". The current copy already follows this.

---

## Part 2 · Athlete lab vs performance labs

### Who's who

| Tool | What it is | Evidence | Price / who |
|---|---|---|---|
| **VALD** (ForceDecks, NordBord, ForceFrame, DynaMo, HumanTrak, Hub) | Force plates and strength rigs + dashboard; now also owns GymAware (VBT) and BridgeAthletic | ForceDecks: 79% of metrics good–excellent vs lab plates; NordBord <337 N → RR 4.4 for hamstring injury (not replicated in AFL) | ~$3.5–5.7k/yr; pro and college |
| **Hawkin Dynamics** | Wireless force plates | No CMJ bias vs AMTI plates | $229–333/mo; college, high school |
| **Catapult / STATSports / Kinexon** | GPS / UWB tracking | 1–2% error; Catapult bowling detection 99% sensitive, 74% specific in matches | Catapult One $180/player/yr; pro quote |
| **WHOOP / Oura** | HRV, sleep, readiness | Oura Gen 4 CCC 0.99 vs ECG; WHOOP acceptable | Consumer subscription |
| **Smartabase, Kitman Labs** | Athlete management system: wellness forms, injury log, integrations | Software; no evidence that it reduces injuries | Elite, contract pricing |
| **TeamBuildr, TrainHeroic, Bridge** | Programming + questionnaires (+ force-plate sync) | n/a | $10–280/mo |
| **My Jump Lab** | **One phone**, 30+ tests | CMJ r = 0.995 vs force plate; **this is the playbook to copy** | Cheap subscription |
| **Uplift, Ochy, Kinotek, Sency** | Phone-camera entrants | Mostly vendor claims; Kinotek valid for shoulder ROM | $13/mo consumer up to pro |

### Side by side

| | **Ours** | Hardware labs (VALD/Hawkin) | Tracking (Catapult) | AMS (Smartabase/Kitman) | My Jump Lab |
|---|---|---|---|---|---|
| Sports / positions | **10 sports, 36 roles incl. cricket bowling types** | Any | Field sports, cricket | Any | Any |
| Jump height, RSI | Camera flight time (±0.6 cm at 240 fps, synthetic) | Force plate | — | Imports | Camera, validated |
| CMJ phase metrics (eccentric, RFD, impulse) | **No** | Yes | — | Imports | No |
| Sprint 10 m, 5-0-5 COD | Camera, cone taps | Timing gates | GPS speed | Imports | Camera, validated |
| Nordic | Break angle (camera) | **Force in newtons** | — | Imports | Break angle, validated |
| Asymmetry | Single-leg jump gap, 3D Lab, LSI | Force-plate asymmetry | — | Imports | Jump gap |
| Bar speed | Camera VBT, e1RM, velocity loss | GymAware transducer | — | Imports | Camera |
| 3D biomechanics | **2–4 phone 3D Lab** incl. bowling elbow vs 15° rule | HumanTrak (depth camera) | — | — | — |
| Load / readiness | **Hooper, sRPE, monotony, ACWR (hedged), Apple Health/Health Connect HRV with 14-night baseline** | — | PlayerLoad, distance | Wellness forms, alerts | — |
| Cricket bowling workload | Weekly balls by age (manual) | — | **Automatic delivery count** | Imports | — |
| Periodisation | **Season plan, blocks, match-week MD-4…MD-1, deloads** | — | — | Some | — |
| Coach dashboard | Squad 3D Lab tests, mean ± SD, outliers, CSV | VALD Hub, norms | Catapult cloud | **Full** | Limited |
| Validation | **Synthetic only** | Peer-reviewed | Peer-reviewed | n/a | Peer-reviewed |
| Price | Inside one app | $$$$ | $$–$$$$ | $$$$ | $ |

**Where we're ahead:** one app combining tests, a 3D lab, periodisation, readiness and a coach. Cricket depth (bowling action
types, front-knee and elbow checks). Price. No incumbent does all of this on a phone.

**Where we're behind:** trust. Every test is validated on synthetic data only. Professional coaches trust VALD and
My Jump because of published validity papers, published minimal detectable change, and big normative databases.

### What's missing, ranked

| # | Gap | Fix |
|---|---|---|
| 1 | **No real-person validation** | Copy My Jump: one concurrent-validity study per test (jump vs force plate or jump mat, sprint/5-0-5 vs timing gates, Nordic vs 2D video), with ICC, Bland-Altman and MDC. Then show "real change" only when a result beats the MDC. A UAE university sports lab or a cricket academy with gates is the cheapest route. |
| 2 | **Coach dashboard doesn't show readiness, load, ACWR, jumps, VBT or combine** | Sync these summaries (not raw health data) to the coach squad view, with alerts: readiness drop, load spike, jump-height dip beyond MDC. This is what an AMS sells. |
| 3 | **No automatic cricket bowling workload** | Count deliveries per session (manual tap now, Apple Watch motion later), with ECB 2025 junior spell/day caps (U11 4/8 … 18–19 7/18) and the Cricket Australia "easy week every 4" rule. Warn at the >39 overs/week lumbar-stress threshold (Loughborough). |
| 4 | **No norms** | Build anonymised sport/position/age norms from consenting users once the tests are validated. Until then, show own-baseline change only. |
| 5 | **No injury surveillance log** | A simple injury log per athlete (date, area, mechanism, days lost) feeding the rehab area and the coach view. Kitman's core product. |
| 6 | **No force or isometric strength** | Can't be done credibly with a phone. Offer imports: CSV from VALD/Hawkin, or entered values from a club's handheld dynamometer (rehab's clinician dynamometer field already exists). |
| 7 | **No 0–10 m acceleration split or COD deficit** | Both come cheaply from the existing sprint and 5-0-5 video taps. |
| 8 | **Asymmetry from video is unproven** | Keep it as "about"; don't flag injury risk from it until it's validated. |
| 9 | **No athlete PDF report** | Reuse the rehab report layout. |
| 10 | **Youth and masters rules** | The accuracy audit flags missing age-specific S&C limits; cricket caps (#3) are the first. |

---

## Suggested order of work

1. **Rehab red flags + under-18 gate + discharge screen** (Part 1 #4): software only, and the clinic test needs it.
2. **Rehab push reminders** and the phase-1 stall fix (#7, #10).
3. **Coach dashboard: readiness, load, jumps, combine + alerts** (Part 2 #2).
4. **Cricket bowling workload** with ECB/CA caps (Part 2 #3).
5. **Acceleration split, COD deficit, athlete PDF** (Part 2 #7, #9).
6. **Exercise videos**: needs QK filming.
7. **Validation studies**: rehab ROM (waiting on ethics approval) and athlete tests (needs a lab with gates or plates). These are what turn both areas from "well built" into "trusted".

Items 1–5 can be built now. Items 6–7 need QK's time or partners.
