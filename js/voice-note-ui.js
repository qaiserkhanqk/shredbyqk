// Voice notes on the Talk to Muhammad screen (master brief 23 Dec 2026, section 10 item 2). The rules are in js/voice-note.js;
// this file only does what its effects say: microphone, the phone's own audio store, the text box, the Send.
//
//   • Private by default ("Only you"). Nothing leaves the phone without the Send tap, and the line above Send names who gets it.
//   • What goes to a coach is the words, as text, through the existing chat (js/sync.js sendChat). The recording stays here.
//   • Words come from the phone's own speech recognition while recording (js/listen.js). Where the phone has none, or
//     it fails, the box says "Type what you said" and the note still works.
//   • Every transcript passes js/assistant-policy.js screen() first, part-words included: help shows at once.
//   • Offline: the note waits on this phone. When the connection is back the sharing permission is checked again.
import * as V from './voice-note.js';
import * as OWN from './owner.js';
import { screen, confidenceFrom } from './assistant-policy.js';
import { stageOf } from './maternal-urgent.js';
import { helpCardHTML } from './urgent-note.js';
import { listen, stopListening, canListen } from './listen.js';
import { hindiToRoman } from './translit.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
const DB = 'shred_voice_notes', STORE = 'audio';
const db = () => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const idb = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const tx = d.transaction(STORE, mode), q = fn(tx.objectStore(STORE)); tx.oncomplete = () => { d.close(); res(q?.result); }; tx.onerror = tx.onabort = () => { d.close(); rej(tx.error); }; }); };
const putAudio = (id, blob) => idb('readwrite', s => s.put(blob, id)), getAudio = id => idb('readonly', s => s.get(id)), delAudio = id => idb('readwrite', s => s.delete(id));

let X = null, note = null, rec = null, stream = null, parts = [], startedAt = 0, heldMs = 0, heardBefore = '', flag = null, playUrl = null, sending = new Set();
const online = () => globalThis.navigator?.onLine !== false;
const coachName = () => String(X?.S?.cloud?.coach || '').split(' ')[0];
const cloud = () => X?.cloud?.() || null;
const perm = () => { const c = cloud(), S = X.S; return V.permission({ uid: c?.signedIn ? c.uid : null, coachId: S.cloud?.coachId || S.cloud?.coach || null, share: true }); };
const save = () => { X.S.voiceNotes = V.upsert(X.S.voiceNotes, note); X.persist(); };
const micOff = () => { try { stopListening(); } catch {} try { if (rec && rec.state !== 'inactive') rec.stop(); } catch {} try { stream?.getTracks().forEach(t => t.stop()); } catch {} stream = null; };

/** x: { get S, persist, toast, go, cloud: () => the coach-server client or null } */
export function initVoiceNote(x) {
  X = x;
  globalThis.addEventListener?.('online', () => { try { retryQueued(); } catch (e) { console.warn('voice note', e); } });
  setTimeout(() => { try { if (online()) retryQueued(); } catch {} }, 4000);
  // The microphone is never left on behind another screen: leaving Talk to Muhammad, or the app going to the background, stops it.
  globalThis.document?.addEventListener('visibilitychange', () => { if (document.hidden) leaveVoiceNote(); });
  globalThis.document?.addEventListener('click', e => { const g = e.target.closest?.('[data-go],[data-tab]'); if (g && note?.mic && (g.dataset.go || g.dataset.tab) !== 'talk') leaveVoiceNote(); }, true);
}

let depth = 0, wantFocus = false;
async function act(ev) {
  depth++;
  const r = V.step(note, typeof ev === 'string' ? { type: ev } : ev); note = r.note;
  for (const fx of r.effects) {
    if (fx === 'mic-on') await micOn();
    else if (fx === 'mic-off') micOff();
    else if (fx === 'delete-audio') { delAudio(note.id).catch(() => {}); if (playUrl) { URL.revokeObjectURL(playUrl); playUrl = null; } }
    else if (fx === 'delete-text') { flag = null; heardBefore = ''; }
    else if (fx === 'persist') save();
    else if (fx === 'transmit') transmit(note);
  }
  // 23 Dec 2026 (found by tests/voice-note-ui.cjs): a refused microphone answers from inside the 'mic-on' effect, so the
  // inner step drew the text box and focused it, then this outer step drew again and the focus was lost. The wish to
  // focus is now remembered until the outermost draw.
  if (r.effects.includes('focus-text')) wantFocus = true;
  draw();
  if (wantFocus && $('#vnText')) { $('#vnText').focus(); }
  if (--depth === 0) wantFocus = false;
}

async function micOn() {
  if (!globalThis.MediaRecorder || !navigator.mediaDevices?.getUserMedia) return act({ type: 'mic-refused', reason: 'unsupported' });
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return act({ type: 'mic-refused' }); }
  const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';
  parts = []; heldMs = 0; startedAt = Date.now(); heardBefore = '';
  rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  rec.ondataavailable = e => { if (e.data?.size) parts.push(e.data); };
  rec.start();
  await act('mic-granted'); hear();
  setTimeout(() => { if (note?.state === 'recording' || note?.state === 'paused') stop(); }, V.MAX_SECONDS * 1000);
}
// The phone's own speech recognition, beside the recorder. If it is missing or fails, the recording carries on.
function hear() {
  if (!canListen()) return;
  const lang = X.S.chatMicLang || 'en-IN';
  try {
    listen({ lang, manual: true,
      onText: (text, final, alts = []) => {
        const words = [heardBefore, hindiToRoman(text)].filter(Boolean).join(' ');
        const conf = final ? confidenceFrom(text, alts) : null;
        // Safety first, on part-words too: help shows at once, and never waits for the end of the note.
        const pol = screen(words, { source: 'voice-transcript', partial: !final, confidence: conf, stage: stageOf(X?.S) });
        if (pol.safety) flag = pol.safety;
        act({ type: 'transcript', text: words, lowConfidence: pol.lowConfidence });
      },
      onError: () => {}, onEnd: () => { heardBefore = note?.transcript || heardBefore; } });
  } catch (e) { console.warn('voice note: speech', e); }
}
function pause() { if (note.state !== 'recording') return; try { rec?.pause(); } catch {} try { stopListening(); } catch {} heldMs += Date.now() - startedAt; act('pause'); }
function resume() { if (note.state !== 'paused') return; try { rec?.resume(); } catch {} startedAt = Date.now(); heardBefore = note.transcript; act('resume'); hear(); }
async function stop() {
  if (note.state !== 'recording' && note.state !== 'paused') return;
  const ms = heldMs + (note.state === 'recording' ? Date.now() - startedAt : 0), r = rec, id = note.id;
  const done = new Promise(res => { if (!r || r.state === 'inactive') return res(); r.onstop = () => res(); });
  try { stopListening(); } catch {}
  try { if (r && r.state !== 'inactive') r.stop(); } catch {}
  await Promise.race([done, new Promise(res => setTimeout(res, 1500))]);
  const blob = parts.length ? new Blob(parts, { type: r?.mimeType || 'audio/webm' }) : null; parts = [];
  if (blob?.size) { try { await putAudio(id, blob); } catch (e) { console.warn('voice note: store', e); } }
  await act({ type: 'stop', durationMs: blob?.size ? ms : 0, hasAudio: !!blob?.size });
}
async function play() {
  try { const blob = await getAudio(note.id); if (!blob) return X.toast('The recording is not on this phone any more.');
    if (playUrl) URL.revokeObjectURL(playUrl); playUrl = URL.createObjectURL(blob); const a = $('#vnAudio'); if (a) { a.src = playUrl; a.hidden = false; a.play().catch(() => {}); } } catch { X.toast('Could not play the recording.'); }
}

// One send for one note id. The account that tapped Send is the account it goes out for (js/owner.js pin).
async function transmit(n) {
  if (sending.has(n.id) || !V.shouldTransmit(n, V.sentIds(X.S.voiceNotes))) return;
  sending.add(n.id);
  const settle = ev => { const cur = note?.id === n.id ? note : V.revive((X.S.voiceNotes || []).find(x => x.id === n.id) || n); const r = V.step({ ...cur, state: 'sending' }, ev);
    if (note?.id === n.id) { note = r.note; save(); draw(); } else { X.S.voiceNotes = V.upsert(X.S.voiceNotes, r.note); X.persist(); drawList(); } };
  try {
    const c = cloud(); if (!c?.signedIn) throw Object.assign(new Error('signed out'), { blocked: true });
    const pin = OWN.pin(c), coachId = X.S.cloud?.coachId || (await pin.cloud.me())?.coach_id || null; pin.guard();
    await pin.cloud.sendChat(V.wireText(n), coachId);
    settle({ type: 'accepted', now: Date.now() });
  } catch (e) { settle({ type: 'failed', offline: !online() && !e?.blocked && !OWN.isStale(e) }); }
  finally { sending.delete(n.id); }
}
/** The connection is back: each waiting note is checked against the sharing permission as it is NOW, then sent or held. */
export function retryQueued() {
  if (!X) return; const p = perm();
  for (const recd of (X.S.voiceNotes || []).filter(x => x.state === 'queued')) {
    const r = V.step(V.revive(recd), { type: 'reconnect', permission: p });
    if (note?.id === recd.id) note = r.note;
    X.S.voiceNotes = V.upsert(X.S.voiceNotes, r.note); X.persist();
    if (r.effects.includes('transmit')) transmit(r.note);
  }
  draw();
}

/* ---------- drawing ---------- */
const dur = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function helpHTML() {
  if (!flag) return '';
  if (flag.level === 'crisis' || flag.level === 'distress') return helpCardHTML(flag.level, { id: 'vnHelp', where: note.recipient === 'coach' && note.state === 'sent' ? 'coach' : 'phone', text: note.transcript });
  if (flag.level === 'urgent-body') return '<div class="card stack urgent-help" id="vnHelp" role="alert"><b>This may need a doctor now</b><p class="small" style="margin:0">Help now has the emergency numbers. A voice note does not alert anyone.</p><div class="btn-row"><button type="button" class="cta" data-go="help">Help now</button></div></div>';
  return '';
}
function listHTML() {
  const all = (X.S.voiceNotes || []).filter(x => x.id !== note?.id || note.state === 'idle');
  if (!all.length) return '';
  return `<details class="fold" id="vnList"><summary class="small">Your voice notes (${all.length})</summary><div class="stack" style="gap:8px;margin-top:8px">${all.map(x => { const n = V.revive(x);
    return `<div class="card stack" style="gap:4px"><span class="muted small">${new Date(x.createdAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}${x.audio ? ` · ${dur(x.durationMs)}` : ''} · ${esc(V.recipientLine(n))}</span>
      <span class="small" style="white-space:pre-wrap" dir="auto">${esc(x.transcript.slice(0, 160) || 'No words yet.')}</span><span class="muted small">${esc(V.statusLine(n))}</span>
      <div class="btn-row"><button type="button" class="linkbtn" data-vnopen="${esc(x.id)}">Open</button><button type="button" class="linkbtn" data-vndel="${esc(x.id)}">Delete</button></div></div>`; }).join('')}</div></details>`;
}
function drawList() { const l = $('#vnList'); if (l) l.outerHTML = listHTML() || '<span id="vnList" hidden></span>'; }
function draw() {
  const box = $('#voiceNoteCard'); if (!box || !X) return;
  if (!note) note = V.create({ now: Date.now() });
  const n = note, connected = perm().allowed, text = ['typing', 'review', 'failed', 'blocked'].includes(n.state), cn = coachName();
  const who = ['typing', 'review', 'failed', 'blocked'].includes(n.state);
  box.innerHTML = `<div class="card stack" id="vnCard" data-vnstate="${n.state}">
    <span class="eyebrow">Voice note</span>
    <p class="small" style="margin:0" id="vnWho"><b>${esc(V.recipientLine(n))}</b></p>
    ${who ? `<div class="chips-wrap" role="group" aria-label="Who is this for"><button type="button" class="mchip${n.recipient === 'me' ? ' on' : ''}" data-vnto="me" aria-pressed="${n.recipient === 'me'}">Only me</button>${connected ? `<button type="button" class="mchip${n.recipient === 'coach' ? ' on' : ''}" data-vnto="coach" aria-pressed="${n.recipient === 'coach'}">My coach${cn ? ` ${esc(cn)}` : ''}</button>` : ''}</div>${connected ? '' : '<p class="muted small" style="margin:0">You are not connected to a coach, so a note can only stay on this phone.</p>'}` : ''}
    ${n.mic ? `<p class="small" style="margin:0" id="vnMic" role="status"><span aria-hidden="true">● </span>${n.state === 'paused' ? 'Microphone held, not recording' : 'Microphone on'}</p>` : ''}
    <p class="muted small" style="margin:0" id="vnStatus" role="status" aria-live="polite">${esc(V.statusLine(n))}</p>
    ${helpHTML()}
    ${(n.state === 'recording' || n.state === 'paused') && n.transcript ? `<p class="small" style="margin:0;white-space:pre-wrap" dir="auto" id="vnLive">${esc(n.transcript)}</p>` : ''}
    ${text ? `<label class="field">${n.audio ? (n.transcript ? 'What the phone heard. Fix anything it got wrong.' : 'Type what you said') : 'Type what you want to say'}<textarea id="vnText" rows="3" maxlength="${V.MAX_TEXT}" dir="auto">${esc(n.transcript)}</textarea></label>` : ''}
    ${n.lowConfidence && text ? '<p class="small" style="margin:0" id="vnLow" role="status">The phone may have misheard. Check the words before you send.</p>' : ''}
    ${n.audio ? '<audio id="vnAudio" controls hidden style="width:100%"></audio>' : ''}
    ${n.recipient === 'coach' && ['review', 'failed', 'blocked', 'queued', 'sent'].includes(n.state) ? `<p class="muted small" style="margin:0">${esc(V.SENT_WHAT)}</p>` : ''}
    <div class="btn-row" style="flex-wrap:wrap">${V.actions(n).map(a => `<button type="button" class="${a.main ? 'cta' : 'ghost'}" data-vn="${a.id}" style="min-height:44px">${esc(a.label)}</button>`).join('')}${['saved', 'sent', 'queued'].includes(n.state) ? '<button type="button" class="ghost" data-vn="new" style="min-height:44px">New note</button>' : ''}</div>
    ${listHTML()}</div>`;
}

/** Draws the card into #voiceNoteCard (js/talk-ui.js puts that box on the Talk to Muhammad screen) and wires it once. */
export function renderVoiceNote() {
  const box = $('#voiceNoteCard'); if (!box || !X) return;
  if (!box.dataset.wired) {
    box.dataset.wired = '1';
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-vn],[data-vnto],[data-vnopen],[data-vndel]'); if (!b) return;
      if (b.dataset.vnto) return act({ type: 'recipient', recipient: b.dataset.vnto, coachName: coachName() });
      if (b.dataset.vnopen) { if (note?.mic) return; const r0 = (X.S.voiceNotes || []).find(x => x.id === b.dataset.vnopen); if (r0) { note = V.revive(r0); flag = null; draw(); } return; }
      if (b.dataset.vndel) { const r0 = (X.S.voiceNotes || []).find(x => x.id === b.dataset.vndel); if (r0) { const r = V.step(V.revive(r0), { type: 'delete' }); delAudio(r0.id).catch(() => {}); X.S.voiceNotes = V.upsert(X.S.voiceNotes, r.note); X.persist(); draw(); } return; }
      const id = b.dataset.vn;
      if (id === 'new') { note = V.create({ now: Date.now() }); flag = null; return draw(); }
      if (id === 'pause') return pause();
      if (id === 'resume') return resume();
      if (id === 'stop') return stop();
      if (id === 'play') return play();
      if (id === 'delete') { act('delete').then(() => { X.toast('Deleted. The recording and the words are gone from this phone.'); note = V.create({ now: Date.now() }); draw(); }); return; }
      if (id === 'send' || id === 'send-again') {
        // The words are checked once more as they are sent: help first, and "check the words" if the phone was unsure.
        const pol = screen(note.transcript, { source: note.transcriptFrom === 'speech' && !note.edited ? 'voice-transcript' : 'typed', stage: stageOf(X?.S) });
        if (pol.safety) flag = pol.safety;
        return act({ type: id, online: online(), permission: perm(), now: Date.now() });
      }
      act(id);
    });
    box.addEventListener('input', e => { if (e.target.id !== 'vnText') return; const r = V.step(note, { type: 'edit', text: e.target.value }); note = r.note; save(); const low = $('#vnLow'); if (low) low.hidden = true; });
  }
  draw();
}
/** Leaving the screen: the microphone is never left on. A recording in progress is stopped and kept for review. */
export function leaveVoiceNote() { if (note?.mic) stop(); }
