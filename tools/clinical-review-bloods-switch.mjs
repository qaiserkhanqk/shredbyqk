// Writes docs/clinical-review/bloods-switch.md from the code, so the sheet and the rules cannot drift apart.
// Run: node tools/clinical-review-bloods-switch.mjs      (QK's order, 27 Dec 2026). Names no reviewer.
import { writeFileSync } from 'node:fs';
import { BLOOD_PLAN_SWITCH as SW, LEFT_OFF, leftOff } from '../js/bloods-switch.js';
import { RULES } from '../js/bloods-rules.js';
import { GUARDS } from '../js/bloods-guards.js';
import { PAIR_SOURCES, ACTION_INFO } from '../js/bloods-report-plan.js';
import { WAITS, DISAGREE_DAYS, CAREFUL, STALE_DAYS } from '../js/bloodsplan.js';
const cell = s => String(s).replace(/\|/g, '/').replace(/\n/g, ' '), rows = [];
for (const r of RULES) for (const side of ['low', 'high']) { const acts = (r[side]?.out || []).filter(a => a.area !== 'nudge');
  for (const a of acts) { const off = leftOff(r.id, a.id), s = PAIR_SOURCES[`${r.id}:${a.id}`] || ACTION_INFO[a.id]?.source; rows.push(`| ${r.id} (${side}) | ${cell(a.text)} | ${off ? 'OFF' : 'on'} | ${s?.basis === 'P' ? 'paper' : '[J]'} | ${cell(off || s?.text || '[J] coaching judgement')} |`); } }
writeFileSync(new URL('../docs/clinical-review/bloods-switch.md', import.meta.url), `# Blood results that change the plan: what is on, what is off, and why

Written by \`tools/clinical-review-bloods-switch.mjs\` from the code.

## The switch

\`js/bloods-switch.js\`: **${SW.on ? 'ON' : 'OFF'}**. What it records: "${SW.statement}", stated ${SW.stated}.

It records nothing else. The app does not know who signed, when, or which rules a page covers, so nothing here says a named clinician approved a rule. The register \`REVIEWED\` in \`js/bloods-rules.js\` stays empty. When QK has the pages to hand, check each row below against them: a row not covered by a page should be added to \`LEFT_OFF\`.

**To turn it all off:** set \`on: false\` in that file. Agreed changes stop at once and nothing else needs editing (tested in \`tests/bloods-switch.test.mjs\`).

## How a change reaches a member

1. A result is saved and confirmed. Nothing changes yet.
2. The app shows the ideas in one preview, each with its reason in one line.
3. Only ideas the member ticks join the plan. Undo takes any of them out.
4. Ideas kept as notes before 27 Dec 2026 are asked again. They never turn into changes by themselves.

Doctor-only results (iron stores, thyroid, liver, kidney, hormones and others) still change nothing.

## Every idea, checked 27 Dec 2026

"paper" means the PubMed record was opened and supports the idea. Two of the records used here have no abstract, so only their titles and subject headings could be read there: PMID 23301732 (B12) and PMID 12551878 (CRP). "[J]" means our judgement, with no trial behind it.

| Result | Idea | Now | Basis | Source, or why it is off |
|---|---|---|---|---|
${rows.join('\n')}

${Object.keys(LEFT_OFF).length} entries are left off. An entry comes off that list only when its reason has been answered.

## When an idea waits instead of changing the plan

${Object.values(WAITS).map(t => `- ${t}`).join('\n')}
- Results more than ${STALE_DAYS ?? 365} days old, with no lab range, with two different values for one sample, or outside what a body can produce (often a wrong unit) suggest nothing.
- HbA1c and glucose taken within ${DISAGREE_DAYS} days of each other must agree [J].
- An urgent result stops every change except the careful ones (${CAREFUL.join(', ')}) and sends the member to a doctor.

Vitamin D and B12 cannot be told apart by value when typed in the wrong unit. The result is compared with the lab's own range typed in the same unit, so the high or low reading still holds.

## Who is held back

| Guard | Who | What the member reads |
|---|---|---|
${GUARDS.filter(g => g.hold).map(g => `| ${g.id} | ${g.flags.join(', ')} | ${cell(g.text)} |`).join('\n')}

Under 18: no preview and no food change. Supplement doses stay withheld for any condition or regular medicine, as before.

## Not known

- Which rules QK's signed pages cover.
- Whether these ideas suit members in Pakistan and the UAE as written: the trials were mostly done elsewhere.
`);
console.log(`wrote docs/clinical-review/bloods-switch.md: ${rows.length} ideas`);
