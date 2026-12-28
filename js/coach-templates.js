// Coach dashboard: saved templates and sending one programme to several clients (five-star roadmap, Coaching,
// 22 Dec 2026). Two shelves, both the coach's own and kept with the desk (js/coach-notes.js, this browser only):
//   • messages   – replies the coach writes often, with {name} for the first name;
//   • programmes – a programme from the app's library plus the note that goes with it ("Ramadan 3-day", "New starter").
// Sending to several clients uses the server call that already exists for one client (coach_programs, js/sync.js
// setProgram), once per client: no new table and nothing new from the client's phone. A programme the coach writes
// from scratch still needs a server change (docs/roadmap/coaching.md, Needs QK).
// Pure functions, unit tested (tests/coach-templates.test.mjs).
import { validProgramId, programLabel } from './coachperf.js';

export const TPL_LIMITS = Object.freeze({ each: 30, text: 500, name: 60, note: 200, bulk: 200 });
export const MSG_KINDS = Object.freeze(['cheer', 'nudge', 'hello']);
const str = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
let seq = 0; const newId = (p, now) => `${p}${now.toString(36)}${(seq = (seq + 1) % 1296).toString(36).padStart(2, '0')}`;

const cleanMsg = m => { const text = str(m?.text, TPL_LIMITS.text); return text && typeof m.id === 'string' && m.id ? { id: m.id.slice(0, 40), kind: MSG_KINDS.includes(m.kind) ? m.kind : 'cheer', text } : null; };
const cleanProg = p => { const programId = validProgramId(p?.programId), name = str(p?.name, TPL_LIMITS.name); return programId && name && typeof p.id === 'string' && p.id ? { id: p.id.slice(0, 40), name, programId, note: str(p.note, TPL_LIMITS.note) } : null; };
/** Templates read from storage or a backup: only ones the app can still use (a removed programme drops out). */
export function cleanTemplates(t) {
  const uniq = list => { const seen = new Set(); return list.filter(x => x && !seen.has(x.id) && seen.add(x.id)).slice(0, TPL_LIMITS.each); };
  return { messages: uniq((Array.isArray(t?.messages) ? t.messages : []).map(cleanMsg)), programmes: uniq((Array.isArray(t?.programmes) ? t.programmes : []).map(cleanProg)) };
}

/** Saves a message the coach wants to reuse. Same wording twice is kept once. @returns the template or null. */
export function addMessage(tpl, kind, text, now = Date.now()) {
  const t = str(text, TPL_LIMITS.text); if (!t || tpl.messages.length >= TPL_LIMITS.each) return null;
  const same = tpl.messages.find(m => m.text.toLowerCase() === t.toLowerCase()); if (same) return same;
  const m = { id: newId('m', now), kind: MSG_KINDS.includes(kind) ? kind : 'cheer', text: t }; tpl.messages.push(m); return m;
}
/** Saves a programme with its note under a name. @returns the template, or null (no name, unknown programme, shelf full). */
export function addProgramme(tpl, name, programId, note = '', now = Date.now()) {
  const pid = validProgramId(programId), n = str(name, TPL_LIMITS.name); if (!pid || !n || tpl.programmes.length >= TPL_LIMITS.each) return null;
  const same = tpl.programmes.find(p => p.name.toLowerCase() === n.toLowerCase());
  if (same) { same.programId = pid; same.note = str(note, TPL_LIMITS.note); return same; } // same name: the newer choice replaces it
  const p = { id: newId('p', now), name: n, programId: pid, note: str(note, TPL_LIMITS.note) }; tpl.programmes.push(p); return p;
}
export function removeTemplate(tpl, id) { let hit = false; for (const k of ['messages', 'programmes']) { const i = tpl[k].findIndex(x => x.id === id); if (i >= 0) { tpl[k].splice(i, 1); hit = true; } } return hit; }
/** The coach's own messages for a kind first-saved first; a 'cheer' panel shows cheers, and so on. */
export const messagesFor = (tpl, kind) => (tpl?.messages || []).filter(m => m.kind === kind);

/**
 * Who would get a programme if the coach sent it to the ticked clients, and who is left out and why. Left out:
 *   • a client already on that programme;
 *   • a client on a pause they chose or who finished by choice (no nudges during a break: js/dash.js outreachHeld);
 *   • a client who already has the same programme waiting from the coach.
 * A different programme the coach sent earlier and that was never started is replaced, and the row says so.
 * @param cards client cards (js/dash.js), @param ids the ticked client ids, @param programs { id: { id, at, acceptedAt } }
 * @returns { programId, label, rows: [{ id, name, send, why }], send: [ids] }  (programId null: nothing can be sent)
 */
export function bulkPlan(cards = [], ids = [], programId, { programs = {}, now = Date.now() } = {}) {
  const pid = validProgramId(programId); if (!pid) return { programId: null, label: '', rows: [], send: [] };
  const want = new Set((ids || []).slice(0, TPL_LIMITS.bulk)), today = dayKey(now), rows = [];
  for (const c of cards || []) {
    if (!want.has(c.id)) continue;
    const p = c.care?.paused, held = !!p && (p.kind === 'finished' || !p.until || String(p.until) >= today), a = programs[c.id];
    const row = { id: c.id, name: c.name || 'Client', send: true, why: '' };
    if (c.program?.id === pid) Object.assign(row, { send: false, why: 'already on this programme' });
    else if (held) Object.assign(row, { send: false, why: p.kind === 'finished' ? 'finished their plan by choice' : 'on a pause they chose' });
    else if (a && !a.acceptedAt && a.id === pid) Object.assign(row, { send: false, why: 'already waiting in their app' });
    else if (a && !a.acceptedAt) row.why = `replaces ${programLabel(a.id)}, which they have not started`;
    rows.push(row);
  }
  return { programId: pid, label: programLabel(pid), rows, send: rows.filter(r => r.send).map(r => r.id) };
}
/** One line after sending: results = [{ id, ok }] for the clients tried; plan from bulkPlan. */
export function bulkSummary(plan, results = []) {
  const ok = results.filter(r => r.ok).length, failed = results.length - ok, skipped = plan.rows.filter(r => !r.send).length;
  return [`${plan.label}: sent to ${ok} client${ok === 1 ? '' : 's'}`, skipped ? `${skipped} left out` : '', failed ? `${failed} not sent, try those again` : ''].filter(Boolean).join(' · ');
}
