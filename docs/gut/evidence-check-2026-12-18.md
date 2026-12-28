# Gut features: evidence check, 18 Dec 2026

QK asked (18 Dec 2026) to turn the organ view on, check how useful it is against the gut-health and gastroenterology
evidence, add foods that are good for the gut, and make it interactive rather than a list of foods.

Every source below was looked up on PubMed on 18 Dec 2026 (title, journal, year and DOI checked against the record).
Anything not backed by a source is marked **[J]** (our judgement). Wording is still **pending clinical review**.

## What was built

| Piece | Where | State |
|---|---|---|
| Organ layer in the 3D viewer (8 organs, BodyParts3D 4.0) | `js/organs.js`, `js/organs3d.js`, `js/anatomy-viewer-ui.js` | **On** (`organViews: true`) |
| Organs can be tapped or picked from the list; the selected organ is lit, the others dimmed | `js/anatomy-viewer-ui.js`, `js/skeleton3d.js` (`organFocus`) | On |
| What each gut organ does, and foods that help, with sources | `js/gutguide.js` `ORGAN_GUIDE` | On |
| Gut guide: plants this week, fermented days, fibre, build a plate | `js/gutguide.js`, `js/gutguide-ui.js`, Longevity "Gut health" row | **On** (`gutGuide: true`) |
| Digestion log (comfort, bloating, stool, one suggested change) | `js/gut.js` | **Still off**: needs a clinician to review warning signs and wording |
| My Bowl (portion volume) | `js/bowl.js` | Still off: synthetic only, not checked against weighed meals |

## How useful is each piece, against the evidence

### 1. The organ view on its own: low value as a picture, useful as a way in

A 3D picture of a liver does not change anything about a person's health. No study shows that seeing reference
anatomy improves gut health. What it can do is make the next step concrete: tap the large intestine and learn that its
bacteria live on fibre, and which local foods supply it. So the organ view was made tappable and every gut organ leads
to a food step, rather than being a picture on its own.

Limits kept: it is reference anatomy (BodyParts3D, one adult male body), never a picture of the person's organs; it
shows no inferred damage, fat, age or "health score" for any organ.

### 2. Fibre: strong evidence (moderate certainty, GRADE)

- **Reynolds A et al., Lancet 2019** ([doi:10.1016/S0140-6736(18)31809-9](https://doi.org/10.1016/S0140-6736(18)31809-9)):
  185 cohort studies and 58 trials. Highest vs lowest fibre intake went with 15 to 30% lower all-cause and heart
  mortality, type 2 diabetes and colorectal cancer; the benefit was clearest at **25 to 29 g a day**. Trials showed
  lower weight, blood pressure and cholesterol. Certainty: moderate for fibre, low to moderate for whole grains.
- **Chang L et al., AGA-ACG constipation guideline 2023** ([doi:10.14309/ajg.0000000000002227](https://doi.org/10.14309/ajg.0000000000002227)):
  fibre is a conditional recommendation for chronic constipation.

In the app: fibre shown from the food log against the app's existing target (14 g per 1,000 kcal, the same figure
Nutrition shows), with the Reynolds band in the note. "Add it over a couple of weeks and drink water with it" is **[J]**
(standard dietetic practice to limit wind and bloating; no single trial). Nobody with a declared gut condition is told
to eat more fibre.

### 3. Plant variety (30 a week): observational, useful as a game, not a rule

- **McDonald D et al., mSystems 2018** ([doi:10.1128/mSystems.00031-18](https://doi.org/10.1128/mSystems.00031-18)):
  over 10,000 American Gut volunteers. People eating more than 30 different plant types a week had a more varied gut
  microbiome than those eating 10 or fewer. Self-selected, self-reported, cross-sectional: **an association, not proof**.

Why it is still worth using: it is concrete, it rewards variety rather than restriction, it fits the fibre evidence
above, and it counts things people already eat (daal, sabzi, roti, fruit, herbs). The screen says it is "a goal from a
large study of volunteers, not a rule". The plant list (47 foods common in Pakistani and Gulf kitchens) and how herbs
count (each as one plant) are **[J]**.

### 4. Fermented foods: one good small trial

- **Wastyk HC et al., Cell 2021** ([doi:10.1016/j.cell.2021.06.019](https://doi.org/10.1016/j.cell.2021.06.019)):
  17-week randomised study, 36 healthy adults (18 per arm). The high-fermented-food diet steadily raised microbiome
  diversity and lowered several inflammation markers; the high-fibre arm did not raise diversity over that time. Small
  and short: **promising, not settled**.

In the app: a seven-day row for fermented foods (dahi, lassi, raita, kanji, kefir, idli or dosa, kimchi); "one a day is
plenty" is **[J]** (the trial's group worked up to about six servings a day, which we do not ask for). Achar is not
counted: most shop pickles are preserved in oil, salt or vinegar rather than live-fermented, and are very salty **[J]**.

### 5. Constipation foods: good evidence for kiwi and prunes

- **Chey SW et al., Am J Gastroenterol 2021** ([doi:10.14309/ajg.0000000000001149](https://doi.org/10.14309/ajg.0000000000001149)):
  79 adults with chronic constipation; two green kiwifruit a day, about 100 g prunes a day, or psyllium all increased
  complete bowel movements over four weeks; kiwi had the fewest side effects.

In the app: shown as a tip on the large intestine only. Psyllium is a supplement, so it is not suggested (food first).

### 6. Organ-specific food tips: only where a guideline says so

| Organ | Tip | Source |
|---|---|---|
| Stomach | With heartburn, finish the last meal 2 to 3 h before lying down for the night | Katz PO et al., ACG GERD guideline 2022 ([doi:10.14309/ajg.0000000000001538](https://doi.org/10.14309/ajg.0000000000001538)) |
| Large intestine | Fibre, plant variety, fermented foods, kiwi or prunes for constipation | Reynolds 2019, McDonald 2018, Wastyk 2021, Chey 2021 |
| Small intestine | A varied plate gives it a range of nutrients to absorb | OpenStax A&P 2e ch. 23 (textbook) |
| Liver | Mediterranean-style eating, fewer sugary drinks, activity, little or no alcohol | EASL-EASD-EASO MASLD guideline 2024 ([doi:10.1016/j.jhep.2024.04.031](https://doi.org/10.1016/j.jhep.2024.04.031)) |
| Gallbladder, pancreas | **No food advice**; "if it bothers you, a doctor is the right person to ask" | No food-only evidence a general app should act on |
| Kidneys, arteries | Shown in 3D; no gut guide | Not gut organs |

### 7. IBS: the app does not run a diet

- **Lacy BE et al., ACG IBS guideline 2021** ([doi:10.14309/ajg.0000000000001036](https://doi.org/10.14309/ajg.0000000000001036)):
  a **limited** trial of a low-FODMAP diet is recommended for IBS.

Low-FODMAP is a restrictive, phased diet that needs a dietitian; run badly it can narrow the diet and the microbiome.
So with IBS declared the app says it can help, that it is done for a short time with a dietitian, and links the
guideline; it never starts one. With any declared digestive condition (Crohn's, colitis, coeliac, IBS,
diverticular disease, gastroparesis, pancreatitis, liver or gallbladder disease, a stoma) the screen says the doctor's
or dietitian's plan comes first and stops suggesting more fibre.

### 8. Warning signs always come first

The guide lists the warning signs from `js/gut.js` (NICE CG61 red flags; NIDDK on GI bleeding): blood in stool or black
stool, unexplained weight loss, severe pain or pain at night, trouble swallowing, recurrent vomiting, a lasting change
in bowel habit at 60 or over. "If you have any of these, food changes can wait: please see a doctor."

## What the gut features deliberately do not do (not supported by evidence)

- No microbiome score, "gut age" or test kit interpretation: no validated consumer measure.
- No probiotic or supplement suggestions (food first; supplement policy).
- No detox, cleanse, "alkaline" or elimination diets.
- No claim that a food treats, cures or prevents a disease. Population findings are described as what goes together.
- No organ health picture: the organs are reference anatomy only.

## Known limits of this build

- Plants are read from food-log **names** (whole-word matches in English and Roman Urdu). A dish named only "Mixed
  sabzi" counts no specific vegetable; the person can tap it in. A recipe's hidden ingredients are not counted.
- White rice counts as a plant but not as a whole grain; maida naan and paratha count as neither **[J]**.
- The plate builder is a teaching game: nothing on it is saved or logged.
- One reference body for everyone (BodyParts3D is one adult male); organ positions are typical, not personal.

## Needs a clinician before going further

1. Wording of every organ "what it does" and tip, and the warning-sign list.
2. Whether to switch on the digestion log (`GUT_FLAGS.digestionView`) and its one suggested change.
3. Whether constipation tips (kiwi, prunes) should show to everyone or only after the person reports constipation.
