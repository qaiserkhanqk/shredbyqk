# Skin check: evidence register (9 December 2026)

Covers `js/skincheck.js`, `js/skincare.js`, `js/beauty/*` and the Skin check screen (`js/skincheck-ui.js`).
The feature is cosmetic and wellbeing only. It does not find, name or rule out any condition, and nothing in it has
been validated against a dermatologist or an instrument.

**Status of the references.** Journal references below were written from the author's knowledge of the literature
and have not been re-checked against the publisher pages in this round. The organisation pages (AAD, BAD, Johns
Hopkins Medicine, Yale Medicine) are named by topic; their exact URLs and current wording must be checked by the
reviewer before release. No named dermatologist has reviewed these rules, so the app must not say
"dermatologist-backed".

Evidence levels used in the app (`js/beauty/evidence.js`):

| Level | Meaning |
|---|---|
| Strong | Several good-quality trials, or a professional guideline, agree |
| Moderate | Some trials support it; results are not all consistent |
| Expert advice | Recommended by dermatology bodies; sensible but not trial-tested as such |
| Limited | Small or few studies |
| No good evidence | No reliable studies show it |

## 1. What a phone camera can and can't see

- **Labels:** counted signs are called "small dark dots" and "small red spots"; the camera can't say what a spot is.
- **Can (visible signs, best compared with the same person over time in the same light):** shine, visible redness,
  uneven tone, darker patches, surface texture and pores at the camera's resolution, small dark dots and small red
  spots. Grading of visible facial signs from selfies has some evidence when light is controlled: Flament F et al.,
  *J Eur Acad Dermatol Venereol* 2022, doi 10.1111/jdv.18073 (algorithm grading compared with expert grading).
- **Can't:** anything below the surface. Clinic skin analysers (the Korean clinic reports QK referred to) use UV and
  cross-polarised light to show deeper pigment, sun damage and porphyrins; a phone camera has neither. A selfie
  can't measure hydration: Soh et al., arXiv 2509.06282, explained about a fifth of the variation (R² ≈ 0.2) against
  a Corneometer. No "skin age", hydration or oil figure is shown.
- **Our scores** use fixed rules on the pixels (formulas in the header of `js/skincheck.js`). Thresholds were set by
  hand on synthetic images. They are not validated.
- **Capture advice:** the back camera has more detail (flash off, someone else holds the phone or it is propped up;
  the app can take the photo by itself once the checks pass). Daylight from a window, face-on, no make-up.

## 2. Skin type

Skin type is **self-reported** (5 questions: feel after washing, flaky patches, midday shine, visible pores,
reactions to products). The camera adds one hint only: visible shine on the forehead and nose, or on the cheeks, in
the last check taken in good light. The result is labelled "Suggested" with the reasons, and the user can change it.
"Sensitive" is self-reported only. There is no good evidence that a selfie can decide skin type or sensitivity
(research answers §6, 9 Dec 2026).

## 3. Ingredients by concern

Ingredients only, never brands. The app ranks by evidence level, then by how many of the person's concerns an
ingredient covers.

| Concern (from the check or answers) | Ingredient | Level | Main sources | Cautions in the app |
|---|---|---|---|---|
| Every skin type | Broad-spectrum sunscreen SPF 30+, daily | Strong | Hughes MCB et al. *Ann Intern Med* 2013;158:781–90 (RCT, 4.5 years); AAD sunscreen FAQs | Reapply every 2 hours outside |
| Every skin type | Gentle cleanser twice daily, and after sweating | Expert advice | AAD face-washing guidance | — |
| By type | Moisturiser: richer with ceramides/glycerin (dry), oil-free "non-comedogenic" (oily), light (normal/combination), fragrance-free (sensitive) | Expert advice | AAD "How to choose the best moisturizer"; BAD patient information on sensitive skin | Patch-test if sensitive |
| Shine, uneven tone, dark spots | Niacinamide 2–5% | Moderate | Bissett DL et al. *Dermatol Surg* 2005;31:860–5; Draelos ZD et al. *J Cosmet Laser Ther* 2006;8:96–101 | — |
| Uneven tone, dark spots | Vitamin C (ascorbic acid) | Limited | Telang PS. *Indian Dermatol Online J* 2013;4:143–6 (review of small studies) | Can sting; not shown for sensitive skin |
| Uneven tone, dark spots, small red spots | Azelaic acid | Moderate | Zaenglein AL et al. *J Am Acad Dermatol* 2016;74:945–73 (AAD guideline); BAD patient information | 15–20% needs a prescription in many countries: "ask a pharmacist"; pregnant: ask doctor/pharmacist |
| Small dark dots, small red spots | Salicylic acid 0.5–2% | Limited | Zaenglein 2016 (limited evidence noted in the guideline); AAD guidance | Start slowly; pregnant: ask doctor/pharmacist |
| Texture, uneven tone | Retinol | Moderate | Kafi R et al. *Arch Dermatol* 2007;143:606–12 (RCT, 24 weeks) | Excluded when pregnant/breastfeeding and under 18; start low |
| Dry or sensitive | Ceramide moisturiser | Expert advice | AAD moisturiser guidance | — |
| Under-eye darkness | No ingredient recommended; sunscreen and sleep | Limited | Vrcek I et al. *J Cutan Aesthet Surg* 2016;9:65–72 (review) | Creams make a small visible difference at best |

**Pregnancy.** Retinoids (retinol, retinal, tretinoin) are removed when the profile says pregnant or
breastfeeding (`profile.healthFlags` contains "pregnant"/"breastfeeding", or `profile.pregnant`), following AAD and
BAD advice. Salicylic acid and azelaic acid carry "check with your doctor or pharmacist first".

**Medicines are never suggested (compliance review, 9 Dec 2026, BLOCK).** Benzoyl peroxide and adapalene were in the first
draft and were removed: both are medicines for breakouts (benzoyl peroxide is allowed in EU/GSO 1943 cosmetics only in
professional nail systems; adapalene's UAE status is unconfirmed), and a camera count leading to a medicine with a dose
is self-diagnosis plus self-prescription, which the Emirates Drug Establishment rule of 20 Nov 2026 bars. Instead, when
the check counts several spots or dots the app says: "If you get a lot of spots, or they don't settle, a pharmacist or
doctor can tell you what suits your skin." Re-adding them needs a UAE regulatory view first.

**Under 18.** Questions, routine basics and ingredient suggestions are shown, each with "check with a parent or
carer"; retinol is not suggested.

**Other bodies to cross-check before release:** Johns Hopkins Medicine and Yale Medicine patient pages on skin care
and breakouts (same advice: daily sunscreen, gentle cleansing, benzoyl peroxide / retinoids / salicylic acid for
breakouts, see a dermatologist if over-the-counter care hasn't helped after about 2–3 months).

## 4. Links to the rest of the app (patterns, never causes)

Shown only after 6 checks in good light spanning at least 14 days, with at least 3 checks on each side of the
person's own median. Every card says how many checks and days it rests on, and "a pattern in your own records, not
proof that one causes the other". Factor value = mean of the check day and the 2 days before.

| Factor | Where it comes from | Level | What the app says | Source |
|---|---|---|---|---|
| High-glycaemic food | Refined grains (white rice, maida, white bread, suji) and sugar in the food log, from `nutrition.ingredientsOf` (INDB recipes without a breakdown are skipped). An estimate, labelled as one | Moderate | Some trials found fewer breakouts on a low-glycaemic-load diet; results vary | Smith RN et al. *Am J Clin Nutr* 2007;86:107–15 (RCT); AAD guidance on diet |
| Dairy | Milk, dahi, paneer, khoya (milk-equivalent grams) | Moderate | Observational association, especially skimmed milk; not proof | Juhl CR et al. *Nutrients* 2018;10:1049 (meta-analysis) |
| Water | Glasses logged | Limited | Little good evidence that drinking more water changes how skin looks | Akdeniz M et al. *Skin Res Technol* 2018;24:459–65 (systematic review) |
| Training | Workout or run logged that day or the day before | No good evidence | No evidence exercise "cleans out" pores; rinse off sweat after training | AAD guidance (shower after exercise) |
| Sleep | Sleep-quality rating in the daily check-in | Limited | Poor sleep linked with tired-looking skin in small studies | Sundelin T et al. *Sleep* 2013;36:1355–60 |
| Cycle | Only with cycle tracking on and consented. Labels from **logged** periods: in a period, "week before a period" (a logged period started 1–7 days after the check; known only afterwards), or other. No phase is guessed, and nothing is shown with hormonal contraception, pregnancy, perimenopause or another flagged situation (same rule as `js/cycle/phase.js`). Labels are computed in memory; nothing from the cycle store is copied out | Moderate | More spots in the week before a period are common: about 4 in 10 women with breakouts noticed this in surveys | Stoll S et al. *J Am Acad Dermatol* 2001;45:957–60; Geller L et al. *J Clin Aesthet Dermatol* 2014;7(8):30–4 |

No outcome is promised from changing any of these.

## 5. When to see a doctor

The user ticks any that apply; each shows its own "see a dermatologist or doctor" line. No condition is named.

- Painful, deep lumps under the skin
- Spots that leave scars or marks (scarring is easier to limit than to undo)
- A sudden change in the skin
- A mole or spot that changed size, shape or colour, itches or bleeds
- Breakouts together with irregular periods or extra hair growth (a GP or gynaecologist)

Every recommendation list and the worries card end with: "If something on your skin worries you, see a dermatologist."

## 6. Product ingredient checker

**Widened 10 Dec 2026.** Rules now come from the EU Cosmetics Regulation and SCCS (incl. the 80+ labelled
fragrance allergens, Reg. 2023/1545), North American Contact Dermatitis Group patch-test data, AAD and BAD advice,
Korea MFDS sunscreen filters and the UAE/GSO standards (incl. halal cosmetics UAE.S GSO 2055-4:2021). Flags are
personal: sensitive, dry, oily/breaks out easily, skin that gets dry itchy patches, pregnant or breastfeeding, marks
that stay a long time, and halal (off until the user turns it on; neutral wording). Sunscreens get notes on mineral
vs chemical filters for the same profiles. Full sources, the rule table and open questions:
docs/skin-ingredient-research-2026-12-10.md.

Paste the INCI list. Flags (worth knowing, not "harmful"):

- **Sensitive skin:** fragrance (parfum, fragrance, and the EU-labelled fragrance allergens such as limonene,
  linalool, citral, geraniol, eugenol, citronellol, coumarin), drying alcohols (alcohol denat., SD alcohol,
  isopropyl alcohol; fatty alcohols such as cetearyl are not flagged), essential oils (lavender, peppermint,
  eucalyptus, citrus peel oils, tea tree, rosemary, cinnamon, clove, ylang-ylang, geranium), menthol, camphor,
  sodium lauryl sulfate. Basis: AAD and BAD sensitive-skin advice (fragrance-free, few ingredients, patch-test).
- **Oily or breakout-prone skin:** ingredients rated pore-clogging in older lab tests (coconut oil, cocoa butter,
  isopropyl myristate/palmitate/isostearate, acetylated lanolin, myristyl myristate, wheat germ oil, laureth-4,
  octyl stearate, ethylhexyl palmitate). The app says these ratings (rabbit-ear and similar models, Fulton 1984) don't
  predict well for every person.
- **Pregnant:** retinoids.
- **Good to know:** UV filters present (zinc oxide, titanium dioxide, avobenzone, octocrylene, Tinosorb and others).

Not done in this version: scanning the label (needs on-device text recognition, e.g. Apple Vision, through a native
plugin) or looking the barcode up in Open Beauty Facts (a third-party request; out of scope for this version).

## 7. Products and "Sponsored"

Recommendations are for ingredients. The catalogue `PRODUCTS` in `js/beauty/evidence.js` (empty now) maps a brand
product to ingredient ids (`{ id, brand, name, ingredients: [...], sponsored }`). Sponsored products may only map to cosmetic ingredients (`MEDICINE_INGREDIENTS` are excluded), the slot is hidden for
under-18s, and any paid health or skin product needs MOHAP/EDE and Media Council approval first. One sponsored product may appear in
a separate slot under the evidence list, labelled "Sponsored" with "Paid placement by {brand}. Shred has not tested it. It does not change
the evidence or the order above." Sponsorship is never an input to `rank()`.

## 8. Food and everyday habits for signs that stand out (added 10 Dec 2026)

Shown after a check when a sign scores 50+ (or 5+ small red spots are counted). Worded as patterns and things to
try, never as a fix; the closing line is always "If something on your skin worries you, see a dermatologist."

| Tip | Signs | Sources |
|---|---|---|
| Daily SPF 30+ | dark spots, uneven tone, redness, texture | Hughes MCB et al. *Ann Intern Med* 2013;158:781–90; AAD, BAD sun advice |
| Don't pick spots | dark spots, small red spots | AAD and BAD patient guidance |
| Lower-glycaemic food swaps | small red spots, redness | Smith RN et al. *Am J Clin Nutr* 2007;86:107–15; AAD diet guidance |
| Notice dairy (via Patterns) | small red spots | Juhl CR et al. *Nutrients* 2018;10:1049 (observational) |
| 7–9 hours' sleep | under-eye darkness, tone | Sundelin T et al. *Sleep* 2013;36:1355–60; Axelsson J et al. *BMJ* 2010;341:c6614 |
| Gentle cleanse, no scrubs | redness, texture | AAD face-washing and sensitive-skin advice; BAD |
| More fruit and vegetables | tone, texture, dark spots | Whitehead RD et al. *PLoS One* 2012;7:e32988; Stephen ID et al. *Evol Hum Behav* 2011;32:216–27 |
| Stop smoking or vaping | texture, tone, under-eye | Morita A. *J Dermatol Sci* 2007;48:169–75; AAD skin-ageing guidance |
| Rinse off sweat after training | small red spots, shine | AAD exercise guidance |

**Long-term history.** Checks are kept on the phone (up to 400). Past the limit the most crowded checks are thinned;
the first and the latest are never removed, so "Since your first check" always starts at day one (the first check
in similar light, or the very first with a note if the light differed).

## 9. Domain training, 10 Dec 2026

**What was checked.** `tools/domaintrain/skin.mjs` runs every combination of skin type (4) × sensitive (2) × concerns
(all 64 subsets of breakouts, pigment, redness, lines, dullness, pores) × age band (under 18, adult, 50+) × pregnancy
(no, pregnant, trying, breastfeeding) × prescription (none, retinoid, cream, tablets, retinoid + tablets) × sex ×
weak-link adjustment (none, redness, breakouts, T-zone oil, pigment) × retinoid build-up × skin-check zones (none, shiny
T-zone, red cheeks, chin spots, pigment) through `buildRoutine` (157,440 routines), 4,000 random product sets through
`checkClashes`, 7,680 skin-check suggestion sets through `skincare.recommend`, and 6,000 seeded hair profiles through
`hair.plan` and `redFlags`. Invariants: no retinoid (step or wording) in pregnancy, trying or breastfeeding, or for
under-18s; no leave-on salicylic acid in pregnancy; no added actives on top of a prescription; SPF last in every
morning, every weekday, never at night; cleanse → treat → moisturise → SPF; night-only actives (retinoid, acids) at
night, vitamin C and benzoyl peroxide in the morning; thinnest to thickest as each day is applied; retinoid and acid
never on the same evening and at least one rest evening; the builder never makes a pair its own clash checker flags;
the clash checker always catches pregnancy + retinoid, hydroquinone or salicylic acid, under 18 + retinoid, retinoid or
acid without morning SPF, and retinoid in the morning; hair never names a medicine, hides products and supplements for
under-18s, keeps the biotin blood-test warning, and shows every red flag; no NaN, US spelling, banned or claim words.
`tests/domaintrain-skin.test.mjs` runs the quick set in `npm test`.

**Found and fixed** (all in `js/skinroutine.js` / `js/skinactives.js`):

| Finding | Cases | Fix |
|---|---|---|
| Morning treatment steps out of thin-to-thick order (azelaic cream before niacinamide serum) | 19,648 | [J] treatment steps sorted thinnest first (R22) |
| Pregnant, trying or breastfeeding with a prescribed retinoid: the evening step still said "as your prescriber told you" | 5,632 | [J] a note and the step now say stop it and ask the prescriber or pharmacist (R16) |
| Acid step said "never on retinoid nights" when there is no retinoid (confusing in pregnancy and for under-18s) | 6,400 | the line without the retinoid clause is shown when there is no retinoid |
| "1 nights a week" | 1,240 | plural fixed |
| Clash checker had no pregnancy rule for salicylic acid | — | [J] new `pregBha` rule: wash-off, or 2% or less on small areas, no peels; check with a doctor or pharmacist |

**Sources refreshed** (data/skin-routine-sources.json): NICE NG198 still lists topical retinoids as contraindicated in
pregnancy and when planning one, with adapalene + benzoyl peroxide "avoid in pregnancy, caution in breastfeeding" (the
app keeps its stricter line for breastfeeding). Mayo Clinic's pregnancy acne page (avoid topical retinoids; benzoyl
peroxide and azelaic acid acceptable) added as `mayoPregAcne`. Chien 2016 and Mayo: salicylic acid only at low strength
on small areas, no broad or occluded use. EU Regulation 2024/996 (SCCS 2022 opinion) caps cosmetic retinol at 0.3%
retinol equivalent for the face and 0.05% in body lotion, added as `euVitA2024` and to the retinoid how-to [J]. AAD and
BAD sunscreen advice (broad-spectrum SPF 30+, 4–5 UVA stars) unchanged. Not re-checked this round: ACOG's own FAQ page
(not retrieved), UKTIS monographs, the Official Journal text of 2024/996 (dates taken from a secondary summary).
