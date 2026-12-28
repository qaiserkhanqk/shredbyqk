# Hair and skin: evidence behind today's focus, the patterns and the doctor lines

14 December 2026. For `js/beauty/focus.js`, `js/beauty/patterns.js`, and the changes in `js/hair.js`, `js/hair-ui.js`,
`js/skin.js`, `js/skin-ui.js`, `js/skinroutine.js`, `js/skinroutine-ui.js`. Tests: `tests/beauty-focus.test.mjs` and
the existing hair, skin, skincheck and skinroutine tests.

## How this file was made

Each paper was found in PubMed on 14 December 2026 with the PubMed tools, and its title, journal and DOI copied from
PubMed's own record. Nothing is cited from memory. Abstracts were not all re-read line by line: where a card states
a finding ("in a 12-week trial"), a dermatologist should check it against the paper. The care cards that were already
in the app cite dermatology bodies by name (American Academy of Dermatology pages); those were not changed and are
not in PubMed.

Marks: **[R]** the cited source says it · **[C]** convention · **[J]** our judgement.

Hair and skin here are **cosmetic guidance**. Nothing names a condition, gives a hydration number, or promises a result.

## 1. Today's focus: what each card rests on

### Hair

| Card | Shows when | Source | Level shown | Mark |
|---|---|---|---|---|
| A demanding day / few days | Body stress high today, or on 3 of the last 5 days; else a high-stress morning check-in | Hadshiew IM et al. Burden of hair loss: stress and the underestimated psychosocial impact of telogen effluvium and androgenetic alopecia. J Invest Dermatol 2004;123(3):455-7. PMID 15304082. [doi:10.1111/j.0022-202X.2004.23237.x](https://doi.org/10.1111/j.0022-202X.2004.23237.x) · Malkud S. Telogen Effluvium: A Review. J Clin Diagn Res 2015;9(9):WE01-3. PMID 26500992. [doi:10.7860/JCDR/2015/15219.6492](https://doi.org/10.7860/JCDR/2015/15219.6492) | Limited | [R] that shedding can follow a trigger by about 3 months. [J] that the app's Body stress score counts as such a trigger |
| Eat enough this week | Food log far under targets on most fully logged days (4 or more) | Guo EL, Katta R. Diet and hair loss: effects of nutrient deficiency and supplement use. Dermatol Pract Concept 2017;7(1):1-10. PMID 28243487. [doi:10.5826/dpc.0701a01](https://doi.org/10.5826/dpc.0701a01) | Limited | [R] |
| Iron-rich food | Shedding or thinning is a concern, or first week of her cycle (only if she switched the cycle link on) | Treister-Goltzman Y et al. Iron Deficiency and Nonscarring Alopecia in Women: Systematic Review and Meta-Analysis. Skin Appendage Disord 2022;8(2):83-92. PMID 35415182. [doi:10.1159/000519952](https://doi.org/10.1159/000519952) · **against:** Olsen EA et al. Iron deficiency in female pattern hair loss, chronic telogen effluvium, and control groups. J Am Acad Dermatol 2010;63(6):991-9. PMID 20947203. [doi:10.1016/j.jaad.2009.12.006](https://doi.org/10.1016/j.jaad.2009.12.006) | Limited | [R] that studies disagree, and the card says so. [J] tying it to the first week of the cycle. **Food only. The card says no iron tablets without a doctor.** |
| Cover your hair in the midday sun | UV estimate 6 or more | Sebetić K et al. UV damage of the hair. Coll Antropol 2008;32 Suppl 2:163-5. PMID 19138021 (no DOI) | Limited | [R] for damage to the hair shaft. [C] UV bands (WHO UV index: 6–7 high, 8+ very high; not in PubMed) |
| A hot day | Forecast feels-like 35 °C or more, forecast under 3 hours old | none | Expert advice | [J] |
| A short or poor night | Check-in in the last 3 days: sleep quality 5–7 of 7, or under 6 hours | none | No good evidence | [J]. The card says no study shows one bad night changes hair |

### Skin

| Card | Shows when | Source | Level shown | Mark |
|---|---|---|---|---|
| Sunscreen today / SPF 50, hat and shade | UV estimate 3 or more | Hughes MC et al. Sunscreen and prevention of skin aging: a randomized trial. Ann Intern Med 2013;158(11):781-90. PMID 23732711. [doi:10.7326/0003-4819-158-11-201306040-00002](https://doi.org/10.7326/0003-4819-158-11-201306040-00002) · Green AC et al. Reduced melanoma after regular sunscreen use: randomized trial follow-up. J Clin Oncol 2011;29(3):257-63. PMID 21135266. [doi:10.1200/JCO.2010.28.7078](https://doi.org/10.1200/JCO.2010.28.7078) | Strong | [R]. The card mentions only the ageing finding, not the second paper's outcome. [C] UV bands and "every 2 hours" |
| The week before your period | Her next expected period is 0 to 7 days away (cycle module's own estimate, read only with her consent) | Stoll S et al. The effect of the menstrual cycle on acne. J Am Acad Dermatol 2001;45(6):957-60. PMID 11712049. [doi:10.1067/mjd.2001.117382](https://doi.org/10.1067/mjd.2001.117382) · Geller L et al. Perimenstrual flare of adult acne. J Clin Aesthet Dermatol 2014;7(8):30-4. PMID 25161758 (no DOI) | Limited | [R]. Surveys of women with acne. The card gives no percentage |
| Fewer sweet and refined foods | Breakouts is one of her concerns AND the last 3 days were 30% above her own median (10+ logged days) | Smith RN et al. A low-glycemic-load diet improves symptoms in acne vulgaris patients: a randomized controlled trial. Am J Clin Nutr 2007;86(1):107-15. PMID 17616769. [doi:10.1093/ajcn/86.1.107](https://doi.org/10.1093/ajcn/86.1.107) | Moderate | [R]. One trial, young men. [J] the 30% line |
| A lot of dairy lately | Same rule, for dairy | Juhl CR et al. Dairy Intake and Acne Vulgaris: a systematic review and meta-analysis of 78,529 children, adolescents, and young adults. Nutrients 2018;10(8). PMID 30096883. [doi:10.3390/nu10081049](https://doi.org/10.3390/nu10081049) | Limited | [R]. Observational; the card says it cannot show cause and not to cut dairy out |
| A short or poor night | As for hair | Sundelin T et al. Cues of fatigue: effects of sleep deprivation on facial appearance. Sleep 2013;36(9):1355-60. PMID 23997369. [doi:10.5665/sleep.2964](https://doi.org/10.5665/sleep.2964) | Limited | [R]. Small experiment |
| A demanding stretch | As for hair | Chiu A et al. The response of skin disease to stress: changes in the severity of acne vulgaris as affected by examination stress. Arch Dermatol 2003;139(7):897-900. PMID 12873885. [doi:10.1001/archderm.139.7.897](https://doi.org/10.1001/archderm.139.7.897) | Limited | [R]. Students, small |
| After training / a hot day | Trained today, or feels-like 35 °C or more | none | Expert advice | [J]. Says sweat does not clean the skin |
| Less water than your usual yesterday | Yesterday under 60% of her own median (7+ logged days) | Akdeniz M et al. Does dietary fluid intake affect skin hydration in healthy humans? A systematic literature review. Skin Res Technol 2018;24(3):459-465. PMID 29392767. [doi:10.1111/srt.12454](https://doi.org/10.1111/srt.12454) | Limited | [R]. The card says the evidence is weak and promises nothing |

### Blood results (both, adults only)

| Card | Shows when | Source | Mark |
|---|---|---|---|
| Ask your doctor about your ferritin | Latest result under a year old and outside the range | Treister-Goltzman 2022; Olsen 2010 (above) | [R] association only. "Do not start iron tablets yourself" |
| … vitamin D (hair) | same | Almohanna HM et al. The Role of Vitamins and Minerals in Hair Loss: A Review. Dermatol Ther (Heidelb) 2019;9(1):51-70. PMID 30547302. [doi:10.1007/s13555-018-0278-6](https://doi.org/10.1007/s13555-018-0278-6) | [R] review. No dose given |
| … TSH (hair) | same | Vincent M, Yogiraj K. A descriptive study of alopecia patterns and their relation to thyroid dysfunction. Int J Trichology 2013;5(1):57-60. PMID 23960405. [doi:10.4103/0974-7753.114701](https://doi.org/10.4103/0974-7753.114701) | [R] descriptive study |
| … zinc (hair) | same | Kil MS et al. Analysis of serum zinc and copper concentrations in hair loss. Ann Dermatol 2013;25(4):405-9. PMID 24371385. [doi:10.5021/ad.2013.25.4.405](https://doi.org/10.5021/ad.2013.25.4.405) | [R] |
| … zinc (skin) | same | Yee BE et al. Serum zinc levels and efficacy of zinc treatment in acne vulgaris: a systematic review and meta-analysis. Dermatol Ther 2020;33(6):e14252. PMID 32860489. [doi:10.1111/dth.14252](https://doi.org/10.1111/dth.14252) | [R]. The card does not suggest zinc |

Every blood card says the studies do not show this is the reason for the person's own hair or skin, and sends them
to their doctor. In range → no card. No range → no card. Older than a year → no card. Under 18 → no card.
Dosed supplements stay with the existing supplements screen and the owner's policy; nothing here doses anything.

## 2. Cut-offs: all our judgement unless marked

| Cut-off | Value | Mark |
|---|---|---|
| UV bands | 3, 6, 8 | [C] WHO UV index |
| Hot day | feels-like 35 °C | [J] |
| Poor sleep | quality 5–7 of 7, or under 6 hours, check-in within 3 days | [J] |
| Body stress run | high on 3 of 5 days | the Body stress rule (`docs/research/body-load-evidence-2026-12-14.md`) |
| Water low | yesterday under 60% of own median, 7+ logged days | [J] |
| Food high | last 3 days 30% above own median, 10+ logged days | [J] |
| Blood result too old | 365 days | the bloods plan's existing line |
| At most 4 cards | | [J] |
| Hair pattern: smallest gap worth naming | 5 hairs per count | [J] |

## 3. Patterns: the false-discovery rule

The problem found: the skin check compares up to 5 lifestyle factors against every sign it measures, the cycle
comparison adds one per sign, the routine tracker five more, and hair four. With that many comparisons, most people
would be shown at least one "pattern" that is chance.

What is done now, the same rule as the daily brain (`js/brain-patterns.js`, q = 0.05):

- Every comparison gets a p-value. For numbers: an exact two-sided permutation test on the difference in means (no
  bell-curve assumption; exact while the number of possible splits is 200,000 or fewer, otherwise the Mann–Whitney
  normal approximation). For yes/no days: Fisher's exact test. [C] standard statistics.
- A pattern is called **clear** only if it also passes Benjamini–Hochberg across **every comparison the app could
  try for that person**, including the ones that did not yet have enough data. [R] Benjamini Y et al. Controlling the
  false discovery rate in behavior genetics research. Behav Brain Res 2001;125(1-2):279-84. PMID 11682119.
  [doi:10.1016/s0166-4328(01)00297-2](https://doi.org/10.1016/s0166-4328(01)00297-2)
- A comparison that is not clear still shows the person's own numbers, worded "no clear difference" or "this could be
  chance". Nothing is hidden.
- Check: random data for 300 simulated people gives almost no clear patterns (tested, under 1%).
- Three checks a side can never be called clear: the smallest p an exact test can give there is 0.1.

Patterns are the person's own records. They are never worded as a cause.

## 4. Doctor lines: "see a dermatologist"

The lines describe what the person sees. None names a condition. Each now shows: "See a dermatologist, or your own
doctor first if that is easier. This app cannot tell you what it is."

| Line | Source | Mark |
|---|---|---|
| Bald patches or spots | Strazzulla LC et al. Alopecia areata: disease characteristics, clinical evaluation, and new perspectives on pathogenesis. J Am Acad Dermatol 2018;78(1):1-12. PMID 29241771. [doi:10.1016/j.jaad.2017.04.1141](https://doi.org/10.1016/j.jaad.2017.04.1141) | [R] |
| Hair suddenly coming out in handfuls; shedding for 3 months or more | Malkud 2015 (above) | [R] |
| Losing eyebrows, eyelashes or body hair | Vincent 2013; Strazzulla 2018 (above) | [R] |
| Hair loss with irregular periods, new acne or more face or body hair | Teede HJ et al. 2023 International Evidence-based Guideline for PCOS. Fertil Steril 2023;120(4):767-793. PMID 37589624. [doi:10.1016/j.fertnstert.2023.07.025](https://doi.org/10.1016/j.fertnstert.2023.07.025) | [R] |
| Scalp pain, burning, redness, pus or thick scaling | standard dermatology advice | [C] |
| A wider parting or a hairline moving back | standard dermatology advice | [C] |
| Comb counts much higher than the first weeks for about 3 months | built on Malkud 2015 | [J] |
| A mole or spot that changes size, shape or colour, bleeds, or looks different from the others | Abbasi NR et al. Early diagnosis of cutaneous melanoma: revisiting the ABCD criteria. JAMA 2004;292(22):2771-6. PMID 15585738. [doi:10.1001/jama.292.22.2771](https://doi.org/10.1001/jama.292.22.2771) · Grob JJ, Bonerandi JJ. The 'ugly duckling' sign. Arch Dermatol 1998;134(1):103-4. PMID 9449921. [doi:10.1001/archderm.134.1.103-a](https://doi.org/10.1001/archderm.134.1.103-a) | [R] |
| Painful, deep or scarring breakouts, or not improved after months of care | Zaenglein AL et al. Guidelines of care for the management of acne vulgaris. J Am Acad Dermatol 2016;74(5):945-73. PMID 26897386. [doi:10.1016/j.jaad.2015.12.037](https://doi.org/10.1016/j.jaad.2015.12.037) | [R] |
| A rash that spreads, blisters, or comes with a fever | standard medical advice | [C] |
| Itching or dryness that stops you sleeping | standard medical advice | [C] |
| Burning, swelling or a rash after a new product: stop it | standard dermatology advice | [C] |

## 5. What studies did not find (shown on the screen)

- No study shows that drinking more water changes hair growth or shedding. (Not found.)
- No study shows that the phase of the cycle changes how much hair is shed. (Not found.) Hair shedding does vary by
  season: Kunz M et al. Seasonality of hair shedding in healthy women complaining of hair loss. Dermatology
  2009;219(2):105-10. PMID 19407435. [doi:10.1159/000216832](https://doi.org/10.1159/000216832). The app does not
  yet use season.
- Tablets have not been shown to help hair unless a blood test shows a low level (Almohanna 2019; Guo 2017).
- Evidence that extra water changes skin is weak (Akdeniz 2018).
- No study shows that exercise "cleanses" pores. (Not found.)

## Looked for and not found

- A study of heat or sweat and breakouts good enough to cite. The sweat card is our judgement.
- A study linking vitamin D results to skin appearance that we could use. No skin card for vitamin D.
- Evidence that any of these day-to-day cards change outcomes for the person. They are sensible care, not proven
  interventions.
- A published comb-count threshold. The app compares the person with their own first weeks.

## Privacy

Cycle: only her period start dates (hair) or the days to her next expected period (skin) are read, through the cycle
module's own consent check, while the screen draws. Never stored, never synced, never sent to a coach. Body stress
and blood results are read on the phone only. Nothing in today's focus leaves the phone.
