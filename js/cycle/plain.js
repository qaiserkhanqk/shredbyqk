// The Cycle pages, short and without explanations (QK, 1 Jan 2027: "the inner pages of the cycle logging... simple and no
// explanations", "the page is way too long"). Display only: nothing is taken out of the page, so saving, consent and the
// checks read it as before. Never hidden: a card or line that sends her to a doctor, "not contraception", a late period's
// next step, consent and permissions.
const DOCTOR = /\b(doctor|midwife|nurse|emergency|urgent)\b/i;
/** Cards that only explain. */
export const EXPLAINS = ['#cyGlance', '#cyPhase', '#cyLearning', '#cyLearn_parts', '#cyLearn_usual', '#cyLearn_fertile', '#cyLearn_feel', '#cyLearn_train'];
/** Lines inside cards she uses. */
export const LINES = ['#cyOutside', '#cyEstimate > p.muted', '#cyEstimate > details', '#cyLive', '#cyFertileWhy', '#cyCalendar > p.cy-tip', '#cyImpactHelp', '#cyNight > p', '#cyLog > p.muted', '#cyLog > [data-act=goTop]', '#cyComfort .list p:not(:has(b))', '#cyComfort > p.muted', '#cyComfort > details'];
const hide = (el, on = true) => el.toggleAttribute('data-plain', on);
export function plain(root, open = []) {
  shortLog(root, open);
  for (const q of EXPLAINS) { const el = root.querySelector(q); if (el) hide(el, /^#cyLearn_/.test(q) || !DOCTOR.test(el.textContent)); } // the "see a doctor" list is a card of its own and always shows
  for (const q of LINES) for (const el of root.querySelectorAll(q)) hide(el, el.tagName === 'DETAILS' || !DOCTOR.test(el.textContent));
  const grid = root.querySelector('#cyGrid'); if (grid && grid.children.length < 3) hide(grid); // nothing logged yet
  const band = root.querySelector('#cyWearable'); if (band && /off/.test(band.querySelector('.eyebrow')?.textContent || '') && /demo device/.test(band.textContent)) hide(band); // a made-up device is not for members
}
/** The log, short: the date, symptoms, flow, Save. The rest (period start and end, the day's impact, tests, unwell, travel)
 *  is the same boxes under one row. */
function shortLog(root, open) {
  const log = root.querySelector('#cyLog'), save = log?.querySelector(':scope > [data-act=saveDay]'); if (!save) return;
  const flow = log.querySelector('#cyFlowRow'), pick = log.querySelector('#cyPick'), more = document.createElement('details');
  more.className = 'fold'; more.id = 'cyLogMore'; more.open = open.includes('cyLogMore'); more.innerHTML = '<summary class="small">More</summary><div class="stack"></div>';
  const rest = [...log.children].filter(e => e.matches('.btn-row, #cyImpactRow, #cyNight') || e.querySelector(':scope > #cyLh'));
  more.lastChild.append(...rest); save.before(flow, more);
  const likely = log.querySelector('#cyLikely'); if (likely) likely.setAttribute('data-plain', ''); // the same answers sit right below it
  for (const [id, sym] of [['cyPainImpact', 'pain'], ['cyKeepFluids', 'nausea']]) { const a = log.querySelector('#' + id)?.closest('label'), b = log.querySelector(`[data-sym=${sym}]`)?.closest('label'); if (a && b) b.after(a); } // each question under its own symptom
  if (pick && !log.querySelector('[data-sym]')) pick.open = true;
}
/** "Does it get in the way of your day?" is asked only once there is something to ask about. Called whenever an answer changes. */
export function askWhenNeeded(root) {
  const v = q => root.querySelector(q)?.value || '', on = { cyFlowImpact: !!v('#cyFlow'), cyPainImpact: !['', 'none'].includes(v('#cyLog [data-sym=pain]')), cyKeepFluids: !['', 'none'].includes(v('#cyLog [data-sym=nausea]')) };
  for (const [id, show] of Object.entries(on)) { const sel = root.querySelector('#' + id), label = sel?.closest('label'); if (!label) continue; const away = !show && !sel.value; label.toggleAttribute('data-plain', away); if (label.nextElementSibling?.classList.contains('cy-picks')) label.nextElementSibling.toggleAttribute('data-plain', away); }
}
/** Logging is a page of its own: only the log shows until she saves or goes back. */
export const logPage = (root, on) => { root.classList.toggle('cy-logpage', !!on); };
