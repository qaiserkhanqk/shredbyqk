// "Your plan from this report" on the Bloods page (js/bloods-report-plan.js has the rules and sources).
// One card. Each result outside its lab range folds open to the four levers, the doctor line and the re-test date.
// Short by design: why and source sit behind one fold per result. Nothing here changes the plan.
import { reportPlan, LEVERS, NOT_DIAGNOSIS, leverCounts } from './bloods-report-plan.js';
import { QUESTIONS, setContext, contextOf, contextLines, answered } from './bloods-context.js';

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
    ${n && i.review.text ? `<p class="muted small" style="margin:2px 0 0" data-brpreview>${esc(i.review.text)}</p>` : ''}
    ${why || src ? `<details class="more-list"><summary data-srcs>Why and sources</summary><ul class="bp-list">${why}${src}</ul></details>` : ''}
  </details>`;
}

const dayWords = d => { const [y, m, dd] = String(d).split('-').map(Number); return `${dd} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}`; };
/**
 * Four questions about the newest sample that has none (js/bloods-context.js). Asked before ideas for sugar, fats and
 * CRP are shown. Three choices each; one filled button. Answers stay on this phone.
 */
export function contextHTML(S, P) {
  const c = P.context?.[0];
  if (!c) { const key = P.items.find(i => i.contextKey)?.contextKey, ctx = key ? contextOf(S, key) : null, lines = contextLines(ctx);
    return answered(ctx) ? `<p class="muted small" style="margin:0" id="bcDone">${lines.length ? `About this sample: ${esc(lines.join(' · ').toLowerCase())}.` : 'You skipped the questions about this sample.'} <button type="button" class="linkbtn" data-bcedit="${esc(key)}">Change</button></p>` : ''; }
  return `<div class="bc-card stack" id="bcCard" data-bckey="${esc(c.key)}" style="gap:8px"><b>4 quick questions about your sample of ${esc(dayWords(c.date))}</b>
    <p class="small" style="margin:0">Your answers change how some results are read. They stay on this phone.</p>
    ${QUESTIONS.map(q => `<div class="bc-q" role="group" aria-label="${esc(q.q)}" data-bcq="${q.id}"><span class="small">${esc(q.q)}</span>
      <div class="row bc-ans" style="gap:8px">${[['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']].map(([v, l]) => `<button type="button" class="mchip" data-bca="${v}" aria-pressed="false">${l}</button>`).join('')}</div></div>`).join('')}
    <p class="err small" id="bcErr" role="alert" hidden>Answer all four, or tap Skip.</p>
    <div class="row" style="gap:10px"><button type="button" class="cta" data-bcsave>Save answers</button><button type="button" class="linkbtn" data-bcskip>Skip</button></div>
    <details class="more-list"><summary data-srcs>Why?</summary><ul class="bp-list">${QUESTIONS.map(q => `<li class="small">${esc(q.why)} <span class="muted">${q.source.basis === 'J' ? 'Judgement: ' : 'Research: '}${esc(q.source.text)}</span></li>`).join('')}</ul></details></div>`;
}
/** Clicks inside the questions card. host: { S(), after() }. Returns true when the click was handled. */
export function onContextClick(e, host) {
  const hit = s => e.target.closest?.(s), a = hit('[data-bca]');
  if (a) { for (const b of a.closest('.bc-ans').querySelectorAll('[data-bca]')) { const on = b === a; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); } const er = document.getElementById('bcErr'); if (er) er.hidden = true; return true; }
  const ed = hit('[data-bcedit]');
  if (ed) { const S = host.S(), c = S.longevity?.drawContext; if (c && ed.dataset.bcedit) delete c[ed.dataset.bcedit]; host.after(); return true; }
  const save = hit('[data-bcsave]'), skip = hit('[data-bcskip]'); if (!save && !skip) return false;
  const card = (save || skip).closest('#bcCard'), key = card?.dataset.bckey; if (!key) return true;
  const ans = {}; for (const q of card.querySelectorAll('[data-bcq]')) { const on = q.querySelector('[data-bca][aria-pressed="true"]'); if (on) ans[q.dataset.bcq] = on.dataset.bca; }
  if (save && Object.keys(ans).length < QUESTIONS.length) { const er = document.getElementById('bcErr'); if (er) er.hidden = false; return true; }
  setContext(host.S(), key, skip ? { ...ans, skipped: true } : ans, Date.now()); host.after(skip ? 'Skipped. Sugar and CRP ideas wait for a repeat test.' : 'Saved on this phone.');
  return true;
}
/** The card, or '' when there is nothing outside a lab range and nothing waiting. */
export function reportPlanHTML(S, now = Date.now()) {
  const P = reportPlan(S, now); if (P.empty) return '';
  const c = leverCounts(P), ideas = LEVERS.filter(l => c[l.id]).map(l => `${l.label.toLowerCase()} ${c[l.id]}`).join(' · ');
  const hasIdeas = P.items.some(i => i.kind === 'plan');
  return `<div class="card stack brp" id="brpPlan" style="gap:8px"><span class="eyebrow">From your report${P.reportDate ? ` · ${esc(P.reportDate)}` : ''}</span>
    <b>Your plan from this report</b>
    ${contextHTML(S, P)}
    ${ideas ? `<p class="small" style="margin:0" id="brpCounts">${esc(ideas)}</p>` : ''}
    ${hasIdeas && !P.allReviewed ? `<p class="small" style="margin:0" id="brpReview">${esc(P.reviewLine)}</p>` : ''}
    ${P.hold ? '<p class="small bp-urgent" style="margin:0" id="brpHold">No increase in training until a doctor has seen your result.</p>' : ''}
    ${P.items.map((i, k) => itemHTML(i, k === 0)).join('')}
    ${P.waiting.length ? `<details class="more-list" id="brpWaiting"><summary>${P.waiting.length} result${P.waiting.length === 1 ? '' : 's'} need${P.waiting.length === 1 ? 's' : ''} something first</summary><ul class="bp-list">${P.waiting.map(x => `<li class="small">${esc(x.text)}</li>`).join('')}</ul></details>` : ''}
    <p class="muted small" style="margin:0" id="brpHealth">${P.declared.length ? `Taken into account: ${esc(P.declared.join(', '))}.` : P.answered ? 'Your answer: no condition and no regular medicine.' : 'You have not told us about conditions or medicines yet. Add them in your profile so this fits you.'}</p>
    <p class="muted small" style="margin:0">${NOT_DIAGNOSIS}</p></div>`;
}
