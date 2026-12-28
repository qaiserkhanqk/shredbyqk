// "Talk to Muhammad" (#talk, from the top bar on every screen), "What QK remembers" and "Membership" (both in Me → Settings).
// Logic: js/talk.js, js/remember.js, js/membership.js (QK coaching-intelligence brief, 17 Dec 2026). Nothing here is
// sent anywhere except a support request the client asks for (the existing js/dash.js path) and, at the next sync,
// items the client chose to "Share with my coach" (js/sync.js withShared).
import * as T from './talk.js';
import * as R from './remember.js';
import * as M from './membership.js';
import { askSupport, supportState, SUPPORT_TOAST, supportToast } from './dash.js';
import { supportLine } from './helpnow.js';
import { downloadJSON } from './diagnostics.js';
import { PHYSICAL_GOALS } from './journey.js';
import { isStudio } from './studio-shell.js';
import * as AQ from './askqk.js';
import * as AP from './assistant-policy.js'; // the one shared safety and intent policy (23 Dec 2026)
import * as MU from './maternal-urgent.js'; // which stage the app was told, and the neutral exercise hold (26 Dec 2026)
import * as JB from './journal-bounds.js'; // one line per composer: what it is, who reads it, where it is kept
import { renderVoiceNote } from './voice-note-ui.js'; // voice notes: private by default, an explicit Send

let decideAsked = 0; // questions shown in this "Help me decide" thread (one at a time, js/talk.js)
let X = null, mode = 'listen', last = null, lastText = '', editing = null, goalOpen = null, goalReply = null, goalPick = null, goalSummary = null;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const OFFER = { help: 'Help now', person: 'Ask a person to get back to me', ask: 'Ask a person to get back to me', listen: 'Just listen for now', guard: 'Go easy on it today', rehab: 'Open Rehab' };

/* ---------- Talk to Muhammad ---------- */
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
  return `<div class="card stack" id="talkCoachMsg"><span class="eyebrow">From your coach</span>${isStudio() ? '<span class="st-badge st-person" id="talkCoachPerson">A person · written by your coach, not the app</span>' : ''}<b>${c.n} new message${c.n === 1 ? '' : 's'} from ${esc(c.from)}</b>
    <button type="button" class="ghost" data-talk-coach>Read</button></div>`;
}
export function renderTalk() {
  const root = $('#talkRoot'); if (!root || !X) return;
  const S = X.S, now = Date.now();
  R.syncSupportPromise(S, now); R.purge(S, now);
  const st = supportState(S.mindShare, now), shared = R.list(S, now).filter(r => r.scope === 'share').length;
  if (isStudio()) { root.innerHTML = studioTalkHTML(S, now, st, shared); renderVoiceNote(); return; } // QK Studio (20 Dec 2026): same ids and handlers
  root.innerHTML = `${askHTML()}
    <div class="card stack" id="talkSafety"><p class="small" style="margin:0"><b>In danger, or might hurt yourself?</b> Don't wait for a reply.</p>
      <button type="button" class="ghost sm" data-go="help">Help now</button></div>
    ${promisesHTML(S, now)}
    ${coachHTML()}
    <div class="card stack" id="talkModes">
      <div class="chip-wrap" role="group" aria-label="How can QK help?">${T.MODES.map(m => `<button type="button" class="chip${m.id === mode ? ' on' : ''}" data-tmode="${m.id}" aria-pressed="${m.id === mode}">${esc(m.label)}</button>`).join('')}</div>
      <p class="muted small" style="margin:0" id="talkNote">${esc(T.MODES.find(m => m.id === mode).note)}</p>
      ${mode === 'person' ? `<p class="small" style="margin:0" id="talkHours">${esc(T.staffingLine())}</p>${st && st !== 'withdrawn' ? `<p class="small" style="margin:0" id="talkAsked"><b>You asked for support.</b> ${esc(supportLine(S.mindShare, now, { signedIn: !!S.cloud?.session, online: navigator.onLine !== false }).replace(/call a number above/g, 'use Help now above'))}</p>` : ''}` : ''}
      ${mode === 'plan' ? '' : `<label class="field">${mode === 'person' ? 'Anything you want to say first (stays on this phone)' : 'What\'s on your mind?'}<textarea id="talkText" rows="3" maxlength="1000" dir="auto"></textarea></label>${mode === 'person' ? '' : JB.kindHTML('ai', { kept: false })}`}
      <button type="button" class="cta" id="talkSend">${mode === 'plan' ? 'Open today\'s session' : mode === 'person' ? (st && st !== 'withdrawn' ? 'Send' : 'Ask a person to get back to me') : 'Send'}</button>
    </div>
    ${replyHTML(last)}
    <div class="card stack" id="talkAssistant"><span class="eyebrow">The app's assistant</span><b>Muhammad</b>
      <p class="muted small" style="margin:0">Muhammad is the app's automated assistant, not a person. He replies straight away about food, training and where things are in the app. Type, or talk out loud.</p>
      <div class="btn-row" style="flex-wrap:wrap"><button type="button" class="ghost" data-talk-chat>Chat with Muhammad</button><button type="button" class="ghost" data-talk-voice>Speak and listen</button></div></div>
    <div id="voiceNoteCard"></div><p class="muted small" style="margin:0 4px" id="talkMemLine">${shared ? `Your coach sees ${shared} thing${shared > 1 ? 's' : ''} you chose to share.` : 'Your coach sees nothing you write here unless you choose to share it.'} <button type="button" class="linkbtn small" data-go="progress" data-scrollto="#rememberCard" id="talkManage">What QK remembers</button></p>`;
  renderVoiceNote(); // 23 Dec 2026: the voice-note card (js/voice-note-ui.js) is drawn into #voiceNoteCard
}

/* ---------- Ask Muhammad from an item (QK Wellness Lab brief §11, 20 Dec 2026; logic js/askqk.js) ----------
   Any screen can offer it with a button: <button data-askqk="meal:<entry id>">Ask Muhammad</button> (kinds: meal, exercise
   "<at>|<ex>", result "<test>@<at>", checkin "<YYYY-MM-DD>"). The button passes only that reference. The record is read
   here, after the account check (and, for results and check-ins, a tap on "Use this record" each time). "Back to …"
   returns through the app's own back stack to the same screen, scroll and focus, and puts back any unsaved typing. A
   running rest timer is never touched (it runs on its own clock in js/app.js). */
let ask = null; // { ref, from, fields: [{ key, value }], allow }
const SCREEN_NAME = { food: 'Nutrition', train: 'Training', workout: 'your workout', bloods: 'Blood results', brain: 'Mind', braincheck: 'Brain check', today: 'Home', longevity: 'Longevity', rehab: 'Rehab', report: 'Week in review', combine: 'Performance lab', talk: 'Coach' };
const uidNow = () => { try { return X?.uid?.() || null; } catch { return null; } };
function fieldsOn(screenId) {
  const sc = document.getElementById(screenId); if (!sc) return [];
  return AQ.snapshotFields([...sc.querySelectorAll('input[id],textarea[id],select[id]')].filter(f => !['file', 'password', 'hidden'].includes(f.type)).map(f => ({ key: '#' + f.id, type: f.type, value: f.value, checked: f.checked })));
}
export function askFrom(kind, id, from = document.querySelector('.screen.on')?.id || 'today') {
  const ref = AQ.askRef(kind, id, uidNow()); if (!ref || !X) return false;
  // Asked on Coach itself (20 Dec 2026, walkthrough): "back" closes the answer and stays on Coach, the original task.
  ask = { ref, from: from === 'talk' ? (ask?.from || 'talk') : from, fields: from === 'talk' ? (ask?.fields || []) : fieldsOn(from), allow: false };
  if (document.querySelector('.screen.on')?.id === 'talk') renderTalk(); else X.go('talk');
  return true;
}
function restoreFields(fields) {
  for (const f of fields || []) {
    const el = document.querySelector(f.key); if (!el) continue;
    if (typeof f.value === 'boolean') { if (el.checked !== f.value) { el.checked = f.value; el.dispatchEvent(new Event('change', { bubbles: true })); } continue; }
    if (el.value !== f.value) { el.value = f.value; el.dispatchEvent(new Event('input', { bubbles: true })); }
  }
}
// 23 Dec 2026: the "About your day" section is .st-aboutday, never .st-day. .st-day is the week-strip day button
// (css/studio.css), and its invisible tap layer (css/styles.css, .st-day::after) covered this whole section, so no
// question here could be tapped.
function askBack() {
  const a = ask; ask = null;
  if (a?.from === 'talk') { renderTalk(); document.getElementById('stDayQs')?.scrollIntoView({ block: 'center' }); return; }
  const back = document.querySelector('#talk > .back');
  if (back) back.click(); else X.go(a?.from || 'today');
  // The screen redraws on arrival; put the unsaved typing back after it has.
  if (a?.fields?.length) setTimeout(() => restoreFields(a.fields), 250);
}
const KIND_TITLE = { meal: 'About this meal', exercise: 'About this set', result: 'About this result', checkin: 'About this check-in' };
function askHTML() {
  if (!ask) return '';
  const a = AQ.answer(X.S, ask.ref, { uid: uidNow(), now: Date.now(), allowSensitive: ask.allow });
  const backTo = SCREEN_NAME[ask.from] || 'where you were';
  const sec = (title, id, body) => `<section class="st-ask-sec" id="${id}" aria-labelledby="${id}H"><h3 class="st-ask-h" id="${id}H">${esc(title)}</h3>${body}</section>`;
  const lines = a.sections.record.map(l => `<li><span>${esc(l.text)}</span><span class="st-ask-src">${esc(l.date)} · ${esc(l.source)}</span></li>`).join('');
  const calc = a.sections.calc.map(l => `<li>${esc(l)}</li>`).join('');
  const res = a.sections.research.map(r => `<li><span>${esc(r.text)}</span>${r.source ? `<span class="st-ask-src">Source: ${esc(r.source)}${r.strength && r.strength !== 'none' ? ` · ${esc(r.strength)} evidence` : ''}</span>` : '<span class="st-ask-src">No published source on file</span>'}</li>`).join('');
  const body = a.status === 'needs-permission'
    ? `<p class="small" style="margin:0" id="askPerm">${esc(AQ.PERMISSION_TEXT)}</p><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="cta sm" id="askAllow">Use this record</button><button type="button" class="ghost sm" id="askBack2" data-askback>Not now</button></div>`
    : a.status !== 'ok' ? `<p class="small" style="margin:0" id="askGone">${esc(a.missing[0] || 'Nothing to answer from.')}</p>`
    : `${a.urgent ? `<p class="small st-ask-urgent" id="askUrgent" role="alert" style="margin:0"><b>${esc(a.urgent)}</b></p>` : ''}
      ${sec(AQ.SECTION.record, 'askRecord', `<ul class="st-ask-list">${lines}</ul>`)}
      ${sec(AQ.SECTION.calc, 'askCalc', `<ol class="st-ask-list">${calc}</ol>`)}
      ${a.missing.length ? `<div class="st-ask-missing" id="askMissing"><span class="st-eyebrow">Not on file</span><ul class="st-ask-list">${a.missing.map(m => `<li>${esc(m)}</li>`).join('')}</ul></div>` : ''}
      ${sec(AQ.SECTION.research, 'askResearch', `<ul class="st-ask-list">${res}</ul>`)}`;
  return `<div class="card stack st-ask" id="askQK" data-kind="${esc(ask.ref.kind)}" data-status="${esc(a.status)}">
    <span class="st-eyebrow">Ask Muhammad</span><h2 class="st-ask-title">${esc(KIND_TITLE[ask.ref.kind] || 'About this item')}</h2>
    <p class="st-badge" id="askAuto"><span aria-hidden="true">⚙︎</span> Automated · ${esc(a.automated)}</p>
    ${body}
    <p class="muted small" style="margin:0">QK never diagnoses or prescribes here. Something wrong in your record? Correct it where you logged it, and this answer changes with it.</p>
    <button type="button" class="ghost" id="askBack" data-askback>Back to ${esc(backTo)}</button>
  </div>`;
}
// "About your day": up to three questions, each about a real record of the person's own. None without a record.
function dayQuestions(S, now) {
  const out = [];
  const meals = (S.food?.log || []).filter(e => e?.id && e.at <= now && new Date(e.at).toDateString() === new Date(now).toDateString()).sort((a, b) => b.at - a.at);
  if (meals[0]) out.push({ ask: `meal:${meals[0].id}`, q: 'What\'s left for today?', from: 'Your food log', icon: 'food' });
  const sets = (S.sessions || []).filter(x => x?.ex && x.at <= now && x.kg > 0).sort((a, b) => b.at - a.at);
  if (sets[0]) out.push({ ask: `exercise:${sets[0].at}|${sets[0].ex}`, q: `How did my last ${sets[0].name || 'set'} compare?`, from: 'Your training log', icon: 'train' });
  const mood = (S.moodLog || []).filter(x => x?.day && typeof x.mood === 'number').sort((a, b) => (a.day < b.day ? 1 : -1));
  if (mood[0]) out.push({ ask: `checkin:${mood[0].day}`, q: 'How have my check-ins changed?', from: 'Your check-ins (private: QK asks first)', icon: 'mind' });
  return out;
}
const ICON = {
  food: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10"/>',
  train: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
  mind: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 3 5 3 3 0 0 0 5 1V5a3 3 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-3 5 3 3 0 0 1-5 1"/>',
};
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
function studioTalkHTML(S, now, st, shared) {
  const qs = dayQuestions(S, now);
  return `
    <div class="st-coach-hero" id="stCoachHero"><div class="st-orb" aria-hidden="true"></div><h1 class="st-coach-title">Ask Muhammad</h1>
      <p class="st-sub">Answers come from your own records, with the working shown.</p></div>
    <div class="card stack st-help-first" id="talkSafety"><p class="small" style="margin:0"><b>In danger, or might hurt yourself?</b> Don't wait for a reply.</p>
      <button type="button" class="ghost sm" data-go="help">Help now</button></div>
    ${askHTML()}
    ${promisesHTML(S, now)}
    ${coachHTML()}
    <section class="st-aboutday" aria-labelledby="stDayH"><h2 class="st-sec-h" id="stDayH">About your day</h2>
      ${qs.length ? `<div class="card st-qlist" id="stDayQs">${qs.map(x => `<button type="button" class="st-q" data-askqk="${esc(x.ask)}"><span class="st-q-ic">${svg(x.icon)}</span><span class="st-q-t"><b>${esc(x.q)}</b><span>${esc(x.from)}</span></span><span class="st-q-go" aria-hidden="true">›</span></button>`).join('')}</div>`
      : '<p class="st-note" id="stDayEmpty">Log a meal, a set or a check-in, and QK can answer about it here, with your numbers.</p>'}
    </section>
    <button type="button" class="st-askbar" data-talk-chat id="stAskBar"><span>Ask about meals, focus or training</span><span class="st-askbar-go" aria-hidden="true">→</span></button>
    <p class="st-badge" id="stAssistNote">Automated · Muhammad is the app's assistant, not a person. <button type="button" class="linkbtn small" data-talk-voice>Speak and listen</button></p>
    <details class="card st-more" id="talkModesBox"><summary><b>Other ways QK can help</b></summary>
      <div class="stack" id="talkModes" style="margin-top:10px">
        <div class="chip-wrap" role="group" aria-label="How can QK help?">${T.MODES.map(m => `<button type="button" class="chip${m.id === mode ? ' on' : ''}" data-tmode="${m.id}" aria-pressed="${m.id === mode}">${esc(m.label)}</button>`).join('')}</div>
        <p class="muted small" style="margin:0" id="talkNote">${esc(T.MODES.find(m => m.id === mode).note)}</p>
        ${mode === 'person' ? `<p class="small" style="margin:0" id="talkHours">${esc(T.staffingLine())}</p>${st && st !== 'withdrawn' ? `<p class="small" style="margin:0" id="talkAsked"><b>You asked for support.</b> ${esc(supportLine(S.mindShare, now, { signedIn: !!S.cloud?.session, online: navigator.onLine !== false }).replace(/call a number above/g, 'use Help now above'))}</p>` : ''}` : ''}
        ${mode === 'plan' ? '' : `<label class="field">${mode === 'person' ? 'Anything you want to say first (stays on this phone)' : 'What\'s on your mind?'}<textarea id="talkText" rows="3" maxlength="1000" dir="auto"></textarea></label>${mode === 'person' ? '' : JB.kindHTML('ai', { kept: false })}`}
        <button type="button" class="cta" id="talkSend">${mode === 'plan' ? 'Open today\'s session' : mode === 'person' ? (st && st !== 'withdrawn' ? 'Send' : 'Ask a person to get back to me') : 'Send'}</button>
      </div></details>
    ${replyHTML(last)}
    <div id="voiceNoteCard"></div><p class="muted small" style="margin:0 4px" id="talkMemLine">${shared ? `Your coach sees ${shared} thing${shared > 1 ? 's' : ''} you chose to share.` : 'Your coach sees nothing you write here unless you choose to share it.'} <button type="button" class="linkbtn small" data-go="progress" data-scrollto="#rememberCard" id="talkManage">What QK remembers</button></p>`;
}

function sendTalk() {
  const S = X.S, now = Date.now(), text = ($('#talkText')?.value || '').trim();
  lastText = text;
  // 23 Dec 2026: the one shared policy reads the words first (js/assistant-policy.js). With no safety route, "I only have
  // 20 minutes" opens the time-today preview (or the existing hand-over), and "message my coach" opens Talk to a person.
  // Nothing is changed or sent by the words alone.
  const stage = MU.stageOf(S), pol = AP.screen(text, { source: 'typed', stage });
  if (text && !pol.safety && !T.safetyCheck(text, { stage })) {
    if (pol.intent === 'change-plan') { last = null; renderTalk(); return void AP.onChangePlan(pol.minutes, () => X.changePlan?.()); }
    if (pol.intent === 'help') return X.go('help');
    if (pol.intent === 'contact' && mode !== 'person') { mode = 'person'; last = null; return renderTalk(); }
  }
  last = T.respond(mode, text, { asked: mode === 'decide' ? decideAsked : 0, stage });
  if (last.safety === 'maternal' && last.about === 'self' && MU.fromChat(S, { now })) X.persist?.(); // as in Chat: only "an urgent finding is open", never her words or the sign
  if (mode === 'decide' && !last.safety) decideAsked += last.questions.length;
  if (!last.safety && mode === 'plan') { last = null; renderTalk(); return X.changePlan?.(); }
  if (!last.safety && mode === 'person') return askPerson();
  renderTalk();
  if (['crisis', 'maternal', 'urgent-body'].includes(last.safety)) X.toast?.('Your safety comes first: Help now has the numbers.');
}
function askPerson() {
  const S = X.S, now = Date.now(), st = supportState(S.mindShare, now);
  if (!st || st === 'withdrawn') { askSupport(S, now); R.syncSupportPromise(S, now); X.persist(); X.toast?.(supportToast(!!S.cloud?.session, navigator.onLine)); X.syncNow?.(); }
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
      <button type="button" class="ghost sm" id="memberAsk">Ask Muhammad about my membership</button></div>
    <div class="stack" id="memberRoutes"><span class="eyebrow">Always here</span>
      <p class="small" style="margin:0">Help, pausing, cancelling and your data never need a sales call.</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost sm" data-memroute="help">Get help now</button><button type="button" class="ghost sm" data-memroute="pause">Pause or cancel</button><button type="button" class="ghost sm" data-memroute="export">Export my data</button></div></div>`;
}

export function initTalk(x) {
  X = x;
  document.addEventListener('click', e => {
    // One support entry (19 Dec 2026): Muhammad and the coach's messages are opened from Talk to Muhammad.
    const q = e.target.closest?.('[data-askqk],[data-askback],#askAllow');
    if (q) {
      if (q.id === 'askAllow') { if (ask) { ask.allow = true; renderTalk(); } return; } // this question only; never stored
      if (q.hasAttribute('data-askback')) return askBack();
      const r = AQ.parseAsk(q.dataset.askqk); if (r) { e.preventDefault(); askFrom(r.kind, r.id); } return;
    }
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
      const r = M.afterGoal(S, t.dataset.goalok, now, { goalText: goalCtx(S).goalText }); goalReply = r?.reply || null; goalSummary = t.dataset.goalok === 'finish' ? M.savedSummary(S, now) : null;
      goalOpen = null; goalPick = null; X.persist(); renderRemember(); return renderMembership();
    }
    if (t.id === 'goalSummarySave') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([M.savedSummary(S, now) || ''], { type: 'text/plain' })); a.download = `my-plan-${new Date(now).toISOString().slice(0, 10)}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3); return; }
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
