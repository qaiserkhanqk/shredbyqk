# Personal skin routine: every rule and its sources

Code: `js/skinroutine.js` (questions, routine, weak-link loop, patterns), `js/skinactives.js` (how to use each
ingredient, clash checker), screen `js/skinroutine-ui.js`. Source ids point to `data/skin-routine-sources.json`
(URLs, checked 10 December 2026). Tests: `tests/skinroutine.test.mjs`, `tests/skinroutine-ui.cjs`.

The app shows none of these sources or evidence levels (QK, 2026-12-10). It shows one footer, "Cosmetic guidance,
not a diagnosis.", and a "When to see a doctor" fold. Everything below is **for QK's sign-off**: tick or strike each line.

## 1. Questions

| Question | Answers |
|---|---|
| Which sounds most like your skin? | Oily, Dry, Combination, Normal (plain descriptions; not a proprietary typing system) |
| Do new products often sting, burn or make your skin red? | Yes (sensitive) / No |
| What would you like help with? (many) | Breakouts, Pigmentation, Redness, Early lines, Dullness, Large-looking pores, Just the basics |
| Pregnant, trying or breastfeeding? | No / Pregnant / Trying / Breastfeeding (the profile's pregnancy flag overrides "No") |
| Anything a doctor prescribed for your skin? (many) | No / Retinoid cream or gel / Another cream or gel / Tablets |

The type answer is saved as the app's one skin type (`beauty/profile.js chooseSkinType`), so the skin check uses it too.

## 2. Zone findings from the skin check (latest check in good light)

| Rule id | Finding | Adds concern |
|---|---|---|
| `redness` | Cheeks redness ≥ 50/100 | redness |
| `breakouts` | 3+ small red spots counted in a zone | breakouts (named by zone) |
| `tzoneOil` | Forehead or nose shine ≥ 50/100 | oil, on the T-zone |
| `pigment` | Pigmentation (dark spots or uneven tone) ≥ 50/100 in any zone | pigmentation |

## 3. Routine rules (order: cleanse → treat → moisturise → SPF in the morning; cleanse → treat → moisturise at night)

| # | Rule | Sources |
|---|---|---|
| R1 | Everyone: gentle cleanser AM and PM, lukewarm water, fingertips; wash twice at night after sunscreen or make-up | aadWash |
| R2 | Cleanser by type: cream/non-foaming for dry or sensitive; gel/foaming for oily or combination | aadWash, aadMoist |
| R3 | Moisturiser by type: rich with ceramides/glycerin (dry), oil-free non-comedogenic gel (oily), light lotion + richer on dry areas (combination), light lotion (normal); fragrance-free if sensitive; hyaluronic acid serum underneath for dry or dull skin | aadMoist, aadSensitive |
| R4 | Sunscreen every morning, last step: broad-spectrum SPF 30+, UVA circle / 4–5 stars / PA+++; two finger-lengths for face and neck; 15 min before going out; reapply every 2 h outside and after swimming/sweating; SPF 50 for long time outside in Dubai; tinted with iron oxides when pigmentation is a concern | aadSunApply, badSun, hopkinsSun, yaleSun, hughes2013, boukari2015, hopkinsPreg |
| R5 | Breakouts (not sensitive, no prescription): benzoyl peroxide 2.5% wash every other morning | aadAcne2024, aadBpo, yaleAcneHome |
| R6 | Breakouts, lines, pores, pigmentation or dullness (adult, not pregnant/trying/breastfeeding, no prescription): retinoid at night; adapalene 0.1% for breakouts, otherwise low-strength retinol/retinal | aadRetinoid, aadAcne2024, kafi2007, yaleAcneHome |
| R7 | Retinoid start: 3 nights a week (2 if sensitive or dry); +1 night every 2 weeks while comfortable; max 7 (4 if sensitive); a "red or stinging" day in the last 7 days steps back one night (min 1) | aadRetinoid, leyden2017, yaleAcneHome |
| R8 | Retinoid how-to: pea-sized amount for the whole face, on completely dry skin, at night only; moisturiser sandwich if sensitive, dry or in the first 4 weeks; sunscreen next day | aadRetinoid, leyden2017 |
| R9 | Oil, pores, or breakouts without the BPO wash: salicylic acid (BHA) 2 evenings a week (3 with the T-zone adjustment), never on retinoid nights; on the T-zone only when the shine is only there | aadAcne2024, kornhauser2010 |
| R10 | Dullness or pigmentation (no BHA wanted, not under 18, no prescription; sensitive only for dullness): AHA 2 evenings (1 gentle lactic/mandelic if sensitive), never on retinoid nights | kornhauser2010 |
| R11 | Always at least one evening a week with no retinoid or acid; when the retinoid reaches nightly use, the acid is dropped | aadRetinoid, kornhauser2010 |
| R12 | Pigmentation, dullness or lines (not sensitive, no BPO wash): vitamin C serum in the morning | alniaimi2017 |
| R13 | Pigmentation when pregnant, sensitive or after the pigmentation adjustment: azelaic acid in the morning | aadAcne2024, chien2016, harvardMelasma |
| R14 | Breakouts when pregnant, under 18 or sensitive: azelaic acid in the morning | aadAcne2024, chien2016 |
| R15 | Oil, pores, redness, pigmentation or breakouts: niacinamide in the morning (max 2 morning treat steps) | bissett2005, draelos2006 |
| R16 | Pregnant, trying or breastfeeding: no retinoids (said in one line); no leave-on salicylic acid (rinse-off wash suggested); check new products with a doctor or pharmacist. A prescribed retinoid gets "stop it and ask your prescriber" instead of "as prescribed" [J] | nice198, aadRetinoid, chien2016 |
| R17 | Under 18: no retinoids, no AHA; "check with a parent or carer" | yaleKids |
| R18 | Prescription cream/gel: shown as its own evening step "as your prescriber told you"; no other retinoid, acid, BPO, vitamin C or azelaic acid added | aadAcne2024 |
| R19 | Skin tablets: gentle basics only; "your prescriber's plan comes first" | aadAcne2024 |
| R20 | Sensitive: one new product at a time, patch-test a few days | aadSensitive |
| R22 | Treatment steps in each half-day are ordered thinnest to thickest (vitamin C and acids, then niacinamide, then azelaic acid and creams) [J] | aadRetinoid, aadMoist |
| R21 | Products are suggested by ingredient and type, never by brand (brand slot later; sponsored stays off, `beauty/evidence.js SPONSORED_ON = false`) | — |

## 4. Weak-link loop (like the gym weak-link feature)

| Rule | Threshold | Change (one line, with Undo) |
|---|---|---|
| L1 trigger | Same finding (section 2) on each of the last **2** usable checks in a row (poor-light checks skipped), latest within 21 days | one adjustment per run |
| `redness` | cheeks redness | calmer routine: acids paused, retinoid −1 night, niacinamide AM |
| `breakouts` | spots in a zone | BPO wash every other morning (skipped if already in the routine) |
| `tzoneOil` | T-zone shine | BHA on the T-zone 3 evenings + gel moisturiser there (pregnant: niacinamide on the T-zone instead) |
| `pigment` | pigmentation | azelaic acid AM + tinted sunscreen |
| L2 | Order: redness first; no breakouts/T-zone acids while the calm adjustment is active | |
| L3 | Never with a prescription answer | |
| L4 | Undo puts the routine back; the same rule is not re-added for 6 weeks | |
| L5 | Re-check after **35 days**: asks for a photo; then "less showing, keep going" or "still showing: a pharmacist or dermatologist can suggest what to try next". No further automatic escalation. | |

## 5. Ingredient guide (how to use; shown under each ingredient)

`retinoid`, `aha`, `bha`, `bpo`, `vitc`, `niacinamide`, `azelaic`, `ceramides`, `ha`, `spf`: text in `js/skinactives.js GUIDE`,
sources in each entry's `src`.

## 6. Clash checker (your own products; key actives read from the name and ingredient text)

| Rule id | When | Says | Sources |
|---|---|---|---|
| `twoRetinoids` | two products with a retinoid at the same time of day | use one | aadRetinoid |
| `retinoidAcid` | retinoid + AHA/BHA same time | acid on other nights | aadRetinoid, kornhauser2010 |
| `tretBpo` | tretinoin + benzoyl peroxide same time | BPO can break down tretinoin: BPO morning, tretinoin night | martin1998, aadAcne2024 |
| `retinoidBpo` | retinol/retinal + BPO same time | different times of day | aadRetinoid, aadAcne2024 |
| `adapaleneBpo` | adapalene + BPO | fine, stable; start slowly | martin1998, aadAcne2024 |
| `twoAcids` | two exfoliating acids same time | one per evening | kornhauser2010 |
| `acidBpo` | acid + BPO same time | different times | aadAcne2024, kornhauser2010 |
| `vitcBpo` | vitamin C + BPO same time | different times | alniaimi2017 |
| `vitcAcid` | vitamin C + acid same time | C morning, acids evening | alniaimi2017, kornhauser2010 |
| `retinoidAm` | retinoid used in the morning | retinoids at night | aadRetinoid |
| `noSpf` | retinoid or acid and no morning sunscreen | add SPF 30+ | aadRetinoid, kornhauser2010, aadSunApply |
| `vitcNiacinamide` | vitamin C + niacinamide | fine | bissett2005, alniaimi2017 |
| `pregRetinoid` | pregnant/trying/breastfeeding + retinoid | stop, ask your doctor | nice198, aadRetinoid, chien2016 |
| `pregHq` | pregnant + hydroquinone | check with your doctor | chien2016, harvardMelasma |
| `pregBha` | pregnant/breastfeeding + salicylic acid | wash-off or 2% or less on small areas; no peels; check [J] | chien2016, mayoPregAcne |
| `hq` | hydroquinone | prescription in many countries; as a doctor told you | harvardMelasma |
| `rxTablets` | skin tablets + retinoid/acid/BPO | check with your prescriber | aadAcne2024 |
| `minorRetinoid` | under 18 + retinoid (not prescribed) | only with a doctor's advice | yaleKids |

## 7. Tracker and patterns

- Ticks per day (AM/PM, only that day's steps). "How is your skin today?" Good / OK / Not great, plus Breakouts,
  Oily, Dry or tight, Red or stinging (feeds R7).
- Patterns need 10+ rated days over 14+ days and 4+ days on each side of the person's own median: days rated
  "not great" after more/less water, refined grains and sugar, dairy, and better/poorer sleep; with cycle-tracking
  consent, the week before a period vs other days (3+ each). Wording: "patterns in your own records, not proof that one
  causes the other". Outside evidence for these links is in `js/beauty/patterns.js FACTORS` (water and training: no
  good evidence; glycaemic load and dairy: some).

## 8. When to see a doctor (fold)

Changing mole or spot; painful, deep, scarring or persistent breakouts; sudden rash (spreading, blistering, fever);
burning or swelling after a new product. Source: aadDoctor, aadAcne2024.
