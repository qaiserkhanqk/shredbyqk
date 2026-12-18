// Mouth, eyes and ears screen (Longevity). Logic: js/senses.js. Answers in S.senses = { answers: { id: bool }, at }.
import * as SE from './senses.js';
import { planHTML, resultHTML, checkHTML } from './longevity-plan.js';
import { readProtoFlags } from './proto-flags.js';

let X = null;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const st = () => { const s = (X.S.senses ||= {}); s.answers ||= {}; return s; };
export function initSenses(x) { X = x; $('#senses').addEventListener('click', onClick); }

export function renderSenses() {
  const s = st(), a = s.answers, done = Object.keys(a).length;
  $('#seCheck').innerHTML = checkHTML({ id: 'se', eyebrow: 'Mouth, eyes and ears · 1 minute', title: 'Quick questions, then your plan', line: 'A phone cannot test your teeth, sight or hearing properly, so this tells you what to keep doing and when to book a check.', button: done ? 'Save my answers' : 'Save my answers', attr: 'data-sesave', last: s.at ? `Last answered ${new Date(s.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : '' })
    .replace('<button', `${SE.AREAS.map(ar => `<div class="stack" style="gap:6px"><span class="eyebrow">${esc(ar.title)}</span>${ar.qs.map(q => `<div class="bc-q"><span class="small">${esc(q.q)}</span><div class="chips-wrap"><button type="button" class="mchip${a[q.id] === true ? ' on' : ''}" aria-pressed="${a[q.id] === true}" data-seq="${q.id}" data-v="1">Yes</button><button type="button" class="mchip${a[q.id] === false ? ' on' : ''}" aria-pressed="${a[q.id] === false}" data-seq="${q.id}" data-v="0">No</button></div></div>`).join('')}</div>`).join('')}<button`);
  const so = SE.standOut(a), red = SE.redFlags(a);
  const tiles = SE.AREAS.map(ar => ({ id: ar.id, label: ar.title, value: ar.qs.every(q => a[q.id] == null) ? null : so.filter(x => x.area === ar.id).length ? `${so.filter(x => x.area === ar.id).length} to work on` : ar.qs.every(q => a[q.id] != null) ? 'Nothing stands out' : `${ar.qs.filter(q => a[q.id] != null).length} of ${ar.qs.length} answered` /* a part-answered area is not summed up (ux audit 18 Dec 2026) */, state: so.filter(x => x.area === ar.id).map(x => x.text).join(', ') }));
  $('#seResultPlan').innerHTML = (red.length ? '<div class="card lp-doctor" role="alert" id="seRed"><b>Something you ticked needs a professional soon. See the list at the bottom of your plan.</b></div>' : '')
    + resultHTML(tiles, { id: 'se', title: 'What stands out' })
    + planHTML(SE.sensesPlan(a, { minor: X.S.profile?.ageBand === 'under18', age: +X.S.profile?.age || null }), { id: 'se', title: 'Your mouth, eyes and ears plan', lead: done ? 'Built from your answers.' : 'The basics. Answer the questions to fit it to you.' });
  const hc = $('#seHearing'); if (hc) { const on = !!readProtoFlags().hearingCheck; hc.hidden = !on;
    hc.innerHTML = on ? `<div class="card-head"><b>Hearing in noise</b><span class="muted small">4 minutes · headphones</span></div><p class="small" style="margin:0">Digits in a hiss, to track how well you follow speech in noise over time.</p><button type="button" class="cta" data-sehearing>Check your hearing in noise</button>` : ''; }
}
function onClick(e) {
  if (e.target.closest('[data-sehearing]')) return X.go?.('hearing');
  const q = e.target.closest('[data-seq]');
  if (q) { const s = st(), v = q.dataset.v === '1'; if (s.answers[q.dataset.seq] === v) delete s.answers[q.dataset.seq]; else s.answers[q.dataset.seq] = v; return renderSenses(); }
  if (e.target.closest('[data-sesave]')) { const s = st(); s.at = Date.now(); X.persist(); X.toast('Saved.'); return renderSenses(); }
}
