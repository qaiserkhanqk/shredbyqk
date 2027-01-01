// Writes docs/clinical-review/skin-hair.md from the rules in code, so the pack a dermatologist signs always matches the app.
// Run: node tools/clinical-review-skin.mjs   (tests/skin-rules.test.mjs checks the pack against the code)
import fs from 'node:fs';
import { SKIN_RULES, HOLD_FLAGS } from '../js/skin-rules.js';
import { MAY_RULES, RECHECK_DAYS, MAX } from '../js/skin-summary.js';
import * as R from '../js/skinroutine.js';
import { CUT as FOCUS_CUT } from '../js/beauty/focus.js';
import { MEDICINE_INGREDIENTS, NO_SPONSOR } from '../js/beauty/evidence.js';
import { DOCTOR_LINES } from '../js/hair.js';
import { CUT as SCALP_CUT } from '../js/scalp.js';
import { CONDITIONS } from '../js/health-profile.js';
import * as PG from '../js/photo-guide.js';
import * as LB from '../js/shed-lookback.js';
import { PICK_RULES } from '../js/skin-picks.js';

const SIGN = 'Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject';
const KIND = { basic: 'Everyday care', active: 'Leave-on cosmetic active', offer: 'Offer after repeated photo findings', calm: 'Calming change (applies at once)', ask: 'Pharmacist or dermatologist line' };
const label = id => CONDITIONS.find(c => c.id === id)?.label || id;
const out = [];
out.push(`# Clinical review pack: skin, scalp and hair

For: a dermatologist (and a pharmacist for the pharmacy lines). One sitting.
Generated from the code by \`tools/clinical-review-skin.mjs\`. Do not edit by hand.

## What you are signing

The app gives cosmetic and everyday guidance for skin, scalp and hair. It reads a phone photo with hand-set
pixel rules. There is no trained model. It reports **visible signs only** (shine, redness, uneven tone, dark spots,
visible texture, small dots). It never names a condition and every screen says "not a diagnosis".

What is fixed, whatever you decide:
- **No medicine is suggested.** These are treated as medicines in the UAE and never appear as a suggestion: ${MEDICINE_INGREDIENTS.join(', ')}, hydroquinone. Where one might help, the app says "a pharmacist or dermatologist can advise on ...".
- **A photo alone never adds a product.** After ${R.ADJUST_MIN_CHECKS} usable photos in a row showing the same sign, the app makes an offer. The member taps "Try it" or "Not now". Only the calming change (it removes actives) applies by itself, with Undo.
- **Pregnant, trying or breastfeeding:** no retinoid, no leave-on salicylic acid, and "ask your doctor or pharmacist".
- **A prescription skin product:** the app adds no other active and says the prescriber decides.
- **Under 18:** no retinol or exfoliating acids; "check with a parent or carer".
- **A declared health condition or regular medicine** (${HOLD_FLAGS.map(label).join('; ')}): leave-on actives are held behind "ask a pharmacist or dermatologist" until the rule below carries your review.
- **Paid placement** is off in effect. It needs a product catalogue and a recorded advertising approval. It never attaches to these cards: ${NO_SPONSOR.join(', ')}.

How to sign: fill the reviewer line under a rule. A developer then copies your name, registration and date into
\`REVIEWED\` in \`js/skin-rules.js\`. That register is empty today. Nobody may fill it without your review.

Source tags: **[P]** a PubMed record checked on 22 Dec 2026 (\`docs/audit/2026-12-22/R2-medicine-labs-genes-skin.md\`). **[J]** our judgement: no study sets this number or wording.

## Rules (${SKIN_RULES.length})
`);
for (const r of SKIN_RULES) {
  out.push(`### \`${r.id}\`
- Type: ${KIND[r.kind]}
- Shown when: ${r.when}
- Exact member wording: "${r.wording}"${r.alt ? `\n- Variant: ${r.alt}` : ''}
- Source: [${r.basis}] ${r.source}
- Status: not reviewed

${SIGN}
`);
}
out.push(`## Which product comes first (${PICK_RULES.length} rules, 30 Dec 2026)

The app shows one product for each step. First it removes everything that fails the safety checks above, every medicine,
and every product without a full ingredient list. Since 31 Dec 2026 three more kinds are left out of the steps, all our
judgement: creams and lotions made for the body (\`tools/skin-body.json\`), anything with sponge spicules (no independent
test together with retinol on faces was found), and, for the vitamin C and niacinamide steps, products where that ingredient
is not in the first third of the list. If nothing suits, a vitamin C or acid step is left out. The table's rules then only change the ORDER of what is left. They never block
a product or let one through. Members never see these labels. Two small pluses are not about skin: where a brand is from
(Korean 1.5 points, Japanese 0.75, Pakistani 0.5) and a real photo (0.2; 0.6 in the treatment steps, which is more than the half-point extras and less than every
rule of one point or more).

"Judgement" means no study was found that was free of seller money and done on faces like our members'. Who paid for each study:
\`docs/research/skin-picks-evidence-2026-12-30.md\`. The points behind each rule are all our judgement.

| Rule | For | Puts first | Basis | Studies (PMID) | What the evidence does not show |
|---|---|---|---|---|---|
${PICK_RULES.map(r => `| \`${r.id}\` | ${r.when} | ${r.prefer} | ${r.label === 'independent' ? 'Independent' : 'Judgement'} | ${r.refs.join(', ') || 'none found'} | ${r.limit} |`).join('\n')}

${SIGN}
`);
out.push(`## "What may be contributing" lines (${MAY_RULES.length})

Shown on the Skin page from the member's own logs. At most ${MAX.may} at a time. Each is worded as "may", never as a cause.
The rank weights are our judgement [J].

| Id | Exact wording | Weight [J] | Source |
|---|---|---|---|
${MAY_RULES.map(m => `| ${m.id} | ${m.text} | ${m.weight} | [${m.basis === 'R' ? 'P' : 'J'}] ${m.source} |`).join('\n')}

${SIGN}

## Numbers that are our judgement [J]

| Number | Value | Used for |
|---|---|---|
| Sign score that counts as "showing" | 50 of 100 | Shine on forehead or nose; redness on cheeks; pigmentation in any zone. The 0–100 scale is hand-set and untested on real members. |
| Photos in a row before an offer | ${R.ADJUST_MIN_CHECKS} | Usable light only |
| Latest photo must be newer than | ${R.FRESH_DAYS} days | Or no offer |
| Review of an accepted change | ${R.RECHECK_DAYS} days | "Less showing" or "still showing" against a new photo |
| No repeat offer after Undo or "Not now" | ${R.UNDO_HOLD_DAYS} days | |
| Skin photo re-check | ${RECHECK_DAYS} days | "Try for 4 weeks", then a new photo |
| Scalp photo re-check | ${SCALP_CUT.dueDays} days (other views ${SCALP_CUT.fullDays}) | Monthly photos, compared about ${SCALP_CUT.pastDays} days apart |
| "Hot day" | ${FOCUS_CUT.hotC} °C | Sweat and scalp advice |
| Poor sleep | quality 5–7 of 7, or under ${FOCUS_CUT.sleepHShort} hours | From the morning check-in, last ${FOCUS_CUT.sleepDays} days |
| More sugar or dairy than usual | ${Math.round((FOCUS_CUT.foodHigh - 1) * 100)}% above the member's own median | Needs ${FOCUS_CUT.foodMin}+ logged days |
| Retinol start | 2–3 nights a week, one more every 2 weeks, sensitive skin capped at 4 | Build-up schedule |
| A blood result counts for hair or skin cards | under ${FOCUS_CUT.bloodMaxDays} days old | Ferritin, vitamin D, TSH, zinc: "ask your doctor" only |

UV bands (6–7 high, 8+ very high) follow the World Health Organization UV index (convention).

${SIGN}

## "See a dermatologist" lines

Skin:
${R.RED_FLAGS.map(x => `- ${x}`).join('\n')}

Hair and scalp:
${Object.values(DOCTOR_LINES).map(x => `- ${x}`).join('\n')}

These always show. They describe what the member sees and name no condition.

${SIGN}

## Blood results and hair or skin

- Ferritin, vitamin D, TSH and zinc results outside the range lead to one card: "Ask your doctor about your ...". No target, no dose, no iron tablets.
- **No ferritin target for hair is set.** Studies disagree (PMIDs 20947203, 14708596).
- Under 18: no blood or supplement cards.

${SIGN}

## Wording added on 23 Dec 2026: photo guide, tinted sunscreen card, shedding look-back

None of these adds a product, a dose or a rule. They are shown as written below.

Before the camera opens (face and scalp):
- "${PG.HONEST}" (${PG.HONEST_SOURCE})
- "${PG.NO_NAMES}"
${['face', 'scalp'].flatMap(k => PG.GUIDE[k].steps.map(s => `- ${k}, ${s.label.toLowerCase()}: "${s.text}" [J]`)).join('\n')}

Tinted sunscreen card, shown when pigmentation is her concern (register entry \`${PG.TINTED.rule}\`):
${PG.TINTED.lines.map(x => `- "${x}"`).join('\n')}
- Why: "${PG.TINTED.why}"
- Limit: "${PG.TINTED.limit}"

Hair shedding look-back (she picks the month it started; the app lists what her own log held ${LB.WINDOW.nearDays} to ${LB.WINDOW.farDays} days before [J]):
- "${LB.INTRO}" (${LB.SOURCE})
- "${LB.NOT_A_CAUSE}"
- She can tick: ${LB.EVENTS.map(e => `"${e.label}"`).join(', ')}.
- From her log: weeks of eating well below targets, weeks of poor sleep or high stress, weeks of high Body stress, blood results outside the lab range (ferritin, haemoglobin, TSH, vitamin D, zinc, B12), and a blood sample she said was taken when unwell.
- It never names a cause or a condition.

${SIGN}

## Questions for you

1. Low-strength azelaic acid is sold as a cosmetic in some markets. The app treats it as a medicine and does not suggest it. Keep it out, or allow a cosmetic-strength line?
2. Is cosmetic retinol acceptable as general guidance for adults with no declared condition, with the pregnancy and prescription holds above?
3. Is salicylic acid (0.5–2%) acceptable as general guidance, and at 3 evenings a week on the T-zone after an accepted offer?
4. For members with a declared condition or regular medicine: which leave-on actives, if any, may be released from "ask a pharmacist or dermatologist"?
5. Are the "see a dermatologist" lines complete? Is anything missing for darker skin tones, where redness is harder to see in a photo (PMIDs 35960806, 34550305, 34772649)?
6. Should the photo scores be shown at all before they are tested against a dermatologist's grading on real members?
7. Is the list of things she can tick in the shedding look-back complete and safely worded? Is 2 to 4 months the right window to show?
`);
fs.mkdirSync(new URL('../docs/clinical-review/', import.meta.url), { recursive: true });
// The escalation list at the end was written by hand and is not in the code: keep it, exactly as it is.
const file = new URL('../docs/clinical-review/skin-hair.md', import.meta.url), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '', at = old.indexOf('\n## Escalation list');
fs.writeFileSync(file, out.join('\n') + (at < 0 ? '' : old.slice(at)));
console.log(`docs/clinical-review/skin-hair.md written: ${SKIN_RULES.length} rules, ${out.join('\n').split('\n').length} lines`);
