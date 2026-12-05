// Coach dashboard: "This week" — one short summary per client from js/weekly-summary.js, clients needing
// attention first. Each line opens to show the numbers behind it. Built from the same rows the dashboard already
// loads (state.raw: Supabase when connected, sample clients and this phone in demo mode). No AI rewording.
import { weeklySummary, rankSummaries, plannedRegions } from './weekly-summary.js';
import { LIB } from './library.js';
import { byId as programById } from './programs.js';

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
  return rankSummaries(raw.profiles.map(p => weeklySummary(inputFor(p, state.cards.find(c => c.id === p.id), raw), { now })));
}

const linesHTML = s => s.lines.map(l => `<details class="ws-line ${l.level}"><summary><span class="ws-ic" aria-hidden="true">${ICON[l.level]}</span>${esc(l.text)}</summary>
  ${l.facts.length ? `<div class="cd-kv">${l.facts.map(([k, v]) => `<span>${esc(k)}</span><span>${esc(v)}</span>`).join('')}</div>` : ''}</details>`).join('');

/** The "This week" card: every client, attention first. */
export function renderWeek(state, el = document.querySelector('#cdWeekList')) {
  if (!el) return;
  const list = summaries(state);
  el.innerHTML = list.length ? list.map(s => `<details class="ws-client" data-ws="${esc(s.id)}"><summary><b>${esc(s.name)}</b><span class="ws-head">${esc(s.headline)}</span></summary>
    <div class="ws-lines">${linesHTML(s)}</div><button type="button" class="linkbtn" data-wsopen="${esc(s.id)}">Open ${esc(String(s.name).split(' ')[0])} ›</button></details>`).join('')
    : '<p class="empty">No clients yet.</p>';
}

/** The same summary inside one client's detail panel. */
export function weekHTML(state, id) {
  const s = summaries(state).find(x => x.id === id); if (!s) return '';
  return `<div class="cd-food ws-detail"><span class="eyebrow">Last 7 days · tap a line for the numbers</span><div class="ws-lines">${linesHTML(s)}</div></div>`;
}
