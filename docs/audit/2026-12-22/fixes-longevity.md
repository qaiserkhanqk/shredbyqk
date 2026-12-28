# Longevity fixes: blood reports, the four results, genes, skin, scalp and hair

Branch `claude/5s-fix-longevity`. Written 22–23 Dec 2026 against audit `04-longevity-clinic.md` and research `R2-medicine-labs-genes-skin.md`.

Each finding was checked in the code before anything was changed. Status words used below:

- **Fixed**: changed in code, with the test that proves it.
- **Already fine**: checked, no change needed.
- **Needs a named review**: built and switched off until a clinician signs the rule. The register id is given.
- **Cannot be done in code**: says why and what it needs.

No reviewer name, registration or approval was invented. All three registers are empty.

---

## 1. The audit's ten findings

| # | Finding | Status | What was done | Test |
|---|---|---|---|---|
| 1 | A blood result changes nothing in the plan because `REVIEWED` is empty | **Needs a named review** (gate kept, never filled) | New "Your plan from this report" card on the blood plan screen. For each out-of-range marker it shows four levers (food, training, movement, recovery and sleep), the suggestion, why, the source, the review status and what to re-test and when. Declared conditions and medicines hold or reword a suggestion. One line tells the member: suggestions join the plan once a clinician has reviewed the rules. One signature per rule in `js/bloods-rules.js REVIEWED` turns that rule on; no other code change is needed. | `tests/bloods-report-plan.test.mjs`, `tests/bloodsplan.test.mjs`, `tests/bloodsplan-ui.cjs` |
| 2 | The camera cannot name a skin or scalp problem | **Already fine**, and kept that way | No condition is named anywhere. New "Your skin, in short" card ranks what we see, what may be contributing, what to try for 4 weeks and when to see a dermatologist. It speaks only of visible signs and says what the camera cannot tell. | `tests/skin-rules.test.mjs`, `tests/skinroutine-ui.cjs` |
| 3 | Genes is a dead tile and a hidden demo | **Fixed** (honest version) | The dead tile now opens a guide: what a gene report can and cannot tell you, what to ask before a test, when to see a doctor. An adult can keep one private note of a result they already have from a clinical lab. See section 4. | `tests/genes.test.mjs`, `tests/genes-ui.cjs` |
| 4 | The routine suggests medicines (benzoyl peroxide, adapalene, azelaic acid) | **Fixed** | Removed from every automatic suggestion and from the "more ingredients" list. Replaced by "a pharmacist or dermatologist can advise on …" lines. `js/longevity-plan.js:10` ("no medicine is ever suggested") is now true. Old stored lines that named them are rewritten on load. | `tests/skinroutine.test.mjs`, `tests/skincheck.test.mjs`, `tests/domaintrain-skin.test.mjs`, `tests/hair.test.mjs`, `tests/skin-rules.test.mjs` |
| 5 | Supplement doses from a blood result contradict three statements elsewhere | **Fixed** (the statements) | The stale comments in `js/bloods.js`, `js/bloods-rules.js`, `js/bloods-signup.js` and `docs/bloods-rules.md` now say what the code does. The supplement gate itself belongs to the nutrition helper and was not changed here. | `tests/supplements.test.mjs` still passes |
| 6 | Reference ranges and urgent thresholds have no per-marker source | **Fixed in part; needs a named review** | `docs/clinical-review/bloods.md` sections 2–4 list every number the rules use, every "go to a doctor today" line and every typical range, each with a verified source or a `[J]` label (42 `[J]` items). A biochemist must sign the table. The safeguard stays: without the lab's own printed range a result makes no suggestion. | `tools/clinical-review-bloods.mjs` regenerates the pack from the code |
| 7 | Biological Age prints one year and is unproven for these members | **Fixed in part** | Every estimate now carries one line: "An estimate from your blood results, based on US research. Anaemia, an infection or a hard training week can throw it off." When the panel has no CRP or lymphocyte %, the screen says so and tells the member to ask the lab to add both. "How it works" is two short paragraphs with PMIDs. Still shown as one number beside the member's age: the published method gives one number and no error band we can cite, so we did not invent one. | `tests/lg-four-ui.cjs`, `tests/lg-core.test.mjs` |
| 8 | Two Fitness Age methods; one source cited to two journals | **Fixed** | One method. The equation, the reference table and the nearest-group rule now live only in `js/fitnessage.js`; `js/lg-core.js` imports them. The Longevity row, the Fitness estimate screen and the four results all show the nearest age group. The whole-year figure stays as a second line ("As one number: about 57") and in the weekly report and board. The journal is Mayo Clinic Proceedings everywhere (Nauman 2017, PMID 27866655). | `tests/fitnessage.test.mjs` (new block), `tests/longevity2.test.mjs`, `tests/e2e.cjs`, `tests/fitage-rhr.cjs` |
| 9 | Skin and hair read other data but only produce one card | **Fixed in part** | The new summary uses the same inputs (cycle phase, sleep, stress, water, food, sun, products, declared conditions, ferritin and thyroid results) and ranks them. An unknown input is listed as "not known yet", never guessed. Every "see a doctor" line is kept. A blood result still does not change the meal plan from here: that waits for finding 1. | `tests/skin-rules.test.mjs`, `tests/beauty-focus.test.mjs` |
| 10 | Uncited timings and bands; paid placement switched on against the 9 Dec note | **Fixed** (placement) and **labelled** (the rest) | Paid placement is off in effect: `sponsoredAllowed()` needs a product catalogue and a recorded advertising approval, and neither exists. The owner's switch is left as QK set it. Uncited numbers are labelled `[J]` and listed in section 5. | `tests/skin-rules.test.mjs`, `tests/beauty-focus.test.mjs` |

## 2. The audit's ranked fixes

| # | Fix | Status |
|---|---|---|
| 1 | Get the blood rules reviewed | **Needs a named review.** Pack: `docs/clinical-review/bloods.md` (17 rules, 8 guards). |
| 2 | Do not ask the member to "accept" changes that will not happen | **Fixed.** The screen says "N ideas to discuss. Your plan stays as it is." |
| 3 | Medicines in the skin routine | **Fixed.** See finding 4. |
| 4 | Camera adds a product by itself | **Fixed.** A photo finding now makes an offer ("Try it" / "Not now"). Only the calming step for redness applies by itself, because it removes actives and adds none. |
| 5 | Genes tile wording | **Fixed.** See finding 3. |
| 6 | Stale statements | **Fixed.** See findings 5 and 8. |
| 7 | Source per range and threshold | **Fixed in part; needs a biochemist.** See finding 6. |
| 8 | Retire one Fitness Age method | **Fixed.** See finding 8. |
| 9 | Biological Age with an honest band, and how many members can expect a result | **Fixed in part.** Limits and the missing-marker line are shown. How many members get a result **cannot be done in code**: it needs a sample of real local lab reports. |
| 10 | Scalp and hair wording | **Fixed.** "Usually settles by itself" and "does no harm" are gone; the vaping and sweat lines are softened. |
| 11 | Skin-tone question, with a dermatologist setting what follows | **Cannot be done in code alone.** The question is easy; what it changes is a clinical decision. Listed as an open question in `docs/clinical-review/skin-hair.md`. |
| 12 | Check the face and scalp numbers on real photos across skin tones | **Cannot be done in code.** Needs consented photos and a dermatologist to grade them. Until then no score is called a result. |
| 13 | Live links that change the plan (low ferritin moves iron-rich dishes up) | **Needs a named review.** Built as rule `hair.ferritin` (skin register) and the food lever of `hb.low.out` (blood register). Off until signed. |
| 14 | Gene reports: the five safeguards | **Fixed in part.** See section 4. |
| 15 | Paid placement | **Fixed.** See finding 10. |
| 16 | Shorter screens | **Fixed in part.** Sources sit behind a fold on the new cards. "How it works" on Biological Age and Fitness Age is shorter. The scalp first visit was not split over two sessions. |

## 3. What a member will notice

1. **Blood plan screen.** A new card, "Your plan from this report", above the old list. The old "accept" wording is gone; ideas are kept as notes for the doctor.
2. **Skin routine.** No benzoyl peroxide, adapalene or azelaic acid. A pharmacist line appears instead. The retinoid step is always "low-strength retinol (or retinal)".
3. **Skin routine after a photo check.** The app asks before adding a step. It no longer adds one silently.
4. **Members with a declared condition or medicine.** Leave-on actives (retinol, vitamin C, BHA, AHA) are held and shown as "ask your doctor or pharmacist first" until the dermatologist review is recorded.
5. **Skin screen.** A new card, "Your skin, in short". Today's focus folds under it.
6. **Hair.** The flakes card no longer names an ingredient; it points to a pharmacist.
7. **Longevity list.** The Genes row opens a guide instead of sitting greyed out.
8. **Longevity list and Fitness estimate screen.** Fitness Age shows an age group ("40–49"), with "As one number: about 44" under it. The arrow on the row moves only when the group changes.
9. **Biological Age.** A limits line under every estimate, and a plain note when CRP or lymphocyte % is missing.
10. **Dates in the four results.** The day a result belongs to now follows the phone's own time zone. It used to fall back to Karachi time for everyone.

## 4. Genes: what was built and what a real feature needs

Built:

- A guide screen (`#genes`): what a report can tell you, what it cannot, what to ask first, when to see a doctor, and what the app will never do. Sources sit beside each claim.
- One private note for adults. The member types the lab's name, the date, the test and the result in their own words. It is encrypted on the phone in its own store (`shred_genes`), never joined to the rest of the app's data, never sent, never interpreted and never used by any score (`WEIGHT = 0`).
- Three consent ticks before the first save. A delete button that removes the note and its key. "Delete my data" removes the store too.
- Pasted raw DNA data is refused. No file upload exists.
- Under-18s see the guide only.
- `js/specialist.js SAFEGUARDS` is unchanged: all five stay false, so the specialist-report fold stays off.

A real gene feature needs, and code cannot supply:

1. A clinical genetics partner who orders and interprets tests.
2. A laboratory accredited by the health authority. Raw consumer DNA files must never be interpreted (about 40% of variants in them are false positives; R2).
3. Written consent on the authority's form, and counselling before and after the test (UAE Federal Decree-Law 49 of 2023 on the human genome, Articles 4 and 6–10).
4. A doctor's approval for each test.
5. A check of the law in Pakistan.
6. A geneticist's review of every word shown. The pack is `docs/clinical-review/genes.md`.
7. A decision on where results would be stored if they ever left the phone.

"Fitness genes" and gene-based diets are not supported by the sports-medicine consensus statements in R2, so nothing of that kind was built.

## 5. Numbers that are our own judgement `[J]`

For the regulator file. None has a published source; each is labelled in the code.

- Re-check intervals: fitness 30 days, heart 14, skin 21, hair 28, bloods 90, body 28 (`js/lgnext.js RECHECK`).
- Skin summary re-check: 28 days (`js/skin-summary.js RECHECK_DAYS`), and the order in which "may be contributing" items are ranked.
- Every face and scalp cut-off (`js/scalp.js`, `js/skinscan.js`, `js/skincare.js`, `js/skinroutine.js`). Hand-set; not tested on real members.
- Recovery Health: four answers at 25% each, three complete days minimum, the bands (`js/lg-core.js`, marked `[Q]`).
- Healthspan cardio score: 60 points at your own age, 4 points per year either way (`js/longevity.js`).
- Board fitness points: 10 years younger is full marks, 10 older is none; an estimate counts for 45 days (`js/leaderboard.js`).
- Fitness Age: showing the nearest age group is our own convention. The range "about X to about Y" borrows the 2011 standard error because the 2017 paper's own figure was not in the abstract.
- Biological Age: offered for ages 20 to 84 only.
- Blood pack: 42 items in `docs/clinical-review/bloods.md`, each marked.

## 6. Rules waiting for a named review

| Register | File | Rules | Pack |
|---|---|---|---|
| Bloods | `js/bloods-rules.js REVIEWED` | 17 rule ids (10 that would change the plan, 7 doctor-only) and 8 condition guards | `docs/clinical-review/bloods.md` |
| Skin and hair | `js/skin-rules.js REVIEWED` | 17 rule ids: `skin.spf`, `skin.tinted`, `skin.cleanse`, `skin.niacinamide`, `skin.vitc`, `skin.retinol`, `skin.bha`, `skin.aha`, `skin.offer.tzoneOil`, `skin.offer.pigment`, `skin.calm.redness`, `skin.ask.breakouts`, `skin.ask.pigment`, `skin.ask.pregnant`, `skin.ask.condition`, `hair.dandruffShampoo`, `hair.ferritin` | `docs/clinical-review/skin-hair.md` |
| Genes | no register (nothing is prescriptive) | wording only | `docs/clinical-review/genes.md` |

Each pack is generated from the code (`tools/clinical-review-*.mjs`), so the wording a reviewer signs is the wording the member sees.

## 7. Decisions for QK

1. **Genes row is a button.** On 13 Dec QK said the tile should be greyed out and never a button. This task asked for the dead end to be removed, so the row now opens the guide. Say if it should go back.
2. **The gene note is live** although two safeguards in `js/specialist.js` (geneticist wording review; legal check for the UAE and Pakistan) are not done. The note is the member's own words, encrypted, on the phone only. Switch it off by hiding `#gnNote` if the legal check should come first.
3. **Leave-on actives are held** for members with a declared condition or medicine until a dermatologist signs. This is stricter than before.
4. **Paid placement** is off in effect. To turn it on, add the catalogue and record the advertising approval in `js/beauty/evidence.js SPONSORED_APPROVAL`.
5. **Cosmetic-strength azelaic acid** may be sold as a cosmetic (R2). It was left out to be safe. The question is in the skin pack.
6. **"Not answered" for conditions.** The sign-up question belongs to the journey helper. This area treats a member as "answered" when a flag is present or `S.food.supp.confirmedNone === true`. If the journey helper uses another key, `js/bloods-report-plan.js` needs one line changed.
7. **Fitness Age as one number** stays in the weekly report, the board and the Healthspan score. Changing those to groups would change scores members already have.

## 8. Not done, not checked

- No real member photo, blood report or gene report was used. All tests use made-up data.
- The face and scalp scores were not checked against a dermatologist's grading.
- UAE pharmacy status of each active was taken from the app's own list and R2, not from the regulator's database.
- Nothing was pushed, deployed or installed on a phone.
- Research reports R1 and R3 were read for this area: nothing in them changes a Longevity rule. R3 gives no WHO ferritin cut-off, so none was added.
- One browser check still fails and was left alone: `tests/screens-ui.cjs` "Nutrition: progress, plan and supplements first…". It is on the Nutrition screen, which this branch does not touch.
- `~/business/learnings.md` was not written to: this build's rules keep all writing inside the worktree.
