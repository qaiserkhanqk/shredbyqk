# Where Shred stands against its rivals: 10 December 2026

**For:** QK. Plain English, no code knowledge needed.
**Code checked:** `claude/integrate` at `734a827` (cache v213), plus the sim100 test report on `claude/fx-sim100`.
**Replaces:** the 30 November comparison (`docs/competitor-comparison-2026-11-30.md`). The earlier files stay as the
record.

**How to read this.**
- Competitor facts come from public pages, press and App Store listings. Nobody installed their apps for this. Every
  claim has a link in the Sources list at the end.
- "Shred has it" means the code is in `claude/integrate` and passes computer tests. **It does not mean it works on a
  phone or for a real person.** None of the features merged on 9–10 December has been tried on your iPhone yet.
- Nothing here is a measured accuracy figure unless it says so. Where a number wasn't found, it says "not found".
- "Unproven" means: not on the App Store, no real users, not tried on a device, or still waiting for your sign-off.

---

## 1. Verdict in one paragraph

On paper, Shred now does something no rival does: one daily "brain" reads blood results, the cycle, the watch, mood,
food, training, camera checks and rehab, decides today's plan in a fixed safety order, and lets a real coach (you)
lock or override it. Add 692 Pakistani dishes, Urdu and Roman Urdu voice, Ramadan, and coach-approved Performance Lab
reports, and the design is ahead of every app we compared for a Pakistani or Gulf client who wants a coach. **In
practice Shred is still behind everyone**, because it is not on the App Store, the server is off (so the coach link,
AI chat, push and backup don't work), nothing from the last two days has run on a phone, almost every threshold is
waiting for your sign-off, and the 100-person simulation found four high-severity logic bugs. The moat is real but
unproven. The next jump comes from fixing the four bugs, a phone test, switching the server on and getting a small
group of real clients onto a TestFlight build, not from more features.

---

## 2. Scorecard by area

**Ahead / Level / Behind** compares Shred with the **best rival in that area**, not with the average. Where the design
is ahead but it is unproven, the row says so.

| # | Area | Best rival in this area | Shred vs best | Why (one line each) |
|---|---|---|---|---|
| 1 | Training programming | Future (human-written plans); Fitbod (auto-progression) | **Level, unproven** | Sport, position and level plans (cricket, MMA, squash, hockey, running, Hyrox-style, hybrid), season planner, now a hybrid run + gym week. Future has a real coach today; Fitbod has years of logged sets. Your sign-off on volumes is pending. |
| 2 | Form and camera | Kemtai / Hinge TrueMotion (clinic use); My Jump Lab (published accuracy) | **Behind on trust, ahead on breadth** | Live ARKit 3D tracking, server 3D (SAM 3D Body + OpenSim) for the lab, and "weak links" that add corrective exercises automatically. Nobody else turns a noticed fault into a plan change. But no accuracy has been measured against lab equipment. |
| 3 | Nutrition: logging, accuracy, local foods | MyFitnessPal (database), MacroFactor (adaptive targets) | **Ahead on local food, behind on breadth and proof** | 692 dishes with oil and "who cooked it"; Urdu, Roman Urdu and English voice that is built never to log a wrong food (10 Dec baseline: 0 wrong on 86 test phrases). MFP has ~20 million items; MacroFactor's calorie model is stronger and weekly. Portion accuracy is unmeasured. Photo logging needs the server. |
| 4 | Recovery and wearables | WHOOP, Oura | **Behind** | Shred reads Apple Health (HRV, resting HR, wrist temperature, sleep) and the illness rule now works for men too. No 24/7 sensor of its own, no Garmin or Watch app, Android on hold. |
| 5 | Bloods | Function Health, InsideTracker, WHOOP Advanced Labs | **Behind on service, ahead on what results do** | Shred reads lab PDFs (up to 60 pages, about 60 tests) and the results change food, training and supplement cards every day. Rivals sell the test itself, with clinicians. Shred can't order a test, and its ranges need clinical sign-off. |
| 6 | Cycle and women's health | Natural Cycles (FDA-cleared), Flo (scale) | **Level: ahead on honesty and training link, behind on regulation and scale** | Status rules for pill, coil, pregnancy, postpartum, perimenopause, PMOS (LH never used), an ovulation evidence ladder (strong / medium / weak / none), free and encrypted on the phone. Natural Cycles has six FDA clearances; Flo has hundreds of millions of users and Google's backing. |
| 7 | Mind | Headspace, Calm | **Behind** | Daily mood check-in, patterns, low-mood care card with crisis numbers, Qur'an and Sukoon. No content library. |
| 8 | Skin and hair | Perfect Corp / YouCam | **Behind** | Personal skin routine, ingredient and clash checker, hair comb count, linked to cycle, food and bloods. Never tried on a real face or scalp. Must stay cosmetic. |
| 9 | Coach tools | Everfit, HubFit, Trainerize | **Behind** | Shred's coach view is unusual (daily brain decisions, bloods status, Performance Lab "Approve & send", corrective edits), but the server is off, there are no payments, no intake form or waiver, and no exercise videos. |
| 10 | AI coaching | WHOOP Coach; Fitbit's Gemini coach; MyFitnessPal AI Coach | **Level on paper, behind in use** | The daily brain runs on the phone with no AI call, gives a reason with real numbers for every change and has an Undo: easier to trust than a chatbot. Muhammad chat and AI food photos need the server. MFP's AI coach isn't offered in the UAE or Pakistan. |
| 11 | Personalisation depth | WHOOP (signals), Future (human) | **Ahead on paper** | No rival combines blood results, cycle status, HRV, mood, weak links, rehab and coach locks in one priority order. The sim found places where two parts disagree (bugs B1, B2, B14 below). |
| 12 | Localisation | WHOOP (Arabic app since Oct 2026) | **Ahead for Pakistan, behind for Arabic speakers** | Urdu ("aap"), Roman Urdu, Pakistani regional dishes, restaurants in Karachi, Lahore, Islamabad and Dubai, Ramadan timing, Qur'an. Some Emirati dishes (machboos, harees, luqaimat). Screens are English only; WHOOP now has full Arabic. |
| 13 | Price | WHOOP AED 699–1,379/yr; MFP AED 184.99/yr; Fitbod AED 309.99–399.99/yr | **Not scorable** | Shred has no price yet. It needs no hardware, which is cheaper than WHOOP or Oura. |
| 14 | Privacy | Apple Health | **Ahead in design, unproven** | Everything is worked out on the phone, cycle data is encrypted, camera video stays on the phone (the server 3D lab is opt-in upload). The privacy policy still has blanks, and the server rules have never run on a real database. |
| 15 | Polish and reliability | Hevy, MacroFactor | **Behind** | 6,589 unit checks pass and the sim ran 241,395 checks with no crash. But four high-severity logic bugs (below), no crash reporting, and nothing from this round has run on an iPhone. |
| 16 | Distribution and trust | MyFitnessPal, Flo, WHOOP | **Far behind** | Not on the App Store, no reviews, no final name, no clinical sign-off, no published accuracy. |

**Count:** ahead in 3 areas on paper (local food, personalisation, privacy design), level in 3, behind in 9, one not
scorable. That is the honest picture for an unreleased app.

### Rival by rival (one line each)

| Rival | What it's best at | Where Shred is ahead | Where Shred is behind |
|---|---|---|---|
| **Everfit** (new to this comparison) | Coach platform; AI workout builder; AI reply credits | Camera, food, rehab, cycle and bloods built in | Working server, payments, videos, real coaches using it |
| **HubFit** | Coach platform with intake forms, check-ins, Stripe | Same as Everfit | Intake form, PAR-Q, waiver, payments, check-in rhythm per client |
| **MacroFactor** | Adaptive calories, weekly check-in | Desi food, coaching, rehab, cycle, bloods in one app | Calorie model, weekly rhythm, polish |
| **MyFitnessPal** | Food database; AI coach (not in UAE/PK) | Pakistani dishes, oil, Urdu voice; barcode not paywalled | Packaged-food breadth, photo logging live, scale |
| **Fitbod** | Auto-progressed strength | Sport plans, camera checks, food | Years of real logs; polish |
| **Future** | Human coach (from US$99/month, US) | Price, food, local fit; you are local | A coach link that works today |
| **WHOOP** | 24/7 recovery; labs in UAE; Arabic | Training and food depth; no strap needed | Sensor data, labs service, Arabic, brand |
| **Oura** | Sleep and readiness; Health Radar (UAE from June 2026) | Same as WHOOP | Sensor data, lab uploads, scale |
| **Flo** | Cycle tracking at scale; Google partnership | Free, encrypted, honest ranges, PMOS handling, training link | Scale, Fitbit data, polish |
| **Natural Cycles** | FDA-cleared birth control and perimenopause | Training link, free | Regulation, temperature method, evidence |
| **Function Health** | 100+ blood tests a year with clinicians; US$365/yr | Results change daily training and food | Lab service, clinicians, imaging |
| **InsideTracker** | Blood + DNA + wearables plans | Same as Function | Lab service, published user data study |
| **MYiOX Health** (UAE) | Blood, genetics and more in one UAE platform | Training, food and coaching; launch status unknown | Clinical partners (M42 / American Hospital Dubai links), funding |
| **Hinge / Sword** | Regulated, clinician-led rehab (US) | Published progression rules, red-flag depth | Regulation, physios, trials |
| **Headspace / Calm** | Meditation content | Mood linked to training; Qur'an | Content, polish |
| **Kemtai / My Jump Lab / VALD** | Camera rehab (FDA-listed); validated phone jump tests; force plates | One app, coach dashboard, cricket depth, price | Published accuracy |
| **Local desi apps** (Jawan, RotiCal, PakFit) | Small desi calorie or fitness apps | Depth: training, rehab, bloods, cycle, coach | They are already on the store |

---

## 3. The top 5 strong points (the real moat)

1. **One brain, one coach.** The daily brain combines blood results, cycle status, watch data, mood, food, training,
   camera weak links and rehab, in a fixed order (safety > rehab > recovery > bloods > cycle > trend), with at most two
   changes a day, a reason with real numbers, and an Undo. You can lock a day, and you approve Performance Lab reports
   before the athlete sees them. WHOOP has the signals but no coach; Future has a coach but none of these signals;
   Function has bloods but nothing that changes today's session. **This combination is the moat.**
2. **Pakistani and Gulf food, in the way people speak.** 692 dishes (308 regional ones added on 10 Dec), oil and
   cooking style in every estimate, about 2,000 restaurants and carts, Urdu, Roman Urdu and English voice that asks
   "did you mean" instead of logging a wrong food. MyFitnessPal and MacroFactor have nothing like it, and the local
   desi apps we found are calorie counters only.
3. **Safety rules that are tested, not promised.** The 100-person, 3–6-month simulation ran 241,395 checks: no crash,
   no plan increase on a safety day from the brain itself, illness caught in 21 of 21 episodes with no false alarms,
   no dose for under-18s, iron never dosed, pregnancy always paused, no "treat" or "cure" wording. Most consumer apps
   publish nothing like this, and regulators have already acted on rivals (FDA warning to WHOOP in 2025).
4. **Sport-specific coaching with a coach in the loop.** Cricket (including bowling action and the elbow flag kept
   coach-only), football positions, MMA, racket sports, running, Hyrox-style, with auto-corrective exercises and
   coach-approved lab reports. Fitbod and Future are general gym apps; VALD and My Jump Lab are tests without a plan.
5. **Private by design and no hardware needed.** Rules run on the phone, the cycle store is encrypted, camera video
   stays on the phone unless the athlete opts into the server lab, and the brain never calls AI for anyone. Flo's
   history (FTC order, 2025 Meta verdict) shows why this matters to women in the region. No strap or ring to buy.

## 4. The top 5 weak points

1. **Not launched.** No App Store listing, no users, no reviews, no final name, no price, no payments. Builds use a
   free Apple team that expires every 7 days.
2. **The server is off.** The coach link, Muhammad's chat and handover, push alerts, backup, AI food photos and the
   Performance Lab upload all need it. Until then Shred is a strong single-phone app, not a coached service.
3. **Nothing is measured on real people.** Camera angles, jump tests, food portions, lab ranges and every brain
   threshold are marked "needs QK sign-off". The supplement table needs a compliance-checker review. Rivals publish
   accuracy studies (My Jump Lab), hold FDA clearances (Natural Cycles, Kemtai) or have clinicians (Function, Sword).
4. **Reliability risk.** The sim100 report found 4 high, 6 medium and 6 low bugs (summary below). Nothing merged on
   9–10 December has been tried on an iPhone, and there is no crash reporting.
5. **No 24/7 data, no videos, no Arabic, and a lot of app.** No own sensor, no filmed exercise library (every rival
   has one), English-only screens while WHOOP is now in Arabic, and many features for a first-time user to find.
   "Confusing" is the top reason people quit health apps (Kidman et al., JMIR 2024).

### What sim100 found (reliability evidence)

| # | Severity | Bug, in plain words |
|---|---|---|
| B1 | High | Your "harder" override can raise intensity on an illness or recovery day (11 times, 3 people). |
| B2 | High | Eating the app's own weight-loss target trips the "eat enough today" safety rule for people who gave a body-fat figure (322 days, 6 people). |
| B3 | High | Medicines ticked in Today settings don't reach the supplement cards, so someone on blood-pressure medicine still gets a vitamin D dose. |
| B4 | High | Folic acid isn't counted towards its upper limit (1,400 µg against a 1,000 µg limit, no warning). |
| B5–B6 | Medium | Blood results past their retest date keep changing the plan; the monthly report never says a retest is due. |
| B7 | Medium | The banned word "unlock" appears in every report for people without bloods (724 times). |
| B8 | Medium | The vitamin D dose line and the clash line contradict each other. |
| B12 | Medium | The cycle pattern finder reports false patterns (5 in 4 of 43 trackers). |
| B9–B16 | Low | Report length, "1 days" plurals, two wordings that fail the app's own diagnosis guard, one rule that can never fire, two energy-availability formulas that can disagree, a thyroid check that reads the wrong marker name, a stale comment. |

Not checked by the sim: real Apple Health data, camera accuracy, voice, lab-report reading, notifications on a
device, small screens, the coach dashboard against a real database, time zones, Urdu text.

---

## 5. What to improve, ranked (top 10)

Effort: **S** = a day or two, **M** = a week or so, **L** = several weeks or depends on other people.
Type: **Build** = code; **Business** = your time, money, partners or decisions.

| Rank | What | Why it matters | Effort | Type |
|---|---|---|---|---|
| 1 | **Fix the four high sim100 bugs (B1–B4).** B2 needs your call on the low-energy rule for people in a deliberate cut. | They are safety and trust bugs in the feature that is the moat. One wrong supplement dose seen by a client undoes the "tested safety" story. | S | Build (+ your decision on B2) |
| 2 | **Phone test of everything merged on 9–10 Dec** (daily brain, bloods plan, cycle set-up, ARKit live 3D, voice, skin, correctives) on your iPhone, with a short checklist. | Your 9 Dec test showed that passing computer tests is not the same as working on the phone. About half the scorecard rows say "unproven" for this reason alone. | S–M | Business (your time) + Build (fixes) |
| 3 | **Switch the server on** (Supabase, UAE or nearby region), run the database permission tests, then turn on the coach link, push alerts and backup. | Without it there is no coach in the app, and the coach is the moat. It also turns on food photos, Muhammad's chat and the Performance Lab upload. | M | Business (account, region, keys) + Build |
| 4 | **Sign off the rule tables** (brain, bloods, supplements, cycle, weak links, Performance Lab, skin) and run compliance-checker on the supplement and bloods wording. | Every threshold is marked as waiting for you. UAE health-claim rules apply before anyone pays. This is what turns "judgement" into "coach-approved". | M | Business |
| 5 | **Get onto the App Store, starting with a closed TestFlight for about 8 paying clients:** paid developer account, final name, privacy-policy blanks, minimum age, price. Check the UAE child digital safety rules (deadline 1 Jan 2027) for under-18 features. | Distribution and trust is the furthest-behind row. Real clients are the only way to find the problems no simulation finds, and the MVP plan already says the app is for your paying clients first. | L | Business |
| 6 | **Fix the medium sim100 bugs and add crash reporting** (retest-due results, report retest line, "unlock", dose vs clash line, false cycle patterns). | They make the monthly report and blood cards look wrong or contradict themselves, which hurts trust in month one. Crash reporting is needed before any real user. | S–M | Build |
| 7 | **Measure accuracy on real people:** camera range and jumps against clinic equipment (DISC Performance Lab, Mediclinic, Emirates SportsMED are on your list), food portions against weighed plates, voice with your own and clients' voices. | Rivals win trust with published numbers (My Jump Lab, Kemtai, Natural Cycles). Until then every camera and food claim must say "about". | L | Business (clinics, people) + Build (exports are ready) |
| 8 | **A lab partner in the UAE and one in Pakistan**, so a client can book the recommended blood panel from inside the app. | Bloods now drive the plan, but the client has to find a lab alone. WHOOP sells labs in the UAE (about AED 733), Function (US$365/yr) and Oura (US$99 panel, US only) sell the test itself, and MYiOX is building a UAE platform around blood and genetics. Booking inside the app closes the loop. | M–L | Business (partnerships, pricing) |
| 9 | **Film the exercise library**, starting with the 110 rehab moves and the corrective exercises. | Every rival has videos; it is Shred's lowest-scored item and a safety gap for rehab. The weak-links feature adds exercises the client may never have seen. | M–L | Business (your filming) + Build (slots exist) |
| 10 | **Arabic screens and more Emirati dishes.** | WHOOP launched full Arabic in October 2026 with Mubadala backing. For Emirati clients, English-only screens are a reason to pick WHOOP. Urdu and Pakistani food stay the lead; Arabic protects the UAE side. | L | Build (+ translation review) |

**Not recommended now:** more new feature areas before items 1–5 are done; showing the DNA slot (keep it hidden until a
lab partner and consent wording exist); any accuracy, "validated" or "clinically proven" wording; a trial that quietly
becomes a yearly charge (Apple pulled Cal AI over this in April 2026).

---

## 6. What changed since the 30 November comparison

### Shred: new since 30 Nov (all merged into `claude/integrate`; none tried on a phone unless stated)

| Area | What landed |
|---|---|
| Daily brain and monthly report | One decision a day from every signal, in a fixed priority order; "Your patterns"; monthly report with share image; coach view and coach lock. Wrist temperature from Apple Health now reaches it; illness check works for everyone. |
| Bloods drive the plan | Lab PDF reader (up to 60 pages, about 60 tests, sample dates, trends); results change food, training and recovery; retest dates; weekly blood-test reminders; "what to test" lists for men and women; supplement cards from results, food first, never iron or hormones, clash checker. |
| Hormones and cycle | "Your cycle" set-up (contraception, pregnancy, postpartum, perimenopause, PMOS, thyroid); PMOS rename with LH never used as evidence; ovulation evidence ladder from temperature, PdG strips and lab progesterone; LH-unreliable check; irregular-periods card that flags the coach without cycle details. |
| Camera | Live ARKit 3D body tracking with a standard fallback; Apple 3D pose for the lab; server 3D (SAM 3D Body + OpenSim) for the Performance Lab, opt-in; side-on tracking fixes. |
| Performance Lab | Auto-drafted findings, programme and retest date; nothing reaches the athlete until you tap "Approve & send"; bowling-arm flag stays coach-only. |
| Auto-correctives | Faults seen on 2+ sets in 28 days add up to 3 corrective exercises from the next session, with Undo and re-checks. |
| Skin and hair | Personal skin routine from questions and the skin check, ingredient and clash checker, halal opt-in; hair profile, comb count and care plan. Cosmetic only. |
| Food and voice | 308 Pakistani regional dishes (384 → 692), 211 new spellings, 1,063 known mishearings; English voice that never logs a wrong food; Claude Sonnet for food photos (server, consent, adults only). |
| Rehab and athletes | Test-first rehab, red-flag additions, outcome scores, physio share, reminders, arthritis programmes with flare days; running, Hyrox-style and hybrid plans with GPS recording and privacy zones; coach dashboard shows readiness, load, jumps and alerts. |
| Mind and other | Daily mood check-in and care card; Qur'an whole-surah playback with Urdu; lock-screen rest timer; Apple Health writes weight and meals; privacy policy page (with blanks). |
| DNA | A slot behind an off switch: trait tendencies only, never disease genes, lowest weight, never changes the plan alone. Hidden ("Coming soon"). |
| Testing | sim100: 100 synthetic people, 13,293 simulated days, 241,395 checks, 16 bugs found (above). |

### The 30 Nov gap list, revisited

| 30 Nov gap | Status on 10 Dec |
|---|---|
| Intake form, PAR-Q, waiver (HubFit) | No change found. Still a gap. |
| Coach sees progress photos and measurements | No change found. Photos stay on the phone by design. |
| Check-in rhythm set per client / weekly check-in day | No change found in the docs read; the nutrition research (5 Dec) proposed a weekly check-in but it is not confirmed as built. |
| Payments and packages | Still none. |
| Missed-check-in ladder | Server alerts are designed but need the server. |
| Packaged-food breadth | Unchanged (Open Food Facts plus fallback). |
| Forces and joint loads (OpenCap) | Still not claimed. The server lab uses OpenSim for joint angles only. |
| Anonymous mode (Flo) | Less needed: no account is required. |

### Competitors: what changed in 2026 (as found on 10 Dec)

- **WHOOP:** full Arabic app (October 2026) as part of the Mubadala deal, with a UAE office and more Advanced Labs;
  no new device or UAE price in that release. Partnered with Natural Cycles (August 2026).
- **Oura:** Ring 5 from US$399 plus US$69.99/yr; Health Radar (blood-pressure signals, night breathing) rolling out
  in the US, India and **the UAE** from June 2026; US$99 blood panel (US only); lab PDF uploads from any provider.
- **Function Health:** membership down to US$365/yr; family plan (US$340 per adult); supplement suggestions in action
  plans after buying SuppCo; specialist booking; MRI add-on. US only.
- **InsideTracker:** new AI platform for brands and a "source-agnostic" blood data feature (2026). Price reported at a
  US$489 starter bundle, but that figure comes from a rival's comparison page; another rival says US$699.
- **MYiOX Health (10X Health / 10XREVIV, Abu Dhabi):** described as combining genetics, blood, physical assessment,
  metabolic data, microbiome, environment and urine, with MYiOX Pro for clinicians. A 15 Oct 2026 article said it was
  "due to launch in October" in the UAE and UK; **we found no confirmation that it has launched**, and the article does
  not mention wearables. An MoU covers possible use at American Hospital Dubai. Treat the launch date as unconfirmed.
- **Everfit:** pushing towards one AI platform for coaches (July 2026); AI replies on paid credits; free tier for a few
  clients (third-party source).
- **MyFitnessPal:** bought Cal AI (March 2026); AI Coach (June 2026) for Premium in the US, UK, Canada, Australia and
  New Zealand only; meal planning in a US$99.99 Premium+ tier.
- **MacroFactor:** July 2026 update added AI plate logging in its workouts app and better recipe AI. No November update
  found.
- **Fitbod:** a chat coach is announced but not dated; no form checking found.
- **Flo:** Google invested (October 2026); Fitbit data to improve predictions; perimenopause tools for Premium.
- **Natural Cycles:** sixth FDA clearance (July 2026 letter) for a new birth-control algorithm; perimenopause mode.
- **Local:** small desi calorie apps exist (Jawan from Sialkot, RotiCal, Desi Fitness) and PakFit says it has served
  30,000+ clients since 2018. None we found combines food with training, rehab, bloods or a coach.

**Not found:** WHOOP's exact AED price per tier; Natural Cycles' current price; any rival with Pakistani pricing or a
Pakistan-specific launch; any WHOOP or Flo change dated December 2026; MYiOX's actual launch date.

---

## 7. Sources

Shred (this repo): `docs/brain-rules.md`, `docs/bloods-rules.md`, `docs/cycle-logic.md`, `docs/weaklinks-rules.md`,
`docs/perflab-rules.md`, `docs/skin-routines-sources.md`, `docs/voice-android-biasing.md`,
`docs/research/pk-regional-foods-2026-12-10.md`, `docs/test-reports/sim100-2026-12-10.md` (branch
`claude/fx-sim100`), `docs/codex-review/STATUS.md`, `git log` of `claude/integrate` since 2026-11-30.

Earlier comparisons: `docs/COMPETITORS-AND-MVP.md`, `docs/competitor-comparison-2026-11-27.md`,
`docs/competitor-comparison-2026-11-30.md`, `docs/competitor-gaps.md`, `docs/competitor-research-2026-11-27.md`,
`docs/research/competitors-2026-12-03.md`, `docs/research/competitors-hubfit-macrofactor-mfp-2026-11-30.md`,
`docs/research/competitors-opencap-flo-2026-11-30.md`, `docs/research/nutrition-compare-2026-12-05.md`,
`docs/flo-comparison.md`, `docs/comparison-natural-cycles.md`,
`docs/rehab-and-performance-comparison-2026-12-06.md`, `docs/design-comparison-marquette.md`. Their own source links
(WHOOP, Strava, Clue, Fitbod, Future, TrainingPeaks, Hinge, Sword, Headspace, Wysa, Calm, Cal AI, HubFit, MacroFactor,
MyFitnessPal, OpenCap, Flo, Natural Cycles, VALD, My Jump Lab, Kemtai) are listed there.

New web sources (accessed 10 Dec 2026):
- WHOOP Arabic launch: https://www.wam.ae/en/article/17h27g1-whoop-launches-arabic-deepening-commitment-gcc ;
  https://www.thenationalnews.com/future/technology/2026/10/13/whoop-update-arabic-will-ahmed/ ;
  https://www.mubadala.com/en/news/mubadala-partners-with-whoop-to-strengthen-preventative-health-and-research-capabilities-in-the-uae ;
  https://www.khaleejtimes.com/lifestyle/health/whoop-gulf-membership-surges-abu-dhabi-clinical-research-deal-deepens
- Oura Ring 5, Health Radar, Health Panels: https://techcrunch.com/2026/05/28/oura-unveils-its-ring-5-with-a-thinner-lighter-design-starting-at-399/ ;
  https://macrumors.com/2026/05/28/oura-ring-5-unveiled-with-smaller-design/ ;
  https://www.androidcentral.com/wearables/oura-ring/oura-ring-users-can-now-access-over-50-blood-biomarkers-for-usd99 ;
  https://ouraring.com/blog/health-panels/
- Function Health: https://www.functionhealth.com/article/function365 ;
  https://nutraingredients.com/Article/2026/11/19/function-expands-membership-with-supplement-recommendations-specialist-referrals/ ;
  https://hauteliving.com/2026/11/function-health-family-plan/804227/
- InsideTracker: https://insider.fitt.co/press-release/insidetracker-unveils-source-agnostic-blood-data-processing-across-nearly-120-biomarkers/ ;
  https://insider.fitt.co/press-release/insidetracker-unveils-new-ai-platform-empowering-wellness-brands-to-deliver-hyper-personalized-health-guidance-at-scale/ ;
  price (rival-sourced): https://superpower.com/biomarker-testing-companies/superpower-vs-insidetracker/pricing-and-testing-model ;
  https://mitohealth.com/alternate/mitohealth-vs-insidetracker
- MYiOX Health / 10XREVIV: https://gulfbusiness.com/en/2026/lists/meet-the-30-companies-shaping-the-gulfs-future/10x-health ;
  https://m42.ae/media-resources/news/m42-announces-strategic-partnership-with-10x-health-and-reviv-global-to-launch-10xreviv-in-abu-dhabi/ ;
  https://www.khaleejtimes.com/health/american-hospital-dubai-and-10xreviv-partner-to-advance-preventive-healthcare
- Everfit: https://www.businesswire.com/news/home/20260715109376/en/ ; https://everfit.io/llms.txt ;
  https://www.usagepricing.com/blueprint/everfit
- MyFitnessPal: https://9to5mac.com/2026/06/16/myfitnesspal-adds-ai-powered-coach-for-personalized-nutrition-guidance/ ;
  https://insider.fitt.co/myfitnesspal-acquires-rival-food-tracker-cal-ai/ ;
  https://news.bloomberglaw.com/private-equity/myfitnesspal-to-offer-ai-meal-plans-after-quietly-buying-startup
- MacroFactor: https://macrofactor.com/mm-july-2026/
- Fitbod: https://techradar.com/health-fitness/fitness-apps/its-no-longer-enough-for-an-app-to-tell-you-what-to-do-people-want-to-know-why-fitness-app-fitbods-founder-on-the-reason-behind-the-ai-fitness-boom ;
  https://www.sensai.fit/blog/fitbod-review-2026
- Flo and Google: https://blog.google/products-and-platforms/products/google-health/commitment-womens-health-flo-health-partnership/ ;
  https://www.mobihealthnews.com/news/google-expands-health-tracking-partners-flo-health ;
  https://thenextweb.com/news/flo-health-perimenopause-tools-awareness-gap
- Natural Cycles: https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID=K253694 ;
  https://insider.fitt.co/press-release/natural-cycles-receives-sixth-fda-clearance-for-next-generation-fertility-algorithm/ ;
  https://www.naturalcycles.com/perimenopause
- Local desi apps: https://play.google.com/store/apps/details?id=com.app.jawan ; https://apps.apple.com/app/id6749145284 ;
  https://apps.apple.com/hn/app/desi-fitness/id1587960634 ; https://apps.apple.com/om/app/pakfit/id1661066721
- Why people quit health apps: Kidman et al., JMIR 2024, https://pmc.ncbi.nlm.nih.gov/articles/PMC11694054/
