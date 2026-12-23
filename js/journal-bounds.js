// The four kinds of writing, kept visibly apart (master brief 23 Dec 2026, section 10 item 3):
//   journal   a private journal entry          only the member, on this phone
//   checkin   a personal check-in note         on this phone; a coach reads it only where the member already chose that
//   ai        a conversation with the app      replies are written by the app, not by a person
//   human     a message to an authorised human  a named coach, on the coach's server
// Each composer shows one short line: what it is, who can read it, where it is kept. Pure except download().
//
// The private journal has one more rule: nothing may read an entry to analyse it or to suggest anything unless the
// member switched that on (off by default; S.prefs.journalAnalysis). journalTextFor() is the only way suggestion code
// may get the words. tests/journal-bounds.test.mjs fails when another file reads them.
// The safety check on a saved entry (js/urgent-note.js, js/assistant-policy.js) is not analysis: it runs on the phone,
// shows help, sends nothing, and the journal says so (JOURNAL_CHECK_LINE).
import { JOURNAL_CHECK_LINE, AUTOMATED_LABEL } from './assistant-policy.js';
export { JOURNAL_CHECK_LINE };

export const KINDS = Object.freeze(['journal', 'checkin', 'ai', 'human']);
export const SAVED_LINE = 'Saved on this phone.';
const first = n => String(n || '').trim().split(' ')[0];
/**
 * { label, line } for a composer. ctx: { coachName, shared (a check-in note a coach can read), live (signed in with a
 * coach), kept: false (the words are not saved at all, as on Talk to Muhammad) }
 */
export function kind(k, { coachName = '', shared = false, live = false, kept = true } = {}) {
  const c = first(coachName), coach = c ? `Your coach ${c}` : 'Your coach';
  if (k === 'journal') return { label: 'Private journal.', line: 'Only you can read it. Kept on this phone.' };
  if (k === 'checkin') return shared ? { label: 'Check-in note.', line: `${coach} can read this note. It is sent when the app next syncs.` } : { label: 'Check-in note.', line: 'Only you can read it. Kept on this phone.' };
  if (k === 'ai') {
    if (!kept) return { label: 'Chat with the app.', line: `${AUTOMATED_LABEL} Your words are not saved or sent.` };
    return live ? { label: 'Chat with the app.', line: `${AUTOMATED_LABEL} ${coach} can read this chat. Kept on the coach's server.` } : { label: 'Chat with the app.', line: `${AUTOMATED_LABEL} Nobody else reads it. Kept on this phone.` };
  }
  if (k === 'human') return { label: `Message to ${c ? `your coach ${c}` : 'your coach'}.`, line: 'A person reads it, when they are available. Kept on the coach\'s server.' };
  return { label: '', line: '' };
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** The one line, as HTML (existing classes only). */
export function kindHTML(k, ctx = {}) {
  const x = kind(k, ctx); if (!x.label) return '';
  return `<p class="muted small" style="margin:0" data-write-kind="${esc(k)}"><b>${esc(x.label)}</b> ${esc(x.line)}</p>`;
}

/* ---------- the private journal ---------- */
/** Has the member allowed the app to read private entries for suggestions? Off unless they switched it on. */
export const analysisAllowed = S => S?.prefs?.journalAnalysis === true;
/** Switch it. Stored with the app's settings; withdrawing takes effect at once. */
export function setAnalysis(S, on) { S.prefs ||= {}; if (on === true) S.prefs.journalAnalysis = true; else delete S.prefs.journalAnalysis; return analysisAllowed(S); }
/** The only way suggestion or planning code may get journal words. Off: an empty list, always. */
export function journalTextFor(S, { limit = 5 } = {}) {
  if (!analysisAllowed(S)) return [];
  return [...(S?.reflect?.notes || [])].slice(-limit).map(n => String(n?.text || '')).filter(Boolean);
}
/** For js/mind-adapt.js: the words it was handed, or nothing when the member has not allowed it. */
export const gated = (S, text) => (analysisAllowed(S) ? String(text || '') : '');

/** Every entry as plain text, oldest first, for the member's own copy. */
export function exportText(reflect, now = Date.now()) {
  const notes = [...(reflect?.notes || [])].sort((a, b) => (a.at || 0) - (b.at || 0));
  const day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  return [`My journal. ${notes.length} ${notes.length === 1 ? 'entry' : 'entries'}. Saved from the app on ${day(now)}.`, 'This file is yours. The app does not keep a copy of the file.', '',
    ...notes.flatMap(n => [`${day(n.at)}${n.prompt && n.prompt !== 'free' ? ` (${n.prompt})` : ''}`, String(n.text || ''), ''])].join('\n');
}
export const exportName = (now = Date.now()) => { const d = new Date(now); return `journal-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.txt`; };
/** The journal with every entry removed (three good things and the rest are left alone). */
export const deleteAll = reflect => ({ ...(reflect || {}), notes: [] });

/** Under the journal's Save button: what kind of writing this is, the disclosed check, the opt-in, export and delete. */
export function footerHTML({ on = false, count = 0, saved = false, confirmWipe = false } = {}) {
  return `${kindHTML('journal')}
    ${saved ? `<p class="small" style="margin:0" id="jrSaved" role="status">${esc(SAVED_LINE)}</p>` : ''}
    <p class="muted small" style="margin:0" id="jrCheckLine">${esc(JOURNAL_CHECK_LINE)}</p>
    <label class="row small" style="gap:8px;align-items:flex-start;min-height:44px"><input type="checkbox" id="jrUse"${on ? ' checked' : ''}><span>Let the app read my entries to suggest things. Off unless you tick this. It stays on this phone either way.</span></label>
    ${count ? `<div class="btn-row" style="flex-wrap:wrap"><button type="button" class="ghost" data-jx="export" style="min-height:44px">Save a copy (${count})</button><button type="button" class="ghost" data-jx="${confirmWipe ? 'wipe-yes' : 'wipe'}" style="min-height:44px">${confirmWipe ? `Yes, delete all ${count}` : 'Delete all entries'}</button></div>${confirmWipe ? '<p class="small" style="margin:0" role="alert">This cannot be undone.</p>' : ''}` : ''}`;
}
/** Hands the member a text file. Browser only. */
export function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
