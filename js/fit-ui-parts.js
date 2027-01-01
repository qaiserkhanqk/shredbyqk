// The Fitness Age question, result and list of checks, drawn the same way on both screens that offer it: the private
// Longevity panel (js/lg-ui.js) and the Fitness Age screen (js/fitage-ui.js). 26 Dec 2026, Longevity brief section 02.
// Drawing and reading the form only: the rule is js/lg-core.js, the records are js/lg-history.js.
import * as L from './lg-core.js';
import { VO2_SEE } from './longevity.js';
import { launchFlag } from './launch-flags.js';
import { fitDirection, WORDS } from './fitage-direction.js';
import { weakestPart } from './fitnessage.js';
import { safetyHold } from './activity-gate.js';
import { healthFlagsOf } from './health-profile.js';
import { birthNow } from './lifestage.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtDay = iso => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'an unknown date');

/** p: the id prefix of this screen. a: an answer already given to THIS question (never an old Yes or No). */
export function questionHTML(p, a = null) {
  const v = a || {}, exact = ['modDays', 'modMinPerDay', 'vigDays', 'vigMinPerDay'].some(k => v[k] != null), pick = v.pick || (exact ? 'unsure' : null);
  const num = (id, label, x, max) => `<label class="field">${label}<input id="${p}${id}" type="number" inputmode="numeric" min="0" max="${max}" value="${x ?? ''}"></label>`;
  return `<fieldset class="lg4-fs fq" id="${p}Q"><legend class="small">In a usual week over the past year, which fits you?</legend>
    ${L.FIT_CHOICES.map(c => `<label class="fq-opt"><input type="radio" name="${p}Pick" value="${c.id}"${pick === c.id ? ' checked' : ''}><span><b>${esc(c.label)}</b><span class="small muted">${esc(c.sub)}</span></span></label>`).join('')}
    <div class="grid2" id="${p}Exact"${pick === 'unsure' ? '' : ' hidden'}>
      ${num('Md', 'Days with 30+ min moderate activity', v.modDays, 7)}${num('Mm', 'Minutes on each of those days', v.modMinPerDay, 1440)}
      ${num('Vd', 'Days with 20+ min hard activity', v.vigDays, 7)}${num('Vm', 'Minutes on each of those days', v.vigMinPerDay, 1440)}
      <p class="small muted fq-wide" style="margin:0">Put 0 if you have no such days. If you cannot say, leave it blank: no estimate is made from a guess.</p></div></fieldset>`;
}
/** The rollback switch (js/launch-flags.js longevityHistory). Off: everything saved is still shown, nothing can be added. */
export const canSave = () => launchFlag('longevityHistory');
export const READ_ONLY = 'Adding and changing checks is paused for now. Your saved checks are safe and shown below.';
export const questionChanged = (root, p) => { const x = root.querySelector(`#${p}Exact`); if (x) x.hidden = root.querySelector(`input[name="${p}Pick"]:checked`)?.value !== 'unsure'; };
export function readQuestion(root, p) {
  const pick = root.querySelector(`input[name="${p}Pick"]:checked`)?.value || null; if (!pick) return null;
  const a = { q: L.FIT_Q, window: L.FIT_WINDOW, pick }; if (pick !== 'unsure') return a;
  const n = id => { const v = root.querySelector(`#${p}${id}`)?.value; return v === '' || v == null ? null : +v; };
  return { ...a, modDays: n('Md'), modMinPerDay: n('Mm'), vigDays: n('Vd'), vigMinPerDay: n('Vm') };
}
const WHY = { blank: 'Choose the answer that fits a usual week.', unsure: 'Add your usual days and minutes, or leave this for another day.', days: 'Days must be a whole number from 0 to 7.', minutes: 'Check the minutes for one day.',
  inconsistent: 'The days and minutes do not match each other. Please check them.', window: 'This question is about a usual week over the past year.' };
/** What is still needed before a check can be saved, as one plain sentence; null when it is ready. */
export function problem(i, { pregnant = false, postpartum = false } = {}) {
  if (postpartum && !pregnant) return 'This estimate is not used in the months after a birth.'; // waist and resting pulse are still changing [J] (29 Dec 2026)
  if (pregnant) return 'This estimate is not used during pregnancy.';
  if (i.sex !== 'male' && i.sex !== 'female') return 'Add your sex under Me, Profile first. The study has one equation for men and one for women.';
  if (!Number.isInteger(i.age) || i.age < 1 || i.age > 120) return 'Add your age in whole years.';
  if (i.age < L.FIT_AGE_MIN) return 'This estimate is for adults aged 20 and over.';
  if (!(i.waistCm >= 50 && i.waistCm <= 200)) return 'Add your waist in centimetres, measured with a tape at the navel.';
  if (!(i.rhr >= 30 && i.rhr <= 130)) return 'Add your resting pulse, counted after sitting quietly for 5 minutes.';
  const a = L.activityAnswer(i.activity); return a.pa === null ? WHY[a.why] || WHY.blank : null;
}

export const bandText = b => (!b ? '—' : b.kind === 'above-highest' ? 'Fitter than 20–29' : b.kind === 'below-lowest' ? 'Below 70+' : b.bands.join(' / '));
/* One next step under the result (31 Dec 2026). go: a screen of the app. at: a box on this same page. No step promises a
 * lower age or a date. */
const STEP = {
  activity: { line: 'Weekly activity is your weakest part. Plan your training week.', cta: 'Open Training', go: 'train' },
  rhr: { line: 'Resting pulse is your weakest part. Add some easy cardio.', cta: 'Open Training', go: 'train' },
  keep: { line: 'No weak part here. Keep your training going.', cta: 'Open Training', go: 'train' },
  plain: { line: 'Keep your training going.', cta: 'Open Training', go: 'train' }, // the waist is not named to this member, and nothing untrue is said
  waist: { line: 'Waist is your weakest part. Start with your food plan.', cta: 'Open Nutrition', go: 'food' },
  recheck: { line: 'High resting pulse. Measure again. Still 100 or more? See a doctor.', cta: 'Measure again', at: 'rhr' },
  'need-activity': { line: 'Next: answer the question about your usual week.', cta: 'Answer it', at: 'activity' },
  'need-rhr': { line: 'Next: measure your resting pulse, sitting quietly.', cta: 'Add my pulse', at: 'rhr' },
  'need-waist': { line: 'Next: measure your waist with a tape.', cta: 'Add my waist', at: 'waist' },
  'need-you': { line: 'Next: add your age and sex to your profile.', cta: 'Open Me', go: 'progress' },
  rehab: { line: 'Follow your rehab plan first. This can wait.', cta: 'Open rehab', go: 'rehab' },
};
const TRAINS = ['activity', 'rhr', 'keep', 'plain'];
/** c: currentFit(). gate: today's activity decision (js/activity-gate.js); no answer from it is a hold.
 *  Returns { id, line, cta?, go?, at? }, or null when there is no result to follow. */
export function fitStep(S, c, gate) {
  const r = c?.result, i = c?.record?.inputs, old = r?.status === 'previous', part = r?.status === 'partial' && !!c.record;
  if (!old && !part && !(r?.status === 'ready' && i)) return null;
  if (safetyHold(gate)) return { id: 'wait', line: 'Safety comes first today. This result will wait.' };
  if (birthNow(S)) return { id: 'wait', line: 'No rush today. This result will wait.' }; // the estimate itself is not used after a birth
  const noWaist = (S?.prefs?.mutedTopics || []).includes('weight') || [...healthFlagsOf(S)].some(f => /eating|anorex|bulimi/i.test(f)); // as js/foodboard.js weightOn
  const miss = part ? r.coverage.missing : [];
  const id = old || miss.includes('activity') ? 'need-activity' : miss.includes('rhr') ? 'need-rhr' : miss.includes('waist') && !noWaist ? 'need-waist' : miss.includes('waist') ? 'plain' : miss.length ? 'need-you'
    : weakestPart({ ...i, sex: r.detail.sexReference, active: r.detail.pa === 1 }, { noWaist }) || (noWaist ? 'plain' : 'keep');
  if (TRAINS.includes(id)) {
    if (!gate.exercise) return { id: 'wait', line: 'No rush today. This result will wait.' }; // a rest, a pause or a finished plan
    if (gate.reasons.includes('rehab')) return { id: 'rehab', ...STEP.rehab };
  }
  return STEP[id].at && !canSave() ? null : { id, ...STEP[id] };
}
const stepHTML = s => `<div class="stack" style="gap:8px" data-fitnext="${s.id}"><p class="small" style="margin:0">${esc(s.line)}</p>${s.cta ? `<button type="button" class="ghost" ${s.go ? `data-go="${s.go}"` : `data-fitstep="${s.at}"`}>${esc(s.cta)}</button>` : ''}</div>`;
/** The result in words. c is currentFit(). Never a whole-year age. step: fitStep(), drawn in place of a line that said the
 *  age group a second time. */
export function resultHTML(c, step = null) {
  const r = c.result;
  if (r.status === 'ready') {
    const d = r.detail, rec = c.record, dir = fitDirection(c); // one word, from this member's own earlier checks
    return `<p class="fq-res"><b data-fitband>${esc(bandText(d.band))}</b> <span class="small muted">${d.band ? 'age group · ' : ''}estimate, ${esc(fmtDay(rec?.day))}</span>${dir ? `<br><span class="fq-dir" data-fitdir="${dir}">${esc(WORDS[dir])}</span>` : ''}</p>
      ${step && d.band ? '' : `<p class="small" style="margin:0" data-fitline>${esc(d.band ? `${d.band.label}.` : 'Age comparison not available over 90.')}</p>`}${step ? stepHTML(step) : ''}`;
  }
  if (r.status === 'previous') return `<p class="fq-res"><b>Previous estimate saved</b> <span class="small muted">${esc(fmtDay(c.previous.day))}</span></p>
    <p class="small" style="margin:0">${step ? 'It used an older activity question, so it is kept but not shown as your result today.' : 'It used an older activity question, so it is kept but not shown as your result today. Answer the question below to update it.'}</p>${step ? stepHTML(step) : ''}`;
  if (r.status === 'partial' && step) return stepHTML(step);
  if (r.status === 'conflict') return `<p class="fq-res"><b>Two different results for ${esc(fmtDay(r.sampleDate))}</b></p><p class="small" style="margin:0">Both are kept. Delete the wrong one under Your checks to see a comparison.</p>`;
  if (r.status === 'ineligible') return `<p class="small" style="margin:0">${r.reason === 'pregnancy' ? 'This estimate is not used during pregnancy. Your saved checks are kept.' : 'This estimate is for adults aged 20 and over.'}</p>`;
  return '';
}
/** Your checks: every dated record, newest first, with Correct and Delete. asking: the id waiting for a second tap. */
export function checksHTML(c, { asking = null, open = false, edit = canSave() } = {}) {
  if (!c.history.length) return '';
  return `<details class="fold" data-fitchecks${open || c.conflict || asking ? ' open' : ''}><summary>Your checks (${c.history.length})</summary><ul class="fq-list">${[...c.history].reverse().map(r => {
    const old = r.result.status === 'previous', b = r.result.detail?.band, day = fmtDay(r.day);
    const what = r.result.status === 'ready' ? `${bandText(b)}${b ? ' age group' : ''}` : old ? 'Previous estimate, older activity question' : 'Not complete';
    return `<li data-fitrec="${esc(r.id)}"><span><b>${esc(day)}</b><br><span class="small">${esc(what)}${r.rev > 1 ? ' · corrected' : ''}</span></span><span class="fq-btns">${!edit ? '' : asking === r.id
      ? `<button type="button" class="ghost danger" data-fitdel2="${esc(r.id)}">Delete for good</button><button type="button" class="ghost" data-fitkeep="1">Keep</button>`
      : `<button type="button" class="linkbtn" data-fitedit="${esc(r.id)}" aria-label="Correct the check from ${esc(day)}">Correct</button><button type="button" class="linkbtn" data-fitdel="${esc(r.id)}" aria-label="Delete the check from ${esc(day)}">Delete</button>`}</span></li>`;
  }).join('')}</ul></details>`;
}
/** How it works, for both screens. */
export const methodHTML = sex => `<details class="fold" data-fitmethod><summary>How it works</summary>
  <p class="small">Your answers give an estimated aerobic fitness. We compare it with the average of healthy adults of your sex in Norway, and show the nearest age group. It is not your biological age, and it does not clear you for exercise.</p>
  <p class="small">The study sorted people by how often they were active as well as for how long. So 4 days of 40 minutes and 5 days of 32 minutes are the same 160 minutes, but are sorted differently. That is how this one sum works. It does not mean a fifth day would make you younger, or that four days is unhealthy.</p>
  ${VO2_SEE[sex] ? `<p class="small">A lab test could differ from this estimate by about ${VO2_SEE[sex].toFixed(1)} mL/kg/min either way, and by more for some people.</p>` : ''}
  <p class="small muted" data-srcs>Equation and activity rule: Nauman 2017, Mayo Clinic Proceedings (PMID 27866655), adults 30 to 74. Group averages: Loe 2013, PLoS One (PMID 23691196), 3,816 adults aged 20 to 90. Showing the nearest group is our own convention.</p></details>`;
