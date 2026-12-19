# Joint-condition programmes: OA class, brisk walking, rheumatoid arthritis, axial spondyloarthritis

Added 10 December 2026 (helper `programmes`), from the NHS and rheumatology app research
(`.claude/worktrees/RESEARCH-NHS-RHEUM-APPS-2026-12-10.md`, features 5, 7 and 10).

**Status: NOT signed off.** Every session, education topic, dose, threshold and safety line below needs a registered
physiotherapist's sign-off before release, and the user-facing words need compliance review (open decision D-013).
`[J]` marks a judgement call made by the app author, not a number taken from a guideline. QK and the physio should
confirm or change each one.

## Where it lives

| What | Code | Tests |
|---|---|---|
| Programme data (class sessions, RA, axSpA, flare versions, safety cards, flare getter) | `js/rheum.js` | `tests/rheum-programmes.test.mjs` |
| Class progress, flare-day exercise swap, "class sessions done" phase check | `js/rehab.js` (`classState`, `phaseExercises`, `evaluatePhase`) | `tests/rheum-programmes.test.mjs` |
| Brisk walking plan | `js/walking.js` | `tests/walking.test.mjs` |
| Apple Health step samples | `js/health.js` `readStepSamples`; `ios/App/App/HealthPlugin.swift` (`steps` type) | `tests/walking.test.mjs` |
| Screens | `js/programmes-ui.js` (lazy-loaded from `js/app.js`) | `tests/programmes-ui.cjs` |

The three programmes are ordinary rehab conditions. They reuse the existing safety questions, the pain rule
(`painLight`), check-ins, phase checks, reminders, the shared physio record and clinician mode. Nothing new was built
for those.

## Wording rules followed

- Nothing says the app treats, cures, heals or prevents anything. The unit test fails if those words appear in the
  programme text.
- No promised results or timeframes. The walking target follows what the person did; it promises nothing.
- Each programme and the walking plan has a "Talk to your doctor or physio before starting if…" card
  (`BEFORE_YOU_START` in `js/rheum.js`), shown before starting and on the programme screen.
- RA and axSpA are marked `needsDiagnosis`: for people a rheumatologist has diagnosed. The app never judges disease
  activity and never mentions medicines beyond "ask your doctor or pharmacist".

---

## 1. Knee and hip osteoarthritis: 6-week class (`oaClass`)

**Inspired by** the ESCAPE-pain class format (education plus an exercise circuit, twice a week for 6 weeks).
**Not used:** the ESCAPE-pain name, logo, session titles or text. Orthopaedic Research UK owns them; using any of them
needs their permission. The test fails if "escape" appears in any user-facing programme text. All topics and circuits
are our own, written from NICE NG226 and OARSI.

**How it works.** 12 sessions, at least 2 a week. One session = one calendar day with a check-in since the programme
started (two check-ins on a day count once). Each session shows one education topic, then an 8-station circuit.
Three circuits: sessions 1–4, 5–8, 9–12. Three phases (sessions 1–4, 5–8, 9–12), each needing at least 2 weeks, the
pain check (4/10 or less, settled by the next morning, last 3 session days) and the number of sessions done.

**Pain-guided progression** (`classState` in `js/rehab.js`) `[J]`:

| After a session | Level for the next session |
|---|---|
| Green (pain within the limit) **and** a next-morning answer | up one (max 3) |
| Green with no next-morning answer yet | same |
| Amber (a little over the limit) | same |
| Red (well over the limit, or worse the next morning) | down one (min 1) |

Levels set the time per station: 1 = 2 rounds × 30 s, 2 = 2 rounds × 45 s, 3 = 2 rounds × 60 s `[J]`.

**Education topics (our words; sources in `js/rheum.js`)** `[J]` all 12 need physio sign-off:

| # | Topic | Source |
|---|---|---|
| 1 | What osteoarthritis is | NICE NG226, information and support |
| 2 | Why exercise is the core of the plan | NICE NG226, non-pharmacological management; OARSI 2019 |
| 3 | Hurt and harm (the 4/10 pain rule) | NICE NG226; pain-monitoring model (Silbernagel et al. 2007) |
| 4 | Pacing your day | NICE NG226, self-management |
| 5 | Flare-ups (and when a hot swollen joint needs a doctor) | NICE NG226; NICE CKS septic arthritis |
| 6 | Walking and staying active | NICE NG226, aerobic activity; OARSI 2019 |
| 7 | Weight and your joints | NICE NG226, weight management |
| 8 | Sleep, mood and pain | NICE NG226, assessment |
| 9 | Pain relief: what to ask (no medicine is suggested) | NICE NG226, pharmacological management is the prescriber's |
| 10 | Shoes, aids and daily tasks | NICE NG226, walking aids and devices |
| 11 | Setting your own goals | NICE NG226, shared decisions |
| 12 | Keeping it going | NICE NG226, long-term exercise, follow-up |

**Circuits** `[J]` (all from the existing exercise library):
- A (1–4): sit to stand, quad set, glute bridge, standing hip abduction hold, heel slide, calf raise, single-leg balance, standing knee raise.
- B (5–8): sit to stand, step-up, glute bridge, side-lying hip abduction, straight leg raise, calf raise, single-leg balance, wall push-up.
- C (9–12): sit to stand, step-up, banded walk, glute bridge, leg extension, calf raise, single-leg balance, wall push-up.

**Safety.** Knee red flags, hip red flags (without repeating the calf-clot question) and the "under 45?" check, the same
as the existing knee and hip osteoarthritis programmes.

**Evidence.** Hurley et al., Arthritis Rheum 2007 (randomised trial of the class model) and Arthritis Care Res 2012
(30-month follow-up). NICE NG226 Osteoarthritis in over 16s (2022). Bannuru et al., OARSI guidelines for the
non-surgical management of knee, hip and polyarticular osteoarthritis, Osteoarthritis Cartilage 2019. The class model
evidence is about the supervised group class; a self-guided app version has not been tested in a trial `[J]`.

## 2. Brisk walking plan (`js/walking.js`)

**Inspired by** the NHS Active 10 idea (brisk walking counted in 10-minute spells). No name, logo or text copied.

- **Brisk minute** `[J]`: about 100 steps a minute or faster. Tudor-Locke et al., "How fast is fast enough?",
  Br J Sports Med 2018; CADENCE-Adults, Tudor-Locke et al., Int J Behav Nutr Phys Act 2019 (about 100 steps a minute
  ≈ moderate intensity in adults). It is an estimate and varies with height, age and fitness; the screen says so.
- **Brisk 10**: 10 brisk minutes in a row. One slower minute inside a run (a road crossing) does not break it but is
  not counted `[J]`. 25 brisk minutes in a row = 2 brisk 10s.
- **From Apple Health** (iPhone): raw step samples through the existing Health plugin (new `steps` type in
  `HealthPlugin.swift`; reading uses the same step permission the Steps plugin already asks for). Steps per minute
  come from each sample's span. Samples over 15 minutes are left out as too coarse `[J]`. Phone and watch both write
  steps: per minute the higher source counts, never the sum.
- **Otherwise a manual timer**: start at the start of a brisk walk, stop at the end. Over 3 hours is treated as a
  mistake `[J]`. On a day with both, the higher of Health and timer counts, never the sum `[J]`.
- **Weekly plan** `[J]`: week 1 target 5 brisk 10s. Target met → +2. At least 60% → same. Less → 2 fewer, never below
  3. Cap 21 (three a day). Weeks are 7-day blocks from the start day.
- Shown on the programme screen for the OA class, RA and axSpA, and on the rehab start list under **General**.
- **Safety card**: chest pain or breathlessness on walking, told to limit activity, falls or unsteadiness, calf pain on
  walking that goes on stopping.

**Evidence.** Cambridge evaluation of NHS Active 10 users (2025, about 200,000 users; uncontrolled). NICE NG226 and
OARSI 2019 recommend general aerobic activity such as walking for osteoarthritis.

## 3. Rheumatoid arthritis: hands and whole-body exercise (`raExercise`)

For people whose RA has been diagnosed by a rheumatologist. Area General, also listed under Wrist & hand.

| Phase | Min weeks | Exercises | Checks |
|---|---|---|---|
| Gentle start | 2 | tendon glides, wrist movement, soft-ball grip, thumb to fingertips, sit to stand, wall push-up, walk 10–20 min | pain ≤4, daily activities ≥5 |
| Build strength | 4 | grip, very light reverse wrist curl, band thumb open, sit to stand, band row, step-up, brisk walk 20–30 min | pain ≤4, daily activities ≥7 |
| Keep it going | 4 | grip, band thumb open, light goblet squat, light dumbbell row, calf raise, walk towards 150 min a week | pain ≤4, daily activities ≥8 |

**Flare-day version** (every phase): gentle wrist movement, tendon glides, gentle mobility flow, short easy walk, slow
breathing `[J]`.

**Red flags** (plus the existing wrist set, general flags and blood-thinner question): one joint suddenly hot, red and
very swollen (joint infection) → see a doctor today; new neck pain with tingling or weakness in the hands, arms or legs
(upper-neck involvement in RA) → today; fever, night sweats or new cough on immune-lowering medicines → today `[J]` on
levels.

**Before you start** card: flare not settling or a first hot swollen joint; neck pain with tingling; heart or lung
problems; joint replacement or hand surgery; long-term steroids or thin bones.

**Evidence.** Rausch Osthoff et al., 2018 EULAR recommendations for physical activity in people with inflammatory
arthritis and osteoarthritis, Ann Rheum Dis 2018. Lamb et al., SARAH trial (hand and upper-limb exercise for RA),
Lancet 2015. NICE NG100 Rheumatoid arthritis in adults (2018, updated 2020). BSR DMARD safety guideline (Ledingham et
al., Rheumatology 2017) for the infection flag. NICE CKS Rheumatoid arthritis (cervical spine involvement).

## 4. Axial spondyloarthritis: spine mobility, posture and breathing (`axspa`)

For people whose axSpA (including ankylosing spondylitis) has been diagnosed by a rheumatologist. Area Lower back, also
listed under Upper back.

| Phase | Min weeks | Exercises | Checks |
|---|---|---|---|
| Daily mobility | 2 | cat-camel, knee rolls, open book, chin tuck, seated upper-back turn, deep breathing into the ribs, walk 15–20 min | pain ≤4, daily activities ≥5 |
| Posture and strength | 4 | prone upper-back lift, thoracic extension on a roller, wall slide, band pull-apart, bird dog, glute bridge, breathing, brisk walk | pain ≤4, daily activities ≥7 |
| Keep it going | 4 | cat-camel, open book, prone upper-back lift, dead bug, side plank, hip hinge with dowel, walk towards 150 min a week | pain ≤4, daily activities ≥8 |

**Flare-day version**: small-range cat-camel, slow knee rolls, chin tuck, deep breathing, short easy walk `[J]`.

**Red flags**: the spine emergency set (cauda equina, fast-changing leg weakness, osteoporosis with sudden pain,
infection risk, aortic aneurysm), without the "worth a check for inflammatory back pain" question (already diagnosed);
plus a red painful eye with blurred vision (uveitis) → today, and new neck or back pain after a fall or knock (a stiff
spine can break more easily) → today.

**Before you start** card: told the spine is fused or stiff in places, or thin bones; new pain after a fall or knock;
heart or lung problems; red painful eye or blurred vision.

**Evidence.** Ramiro et al., ASAS-EULAR recommendations for the management of axial spondyloarthritis, 2022 update,
Ann Rheum Dis 2023. Rausch Osthoff et al., EULAR 2018 physical activity recommendations. NICE NG65 Spondyloarthritis in
over 16s (2017). Regnaux et al., Cochrane review of exercise for ankylosing spondylitis, 2019. Westerveld et al., Eur
Spine J 2009 (spinal fractures in ankylosing spinal disorders).

## 5. Flare flag

`flareOn(S, plan)` in `js/rheum.js` is the one place that decides "flare day". It is true when:
- the programme's own switch was set today (`plan.flareDay` = today's date), or
- the flare diary another helper is building sets `S.flare` to `true`, or to an object with `on`, `active` or `today`
  set to `true`, or keyed by today's date (`{ "2026-12-10": true }`).

Anything else, a missing value, or an error reading it, counts as **no flare** (the safe default is the usual
programme, which already has the pain rule). When the flare diary lands, point it at `S.flare` or change only this
getter. On a flare day the screen says so, shows where the flag came from, and the exercise list is the flare version.

## Sign-off list for QK and the physio

1. `[J]` All 12 class education texts and the 3 circuits.
2. `[J]` Class level rule and station times (30/45/60 s, 2 rounds).
3. `[J]` 100 steps a minute as "brisk", the one-slow-minute allowance, the 15-minute sample limit, and the weekly
   walking rule (start 5, +2, hold at 60%, −2, floor 3, cap 21).
4. `[J]` RA and axSpA phase exercises, doses and the pain limit of 4/10.
5. `[J]` Flare-day exercise lists.
6. `[J]` Red-flag questions and their levels for RA and axSpA.
7. `[J]` "Before you start" cards.
8. Licence check (QK): no ESCAPE-pain or Active 10 material is used; only the general formats. Confirm with ORUK and
   NHS England whether "inspired by" wording may be used in marketing (the app itself does not name them).
