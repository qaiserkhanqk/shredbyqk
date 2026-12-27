// Coach dashboard: "This week" — one short summary per client from js/weekly-summary.js, clients needing
// attention first. Each line opens to show the numbers behind it. Built from the same rows the dashboard already
// loads (state.raw: Supabase when connected, sample clients and this phone in demo mode). Optional, off by default:
// Muhammad rewords the lines (js/summary-reword.js); a reworded line that changes or drops a number is never shown.
import { weeklySummary, rankSummaries, plannedRegions } from './weekly-summary.js';
import { LIB } from './library.js';
import { byId as programById } from './programs.js';
import { reword, chatEndpoint, rewordable } from './summary-reword.js';
import * as CFG from './cloud-config.js';
import { PHOTO_CONFIG } from './foodphoto.js';
import { isAdult } from './aigate.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const muscleOf = ex => LIB[ex]?.muscles?.[0] || null;
const ICON = { bad: '!', warn: '•', info: '·', good: '✓' };
let extraInput = () => ({}); // other features (habits) add their numbers here

/** Optional: another module adds fields to each client's summary input (e.g. habitStats). */
export const addSummaryInput = fn => { const prev = extraInput; extraInput = (p, c) => ({ ...prev(p, c), ...fn(p, c) }); };

/** The summary input for one client, from the rows the dashboard already has. */
export function inputFor(p, c, raw) {
  const by = rows => (rows || []).filter(r => r.client_id === p.id);
  const prog = p.program?.id ? programById(p.program.id) : null;
  const checks = by(raw.checks).map(r => ({ ...(r.data || {}), ...r })).sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.at - a.at);
  // Check-in note: the nutrition check-in (food_week.checkin.note while the week is open, .last.note after it), else a
  // check-in row with a note, else profile.checkin. All optional.
  const fc = p.food_week?.checkin, fn = fc?.note || fc?.last?.note || null;
  const ci = fn ? { ...fn, held: !fc?.note && fc?.last?.kind === 'unusual' } : checks.find(r => r.note || r.reasons?.length) || p.checkin || null;
  return {
    id: p.id, name: c?.name || p.name, goal: p.goal, weeklyGoal: c?.weeklyGoal || p.weekly_goal, planDays: p.plan?.days || [],
    sets: by(raw.sets), muscleOf, regions: prog ? plannedRegions(prog, muscleOf) : null,
    food: by(raw.food), target: p.food_week?.target || c?.food?.target || null, weightPerWeek: p.food_week?.weightPerWeek ?? c?.food?.weightPerWeek ?? null,
    signals: p.food_week?.signals || null, sleep: p.sleep || null, care: p.care || null, lastSeen: c?.lastSeen ?? null,
    checkin: ci ? { note: ci.note, text: ci.text, labels: ci.labels, reasons: ci.reasons, at: ci.at, held: !!ci.held } : null, painFlags: p.pain_flags || [],
    patterns: Array.isArray(p.food_week?.patterns) ? p.food_week.patterns : [],
    ...extraInput(p, c),
  };
}

export function summaries(state, now = Date.now()) {
  const raw = state.raw; if (!raw) return [];
  // aiOk: the rewording goes to the chat server (off until REPORT_AI is set there), so only for clients known to be 18 or over.
  return rankSummaries(raw.profiles.map(p => ({ ...weeklySummary(inputFor(p, state.cards.find(c => c.id === p.id), raw), { now }), aiOk: isAdult({ age: p.age }, now) }))).map(withReword);
}

/* ---------- Optional AI rewording (coach toggle, off by default) ---------- */
export const REWORD_KEY = 'qk_ws_reword';
const done = new Map(); // the lines' text → { lines, reworded, reason } once Muhammad answered (or didn't)
let rw = { token: () => null, rerender: () => {}, fetch: globalThis.fetch?.bind(globalThis) };
const endpoint = () => chatEndpoint(CFG.CHAT, PHOTO_CONFIG);
export const rewordOn = () => { try { return localStorage.getItem(REWORD_KEY) === '1'; } catch { return false; } };
// Keyed by the allowlisted lines only: the client's own words are never sent or kept in this cache (coach.md C2).
const keyOf = s => JSON.stringify(rewordable(s.lines).map(l => [l.i, l.text]));

/** A summary with Muhammad's wording on its lines (when on and checked); the original line stays in the numbers. */
function withReword(s) {
  if (!rewordOn() || !s.aiOk || !s.lines.length) return s;
  const r = done.get(keyOf(s)); if (!r?.reworded) return s;
  if (r.lines.length !== s.lines.length) return s;
  return { ...s, reworded: true, lines: s.lines.map((l, i) => (r.lines[i] === l.text ? l : { ...l, text: r.lines[i], facts: [...l.facts, ['Original line', l.text]] })) };
}

/** Ask for rewordings of the summaries not asked yet (first 12 clients), and draw again as each answer arrives. */
function requestRewords(list) {
  if (!rewordOn() || !endpoint()) return;
  for (const s of list.slice(0, 12)) {
    const k = keyOf(s); if (!s.aiOk || !rewordable(s.lines).length || done.has(k)) continue; // under 18 or age unknown: never sent
    done.set(k, { pending: true });
    reword(s.lines, { endpoint: endpoint(), token: rw.token(), client: s.id, fetch: rw.fetch }) // allowlisted lines only (js/summary-reword.js)
      .then(r => { done.set(k, r); if (r.reworded) rw.rerender(); });
  }
}

/** The toggle on the "This week" card. o = { token: () => access token, rerender: () => void }. */
export function initReword(o = {}) {
  rw = { ...rw, ...o };
  const box = document.querySelector('#wsReword'), note = document.querySelector('#wsRewordNote'); if (!box) return;
  const show = () => {
    const can = !!endpoint();
    box.disabled = !can; box.checked = can && rewordOn();
    if (note) note.textContent = !can ? 'Rewording needs the chat server (see js/cloud-config.js). Lines are shown as built.'
      : box.checked ? 'Muhammad rewords the lines. Any reworded line that changes or leaves out a number is shown as built instead. Tap a line to see the original.' : '';
  };
  box.addEventListener('change', () => { try { localStorage.setItem(REWORD_KEY, box.checked ? '1' : '0'); } catch { /* private mode */ } show(); rw.rerender(); });
  show();
}

const linesHTML = s => s.lines.map(l => `<details class="ws-line ${l.level}"><summary><span class="ws-ic" aria-hidden="true">${ICON[l.level]}</span>${esc(l.text)}</summary>
  ${l.facts.length ? `<div class="cd-kv">${l.facts.map(([k, v]) => `<span>${esc(k)}</span><span>${esc(v)}</span>`).join('')}</div>` : ''}</details>`).join('');

/** The "This week" card: every client, attention first. */
export function renderWeek(state, el = document.querySelector('#cdWeekList')) {
  if (!el) return;
  const list = summaries(state);
  requestRewords(list.filter(s => !s.reworded));
  el.innerHTML = list.length ? list.map(s => `<details class="ws-client" data-ws="${esc(s.id)}"><summary><b>${esc(s.name)}</b><span class="ws-head">${esc(s.headline)}${s.reworded ? ' · <span class="ws-tag">reworded by Muhammad</span>' : ''}</span></summary>
    <div class="ws-lines">${linesHTML(s)}</div><button type="button" class="linkbtn" data-wsopen="${esc(s.id)}">Open ${esc(String(s.name).split(' ')[0])} ›</button></details>`).join('')
    : '<p class="empty">No clients yet.</p>';
}

/** The same summary inside one client's detail panel. */
export function weekHTML(state, id) {
  const s = summaries(state).find(x => x.id === id); if (!s) return '';
  return `<div class="cd-food ws-detail"><span class="eyebrow">Last 7 days · tap a line for the numbers</span><div class="ws-lines">${linesHTML(s)}</div></div>`;
}
