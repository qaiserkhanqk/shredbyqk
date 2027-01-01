# Clinical review pack: skin, scalp and hair

For: a dermatologist (and a pharmacist for the pharmacy lines). One sitting.
Generated from the code by `tools/clinical-review-skin.mjs`. Do not edit by hand.

## What you are signing

The app gives cosmetic and everyday guidance for skin, scalp and hair. It reads a phone photo with hand-set
pixel rules. There is no trained model. It reports **visible signs only** (shine, redness, uneven tone, dark spots,
visible texture, small dots). It never names a condition and every screen says "not a diagnosis".

What is fixed, whatever you decide:
- **No medicine is suggested.** These are treated as medicines in the UAE and never appear as a suggestion: bpo, adapalene, tretinoin, azelaic, minoxidil, ketoconazole, coal-tar, hydroquinone. Where one might help, the app says "a pharmacist or dermatologist can advise on ...".
- **A photo alone never adds a product.** After 2 usable photos in a row showing the same sign, the app makes an offer. The member taps "Try it" or "Not now". Only the calming change (it removes actives) applies by itself, with Undo.
- **Pregnant, trying or breastfeeding:** no retinoid, no leave-on salicylic acid, and "ask your doctor or pharmacist".
- **A prescription skin product:** the app adds no other active and says the prescriber decides.
- **Under 18:** no retinol or exfoliating acids; "check with a parent or carer".
- **A declared health condition or regular medicine** (Regular medicine; Kidney disease; Liver; Heart or blood pressure; Thyroid; PCOS; thyroidMeds; bpMeds; betaBlockers): leave-on actives are held behind "ask a pharmacist or dermatologist" until the rule below carries your review.
- **Paid placement** is off in effect. It needs a product catalogue and a recorded advertising approval. It never attaches to these cards: flakes, trigger, supplements, biotin, ironFood, vitD, eatEnough.

How to sign: fill the reviewer line under a rule. A developer then copies your name, registration and date into
`REVIEWED` in `js/skin-rules.js`. That register is empty today. Nobody may fill it without your review.

Source tags: **[P]** a PubMed record checked on 22 Dec 2026 (`docs/audit/2026-12-22/R2-medicine-labs-genes-skin.md`). **[J]** our judgement: no study sets this number or wording.

## Rules (17)

### `skin.spf`
- Type: Everyday care
- Shown when: Everyone.
- Exact member wording: "Sunscreen: broad-spectrum SPF 30 or higher, every morning."
- Source: [P] Daily sunscreen slowed visible skin ageing over 4.5 years (randomised trial, PMID 23732711).
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.tinted`
- Type: Everyday care
- Shown when: Pigmentation is a concern.
- Exact member wording: "A sunscreen tinted with iron oxides."
- Source: [P] Visible light darkens deeper skin tones; iron-oxide tints block it (PMIDs 25443629, 32335182, 33764577).
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.cleanse`
- Type: Everyday care
- Shown when: Everyone.
- Exact member wording: "Gentle cleanser; moisturiser matched to skin type."
- Source: [J] Standard dermatology patient advice. Not a trial result.
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.niacinamide`
- Type: Everyday care
- Shown when: Shine, pores, redness, pigmentation or breakouts is a concern.
- Exact member wording: "Niacinamide (2–5%), morning."
- Source: [P] Small trials: less shine and more even-looking tone (PMIDs 16029679, 12100180, 7657446). Low certainty.
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.vitc`
- Type: Leave-on cosmetic active
- Shown when: Pigmentation, dullness or lines; not sensitive skin; no prescription product.
- Exact member wording: "Vitamin C serum, morning."
- Source: [P] Plausible biology; clinical evidence limited and formula-dependent (PMIDs 28805671, 29104718). Low certainty.
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.retinol`
- Type: Leave-on cosmetic active
- Shown when: Adults; lines, breakouts, pores, pigmentation or dullness; never when pregnant, trying or breastfeeding; never with a prescription product.
- Exact member wording: "Retinol (or retinal), low strength, at night: 2–3 nights a week to start, one more night every 2 weeks if comfortable."
- Source: [P] Retinol improved fine lines in small trials (PMIDs 17515510, 18046911). The night schedule is judgement.
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.bha`
- Type: Leave-on cosmetic active
- Shown when: Oil, pores or breakouts; not when pregnant; no prescription product.
- Exact member wording: "Salicylic acid (0.5–2%), 2 evenings a week (3 on the T-zone after an accepted offer)."
- Source: [P] Over-the-counter options for breakouts have low-certainty evidence (Cochrane, PMID 32356369; AAD 2024, PMID 38300170). Frequency is judgement.
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.aha`
- Type: Leave-on cosmetic active
- Shown when: Adults; dullness or pigmentation; no prescription product.
- Exact member wording: "Glycolic, lactic or mandelic acid, 1–2 evenings a week."
- Source: [J] Judgement. No record checked for this session.
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.offer.tzoneOil`
- Type: Offer after repeated photo findings
- Shown when: Shine 50+ on forehead or nose on 2 usable checks in a row. Offered, never added.
- Exact member wording: "Your last 2 checks showed shine on your T-zone (forehead and nose). Try salicylic acid there 3 evenings a week, with a gel moisturiser?"
- Variant: Pregnant, trying or breastfeeding: "Try niacinamide there in the morning, with a gel moisturiser?"
- Source: [J] Judgement. The 50 cut-off and "2 checks" are hand-set; the camera scale is untested on real members.
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.offer.pigment`
- Type: Offer after repeated photo findings
- Shown when: Pigmentation 50+ in any zone on 2 usable checks in a row. Offered, never added.
- Exact member wording: "Your last 2 checks showed pigmentation. Switch to a tinted sunscreen and add niacinamide in the morning?"
- Source: [J] Judgement, built on the tinted-sunscreen sources above.
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.calm.redness`
- Type: Calming change (applies at once)
- Shown when: Cheek redness 50+ on 2 usable checks in a row. Applied at once because it only removes actives; Undo is offered.
- Exact member wording: "Your last 2 checks showed redness on your cheeks, so your routine is calmer: acids paused, retinol on fewer nights, niacinamide in the morning."
- Source: [J] Judgement (safer by default).
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.ask.breakouts`
- Type: Pharmacist or dermatologist line
- Shown when: Breakouts are a concern.
- Exact member wording: "A pharmacist or dermatologist can advise on washes, gels or creams for breakouts."
- Source: [P] The products with good evidence for breakouts are pharmacy or prescription medicines (AAD 2024, PMID 38300170), so the app does not pick one.
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.ask.pigment`
- Type: Pharmacist or dermatologist line
- Shown when: Pigmentation is a concern.
- Exact member wording: "A pharmacist or dermatologist can advise on creams for dark marks."
- Source: [P] Dark marks after inflammation: assessment and medicine choice are clinical (PMID 20725554).
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.ask.pregnant`
- Type: Pharmacist or dermatologist line
- Shown when: The member said pregnant, trying or breastfeeding.
- Exact member wording: "Pregnant, trying or breastfeeding: ask your doctor or pharmacist which products are suitable for you now."
- Source: [J] Judgement (safer by default).
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `skin.ask.condition`
- Type: Pharmacist or dermatologist line
- Shown when: A declared condition or regular medicine, and a leave-on active whose rule is not yet reviewed.
- Exact member wording: "You told us about a health condition or a regular medicine. A pharmacist or dermatologist can advise on whether these suit you:"
- Source: [J] Build brief two-tier rule, 23 Dec 2026.
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `hair.dandruffShampoo`
- Type: Pharmacist or dermatologist line
- Shown when: The member ticked flakes or an itchy scalp.
- Exact member wording: "An anti-dandruff shampoo from a pharmacy can help; the pharmacist can say which one suits you."
- Source: [P] Medicated shampoos are the standard first step for a flaky scalp (PMIDs 27148560, 25933684). Several are medicines, so the app names none.
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

### `hair.ferritin`
- Type: Pharmacist or dermatologist line
- Shown when: An adult with a ferritin result outside the range, under a year old.
- Exact member wording: "Ask your doctor about your ferritin (iron stores). No iron tablets without a doctor."
- Source: [P] Studies of iron and hair disagree (PMIDs 20947203, 14708596). No ferritin target for hair is set.
- Status: not reviewed

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## Which product comes first (21 rules, 30 Dec 2026)

The app shows one product for each step. First it removes everything that fails the safety checks above, every medicine,
and every product without a full ingredient list. Since 31 Dec 2026 three more kinds are left out of the steps, all our
judgement: creams and lotions made for the body (`tools/skin-body.json`), anything with sponge spicules (no independent
test together with retinol on faces was found), and, for the vitamin C and niacinamide steps, products where that ingredient
is not in the first third of the list. If nothing suits, a vitamin C or acid step is left out. The table's rules then only change the ORDER of what is left. They never block
a product or let one through. Members never see these labels. Two small pluses are not about skin: where a brand is from
(Korean 1.5 points, Japanese 0.75, Pakistani 0.5) and a real photo (0.2; 0.6 in the treatment steps, which is more than the half-point extras and less than every
rule of one point or more).

"Judgement" means no study was found that was free of seller money and done on faces like our members'. Who paid for each study:
`docs/research/skin-picks-evidence-2026-12-30.md`. The points behind each rule are all our judgement.

| Rule | For | Puts first | Basis | Studies (PMID) | What the evidence does not show |
|---|---|---|---|---|---|
| `pick.dry.humectant` | Dry skin | a moisturiser with glycerin or urea high in its list | Independent | 28166390, 42755659 | Studied in eczema and in dry feet with diabetes, not on healthy faces. |
| `pick.dry.rich` | Dry skin | a richer cream | Judgement | 28166390 | No kind of moisturiser was reliably better than another. |
| `pick.dry.ha` | Dry skin | low-weight hyaluronic acid, a small plus | Judgement | 38829483 | 36 people aged 60 to 80, on the legs. Only measured moisture rose; dryness scores and water loss did not differ. |
| `pick.dry.alcohol` | Dry skin | no drying alcohol high in the list | Judgement | 17578437 | 60 to 100% alcohol lowered skin moisture in 15 people but did not harm the skin barrier, and irritated less than washing; funding not stated. Not tested in face creams. High means the first third of the list; the pack does not give the amount. |
| `pick.dry.wash` | Dry or sensitive skin | a cream, milk or oil cleanser without soap or sulfates | Judgement | 29460655 | A review of washing found too few good studies to advise. |
| `pick.wash.oil` | Everyone, the only wash of the morning or evening | a gel, foam, milk or cream wash before a cleansing oil or balm | Judgement | 31157512 | Not because oil is harsher: of 20 people, 1 felt dry after the oil and 8 after a foaming cleanser. The two took off ordinary sunscreen about equally; the oil did better on waterproof sunscreen. Oils stay under Similar. |
| `pick.oily.light` | Oily skin, shine or visible pores | a light gel, fluid or lotion; not a rich cream | Judgement | none found | No good independent study of texture by skin type was found. No promise about pores. |
| `pick.oily.wash` | Oily skin, shine or visible pores | a gel or foaming cleanser | Judgement | 29460655 | Too few good studies. |
| `pick.oily.niacinamide` | Oily skin, shine or visible pores | niacinamide in the moisturiser | Judgement | 16766489 | Small study, mixed results, funding not stated. |
| `pick.combination.light` | Combination skin | a light lotion with glycerin; not a rich cream | Judgement | none found | No good independent study found. |
| `pick.normal.plain` | Normal skin | something neither very light nor very rich | Judgement | none found | No good independent study found. |
| `pick.sensitive.plain` | Sensitive or itchy skin | no fragrance and no drying alcohol | Judgement | 30370565, 31834575 | Contact allergy to fragrance mix 3.5% of people (paid by an industry-linked foundation). No trials of care plans for sensitive skin. |
| `pick.redness.plain` | Redness | no fragrance and no drying alcohol | Judgement | 30370565, 42876425 | The moisturiser trials found were paid by a seller or did not name who paid. |
| `pick.breakouts.light` | Breakouts | a light product, not a heavy or oily one | Judgement | 40765696, 16488305 | A link in 151 people, not proof; "pore-clogging" ingredients do not always clog in the finished product. |
| `pick.breakouts.niacinamide` | Breakouts | niacinamide in the moisturiser, a small plus | Judgement | 32356369 | Benefit unclear, low certainty. |
| `pick.pigment.tint` | Dark marks | a sunscreen tinted with iron oxides | Judgement | 24313385, 35290681 | 68 people with melasma, funding not stated; the review that agrees was paid by Beiersdorf. |
| `pick.pigment.cream` | Dark marks | niacinamide or vitamin C in the moisturiser, a small plus | Judgement | 21822427, 37128827 | 27 and 139 people, funding not stated. |
| `pick.sun.high` | Early lines, dark marks or redness | SPF 50 | Judgement | 23732711 | Daily sunscreen slowed skin ageing (903 adults, public funding). That SPF 50 is better than 30 for this is our judgement. |
| `pick.lines.cream` | Early lines | a moisturiser with glycerin or urea, a small plus | Judgement | none found | Softer look only. |
| `pick.dullness.cream` | Dull or rough skin | niacinamide or vitamin C in the moisturiser, a small plus | Judgement | 8651713, 9598014 | The better studies are of acids (74 and 75 people, funding not stated), which have their own step. |
| `pick.retinol.low` | The retinoid step, any concern | the lowest strength the pack gives; no strength given counts neither way | Judgement | 42653210, 17515510 | 0.1% did about as well as 0.25% in 28 women with lighter skin, without a no-retinol group. The older trial was on arms, average age 87. No independent proof on faces like our members'. |

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## "What may be contributing" lines (7)

Shown on the Skin page from the member's own logs. At most 3 at a time. Each is worded as "may", never as a cause.
The rank weights are our judgement [J].

| Id | Exact wording | Weight [J] | Source |
|---|---|---|---|
| cycle | The week before your period: many women notice more spots then. | 5 | [P] Stoll 2001, the menstrual cycle and acne (PMID 11712049, doi:10.1067/mjd.2001.117382); Geller 2014, flare before a period (PMID 25161758) |
| sleep | A short or poor night: faces look more tired and darker under the eyes after lost sleep. | 4 | [P] Sundelin 2013, sleep loss and how the face looks (PMID 23997369, doi:10.5665/sleep.2964) |
| stress | A demanding stretch: in one study, spots were worse around exams. | 4 | [P] Chiu 2003, acne and exam stress (PMID 12873885, doi:10.1001/archderm.139.7.897) |
| sun | Strong sun today: sun is the main everyday driver of uneven tone and dark marks. | 4 | [P] Hughes 2013, daily sunscreen and skin ageing, randomised trial (PMID 23732711, doi:10.7326/0003-4819-158-11-201306040-00002); Green 2011, sunscreen trial follow-up (PMID 21135266, doi:10.1200/JCO.2010.28.7078); World Health Organization UV index bands (convention) |
| gl | More sweet and refined food than your usual: in a 12-week trial, a lower-sugar diet went with fewer spots. | 3 | [P] Smith 2007, low-glycaemic-load diet and acne, randomised trial (PMID 17616769, doi:10.1093/ajcn/86.1.107) |
| dairy | More dairy than your usual: studies link milk with spots in some people, but cannot show cause. | 2 | [P] Juhl 2018, dairy and acne, meta-analysis of observational studies (PMID 30096883, doi:10.3390/nu10081049) |
| water | Less water than your usual yesterday. Evidence that water changes skin is weak. | 0 | [P] Akdeniz 2018, fluid intake and skin, systematic review (PMID 29392767, doi:10.1111/srt.12454) |

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## Numbers that are our judgement [J]

| Number | Value | Used for |
|---|---|---|
| Sign score that counts as "showing" | 50 of 100 | Shine on forehead or nose; redness on cheeks; pigmentation in any zone. The 0–100 scale is hand-set and untested on real members. |
| Photos in a row before an offer | 2 | Usable light only |
| Latest photo must be newer than | 21 days | Or no offer |
| Review of an accepted change | 35 days | "Less showing" or "still showing" against a new photo |
| No repeat offer after Undo or "Not now" | 42 days | |
| Skin photo re-check | 28 days | "Try for 4 weeks", then a new photo |
| Scalp photo re-check | 28 days (other views 91) | Monthly photos, compared about 91 days apart |
| "Hot day" | 35 °C | Sweat and scalp advice |
| Poor sleep | quality 5–7 of 7, or under 6 hours | From the morning check-in, last 3 days |
| More sugar or dairy than usual | 30% above the member's own median | Needs 10+ logged days |
| Retinol start | 2–3 nights a week, one more every 2 weeks, sensitive skin capped at 4 | Build-up schedule |
| A blood result counts for hair or skin cards | under 365 days old | Ferritin, vitamin D, TSH, zinc: "ask your doctor" only |

UV bands (6–7 high, 8+ very high) follow the World Health Organization UV index (convention).

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## "See a dermatologist" lines

Skin:
- A mole or spot that changes size, shape or colour, itches or bleeds.
- Breakouts that are painful, deep, leave scars, or don't settle after a few months of care.
- A sudden rash, especially one that spreads, blisters or comes with a fever.
- Burning, swelling or a rash after a new product: stop it and get advice.

Hair and scalp:
- Bald patches or spots.
- Hair suddenly coming out in handfuls.
- Scalp pain, burning, redness, pus or thick scaling.
- Losing eyebrows, eyelashes or body hair.
- A wider parting or a hairline moving back.
- Hair loss together with irregular periods, new acne or more hair on the face or body.
- More hair falling out for 3 months or more, or getting worse.
- Your comb counts have been much higher than your first weeks for about 3 months.

These always show. They describe what the member sees and name no condition.

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## Blood results and hair or skin

- Ferritin, vitamin D, TSH and zinc results outside the range lead to one card: "Ask your doctor about your ...". No target, no dose, no iron tablets.
- **No ferritin target for hair is set.** Studies disagree (PMIDs 20947203, 14708596).
- Under 18: no blood or supplement cards.

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## Wording added on 23 Dec 2026: photo guide, tinted sunscreen card, shedding look-back

None of these adds a product, a dose or a rule. They are shown as written below.

Before the camera opens (face and scalp):
- "Camera checks are tested least, and work least well, on darker skin. Trust what you see in the mirror over a number here." (PMID 35960806)
- "A photo cannot name a skin or scalp condition, and this app never tries to."
- face, light: "Face a window in daylight. No flash, no lamp above you, no sun on your face." [J]
- face, distance: "Hold the phone at arm's length, level with your eyes. Your face fills the oval." [J]
- face, framing: "Hair off your face. Look straight ahead with a relaxed face." [J]
- face, same each time: "Same spot, same time of day, clean skin with no make-up." [J]
- scalp, light: "Same room and the same window or lamp each time. No flash." [J]
- scalp, distance: "About one hand-span from your scalp, so hair and scalp fill the circle." [J]
- scalp, framing: "Line up with the faint copy of your last photo. Same parting." [J]
- scalp, same each time: "Same number of days since washing, dry hair, the same products or none." [J]

Tinted sunscreen card, shown when pigmentation is her concern (register entry `skin.tinted`):
- "Choose a sunscreen with a tint, SPF 30 or higher."
- "On the label, look for "iron oxides" or CI 77491, CI 77492 or CI 77499."
- "Pick a shade close to your skin. Wear it every morning, also indoors by a window."
- Why: "Daylight you can see also darkens marks, most on deeper skin tones. Sunscreen filters alone do not block it. The tint does (PMIDs 25443629, 32335182)."
- Limit: "This is a cosmetic step. It may help keep marks from getting darker. It does not remove them. Show a dermatologist any mark that grows, changes or worries you."

Hair shedding look-back (she picks the month it started; the app lists what her own log held 60 to 120 days before [J]):
- "Hair often sheds 2 to 4 months after something stressed the body. So the app looks at that window in your own log." (Malkud 2015, review of telogen effluvium (PMID 26500992).)
- "These are things to tell a doctor. The app cannot say what caused your shedding."
- She can tick: "An illness with a high fever", "Gave birth", "Surgery or a hospital stay", "A strict diet or fast weight loss", "Started or stopped a medicine or the pill", "A bereavement or other heavy stress".
- From her log: weeks of eating well below targets, weeks of poor sleep or high stress, weeks of high Body stress, blood results outside the lab range (ferritin, haemoglobin, TSH, vitamin D, zinc, B12), and a blood sample she said was taken when unwell.
- It never names a cause or a condition.

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## Questions for you

1. Low-strength azelaic acid is sold as a cosmetic in some markets. The app treats it as a medicine and does not suggest it. Keep it out, or allow a cosmetic-strength line?
2. Is cosmetic retinol acceptable as general guidance for adults with no declared condition, with the pregnancy and prescription holds above?
3. Is salicylic acid (0.5–2%) acceptable as general guidance, and at 3 evenings a week on the T-zone after an accepted offer?
4. For members with a declared condition or regular medicine: which leave-on actives, if any, may be released from "ask a pharmacist or dermatologist"?
5. Are the "see a dermatologist" lines complete? Is anything missing for darker skin tones, where redness is harder to see in a photo (PMIDs 35960806, 34550305, 34772649)?
6. Should the photo scores be shown at all before they are tested against a dermatologist's grading on real members?
7. Is the list of things she can tick in the shedding look-back complete and safely worded? Is 2 to 4 months the right window to show?

## Escalation list awaiting clinician wording

Added 23 Dec 2026 (master brief, section 08 E). Code: `js/skin-escalation.js` `CONCERNS`, `REVIEWED` (empty).
The app holds a plain label for each concern and nothing else: wording, urgency and destination are empty. Until a
concern id is in `REVIEWED`, the "When to get help" list shows the label and one general line: "If any of these is true
for you, please see a doctor or dermatologist. This app cannot check it." No phone or helpline numbers are in the app.

For each concern we need: the wording, how urgent it is (same day, within days, routine), where to send the member in
the UAE and in Pakistan (reviewed separately), and anything that makes it an emergency.

| Concern id | Plain label shown now | Wording | Urgency | Status |
|---|---|---|---|---|
| `lesion` | A mark, mole or spot that looks worrying or is changing | (empty) | (empty) | **Waits for a clinician.** |
| `bleeding` | Bleeding you did not expect | (empty) | (empty) | **Waits for a clinician.** |
| `suddenHairLoss` | Hair suddenly falling out, or bald patches | (empty) | (empty) | **Waits for a clinician.** |
| `painOrFastChange` | Pain, or something changing fast | (empty) | (empty) | **Waits for a clinician.** |
| `reaction` | A strong reaction to a product or medicine | (empty) | (empty) | **Waits for a clinician.** |
| `severeMenstrual` | Very heavy or very painful periods | (empty) | (empty) | **Waits for a clinician.** |

One rule applies now because it only adds care (`inconclusiveLine()`): when a photo is low quality or cannot be read,
the result says "I can't assess that from this image. This is not a sign that things are fine. If you are worried, see
a doctor or dermatologist." Please check this sentence too.

Three follow-up questions on the "Log without a photo" path also apply now (`js/skin-entry.js` `FOLLOW_UPS`). A "yes"
makes the one next action "See a doctor or dermatologist". They never remove care. The wording is ours [J]:

- A mark or mole: "Has it changed in size, shape or colour, or does it bleed?"
- Shedding or thinning: "Did it start suddenly, or is hair missing in patches?"
- Irritation or scalp discomfort: "Is it painful, spreading or getting worse fast?"

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject
