// Training's scores, first on the page (QK, 1 Jan 2027: "scores, graphs... should be at the start of the screen"). Three
// tiles for today: sessions this week, strength with its small graph, steps. Each opens its own history. Nothing is made
// up: no logged weights, no strength figure. While steps are held (js/activity-gate.js) there is no goal to reach.
import { weekStatus } from './motivate.js';
import { strengthSeries, fmtW } from './progression.js';
import { ringSvg } from './scoreview.js';

const DAY = 864e5, esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n0 = n => Math.round(+n || 0).toLocaleString('en-GB');
/** Lifts with a strength line in the last 3 months, most logged first: [{ ex, name, points, change, best }]. Their best of
 *  the last 4 weeks against their first week, so a planned easy week does not read as lost strength [J]; null: nothing to compare. */
export function strengthLines(sessions, lib, now = Date.now()) {
  const n = {}; for (const s of sessions || []) if (s.at >= now - 92 * DAY && s.kg > 0 && !s.demo && !s.guided && lib[s.ex]) n[s.ex] = (n[s.ex] || 0) + 1;
  return Object.keys(n).sort((a, b) => n[b] - n[a]).map(ex => {
    const { points } = strengthSeries(sessions, ex, '3M', now), late = points.slice(1).filter(p => p.t >= now - 28 * DAY);
    return { ex, name: lib[ex].name, points, best: Math.max(0, ...points.map(p => p.e1rm)), change: late.length ? Math.max(...late.map(p => p.e1rm)) / points[0].e1rm - 1 : null };
  }).filter(r => r.points.length).sort((a, b) => (b.change != null) - (a.change != null)); // stable: most logged first
}
/** All their lifts in one figure (QK, 1 Jan 2027: "Yes, average"): the plain average of each lift's own change, so a heavy lift
 *  counts the same as a light one [J]. Lifts with nothing to compare are left out. points: the average by week, 1 = where
 *  each lift began; before its first week a lift counts as 1, so a new one never pulls the line down. null: nothing to compare. */
export function strengthAll(lines) {
  const l = lines.filter(r => r.change != null); if (!l.length) return null;
  const at = (r, t) => (r.points.filter(p => p.t <= t).at(-1)?.e1rm ?? r.points[0].e1rm) / r.points[0].e1rm, mean = v => v.reduce((a, b) => a + b, 0) / v.length;
  return { n: l.length, one: l.length === 1 ? l[0] : null, change: mean(l.map(r => r.change)), points: [...new Set(l.flatMap(r => r.points.map(p => p.t)))].sort((a, b) => a - b).map(t => ({ t, v: mean(l.map(r => at(r, t))) })) };
}
export const pct = c => (c == null ? '' : `${Math.round(c * 100) > 0 ? '+' : ''}${Math.round(c * 100)}%`);

export function trainTiles(S, { now = Date.now(), gate, lib = {}, fig = null } = {}) {
  const w = weekStatus(S, now, { gate }), lines = strengthLines(S.sessions, lib, now), st = strengthAll(lines), goal = fig?.stepGoal || 0, has = fig?.steps != null;
  return [
    { id: 'week', name: 'This week', mid: `${w.done}/${w.target}`, fill: w.pct / 100, sub: 'sessions' },
    { id: 'strength', name: 'Strength', mid: st ? pct(st.change) : '', line: st ? st.points.map(p => p.v) : [], sub: !lines.length ? 'No lifts yet' : !st ? 'First week' : st.one ? st.one.name : `${st.n} lifts` },
    { id: 'steps', name: 'Steps', mid: has ? (fig.steps >= 10000 ? `${Math.round(fig.steps / 1000)}k` : n0(fig.steps)) : '', fill: has && goal ? Math.min(1, fig.steps / goal) : 0, sub: goal ? `of ${n0(goal)}` : '' },
  ];
}
/** A tiny line for the tile: shape only, the numbers are on its page. */
export function spark(v) {
  if (v.length < 2) return '<svg viewBox="0 0 64 30" aria-hidden="true"><path class="ts-base" d="M4 24H60"/></svg>';
  const lo = Math.min(...v), hi = Math.max(...v), at = (x, i) => `${(4 + i * 56 / (v.length - 1)).toFixed(1)} ${(25 - (hi > lo ? (x - lo) / (hi - lo) : .5) * 20).toFixed(1)}`;
  return `<svg viewBox="0 0 64 30" aria-hidden="true"><path class="ts-line" d="M${v.map(at).join('L')}"/><circle cx="60" cy="${at(v.at(-1), v.length - 1).split(' ')[1]}" r="3"/></svg>`;
}
export const tilesHTML = tiles => tiles.map(t => `<button type="button" class="ts-tile" data-ts="${t.id}" aria-label="${esc(`${t.name}: ${[t.mid, t.sub].filter(Boolean).join(' ') || 'nothing yet'}. Opens the history.`)}">${t.line
  ? `<span class="ts-pic"><b class="num">${esc(t.mid)}</b>${spark(t.line)}</span>` : `<span class="ts-pic ring">${ringSvg(t)}<b class="num${t.mid.length > 4 ? ' long' : ''}">${esc(t.mid || '–')}</b></span>`}<b>${t.name}</b><span class="small muted">${esc(t.sub)}</span></button>`).join('');

/** The Strength page: all lifts first, then each lift one tap away. chart(points) is the app's own line chart; points with v are the average. */
export function strengthHTML(lines, ex, { unit = 'kg', chart, more = '' } = {}) {
  const all = strengthAll(lines), many = all && !all.one, pick = lines.find(l => l.ex === ex), avg = many && !pick, r = pick || lines[0];
  if (!r) return `<h2 class="display h2" id="rsheetTitle">Strength</h2><p style="margin:0">Your line starts after your first weights.</p>${more}`;
  return `<h2 class="display h2" id="rsheetTitle">Strength</h2><div class="ts-head"><b class="num">${avg ? pct(all.change) : pct(r.change) || fmtW(r.best, unit)}</b><span><b>${avg ? 'All lifts' : esc(r.name)}</b><span class="small muted">${avg ? `average of ${all.n} lifts, 3 months` : r.change == null ? 'your first week' : `in 3 months · best ${fmtW(r.best, unit)}`}</span></span></div>
    ${(avg ? all : r).points.length > 1 ? `<div class="chart">${chart((avg ? all : r).points)}</div>` : ''}<p class="small muted" style="margin:0">Estimated from your sets.</p>
    ${lines.length > 1 ? `<div class="ts-lifts" role="group" aria-label="Your lifts">${many ? `<button type="button" data-tslift="all" aria-pressed="${!!avg}"><span>All lifts</span><b class="num">${pct(all.change)}</b></button>` : ''}${lines.slice(0, 8).map(l => `<button type="button" data-tslift="${l.ex}" aria-pressed="${!avg && l.ex === r.ex}"><span>${esc(l.name)}</span><b class="num">${pct(l.change) || fmtW(l.best, unit)}</b></button>`).join('')}</div>` : ''}${more}`;
}
/** The last 7 days of steps as bars. A day with no reading is an empty bar, never a 0. */
export function stepsHTML(steps = {}, goal, { now = Date.now(), key } = {}) {
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - 6 + i); const v = steps[key(+d)]; return { d, v: v == null || v === '' || !Number.isFinite(+v) ? null : +v }; });
  const got = days.filter(x => x.v != null), top = Math.max(goal || 0, 1, ...got.map(x => x.v)), t = days[6].v;
  return `<h2 class="display h2" id="rsheetTitle">Steps</h2><div class="ts-head"><b class="num">${t == null ? '–' : n0(t)}</b><span><b>Today</b><span class="small muted">${goal ? `goal ${n0(goal)}` : ''}</span></span></div>
    ${got.length ? `<div class="ts-bars">${days.map(x => `<span><span class="small num">${x.v == null ? '' : x.v >= 1000 ? `${(x.v / 1000).toFixed(1)}k` : x.v}</span><i class="${goal && x.v >= goal ? 'hit' : ''}" style="height:${x.v == null ? 0 : Math.max(3, Math.round(x.v / top * 120))}px"></i><span class="small muted">${x.d.toLocaleDateString('en-GB', { weekday: 'short' })}</span></span>`).join('')}</div>`
    : '<p style="margin:0">Your phone fills this in once steps are allowed.</p>' + (goal ? '<button type="button" class="ghost" data-tsallow>Allow steps</button>' : '')}`;
}

/* ---------- The end of the page: three camera checks (QK, 1 Jan 2027) ---------- */
const CK = {
  body: '<path d="M12 6v7M8 9h8M12 13l-3 7M12 13l3 7"/><circle cx="12" cy="4" r="2"/>',
  move: '<circle cx="14" cy="4" r="2"/><path d="M8 21l3-6 3 2v4M11 15l-1-5 4-1 3 3 3 1M10 10l-4 2"/>',
  stand: '<circle cx="12" cy="4" r="2"/><path d="M12 7v13M8 10h8M7 21h10"/>',
};
/** Each check with its last date, or how long it takes. due: the monthly scan is due again. Movement: a real film or test, never a demo. */
export function movementChecks(S, { due = false } = {}) {
  const at = l => Math.max(0, ...(l || []).filter(x => x && !x.demo).map(x => +x.at || 0)), day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const b = S.profile?.body?.ok ? +S.profile.body.at || 0 : 0, m = Math.max(at(S.gaits), at(S.jumps), at(S.knees)), p = +S.posture?.at || 0;
  return [
    { id: 'body', name: 'Body scan', sub: b && !due ? day(b) : b ? 'Due again' : '1 minute' },
    { id: 'move', name: 'Movement', sub: m ? day(m) : 'Walk, run, jump' },
    { id: 'stand', name: 'Posture', sub: p ? day(p) : '2 photos' },
  ];
}
export const checksHTML = list => `<h2 class="ts-h">Check your body</h2><div class="ts-checks">${list.map(c => `<button type="button" class="ts-tile" data-tscheck="${c.id}" aria-label="${esc(`${c.name}: ${c.sub}`)}"><svg class="ts-ic" viewBox="0 0 24 24" aria-hidden="true">${CK[c.id]}</svg><b>${c.name}</b><span class="small muted">${esc(c.sub)}</span></button>`).join('')}</div>`;
