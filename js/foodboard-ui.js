// The screens for js/foodboard.js (29 Dec 2026): the goal page, the week grid, the tiles, one detail page for every
// number, the 30-day squares and "Numbers I see". All rules and figures are in js/foodboard.js; this file only draws.
import * as B from './foodboard.js';
import * as NOCAL from './nocal.js';
import { t as tr } from './food-ur.js';
import { openTo } from './pages.js';
import { targetOn } from './food-target.js';
import { dayKey } from './foodplus.js';

const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LB = 2.20462, r1 = v => Math.round(v * 10) / 10, n0 = v => Math.round(v).toLocaleString('en-GB');
const START = id => (id === 'burn' || id === 'weight' ? '3m' : '1m'); // the scale and the burn move slowly
let X = null, draft = null, open = 'protein', range = '1m';
const S = () => X.S(), lb = () => S().profile?.unit === 'lb', kgText = kg => (lb() ? `${r1(kg * LB)} lb` : `${r1(kg)} kg`);
const opts = () => ({ now: Date.now(), burn: X.burn(), rehab: X.rehab(), ramadan: X.ramadan() });
const cal = id => (id === 'kcal' || id === 'burn' ? ' kc' : '');
const say = (id, v) => (v == null ? '–' : id === 'weight' ? kgText(v) : id === 'water' ? `${Math.round(v * 100) / 100} L` : id === 'kcal' || id === 'burn' ? `${n0(v)} kcal` : `${n0(v)} g`);
const day = (t, o) => new Date(t).toLocaleDateString('en-GB', o);
const seriesOf = (id, r) => B.series(S(), id, r, { ...opts(), waterGoal: X.waterGoal(), fibreGoal: X.fibreGoal(), noOver: X.noOver, burnAt: X.burnAt });

/* ---------- the week grid ---------- */
function gridHTML() {
  const g = B.weekGrid(S(), { noOver: X.noOver }); if (!g.rows.length || !g.any) return '';
  const cell = c => {
    if (c.state === 'none') return '<i></i>';
    if (c.v == null) return '<i class="part"></i>';
    const top = c.target ? c.target / 0.75 : Math.max(1, ...g.rows.find(r => r.cells.includes(c)).cells.map(x => x.v || 0));
    return `<i class="${c.state}"><b style="height:${Math.max(4, Math.min(c.capped ? 75 : 100, c.v / top * 100)).toFixed(0)}%"></b></i>`;
  };
  const words = (r, c) => `${day(Date.parse(c.key + 'T12:00'), { weekday: 'long' })} ${c.state === 'none' ? 'nothing logged' : c.v == null ? 'not fully logged' : `${n0(c.v)}${c.state === 'today' ? ' so far' : ''}`}`;
  return `<div class="fb-grid"><div class="fb-row fb-days" aria-hidden="true"><span></span><span class="fb-cells">${g.keys.map((k, i) => `<em class="${i === 6 ? 'on' : ''}">${day(Date.parse(k + 'T12:00'), { weekday: 'narrow' })}</em>`).join('')}</span><span></span></div>
    ${g.rows.map(r => `<button type="button" class="fb-row${cal(r.id)}" data-num="${r.id}" aria-label="${esc(`${r.label}${r.target ? `, target ${n0(r.target)} ${r.unit}` : ''}. ${r.cells.map(c => words(r, c)).join(', ')}`)}"><span class="small">${tr(r.label)}</span><span class="fb-cells${r.target ? ' aim' : ''}">${r.cells.map(cell).join('')}</span><span class="data small">${r.target ? n0(r.target) : ''}</span></button>`).join('')}</div>`;
}

/* ---------- this week's targets, a column a day (1 Jan 2027) ---------- */
function programHTML() {
  const now = Date.now(), s = S(); if (!B.shown(s, 'kcal') || NOCAL.on(s) || B.eatingHistory(s)) return '';
  const mon = new Date(now); mon.setHours(12, 0, 0, 0); mon.setDate(mon.getDate() - (mon.getDay() + 6) % 7);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(mon); d.setDate(d.getDate() + i); return { at: +d, t: targetOn(s, dayKey(+d), now), on: dayKey(+d) === dayKey(now) }; });
  if (days.some(d => !(d.t?.kcal > 0) || d.t.trackOnly)) return ''; // nothing to aim at: no chart
  const parts = [['protein', 'P', 4], ['fat', 'F', 9], ['carbs', 'C', 4]].filter(([k]) => B.shown(s, k) && days.every(d => d.t[k] != null));
  return `<div class="fb-prog">${days.map(d => `<div class="fb-pday${d.on ? ' on' : ''}" role="img" aria-label="${esc(`${day(d.at, { weekday: 'long' })}: ${n0(d.t.kcal)} kcal${parts.map(([k]) => `, ${k} ${n0(d.t[k])} g`).join('')}`)}"><b class="num">${n0(d.t.kcal)}</b>${parts.map(([k, l, f]) => `<i class="${k}" style="flex-grow:${Math.max(1, Math.round(d.t[k] * f))}">${n0(d.t[k])} ${l}</i>`).join('')}<em>${day(d.at, { weekday: 'narrow' })}</em></div>`).join('')}</div>`;
}

/* ---------- one chart ---------- */
/** Bars or a line, the same frame for every number. small = the tile's picture (no words). */
function chart(s, { small = false } = {}) {
  const W = small ? 120 : 320, H = small ? 30 : 140, P = small ? 2 : 8, foot = small ? 0 : 16, pts = s.pts.filter(p => p.v != null);
  if (s.kind === 'line' ? pts.length < 2 : !pts.length) return '';
  let body = '', hi, lo;
  if (s.kind === 'line') {
    const all = [...pts, ...(small ? [] : s.dots || [])], pad = s.id === 'weight' ? 0.5 : 50, x0 = pts[0].at, x1 = pts[pts.length - 1].at;
    hi = Math.max(...all.map(p => p.v)) + pad; lo = Math.min(...all.map(p => p.v)) - pad;
    const px = p => P + (p.at - x0) / Math.max(1, x1 - x0) * (W - 2 * P), py = p => H - P - (p.v - lo) / (hi - lo) * (H - 2 * P);
    body = `<path class="trend" d="${pts.map((p, i) => `${i ? 'L' : 'M'}${px(p).toFixed(1)},${py(p).toFixed(1)}`).join('')}"/>${small ? '' : (s.dots || []).map(p => `<circle cx="${px(p).toFixed(1)}" cy="${py(p).toFixed(1)}" r="${s.dots.length > 25 ? 1.6 : 2.6}"${s.dots.length > 25 ? ' opacity=".45"' : ''}/>`).join('')}`;
  } else {
    hi = Math.max(s.target || 0, ...pts.map(p => p.v)) * 1.08; lo = 0;
    const step = (W - 2 * P) / s.pts.length, bw = Math.max(1.5, step * 0.68), y = v => H - P - v / hi * (H - 2 * P);
    body = s.pts.map((p, i) => { const x = P + i * step + (step - bw) / 2; return p.v != null ? `<rect class="day-bar${p.today ? ' now' : ''}" x="${x.toFixed(1)}" y="${y(p.v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H - P - y(p.v)).toFixed(1)}" rx="${Math.min(3, bw / 3).toFixed(1)}"/>` : p.part && !small ? `<circle class="miss" cx="${(x + bw / 2).toFixed(1)}" cy="${H - P - 3}" r="2"/>` : ''; }).join('')
      + (s.target ? `<path class="aim" d="M${P},${y(s.target).toFixed(1)}H${W - P}"/>` : '');
  }
  const a = s.pts[0].at, b = s.pts[s.pts.length - 1].at, d = t => day(t, { day: 'numeric', month: 'short', ...(b - a > 300 * 864e5 ? { year: '2-digit' } : {}) }), lab = v => (s.id === 'weight' ? r1(lb() ? v * LB : v) : n0(v));
  return `<svg class="${small ? 'fb-mini' : 'wchart fb-chart'}" viewBox="0 0 ${W} ${H + foot}" ${small ? 'aria-hidden="true" preserveAspectRatio="none"' : `role="img" aria-label="${esc(`${B.metric(s.id).label}, ${d(a)} to ${d(b)}${s.kind === 'line' ? `, from ${say(s.id, pts[0].v)} to ${say(s.id, pts[pts.length - 1].v)}` : ''}`)}"`}>${body}${small ? '' : `<text x="${P}" y="${H + 13}">${d(a)}</text><text x="${W - P}" y="${H + 13}" text-anchor="end">${d(b)}</text>${s.kind === 'line' ? `<text x="${P}" y="12" class="lab">${lab(hi)}</text><text x="${P}" y="${H - P - 2}" class="lab">${lab(lo)}</text>` : ''}`}</svg>`;
}

/* ---------- the tiles ---------- */
const arrow = '<span class="fb-go" aria-hidden="true">›</span>';
function tilesHTML() {
  const out = ['weight', 'burn', 'fibre', 'water'].map(id => { const s = seriesOf(id, id === 'burn' ? '3m' : '1m'); if (!s || (id === 'weight' || id === 'burn' ? s.value == null : s.value == null && !s.days)) return ''; const m = B.metric(id);
    return `<button type="button" class="card ft-tile fb-tile${cal(id)}" data-num="${id}"><span class="eyebrow">${tr(m.label)}${arrow}</span><b class="num">${say(id, s.value)}</b>${chart(s, { small: true })}</button>`; }).join('');
  const ask = B.weightOn(S()) && B.shown(S(), 'weight') && !X.weighed();
  return out + (ask ? `<button type="button" class="ghost full" data-weigh>${tr('Add your weight')}</button>` : '');
}

/* ---------- the detail page ---------- */
function detailHTML() {
  const m = B.metric(open), rs = B.rangesFor(S(), open); if (!rs.some(r => r.id === range)) range = START(open);
  const s = seriesOf(open, range); if (!m || !s) return '';
  const top = B.topFoods(S(), open, range), sign = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${kgText(Math.abs(v))}`, pic = chart(s);
  const line = open === 'weight' ? [s.change != null ? `${sign(s.change)} in ${s.days} days` : '', s.sinceStart != null && Math.abs(s.sinceStart - (s.change ?? 1e9)) >= 0.05 ? `${sign(s.sinceStart)} since ${day(s.startAt, { month: 'short', year: 'numeric' })}` : ''].filter(Boolean).join(' · ')
    : s.kind === 'bars' && s.avg != null ? `Average ${say(open, s.avg)} · ${s.days} ${open === 'water' ? '' : 'full '}day${s.days === 1 ? '' : 's'}` : '';
  return `<div class="row fb-head"><b class="num">${say(open, s.value)}</b>${s.target ? `<span class="muted small">Target ${say(open, s.target)}</span>` : ''}</div>
    <div class="seg wrange fb-range" role="group" aria-label="Range">${rs.map(r => `<button type="button" data-range="${r.id}" class="${r.id === range ? 'on' : ''}" aria-pressed="${r.id === range}">${r.label}</button>`).join('')}</div>
    ${pic || `<p class="muted small" style="margin:0">${open === 'weight' ? (s.startAt && s.sinceStart != null ? 'Fewer than two weigh-ins here.' : 'Your graph starts with your second weigh-in.') : 'Nothing to show yet.'}</p>`}
    ${line ? `<p class="muted small" id="numLine" style="margin:0">${line}</p>` : ''}
    ${open === 'burn' ? X.burnNote?.() || '' : ''}
    ${top.length ? `<div class="stack-s" id="numTop"><span class="eyebrow">Top foods</span>${top.map(f => `<div class="fb-food"><span class="row small"><span>${esc(f.name)}</span><span class="data">${f.pct}%</span></span><i class="vt-track" aria-hidden="true"><b style="width:${f.pct}%"></b></i></div>`).join('')}</div>` : ''}`;
}
function drawDetail() { const h = detailHTML(), box = $('#numBody'), pg = $('#numPage'); if (!box) return; if (!h) { box.innerHTML = ''; pg.open = false; return; } $('#numTitle').textContent = tr(B.metric(open).label); box.innerHTML = h; }
/** Open the page for one number, from anywhere on the Food screen. */
export function openNumber(id) { if (!B.shown(S(), id)) return; if (id !== open) range = START(id); open = id; drawDetail(); openTo($('#numPage')); $('#numPage').scrollIntoView?.({ block: 'nearest' }); }

/* ---------- the squares ---------- */
const STATE = { full: 'done', part: 'part logged', none: 'empty', today: 'today', pre: '' };
const squaresHTML = () => B.habits(S()).filter(r => r.count).map(r => `<div class="fb-habit" data-habit="${r.id}"><span class="row small"><span>${tr(r.label)}</span><span class="data">${r.count} day${r.count === 1 ? '' : 's'}</span></span><span class="fb-sq" role="img" aria-label="${esc(`${r.label}: ${r.count} of the last 30 days`)}">${r.cells.map(c => `<i class="${c.state}" title="${esc(`${day(Date.parse(c.key + 'T12:00'), { day: 'numeric', month: 'short' })}${STATE[c.state] ? `, ${STATE[c.state]}` : ''}`)}"></i>`).join('')}</span></div>`).join('');

/* ---------- the goal page ---------- */
const NO_DATE = { goal: 'Set a goal weight', there: 'You are there', slow: 'No date yet', far: 'Over a year away', room: 'No date yet' };
function goalHTML() {
  const v = B.goalView(S(), draft, opts()); if (v.hidden) return '';
  const i = v.paces.findIndex(p => p.id === v.pace), kc = v.kcal != null ? `<div class="fb-out kc"><span class="muted small">Calories a day</span><b class="num" id="goalKcal">${n0(v.kcal)}</b></div>` : '';
  const head = `<div class="row"><span class="muted small">Now</span><b id="goalPhase">${esc(v.phase)}</b></div>`;
  if (v.lock) return `${head}${kc}<p class="small" id="goalLock" style="margin:0">${esc(v.lock.text)}</p>`;
  if (v.dir === 'maintain') return `${head}${kc}`;
  const val = v.goalKg != null ? r1(lb() ? v.goalKg * LB : v.goalKg) : '', max = v.bounds;
  return `${head}
    ${kc}
    ${v.perWeekKg != null ? `<div class="fb-out"><span class="muted small">Estimated date</span><b class="num" id="goalDate">${v.dates ? B.dateRange(v.dates) : NO_DATE[v.noDate] || '–'}</b></div>` : ''}
    ${v.kg != null && max ? `<div class="fb-goalkg"><button type="button" class="ghost" data-gstep="-1" aria-label="Lower goal weight">−</button><label><span class="muted small">Goal weight (${lb() ? 'lb' : 'kg'})</span><input id="goalKg" type="number" inputmode="decimal" step="${lb() ? 1 : 0.5}" value="${val}" placeholder="–"></label><button type="button" class="ghost" data-gstep="1" aria-label="Higher goal weight">+</button></div>` : ''}
    <label class="field slider"><span class="row"><span>Pace</span><b id="goalPaceName">${esc(v.paces[i]?.label || '')}</b></span><input id="goalPace" type="range" min="0" max="${v.paces.length - 1}" step="1" value="${Math.max(0, i)}" aria-valuetext="${esc(v.paces[i]?.label || '')}"></label>
    ${v.perWeekKg != null ? `<div class="fb-out"><span class="muted small">A week, about</span><b class="num" id="goalWeek">${v.perWeekKg >= 0.05 ? `${v.dir === 'lose' ? '−' : '+'}${lb() ? `${r1(v.perWeekKg * LB)} lb` : `${Math.round(v.perWeekKg * 100) / 100} kg`}` : '–'}</b></div>` : ''}
    <button type="button" class="cta full" id="goalSave"${draft ? '' : ' disabled'}>${tr('Save')}</button>`;
}
/** Redraw while a finger is on the slider: the numbers change, the control under the finger stays the same element. */
function moveGoal() {
  const tmp = document.createElement('div'); tmp.innerHTML = goalHTML();
  for (const id of ['goalKcal', 'goalWeek', 'goalDate', 'goalPaceName']) { const a = $(`#${id}`), b = tmp.querySelector(`#${id}`); if (a && b) a.textContent = b.textContent; }
  $('#goalPace').setAttribute('aria-valuetext', $('#goalPaceName').textContent); $('#goalSave').disabled = !draft;
}
function drawGoal() { const box = $('#goalBody'); if (box) box.innerHTML = goalHTML(); }
function goalRowHTML() {
  const v = B.goalView(S(), null, opts()); if (v.hidden || v.lock?.id === 'details') return '';
  return `<button type="button" class="card ft-tile fb-goalrow" data-goalopen><span class="eyebrow">${tr('Goal')}${arrow}</span><b class="num">${v.goalKg != null && B.shown(S(), 'weight') ? kgText(v.goalKg) : v.noDate === 'goal' ? tr('Set a goal weight') : esc(v.phase)}</b>${v.dates ? `<span class="muted small">${B.dateRange(v.dates)}, estimate</span>` : ''}</button>`;
}

/* ---------- numbers I see ---------- */
function showHTML() {
  const chip = (on, attr, label, off = false) => `<button type="button" class="mchip${on ? ' on' : ''}" ${attr} aria-pressed="${on}"${off ? ' disabled' : ''}>${esc(label)}</button>`;
  const list = B.METRICS.filter(m => (m.id !== 'weight' || B.weightOn(S())) && (!['burn', 'kcal'].includes(m.id) || !B.eatingHistory(S())) && (m.id !== 'burn' || !NOCAL.on(S())));
  return `<div class="card stack-s"><b>Numbers I see</b><div class="tag-row" role="group" aria-label="Numbers I see">${list.map(m => chip(B.shown(S(), m.id), `data-show="${m.id}"`, tr(m.label), m.id === 'kcal' && NOCAL.stageOnly(S()))).join('')}</div></div>`;
}

const put = (id, h) => { const e = $(id); if (!e) return; if (e.innerHTML !== h) e.innerHTML = h; e.hidden = !h; };
export function renderBoard() {
  if (!X) return;
  const sq = squaresHTML();
  put('#foodGoal', goalRowHTML()); put('#foodProgram', programHTML()); put('#foodGrid', gridHTML()); put('#foodTrend', tilesHTML()); put('#foodHabits', sq); put('#foodShow', showHTML());
  if ($('#numPage')?.open) drawDetail();
  if ($('#goalPage')?.open && (!draft || B.goalView(S(), null, opts()).lock)) { draft = null; drawGoal(); } // a health answer given meanwhile closes the controls
}
/** x: { S(), persist(), toast(), redraw(), saved(), burn(), rehab(), ramadan(), noOver(key), waterGoal(), fibreGoal(), weighed() } */
export function initBoard(x) {
  X = x;
  const tap = e => { const n = e.target.closest('[data-num]'); if (n) return openNumber(n.dataset.num); if (e.target.closest('[data-weigh]')) { $('#foodWeight')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); $('#wkKg')?.focus({ preventScroll: true }); } };
  for (const id of ['#foodGrid', '#foodTrend']) $(id)?.addEventListener('click', tap);
  $('#foodGoal')?.addEventListener('click', e => { if (!e.target.closest('[data-goalopen]')) return; draft = null; drawGoal(); openTo($('#goalPage')); });
  $('#numBody')?.addEventListener('click', e => { const r = e.target.closest('[data-range]'); if (r) { range = r.dataset.range; drawDetail(); } });
  $('#numPage')?.addEventListener('toggle', e => { if (e.target.open) drawDetail(); });
  $('#goalPage')?.addEventListener('toggle', e => { draft = null; if (e.target.open) drawGoal(); });
  const goal = $('#goalBody'), set = d => { draft = { ...(draft || {}), ...d }; };
  // Typing moves the numbers at once and never replaces the field or the button, so one tap on Save is enough.
  const typed = v => { const n = parseFloat(v); return Number.isFinite(n) ? (lb() ? n / LB : n) : null; };
  goal?.addEventListener('input', e => {
    if (e.target.id === 'goalKg') { const n = typed(e.target.value), b = B.goalView(S(), draft, opts()).bounds; if (n != null && b && n >= b.min && n <= b.max) { set({ goalKg: Math.round(n * 100) / 100 }); moveGoal(); } return; }
    if (e.target.id !== 'goalPace') return; const v = B.goalView(S(), draft, opts()); set({ pace: v.paces[+e.target.value]?.id }); moveGoal(); });
  goal?.addEventListener('change', e => { if (e.target.id !== 'goalKg') return; const n = typed(e.target.value), kg = n == null ? null : B.stepGoalKg(B.goalView(S(), draft, opts()), 0, n);
    if (kg != null) { set({ goalKg: kg }); e.target.value = Math.round((lb() ? kg * LB : kg) * 10) / 10; } moveGoal(); });
  goal?.addEventListener('click', e => {
    const st = e.target.closest('[data-gstep]');
    if (st) { const v = B.goalView(S(), draft, opts()), d = +st.dataset.gstep, kg = lb() && v.goalKg != null ? B.stepGoalKg(v, 0, (Math.round(v.goalKg * LB) + d) / LB) : B.stepGoalKg(v, d * 0.5); if (kg != null) set({ goalKg: kg }); drawGoal(); goal.querySelector(`[data-gstep="${st.dataset.gstep}"]`)?.focus({ preventScroll: true }); return; }
    if (e.target.closest('#goalSave') && draft) { const ok = B.applyGoal(S(), draft, opts()); draft = null; if (ok) { X.saved(); X.toast('Goal saved'); } $('#goalPage').open = false; }
  });
  $('#foodShow')?.addEventListener('click', e => { const c = e.target.closest('[data-show]'); if (!c) return; B.setShown(S(), c.dataset.show, c.getAttribute('aria-pressed') !== 'true'); X.persist(); X.redraw(); });
}
