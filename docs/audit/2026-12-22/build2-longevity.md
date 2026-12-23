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

## What was built

See the end of this file (filled in after the build).
