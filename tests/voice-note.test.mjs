// Voice notes: the state machine (js/voice-note.js), master brief 23 Dec 2026 section 10 item 2.
// Every transition, double taps, the sharing permission changing while a note waits offline, and delete removing the
// audio, the transcript and anything worked out from it. Run: TZ=Asia/Dubai node tests/voice-note.test.mjs
import fs from 'node:fs';
import * as V from '../js/voice-note.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 300)}`}`); };
const run = (note, ...evs) => { let fx = []; for (const e of evs) { const r = V.step(note, typeof e === 'string' ? { type: e } : e); note = r.note; fx = r.effects; } return { note, fx }; };
const P = V.permission({ uid: 'u1', coachId: 'c1' }), NOPE = V.permission({ uid: null, coachId: null });
const fresh = (o = {}) => V.create({ id: 'n1', now: 1000, ...o });
const recorded = (o = {}) => run(fresh(o), 'start', 'mic-granted', { type: 'stop', durationMs: 4200 }).note;

/* ---- private by default ---- */
const n0 = fresh();
ok('a new note is idle, for "Only you", with no audio, no words and the microphone off', n0.state === 'idle' && n0.recipient === 'me' && !n0.audio && n0.transcript === '' && n0.mic === false);
ok('the recipient line for a new note says only you', V.recipientLine(n0) === 'Only you. It stays on this phone.');

/* ---- record, pause, resume, stop ---- */
let r = V.step(n0, { type: 'start' });
ok('Record asks for the microphone and stays idle until it is granted', r.note.state === 'idle' && r.effects.join() === 'mic-on');
r = V.step(r.note, { type: 'mic-granted' });
ok('granted → recording, microphone on', r.note.state === 'recording' && r.note.mic === true && /microphone is on/.test(V.statusLine(r.note)));
const rec = r.note;
ok('pause → paused; resume → recording', run(rec, 'pause').note.state === 'paused' && run(rec, 'pause', 'resume').note.state === 'recording');
ok('pause when not recording, resume when not paused: nothing', V.step(n0, { type: 'pause' }).note === n0 && V.step(rec, { type: 'resume' }).note === rec);
r = V.step(rec, { type: 'stop', durationMs: 4200 });
ok('stop → review, audio kept, microphone released', r.note.state === 'review' && r.note.audio === true && r.note.durationMs === 4200 && r.note.mic === false && r.effects.includes('mic-off') && r.effects.includes('store-audio'));
ok('stop from paused also releases the microphone', run(rec, 'pause', { type: 'stop', durationMs: 900 }).fx.includes('mic-off'));
ok('stop with nothing recorded → typing, no audio, microphone released', (x => x.note.state === 'typing' && !x.note.audio && x.fx.includes('mic-off') && x.fx.includes('focus-text'))(run(rec, { type: 'stop', durationMs: 0 })));
ok('a second stop does nothing', V.step(r.note, { type: 'stop', durationMs: 1 }).note === r.note);
ok('a second Record tap while recording does nothing', V.step(rec, { type: 'start' }).note === rec && V.step(rec, { type: 'start' }).effects.length === 0);
ok('review says how long it is kept', V.statusLine(r.note) === V.RETENTION && V.RETENTION === 'Kept on this phone until you delete it.');

/* ---- microphone refused or missing: straight to text ---- */
r = run(n0, 'start', 'mic-refused');
ok('refused → typing at once, microphone off, focus on the text box', r.note.state === 'typing' && r.note.mic === false && r.fx.join() === 'mic-off,focus-text' && /Type what you want to say/.test(V.statusLine(r.note)));
ok('no microphone on the phone → typing with its own line', /no microphone/.test(V.statusLine(run(n0, 'start', { type: 'mic-refused', reason: 'unsupported' }).note)));
ok('"Type it instead" → typing without touching the microphone', (x => x.note.state === 'typing' && !x.fx.includes('mic-on'))(run(n0, 'type')));
ok('refused mid-recording (permission taken away) → typing, microphone off', run(rec, 'mic-refused').note.state === 'typing' && run(rec, 'mic-refused').fx.includes('mic-off'));
ok('typed words → review only when there are some', run(n0, 'type', 'done-typing').note.state === 'typing' && run(n0, 'type', { type: 'edit', text: 'hello coach' }, 'done-typing').note.state === 'review');

/* ---- transcript and editing ---- */
r = run(recorded(), { type: 'transcript', text: 'I slept badly', lowConfidence: true });
ok('a transcript arrives in review, marked as from speech, low confidence kept', r.note.transcript === 'I slept badly' && r.note.transcriptFrom === 'speech' && r.note.lowConfidence === true);
r = run(r.note, { type: 'edit', text: 'I slept badly last night' });
ok('editing replaces the words, clears the low-confidence mark and anything worked out before', r.note.transcript === 'I slept badly last night' && r.note.edited && !r.note.lowConfidence && r.note.derived === null);
ok('a late transcript never overwrites the person\'s edit', V.step(r.note, { type: 'transcript', text: 'something else' }).note === r.note);
ok('words are capped at the chat row\'s limit', run(recorded(), { type: 'edit', text: 'x'.repeat(5000) }).note.transcript.length === V.MAX_TEXT);
ok('a transcript while still recording is kept', run(rec, { type: 'transcript', text: 'so far' }).note.transcript === 'so far');

/* ---- send: named recipient, explicit tap ---- */
const mine = run(recorded(), { type: 'edit', text: 'note to self' });
r = run(mine.note, { type: 'send', online: true, permission: P });
ok('Send to "Only you" → saved on this phone, nothing transmitted', r.note.state === 'saved' && !r.fx.includes('transmit') && V.statusLine(r.note) === 'Saved on this phone. Only you.');
const toCoach = run(recorded(), { type: 'edit', text: 'my knee felt fine today' }, { type: 'recipient', recipient: 'coach', coachName: 'Sara' }).note;
ok('the recipient line names the coach', V.recipientLine(toCoach) === 'This goes to: your coach Sara');
ok('nothing is transmitted before the Send tap (record, stop, transcript, edit, recipient)', ['start', 'mic-granted', { type: 'stop', durationMs: 10 }, { type: 'transcript', text: 'a' }, { type: 'edit', text: 'b' }, { type: 'recipient', recipient: 'coach' }]
  .reduce((acc, e) => { const x = V.step(acc.note, typeof e === 'string' ? { type: e } : e); return { note: x.note, sent: acc.sent || x.effects.includes('transmit') }; }, { note: fresh(), sent: false }).sent === false);
r = V.step(toCoach, { type: 'send', online: true, permission: P });
ok('Send online with permission → sending, one transmit', r.note.state === 'sending' && r.effects.filter(e => e === 'transmit').length === 1 && V.shouldTransmit(r.note, []));
const sending = r.note;
ok('a second Send tap while sending does nothing', V.step(sending, { type: 'send', online: true, permission: P }).note === sending && V.step(sending, { type: 'send', online: true, permission: P }).effects.length === 0);
r = V.step(sending, { type: 'accepted', now: 5000 });
ok('server accepted → sent, and the line does not claim it was read', r.note.state === 'sent' && r.note.sentAt === 5000 && /cannot tell if your coach has read it/.test(V.statusLine(r.note)) && !/delivered|seen/i.test(V.statusLine(r.note)));
const sent = r.note;
ok('Send, Send again and accepted on a sent note do nothing', ['send', 'send-again', 'accepted'].every(t => V.step(sent, { type: t, online: true, permission: P }).note === sent));
ok('a note id already sent is never transmitted again', !V.shouldTransmit(sending, ['n1']) && !V.shouldTransmit(sent, []));
ok('Send to the coach with no words: stays in review and asks for the words', (x => x.note.state === 'review' && x.note.reason === 'no-text' && !x.effects.includes('transmit'))(V.step(run(recorded(), { type: 'recipient', recipient: 'coach' }).note, { type: 'send', online: true, permission: P })));
ok('Send to the coach with no coach connected → blocked, nothing transmitted', (x => x.note.state === 'blocked' && x.note.reason === 'no-permission' && !x.effects.includes('transmit'))(V.step(toCoach, { type: 'send', online: true, permission: NOPE })));
ok('Send with no permission given at all → blocked', V.step(toCoach, { type: 'send', online: true }).note.state === 'blocked');
ok('the text on the wire says it was a voice note', /^Voice note \(typed out by the app\): my knee felt fine today$/.test(V.wireText(toCoach)));
r = V.step(sending, { type: 'failed' });
ok('a failed send → "Not sent. It is still on this phone." with Send again and Delete', r.note.state === 'failed' && V.statusLine(r.note) === 'Not sent. It is still on this phone.' && V.actions(r.note).map(a => a.id).join() === 'send-again,delete');
ok('Send again from failed → sending', V.step(r.note, { type: 'send-again', online: true, permission: P }).note.state === 'sending');
ok('a send that failed because the phone went offline waits in the queue', V.step(sending, { type: 'failed', offline: true }).note.state === 'queued');

/* ---- offline: queued, then re-checked ---- */
r = V.step(toCoach, { type: 'send', online: false, permission: P, now: 3000 });
const queued = r.note;
ok('Send offline → queued, nothing transmitted, permission remembered', queued.state === 'queued' && !r.effects.includes('transmit') && queued.permStamp === P.stamp && /still only on this phone/.test(V.statusLine(queued)));
ok('a second Send tap while queued does nothing', V.step(queued, { type: 'send', online: false, permission: P }).note === queued);
r = V.step(queued, { type: 'reconnect', permission: P });
ok('reconnect with the same permission → sending, one transmit', r.note.state === 'sending' && r.effects.filter(e => e === 'transmit').length === 1);
ok('a second reconnect does nothing (no second transmit)', V.step(r.note, { type: 'reconnect', permission: P }).effects.length === 0);
for (const [why, p] of [['signed out', V.permission({})], ['another coach', V.permission({ uid: 'u1', coachId: 'c2' })], ['another account', V.permission({ uid: 'u2', coachId: 'c1' })], ['sharing switched off', V.permission({ uid: 'u1', coachId: 'c1', share: false })], ['no permission passed', undefined]]) {
  const x = V.step(queued, { type: 'reconnect', permission: p });
  ok(`reconnect after ${why} → NOT sent: "Not sent. Your sharing setting changed."`, x.note.state === 'blocked' && !x.effects.includes('transmit') && V.statusLine(x.note) === 'Not sent. Your sharing setting changed.' && V.actions(x.note).map(a => a.label).join() === 'Send again,Delete' && !V.shouldTransmit(x.note, []));
}
const blocked = V.step(queued, { type: 'reconnect', permission: V.permission({ uid: 'u1', coachId: 'c2' }) }).note;
ok('Send again from blocked is a fresh choice: with permission now, it sends with the new stamp', (x => x.note.state === 'sending' && x.note.permStamp === 'u1|c2|1')(V.step(blocked, { type: 'send-again', online: true, permission: V.permission({ uid: 'u1', coachId: 'c2' }) })));
ok('Send again from blocked with still no permission stays blocked', V.step(blocked, { type: 'send-again', online: true, permission: NOPE }).note.state === 'blocked');
ok('the words can be corrected and the recipient changed back to "Only you" while blocked', run(blocked, { type: 'edit', text: 'changed' }, { type: 'recipient', recipient: 'me' }, { type: 'send-again' }).note.state === 'saved');
ok('reconnect on a note that is not queued does nothing', [fresh(), toCoach, sent, blocked].every(n => V.step(n, { type: 'reconnect', permission: P }).note === n));

/* ---- seen needs evidence ---- */
ok('"seen" without evidence changes nothing', V.step(sent, { type: 'seen' }).note === sent && V.step(sent, { type: 'seen', evidence: { field: 'guess', at: 1 } }).note === sent);
ok('"seen" with the server\'s own field is shown', /has opened it/.test(V.statusLine(V.step(sent, { type: 'seen', evidence: { field: 'seen_by_coach_at', at: '2026-12-23T10:00:00Z' } }).note)));
ok('no state ever says "delivered"', V.STATES.every(s => !/deliver/i.test(V.statusLine({ ...sent, state: s, seenAt: null }))));
const ui = fs.readFileSync(new URL('../js/voice-note-ui.js', import.meta.url), 'utf8');
ok('the screen never dispatches "seen" (the app does not read that column today)', !/type:\s*'seen'/.test(ui));

/* ---- delete ---- */
const full = run(recorded(), { type: 'transcript', text: 'words' }, { type: 'derive', value: { intent: 'listen' } }).note;
ok('worked-out data is held with the note', full.derived?.intent === 'listen');
for (const [name, n] of [['review', full], ['recording', rec], ['paused', run(rec, 'pause').note], ['typing', run(n0, 'type', { type: 'edit', text: 'abc' }).note], ['saved', run(mine.note, { type: 'send' }).note], ['queued', queued], ['sending', sending], ['sent', sent], ['failed', V.step(sending, { type: 'failed' }).note], ['blocked', blocked]]) {
  const x = V.step(n, { type: 'delete' });
  ok(`delete from ${name}: audio, words and worked-out data gone, microphone off`, x.note.state === 'deleted' && x.note.audio === false && x.note.transcript === '' && x.note.derived === null && x.note.durationMs === 0 && x.note.mic === false
    && x.effects.includes('delete-audio') && x.effects.includes('delete-text') && (!n.mic || x.effects.includes('mic-off')) && !x.effects.includes('transmit'));
}
const gone = V.step(full, { type: 'delete' }).note;
ok('a deleted note accepts nothing more', ['start', 'send', 'send-again', 'reconnect', 'edit', 'delete', 'accepted'].every(t => V.step(gone, { type: t, text: 'x', online: true, permission: P }).note === gone));
ok('a deleted queued note is never transmitted on reconnect', !V.step(V.step(queued, { type: 'delete' }).note, { type: 'reconnect', permission: P }).effects.includes('transmit'));
ok('a deleted note leaves the stored list', V.upsert([V.stored(full)], gone).length === 0);

/* ---- what is stored ---- */
const st = V.stored(sending);
ok('the stored record has no audio bytes and no worked-out data', !('derived' in st) && !('blob' in st) && typeof st.audio === 'boolean');
ok('a note stored while sending comes back as queued (it is re-checked, not assumed sent)', st.state === 'queued' && V.revive(st).state === 'queued');
ok('a recording cut off by a restart comes back with the microphone off', V.revive({ ...V.stored(rec), state: 'recording', transcript: 'half' }).mic === false && V.revive({ ...V.stored(rec), state: 'recording', transcript: 'half' }).state === 'review');
ok('upsert keeps the newest first and replaces by id', (l => l.length === 2 && l[0].id === 'n2' && l[1].transcript === 'words')(V.upsert(V.upsert([], full), { ...full, id: 'n2' })));
ok('sent ids come from the stored list', V.sentIds([V.stored(sent), V.stored(queued)]).join() === 'n1');
ok('every state has a status line and a button list', V.STATES.every(s => typeof V.statusLine({ ...full, state: s }) === 'string' && Array.isArray(V.actions({ ...full, state: s }))));
ok('one filled button at most in every state', V.STATES.every(s => V.actions({ ...full, state: s }).filter(a => a.main).length <= 1));
const WORDS = /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i;
ok('no banned word and no claim of monitoring in the lines', V.STATES.every(s => !WORDS.test(V.statusLine({ ...full, state: s })) && !/monitor|therapist|team/i.test(V.statusLine({ ...full, state: s }))));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
