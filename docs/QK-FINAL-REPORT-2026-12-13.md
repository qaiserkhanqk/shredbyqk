# Shred: final report, 13 December 2026

You asked for one report at the end covering:
- everything left from the review, finished;
- where the app stands against competitors;
- how well each "smart" (adaptive) feature works;
- whether we can launch now.

It is in four parts.

---

## Part 1: what was finished in this last round

Every item on the 13 Dec review list is now fixed or has a clear owner. This round fixed:

**Safety**
- **Rehab, saved answers.** Saved answers no longer skip the safety check. Before the plan, one question appears: "Anything new since [date]? (numbness, weakness, fever, night pain, swelling, can't take weight)". "Yes" brings back the full safety questions.
- **Treadmill speed.** The speed is now read *before* the gait analysis. The running checks (cadence, overstriding) now use it, as they were meant to.
- **"Lighter" plus "one more set".** A day could show both at once. Now, if any part of the app says go lighter (a low-recovery day, how you feel, a comeback week, Ramadan, a safety hold), nothing else can add a set.
- **3D lab, missing points.** Points the camera couldn't see no longer turn into "0°". They show as "not measured", and history saves them as blank.

**Coach and client**
- **Support requests.** The client can now see whether their request is sending, sent, or seen by you, and can **take it back**. You get a **"Mark as seen"** button. The phone says "seen" only after you really press it.
- **Food logs.** "I didn't log everything" on a food day now reaches you, so the weekly summary doesn't judge a half-logged day.
- **Habits.** These now say how many days were actually logged, e.g. "Habits 64% · 5/7 days logged". Days with nothing are "unknown", not "missed".
- **Performance Lab, retakes.** A retake can now be released by you by hand, after you tick "I watched the video". The athlete sees only your note, labelled "Released after coach review", with no automatic numbers.

**Women's health and learning**
- **Period cramps card.** It now has three buttons: **Keep plan / Review an easier option / Skip**.
  - "Easier" lightens today only, and can be undone.
  - It is never sent to you as the coach and never adds iron.
  - Nothing changes until she taps.
- **"Forget what the app has learned"** button. It has a confirm step and keeps all logs.
- **Weekly review.** It now respects a safety hold: no "try this" trial on a hold day.

**Tests**
- All **360 unit test files pass** after the final changes.
- Browser tests: see the end of this report.
- New tests were added for every fix, and each one was checked to fail without its fix.

**Still needs you, and can't be done in code**
- **Server: re-run the database script.** "Mark as seen" and the incomplete-day flag need `supabase/schema.sql` re-run when the server is set up. This is on your pending list.
- **Wording to approve.** The coach-side wording for "Mark as seen", and the athlete label "Released after coach review".

---

## Part 2: where Shred stands against competitors

Full notes and sources are in `docs/research/competitors-2026-12.md`.

### What the market looks like (UAE App Store prices)

| Type | Main apps | Price | Weak point next to Shred |
|---|---|---|---|
| Workout planner | Fitbod, Hevy, Strong | AED 18–60/mo | Training only. No food, health, cycle, rehab or human coach |
| Human-coach apps | Future, Everfit, TrueCoach | USD 19–290/mo (Future ≈ USD 199/mo) | No camera checks, no bloods, no Urdu/halal food |
| Food tracking | MyFitnessPal, MacroFactor, Cronometer | AED 37/mo; USD 11–12/mo | No South Asian/halal food focus, no Urdu or Arabic, no coach |
| Cycle | Flo, Clue | AED 8–230 | Not tied into training |
| Wearables | WHOOP, Oura | USD 199–359/yr; ring AED 1,600–2,000 + about AED 30/mo | You need their hardware. WHOOP now sells blood tests in the UAE (AED 733) |
| Rehab / camera | Hinge, Sword, Kemtai | Sold to employers and clinics | They have medical-device registrations; Shred does not |
| Faith / mind | Muslim Pro, Calm, Headspace | AED 48–230 | Muslim Pro is the only one with Urdu, and it isn't fitness |

### Where Shred is genuinely ahead

1. **Nobody else combines all of it.** Training, food, bloods, cycle, rehab, mind and a real coach, in one app. Every competitor covers one or two of these.
2. **Built for your audience.**
   - Urdu with respectful "aap".
   - South Asian and halal food.
   - Ramadan mode, and prayer-aware timing.
   - Faith content as an equal choice.

   The research found **no other fitness or food app with Urdu**.
3. **Works without a watch and without internet.** Almost everything runs on the phone.
4. **Privacy built in.**
   - Cycle, mood and mind details never reach the coach.
   - The coach sees only what the client allows.
5. **Safety checks are stronger than in most consumer apps.**
   - Hold days.
   - No iron advice.
   - Lab ranges required.
   - The assistant is adults-only, and hands over to you on medical topics.

### Where Shred is behind

1. **Proven accuracy.** Kemtai, Sword and Hinge have medical registrations and published accuracy studies. Shred's camera and sensor measurements have **not** been checked against lab equipment on real people.
2. **Polish and scale.**
   - Fitbod and MyFitnessPal have millions of users, big food databases, Apple Watch apps and years of polish.
   - Shred has no users yet, no App Store listing and no reviews.
3. **Wearables.** WHOOP and Oura have their own sensors. Shred reads Apple Health only, and Android is on hold.
4. **Food database size.** It's smaller than MyFitnessPal's or Cronometer's, though stronger on desi food.

### Price position (suggestion only, not a decision)

There are two sensible levels:
- **App only:** about **AED 40–60 a month**, the same as Fitbod or MyFitnessPal.
- **With you as coach:** **AED 300–800 a month**, the usual UAE online-coaching range. This is where Shred is strongest, because the app does the tracking and you do the coaching.

---

## Part 3: how smart is the "adaptive intelligence"? Function by function

Full audit: `docs/research/adaptive-audit-2026-12-13.md`.

**Short version.** Shred's "intelligence" is a large set of **clear rules**. They run on the phone, are measured against **each person's own normal**, and have many safety checks.
- This is safe and easy to explain, which is right for a coach-led app.
- It is **not** machine learning that improves itself.
- Only one part has been tested on real people's data: the period-date estimate.

**Scores (out of 5):**

| Feature | What it reacts to | Score | Biggest gap |
|---|---|---|---|
| Weight progression | Logged sets, reps left, form | **4** | Camera "bar speed" is really wrist speed |
| Food plan and allergies | Likes, diet, allergies, targets | **4** | Vegan protein falls short; a dietitian should sign off the allergen list |
| Food memory | What you actually eat | **4** | — |
| Session fitting to time | Time you have | **4** | — |
| Coach summaries | Weekly logs | **4** | — |
| Period-date estimate | Her logged periods | **4** | 84% hit rate on a real dataset; the watch-based version is switched off |
| Daily plan ("today's brain") | Watch data, check-in, training load, food, heat, bloods | **3** | One low-HRV day triggers a lighter session; it never checks whether the change helped; most rules need a watch |
| Plan merging | All of the above | 2 → **fixed today** | "Lighter + one more set" clash, now fixed |
| Readiness check | 3-tap check-in | **3** | The scoring is common coaching practice, not research |
| Light weeks and comeback | Weeks trained, breaks | **3** | Four separate triggers |
| Run, walk, hybrid, season plans | Pace test, longest run, event date | **3** | Doesn't re-check pace from logged runs |
| Weekly calories | Weight trend | **3** | Slower than MacroFactor's method |
| Bloods and supplements | Lab results with ranges | **3** | Results are uploaded rarely; doses need a pharmacist's check |
| Recovery signals | Apple Health | **3** | iPhone and watch only |
| Habits | Coach targets | **3** | Tracks rather than adapts |
| Joint flags and automatic correctives | Camera faults, pain flags | **3** | Depends on camera accuracy |
| Muhammad (chat) | Profile, last 30 messages | **3** | 85% correct on a held-out test set, safety 40/40; the online AI is not tested yet |
| "Learns you over time" model | Daily logs | **2** | Runs silently in the background and changes nothing yet |
| Experiments | Reminder times | **2** | Too few days to prove anything |
| Camera form, gait, 3D lab, rehab angles | Video, phone sensor | **2** | Never checked against lab equipment on real people; knee angle about 12° off a lab system |

**Speed.** Every rule-based feature takes 1–17 milliseconds on the phone and works offline. The only online features are the Performance Lab 3D analysis and Muhammad's AI replies.

**Biggest wins from here, in order:**
1. ✅ One rule for "lighter vs more" (done today).
2. Record whether each change helped (did the person do better next session?), first silently, then use it to tune.
3. A steadier recovery trigger: two low days in a row, or a 7-day average, instead of one day.
4. **Accuracy check with a Dubai clinic.** Clinics are listed in your plans folder. Until it's done, camera correctives stay "practice" suggestions.
5. A smarter calorie estimate, and a richer check-in for people without a watch.

**Never say in marketing:**
- "accurate" or "validated"
- "diagnose", "detect illness", "clinical", "medical-grade" or "physio-approved"
- "AI that learns you"
- "like MacroFactor"
- supplement or blood advice presented as medical
- anything about fertility
- results in a set time

**Honest wording you can use:** *"Adjusts to your own data with clear rules, and a real coach in the loop."*

---

## Part 4: can we launch right away?

**Honest answer: not to the public App Store today. You can start a small private test with real clients within days.**

### What's ready
- The app works end to end on your iPhone, offline, with over 360 unit test files and over 60 browser tests passing.
- The safety checks, privacy rules and coach approval steps are in place.

### What blocks a public launch (in order)

| # | Blocker | Who | Rough time |
|---|---|---|---|
| 1 | **The app's name.** You've decided to rename. The name must be fixed before the App Store listing, the website and the bundle ID | You | 1 decision |
| 2 | **Server (Supabase) set-up.** Accounts, keys, running the database script. Without it there is no coach link, no sync and no Muhammad AI. Checklist: `docs/SERVER-SETUP-CHECKLIST.md` | You (with me) | 1–2 days |
| 3 | **Apple developer account (paid team).** Ask your developer to add your Apple ID as Admin. Without it, builds expire weekly (the current one ends **15 Dec, about 5:50 am**) and you can't submit | You / your developer | Days |
| 4 | **Privacy policy and terms** hosted at a web address, linked in the app. Needed by Apple, through compliance-checker | Me to draft, you to approve | 1–2 days |
| 5 | **"Delete my account" inside the app, including on the server.** Apple rule 5.1.1(v) | Me, once the server exists | 1 day |
| 6 | **Legal check with a UAE lawyer:** (a) whether health data must stay in the UAE (Law 2/2019); (b) whether rehab counts as a medical device (EDE registration). Decision D-013 is still open | You and a lawyer | Weeks |
| 7 | **Sign-offs:** a physiotherapist for rehab, a dietitian for allergens and diets, a pharmacist for supplement doses | You arrange; I prepare the packs | Weeks |
| 8 | **Payments:** App Store subscriptions or Stripe, plus price | You decide; I build | Days |
| 9 | **App Store listing:** screenshots, description, health-data answers | Me to draft, you to approve | 1–2 days |

### Recommended path

1. **This week: private test.**
   - Set up the server.
   - Ask your developer for the paid team.
   - Then invite **5–10 of your own clients** through TestFlight.
   - Keep **rehab switched off or labelled "exercise guidance, not treatment"**, and keep camera features as "practice feedback".

   This is coaching your own clients, not a public medical claim, so it carries the least risk.
2. **Next 2–4 weeks: soft launch.**
   - Decide the name.
   - Publish the privacy policy.
   - Add in-app delete.
   - Add payments.
   - Submit to the App Store as a **fitness and coaching app**, with rehab left out or clearly limited.
3. **After the lawyer and the clinic check: full launch.** Add rehab and the measurement features once the legal answer and the accuracy check are in.

**Important now:** the phone build expires on **15 Dec at about 5:50 am**. After that, the app won't open until it's rebuilt. Plug the phone in and unlock it, and I'll reinstall.

---

**Browser test results for this round.** 64 browser tests were run. Two failed while four ran at once on the nearly full disk:
- Performance Lab: a click timed out.
- Navigation: a scroll check failed.

Both pass when run alone. The training-plan tests were run again after the "lighter + one more set" fix, and they pass.
