// The "Help now" screen (#help) and the Mind card "What would help right now?" (#mindHelp). Logic: js/helpnow.js.
// Loaded with the app shell (precached), so it works offline. Sends nothing unless the person taps "Let QK know".
import { simple } from './steps.js'; // the simple layout members see (1 Jan 2027)
import * as H from './helpnow.js';
import * as MA from './mind-adapt.js'; // one matched Mind tool a day (14 Dec 2026); stays on this phone, never in coach copies
import { careDue } from './mood.js';
import { askSupport, supportState, withdrawSupport, SUPPORT_TOAST, supportToast } from './dash.js';
import * as PM from './personal-model.js';
import { model } from './personal-model-app.js';
import { dayKey } from './load.js';
import { isStudio } from './studio-shell.js';

let X = null, stepShown = null, moreTools = false;
globalThis.document?.addEventListener('toggle', e => { if (e.target.id === 'mhMore' && e.target.isConnected) moreTools = e.target.open; }, true);
const openAllMh = () => { try { return ['qk_unfold', 'qk_openfolds'].some(k => localStorage.getItem(k) === '1'); } catch { return false; } };
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LABEL = Object.fromEntries(H.OPTIONS.map(o => [o.id, o.label]));

/** The country buttons. `one`: the country showing, if it is a single one. */
const countryChips = (one, style = '') => `<div class="chip-wrap" role="group" aria-label="Choose your country"${style}>${[...H.COUNTRIES, H.LOCAL].map(c => `<button type="button" class="chip${one && one.id === c.id ? ' on' : ''}" data-helpset="${c.id}" aria-pressed="${!!one && one.id === c.id}">${esc(c.id === 'other' ? 'Somewhere else' : c.label)}</button>`).join('')}<a class="chip" href="https://findahelpline.com" target="_blank" rel="noopener">Find a helpline (needs internet)</a></div>`;
/** Country not known (H.helpCountries gave none): ask first. No number is shown that might be another country's. */
const askCountry = () => `<div class="stack" id="helpAskCountry"><p style="margin:0"><b>Which country are you in?</b></p>${countryChips(null)}<p class="small" style="margin:0">${esc(H.LOCAL.note)}</p></div>`;

export function renderHelp() {
  const root = $('#helpRoot'); if (!root || !X) return;
  const S = X.S, shown = H.helpCountries(S), st = supportState(S.mindShare);
  // The Urdu line under this (js/app.js) gives the UAE and Pakistan numbers, so it shows only when one of them is showing.
  const ur = $('#helpUr'); if (ur) ur.hidden = !shown.some(c => c.id === 'uae' || c.id === 'pakistan');
  if (isStudio()) { root.innerHTML = studioHelpHTML(S, shown, st); return; } // QK Studio (20 Dec 2026): same ids, fewer choices
  root.innerHTML = `
    <div class="card stack help-now" id="helpCall">
      <p style="margin:0"><b>If you might hurt yourself, or you are in danger, call now.</b></p>
      ${shown.map(c => `<div class="stack" data-helpcountry="${c.id}"><span class="eyebrow">${esc(c.label)}</span>
        <div class="help-calls">${c.lines.map(([what, n]) => `<a class="cta help-call" href="${H.tel(n)}" aria-label="Call ${esc(what)}, ${esc(n)}"><span>${esc(what)}</span><span class="num">${esc(n)}</span></a>`).join('')}</div>
        ${c.note ? `<p class="muted small" style="margin:0">${esc(c.note)}</p>` : ''}</div>`).join('')}
      ${shown.length ? countryChips(shown.length === 1 ? shown[0] : null) : askCountry()}
      <p class="muted small" style="margin:0">${!shown.length || shown.some(c => !c.lines.length) ? 'Saved in the app, so this works without internet.' : `Emergency numbers checked ${esc(shown[0].checked || H.CHECKED)}. They are saved in the app, so they work without internet.`}</p>
    </div>
    <div class="card stack" id="helpTrusted">
      <p style="margin:0"><b>Tell someone you trust.</b> This opens your messages with a draft you can change. Nothing is sent unless you send it.</p>
      <a class="ghost" href="sms:?&body=${encodeURIComponent(H.TRUSTED_DRAFT)}" id="helpSms">Write to someone</a>
    </div>
    <div class="card stack" id="helpStay">
      <p style="margin:0"><b>Stay here for a minute.</b> Look around and name 5 things you can see, 4 you can touch, 3 you can hear, 2 you can smell and 1 you can taste. Go slowly. You can stop any time.</p>
    </div>
    <div class="card stack" id="helpCoach">
      <p style="margin:0">This app does not read your notes or check-ins for emergencies, and your coach is not told anything unless you choose to.</p>
      ${st && st !== 'withdrawn' ? askedHTML(st, S)
        : `${H.supportStage(S.mindShare) === 'expired-unseen' ? `<p class="small" style="margin:0" id="helpExpired">${esc(H.supportLine(S.mindShare))}</p>` : ''}${st === 'withdrawn' ? '<p class="muted small" style="margin:0" id="helpWithdrawn">You took back your request. Your coach is not shown it.</p>' : ''}<button type="button" class="ghost" data-helpask>Let QK know I asked for support</button><p class="muted small" style="margin:0">QK would see only that you asked for support. Not your notes, moods or what you wrote.</p>`}
    </div>`;
}

/* QK Studio "Help now" (20 Dec 2026, brief §08/§10 and appendix `help`): immediate local support with very few choices.
   The numbers come from the same reviewed list (js/helpnow.js helpCountries: the person's country, UAE and Pakistan
   together when it is one of the two, else it asks). One big call first; everything else is one quiet step down. No AI, no account, no
   payment, no network: it is drawn from the app's own files, so it works offline and with the assistant switched off. */
function studioHelpHTML(S, shown, st) {
  const one = shown.length === 1 ? shown[0] : null;
  const calls = !shown.length ? askCountry() : shown.map(c => `<div class="stack st-help-country" data-helpcountry="${c.id}">${shown.length > 1 ? `<span class="st-eyebrow">${esc(c.label)}</span>` : ''}
      <div class="help-calls">${c.lines.map(([what, n], i) => `<a class="${i ? 'ghost' : 'cta'} help-call st-help-call" href="${H.tel(n)}" aria-label="Call ${esc(what)}, ${esc(n)}"><span>${esc(what)}</span><span class="num">${esc(n)}</span></a>`).join('')}</div>
      ${c.note ? `<p class="st-note" style="margin:0">${esc(c.note)}</p>` : ''}</div>`).join('');
  return `
    <div class="card stack help-now st-help-now" id="helpCall">
      <p class="st-help-lead" style="margin:0"><b>If you might hurt yourself, or you are in danger, call now.</b></p>
      ${calls}
      <p class="st-note" style="margin:0">${!shown.length || shown.some(c => !c.lines.length) ? 'Saved in the app, so this works without internet.' : `Emergency numbers checked ${esc(shown[0].checked || H.CHECKED)}. Saved in the app, so they work without internet.`}</p>
      ${shown.length ? `<details class="st-help-where" id="helpWhere"><summary>${one ? `Not in ${esc(one.id === 'other' ? 'this place' : one.label)}?` : 'Somewhere else?'}</summary>
        ${countryChips(one, ' style="margin-top:8px"')}</details>` : ''}
    </div>
    <div class="card stack" id="helpTrusted">
      <p style="margin:0"><b>Tell someone you trust.</b> This opens your messages with a draft you can change. Nothing is sent unless you send it.</p>
      <a class="ghost" href="sms:?&body=${encodeURIComponent(H.TRUSTED_DRAFT)}" id="helpSms">Write to someone</a>
    </div>
    <details class="card" id="helpStay"><summary><b>Stay here for a minute</b></summary>
      <p style="margin:8px 0 0">Look around and name 5 things you can see, 4 you can touch, 3 you can hear, 2 you can smell and 1 you can taste. Go slowly. You can stop any time.</p></details>
    <div class="card stack" id="helpCoach">
      <p class="small" style="margin:0">This app does not read your notes or check-ins for emergencies, and your coach is not told anything unless you choose to.</p>
      ${st && st !== 'withdrawn' ? askedHTML(st, S)
        : `${H.supportStage(S.mindShare) === 'expired-unseen' ? `<p class="small" style="margin:0" id="helpExpired">${esc(H.supportLine(S.mindShare))}</p>` : ''}${st === 'withdrawn' ? '<p class="muted small" style="margin:0" id="helpWithdrawn">You took back your request. Your coach is not shown it.</p>' : ''}<button type="button" class="ghost" data-helpask>Let QK know I asked for support</button><p class="muted small" style="margin:0">QK would see only that you asked for support. Not your notes, moods or what you wrote.</p>`}
    </div>`;
}

/* An open request: where it is (13 Dec 2026 review, mind.md M06). "Seen" only when the server said so (js/app.js
 * syncNow reads profiles.support_ack_at); "sent" only after the server confirmed the sync. Taking it back sends nothing
 * more to the coach: the next sync removes it from their list (js/dash.js careSummary). */
const ASKED = {
  pending: () => `Sending to your coach… Not yet seen by a person.${navigator.onLine === false ? ' It will send when you\'re online.' : ''} If you need help now, call a number above.`,
  delivered: () => 'Sent to your coach. Not yet seen by a person. If you need help now, call a number above.',
  acknowledged: () => 'Your coach has seen it.',
};
// 14 Dec 2026 5/5 work (mind and support): the stage and its words come from js/helpnow.js supportLine(), which also says
// "not signed in", "still not sent", "still not seen after a day" (the three states that were silent before).
const askedHTML = (st, S) => { const o = { signedIn: !!S?.cloud?.session, online: navigator.onLine !== false }, stage = H.supportStage(S?.mindShare, Date.now(), o) || st;
  return `<p class="small" style="margin:0" id="helpAsked" data-support="${st}" data-stage="${stage}"><b>You asked QK for support.</b> ${esc(H.supportLine(S?.mindShare, Date.now(), o) || ASKED[st]())}</p>
      <button type="button" class="linkbtn small" data-helpwithdraw>Take back my request</button>`; };

const toolRow = (S, id) => `<div class="stack" id="mhAsk" data-mhpending="${id}">
    <p style="margin:0"><b>${esc(LABEL[id])}: did this help?</b></p>
    <div class="chip-wrap">${[['better', 'Better'], ['same', 'About the same'], ['worse', 'Worse'], ['skip', 'Skip']].map(([a, l]) => `<button type="button" class="chip" data-mhans="${a}">${l}</button>`).join('')}</div>
    <button type="button" class="linkbtn small" data-mhans="off">Don't suggest this again</button></div>`;

export function renderMindHelp(next = null) {
  const root = $('#mindHelp'); if (!root || !X) return;
  const S = X.S, p = H.pending(S), hid = H.hidden(S);
  // One two-week support message only: the low-mood care card (js/mood.js careDue) keeps that job, so mind-adapt's own
  // two-week card ('talk') is not shown, and no tool card shows on a day the care card is up. Which two-week rule stays
  // is on the psychologist's sign-off list (docs/research/mind-support-audit-2026-12-14.md).
  // 23 Dec 2026: the care card now also shows for a sustained stretch of Low days (js/mood.js sustainedLow, the one
  // rule Mind and Home share), so the talk card is skipped inside offer() instead of being thrown away here, where a
  // snoozed talk card used to block every tool card. offer() also gets what the phone knows (a steady low HRV).
  let ma = null; try { MA.score(S, Date.now()); ma = careDue(S, Date.now()) ? null : MA.offer(S, Date.now(), { skipTalk: true, ...(X.mindCtx?.() || {}) }); if (ma?.id === 'talk') ma = null; } catch { ma = null; }
  // Mind learns what helps: tools she rated "Better" come first, said in one line, with one tap to undo it.
  let lo = { options: H.options(S), line: null, changed: false }, rep = []; try { lo = MA.learnedOrder(S, H.options(S)); rep = MA.report(S); } catch { /* the usual order */ }
  const notes = () => `${rep.length ? `<details class="small" id="mhReport"><summary>What your own check-ins show</summary>${rep.map(l => `<p class="muted" style="margin:4px 0 0">${esc(l)}</p>`).join('')}</details>` : ''}
    ${hid.length ? `<details class="small"><summary>Tools you asked me not to suggest (${hid.length})</summary>${hid.map(o => `<p style="margin:4px 0">${esc(o.label)} <button type="button" class="linkbtn small" data-mhon="${o.id}">Suggest again</button></p>`).join('')}</details>` : ''}
    <details class="small" id="mhShare"><summary>What your coach sees from Mind</summary>
      <p style="margin:6px 0">Nothing from your moods, notes or tools, unless you turn this on.</p>
      <label class="check"><input type="checkbox" id="mhShareMood" ${H.shareMoodLow(S) ? 'checked' : ''}> Share a low-mood streak with my coach</label>
      <p class="muted" style="margin:4px 0 0">If on, your coach would see only a count, for example "Low mood 3 days in a row". Never your faces, energy or notes.</p>
    </details>`; // what her check-ins show, tools she hid, and what the coach can see
  adaptShown = ma;
  root.innerHTML = `${ma ? `<div class="card stack" id="maCard" data-ma="${ma.id}">
    <b>${esc(ma.title)}</b><p class="small" style="margin:0">${esc(ma.body)}</p>${ma.note ? `<p class="muted small" style="margin:0">${esc(ma.note)}</p>` : ''}
    <div class="row" style="gap:8px;flex-wrap:wrap">${ma.actions.map(x => `<button type="button" class="${x.id === 'notnow' ? 'ghost' : 'cta'}" data-maact="${x.id}">${esc(x.label)}</button>`).join('')}</div>
    <details class="small"><summary>Why this?</summary><p class="muted" style="margin:4px 0 0">${esc(ma.evidence)}</p></details>
  </div>` : ''}<div class="card stack" id="mhCard">
    <h2 class="display h2" style="margin:0">What would help right now?</h2>
    ${p ? toolRow(S, p) : ''}
    ${next ? `<p class="small" style="margin:0" id="mhWorse">Let's stop that one. Here is something different, or reach a person.</p>` : ''}
    ${(() => { const btn = o => `<button type="button" class="${o.urgent ? 'cta help-btn mh-wide' : o.id === 'person' ? 'ghost mh-wide' : 'ghost'}" data-mhopen="${o.id}">${esc(o.label)}</button>`;
      if (next) return `<div class="stack mh-list">${H.OPTIONS.filter(o => next.includes(o.id)).map(btn).join('')}</div>`;
      // 27 Dec 2026 (QK: "way too crowded"): both ways to reach a person and the first two tools (what helped before comes first); the rest one tap away.
      const tools = lo.options.filter(o => !o.urgent && o.id !== 'person'), late = tools.slice(2);
      if (simple()) return `<div class="stack mh-list">${lo.options.filter(o => !late.includes(o)).map(btn).join('')}</div><details class="mh-more" id="mhMore"${moreTools || openAllMh() ? ' open' : ''}><summary>More</summary>${late.length ? `<div class="stack mh-list">${late.map(btn).join('')}</div>` : ''}${notes()}</details>`;
      return `<div class="stack mh-list">${lo.options.filter(o => !late.includes(o)).map(btn).join('')}</div>${late.length ? `<details class="mh-more" id="mhMore"${moreTools || openAllMh() ? ' open' : ''}><summary>More ways</summary><div class="stack mh-list">${late.map(btn).join('')}</div></details>` : ''}`; })()}
    ${stepShown ? `<p class="small" style="margin:0" id="mhStep">${esc(stepShown)}</p>` : ''}
    ${!next && lo.changed ? `<p class="muted small" style="margin:0" id="mhLearned">${esc(lo.line)} <button type="button" class="linkbtn small" data-mhlearn="off">Use the usual order</button></p>` : !next && S.mindAdapt?.learnOff === true ? '<p class="muted small" style="margin:0" id="mhLearnOff"><button type="button" class="linkbtn small" data-mhlearn="on">Put what helped me first</button></p>' : ''}
    ${simple() && !next ? '' : notes()}
    <p class="muted small" style="margin:0">Self-help tools, not treatment.${simple() ? '' : ' Answers stay on this phone.'}</p>
  </div>`;
}

let adaptShown = null;
// mind-adapt's tool → what opens: breathing is the Calm screen (slow breathing first); worry and step reuse Help's own.
const ADAPT_OPEN = { sukoon: 'rest', worry: 'worry', step: 'step', help: 'help' };
function adaptAct(action) {
  const o = adaptShown; if (!o) return;
  MA.respond(X.S, o, action, Date.now()); X.persist(); adaptShown = null;
  if (action === 'open') return open(ADAPT_OPEN[o.open] || 'help');
  if (action === 'person') return open('person');
  renderMindHelp();
}
function open(id) {
  const S = X.S;
  if (id === 'help') return X.go('help');
  H.started(S, id); X.persist();
  if (id === 'quiet') X.brain().then(m => m.openJournal());
  else if (id === 'ground') X.brain().then(m => m.openGrounding());
  else if (id === 'worry') X.brain().then(m => m.openWorryTime());
  else if (id === 'rest') X.go('calm');
  else if (id === 'step') { const l = H.smallSteps(S); stepShown = l[Math.floor(Math.random() * l.length)]; } // filtered for fluid limits and seated only
  else if (id === 'person') return X.go('help');
  renderMindHelp();
}

export function initHelp(x) {
  X = x;
  document.addEventListener('click', e => {
    const m = e.target.closest?.('#maCard [data-maact]'); if (m) return adaptAct(m.dataset.maact);
    const t = e.target.closest?.('[data-helpset],[data-helpask],[data-helpwithdraw],[data-mhopen],[data-mhans],[data-mhon],[data-mhlearn]'); if (!t) return;
    const S = X.S;
    if (t.dataset.mhlearn) { MA.setLearning(S, t.dataset.mhlearn === 'on'); X.persist(); X.toast?.(t.dataset.mhlearn === 'on' ? 'Tools that helped you come first.' : 'Back to the usual order.'); return renderMindHelp(); }
    if (t.dataset.helpset) { (S.help ||= {}).country = t.dataset.helpset; X.persist(); return renderHelp(); }
    if (t.dataset.helpask != null) { askSupport(S); X.persist(); X.toast?.(supportToast(!!S.cloud?.session, navigator.onLine)); X.syncNow?.(); /* 'sent' only after the server confirms (13 Dec 2026 review, coach.md C1) */ return renderHelp(); }
    if (t.dataset.helpwithdraw != null) {
      const was = supportState(S.mindShare); if (!was || was === 'withdrawn') return renderHelp();
      withdrawSupport(S); X.persist();
      X.toast?.(was === 'pending' ? 'Taken back. Nothing more goes to your coach.' : 'Taken back. It comes off your coach\'s list the next time the app syncs.');
      X.syncNow?.(); return renderHelp();
    }
    if (t.dataset.mhopen) return open(t.dataset.mhopen);
    if (t.dataset.mhon) { H.decline(S, t.dataset.mhon, false); X.persist(); return renderMindHelp(); } // any Mind surface's "don't suggest" (js/helpnow.js)
    if (t.dataset.mhans) {
      const id = t.closest('[data-mhpending]')?.dataset.mhpending, a = t.dataset.mhans; if (!id) return;
      const r = H.answer(S, id, a);
      try { MA.outcome(S, id, a, Date.now()); } catch { /* never blocks the answer */ } // completed / helpful, kept apart from opened
      if (PM.LEARN_FLAGS.enabled && S.profile?.personalise !== false && a !== 'skip') try { PM.toolFeedback(model(S), id, a, dayKey(Date.now())); } catch {}
      X.persist(); stepShown = null; return renderMindHelp(a === 'worse' ? r.next : null);
    }
  });
  document.addEventListener('change', e => { if (e.target.id === 'mhShareMood') { (X.S.profile ||= {}).shareMoodLow = e.target.checked; X.persist(); } });
}
