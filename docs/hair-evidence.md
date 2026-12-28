# Hair care: the evidence behind the Hair feature

Written 9 December 2026 for the Hair screen in the Longevity tab (`js/beauty/`, `js/hair-ui.js`).
The feature gives cosmetic and wellbeing guidance. It does not diagnose, treat or name any hair-loss condition. Where
this document uses medical terms (for example "telogen effluvium"), they explain the evidence; the app never shows them
as a result about the user.

Evidence strength used below and in the app:

| Label | Meaning |
|---|---|
| **Strong** | Dermatology society guidance (AAD, BAD) plus consistent clinical studies or a systematic review |
| **Moderate** | Society guidance or clinical studies, but small, mixed or mostly observational |
| **Limited** | Lab studies on cut hair, expert opinion, or plausible but untested in people |
| **Only if low** | Helps when a blood test shows a shortfall; no good evidence of benefit otherwise |

Sources were found with PubMed and web searches on 9 December 2026. DOIs are given for papers.

---

## 1. Normal shedding

- Shedding about **50 to 100 hairs a day is normal** (American Academy of Dermatology, AAD:
  <https://www.aad.org/public/diseases/hair-loss/insider/shedding>). Cleveland Clinic gives 50–150
  (<https://health.clevelandclinic.org/how-much-hair-loss-is-normal>). Numbers vary with wash day: hair that would
  have come out over two days comes out on the wash day.
- The AAD separates **shedding** (hair falls out from all over, often stops by itself) from **hair loss** (a widening
  parting, a receding hairline, bald patches). Shedding after weight loss, childbirth or heavy stress usually settles,
  with fullness returning in about 6–9 months (same AAD page).
- **60-second comb count.** Wasko et al. 2008 (Arch Dermatol 144:759, doi:10.1001/archderm.144.6.759): in 60 healthy
  men, a standardised count (comb forward over a pale pillowcase for 60 seconds, before shampooing, then count) gave a
  mean of about 10 hairs, range 0–78, with low day-to-day variation within a person and little change at 6 months.
  **Limits:** the normal range was set in men; we found no equivalent range for women. The app therefore shows only
  the person's own trend against their own starting weeks, and never calls a count "normal" or "high".
- **Pull test.** Clinicians grasp about 50–60 hairs close to the scalp and pull gently from root to tip; more than
  about 6 (10%) coming out suggests active shedding (described in the review by Asghar et al. 2020, Cureus,
  doi:10.7759/cureus.8320). The result depends on how recently hair was washed and how hard it is pulled. At home it
  is a rough guide, not a test. The app tells people not to wash for 24 hours before, to pull gently, and to see a
  doctor rather than repeat it often.

## 2. Things linked with more shedding or thinning

### Shedding a few months after a trigger (telogen effluvium) — **Strong**
- British Association of Dermatologists (BAD) leaflet, updated October 2025
  (<https://www.skinhealthinfo.org.uk/condition/telogen-effluvium/>): shedding often starts **about 3 months after a
  trigger** (childbirth, severe illness, operation, crash dieting, major stress, some medicines), comes from all over
  the scalp, usually settles by itself; in about 1 in 3 people no trigger is found. Blood tests for thyroid and iron
  may be suggested. Lasting more than 6 months is called chronic.
- Reviews: Rebora 2019 (Clin Cosmet Investig Dermatol, doi:10.2147/CCID.S200471); Asghar 2020 (above).
- Postpartum: AAD says shedding can start about 2 months after birth and often peaks around 4 months.
- **In the app:** the profile asks about stress, illness, childbirth or weight loss in the last 6 months and explains
  the 3-month delay. It never says the person has telogen effluvium.

### Iron and ferritin — **Moderate**
- Systematic review and meta-analysis, 36 studies, about 10,000 participants (Treister-Goltzman 2022, Skin Appendage
  Disord, doi:10.1159/000519952): women with non-scarring hair loss had lower ferritin than women without it.
  Observational: shows association, not cause.
- Review of vitamins and minerals (Almohanna 2019, Dermatol Ther, doi:10.1007/s13555-018-0278-6): iron is the
  best-studied mineral; supplementation is reasonable **when iron is low**, but trials in people with normal iron are
  lacking.
- A 2024 case-control study (Durusu Turkoglu, J Cosmet Dermatol, doi:10.1111/jocd.16512) found no difference in
  ferritin, B12, vitamin D or thyroid tests between women with chronic shedding and controls: deficiencies are not as
  common as assumed. This is why the app suggests a blood test through a doctor rather than a supplement.
- **In the app:** iron-rich foods are suggested; iron tablets are not (iron can be harmful in excess). If a ferritin
  result is in the blood log, it is shown next to the comb trend, compared only with the lab's range.

### Vitamin D — **Moderate for the association; Only if low for supplements**
- UAE data: in a random sample of 550 women migrants in Al Ain, **67% had vitamin D deficiency** (≤20 ng/mL), 83% of
  South Asian and 87% of Arab women (Al Anouti 2022, Nutrients, doi:10.3390/nu14051074). Another UAE paper cites up to
  about 90% of the population (AlBlooshi 2023, IJERPH, doi:10.3390/ijerph20021252). The causes include indoor life in
  the heat, covering clothing and darker skin, despite strong sun.
- Hair: small studies find lower vitamin D in women with shedding (El-Tatawy 2023, Int J Trichol,
  doi:10.4103/ijt.ijt_92_22, 40 women, uncontrolled after treatment), but the 2024 case-control study above found no
  difference. Almohanna 2019 calls for proper trials.
- **In the app:** for people in the UAE or Gulf, it says low vitamin D is very common there and is worth asking a
  doctor to test; lists food sources; does not give a dose.

### Protein and energy intake (crash dieting) — **Moderate**
- The AAD and BAD both list significant or rapid weight loss and crash dieting as triggers of shedding. Almohanna 2019
  discusses protein and calorie shortfall as a cause of shedding.
- **In the app:** if the food log shows calories or protein far below the person's own targets for most of a week, it
  says so as a pattern and suggests steadier eating. No weight-loss promises.

### Thyroid — **Strong (as a reason to see a doctor)**
- Thyroid problems are a recognised cause of diffuse hair loss (Cleveland Clinic,
  <https://my.clevelandclinic.org/health/diseases/16921-hair-loss-in-women>; BAD leaflet suggests a thyroid blood test).
- **In the app:** only a doctor route. A TSH result in the blood log is shown with the lab's range; the app does not
  interpret thyroid function.

### Hormone-related thinning, including PCOS — **Strong (as a reason to see a doctor)**
- Cleveland Clinic: in PCOS, higher androgen levels can lead to thinning hair. Hair loss together with irregular periods,
  acne or extra hair on the face or body is a reason to see a doctor.
- **In the app:** that combination of answers shows the doctor card. The app never mentions PCOS as a likely cause.

### Tight hairstyles (traction) — **Strong**
- Billero & Miteva 2018 (Clin Cosmet Investig Dermatol, doi:10.2147/CCID.S137296): tight buns, ponytails, braids,
  extensions and weaves, and tight religious or work hair coverings, can cause hair loss along the hairline; risk rises
  with how tight and how long; it can become permanent if the pulling continues, so early change matters.
- **In the app:** if tight styles are ticked: loosen and vary styles, use soft ties, avoid sleeping in tight styles,
  wear an underscarf that does not pull at the hairline.

### Heat styling and colour or bleach — **Moderate (damage to the hair strand, not to growth)**
- Lee 2011 (Ann Dermatol, doi:10.5021/ad.2011.23.4.455): surface damage rose with temperature; a dryer held about
  15 cm away and kept moving did less damage than higher heat closer.
- AAD: limit blow-drying and irons, use the lowest effective setting and a heat protectant; colour and bleach weaken the
  strand (<https://www.aad.org/public/skin-hair-nails/hair-care/how-to-stop-hair-damage>).
- This is **breakage** of the strand, not loss from the root. The app keeps the two apart.

### Hard water, desalinated water and climate — **Mixed: some evidence of strand damage, none for hair loss**
What the evidence shows, honestly:
- **Lab studies on cut hair show mineral deposits and some surface damage.** Srinivasan 2016 (Int J Dermatol,
  doi:10.1111/ijd.13141): hair washed in hard water (212 ppm) for 30 days had more calcium and magnesium on it, a
  ruffled surface and slightly thinner strands under the microscope. Evans 2011 (J Cosmet Sci; Int J Cosmet Sci,
  doi:10.1111/j.1468-2494.2011.00659.x): hair takes up calcium and magnesium, mostly in the cuticle, and damaged or
  bleached hair takes up more; it made fibres stiffer. Godfrey 2013 (Int J Cosmet Sci, doi:10.1111/ics.12033): across
  nine countries, people who rated their hair health as poor had more metals on their hair (an industry study).
- **A study from Saudi Arabia did not find visible damage.** Alahmmed 2017 (Indian J Dermatol Venereol Leprol,
  doi:10.4103/ijdvl.IJDVL_1119_16), in a region where brittle hair is a common complaint: hard water left more
  magnesium on the hair but **no significant surface damage** after 3 weeks.
- **No study links tap water to hair loss from the root.** We found no peer-reviewed study linking UAE desalinated tap
  water with shedding. Dermatologists and trichologists quoted in the UAE press say the same, and point to low ferritin,
  low vitamin D, thyroid problems and the stress of moving country (Gulf News,
  <https://gulfnews.com/uae/health/is-dubais-water-responsible-for-your-hair-loss-1.1504037>; Khaleej Times,
  <https://www.khaleejtimes.com/lifestyle/health/losing-hair-dont-blame-it-on-the-water-here>).
- **Desalinated water.** Desalination removes nearly all minerals; plants then add lime or similar for pipe protection,
  typically giving moderate hardness of about 60–120 mg/L as calcium carbonate (general desalination practice; we could
  not find a published figure for Dubai's supply). Building tanks and old pipes can add rust and copper. So "very hard
  water" is not a given in the UAE; what people notice may be residues, chlorine, tank water quality, heat and sun.
- **Heat, humidity and air conditioning.** No good studies; plausibly frizz in humidity and dryness from sun and air
  conditioning. Treated as Limited.
- **UV.** Sun weakens the hair strand and fades colour; the AAD lists sun protection in its summer hair advice
  (<https://www.aad.org/public/everyday-care/hair-scalp-care/hair/summer-hair-care>): a hat or scarf in strong sun.
- **Swimming chlorine.** AAD: wet and condition hair before swimming, wear a swim cap, rinse straight after and use a
  swimmers' shampoo and conditioner (<https://www.aad.org/public/skin-hair-nails/hair-care/tips-for-healthy-hair>).
  Copper in pool water can turn light or bleached hair green (Mascaró 1995, Cutis).
- **In the app:** for people in the UAE or Gulf it pre-fills "desalinated tap water, hot sunny climate" and explains:
  this may make hair feel rough or dry and leave deposits; it is not shown to cause hair loss; a clarifying or chelating
  shampoo once a week or a shower filter is a reasonable thing to try for feel, with Limited evidence.

## 3. Care with evidence

| Recommendation | Strength | Source |
|---|---|---|
| Wash as often as your scalp needs: oily scalp more often, dry, curly or coily hair less often; shampoo on the scalp | Moderate | AAD tips for healthy hair |
| Conditioner after every wash (ends for fine hair, full length for dry or curly hair) | Moderate | AAD |
| Pat dry with a towel or T-shirt; do not rub; detangle gently, wide-tooth comb on wet hair | Moderate | AAD |
| Lower heat, dryer at about 15 cm and moving, heat protectant, fewer iron days | Moderate | Lee 2011; AAD |
| Loose, varied styles; soft ties; no tight styles to bed | Strong | Billero & Miteva 2018; AAD |
| Space out colour, bleach and chemical straightening; do not stack them | Moderate | AAD |
| Hat or scarf in strong sun | Limited–Moderate | AAD summer hair care |
| Before swimming wet and condition hair, cap, rinse straight after | Moderate | AAD |
| Clarifying or chelating shampoo once a week, or a shower filter, in hard or desalinated water | Limited | Lab studies above; no hair-loss outcome trials |
| Enough protein and energy every day; avoid crash diets | Moderate | AAD; BAD; Almohanna 2019 |
| Iron-rich foods (red meat, chicken, fish, eggs, lentils, chickpeas, spinach with vitamin C) | Moderate | Treister-Goltzman 2022; Almohanna 2019 |
| Vitamin D foods (oily fish, eggs, fortified milk) and a test through a doctor | Moderate | Al Anouti 2022 |
| Iron, vitamin D, zinc supplements | Only if low | Almohanna 2019; take only after a blood test and on a doctor's advice |
| **Biotin** | Only if low | Patel 2017 review (Skin Appendage Disord, doi:10.1159/000462981): every reported benefit was in people with a deficiency or a specific condition; not enough evidence for healthy people |

### Biotin warning (shown whenever biotin comes up)
The US FDA warned in 2017, updated November 2019, that biotin can cause falsely high or falsely low results in some
blood tests, including a heart test (troponin); one death was linked to a falsely low troponin
(<https://www.fda.gov/medical-devices/in-vitro-diagnostics/biotin-interference-troponin-lab-tests-assays-subject-biotin-interference>).
Thyroid tests can also be affected. The app says: if you take biotin or a hair, skin and nails supplement, tell your
doctor and the lab before any blood test.

## 4. When to see a doctor (the escalation card)

From the AAD, BAD and Cleveland Clinic pages above:
- Hair loss that is sudden, or comes out in **patches**, or leaves **bald spots**.
- **Pain, burning, redness, pus or thick scaling** on the scalp.
- **Losing eyebrows or eyelashes**, or body hair.
- Hair loss together with **irregular or missed periods, new acne, or extra hair on the face or body**.
- **Heavy shedding for more than about 3 months**, or that is getting worse.
- A widening parting or receding hairline.
- Shedding with tiredness, feeling cold, weight change you did not intend, or after starting a new medicine.
A dermatologist is usually the right doctor; a GP or family doctor can arrange blood tests first.

**Under 18s:** tips only (gentle washing, loose styles, eat regular meals). Check any product, especially colour,
bleach, straighteners and supplements, with a parent or carer. Any red flag: tell a parent and see a doctor.

## 5. Product choices (not from the evidence)

- The doctor card also appears when 13+ weeks of comb counts exist and every count in the last 12 weeks is at least
  1.5 times the person's first 3 weeks' average. The 1.5× threshold is a product choice, not a published cut-off.
- Patterns need at least 6 weekly counts and at least 2 weeks on each side of a comparison.
- Compliance review (9 Dec 2026): the flakes card names only cosmetic anti-dandruff ingredients (zinc pyrithione,
  selenium sulfide, salicylic acid). Ketoconazole and coal tar are licensed medicines in comparable markets, so they are
  not named. The Sponsored slot is switched off in code until UAE advertising approval (EDE / Media Council) is
  confirmed.

## 6. Honest limits

- No phone camera can measure hair density or diagnose a hair problem. Photos are for the person's own side-by-side
  comparison only and stay on the phone.
- The comb count's normal range comes from men; for women the app uses only their own trend.
- Links with cycle, food, sleep, stress and blood results are patterns in the person's own records, shown only after
  several weeks of data, and never causes.
- Product advice is by ingredient, not brand. A "Sponsored" slot exists in the data but never changes the evidence
  ranking, and is empty today.
