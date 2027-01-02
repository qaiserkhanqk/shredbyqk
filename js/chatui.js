// "Message QK" in the app: a chat with QK. Muhammad, QK's assistant, replies straight away in the client's own language
// (any language); QK reads every chat and replies himself when it matters (injuries, medicine, money… go straight to
// him). See js/chatbot.js.
// Voice: hold a conversation by voice. The mic types what you say (Urdu, English, Arabic, Hindi), and every reply can
// be played aloud: Muhammad's own voice from the server (tools/chat-assistant.mjs speak()), or the phone's voice.
// With no server set up, the chat runs as a preview on this phone (the coach dashboard demo shows it too).
import { timed, LIMITS } from './fetch-timeout.js';
import * as CFG from './cloud-config.js';
import * as OWN from './owner.js'; // async answers tied to the session they were asked in
const CHAT = CFG.CHAT || {}; // an older cloud-config.js without CHAT still works
import { PHOTO_CONFIG } from './foodphoto.js';
import { aiAllowed } from './aigate.js'; // Muhammad's AI and server voice run on Gemini by default: adults only
import { getLang } from './food-ur.js';
import { loadPlaces, placesLoaded } from './menus.js';
import { listen as listenOnce, listening, stopListening, canListen } from './listen.js';
import { hindiToRoman } from './translit.js';
import { preRoute, needsQK, handoverText, DEFAULT_NAME as BOT_DEFAULT, DEMO_CHAT, speechLang, splitSources, isKnowledge, offlineReply, knowledgeReply, motivateReply, helpCountryOf } from './chatbot.js';
import { activityGate } from './activity-gate.js';
import { returnHold } from './motivate.js';
import { navIntent } from './journey.js';
import { assistIntent, ownFirst, answer as assistAnswer, mealText, notAMeal, coachNotes, placesNeed, PLACES_SHORT_WAIT_MS } from './assist.js';
import { ownIntent, ownAnswer, routeClear, illKnown } from './assist-own.js';
import { replyLang, slang, SLANG_KIND, rtlLines } from './assist-i18n.js';
import { fitFoods } from './food-answer.js'; // his written answers name only foods this member may have (QK, 1 Jan 2027)
import { saysDislike } from './dietvoice.js';
import { parseMeal } from './foodtext.js';
import { notFood } from './not-food.js';
import { readFlags } from './cycle/flags.js';
import * as MU from './maternal-urgent.js'; // urgent warning signs in pregnancy and after a birth: the neutral exercise hold (25 Dec 2026)
import * as AP from './assistant-policy.js'; // the one shared safety and intent policy, and the honest "nobody is connected" wording (23 Dec 2026)
import * as TRIP from './trip.js'; // "I'm going to Dubai for three days": one combined preview, Accept / Review / Keep current (25 Dec 2026)
import * as OUT from './chat-outbox.js'; // message states, merge by stable key, retry, the recovery poll (25 Dec 2026, Brief 01 section 5)
import { localDay } from './local-day.js';
import { journalOf, journalReply } from './journal.js';
import { pastMealOf, pastMealReply } from './past-meal.js'; // "kal dinner mein 2 roti thi": yesterday, on this phone's clock; nothing is logged from it (27 Dec 2026)
import { chatGuard } from './supplements.js'; // the shared dose gate on every assistant reply (20 Dec 2026)
/** A written answer, without the foods this member must not be offered (js/food-answer.js). A safety reply is never touched. */
const forMember = (r, text) => (r?.body && r.entry && !r.safety ? { ...r, body: fitFoods(r.body, X.S, { entry: r.entry, lang: replyLang(text) === 'en' ? 'en' : 'roman' }) } : r);
export { DEMO_CHAT };
/** The activity gate's words when training is off today, else ''. No answer from it is not permission. */
const heldText = S => { try { const g = activityGate(S); return g.exercise ? '' : g.text; } catch { return 'Rest is part of the plan.'; } };
/** For a low mood: may training be brought up at all (28 Dec 2026)? No answer is not permission. */
const quietNow = S => { try { return !!returnHold(S); } catch { return true; } };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const time = iso => { const d = new Date(iso), today = new Date().toDateString() === d.toDateString(); return today ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
// The photo server's /chat only exists on the Node server, not on the Supabase food-vision function.
// Where the assistant is asked for its answer: set on purpose, or the project's own food server (js/chat-outbox.js chatRoute).
export const chatRouteNow = () => OUT.chatRoute({ chatEndpoint: CHAT.endpoint, photoEndpoint: PHOTO_CONFIG.endpoint, adult: aiAllowed() });
const base = () => chatRouteNow().url;
export const chatEndpoint = base;
/** The assistant's name: the client's own choice, or Muhammad. */
const botName = () => (X?.S?.prefs?.botName || BOT_DEFAULT);
// Reading a reply aloud: the phone's own voice, unless a voice server is set on purpose (27 Dec 2026, QK: no paid voice
// now). It used to be guessed from the chat address, so turning chat on would also have sent replies to a voice service.
export const voiceEndpoint = () => String(CHAT.voiceEndpoint || '').trim();
// Languages the mic listens in (the phone's speech recognition needs one).
// Urdu, English and Arabic (QK, 2026-11-30: Hindi confused Urdu speakers). Urdu still listens through the iPhone's Hindi
// recogniser behind the scenes (there is no Urdu one) and always comes out as Roman Urdu.
export const MIC_LANGS = [['ur-PK', 'Urdu · اردو'], ['en-IN', 'English'], ['ar-AE', 'Arabic · العربية']];

let X, rows = [], open = false, pollT = null, waitUntil = 0, rec = null, spoken = new Set(), viaVoice = false;
/** x: { cloud (or null), S, persist, toast } */
export function initChat(x) {
  setTimeout(() => { try { syncAiChatSwitch(); sendAiChat(); } catch {} }, 0);
  X = x;
  $('#chatCard').onclick = openChat;
  // The Muhammad button above the tabs: tap to chat, hold to talk (it opens the chat and starts listening).
  const fab = $('#chatFab');
  if (fab) {
    let holdT = null, held = false;
    fab.addEventListener('pointerdown', () => { held = false; holdT = setTimeout(async () => { held = true; await openChat(); listen(); }, 450); });
    const up = () => { clearTimeout(holdT); if (held) { held = false; stopListening(); } };
    fab.addEventListener('pointerup', up); fab.addEventListener('pointercancel', up); fab.addEventListener('pointerleave', up);
    fab.addEventListener('click', e => { if (held) return e.preventDefault(); if (!open) openChat(); });
    fab.addEventListener('contextmenu', e => e.preventDefault());
  }
  // Reading: the button slides away while scrolling down (so it never covers text) and comes back on scroll up or at the end.
  if (fab) {
    let lastY = scrollY;
    addEventListener('scroll', () => {
      const y = scrollY, atEnd = innerHeight + y >= document.scrollingElement.scrollHeight - 40;
      if (Math.abs(y - lastY) < 8) return;
      fab.classList.toggle('away', y > lastY && y > 80 && !atEnd); lastY = y;
    }, { passive: true });
    // The main action of the screen on view is never under the button (UX & retention brief P0 §2, 17 Dec 2026): on a
    // 375 × 667 phone Training's Start and Nutrition's Log food sit exactly where the button floats. While one is under
    // it, the button steps aside ('tuck', the same slide as 'away'); it comes back as soon as the action moves.
    // Checked on scroll, layout changes, taps and the end of a screen's slide-in only: no timers.
    // Training and Nutrition only. Home keeps the button where it is: chat with Muhammad is one of Home's own actions
    // (tests/food.e2e.cjs opens it from Home), so Home's overlap is a separate decision, not made here.
    const MAIN = '#nextBtn, #planNow [data-logfood], #foodToday button.cta';
    const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    let queued = false;
    const steer = () => {
      queued = false;
      // Where the button rests, not where it is now: offsetLeft/Top ignore the slide-away transform, so stepping aside
      // never makes it look clear and bring it straight back (that flip-flopped on every check).
      const box = { left: fab.offsetLeft, top: fab.offsetTop, right: fab.offsetLeft + fab.offsetWidth, bottom: fab.offsetTop + fab.offsetHeight }, on = document.querySelector('.screen.on');
      const hit = !!on && [...on.querySelectorAll(MAIN)].some(e => e.getClientRects().length && overlaps(box, e.getBoundingClientRect()));
      fab.classList.toggle('tuck', hit);
    };
    const later = () => { if (!queued) { queued = true; requestAnimationFrame(steer); } };
    addEventListener('scroll', later, { passive: true });
    addEventListener('resize', later, { passive: true });
    document.addEventListener('click', later, true);
    document.addEventListener('animationend', later, true); // a screen slides in (.screen 'rise'): check where it settled
    // The body and each screen: a card drawn after the slide-in moves the main button without changing the page height.
    if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(later); ro.observe(document.body); document.querySelectorAll('.screen, .screen > .card').forEach(e => ro.observe(e)); }
    later();
  }
  // Pull the chat down to close it (from the grab bar or the header).
  const sheet = $('#chatSheet .chat-sheet');
  if (sheet) {
    let y0 = null, dy = 0;
    sheet.addEventListener('touchstart', e => { const t = e.target; y0 = t.closest('.grab, .chat-head') ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
    sheet.addEventListener('touchmove', e => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); sheet.style.transform = `translateY(${dy}px)`; }, { passive: true });
    sheet.addEventListener('touchend', () => { if (y0 == null) return; sheet.style.transform = ''; if (dy > 90) closeChat(); y0 = null; dy = 0; });
  }
  $('#chatSheet').onclick = e => {
    const h = e.target.closest('.chat-head [data-chatgo]'); if (h) { closeChat(); X.go?.(h.dataset.chatgo); return; } // "Help now" in the header
    if (e.target.id === 'chatSheet' || e.target.closest('#chatClose')) closeChat();
  };
  if ($('#askOpen')) $('#askOpen').onclick = () => openAssistant();
  if ($('#askMic')) $('#askMic').onclick = () => openAssistant({ talk: true });
  $('#chatForm').onsubmit = e => { e.preventDefault(); send(); };
  // A half-typed message survives closing the chat or the app (25 Dec 2026): kept in the person's own saved state
  // on this phone, written a moment after they stop typing, cleared when it is sent.
  let draftT = null;
  $('#chatText').addEventListener('input', () => { clearTimeout(draftT); draftT = setTimeout(() => { const v = $('#chatText').value.slice(0, 2000); if ((X.S.chatDraft || '') === v) return; if (v) X.S.chatDraft = v; else delete X.S.chatDraft; X.persist(); }, 600); });
  $('#chatText').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  $('#chatMic').onclick = listen;
  $('#chatMicLang').innerHTML = MIC_LANGS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  $('#chatMicLang').value = MIC_LANGS.some(([v]) => v === X.S.chatMicLang) ? X.S.chatMicLang : /^(hi|pa)/.test(X.S.chatMicLang || '') || getLang() === 'ur' ? 'ur-PK' : 'en-IN';
  $('#chatMicLang').onchange = e => { X.S.chatMicLang = e.target.value; X.persist(); };
  $('#chatSpeak').checked = !!X.S.chatSpeak;
  $('#chatSpeak').onchange = e => { X.S.chatSpeak = e.target.checked; X.persist(); if (e.target.checked) { const last = [...rows].reverse().find(r => r.sender !== 'client'); if (last) play(last); } };
  $('#chatThread').onclick = e => {
    const g = e.target.closest('[data-chatgo]'); if (g) { closeChat(); X.go?.(g.dataset.chatgo); return; }
    const tp = e.target.closest('[data-trip]'); if (tp) { const [what, id] = tp.dataset.trip.split('|'), r = rows.find(x => String(x.id) === id); if (!r?.trip) return; try { tripTap(r, what); } catch (err) { console.warn('trip', err); r.tripDone = 'That could not be applied, so nothing was changed.'; } if (!live()) store.set(DEMO_CHAT, rows.slice(-200)); return render(); }
    const rt = e.target.closest('[data-chatretry]'); if (rt) { const r = rows.find(x => x.key === rt.dataset.chatretry); if (r && r.state === 'failed') { r.hold = false; r.tries = 0; r.state = 'queued'; render(); pump(); } return; }
    const un = e.target.closest('[data-chatundo]');
    if (un) { const r = rows.find(x => String(x.id) === un.dataset.chatundo); if (!r?.undo) return; const ok = X.unheard?.(r.undo); r.undone = ok ? 'Undone: back as it was.' : 'Could not undo just now.'; if (ok) delete r.undo; if (!live()) store.set(DEMO_CHAT, rows.slice(-200)); return render(); }
    const pa = e.target.closest('[data-chatpa]');
    if (pa) { const [id, i] = pa.dataset.chatpa.split('|'), r = rows.find(x => String(x.id) === id), act = r?.acts?.[+i]; if (!act) return; closeChat(); X.paDo?.(act.a); return; }
    const ac = e.target.closest('[data-chatact]'), fx = e.target.closest('[data-chatfix]');
    if (ac || fx) {
      const r = rows.find(x => String(x.id) === (ac || fx).dataset[ac ? 'chatact' : 'chatfix']); if (!r?.act) return;
      if (r.act.type === 'start') { r.actDone = ac ? 'Starting…' : 'Opened to change'; if (!live()) store.set(DEMO_CHAT, rows.slice(-200)); render(); closeChat(); (ac ? X.startToday : X.changeSport)?.(); return; }
      if (r.act.type === 'journal') { r.actDone = !ac ? 'Not added' : X.journalAdd(r.act.label) ? '✓ In your journal. Marked for today.' : 'Your journal is full. Take one out in Nutrition first.'; if (ac) { r.go = 'food-journal'; r.goLabel = 'your journal'; } if (!live()) store.set(DEMO_CHAT, rows.slice(-200)); return render(); }
      if (r.act.type === 'week-swap') { if (ac) { const ok = X.weekSwapApply?.(r.act); r.actDone = ok ? `✓ Swapped to ${r.act.title}` : 'It changed since I looked, so nothing was swapped. Open Food to see your week.'; } else { r.actDone = 'Opened Food'; closeChat(); X.go?.('food'); } if (!live()) store.set(DEMO_CHAT, rows.slice(-200)); return render(); }
      if (ac) { const got = X.logMeal(r.act.text); r.actDone = got?.logged?.length ? `✓ Added: ${got.kcal.toLocaleString('en-GB')} kcal` : 'Couldn\'t add that. Tap Fix it.'; }
      else { r.actDone = 'Opened in Food to fix'; closeChat(); X.go?.('food'); setTimeout(() => X.fixMeal?.(r.act.text), 50); }
      if (!live()) store.set(DEMO_CHAT, rows.slice(-200));
      return render();
    }
    const b = e.target.closest('[data-play]'); if (b) play(rows.find(r => String(r.id) === b.dataset.play));
  };
  renderCard();
}
const live = () => !!(X.cloud?.signedIn && X.S.cloud?.coach);
const coachName = () => (live() ? X.S.cloud.coach : 'QK').split(' ')[0];

/** Open Muhammad from "Talk to Muhammad" (19 Dec 2026, client-journey brief §2 step 5: one support entry). talk: true opens
 *  the chat and starts listening, as holding the old floating button did. */
export async function openAssistant({ talk = false } = {}) { if (!X) return; if (!open) await openChat(); if (talk) listen(); }
/** The Today card: shown when connected to a coach (or in preview with no server). */
export function renderCard(unread = X?.S.chatUnread || 0) {
  if ($('#chatFabDot')) $('#chatFabDot').hidden = !unread && !pendingNotes().length;
  if ($('#askDot')) $('#askDot').hidden = !unread && !pendingNotes().length;
  if ($('#talkBtnDot')) $('#talkBtnDot').hidden = !unread && !pendingNotes().length; // the one entry shows the same dot
  const card = $('#chatCard'); if (!card || !X) return;
  card.hidden = true; // the floating chat button opens Muhammad from every screen (QK, 2026-11-30: less on Today)
  card.innerHTML = `<span class="eyebrow">Questions?</span><b>Message ${esc(coachName())}</b><span class="muted small">Type or send a voice message, in any language. ${esc(botName())}, ${esc(coachName())}'s assistant, replies straight away; ${esc(coachName())} reads every chat.</span>${unread ? `<span class="chat-badge" aria-label="${unread} new">${unread}</span>` : ''}`;
}

async function load() {
  if (!live()) { rows = store.get(DEMO_CHAT) || []; return; }
  // The thread belongs to the account signed in when it was asked for: an answer after a sign-out or an account change
  // is dropped, never shown (js/owner.js pin, 19 Dec 2026). load() then ends quietly (callers already ignore errors).
  const pin = OWN.pin(X.cloud), got = await pin.cloud.chat().catch(e => { if (OWN.isStale(e)) return null; throw e; }); if (!got || !pin.live()) return;
  // Merged by stable key, never replaced: a message still being sent, one waiting for a connection and answers given
  // on this phone stay on screen through every refresh (25 Dec 2026; before this `rows = got` dropped them).
  rows = OUT.mergeRows(got, [...rows, ...OUT.fromKept(X.S.chatOutbox, { online: navigator.onLine !== false }).filter(k => !rows.some(r => r.key === k.key))]);
  const unread = rows.filter(r => r.sender !== 'client' && !r.read_at && !r.pendingServer && /^\d+$|^[0-9a-f]{8}-/i.test(String(r.id))).map(r => r.id);
  if (open && unread.length) { X.cloud.chatRead(unread).catch(() => {}); rows.forEach(r => { if (unread.includes(r.id)) r.read_at = new Date().toISOString(); }); }
  X.S.chatUnread = open ? 0 : unread.length; X.persist(); renderCard();
}
/** Called by the app's sync: count new replies, toast once. */
export async function checkReplies() {
  if (!live() || open) return;
  const before = X.S.chatUnread || 0;
  try { await load(); } catch { return; }
  if ((X.S.chatUnread || 0) > before) { const last = [...rows].reverse().find(r => r.sender !== 'client'); X.toast(`${last?.sender === 'coach' ? coachName() : botName()} replied: ${String(last ? guarded(last) : '').slice(0, 80)}`); } // the toast shows the guarded text too (20 Dec 2026)
}

function render() {
  const who = r => r.sender === 'coach' ? `<span class="chat-who qk">${esc(coachName())}</span>` : r.sender === 'assistant' ? `<span class="chat-who">${esc(botName())}</span>` : '';
  const body = $('#chatThread');
  const stick = OUT.shouldStick({ scrollTop: body.scrollTop, clientHeight: body.clientHeight, scrollHeight: body.scrollHeight, justSent }), keepTop = body.scrollTop; justSent = false;
  // The small line under a message of theirs: what is known about it right now, and Retry when it did not go.
  const stateOf = (r, i) => { if (r.sender !== 'client' || !r.key) return ''; const line = OUT.stateLine(r, { coachName: coachName(), botName: botName(), replied: rows.slice(i + 1).some(x => x.sender !== 'client') });
    return line ? `<span class="muted small chat-state" data-state="${esc(r.state)}" role="status">${esc(line)}${r.state === 'failed' ? ` <button type="button" class="linkbtn" data-chatretry="${esc(r.key)}">Try again</button>` : ''}</span>` : ''; };
  body.innerHTML = rows.length ? rows.map((r, i) => `<div class="chat-msg ${r.sender}" dir="auto">${who(r)}${msgHTML(r)}${stateOf(r, i)}${r.sender === 'assistant' ? `<span class="muted small chat-auto">${esc(AP.AUTOMATED_LABEL)}</span>` : ''}${r.go ? `<button type="button" class="chat-go" data-chatgo="${esc(r.go)}">Open ${esc(r.goLabel || '')}</button>` : ''}${r.undo && !r.undone ? `<button type="button" class="chat-go ghost" data-chatundo="${esc(r.id)}">Undo</button>` : r.undone ? `<span class="muted small">${esc(r.undone)}</span>` : ''}${r.acts?.length && !r.actDone ? `<span class="chat-acts">${r.acts.map((x, i) => `<button type="button" class="chat-go${i ? ' ghost' : ''}" data-chatpa="${esc(r.id)}|${i}">${esc(x.label)}</button>`).join('')}</span>` : ''}${r.trip && !r.tripDone ? `<span class="chat-acts"><button type="button" class="chat-go" data-trip="accept|${esc(r.id)}">Accept</button>${r.tripReviewed ? '' : `<button type="button" class="chat-go ghost" data-trip="review|${esc(r.id)}">Review</button>`}<button type="button" class="chat-go ghost" data-trip="keep|${esc(r.id)}">Keep current</button></span>` : r.trip ? `<span class="muted small" role="status">${esc(r.tripDone)}</span>${r.tripId ? `<button type="button" class="chat-go ghost" data-trip="cancel|${esc(r.id)}">Cancel trip plan</button>` : ''}` : ''}${r.act && !r.actDone ? `<span class="chat-acts"><button type="button" class="chat-go" data-chatact="${esc(r.id)}">${r.act.type === 'start' ? 'Start today\'s session' : r.act.type === 'week-swap' ? 'Swap it' : r.act.type === 'journal' ? 'Add to journal' : 'Add to today'}</button><button type="button" class="chat-go ghost" data-chatfix="${esc(r.id)}">${r.act.type === 'start' ? 'Change' : r.act.type === 'week-swap' ? 'Open Food' : r.act.type === 'journal' ? 'Not now' : 'Fix it'}</button></span>` : r.actDone ? `<span class="muted small">${esc(r.actDone)}</span>` : ''}<time>${time(r.created_at)}</time>${r.sender !== 'client' ? `<button type="button" class="chat-play" data-play="${esc(r.id)}" aria-label="Play this message">▶ Play</button>` : ''}</div>`).join('')
    : `<p class="muted small chat-empty">${esc(AP.chatEmpty({ live: live(), coachName: coachName() }))}</p>`;
  // "is typing" only while a reply is really being written: a request to the assistant is in flight, or (signed out)
  // the preview's own reply is on its way. It is never shown just because time has not run out (25 Dec 2026).
  const last = rows[rows.length - 1], waiting = last?.sender === 'client' && (asking > 0 || (!live() && Date.now() < waitUntil));
  // No reply yet (the server is busy or down): the message is safe, and QK sees every chat.
  const stale = !waiting && last?.sender === 'client' && (!last.key || last.state === 'delivered') && Date.now() - Date.parse(last.created_at) > 45e3;
  $('#chatTyping').hidden = !waiting && !stale;
  $('#chatTyping').textContent = waiting ? `${botName()} is typing…` : `Sent to the coach's server. No reply yet.`;
  body.scrollTop = stick ? body.scrollHeight : keepTop; // a reader who scrolled up stays where they are
  // Voice replies on: read out each new reply once.
  if (X.S.chatSpeak && open) { const fresh = rows.filter(r => r.sender !== 'client' && !spoken.has(r.id) && Date.now() - Date.parse(r.created_at) < 120e3); fresh.forEach(r => spoken.add(r.id)); if (fresh.length) play(fresh[fresh.length - 1]); }
}
/** What Muhammad has noticed and not said yet. */
function pendingNotes() {
  try { return X?.coachCtx ? coachNotes(X.coachCtx(), new Set(X.S.assistSaid || [])) : []; } catch { return []; }
}
/** Says them in the chat, once each (the keys are kept, last 200). */
function postNotes() {
  const notes = pendingNotes(); if (!notes.length) return;
  const now = new Date().toISOString();
  const lastMine = [...rows].reverse().find(r => r.sender === 'client')?.body || '';
  const winSlang = t => slang('win', { lang: replyLang(lastMine) === 'en' ? 'roman' : replyLang(lastMine), text: lastMine, style: X.S.prefs?.chatStyle || 'match', age: X.S.profile?.age, sex: X.S.profile?.sex }) || '';
  notes.forEach((n, i) => { const w = n.kind === 'win' ? winSlang(n.text) : ''; rows.push({ id: `note${Date.now()}${i}`, sender: 'assistant', body: w ? `${w} ${n.text}` : n.text, created_at: now, note: n.kind }); });
  X.S.assistSaid = [...(X.S.assistSaid || []), ...notes.map(n => n.key)].slice(-200); X.persist();
  if (!live()) store.set(DEMO_CHAT, rows.slice(-200));
}
async function openChat() {
  open = true; $('#chatSheet').hidden = false; if (X.S.chatDraft && !$('#chatText').value) $('#chatText').value = X.S.chatDraft; $('#chatBotName').textContent = botName(); // the fab says "Chat with Muhammad": the sheet's title matches (UX sweep, 2026-12-05)
  // 23 Dec 2026: who answers, who else can read it and where it is kept. With no coach connected it says so (it used to say "goes to QK").
  $('#chatNote').textContent = AP.chatNote({ live: live(), botName: botName(), coachName: coachName() });
  try { await load(); } catch (e) { X.toast(`Couldn't load the chat: ${e.message}`); }
  rows.forEach(r => spoken.add(r.id)); // don't read out old messages on open
  postNotes();
  // On a phone the keyboard is not opened for them: it pushed the chat up and squashed it, and many clients talk
  // rather than type (found on a real iPhone, 2026-11-30). On a computer the box is ready to type in.
  render(); if (!matchMedia('(pointer: coarse)').matches) $('#chatText').focus();
  fitToKeyboard();
  justSent = true; render(); // opening shows the newest message
  if (live()) { pump(); schedulePoll(true); }
}
// The recovery poll (25 Dec 2026, Brief 01 section 5). It replaces a fixed 3-second loop. The checked reply normally
// comes straight back from the server (ask() below); this is the safety net for a coach's own reply, a dropped
// connection or a reply written by the recovery worker. It backs off, stops while the chat is closed, hidden or
// offline, and starts again when the chat is seen or the phone reconnects (js/chat-outbox.js nextPollDelay).
let pollWait = 0, pollOwed = false, asking = 0, justSent = false;
const sig = () => rows.map(r => `${r.id}:${r.state || ''}`).join('|');
function schedulePoll(reset = false) {
  clearTimeout(pollT); if (reset) pollWait = 0;
  const owed = OUT.replyOwed(rows);
  const d = OUT.nextPollDelay({ prev: pollWait, waitingReply: owed, wasWaiting: pollOwed, changed: reset, open, visible: document.visibilityState !== 'hidden', online: navigator.onLine !== false && live() });
  pollOwed = owed; if (d == null) { pollWait = 0; return; } pollWait = d;
  pollT = setTimeout(async () => { if (!open || !live()) return; const was = sig(); try { await load(); } catch {} const changed = sig() !== was; if (changed || $('#chatTyping').hidden === false) render(); schedulePoll(changed); }, d);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!open || !X || !live()) return; if (document.visibilityState === 'hidden') return clearTimeout(pollT); load().then(render).catch(() => {}); schedulePoll(true); });
if (typeof addEventListener === 'function') {
  addEventListener('online', () => { if (!X || !live()) return; OUT.markConnection(rows, true); for (const r of rows) if (r.state === 'failed') { r.hold = false; r.tries = 0; } if (open) render(); pump(); if (open) schedulePoll(true); });
  addEventListener('offline', () => { if (!X) return; OUT.markConnection(rows, false); clearTimeout(pollT); if (open) render(); });
}
/** Unsent messages survive a restart: only their words, key and time, in the person's own saved state. */
function keepUnsent() { const k = OUT.toKeep(rows); if (JSON.stringify(k) !== JSON.stringify(X.S.chatOutbox || [])) { if (k.length) X.S.chatOutbox = k; else delete X.S.chatOutbox; X.persist(); } }
/** Send what is waiting, oldest first, one at a time, so a conversation keeps its order. Each try reuses the message's key. */
async function pump() {
  if (!X || !live()) return;
  const online = navigator.onLine !== false; OUT.markConnection(rows, online);
  const next = OUT.nextToSend(rows, { online }); if (!next) { keepUnsent(); if (open) render(); return; }
  next.state = 'sending'; if (open) render();
  // Tied to the account signed in now (js/owner.js, 19 Dec 2026): if it changes while the coach id is looked up, the
  // message is not sent with the next person's sign-in, and the old coach id is not kept for them.
  const pin = OWN.pin(X.cloud);
  try {
    // The yes or no to AI replies is asked and saved BEFORE the message goes, so the server never sees the message
    // ahead of the answer (it would hand an adult who is about to say yes to the coach). Waits a few seconds at most.
    if (aiAllowed()) { aiChatOk(); await Promise.race([sendAiChat(), new Promise(r => setTimeout(r, 4000))]); pin.guard(); }
    const coachId = X.S.cloud.coachId || (await pin.cloud.me())?.coach_id || null; pin.guard();
    if (X.S.cloud.coachId !== coachId) { X.S.cloud.coachId = coachId; X.persist(); }
    await pin.cloud.sendChat(next.body, coachId, next.key);
  } catch (e) {
    if (OWN.isStale(e)) { rows = rows.filter(r => r !== next); return; } // another account now: nothing of this one is sent or kept on screen
    const f = OUT.afterFailure(next); next.tries = (next.tries || 0) + 1; next.state = 'failed'; next.hold = true;
    if (f.retryInMs) setTimeout(() => { if (next.state === 'failed') { next.hold = false; pump(); } }, f.retryInMs);
    keepUnsent(); if (open) render(); return;
  }
  next.state = 'delivered'; keepUnsent(); if (open) render();
  ask(next, pin);
  pump();
}
/** Ask the assistant for its answer to a delivered message. The checked, saved reply comes back in the same request. */
function ask(row, pin) {
  // Under 18, age unknown or no yes to AI replies: the message has reached the coach, who answers himself. The app
  // never asks the AI, and the server would refuse it anyway (tools/chat-assistant.mjs).
  if (!aiAllowed() || !aiChatOk()) { row.state = 'review'; if (open) { render(); schedulePoll(true); } return; }
  const url = base(), token = pin.live() ? X.cloud.session?.access_token : null;
  if (!(url && token && aiAllowed())) { row.asked = 'none'; if (open) { render(); schedulePoll(true); } return; } // no direct route: the recovery worker answers
  asking++; if (open) render();
  if (url && token && aiAllowed() && aiChatOk()) pin.fetch()(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' })
    .then(r => (r.ok ? r.json() : null)).then(j => {
      if (!pin.live() || !j) return;
      if (j.kind === 'handover') row.state = 'review';
      // Only text the server has already checked and saved is shown; it is replaced by the saved row on the next load.
      if (j.posted && typeof j.body === 'string' && j.body.trim()) rows.push({ id: 'srv' + Date.now(), sender: 'assistant', body: j.body.slice(0, 4000), created_at: new Date().toISOString(), pendingServer: true });
    }).catch(() => {}).finally(() => { asking = Math.max(0, asking - 1); if (!pin.live()) return; if (open) render(); load().then(() => { if (open) render(); }).catch(() => {}); if (open) schedulePoll(true); });
}
function closeChat() { open = false; $('#chatSheet').hidden = true; clearTimeout(pollT); stopListening(); stopAudio(); renderCard(); }
// The chat always fits the part of the screen the keyboard leaves free: iPhone keeps the page's full height when the
// keyboard opens and scrolls the page up, which pushed the chat's title under the clock and squashed the messages.
function fitToKeyboard() {
  const vv = globalThis.visualViewport, wrap = $('#chatSheet'), sheet = wrap?.querySelector('.chat-sheet'); if (!vv || !sheet) return;
  const fit = () => {
    if (!open) return;
    wrap.style.height = `${vv.height}px`; wrap.style.top = `${vv.offsetTop}px`; wrap.style.bottom = 'auto';
    sheet.style.height = `${Math.round(vv.height * (vv.height < innerHeight * 0.8 ? 0.98 : 0.88))}px`;
    $('#chatThread').scrollTop = 1e9;
  };
  if (!fitToKeyboard.on) { fitToKeyboard.on = true; vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  fit();
}

async function send() {
  const text = $('#chatText').value.trim(); if (!text) return;
  $('#chatText').value = ''; if (X.S.chatDraft) { delete X.S.chatDraft; X.persist(); }
  const mine = { id: 'local' + Date.now(), sender: 'client', body: text.slice(0, 2000), created_at: new Date().toISOString() };
  // A support reply must be visible even if the next network operation fails.
  // Help numbers follow the Help Now country (13 Dec 2026 review, mind.md M02).
  const country = helpCountryOf(X.S);
  const stage = MU.stageOf(X.S), route = preRoute(text, {age:X.S.profile?.age, country, stage});
  if (route.kind === 'maternal' && route.about === 'self' && MU.fromChat(X.S, { now: Date.now() })) X.persist(); // only "an urgent finding is open": never her words or the sign
  // 23 Dec 2026: the one shared policy reads the words before anything else (js/assistant-policy.js). A message that
  // sounds distressed is now answered here, first: before this it could be answered by a food log, a setting change or
  // a "where is X" reply further down. The reply is the same fixed text as before (preRoute's soft check).
  const pol = AP.screen(text, { source: viaVoice ? 'voice-transcript' : 'typed', stage }); viaVoice = false;
  if (route.reason==='Feeling unsafe' || route.reason==='Red flag' || route.kind==='support' || route.kind==='loss' || route.kind==='aftercare' || route.kind==='callToday' || route.kind==='dizzy' || route.kind==='ill' || route.low || (route.kind==='check' && (pol.safety || route.felt))) {
    const answer = offlineReply(text,{age:X.S.profile?.age,coachName:coachName(),country,stage});
    if (route.kind === 'ill' && X.ownCtx) try { answer.body = illKnown(answer.body, X.ownCtx()); } catch (e) { console.warn('ill', e); }
    if (!live()) answer.body = AP.honestReply(answer.body, { coachName: coachName() }); // nobody is connected: never "flagged for QK"
    rows.push(mine, {id:'local-help-'+Date.now(),sender:'assistant',body:answer.body,created_at:new Date().toISOString()});
    waitUntil=0;render();
    if (!live()) { store.set(DEMO_CHAT, rows.slice(-100)); return; }
    if (route.kind === 'dizzy' || route.kind === 'symptom' || route.kind === 'ill' || route.low) { // kept and tried again until it is sent, as this message was before 31 Dec 2026
      const o = OUT.newLocal(text, { online: navigator.onLine !== false }); Object.assign(mine, { id: o.id, key: o.key, state: o.state, tries: 0 }); keepUnsent(); render(); return pump();
    }
    const pin = OWN.pin(X.cloud); // sent for the account signed in now, never with the next person's sign-in
    try {
      const coachId = X.S.cloud.coachId || (await pin.cloud.me())?.coach_id || null; pin.guard(); X.S.cloud.coachId ||= coachId;
      await pin.cloud.sendChat(mine.body,coachId,mine.id);
    } catch (e) { if (!OWN.isStale(e)) X.toast('Message not sent. The help above is available offline.'); }
    return;
  }
  // Being heard (js/hear.js, master brief section 2): "stop asking about my weight", "I hate running", "just listen"...
  // The smallest change the words allow, saved first, then said, with Undo. These stay on the phone: nothing is sent.
  let heard = null; try { heard = X.heard?.(text) || null; } catch (e) { console.warn('heard', e); }
  if (heard) {
    rows.push(mine, { id: 'heard' + Date.now(), sender: 'assistant', body: heard.reply, ...(heard.undo ? { undo: heard.undo } : {}), ...(heard.open ? { go: heard.open, goLabel: heard.open === 'calm' ? 'a quiet break' : 'support options' } : {}), created_at: new Date().toISOString() });
    if (!live()) store.set(DEMO_CHAT, rows.slice(-200));
    return render();
  }
  // Remember what they mention (a sore hip, a match on Saturday, a bad night) so QK can check on it later (js/care.js).
  try { X.hear?.(text); } catch {}
  // A short trip: one combined preview for those dates only. Nothing is written until Accept (js/trip.js).
  { let tr = null; try { tr = tripTurn(text); } catch (e) { console.warn('trip', e); }
    if (tr) { rows.push(mine, tr); if (!live()) store.set(DEMO_CHAT, rows.slice(-200)); justSent = true; return render(); } }
  // "I don't like daal" / "fish nahi khata": remembered (food memory), and the plan stops suggesting it.
  if (!needsQK(text) && X.dislike && saysDislike(text)) {
    const added = X.dislike(text);
    if (added.length) {
      rows.push(mine, { id: 'dis' + Date.now(), sender: 'assistant', body: `Got it. No more ${added.join(', ').toLowerCase()} in your plan or suggestions. You can change this any time in Food > What the app has learned.`, go: 'food', goLabel: 'Food', created_at: new Date().toISOString() });
      if (!live()) store.set(DEMO_CHAT, rows.slice(-200));
      return render();
    }
  }
  // Everyday requests answered on the phone (js/assist.js): log food, today's workout, what to eat, how am I doing.
  let nav = null;
  // Muhammad reads who they are first (js/pa.js): a "hi" gets their day; "I'm an athlete" gets the sport question and the
  // Performance Lab; coming back from injury gets Rehab (and QK still sees the message: it stays flagged).
  if (X.triage) {
    let tr0 = null; try { tr0 = X.triage(text, replyLang(text) === 'en' ? 'en' : 'roman'); } catch (e) { console.warn('pa', e); }
    if (tr0) {
      const flag = needsQK(text); if (flag) mine.flagged = flag;
      rows.push(mine, { id: 'pa' + Date.now(), sender: 'assistant', body: tr0.reply, acts: tr0.acts, created_at: new Date().toISOString() });
      if (!live()) store.set(DEMO_CHAT, rows.slice(-200));
      if (live() && flag) { try { await OWN.pin(X.cloud).cloud.sendChat(mine.body, X.S.cloud.coachId, mine.id); } catch {} }
      return render();
    }
  }
  // "I'm an athlete, I play cricket, I'm a fast bowler": Muhammad sets the plan up himself (js/pa.js).
  if (!needsQK(text) && X.sport) {
    let done = null; try { done = X.sport(text, replyLang(text) === 'en' ? 'en' : 'roman'); } catch (e) { console.warn('pa', e); }
    if (done) {
      rows.push(mine, { id: 'pa' + Date.now(), sender: 'assistant', body: done.reply, act: done.act, created_at: new Date().toISOString() });
      if (!live()) store.set(DEMO_CHAT, rows.slice(-200));
      return render();
    }
  }
  // "take out sweet lassi": taken off today's food, never logged again (QK's phone, 2026-11-30).
  const rm = !needsQK(text) && X.removeFood ? X.removeFood(text) : null;
  if (rm) {
    const roman = /\b(hata|nikal|mita|nahi)/i.test(text);
    const add = rm.added?.length ? (roman ? ` ${rm.added.join(' aur ')} add kar diya.` : ` Added ${rm.added.join(' and ')} instead.`) : '';
    const body = (rm.removed.length
      ? (roman ? `Theek hai, ${rm.removed.join(' aur ')} nikal diya.` : `Done, I took out ${rm.removed.join(' and ')}.`)
      : rm.added?.length ? '' : (roman ? `Aaj ke log mein ${rm.asked.join(', ') || 'yeh'} nahi mila.` : `I couldn't find ${rm.asked.join(', ') || 'that'} in today's food.`)) + add;
    rows.push(mine, { id: 'rm' + Date.now(), sender: 'assistant', body, go: 'food', goLabel: 'Food', created_at: new Date().toISOString() });
    if (!live()) store.set(DEMO_CHAT, rows.slice(-200));
    return render();
  }
  // The restaurant lists (js/menus.js) are needed to read a meal or a place to eat, and for nothing else. A training,
  // sleep or mood message never waits for them (25 Dec 2026, Brief 01 section 3); they go on loading in the background.
  if (!placesLoaded()) {
    const need = needsQK(text) ? 'no' : placesNeed(text), lists = loadPlaces().catch(() => {});
    if (need === 'wait') await lists;
    else if (need === 'short') await Promise.race([lists, new Promise(r => setTimeout(r, PLACES_SHORT_WAIT_MS))]);
  }
  // Their own training, sleep and week (js/assist-own.js): before the general answers, which matched "bench last time" to another page.
  if (routeClear(route) && X.ownCtx) { try { const c = X.ownCtx(), i = ownIntent(text, c), l = replyLang(text), a = i && ownAnswer(i, c, l === 'en' ? 'en' : 'roman'); if (a?.reply) nav = { reply: a.reply, go: a.go, label: a.label, ...(a.acts ? { acts: a.acts } : {}) }; } catch (e) { console.warn('own', e); } }
  // "I've been having a ginger shot every morning. Can I track that?" (js/journal.js): said back first, added on a tap.
  if (!nav && routeClear(route) && X.journalAdd) { const j = journalOf(text); if (j) nav = { reply: journalReply(j, replyLang(text) === 'en' ? 'en' : 'roman'), act: { type: 'journal', label: j.label } }; }
  // Life changes said in plain words (js/app.js lifeReply): a weight goal with a date, a daily routine, plans to eat out.
  if (!nav && routeClear(route) && X.lifeReply) { try { nav = X.lifeReply(text); } catch (e) { console.warn('life', e); } }
  // "Why?" / "what's the evidence?" about the app's own rules: answered here with the source, live or offline (js/knowledge.js).
  const lastKb = [...rows].reverse().find(r => r.sender !== 'client')?.kb || null;
  if (!nav && !(routeClear(route) && X.assistCtx && ownFirst(text))) { const k = knowledgeReply(text, { last: lastKb }); if (k) nav = { reply: forMember(k, text).body, kb: k.entry }; }
  // Low on motivation: a friend's line in their style, then one small step (QK, 2026-12-03).
  if (!nav) { const m = motivateReply(text, { name: (X.S.profile?.name || X.S.name || '').split(' ')[0], age: X.S.profile?.age, sex: X.S.profile?.sex, style: X.S.prefs?.chatStyle || 'match', held: heldText(X.S), quiet: quietNow(X.S) }); if (m) nav = { reply: m.body }; }
  // A meal on an earlier day: said back with what is not known, one question, nothing logged. No AI is asked.
  if (!nav && routeClear(route)) { let pm0 = null; try { pm0 = pastMealOf(text, { parse: parseMeal }); } catch (e) { console.warn('past meal', e); } if (pm0) { const l = replyLang(text); nav = { reply: pastMealReply(pm0, l === 'ur' ? 'ur' : l === 'en' ? 'en' : 'roman'), go: 'food', label: 'Food' }; } }
  let intent = nav || !routeClear(route) ? null : assistIntent(text);
  if (intent === 'log-food' && notFood(text)) intent = null; // blood, chest pressure or a collapse is never a meal
  if (intent === 'log-food' && X.previewMeal && notAMeal(text, t => { const m = parseMeal(mealText(t)); return m?.rule || m?.negated || X.previewMeal(mealText(t)); })) intent = null;
  if (intent && X.assistCtx) {
    try {
      const c = X.assistCtx();
      if (c.food && X.S?.food?.incomplete?.[localDay()]) c.food.partial = true; // she marked today as partly logged: said with the figure
      // Food is never logged from chat without a tap: Muhammad says what he heard, with Add and Fix buttons.
      // A food rule ("I'm allergic to eggs") or a food they didn't eat ("I didn't have the roti") is never a meal: say so
      // instead of "couldn't find that food" (13 Dec 2026 review, food.md F1/F3).
      const pm = intent === 'log-food' ? parseMeal(mealText(text)) : null;
      if (pm && (pm.rule || pm.negated)) {
        const roman = replyLang(text) !== 'en';
        let kept = []; if (pm.rule && X.dislike) { try { kept = X.dislike(text) || []; } catch (e) { console.warn('dislike', e); } }
        nav = { reply: pm.negated ? (roman ? 'Theek hai, kuch log nahi kiya.' : 'Nothing logged.')
          : kept.length ? (roman ? `Note kar liya: ${kept.join(', ').toLowerCase()} aap ke plan se bahar rahega. Kuch log nahi kiya.` : `Noted, kept out of your plan: ${kept.join(', ').toLowerCase()}. Nothing logged.`)
          : (roman ? 'Kuch log nahi kiya. Kaunsa khana plan se bahar rakhna hai, yeh Food > What the app has learned mein add karein.' : 'Nothing logged. To keep a food out of your plan, add it under Food > What the app has learned.'),
          go: 'food', label: 'Food' };
      }
      if (intent === 'log-food' && X.previewMeal && !nav) {
        const t = mealText(text), pv = X.previewMeal(t), roman = replyLang(text) !== 'en';
        if (pv) {
          // "2 rotis", "1 katori daal masoor": the amount alone when it already names the food.
          const said = x => { const amt = x.amount.replace(/\s*\(.*?\)/g, ''), nm = x.name.replace(/\s*\(.*?\)/g, '').split(/\s*[/·]\s*/)[0].trim(); return new RegExp(`\\b${nm.split(' ')[0].slice(0, 4)}`, 'i').test(amt) ? amt : `${amt} ${nm.toLowerCase()}`; };
          const list = pv.items.map(said).join(', ');
          const miss = pv.unknown.length ? (roman ? ` "${pv.unknown.join(', ')}" samajh nahi aaya.` : ` I didn't catch "${pv.unknown.join(', ')}".`) : '';
          // An amount that could mean two things ("1 spoon of sugar" for two cups) is asked, never guessed (23 Dec 2026).
          if (pv.ask?.length) nav = { reply: roman ? `Suna: ${list}. ${pv.ask[0]} "Fix it" daba kar bata dein; main andaza nahi lagaunga.` : `Here's what I heard: ${list}. ${pv.ask[0]} Tap Fix it and choose. I won't guess.`, act: { type: 'log', text: t } };
          else
          nav = { reply: roman ? `Suna: ${list}. Taqreeban ${pv.kcal.toLocaleString('en-GB')} kcal.${miss} Add kar dun?` : `Here's what I heard: ${list}. About ${pv.kcal.toLocaleString('en-GB')} kcal.${miss} Shall I add it?`, act: { type: 'log', text: t } };
        }
      }
      if (intent === 'log-food' && !nav && !X.previewMeal && !(pm && (pm.rule || pm.negated))) c.logged = X.logMeal(mealText(text)), c.food = X.assistCtx().food;
      if (intent === 'diet-plan') c.dietPlan = X.makePlan?.(text);
      if (intent === 'saves-meal') c.saves = X.weekSaves?.(text) || null;   // QK brief 02: null when the week switch is off
      if (intent === 'week-swap') c.weekSwap = X.weekSwap?.(text) || null;
      if (intent === 'supplements') c.supplements = X.supplements?.();
      const L = replyLang(text), a = assistAnswer(intent, c, L);
      const sl = SLANG_KIND[intent] && !c.stop && !c.health?.today?.hold ? slang(SLANG_KIND[intent], { lang: L, text, style: X.S.prefs?.chatStyle || 'match', age: X.S.profile?.age, sex: X.S.profile?.sex }) : '';
      if (a.reply && !nav) nav = { reply: sl ? `${sl} ${a.reply}` : a.reply, go: a.go, label: a.label, ...(a.act ? { act: a.act } : {}) };
    } catch (e) { console.warn('assist', e); }
  }
  nav ||= !routeClear(route) ? null : navIntent(text, { cycleOn: !!readFlags().cycleTracking, lang: replyLang(text) });
  if (nav) {
    rows.push(mine, { id: 'nav' + Date.now(), sender: 'assistant', body: nav.reply, go: nav.go, goLabel: nav.label, ...(nav.acts ? { acts: nav.acts } : {}), ...(nav.act ? { act: nav.act } : {}), ...(nav.kb ? { kb: nav.kb } : {}), created_at: new Date().toISOString() });
    if (!live()) store.set(DEMO_CHAT, rows.slice(-200));
    return render();
  }
  if (!live()) { rows.push(mine); waitUntil = Date.now() + 45e3; justSent = true; render(); return demoReply(text); }
  // Shown at once with its state; sent by pump() in order; kept on this phone until the server has it.
  const o = OUT.newLocal(text, { online: navigator.onLine !== false });
  Object.assign(mine, { id: o.id, key: o.key, state: o.state, tries: 0 });
  rows.push(mine); justSent = true; keepUnsent(); render();
  pump();
}

/* ---------- A short trip (js/trip.js) ---------- */
let tripWait = null; // a trip still waiting on its one question
function tripTurn(text) {
  if (!X.trip || needsQK(text)) return null;
  const now = Date.now(), t = tripWait ? TRIP.answerTrip(tripWait, text, { now }) : TRIP.parseTrip(text, { now });
  if (!t.isTrip) return null;
  const mk = (body, extra = {}) => ({ id: 'trip' + now, sender: 'assistant', body, created_at: new Date().toISOString(), ...extra });
  if (t.tooLong) { tripWait = null; return mk('That is longer than a short trip, so I will not change your plan for it by myself. Use "Change my plan" in Training, or ask your coach, and it can be set up properly for the time you are away.'); }
  if (t.ask) { if (tripWait && tripWait.asked === t.ask) { tripWait = null; return null; } tripWait = { ...t, asked: t.ask }; return mk(t.ask); } // one short question; if the next message does not answer it, it is treated as a new message
  tripWait = null;
  const p = TRIP.plan(X.S, t, { now, ...X.trip.ctx() }); if (!p) return null;
  return mk(TRIP.previewText(p), { trip: p, tripAsk: t });
}
function tripTap(row, what) {
  const now = Date.now(), ctx = X.trip.ctx();
  if (what === 'review') { row.body = TRIP.previewText(row.trip, { full: true }); row.tripReviewed = true; return; }
  if (what === 'keep') { TRIP.keepCurrent(X.S, row.trip, now); X.persist(); row.tripDone = 'Nothing changed. Your plan is as it was.'; return; }
  if (what === 'cancel') { const r = X.trip.cancel(row.tripId); row.tripDone = r.ok ? r.line : 'That trip plan is no longer on.'; row.tripId = null; return; }
  const online = navigator.onLine !== false, rebuild = () => TRIP.plan(X.S, row.tripAsk, { now, ...ctx });
  const r = TRIP.accept(X.S, row.trip, { now, gate: ctx.gate, online, rebuild });
  if (r.ok) { row.tripId = r.trip.id; row.tripDone = `Done: on for ${r.trip.title}. Your usual plan comes back by itself afterwards.${online ? '' : ' Saved on this phone; no connection was needed.'}`; X.trip.changed(); return; }
  if (r.fresh) { row.trip = r.fresh; row.tripReviewed = false; row.body = `${r.reason === 'hold' ? 'Something changed since I showed you this, so here it is again.' : r.reason === 'expired' ? 'That preview was from a while ago. Here is today\'s.' : 'Your plan changed since I showed you this. Here is the new preview.'}\n${TRIP.previewText(r.fresh)}`; return; }
  row.tripDone = 'That could not be applied, so nothing was changed.';
}

/* ---------- AI replies: ask once (Apple 5.1.2(i), 14 Dec 2026) ---------- */
// Wording from docs/research/mind-support-audit-2026-12-14.md section 4. Asked once, before the first message the AI would
// answer. "No" is a full answer: every message still reaches QK, who replies himself. Changeable under Profile → Privacy.
// The yes/no is also saved to profiles.ai_chat_ok so the server can refuse the AI without it (CHAT_AI_CONSENT=required).
export const AI_CHAT_TEXT = "Muhammad's replies are written by an AI service run by another company (Google, OpenAI or Anthropic). Your message, first name, goal and food and training summary are sent to it to write the reply. Your mood, cycle and journal are never sent.\n\nOK: allow AI replies.\nCancel: no, QK only (he replies himself).";
export function aiChatOk({ ask = globalThis.confirm } = {}) {
  const S = X.S, c = S.aiChat;
  if (c && typeof c.ok === 'boolean') return c.ok;
  if (typeof ask !== 'function') return false; // nothing can be asked: no AI until they say yes
  setAiChat(!!ask(AI_CHAT_TEXT));
  return S.aiChat.ok;
}
// Profile → Privacy switch: shows the saved answer (unchecked until they say yes).
// The card is an adult prompt: it stays hidden under 18 or with no age on file (23 Dec 2026, acceptance journey 17).
export function syncAiChatSwitch() { const card = document.getElementById('aiChatCard'); if (card) card.hidden = !aiAllowed(); const el = document.getElementById('aiChatOn'); if (el && X?.S) el.checked = X.S.aiChat?.ok === true && aiAllowed(); }
if (typeof document !== 'undefined') document.addEventListener('change', e => { if (e.target?.id === 'aiChatOn' && X?.S) setAiChat(e.target.checked); });
export function setAiChat(ok) {
  if (ok && !aiAllowed()) { syncAiChatSwitch(); return; } // a yes from someone under 18 or of unknown age is never recorded or sent
  if (!ok) stopAudio(); // a no also stops anything being read out now
  X.S.aiChat = { ok: !!ok, at: Date.now(), pending: true }; X.persist(); syncAiChatSwitch();
  sendAiChat();
}
// The server is told the answer. Until it confirms, the answer stays marked pending and is sent again when the chat
// opens, before a message is sent, and when the phone comes back online: a "no" given offline must still reach the
// server, which refuses the AI on it (23 Dec 2026, acceptance journey 12).
export function sendAiChat() {
  const c = X?.S?.aiChat; if (!c || typeof c.ok !== 'boolean' || c.pending !== true) return Promise.resolve(false);
  const at = c.at;
  try { // pending: cleared only when this same answer was confirmed, then never sent again
    return Promise.resolve(X.cloud?.updateMe?.({ ai_chat_ok: c.ok })).then(r => { if (r === undefined && !X.cloud?.updateMe) return false; if (X.S.aiChat?.at === at) { delete X.S.aiChat.pending; X.persist(); } return true; }, () => false);
  } catch { return Promise.resolve(false); }
}
if (typeof addEventListener === 'function') addEventListener('online', () => { sendAiChat(); });

/* ---------- Voice ---------- */
// Talk: the phone's speech recognition types it into the box in the chosen language; it sends when you stop talking.
function listen() {
  const btn = $('#chatMic');
  if (!canListen()) return X.toast('Voice typing isn\'t available in this browser. Use the 🎤 on your keyboard instead.');
  if (listening() && btn.classList.contains('listening')) { stopListening(); return; }
  stopAudio();
  const before = $('#chatText').value.trim(); let unsure = false;
  btn.classList.add('listening'); btn.setAttribute('aria-pressed', 'true');
  // js/listen.js: never stuck after the first use; sends when you stop talking.
  listenOnce({
    lang: $('#chatMicLang').value, pauseMs: 3000, // done after a 3-second pause, or a tap (QK, 2026-11-30)
    // No iPhone listens in Urdu: it hears Hindi and writes Hindi letters, so Urdu comes back as Roman Urdu.
    // Whichever language won, Hindi letters become Roman Urdu.
    // 23 Dec 2026 (js/assistant-policy.js): each piece of speech is screened as it arrives. Words that match a crisis or
    // an urgent body sign are sent for their help reply at once, without waiting for the rest. When the phone's own
    // guesses disagree, the words stay in the box to be checked instead of being sent.
    onText: (text, final, alts = []) => { text = hindiToRoman(text); $('#chatText').value = [before, text].filter(Boolean).join(' ');
      const pol = AP.screen($('#chatText').value, { source: 'voice-transcript', stage: MU.stageOf(X.S), partial: !final, confidence: final ? AP.confidenceFrom(text, (alts || []).map(hindiToRoman)) : null });
      unsure = pol.lowConfidence && !pol.safety;
      if (pol.safety?.level === 'crisis' || pol.safety?.level === 'urgent-body') { viaVoice = true; stopListening(); send(); } },
    onError: () => X.toast('Couldn\'t hear that. Try again, or type it.'),
    onEnd: () => { btn.classList.remove('listening'); btn.setAttribute('aria-pressed', 'false'); if ($('#chatText').value.trim() && $('#chatText').value.trim() !== before) { if (unsure) { X.toast('Check the words, then send.'); $('#chatText').focus(); } else { viaVoice = true; send(); } } },
  });
}

// Play: Muhammad's own voice from the server when it's set up, else the phone's voice in the message's language.
let audio = null, playing = 0; // playing: goes up whenever sound is stopped, so a clip still on its way is never played afterwards
const stopAudio = () => { playing++; try { audio?.pause(); } catch {} audio = null; try { globalThis.speechSynthesis?.cancel(); } catch {} };
export async function play(r) {
  if (!r) return; stopAudio();
  const mine = playing, who = X.cloud?.uid ?? null, still = () => mine === playing && (X.cloud?.uid ?? null) === who;
  const url = voiceEndpoint(), token = X.cloud?.session?.access_token;
  if (url && token && live() && aiAllowed() && X.S?.aiChat?.ok === true) { // under 18 or age unknown: the phone's own voice, nothing sent
    try {
      const res = await timed(undefined, LIMITS.voice)(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: splitSources(guarded(r)).text }) }); // 22 Dec 2026: a voice that never answers falls back to the phone's own voice
      const clip = res.ok ? await res.blob() : null; if (!still()) return; // AI replies turned off, chat closed or account changed while it was coming (27 Dec 2026)
      if (clip) { audio = new Audio(URL.createObjectURL(clip)); await audio.play(); return; }
    } catch { if (!still()) return; }
  }
  phoneVoice(splitSources(guarded(r)).text);
}
// A message, with its sources (if any) as links under it.
// 20 Dec 2026 (QK's final decision, pre-launch brief §4): whatever wrote the reply (Muhammad's AI, the server, a stored
// answer, a coach), a supplement dose is not shown or read aloud while this person's eligibility is incomplete. The
// sentence carrying the number is dropped and the one missing answer is said once. Client rows are never changed.
export function guardReply(body, gate) { return chatGuard(body, gate).body; }
const guarded = r => { if (r?.sender === 'client') return r.body; let g = null; try { g = X?.suppGate?.() || null; } catch { g = null; } return guardReply(r.body, g); };
function msgHTML(r) {
  const { text, sources } = r.sender === 'client' ? { text: r.body, sources: [] } : splitSources(guarded(r));
  return `<p>${esc(rtlLines(text))}</p>${sources.length ? `<div class="chat-src"><span>Sources</span>${sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>`).join('')}</div>` : ''}`;
}
export function phoneVoice(text) {
  const synth = globalThis.speechSynthesis; if (!synth || !globalThis.SpeechSynthesisUtterance) return X?.toast('This phone can\'t read messages aloud.');
  const lang = speechLang(text), u = new SpeechSynthesisUtterance(text), voices = synth.getVoices();
  // Best voice for the language: exact match, then the same language, then Hindi for Urdu (they sound alike spoken).
  const pick = voices.find(v => v.lang === lang) || voices.find(v => v.lang?.startsWith(lang.slice(0, 2))) || (lang.startsWith('ur') ? voices.find(v => v.lang?.startsWith('hi')) : null);
  u.lang = pick?.lang || lang; try { if (pick) u.voice = pick; } catch {} u.rate = 1;
  synth.cancel(); synth.speak(u);
}

// Preview (no server): Muhammad's rules run on the phone so the flow can be tried; the reply says it's a preview.
function demoReply(text) {
  const reason = needsQK(text);
  setTimeout(() => {
    const all = store.get(DEMO_CHAT) || [], now = new Date().toISOString();
    all.push({ id: Date.now(), sender: 'client', body: text, created_at: now, ...(reason ? { flagged: reason } : {}) });
    const last = [...all].reverse().find(m => m.sender !== 'client')?.kb || null;
    const r = forMember(offlineReply(text, { name: (X.S.profile?.name || X.S.name || '').split(' ')[0], coachName: 'QK', last, age: X.S.profile?.age, sex: X.S.profile?.sex, style: X.S.prefs?.chatStyle || 'match', country: helpCountryOf(X.S), held: heldText(X.S), quiet: quietNow(X.S) }), text);
    all.push({ id: Date.now() + 1, sender: 'assistant', body: AP.honestReply(r.body, { coachName: 'QK' }), ...(r.entry ? { kb: r.entry } : {}), created_at: new Date().toISOString() }); // 23 Dec 2026: no coach is connected here, so the reply never says it was shown to one
    store.set(DEMO_CHAT, all.slice(-100)); rows = all; waitUntil = 0; render();
  }, 700);
}
