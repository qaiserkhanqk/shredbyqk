// Writes docs/clinical-review/bloods.md from the rules in code, so the pack a clinician signs always matches the app.
// Run: node tools/clinical-review-bloods.mjs   (tests/bloods-report-plan.test.mjs checks the pack against the code)
import fs from 'node:fs';
import * as RP from '../js/bloods-report-plan.js';
import { GUARDS, LEVER_OF } from '../js/bloods-guards.js';
import { RULES, RETEST_WEEKS, HOLD_DAYS } from '../js/bloods-rules.js';
import * as B from '../js/bloods.js';
import * as CX from '../js/bloods-context.js';

const tag = s => (s ? `${s.basis === 'J' ? '[J]' : '[P]'} ${s.text}` : 'none');
const SIGN = 'Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject';
const out = [];
out.push(`# Clinical review pack: blood results

For: a doctor, clinical biochemist or licensed dietitian. One sitting.
Generated from the code by \`tools/clinical-review-bloods.mjs\`. Do not edit by hand.

## What you are signing

The app reads a member's blood report and compares each result with **the range printed by their own lab**.
For a result outside that range it can suggest changes to food, training, movement, and recovery and sleep.

Since 27 December 2026 the member can add some of these suggestions to their plan. The owner switched this on in
\`js/bloods-switch.js\`; QK states signed pages are held offline. Setting \`on: false\` there turns all of it off.
What was checked first, and which ideas were left off and why, is in \`docs/clinical-review/bloods-switch.md\`.

This sheet's own register, \`REVIEWED\` in \`js/bloods-rules.js\`, is a separate thing and is empty.
Only a real, named review may fill it: \`{ by: 'name, registration', on: 'date' }\` per rule id.

What stays on whatever you decide (safer by default):
- A result far outside range shows "see your doctor soon" and stops any training increase for ${HOLD_DAYS} days, or until the member says a doctor has seen it.
- Thyroid, liver, kidney and testosterone results get "see your doctor" only. So do high iron, haemoglobin, vitamin D and B12, and low HbA1c, glucose and LDL.
- A result with no lab range printed gets no suggestion.
- Ferritin is reviewed privately and never produces a suggestion.
- A result over a year old gets no suggestion; a new test comes first.
- No medicine and no supplement dose is suggested here.

Labels: **[P]** a paper or guideline whose PubMed record was checked on 22 Dec 2026. **[J]** our judgement. Every [J] needs your decision.

## 1. Rules

One block per rule. "Member wording" is the exact text shown. "Plan change" is what would happen once approved.
`);
const rows = RP.reviewRows(), acts = rows.filter(r => /\.out$/.test(r.id)), plain = rows.filter(r => !/\.out$/.test(r.id));
for (const r of acts) {
  const rule = RULES.find(x => r.id.startsWith(x.id + '.'));
  out.push(`### \`${r.id}\`

- Marker: ${r.marker}, ${r.side === 'low' ? 'below' : 'above'} the lab's range
- Member wording:
${r.wording.map(t => `  - ${t}`).join('\n')}
- Plan change once approved: ${r.change || 'None'}
- Source: ${r.source || '[J]'}
- Re-test: ${rule?.retestWeeks || RETEST_WEEKS} weeks after the sample [J]
- Status: ${r.status}
- ${SIGN}
`);
}
out.push(`### Doctor-only rules (no plan change, now or after approval)

| Rule id | Marker | When | Member wording |
|---|---|---|---|
${plain.map(r => `| \`${r.id}\` | ${r.marker} | ${r.side === '-' ? 'any result' : `${r.side === 'low' ? 'below' : 'above'} the lab's range`} | ${r.wording.join(' ')} |`).join('\n')}

${SIGN}
`);
out.push(`## 2. Numbers the rules use

| Rule | Fallback range (information only) | Preferred band (described, never acted on) | "See a doctor soon" line | Re-test |
|---|---|---|---|---|
${RULES.map(r => { const m = RP.MARKER_SOURCES[r.id] || {}; return `| \`${r.id}\` | ${tag(m.range)} | ${tag(m.preferred)} | ${tag(m.urgent)} | ${tag(m.retest)} |`; }).join('\n')}

Notes: ${Object.entries(RP.MARKER_SOURCES).filter(([, m]) => m.note).map(([id, m]) => `\`${id}\`: ${m.note}`).join(' ')}

${SIGN}

## 3. "Go to a doctor today" lines (js/bloods.js)

All [J]. A doctor must write and sign this list.

| Marker | Line |
|---|---|
${B.MARKERS.filter(m => m.urgent || m.review).map(m => `| ${m.name} (\`${m.id}\`) | ${[m.urgent?.below != null && `today if under ${m.urgent.below}`, m.urgent?.above != null && `today if over ${m.urgent.above}`, m.review?.above != null && `book soon if ${m.review.above} or over`, m.review?.below != null && `book soon if under ${m.review.below}`, m.review?.aboveTimesHigh && `book soon if over ${m.review.aboveTimesHigh} times the range's top`].filter(Boolean).join('; ')} ${m.units[0]} |`).join('\n')}

Member wording, today: "This [marker] result is far outside the usual range. Contact a doctor or go to an emergency department today, and take the report with you. If you feel unwell, call an ambulance (998 in the UAE, 1122 in Pakistan)."
Member wording, soon: "This [marker] result is well outside your lab's range. Book a doctor's appointment soon to go through it."

${SIGN}

## 4. Typical adult ranges (js/bloods.js)

Shown as "typical" for information when a report prints no range. They never start a suggestion. All [J]: no source is recorded per range. A biochemist should replace or sign each one.

| Marker | Unit | Typical range |
|---|---|---|
${B.MARKERS.map(m => { const t = m.typical; const f = x => (x == null ? 'none (lab range only)' : `${x[0] ?? ''}–${x[1] ?? ''}`); return `| ${m.name} | ${m.units[0]} | ${t == null ? 'none' : Array.isArray(t) ? f(t) : `men ${f(t.male)}; women ${f(t.female)}`} |`; }).join('\n')}

${SIGN}

## 5. Condition and medicine guards

A guard can only hold a suggestion behind "ask first" or add a caution. It stays in force after a rule is approved. All [J].

${GUARDS.map(g => `### \`${g.id}\`

- Applies when the member has declared: ${g.flags.join(', ')}
- Levers: ${g.levers.join(', ')}${g.rules ? ` · rules: ${g.rules.join(', ')}` : ''}${g.actions ? ` · actions: ${g.actions.join(', ')}` : ''}
- Effect: ${g.hold ? 'holds the suggestion (never joins the plan while declared)' : 'caution line only'}
- Member wording: ${g.text}
- ${SIGN}
`).join('\n')}
## 6. Why each action is suggested

| Action | Lever | Member "why" | Source |
|---|---|---|---|
${Object.entries(RP.ACTION_INFO).map(([id, a]) => `| \`${id}\` | ${LEVER_OF[id]} | ${a.why} | ${tag(a.source)} |`).join('\n')}

## 7. Other judgement calls

- Trend wording: ${tag(RP.TREND_SOURCE)}
- The line members read: "${RP.REVIEW_LINE}"
- Since 23 Dec 2026 the app asks about fasting, hard training, illness and biotin before a report is read (section 8).

${SIGN}

## 8. Questions about the sample (js/bloods-context.js)

Asked once per blood sample, before ideas for sugar, fats and CRP are shown. Safer by default and live now: an answer can only hold an idea or add a caution. It never adds an idea and never removes a doctor line. A "see your doctor soon" result is shown whatever the answers.

| Question | Member "why" | Source |
|---|---|---|
${CX.QUESTIONS.map(q => `| ${q.q} | ${q.why} | ${tag(q.source)} |`).join('\n')}

What each answer does:

| Test | Question | Ideas wait until answered | Answer → member wording |
|---|---|---|---|
${Object.entries(CX.MARKER_EFFECTS).map(([id, f]) => `| \`${id}\` | ${f.q} | ${f.gate ? 'yes' : 'no'} | ${CX.ANSWERS.map(a => { const h = f.hold?.(a), c = f.caution?.(a); return h ? `**${a}** holds the ideas: ${h}` : c ? `**${a}** adds: ${c}` : null; }).filter(Boolean).join(' ') || 'none'} |`).join('\n')}
| \`hba1c\` | not asked: worked out from the same sample | no | Haemoglobin, MCV, MCH or RDW outside its lab range adds: ${CX.RED_CELL_NOTE} [P] PMID 25994072 |

Also: Biological Age is not shown for a sample taken when unwell or after a hard training week.
Judgement to confirm [J]: "2 weeks" for illness, "8 hours" for fasting, "2 days" for biotin, and asking only about samples from the last 120 days.

${SIGN}
`);
fs.mkdirSync(new URL('../docs/clinical-review/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../docs/clinical-review/bloods.md', import.meta.url), out.join('\n'));
console.log('wrote docs/clinical-review/bloods.md');
