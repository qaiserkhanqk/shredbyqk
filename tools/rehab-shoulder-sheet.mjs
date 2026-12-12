// Writes docs/rehab-shoulder-programmes-for-physio.md from the programme data, so the review sheet always matches
// what the app runs. Run: node tools/rehab-shoulder-sheet.mjs
import { writeFileSync } from 'node:fs';
import { COND, RAISE_PLACEMENT } from '../js/rehab.js';
import { LIB } from '../js/library.js';

const IDS = ['frozenShoulder', 'cuff', 'acJoint', 'shoulderInstability', 'postCuffRepair', 'shoulderCheck', 'raExercise'];
const name = id => LIB[id]?.name || id;
const crit = k => ({
  pain: () => `pain ${k.max}/10 or less on recent check-ins`,
  psfs: () => `own-goal score (PSFS) ${k.min}/10 or more`,
  test: () => k.label, lsi: () => k.label, strength: () => k.label, selfCheck: () => k.label, clinician: () => k.label,
  count: () => k.label, since: () => `${k.months} months since surgery or injury`,
}[k.type]?.() || k.label || k.type);
const box = '☐ Agree ☐ Amend: ____________';

let out = `# Rehab shoulder raises: where they sit in each programme (for physio review)

Prepared 11 December 2026 for QK to take to his physiotherapist. **Every placement, dose and rule below is [J]:
working judgement pending physio sign-off.** Please tick or amend each line. This sheet is not a diagnosis; the app
offers exercise programmes and the person's own clinician leads.

Generated from the app's programme data by \`tools/rehab-shoulder-sheet.mjs\`; the placements live in
\`RAISE_PLACEMENT\` in \`js/rehab.js\` and are checked by \`tests/rehab-shoulder-placement.test.mjs\`.

## How this works in every programme

- **The two raises.** *${name('shoulderFlexRaise')}* (forward, side-on to the camera) and *${name('shoulderAbdRaise')}*
  (out to the side, facing the camera). They have no "stop at shoulder height" rule. The camera cues: short of the
  person's range (below 90°, or their measured range less 15°), leaning the body, rocking, and a bent elbow once the arm
  is past 60°. Thresholds: \`docs/rehab-range-rules.md\` section 7. ${box}
- **Easier versions (fallbacks).** If the measured forward raise is *limited*, the forward raise is swapped for the
  table slide; if the side raise is limited, the side raise is swapped for the side-raise isometric hold. If either is
  *partial*, the raise stays with "only as high as is comfortable" added (\`js/rehab-range.js\`). ${box}
- **Entry and exit.** A person enters a phase by passing the previous phase's checks, after its minimum weeks. The checks
  are listed per phase below. ${box}
- **Progression.** Within a phase: add about 10% (a few repetitions, then a little load) every 1–2 weeks when there has
  been no flare lasting into the next day. ${box}
- **Regression.** Stepping back a phase is offered and is normal. Two flare-ups in a row prompt "ease off and get your
  plan reviewed". High irritability at the start gives one set fewer on each exercise and a pain limit one lower. ${box}
- **Pain monitoring** (adapted from the pain-monitoring model, Silbernagel et al., Am J Sports Med 2007;35:897–906):
  pain during the raises is acceptable up to the programme's pain limit if it has settled by the next morning and is no
  worse than before; over the limit, or lasting into the next day, means fewer repetitions, a lower height, or the
  easier version. ${box}
- **Stop and get checked** (from the NHS shoulder pain page, reviewed 22 May 2023): the arm suddenly becomes weak or
  can't be lifted; pins and needles or numbness in the arm that does not go away; the shoulder changes shape or becomes
  badly swollen. Plus each programme's safety questions (chest pain with arm pain is an emergency; after a fall, an arm
  that can't be lifted or looks out of place is urgent; numbness on the outer upper arm or weak lifting over 40 after a
  dislocation is urgent; the polymyalgia pattern needs a doctor within 2 weeks). ${box}

`;

for (const id of IDS) {
  const c = COND[id];
  out += `\n---\n\n## ${c.name}\n\nPain limit: ${c.painLimit}/10.${c.surgeonLed ? ' Surgeon-led: a clinician starts each phase in clinician mode.' : ''}${c.needsDiagnosis ? ' A clinician confirms what this is before starting.' : ''}\n\n`;
  c.phases.forEach((ph, i) => {
    out += `### Phase ${i + 1}: ${ph.name} (at least ${ph.minWeeks} weeks)\n\n${ph.goal}\n\n`;
    out += `- Exercises: ${ph.exercises.map(([e, d]) => `${name(e)} ${d}`).join('; ')}\n`;
    out += `- Checks to move on: ${ph.criteria.map(crit).join('; ') || 'none'}\n`;
    for (const p of RAISE_PLACEMENT.filter(p => p.cond === id && p.phase === i)) {
      out += `- **Placed here: ${name(p.ex)}, ${p.dose} [J].** ${p.why} Source: ${p.src}. ${box}\n`;
    }
    out += '\n';
  });
  const have = RAISE_PLACEMENT.filter(p => p.cond === id).map(p => p.ex);
  if (!have.includes('shoulderAbdRaise')) out += `Not placed: ${name('shoulderAbdRaise')}. ${box}\n\n`;
  if (id === 'shoulderInstability') out += 'Kept out on purpose: no side raise before the end-range phase (arm out to the side and turned back is the position that dislocates). ☐ Agree ☐ Amend\n\n';
  if (id === 'postCuffRepair') out += 'Kept out on purpose: no raise in the protected phase; doses are unweighted until the clinician starts resistance. Surgeon\'s restrictions override this sheet. ☐ Agree ☐ Amend\n\n';
  if (id === 'raExercise') out += 'On a flare day the app swaps to the gentle flare version, which has no raise. ☐ Agree ☐ Amend\n\n';
  out += 'Physio comments: ______________________________________________\n';
}

out += `\n---\n\n## Not covered here\n\nFront-of-shoulder pain (biceps tendon) has no rehab raise: its programme is about elbow-bending load. The other
programmes that use wall slides (upper back, neck, axial spondyloarthritis) were left unchanged. ☐ Agree ☐ Amend

Sign-off: physiotherapist name ____________ registration ____________ date ____________
`;
writeFileSync(new URL('../docs/rehab-shoulder-programmes-for-physio.md', import.meta.url), out);
console.log('wrote docs/rehab-shoulder-programmes-for-physio.md');
