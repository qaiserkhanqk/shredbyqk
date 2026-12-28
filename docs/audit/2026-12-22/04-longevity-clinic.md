# 04 · Longevity as a "longevity clinic"

Audit date: 22 December 2026. Branch `claude/five-star` (4b89cbb0). Read-only: code was read, nothing was run, no test was executed.
Judged against: a longevity physician, a clinical biochemist, a clinical geneticist, a dermatologist / trichologist.

Labels used: **[R]** a published source is cited in the code · **[J]** the code says it is judgement · **[Q]** QK's product rule · **no source** = nothing cited where the number lives.

---

## 1. In one page

The ten findings that matter most, most serious first.

| # | Finding | Evidence |
|---|---|---|
| 1 | **A blood result does not change the meal plan, the workout or the recovery notes today.** Every rule that would do so needs a "recorded clinical review". The list of reviewed rules is empty, so every accepted suggestion is kept as a note only. The wiring to food and training exists and is tested, but it is switched off by that one empty list. | `js/bloods-rules.js:107` (`REVIEWED` is `{}`), `:25` ("Not reviewed by a clinician yet"); `js/bloodsplan.js:303` (`applied()`), `:315`, `:350`, `:373`; `js/food.js:515` |
| 2 | **The camera does not say what skin or scalp problem a person has, and the code is written so it never can.** There is no classifier. Face: a face-outline model (MediaPipe, 478 points) finds the zones, then hand-set pixel maths scores shine, redness, uneven tone, texture, dark spots, dark dots and red spots. Scalp: a brightness split of hair against scalp, plus counts of bright specks and shine. Every threshold was "set by hand on synthetic images" and nothing has been checked against a dermatologist or an instrument. The owner's goal ("tells you what problem you are facing") and the code are opposites here. | `js/skincheck.js:1-11`, `:370-375`; `js/skinface.js:1-3`; `js/skinscan.js:14-15`; `js/scalp.js:1-7`, `:233-246`, `:345-351`, `:488-489` |
| 3 | **Gene testing is not a feature. It is a greyed-out tile and a hidden demo.** The Longevity list shows a "Genes · Add a DNA report" tile that cannot be tapped. The "DNA and specialist reports" fold is behind a switch that is off, shows made-up figures, saves nothing, and refuses raw DNA files. Five safeguards must exist first (separate encrypted store, consent screen, tested deletion, geneticist review, legal check); all five are marked false. A dormant reader for eight DNA "traits" exists but no part of the app supplies data to it. | `js/biology.js:96`; `js/lg-flags.js:8`; `js/specialist.js:15-23`, `:31-35`, `:45-50`; `js/lg-ui.js:149-163`; `js/brain-signals.js:363-370`, `:405` |
| 4 | **The skin routine does add named actives, some of which the code itself lists as medicines in the UAE.** The routine can put in "Benzoyl peroxide wash (2.5%)", "Retinoid: adapalene 0.1% gel (or retinol)" and azelaic acid. Another file lists `bpo`, `adapalene` and `azelaic` as "medicines (or prescription-strength) in the UAE", and the shared plan layout promises "no medicine is ever suggested here". Two of these (salicylic acid on the T-zone, azelaic acid for pigmentation) are added automatically after the camera shows the same thing on two checks. | `js/skinroutine.js:108`, `:129`, `:217-223`, `:231-247`; `js/beauty/evidence.js:53-54`; `js/longevity-plan.js:10` |
| 5 | **The one live path from a blood result to a dosed recommendation is supplements, and it contradicts three statements elsewhere.** A low vitamin D, B12, omega-3, magnesium or folate result can produce a dosed card (for example vitamin D "up to 4,000 IU a day with a meal") if the person is an adult with no declared condition, medicine or pregnancy and the result has the lab's range. The blood files and the rules document say "never suggests supplements" and "no doses". This matches QK's supplements policy, but the comments and `docs/bloods-rules.md` are wrong. | `js/supplements.js:550-571`, `:631-700`; `js/bloodsplan-ui.js` (`suppCards`); `js/bloods.js:5`; `js/bloods-rules.js:5`; `docs/bloods-rules.md:8-9` |
| 6 | **Reference ranges have no per-marker source and are marked provisional.** About 75 markers carry a "typical" range that the file says is "PROVISIONAL until the clinical team approves them". The urgent thresholds (glucose, triglycerides, vitamin D, haemoglobin, platelets, eGFR, sodium, potassium, calcium) have no citation in the file. The safeguard is good: without the lab's own printed range a result triggers nothing except the urgent route. | `js/bloods.js:8-9`, `:20-105`, `:180-197`; `js/bloodsplan.js:57-61` |
| 7 | **Biological Age is a real published formula, used honestly, but unproven for these members.** It is clinical PhenoAge (Liu 2018, corrected 2019) from nine markers of one confirmed blood draw. The screen says it is from a US study and "how well it fits Pakistan and the UAE has not been checked". It still prints one whole-year age, which reads as more exact than the method is. | `js/lg-core.js:42-63`, `:71-110`; `js/lg-ui.js:143-144` |
| 8 | **Fitness Age is a questionnaire estimate against Norwegian adults, and two versions of it live in the app.** The new one shows an age band; the older one still shows a single age on the Longevity tile. The source journal for the same paper is given differently in two files. | `js/lg-core.js:143`, `:179-200`; `js/fitnessage.js:1-60`; `js/biology.js:21-27`; `docs/longevity/scoring-catalogue.md` |
| 9 | **Skin and hair do read sleep, stress, water, food, sun, heat, cycle and bloods in code**, and they are careful: an unknown input makes no card. But the output is one short "today's focus" card each, not a changed plan, and the blood link is "Ask your doctor about your ferritin". The patterns engine compares a person's own checks with their own logs and never claims a cause. | `js/beauty/focus.js:63-88`, `:92-104`, `:126-155`; `js/hair-ui.js:69-73`; `js/skin-ui.js:53`; `js/skincheck-ui.js:181-182` |
| 10 | **Many timings and bands are uncited judgement, and a compliance hold was overridden.** Re-check intervals (heart 14 days, skin 21, hair 28, bloods 90), the Recovery Health weights, the Healthspan score weights, every scalp and face cut-off, and the "resting rate 80 or more" trigger are [J] or [Q]. Paid product placement is switched on in code against a 9 December compliance note; the product list is empty, so nothing shows yet. | `js/lgnext.js` (`RECHECK`); `js/lg-core.js:266-289`; `js/longevity.js:30`; `js/scalp.js:51-68`; `js/heartplan.js:22`; `js/beauty/evidence.js:52`, `:66-69` |

**Short verdict.** The safety engineering is strong and the wording is disciplined. As a clinic it is a careful record-keeper with general advice attached. Three of the owner's four promises (camera names the problem; plans built from bloods; gene testing) are not delivered in the code that runs today, and two of them are blocked on purpose by rules that need a clinician, not more code.

---

## 2. What exists

| Feature | What it takes in | What it works out | What it changes elsewhere | What it remembers | Evidence |
|---|---|---|---|---|---|
| **Blood import** | PDF with text, a photo (text read on the phone), pasted text, or typed values | Finds marker names, value, unit, lab range and sample date. Nothing is saved until each row is ticked. Scanned PDFs are refused and a photo is asked for. | Nothing until confirmed | `S.longevity.importDraft`, `S.longevity.otherRows` | `js/bloodread.js` (header), `js/bloodimport.js` (header), `js/bloodimport-ui.js:182`, `:194`, `js/pdftext.js` (header) |
| **Blood log** | Confirmed results, about 75 markers in 11 groups | Converts units, refuses impossible values, flags urgent / review / outside / within, finds conflicts between two results | Safety banner; Longevity tile; urgent hold | `S.longevity.bloods` | `js/bloods.js:20-105`, `:121-139`, `:180-197`, `:230-312` |
| **Blood plan** | Latest result per rule marker, lab range, sex | Band (urgent / out / preferred / optimal / none), proposed food, training, recovery and reminder changes, a re-test date | **Today: only an urgent hold on training increases (7 days) and reminders.** Food and session changes are notes only (finding 1) | `S.bloodPlan` | `js/bloodsplan.js:51-73`, `:147-206`, `:303-305`, `:378-395` |
| **Re-test** | Sample date, rule's 8–12 weeks | A due date, not sooner than two weeks from now; weekly nudge, snooze 28 days; result older than 365 days is stale | Reminder only | in `S.bloodPlan` | `js/bloodsplan.js:135`, `:196`, `:472-485`; `js/bloods-rules.js` (`RETEST_WEEKS`, `NUDGE`) |
| **Blood trend** | Two or more results of one marker | Direction only, against the lab's range; "steady" within 5% [J] | Chart from the second result | – | `js/bloodsplan.js:602` (Fraser 2012 cited); `js/bloodchart.js` (header) |
| **Blood report (PDF)** | One collection | A private report made on the phone, no score | – | – | `js/bloodreport.js` (header only read) |
| **Supplements from bloods** | Blood signals except ferritin, age, pregnancy, medicines, conditions | Food card, and a dosed card only when every gate passes | Supplement cards | `S.suppCheck` for the separate "check what I take" | `js/supplements.js:70-130`, `:550-700` |
| **Biological Age** | 9 markers from one draw + age on that day | Whole-year estimate, or "on hold" with the reason | One next action | reads `S.longevity.bloods`, `S.lg.drawAge` | `js/lg-core.js:58-110`, `js/lg-model.js` |
| **Fitness Age (new)** | Age, waist, resting pulse sitting 5 min, activity minutes | Estimated fitness (mL/kg/min) and nearest age band | One next action | `S.lg.fit` | `js/lg-core.js:179-200`; `js/lg-ui.js:165-178` |
| **Fitness Age (old)** | Same idea, older tests | A single age, 18–90 | Longevity tile | `S.fitage` | `js/fitnessage.js:1-60`; `js/biology.js:21-27` |
| **Metabolic Health** | Waist, blood pressure, triglycerides, HDL, glucose | "n of 5 checked · n flagged"; never a percentage | 3 or more flagged → "prepare for my clinician" | `S.lg.metab` | `js/lg-core.js:222-251` |
| **Recovery Health** | Four morning answers, 3+ full days in 7 | 0–100 weekly figure with bands 75 / 50 | Next action | reads `S.readiness` | `js/lg-core.js:266-296` |
| **Healthspan fitness score (older)** | Sit-and-rise, one-leg stand, push-ups, waist, resting pulse, optional grip | Six weighted domains, weakest lever | Suggests what to work on | – | `js/longevity.js:30`, `:59-70`, `:163-176` |
| **Heart / HRV** | Fingertip on the phone camera; Apple Health resting rate | Heart rate, RMSSD, HRV against the person's own normal | A heart plan of general cards; "an easier day" card when HRV is low | `S.vitals` | `js/heartplan.js:22-66`; `js/vitals.js` (header only) |
| **Skin check (camera)** | Several video looks at the face | 0–100 "how visible" scores per zone for 8 signs; counts of dark dots and red spots; quality checks | Ingredient suggestions, habits, the routine's automatic adjustments | `S.skinCheck.checks` (numbers; photo stays on the phone) | `js/skincheck.js:12-45`, `js/skinscan.js:1-15`, `:185-225` |
| **Skin routine** | Type, sensitivity, concerns, pregnancy status, prescriptions, latest check | Morning and evening steps, retinoid build-up, one automatic adjustment at a time with Undo, re-check at 5 weeks | The daily tracker | `S.beauty.skin`, routine state | `js/skinroutine.js:47-54`, `:76-135`, `:211-256` |
| **Skin log** | Weekly self-ratings, progress photos, city | Sun advice from an estimated UV index, routine streak | – | routine ticks, ratings | `js/skin.js:18-36`, `:130-136` |
| **Scalp scanner** (prototype, on by default) | Five guided views, hair-vs-scalp tone answer, wash day, four self-ratings, three red-flag ticks | Share of scalp showing, parting width (kept for tracking, no longer shown as numbers), light specks, shine | A scalp plan of general cards | `S.beauty.hair.scalp.scans` | `js/proto-flags.js` (`scalpScanner: default true`); `js/scalp.js:233-299`, `:459-483`, `:503-523` |
| **Hair** | 11 profile questions, weekly 60-second comb count | Care cards, red flags, own-trend of the count | – | `S.beauty.hair.profile`, `.counts` | `js/hair.js:34-46`, `:77-90`, `:101-130` |
| **Family history** | Twelve conditions, relative's role, age band | A "mention to your doctor" list, blood tests to ask about, optional emphasis of general advice | Only if the person switches it on; never changes a target | `S.family` | `js/family.js:19-32`, `:212-256` |
| **Genes** | Nothing | Nothing | Nothing | Nothing | finding 3 |
| **Review my body (twin)** (prototype, on by default, adults only) | Steps, sleep, mood, pulse, waist, HbA1c, fitness estimate, workouts | Side-by-side 7 to 365-day comparisons | "nothing in your plan changes" | 730 days of history [J] | `js/proto-flags.js` (`bodyReview`); `js/twin/core.js:1-18`; `js/twin/records.js:1-20` |

What leaves the phone: the coach sees blood plan data only if `S.profile.shareBloods === true`, never ferritin (`js/bloodsplan.js:398-418`, `js/sync.js:389`). Family history goes only as condition names after a preview is approved (`js/sync.js:440-444`). Skin, hair, scalp, cycle and DNA are in the coach-private list (`js/brain-today.js:269`). Whether a whole-account backup carries these was not found in `js/sync.js` and is not checked further.

---

## 3. Intelligence: how individual is each feature?

| Feature | Individual to this person | Generic |
|---|---|---|
| Blood flags | Yes: their value, their lab's range, their sex, their unit | The typical range and the urgent cut-offs are the same for everyone and uncited |
| Blood plan | The proposals are specific (which marker, which side, which dishes) | None of it is applied (finding 1). Inside the lab's range the app's "optimal" band changes nothing either, so each rule's "borderline" action list can never fire (`js/bloodsplan.js:68-72`). `docs/bloods-rules.md:15-19` still describes a borderline band and a fallback to the typical range; both are out of date |
| Supplements from bloods | Strongly gated on age, pregnancy, medicines, conditions, lab range | Doses are fixed bands, not weight or level based |
| Biological Age | Their nine markers | The formula's population (US) |
| Fitness Age | Their answers | Norwegian reference; self-reported activity |
| Metabolic Health | Their five checks; waist cut-off by region (South Asian 90/80, Middle East 94/80) | Published thresholds |
| Heart plan | HRV vs their own baseline; resting rate over the last 5 readings | Ten of the eleven cards are the same for everybody (`js/heartplan.js:49-60`) |
| Skin check | Scores are relative to the person's own face in that photo; comparisons only in similar light | Thresholds are engineering settings |
| Skin routine | Genuinely built per person: type, sensitivity, concerns, pregnancy, prescriptions, under-18, zone findings | Ingredient knowledge is a fixed table |
| Scalp plan | Their ticks and their Hair answers decide the cards | "A photo reading alone never adds a product" (`js/scalp.js:457`) |
| Hair plan | Wash, heat, tight styles, colour, swimming, water, diet, recent events, Gulf location | Standard dermatology-association advice |
| Today's focus (skin, hair) | Compares yesterday with the person's own median for water and food | Card texts are fixed |
| Family history | Their noted conditions | The advice is said to be "general advice that suits everyone" |

The most individual pieces of real intelligence are the skin routine builder, the supplement gate and the blood safety logic. The least individual are the heart plan and the scalp plan.

---

## 4. Cross-effects

### 4a. Does a blood result change anything else, in code?

| Target | Link in code? | State today |
|---|---|---|
| Meal plan order | Yes: `BP.rankPlan(plan, BP.foodBias(...))` (`js/food.js:515`) | **Dead today.** `foodBias` reads `applied()`, which is empty (`js/bloodsplan.js:303`, `:315`) |
| Workout (lighter day, easy cardio) | Yes: `forSession()` (`js/bloodsplan.js:350`) | **Dead today**, same reason |
| Training progression | Yes: `adjust()` (`js/app.js:1055`, `js/bloodsplan.js:387`) | **Live.** Urgent result → "No increase this week: please see your doctor about your blood result first." for 7 days or until marked seen |
| Recovery notes on Today | Yes: `todayNotes()` (`js/bloodsplan.js:373`) | **Dead today** |
| Supplements | Yes: `SUPP.fromBloods(...)` | **Live**, gated (finding 5) |
| Skin / hair focus | Yes: ferritin, vitamin D, TSH, zinc (`js/beauty/focus.js:88`, `:92-104`) | **Live**, as an "ask your doctor" card only; adults only; results older than 365 days ignored |
| Biological Age, Metabolic Health | Yes (`js/lg-model.js`) | **Live** |
| Family history | Yes: which suggested tests are already on file (`js/family.js:243-251`, `js/bloods-ui.js:309`) | **Live** |
| Daily "brain" | `readBloods` (`js/brain-signals.js:33`) | Exists; the rules it feeds were not read |
| Coach | `forSync` | Live only with the person's opt-in |

So the honest answer to "plans built from blood reports, showing how nutrition, workout, movement and recovery each contribute": the preview screen shows those four areas as proposals, and after "accept" the toast says "Kept as notes. Your plan has not changed." (`js/bloodsplan-ui.js:37`).

### 4b. Do skin and hair read cycle, food, water, sleep, stress?

| Input | Skin | Hair / scalp | Code |
|---|---|---|---|
| Sleep | Card after a poor night | Card that says no study links one night to hair | `js/beauty/focus.js:68-69`, `:137`, `:146` |
| Stress (body load or check-in) | Card | Card | `:70-76`, `:132`, `:147` |
| Water | Card when yesterday was under 60% of own usual; says evidence is weak | Not used; says so | `:77-78`, `:149`, `:119` |
| Food | Refined carbs and dairy vs own median, only if breakouts are a concern | Low intake vs targets | `:79-87`, `:144-145`, `:133` |
| Cycle | "The week before your period" card; patterns by logged period dates | First-week iron-food card (marked [J] when shedding is not a concern) | `:128-129`, `:134`, `:143`; `js/cycle/skintags.js:1-9` |
| Sun, heat | UV estimated from the sun's height and city, not a live reading | Same | `js/skin.js:18-36`; `js/beauty/focus.js:135-136`, `:142` |
| Training | "After training: rinse" | – | `:148` |
| Bloods | Zinc only | Ferritin, vitamin D, TSH, zinc | `:91` |

These are real code paths. Their limit: they produce up to four short cards (`CUT.max: 4`), and do not change the routine or the plan. The routine itself changes only from the person's answers and the camera's zone findings.

### 4c. Links that are only a sentence

- Scalp plan → sleep, stress, movement, protein: fixed cards shown when the person ticked shedding or itch. No sleep or stress data is read there (`js/scalp.js:475-480`).
- Skin plan → food and sleep: "Fewer fast carbs", "Sleep 7 to 9 hours", "Colourful fruit and vegetables" appear from skin scores or always; the food log is not read (`js/skincare.js:337-365`).
- Heart plan → food, salt, alcohol, sleep: fixed cards (`js/heartplan.js:55-60`).
- Family history → training and food: text only, and only when switched on (`js/family.js:212-221`).
- Review my body: shows records side by side; by its own description changes nothing.

### 4d. Missing links

- Blood result → skin routine or hair plan (for example low ferritin changing the hair plan's food cards). Only the "ask your doctor" card exists.
- Skin or scalp finding → meal plan.
- Heart / HRV → Longevity results. Recovery Health uses morning answers, not HRV.
- Cycle phase → skin routine steps (only a focus card and a pattern line).
- Genes → anything.

---

## 5. Against the specialist

### Longevity physician

Works: one confirmed draw per estimate; holds for illness, urgent values, missing markers, unit mismatch (`js/lg-core.js:71-110`); "Not a diagnosis"; safety is always the first next action (`:306-313`).

Gaps:
- No blood pressure history, no medicines list feeding the results, no smoking or alcohol status in any score read here.
- Biological Age needs CRP, not hs-CRP, and lymphocyte %, which many UAE and Pakistan panels do not print. Expect most members to see "on hold". Only real reports can show how often.
- A whole-year age invites tracking small moves that are noise. No measurement-error band is shown on Biological Age (the old Fitness Age does have a range, `js/longevity.js`).
- Default time zone is `Asia/Karachi` in `js/lg-model.js`; a UAE member's "sample date" could shift by a day near midnight. Small, but it is a hard-coded default.

### Clinical biochemist

Works: unit is required; impossible values are refused; conflicts between two results are surfaced; lab range beats typical range; nothing acts without the lab's range; scanned PDFs are not guessed at.

Gaps:
- No source per reference range (`js/bloods.js:8-9`). A biochemist cannot sign what has no citation.
- No fasting status on glucose and triglycerides was seen in the rule logic (not checked in the entry form).
- Trend "steady within 5%" is one figure for every marker [J]; real biological variation differs widely by marker (the file cites Fraser 2012 but uses one number).
- Photo reading accuracy on real UAE and Pakistan lab layouts is unknown. Only real reports can settle it.
- `js/bloods-signup.js` says reminders are "three at most"; the rules file sets no cap.

### Clinical geneticist

There is nothing to assess as a service. What exists is a correct refusal: raw files are recognised by name and first lines and turned away (`js/specialist.js:25-35`), no variant is named, weight in every score is zero (`:13`). The five missing safeguards are the right ones. The dormant trait list includes "hairThinning", "appetite" and "vitaminD" (`js/brain-signals.js:365`); a geneticist should rule on whether consumer-grade trait calls are fit to show at all before that is ever switched on.

Wording that goes beyond the feature: the tile says "Add a DNA report" (`js/biology.js:96`) while no report can be added.

### Dermatologist / trichologist

Works: red-flag lists for moles, scarring breakouts, rashes, bald patches, sore scalp (`js/skin.js:131-136`, `js/skincare.js:132-138`, `js/hair.js:66-75`); retinoids blocked in pregnancy, trying and breastfeeding; nothing added on top of a prescription; under-18 limits; comparisons only in similar light; honest "what a camera cannot see" list (`js/skincheck.js:370-375`).

Gaps and wording to check (exact quotes):

| Wording | Where | Concern |
|---|---|---|
| "Look for an anti-dandruff shampoo with zinc pyrithione, selenium sulfide or salicylic acid." | `js/hair.js:114` | Names a condition type and active ingredients. Triggered by the person's tick, not the photo. Whether each active is a cosmetic or a pharmacy product in the UAE needs checking |
| "Benzoyl peroxide wash (2.5%)" | `js/skinroutine.js:108` | Listed as a medicine in `js/beauty/evidence.js:54` |
| "Retinoid: adapalene 0.1% gel (or retinol)" | `js/skinroutine.js:129` | Same list. A named drug and strength |
| "so azelaic acid was added in the morning and a tinted sunscreen suggested." | `js/skinroutine.js:222` | Added automatically from two camera checks showing "pigmentation" at 50 or more on an unvalidated scale (`:52`, `:66`) |
| "so salicylic acid was added on your T-zone 3 evenings a week" | `js/skinroutine.js:220` | Added automatically from camera shine |
| "Sweat and oil left on the skin can bring on spots." | `js/skincare.js:347` | States a cause |
| "If you smoke or vape, stopping is the single biggest everyday change for how skin ages." | `js/skincare.js:320` | Strong claim; the source is a review on smoking, vaping is not covered by it |
| "Face exercises, 30 minutes a day … women's cheeks looked fuller after 20 weeks." | `js/skincare.js:349` | 16 women, uncontrolled; the card does say so |
| "Under-eye shadows often come from genetics, thin skin and the light." | `js/skincare.js:119` | States causes |
| "Shedding often follows stress by about 3 months … usually settles by itself within about 6 months once the cause has passed." | `js/scalp.js:476` | States a cause and a course. The Hair page's own version is more careful: "This page cannot tell why your hair is shedding; a doctor can." (`js/hair.js:118`) |
| "Scalp massage, 4 minutes a day … men who did this every day had thicker hair after 24 weeks … It costs nothing and does no harm." | `js/scalp.js:478` | Nine men; "does no harm" is not shown by that study |
| "Low vitamin D is very common in the UAE despite the sun." / "2 in 3 had low vitamin D" | `js/hair.js:122` | One study of women in Al Ain, generalised |
| "In studies, people with hair loss more often had results like this, but that does not show it is the reason for yours." | `js/beauty/focus.js:100` | Names a condition; carefully hedged. Uses the typical range when no lab range exists, unlike the blood plan |
| "Many women with breakouts notice more of them in the week before a period." | `js/beauty/focus.js:143` | Fair summary of the cited studies |
| "Salt raises blood pressure." | `js/heartplan.js:58` | Cause stated; well supported |
| "Light specks are visible near your part." with "A photo cannot tell dandruff from lint, dust, product residue or glare." | `js/scalp.js:488-489` | Good practice; the model wording for the rest |

Structural gaps for a dermatologist: no Fitzpatrick skin-tone question was seen in the routine questions (pigment risk from acids and retinoids differs by tone, and the user base is mostly South Asian and Arab); the face scores are untested on darker skin; no lesion check exists (rightly) so "skin scan" must never be sold as mole checking; scalp skin is not read at all when hair is lighter than or like the scalp (`js/scalp.js:407`).

---

## 6. Ease

| Screen · element | Problem |
|---|---|
| Biological Age · "How it works" fold | Two long paragraphs with nine marker names and a method string (`js/lg-ui.js:143-144`). Could be three bullets |
| Biological Age · DNA fold (when on) | Seven blocks of text, four inputs and a disabled button to show a demo (`js/lg-ui.js:151-162`) |
| Fitness Age · form | Seven number boxes on one screen (`js/lg-ui.js:171-176`) |
| Blood plan · preview | The person accepts proposals and is then told the plan has not changed (`js/bloodsplan-ui.js:37`). This will read as broken |
| Bloods · import | Four ways in (PDF, photo, paste, type), then row-by-row ticking. Safe, but many steps for a 30-marker report |
| Skin · check result | Each zone gives an observation, a limit and a next step (`js/skinscan.js:210-215`): three lines of text per zone |
| Scalp · first visit | Five views, a tone question, a wash-day answer, four ratings and three red-flag questions before any result (`js/scalp.js:29-40`, `:317-326`) |
| Hair · profile | Eleven questions, several multi-tick (`js/hair.js:34-46`) |
| Longevity home | Up to eleven record rows plus a dead Genes tile (`js/lghome.js`, `js/longevity-ui.js:102-107`) |
| Jargon seen in member text | "HRV", "zone 2", "non-comedogenic", "chelating shampoo (with EDTA)", "dimethicone", "glycaemic", "DunedinPACE", "methylation" |
| Evidence cards | Every card carries a source line with journal and DOI. Good for regulators; heavy for a member. Skin already hides the level label; the same fold could hide sources by default everywhere |

---

## 7. Ranked fixes

| # | Fix | Size | Code alone? | Needs from QK |
|---|---|---|---|---|
| 1 | Get the blood rules reviewed by a named clinician and record each one in `REVIEWED`. This single act turns on food, training and recovery changes from bloods. Start with vitamin D, B12, LDL, HbA1c | Small in code | No | A doctor's signed review per rule |
| 2 | Until then, change the preview so it does not ask the person to "accept" changes that will not happen. Say plainly: "Suggestions to discuss; your plan stays as it is" | Small | Yes | – |
| 3 | Decide the skin-routine medicines question: either remove benzoyl peroxide, adapalene and azelaic acid from the routine and the auto-adjust loop, or move them to "ask a pharmacist" wording. Make `js/longevity-plan.js:10` true | Small–medium | Mostly | A decision, and a UAE pharmacy-status check for each active (also zinc pyrithione, selenium sulfide, salicylic acid) |
| 4 | Stop the camera adding a product on its own (salicylic and azelaic auto-adjust). Follow the scalp rule: a photo reading alone never adds a product; ask the person first | Small | Yes | – |
| 5 | Fix the Genes tile wording ("Coming later", not "Add a DNA report"), or remove the tile | Small | Yes | Decision |
| 6 | Correct the stale statements: `js/bloods.js:5`, `js/bloods-rules.js:5`, `docs/bloods-rules.md:8-19` (supplement doses; borderline band; typical-range fallback), scoring catalogue "default off", the "three reminders" line, the two different journals for the same Fitness Age source | Small | Yes | – |
| 7 | Add a source per reference range and per urgent threshold, or label each [J]. Have a biochemist sign the table | Medium | No | Clinical biochemist |
| 8 | Retire one of the two Fitness Age methods, or label the old tile clearly as the older estimate | Small | Yes | Decision |
| 9 | Show Biological Age with an honest band, not a single year, and say how many members can expect a result given local panels | Small | Partly | A sample of real lab reports |
| 10 | Align the scalp card "usually settles by itself" with the Hair page's careful wording; remove "does no harm"; soften the smoking / vaping and sweat lines | Small | Yes | – |
| 11 | Add a skin-tone question to the routine and have a dermatologist set which acids and retinoid schedules follow from it | Medium | No | Dermatologist |
| 12 | Validate the face and scalp numbers on real photos of members across skin tones and hair types before any score is called a result | Large | No | Real photos with consent; a dermatologist to grade them |
| 13 | Make the live links do more than a card: for example, a confirmed low-range result plus a hair concern moves iron-rich dishes up in the meal plan (once rule 1 is done) | Medium | After fix 1 | – |
| 14 | Gene reports: build the five safeguards in `js/specialist.js:15-21`. Until then say publicly that gene testing is not offered | Large | No | Legal check (UAE, Pakistan), a genetic counsellor, a storage decision |
| 15 | Paid placement: keep `SPONSORED_ON` consistent with the compliance position before any product is added to the empty list | Small | Yes | Decision; advertising approval |
| 16 | Shorten: hide sources behind "More" on every plan card; three-bullet "How it works"; split the scalp first visit over two sessions | Medium | Yes | – |

Thresholds with no citation or a [J] / [Q] label, for the regulator file: all `CUT` values in `js/scalp.js:51-68` and `:352-363`; face-scan settings (`js/skinscan.js:14-15`); skin concern cut-offs 40 / 6 / 3 (`js/skincare.js:44-52`) and routine cut-offs 50 / 3 (`js/skinroutine.js:47-54`); `RECHECK` days (`js/lgnext.js`); freshness 120 days and defer 3 days (`js/lghome.js`); Recovery Health weights and bands (`js/lg-core.js:266-289`); Healthspan weights (`js/longevity.js:30`); resting rate 80 (`js/heartplan.js:22`); focus cut-offs (`js/beauty/focus.js:40-50`); blood trend 5% (`js/bloodsplan.js:602`); typical ranges and urgent limits (`js/bloods.js`); DNA weight 30% → 10% (`js/brain-signals.js:381`); twin history 730 days.

Nothing in this audit settles an open decision in `~/business/decisions.md`. Fix 3 and fix 14 bear on D-013 (medical-device status). No entry was added to `~/business/learnings.md` because this audit's rules forbid writing outside the audit folder.

---

## 8. Not checked

- No test, build or browser run. Every statement is from reading code.
- Read by header only (first lines), not line by line: `js/bloodread.js`, `js/bloodimport.js`, `js/bloodimport-ui.js`, `js/pdftext.js`, `js/bloodreport.js`, `js/bloods-tests.js`, `js/bloods-signup.js`, `js/bloodalerts-ui.js`, `js/bloodchart.js`, `js/coach-bloodplan.js`, `js/vitals.js`, `js/hr.js`, `js/heartbeat.js`, `js/hormones.js`, `js/suppcheck.js`, `js/bioscan.js`, `js/skinface.js`, `js/skinzones.js`, `js/skinactives.js`, `js/beauty/patterns.js`, `js/beauty/profile.js`, `js/twin/*`.
- Not opened: `js/bloods-ui.js`, `js/bloodsplan-ui.js` (two lines only), `js/skincheck-ui.js`, `js/skin-ui.js`, `js/skinroutine-ui.js`, `js/scalp-ui.js`, `js/hair-ui.js`, `js/family-ui.js`, `js/fitage-ui.js`, `js/brain-rules.js` blood rules, `js/gut.js`, `js/senses.js`, `js/owner.js`, the native `TextScanPlugin.swift`, `index.html`, all tests, and the research notes under `docs/research/`.
- So not verified: the exact words on most screens; the accuracy of fingertip heart rate and HRV; how well report reading works on real lab PDFs and photos; whether fasting status is asked; the product ingredient checker (`js/skincare.js:140-320`); the skin-type quiz; the full list of supplement gates below line 130 of `js/supplements.js`; whether a full-account backup uploads blood, skin or family data; the coach dashboard.
- Line numbers for `js/lghome.js`, `js/lgnext.js`, `js/lg-model.js`, `js/bloodsplan-ui.js` `suppCards` and `js/bloods-rules.js` constants are given by name, not number.
- Regulatory status of each skincare and scalp active in the UAE and Pakistan is a question for a pharmacist or lawyer, not something code can show.
- Only real members, real lab reports, real photos and named clinicians can settle: range sign-off, rule sign-off, camera validity across skin tones, how often Biological Age can be produced, and whether the wording holds up with a regulator.
