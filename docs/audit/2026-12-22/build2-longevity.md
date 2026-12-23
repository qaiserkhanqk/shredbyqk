# Build 2 · Longevity, bloods, skin, hair and genes (half B, items 7 to 11)

Written 23 Dec 2026, before building. Updated at the end with what was built.
Branch `claude/5s2-longevity-partb`. Backend half (items 1 to 6) is on the parent branch.

## Gap list: best in field against this app (software only, ranked)

Benchmarks: Function Health and InsideTracker for blood reports; dedicated skin-tracking apps for photos.
"Best in field" below is what those products are known to do as software. No claim is made about their accuracy.

| # | Best in field does | This app before this build | Gap | Item |
|---|---|---|---|---|
| 1 | Asks about fasting, illness, hard training and supplements, and reads a result in that light | No context was asked. A hard week or a cold could look like a liver or inflammation problem | No context questions; no hold when the answers make a result unreliable | 7 |
| 2 | One summary a doctor can read in a minute | One report per sample, A5, several pages | No single page across samples with the trend beside each result | 7 |
| 3 | Reads most lab layouts and units | Good on the three fixture layouts. Sex-labelled ranges ("Male 13 to 17, Female 12 to 15") took the first range for everyone. `gm/dl`, `mg%`, `g%`, `lakh/cmm` not read | Wrong lab range for women on such reports; common Pakistani units dropped | 7 |
| 4 | Trend per marker over years | Present (direction words, chart, "how your results are moving") | Trend ignores the lab changing its range between reports, and the context of each sample | 7 |
| 5 | A reviewed plan from the results | The plan card is built but every rule waits for a signature | No proof that a signature alone switches a rule on | 8 |
| 6 | Tells you what to order to get a biological age | Says "on hold" with a list of marker names | Does not say what to ask the lab for in plain words; Fitness Age and grip do not lead | 9 |
| 7 | Grip strength against people like you | Grip is logged; no reference values | No region-appropriate norms | 9 |
| 8 | Photo guides so two photos can be compared | Skin check compares only in similar light; scalp has five views | No written distance and lighting guide before the photo; no on-screen frame for the plain progress photo | 10 |
| 9 | Change over time, side by side | Scores listed by date | No plain "then and now" view for skin and scalp | 10 |
| 10 | Links a hair change to what happened before | A general line about stress three months earlier | No look-back into her own log 2 to 4 months before | 10 |
| 11 | Sunscreen advice by skin concern | Tinted sunscreen is in the review register, not shown as a cosmetic step with its evidence | No plain guidance card | 10 |
| 12 | Explains what a home gene kit can and cannot tell you | Refuses raw DNA files (correct). No plain guide to home or pharmacy kits | Members will ask; nothing answers them | 11 |

Not gaps we can close in code: reading accuracy on real lab reports (needs real reports), photo scores on real skin tones (needs consented photos and a dermatologist), signatures.

## What was built (23 Dec 2026)

| Gap | Built | Where | Test |
|---|---|---|---|
| 1 | Four questions per blood sample (fasting, hard training, illness, biotin). A non-fasting sample holds the sugar idea. Being unwell holds the CRP idea. Hard training, biotin and illness add a caution beside liver, muscle, thyroid and ferritin results. HbA1c carries a note when red-cell results are outside the lab range | `js/bloods-context.js`, `js/bloods-report-plan.js`, `js/bloods-report-plan-ui.js` | `tests/bloods-context.test.mjs` |
| 2 | One page for a doctor across all samples, on screen and as a one-page A4 PDF made on the phone | `js/doctor-summary.js`, `js/bloodreport-ui.js` | `tests/doctor-summary.test.mjs` |
| 3 | The reader picks the range for the member's sex, reads decision bands as bands, and reads `gm/dl`, `mg%`, `g%` and lakh counts | `js/bloodread.js`, `js/bloodimport.js` | `tests/bloodread-layouts.test.mjs` |
| 4 | The one page says when the lab's range was different on the earlier report, and lists how each sample was taken | `js/doctor-summary.js` | `tests/doctor-summary.test.mjs` |
| 5 | Proof that a signature alone switches a rule on, with a test-only stub. The real register is empty | `js/bloods-rules.js` (`reviewTable`), `tests/helpers/reviewer-stub.mjs` | `tests/bloods-signature.test.mjs` |
| 6 | "Ask your lab for" list in lab words, with a copy button. Lymphocyte % is worked out from the two counts. hs-CRP stands in for CRP. No estimate for a sample taken when unwell or after hard training. Fitness Age is the first result | `js/bio-ask.js`, `js/lg-model.js`, `js/lg-ui.js` | `tests/grip-bioask.test.mjs` |
| 7 | Grip strength beside the PURE study ranges, by sex, age band and study group. Ages 35 to 70 only | `js/grip-norms.js`, `js/lg-ui.js` | `tests/grip-bioask.test.mjs` |
| 8 | Written guide before the camera opens: light, distance, framing, same each time. It says camera checks work least well on darker skin | `js/photo-guide.js`, `js/skincheck-ui.js`, `js/scalp-ui.js` | `tests/skin-hair-depth.test.mjs` |
| 9 | Then-and-now view for skin: first scan in similar light beside the newest, with both photos when both were kept. Scalp already had a compare slider | `js/photo-guide.js`, `js/skincheck-ui.js` | `tests/skin-hair-depth.test.mjs` |
| 10 | Shedding look-back: she picks the month it started; the app lists what her own log held 60 to 120 days before, and what the log does not cover | `js/shed-lookback.js`, `js/hair-ui.js` | `tests/skin-hair-depth.test.mjs` |
| 11 | Tinted sunscreen card for dark marks, as a cosmetic step, under register entry `skin.tinted` | `js/photo-guide.js`, `js/skinroutine-ui.js` | `tests/skin-hair-depth.test.mjs` |
| 12 | Home and pharmacy kit section in the Genes guide. Raw DNA is still refused | `js/genes.js`, `js/genes-ui.js`, `docs/clinical-review/genes.md` | `tests/genes.test.mjs` |

One browser test covers the new screens at 375 x 667: `tests/longevity-depth-ui.cjs`.

### Judgement labels [J] added in this build (for the reviewing clinicians)

- Sample questions: "8 hours" for fasting, "2 weeks" for illness, "2 days" for biotin, and asking only about samples from the last 120 days.
- hs-CRP standing in for CRP in the Biological Age estimate (same protein, same unit).
- Grip: "about the same" is a change of 2 kg or less.
- Shedding look-back: the window of 60 to 120 days, and looking 30 days either side of it for blood results.
- Photo guide: arm's length for the face, one hand-span for the scalp.
- One page for the doctor: "about the same" is a move of 2% or less (the figure the per-sample report already used).

### Not built, and why

- Per-test "real change" limits (how much a result must move to mean something). Needs a per-test table from a source that was not opened.
- Grip ranges for under 35 or over 70. The study did not measure them.
- A then-and-now photo pair for the plain hair photo. The scalp scan already compares two photos with a slider.
