// Writes docs/clinical-review/life-stage.md from the code, so the sheet and the rules cannot drift apart.
// Run: node tools/clinical-review-life-stage.mjs      (QK female brief, 23 Dec 2026)
// It never writes a reviewer's name, date or signature: those lines are blank for a real person to fill by hand.
import { writeFileSync } from 'node:fs';
import { register, RESOLVER_VERSION } from '../js/stage-resolver.js';
import { PATHS } from '../js/stage-preview.js';
import { CARD_VERSION, READINESS_ITEMS, RUN_OK_DAYS } from '../js/lifestage-card.js';
import { guardRegister } from '../js/train-guard.js';
import * as SS from '../js/cycle/symptom-score.js';

const reg = register(), cell = s => String(s).replace(/\|/g, '/').replace(/\n/g, ' ');
const sheet = r => `### ${r.key}

- **Rule:** ${r.rule}
- **Tier:** ${r.tier === 'safer' ? 'Cautious. Acts now: it only blocks, withholds or adds care.' : 'Prescriptive. Shown in previews only. It does not act in the live plan until this exact version is signed.'}
- **Source:** ${r.source}
- **Evidence label:** ${r.evidence === 'J' ? '[J] our judgement. The numbers and wording need a clinician.' : 'Guideline cited. The reviewer confirms the section, the population and that it applies in Pakistan and the UAE.'}
- **Status in code:** ${r.status}
- Reviewed population: ______________________  Section of the source: ______________________
- Applies in Pakistan: yes / no / with changes ______   Applies in the UAE: yes / no / with changes ______
- Decision: approve / approve with changes / reject     Changes asked for: ______________________
- Reviewer name: ______________________  Registration: ______________________  Date: ____________  Signature: ____________
`;
const paths = Object.entries(PATHS).map(([k, p]) => `| ${k} | ${p.rule} | ${cell(p.eligibility)} | ${cell(p.exclusions)} | ${cell(p.stop)} | ${cell(p.review)} |`).join('\n');
const tg = guardRegister().filter(g => ['pregnancy.safer', 'postpartum.safer', 'stage.care-limit', 'pregnancy.weekly-dose'].includes(g.id)).map(g => `| ${g.id} | ${g.tier} | ${cell(g.rule)} | ${cell(g.source)} | ${g.status} |`).join('\n');

writeFileSync(new URL('../docs/clinical-review/life-stage.md', import.meta.url), `# Cycle & life stage: rules waiting for review

Written 23 Dec 2026 from the code by \`tools/clinical-review-life-stage.mjs\` (resolver \`${RESOLVER_VERSION}\`, card \`${CARD_VERSION}\`). **Nothing here has been reviewed by a clinician. No reviewer is named anywhere, in this sheet or in the code.** A source next to a rule is where the idea comes from. It is not approval. Passing software tests is not approval either.

How the two tiers work: a **cautious** rule only blocks, withholds or adds care, so it acts now. A **prescriptive** rule tells her what to do. It stays in previews until a named clinician signs that exact rule id and version, and the entry is added by a person to \`REVIEWED\` in \`js/stage-rules.js\`. The app never fills that list.

"[J]" means our judgement, with no trial behind the number.

What the app reads: only what she chose on the "Cycle & life stage" card with "Use for my plan", what Cycle passes on with her separate permission there (a yes or no per stage, never a date), the Skin routine's own question, and the older single tick "Pregnant or breastfeeding". It never works a life stage out from sex, age, weight, a missed period, symptoms, a scan, a hormone result, a device or DNA.

## The queue, by rule version

| Rule and version | Tier | Status |
|---|---|---|
${reg.map(r => `| ${r.key} | ${r.tier} | ${r.status} |`).join('\n')}

## Cautious rules (acting now). Please check the wording, the numbers and the exclusions.

${reg.filter(r => r.tier === 'safer').map(sheet).join('\n')}
### Return to running and impact after a birth (part of LS-PP-2@1): the exact criteria

- Her own statement that her doctor, midwife or physio approved running or impact for **this** recovery. Kept as "self-reported". Never shown as a medical clearance held by the app.
- The statement is asked again after ${RUN_OK_DAYS} days [J].
- A readiness check with **nothing** ticked: ${READINESS_ITEMS.map(i => `"${i.label}"`).join('; ')} [J].
- Anything ticked, new pain, or "Something feels wrong" closes it again until she repeats the check.
- A general "a doctor has cleared me to exercise" does **not** open it. A new pregnancy or a new recovery starts closed.
- Even when open: no sets under 8 reps, no added sets and no all-out tests while she is recovering.
- Question for the reviewer: are these four items the right ones, and is self-report enough, or should the app also ask about a pelvic health check?

## Prescriptive rules (preview only). Not in the live plan.

${reg.filter(r => r.tier === 'prescriptive').map(sheet).join('\n')}
## The six paths as written for preview

| Path | Rule | Who it is for | Who it is not for | When to stop | When it is looked at again |
|---|---|---|---|---|---|
${paths}

One full prenatal week and one postnatal week, with the trace of what each input changed, are printed in \`docs/founder/2026-12-23-female/README.md\`.

## Workout guards touched by this change (\`js/train-guard.js\`)

| Guard | Tier | Rule | Source | Status |
|---|---|---|---|---|
${tg}

Changed on 23 Dec 2026: \`postpartum.safer\` is no longer lifted by the general exercise clearance; \`stage.care-limit\` is new. Both only block.

## Monthly symptom check (\`js/cycle/symptom-score.js\`), added 27 Dec 2026

**It is our own plain list and is not a tested questionnaire.** The app says so on the card. No published questionnaire that was checked clearly allows free use in an app. Owners' pages were opened on 27 Dec 2026:

| Questionnaire | Owner | Page | Their words | Can we use it? |
|---|---|---|---|---|
| Menopause Rating Scale (MRS) | ZEG Berlin | https://zeg-berlin.com/rating-scales-for-researchers/ | "We support academic and non-commercial research use free of licensing fees. However, a formal request must still be submitted, and written approval is required before use." Also: "If you plan to commercialize our products, or if you are interested in implementing them in clinical trials, digital health applications, or electronic health records, a licensing fee applies." | No, not without a paid licence |
| MenoScale | ZOE | https://zoe.com/menoscale | "made freely available under licence for non-commercial use under Creative Commons Attribution-NonCommercial-NoDerivatives 4.0 International" and "We do not license the MenoScale calculator." | No |
| Greene Climacteric Scale | Not confirmed | Only search results were seen; they say permission goes through a licensing company | None read on the owner's page | Not known, so no |
| MENQOL, Menopause Quick 6 | Not confirmed | No terms found | None | Not known, so no |

Clinicians' permission does not replace the owner's permission for these. If QK wants a tested one, the MRS owner sells licences for digital health apps.

What was built instead:

- ${SS.ITEMS.length} symptoms in our own words: ${SS.ITEMS.map(x => x.label.toLowerCase()).join('; ')}. Answers 0 to 3 (${SS.ANSWERS.join(', ')}), added up to 0 to ${SS.MAX}. No item, wording or scoring is copied from the scales above.
- Offered once every ${SS.EVERY_DAYS} days at most [J], on the Cycle screen only, to an adult who said she is in perimenopause or menopause. Never while pregnant, after a birth or breastfeeding. No reminder.
- A change of ${SS.CHANGE} points or more counts as more or less [J]. Smaller changes read "about the same".
- No bands, no comparison with other women, no diagnosis, and nothing in her plan changes. LS-MID-1 stays off.
- Warning signs shown at the tap, and kept on screen until she says they were checked: ${SS.SIGNS.map(x => x.label.toLowerCase()).join('; ')}.
- Kept in Cycle's encrypted store on her phone. It is in her own export file and in the doctor summary she asks for.

Questions for the reviewer: are these the right symptoms and warning signs, and is 3 points a sensible change?

## Remaining gaps the reviewer should know about

- Local guidance for Pakistan and the UAE has not been checked against any rule above.
- The urgent warning signs use the lists already in \`js/cycle/pregnancy.js\` (reviewed status: see \`cycle.md\`). The card adds one line about confusion or thoughts of self-harm, with "call your local emergency number or go to the nearest emergency department" and the ambulance numbers already in the app (UAE 998, Pakistan 1122). No helpline is listed, by the owner's decision of 23 Dec 2026.
- The app does not check any clearance. Everything is her own report.
- Under 18: the card and these paths are not offered. This is a product rule, not a clinical pathway for a pregnant minor.
`);
console.log('wrote docs/clinical-review/life-stage.md: ' + reg.length + ' rules');
