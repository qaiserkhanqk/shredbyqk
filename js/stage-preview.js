// PREVIEW ONLY (QK female brief, 23 Dec 2026). The fuller prenatal and postnatal weeks and the six path descriptions,
// written for the clinician to review. Every item names its unsigned rule (js/stage-rules.js). Nothing here reaches the
// live plan: no screen draws anything from this file (it is reached only through the re-export in js/stage-plan.js),
// and its text is reviewer text (English, with sources), not member text. The report (docs/founder/2026-12-23-female/README.md) and the tests print it.
// Pure: no DOM, storage or clock. Tests: tests/female-acceptance.test.mjs, tests/stage-resolver.test.mjs.
import { ruleApproved, ruleKey } from './stage-rules.js';
import { PLAN_VERSION } from './stage-plan-version.js';

/* ======================= PREVIEW ONLY: content for the clinician, never the live plan ======================= */
// Each path: who it is for, who it is not for, the action, the alternative, when to stop, and when it is looked at
// again. Wording is general and carries no dose a clinician has not signed.
export const PATHS = Object.freeze({
  prenatal: { rule: 'LS-PRE-WEEK', eligibility: 'Adult, says she is pregnant, no activity limit from her care team, no warning sign today.', exclusions: 'Any care-team limit; any warning sign; status unclear; under 18.',
    stop: 'Bleeding, fluid loss, chest pain, breathlessness before effort, dizziness, calf pain or swelling, painful contractions, or baby moving less: stop and get medical help.', review: 'Each trimester, at any new symptom, and whenever her care team changes their advice.' },
  postnatal: { rule: 'LS-POST-GRADE', eligibility: 'Adult, says she is recovering after a birth, no activity limit from her care team.', exclusions: 'Any care-team limit; any warning sign; wound concern not yet seen by a clinician.',
    stop: 'Heavier or returning bleeding, leaking, heaviness or dragging, wound pain, or pain that lasts into the next day: go back one step and tell her care team.', review: 'After each step up, at her postnatal check, and at any new symptom. Never by the calendar alone.' },
  lactation: { rule: 'LS-LACT-1', eligibility: 'Says she is breastfeeding or pumping. Any feeding pattern; no pattern has to be given.', exclusions: 'None. Never assesses the baby, milk supply or feeding success.',
    stop: 'Breast pain with fever or feeling unwell: see a clinician.', review: 'When her feeding pattern changes. Weaning ends this path only; recovery continues.' },
  menstrual: { rule: 'LS-MENS-1', eligibility: 'Has periods and wants options on hard days.', exclusions: 'Never driven by a predicted phase. Tracking alone needs no plan change.',
    stop: 'A recurring heavy, painful or missing period is a prompt to talk to a clinician, never a label.', review: 'At her next check-in: did the change help?' },
  midlife: { rule: 'LS-MID-1', eligibility: 'Says she is in perimenopause or past menopause, by her own report or her clinician\'s.', exclusions: 'A bone or joint limit from a clinician comes first. Never assumed from age, a missed period or one blood result.',
    stop: 'Bleeding after menopause, chest pain, or a fall: see a clinician.', review: 'When her symptoms or her clinician\'s advice change.' },
  preconception: { rule: 'LS-PRECON-1', eligibility: 'Says she is trying to conceive.', exclusions: 'No fertility prediction, no ovulation pressure, no treatment advice.',
    stop: 'None specific. Medicines, supplements and conditions are for her clinician.', review: 'When she changes her answer.' },
});
const D = (main, alt, busy) => ({ main, alt, busy });
const TEMPLATES = Object.freeze({
  prenatal: {
    t1: [D('Strength, whole body, moderate effort, in upright or side-lying positions', 'An easy walk', '10 minutes of walking, split if needed'), D('Easy walk, a pace where she can talk', 'Rest', 'A short walk after a meal'), D('Rest, or gentle mobility', 'Rest', 'Rest'),
      D('Strength, whole body, moderate effort', 'An easy walk', '10 minutes of walking'), D('Easy walk or swim', 'Rest', 'A short walk'), D('Gentle mobility and breathing', 'Rest', 'Rest'), D('Rest', 'Rest', 'Rest')],
    t2: [D('Strength, upright and side-lying positions only, moderate effort', 'An easy walk', '10 minutes of walking'), D('Easy walk or swim', 'Rest', 'A short walk'), D('Rest, or gentle mobility', 'Rest', 'Rest'),
      D('Strength, upright and side-lying positions only', 'An easy walk', '10 minutes of walking'), D('Easy walk, in the cooler part of the day', 'Rest', 'A short walk indoors'), D('Gentle mobility and breathing', 'Rest', 'Rest'), D('Rest', 'Rest', 'Rest')],
    t3: [D('Strength with support (seated or holding on), light to moderate effort', 'An easy walk', 'A few minutes of walking, more than once'), D('Easy walk, short', 'Rest', 'A few minutes of walking'), D('Rest', 'Rest', 'Rest'),
      D('Strength with support, light to moderate effort', 'Gentle mobility', 'A few minutes of walking'), D('Easy walk, short, in the cooler part of the day', 'Rest', 'Rest'), D('Gentle mobility and breathing', 'Rest', 'Rest'), D('Rest', 'Rest', 'Rest')],
  },
  postnatal: {
    early: [D('Short walks around daily tasks; gentle breathing', 'Rest', 'Rest'), D('Short walk', 'Rest', 'Rest'), D('Rest', 'Rest', 'Rest'), D('Short walk; gentle breathing', 'Rest', 'Rest'), D('Short walk', 'Rest', 'Rest'), D('Rest', 'Rest', 'Rest'), D('Short walk, if it feels fine', 'Rest', 'Rest')],
    strength: [D('Bodyweight strength: sit-to-stand, supported split squat, side-lying hip work', 'A walk', '5 minutes of sit-to-stands and a short walk'), D('Walk, building time slowly', 'Rest', 'A short walk'), D('Rest', 'Rest', 'Rest'),
      D('Bodyweight strength, as the first day', 'A walk', '5 minutes of sit-to-stands'), D('Walk', 'Rest', 'A short walk'), D('Gentle mobility', 'Rest', 'Rest'), D('Rest', 'Rest', 'Rest')],
    impact: [D('Strength with light load', 'A walk', '10 minutes of strength'), D('Walk, then a short walk-jog only if the readiness check is clear', 'A walk', 'A walk'), D('Rest', 'Rest', 'Rest'),
      D('Strength with light load', 'A walk', '10 minutes of strength'), D('Walk', 'Rest', 'A short walk'), D('Walk, then a short walk-jog only if the last one left no symptoms the next day', 'A walk', 'A walk'), D('Rest', 'Rest', 'Rest')],
  },
});
const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/**
 * A seven-day PREVIEW for the clinician. kind: 'prenatal' | 'postnatal'.
 * o: prenatal { weekBand: 't1'|'t2'|'t3'|'unknown', nausea, takeawayLunch, careLimit };
 *    postnatal { step: 'early'|'strength'|'impact', csection, pumping, brokenSleep, runApproved, readinessClear, careLimit }.
 * @returns { preview: true, status, rule, path, days: [{ day, main, alt, busy, notes[] }], food[], trace[] }
 */
export function previewWeek(kind, o = {}) {
  const path = PATHS[kind]; if (!path || !TEMPLATES[kind]) return null;
  const trace = [], notes = [], food = [];
  const say = (input, effect) => trace.push({ input, effect });
  let key;
  if (kind === 'prenatal') {
    key = ['t1', 't2', 't3'].includes(o.weekBand) ? o.weekBand : 't2';
    say(`trimester: ${o.weekBand && o.weekBand !== 'unknown' ? o.weekBand : 'unknown'}`, o.weekBand && o.weekBand !== 'unknown' ? `the ${key} week is used` : 'week unknown: the middle template is used and lying-flat positions are left out throughout');
    if (o.nausea) { food.push('Small, plain meals more often; keep a dry snack by the bed. Something she can keep down beats the plan.'); notes.push('On a bad nausea day the alternative is the plan.'); say('nausea', 'smaller, plainer meals; the easier option becomes the day\'s plan on bad days'); }
    if (o.takeawayLunch) { food.push('Takeaway lunch that works: grilled chicken or daal with rice or roti and cooked vegetables, freshly cooked and hot. Skip salads that have sat out.'); say('takeaway lunch only', 'one practical lunch option; no new cooking asked for'); }
    say('goal: fat loss', 'calorie cut and weight-loss target paused (LS-CUT-1, live); maintenance targets');
    say('old interval workout', 'intervals and jumping swapped out (LS-PREG-1, live)');
  } else {
    key = ['early', 'strength', 'impact'].includes(o.step) ? o.step : 'early';
    if (key === 'impact' && !(o.runApproved && o.readinessClear)) { key = 'strength'; say('wants to run', 'running stays gated: it needs her care team\'s approval for this recovery and a clear readiness check (LS-PP-2, live)'); }
    else if (key === 'impact') say('running approved and readiness clear', 'walk-jog appears, one step at a time');
    if (o.csection) { notes.push('After a caesarean: nothing that pulls on the wound; her surgeon or midwife decides when load comes back.'); say('caesarean birth', 'wound-protecting note; no abdominal loading suggested'); }
    if (o.brokenSleep) { notes.push('Broken sleep: the easier option is the plan on any day she chooses it. No catching up.'); say('sleep in fragments', 'easier option offered every day; no make-up sessions'); }
    if (o.pumping) { food.push('Pumping: a meal or snack that needs one hand, and a drink where she sits to pump. No calorie cut.'); say('pumping', 'meal convenience and a drink within reach (LS-LACT-1, preview); no cut (LS-CUT-1, live)'); }
    else say('not feeding', 'no feeding support shown; recovery plan unchanged');
  }
  let days = TEMPLATES[kind][key].map((d, i) => ({ day: NAMES[i], ...d, notes: [] }));
  if (o.careLimit) { days = days.map(d => ({ ...d, main: 'Only what her care team said is fine', alt: 'Rest', busy: 'Rest' })); say('care-team activity limit', 'every day becomes "only what your care team said" (LS-CARE-1, live)'); }
  return { preview: true, version: PLAN_VERSION, status: ruleApproved(path.rule) ? 'approved' : 'not-reviewed (preview only)', rule: ruleKey(path.rule), kind, key, path, days, notes, food, trace };
}
/**
 * The NEXT week after her feedback (still a preview). fb: { easierDays: n, newPain: boolean, feltGood: boolean }.
 * Easier days asked for twice or more: one strength day becomes a walk. New pain: step back one stage and stop any
 * walk-jog. Feeling good never adds anything by itself.
 */
export function nextWeek(week, fb = {}) {
  if (!week?.preview) return null;
  const trace = [...week.trace]; let days = week.days.map(d => ({ ...d })), key = week.key;
  if (fb.newPain) {
    if (week.kind === 'postnatal' && key !== 'early') { key = key === 'impact' ? 'strength' : 'early'; days = TEMPLATES.postnatal[key].map((d, i) => ({ day: NAMES[i], ...d, notes: ['Stepped back after new pain'] })); }
    else days = days.map(d => ({ ...d, main: /walk-jog|Strength/i.test(d.main) ? d.alt : d.main }));
    trace.push({ input: 'new pain reported', effect: 'stepped back; running and impact stopped until readiness is clear again; told to see her care team' });
  } else if ((fb.easierDays || 0) >= 2) {
    const i = days.findIndex((d, n) => n > 0 && /^Strength|^Bodyweight strength/.test(d.main));
    if (i >= 0) { days[i] = { ...days[i], main: days[i].alt, notes: ['Made easier after her feedback; she can undo it'] }; }
    trace.push({ input: `asked for an easier day ${fb.easierDays} times`, effect: 'one strength day becomes its easier option; she can undo it; asked next week whether it helped' });
  } else trace.push({ input: fb.feltGood ? 'felt well all week' : 'no feedback', effect: 'no change: feeling well never adds load by itself' });
  return { ...week, key, days, trace, changedBy: 'feedback' };
}
