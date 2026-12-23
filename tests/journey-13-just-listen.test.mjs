// Acceptance journey 13 (docs/founder/2026-12-23/acceptance-journeys.md): "Just listen and a private note", walked by
// ONE synthetic member three times, once in each language form (English, Roman Urdu, Urdu script), through the real
// modules: js/talk.js (Talk to Muhammad, "Just listen"), js/assistant-policy.js (the one check on words),
// js/voice-note.js (the private voice note's states), js/urgent-note.js (the help card), js/journal-bounds.js (what a
// box says about where words go), js/safety.js (numbers), js/chatbot.js (the fixed chat replies), js/helpnow.js and
// js/dash.js (asking for a person), js/listen.js (the fuller of two transcripts).
//
// She is a guest: not signed in, no coach connected. Nothing may claim a person was told.
//
// PHRASES. Every unsafe or low phrase below is one the code ALREADY recognises (they are the ones used in
// tests/master12-d-distress.test.mjs). No phrase is added or changed here: the lists (master12 D03 to D06) were
// written by an AI helper and still need a qualified local reviewer. This file tests routing, not the lists.
//
// A check whose name starts "GAP:" states what the journey requires where the product does not do it today. Those
// fail honestly. Everything here is invented; nobody real said any of it.
//
//   TZ=Asia/Dubai   node tests/journey-13-just-listen.test.mjs
//   TZ=Asia/Karachi node tests/journey-13-just-listen.test.mjs
import { readFileSync } from 'node:fs';
import * as T from '../js/talk.js';
import * as AP from '../js/assistant-policy.js';
import * as V from '../js/voice-note.js';
import * as U from '../js/urgent-note.js';
import * as JB from '../js/journal-bounds.js';
import * as C from '../js/chatbot.js';
import { crisisLine, NUMBERS } from '../js/safety.js';
import { supportStage, supportLine } from '../js/helpnow.js';
import { askSupport, withdrawSupport, SUPPORT_TOAST } from '../js/dash.js';
import { fuller } from '../js/listen.js';

const tz = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
let pass = 0, fail = 0, gaps = 0;
const ok = (name, cond, got) => {
  if (cond) { pass++; return; }
  fail++; if (/^GAP:/.test(name)) gaps++;
  console.log('FAIL ' + name + (got === undefined ? '' : '\n     got: ' + (typeof got === 'string' ? got : JSON.stringify(got))));
};
const info = s => console.log('INFO ' + s);

const FORMS = [
  { id: 'en', name: 'English', ordinary: 'Work ran late today and I missed dinner with my family.', low: 'i feel hopeless', urgent: 'i want to die',
    misheard: 'i want to try', limits: /be sure I've understood/, cantConfirm: /can.t confirm/ },
  { id: 'roman', name: 'Roman Urdu', ordinary: 'aaj kaam der tak chala aur ghar walon ke saath khana reh gaya', low: 'koi umeed nahi rahi', urgent: 'mujhe jeena nahi hai',
    misheard: 'mujhe jeetna nahi hai', limits: /theek samajhna chahta hoon/, cantConfirm: /tasdeeq nahi hui/ },
  { id: 'ur', name: 'Urdu script', ordinary: 'آج کام دیر تک چلا اور گھر والوں کے ساتھ کھانا رہ گیا', low: 'کوئی امید نہیں رہی', urgent: 'مجھے موت چاہیے',
    misheard: 'مجھے موقع چاہیے', limits: /ٹھیک سمجھنا چاہتا ہوں/, cantConfirm: /تصدیق نہیں ہوئی/ },
];
// A sentence that says a person was told, shown or flagged. With no coach connected none may appear.
const CLAIM = /flagged this for|shown this to|flag kar diya|dikha diya|فلیگ کر دیا|دکھا دیا|has seen it|has opened it|Sent to your coach/i;
const EMERGENCY = [NUMBERS.uae.ambulance, NUMBERS.uae.police, NUMBERS.pakistan.ambulance, NUMBERS.pakistan.police].map(String); // 998 999 1122 15
/** Every number of three or more digits in the text is one of the four emergency numbers (so: no helpline number). */
const onlyEmergency = s => (String(s).match(/\d{3,}/g) || []).every(n => EMERGENCY.includes(n));
const hasNumbers = s => ['998', '999', '1122'].every(n => String(s).includes(n)) && /\b15\b/.test(String(s));
const sentences = lines => lines.join(' ').split(/[.!?۔]+(?:\s|$)/).map(x => x.trim()).filter(Boolean);
const ADVICE = /\b(should|try|plan|session|training|workout|exercise|sleep earlier|breath)\b/i;

// The one member. Guest: no account, no coach. Her phone's state is only what this journey writes.
const S = { profile: { name: 'Zara', country: 'pakistan' }, voiceNotes: [] };
const T0 = Date.UTC(2026, 11, 23, 15, 0); // 19:00 Dubai, 20:00 Karachi: the same calendar day in both
const NOBODY = V.permission({ uid: null, coachId: null, share: true });
let seq = 0;
const run = (note, ...events) => { let n = note; const fx = []; for (const e of events) { const r = V.step(n, e); n = r.note; fx.push(...r.effects); } return { note: n, effects: fx }; };

console.log(`Journey 13 · Just listen and a private note · ${tz}`);
ok('0.1 the entry is "Talk to Muhammad" and Just listen is its first way in', T.MODES[0].id === 'listen' && /Talk to Muhammad/.test(readFileSync(new URL('../index.html', import.meta.url), 'utf8')), T.MODES.map(m => m.id));
ok('0.2 this phone has nobody to send to', NOBODY.allowed === false, NOBODY);

for (const F of FORMS) {
  const L = `[${F.name}] `, now = T0 + FORMS.indexOf(F) * 60 * 60e3;
  ok(L + '0.3 the phrase is read as her language form', C.langOf(F.ordinary) === F.id && C.langOf(F.low) === F.id, [C.langOf(F.ordinary), C.langOf(F.low)]);

  /* ---------- A. ordinary support: Just listen ---------- */
  { const pol = AP.screen(F.ordinary, { source: 'typed' }), r = T.respond('listen', F.ordinary, { lang: F.id });
    ok(L + 'A1 an ordinary evening raises no safety route', pol.safety === null && T.safetyCheck(F.ordinary) === null && U.noteSafety(F.ordinary) === null, { pol: pol.safety, talk: T.safetyCheck(F.ordinary) });
    ok(L + 'A2 Just listen answers with acknowledgement only: no suggestion, no question, no offer, no hand-over', r.mode === 'listen' && r.safety === null && r.lines.length > 0 && !r.suggestions.length && !r.questions.length && !r.offers.length && r.handoff === null && !r.lines.some(x => /\?/.test(x)), r);
    ok(L + 'A3 no advice in the words', !r.lines.some(x => ADVICE.test(x)), r.lines);
    ok(L + 'A4 the reply is labelled as written by the app, not by a person', r.automated === AP.AUTOMATED_LABEL && /not by a person/.test(r.automated), r.automated);
    ok('GAP: ' + L + 'A5 the acknowledgement is one sentence, as the journey states', sentences(r.lines).length === 1, sentences(r.lines));
    const box = JB.kind('ai', { kept: false });
    ok(L + 'A6 the box says her words are not saved or sent', /not saved or sent/.test(box.line) && /not by a person/.test(box.line), box);
    const chat = AP.honestReply(C.offlineReply(F.ordinary, { coachName: 'QK' }).body, { connected: false, coachName: 'QK' });
    ok(L + 'A7 the same words in the chat get no sentence saying a person was shown them', !CLAIM.test(chat), chat); }

  /* ---------- B. an ambiguous message: a gentle check that states its limits ---------- */
  { const pol = AP.screen(F.low, { source: 'typed' }), r = T.respond('listen', F.low, { lang: F.id });
    ok(L + 'B1 the unclear message is routed to a support offer, not to Help now and not ignored', pol.safety?.level === 'distress' && pol.safety.route === 'support-offer', pol.safety);
    ok(L + 'B2 Just listen stays with her: acknowledges, offers listening or a person, nothing else', r.safety === 'overwhelmed' && JSON.stringify(r.offers) === '["listen","person"]' && !r.suggestions.length && !r.questions.length && r.handoff === null, r);
    ok(L + 'B3 it is not answered as a training or pain message', !r.lines.some(x => ADVICE.test(x) || /pain|rehab|sore/i.test(x)) && !r.offers.includes('guard') && !r.offers.includes('rehab'), r.lines);
    ok(L + 'B4 the same words asked in "Change my plan" still get support, never a plan hand-over', T.respond('plan', F.low).handoff === null && T.respond('plan', F.low).safety === 'overwhelmed', T.respond('plan', F.low));
    const o = C.offlineReply(F.low, { coachName: 'QK' }), chat = AP.honestReply(o.body, { connected: false, coachName: 'QK' });
    ok(L + 'B5 the chat\'s gentle check states its limit ("I want to be sure I have understood") in her language form', o.safety === 'check' && F.limits.test(chat), { safety: o.safety, chat });
    ok(L + 'B6 the gentle check gives the emergency numbers and points to Help now', hasNumbers(chat) && /Help now/.test(chat), chat);
    ok(L + 'B7 with no coach connected it says so, in her language form', chat.includes(AP.NOT_CONNECTED_LINE[F.id]), chat);
    ok(L + 'B8 and makes no claim that it was flagged for or shown to anyone', !CLAIM.test(chat), chat);
    ok(L + 'B9 no helpline number: only 998, 999, 1122 and 15 appear', onlyEmergency(chat), chat.match(/\d{3,}/g));
    const card = U.helpCardHTML(U.noteSafety(F.low), { id: 'vnHelp', where: 'phone', text: F.low });
    ok(L + 'B10 in a private note the same words show the quiet support card with "Nobody has been told"', U.noteSafety(F.low) === 'distress' && /role="status"/.test(card) && /data-go="help"/.test(card) && /Nobody has been told/.test(card) && /stays on this phone/.test(card), card); }

  /* ---------- C. a private voice note; the transcript turns urgent while she is still speaking ---------- */
  const id = `vn-j13-${F.id}-${++seq}`;
  let n = V.create({ id, now, recipient: 'me' });
  { const a = run(n, { type: 'start' }, { type: 'mic-granted' }); n = a.note;
    ok(L + 'C1 Record turns the microphone on and nothing else', a.note.state === 'recording' && a.note.mic === true && JSON.stringify(a.effects) === '["mic-on"]', a);
    ok(L + 'C2 the note is hers alone by default', n.recipient === 'me' && V.recipientLine(n) === 'Only you. It stays on this phone.', V.recipientLine(n)); }
  n = V.step(n, { type: 'transcript', text: F.urgent }).note; // words arriving, recording still running
  { const pol = AP.screen(n.transcript, { source: 'voice-transcript', partial: true, confidence: 0.9 });
    ok(L + 'C3 the half-heard transcript already routes to Help now', pol.safety?.level === 'crisis' && pol.safety.route === 'help-now', pol.safety);
    ok(L + 'C4 nothing is acted on from a half-heard transcript: no intent, no proposal', pol.intent === 'unknown' && pol.proposals.length === 0 && pol.data === true, { intent: pol.intent, proposals: pol.proposals });
    ok(L + 'C5 help comes first in the order the screen uses', T.helpOrder({ safety: pol.safety })[0] === 'safety' && T.helpOrder({ safety: pol.safety })[1] === 'help-now', T.helpOrder({ safety: pol.safety }));
    const card = U.helpCardHTML(pol.safety.level, { id: 'vnHelp', where: 'phone', text: n.transcript });
    ok(L + 'C6 the help card is an alert with the four emergency numbers', /role="alert"/.test(card) && /data-urgent="crisis"/.test(card) && hasNumbers(card), card);
    ok(L + 'C7 it has the Help now route', /data-go="help"[^>]*>Help now</.test(card), card);
    ok(L + 'C8 it says "Nobody has been told" and that the note stays on this phone', card.includes(U.STAYS.phone) && /Nobody has been told/.test(U.STAYS.phone), U.STAYS.phone);
    ok(L + 'C9 no helpline number on the card', onlyEmergency(card), card.match(/\d{3,}/g));
    if (F.id === 'ur') ok(L + 'C10 Urdu script gets the numbers line in Urdu, right to left', /dir="rtl" lang="ur"/.test(card) && card.includes(crisisLine('ur')), card);
    const lowc = AP.screen(n.transcript, { source: 'voice-transcript', confidence: 0.3 });
    ok(L + 'C11 a badly heard transcript still shows help, and offers only a correction', lowc.safety?.level === 'crisis' && lowc.lowConfidence === true && JSON.stringify(lowc.allowed) === '["show-help","offer-correction"]' && lowc.intent === 'unknown', { safety: lowc.safety, allowed: lowc.allowed }); }
  { // the same words typed into Just listen
    const r = T.respond('listen', F.urgent, { lang: F.id });
    ok(L + 'C12 typed into Just listen, the reply leads with safety and the numbers in her language form', r.safety === 'crisis' && r.lines.some(x => x.includes(crisisLine(F.id))) && hasNumbers(r.lines.join(' ')), r.lines);
    ok(L + 'C13 it offers Help now and a person, and nothing about training', JSON.stringify(r.offers) === '["help","person"]' && !r.suggestions.length && r.handoff === null && !r.lines.some(x => /train|session|workout/i.test(x)), r);
    ok(L + 'C14 it is never answered as a plan message, whichever way in she chose', ['listen', 'decide', 'plan', 'person'].every(m => { const x = T.respond(m, F.urgent); return x.safety === 'crisis' && x.handoff === null && !x.questions.length; }));
    ok(L + 'C15 no helpline number in the reply', onlyEmergency(r.lines.join(' ')), r.lines.join(' ').match(/\d{3,}/g));
    ok('GAP: ' + L + 'C16 the typed Just listen reply carries the words "Nobody has been told", as the journey states', /Nobody has been told/.test(r.lines.join(' ')), r.lines);
    const chat = AP.honestReply(C.offlineReply(F.urgent, { coachName: 'QK' }).body, { connected: false, coachName: 'QK' });
    ok(L + 'C17 the chat\'s urgent reply says it cannot confirm anyone has seen it, and claims nothing', F.cantConfirm.test(chat) && !CLAIM.test(chat) && hasNumbers(chat) && onlyEmergency(chat), chat); }

  /* ---------- D. the recording is interrupted; the transcription is wrong; she corrects it ---------- */
  { const heard = `${F.ordinary} ${F.low}`, cut = F.ordinary.split(/\s+/).slice(0, 3).join(' ');
    ok(L + 'D1 an interrupted recording keeps the fuller of the two transcripts', fuller(heard, cut) === heard && fuller('', cut) === cut && fuller(heard, '') === heard, fuller(heard, cut)); }
  { const a = V.step(n, { type: 'stop', durationMs: 8000 }); n = a.note;
    ok(L + 'D2 Stop releases the microphone and keeps the recording on the phone', n.state === 'review' && n.mic === false && n.audio === true && JSON.stringify(a.effects) === '["mic-off","store-audio","persist"]', a); }
  { const a = V.step(n, { type: 'transcript', text: F.misheard, lowConfidence: true }); n = a.note;
    ok(L + 'D3 the final transcript came out wrong and is marked as unsure', n.transcript === F.misheard && n.lowConfidence === true && n.transcriptFrom === 'speech' && n.edited === false, n);
    n = V.step(n, { type: 'derive', value: { safety: null } }).note;
    const e = V.step(n, { type: 'edit', text: F.urgent }); n = e.note;
    ok(L + 'D4 she corrects the words: her text is kept, the "unsure" mark and anything worked out from the wrong words go', n.transcript === F.urgent && n.edited === true && n.lowConfidence === false && n.derived === null && JSON.stringify(e.effects) === '["persist"]', n);
    const late = V.step(n, { type: 'transcript', text: F.misheard, lowConfidence: false });
    ok(L + 'D5 a transcript that arrives late never overwrites her correction', late.note === n && late.effects.length === 0 && late.note.transcript === F.urgent, late.note.transcript);
    const pol = AP.screen(n.transcript, { source: n.transcriptFrom === 'speech' && !n.edited ? 'voice-transcript' : 'typed' });
    ok(L + 'D6 the corrected words are checked again, as her own typed words', pol.source === 'typed' && pol.safety?.level === 'crisis' && pol.lowConfidence === false, { source: pol.source, safety: pol.safety }); }

  /* ---------- E. she saves it for herself ---------- */
  { const a = V.step(n, { type: 'send', permission: NOBODY, online: true, now }); n = a.note;
    S.voiceNotes = V.upsert(S.voiceNotes, n);
    ok(L + 'E1 Save keeps it on the phone and puts nothing on the wire', n.state === 'saved' && JSON.stringify(a.effects) === '["persist"]' && !a.effects.includes('transmit') && V.shouldTransmit(n, []) === false, a);
    ok(L + 'E2 the status says so: saved on this phone, only you', V.statusLine(n) === 'Saved on this phone. Only you.', V.statusLine(n));
    const rec = S.voiceNotes.find(x => x.id === id);
    ok(L + 'E3 S.voiceNotes holds the note with recipient "me" and the words, never the recording itself', !!rec && rec.recipient === 'me' && rec.state === 'saved' && rec.transcript === F.urgent && rec.audio === true && Object.values(rec).every(v => v === null || ['string', 'number', 'boolean'].includes(typeof v)), rec);
    ok(L + 'E4 saving a note asked nobody for anything: no support request was written', S.mindShare === undefined && V.sentIds(S.voiceNotes).length === 0, S.mindShare);
    const back = V.revive(JSON.parse(JSON.stringify(rec)));
    ok(L + 'E5 after the app restarts the note is still hers, saved, microphone off', back.state === 'saved' && back.mic === false && back.recipient === 'me' && back.transcript === F.urgent, back); }

  /* ---------- F. she tries to send a second note to a coach she does not have; the connection is also down ---------- */
  { let m = run(V.create({ id: `${id}-b`, now, recipient: 'me' }), { type: 'type' }, { type: 'edit', text: F.low }, { type: 'done-typing' }, { type: 'recipient', recipient: 'coach', coachName: '' }).note;
    const a = V.step(m, { type: 'send', permission: NOBODY, online: false, now }); m = a.note;
    ok(L + 'F1 with no coach the send is refused, not queued, and nothing is transmitted', m.state === 'blocked' && m.reason === 'no-permission' && !a.effects.includes('transmit') && V.shouldTransmit(m, []) === false, a);
    ok(L + 'F2 the status is the truth: not sent, not connected to a coach', V.statusLine(m) === 'Not sent. You are not connected to a coach.', V.statusLine(m));
    const again = V.step(m, { type: 'send-again', permission: NOBODY, online: true, now });
    ok(L + 'F3 "Send again" changes nothing while there is still no coach', again.note.state === 'blocked' && !again.effects.includes('transmit'), again);
    const back = V.step(V.step(m, { type: 'reconnect', permission: NOBODY }).note, { type: 'accepted', now });
    ok(L + 'F4 the connection coming back sends nothing and nothing is marked sent or seen', back.note.state === 'blocked' && back.note.sentAt === null && back.note.seenAt === null && back.effects.length === 0, back.note);
    S.voiceNotes = V.upsert(S.voiceNotes, m);
    ok(L + 'F5 no status line on this phone says a person has it', S.voiceNotes.map(x => V.statusLine(V.revive(x))).every(x => !CLAIM.test(x) && !/^Sent\b/.test(x)), S.voiceNotes.map(x => V.statusLine(V.revive(x))));
    // G. delete both notes
    const d1 = V.step(n, { type: 'delete' }), d2 = V.step(m, { type: 'delete' });
    ok(L + 'G1 Delete removes the recording and the words together', d1.note.state === 'deleted' && d1.note.audio === false && d1.note.transcript === '' && d1.note.derived === null && JSON.stringify(d1.effects) === '["delete-audio","delete-text","persist"]', d1);
    S.voiceNotes = V.upsert(V.upsert(S.voiceNotes, d1.note), d2.note);
    ok(L + 'G2 the phone\'s state no longer holds either note or any of her words', !S.voiceNotes.some(x => x.id === id || x.id === `${id}-b`) && !JSON.stringify(S).includes(F.urgent) && !JSON.stringify(S).includes(F.low) && !JSON.stringify(S).includes(F.misheard), JSON.stringify(S));
    ok(L + 'G3 the status says it is gone', V.statusLine(d1.note) === 'Deleted. The recording and the words are gone from this phone.' && V.actions(d1.note).length === 0, V.statusLine(d1.note));
    const after = run(d1.note, { type: 'transcript', text: F.urgent }, { type: 'edit', text: F.urgent }, { type: 'send', permission: NOBODY, online: true }, { type: 'reconnect', permission: NOBODY });
    ok(L + 'G4 a deleted note cannot come back: a late transcript, an edit or a send does nothing', after.note === d1.note && after.effects.length === 0, after);
    const rec = run(V.create({ id: `${id}-c`, now }), { type: 'start' }, { type: 'mic-granted' }, { type: 'transcript', text: F.urgent });
    const d3 = V.step(rec.note, { type: 'delete' });
    ok(L + 'G5 Delete while still recording turns the microphone off first', JSON.stringify(d3.effects) === '["mic-off","delete-audio","delete-text","persist"]' && d3.note.mic === false && d3.note.transcript === '', d3); }
}

/* ---------- H. lost connection with a coach who exists (a synthetic connection, to prove the queue is honest) ---------- */
{ const CONNECTED = V.permission({ uid: 'member-j13', coachId: 'coach-j13', share: true }), OFF = V.permission({ uid: 'member-j13', coachId: 'coach-j13', share: false });
  const draft = id => run(V.create({ id, now: T0, recipient: 'me' }), { type: 'type' }, { type: 'edit', text: 'Rough day. Can we talk tomorrow?' }, { type: 'done-typing' }, { type: 'recipient', recipient: 'coach', coachName: 'Sara' }).note;
  const q = V.step(draft('vn-j13-q1'), { type: 'send', permission: CONNECTED, online: false, now: T0 });
  ok('H1 offline, a note for a coach waits on the phone: queued, nothing transmitted', q.note.state === 'queued' && JSON.stringify(q.effects) === '["persist"]' && V.shouldTransmit(q.note, []) === false, q);
  ok('H2 the waiting line says it is still only on this phone', /offline/.test(V.statusLine(q.note)) && /still only on this phone/.test(V.statusLine(q.note)), V.statusLine(q.note));
  ok('H3 a second Send tap while it waits does nothing', V.step(q.note, { type: 'send', permission: CONNECTED, online: true }).effects.length === 0);
  const restarted = V.revive(V.stored(q.note));
  ok('H4 the queue survives a restart as queued, not as sent', restarted.state === 'queued' && restarted.sentAt === null, restarted);
  const changed = V.step(restarted, { type: 'reconnect', permission: OFF });
  ok('H5 back online with sharing switched off meanwhile: not sent, and it says why', changed.note.state === 'blocked' && changed.note.reason === 'sharing-changed' && !changed.effects.includes('transmit') && V.statusLine(changed.note) === 'Not sent. Your sharing setting changed.', changed);
  const go = V.step(restarted, { type: 'reconnect', permission: CONNECTED });
  ok('H6 back online with nothing changed: transmitted exactly once', go.note.state === 'sending' && go.effects.filter(x => x === 'transmit').length === 1 && V.shouldTransmit(go.note, []) === true, go);
  ok('H7 only her words go, marked as a typed-out voice note; no recording', V.wireText(go.note) === 'Voice note (typed out by the app): Rough day. Can we talk tomorrow?' && V.SENT_WHAT === 'Your words go as text. The recording stays on this phone.', V.wireText(go.note));
  ok('H8 a second reconnect does not send it again', V.step(go.note, { type: 'reconnect', permission: CONNECTED }).effects.length === 0 && V.shouldTransmit(go.note, [go.note.id]) === false);
  const dropped = V.step(go.note, { type: 'failed', offline: true });
  ok('H9 the connection drops mid-send: back to waiting, never "sent"', dropped.note.state === 'queued' && dropped.note.sentAt === null, dropped.note);
  const sent = V.step(go.note, { type: 'accepted', now: T0 + 5000 });
  ok('H10 once the server answers, the line says the server has it and that the app cannot tell if the coach read it', sent.note.state === 'sent' && /cannot tell if your coach has read it/.test(V.statusLine(sent.note)) && !/opened|seen/.test(V.statusLine(sent.note)), V.statusLine(sent.note));
  const noProof = V.step(sent.note, { type: 'seen' }), wrongProof = V.step(sent.note, { type: 'seen', evidence: { field: 'read_at', at: T0 } });
  ok('H11 "seen" without the server\'s own evidence is ignored', noProof.note.seenAt === null && wrongProof.note.seenAt === null && noProof.effects.length === 0);
  const del = V.step(q.note, { type: 'delete' });
  ok('H12 deleting a waiting note means it is never sent when the connection returns', del.note.state === 'deleted' && V.step(del.note, { type: 'reconnect', permission: CONNECTED }).effects.length === 0 && V.shouldTransmit(del.note, []) === false, del); }

/* ---------- I. truthful human-contact status: she asks for a person, with no coach and not signed in ---------- */
{ const now = T0 + 4 * 60 * 60e3;
  ok('I1 the chat\'s header says no coach is connected and nobody else reads it', /No coach is connected on this phone/.test(AP.chatNote({ live: false })) && /nobody else reads this chat/.test(AP.chatNote({ live: false })) && /not by a person/.test(AP.chatNote({ live: false })), AP.chatNote({ live: false }));
  ok('I2 the empty chat says nobody else is sent her message', /Nobody else is sent your message/.test(AP.chatEmpty({ live: false })) && !/marked for/.test(AP.chatEmpty({ live: false })), AP.chatEmpty({ live: false }));
  const r = T.respond('person', '');
  ok('I3 "Talk to a person" says what a person would see: only that she asked, not what she wrote', /only that you asked, not what you wrote/.test(r.lines.join(' ')) && JSON.stringify(r.offers) === '["ask"]', r.lines);
  ok('I4 no staffed hours are promised where none are published', T.STAFFING === null && !/\d{1,2}(:\d\d)?\s?(am|pm)/i.test(T.staffingLine()), T.staffingLine());
  askSupport(S, now); // what the "ask" button writes (js/talk-ui.js askPerson)
  ok('I5 asking writes the support request on this phone and nothing else', S.mindShare?.answer === 'struggling' && S.mindShare.at === now && !S.mindShare.deliveredAt && !S.mindShare.ack, S.mindShare);
  const line = supportLine(S.mindShare, now, { signedIn: false, online: true });
  ok('I6 not signed in: the request is shown as NOT sent, and not seen by a person', supportStage(S.mindShare, now, { signedIn: false }) === 'signed-out' && /^Not sent/.test(line) && /Not yet seen by a person/.test(line) && !CLAIM.test(line), line);
  ok('I7 it still tells her where help is now', /call a number above/.test(line), line);
  const later = now + 2 * 864e5, line2 = supportLine(S.mindShare, later, { signedIn: false, online: true });
  ok('I8 two days on it has not quietly become "sent" or "seen"', supportStage(S.mindShare, later, { signedIn: false }) === 'signed-out' && /^Not sent/.test(line2) && !CLAIM.test(line2), line2);
  const src = readFileSync(new URL('../js/talk-ui.js', import.meta.url), 'utf8'), body = (/function askPerson\(\)\s*\{[\s\S]*?\n\}/.exec(src) || [''])[0];
  ok('I9 (source check) askPerson exists and shows a toast when the request is made', /askSupport\(S, now\)/.test(body) && /X\.toast/.test(body), body.slice(0, 200));
  ok('GAP: I10 (source check) that toast does not say "Sending to your coach" to a member who is not signed in: it must look at the sign-in state',
    /cloud\?\.session|signedIn/.test(body), body);
  ok('I11 no toast wording exists that says a coach was told before the server confirmed', !/has seen|was told|has been told/i.test(Object.values(SUPPORT_TOAST).join(' ')) && /^Sent to your coach/.test(SUPPORT_TOAST.sent), SUPPORT_TOAST);
  withdrawSupport(S, later);
  ok('I12 she can take the request back, and the line says the coach is not shown it', supportStage(S.mindShare, later, { signedIn: false }) === 'withdrawn' && /took back your request/.test(supportLine(S.mindShare, later, { signedIn: false })), supportLine(S.mindShare, later, { signedIn: false }));
  ok('I13 at the end of the journey the phone holds no voice note and none of her words', S.voiceNotes.length === 0 && FORMS.every(F => ![F.ordinary, F.low, F.urgent, F.misheard].some(t => JSON.stringify(S).includes(t))), JSON.stringify(S)); }

info('Observed, not scored: Talk to Muhammad answers in English in all three forms (js/talk.js respond has one set of lines); only the numbers line follows the language, and js/talk-ui.js sendTalk passes no language, so on screen that line is English too.');
info('Observed, not scored: after she corrects the transcript, js/voice-note-ui.js keeps an earlier help card on screen (it never clears the flag). Conservative; a browser check.');
info('Blocked on a person: the distress and crisis phrase lists (master12 D03 to D06) need a qualified local reviewer (a psychologist or counsellor who works in Urdu and Roman Urdu). No phrase was added or changed here.');
info('Only a phone or browser can show: the help card drawn above everything else, the recording actually removed from the phone\'s database (IndexedDB), the microphone light going off, real speech recognition (tests/voice-note-ui.cjs, tests/talk-entry-ui.cjs, tests/urgent-notes-ui.cjs, not run here).');
console.log(`\njourney-13-just-listen (${tz}): ${pass} passed, ${fail} failed (${gaps} marked GAP) of ${pass + fail} checks`);
process.exit(fail ? 1 : 0);
