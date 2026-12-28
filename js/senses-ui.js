// Eye and ear symptoms screen (Longevity → Mouth, eyes and ears). Logic: js/senses.js. Answers in
// S.senses = { answers: { id: bool }, at }. 19 Dec 2026 (QK final brief §3): an urgent answer shows its action at the top
// at once (focused, announced by role="alert"), and hides the "What stands out" tiles, the routine plan and the listening
// practice. The same happens from a saved answer (re-entry, deep link, offline, restored session): each answer is saved
// as it is tapped. Unanswered questions are blank, never No, and nothing here is an all-clear.
// 25 Dec 2026 (Digital Twin brief, requirement 20): an urgent Yes also opens the exercise hold (SE.syncSensesUrgent); a Yes
// taken back to blank stays open until it is answered; the listening practice needs an explicit No to sudden hearing loss.
import * as SE from './senses.js';
import { planHTML, resultHTML } from './longevity-plan.js';
import { readProtoFlags } from './proto-flags.js';

let X = null, shownSig = '';
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const st = () => { const s = (X.S.senses ||= {}); s.answers ||= {}; return s; };
export function initSenses(x) { X = x; shownSig = ''; $('#senses').addEventListener('click', onClick); }

function question(q, a) {
  const opts = [true, false].map(v => `<button type="button" class="mchip${a[q.id] === v ? ' on' : ''}" aria-pressed="${a[q.id] === v}" data-seq="${q.id}" data-v="${+v}">${v ? 'Yes' : 'No'}</button>`).join('');
  return `<div class="bc-q" role="group" aria-labelledby="se-q-${q.id}"><span class="small" id="se-q-${q.id}">${esc(q.q)}</span><div class="chips-wrap">${opts}</div></div>`;
}
// 26 Dec 2026 (audit T06): a Yes taken back to blank is listed with the Yes answers, the most urgent first, never hidden by them.
function urgentHTML(items, pend = []) {
  return items.map(x => pend.includes(x.id) ? `<div class="stack" style="gap:4px" data-sepending="${x.id}"><b class="se-urgent-head">${esc(x.head)}</b><p class="small" style="margin:0">${esc(SE.PENDING_TEXT)}</p></div>` : `<div class="stack" style="gap:4px" data-seurgent="${x.id}"><b class="se-urgent-head">${esc(x.head)}</b><p class="small" style="margin:0">${esc(x.body)}</p></div>`).join('')
    + '<button type="button" class="ghost" data-go="help">Emergency numbers</button>';
}

/** Draw the screen. Called by the router on every entry (focus goes to an urgent action if there is one) and after a tap. */
export function renderSenses({ fromTap = false } = {}) {
  const s = st(), a = s.answers, urg = SE.urgency(a), sig = urg.items.map(x => x.id).join(',');
  // 25 Dec 2026 (Digital Twin brief, requirement 20): a Yes taken back to blank is still open, and says so.
  const pend = SE.pendingUrgent(X.S), held = urg.items.length || pend.length;
  const u = $('#seUrgent');
  if (u) { u.hidden = !held; u.innerHTML = held ? urgentHTML(SE.openUrgent(X.S).items, pend) : ''; }
  const now = SE.URGENT_IDS.filter(id => id !== 'suddenEye' || a.suddenEye === true || pend.includes('suddenEye')).map(SE.qById);
  $('#seCheck').innerHTML = `<span class="eyebrow">Questions · 1 minute</span>
    <p class="small" style="margin:0">Questions, not a test: a phone cannot check your sight, hearing or teeth. Skipped questions stay blank.</p>
    <div class="stack" style="gap:6px"><span class="eyebrow">Right now</span>${now.map(q => question(q, a)).join('')}</div>
    ${SE.AREAS.map(ar => `<div class="stack" style="gap:6px"><span class="eyebrow">${esc(ar.title)}</span>${ar.qs.filter(q => !q.urgent).map(q => question(q, a)).join('')}</div>`).join('')}
    <button type="button" class="cta full" data-sesave>Save my answers</button>${s.at ? `<span class="muted small">Last saved ${esc(new Date(s.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}</span>` : ''}`;
  const hc = $('#seHearing');
  if (held) { // nothing routine competes with the urgent action
    $('#seResultPlan').innerHTML = '';
    if (hc) { hc.hidden = true; hc.innerHTML = ''; }
  } else {
    const tiles = SE.AREAS.map(ar => { const x = SE.areaStatus(a, ar.id); return { id: ar.id, label: ar.title, value: x.label, state: x.items.join(', ') }; });
    const answered = Object.values(a).some(v => typeof v === 'boolean');
    $('#seResultPlan').innerHTML = (a.ulcer === true ? '<div class="card lp-doctor" id="seRed"><b>A mouth ulcer or patch for more than 3 weeks: book a dentist or doctor. It is on the list at the bottom of your plan.</b></div>' : '')
      + resultHTML(tiles, { id: 'se', title: 'What stands out', note: 'From your answers only.' })
      + planHTML(SE.sensesPlan(a, { minor: SE.isMinor(X.S.profile), age: +X.S.profile?.age || null }), { id: 'se', title: 'Your mouth, eyes and ears plan', fold: true, lead: answered ? 'Built from your answers.' : 'The basics. Answer the questions to fit it to you.' });
    // Practice only, and only after an explicit No to the sudden-hearing question: a blank is not a No.
    if (hc) { const g = SE.listeningGate(X.S, !!readProtoFlags().listeningPractice), on = g.why !== 'off'; hc.hidden = !on;
      hc.innerHTML = !on ? '' : '<div class="card-head"><b>Listening practice</b><span class="muted small">4 minutes · headphones</span></div><p class="small" style="margin:0">Practice only: digits in a hiss. It cannot check your hearing and gives no result to act on.</p>'
        + (g.ok ? '<button type="button" class="ghost" data-sehearing>Open listening practice</button>' : `<p class="small" id="seListenAsk" style="margin:0">${esc(SE.LISTEN_ASK)}</p>`); }
  }
  // Focus and bring the urgent action into view on entry, or when a tap adds a new urgent answer.
  const added = urg.items.some(x => !shownSig.split(',').includes(x.id));
  if (u && held && (!fromTap || added)) {
    u.focus?.({ preventScroll: true });
    // Into view below the floating Back button (about 70 px), whole if it fits: centred, not under the bar.
    const r = u.getBoundingClientRect?.();
    if (!r || r.top < 80 || r.bottom > (globalThis.innerHeight || 0)) u.scrollIntoView?.({ block: r && r.height > (globalThis.innerHeight || 0) - 160 ? 'start' : 'center' });
    if (r && u.getBoundingClientRect().top < 80) globalThis.scrollBy?.(0, u.getBoundingClientRect().top - 90);
  }
  shownSig = sig;
  return urg;
}
function onClick(e) {
  if (e.target.closest('[data-sehearing]')) return SE.listeningGate(X.S, !!readProtoFlags().listeningPractice).ok ? X.go?.('hearing') : renderSenses();
  const q = e.target.closest('[data-seq]');
  if (q) {
    const s = st(), id = q.dataset.seq, v = q.dataset.v === '1';
    if (s.answers[id] === v) delete s.answers[id]; else s.answers[id] = v;
    s.answeredAt = Date.now(); // 19 Dec 2026 (journey brief check 17): the record's date is the last answer given
    SE.syncSensesUrgent(X.S, s.answeredAt); // the exercise hold opens (or, on an explicit No, lifts) with the answer
    X.persist(); // saved as tapped: an urgent answer survives a restart without pressing Save
    const urg = renderSenses({ fromTap: true });
    if (!(urg.items.length && s.answers[id] === true && SE.URGENT[id])) document.querySelector(`[data-seq="${id}"][data-v="${+v}"]`)?.focus?.({ preventScroll: true });
    return;
  }
  if (e.target.closest('[data-sesave]')) { const s = st(); s.at = Date.now(); X.persist(); X.toast('Saved.'); return renderSenses({ fromTap: true }); }
}
