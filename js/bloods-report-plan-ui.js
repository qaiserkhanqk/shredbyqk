// "Your plan from this report" on the Bloods page (js/bloods-report-plan.js has the rules and sources).
// One card. Each result outside its lab range folds open to the four levers, the doctor line and the re-test date.
// Short by design: why and source sit behind one fold per result. Nothing here changes the plan.
import { reportPlan, LEVERS, NOT_DIAGNOSIS, leverCounts } from './bloods-report-plan.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STATUS = { plan: 'In your plan', note: 'Idea to discuss', ask: 'Ask first' };
const KIND = { urgent: 'see a doctor soon', doctor: 'for your doctor', plan: null };

function itemHTML(i, open) {
  const n = LEVERS.reduce((s, l) => s + i.levers[l.id].length, 0);
  const levers = LEVERS.filter(l => i.levers[l.id].length).map(l => `<div class="brp-lever" data-brplever="${l.id}"><span class="eyebrow">${esc(l.label)}</span>
      <ul class="bp-list">${i.levers[l.id].map(x => `<li class="small" data-brpaction="${esc(x.id)}" data-brpstatus="${x.status}"><b>${esc(x.text)}</b> <span class="brp-chip ${x.status}">${STATUS[x.status]}</span>${x.ask ? `<br><span class="small">${esc(x.ask)}</span>` : ''}</li>`).join('')}</ul></div>`).join('');
  const why = LEVERS.flatMap(l => i.levers[l.id]).map(x => `<li class="small"><b>${esc(x.text)}.</b> ${esc(x.why)} <span class="muted">${x.basis === 'J' ? 'Judgement: ' : 'Research: '}${esc(x.source)}</span></li>`).join('');
  const src = [i.sources.range && `Range: ${i.sources.range.text}`, i.sources.urgent && `Doctor line: ${i.sources.urgent.text}`, i.sources.note].filter(Boolean).map(t => `<li class="small muted">${esc(t)}</li>`).join('');
  return `<details class="brp-item" data-brprule="${esc(i.rule)}" data-brpkind="${i.kind}"${open ? ' open' : ''}>
    <summary><b>${esc(i.name)}</b> <span class="muted small">${esc(KIND[i.kind] || `${n} idea${n === 1 ? '' : 's'}`)}</span></summary>
    <p class="small" style="margin:6px 0 0">${esc(i.result)}</p>
    ${i.doctor.map(d => `<p class="small${i.kind === 'urgent' ? ' bp-urgent' : ''}" style="margin:4px 0 0" data-brpdoctor>${esc(d)}</p>`).join('')}
    ${i.cautions.map(c => `<p class="small" style="margin:4px 0 0" data-brpcaution>${esc(c)}</p>`).join('')}
    ${levers}
    <p class="small" style="margin:6px 0 0" data-brpretest>${esc(i.retest.text)}</p>
    ${n ? `<p class="muted small" style="margin:2px 0 0" data-brpreview>${esc(i.review.text)}</p>` : ''}
    ${why || src ? `<details class="more-list"><summary>Why and sources</summary><ul class="bp-list">${why}${src}</ul></details>` : ''}
  </details>`;
}

/** The card, or '' when there is nothing outside a lab range and nothing waiting. */
export function reportPlanHTML(S, now = Date.now()) {
  const P = reportPlan(S, now); if (P.empty) return '';
  const c = leverCounts(P), ideas = LEVERS.filter(l => c[l.id]).map(l => `${l.label.toLowerCase()} ${c[l.id]}`).join(' · ');
  const hasIdeas = P.items.some(i => i.kind === 'plan');
  return `<div class="card stack brp" id="brpPlan" style="gap:8px"><span class="eyebrow">From your report${P.reportDate ? ` · ${esc(P.reportDate)}` : ''}</span>
    <b>Your plan from this report</b>
    ${ideas ? `<p class="small" style="margin:0" id="brpCounts">${esc(ideas)}</p>` : ''}
    ${hasIdeas && !P.allReviewed ? `<p class="small" style="margin:0" id="brpReview">${esc(P.reviewLine)}</p>` : ''}
    ${P.hold ? '<p class="small bp-urgent" style="margin:0" id="brpHold">No increase in training until a doctor has seen your result.</p>' : ''}
    ${P.items.map((i, k) => itemHTML(i, k === 0)).join('')}
    ${P.waiting.length ? `<details class="more-list" id="brpWaiting"><summary>${P.waiting.length} result${P.waiting.length === 1 ? '' : 's'} need${P.waiting.length === 1 ? 's' : ''} something first</summary><ul class="bp-list">${P.waiting.map(x => `<li class="small">${esc(x.text)}</li>`).join('')}</ul></details>` : ''}
    <p class="muted small" style="margin:0" id="brpHealth">${P.declared.length ? `Taken into account: ${esc(P.declared.join(', '))}.` : P.answered ? 'You told us you have no condition and take no regular medicine.' : 'You have not told us about conditions or medicines yet. Add them in your profile so this fits you.'}</p>
    <p class="muted small" style="margin:0">${NOT_DIAGNOSIS}</p></div>`;
}
