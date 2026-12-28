// Writes docs/clinical-review/genes.md from js/genes.js, so the wording a genetic counsellor reviews matches the app.
// Run: node tools/clinical-review-genes.mjs   (tests/genes.test.mjs checks the pack against the code)
import fs from 'node:fs';
import * as G from '../js/genes.js';
import { SAFEGUARDS } from '../js/specialist.js';

const SIGN = 'Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject';
const rows = (id, xs) => xs.map((x, i) => `| \`genes.${id}.${i + 1}\` | ${x.text} | ${x.source} |`).join('\n');
const out = `# Clinical review pack: genes

For: a clinical geneticist or registered genetic counsellor, and a lawyer for the last section. One sitting.
Generated from the code by \`tools/clinical-review-genes.mjs\`. Do not edit by hand.

## What the app does

1. Shows a short guide: what a gene report can and cannot tell you, and what to ask before buying a test.
2. Lets an adult keep **their own note** about a result they already have from a clinic or lab.

## What the app does not do

- It does not order or sell a gene test.
- It has no file upload. Typed text that looks like raw genetic data is refused.
- It does not read the note, name or explain a variant, or give a risk score.
- A note changes nothing: no score, no training, no food, no supplement. Weight in every result: ${G.WEIGHT}.
- Nothing is shown to anyone under 18 beyond the guide.

## How the note is kept

- Outside the main record: it is not synced, not in backups or exports, not shown to a coach, not sent to any AI.
- Encrypted on the phone (AES-GCM-256, a key that cannot be exported). If the phone cannot encrypt, nothing is saved.
- Consent on the screen before the first save (version ${G.CONSENT_VERSION}). Deleting the note also destroys the key and the consent record.
- "Delete all my data" removes the database \`${G.DB_NAME}\` by name.

Consent wording (three boxes, all needed):
${G.CONSENT.map(c => `- "${c}"`).join('\n')}

## Guide wording for review

Source tag: each line cites a PubMed record or the UAE law text checked on 22 Dec 2026 (\`docs/audit/2026-12-22/R2-medicine-labs-genes-skin.md\`).

| Id | Exact member wording | Source |
|---|---|---|
${rows('can', G.EXPLAIN.can)}
${rows('cannot', G.EXPLAIN.cannot)}
${rows('before', G.EXPLAIN.before)}
${rows('kit.can', G.HOME_KIT.can)}
${rows('kit.cannot', G.HOME_KIT.cannot)}
${rows('kit.here', G.HOME_KIT.here)}
${rows('kit.next', G.HOME_KIT.next)}
| \`genes.see\` | ${G.SEE} | Standard practice (ACMG 2016, PMID 26681314) |
| \`genes.never\` | ${G.NEVER} | Product rule |

${SIGN}

## Still missing before any real gene feature

These are the safeguards in \`js/specialist.js\`. All are still marked not done. This code does not switch any on.

${SAFEGUARDS.map(s => `- [ ] ${s.text}`).join('\n')}

A real feature (ordering a test, reading a report, saying what a result means) also needs:
- a clinical genetics partner who orders the test and owns the result
- a lab accredited or licensed by the Health Authority, with samples kept in the country unless the Authority approves
- written consent on the Health Authority's form, and counselling before the sample and after the result (UAE Federal Decree-Law No. 49 of 2023, Articles 4 and 6 to 10)
- a check of the rules in Pakistan, which has not been done

## Questions for the lawyer

1. Is a member's own typed note about their gene result "genetic data" under UAE law, and does keeping it encrypted on their own phone need anything more than the consent above?
2. Does the answer differ in Pakistan?
3. The guide tells members that UAE law asks for written consent, counselling and a licensed lab for a gene test, and to ask a kit seller which licensed lab does the test. Is that a fair plain-word summary of Federal Decree-Law No. 49 of 2023, and does the law reach a kit bought online from abroad?

${SIGN}
`;
fs.writeFileSync(new URL('../docs/clinical-review/genes.md', import.meta.url), out);
console.log(`docs/clinical-review/genes.md written, ${out.split('\n').length} lines`);
