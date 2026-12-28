// Being heard (master brief, 13 Dec 2026, section 2): a few things people say once that should change what the app
// does, handled on the phone, the same way every time. Rules only; no AI decides these. Each result is the smallest
// change the words authorise, saved first, then said; with an Undo. Anything not recognised here goes on to the
// usual chat (coach QK and the assistant) untouched.
//
//   classify(text) → { kind, ... } | null
//   apply(S, intent, now) → { reply, changed: [what], undo: { kind, ... } | null }  (mutates S; caller persists, and
//                           only shows the reply after the save went through)
//   revert(S, undo) → true when something was put back
//
// What is kept: only the setting (for example "weight check-ins off"), never the person's words or reasons.

const DAY = 864e5;
const endOfDay = t => { const d = new Date(t); d.setHours(23, 59, 59, 999); return d.getTime(); };
const norm = s => String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

export function classify(text) {
  const t = norm(text);
  if (!t) return null;
  // Asking for a real person comes first: it is never answered by a setting.
  if (/\b(talk|speak|chat) (to|with) (someone|somebody|a person|a human|a real person|someone real|qk|the coach|my coach)\b|\breal (person|human)\b|\bkisi insaan se\b/.test(t)) return { kind: 'human' };
  if (/\b(stop|don't|do not|no more|quit|never)\b.{0,25}\b(ask\w*|remind\w*|nag\w*|check\w*)\b.{0,30}\b(weight|weigh\w*|scale|wazan)\b|\bweight (check-?ins?|reminders?) off\b|\bwazan (mat|na) pooch/.test(t)) return { kind: 'mute', topic: 'weight' };
  if (/\b(hate|can't stand|don't like|do not like|dislike|not a fan of)\b.{0,12}\b(running|run|runs|jogging|jog)\b|\b(running|daudna|daurna)\b.{0,12}\b(nahi pasand|pasand nahi|nahi achi)\b/.test(t)) return { kind: 'avoid', what: 'running' };
  if (/\b(leave|keep|take)\b.{0,10}\b(faith|religion|religious|islam\w*|duas?|zikr|quran)\b.{0,10}\b(out|away)\b|\bno (faith|religion|religious) (stuff|content|part)\b|\bsecular\b/.test(t)) return { kind: 'secular', breathing: /breath|calm|sukoon|relax/.test(t) };
  if (/\b(don't|do not|no|without)\b.{0,6}\b(give me )?(advice|tips|suggestions|solutions)\b|\bjust (want to )?(listen|vent|talk)\b|\bi (just )?need to (vent|talk)\b|\bbas sun(o|en|iye|lo)\b/.test(t)) return { kind: 'listen' };
  if (/\b(missed|skipped|lost) (a|the|last|this|my|whole|an entire) ?(whole )?(week|month)\b|\bfeel(ing)? like (a|i) (fail|failed|failure)\b|\bi (failed|blew it|messed up)\b/.test(t)) return { kind: 'restart' };
  if (/\b(fasting|roza|rozay|roze)\b.{0,40}\b(quiet|calm|break|rest)\b|\b(quiet|calm) break\b.{0,30}\bfasting\b/.test(t)) return { kind: 'quiet', fasting: true };
  return null;
}

export function apply(S, it, now = Date.now()) {
  if (!it) return null;
  const p = (S.prefs ||= {});
  switch (it.kind) {
    case 'listen': {
      // Today only: no tips, no optional questions, no "how are you" follow-up tomorrow. Nothing about the feeling is stored.
      const prev = p.listenUntil || null; p.listenUntil = endOfDay(now);
      return { reply: "That sounds like a rough day. I'm listening.", changed: ['no tips or questions for the rest of today'], undo: { kind: 'listen', prev } };
    }
    case 'restart':
      // No catch-up, no streak talk. Nothing changes; an optional small restart stays one tap away on Home.
      return { reply: "It sounds like you're being hard on yourself. We can pick up from today.", changed: [], undo: null };
    case 'mute': {
      const m = new Set(p.mutedTopics || []), had = m.has(it.topic); m.add(it.topic); p.mutedTopics = [...m];
      return { reply: "I've turned off weight check-ins. Your past weigh-ins are still there, and you can turn this back on in Food.", changed: ['weight check-ins off'], undo: had ? null : { kind: 'mute', topic: it.topic } };
    }
    case 'avoid': {
      const a = new Set(p.avoid || []), had = a.has(it.what); a.add(it.what); p.avoid = [...a];
      return { reply: "I got that wrong. No more running in your suggestions; walking, cycling or rowing instead.", changed: ['no running in suggestions'], undo: had ? null : { kind: 'avoid', what: it.what } };
    }
    case 'secular': {
      const prev = { secularCalm: !!p.secularCalm }; p.secularCalm = true;
      return { reply: "We'll keep this one secular. Faith-based options stay available if you ever choose them.", changed: ['calm and breathing without faith content'], undo: { kind: 'secular', prev } };
    }
    case 'quiet':
      // Opens the quiet break only. No workout, no food prompt, no fasting schedule saved, no religion assumed.
      return { reply: 'A quiet break it is.', changed: [], undo: null, open: 'calm' };
    case 'human':
      return { reply: "I can show you the human support options here. Nothing is sent until you choose one.", changed: [], undo: null, open: 'support' };
    default: return null;
  }
}

export function revert(S, u) {
  if (!u) return false;
  const p = (S.prefs ||= {});
  if (u.kind === 'listen') { if (u.prev) p.listenUntil = u.prev; else delete p.listenUntil; return true; }
  if (u.kind === 'mute') { p.mutedTopics = (p.mutedTopics || []).filter(x => x !== u.topic); return true; }
  if (u.kind === 'avoid') { p.avoid = (p.avoid || []).filter(x => x !== u.what); return true; }
  if (u.kind === 'secular') { p.secularCalm = u.prev.secularCalm; return true; }
  return false;
}

/** Is the person in "just listen" for now? Optional questions and tips wait. */
export const listening = (S, now = Date.now()) => (S?.prefs?.listenUntil || 0) >= now;
/** Is a topic muted ("stop asking me about my weight")? */
export const muted = (S, topic) => (S?.prefs?.mutedTopics || []).includes(topic);
/** Does the person not want this kind of activity suggested? */
export const avoids = (S, what) => (S?.prefs?.avoid || []).includes(what);
