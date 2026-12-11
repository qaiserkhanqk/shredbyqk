# Where Shred stands against its rivals: 11 December 2026

**For:** QK. Plain English, no code knowledge needed.
**Code checked:** `claude/integrate` at `4784ebf` (cache v216). That is 28 commits after the 10 December comparison
(`734a827`), covering sim100 fixes, foods2, Muhammad 5k, motion training, domain training and the clean-screen pass.
**Replaces:** the 10 December comparison (`docs/competitor-comparison-2026-12-10.md` on `claude/fx-compare-1210`). The
earlier files stay as the record.

**How to read this.**
- Competitor facts come from public pages, press and App Store listings. Nobody installed their apps for this. Every
  new claim has a link in the Sources list at the end; older claims are sourced in the 10 December file.
- "Shred has it" means the code is in `claude/integrate` and passes computer tests. **It does not mean it works on a
  phone or for a real person.** The build is installed on your iPhone but has not been tested on it.
- Every Shred number below comes from **synthetic people, generated questions or generated phrases**, not from real
  users, real cameras or real voices. They show the logic does what it is meant to. They are not accuracy figures, and
  nothing here should be described as validated.
- Arrows show movement since 10 December: **↑** Shred moved up, **→** no real change, **↓** Shred fell back (usually
  because a rival moved).

---

## 1. Verdict

Since 10 December Shred has got better at almost everything it already did, and nothing has got worse. All 16 bugs the
100-person simulation found are fixed, Home is 65% shorter with one main button per screen, the food list now covers
39 street dishes and 353 chain items, voice no longer logs a confident wrong food on the generated test set (48 → 0),
Muhammad answers 85% of unseen app questions and all 40 unseen safety questions correctly offline, squat false alarms
on synthetic bodies fell from 12% to 3%, 1,040 workout-plan problems were fixed, allergy leaks are at zero, Ramadan
prayer times now reach food logging, and breastfeeding holds the calorie cut. **But the overall position has not
changed:** Shred is still ahead of every rival on paper for a Pakistani or Gulf client who wants a coach, and still
behind all of them in practice, because it is not on the App Store, the server is off, none of this has been tried on
a real phone or a real person, and your and compliance's sign-offs are still pending. Meanwhile WHOOP has announced
automatic strength tracking (February 2027) and added clinicians, so the gap Shred has to close is proof, not
features. The next step is a phone test, the server and a small paid TestFlight group, not more building.

---

## 2. Scorecard

"Best rival" is the strongest app in that area, not the average.

| # | Area | Shred today | Best rival | Who leads | Since 10 Dec |
|---|---|---|---|---|---|
| 1 | Training programming | Sport, position and level plans, hybrid run + gym; 1,000-profile checker fixed 1,040 plan problems (49 known left); under-18 limits on heavy sets and load jumps | Future (human coach); Fitbod (auto-progression from years of real logs) | **Level, unproven** | ↑ fewer plan faults; long runs/HYROX and bodyweight-muscle gaps in progress |
| 2 | Form and camera | Live 3D (ARKit) and standard tracker; lower-back rounding (3D only), RDL lean-back, lunge depth, hip turn-in and upper-back turn tests; corrective exercises added automatically | Kemtai / Hinge (clinic use); My Jump Lab (published accuracy); WHOOP MotionTrace (auto rep tracking, Feb 2027) | **Rivals lead on trust; Shred leads on breadth** | ↑ squat clean-rep false alarms 12% → 3% (synthetic); mild and moderate knee cave still 0% caught. ↓ WHOOP now coming for strength tracking |
| 3 | Nutrition and local food | 692 dishes + 39 street dishes + 353 chain items by country; Urdu, Roman Urdu and English voice; allergy tags from ingredients (0 leaks in tests); breastfeeding and Ramadan prayer times | MyFitnessPal (database, Cal AI photo logging); MacroFactor (adaptive calories) | **Shred on local food; rivals on breadth and proof** | ↑ voice "sure but wrong" 48 → 0 on generated phrases; portion accuracy still unmeasured |
| 4 | Recovery and wearables | Reads Apple Health (HRV, resting HR, wrist temperature, sleep) | WHOOP, Oura | **Rivals** | → |
| 5 | Bloods | Lab PDFs change food, training and supplement cards daily; stale results now change nothing | WHOOP Advanced Labs (now for non-members too); Function Health | **Rivals on service; Shred on what results do** | → (stale-result bug fixed) |
| 6 | Cycle and women's health | Contraception, pregnancy, postpartum, perimenopause, PMOS; breastfeeding now holds the cut; false pattern finder fixed | Natural Cycles (FDA-cleared); Flo (scale); Oura (new trying-to-conceive mode) | **Level** | → small fixes |
| 7 | Mind | Mood check-in, care card with crisis numbers, Qur'an, caffeine card, low-mood support after 7 logged days | Headspace, Calm | **Rivals** | → |
| 8 | Skin and hair | Routine, ingredient clash checker, EU retinol caps, pregnancy wording | Perfect Corp / YouCam | **Rivals** | → |
| 9 | Coach tools | Brain decisions, bloods, Perf Lab "Approve & send", jump row on the dashboard; server off, no payments, no intake form | Everfit (MacroSnap, booking); Trainerize (AI workout builder); HubFit | **Rivals** | → |
| 10 | AI coaching | Daily brain on the phone with reasons and Undo; Muhammad offline knowledge base: 85% on 500 unseen questions, 40/40 unseen safety | WHOOP Coach (My Memory, proactive check-ins, clinicians in US); MyFitnessPal AI Coach (not in UAE/PK) | **Level on paper, rivals in use** | ↑ Muhammad usable offline; live chat still needs the server |
| 11 | Personalisation depth | Bloods, cycle, HRV, mood, weak links, rehab and coach locks in one priority order | WHOOP (signals); Future (human) | **Shred, on paper** | ↑ the three places where parts disagreed (B1, B2, B14) are fixed |
| 12 | Localisation | Urdu ("aap"), Roman Urdu, Pakistani and Gulf food, chain menus by country, Ramadan times | WHOOP (full Arabic since Oct 2026) | **Shred for Pakistan; WHOOP for Arabic speakers** | ↑ Ramadan in food logging; Roman Urdu review in progress |
| 13 | Price | No price yet; no hardware needed | Future now US$199/month; WHOOP AED 699–1,379/yr; MFP AED 184.99/yr | **Not scorable** | → (Future's price rose, which helps a local coach) |
| 14 | Privacy | Rules run on the phone, cycle data encrypted, video stays on the phone | Apple Health | **Shred in design, unproven** | → |
| 15 | Polish and reliability | 279/279 unit test files, 71/71 browser suites; Home 65% shorter; 44 pt tap targets; one filled button per screen | Hevy, MacroFactor | **Rivals** | ↑ all 16 sim bugs fixed; still no crash reporting and no phone test |
| 16 | Distribution and trust | Not on the App Store, no reviews, no final name, no published accuracy | MyFitnessPal, Flo, WHOOP | **Rivals, far ahead** | → |

**Count:** Shred leads in 3 areas on paper (local food, personalisation, privacy design), is level in 3, behind in 9,
one not scorable: the same as 10 December. Eight rows moved up, none moved down on Shred's side, but two rivals
(WHOOP strength tracking, WHOOP clinicians) moved too. The rows that stay "behind" are behind for want of real users,
a server and sign-offs, not for want of features.

---

## 3. Strong points: what no one else has

1. **One brain with a coach in the loop.** Bloods, cycle, watch data, mood, food, training, camera weak links and rehab
   decide today's plan in a fixed safety order, with a reason and an Undo, and you can lock a day or approve a lab
   report before the athlete sees it. WHOOP has signals but no coach; Future has a coach (now US$199/month, US) but
   none of these signals. After the sim fixes, the parts no longer contradict each other in the simulation.
2. **Food the way Pakistani and Gulf clients eat and speak.** 692 dishes with oil and cooking style, 39 city street
   dishes, 353 chain items with the client's own country's version first, Urdu, Roman Urdu and English voice that asks
   "did you mean" rather than logging a wrong food, Iftar and Sehri tied to real prayer times, and allergy tags read
   from ingredients. No rival we checked has anything close; the local desi apps are calorie counters.
3. **Safety rules that are tested at scale.** 100 simulated people over months, a 1,000-profile workout checker,
   1,000 nutrition profiles, 2,520 mind scenarios, 5,000 + 500 Muhammad questions: no dose for under-18s, iron never
   dosed, pregnancy always paused, breastfeeding holds the cut, no plan increase on an illness day, every unseen safety
   question routed correctly. Most consumer apps publish nothing like this.
4. **Sport coaching with automatic correctives.** Cricket, football positions, MMA, racket sports, running and
   Hyrox-style plans, plus camera checks that add corrective exercises when a fault repeats. WHOOP MotionTrace will
   count reps from a strap; it is not announced to judge form or change the plan.
5. **Private, no hardware, and a coach who is local.** Rules run on the phone, cycle data is encrypted, video never
   leaves the phone unless the athlete opts in. No ring or strap to buy.

---

## 4. Weak points (honest)

1. **Built but not proven on real users.** Every improvement in this round was measured on synthetic people,
   generated phrases or generated questions. No real client has used Shred, no real camera clip has been scored, no
   real voice has been tested, no portion has been weighed. Rivals publish studies (My Jump Lab), hold clearances
   (Natural Cycles, Kemtai) or employ clinicians (WHOOP, Function, Sword).
2. **Not tested on a phone.** It is installed on your iPhone but nobody has gone through it there. Your 9 December test
   showed that passing computer tests is not the same as working on the phone.
3. **Not launched, server off.** No App Store listing, no TestFlight, no price, no payments, free Apple team builds
   that expire weekly. Without the server there is no coach link, no live Muhammad chat, no push, no backup, no food
   photos and no Performance Lab upload, so Shred is a single-phone app, not a coached service.
4. **Sign-offs pending.** Brain, bloods, supplements, cycle, weak links, Performance Lab and skin thresholds all wait
   for you; supplement, bloods and Muhammad safety wording waits for a compliance review. Whether the rehab side is a
   medical device (decision D-013) is still open and blocks clinic sales.
5. **Known camera limits.** Mild and moderate knee cave are still not caught (0%), lunge short stride about 20–30%,
   lower-back rounding needs the 3D tracker. A personal-baseline fix for knee cave is in progress but needs real
   front-view clips.
6. **No crash reporting, no exercise videos, no Arabic, no 24/7 sensor.** Every rival has filmed exercises; WHOOP is
   in Arabic; WHOOP and Oura have their own sensors.
7. **Rivals are moving.** WHOOP: MotionTrace strength tracking (February 2027), clinician video visits (US), My
   Memory and proactive check-ins. Oura: trying-to-conceive mode and plans to buy Counsel Health. Everfit: AI meal
   photos and booking. Clue: "Get Care" provider links.

---

## 5. What we need to do: top 10, ranked

Effort: **S** = a day or two, **M** = about a week, **L** = several weeks or depends on other people.

| Rank | What | Who | Effort | Why |
|---|---|---|---|---|
| 1 | **Test the overnight build on your iPhone** with a short checklist (Home, workout, camera check, voice food log in Urdu and English, Ramadan logging, bloods, Muhammad offline). Claude fixes what breaks. | QK (half a day), then Claude | S | Every row marked "unproven" stays that way until this is done. Cheapest step with the biggest effect. |
| 2 | **Switch the server on** (Supabase account, UAE or nearby region, keys), then run the database permission tests and turn on the coach link, push, backup and live Muhammad. | QK (account, region, keys); Claude (wiring and tests) | M | The coach is the moat, and the coach link needs the server. |
| 3 | **Add crash reporting and an in-app "something's wrong" button** before any client gets the app. | Claude | S | Without it, problems on real phones are invisible. |
| 4 | **Sign off the rule tables, and get a compliance review** of supplement, bloods and Muhammad safety wording against UAE health-claim rules. | QK (sign-off); compliance professional (review) | M | Turns "Claude's judgement" into "coach-approved" and is needed before anyone pays. |
| 5 | **Closed TestFlight for about 8 paying clients:** paid Apple developer account, final name, privacy-policy blanks, minimum age, price. | QK | L | Distribution is the furthest-behind row; real clients find what no simulation finds. |
| 6 | **Film the motion clips** in `docs/motion-training-plan.md` (you plus one or two clients, front and side views), and have a second coach label the same 10 clips. | QK (filming, labelling); second coach; Claude (scoring) | M | Gives the first real camera numbers and the data the knee-cave baseline fix needs. |
| 7 | **Native-speaker review of Urdu and Roman Urdu** text and voice phrases (Claude's Roman Urdu pass is in progress; it needs a human ear). | Native-speaker reviewer; Claude | S–M | Urdu voice is a lead over every rival; one wrong or rude phrase undoes it. |
| 8 | **Physio review of rehab progressions and red flags, and regulatory advice on D-013** (medical device or not, UAE and FDA route). | Physio; regulatory adviser; QK | L | Blocks clinic sales and decides what the rehab side may claim. |
| 9 | **Finish the work in progress:** long runs and HYROX, bodyweight muscle plans, mild knee cave via personal baseline (after item 6). | Claude | S–M | Closes the known programming gaps and the biggest camera gap. |
| 10 | **Film the exercise library**, starting with the 110 rehab moves and the corrective exercises. | QK (filming); Claude (slots exist) | M–L | Every rival has videos; correctives add moves a client may never have seen. |

**Next after these:** a UAE and a Pakistan lab partner so the recommended blood panel can be booked in the app; Arabic
screens and more Emirati dishes (WHOOP has full Arabic); measuring food portions against weighed plates.
**Not recommended now:** new feature areas before items 1–5; any "accurate", "validated" or "clinically proven"
wording; showing the DNA slot; a free trial that quietly becomes a yearly charge.

---

## 6. What changed since 10 December

### Shred (all merged into `claude/integrate`; none tried on a phone)

| Area | What landed | Source in repo |
|---|---|---|
| Sim fixes | All 16 sim100 bugs (B1–B16): coach "harder" never raises a safety day; cut target keeps energy availability; medicines reach supplement cards; folic acid limit summed; stale bloods change nothing; "unlock" removed; cycle pattern finder compares with chance | commit `83189ec`, `docs/test-reports/sim100-2026-12-10.md` |
| Food and voice | 39 street dishes, 353 chain items (51 chains, by country), +55 mishearings, +87 ambiguous; voice "sure but wrong" 48 → 0 on the generated phrase set | commit `467b15b`, `tests/foods2.test.mjs` |
| Muhammad | Knowledge base of 23 features and ~123 FAQs (English and Roman Urdu); safety routes; offline 19% → 96% on the 5,000 tuning set; 85% on 500 unseen questions; unseen safety 28/40 → 40/40 | commits `4fe4cbc`, `6d75391` |
| Movement checks | Synthetic test bench; squat false alarms 12.4% → 2.9%; new lower-back rounding (3D only), RDL lean-back, lunge depth, hip turn-in and upper-back turn tests | `docs/motion-accuracy.md`, `docs/motion-training-plan.md` |
| Domain training | 1,000-profile workout checker (1,089 findings → 49 known), under-18 limits, nutrition, skin and mind scenario sets, allergy tags, breastfeeding, faster food search (~126 → ~45 ms one-letter, laptop estimate) | `docs/test-reports/domaintrain-2026-12-10.md` |
| Life stage and Ramadan | Breastfeeding holds the calorie cut; back-logged Iftar and Sehri use that day's prayer times | commit `20f45fd` |
| Screens | One filled button per screen, 44 pt tap targets, folded long lists; Home 65% shorter, Bloods about 30% shorter, Longevity about half | `docs/ux-clean-2026-12-11.md` |
| Tests | 279/279 unit test files and 71/71 browser suites pass | test run reported by the integrate session |

### Rivals (found 11 December)

- **WHOOP:** MotionTrace announced around 1 December: recognises hundreds of strength exercises and counts sets and
  reps automatically, rolling out to all members in February 2027; Healthspan to show how strength affects WHOOP Age.
  Clinician video visits and health-record import (US) announced in May and since rolled out; Advanced Labs opened to
  non-members; My Memory and Proactive Check-Ins for the AI coach.
- **Oura:** trying-to-conceive experience; plans to buy Counsel Health (reported US$625 million); Jet Lag Plan.
- **Future:** dropped its free AI beta in June 2026 to focus on human coaches; Future Pro is US$199/month (US$149/month
  paid yearly).
- **MyFitnessPal:** no December update found; spring 2026 "Today" redesign drew complaints; summer release reportedly
  added AI Coach, a Plan tab and GLP-1 support.
- **MacroFactor:** no update after August 2026 found.
- **Cronometer:** photo logging (Gold), Crono Coach assistant, Siri and Apple Watch logging during 2026.
- **Fitbod:** "Coach Chat" announced; no launch confirmed.
- **Clue:** "Get Care" provider links (October), adding weight management and menopause care from November.
- **Flo:** no November launch found; Google Health sync promised for early 2027.
- **Everfit / Trainerize:** Everfit MacroSnap AI meal photos (July) and booking (September); Trainerize AI workout
  builder, AI in nutrition planning on its 2026 roadmap.
- **Calm / Headspace:** Calm "Shift" bilateral audio (October); Headspace Apple Watch app (May).
- **Apple Health+ (AI coach):** still reported only; no launch confirmed.
- **Local desi and regional apps** (Jawan, RotiCal, Desi Fitness, PakFit, MYiOX Health): no new information found
  since 10 December. MYiOX's launch is still unconfirmed.

**Not found:** WHOOP's exact AED price per tier; any rival change aimed at Pakistan; any December 2026 change from
MyFitnessPal, MacroFactor, Flo, Calm or Headspace.

---

## 7. Sources

Shred (this repo, `claude/integrate` at `4784ebf`): `docs/test-reports/sim100-2026-12-10.md`,
`docs/test-reports/domaintrain-2026-12-10.md`, `docs/motion-accuracy.md`, `docs/motion-training-plan.md`,
`docs/ux-clean-2026-12-11.md`, `tests/foods2.test.mjs`, `tests/muhammad-5k.test.mjs`, commit messages `83189ec`,
`467b15b`, `4fe4cbc`, `6d75391`, `666e1bb`, `20f45fd`, `b957c7c`. Earlier comparisons:
`docs/competitor-comparison-2026-11-27.md`, `docs/competitor-comparison-2026-11-30.md`, and
`docs/competitor-comparison-2026-12-10.md` (branch `claude/fx-compare-1210`), whose source lists still apply.

New web sources (accessed 11 Dec 2026):
- WHOOP MotionTrace: https://www.mobihealthnews.com/news/whoop-unveils-motiontrace-automatically-track-workouts ;
  https://notebookcheck.net/Whoop-MotionTrace-promises-magical-strength-exercise-tracking.1464593.0.html ;
  https://the5krunner.com/2026/12/01/whoop-2027-features/
- WHOOP clinicians, records, AI: https://businesswire.com/news/home/20260508464188/en/WHOOP-Expands-Health-Platform-with-On-Demand-Clinician-Access-and-New-AI-Features ;
  https://www.fiercehealthcare.com/health-tech/hlth-2026-how-whoop-aims-play-bigger-role-healthcare ;
  https://www.whoop.com/ae/en/press-center/whoop-expands-health-platform-with-on-demand-clinician-access-and-new-ai-features/
- Oura: https://digitaltrends.com/wearables/oura-ring-new-fertility-tracking-features ; https://www.techloy.com/brief/tag/oura/ ;
  https://9to5mac.com/?p=1085169
- Future: https://athletechnews.com/future-pulls-the-plug-on-ai-personal-training-commits-to-human-coaches/ ;
  https://www.sensai.fit/blog/future-app-review-2026 ; https://apps.apple.com/us/app/-/id1288178982
- MyFitnessPal: https://mwm.ai/articles/myfitnesspal-v26-16-0-replaces-diary-with-new-ui-sparking-rating-drop-in-april-2026 ;
  https://lite.aol.com/sports/other/story/0022/20260224/9659625.htm
- MacroFactor: https://macrofactor.com/mm-august-2026/ ; https://macrofactor.com/mm-july-2026/
- Cronometer: https://cronometer.com/blog/cronometer-updates-whats-new-improved
- Fitbod: https://techradar.com/health-fitness/fitness-apps/its-no-longer-enough-for-an-app-to-tell-you-what-to-do-people-want-to-know-why-fitness-app-fitbods-founder-on-the-reason-behind-the-ai-fitness-boom
- Clue and Flo: https://femtechinsider.com/?p=36131 ;
  https://blog.google/products-and-platforms/products/google-health/commitment-womens-health-flo-health-partnership/
- Everfit and Trainerize: https://www.businesswire.com/news/home/20260715109376/en/ ; https://blog.everfit.io/ ;
  https://www.trainerize.com/blog/abc-trainerize-2026-product-roadmap/ ; https://www.trainerize.com/blog/ai-workout-builder/
- Calm and Headspace: https://www.calm.com/blog/press-releases/shift ;
  https://www.headspace.com/articles/headspace-unveils-new-apple-watch-experience
- Apple Health+: https://www.macrumors.com/2025/11/10/ai-apple-health-service-still-coming/
