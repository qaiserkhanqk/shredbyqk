# Specialist comparison and monthly running costs, 12 December 2026

For QK. Written for Step 5 of the QK Intelligence brief ("Compare against specialists and improve the app", and the
cost paragraph after it). This is a desk study: it reads vendors' own pages and Shred's code. It changes no code.

## Read this first: what kind of evidence this is

| Kind of evidence | What it means in this document |
|---|---|
| **Hands-on findings** | **None.** We had no access: no accounts, no subscriptions, no devices (no WHOOP strap, Oura ring, NC° Band, iPhone pair for OpenCap), no prescriptions (Kaia), no blood tests (InsideTracker). Nothing in a specialist's app was opened or tried. |
| **Documented capabilities** | What the vendor's own website, help centre or App Store listing says, with the address and the date it was read (all on 12 Dec 2026). These are the vendor's claims. They are not checked. |
| **Unavailable access** | Listed for every specialist: hardware, prescription, region or subscription we did not have. |
| **Unknown results** | Task completion, time, taps, clarity, error recovery and accessibility for every specialist are **"unknown — needs hands-on test"**, unless a primary source documents them. None of the sources below gives tap counts or task times. |

Rules kept:

- No scores, no ranks, no "winner". An untested specialist is never marked as failing.
- Where a vendor page would not load, it says so (see "Sources that failed to load" at the end), and the claim is
  either taken from another page by the same vendor or left out.
- The brief also asks for a comparison with "the previous Claude version" of Shred on the same fictional person and task,
  with time and taps. That needs both builds running on a phone. It was **not done here**; it is listed under Next steps.
- Shred's side is what the code does, with file paths. "Tested" means a repository test exists; it does not mean real
  users, real devices or clinical validation.

---

# Part 1. Specialist comparison

Same fictional person for every row: an adult woman in Dubai, iPhone, no wearable, no lab subscription, trains 3–4 days
a week, Urdu–English speaker. This matters because several specialists are not available, or only partly available, to
her (see "Availability for this person").

## 1. Daily training decision — WHOOP and Oura

**What the vendors say**

- WHOOP (App Store UK listing, https://apps.apple.com/gb/app/whoop/id933944389, read 12 Dec 2026): a daily Recovery
  score "on a scale of 1 to 99%" from heart rate variability, resting heart rate, sleep and respiratory rate; a Strain
  target from 0 to 21 set by Recovery; a morning Sleep score; WHOOP Coach, a generative-AI assistant using the wearer's
  data. "The WHOOP app requires a WHOOP wearable." Membership price is not stated on the listing (one-month free trial
  only). Age rating 13+. whoop.com itself refused the request (HTTP 403).
- Oura Readiness (support article, https://support.ouraring.com/hc/en-us/articles/360025589793-Readiness-Score, read
  12 Dec 2026): contributors grouped as recovery (HRV balance, resting heart rate, time in recovery), sleep, and body
  balance (temperature, respiratory rate, night breathing). Some contributors need about 14 nights to build a baseline,
  but the score is calculated from day one with whatever is available. Bands: 85–100 Optimal, 70–84 Good, 60–69 Fair,
  0–59 Pay attention; below 70 suggests prioritising rest. It tells people to look for patterns rather than react to one
  night. Needs Gen3 ring or later and a membership.
- Oura membership (https://ouraring.com/membership, read 12 Dec 2026): US$5.99 a month or US$69.99 a year (US prices;
  other regions differ); ring required; includes Oura Advisor (AI).

**Availability for this person:** both need hardware she does not own. Ring and strap prices were not read.

**What Shred does**

- One next step on Today, chosen in order (rehab check, recovery day, wind-down, rehab session, workout, lighter workout,
  rest): `js/today.js` (`nextStep`).
- Daily adjustments from readiness, Ramadan and a cycle lighter day, each with a one-line "why" using real numbers, the
  rule id and an Undo: `js/brain-today.js` (header comment and `whyOf`); applied through `todayAdjust` in `js/app.js`.
  Coach overrides are shown as such ("Your coach set today's session").
- Phone-only heart rate and HRV spot checks (Body check): `js/hr.js`, `js/vitals.js` (SCIENCE.md §12).
- Optional HealthKit / Health Connect input: `js/health.js`, `js/healthsync.js`.
- A learning model in shadow mode (suggestions off), rebuilt from stored days; silence is never counted as a miss:
  `js/personal-model.js`, tests `tests/learning-a1-a6.test.mjs`.

**Where the specialists are ahead (documented, not tested):** continuous overnight measurement without the person doing
anything; published contributor lists and baseline periods (Oura); years of in-market use. A phone spot check is not
the same measurement as overnight HRV.

**What Shred should copy or fix:** show, like Oura, which inputs were used today and which are still "building a
baseline", and say so when a day's advice rests on fewer inputs. Keep the "look at the trend, not one night" message.
Shred's advantage to keep: no hardware needed, and the "why + Undo" on each change.

## 2. Meal correction and missing records — MacroFactor

**What the vendor says**

- Help article "How do MacroFactor's coaching algorithms deal with partially logged days?"
  (https://help.macrofactorapp.com/en/articles/29-how-do-macrofactors-coaching-algorithms-deal-with-partially-logged-days,
  read 12 Dec 2026): blank days are handled well; partially logged days are the main cause of "very inappropriate
  calorie recommendations". Fixes offered: delete the partial day, quick-edit a whole-day estimate (about ±30% is
  tolerable), quick-add an estimate for the missing meal (recommended), move the expenditure start date, or let a
  "partial logging" module in the weekly check-in flag suspect days so they are ignored.
- App Store listing (https://apps.apple.com/gb/app/id1553503471, read 12 Dec 2026): logging by AI photo, description,
  speech-to-text, barcode and label scanner; "Fastest macro tracker on the market" (vendor claim, no timing given);
  adaptive expenditure from food and weight logs; US$11.99 a month / US$71.99 a year (listing text).
  macrofactor.com home page gave no detail on these points.

**What Shred does**

- Photo, voice, text and repeat-meal logging: `js/food.js`, `js/foodphoto.js` (photo shrunk to 640 px, hashed so the
  same photo is not sent twice), `js/foodquick.js` (meals rebuilt with the client's own portions), `js/foodmemory.js`,
  `js/voicecloud.js` (server transcription for mixed Urdu–English).
- "I didn't log everything this day (leave it out of my averages)" with an undo toast: `js/food.js` (around lines 233
  and 890).
- "No food logged on N days" in the weekly summary: `js/weekly-summary.js`.
- Weekly calorie/step changes driven by the weight trend over 2–3 weeks, small steps, safety floor, never "eat less"
  during rehab: `js/adapt.js`.
- Desi dish catalogue of 732 dishes (counted from `js/foodphoto.js` `catalogue()`).

**Where the specialist is ahead (documented):** a written, user-facing explanation of what partial days do to the
numbers; a "quick add an estimate for the missed meal" path; check-in prompts that find suspect days for the person.

**What Shred should copy or fix:** add "add a rough estimate for the meal I missed" next to the incomplete-day tick, and
have the weekly check-in ask about suspiciously low days instead of waiting for the person to tick. Not verified here:
whether every intake-based figure in Shred skips days ticked as incomplete (`js/adapt.js` says it reads the weight
trend; other averages should be checked by a test).

## 3. Workout changes and coach visibility — HubFit (coach platform) and Fitbod (added)

**What the vendors say**

- HubFit home (https://hubfit.com/, read 12 Dec 2026): coach-built workouts with supersets, circuits, intervals, AMRAP;
  branded client app on iOS and Android; daily to monthly check-ins reviewed in an inbox; habit tracking.
- HubFit pricing (https://hubfit.com/pricing, read 12 Dec 2026): Free (2 clients), Plus $49/month (50), Pro $89/month
  (100), Ultra from $139/month, up to $489/month for 500 clients; branded app on Pro and Ultra; Zapier, API and webhooks
  on Ultra only. Annual billing at least 20% off.
- Fitbod (added because HubFit is a coach tool and the brief's "workout changes" also covers self-adjusting plans)
  (App Store UK, https://apps.apple.com/gb/app/fitbod-gym-fitness-planner/id1041517543, read 12 Dec 2026): workouts
  built for the person's equipment and level; "Adaptive AI learns from your edits"; exercise swaps; video walkthroughs;
  Apple Watch; £14.99 a month or £99.99 a year. The listing does not say whether session length can be changed
  mid-workout. fitbod.me refused the request (HTTP 403).

**What Shred does**

- Mid-session "Short on time?" (10/15/20/30 minutes left): finished sets stay, the first two lifts keep their sets,
  extras are trimmed from the end, "Back to the full workout" undoes it: `js/sessioncap.js` (`fitRest`), `js/app.js`;
  tests `tests/fitrest.test.mjs`, `tests/fitrest-ui.cjs`.
- "Not training today?" (Another day / Skipping today / Undo) and the evening "Did you train today?": feeds the learning
  model; see the ledger rows for `plan-answer` and `trainask` tests.
- Next-weight choice: `js/progression.js`.
- Coach dashboard `coach.html` with an allowlist of what syncs (`js/sync.js`, `forSync`); leakage audit with six fixes
  and `tests/coach-privacy.test.mjs`; coach plans and programmes in `supabase/schema.sql` (`coach_plans`,
  `coach_programs`, `coach_correctives`).

**Where the specialists are ahead (documented):** HubFit is a complete coaching business tool (payments, packages,
scheduled check-ins, automations, branded app). Fitbod has a long-running self-adjusting planner with exercise videos and
Watch support.

**What Shred should copy or fix:** a scheduled check-in inbox for QK (one place showing who answered and who did not);
a visible log for the coach of plan changes the client made ("cut to 20 minutes", "moved to Thursday") without the
private reasons. Shred's strength to keep: per-field privacy control over what the coach sees, which neither vendor page
describes in comparable detail.

## 4. Lab follow-up — InsideTracker

**What the vendor says**

- Support article "Where and what products can I test with InsideTracker?"
  (https://support.insidetracker.com/en-US/where-and-what-products-can-i-test-with-insidetracker-288949, read 12 Dec
  2026): blood tests in the US (lab or mobile draw) and Canada (mobile draw only). In other countries, a membership that
  lets people upload blood results from their doctor.
- Prices and retest timing came only from search snippets of InsideTracker's own articles and competitor pages; the
  store page returned HTTP 429. **Prices are therefore not stated here.** The home page and /tour page loaded but gave no
  detail.

**Availability for this person:** in the UAE, upload only (per the support article).

**What Shred does**

- Upload and rules: `js/bloods-rules.js` (ferritin "optimal" 50 traced at lines 67–68), `js/bloodsplan.js`,
  `js/bloods-ui.js`, `js/bloods-tests.js`; retest wording appears in these files.
- The two-client ferritin proof: a versioned register of what a result may and may not be linked to (6 entries, each
  `reviewer: 'pending'`, expiry 30 Jun 2027), Today card and "How this connects" panel, editable doctor summary;
  correcting the value removes every link at once: `js/connections.js`, `js/connections-ui.js`; tests
  `tests/ferritin-two-clients.test.mjs` (30/30 per the ledger), `tests/ferritin-ui.cjs`.
- Low ferritin alone no longer lightens training or changes meals; a lighter day is the person's choice after reporting
  tiredness.

**Where the specialist is ahead (documented):** in the US and Canada it arranges the blood draw itself. Its evidence
base and biomarker range could not be read from its own pages today.

**What Shred should copy or fix:** a dated "recheck" reminder that the person sets with her doctor, shown on Today when
due. The register's wording still needs the clinical review that is pending (`docs/review/clinical-review-request.md`).

## 5. Cycle functions — Natural Cycles

**What the vendor says**

- Home page (https://www.naturalcycles.com/, read 12 Dec 2026): birth control, pregnancy planning, perimenopause;
  temperature from the NC° Band, Oura, Garmin, WHOOP or selected Apple Watch models; "FDA-cleared" since 2018; 98%
  effective with perfect use, 93% with typical use (vendor figures).
- App Store UK (https://apps.apple.com/gb/app/natural-cycles-birth-control/id765535549, read 12 Dec 2026): "a medical
  device"; birth-control authorisation covers the US, Canada, UK, EU/EEA, Australia, Singapore, Brazil and South Korea,
  and "Outside these regions, the app is intended for fertility monitoring only"; for women aged 18 and over; £12.99 a
  month or £89.99 a year.

**Availability for this person:** the UAE is not in the listed regions, so on the vendor's own words she would get
fertility monitoring only, not contraception. A temperature source is required.

**What Shred does**

- Cycle module `js/cycle/` (prediction `predict.js`, temperature adjustment `adjust.js`, flags, summaries). Heads-up
  only; automatic lighter training is off (`CYCLE_AUTO_LIGHTER=false`).
- The temperature adjustment says plainly it is a research feature tested only on synthetic data and "not for
  contraception", and is not used in pregnancy, after a birth or with hormonal contraception (`js/cycle/adjust.js`
  lines 10–39).
- Measured on the synthetic cohort only (`node tools/cycle-eval.mjs`): for regular cycles the dates-only baseline was
  better than the sensor adjustment (MAE 1.03 vs 1.21 days). This is a software test, not accuracy on real people.

**Where the specialist is ahead (documented):** regulatory clearance as a medical device in named regions, published
effectiveness figures, supported temperature hardware.

**What Shred should copy or fix:** nothing to copy on contraception: Shred should keep saying it is not for
contraception. Decide whether the sensor adjustment should apply to regular cycles at all, given the synthetic result.
Earlier, more detailed cycle-app research is in `docs/competitor-research-2026-11-27.md` and
`docs/comparison-natural-cycles.md`.

## 6. Support access in distress — Wysa

**What the vendor says**

- App Store UK (https://apps.apple.com/gb/app/wysa-mental-wellbeing-ai/id1166585565, read 12 Dec 2026): AI chatbot;
  paid coach and therapist access (Premium £11.99/month, Premium Plus £21.99, Therapist access £79.99/month; the listing
  shows inconsistent annual prices); "does not offer any diagnostic measurements or treatment advice"; release notes
  say it is "intended for wellness purposes"; age 9+; privacy label "Data Not Linked to You". The listing tells people in
  crisis to seek medical help.
- wysa.com pages did not render their text (see failed sources). Search snippets of Wysa's own "Role of AI in SOS" page
  describe an SOS button with local helplines, a safety plan and grounding exercises; **this could not be read directly,
  so it is not relied on.**

**What Shred does**

- Help now screen (`#help`): bundled crisis numbers as call links (UAE, Pakistan, UK, USA, manual country,
  findahelpline for others), an editable draft to someone trusted (never sent by the app), a one-minute stay-here,
  honest "not yet seen by a person" after "Let QK know". One tap from Mind and from chat: `js/helpnow.js`,
  `js/helpnow-ui.js`, `js/chatui.js`; tests `tests/helpnow.test.mjs`, `tests/helpnow-ui.cjs`.
- "What would help right now?" with seven offline routes, "Did this help?", "Worse" offers a person.
- No safety-plan feature was found in `js/` (search for "safety plan" returned nothing).

**Where the specialist is ahead (documented on the listing):** paid human coaches and therapists inside the app.

**What Shred should copy or fix:** a personal safety plan the person writes and keeps offline, reachable from Help now.
All crisis wording, numbers and hours still need clinical review before release (ledger, domain 01).

## 7. Brain task design — CogniFit

**What the vendor says** (https://www.cognifit.com/, read 12 Dec 2026): a cognitive assessment of about 32–35 minutes
covering "20+ cognitive skills"; "150+" brain games; training adapts to performance; "CogniFit does not offer any
medical diagnosis or treatment of any medical disease or condition." Price not shown (free trial mentioned).

**What Shred does:** `js/brain.js`, `js/brainui.js`: Speed Flash with a 0–100 speed level on a log scale, Memory Grid,
Colour Clash, reflex games, Quran memorisation with spaced review, ten two-minute lessons (README "Brain").

**Where the specialist is ahead (documented):** a formal assessment battery and a much larger task library.

**What Shred should copy or fix:** keep reporting progress per task, not as general "brain" improvement (ledger domain
06), and add the same kind of plain no-diagnosis statement on the Brain screen if it is not already there (not checked).

## 8. Motion measurement — OpenCap

**What the source says** (peer-reviewed paper by the OpenCap team, PLOS Computational Biology 2023,
https://journals.plos.org/ploscompbiol/article?id=10.1371/journal.pcbi.1011462, read 12 Dec 2026): at least two iOS
devices; set-up under five minutes; joint angles with mean absolute error 4.5° (range 1.7–10.3°) against marker-based
motion capture; ground reaction forces 6.2% of body weight; hardware US$40–700; code under Apache 2.0; a company
founded by two authors supports commercial use; validated on 10 healthy adults; repeatability not measured.
opencap.ai did not render its text.

**What Shred does:** live single-phone form check on 20 movement patterns, `js/exercises.js`, `js/angles.js`,
`js/accuracy.js`; gait `js/gait.js`; two-camera 3D Lab `js/lab3d.js`. Evidence so far:
`docs/motion-accuracy.md` (synthetic projections), `docs/mocap-bench.md` (camera-versus-mocap tool built, status
3 Dec: "not yet run on real people"), `docs/rehab-sensor-vs-mocap-2026-12-11.md` (phone-on-limb code on a public
sensor dataset: sitting knee MAE about 12°, shin lean about 4–7°).

**Where the specialist is ahead:** a published validation against lab motion capture for its camera method. Shred has no
equivalent published or real-person result for its camera path yet.

**What Shred should copy or fix:** run `docs/mocap-bench.md` on the real dataset it names and publish MAE, bias and
limits of agreement next to OpenCap's 4.5°; keep the single-camera limits stated in the app.

## 9. Rehabilitation journey — Kaia

**What the vendor says** (App Store UK, https://apps.apple.com/gb/app/kaia-back-pain/id1576668844, read 12 Dec 2026):
"intended for multidisciplinary rehabilitation of non-specific back pain"; for people already diagnosed; exercise,
relaxation and education; a camera "motion coach" whose assessment the vendor says is "not inferior to the assessment
by physical therapists" (citing a 2021 study); "a certified medical device" and a German DiGA; available on
prescription and paid by insurers; English and German.

**Availability for this person:** prescription route described for Germany; not shown as available in the UAE.

**What Shred does:** `js/rehab.js`, `js/rom.js`; the code header requires every programme, threshold and safety question
to be signed off by a registered physiotherapist before release (decision D-013); red-flag routing to emergency
services, GP or physio first.

**Where the specialist is ahead (documented):** regulatory status, a structured multidisciplinary programme, and a
published comparison with physiotherapists.

**What Shred should copy or fix:** the physio sign-off is the blocking item. Until then the rehab area should not claim
equivalence with a clinician.

## Areas with no specialist compared, and why

| Area (ledger) | Reason |
|---|---|
| Nutrition, regional dishes | HealthifyMe was chosen (South Asian food, Gulf presence) but its site returned 403 and its App Store link 404. Not compared. |
| Skin, hair, habits, children, everyday movement, sleep, environment, voice, timeline, experiments | No specialist read in this pass. Choosing one without reading its pages would be guessing. |

## Summary table

"Unknown" in the last column means: task completion, time, taps, clarity, error recovery and accessibility were not
observed. Needs a hands-on test.

| Area | Specialist | Hardware / access needed | Available to the UAE person? | Where the specialist is ahead (documented) | What Shred should copy or fix | Hands-on result |
|---|---|---|---|---|---|---|
| Daily decision | WHOOP | WHOOP wearable + membership | Not checked | Passive overnight HRV, Strain target, AI coach | Show inputs used and baseline status | Unknown |
| Daily decision | Oura | Gen3+ ring + membership | Not checked | Documented contributors and 14-night baselines | Same; "patterns, not one night" | Unknown |
| Meal correction | MacroFactor | Subscription | Yes (App Store) | Partial-day guidance, quick-add estimate, check-in flags | Quick estimate for missed meal; check-in prompt | Unknown |
| Workout change / coach | HubFit | Coach subscription | Not checked | Business tooling, check-in inbox, branded app | Check-in inbox; client-change log for coach | Unknown |
| Workout change | Fitbod | Subscription | Yes (UK listing read; UAE not checked) | Mature adaptive planner, videos, Watch | — (Shred has mid-session cut) | Unknown |
| Lab follow-up | InsideTracker | Membership; tests US/Canada only | Upload only | Arranges blood draws in US/Canada | Dated recheck reminder; clinical review | Unknown |
| Cycle | Natural Cycles | Temperature device + subscription | Fertility monitoring only | Device clearance, published effectiveness | Keep "not for contraception"; review sensor use for regular cycles | Unknown |
| Support access | Wysa | None for basic app | Not checked | Paid human support | Offline safety plan; clinical review | Unknown |
| Brain tasks | CogniFit | Account | Not checked | Assessment battery, 150+ tasks | No-diagnosis statement | Unknown |
| Motion | OpenCap | 2+ iOS devices | Research tool | Published 4.5° MAE vs mocap | Run mocap bench on real data | Unknown |
| Rehab | Kaia | Prescription (Germany) | Not shown | Device status, physio comparison | Physio sign-off first | Unknown |

## The three most consequential gaps for a paying client (proposed, not implemented here)

1. **No offline safety plan in Help now** (support access). Highest harm if missing. Build after clinical review of
   the crisis wording.
2. **Missed-meal estimate and check-in prompt** (food). Most common daily friction; affects every calorie number.
3. **Coach check-in inbox and client-change log** (coach visibility). Directly affects what QK sells.

Where Shred stands, without scores: it **trails** on regulatory status (cycle, rehab), validated motion measurement and
passive sensing; it has **features the read pages do not describe** (per-field coach privacy, why-and-Undo on daily
changes, mid-session time cut, incomplete-day tick, honest "not for contraception"); everything else is **unproven**
until hands-on tests are run.

---

# Part 2. Monthly running cost in AED

## Prices used (all read 12 Dec 2026)

| Item | Price | Source |
|---|---|---|
| Claude Sonnet 5.5 | $2 input, $2.50 5-minute cache write, $0.10 cache read, $10 output per million tokens | https://platform.claude.com/docs/en/about-claude/pricing |
| Claude Haiku 5.5 (prompts up to 100,000 tokens) | $0.10 input, $0.125 cache write, $0.01 cache read, $0.50 output per million tokens | same |
| Claude web search | $10 per 1,000 searches, plus tokens | same |
| Batch API | 50% off input and output | same |
| Image tokens | ⌈width/28⌉ × ⌈height/28⌉ tokens; a 640×480 photo is 23 × 18 = 414 tokens | https://platform.claude.com/docs/en/build-with-claude/vision |
| Speech to text, gpt-4o-mini-transcribe | $0.003 per minute (estimate given by OpenAI) | https://developers.openai.com/api/docs/pricing |
| Cloned/AI voice, ElevenLabs | Multilingual v2 $0.08 per 1,000 characters; Flash/Turbo $0.04; plans $0–$990/month with included characters | https://elevenlabs.io/pricing/api |
| Supabase Pro | $25/month base; 100,000 MAU, 8 GB database, 100 GB file storage, 250 GB egress included; then $0.00325/MAU, $0.125/GB database, $0.0213/GB storage, $0.09/GB egress; compute Micro $10 (covered by $10 credit), Small $15, Medium $60, Large $110, XL $210 | https://supabase.com/pricing |
| Open-Meteo | Free tier **non-commercial only** (terms: "You may only use the free API services for non-commercial purposes"; apps with subscriptions count as commercial). Paid tiers by calls: Standard 1M, Professional 5M, Enterprise 50M+ a month. **Prices not published** on the page. | https://open-meteo.com/en/pricing, https://open-meteo.com/en/terms |
| Push: Firebase Cloud Messaging | Listed as no-cost | https://firebase.google.com/pricing |
| Apple Developer Program | US$99 a year (needed for the iOS app); the page gives no separate push fee | https://developer.apple.com/programs/whats-included/ |
| Exchange rate | **AED 3.6725 per US$** (Central Bank of the UAE monthly table, 01-Oct-2026 row; the peg dates from 1997) | https://centralbank.ae/media/lufbjnxr/fx_oct26_en.pdf |

The `claude.com/pricing` page (where anthropic.com/pricing now redirects) did not show the API table in the fetched
text, so Anthropic's documentation pricing page was used; that page points to claude.com/pricing for "the most current"
figures. The prices in `tools/food-claude.mjs` (lines 17–19) match the documentation page.

## The three designs, at the same service level where possible

| | On-device | Hybrid (what the code does now) | Hosted |
|---|---|---|---|
| Camera form check, gait, rep counting | Phone (MediaPipe) | Phone | Server: videos uploaded and analysed |
| Food photo recognition | **Not available on the phone** (no food model in `models/`); search, barcode, repeat meals only | Server, Claude Sonnet 5.5 (`tools/food-vision-server.mjs`, default since 10 Dec) | Server, same |
| Voice in | iPhone recogniser (weak for Urdu: no iPhone Urdu recogniser, per `docs/SERVER-SETUP-CHECKLIST.md`) | Phone first, server transcription (`js/voicecloud.js`) + Claude Haiku 5.5 to parse meals | Server, same |
| Voice out | Recorded cues + phone speech (`js/coach.js`) | Same; optional cloned voice for chat replies (`tools/chat-assistant.mjs`) | All cues and replies generated on the server |
| Open chat (Muhammad) | Fixed short replies only | Claude Sonnet 5.5 with optional web search | Same as hybrid |
| Weather | Phone calls Open-Meteo | Same or server cache by ~10 km cell | Server cache |
| Data, coach dashboard | Supabase (still needed for the coach) | Supabase | Supabase + photo and video storage |
| Push | Web Push / FCM | Same | Same |

**The on-device design does not reach the same service level**: it has no photo recognition, no open answers and weaker
Urdu speech. Its cost is shown so the gap can be priced, not as an equal alternative.

## Usage assumptions (per active client per month, 30 days)

These are assumptions, not measurements. Shred has no real usage data yet. The server's `/health` endpoint
(`docs/LOAD-TESTING.md`) will show real tokens and cost per photo once it runs with a real key.

| Use | Assumption | Basis |
|---|---|---|
| Food photos | 2 a day = 60 a month; 1.5 model calls per photo | 2 a day is the figure in `docs/LOAD-TESTING.md`; 1.5 calls was measured there **in practice mode (mock AI)**, not with Claude |
| Tokens per photo call | 12,000 cached system-prompt tokens; 500 text + 414 image tokens uncached; 800 output tokens (answer plus thinking) | System prompt measured at about 42,000 characters (732-dish catalogue + rules); 12,000 tokens is an estimate, **check with token counting**. Image from the vision formula at 640×480. Output is a guess |
| Open chat replies | 2 a day = 60 a month; 2,000 cached + 1,000 uncached input, 600 output tokens each | Guess |
| Chat web search | 10% of replies run one search, adding 5,000 input tokens | Guess |
| Voice meal logging | 3 a day, about 10 s each = 15 minutes transcription; 90 Haiku parse calls (12,000 cached, 300 in, 300 out) | Guess |
| Cloned voice for chat | Half of replies read aloud, 300 characters each = 9,000 characters | Guess; optional feature |
| Hosted: generated cues | 2,000 unique characters a month after re-using identical cues | Guess |
| Hosted: stored media | 180 MB per client (set videos kept 90 days, meal photos 12 months) | Guess |
| Database | 2 MB per client; sync egress 20 MB a month (35 MB hosted) | Guess |
| Supabase compute | Micro at 1,000 (covered by credit), Medium at 10,000, Large at 50,000 | Guess; Supabase was not load-tested |
| Weather calls | About 10 per client a month on-device; fewer with a server cache | Guess; even 50,000 clients × 10 = 500,000 calls fits the Standard tier's 1M |

**Caching assumption.** The fixed part of each prompt (dish catalogue and rules; chat rules) is marked for Claude's
5-minute cache (`tools/food-claude.mjs` line 123), so repeat calls pay the cache-read price. A cache write happens when
the prefix has gone unused for 5 minutes. Assumed writes per prefix per day: 60 at 1,000 clients, 24 at 10,000, 12 at
50,000 (quiet night hours). The app also skips sending a photo it has already sent (hash check in `js/foodphoto.js`); no
saving is counted for that.

## Per-client running cost of each paid service (US$ per month)

| Item | Per client | Working |
|---|---|---|
| Food photos, Sonnet 5.5 | $0.99 | 90 calls × $0.0110 |
| Food photos, if switched to Haiku 5.5 | $0.06 | 90 calls × $0.0006 (quality not compared here) |
| Chat, Sonnet 5.5, incl. search | $0.61 | 60 × $0.0082 + 6 searches × ($0.01 + $0.01 tokens) |
| Voice in (transcription + Haiku parse) | $0.07 | $0.045 + $0.027 |
| Cloned voice replies (optional) | $0.72 | 9,000 characters × $0.08/1,000 |
| Hosted: generated cues | $0.08 | 2,000 characters × $0.04/1,000 (Flash) |

## Monthly totals

Includes: AI text and photos, voice, Supabase, Apple developer fee (AED 30 a month). Excludes everything in "Unknown
fees" below, so **every figure is a floor, not a full cost**. Rounded to the nearest AED.

### Without the cloned voice

| Active clients | On-device | Hybrid (now) | Hybrid with Haiku for photos | Hosted |
|---|---|---|---|---|
| 1,000 — month | AED 122 | AED 6,520 | AED 3,077 | AED 6,820 |
| 1,000 — per client | AED 0.12 | AED 6.52 | AED 3.08 | AED 6.82 |
| 10,000 — month | AED 311 | AED 61,978 | AED 27,548 | AED 65,082 |
| 10,000 — per client | AED 0.03 | AED 6.20 | AED 2.75 | AED 6.51 |
| 50,000 — month | AED 779 | AED 308,679 | AED 136,530 | AED 324,313 |
| 50,000 — per client | AED 0.02 | AED 6.17 | AED 2.73 | AED 6.49 |

### With the cloned voice for chat replies

| Active clients | Hybrid (now) | Hosted |
|---|---|---|
| 1,000 — month / per client | AED 9,165 / AED 9.16 | AED 9,465 / AED 9.46 |
| 10,000 — month / per client | AED 88,420 / AED 8.84 | AED 91,524 / AED 9.15 |
| 50,000 — month / per client | AED 440,889 / AED 8.82 | AED 456,523 / AED 9.13 |

### Where the hybrid money goes (AED per month)

| Item | 1,000 | 10,000 | 50,000 |
|---|---|---|---|
| Food photos (Sonnet 5.5) | 3,645 | 36,450 | 182,251 |
| Chat (Sonnet 5.5) | 2,248 | 22,476 | 112,379 |
| Voice in | 264 | 2,644 | 13,221 |
| Cache writes | 241 | 97 | 48 |
| Supabase | 92 | 281 | 749 |
| Apple developer fee | 30 | 30 | 30 |
| Cloned voice (optional) | 2,644 | 26,442 | 132,210 |

Hosted adds media storage and egress (Supabase total AED 98 / 447 / 1,693) and generated cues (AED 294 / 2,938 /
14,690), **but not the server cost of analysing videos, which is unknown** and likely the largest hosted cost.

**Check against an earlier measurement.** `~/business/learnings.md` records a real run on 64 meal photos with a
384-dish prompt: Sonnet 5.5 cost about US$0.0055 per photo and Haiku 5.5 about US$0.0005. The assumption above
gives about US$0.0165 per photo (1.5 calls × US$0.011), roughly three times higher, mainly from the larger 732-dish
prompt and the 800-token output guess. If the measured figure holds for the current prompt, the photo line falls to
roughly a third (about AED 1,200 a month at 1,000 clients instead of AED 3,645). Treat the table as an upper case.

The same file records that OpenAI's gpt-4o-mini-transcribe is due to shut down on 26 Feb 2027, so the voice line needs
a replacement provider and price before then (not priced here).

What this shows: under these assumptions, food photos on Sonnet 5.5 are over half of the hybrid bill, and the model
choice moves the per-client figure from about AED 6 to about AED 3. The output-token guess (800 per photo call) is the
single biggest uncertainty; measure it before deciding.

## Unknown fees (not included above)

| Item | Status |
|---|---|
| Open-Meteo commercial plan | **Not published** on its pricing page (shown at checkout). Needed in every design, because Shred is a paid app |
| Server hosting for the photo/chat server (`tools/food-vision-server.mjs`, `tools/chat-assistant.mjs`) | Not chosen; no price read |
| Hosted video analysis (GPU or CPU time) | Not priced; no provider chosen |
| App file hosting beyond GitHub Pages' soft limit (`docs/LOAD-TESTING.md`) | Cloudflare Pages suggested in the repo; its pricing page was not read |
| GitHub Actions minutes for the push schedule (`.github/workflows/push.yml`) | Not read |
| Email sign-in sender (Supabase SMTP, `supabase/README.md` step 3) | Provider not chosen |
| ElevenLabs plan fee and enterprise terms at 10,000+ clients | Plan fees listed ($0–$990); above Business, "custom" |
| Error monitoring | Not read |
| Google Play developer fee, Android | Not read (Android is on hold) |
| VAT and card fees | Not included |
| Support | **No cost given.** No published rate applies; it is QK's or a hire's time. If 2% of clients contact support each month at 15 minutes each, that is about 5, 50 and 250 hours a month at 1,000, 10,000 and 50,000 clients (an assumption, not a measurement) |
| Volume discounts | Anthropic says they "might be available", negotiated case by case |

Local performance (time per photo on the phone, memory, battery) is not measured in this document; the brief asks for it
separately.

---

## Next steps

1. Hands-on tests: same fictional person, same tasks, on the previous Claude build, current Shred, and each specialist
   where QK is willing to buy access. Record completion, time, taps, errors and recovery, VoiceOver use.
2. Run the photo server with a real key for 50–200 photos and replace the photo token assumptions with `/health` data.
3. Count the food system prompt's tokens with Anthropic's token counting endpoint.
4. Ask Open-Meteo for the Standard plan price, or choose another weather source with a published commercial price.
5. Build the three gaps above after the relevant clinical review.

## Sources that failed to load (12 Dec 2026)

| Address | Result |
|---|---|
| https://www.whoop.com/us/en/membership/ | HTTP 403 |
| https://www.whoop.com/thelocker/how-does-whoop-recovery-work-101/ | HTTP 403 |
| https://fitbod.me/ | HTTP 403 |
| https://www.healthifyme.com/ | HTTP 403 |
| https://apps.apple.com/gb/app/healthifyme-calorie-counter/id1004783468 | HTTP 404 |
| https://store.insidetracker.com/products/insidetracker-platform | HTTP 429 (rate limited) |
| https://www.insidetracker.com/ and /tour | Loaded, no usable content |
| https://www.wysa.com/ and https://www.wysa.com/role-of-ai-in-sos | Loaded, text not rendered |
| https://www.opencap.ai/ | Loaded, text not rendered |
| https://pmc.ncbi.nlm.nih.gov/articles/PMC10586693/ | Browser check page; journal site used instead |
| https://macrofactor.com/ | Loaded, no detail on these points |
| https://www.naturalcycles.com/pricing | HTTP 404 (price taken from the App Store listing) |
| https://claude.com/pricing | Loaded, API table not in fetched text (documentation pricing page used) |
| https://centralbank.ae/media/lufbjnxr/fx_oct26_en.pdf | Not readable by the fetch tool; text extracted locally with `pdftotext` |
| https://open-meteo.com/en/pricing | Loaded; plan prices not published on the page |
