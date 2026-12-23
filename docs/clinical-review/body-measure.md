# Body measure: waist to height

Written 23 Dec 2026. For a doctor or registered dietitian to read and sign in one sitting.

**Nobody has reviewed these rules yet.** The "Reviewed by" column is empty on purpose. Only QK may fill it, with a
named clinician's own answer. The app never fills it in.

## What changed, and why

QK's instruction, 23 Dec 2026: "let's keep BMI out of this and stick to waist to height ratio."

- The member no longer reads "BMI" or a BMI number anywhere in the app.
- Waist divided by height is the app's one body-shape measure. The member reads one line: "Keep your waist under half
  your height."
- The app never names a disease from this number and never labels the person ("obese", "overweight").
- The weight-for-height calculation (weight ÷ height², kg/m², the number usually called BMI) is still in the code for
  two jobs only. It is never shown or named to the member:
  1. a **silent fallback** when no current waist is on file, so nobody loses a protection they had before;
  2. the **too-light safety checks** (under 18.5), which a waist cannot replace. These did not change.

## Sources (each opened on 23 Dec 2026)

| Source | What it says | Used for |
|---|---|---|
| NICE NG246, Overweight and obesity management (published 14 Jan 2025), rec 1.9.14 | Waist-to-height classes: 0.4 to 0.49, 0.5 to 0.59, 0.6 or more. For both sexes and all ethnicities, including adults with high muscle mass. Given for adults with a BMI under 35. | The 0.5 and 0.6 lines |
| NICE NG246 rec 1.9.15 | "try and keep their waist to less than half their height" | The member line |
| NICE NG246 Box 1 | Tape midway between the bottom of the ribs and the top of the hips, after breathing out naturally. Waist and height in the same unit. | The tape step |
| NICE NG246 rec 1.9.5 | Seek advice from a healthcare professional if the measurement indicates an increased health risk. | The "routine check with your doctor" line at 0.6 or more |
| NICE NG246 rec 1.9.7, 1.9.8, 1.9.12 | BMI is a practical measure, to be read with caution: it is not a direct measure of central adiposity, and is less sure in adults with high muscle mass. NICE uses waist-to-height **as well as** BMI. | Why BMI is not shown. Note: NICE does not drop BMI |
| Ashwell 2012, Obes Rev 13:275–86 (PMID 22106927) | Systematic review, more than 300,000 adults: waist-to-height discriminated cardiometabolic risk factors better than waist alone or BMI. | Choosing waist to height |
| Jayedi 2020, BMJ 370:m3324 (PMID 32967840) | 72 cohorts: each 0.1 higher waist-to-height went with HR 1.24 (1.12 to 1.36) for all-cause mortality; nearly J shaped. | Longevity's "Waist to height" domain |
| Rubino 2025, Lancet Diabetes & Endocrinology Commission 13:221–62 (PMID 39824205) | BMI should be used for populations and screening, not as an individual measure of health; excess body fat should be confirmed by a direct measure or a waist measure. | Why BMI is not shown. Note: the Commission keeps BMI for screening |
| WHO Technical Report Series 894, 2000 (PMID 11234459) | Adult underweight: under 18.5 kg/m². | The too-light checks (unchanged; cited in the code before today, not re-opened today) |

**Honest limits.** NICE and the Lancet Commission both use a waist measure together with BMI, not instead of it. NICE
gives its waist-to-height classes for adults with a BMI under 35. Neither source says how waist-to-height should steer
a training plan, a weight-loss pace or a protein target: every such use below is our judgement [J].

## Part A. What the member reads (live)

| Id | Rule | Source | Reviewed by |
|---|---|---|---|
| `whtr.bands` | Under 0.4: "Well under half your height". 0.4 to 0.49: "Under half your height". 0.5 to 0.59: "Just over half your height". 0.6 or more: "Over half your height". The ratio is rounded to two places first. | NICE NG246 rec 1.9.14 for 0.4, 0.5 and 0.6. The class under 0.4 is [J]: NICE names none. | |
| `whtr.line` | At 0.5 or more the member reads "Keep your waist under half your height. For you that is under N cm." At 0.6 or more it adds "Step by step is fine, and a routine check with your doctor is worth having." Under 0.5 there is no advice to lose anything. | NICE NG246 rec 1.9.15 and 1.9.5 | |
| `whtr.tape` | "Tape around your bare waist, midway between your lowest rib and the top of your hip bone, after breathing out." | NICE NG246 Box 1 | |
| `whtr.fresh` | A waist reading steers the plan for 180 days. After that the app asks for a new one and uses the fallback. | [J] | |
| `whtr.sites` | The app holds waist readings from three screens (the tape step, the body-fat tape method, Fitness Age). The newest one is used. Two of those screens measure at the navel, not NICE's midway point. | [J] The two sites can differ by a few cm. | |
| `whtr.silent` | No body-shape line is shown to anyone under 18, and none in pregnancy. With no waist on file the app says nothing about body shape and offers the tape step. | [J] | |

## Part B. Plan rules that moved to waist to height (live; cut-points are [J], please check each)

With a current waist on file the waist decides. With none, the old weight-for-height line decides, as before.

| Id | What the rule does | With a waist on file [J] | Fallback, no waist (unchanged) | Reviewed by |
|---|---|---|---|---|
| `size.joints` | Jumps and other high-impact moves are swapped out; the first month has fewer sets; the member can switch this off in Me. | Waist 0.6 of height or more, **or** 30 kg/m² or more (either switches it on; a waist reading never removes it) | 30 kg/m² or more | |
| `size.running` | A gentler running start: longer, smaller steps, and week 1 under 3 km. | Waist 0.6 of height or more, **or** 30 kg/m² or more (either switches it on) | 30 kg/m² or more | |
| `size.pace` | Weight-loss pace bands. Leanest step: 0.7% of body weight a week is "steady", 1.0% "fast". Other steps: 1.0% and 1.5%. Never over 1.5 kg a week at any size. | Under 0.5 = leanest step; 0.5 to 0.59 = middle; 0.6 or more = top | Under 25; 25 to 29.9; 30 or more | |
| `size.protein` | Per-kg protein and carbohydrate use a reference weight (the weight for this height at 25 kg/m², plus 40% of the rest) so a very heavy member is not fed as if all of it were muscle. | Waist 0.6 of height or more | Over 30 kg/m² | |
| `size.eaFloor` | The estimated energy floor (30 kcal per kg of estimated fat-free mass, plus the session) applies to leaner members. This is a safety floor, so it was only widened. | Waist under 0.5 of height **or** under 25 kg/m²: either switches it on | Under 25 kg/m² | |

**What a reviewer should weigh.** A member with a current waist under 0.6 of their height and a weight-for-height of
30 or more (for example a heavily muscled lifter, or a heavy person with a smaller waist) KEEPS the joint-friendly
swaps and the gentler running start: joint load follows body weight, not waist, so either measure switches the
protection on (decided at merge review, 23 Dec 2026, to lose no existing protection). The member can switch it off in
Me. If you would rather the waist alone decided, say so.

A member with a waist of 0.5 to 0.59 and a weight-for-height under 25 moves from the leanest pace band (0.7% a week)
to the middle one (1.0% a week).

## Part C. Kept on weight for height (unchanged; never shown as a number or by name)

| Id | Rule | Why a waist cannot replace it | Source | Reviewed by |
|---|---|---|---|---|
| `light.noCut` | Under 18.5 kg/m²: no calorie cut; the member reads "Your weight is already below the healthy range for your height… Please talk to your doctor before trying to lose weight." | Being too light is about weight, not waist. | WHO TRS 894 (PMID 11234459) | |
| `light.goal` | A goal weight under 18.5 kg/m²: "N kg would put you under the healthy weight range for your height. Talk to a doctor before aiming that low." | Same | Same | |
| `light.review` | Weekly review, adults under 18.5 kg/m²: "Your weight is below the healthy range for your height. Please talk to your doctor before changing anything else." | Same | Same | |
| `light.bone` | Bone-health check: "Low body weight for your height" is listed as a factor under 18.5 kg/m². Wording changed today; the line did not. | Same | NICE CG146 (cited in the code before today) | |
| `break.timing` | Diet-break timing: every 6 weeks under 21 (women) or 22 (men) kg/m², every 8 weeks under 27, every 12 weeks above; a 2-week break at 27 or more. | These lines have no waist-to-height counterpart with a source. Left as it was until a reviewer chooses. | [J] (js/phase.js, as before) | |
| `ffm.equation` | Fat-free mass estimate, Janmahasatian 2005 (PMID 16176118). The published equation contains weight ÷ height². | It is the equation itself. | As in nutrition.md `targets.eaFloor` | |

## Part D. Removed

- `bmiActionPoints` and `BMI_ACTION` (WHO 2004 Asian action points 23 and 27.5): built on 23 Dec 2026, never used by any
  screen or rule. Removed with their test.
- "Low body weight (BMI under 18.5)" in the bone-health check: now "Low body weight for your height".
- "WHO BMI categories" as a source line in the chat's "why no calorie cut" answer: now "WHO adult underweight line".
