// Voice notes (master brief 23 Dec 2026, section 10 item 2): the state machine. Pure: no DOM, microphone, storage,
// network or clock (pass `now`). js/voice-note-ui.js does what the effects say.
//
// A note is private by default. Nothing leaves the phone without the Send tap, and Send names who gets it.
// States:
//   idle → recording ⇄ paused → review            (the microphone path)
//   idle → typing → review                        (microphone refused or not there: "Type what you said")
//   review → saved                                (Send to "Only you": kept on this phone)
//   review → sending → sent | failed              (Send to the coach, online)
//   review → queued → sending | blocked           (offline: re-checked when the connection comes back)
//   blocked / failed → sending | queued           ("Send again", a fresh tap)
//   any → deleted                                 (audio, transcript and anything worked out from it are removed)
// What is sent to a coach is the TEXT of the note, through the existing chat (js/sync.js sendChat). There is no place
// on the server for audio, so the recording itself never leaves the phone (docs/founder/2026-12-23/evidence/assistant-trace.md).
//
// Delivery words follow evidence only:
//   queued     written on this phone, not yet tried
//   sent       the coach server accepted the request (a 2xx answer to sendChat)
//   delivered  never shown: nothing on the server reports it for a chat row
//   seen       only with { evidence: { field: 'seen_by_coach_at', at } } read back from the server. The app does not
//              read that column today, so the screen never dispatches it.
export const STATES = Object.freeze(['idle', 'recording', 'paused', 'typing', 'review', 'saved', 'queued', 'sending', 'sent', 'failed', 'blocked', 'deleted']);
export const MAX_SECONDS = 180;   // one note: three minutes [J]
export const MAX_TEXT = 2000;     // the chat row's own limit (supabase/schema.sql chats.body)
export const RETENTION = 'Kept on this phone until you delete it.';

let seq = 0;
/** A new, empty note. id is unique on this phone; pass one in tests. */
export function create({ id = null, now = 0, recipient = 'me', coachName = '' } = {}) {
  return { id: id || `vn${now}-${++seq}`, state: 'idle', recipient: recipient === 'coach' ? 'coach' : 'me', coachName: String(coachName || ''),
    audio: false, durationMs: 0, transcript: '', transcriptFrom: null, edited: false, lowConfidence: false, derived: null,
    mic: false, permStamp: null, reason: null, createdAt: now, queuedAt: null, sentAt: null, seenAt: null };
}
const out = (note, ...effects) => ({ note, effects });
const same = note => out(note);
const clip = s => String(s ?? '').slice(0, MAX_TEXT);
/** Who may receive it now. { allowed, stamp }: stamp changes when the account, the coach or the sharing choice changes. */
export const permission = ({ uid = null, coachId = null, share = true } = {}) => ({ allowed: !!(uid && coachId && share), stamp: `${uid || ''}|${coachId || ''}|${share ? 1 : 0}` });

/**
 * One step. Returns { note, effects }. Effects the screen must carry out, in order:
 *   mic-on, mic-off, store-audio, delete-audio, delete-text, transmit, persist, focus-text
 * An event that does not apply in the current state returns the same note and no effects (so a double tap does nothing).
 */
export function step(note, ev = {}) {
  const n = note, s = n.state, t = ev.type;
  if (s === 'deleted') return same(n);
  if (t === 'delete') {
    return out({ ...n, state: 'deleted', audio: false, durationMs: 0, transcript: '', transcriptFrom: null, edited: false, lowConfidence: false, derived: null, mic: false, permStamp: null, reason: null },
      ...(n.mic ? ['mic-off'] : []), 'delete-audio', 'delete-text', 'persist');
  }
  switch (t) {
    case 'start': // the Record tap; the screen asks for the microphone and answers with mic-granted or mic-refused
      return s === 'idle' ? out({ ...n, reason: null }, 'mic-on') : same(n);
    case 'mic-granted':
      return s === 'idle' ? out({ ...n, state: 'recording', mic: true }) : same(n);
    case 'mic-refused': // refused, or no microphone: straight to text, the microphone is released
      return s === 'idle' || s === 'recording' || s === 'paused' ? out({ ...n, state: 'typing', mic: false, audio: false, reason: ev.reason === 'unsupported' ? 'no-mic' : 'mic-refused' }, 'mic-off', 'focus-text') : same(n);
    case 'type': // "Type it instead", chosen by the person
      return s === 'idle' ? out({ ...n, state: 'typing', reason: null }, 'focus-text') : same(n);
    case 'pause':
      return s === 'recording' ? out({ ...n, state: 'paused' }) : same(n);
    case 'resume':
      return s === 'paused' ? out({ ...n, state: 'recording' }) : same(n);
    case 'stop': { // Stop always releases the microphone
      if (s !== 'recording' && s !== 'paused') return same(n);
      const has = ev.hasAudio !== false && (ev.durationMs || 0) > 0;
      return out({ ...n, state: has ? 'review' : 'typing', mic: false, audio: has, durationMs: has ? Math.round(ev.durationMs) : 0, reason: has ? null : 'empty' }, 'mic-off', ...(has ? ['store-audio', 'persist'] : ['focus-text']));
    }
    case 'transcript': // words from on-device speech recognition; never overwrites what the person edited
      if (!['recording', 'paused', 'review'].includes(s) || n.edited) return same(n);
      return out({ ...n, transcript: clip(ev.text), transcriptFrom: 'speech', lowConfidence: ev.lowConfidence === true }, ...(s === 'review' ? ['persist'] : []));
    case 'edit': { // typing, or correcting the transcript
      if (s !== 'typing' && s !== 'review' && s !== 'blocked' && s !== 'failed') return same(n);
      return out({ ...n, transcript: clip(ev.text), transcriptFrom: n.transcriptFrom || 'typed', edited: true, lowConfidence: false, derived: null }, 'persist');
    }
    case 'done-typing':
      return s === 'typing' && n.transcript.trim() ? out({ ...n, state: 'review' }, 'persist') : same(n);
    case 'derive': // anything worked out from the words (the policy's answer); removed with the note
      return s === 'review' ? out({ ...n, derived: ev.value ?? null }) : same(n);
    case 'recipient':
      if (s !== 'review' && s !== 'typing' && s !== 'blocked' && s !== 'failed') return same(n);
      return out({ ...n, recipient: ev.recipient === 'coach' ? 'coach' : 'me', coachName: String(ev.coachName ?? n.coachName ?? '') }, 'persist');
    case 'send':
    case 'send-again': {
      const from = t === 'send' ? ['review'] : ['blocked', 'failed'];
      if (!from.includes(s)) return same(n); // sending, queued, sent: a second tap does nothing
      if (n.recipient === 'me') return out({ ...n, state: 'saved', reason: null }, 'persist');
      if (!n.transcript.trim()) return out({ ...n, reason: 'no-text' }, 'focus-text');
      const p = ev.permission || { allowed: false, stamp: '' };
      if (!p.allowed) return out({ ...n, state: 'blocked', reason: 'no-permission', permStamp: null }, 'persist');
      if (ev.online === false) return out({ ...n, state: 'queued', reason: null, permStamp: p.stamp, queuedAt: ev.now ?? n.queuedAt }, 'persist');
      return out({ ...n, state: 'sending', reason: null, permStamp: p.stamp }, 'persist', 'transmit');
    }
    case 'reconnect': { // the connection is back: the sharing permission is checked again before anything is sent
      if (s !== 'queued') return same(n);
      const p = ev.permission || { allowed: false, stamp: '' };
      if (!p.allowed || p.stamp !== n.permStamp) return out({ ...n, state: 'blocked', reason: 'sharing-changed', permStamp: null }, 'persist');
      return out({ ...n, state: 'sending' }, 'persist', 'transmit');
    }
    case 'accepted': // the server answered 2xx
      return s === 'sending' ? out({ ...n, state: 'sent', sentAt: ev.now ?? null, reason: null }, 'persist') : same(n);
    case 'failed':
      return s === 'sending' ? out({ ...n, state: ev.offline ? 'queued' : 'failed', reason: ev.offline ? null : 'send-failed' }, 'persist') : same(n);
    case 'seen': // only with evidence read back from the server
      return s === 'sent' && ev.evidence?.field === 'seen_by_coach_at' && ev.evidence.at ? out({ ...n, seenAt: ev.evidence.at }, 'persist') : same(n);
    default:
      return same(n);
  }
}

/** Should this note's text go on the wire now? Never twice: a note id already sent is refused. */
export const shouldTransmit = (note, sentIds = []) => note?.state === 'sending' && note.recipient === 'coach' && !!note.transcript.trim() && !sentIds.includes(note.id);
/** The text put in the chat row. Says it was a voice note, so the reader knows the words were transcribed. */
export const wireText = note => clip(`Voice note (typed out by the app): ${note.transcript.trim()}`);

/* ---------- words on the screen ---------- */
/** "This goes to: your coach Sara" or "Only you. It stays on this phone." */
export const recipientLine = note => (note.recipient === 'coach' ? `This goes to: your coach${note.coachName ? ` ${note.coachName}` : ''}` : 'Only you. It stays on this phone.');
export const SENT_WHAT = 'Your words go as text. The recording stays on this phone.';
/** One plain status line for the note's state. Never "delivered"; "seen" only with evidence. */
export function statusLine(note) {
  switch (note.state) {
    case 'idle': return 'Nothing is recorded yet.';
    case 'recording': return 'Recording. The microphone is on.';
    case 'paused': return 'Paused. Nothing is being recorded. Stop turns the microphone off.';
    case 'typing': return note.reason === 'mic-refused' ? 'The microphone is off. Type what you want to say.' : note.reason === 'no-mic' ? 'This phone has no microphone the app can use. Type what you want to say.' : note.reason === 'empty' ? 'Nothing was recorded. Type what you want to say.' : 'Type what you want to say.';
    case 'review': return note.reason === 'no-text' ? 'Add the words first: only text can be sent.' : RETENTION;
    case 'saved': return 'Saved on this phone. Only you.';
    case 'queued': return 'Waiting to send. You are offline. It is still only on this phone.';
    case 'sending': return 'Sending…';
    case 'sent': return note.seenAt ? 'Sent. Your coach has opened it.' : 'Sent. The coach\'s server has it. The app cannot tell if your coach has read it.';
    case 'failed': return 'Not sent. It is still on this phone.';
    case 'blocked': return note.reason === 'sharing-changed' ? 'Not sent. Your sharing setting changed.' : 'Not sent. You are not connected to a coach.';
    case 'deleted': return 'Deleted. The recording and the words are gone from this phone.';
    default: return '';
  }
}
/** Buttons for the state: [{ id, label, main }]. One filled button at most. */
export function actions(note) {
  const b = (id, label, main = false) => ({ id, label, main });
  switch (note.state) {
    case 'idle': return [b('start', 'Record', true), b('type', 'Type it instead')];
    case 'recording': return [b('stop', 'Stop', true), b('pause', 'Pause'), b('delete', 'Delete')];
    case 'paused': return [b('resume', 'Carry on', true), b('stop', 'Stop'), b('delete', 'Delete')];
    case 'typing': return [b('done-typing', 'Review', true), b('delete', 'Delete')];
    case 'review': return [b('send', note.recipient === 'coach' ? 'Send' : 'Save', true), ...(note.audio ? [b('play', 'Play it back')] : []), b('delete', 'Delete')];
    case 'saved': return [...(note.audio ? [b('play', 'Play it back')] : []), b('delete', 'Delete')];
    case 'queued': return [b('delete', 'Delete')];
    case 'failed': case 'blocked': return [b('send-again', 'Send again', true), b('delete', 'Delete')];
    case 'sent': return [b('delete', 'Delete from this phone')];
    default: return [];
  }
}
/** What is kept in S.voiceNotes for a note: never the audio (that is in the phone's own database, by note id). */
export const stored = note => ({ id: note.id, state: note.state === 'sending' ? 'queued' : note.state, recipient: note.recipient, coachName: note.coachName, audio: note.audio, durationMs: note.durationMs,
  transcript: note.transcript, transcriptFrom: note.transcriptFrom, edited: note.edited, permStamp: note.permStamp, reason: note.reason, createdAt: note.createdAt, queuedAt: note.queuedAt, sentAt: note.sentAt, seenAt: note.seenAt });
/** A stored note back into a live one (after the app restarts): the microphone is off, and an interrupted recording is text-only. */
export function revive(rec = {}) {
  const base = create({ id: rec.id, now: rec.createdAt || 0 });
  const state = ['recording', 'paused', 'idle'].includes(rec.state) ? (rec.transcript ? 'review' : 'idle') : STATES.includes(rec.state) ? rec.state : 'idle';
  return { ...base, ...rec, state, mic: false, derived: null, lowConfidence: false };
}
/** The list with one note replaced or added, deleted notes dropped, newest first, at most `keep`. */
export function upsert(list = [], note, keep = 50) {
  const rest = (Array.isArray(list) ? list : []).filter(x => x && x.id !== note.id);
  return (note.state === 'deleted' || note.state === 'idle' ? rest : [stored(note), ...rest]).slice(0, keep);
}
/** Ids already accepted by the server, from the stored list: the duplicate-send guard after a restart. */
export const sentIds = (list = []) => (Array.isArray(list) ? list : []).filter(x => x?.state === 'sent').map(x => x.id);
