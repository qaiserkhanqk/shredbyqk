// The monthly symptom check card on the Cycle screen. Logic and limits: js/cycle/symptom-score.js.
import * as SS from './symptom-score.js';
import { human } from './dates.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const chip = (on, attr, label) => `<button type="button" class="mchip${on ? ' on' : ''}" aria-pressed="${!!on}" ${attr}>${esc(label)}</button>`;
const signHTML = x => `<div class="stack cy-alert${x.urgent ? ' cy-urgent' : ''}" role="alert" data-sssign="${x.id}" style="gap:6px"><b class="small">${esc(x.text)}</b>${x.help ? '<button type="button" class="stop" data-go="help">Help now</button>' : ''}</div>`;
/** draft: null (closed) or { answers, signs, none }: taps not saved yet. */
export function scoreCardHTML(s, today, who, draft) {
  const v = SS.scoreView(s, today, who); if (!v) return '';
  const head = '<span class="eyebrow">Monthly symptom check</span>';
  if (draft) return `<div class="card stack" id="cyScore">${head}<p class="small" style="margin:0"><b>In the last 4 weeks, how much did each one bother you?</b></p>
    ${SS.ITEMS.map(x => `<div class="stack" style="gap:6px" role="group" aria-label="${esc(x.label)}"><span class="small">${esc(x.label)}</span><div class="chips-wrap ss-four">${SS.ANSWERS.map((a, i) => chip(draft.answers[x.id] === i, `data-act="ssPick" data-item="${x.id}" data-v="${i}"`, a)).join('')}</div></div>`).join('')}
    <div class="stack" style="gap:6px" role="group" aria-label="Any of these?"><b class="small">Any of these?</b><div class="chips-wrap">${SS.SIGNS.map(x => chip(draft.signs.includes(x.id), `data-act="ssSign" data-sign="${x.id}"`, x.label)).join('')}${chip(draft.none, 'data-act="ssSign" data-sign="none"', 'None of these')}</div></div>
    ${SS.SIGNS.filter(x => draft.signs.includes(x.id)).map(signHTML).join('')}
    <div class="btn-row"><button type="button" class="cta" data-act="ssSave" ${SS.complete(draft) ? '' : 'disabled'}>Save</button><button type="button" class="ghost" data-act="ssClose">Not now</button></div></div>`;
  const pct = n => Math.round(n / v.max * 100);
  return `<div class="card stack" id="cyScore">${head}
    ${v.signs.map(signHTML).join('')}${v.signs.length ? '<button type="button" class="ghost" data-act="ssChecked">I have had this checked</button>' : ''}
    ${v.score == null ? '' : `<div class="card-head"><b>${v.score}/${v.max}</b><span class="muted small">${esc(human(v.date))}</span></div>
    <div class="bar" role="img" aria-label="${v.score}/${v.max}"><i style="width:${pct(v.score)}%"></i></div>
    ${v.change ? `<p class="small" style="margin:0" data-sschange="${v.change}">${esc(SS.CHANGE_TEXT[v.change])}</p>` : ''}
    ${v.history.length > 1 ? `<div class="stack" id="cyScoreHistory" style="gap:6px">${v.history.slice(0, -1).reverse().map(h => `<div class="card-head"><span class="muted small">${esc(human(h.date))}</span><span class="small">${h.score}</span></div><div class="bar"><i style="width:${pct(h.score)}%"></i></div>`).join('')}</div>` : ''}
    ${v.notes.map(n => `<p class="small" style="margin:0">${esc(n)}</p>`).join('')}`}
    ${v.due ? '<button type="button" class="ghost" data-act="ssOpen">Start the check</button>' : `<p class="muted small" style="margin:0">Next check: ${esc(human(v.next))}</p>`}
    ${v.sameDay ? '<button type="button" class="linkbtn" data-act="ssUndo">Undo today\'s check</button>' : ''}
    <p class="muted small" style="margin:0">${esc(SS.LIST_LINE)}</p></div>`;
}
