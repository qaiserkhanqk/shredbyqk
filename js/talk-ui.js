// "Talk to QK" (#talk, from the top bar on every screen), "What QK remembers" and "Membership" (both in Me → Settings).
// Logic: js/talk.js, js/remember.js, js/membership.js (QK coaching-intelligence brief, 17 Dec 2026). Nothing here is
// sent anywhere except a support request the client asks for (the existing js/dash.js path) and, at the next sync,
// items the client chose to "Share with my coach" (js/sync.js withShared).
import * as T from './talk.js';
import * as R from './remember.js';
import * as M from './membership.js';
import { askSupport, supportState, SUPPORT_TOAST } from './dash.js';
import { supportLine } from './helpnow.js';
import { downloadJSON } from './diagnostics.js';
import { PHYSICAL_GOALS } from './journey.js';

let decideAsked = 0; // questions shown in this "Help me decide" thread (one at a time, js/talk.js)
let X = null, mode = 'listen', last = null, lastText = '', editing = null, goalOpen = null, goalReply = null, goalPick = null, goalSummary = null;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const OFFER = { help: 'Help now', person: 'Ask a person to get back to me', ask: 'Ask a person to get back to me', listen: 'Just listen for now', guard: 'Go easy on it today', rehab: 'Open Rehab' };

/* ---------- Talk to QK ---------- */
function promisesHTML(S, now) {
  const open = R.openPromises(S, now); if (!open.length) return '';
  return `<div class="card stack" id="talkPromises"><span class="eyebrow">What we promised you</span>${open.map(p => { const st = R.promiseStatus(p, now);
    return `<div class="stack" data-promise="${esc(p.id)}" data-status="${st.key}"><p style="margin:0"><b>${esc(p.wording)}</b> <span class="muted small">(${esc(p.owner)}, since ${esc(day(p.createdAt))})</span></p>
      <p class="small" style="margin:0">${esc(st.text)}</p><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost sm" data-presolve="${esc(p.id)}">It's sorted</button></div></div>`; }).join('')}</div>`;
}
function replyHTML(r) {
  if (!r) return '';
  return `<div class="card stack" id="talkReply" data-mode="${r.mode}" data-safety="${r.safety || ''}">
    <p class="muted small" style="margin:0" id="talkAuto">${esc(r.automated)}</p>
    ${r.lines.map(l => `<p style="margin:0">${esc(l)}</p>`).join('')}
    ${r.questions.length ? `<ul class="small" style="margin:0;padding-left:18px" id="talkQs">${r.questions.map(q => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}
    ${r.offers.length ? `<div class="row" style="gap:8px;flex-wrap:wrap" id="talkOffers">${r.offers.map((o, i) => `<button type="button" class="${i ? 'ghost' : 'cta'} sm" data-toffer="${o}">${esc(OFFER[o] || o)}</button>`).join('')}</div>` : ''}
    ${r.mode === 'decide' && !r.safety && lastText ? keepHTML() : ''}
  </div>`;
}
const keepHTML = () => `<details class="small" id="talkKeep"><summary>Keep your words for QK?</summary>
  <p class="muted" style="margin:4px 0">Only if you want. Nothing is kept unless you choose.</p>
  <div class="chip-wrap">${R.SCOPES.map(s => `<button type="button" class="chip" data-tkeep="${s}">${esc(R.SCOPE_LABEL[s])}</button>`).join('')}</div></details>`;

// A coach's messages, kept apart from Muhammad (an assistant) and from the requests above (19 Dec 2026, journey brief).
function coachHTML() {
  const c = X.coach?.() || { n: 0 }; if (!c.n) return '';
  return `<div class="card stack" id="talkCoachMsg"><span class="eyebrow">From your coach</span><b>${c.n} new message${c.n === 1 ? '' : 's'} from ${esc(c.from)}</b>
    <button type="button" class="ghost" data-talk-coach>Read</button></div>`;
}
export function renderTalk() {
  const root = $('#talkRoot'); if (!root || !X) return;
  const S = X.S, now = Date.now();
  R.syncSupportPromise(S, now); R.purge(S, now);
  const st = supportState(S.mindShare, now), shared = R.list(S, now).filter(r => r.scope === 'share').length;
  root.innerHTML = `
    <div class="card stack" id="talkSafety"><p class="small" style="margin:0"><b>In danger, or might hurt yourself?</b> Don't wait for a reply.</p>
      <button type="button" class="ghost sm" data-go="help">Help now</button></div>
    ${promisesHTML(S, now)}
    ${coachHTML()}
    <div class="card stack" id="talkModes">
      <div class="chip-wrap" role="group" aria-label="How can QK help?">${T.MODES.map(m => `<button type="button" class="chip${m.id === mode ? ' on' : ''}" data-tmode="${m.id}" aria-pressed="${m.id === mode}">${esc(m.label)}</button>`).join('')}</div>
      <p class="muted small" style="margin:0" id="talkNote">${esc(T.MODES.find(m => m.id === mode).note)}</p>
      ${mode === 'person' ? `<p class="small" style="margin:0" id="talkHours">${esc(T.staffingLine())}</p>${st && st !== 'withdrawn' ? `<p class="small" style="margin:0" id="talkAsked"><b>You asked for support.</b> ${esc(supportLine(S.mindShare, now, { signedIn: !!S.cloud?.session, online: navigator.onLine !== false }).replace(/call a number above/g, 'use Help now above'))}</p>` : ''}` : ''}
      ${mode === 'plan' ? '' : `<label class="field">${mode === 'person' ? 'Anything you want to say first (stays on this phone)' : 'What\'s on your mind?'}<textarea id="talkText" rows="3" maxlength="1000" dir="auto"></textarea></label>`}
      <button type="button" class="cta" id="talkSend">${mode === 'plan' ? 'Open today\'s session' : mode === 'person' ? (st && st !== 'withdrawn' ? 'Send' : 'Ask a person to get back to me') : 'Send'}</button>
    </div>
    ${replyHTML(last)}
    <div class="card stack" id="talkAssistant"><span class="eyebrow">The app's assistant</span><b>Muhammad</b>
      <p class="muted small" style="margin:0">Muhammad is the app's automated assistant, not a person. He replies straight away about food, training and where things are in the app. Type, or talk out loud.</p>
      <div class="btn-row" style="flex-wrap:wrap"><button type="button" class="ghost" data-talk-chat>Chat with Muhammad</button><button type="button" class="ghost" data-talk-voice>Talk out loud</button></div></div>
    <p class="muted small" style="margin:0 4px" id="talkMemLine">${shared ? `Your coach sees ${shared} thing${shared > 1 ? 's' : ''} you chose to share.` : 'Your coach sees nothing you write here unless you choose to share it.'} <button type="button" class="linkbtn small" data-go="progress" data-scrollto="#rememberCard" id="talkManage">What QK remembers</button></p>`;
}

function sendTalk() {
  const S = X.S, now = Date.now(), text = ($('#talkText')?.value || '').trim();
  lastText = text;
  last = T.respond(mode, text, { asked: mode === 'decide' ? decideAsked : 0 });
  if (mode === 'decide' && !last.safety) decideAsked += last.questions.length;
  if (!last.safety && mode === 'plan') { last = null; renderTalk(); return X.changePlan?.(); }
  if (!last.safety && mode === 'person') return askPerson();
  renderTalk();
  if (last.safety === 'crisis' || last.safety === 'urgent-body') X.toast?.('Your safety comes first: Help now has the numbers.');
}
function askPerson() {
  const S = X.S, now = Date.now(), st = supportState(S.mindShare, now);
  if (!st || st === 'withdrawn') { askSupport(S, now); R.syncSupportPromise(S, now); X.persist(); X.toast?.(navigator.onLine ? SUPPORT_TOAST.sending : SUPPORT_TOAST.offline); X.syncNow?.(); }
  last = null; mode = 'person'; renderTalk();
}
function offer(o) {
  const S = X.S, now = Date.now();
  if (o === 'help') return X.go('help');
  if (o === 'person' || o === 'ask') return askPerson();
  if (o === 'listen') { mode = 'listen'; last = T.respond('listen', ''); return renderTalk(); }
  if (o === 'rehab') return X.go('rehab');
  if (o === 'guard') { // the existing "sore" list: today's training leaves these areas out (js/personal.js personalDay)
    const p = (S.profile ||= {}); p.pain = [...new Set([...(p.pain || []), ...(last?.areas || [])])]; p.painSince = { ...(p.painSince || {}) }; (last?.areas || []).forEach(a => { p.painSince[a] ||= now; });
    X.persist(); X.toast?.(`Marked as sore: ${(last?.areas || []).join(', ')}. Training goes easy on it until you say it's better.`);
  }
}

/* ---------- What QK remembers ---------- */
function recHTML(r, now) {
  const ed = r.edits.at(-1);
  return `<div class="stack mem-rec" data-rec="${esc(r.id)}" data-type="${r.type}" data-scope="${r.scope}" style="border-top:1px solid var(--line);padding-top:8px">
    <span class="eyebrow">${esc(R.TYPE_LABEL[r.type])}${r.sensitivity === 'sensitive' ? ' · private' : ''}</span>
    ${editing === r.id ? `<label class="field">Your words<input id="memEditText" value="${esc(r.wording)}" maxlength="${R.MAX_WORDING}"></label><div class="row" style="gap:8px"><button type="button" class="cta sm" data-memsave="${esc(r.id)}">Save</button><button type="button" class="ghost sm" data-memcancel>Cancel</button></div>`
      : `<p style="margin:0" class="mem-words">“${esc(r.wording)}”</p>`}
    <p class="muted small" style="margin:0">${r.use ? `Used for: ${esc(r.use)} · ` : ''}${r.source === 'app' ? 'QK noticed this; you confirmed it' : 'You told QK'} on ${esc(day(r.createdAt))}${r.expiresAt && r.scope !== 'now' ? ` · until ${esc(day(r.expiresAt))}` : ''}</p>
    ${ed ? `<p class="small mem-changed" style="margin:0">You changed this on ${esc(day(ed.at))}. It used to say “${esc(ed.from)}”.</p>` : ''}
    ${r.sensitivity === 'sensitive' ? '<p class="muted small" style="margin:0">Private: never shown on your lock screen or in notifications.</p>' : ''}
    <div class="chip-wrap" role="group" aria-label="Who can see this">${R.SCOPES.map(s => `<button type="button" class="chip${s === r.scope ? ' on' : ''}" data-memscope="${s}" aria-pressed="${s === r.scope}">${esc(R.SCOPE_LABEL[s])}</button>`).join('')}</div>
    <p class="muted small" style="margin:0">${esc(R.SCOPE_NOTE[r.scope])}</p>
    <div class="row" style="gap:12px;flex-wrap:wrap">
      <button type="button" class="linkbtn small" data-memedit="${esc(r.id)}">Edit</button>
      ${r.type === 'goal' ? `<button type="button" class="linkbtn small" data-memgoal="${esc(r.id)}">I've reached this goal</button>` : ''}
      ${r.type === 'hypothesis' ? `<button type="button" class="linkbtn small" data-memwrong="${esc(r.id)}">That's wrong</button>` : ''}
      <button type="button" class="linkbtn small" data-memexpire="${esc(r.id)}">Stop using this now</button>
      <button type="button" class="linkbtn small" data-memforget="${esc(r.id)}">Forget</button>
    </div></div>`;
}
// Goal reached (owner's brief §4, 17 Dec 2026): each choice shows what it will do first (a preview), and changes
// nothing until the client confirms. "Finish" leaves a private plan summary to keep. Membership is never touched.
const goalCtx = S => {
  const g = R.list(S, Date.now()).find(r => r.type === 'goal' && r.id === (goalOpen || S.goalNext?.goalId)) || null, cur = S.profile?.goal;
  return { synced: !!(S.cloud?.session && S.cloud?.coach), goalText: g?.wording || '', goalOptions: PHYSICAL_GOALS.filter(x => x.goal !== cur).map(x => ({ id: x.goal, label: x.label, sub: x.sub })) };
};
function goalHTML() {
  if (!goalOpen && !goalReply) return '';
  const S = X.S;
  if (goalReply) return `<div class="card stack" id="goalReached"><p style="margin:0" id="goalReply">${esc(goalReply)}</p>${goalSummary ? `<pre class="small" id="goalSummary" style="white-space:pre-wrap;margin:0;font:inherit">${esc(goalSummary)}</pre>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost sm" id="goalSummarySave">Download my plan</button></div>` : ''}</div>`;
  if (goalPick) {
    const v = M.goalPreview(S, goalPick, Date.now(), goalCtx(S));
    return `<div class="card stack" id="goalReached" data-preview="${esc(goalPick)}"><span class="eyebrow">Before anything changes</span><h3 class="display" style="margin:0">${esc(v.title)}</h3>
      ${v.lines.map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}
      ${goalPick === 'new' && v.goalOptions.length ? `<ul class="small" id="goalOptions" style="margin:0;padding-left:18px">${v.goalOptions.map(o => `<li><b>${esc(o.label)}</b>: ${esc(o.sub)}</li>`).join('')}</ul>` : ''}
      ${v.summary ? `<pre class="small" id="goalSummaryPreview" style="white-space:pre-wrap;margin:0;font:inherit">${esc(v.summary.text)}</pre>` : ''}
      <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="cta sm" data-goalok="${esc(goalPick)}">${esc(v.confirm)}</button><button type="button" class="ghost sm" data-goalback>Back</button></div></div>`;
  }
  return `<div class="card stack" id="goalReached"><h3 class="display" style="margin:0">${esc(M.GOAL_REACHED.title)}</h3>
    <div class="stack">${M.GOAL_REACHED.options.map(o => `<button type="button" class="ghost" data-goalnext="${o.id}">${esc(o.label)}</button>`).join('')}</div>
    <p class="muted small" style="margin:0">${esc(M.GOAL_REACHED.note)}</p></div>`;
}
export function renderRemember() {
  const root = $('#rememberRoot'); if (!root || !X) return;
  const S = X.S, now = Date.now(); R.syncSupportPromise(S, now);
  const recs = R.list(S, now).filter(r => r.type !== 'promise'), old = R.list(S, now, { include: ['expired'] }), prom = R.openPromises(S, now), on = R.memoryOn(S);
  root.innerHTML = `
    <p class="muted small" style="margin:0">Only what you choose, in your own words. You can change, stop or forget any of it. Your coach sees only what you mark “Share with my coach”.</p>
    <label class="check"><input type="checkbox" id="memOn" ${on ? 'checked' : ''}> Let QK remember things I choose</label>
    ${on ? '' : '<p class="small" style="margin:0" id="memOffNote">Memory is off. Anything you say is used just now, then deleted. General coaching carries on as normal.</p>'}
    ${goalHTML()}
    <div class="stack" id="memList">${recs.length ? recs.map(r => recHTML(r, now)).join('') : '<p class="empty" id="memEmpty">Nothing remembered yet.</p>'}</div>
    ${prom.length ? `<div class="stack" id="memPromises"><span class="eyebrow">What we promised you</span>${prom.map(p => `<p class="small" style="margin:0" data-promise="${esc(p.id)}"><b>${esc(p.wording)}</b> ${esc(R.promiseStatus(p, now).text)}</p>`).join('')}</div>` : ''}
    ${old.length ? `<details class="small" id="memExpired"><summary>Stopped using (${old.length})</summary>${old.map(r => `<p style="margin:4px 0" data-rec="${esc(r.id)}">“${esc(r.wording)}” <span class="muted">stopped ${esc(day(r.expiredAt || r.expiresAt))}</span> <button type="button" class="linkbtn small" data-memforget="${esc(r.id)}">Forget</button></p>`).join('')}</details>` : ''}
    <details class="small" id="memAdd"><summary>Tell QK something to remember</summary><div class="stack" style="margin-top:8px">
      <label class="field">What is it?<select id="memType">${['goal', 'preference', 'barrier'].map(t => `<option value="${t}">${esc(R.TYPE_LABEL[t])}</option>`).join('')}</select></label>
      <label class="field">In your words<input id="memText" maxlength="${R.MAX_WORDING}" dir="auto"></label>
      <label class="field">Until (optional, for a one-off)<input id="memUntil" type="date"></label>
      <div class="chip-wrap" role="group" aria-label="Keep it">${R.SCOPES.map(s => `<button type="button" class="chip" data-memadd="${s}">${esc(R.SCOPE_LABEL[s])}</button>`).join('')}</div>
      <p class="muted" style="margin:0">“Just now” is used in this conversation only, then deleted.</p></div></details>
    <button type="button" class="ghost sm" id="memExport">Export what QK remembers</button>`;
}

/* ---------- Membership ---------- */
export function renderMembership() {
  const root = $('#memberRoot'); if (!root || !X) return;
  const S = X.S, now = Date.now(), v = M.view(S, now), ci = M.checkIn(S);
  root.innerHTML = `
    <div class="stack" id="memberView">${v.available ? `<dl class="small" style="margin:0;display:grid;grid-template-columns:auto 1fr;gap:4px 12px">${v.rows.map(([k, val]) => `<dt class="muted">${esc(k)}</dt><dd style="margin:0">${esc(val)}</dd>`).join('')}</dl>${v.staleText ? `<p class="muted small" style="margin:0">${esc(v.staleText)}</p>` : ''}`
      : `<p style="margin:0" id="memberNone">${esc(v.text)}</p>`}</div>
    <div class="stack" id="memberCheckin"><span class="eyebrow">Change how often we check in</span>
      <div class="chip-wrap" role="group" aria-label="How often we check in">${M.CHECKIN.map(c => `<button type="button" class="chip${c.id === ci ? ' on' : ''}" data-checkin="${c.id}" aria-pressed="${c.id === ci}">${esc(c.label)}</button>`).join('')}</div>
      <p class="muted small" style="margin:0">${esc(M.CHECKIN_NOTE)}</p></div>
    <div class="stack" id="memberChange"><span class="eyebrow">Change my membership</span>
      <p class="small" style="margin:0">${esc(M.changeText(S))}</p>
      <button type="button" class="ghost sm" id="memberAsk">Ask QK about my membership</button></div>
    <div class="stack" id="memberRoutes"><span class="eyebrow">Always here</span>
      <p class="small" style="margin:0">Help, pausing, cancelling and your data never need a sales call.</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost sm" data-memroute="help">Get help now</button><button type="button" class="ghost sm" data-memroute="pause">Pause or cancel</button><button type="button" class="ghost sm" data-memroute="export">Export my data</button></div></div>`;
}

export function initTalk(x) {
  X = x;
  document.addEventListener('click', e => {
    // One support entry (19 Dec 2026): Muhammad and the coach's messages are opened from Talk to QK.
    const a = e.target.closest?.('[data-talk-chat],[data-talk-voice],[data-talk-coach]');
    if (a) { if (a.hasAttribute('data-talk-coach')) return X.openCoach?.(); return X.assistant?.({ talk: a.hasAttribute('data-talk-voice') }); }
    const t = e.target.closest?.('[data-tmode],#talkSend,[data-toffer],[data-tkeep],[data-presolve],[data-memedit],[data-memsave],[data-memcancel],[data-memscope],[data-memexpire],[data-memforget],[data-memwrong],[data-memgoal],[data-goalnext],[data-goalok],[data-goalback],#goalSummarySave,[data-memadd],#memExport,[data-checkin],#memberAsk,#toMembership,[data-memroute]');
    if (!t) return;
    const S = X.S, now = Date.now(), rid = t.closest('[data-rec]')?.dataset.rec;
    if (t.dataset.tmode) { mode = t.dataset.tmode; last = null; decideAsked = 0; return renderTalk(); }
    if (t.id === 'talkSend') return sendTalk();
    if (t.dataset.toffer) return offer(t.dataset.toffer);
    if (t.dataset.tkeep) { const r = R.add(S, { type: 'barrier', wording: lastText, scope: t.dataset.tkeep, use: 'So QK remembers what you said', via: 'talk' }, now); X.persist(); X.toast?.(r.error ? 'Nothing to keep.' : t.dataset.tkeep === 'now' ? 'Used just now, then deleted.' : 'Kept. You can change or forget it in Me › What QK remembers.'); return renderTalk(); }
    if (t.dataset.presolve) { R.resolvePromise(S, t.dataset.presolve, now); X.persist(); X.toast?.('Thanks for telling us. Closed.'); renderTalk(); return renderRemember(); }
    if (t.id === 'toMembership') { const d = $('#memberCard'); if (d) { d.open = true; renderMembership(); setTimeout(() => d.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); } return; }
    if (t.dataset.memedit) { editing = t.dataset.memedit; renderRemember(); $('#memEditText')?.focus(); return; }
    if (t.dataset.memcancel != null) { editing = null; return renderRemember(); }
    if (t.dataset.memsave) { R.edit(S, t.dataset.memsave, $('#memEditText')?.value, now); editing = null; X.persist(); X.toast?.('Updated. QK uses your new words from now on.'); return renderRemember(); }
    if (t.dataset.memscope && rid) { R.rescope(S, rid, t.dataset.memscope, now); X.persist(); X.toast?.(R.SCOPE_NOTE[t.dataset.memscope]); return renderRemember(); }
    if (t.dataset.memexpire) { R.expire(S, t.dataset.memexpire, now); X.persist(); X.toast?.('QK has stopped using that.'); return renderRemember(); }
    if (t.dataset.memforget) { if (!confirm('Forget this? It is deleted from this phone, with anything worked out from it.')) return; R.forget(S, t.dataset.memforget); X.persist(); X.toast?.('Forgotten.'); return renderRemember(); }
    if (t.dataset.memwrong) { R.forget(S, t.dataset.memwrong, { wrong: true }); X.persist(); X.toast?.('Thanks. QK won\'t suggest that again.'); return renderRemember(); }
    if (t.dataset.memgoal) { R.goalReached(S, t.dataset.memgoal, now); goalOpen = t.dataset.memgoal; goalReply = null; goalPick = null; goalSummary = null; X.persist(); return renderRemember(); }
    if (t.dataset.goalnext) { goalPick = t.dataset.goalnext; return renderRemember(); } // preview first, nothing changes yet
    if (t.dataset.goalback != null) { goalPick = null; return renderRemember(); }
    if (t.dataset.goalok) {
      const r = M.afterGoal(S, t.dataset.goalok, now, { goalText: goalCtx(S).goalText }); goalReply = r?.reply || null; goalSummary = t.dataset.goalok === 'finish' ? S.goalNext?.summary || null : null;
      goalOpen = null; goalPick = null; X.persist(); renderRemember(); return renderMembership();
    }
    if (t.id === 'goalSummarySave') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([S.goalNext?.summary || ''], { type: 'text/plain' })); a.download = `my-plan-${new Date(now).toISOString().slice(0, 10)}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3); return; }
    if (t.dataset.memadd) {
      const until = $('#memUntil')?.value ? new Date($('#memUntil').value + 'T23:59:59').getTime() : 0;
      const r = R.add(S, { type: $('#memType')?.value, wording: $('#memText')?.value, scope: t.dataset.memadd, until: until > now ? until : 0, via: 'settings', use: 'So QK can coach you the way you asked' }, now);
      if (r.error) return X.toast?.('Write it in your own words first.');
      X.persist(); X.toast?.(t.dataset.memadd === 'now' ? 'Used just now, then deleted.' : 'Kept.'); return renderRemember();
    }
    if (t.id === 'memExport') return downloadJSON(`qk-remembers-${new Date(now).toISOString().slice(0, 10)}.json`, R.exportData(S, now));
    if (t.dataset.checkin) { M.setCheckIn(S, t.dataset.checkin, now); X.persist(); X.toast?.(`Check-ins: ${M.CHECKIN.find(c => c.id === t.dataset.checkin).label.toLowerCase()}. Your membership is unchanged.`); return renderMembership(); }
    if (t.dataset.memroute) {
      const r = t.dataset.memroute;
      if (r === 'help') { X.go?.('help'); return; } // 19 Dec 2026: the Help now screen, not Home's old help card (gone)
      if (r === 'export') { const b = $('#backupBtn'); if (b) { b.scrollIntoView({ behavior: 'smooth', block: 'center' }); b.focus(); } return; }
      X.assistant?.(); setTimeout(() => { const a = $('#chatText'); if (a && !a.value) { a.value = 'I would like to pause or cancel my membership. What is the status?'; a.focus(); } }, 400); return; // the client sends it, not the app
    }
    if (t.id === 'memberAsk') { X.assistant?.(); setTimeout(() => { const a = $('#chatText'); if (a && !a.value) { a.value = 'I have a question about my membership.'; a.focus(); } }, 400); }
  });
  document.addEventListener('change', e => {
    if (e.target.id !== 'memOn') return;
    const S = X.S, now = Date.now();
    if (e.target.checked) { R.allowMemory(S, now); X.persist(); return renderRemember(); }
    if (!confirm('Turn memory off? Everything QK remembers about you is deleted from this phone, with anything worked out from it. Promises the team made you stay until you close them.')) { e.target.checked = true; return; }
    R.withdraw(S, now); X.persist(); X.toast?.('Memory off. Everything QK remembered is deleted.'); renderRemember();
  });
}
