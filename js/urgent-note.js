// Urgent help for free text the person writes (department finding M1, brief §1B "Urgent support and private notes",
// 18 Dec 2026). One place, so every note box uses the SAME reviewed check and the SAME help card:
//   • the check is js/muhammad-safety.js isCrisis / isDistress (Muhammad's chat, the mood note and the journal use it
//     too), then js/talk.js safetyCheck for a body sign or a pregnancy warning sign (26 Dec 2026, launch audit T03).
//     No new detector and no new trigger words here.
//   • the card is the mood note's card (js/moodui.js), word for word, with the line about where the note goes.
// Where it runs (tests/urgent-notes.test.mjs traces each one): the mood note, the journal, worry time, the weekly
// check-in note, the food box and photo note, and the workout note for QK. Chat and "Talk to Muhammad" have their own route
// (js/chatbot.js preRoute, js/talk.js respond) built on the same check.
//
// Rules: checked on the phone, so it works offline. Nothing here sends, uploads, counts or stores the words, and
// nobody is told: no fetch, no sync, no analytics (js/usage.js never sees a note). A save that fails still shows the
// help (guardedSave). The words are never quoted back. This is a safety prompt, not a diagnosis or monitoring.
import { isCrisis, isDistress } from './muhammad-safety.js';
import { soundsAtRisk } from './danger-score.js';
import { crisisLine } from './safety.js';
import { safetyCheck } from './talk.js';

/** 'crisis' | 'urgent-body' | 'distress' | null for one piece of text. */
export const noteSafety = text => {
  const t = String(text ?? '');
  if (!t.trim()) return null;
  const s = safetyCheck(t);
  return isCrisis(t) ? 'crisis' : ['maternal', 'urgent-body'].includes(s?.kind) || s?.alarm ? 'urgent-body' : isDistress(t) || soundsAtRisk(t) ? 'distress' : null;
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const URDU = /[\u0600-\u06FF]/;

/** Where the words go, said plainly under the help (never "sent to a team", never "we are monitoring").
 *  phone: kept on this phone only. coach: the coach can read this note later (the scope the person already chose).
 *  none: not saved at all (a search box). */
export const STAYS = Object.freeze({
  phone: 'Your note stays on this phone. Nobody has been told.',
  coach: 'Nobody has been told. Your coach can read this note the next time they open your check-in, but they are not alerted.',
  none: 'Nothing you typed was saved or sent. Nobody has been told.',
});

/**
 * The help card. flag from noteSafety. o = { id, where: 'phone'|'coach'|'none', text (to pick the Urdu line), close:
 * attribute string for a close button, closeLabel }. The crisis card is role=alert and comes first wherever it is shown.
 */
export function helpCardHTML(flag, { id = 'noteSupport', where = 'phone', text = '', close = '', closeLabel = '' } = {}) {
  if (!flag) return '';
  const stays = STAYS[where] || STAYS.phone;
  const closeBtn = close ? `<button type="button" class="linkbtn" ${close}>${esc(closeLabel || (flag === 'crisis' ? 'Close' : 'Not now'))}</button>` : '';
  if (flag === 'crisis') {
    const ur = URDU.test(String(text || '')) ? `<p class="small" style="margin:0" dir="rtl" lang="ur">${esc(crisisLine('ur'))}</p>` : '';
    return `<div class="card stack mood-care urgent-help" id="${esc(id)}" role="alert" data-urgent="crisis"><b>You don't have to go through this alone</b>
        <p class="small" style="margin:0">If you're thinking about hurting yourself or ending your life, please call now: ${esc(crisisLine('en'))}.</p>${ur}
        <p class="muted small" style="margin:0">${esc(stays)}</p>
        <div class="btn-row"><button type="button" class="cta" data-go="help">Help now</button>${closeBtn}</div></div>`;
  }
  // The voice note's card, word for word (js/voice-note-ui.js).
  if (flag === 'urgent-body') return `<div class="card stack urgent-help" id="${esc(id)}" role="alert" data-urgent="body"><b>This may need a doctor now</b>
        <p class="small" style="margin:0">Help now has the emergency numbers.</p>
        <p class="muted small" style="margin:0">${esc(stays)}</p>
        <div class="btn-row"><button type="button" class="cta" data-go="help">Help now</button>${closeBtn}</div></div>`;
  return `<div class="card stack urgent-help" id="${esc(id)}" role="status" data-urgent="distress"><b>That sounds hard</b>
        <p class="small" style="margin:0">Support is here if you want it, any time.</p>
        <p class="muted small" style="margin:0">${esc(stays)}</p>
        <div class="btn-row"><button type="button" class="ghost" data-go="help">I need support</button>${closeBtn}</div></div>`;
}

/**
 * Save a note without letting a failed save hide the help. The flag is worked out first, from the words typed, and is
 * returned whether or not persist() works. Returns { flag, saved, error }.
 */
export function guardedSave(text, persist) {
  const flag = noteSafety(text);
  let saved = true, error = null;
  try { persist?.(); } catch (e) { saved = false; error = e?.message || String(e); }
  return { flag, saved, error };
}

const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sameDay = (a, b) => a != null && dayKey(a) === dayKey(b);

// A note typed in a box that is not saved (the food box) leaves only this in memory: which account, which day, which
// flag. Never the words. Another account never sees it; it is gone when the app closes.
let session = null;
export function markSession(uid, flag, now = Date.now()) { if (flag) session = { uid: uid || 'local', day: dayKey(now), flag }; }
export function clearSession() { session = null; }
const fromSession = (uid, now) => (session && session.uid === (uid || 'local') && session.day === dayKey(now) ? session.flag : null);

/**
 * Did anything the person wrote today sound unsafe? 'crisis' beats 'distress'. Reads only this account's own state:
 * today's mood note, today's workout notes, the open weekly check-in note (or the one saved on today's check-in),
 * worries parked today, journal entries today, and a flag from an unsaved box this session. Used to hold back
 * celebrations, share offers and ranking prompts on the same day (help comes first).
 */
export function urgentToday(S, now = Date.now()) {
  if (!S) return null;
  const texts = [];
  for (const m of S.moodLog || []) if (m?.note && (m.day === dayKey(now) || sameDay(m.edited || m.at, now))) texts.push(m.note);
  for (const n of S.workoutNotes || []) if (sameDay(n?.at, now)) texts.push(n.text);
  const A = S.food?.adapt || {}, open = A.note, last = (A.history || [])[(A.history || []).length - 1];
  if (open?.text && sameDay(open.at, now)) texts.push(open.text);
  if (last?.note?.text && sameDay(last.at, now)) texts.push(last.note.text);
  for (const w of S.worry?.items || []) if (sameDay(w?.at, now)) texts.push(w.text);
  for (const j of S.reflect?.notes || []) if (sameDay(j?.at, now)) texts.push(j.text);
  let best = fromSession(S.ownerUid, now);
  for (const t of texts) { const f = noteSafety(t); if (f === 'crisis') return 'crisis'; if (f) best = best === 'urgent-body' ? best : f === 'urgent-body' ? f : best || f; }
  return best;
}
