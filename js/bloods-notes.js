// What each blood marker is, and what the app may do with it (female brief, Layer 2, 23 Dec 2026). Pure data + one
// function. The coverage table (docs/founder/2026-12-23-female/bloods/marker-coverage.md) is generated from this file
// and the live catalogue by tools/bloods-coverage.mjs; tests/bloods2-coverage.test.mjs fails when a catalogue marker has
// no entry here, or an entry here has no marker.
// Every "meaning" is one plain sentence about what is measured. It never names a cause or a condition.
// Every "limits" line says why one result is not enough. All of it is [J] wording for clinical review; none of it is
// shown as a reading of anyone's result.
// The permitted action is NOT typed here: it is worked out from the build (does a rule exist, is it doctor-only, is
// there an urgent line), so the table cannot drift from the code. Importing a marker is not the same as acting on it.
import * as B from './bloods.js';
import { RULES, ruleApproved } from './bloods-rules.js';
import { MARKER_EFFECTS } from './bloods-context.js';
import { REPRO } from './bloods-stage.js';

const SERUM = 'blood (serum or plasma)', WHOLE = 'blood (whole blood, EDTA tube)';
const one = 'One result on its own rarely tells the whole story.';
export const NOTES = Object.freeze({
  hba1c: { specimen: WHOLE, meaning: 'The share of haemoglobin with sugar attached, which follows average blood sugar over about three months.', limits: 'Can mislead when haemoglobin or red cells are abnormal, after recent blood loss, and in pregnancy.' },
  glucose: { specimen: SERUM, meaning: 'Sugar in the blood after a fast, as printed by the lab.', limits: 'Only a fasting sample counts. Illness and some medicines change it.' },
  rglucose: { specimen: SERUM, meaning: 'Sugar in the blood when the report does not say the sample was fasting.', limits: 'Cannot be read as a fasting glucose. It rises after food.' },
  insulin: { specimen: SERUM, meaning: 'Insulin in the blood when the report does not say if the sample was fasting.', limits: 'Fasting state unknown: not read against a fasting range, and never used as a fasting insulin.' },
  finsulin: { specimen: SERUM, meaning: 'Insulin in the blood on a sample the report prints as fasting.', limits: 'Lab methods differ a lot. There is no agreed cut-off, and the app has no rule for it.' },
  rinsulin: { specimen: SERUM, meaning: 'Insulin in the blood on a sample the report prints as not fasting.', limits: 'Rises after food. Cannot be read as a fasting insulin.' },
  chol: { specimen: SERUM, meaning: 'All the cholesterol carried in the blood.', limits: 'Says little without LDL and HDL. A lab interval is not a personal target.' },
  ldl: { specimen: SERUM, meaning: 'Cholesterol carried in LDL particles.', limits: 'Often calculated, not measured. A personal target depends on overall risk, which a clinician judges.' },
  hdl: { specimen: SERUM, meaning: 'Cholesterol carried in HDL particles.', limits: one },
  nonhdl: { specimen: SERUM, meaning: 'Total cholesterol minus HDL cholesterol.', limits: 'A calculated value. ' + one },
  tg: { specimen: SERUM, meaning: 'Fats (triglycerides) in the blood.', limits: 'Reads higher after a meal and after alcohol.' },
  omega3: { specimen: 'blood (red cells or dried spot)', meaning: 'The share of two omega-3 fats in red cell membranes.', limits: 'Labs use different methods, so results from two labs do not compare.' },
  apob: { specimen: SERUM, meaning: 'A count of the particles that carry LDL and similar cholesterol.', limits: 'A lab interval is not a personal target.' },
  vitd: { specimen: SERUM, meaning: 'The storage form of vitamin D (25-OH).', limits: 'Changes with season and sun. Labs use different cut-offs.' },
  b12: { specimen: SERUM, meaning: 'Vitamin B12 in the blood.', limits: 'A result near the low end does not show what the body has available. Some medicines change it.' },
  folate: { specimen: SERUM, meaning: 'Folate in the blood.', limits: 'Follows recent food, so it moves from week to week.' },
  mg: { specimen: SERUM, meaning: 'Magnesium in the blood.', limits: 'Most magnesium is inside cells, so the blood level says little about stores.' },
  zinc: { specimen: SERUM, meaning: 'Zinc in the blood.', limits: 'Changes with time of day, food and illness.' },
  ferritin: { specimen: SERUM, meaning: 'A protein that follows the body\'s iron stores.', limits: 'Rises with illness and inflammation, so it can look normal when iron is low. Reviewed privately in this app.' },
  iron: { specimen: SERUM, meaning: 'Iron in the blood at the moment of the sample.', limits: 'Swings through the day and after food or tablets. Not a measure of stores.' },
  tibc: { specimen: SERUM, meaning: 'How much iron the blood could carry.', limits: 'Read with the other iron tests, by a clinician.' },
  tsat: { specimen: SERUM, meaning: 'The share of iron-carrying protein that is filled.', limits: 'Swings with serum iron through the day.' },
  transferrin: { specimen: SERUM, meaning: 'The protein that carries iron in the blood.', limits: 'Read with the other iron tests, by a clinician.' },
  hb: { specimen: WHOLE, meaning: 'The oxygen-carrying protein in red cells.', limits: 'Changes with hydration, altitude, pregnancy and recent blood loss. The cause of a low result is for a doctor.' },
  wbc: { specimen: WHOLE, meaning: 'The number of white cells.', limits: 'Moves with infection, stress and hard exercise.' },
  rbc: { specimen: WHOLE, meaning: 'The number of red cells.', limits: 'Read with haemoglobin and the red-cell sizes.' },
  hct: { specimen: WHOLE, meaning: 'The share of blood volume made of red cells.', limits: 'Changes with hydration.' },
  mcv: { specimen: WHOLE, meaning: 'The average size of red cells.', limits: 'A clue for a clinician, not an answer.' },
  mch: { specimen: WHOLE, meaning: 'The average haemoglobin in each red cell.', limits: 'A clue for a clinician, not an answer.' },
  mchc: { specimen: WHOLE, meaning: 'How concentrated haemoglobin is inside red cells.', limits: 'A clue for a clinician, not an answer.' },
  rdw: { specimen: WHOLE, meaning: 'How much red cells vary in size.', limits: 'A clue for a clinician, not an answer.' },
  plt: { specimen: WHOLE, meaning: 'The number of platelets, the cells that help blood clot.', limits: 'Clumping in the tube can make it read falsely low.' },
  neut: { specimen: WHOLE, meaning: 'The number of neutrophils, one kind of white cell.', limits: 'The count, not the percentage. Runs lower in some healthy people.' },
  lymph: { specimen: WHOLE, meaning: 'The number of lymphocytes, one kind of white cell.', limits: 'The count, not the percentage.' },
  lymphpct: { specimen: WHOLE, meaning: 'Lymphocytes as a share of all white cells.', limits: 'A percentage moves when any other white cell moves.' },
  tsh: { specimen: SERUM, meaning: 'The signal from the pituitary gland that drives the thyroid.', limits: 'Biotin, illness, pregnancy and time of day change it. Ranges differ in pregnancy.' },
  ft4: { specimen: SERUM, meaning: 'The free part of the thyroid hormone T4.', limits: 'Biotin can make it read falsely high. Read with TSH.' },
  ft3: { specimen: SERUM, meaning: 'The free part of the thyroid hormone T3.', limits: 'Biotin can make it read falsely high. Falls with illness and hard dieting.' },
  alt: { specimen: SERUM, meaning: 'An enzyme found mostly in the liver.', limits: 'Hard training can raise it for a week or more.' },
  ast: { specimen: SERUM, meaning: 'An enzyme found in liver and muscle.', limits: 'Hard training raises it, because muscle makes it too.' },
  alp: { specimen: SERUM, meaning: 'An enzyme from liver and bone.', limits: 'Higher in pregnancy and in growing teenagers.' },
  ggt: { specimen: SERUM, meaning: 'A liver enzyme.', limits: 'Some medicines raise it.' },
  bili: { specimen: SERUM, meaning: 'A pigment made when red cells are broken down.', limits: 'Mildly raised in some healthy people, more so after fasting.' },
  albumin: { specimen: SERUM, meaning: 'The main protein in the blood, made by the liver.', limits: 'Changes with hydration and illness.' },
  tprot: { specimen: SERUM, meaning: 'All the protein in the blood.', limits: 'Changes with hydration.' },
  creat: { specimen: SERUM, meaning: 'A waste product from muscle that the kidneys clear.', limits: 'Higher with more muscle, a meat meal or creatine. Not a kidney reading on its own.' },
  egfr: { specimen: SERUM + ' (calculated)', meaning: 'An estimate of kidney filtering worked out from creatinine.', limits: 'An estimate. It reads low in muscular people and is not used in pregnancy.' },
  urea: { specimen: SERUM, meaning: 'A waste product from protein that the kidneys clear.', limits: 'Rises with a high-protein diet and dehydration.' },
  bun: { specimen: SERUM, meaning: 'The nitrogen part of urea, printed by some labs in place of urea.', limits: 'Rises with a high-protein diet and dehydration.' },
  urate: { specimen: SERUM, meaning: 'Uric acid in the blood.', limits: 'Moves with food, alcohol and dehydration.' },
  na: { specimen: SERUM, meaning: 'Sodium in the blood.', limits: 'A far-out value is urgent. Small moves follow hydration.' },
  k: { specimen: SERUM, meaning: 'Potassium in the blood.', limits: 'A slow or shaken sample can read falsely high. A far-out value is urgent.' },
  cl: { specimen: SERUM, meaning: 'Chloride in the blood.', limits: 'Read with sodium and bicarbonate.' },
  bicarb: { specimen: SERUM, meaning: 'Bicarbonate, part of the blood\'s acid balance.', limits: 'Read with the other salts, by a clinician.' },
  ca: { specimen: SERUM, meaning: 'Calcium in the blood.', limits: 'Total calcium follows albumin. A far-out value is urgent.' },
  phos: { specimen: SERUM, meaning: 'Phosphate in the blood.', limits: 'Changes with food and time of day.' },
  crp: { specimen: SERUM, meaning: 'A protein that rises with inflammation.', limits: 'Rises with any infection or injury. Repeat when well.' },
  hscrp: { specimen: SERUM, meaning: 'The same protein as CRP, measured at low levels.', limits: 'Rises with any infection, injury or hard session. Repeat when well.' },
  ck: { specimen: SERUM, meaning: 'An enzyme released by working muscle.', limits: 'Hard training raises it for days. A very high value with dark urine or severe pain is urgent care, not coaching.' },
  testo: { specimen: SERUM, meaning: 'All the testosterone in the blood, bound and free.', limits: 'Changes through the day and with illness and sleep. One result is never a diagnosis.' },
  ftesto: { specimen: SERUM, meaning: 'The part of testosterone not bound to protein.', limits: 'Often calculated; methods differ. Kept apart from total testosterone. One result is never a diagnosis.' },
  shbg: { specimen: SERUM, meaning: 'A protein that binds sex hormones.', limits: 'Changes with the pill, thyroid state, weight and pregnancy.' },
  e2: { specimen: SERUM, meaning: 'Oestradiol, the main oestrogen.', limits: 'Changes through the cycle and with contraception, pregnancy and menopause. Needs the cycle day and the lab\'s range for it.' },
  progesterone: { specimen: SERUM, meaning: 'Progesterone in the blood.', limits: 'Changes through the cycle and hour to hour. Needs cycle timing. A home urine strip (PdG) is a different test.' },
  lh: { specimen: SERUM, meaning: 'Luteinising hormone in the blood.', limits: 'Pulses through the day and peaks mid-cycle. A home LH strip is a different test.' },
  fsh: { specimen: SERUM, meaning: 'Follicle-stimulating hormone in the blood.', limits: 'Changes through the cycle and with contraception and menopause.' },
  amh: { specimen: SERUM, meaning: 'Anti-Müllerian hormone, made by small follicles in the ovary.', limits: 'Does not predict fertility or the chance of pregnancy. Methods differ between labs.' },
  prolactin: { specimen: SERUM, meaning: 'Prolactin in the blood.', limits: 'Raised by stress, sleep, exercise, pregnancy and breastfeeding. One result on its own says little.' },
  cortisol: { specimen: SERUM, meaning: 'Cortisol in the blood at the time of the sample.', limits: 'Changes through the day. One value does not measure stress. A saliva or urine cortisol is a different test.' },
  dheas: { specimen: SERUM, meaning: 'A hormone made by the adrenal glands.', limits: 'Falls with age. Read by a clinician with the other hormones.' },
});
export const ACTIONS = Object.freeze(['display only', 'track', 'discuss with a clinician', 'eligible coaching suggestion', 'urgent escalation']);
const QWORD = { fasted: 'fasting state', training: 'hard training in the 7 days before', ill: 'illness in the 2 weeks before', biotin: 'biotin in the 2 days before' };

/** One row of the coverage table for a marker id, worked out from the build. null for an unknown id. */
export function coverageRow(id) {
  const m = B.marker(id), n = NOTES[id]; if (!m || !n) return null;
  const rules = RULES.filter(r => r.markers.includes(id)), rule = rules[0] || null;
  const plan = rules.some(r => !r.privateReview && ['low', 'high'].some(side => !(r.doctorOnly || []).includes(side) && r[side] && Object.values(r[side]).some(a => a.some(x => x.area !== 'nudge'))));
  const urgentLine = !!(m.urgent || m.review) || rules.some(r => r.urgent || r.urgentTimesHigh);
  const ranged = m.typical != null;
  // Exactly one class: the routine action first; a marker whose only action is the urgent line is "urgent escalation".
  const unstated = ['insulin', 'rinsulin'].includes(id); // no fasting state: shown, never read
  const action = plan ? 'eligible coaching suggestion' : rule || (m.hormone && !unstated) ? 'discuss with a clinician' : urgentLine ? 'urgent escalation' : unstated ? 'display only' : 'track';
  const fx = MARKER_EFFECTS[id];
  const context = [fx ? QWORD[fx.q] : '', id === 'hba1c' ? 'red-cell results of the same sample' : '', m.phase ? 'cycle day or phase (women)' : '', m.timed ? 'time of day' : '', REPRO.includes(id) ? 'life stage at collection (women)' : '', 'the lab\'s own range'].filter(Boolean);
  const conv = Object.keys(m.toSI || {}).map(u => `${u} → ${m.units[0]}`), same = Object.entries(m.same || {}).map(([a, b]) => `${a} = ${b}`);
  return { id, name: m.name, group: m.group, specimen: n.specimen, units: [...m.units], conversions: conv, sameAs: same, strict: !!m.strict, context, meaning: n.meaning, limits: n.limits,
    source: `[J] typical range ${ranged ? 'provisional, no source recorded' : 'none kept'}; conversions are arithmetic${fx ? '; sample question: docs/clinical-review/bloods.md §8' : ''}`,
    review: rule ? (ruleApproved(rule.id) ? `rule ${rule.id}: reviewed` : `rule ${rule.id}: not reviewed`) : 'no rule',
    trend: ['insulin', 'rinsulin', 'rglucose'].includes(id) ? 'own series only; never mixed with the fasting marker' : m.phase ? 'own series; compare the same cycle phase only' : m.timed ? 'own series; compare the same time of day only' : 'own series, in the stored unit',
    urgent: urgentLine, action };
}
export const coverageRows = () => B.MARKERS.map(m => coverageRow(m.id));

/* ---------- Ready for the member's screen, NOT wired in (five-star roadmap, Longevity gap 1, 25 Dec 2026) ---------- */
// The roadmap asked for these notes beside each result and in the report. They are NOT shown, on purpose: this file is
// kept off the phone (tests/sw.test.mjs NOT_SHIPPED, female brief, 23 Dec 2026) because the wording is [J] and still
// waits for clinical review (docs/clinical-review/bloods.md). No shipped file may import it, and none does.
// What is here is only the pure text shaping, so that wiring it in is a small, reviewable step once a named clinician
// has reviewed the notes and QK says so: the steps are listed in docs/roadmap/longevity.md ("Still missing", item 1).
// The two sentences are about the TEST, never about the member's value: no "low", "high", cause, condition or number.
export const NOTE_HEAD = 'About this test';
export const NOTE_CAVEAT = 'General information about the test, not a reading of your result. A clinician has not yet reviewed this wording.';
/** The note for one marker id: { meaning, limits }, or null when there is none. */
export function noteFor(id) { const n = NOTES[id]; return n && n.meaning ? { meaning: n.meaning, limits: n.limits || '' } : null; }
const escN = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** The note as a small block for a result's detail ('' when there is no note). */
export function noteHTML(id) {
  const n = noteFor(id); if (!n) return '';
  return `<div class="bd-note stack" data-bdnote="${escN(id)}" style="gap:2px"><span class="eyebrow">${escN(NOTE_HEAD)}</span>
    <span class="small" data-bdnote-meaning>${escN(n.meaning)}</span>${n.limits ? `<span class="small" data-bdnote-limits>Keep in mind: ${escN(n.limits)}</span>` : ''}
    <span class="muted small" data-bdnote-caveat>${escN(NOTE_CAVEAT)}</span></div>`;
}
/** One plain line for the report and its PDF: "What it measures: … Keep in mind: …" (null when there is no note). */
export function noteLine(id) { const n = noteFor(id); return n ? `What it measures: ${n.meaning}${n.limits ? ` Keep in mind: ${n.limits}` : ''}` : null; }
