# Scalp scanner: evidence, method and cut-offs

17 December 2026. For `js/scalp.js` and `js/scalp-ui.js` (prototype, flag `scalpScanner` in `js/proto-flags.js`,
**OFF by default**). Tests: `tests/scalp.test.mjs` (unit) and `tests/scalp-ui.cjs` (browser, 428 × 926).

Marks: **[R]** the cited source says it · **[C]** convention · **[J]** our judgement.

PubMed records were looked up with the PubMed tools on 17 December 2026 (title, journal and DOI copied from PubMed).
The two computer-vision papers are not in PubMed; their DOIs are the publishers' (IEEE).

## What it is, and what it is not

- Guided photos of five standard views, taken the same way each time, so a person can compare their own scalp
  over months with a slider or side by side.
- Two **photo estimates** for the person's own tracking: how much scalp shows inside a fixed box (crown and
  parting views), and the parting's width as a share of that box (parting view).
- It does **not** name a condition, grade hair loss, or compare the person with anyone else. The estimates have
  **not** been checked against a dermatologist's measurements or repeated, independently reviewed counts (the
  greycard protocol's hair section lists what that check needs: `docs/skin/greycard-calibration.md`). That is why
  the feature stays behind a prototype flag.
- Photos stay on the phone (IndexedDB `shred_scalp`). Not uploaded, not in the backup file, cleared by "Delete all
  my data" and by "Delete all my scalp photos". Under 18: not shown (the same rule as the Hair page's photos).

## Sources

| Used for | Source | Mark |
|---|---|---|
| The five views: crown (vertex), mid scalp (parting), front hairline, both temples | Olsen EA et al. Global photographic assessment of men aged 18 to 60 years with male pattern hair loss receiving finasteride 1 mg or placebo. J Am Acad Dermatol 2012;67(3):379-86. PMID 22325459. [doi:10.1016/j.jaad.2011.10.027](https://doi.org/10.1016/j.jaad.2011.10.027) | [R] standard photo regions |
| Standard photos are an accepted, simple way to follow hair; their limits | Dhurat R, Saraogi P. Hair evaluation methods: merits and demerits. Int J Trichology 2009;1(2):108-19. PMID 20927232. [doi:10.4103/0974-7753.58553](https://doi.org/10.4103/0974-7753.58553) | [R] review |
| Same view, same framing each time | Rubin A et al. Imaging Tools for Noninvasive Hair Assessment. Cutis 2023;112(1):E52-E57. PMID 37611291. [doi:10.12788/cutis.0834](https://doi.org/10.12788/cutis.0834) | [R] review |
| "Share of a fixed area covered by hair", measured on standard photos | Nie J, Hou W. A semiquantitative grading scale for frontal and vertex of androgenetic alopecia. Int J Dermatol 2019;58(5):582-588. PMID 30592306. [doi:10.1111/ijd.14324](https://doi.org/10.1111/ijd.14324) | [R] the measure (hair coverage rate, there done by hand in Photoshop). The app's automatic split is ours [J] |
| The midline parting is where clinicians look | Harries M et al. Towards a consensus on how to diagnose and quantify female pattern hair loss. J Eur Acad Dermatol Venereol 2016;30(4):667-76. PMID 26676524. [doi:10.1111/jdv.13455](https://doi.org/10.1111/jdv.13455) | [R] consensus. The app shows no score from it |
| Splitting the box into darker and lighter parts | Otsu N. A threshold selection method from gray-level histograms. IEEE Trans Syst Man Cybern 1979;9(1):62-66. [doi:10.1109/TSMC.1979.4310076](https://doi.org/10.1109/TSMC.1979.4310076) | [R] method |
| Is the photo sharp? (variance of the Laplacian) | Pech-Pacheco JL et al. Diatom autofocusing in brightfield microscopy: a comparative study. ICPR 2000. [doi:10.1109/ICPR.2000.903548](https://doi.org/10.1109/ICPR.2000.903548) | [R] method. Dividing by the picture's own variance is ours [J] |
| Light: too dark, too bright, different from the first photo | the shared light helpers in `js/skin.js` (`photoLight`, `exposureIssue`, `lightDiffers`), signed off by QK 12 Dec 2026, fairness notes in `docs/skin-tone-fairness-2026-12-11.md` | as there |
| Red flags → doctor lines | `js/hair.js` `DOCTOR_LINES` (patches, sudden, scalpSore), sources in `docs/research/hair-skin-evidence-2026-12-14.md` §4 | as there |

Looked for and not found: a published, phone-based method for parting width with a known error; any study that
shows home scalp photos change outcomes. A paper used in a first search (Cureus 2022, doi:10.7759/cureus.32123) is
**retracted** and is not used.

## How the estimates are worked out

1. The photo is cropped to what the person saw on screen (3:4) and read at 240 × 320 pixels, the same every time.
2. The fixed box is the centred square, half the picture's width (drawn as a dotted square on the guide). [J]
3. The person says once whether their hair is darker or lighter than their scalp, or that they look alike. "Alike"
   means no number at all. This keeps blond, grey and white hair, and deep scalp tones, from being misread. [J]
4. Otsu's threshold splits the box's grey values into two groups. If the groups are not well apart (`sepMin`,
   `gapMin`), no number is given and the screen says why.
5. **Scalp showing** = the share of box pixels in the scalp group.
6. **Parting width** = in each row of the box, the longest scalp run that crosses the middle half; the median over
   rows, as % of the box width. Gaps of 1–2 pixels (stray hairs across the parting) are closed. No number if fewer
   than half the rows show a run (`rowsMin`) or the run is wider than 60% of the box (`partMax`).
7. Without a ruler in the picture, distance cannot be measured. The width is a share of the box, which only
   compares when the photos were taken at the same distance; the faint copy of the last photo helps with that.

Fairness checks in `tests/scalp.test.mjs`: the same synthetic parting gives the same numbers with dark hair on a
light scalp, black hair on a deep scalp, and light hair on a darker scalp (when the person says so); half the light
does not change the sharpness reading or move the estimate by more than 1 point.

## Cut-offs (`SC.CUT`), all [J] unless marked, PROVISIONAL: set on synthetic pictures, to re-check on real photos

| Key | Value | What it does |
|---|---|---|
| sharpMin | 0.06 | Laplacian variance ÷ picture variance below this = blurred (synthetic: sharp 1.3–4.2, 2-pixel blur 0.11, 3-pixel blur 0.05). Lenient on purpose |
| clipMax | 0.3 | More than 30% of the picture burnt to white = washed out |
| sepMin | 0.55 | Otsu separation (0–1) below this = hair and scalp too alike, no number |
| gapMin | 28 | Grey levels between the two groups below this = no number |
| rowsMin | 0.5 | Half the rows must show a parting |
| partMax | 0.6 | A run wider than 60% of the box is not a parting |
| castMax | 0.15 | Colour of the light (red ÷ blue in the lightest 10%) differs from the first photo by more than 15% = warn |
| washMax | 1 | Wash days may differ by 1 and the photos still compare |
| sameShare | 5 | Scalp showing within 5 percentage points = "about the same" |
| sameWidth | 0.15 | Parting width within 15% = "about the same" |
| dueDays | 28 | A view is "due" after 4 weeks |
| pastDays | 91 | The default comparison: the photo nearest 3 months before the latest |
| fullDays | 91 | Views outside the person's focus are due every 3 months (focus views monthly); judgement, added 18 Dec 2026 when QK asked for a shorter process |
| stillMax | 6 | Mean grey change (0–255) between two 30×40 looks 0.4 s apart below which the phone counts as held still; judgement, set on synthetic pictures |
| alignMin | 0.6 | Correlation of the 30×40 picture layout with the last photo of the view needed for the automatic photo; judgement, set on synthetic pictures, to re-check on real photos |
| readyTicks | 3 | All checks pass on 3 looks in a row (about 1.2 s) before the photo is taken by itself; judgement |

The light cut-offs (too dark, too bright, different light) are the shared ones in `js/skin.js`.

## Wording rules (tested)

No "diagnose", "treat", "cure", "accurate" or "validated" anywhere in the scanner, and no condition names on screen.
Numbers are always labelled "photo estimates for your own tracking, not a medical reading", and every change line
ends with "show both photos to a dermatologist or your doctor" if it worries the person.

## Before this can leave the prototype flag

- Repeat photos from real phones across hair colours, textures and scalp tones, on separate days, to measure how
  much the two estimates move when nothing has changed (this sets `sameShare` and `sameWidth` properly).
- A dermatologist reviews the wording and the doctor lines.
- Compliance review (UAE health-claims rules): the screen must read as tracking, not a test.

## Scalp skin from the photo (added 18 December 2026)

QK asked for the photo itself to show the scalp ("they take a picture … they check what their scalp is"). Three
readings, crown and parting views only, dark hair only (light hairs look like flakes), for the person's own tracking:
flake-like specks per 1000 scalp pixels, shine (% of scalp pixels in large colourless highlights) and a redness
reading (mean CIELAB a*, compared only when the light colour matched). **No published phone method exists for any of
the three**; every cut-off in `SKIN_CUT` is our judgement [J], set on synthetic pictures, to re-check on real photos
with the greycard protocol before clients see it. The readings never name a condition. A photo reading alone only
adds a non-medicine step (wash after sweating; anti-dandruff shampoo with zinc pyrithione or selenium sulfide "if they
are flakes"), never a medicine (compliance review 9 Dec 2026). Plan sources: `PLAN_SRC` in `js/scalp.js`; scalp
massage evidence is weak (Koyama 2016, 9 men; English 2019, a self-report survey) and is marked "limited".

### Result straight after the photo (18 December 2026, QK's real-phone test)
QK took a scanner photo on his iPhone and got no result: nothing was saved (his phone's data showed no scan), because
the readings waited for the tone question higher up the page and the plan only showed after "Save photo". Now the
photo card shows "What your photo shows" in plain words (bands in `BANDS`, our judgement [J]), a one-line summary,
"Start with" (three steps) and the full plan at once; the tone defaults to "hair darker than scalp" with the
question in the card; saving only keeps the photo for next month. Real-photo guard: a bright patch bordered mostly by
hair (`onHairMax`) is light on a hair strand and is not counted as a flake or shine. Still to do: tune `SKIN_CUT` and
`BANDS` on real scalp photos (none are saved on the phone yet).

### First real photo: framing check (18 December 2026)
QK's first saved crown photo was taken at arm's length: the measuring box held his hair plus white bedding and a
T-shirt, and the app reported "29% scalp showing" — all of it cloth. New check (`framing`, `FRAME_CUT`): light areas
joined to the picture's edge are background unless their CIELAB colour is skin (hue 25–68°, chroma ≥ 10 [J]; on his
photo skin read 46–50°, warm-lit sheets 75–81°). More than 5% background in the box [J] stops the photo with "hold
the phone closer", for the crown and parting views; the live camera waits for it too. Flakes and shine read 0 on that
photo, which matched what the photo showed (no visible flakes), but the crown itself filled only part of the box, so
no reading from it should be trusted. Next: a close-up crown photo to tune `SKIN_CUT` and `BANDS`.

### Second real photo: distance limit for flakes (18 December 2026)
QK's second photo (saved as a parting view, no parting made) passed the framing check (2.9% background in the box)
and read 3% scalp showing, no parting line (correct). But it was again at arm's length: 48.5% of the whole picture was
room and bedding. At that distance one analysed pixel (240×320) covers more than 1 mm of scalp, and a flake is about
1 mm, so "no flakes" was meaningless. New rule (`FRAME_CUT.nearBgMax` 10% [J]): flakes and shine are read only from a
close-up; otherwise the app says "Need a close-up photo" and suggests a helper or the back camera with the timer.
Scalp-showing share is still given for tracking. Tuning `SKIN_CUT` and `BANDS` still needs a close-up photo.
