# QK Longevity: founder report

21 December 2026 · local branch `claude/longevity-master` (from `claude/studio` ca99f180) · **not pushed, not merged, off in production**

## In one paragraph

Longevity can now show four results, in this order: **Biological Age, Fitness Age, Metabolic Health, Recovery Health**. Each comes with one next action, a "How it works" fold, a hide/restore choice and a monthly summary. They sit behind a switch that ships **off**. With it off, the app is exactly as before. You can turn it on for your own phone in Settings → Owner preview → "Four Longevity results". All the evidence below is synthetic: it shows the software follows the published formulas and your rules. It does **not** show accuracy for real people, or for Pakistan and the UAE.

## What was built

| File | What it does |
|---|---|
| `js/lg-core.js` | The four calculations, the blood-draw grouping and the one-next-action rule. Pure; no screen code. |
| `js/lg-model.js` | Reads the app's saved data once and returns the four results. The screen, the tests and the simulation all use this one function, so they always agree. |
| `js/lg-ui.js` | The four tiles, the four detail screens, "Your month", hide/restore, and the DNA and specialist reports fold (demo only). |
| `js/lg-flags.js` | The switches, all off. `?lgPreview=1` turns it on for one page load. |
| `js/bloods.js` | New **Lymphocytes (%)** field, kept apart from the lymphocyte count. A second blood draw on the same day is no longer merged into the first. |
| `js/bloodread.js` | Report upload now files a "Lymphocytes 30 %" line as the percentage. |
| `js/owner.js` | The new data is registered, so "Delete all my data" covers it. |
| `docs/longevity/scoring-catalogue.md` | Formulas, sources, labels ([C] published, [J] judgement, [Q] your rule), dependency map, live-score registry. |

## Screenshots (390 px, synthetic people)

| State | File |
|---|---|
| Empty account | `1-empty-account.png` |
| 8 of 9 markers | `2-eight-of-nine.png` |
| Complete panel | `3-complete-panel.png` |
| Conflicting signals | `4-conflicting-signals.png` |
| Hidden result | `5-hidden-result.png` |
| Specialist report | `6-specialist-report.png` |
| Monthly summary | `7-monthly-summary.png` |

## Scoring breakdown (short; full detail in the catalogue)

- **Biological Age**: corrected clinical PhenoAge (Liu 2018/2019). Nine markers from **one confirmed blood draw**, plus your age on the sample date. Shown in whole years with "Blood-based estimate" beside it. The word PhenoAge never appears.
- **Fitness Age**: HUNT estimated fitness, then the nearest healthy-reference age group (Loe 2013). Shown as a group, not a single age. It needs a pulse taken **sitting for 5 minutes**; a watch or sleeping pulse is not used.
- **Metabolic Health**: the five 2009 harmonised checks. Each is flagged, clear or not checked, and a missing check never counts as clear. It says "3 of 5 checked · 1 flagged" or "2 of 5 flagged". **Never a percentage.** Three or more flagged makes "go through with a clinician" the one next action.
- **Recovery Health**: four morning answers. The week is the average of full days, rounded once, and needs at least 3 full days in the last 7. One-tap answers don't count. It runs beside the existing Recovery score; the old score is unchanged.

## Test evidence

| Check | Result |
|---|---|
| Biological Age fixtures A, B, C, and A with CRP 1 mg/dL | match to < 1e-6 years |
| Fixture C typed in report units (4.3 g/dL, 1 mg/dL, 90.08 mg/dL, 2 mg/L, 6000/µL …) | 45.826… → shows **46** |
| 1,000 seeded panels vs the separate two-stage formula | max error 3.6e-13 years |
| Fitness oracles (men 47.730 / 50.832, women 35.220 / 37.894) and their bands | all match |
| All 243 metabolic combinations; all 2,401 recovery answer sets; [2,3,4,3]×3 → 67 | all pass |
| `tests/lg-core.test.mjs` | 128 checks pass |
| `tests/lg-privacy.test.mjs` (nothing leaves the phone, all switches off) | 49 checks pass |
| `tests/lg-four-ui.cjs` (browser: switch off = unchanged, 7 states, urgent hold, hide/restore, 44 px targets, keyboard focus, wording) | **all pass** (Chromium, 390 px). The first run failed only on the test's own text matching, fixed; the screenshots then showed large values wrapping mid-number, also fixed. |
| **Simulation**: 100,000 scenarios (70,009 women), 4,000 edge cases, 1,000 people followed over days 1/7/30/90/365 | **1,357,289 checks, 0 failed** (`sim-results.json`) |
| Full unit suite on this branch | 510 of 516 passed first time. The 6 failures: 5 were a missing library link in this new copy of the app (all pass once linked), and 1 was the data register, fixed above. |

### What the simulation caught (fixed, each now a permanent test)

1. **Safety: an urgent blood result in the same draw did not hide the Biological Age.** The first version only looked at the nine age markers, so a potassium of 7.2 in the same draw was missed. It now checks every result in that draw.
2. A week whose true average was exactly 62.5 could show 62 or 63, depending on how small decimal errors added up. It now uses whole-number sums, and a half always rounds up.
3. A cholesterol-only blood draw said "0 of 9 markers". It now says there are no blood results for this yet.
4. An empty account showed Fitness Age "1 of 5 answers" just because sex is known from sign-up. It now says "Not estimated yet".

### Recovery shadow comparison (synthetic, review only)

Over the 100,000 synthetic people, the existing Recovery score shows a number in **37,049** cases where the new Recovery Health says "not enough full check-ins": one-tap answers, three answers on one day, skipped questions. Where both show a number (37,325 cases), they differ by **6.7 points on average** (largest 40) and agree on the band **78%** of the time. Before the new score replaces the old one, you need to decide which behaviour you want.

## Update 22 December: one Recovery rule (your decision)

You chose to combine the two Recovery scores. The live weekly Recovery score on Home now uses the Recovery Health rule:

1. **Full check-ins only.** A one-tap answer still shapes today's plan, but it no longer makes a weekly number. Fewer than 3 full check-ins in 7 days shows "2 of 3 full check-ins" instead of a score.
2. **"Compared with your usual week"** is a separate line: better, about the same, or lower than your average over up to four earlier weeks (5-point line, your rule [Q]). It needs two earlier weeks first ("Learning your usual week").
3. **Sleep is shown on its own** ("About 6.2 h sleep a night"), never taken off the score. Home already has a separate Sleep tile.
4. **The full check-in is easy to find:** the morning card's link now reads "Answer all four questions (counts for your weekly Recovery)". It opens four pre-filled sliders, then Save.

The simulation now checks that the Home score and the Longevity score are identical for every synthetic person.

## Safety and privacy

- Urgent first: an urgent result or symptom replaces every reassuring message, and Biological Age is withheld.
- Two blood draws are never mixed. Results with no draw id are offered as a "same day?" question; nothing is confirmed automatically.
- Private: the results are worked out on screen and never stored. The inputs stay on the phone. A test fails if sync, leaderboards, sharing, coach or AI code reads them.
- DNA and specialist reports carry **zero weight**. In this preview they are a demonstration only and are not saved.
- No new claims: "diagnose", "treat", "cure", "accurate" and "validated" are kept out by test; the only use of "diagnosis" is the required "not a diagnosis" disclaimer.

## Limitations and what has to happen before anyone sees this

1. **Population fit.** PhenoAge and the HUNT/Loe references come from US and Norwegian studies. Nobody has checked how well they fit Pakistani or Gulf adults. Keep the wording "estimate", and don't make claims.
2. **Clinician review.** The urgent-result list, the waist references (South Asian 90/80, Middle Eastern 94/80) and the "three flagged → clinician" rule need a doctor's sign-off.
3. **Fitness coefficients.** The women's equation reproduces your brief's worked examples exactly. Check it against the Nauman 2017 paper before production.
4. **Recovery weights and bands** are your coaching choices [Q], not a validated scale.
5. **Real-phone check.** The browser test runs at 390 px in Chromium. Nothing has been checked on your iPhone yet.
6. **Specialist reports** don't save yet. Saving them needs encrypted storage and a consent screen first.
7. **Synthetic only.** No real users, no accuracy figures, no retention claims.

## Per-area decision

| Area | Decision |
|---|---|
| Biological Age | Ready for **your own preview**. Not for clients until the clinician review (2) and population note (1) are done. |
| Fitness Age | Ready for your preview after the coefficient check (3). |
| Metabolic Health | Ready for your preview. Clients wait for the clinician review (2). |
| Recovery Health | **Decided 22 Dec:** one rule for Home and Longevity (full check-ins only). The Home score is live in this branch; Longevity's tile stays behind the switch. |
| DNA / specialist reports | Explanation only. Saving waits for encryption and consent. |

## How to see it

Open Settings → Owner preview → tick **Four Longevity results**, then open Longevity. Or add `?lgPreview=1` to the address for one page load.

To switch it off: untick the box. Nothing else changes.
