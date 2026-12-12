# ACL screening and the kAIR score: what the papers say, and a proposal for the Athlete Combine

Written 11 Dec 2026 for QK. Research only: **nothing here is built.** Building any of it is QK's decision, and it touches the
medical-device rules (decision D-013 in ~/business/decisions.md is still open). Wording throughout: movement *patterns* and
*risk factors* that research links to ACL injury. Nothing in Shred predicts, diagnoses or prevents an injury, and Shred's
camera has not been checked against a lab on real people.

## 1. The two papers (both found and read)

| Paper | What it is | Where |
|---|---|---|
| Swaminathan, Seagers, Kolesar, Ong, Hamner, Muccini, Starr, Myer, Delp & Hicks 2026. *Validating OpenCap Kinematics for ACL Injury-Related Movements In and Out of the Lab.* bioRxiv preprint (not peer reviewed), 20 Oct 2026 | OpenCap (3 iPhones) against marker motion capture in 26 adolescent female athletes | doi:10.64898/2026.10.13.758208, PMID 42995861, PMC13738431; data project simtk.org/projects/acl_val_opencap (no public download on 11 Dec 2026) |
| Seagers, Swaminathan, Kolesar, Hamner, Muccini, Hicks, Myer, Hastie & Delp 2026. *Quantifying Anterior Cruciate Ligament Injury Resilience: A Screening and Composite Score Framework.* Orthop J Sports Med 14(5) | The original AIR / kAIR score | doi:10.1177/23259671261433009, PMID 42221210, PMC13219899 |

Both checked on PubMed on 11 Dec 2026. The table of per-metric errors in the preprint (its Table 1) is an image that PubMed
Central does not return as text, so per-metric error numbers below are only the ones the text states.

## 2. The screening tasks

Five common ACL screening activities, done in the lab and (OpenCap only) outside it:

1. **Single-leg squat** (two sets of 5 reps, each leg)
2. **Single-leg drop vertical jump** (3 each leg)
3. **Double-leg drop vertical jump** (3)
4. **90° drop cut**: drop off a box and cut 90° (3 each leg)
5. **90° run cut**: run in and cut 90° (3 each leg)

Seagers 2026 also asked which *fewest* tasks carry most of the information. With kinetics included (the full AIR score), two
tasks, **run cuts and single-leg drop jumps**, rebuilt the other tasks' risk factors with 88.4% accuracy, and their score
agreed with the five-task score at r = 0.90. With **kinematics only (kAIR)**, the selection kept all five tasks.

## 3. What kAIR measures and how it is scored

kAIR = the **kinematic** version of the AIR score: joint angles only, no forces or moments, so it can come from video.
The preprint computes **24 kinematic metrics**. From the Seagers 2026 tables, they are:

| Task | Metrics (risky direction in brackets) |
|---|---|
| Single-leg drop jump | trunk side lean, peak (more); trunk flexion at initial contact (less); hip flexion at initial contact (less); knee flexion, peak (less); knee valgus at initial contact (more); ankle flexion at initial contact (less) |
| 90° run cut | the same six |
| 90° drop cut | the same six |
| Double-leg drop jump | trunk flexion at initial contact (less); hip flexion range of motion (less); knee flexion, peak (less); knee valgus at initial contact and peak (more) |
| Single-leg squat | knee flexion, peak (less) |

6 + 6 + 6 + 5 + 1 = 24, which matches the preprint. "Initial contact" = the moment the foot lands; "peak" = over the
whole landing or cut; ROM = range of motion. Knee valgus = the knee moving in towards the midline.

Literature thresholds used (injured minus uninjured differences from prospective studies, as tabled in Seagers 2026):
trunk side lean more than about 1.3°; trunk flexion at contact about 12.4° less; hip flexion at contact about 5° less;
peak knee flexion about 21.7° less on single-leg tasks and 10.5° less on the double-leg drop jump; ankle flexion at contact
about 12.2° less; double-leg knee valgus about 8.4° (contact) and 7.6° (peak) more; hip flexion ROM about 3.2° less.
For knee valgus at contact on the three single-leg tasks there is no degree threshold; the score uses an odds ratio
(about 1.4 times the odds per degree, Sigurðsson 2025). 21 of the 24 metrics have a threshold from a prospective study;
those three use the odds ratio.

**Scoring** (Seagers 2026, equations 1–4):
1. For each metric, shift the group's average by half the injured–uninjured difference, in the protective direction.
2. Turn each athlete's value into a z-score against that shifted average and the group's spread (higher = more
   "resilient"; the single-leg valgus metrics use a standard z-score scaled by the odds ratio).
3. Average the z-scores per joint within each task, then across tasks, giving four **subscores: trunk, hip, knee,
   ankle/foot**.
4. The score is the plain average of the four subscores. It has no units and no cut-off: positive means closer to
   uninjured groups, negative closer to injured groups. **It is relative to the group it was computed in** (26–27
   adolescent female athletes in soccer, basketball and volleyball), so a number from another group is not comparable.

## 4. Accuracy numbers (OpenCap, three iPhones at 240 fps, against marker motion capture)

- Overall kAIR, in the lab: r = 0.84, ICC 0.83 (good agreement); ranking of athletes kept, Kendall τ = 0.58.
- Subscores: correlation r = 0.46 to 0.92; ranking kept at the knee (τ = 0.71) and hip (τ = 0.54), **not** at the ankle
  or trunk.
- Joint-angle time series: r above 0.8 for 27 of 30 measures; trunk and leg errors (sagittal and frontal) 2.4–8.9°.
- Best single metric: peak knee flexion, r = 0.96. Worst: ankle flexion at initial contact, r = 0.27.
- Dynamic knee valgus taken from the marker positions: error about 2–4° across the landing.
- 14 of the 21 metrics with a threshold had errors smaller than that threshold; 7 did not.
- **Out of the lab vs in the lab (OpenCap both times): r = 0.45, ICC 0.45 (poor agreement), ranking not kept.** The authors
  think athletes moved differently outside the lab; 19 of 24 changed by more than the within-session trial-to-trial
  spread (0.12). 5.2% of out-of-lab trials failed processing.
- Not tested: day-to-day repeatability, adults, males, after ACL reconstruction.

In the authors' words, the work "lays the foundation" for monitoring; it is not a finished screening tool.

## 5. What Shred's single phone could plausibly measure today

Shred uses **one** phone and a 2D pose model, not OpenCap's three phones and a musculoskeletal model, so none of the
numbers above transfer to Shred. What a single view can see:

| kAIR factor | One phone? | Existing Shred code | Honest note |
|---|---|---|---|
| Knee valgus (in at landing / squat) | **Front view, plausibly** | `js/kneecave.js` (knee against own foot line, squats and lunges), `js/kneetest.js` (single-leg squat FPPA), `js/combine/screens.js` `landFront` (FPPA and knee-to-ankle width) | 2D FPPA agrees poorly with 3D on double-leg tasks (ICC 0–0.57) but better on one leg (r 0.79, single-leg squat); changes under about 8° are within noise (see the knee-cave learnings). Synthetic numbers only. |
| Trunk side lean | **Front view, plausibly** | `landFront` already measures it | A big, slow angle; easier than the knee. Needs the shoulders and hips square to the camera. |
| Knee flexion at landing (peak) | **Side view, yes** | `landSide` (contact and extra bend, LESS-based) | The strongest kAIR metric in OpenCap (r 0.96); sagittal angles are what a side-on phone does best. |
| Hip flexion at initial contact | **Side view, plausibly** | not measured yet; hip angle helpers exist | Needs the trunk and thigh seen clearly at the exact landing frame: 60 fps minimum, 120–240 fps slow motion better. |
| Trunk flexion at initial contact | **Side view, plausibly** | not measured yet | Same as hip flexion. |
| Ankle flexion at initial contact | **Not reliably** | – | Weakest metric even with three phones (r 0.27); one phone sees the foot poorly. Leave out. |
| Hip flexion range of motion (double-leg) | Side view, possibly | – | Range is easier than a single frame. |
| Anything during a 90° cut | **Not with one phone** | – | The body turns through the camera's view; front and side change mid-movement. OpenCap needed three phones. Leave out. |

So with one phone: knee valgus and trunk side lean (front), knee flexion, hip flexion and trunk flexion at landing (side),
on drop jumps and single-leg squats. That covers parts of the trunk, hip and knee subscores and none of the ankle subscore.
It is **not** a kAIR score and should never be called one.

## 6. Where the Athlete Combine could add a test (proposal, not built)

Today the Combine has a side-on double-leg drop landing (`landSide`, stiff-landing check) for every field, court and combat
role, and `landFront` sits unused in the Combine (it is main's "Test how you move" check). The gap against the research is
the **single-leg drop jump**, the task Seagers 2026 found most informative alongside the run cut.

**Proposal: "Landing control · single leg", one optional Combine screen.**
- **Who:** football and hockey first, then tennis, padel and squash (cutting sports), all ages the Combine already allows;
  under-16s see patterns only, never a band.
- **Task:** single-leg drop jump off a low box (20–30 cm), 3 each leg. Film twice: once front-on (knee in, trunk side lean),
  once side-on (knee bend at landing and after it, hip and trunk bend at landing). Slow motion if the phone has it; refuse
  under 60 fps, as `landSide` does.
- **Re-use:** `landFront`'s knee and trunk measures, `kneecave.js`'s knee-against-own-foot idea for the front view,
  `landSide`'s knee bend; add hip and trunk flexion at contact. A single-leg squat (front view, `kneetest.js`) can be the
  gentler option for anyone not ready to land on one leg.
- **Output:** per leg, left vs right, as **patterns compared with the person's own earlier screens**, not with the kAIR
  group or a cut-off: "Your right knee moved in more than your left on landing". Each flag maps to existing fixes
  (`dropStick`, `stepDown`, `yLateralBound` with stick, `gobletSquat` tempo, `sideAbd`, `copenhagen`), through the
  Combine's existing fix list. It stays a performance and movement screen, like the rest of the Combine.
- **Not included:** cuts (one phone can't follow them), ankle angle, any composite "resilience score", any injury-risk
  number.
- **Before any release:** QK's own front and side clips of single-leg landings (good and poor) to check the knee and trunk
  measures, as for the knee-cave work; the compliance check on every line of copy; and the D-013 answer, because a
  screen that flags ACL-related patterns and changes a programme is close to what regulators read as a medical device.

**Wording rules for this screen if it is built:** "patterns and risk factors that research links to ACL injury"; never
"predicts", "screens for injury", "your risk is", "accurate" or "validated"; no diagnose / treat / cure / prevent; about
for every angle; the camera is not checked on real people. Note for QK: `js/kneetest.js`'s header comment says FPPA is
used "as a screen for ... ACL injury risk". That is a code comment, not user-facing text, but worth rewording if that
check is ever shown in the Combine.

## 7. [J] items for QK (if this goes ahead)

**Signed off by QK, 12 Dec 2026:** build the single-leg drop-jump screen as proposed, comparing each person only with
their own earlier screens and their other leg, never a risk score, and no injury-prediction wording.


- [J] Single-leg drop jump as the one task to add, single-leg squat as the gentler option, cuts left out.
- [J] 20–30 cm box; 3 landings each leg; 60 fps minimum.
- [J] Compare each person with their own earlier screens and their other leg, not with the kAIR group thresholds,
  because the score is group-relative and the out-of-lab agreement was poor even with three phones.
- [J] Which sports get it first (cutting field and court sports).

## Sources

- Swaminathan K, Seagers K, Kolesar JA, et al. bioRxiv 2026, doi:10.64898/2026.10.13.758208 (PubMed 42995861).
- Seagers K, Swaminathan K, Kolesar J, et al. Orthop J Sports Med 2026;14(5), doi:10.1177/23259671261433009 (PubMed 42221210).
- SimTK project page: https://simtk.org/projects/acl_val_opencap
- Shred's own 2D measurement notes: Ortiz 2016 (doi 10.2147/OAJSM.S100242), Munro 2012 (doi 10.1123/jsr.21.1.7),
  Herrington 2017 (doi 10.1016/j.jelekin.2017.04.004), cited in `js/kneecave.js`.

## 8. What was built (12 Dec 2026)

QK approved building section 6 on 12 Dec 2026, with tighter terms than the proposal. Where the two differ, the sign-off wins.

**Where:** Athlete Combine, under the movement checks, as a closed fold marked "Optional": **Landing control · single leg**.
Code: `js/combine/dropjump.js` (logic, no screen code), `js/combine/ui.js` (the card), tests in
`tests/combine-dropjump.test.mjs` and `tests/combine-dropjump.cjs`.

**Who sees it:** people in the app as athletes, in football, hockey, tennis, padel or squash. Nobody else. It is never
counted in the Combine's tests, progress bar or #1 limiter, and the Combine works the same if it is never opened.
Under-18s need a parent's or guardian's agreement first: the same record the Performance Lab keeps (`js/perflab.js`), so
one agreement covers both. The video stays on the phone.

**What is filmed:** a single-leg drop jump off a 20–30 cm box, 3 each leg, once front-on and once side-on, at 60 frames a
second or more (slower clips are refused). The gentler option is a single-leg squat facing the phone (`js/kneetest.js`).

**What is measured (degrees, median of the landings):**
- Front view: knee moving inwards (the same 2D knee angle as the knee test), trunk leaning to the side.
- Side view: knee bend at touch-down, deepest knee bend after it, hip bend at touch-down, trunk bend forward at touch-down.
- Single-leg squat: knee moving inwards, free-side hip dropping.
- Left out, as proposed: cuts, the ankle, any combined number.

**What it says:** only what the camera saw, against two things: the person's other leg (same day only) and the person's
own last screen of that leg. Example: "Your left knee moved inwards about 9° more on landing than your right." A
difference under about 8° is reported as "about the same", because a 2D video angle can't tell smaller changes from
noise between sessions (Munro 2012). No group line, no cut-off, no score, band, colour or label. A big angle on a first
screen is not commented on at all: there is nothing of the person's own to compare it with yet.

**What it does about it:** a difference in the direction listed in section 3 (knee further in, more side lean, less
bend) is matched to training already in the library (step-down, side-lying hip abduction, single-leg drop and stick,
Copenhagen plank, goblet squat with a slow lowering, lateral bound with a stick). It joins the Combine's existing
"Update your programme?" question; nothing changes unless the athlete says yes.

**Wording in the app:** it describes movement only. The screen, Muhammad's answer (`pl.landing`) and the tests never say
what a pattern means for the body, and the tests fail if the screen's words include any of the six words and phrases
QK listed in the sign-off (the list is in `tests/combine-dropjump.test.mjs`). This is stricter than the wording rule at
the end of section 6.

**Still open for QK:**
- [J] The 8° "about the same" line is from front-view knee-angle studies. It is used for the side-view angles too until
  your own clips say otherwise.
- The numbers have only been run on synthetic stick figures. Your own front and side clips of single-leg landings are
  still needed before release, as section 6 says.
- The compliance check on every line of copy, and the D-013 answer, are still to do before release.
- `sw.js` was not touched: `js/combine/dropjump.js` needs adding to the offline file list when this is merged.
