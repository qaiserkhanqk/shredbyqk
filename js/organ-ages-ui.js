// The Organs screen with ages (31 Dec 2026). Drawn in place of js/organ-list-ui.js organsHTML only when js/lg-flags.js
// organAges is on and the member is an adult. Only the heart shows an age (QK, 31 Dec 2026: "show only age for heart"); every other
// organ is the same fold as before. LDL stays under Arteries, away from the heart age, because the age does not use it. Rules: js/organ-ages.js. Writes nothing.
import { heartAge, AGE_MIN, AGE_MAX } from './organ-ages.js';
import { ORGANS, organResults } from './organ-results.js';
import { organFold } from './organ-list-ui.js';
import { fmtDay } from './fit-ui-parts.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p = s => `<p class="small" style="margin:0">${s}</p>`;
const WHY = { 'under-18': 'For adults only.', pregnancy: 'Not shown in pregnancy.', postpartum: 'Not shown soon after a birth.', 'heart-disease': 'Not for people with a heart condition. Your doctor knows your heart best.', 'age-range': `Only for ages ${AGE_MIN} to ${AGE_MAX}.`, 'acute-illness': 'Come back when you feel well again.', 'urgent-result': 'See the message at the top first.' };
const HELPS = { smoker: ['Smoking', 'Stopping helps your heart.'], bp: ['Blood pressure', 'Regular activity and less salt help.'], weight: ['Weight for your height', 'Your training and food plan help. Muscle counts here too.'], diabetes: ['Diabetes', 'Keep up your regular checks.'] };
const NEED = { bp: ['Blood pressure', 'data-lg4="met" data-lg4open="#lg4Sys"'], treated: ['Blood pressure medicine: yes or no', 'data-lg4="met" data-lg4open="#lg4T_bp"'], height: ['Height', 'data-go="me" data-scrollto="#pHeight"'], weight: ['Weight', 'data-go="food" data-scrollto="#wkKg"'], health: ['Health conditions', 'data-go="me" data-scrollto="#hpCard"'], sex: ['Sex', 'data-go="me" data-scrollto="#pSex"'], age: ['Age', 'data-go="me" data-scrollto="#pAge"'] }; // each opens where it is typed in

const heartMark = r => (r.status !== 'ready' ? (r.status === 'partial' ? 'Add details' : 'Not shown') : r.detail.show === 'older' ? `about ${r.value}` : r.detail.show === 'over' ? `over ${AGE_MAX}` : 'Not older than you');
function heartBody(r, i) {
  if (r.status === 'partial') {
    const m = r.detail.missing, both = !(i.heightCm > 0) === !(i.weightKg > 0); // both missing, or both there but one looks mistyped
    const all = m.flatMap(k => (k === 'body' ? (both ? ['height', 'weight'] : i.heightCm > 0 ? ['weight'] : ['height']) : k === 'treated' && m.includes('bp') ? [] : [k])), next = all.slice(0, 2), rows = next.filter(k => NEED[k]); // two at a time; the medicine question is on the blood pressure form
    return `${p(r.detail.oldBp ? 'Your blood pressure needs a new reading.' : all.length > 2 ? 'To see its age, start with:' : 'To see its age, add:')}
      ${rows.length ? `<div class="btn-row">${rows.map(k => `<button type="button" class="ghost" ${NEED[k][1]}>${NEED[k][0]}</button>`).join('')}</div>` : ''}
      ${next.includes('smoker') ? `<fieldset class="stack" style="border:0;padding:0;margin:0"><legend class="small" style="margin-bottom:8px">Do you smoke?</legend><div class="btn-row"><button type="button" class="ghost" data-lgsmoke="yes">Yes</button><button type="button" class="ghost" data-lgsmoke="no">No</button></div></fieldset>` : ''}`;
  }
  if (r.status !== 'ready') return p(WHY[r.reason] || 'Not shown.');
  const again = `<button type="button" class="linkbtn" data-lgsmoke="ask">${i.smoker ? 'You smoke. Change' : 'You do not smoke. Change'}</button>`;
  return (r.detail.ups.length ? `${p('<b>What raises it</b>')}<ul class="small" style="margin:0;padding-inline-start:18px;display:grid;gap:8px">${r.detail.ups.map(k => `<li><b>${HELPS[k][0]}</b><br><span>${HELPS[k][1]}</span></li>`).join('')}</ul>` : p('Nothing you saved is raising it.')) + again;
}
const report = x => `<div data-provider-age="${esc(x.organ)}"><span class="small">From your report</span><br><b class="num">${esc(x.value)}</b><br><span class="muted small">${esc(x.provider)} · ${esc(x.method)} · ${esc(fmtDay(x.date))}</span></div>`;

/** i: js/lg-model.js heartInputs. reports: js/organ-ages.js providerAge rows (none while js/specialist.js is shut). */
export function organAgesHTML(S, i, { now = Date.now(), open = null, reports = [] } = {}) {
  const heart = heartAge(i), ready = heart.status === 'ready', from = id => reports.filter(r => r?.organ === id).map(report).join('');
  const heartFold = o => `<details class="fold" data-organ="heart"${open === 'heart' ? ' open' : ''}><summary><span>${esc(o.name)}</span> <span class="${ready ? 'num' : 'muted small'}" style="margin-inline-start:auto">${heartMark(heart)}</span></summary><div class="stack">${heartBody(heart, i)}${from('heart')}</div></details>`;
  return `<h2 class="display h2">Organs</h2>
    ${i.urgent ? `<div class="alert urgent" role="alert"><b>${i.urgent === 'symptom' ? 'Your symptom needs attention first' : 'A result needs attention first'}</b><span class="small">Your heart age is not shown while this is open.</span></div><button type="button" class="cta" ${i.urgent === 'bp' ? 'data-lg4act="bp"' : i.urgent === 'symptom' ? 'data-go="help"' : 'data-go="bloods"'}>See what to do</button>` : ''}
    ${ready ? `<p style="margin:0">You are <b class="num">${i.age}</b></p>` : ''}
    ${ORGANS.map(x => { const o = organResults(x.id, S, { now }); return !o ? '' : x.id === 'heart' ? heartFold(o) : organFold(o, { open: open === o.id, extra: from(o.id) }); }).join('')}
    <button type="button" class="linkbtn" data-go="bloods">Open blood results</button>
    <p class="muted small" style="margin:0">Heart age is an estimate. Nothing here is a check of an organ.</p>`;
}
