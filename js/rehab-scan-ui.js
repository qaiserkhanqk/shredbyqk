// Screens for the scan-report tick-list (rules: js/rehab-scan-rules.js; storage: js/rehab-imaging.js).
// The tick-list lives inside the scan-report fold. Ticks are always saved with the report, for the clinician to see.
// They change the programme only when the scanRules flag is on (off until QK and the physio sign the form), and then
// only in the cautious direction.

import { ROWS, ROW, decide, signedOff } from './rehab-scan-rules.js';
import { markReviewed, setTicks, imagingLine } from './rehab-imaging.js';
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026)

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ASK_LABEL = { bone: 'Which bone?', site: 'Where?', status: 'What did they say?', limb: 'Arm or leg?', grade: 'How bad?', where: 'Where?', which: 'Which one?', op: 'Which operation?', opDate: 'Date of the operation', kind: 'Which kind?', locking: 'Can the knee straighten?', limb2: '', cord: 'Does the report mention the spinal cord?', weeks: 'For how many weeks?' };

/** The tick-list for the fold. ids: `${pre}T_<row>` and `${pre}T_<row>_<detail>`. */
export function tickListHtml(pre = 'im', ticks = {}) {
  const detail = (r, k, spec) => {
    const id = `${pre}T_${r.id}_${k}`, v = ticks[r.id]?.[k] ?? '';
    const label = k === 'limb' && r.id === 'disc' ? 'Pain down an arm or leg?' : ASK_LABEL[k] || k;
    if (spec === 'date') return `<label class="field small">${esc(label)}<input type="date" id="${id}" value="${esc(v)}" max="${localDay()}"></label>`;
    if (spec === 'number') return `<label class="field small">${esc(label)}<input type="number" id="${id}" min="1" max="52" inputmode="numeric" value="${esc(v)}"></label>`;
    return `<label class="field small">${esc(label)}<select id="${id}"><option value="">Choose…</option>${spec.map(([o, l]) => `<option value="${o}"${o === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  };
  return `<fieldset class="stack" id="${pre}Ticks" style="border:0;padding:0;margin:0"><legend class="small"><b>What did the report or your doctor say?</b> <span class="muted">Tick all that apply.</span></legend>
    ${ROWS.map(r => `<div class="scan-tick"><label class="field small" style="display:flex;flex-direction:row;gap:8px;align-items:flex-start"><input type="checkbox" id="${pre}T_${r.id}" data-tick="${r.id}" style="width:auto;margin-top:3px"${ticks[r.id] ? ' checked' : ''}><span>${esc(r.label)}</span></label>
      ${r.ask ? `<div class="stack" data-tickmore="${r.id}" style="margin:0 0 6px 26px"${ticks[r.id] ? '' : ' hidden'}>${Object.entries(r.ask).map(([k, spec]) => detail(r, k, spec)).join('')}</div>` : ''}</div>`).join('')}
  </fieldset>`;
}

/** Show a row's questions when it is ticked. */
export function bindTickList(root, pre = 'im') {
  root.querySelectorAll(`#${pre}Ticks [data-tick]`).forEach(cb => cb.addEventListener('change', () => {
    const more = root.querySelector(`#${pre}Ticks [data-tickmore="${cb.dataset.tick}"]`); if (more) more.hidden = !cb.checked;
  }));
}

/** Read the ticks. A row ticked with a question left blank keeps the blank: the rules read a blank as the most protected answer. */
export function readTicks(root, pre = 'im') {
  const out = {};
  root.querySelectorAll(`#${pre}Ticks [data-tick]`).forEach(cb => {
    if (!cb.checked) return;
    const r = ROW[cb.dataset.tick], d = {};
    for (const k of Object.keys(r.ask || {})) { const v = root.querySelector(`#${pre}T_${r.id}_${k}`)?.value; if (v) d[k] = v; }
    out[r.id] = d;
  });
  return out;
}

const LEVEL_WORD = { urgent: 'See a doctor soon', assess: 'See a physio or doctor first', emergency: 'Get help now' };

/** The dashboard notice when rules apply. dec from decide(). Empty when nothing applies. */
export function noticeHtml(dec, { phases = 0 } = {}) {
  if (!dec) return '';
  const draft = signedOff() ? '' : '<span class="muted small">Draft rules for testing: not yet signed off by QK and the physio.</span>';
  if (dec.stop) return `<div class="alert urgent" id="scanStop"><b>${esc(LEVEL_WORD[dec.stop.level] || 'See a physio or doctor first')}</b><span class="small">${esc(dec.stop.why)} The exercises are hidden until a clinician reads your report.</span>${draft}</div>`;
  const bits = [];
  if (dec.cap != null && dec.cap < phases - 1) bits.push(`You stay in phase ${dec.cap + 1} or below for now. ${esc(dec.capWhy)}`);
  dec.blockWhy.forEach(w => bits.push(esc(w)));
  dec.notes.forEach(n => bits.push(esc(n)));
  if (!bits.length) return '';
  return `<div class="alert" id="scanHold"><b>From your scan report</b>${bits.map(b => `<span class="small">${b}</span>`).join('')}
    <details class="fold"><summary class="small">Stop and see a doctor if…</summary><ul class="small" style="margin:6px 0 0 18px;padding:0">${dec.refer.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>${draft}</div>`;
}

/** Clinician mode: each scan report with what was ticked, and "Mark as read". */
export function clinicianBlockHtml(items, fmt) {
  if (!items?.length) return '';
  return `<div class="cl-block" id="clScan"><b class="small">Scan reports</b><span class="muted small">Read the report with the patient, then mark it as read. Marking it read never moves the programme on.</span>
    ${items.map(x => { const l = imagingLine(x, fmt), t = Object.keys(x.ticks || {}).map(id => ROW[id]?.label).filter(Boolean);
      return `<div class="row" style="align-items:flex-start"><div><b class="small">${esc(l.title)}</b><br><span class="small">${esc(l.status)}</span><br><span class="muted small">${esc(l.words)}</span>${t.length ? `<br><span class="muted small">Ticked: ${esc(t.join('; '))}</span>` : ''}</div></div>
      ${x.status === 'reviewed' ? '' : `<label class="field small">Note (optional)<input id="clScanNote_${x.id}" maxlength="600"></label>
      <label class="field small" style="display:flex;flex-direction:row;gap:8px;align-items:flex-start"><input type="checkbox" id="clScanClear_${x.id}" style="width:auto;margin-top:3px"><span>I have read it. Lift the holds that wait for a clinician. Time limits and the doctor's own instructions stay.</span></label>
      <button class="ghost" type="button" data-clscan="${x.id}">Mark as read</button>`}`; }).join('')}</div>`;
}

/** Bind "Mark as read". who = { name, role } from clinician mode. Logs a programme note through note(). */
export function bindClinicianBlock(root, { S, persist, who, note = () => {}, done = () => {}, fail = () => {} }) {
  root.querySelectorAll('[data-clscan]').forEach(b => b.onclick = () => {
    const id = b.dataset.clscan, list = S.rehab.imaging || [], i = list.findIndex(x => x.id === id); if (i < 0) return;
    const clears = !!root.querySelector(`#clScanClear_${id}`)?.checked;
    const r = markReviewed(list[i], { ...who, note: root.querySelector(`#clScanNote_${id}`)?.value || '', clears });
    if (r.error) return fail(r.error);
    list[i] = r.item; S.rehab.imaging = list;
    note(`${who.name} (${who.role}) marked a scan report as read${clears ? ' and lifted the holds that waited for a clinician' : ''}.`);
    persist(); done('Report marked as read.');
  });
}

/** For the tests and the review form: what the rules decide for a set of reports, now. */
export const decideFor = (items, phase, now) => decide(items, { phase, now });
export { setTicks };
