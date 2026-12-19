// Where the rehab shoulder raises sit in the rehab programmes (RAISE_PLACEMENT in js/rehab.js), with the pain and stop
// rules that come with them. [J] all placements, pending physio sign-off (docs/rehab-shoulder-programmes-for-physio.md).
// Run: node tests/rehab-shoulder-placement.test.mjs
import { readFileSync } from 'node:fs';
import { COND, RAISE_PLACEMENT, carePlan, programmeNotices } from '../js/rehab.js';
import { LIB } from '../js/library.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const RAISES = ['shoulderFlexRaise', 'shoulderAbdRaise'];
const SHOULDER = ['frozenShoulder', 'cuff', 'acJoint', 'shoulderInstability', 'postCuffRepair', 'shoulderCheck'];

/* ---------- the table and the programmes agree ---------- */
for (const p of RAISE_PLACEMENT) {
  const ph = COND[p.cond]?.phases?.[p.phase];
  check(`${p.cond} phase ${p.phase + 1}: ${p.ex} "${p.dose}" is in the programme`, !!ph && ph.exercises.some(([id, d]) => id === p.ex && d === p.dose));
  check(`${p.cond} phase ${p.phase + 1}: ${p.ex} has a reason and a source`, p.why?.length > 20 && /\d{4}/.test(p.src || ''));
  check(`${p.ex} is a rehab raise in the library`, LIB[p.ex]?.pattern === 'rehabRaise');
}
for (const c of Object.values(COND)) {
  c.phases?.forEach((ph, i) => ph.exercises.forEach(([id]) => {
    if (RAISES.includes(id)) check(`${c.id} phase ${i + 1}: ${id} is listed in RAISE_PLACEMENT`, RAISE_PLACEMENT.some(p => p.cond === c.id && p.phase === i && p.ex === id));
  }));
}

/* ---------- clinical shape ---------- */
const phaseOf = (id, ex) => COND[id].phases.findIndex(ph => ph.exercises.some(([e]) => e === ex));
check('no rehab raise in any programme\'s first (protect or settle) phase', RAISE_PLACEMENT.every(p => p.phase > 0));
for (const id of SHOULDER) {
  const fwd = phaseOf(id, 'shoulderFlexRaise'), side = phaseOf(id, 'shoulderAbdRaise');
  check(`${id}: forward raise comes before the side raise`, fwd >= 0 && side > fwd, `${fwd} / ${side}`);
  const easy = Math.min(...['tableSlide', 'isoAbd'].map(e => phaseOf(id, e)).filter(i => i >= 0));
  check(`${id}: an easier version (table slide or side-raise hold) comes no later than the forward raise`, easy <= fwd);
  check(`${id}: pain rule shown with the plan`, carePlan(COND[id], { irritability: 'moderate', sessionsPerWeek: 3, goal: 'daily', reasons: [], warnings: [] }).education.some(t => /next morning/.test(t)));
  check(`${id}: stop-and-get-checked rules shown`, programmeNotices(COND[id]).filter(n => n.kind === 'stopIf').length >= 3);
}
check('instability: side raise only in the last (end-range) phase', phaseOf('shoulderInstability', 'shoulderAbdRaise') === COND.shoulderInstability.phases.length - 1);
check('after cuff repair: raises only after the clinician has started active movement',
  COND.postCuffRepair.phases[0].criteria.some(k => k.id === 'activeStart') && phaseOf('postCuffRepair', 'shoulderFlexRaise') >= 1);
check('after cuff repair: the side raise only after the clinician has started resistance',
  COND.postCuffRepair.phases[1].criteria.some(k => k.id === 'resistStart') && phaseOf('postCuffRepair', 'shoulderAbdRaise') >= 2);
check('rheumatoid arthritis: the raise is not in the flare-day version', COND.raExercise.phases.every(p => Array.isArray(p.flare) && !p.flare.some(([id]) => RAISES.includes(id))));

/* ---------- review sheet ---------- */
const doc = readFileSync(new URL('../docs/rehab-shoulder-programmes-for-physio.md', import.meta.url), 'utf8');
for (const id of [...SHOULDER, 'raExercise']) check(`review sheet has a page for ${COND[id].name}`, doc.includes(`## ${COND[id].name}`));
check('review sheet: every placement marked [J]', RAISE_PLACEMENT.every(p => doc.includes(`${p.dose} [J]`)));
check('review sheet: no forbidden wording', !/\b(accurate|validated|diagnos|treats?\b|cures?\b)/i.test(doc.replace(/not a diagnosis/gi, '')));

console.log(fails ? `${fails} FAILED` : 'rehab-shoulder-placement: all pass');
process.exit(fails ? 1 : 0);
