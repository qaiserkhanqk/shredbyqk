# Waist to height replaces BMI for the member (23 Dec 2026)

QK's instruction: "let's keep BMI out of this and stick to waist to height ratio, or what could replace BMI."

Branch `claude/5s-whtr`, from `claude/five-star`.

## What was done, in one paragraph

The member no longer reads "BMI" anywhere, and never saw a BMI number. Waist divided by height is now the app's one
body-shape measure, in one module (`js/whtr.js`). The plan rules that used weight for height now read the waist first
when a current waist is on file. With no waist they keep the old weight-for-height calculation, silently, so nobody
loses a protection. The too-light safety checks did not change. One optional tape step was added to Body composition.

## Sources opened on 23 Dec 2026

- NICE NG246 (published 14 Jan 2025): rec 1.9.5, 1.9.7, 1.9.8, 1.9.12, 1.9.14, 1.9.15 and Box 1.
- Ashwell 2012, Obes Rev 13:275–86, PMID 22106927, doi 10.1111/j.1467-789X.2011.00952.x.
- Jayedi 2020, BMJ 370:m3324, PMID 32967840, doi 10.1136/bmj.m3324.
- Rubino 2025, Lancet Diabetes & Endocrinology Commission 13:221–62, PMID 39824205, doi 10.1016/S2213-8587(24)00316-4.

Honest limit: NICE and the Lancet Commission use a waist measure **with** BMI, not instead of it, and NICE's
waist-to-height classes are given for adults with a BMI under 35. Using waist-to-height to steer training, pace and
protein is our judgement [J]. It is listed for review in `docs/clinical-review/body-measure.md`.

## Inventory: every real use of BMI found

`grep -rni "bmi" js index.html coach.html docs/clinical-review`. "Shown" means the member or coach could read it.

| File | What it was | Shown? | What happened |
|---|---|---|---|
| `js/joints.js` boneCheck | Factor text "Low body weight (BMI under 18.5)"; result carried a `bmi` number (not drawn by the screen) | **Yes** (text) | Text is now "Low body weight for your height". The number is no longer in the result. The 18.5 line is unchanged. |
| `js/knowledge.js:48` | Chat source line "WHO BMI categories; …" | **Yes** | Now "WHO adult underweight line; …". |
| `js/heavier.js` | `bmiOf`, `tier()` at 30/35/40: jump swaps, doctor note, diet-break tiers | No | Waist first (0.6 of height → 'higher'). Fallback 30/35/40 kept as `massForHeight`. |
| `js/personal.js` cautious() | Fewer sets in month one at 30+ | No | Uses `jointLoadHigh` (waist 0.6, else fallback 30). |
| `js/running.js`, `js/run-ui.js` | Gentler running start and "week 1 under 3 km" at 30+ | No (reason text already said "at your current weight") | Uses `jointLoadHigh`. The old `bmi` argument is still read so older callers keep the protection. |
| `js/goalweight.js` | Pace bands by 25/30; under-18.5 goal warning; `bmi` on the result | No | Bands keyed by size step (waist 0.5/0.6, else fallback 25/30). Warning kept, on `underRange`. Result carries `size`, not `bmi`. |
| `js/nutrition.js` protein | Reference weight above 30 | No | `referenceWeightKg` (waist 0.6, else fallback over 30). |
| `js/nutrition.js` deficitHeld | No cut under 18.5 | No (text never said BMI) | Kept, on `underRange`. |
| `js/nutrition-targets.js` carbsForTraining | Same reference weight | No | `referenceWeightKg`. `js/food-target.js` passes the waist. |
| `js/nutrition-targets.js` eaFloorFallback | Energy floor only under 25 | No | Widened: waist under 0.5 **or** under 25. Never narrowed. |
| `js/nutrition-targets.js` ffmEstimate | Janmahasatian equation contains weight ÷ height² | No | Kept: it is the published equation. Variable renamed, comment added. |
| `js/nutrition-targets.js` `BMI_ACTION`, `bmiActionPoints` | WHO Asian action points 23 / 27.5; built, never used | No | **Removed**, with its test. |
| `js/phase.js` | Diet-break timing at 21/22 and 27 | No | Kept on weight for height (no sourced waist equivalent). Renamed `massForHeight`, dated comment. Listed for review. |
| `js/weekreview.js` | Doctor line under 18.5 (adults) | No (text never said BMI) | Kept, on `underRange`. |
| `js/longevity.js` | Its own waist-to-height sum and score | Yes (as "Waist to height") | Now imports `ratio` and `shapeScore` from `js/whtr.js`. Same scale. |
| `js/bodycomp.js` | Its own merge of waist readings | Yes (Waist tile) | Now uses `waistLog` from `js/whtr.js`. |
| `js/bodybuild.js`, comments in `heavier.js`, `nutrition.js`, `personal.js` | Comments only | No | Reworded. |
| `docs/clinical-review/nutrition.md` `targets.eaFloor` | "at a BMI under 25 only" | Reviewer | Updated to the new rule. |
| `docs/clinical-review/training-rehab.md` (from `tools/training-review.mjs`) | "obesity … (BMI 30 or more…)" | Reviewer | Updated to the new rule; "obesity" removed. |
| `tools/deep.mjs` | Used `HV.bmiOf` | No | Uses `HV.massForHeight`. |

Not real uses (no action): `js/braincheck-ui.js`, `bloodimport-ui.js`, `bloodread.js`, `suppcheck-ui.js`,
`health-intake-ui.js`, `perflab-ui.js`, `server3d*.js`, `loadone.js`, `dietvoice.js`, `chatui.js`, `scoreview.js`,
`board-ui.js`, `coach-menus.js`, `winstory-ui.js`, `studio-home.js`, `move-preview.js`, `pa.js`, `bowl-ui.js`,
`drafts.js`: the letters appear inside other words ("submit", "bMine", "obMind" and the like). `coach.html` and
`index.html` have none. The blood-report reader has no BMI field, so nothing from a lab's printed BMI is shown.

Still in the code on purpose, never shown: `tools/matrix*.mjs`, `tools/simulate-6mo.mjs`, `tools/energy-backtest.mjs`
(developer tools), and the old `bmi` argument of `running.slowerTrack`.

One string says "steady weight loss if overweight" (`js/nutrition-conditions.js`, gout food guidance, quoting the 2020
ACR guideline). It describes a condition in general guidance and does not label the member. Left as it is.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Body-shape or "risk" wording | Waist to height only. No waist → nothing is said, and the tape step is offered. | QK's instruction. |
| Joint-load protections | Waist 0.6 of height or more when a waist is on file [J]. Else fallback 30. | NICE's top class is 0.6. No source gives higher steps, so with a waist there is one step, not three. |
| Running start | Same. | Same. |
| Pace bands | Under 0.5 / 0.5–0.59 / 0.6+ [J]. Else fallback 25 / 30. | NICE's three classes map onto the three old bands. |
| Protein and carbohydrate reference weight | Waist 0.6+ [J]. Else fallback over 30. The formula itself is unchanged. | Same. |
| Energy floor | Waist under 0.5 **or** under 25. | A safety floor may only widen. |
| Too-low goal weight, no cut when too light, weekly doctor line, bone factor | Kept on weight for height, 18.5. Member text has no index name. | A waist cannot tell that someone is too light. |
| Diet-break timing | Kept on weight for height. | No sourced waist equivalent. Listed for review. |
| Freshness | A waist steers the plan for 180 days [J]. | An old tape reading should not switch off a protection. |
| Under 18, pregnancy | No card, no line. Pregnancy also ignores the waist for plan rules. | Adult classes only; a waist in pregnancy is not body shape. |

## What a member will notice

1. Body composition (Longevity → Body composition) has a new "Waist to height" card: the ratio, one plain line, and a
   fold to measure the waist (one field, one Save). The button there now reads "Measure body fat".
2. Me, under Height: one line, "Waist to height: measure your waist". It reads "Add your waist once, so your plan fits
   your shape." when a plan rule is running without a waist.
3. The running plan's "gentler version" note carries the same offer when it applies.
4. Bone-health check: "Low body weight for your height" (was "Low body weight (BMI under 18.5)").
5. Chat: the source line for "why no calorie cut" no longer says BMI.
6. With a current waist on file, the plan can change:
   - waist under 0.6 of height but weight for height 30 or more: no automatic jump swaps, no gentler first month, no
     gentler running start, and the "Joint-friendly training" switch is not shown in Me;
   - waist 0.6 or more but weight for height under 30: those protections now switch on;
   - waist 0.5 or more but weight for height under 25: the "steady" pace band is 1.0% a week, not 0.7%;
   - waist under 0.5 but weight for height 25 or more: the "steady" pace band is 0.7% a week, and the energy floor
     now applies;
   - protein and carbohydrate per kg use the reference weight by waist (0.6) instead of by weight (over 30).
7. Members with no waist on file: nothing changes.

## Where the waist is kept

No new stored key. The tape step saves to `S.longevity.tests` (id `waist`, cm), already a personal key in
`js/owner.js` and on the "never leaves the phone" list. The newest reading is copied to `S.profile.waistCm` and
`waistAt` so the plan rules (which receive only the profile) can read it. The profile sync sends named fields only;
`tests/privacy-payloads.test.mjs` now checks that neither the reading nor its copy is sent.

The one reader (`waistLog`) also reads waists already saved by the body-fat tape method (`S.scans`) and Fitness Age
(`S.fitage`). It does not read the private QK Longevity preview inputs (`S.lg`). Both measure at the navel, not NICE's midway point. Listed for review.

## Awaiting a named clinician (`docs/clinical-review/body-measure.md`)

`whtr.bands` (the under-0.4 class), `whtr.fresh` (180 days), `whtr.sites`, `whtr.silent`, `size.joints`,
`size.running`, `size.pace`, `size.protein`, `size.eaFloor`, `break.timing`. The sheet also asks the reviewer one
direct question: should a heavy member with a smaller waist keep the joint protections ("either measure switches it
on")? Joint load follows weight, not waist.

## Tests

New: `tests/whtr.test.mjs`, `tests/no-bmi-wording.test.mjs`, `tests/whtr-ui.cjs`. Changed for deliberate reasons,
each with a comment dated 23 Dec 2026: `tests/heavier.test.mjs`, `tests/joints.test.mjs`,
`tests/nutrition-targets.test.mjs`, `tests/privacy-payloads.test.mjs`.
