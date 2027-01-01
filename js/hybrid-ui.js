// Hybrid athlete screen (#hybrid): the combined week, run recording with GPS, run summaries, segments, routes,
// heatmap, social (personal until the server is on), privacy, and one progress page for running, strength and body.
// Logic: js/hybrid.js, js/run-adapter.js, js/runtrack.js, js/runprivacy.js, js/segments.js, js/runsocial.js.
// Loaded lazily by js/app.js (hybridMod) the first time the screen opens. Everything is stored on this phone.
import * as H from './hybrid.js';
import { RUN_GOALS, halfFirst, HALF_FIRST_WHY } from './run-adapter.js';
import { racePaused, isRaceRun, isRaceSport, easyIfPaused, raceWords } from './race-gate.js'; // 29 Dec 2026 (QK): no new race or sprint plan in pregnancy
import * as T from './runtrack.js';
import * as Z from './runprivacy.js';
import * as G from './segments.js';
import * as SO from './runsocial.js';
import { SPORTS } from './athletes.js';
import { recommendToday, dayKey, sessionLoad } from './load.js';
import { paces, maxHr, paceOffer, acceptPaceOffer, declinePaceOffer, logCheck, loadOffer } from './running.js';
import { bestsFor, e1rm } from './bests.js';
import { allWeights } from './adapt.js';
import { readOutsideWorkouts, canReadHealth } from './health.js';
import { cloudOn } from './cloud-config.js';
import { LIB } from './library.js';
import { runOffer, applyOffer, banRuns, choiceToday, choose, easyRuns } from './run-offer.js'; // build 2, 23 Dec 2026: a changed day is offered, never applied in silence
import { runStop, runBan, easyOnly } from './run-guard.js'; // 26 Dec 2026 (audit M01): asked for the whole week and again at the Start tap
import { realignWeek, realignNow, inviteHeld, modeOn, tripNow, runDays } from './run-realign.js'; // 27 Dec 2026: after missed runs or feeling unwell
import { realignHtml, realignTap, tripForm } from './run-realign-ui.js';
import { planBars } from './run-view.js';
import { runDelete, planPictureHtml } from './run-ui.js'; // 29 Dec 2026: a deleted run takes its session, load and plan tick with it
import * as REH from './hybrid-rehearsal-ui.js'; // 27 Dec 2026: the HYROX race rehearsal
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026)

let ctx = { S: {}, persist() {}, toast() {}, say() {}, go() {} };
export function initHybrid(c) { ctx = { ...ctx, ...c }; injectCss(); REH.initRehearsal({ S, guard: () => guardNow(), persist: () => ctx.persist(), toast: t => ctx.toast(t), say: t => ctx.say(t), draw: () => renderHybrid(), leave: () => renderHybrid('week'), changed: () => { try { ctx.onChange?.(); } catch { /* optional */ } } }); }
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const $ = s => document.querySelector(s);
const S = () => ctx.S;
const HY = () => S().hybrid;
const RUNS = () => (S().runs ||= []);
const PRIV = () => (S().runPrivacy ||= { zones: [], shareMap: false, heatOptIn: false });
const SEGS = () => (S().runSegments ||= []);
const GEAR = () => (S().runGear ||= []);
const todayDow = () => H.toMon0(new Date().getDay()); // the one Sunday-zero → Monday-zero conversion (js/hybrid.js)
const km = m => (m / 1000).toFixed(2);
let ownGoal = null; // the running goal of the week she already has, while the set-up shows a draft
let firstDraw = true, view = 'week', openRun = null, segDraft = null, routeDraft = [];

const VIEWS = [['week', 'Week'], ['record', 'Record'], ['runs', 'Runs'], ['progress', 'Progress'], ['segments', 'Segments'], ['routes', 'Routes'], ['heat', 'Heatmap'], ['social', 'Social'], ['privacy', 'Privacy']];

/* ---------- Packing tracks (localStorage is small: keep a 15 m track with times) ---------- */
export function pack(points) {
  if (!points?.length) return null;
  const t0 = points[0].t, rs = [points[0], ...T.resample(points, 15).slice(1), points[points.length - 1]];
  return { t0, p: rs.map(p => [Math.round((p.t - t0) / 100) / 10, +p.lat.toFixed(6), +p.lng.toFixed(6), isFinite(p.alt) ? Math.round(p.alt * 10) / 10 : null]) };
}
export const unpack = trk => (trk?.p || []).map(([s, lat, lng, alt]) => ({ t: trk.t0 + s * 1000, lat, lng, ...(alt != null ? { alt } : {}) }));
const withPts = r => (r.points ? r : { ...r, points: unpack(r.trk) });

/* ---------- Readiness (the same morning check the rest of the app uses) ---------- */
function readinessLevel() {
  const R = S().readiness || [], c = R.find(x => dayKey(x.at) === dayKey(Date.now())); if (!c) return null;
  try { const r = recommendToday({ check: c, history: R.filter(x => x !== c), sessions: S().loads || [] }); return r.incomplete && r.level === 'go' ? null : r.level; } catch { return null; } // a part-answered check-in gives no level
}
function weekNo(now = Date.now()) { return H.weekNo(HY(), now); }
function weekCfg(h, now = Date.now()) {
  const sport = h.side.kind === 'sport' ? SPORTS.find(s => s.id === h.side.sport) : null;
  return { run: h.run, side: { ...h.side, sport }, priority: h.priority, week: weekNo(now), vdot: S().run?.test?.vdot || null, S: S(),
    prefs: h.prefs, weekStart: H.rollStart(h, now), lastValid: h.lastValid || null }; // QK's model: the week rolls from the start date (was Monday to Sunday)
}
const weekFor = (h, now = Date.now()) => H.hybridWeek(weekCfg(h, now));
/* The whole plan as bars, as the running page has them (31 Dec 2026). Worked out once a day for the same plan. */
let barMemo = { key: '', html: '' };
function barsHtml(w, guards) {
  if (w.noRun || !w.ok || runBan(guards) || easyOnly(guards)) return ''; // her weeks will not be these distances
  const h = HY(), key = JSON.stringify([h, w.week, H.isoDate(Date.now()), S().run?.test?.vdot || null, S().profile?.age || null]); if (barMemo.key === key) return barMemo.html;
  let html = ''; try { const P = H.planPicture(weekCfg(h), w.week); html = P ? planPictureHtml(planBars(P), w.week) : ''; } catch (e) { console.warn('plan bars', e); }
  barMemo = { key, html }; return html;
}
/* Checked against logged runs (14 Dec 2026 5/5 work (training)): planned runs longer than the last 30 days' runs allow
   (js/running.js logCheck), and "Update your paces?" from a clearly faster or slower run (paceOffer; a tap, never by itself). */
function hyLogCheck(w) {
  const at = dow => { const [y, m, d] = w.days[dow].date.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  return logCheck(S(), { days: w.days.map(d => ({ at: at(d.dow), items: d.items.filter(x => x.kind === 'run').map(x => ({ kind: 'run', title: x.title, km: +x.km || 0 })) })) });
}
/* Gym + running load together (js/trainload.js, 14 Dec 2026 5/5 work (training)): a suggestion only, with its caveat. */
function hyLoadOffer(w) {
  const at = dow => { const [y, m, d] = w.days[dow].date.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  return loadOffer(S(), { days: w.days.map(d => ({ at: at(d.dow), items: d.items.filter(x => x.kind === 'run').map(x => ({ kind: 'run', title: x.title, km: +x.km || 0, band: x.band, key: x.key })) })) });
}
function hyPaceCard() {
  const o = paceOffer(S()); if (!o) return '';
  return `<div class="stack" id="hyPaceOffer"><b>${esc(o.title)}</b><p class="small" style="margin:0">${esc(o.text)}</p><div class="btn-row"><button type="button" class="ghost" id="hyPaceNo">Not now</button><button type="button" class="cta" id="hyPaceYes">Update</button></div></div>`;
}
/** What the safety decision says about running now. A hook that fails is "not known" (null), never "clear". */
function guardNow() {
  if (!ctx.runGuard) return { level: readinessLevel() }; // no app around it (tests, previews)
  try { return ctx.runGuard() || { gate: null }; } catch (e) { console.warn('run guard', e); return { gate: null }; }
}
/* After missed runs or feeling unwell (js/run-realign.js): one card on the week, or the quiet link. The runs planned in the
   last 14 days are only worked out when no run was recorded for a few days, once a day for the same plan. */
let askUnwell = false, pastMemo = { key: '', planned: [] };
function pastRuns() {
  const h = HY(), now = Date.now(), today = H.isoDate(now), key = JSON.stringify([h, today]); if (pastMemo.key === key) return pastMemo.planned;
  const out = new Map();
  for (const back of [0, 7, 14]) try { for (const d of weekFor(h, now - back * 864e5).days) if (d.date && d.date < today) out.set(d.date, d.items.some(x => x.kind === 'run')); } catch (e) { console.warn('past runs', e); }
  pastMemo = { key, planned: [...out].filter(x => x[1]).map(([day]) => ({ day, done: false })) }; return pastMemo.planned;
}
function realignNowHere() {
  const today = H.isoDate(Date.now()), recent = [...runDays(S())].some(d => d >= H.addDaysIso(today, -2) && d <= today);
  return realignNow(S(), today, { planned: recent ? [] : pastRuns(), planStart: H.isoDate(HY().startedAt || Date.now()), ask: askUnwell, held: inviteHeld(S(), guardNow()) });
}
/** Training's card shows only an answer that is in force (so "I feel better" is easy to find); the question stays on the week. */
const realignStrip = () => (modeOn(S(), H.isoDate(Date.now())) || tripNow(S(), H.isoDate(Date.now())) ? realignHtml(S(), realignNowHere(), 'hy', { ask: false }) : '');
/** The week under a "no running" limit: no run on any day, and the week's own totals say so (audit M01). */
function banWeek(w, guards) {
  if (!runBan(guards)) { // a condition that keeps running easy covers the other days too; today's card says why (29 Dec 2026)
    const td = todayDow(), today = H.isoDate(Date.now()), eased = w.days.map((d, i) => ((d.date ? d.date <= today : i <= td) ? d : // by date: the week rolls, so next Monday can be a later day than this Saturday
      { ...d, items: easyRuns(d.items, guards) }));
    return eased.every((d, i) => d.items === w.days[i].items) ? w : { ...w, days: eased, hardDays: eased.filter(d => d.items.some(s => s.hard)).length };
  }
  const days = w.days.map(d => (d.items.some(s => s.kind === 'run') ? { ...d, items: banRuns(d.items, guards), why: [] } : d));
  return { ...w, days, runKm: 0, hardDays: days.filter(d => d.items.some(s => s.hard)).length, noRun: true };
}
export function currentWeek() {
  const h = HY(); if (!h) return null;
  // The calendar solver lays out the week (weekly preferences in h.prefs, when set); the list, gymFor and todayGym all read this one week.
  const g = guardNow(), planned = realignWeek(weekFor(h), S(), H.isoDate(Date.now())), w = banWeek(planned, g.guards), td = todayDow(), none = { w, note: '', offer: null, state: 'none', pairs: [] };
  // 23 Dec 2026 (build 2): the day used to change by itself from the check-in. QK's rule (22 Dec): a poor check-in OFFERS
  // an easier day. Now today changes at once only for a hold, a sore-area swap or a condition; anything else waits for
  // her tap, for today only (S.runOffer, js/run-offer.js). Heat, Ramadan and the rehab light are read here too.
  const items = planned.days[td].items.map(s => (s.kind === 'run' ? { ...s, key: s.id } : s));
  const o = runOffer(g, items);
  if (!o) return none;
  const choice = choiceToday(S(), H.isoDate(Date.now()), o.reason), size = s => (s.km ? `${s.km} km` : '');
  if (o.reason === 'adjust' || o.reason === 'recover') { // the hybrid week can also MOVE a hard session to a later day (js/hybrid.js adjustDay)
    const a = H.adjustDay(w, td, g.level), same = JSON.stringify(a.week.days[td].items.map(s => [s.title, s.km])) === JSON.stringify(w.days[td].items.map(s => [s.title, s.km]));
    if (!same) {
      const pairs = [{ key: 'day', before: { title: w.days[td].items.map(s => s.title).join(' + '), size: '' }, after: { title: a.week.days[td].items.map(s => s.title).join(' + '), detail: a.note.replace(/^Your check-in says [^:]+: /, '').replace(/^./, c => c.toUpperCase()) } }];
      const state = choice === 'accept' ? 'accepted' : choice === 'keep' ? 'kept' : 'ask';
      return { w: state === 'accepted' ? a.week : w, note: '', offer: { ...o, pairs }, state, pairs };
    }
  }
  const r = applyOffer(items, o, choice);
  if (r.state !== 'auto' && r.state !== 'accepted') return { ...none, offer: o, state: r.state, pairs: o.pairs };
  const copy = structuredClone(w); copy.days[td].items = r.items.map(s => (s.changed ? { ...s, hard: false, title: s.title, detail: s.detail } : s));
  if (o.hold) copy.days[td].items = copy.days[td].items.filter(s => s.kind !== 'run' && s.kind !== 'gym');
  return { w: copy, note: '', offer: o, state: r.state, pairs: o.pairs, size };
}
/** Today's change as one card: what was planned, what is offered or applied, and her two buttons (an offer only). */
function offerHtml(t) {
  const o = t?.offer; if (!o) return '';
  const pair = p => `<span class="small"><span class="muted">Planned:</span> ${esc(p.before.title)}${p.before.size ? ` · ${esc(p.before.size)}` : ''}</span><span class="small"><span class="muted">${t.state === 'ask' ? 'Offered' : 'Today'}:</span> <b>${esc(p.after.title)}</b></span><span class="small">${esc(p.after.detail || '')}</span>`;
  const buttons = t.state === 'ask' ? `<div class="btn-row"><button type="button" class="ghost" data-hyoffer="keep">${esc(o.keep)}</button><button type="button" class="ghost" data-hyoffer="accept">${esc(o.accept)}</button></div>`
    : t.state === 'accepted' || t.state === 'kept' ? `<button type="button" class="linkbtn" data-hyoffer="undo">${t.state === 'accepted' ? 'Undo: back to my plan' : 'Show the offer again'}</button>` : '';
  if (t.state === 'auto' && (o.reason === 'guard' || o.reason === 'lighter')) return `<div id="hyOffer" data-state="auto" data-reason="${esc(o.reason)}"><span class="small">${[o.why, ...o.notes].map(esc).join(' ')}</span></div>`; // the run itself is in the week: one line says why
  return `<div class="stack" id="hyOffer" data-state="${t.state}" data-reason="${esc(o.reason)}" style="gap:4px"><b class="small">${esc(t.state === 'kept' ? 'Keeping your plan today' : t.state === 'accepted' ? 'Changed for today, as you chose' : o.head)}</b><span class="small">${esc(o.why)}</span>${t.state === 'kept' ? '' : (t.pairs || []).map(pair).join('')}${buttons}</div>`;
}

/* ---------- Drawing ---------- */
function injectCss() {
  if (document.getElementById('hyCss')) return;
  const st = document.createElement('style'); st.id = 'hyCss';
  st.textContent = `#hyTabs{display:flex;gap:6px;overflow-x:auto;padding:2px 0 10px}
  .hy-day{display:grid;grid-template-columns:44px 1fr;gap:8px;padding:10px 0;border-top:1px solid var(--line)}.hy-day.today{background:rgba(var(--accent-rgb),.07);border-radius:10px;padding:10px 6px}
  .hy-dn{font-weight:700;font-size:.85rem}.hy-item{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap}.hy-tag{font-size:.7rem;padding:2px 6px;border-radius:99px;border:1px solid var(--line);color:var(--muted)}
  .hy-tag.hard{border-color:rgba(var(--accent-rgb),.6);color:var(--text)}.hy-why{font-size:.78rem;color:var(--muted);margin:2px 0 0}
  .hy-big{font-size:clamp(1.3rem,6.4vw,2.2rem);white-space:nowrap;font-weight:800;font-variant-numeric:tabular-nums}.hy-live{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center}
  .hy-map{width:100%;height:auto;background:var(--surface);border-radius:12px;touch-action:none}.hy-row{display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid var(--line);font-size:.9rem}
  .hy-bar{height:8px;border-radius:99px;background:var(--line);overflow:hidden}.hy-bar>i{display:block;height:100%;background:var(--accent,#7cf)}`;
  document.head.appendChild(st);
}
/** SVG map: route(s) on a plain background (no map tiles, so no third-party server and no key). */
function mapSvg(sets, { circles = [], fades = [], heat = null, w = 340, h = 220, id = '', tap = false } = {}) {
  const all = [...sets.flat(), ...circles.map(c => c)];
  if (heat) for (const k of heat.keys()) all.push(Z.cellCentre(k));
  if (!all.length) return `<svg class="hy-map" ${id ? `id="${id}"` : ''} viewBox="0 0 ${w} ${h}" role="img" aria-label="Map: no route yet"><text x="${w / 2}" y="${h / 2}" text-anchor="middle" fill="currentColor" opacity=".5" font-size="12">${tap ? 'Tap to add points' : 'No route'}</text></svg>`;
  const lat0 = all.reduce((a, p) => a + p.lat, 0) / all.length, kx = Math.cos(lat0 * Math.PI / 180);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of all) { const x = p.lng * kx, y = p.lat; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (const c of circles) { const dd = c.r / 111195; x0 = Math.min(x0, c.lng * kx - dd); x1 = Math.max(x1, c.lng * kx + dd); y0 = Math.min(y0, c.lat - dd); y1 = Math.max(y1, c.lat + dd); }
  const pad = 14, sc = Math.min((w - 2 * pad) / Math.max(1e-6, x1 - x0), (h - 2 * pad) / Math.max(1e-6, y1 - y0));
  const X = p => (pad + (p.lng * kx - x0) * sc).toFixed(1), Y = p => (h - pad - (p.lat - y0) * sc).toFixed(1);
  mapSvg.last = { x0, y0, sc, kx, pad, h };
  let s = `<svg class="hy-map" ${id ? `id="${id}"` : ''} viewBox="0 0 ${w} ${h}" role="img" aria-label="Map of the route">`;
  if (heat) { const max = Math.max(1, ...heat.values()), cs = Math.max(2, Z.HEAT.CELL_DEG * sc); for (const [k, n] of heat) { const c = Z.cellCentre(k); s += `<rect x="${(+X(c) - cs / 2).toFixed(1)}" y="${(+Y(c) - cs / 2).toFixed(1)}" width="${cs.toFixed(1)}" height="${cs.toFixed(1)}" fill="#ff6a3d" opacity="${(0.2 + 0.8 * n / max).toFixed(2)}"/>`; } }
  for (const c of circles) s += `<circle cx="${X(c)}" cy="${Y(c)}" r="${(c.r / 111195 * sc).toFixed(1)}" fill="rgba(140,140,160,.28)" stroke="rgba(140,140,160,.5)" stroke-dasharray="4 4"/>`;
  for (const pts of sets) if (pts.length > 1) s += `<polyline fill="none" stroke="#ff6a3d" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${pts.map(p => `${X(p)},${Y(p)}`).join(' ')}"/>`;
  for (const f of fades) { const pc = sets[f.piece]; if (!pc || !circles.length) continue; const p = f.end === 'start' ? pc[0] : pc[pc.length - 1], c = circles.reduce((m, q) => (T.dist(p, q) < T.dist(p, m) ? q : m), circles[0]);
    const dx = +X(c) - +X(p), dy = +Y(c) - +Y(p), L = Math.hypot(dx, dy) || 1, len = Math.min(L * 0.5, 18); s += `<line x1="${X(p)}" y1="${Y(p)}" x2="${(+X(p) + dx / L * len).toFixed(1)}" y2="${(+Y(p) + dy / L * len).toFixed(1)}" stroke="#ff6a3d" stroke-width="3" opacity=".25" stroke-linecap="round"/>`; }
  const first = sets.find(x => x.length)?.[0], last = [...sets].reverse().find(x => x.length)?.slice(-1)[0];
  if (first && !heat) s += `<circle cx="${X(first)}" cy="${Y(first)}" r="4" fill="#3c3"/>`; if (last && !heat) s += `<circle cx="${X(last)}" cy="${Y(last)}" r="4" fill="#c33"/>`;
  return s + '</svg>';
}
const lineChart = (series, { w = 340, h = 120, labels = [] } = {}) => {
  const all = series.flatMap(x => x.v), max = Math.max(1, ...all), min = Math.min(0, ...all), n = Math.max(...series.map(x => x.v.length));
  const X = i => (8 + i * (w - 16) / Math.max(1, n - 1)).toFixed(1), Y = v => (h - 14 - (v - min) / (max - min) * (h - 24)).toFixed(1);
  return `<svg viewBox="0 0 ${w} ${h}" class="hy-map" role="img" aria-label="${esc(labels.join(', '))}">${min < 0 ? `<line x1="8" x2="${w - 8}" y1="${Y(0)}" y2="${Y(0)}" stroke="currentColor" opacity=".2"/>` : ''}${series.map(x => `<polyline fill="none" stroke="${x.c}" stroke-width="2" points="${x.v.map((v, i) => `${X(i)},${Y(v)}`).join(' ')}"/>`).join('')}</svg>
    <div class="muted small">${series.map(x => `<span style="color:${x.c}">■</span> ${esc(x.name)}`).join(' · ')}</div>`;
};

/* ---------- Render ---------- */
export function renderHybrid(v) {
  if (v) view = v; else if (firstDraw && REH.isLive()) view = 'rehearsal'; // the app was closed in the middle of one
  firstDraw = false;
  const root = $('#hybridRoot'); if (!root) return;
  $('#hyTabs').innerHTML = VIEWS.map(([k, l]) => `<button type="button" class="mchip ${k === view ? 'on' : ''}" data-hyview="${k}" aria-pressed="${k === view}">${l}</button>`).join('');
  const f = { week: weekHtml, record: recordHtml, runs: runsHtml, run: runHtml, progress: progressHtml, segments: segmentsHtml, routes: routesHtml, heat: heatHtml, social: socialHtml, privacy: privacyHtml, rehearsal: REH.rehearsalHtml }[view] || weekHtml;
  root.innerHTML = f();
  if (view === 'record') { syncLive(); findUnfinished(); }
  if (view === 'rehearsal') REH.afterDraw();
}

function setupHtml() {
  const h = HY() || { run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'general', days: 2, practiceDays: [1, 3], matchDay: 5 }, priority: 'balanced' };
  const sel = (id, opts, cur) => `<select id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const sp = h.side.kind === 'sport', calm = racePaused(S()), goals = RUN_GOALS.filter(g => !calm || !isRaceRun(g.id) || g.id === ownGoal);
  return `<div class="card stack" id="hySetup"><b>${HY() ? 'Change your hybrid week' : 'Build your hybrid week'}</b>
    ${calm ? `<p class="small" id="hyRaceWait" role="status" style="margin:0">${esc(raceWords(S(), !runStop(guardNow())))}</p>` : ''}
    <div class="grid2"><label class="field">Running goal${sel('hyRunGoal', goals.map(g => [g.id, g.name]), goals.some(g => g.id === h.run.goal) ? h.run.goal : ownGoal || 'general')}</label><label class="field">Runs a week${sel('hyRunDays', [[2, 2], [3, 3], [4, 4], [5, 5]], h.run.days)}</label></div>
    <div class="row" role="group" aria-label="Along with running" style="gap:6px"><button type="button" class="mchip ${!sp ? 'on' : ''}" data-hyside="gym" aria-pressed="${!sp}">+ Gym</button><button type="button" class="mchip ${sp ? 'on' : ''}" data-hyside="sport" aria-pressed="${sp}">+ Sport</button></div>
    ${sp ? `<label class="field">Sport${sel('hySport', SPORTS.filter(s => !calm || !isRaceSport(s.id) || s.id === h.side.sport).map(s => [s.id, s.name]), h.side.sport || SPORTS[0].id)}</label>
      <label class="field">Match day${sel('hyMatchDay', [['', 'No match this week'], ...H.DAY_NAMES.map((d, i) => [i, d])], h.side.matchDay ?? '')}</label>
      <span class="small">Team training days</span><div class="row" style="gap:4px;flex-wrap:wrap" id="hyPractice">${H.DAY_NAMES.map((d, i) => `<button type="button" class="mchip ${(h.side.practiceDays || []).includes(i) ? 'on' : ''}" data-hyprac="${i}" aria-pressed="${(h.side.practiceDays || []).includes(i)}">${d.slice(0, 3)}</button>`).join('')}</div>`
    : `<div class="grid2"><label class="field">Gym goal${sel('hyGymGoal', H.GYM_GOALS.map(g => [g.id, g.name]), h.side.goal || 'general')}</label><label class="field">Gym days a week${sel('hyGymDays', [[1, 1], [2, 2], [3, 3], [4, 4]], h.side.days || 2)}</label></div>`}
    <label class="field">What comes first${sel('hyPriority', H.PRIORITIES.map(p => [p.id, p.name]), h.priority)}</label>
    <button type="button" class="cta" id="hySave">${HY() ? 'Update my week' : 'Make my week'}</button></div>`;
}
function weekHtml() {
  if (!HY()) { ownGoal = null; const keep = S().hybrid; S().hybrid = draft(); const h = setupHtml().replace('Change your hybrid week', 'Build your hybrid week').replace('Update my week', 'Make my week'); S().hybrid = keep; return h; }
  const cw = currentWeek(), { w, note } = cw, td = todayDow();
  const tag = s => `${s.slot ? `<span class="hy-tag">${s.slot === 'am' ? 'Morning' : 'Evening'}</span>` : ''}${s.hard ? '<span class="hy-tag hard">Hard</span>' : ''}${s.kind === 'gym' && s.legs === 'heavy' ? '<span class="hy-tag">Heavy legs</span>' : ''}`;
  return `<div class="card stack" id="hyWeekCard"><div class="row" style="display:flex;align-items:center;justify-content:space-between;gap:12px"><span class="eyebrow">Week ${w.week}${w.deload ? ' · lighter week' : w.taper ? ' · taper' : ''} · ${esc(w.noRun ? 'No running for now' : w.runGoal)}</span><button type="button" class="linkbtn" id="hyEdit">Change</button></div>
    ${note ? `<p class="small" id="hyReadyNote" style="margin:0"><b>${esc(note)}</b></p>` : ''}${realignHtml(S(), realignNowHere(), 'hy')}${offerHtml(cw)}
    ${barsHtml(w, guardNow().guards)}
    ${(c => (c?.note ? `<p class="small" id="hyLogCheck" style="margin:0"><b>${esc(c.note)}</b></p>` : ''))(hyLogCheck(w))}
    ${(o => (o?.note ? `<p class="small" id="hyLoadNote" style="margin:0">${esc(o.note)} <span class="muted">${esc(o.caveat)}</span></p>` : ''))(hyLoadOffer(w))}
    ${hyPaceCard()}
    ${w.warnings.map(x => `<p class="small" style="margin:0">${esc(x)}</p>`).join('')}
    ${w.conflict ? `<p class="small" id="hyConflict" style="margin:0"><b>${esc(w.conflict.message)}</b></p>` : w.migration?.pending ? `<p class="small" id="hyMigrate" style="margin:0">${esc(w.migration.message)}</p>` : ''}
    <div id="hyWeek">${H.weekOrder(w).map(d => `<div class="hy-day ${d.dow === td ? 'today' : ''}" data-dow="${d.dow}" data-date="${esc(d.date || '')}"><span class="hy-dn">${H.DAY_NAMES[d.dow].slice(0, 3)}<br><span class="muted small">${d.dow === td ? 'today' : esc(H.dayLabel(d).split(' ').slice(1).join(' '))}</span></span><div>
      ${d.items.length ? d.items.map(shownGym).map(s => `<details><summary class="hy-item"><b>${esc(s.title)}</b>${tag(s)}</summary><span class="small">${esc(s.detail)}</span>${s.kind === 'run' && d.dow === td ? ' <button type="button" class="linkbtn" data-hyview="record">Record this run</button>' : ''}</details>`).join('') : '<span class="muted small">Rest</span>'}
      ${d.why.map(x => `<p class="hy-why">Why: ${esc(x)}</p>`).join('')}</div></div>`).join('')}</div>
    <p class="muted small" style="margin:0">About ${w.runKm} km of running this week, ${w.hardDays} hard day${w.hardDays === 1 ? '' : 's'}. These are coaching rules of thumb from research on combining running and lifting; listen to your body and change the week if you need to.</p></div>
    ${HY()?.side.kind === 'gym' ? '' : '<p class="muted small">Sport weeks change with fixtures: update the match day each week.</p>'}
    ${REH.rowHtml()}`;
}

/** A gym session as shown: with a sore area or a rehab programme it is not called heavy or hard, because the app works
 *  around that area. The moves come from the same fitting as the workout itself (js/app.js hybridFit). */
function shownGym(s) {
  if (s.kind !== 'gym') return s;
  let around = true; try { around = ctx.around ? ctx.around() : false; } catch { /* unknown: the careful words */ }
  return around ? { ...s, hard: false, title: s.title.replace(/:\s*heavy\b.*$/i, '') } : s;
}
const shownItems = s => { if (!s.items?.length || !ctx.fitGym) return s.items || []; try { return ctx.fitGym(s.items); } catch (e) { console.warn('hybrid list', e); return null; } };

/** The hybrid week as Training's programme card (QK 2026-12-11: Training shows the programme the person picked). */
export function trainCardHtml() {
  if (!HY()) return `<button type="button" class="prog-line" id="hyTrainLine" aria-label="Your programme: Hybrid athlete. Build your week."><span><span class="eyebrow">Your programme · Hybrid athlete</span><b>Build your hybrid week</b><span class="muted small">Pick a running goal and gym or sport; the app puts both into one week</span></span><span class="chev" aria-hidden="true">›</span></button>`;
  const cw = currentWeek(), { w, note } = cw, td = todayDow(), today = w.days.find(d => d.dow === td);
  const list = d => d.items.length ? d.items.map(shownGym).map(s => `${esc(s.title)}${s.hard ? ' (hard)' : ''}${tick(d, s)}`).join(' + ') : '<span class="muted">Rest</span>';
  return `<button type="button" class="prog-line" id="hyTrainLine" aria-label="Your programme: Hybrid athlete. Opens the hybrid week."><span><span class="eyebrow">Your programme · Hybrid athlete · week ${w.week}${w.deload ? ' · lighter week' : ''}</span><b>${esc(w.noRun ? 'No running for now' : w.runGoal)}</b>
    <span class="muted small">About ${w.runKm} km running · ${w.hardDays} hard day${w.hardDays === 1 ? '' : 's'} this week · today: ${today?.items.length ? today.items.map(s => esc(shownGym(s).title)).join(' + ') : 'rest'}</span></span><span class="chev" aria-hidden="true">›</span></button>
    ${note ? `<p class="small" style="margin:0"><b>${esc(note)}</b></p>` : ''}${realignStrip()}${offerHtml(cw)}${REH.liveLine()}
    ${startHtml(today)}
    <div class="card" id="hyTrainWeek">${H.weekOrder(w).map(d => d.items.length ? `<details class="hy-hero-day${d.dow === td ? ' today' : ''}"${d.dow === td ? ' open' : ''}><summary><span>${H.DAY_NAMES[d.dow].slice(0, 3)}</span><span>${list(d)}</span></summary>${d.items.map(s => dayBody(s, d.dow, td)).join('')}</details>`
      : `<div class="hy-hero-day"><span>${H.DAY_NAMES[d.dow].slice(0, 3)}</span><span>${list(d)}</span></div>`).join('')}</div>`;
}
// One session inside a day on Training: a gym session lists its exercises and can be started; a run shows what to do.
function dayBody(s, dow, td) {
  const fit = s.kind === 'gym' && s.items?.length ? shownItems(s) : null;
  if (s.kind === 'gym' && s.items?.length) return `<div class="hy-day-body"><b class="small">${esc(shownGym(s).title)}</b><ul class="hy-ex">${(fit || []).map(it => `<li><span>${esc(LIB[it[0]]?.name || it[0])}</span><span class="muted">${it[1]} × ${esc(it[2])}</span></li>`).join('')}</ul>
    ${dow === td ? '' : `<button type="button" class="ghost full" data-hygym="${dow}">Start this workout today</button>`}</div>`;
  return `<div class="hy-day-body"><b class="small">${esc(s.title)}</b><p class="small muted" style="margin:2px 0 0">${esc(s.detail || '')}</p>${s.kind === 'run' && dow !== td ? `<button type="button" class="ghost full" data-hyrun="${dow}">Record this run today</button>` : ''}</div>`;
}
/** The gym session on a day of the hybrid week ({ name, items }), or null: any day can be started (QK 2026-12-13). */
export function gymFor(dow) {
  if (!HY()) return null;
  const g = currentWeek().w.days.find(d => d.dow === +dow)?.items.find(s => s.kind === 'gym' && s.items?.length);
  return g ? { name: shownGym(g).title, items: g.items, detail: g.detail } : null;
}

/** Today's gym session in the hybrid week ({ name, items } with programme-day items), or null (QK 2026-12-12: "where is the workout?"). */
export function todayGym() {
  if (!HY()) return null;
  const { w } = currentWeek(), today = w.days.find(d => d.dow === todayDow());
  const g = today?.items.find(s => s.kind === 'gym' && s.items?.length);
  return g ? { name: shownGym(g).title, items: g.items, detail: g.detail } : null;
}
// Training's Start buttons for today: the gym session opens the normal workout; a run opens Record.
/** Was this day's session done? Read from what was logged on that date: a run for a run, any lifting for a gym session. */
const doneOn = (iso, kind) => !!iso && (S().sessions || []).some(x => !x.demo && !x.deleted && H.isoDate(x.at) === iso && (x.kind === 'run' || !!x.runId) === (kind === 'run'));
const tick = (d, s) => (doneOn(d.date, s.kind) ? ' <span class="ok" aria-label="Done">✓</span>' : '');
function startHtml(today) {
  const items = today?.items || [], gym = items.find(s => s.kind === 'gym' && s.items?.length), run = items.find(s => s.kind === 'run');
  const iso = today?.date || H.isoDate(Date.now()), ran = run && doneOn(iso, 'run'), lifted = gym && doneOn(iso, 'gym') && (S().workouts || []).some(w => !w.demo && H.isoDate(w.at) === iso); // finished, not just begun
  return `${lifted ? '<p style="margin:10px 0" id="hyGymDone"><b>Today\'s workout is done ✓</b></p>' : ''}${ran ? '<p style="margin:10px 0" id="hyRunDone"><b>Today\'s run is done ✓</b></p>' : ''}${gym && !lifted ? `<button class="cta" type="button" id="hyStartGym"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>Start today's workout</button>` : ''}
    ${run && !ran ? `<button class="${gym ? 'ghost full' : 'cta'}" type="button" id="hyStartRun">${gym ? 'Record today\'s run' : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>Record today\'s run'}</button><button type="button" class="linkbtn" id="hyDidRun">I already did it</button>` : ''}`;
}

// Home's workout card for a hybrid user (QK 2026-12-11): today's hybrid sessions, not the gym plan.
export function homeToday() {
  if (!HY()) return { title: 'Hybrid athlete', sub: 'Build your hybrid week' };
  const { w } = currentWeek(), td = todayDow(), today = w.days.find(d => d.dow === td);
  const items = today?.items || [];
  return { title: items.length ? items.map(s => s.title).join(' + ') : 'Rest day', sub: `Hybrid athlete · week ${w.week}` };
}

/* ---------- Recording ---------- */
let rec = null; // { r, watch, native, startedAt, manualPause, resumeNext, last, tick, seg, wake }
// 27 Dec 2026: on the iPhone app the phone itself keeps the track (native/ios/RunLocationPlugin.swift), so a run carries on
// with the phone locked; this screen reads the points when it is open. Elsewhere the GPS runs only while the app is open.
const bgGeo = () => globalThis.Capacitor?.Plugins?.RunLocation || null;
let unfinished = null; // points of a run the app was closed in the middle of, offered once on Record
const geo = () => (globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.Geolocation) || null;
// A run done without the phone's GPS (a treadmill, a watch): two numbers and one tap (31 Dec 2026). It was two system pop-ups.
let byHand = false;
const plannedKm = () => { const k = currentWeek()?.w.days.find(d => d.dow === todayDow())?.items.find(s => s.kind === 'run')?.km; return k > 0 ? Math.round(k * 10) / 10 : null; };
/** What was typed → { distM, movingSec }, or null when it can't be a run (over 100 km, or faster than 2 minutes a km). */
export function handRun(kmRaw, minRaw) {
  const k = parseFloat(String(kmRaw).replace(',', '.')), m = parseFloat(String(minRaw).replace(',', '.'));
  if (!(k >= 0.1 && k <= 100) || !(m >= 1 && m <= 1440) || m / k < 2) return null;
  return { distM: Math.round(k * 1000), movingSec: Math.round(m * 60) };
}
const handHtml = () => { const k = plannedKm(); return `<div class="card stack" id="hyHand"><b>Log a run</b>
    <label class="field">Distance (km)<input id="hyHandKm" type="text" inputmode="decimal" value="${k ?? ''}"></label>
    <label class="field">Time (minutes)<input id="hyHandMin" type="text" inputmode="decimal"></label>
    <label class="field">How hard was it? (1 easy – 10 all-out)<select id="hyHandRpe">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<option ${n === 5 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <p class="small" id="hyHandErr" role="alert" style="margin:0" hidden>Check the distance and the time.</p>
    <button type="button" class="cta" id="hyHandSave">Save run</button><button type="button" class="linkbtn" id="hyHandBack">Back</button></div>`; };
function recordHtml() {
  if (byHand && !rec) return handHtml();
  const minor = !Z.canShareLocation(S().profile) && +S().profile?.age > 0;
  const stop = rec ? '' : runStop(guardNow()); // no Start under a hold or a "no running" limit; a run already done can still be logged
  if (stop) return `<div class="card stack" id="hyRecHeld"><b>No run to start today</b><span class="small">${esc(stop)}</span>
    ${canReadHealth() ? '<button type="button" class="ghost" id="hyHealthImport">Import runs from Apple Health</button>' : ''}
    <button type="button" class="linkbtn" id="hyManual">Log a run you already did</button></div>`;
  if (!rec && unfinished) return `<div class="card stack" id="hyRecLost"><b>You have an unfinished run</b><span class="small">${new Date(unfinished[0].t).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' })} · ${km(T.analyse(unfinished).distM)} km</span>
    <button type="button" class="cta" id="hyLostKeep">Keep it</button><button type="button" class="linkbtn" id="hyLostDrop">Delete it</button></div>`;
  if (!rec) return `<div class="card stack" id="hyRecIntro"><b>Record a run</b>
    <span class="small">${bgGeo() ? 'You can lock your phone: distance, time, pace and the route keep recording.' : 'Uses your phone\'s GPS while this screen is open: distance, time, pace, km splits read out by QK, and the route.'}</span>
    <span class="muted small">Your route is saved on this phone only. Nothing is shared unless you choose to share a run, and even then the map stays off unless you turn it on. ${minor ? 'Because you are under 18, your location is never shared.' : ''} ${bgGeo() ? 'Km splits are read out while the app is open.' : 'Keep the screen on and the app open: recording pauses if you switch apps or lock the phone.'}</span>
    <label class="field">Shoes${gearSelect('hyRecGear')}</label>
    <button type="button" class="cta" id="hyRecStart">Start run</button>
    ${canReadHealth() ? '<button type="button" class="ghost" id="hyHealthImport">Import runs from Apple Health</button>' : ''}
    <button type="button" class="linkbtn" id="hyManual">Log a run without GPS</button></div>`;
  if (rec.done) return `<div class="card stack" id="hyRecDone"><b>Run finished</b><span class="small">${km(rec.done.distM)} km in ${T.fmtDur(rec.done.movingSec)}.</span>
    <label class="field">How hard was it? (1 easy – 10 all-out)<select id="hyRpe">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<option ${n === 5 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="field">Name<input id="hyRunName" type="text" value="${esc(defaultName())}" maxlength="60"></label>
    <button type="button" class="cta" id="hyRecSave">Save run</button><button type="button" class="linkbtn" id="hyRecDiscard">Discard</button></div>`;
  return `<div class="card stack" id="hyRecLive"><span class="eyebrow" id="hyLiveState">${rec.manualPause ? 'Paused' : rec.autoPaused ? 'Auto-paused' : rec.last ? 'Recording' : 'Waiting for GPS…'}</span>
    <div class="hy-live"><div><div class="hy-big" id="hyLiveDist">0.00</div><span class="muted small">km</span></div><div><div class="hy-big" id="hyLiveTime">0:00</div><span class="muted small">moving time</span></div><div><div class="hy-big" id="hyLivePace">–</div><span class="muted small">pace /km</span></div></div>
    <div id="hyLiveMap"></div>
    <div class="row" style="gap:8px"><button type="button" class="ghost" id="hyRecPause">${rec.manualPause ? 'Resume' : 'Pause'}</button><button type="button" class="cta" id="hyRecStop">Finish</button></div></div>`;
}
const defaultName = () => { const h = new Date().getHours(); return `${h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening'} run`; };
function gearSelect(id) { const g = GEAR().filter(x => !x.retired); return `<select id="${id}"><option value="">No shoes chosen</option>${g.map(x => `<option data-no-ur value="${esc(x.id)}" ${S().runGearDefault === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`; }
function syncLive() {
  if (!rec || rec.done) return; const st = rec.state || { distM: 0, movingSec: 0, pace: null };
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  set('hyLiveDist', km(st.distM)); set('hyLiveTime', T.fmtDur(st.movingSec)); set('hyLivePace', st.pace ? T.fmtPace(st.pace) : '–');
  set('hyLiveState', rec.manualPause ? 'Paused' : st.paused ? 'Auto-paused' : rec.last ? 'Recording' : 'Waiting for GPS…');
  const m = document.getElementById('hyLiveMap'); if (m && rec.r.points.length > 1 && (!rec.drawn || Date.now() - rec.drawn > 5000)) { m.innerHTML = mapSvg([rec.r.points]); rec.drawn = Date.now(); }
}
function onFix(pos) {
  if (!rec || rec.done || rec.manualPause || !pos?.coords) return;
  const c = pos.coords, p = { t: pos.timestamp || Date.now(), lat: c.latitude, lng: c.longitude, acc: c.accuracy, seg: rec.seg, ...(c.altitude != null && isFinite(c.altitude) ? { alt: c.altitude } : {}) };
  const resume = rec.resumeNext; rec.resumeNext = false; take(p, resume); syncLive();
}
/** One point into the run. quiet: catching up on points from while the phone was locked, so nothing old is spoken. */
function take(p, resume, quiet = false) {
  const st = rec.r.push(p, { resume }); rec.last = p;
  if (!quiet) { if (st.paused && !rec.autoPaused) ctx.say('Auto-paused.'); if (!st.paused && rec.autoPaused) ctx.say('Resumed.'); }
  rec.autoPaused = st.paused; rec.state = st;
  if (st.split && !quiet) { const m = Math.floor(st.split.secs / 60), s = Math.round(st.split.secs % 60); ctx.say(`${st.split.n} kilometre${st.split.n === 1 ? '' : 's'}. That one took ${m} minute${m === 1 ? '' : 's'} ${s} second${s === 1 ? '' : 's'}.`); }
}
/** Read the points the phone has kept since last time. One read at a time, in order; safe to call often. */
function pull() {
  const R = rec, B = bgGeo(); if (!R?.bg || !B) return Promise.resolve();
  return (R.pulling ||= (async () => {
    try {
      for (;;) {
        const x = await B.read({ from: R.next }); if (rec !== R) return;
        const back = x.total - R.next > 5; // more than a few seconds behind: the phone was locked
        for (const p of x.points || []) take(p, !!R.last && (R.last.seg || 0) !== (p.seg || 0), back);
        if (!(x.next > R.next)) break; R.next = x.next; if (R.next >= x.total) break;
      }
      syncLive();
    } catch (e) { console.warn('run points', e); } finally { R.pulling = null; }
  })());
}
/** The phone is still recording but this screen was reloaded (iOS can do that to save memory): pick the run up again. */
function reattach() {
  if (rec) return; rec = { r: T.recorder(), seg: 0, bg: true, next: 0, gear: S().runGearDefault || '', startedAt: Date.now() };
  rec.tick = setInterval(pull, 1000); pull(); if (view === 'record') renderHybrid('record');
}
/** A run the app was closed in the middle of is still on the phone: offer it on Record. */
async function findUnfinished() {
  const B = bgGeo(); if (!B || rec || unfinished) return; const pts = []; let at = 0;
  try { for (;;) { const x = await B.read({ from: at }); if (x.running) return reattach(); pts.push(...(x.points || [])); if (!(x.next > at) || x.next >= x.total) break; at = x.next; } } catch { return; }
  if (rec) return; if (T.analyse(pts).distM < 50) { if (pts.length) B.clear().catch(() => {}); return; }
  unfinished = pts; if (view === 'record') renderHybrid('record');
}
async function startRec() {
  rec = { r: T.recorder(), seg: 0, startedAt: Date.now(), gear: $('#hyRecGear')?.value || '' };
  const N = geo(), B = bgGeo(); let approx = false;
  try {
    if (B) { rec.bg = true; rec.next = 0; try { await B.start(); } catch (e) { approx = /approximate/.test(e?.message || ''); throw e; } }
    else if (N) { const p = await N.requestPermissions?.().catch(() => null); if (p && p.location === 'denied') throw new Error('denied'); rec.watch = await N.watchPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }, (pos, err) => { if (!err) onFix(pos); }); rec.native = true; }
    else if (navigator.geolocation) rec.watch = navigator.geolocation.watchPosition(onFix, e => { if (e?.code === 1) { ctx.toast('Location is off for this app. Turn it on in Settings to record a run.'); stopWatch(); rec = null; renderHybrid(); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
    else throw new Error('none');
  } catch { rec = null; ctx.toast(approx ? 'Turn on Precise Location for this app in Settings, so the distance is right.' : 'This phone did not allow location. Turn it on in Settings to record a run.'); return renderHybrid(); }
  try { rec.wake = await navigator.wakeLock?.request('screen'); } catch { /* not supported: the intro asks to keep the screen on */ }
  rec.tick = setInterval(rec.bg ? pull : syncLive, 1000);
  ctx.say('Run started.'); renderHybrid();
}
function stopWatch() { try { if (rec?.bg) { /* the phone's own recorder is stopped by Finish */ } else if (rec?.native) geo()?.clearWatch({ id: rec.watch }); else if (rec?.watch != null) navigator.geolocation?.clearWatch(rec.watch); } catch {} clearInterval(rec?.tick); try { rec?.wake?.release(); } catch {} }
document.addEventListener('visibilitychange', async () => { if (!document.hidden && rec && !rec.done) pull(); if (!document.hidden && rec && !rec.done) try { rec.wake = await navigator.wakeLock?.request('screen'); } catch {} });

function saveRun(points, { title, rpe, gearId = '', source = 'gps', extra = {} } = {}) {
  const P = S().profile || {}, hrMx = maxHr(+P.age) || null;
  const sm = points.length ? T.summarise(points, { rpe, hrMax: hrMx, hrRest: S().health?.rhr || null, sex: P.sex }) : null;
  const run = { id: `r${Date.now().toString(36)}`, at: points[0]?.t || Date.now(), title: title || defaultName(), source, rpe, gearId, private: true, shareMap: false, photos: [],
    ...(sm ? { distM: sm.distM, movingSec: sm.movingSec, elapsedSec: sm.elapsedSec, splits: sm.splits.map(s => ({ n: s.n, m: s.m, secs: Math.round(s.secs), elev: s.elev, partial: !!s.partial })), best: sm.best, elev: sm.elev, gapPace: sm.gapPace, hrAvg: sm.hrAvg, effort: sm.effort, pauses: sm.pauses.length, trk: pack(sm.points) } : {}), ...extra };
  if (!run.effort && rpe && run.movingSec) run.effort = T.effortScore({ minutes: run.movingSec / 60, rpe });
  const prev = RUNS().map(withPts); run.trophies = T.trophies(run, prev);
  RUNS().push(run);
  if (points.length) { const z = Z.autoZone(S(), { points }); if (z) ctx.toast('Privacy zone added around where this run started. You can move it or change its size in Privacy.'); }
  // The rest of the app counts training: a run is a session with a load (effort × minutes).
  (S().loads ||= []).push({ at: run.at, rpe: rpe || 5, minutes: Math.round((run.movingSec || 0) / 60), kind: 'run' });
  // 19 Dec 2026 (journey brief, Running row): the session carries the run's id, so a plan session ticked for this run links
  // to it instead of adding a second run (js/run-ui.js runDone linkRunId).
  (S().sessions ||= []).push({ at: run.at, ex: 'run', name: 'Run', reps: 0, secs: run.movingSec || 0, good: 0, guided: true, kind: 'run', km: Math.round((run.distM || 0) / 100) / 10, workoutId: run.id, setId: run.id, runId: run.id, kmSource: source });
  freshRun = run.id; ctx.persist(); return run;
}

/* ---------- Runs list and one run ---------- */
function runsHtml() {
  const rs = [...RUNS()].sort((a, b) => b.at - a.at);
  return `<div class="card stack" id="hyRunList"><b>Your runs</b>${rs.length ? rs.map(r => `<button type="button" class="hy-row linkbtn" data-hyrun="${esc(r.id)}" style="width:100%;text-align:left"><span>${esc(r.title)}<br><span class="muted small">${new Date(r.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}${r.source === 'health' ? ' · Apple Health' : ''}</span></span><span>${km(r.distM || 0)} km · ${T.fmtDur(r.movingSec || 0)}</span></button>`).join('') : '<span class="muted small">No runs yet. Tap Record to start one.</span>'}</div>`;
}
let freshRun = null; // the run just saved: its page opens with a "done" line and one way on, like a finished workout (31 Dec 2026)
const doneLine = all => { const m = new Date(), mine = all.filter(x => x.at <= Date.now() && new Date(x.at).getMonth() === m.getMonth() && new Date(x.at).getFullYear() === m.getFullYear());
  return `<p id="hyWell" role="status" style="margin:0"><b class="display h2">Run done ✓</b><br><span class="small">${mine.length === 1 ? 'Your first run this month.' : `${mine.length} runs this month, ${km(mine.reduce((a, x) => a + (x.distM || 0), 0))} km.`}</span></p>`; };
function runHtml() {
  const r0 = RUNS().find(x => x.id === openRun); if (!r0) return runsHtml();
  const r = withPts(r0), all = RUNS().map(withPts), zones = PRIV().zones, pz = S().run?.test?.vdot ? T.paceZones(paces(S().run.test.vdot)) : null;
  const a = r.points.length > 1 ? T.analyse(r.points) : null, mx = maxHr(+S().profile?.age);
  const mr = r.points.length > 1 ? T.matchedRuns(r, all) : null, segs = SEGS().map(s => ({ s, m: G.matchSegment(s, r.points) })).filter(x => x.m);
  const share = Z.sharedRun(r, zones, { map: true, profile: S().profile });
  const best = Object.entries(r.best || {}).map(([k, v]) => [T.EFFORTS.find(e => e.id === k)?.name, v]);
  return `<div class="card stack" id="hyRunSummary">${r.id === freshRun ? doneLine(RUNS()) : '<button type="button" class="linkbtn" data-hyview="runs">‹ All runs</button>'}
    <span class="eyebrow">${new Date(r.at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · private</span><b>${esc(r.title)}</b>
    <div class="hy-live"><div><div class="hy-big">${km(r.distM || 0)}</div><span class="muted small">km</span></div><div><div class="hy-big">${T.fmtDur(r.movingSec || 0)}</div><span class="muted small">moving</span></div><div><div class="hy-big">${r.distM ? T.fmtPace(r.movingSec / 60 / (r.distM / 1000)) : '–'}</div><span class="muted small">pace /km</span></div></div>
    ${r.points.length > 1 ? mapSvg([r.points], { circles: zones.map(Z.shownCircle), id: 'hyMap' }) + '<span class="muted small">Your full route. Grey circles are your privacy zones: on anything you share, the route stops before them.</span>' : ''}
    ${r.trophies?.length ? `<div id="hyTrophies">${r.trophies.map(t => `<span class="hy-tag" style="margin-right:4px">${t.icon} ${esc(t.text)}</span>`).join('')}</div>` : ''}
    ${r.effort ? `<div class="hy-row" id="hyEffort"><span>Effort score</span><b>${r.effort.score} <span class="muted small">from ${esc(r.effort.from)}</span></b></div>` : ''}
    ${r.elev ? `<div class="hy-row"><span>Climb</span><b>${r.elev.gain} m up · ${r.elev.loss} m down</b></div>` : ''}${r.gapPace ? `<div class="hy-row"><span>Grade-adjusted pace</span><b>${T.fmtPace(r.gapPace)} /km</b></div>` : ''}
    ${r.hrAvg ? `<div class="hy-row"><span>Average heart rate</span><b>${r.hrAvg}</b></div>` : ''}
    ${r.splits?.length ? `<div id="hySplits"><span class="eyebrow">Splits</span>${r.splits.map(s => `<div class="hy-row"><span>${s.partial ? `${(s.m / 1000).toFixed(2)} km` : `Km ${s.n}`}</span><span>${T.fmtPace(s.secs / 60 / (s.m / 1000))} /km${s.elev != null ? ` · ${s.elev >= 0 ? '+' : ''}${s.elev} m` : ''}</span></div>`).join('')}</div>` : ''}
    ${best.length ? `<div id="hyBest"><span class="eyebrow">Best efforts in this run</span>${best.map(([n, v]) => `<div class="hy-row"><span>${esc(n)}</span><b>${T.fmtDur(v)}</b></div>`).join('')}</div>` : ''}
    ${a && (pz || (r.hrAvg && mx)) ? `<div id="hyZones"><span class="eyebrow">Time in zones</span>${(() => { if (r.hrAvg && mx) { const z = T.hrZones(mx), t = T.timeInZones(a, z, p => p.hr); return z.map((x, i) => `<div class="hy-row"><span>Heart rate ${x.lo}–${x.hi}</span><span>${T.fmtDur(t[i])}</span></div>`).join(''); } const t = T.timeInPaceZones(a, pz); return pz.map((x, i) => `<div class="hy-row"><span>${esc(x.name)} (${T.fmtPace(x.fastest)}–${T.fmtPace(x.slowest)})</span><span>${T.fmtDur(t[i])}</span></div>`).join(''); })()}</div>` : ''}
    ${mr && mr.runs.length ? `<div id="hyMatched"><span class="eyebrow">Same route</span><p class="small" style="margin:0">${mr.rank === 1 ? 'Your fastest' : `Number ${mr.rank}`} of ${mr.of} runs on this route. Best: ${T.fmtDur(mr.best.movingSec)} on ${new Date(mr.best.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}.</p></div>` : ''}
    ${segs.length ? `<div><span class="eyebrow">Segments on this run</span>${segs.map(({ s, m }) => `<div class="hy-row"><span>${esc(s.name)}</span><span>${T.fmtDur(m.secs)} · ${G.effortsOn(s, all).findIndex(e => e.runId === r.id) + 1} of ${G.effortsOn(s, all).length}</span></div>`).join('')}</div>` : ''}
    ${r.id === freshRun ? '<button type="button" class="cta" id="hyWellDone">Continue</button>' : ''}
    <details id="hyRunMore"${r.id === freshRun ? '' : ' open'}><summary>Photo, shoes, sharing</summary>
    <div class="stack"><span class="eyebrow">Photos</span><div class="row" style="gap:6px;flex-wrap:wrap">${(r.photos || []).filter(p => /^(data:image\/|blob:)/.test(String(p))).map(p => `<img src="${esc(p)}" alt="Run photo" style="width:96px;height:96px;object-fit:cover;border-radius:8px">`).join('')}</div>
      ${(r.photos || []).length < 3 ? '<label class="ghost" style="display:inline-block;padding:8px 12px">Add a photo<input type="file" accept="image/*" id="hyPhoto" hidden></label>' : ''}<span class="muted small">Photos stay on this phone.</span></div>
    <details id="hyShare"><summary>What others would see if you shared this</summary>
      <p class="small">${km(share.stats.distM || 0)} km · ${T.fmtDur(share.stats.movingSec || 0)} · splits${share.map && (r.shareMap || PRIV().shareMap) ? ' · map with your privacy zones shaded' : '. No map (maps are off unless you turn them on in Privacy).'}</p>
      ${share.map && (r.shareMap || PRIV().shareMap) ? mapSvg(share.map.pieces, { circles: share.map.circles, fades: share.map.fades, id: 'hyShareMap' }) : ''}
      ${!Z.canShareLocation(S().profile) ? '<p class="muted small">Location is never shared for under-18s.</p>' : ''}
      <p class="muted small">${SO.socialOn(S()) ? '' : 'Sharing with other people needs QK\'s server, which isn\'t switched on yet. For now this run is only on your phone.'}</p></details>
    <label class="field">Shoes${gearSelect('hyRunGear').replace(`value="${esc(r.gearId)}"`, `value="${esc(r.gearId)}" selected`)}</label>
    <button type="button" class="linkbtn" id="hyDeleteRun">Delete this run</button></details></div>`;
}

/* ---------- Progress: running PRs + strength PRs + body ---------- */
const LIFTS = [['squat', 'Back squat'], ['benchPress', 'Bench press'], ['deadlift', 'Deadlift'], ['press', 'Overhead press'], ['pullUp', 'Pull-up']];
function dailyLoads(days = 120) {
  const out = {}; for (const l of S().loads || []) { const k = localDay(l.at); out[k] = (out[k] || 0) + sessionLoad(l); } return out;
}
function progressHtml() {
  const rs = RUNS(), best = {}; for (const e of T.EFFORTS) { const r = rs.filter(x => x.best?.[e.id] > 0).sort((a, b) => a.best[e.id] - b.best[e.id])[0]; if (r) best[e.id] = r; }
  const lifts = LIFTS.map(([id, n]) => { const b = bestsFor(S().sessions || [], id).bestE1; return b ? [n, Math.round(e1rm(b.kg, b.reps) * 2) / 2, b] : null; }).filter(Boolean);
  const wts = allWeights(S()).sort((a, b) => a.at - b.at), waist = (S().scans || []).filter(s => s.waistCm > 0);
  const ff = T.fitnessFreshness(dailyLoads(), { days: 90 }), last = ff[ff.length - 1];
  const goal = S().runWeekGoal || { km: 15 }, wp = T.weeklyProgress(goal, rs), ch = T.monthChallenges(rs), yr = T.yearInReview(rs), gear = T.gearMileage(GEAR(), rs);
  return `<div class="card stack" id="hyProgress"><b>Running</b>${T.EFFORTS.map(e => `<div class="hy-row"><span>${esc(e.name)}</span><b>${best[e.id] ? `${T.fmtDur(best[e.id].best[e.id])} <span class="muted small">${new Date(best[e.id].at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' })}</span>` : '<span class="muted small">–</span>'}</b></div>`).join('')}
    <b>Strength (estimated 1-rep max)</b>${lifts.length ? lifts.map(([n, kg]) => `<div class="hy-row"><span>${esc(n)}</span><b>${kg} kg</b></div>`).join('') : '<span class="muted small">Log sets of the big lifts and your bests appear here.</span>'}
    <b>Body</b>${wts.length ? `<div class="hy-row"><span>Weight</span><b>${wts[wts.length - 1].kg} kg${wts.length > 1 ? ` <span class="muted small">from ${wts[0].kg}</span>` : ''}</b></div>` : ''}${waist.length ? `<div class="hy-row"><span>Waist</span><b>${waist[waist.length - 1].waistCm} cm</b></div>` : ''}${!wts.length && !waist.length ? '<span class="muted small">Weigh-ins and tape measurements appear here.</span>' : ''}</div>
  <div class="card stack" id="hyFF"><b>Fitness and freshness</b>${lineChart([{ name: 'Fitness (6-week average)', c: '#4aa3ff', v: ff.map(x => x.fitness) }, { name: 'Fatigue (1-week average)', c: '#ff6a3d', v: ff.map(x => x.fatigue) }, { name: 'Form', c: '#888', v: ff.map(x => x.form) }], { labels: ['fitness', 'fatigue', 'form'] })}
    <p class="small" style="margin:0">${esc(T.formWords(last))}</p><p class="muted small" style="margin:0">An estimate from your effort ratings (effort × minutes) for runs and gym sessions. It describes your training load. It does not predict injury or measure health.</p></div>
  <div class="card stack" id="hyWeekGoal"><b>This week</b><div class="hy-bar"><i style="width:${wp.pct}%"></i></div><span class="small">${wp.have} of ${wp.target} ${wp.kind === 'km' ? 'km' : wp.kind === 'mins' ? 'minutes' : 'runs'}${wp.done ? ': done ✓' : ''}</span>
    <div class="row" style="gap:6px"><label class="field" style="flex:1">Weekly goal (km)<input id="hyGoalKm" type="number" inputmode="decimal" value="${goal.km || ''}"></label><button type="button" class="ghost" id="hyGoalSave">Save</button></div></div>
  <div class="card stack" id="hyChallenges"><b>Monthly challenges</b>${ch.map(c => `<div class="stack" style="gap:2px"><span class="small">${c.done ? c.badge + ' ' : ''}<b>${esc(c.name)}</b>: ${c.have} of ${c.target}${c.kind === 'mins' ? ' min' : c.kind === 'km' ? ' km' : ' days'}</span><div class="hy-bar"><i style="width:${Math.min(100, Math.round(c.have / c.target * 100))}%"></i></div></div>`).join('')}</div>
  <div class="card stack" id="hyGear"><b>Shoes</b>${gear.map(g => `<div class="hy-row"><span>${esc(g.name)}${g.note ? `<br><span class="muted small">${esc(g.note)}</span>` : ''}</span><b>${g.km} km</b></div>`).join('') || '<span class="muted small">Add your running shoes to track their distance.</span>'}
    <div class="row" style="gap:6px"><input id="hyGearName" type="text" placeholder="e.g. Blue trainers" maxlength="40" aria-label="Shoe name" style="flex:1"><button type="button" class="ghost" id="hyGearAdd">Add</button></div></div>
  ${yr ? `<div class="card stack" id="hyYear"><b>Your ${yr.year} in running</b><span class="small">${yr.runs} runs · ${yr.km} km · ${yr.hours} hours · ${yr.days} days out running · longest ${yr.longestKm} km${yr.climbM ? ` · ${yr.climbM} m climbed` : ''}</span><span class="muted small">Biggest month: ${new Date(2000, yr.topMonth, 1).toLocaleString('en-GB', { month: 'long' })}</span></div>` : ''}`;
}

/* ---------- Segments, routes, heatmap ---------- */
function segmentsHtml() {
  const all = RUNS().map(withPts).filter(r => r.points.length > 1), list = SEGS();
  const r = segDraft && all.find(x => x.id === segDraft.runId);
  return `<div class="card stack" id="hySegments"><b>Your segments</b><span class="muted small">A segment is a stretch of road you run often. Each run that passes along it is timed and ranked against your own efforts.</span>
    ${list.map(s => { const eff = G.effortsOn(s, all), hg = G.homeGround(eff); return `<details class="stack"><summary><b>${esc(s.name)}</b> · ${(s.distM / 1000).toFixed(2)} km · ${eff.length} effort${eff.length === 1 ? '' : 's'}${hg.holder ? ' · 🏠 Home Ground' : ''}</summary>
      ${eff.slice(0, 10).map(e => `<div class="hy-row"><span>${e.rank}. ${new Date(e.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><b>${T.fmtDur(e.secs)}</b></div>`).join('')}
      <p class="muted small">${esc(hg.text)} Home Ground goes to whoever has run a segment most often in 90 days.${SO.socialOn(S()) ? '' : ' Leaderboards with other people need QK\'s server, which isn\'t switched on yet.'}</p><button type="button" class="linkbtn" data-hysegdel="${esc(s.id)}">Delete segment</button></details>`; }).join('') || '<span class="muted small">No segments yet.</span>'}
    ${all.length ? (r ? `<div class="stack" id="hySegDraft"><b>New segment from ${esc(r.title)}</b>${mapSvg([r.points.slice(segDraft.a, segDraft.b + 1)], {})}
      <label class="field">Start<input type="range" id="hySegA" min="0" max="${r.points.length - 1}" value="${segDraft.a}"></label><label class="field">End<input type="range" id="hySegB" min="0" max="${r.points.length - 1}" value="${segDraft.b}"></label>
      <label class="field">Name<input id="hySegName" type="text" maxlength="40" value="${esc(segDraft.name || '')}" placeholder="e.g. Corniche straight"></label><button type="button" class="cta" id="hySegSave">Save segment</button></div>`
      : `<label class="field">Make a segment from a run<select id="hySegRun"><option value="">Choose a run</option>${all.map(x => `<option value="${esc(x.id)}">${esc(x.title)} · ${new Date(x.at).toLocaleDateString('en-GB')}</option>`).join('')}</select></label>`) : ''}</div>`;
}
function routesHtml() {
  const all = RUNS().map(withPts).filter(r => r.points.length > 1), sug = G.suggestRoutes(all, null), saved = S().runRoutes || [];
  return `<div class="card stack" id="hyRoutes"><b>Route builder</b><span class="muted small">Tap the map to add points; your own heatmap is behind it. The route is straight lines between your points, so check it on the ground.</span>
    ${mapSvg(routeDraft.length ? [routeDraft] : [], { heat: Z.personalHeat(all), id: 'hyRouteMap', tap: true })}
    <span class="small" id="hyRouteDist">${routeDraft.length > 1 ? `${(G.routeDistance(routeDraft) / 1000).toFixed(2)} km` : 'Add at least two points.'}</span>
    <div class="row" style="gap:6px"><button type="button" class="ghost" id="hyRouteUndo">Undo</button><button type="button" class="ghost" id="hyRouteClear">Clear</button><button type="button" class="cta" id="hyRouteSave">Save route</button></div>
    <b>Your most-run routes</b>${sug.map(s => `<div class="hy-row"><span>${(s.distM / 1000).toFixed(1)} km · run ${s.count} time${s.count === 1 ? '' : 's'}</span><button type="button" class="linkbtn" data-hyroute="${esc(s.runId)}">Use</button></div>`).join('') || '<span class="muted small">Record a few runs and your favourites show up here.</span>'}
    ${saved.length ? `<b>Saved routes</b>${saved.map(x => `<div class="hy-row"><span>${esc(x.name)}</span><span>${(x.distM / 1000).toFixed(2)} km</span></div>`).join('')}` : ''}</div>`;
}
function heatHtml() {
  const all = RUNS().map(withPts).filter(r => r.points.length > 1), heat = Z.personalHeat(all);
  return `<div class="card stack" id="hyHeat"><b>Your heatmap</b><span class="muted small">Every run you have recorded, on one map. Brighter squares are where you run most. Only you can see this.</span>
    ${mapSvg([], { heat, circles: PRIV().zones.map(Z.shownCircle), id: 'hyHeatMap' })}
    <button type="button" class="ghost" id="hyHeatShare" ${heat.size ? '' : 'disabled'}>Make a share image</button><span class="muted small">The share image leaves out everything inside your privacy zones.</span>
    <b>Community heatmap</b><span class="muted small">${SO.socialOn(S()) ? (PRIV().heatOptIn ? 'You are in. Only squares run by 3 or more people are shown; no single person\'s runs can be picked out.' : 'Off for you. Turn it on in Privacy.') : 'Needs QK\'s server, which isn\'t switched on yet. When it is, it is opt-in, adults only, built from shared runs with privacy zones already removed, and a square shows only when 3 or more people have run there.'}</span></div>`;
}

/* ---------- Social ---------- */
function socialHtml() {
  const on = SO.socialOn(S()), f = SO.feed(S()).slice(0, 20), s = S().runSocial || {}, live = SO.beaconLive(S());
  return `<div class="card stack" id="hySocial"><b>Feed</b><span class="muted small">${on ? 'You, the people you follow and your club.' : 'Just you for now. Following, clubs and comments from others need QK\'s server, which isn\'t switched on yet.'}</span>
    ${f.map(r => `<div class="stack" style="gap:2px;border-top:1px solid var(--line);padding-top:6px"><span class="small"><b>${esc(r.who)}</b> · ${esc(r.title)} · ${km(r.distM || 0)} km</span>
      <div class="row" style="gap:8px"><button type="button" class="linkbtn" data-hykudos="${esc(r.id)}">👏 ${r.kudos}</button><span class="muted small">${r.comments.length} comment${r.comments.length === 1 ? '' : 's'}</span></div>
      ${r.comments.map(c => `<span class="small">${esc(c.text)}</span>`).join('')}<div class="row" style="gap:6px"><input type="text" maxlength="500" placeholder="Add a comment" data-hycomment="${esc(r.id)}" aria-label="Comment" style="flex:1"><button type="button" class="ghost" data-hycommentgo="${esc(r.id)}">Post</button></div></div>`).join('') || '<span class="muted small">Your runs will show here.</span>'}</div>
  <div class="card stack" id="hyClubs"><b>Clubs</b>${SO.CLUBS.map(c => `<div class="hy-row"><span>${esc(c.name)}<br><span class="muted small">${esc(c.sub)}</span></span><button type="button" class="ghost" data-hyclub="${c.id}" ${on ? '' : 'disabled'}>${(s.clubs || []).includes(c.id) ? 'Leave' : 'Join'}</button></div>`).join('')}${on ? '' : '<span class="muted small">Clubs open when QK\'s server is on.</span>'}</div>
  <div class="card stack" id="hyBeacon"><b>Safety: share my live location</b><span class="small">While you run, up to 3 people you choose can see where you are. It stops by itself at the time you set, and you can stop it any time.</span>
    ${!Z.canShareLocation(S().profile) ? '<span class="muted small">Not available under 18, or until your age is in your profile.</span>' : live ? `<span class="small"><b>On</b> until ${new Date(s.beacon.expiresAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} for ${esc(s.beacon.contacts.join(', '))}.</span><button type="button" class="cta" id="hyBeaconStop">Stop sharing now</button>`
      : `<label class="field">Contacts (names or phone numbers, comma between)<input id="hyBeaconWho" type="text" maxlength="200"></label><label class="field">For<select id="hyBeaconMins"><option value="60">1 hour</option><option value="90" selected>1½ hours</option><option value="120">2 hours</option><option value="240">4 hours</option></select></label>
      <button type="button" class="ghost" id="hyBeaconStart" ${on ? '' : 'disabled'}>Start sharing</button>${on ? '' : '<span class="muted small">Needs QK\'s server, which isn\'t switched on yet.</span>'}`}</div>
  <div class="card stack"><b>Blocked and reported</b><span class="muted small">${(s.blocked || []).length} blocked. Long-press a name in the feed to block or report (when others appear).</span></div>`;
}

/* ---------- Privacy ---------- */
function privacyHtml() {
  const P = PRIV(), adult = Z.canShareLocation(S().profile), on = cloudOn();
  return `<div class="card stack" id="hyPrivacy"><b>Run privacy</b>
    <ul class="small" style="margin:0;padding-left:18px"><li>Every run is private: it stays on this phone.</li><li>If you share a run, others see the distance, time and splits. A map is only included if you turn maps on below.</li><li>On a shared map, your privacy zones are drawn as soft grey circles that are not centred on your home, and the route stops before each circle. Nothing inside is shared.</li><li>${adult ? 'You are 18 or over, so you can choose to share maps.' : 'Under 18 (or no age in your profile): your location is never shared, and your runs are never in the community heatmap.'}</li><li>There is no public map of everyone's runs.</li></ul>
    <label class="tool-toggle"><input type="checkbox" id="hyShareMap" ${P.shareMap ? 'checked' : ''} ${adult ? '' : 'disabled'}><span>Include a map when I share a run (privacy zones applied)</span></label>
    <label class="tool-toggle"><input type="checkbox" id="hyHeatOpt" ${P.heatOptIn ? 'checked' : ''} ${adult && on ? '' : 'disabled'}><span>Add my shared runs to the community heatmap (squares only, 3+ people)</span></label>
    <b>Privacy zones</b><span class="muted small">Around home, work or anywhere you start from. The circle stays in the same place every time, so it can't be worked out by comparing runs.</span>
    ${P.zones.map(z => `<div class="stack" style="gap:2px;border-top:1px solid var(--line);padding-top:6px"><span class="small"><b>${esc(z.label)}</b> · ${z.radiusM} m</span><input type="range" min="${Z.ZONE.MIN_M}" max="${Z.ZONE.MAX_M}" step="50" value="${z.radiusM}" data-hyzone="${esc(z.id)}" aria-label="Zone size for ${esc(z.label)}"><button type="button" class="linkbtn" data-hyzonedel="${esc(z.id)}">Remove</button></div>`).join('') || '<span class="muted small">No zones yet. Your first recorded run adds one where it starts.</span>'}
    ${RUNS().some(r => r.trk) ? '<button type="button" class="ghost" id="hyZoneAdd">Add a zone where my last run started</button>' : ''}
    <button type="button" class="linkbtn" id="hyWipeLoc">Delete all my route data (keeps distance and times)</button>
    <p class="muted small" style="margin:0">Draft wording, to be checked by compliance before release.</p></div>`;
}

/* ---------- Events ---------- */
async function photoFrom(file) {
  const img = await createImageBitmap(file), s = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.7);
}
function heatImage() {
  const all = RUNS().map(withPts).filter(r => r.points.length > 1), zones = PRIV().zones, heat = Z.shareableHeat(Z.personalHeat(all), zones);
  const c = document.createElement('canvas'); c.width = c.height = 1080; const g = c.getContext('2d'); g.fillStyle = '#101418'; g.fillRect(0, 0, 1080, 1080);
  const pts = [...heat.keys()].map(Z.cellCentre); if (!pts.length) return null;
  const lat0 = pts.reduce((a, p) => a + p.lat, 0) / pts.length, kx = Math.cos(lat0 * Math.PI / 180), xs = pts.map(p => p.lng * kx), ys = pts.map(p => p.lat);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), sc = 940 / Math.max(1e-6, Math.max(...xs) - x0, Math.max(...ys) - y0), max = Math.max(...heat.values()), cs = Math.max(3, Z.HEAT.CELL_DEG * sc);
  for (const [k, n] of heat) { const p = Z.cellCentre(k); g.fillStyle = `rgba(255,106,61,${0.25 + 0.75 * n / max})`; g.fillRect(70 + (p.lng * kx - x0) * sc - cs / 2, 1010 - (p.lat - y0) * sc - cs / 2, cs, cs); }
  for (const z of zones.map(Z.shownCircle)) { g.fillStyle = 'rgba(140,140,160,.3)'; g.beginPath(); g.arc(70 + (z.lng * kx - x0) * sc, 1010 - (z.lat - y0) * sc, z.r / 111195 * sc, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; g.font = '600 40px system-ui'; g.fillText(`My runs · ${all.length} runs · ${Math.round(all.reduce((a, r) => a + r.distM, 0) / 1000)} km`, 60, 70);
  return c;
}
document.addEventListener('click', async e => {
  const t = e.target, id = t.id, h = HY();
  // Her choice on today's offered change (the Hybrid screen and Training's hybrid card), for today only.
  const ho = t.closest?.('[data-hyoffer]');
  if (ho && h) { const o = currentWeek()?.offer; if (!o) return; const c = ho.dataset.hyoffer; choose(S(), H.isoDate(Date.now()), o.reason, c === 'undo' ? null : c); ctx.persist();
    ctx.toast(c === 'accept' ? 'Changed for today. Your plan is the same from tomorrow.' : c === 'keep' ? 'Keeping your plan today.' : 'Back to the offer.'); try { ctx.onChange?.(); } catch { /* optional */ } return renderHybrid(); }
  const rr = t.closest?.('[data-rr][data-rrat="hy"]');
  if (rr && h) { const a = realignTap(S(), rr.dataset.rr, H.isoDate(Date.now()), rr.dataset.since || null, tripForm(rr)); if (!a) return;
    if (a.keep) return ctx.toast(a.say); // dates that make no sense: the card stays as typed
    askUnwell = a.ask || false;
    if (a.go) return ctx.go(a.go);
    if (a.saved) { ctx.persist(); try { ctx.onChange?.(); } catch { /* optional */ } }
    renderHybrid(); if (a.stop) return ctx.stop?.(a.stop); return a.say ? ctx.toast(a.say) : undefined; }
  if (t.closest?.('[data-hyreh="open"]')) { ctx.go('hybrid'); return renderHybrid('rehearsal'); }
  const v = t.closest('[data-hyview]'); if (v && document.getElementById('hybrid')?.contains(v)) { if (v.dataset.hyview !== 'record' || !rec) openRun = null; freshRun = null; return renderHybrid(v.dataset.hyview); }
  if (id === 'hyDidRun') { byHand = true; ctx.go('hybrid'); return renderHybrid('record'); } // Training: today's run, already done
  if (!document.getElementById('hybrid')?.contains(t)) return;
  if (REH.onClick(t)) return;
  const side = t.closest('[data-hyside]'); if (side) { const d = readSetupInto(draft()); d.side.kind = side.dataset.hyside; if (d.side.kind === 'sport') d.side.sport ||= SPORTS[0].id; else { d.side.goal ||= 'general'; d.side.days ||= 2; } return drawSetupWith(d); }
  const pr = t.closest('[data-hyprac]'); if (pr) { const d = draft(); const i = +pr.dataset.hyprac, P = (d.side.practiceDays ||= []); d.side.practiceDays = P.includes(i) ? P.filter(x => x !== i) : [...P, i].sort(); return drawSetupWith(d); }
  const hc = t.closest('[data-hychoice]');
  if (hc && saveConflict) { const c = saveConflict.choices[+hc.dataset.hychoice]; if (!c) return; saveConflict = null; S().hybridDraft = c.draft; return trySave(c.draft); }
  if (id === 'hySave') return trySave(readSetupInto(draft()));
  if (id === 'hyEdit') { S().hybridDraft = structuredClone(h); return drawSetupWith(S().hybridDraft); }
  if (id === 'hyRecStart') { const stop = runStop(guardNow()); if (stop) { ctx.toast(stop); return renderHybrid(); } S().runGearDefault = $('#hyRecGear')?.value || ''; return startRec(); }
  if (id === 'hyLostKeep' && unfinished) { rec = { r: T.recorder(), seg: 0, bg: true, next: 0, gear: S().runGearDefault || '', startedAt: unfinished[0].t }; for (const p of unfinished) take(p, !!rec.last && (rec.last.seg || 0) !== (p.seg || 0), true); unfinished = null; rec.done = { distM: rec.state.distM, movingSec: rec.state.movingSec }; return renderHybrid('record'); }
  if (id === 'hyLostDrop') { unfinished = null; bgGeo()?.clear().catch(() => {}); return renderHybrid('record'); }
  if (id === 'hyRecPause' && rec?.bg) { const R = rec, to = !R.manualPause; R.manualPause = to; bgGeo()?.mark({ paused: to }).catch(() => {}); pull(); ctx.say(to ? 'Paused.' : 'Resumed.'); return renderHybrid(); }
  if (id === 'hyRecPause' && rec) { rec.manualPause = !rec.manualPause; if (!rec.manualPause) { rec.resumeNext = true; rec.seg++; } ctx.say(rec.manualPause ? 'Paused.' : 'Resumed.'); return renderHybrid(); }
  if (id === 'hyRecStop' && rec?.bg && !rec.stopped) { const R = rec; R.stopped = true; await bgGeo()?.stop().catch(() => {}); await R.pulling; await pull(); if (rec !== R) return; }
  if (id === 'hyRecStop' && rec) { stopWatch(); const st = rec.state || { distM: 0, movingSec: 0 }; rec.done = { distM: st.distM, movingSec: st.movingSec }; ctx.say(`Run finished. ${km(st.distM)} kilometres.`); return renderHybrid(); }
  if (id === 'hyRecDiscard') { if (rec?.bg) bgGeo()?.clear().catch(() => {}); rec = null; return renderHybrid('record'); }
  if (id === 'hyRecSave' && rec) { const run = saveRun(rec.r.points, { title: $('#hyRunName').value, rpe: +$('#hyRpe').value, gearId: rec.gear }); if (rec.bg) bgGeo()?.clear().catch(() => {}); rec = null; openRun = run.id; return renderHybrid('run'); }
  if (id === 'hyWellDone') { freshRun = null; openRun = null; view = 'week'; return ctx.go('train'); }
  if (id === 'hyManual') { byHand = true; return renderHybrid('record'); }
  if (id === 'hyHandBack') { byHand = false; return renderHybrid('record'); }
  if (id === 'hyHandSave') { const got = handRun($('#hyHandKm').value, $('#hyHandMin').value); if (!got) { $('#hyHandErr').hidden = false; return; }
    const run = saveRun([], { title: 'Run', rpe: +$('#hyHandRpe').value, source: 'manual', extra: { ...got, elapsedSec: got.movingSec } }); byHand = false; openRun = run.id; try { ctx.onChange?.(); } catch { /* optional */ } return renderHybrid('run'); }
  if (id === 'hyHealthImport') { const ws = await readOutsideWorkouts(60); if (!ws) return ctx.toast('Apple Health did not allow reading workouts. Turn it on in Settings → Health.');
    let n = 0; for (const w of ws.filter(x => x.activity === 'running' && !x.mine)) { const rid = `hk${Math.round(w.start)}`; if (RUNS().some(r => r.id === rid)) continue; RUNS().push({ id: rid, at: w.start, title: `Run from ${w.sourceName || 'Apple Health'}`, source: 'health', distM: Math.round((w.km || 0) * 1000), movingSec: Math.round(w.mins * 60), elapsedSec: Math.round(w.mins * 60), private: true, photos: [] }); n++; }
    ctx.persist(); ctx.toast(n ? `${n} run${n === 1 ? '' : 's'} imported.` : 'No new runs in Apple Health.'); return renderHybrid('runs'); }
  const hr = t.closest('[data-hyrun]'); if (hr) { openRun = hr.dataset.hyrun; return renderHybrid('run'); }
  if (id === 'hyDeleteRun' && confirm('Delete this run? This cannot be undone.')) { runDelete(S(), openRun); openRun = null; ctx.persist(); return renderHybrid('runs'); }
  if (id === 'hyPaceYes' || id === 'hyPaceNo') { const o = paceOffer(S()), R = (S().run ||= { test: null, plan: null, done: {}, log: [] }); if (o) { S().run = id === 'hyPaceYes' ? acceptPaceOffer(R, o) : declinePaceOffer(R); ctx.persist(); ctx.toast(id === 'hyPaceYes' ? 'Paces updated from your run. Undo it in Running.' : 'Paces kept. No new suggestion for 3 weeks.'); } return renderHybrid(); }
  if (id === 'hyGoalSave') { const k = +$('#hyGoalKm').value; if (k > 0) S().runWeekGoal = { km: k }; ctx.persist(); return renderHybrid(); }
  if (id === 'hyGearAdd') { const n = $('#hyGearName').value.trim(); if (!n) return; GEAR().push({ id: `g${Date.now().toString(36)}`, name: n.slice(0, 40), startKm: 0 }); ctx.persist(); return renderHybrid(); }
  if (id === 'hySegSave' && segDraft) { const r = withPts(RUNS().find(x => x.id === segDraft.runId)); const s = G.makeSegment(r, segDraft.a, segDraft.b, $('#hySegName').value.trim() || 'My segment'); if (!s) return ctx.toast('Make the segment at least 200 m long.'); const { pts, ...rest } = s; SEGS().push({ ...rest, pts: pts.map(p => ({ lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) })) }); segDraft = null; ctx.persist(); return renderHybrid(); }
  const sd = t.closest('[data-hysegdel]'); if (sd) { S().runSegments = SEGS().filter(s => s.id !== sd.dataset.hysegdel); ctx.persist(); return renderHybrid(); }
  if (t.closest('#hyRouteMap') && mapSvg.last) { const svg = t.closest('svg'), b = svg.getBoundingClientRect(), L = mapSvg.last, x = (e.clientX - b.left) * 340 / b.width, y = (e.clientY - b.top) * 220 / b.height;
    const p = routeDraft.length || RUNS().some(r => r.trk) ? { lat: L.y0 + (L.h - L.pad - y) / L.sc, lng: (L.x0 + (x - L.pad) / L.sc) / L.kx } : null;
    if (p) { routeDraft.push(p); return renderHybrid(); } return ctx.toast('Record a run first, so the map knows where you are.'); }
  if (id === 'hyRouteUndo') { routeDraft.pop(); return renderHybrid(); }
  if (id === 'hyRouteClear') { routeDraft = []; return renderHybrid(); }
  if (id === 'hyRouteSave' && routeDraft.length > 1) { (S().runRoutes ||= []).push({ id: `rt${Date.now().toString(36)}`, name: `Route ${(S().runRoutes.length || 0) + 1}`, wps: routeDraft.map(p => ({ lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) })), distM: G.routeDistance(routeDraft) }); routeDraft = []; ctx.persist(); ctx.toast('Route saved.'); return renderHybrid(); }
  const ur = t.closest('[data-hyroute]'); if (ur) { const s = G.suggestRoutes(RUNS().map(withPts).filter(r => r.points.length > 1), null).find(x => x.runId === ur.dataset.hyroute); if (s) routeDraft = s.wps.slice(); return renderHybrid(); }
  if (id === 'hyHeatShare') { const c = heatImage(); if (!c) return; c.toBlob(async b => { const f = new File([b], 'my-runs.png', { type: 'image/png' }); try { if (navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f], title: 'My runs' }); } catch { return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-runs.png'; a.click(); }); return; }
  const kd = t.closest('[data-hykudos]'); if (kd) { SO.giveKudos(S(), kd.dataset.hykudos); ctx.persist(); return renderHybrid(); }
  const cg = t.closest('[data-hycommentgo]'); if (cg) { const inp = document.querySelector(`[data-hycomment="${CSS.escape(cg.dataset.hycommentgo)}"]`); if (SO.addComment(S(), cg.dataset.hycommentgo, inp?.value)) { ctx.persist(); renderHybrid(); } return; }
  const cl = t.closest('[data-hyclub]'); if (cl) { const s = S().runSocial || {}; (s.clubs || []).includes(cl.dataset.hyclub) ? SO.leaveClub(S(), cl.dataset.hyclub) : SO.joinClub(S(), cl.dataset.hyclub); ctx.persist(); return renderHybrid(); }
  if (id === 'hyBeaconStart') { const b = SO.startBeacon(S(), { contacts: $('#hyBeaconWho').value.split(','), minutes: +$('#hyBeaconMins').value }); if (b.error) return ctx.toast(b.error); ctx.persist(); return renderHybrid(); }
  if (id === 'hyBeaconStop') { SO.stopBeacon(S()); ctx.persist(); ctx.toast('Live location sharing stopped.'); return renderHybrid(); }
  if (id === 'hyZoneAdd') { const last = [...RUNS()].filter(r => r.trk).sort((a, b) => b.at - a.at)[0]; const p = unpack(last.trk)[0]; PRIV().zones.push(Z.makeZone(p, { label: `Start of ${last.title}` })); ctx.persist(); return renderHybrid(); }
  const zd = t.closest('[data-hyzonedel]'); if (zd && confirm('Remove this privacy zone?')) { PRIV().zones = PRIV().zones.filter(z => z.id !== zd.dataset.hyzonedel); ctx.persist(); return renderHybrid(); }
  if (id === 'hyWipeLoc' && confirm('Delete the route of every run? Distances, times and splits are kept. This cannot be undone.')) { for (const r of RUNS()) delete r.trk; S().runSegments = []; ctx.persist(); ctx.toast('Route data deleted.'); return renderHybrid(); }
});
document.addEventListener('change', async e => {
  const t = e.target; if (!document.getElementById('hybrid')?.contains(t)) return;
  if (t.id === 'hyShareMap') { PRIV().shareMap = t.checked && Z.canShareLocation(S().profile); ctx.persist(); return; }
  if (t.id === 'hyHeatOpt') { PRIV().heatOptIn = t.checked; ctx.persist(); return; }
  if (t.dataset.hyzone) { const z = PRIV().zones.find(x => x.id === t.dataset.hyzone); if (z) Object.assign(z, Z.resizeZone(z, +t.value)); ctx.persist(); return renderHybrid(); }
  if (t.id === 'hySegRun' && t.value) { const r = withPts(RUNS().find(x => x.id === t.value)); segDraft = { runId: r.id, a: Math.floor(r.points.length * 0.25), b: Math.floor(r.points.length * 0.6) }; return renderHybrid(); }
  if ((t.id === 'hySegA' || t.id === 'hySegB') && segDraft) { segDraft[t.id === 'hySegA' ? 'a' : 'b'] = +t.value; segDraft.name = $('#hySegName')?.value || ''; if (segDraft.a > segDraft.b) [segDraft.a, segDraft.b] = [segDraft.b, segDraft.a]; return renderHybrid(); }
  if (t.id === 'hyRunGear') { const r = RUNS().find(x => x.id === openRun); if (r) { r.gearId = t.value; ctx.persist(); } return; }
  if (t.id === 'hyPhoto' && t.files?.[0]) { const r = RUNS().find(x => x.id === openRun); if (!r) return; try { (r.photos ||= []).push(await photoFrom(t.files[0])); r.photos = r.photos.slice(0, 3); ctx.persist(); } catch { ctx.toast('That photo could not be read.'); } return renderHybrid(); }
  if (REH.onChange(t)) return;
  if (['hyRunGoal', 'hyRunDays', 'hyGymGoal', 'hyGymDays', 'hySport', 'hyMatchDay', 'hyPriority'].includes(t.id)) { readSetupInto(draft()); }
});
// The setup form keeps a draft while it is open, so switching Gym/Sport or tapping training days doesn't lose choices.
function draft() { return (S().hybridDraft ||= structuredClone(HY() || { startedAt: Date.now(), run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'general', days: 2, practiceDays: [1, 3], matchDay: 5 }, priority: 'balanced' })); }
// Complete brief, section 4: a setup whose sessions cannot fit the saved weekly preferences (e.g. 5 days, no doubles
// chosen at sign-up, then 4 runs + 3 gym) is never saved as an empty week. The setup stays open with the solver's
// own explanation and one-tap fixes (explainConflict choices); the previous week stays in place until one is chosen.
let saveConflict = null;
// Each button is a whole fix: a choice that still does not fit is joined with the next choice it needs (at most two
// steps, e.g. "Add a day, and allow a double on Tuesday"); session-count choices are kept as they are.
function applyChoice(x, c) {
  const y = structuredClone(x);
  if (c.prefs) y.prefs = { ...(y.prefs || {}), ...c.prefs }; // raw form, as sign-up saves it (hybridWeek normalises; weekPrefs is not idempotent)
  if (c.session?.total) { // fewer sessions: take them from the side that does not come first, keeping one of each
    let over = (y.run.days || 0) + (y.side.kind === 'gym' ? y.side.days || 0 : 0) - c.session.total;
    while (over > 0) { if (y.side.kind === 'gym' && y.priority !== 'gym' && y.side.days > 1) y.side.days--; else if (y.run.days > 1) y.run.days--; else if (y.side.kind === 'gym' && y.side.days > 1) y.side.days--; else break; over--; } }
  return y;
}
function fullFixes(x, choices) {
  const out = [];
  for (const c of choices) {
    const y = applyChoice(x, c), w = weekFor(y);
    if (w.ok) { out.push({ label: c.label, draft: y }); continue; }
    for (const c2 of w.conflict?.choices || []) { const z = applyChoice(y, c2); if (weekFor(z).ok) { out.push({ label: `${c.label}, and ${c2.label.charAt(0).toLowerCase()}${c2.label.slice(1)}`, draft: z }); break; } }
  }
  return out.slice(0, 3);
}
function trySave(x) {
  const asked = x; x = easyIfPaused(S(), x, { current: HY()?.run?.goal || null }); const eased = x !== asked;
  // Half marathon first (29 Dec 2026); someone already on a marathon plan keeps it.
  const half = HY()?.run?.goal !== 'marathon' && halfFirst(x.run?.goal, { weeklyKm: S().run?.plan?.weeklyKm, longest30Km: S().run?.plan?.longestKm });
  if (half) x = { ...x, run: { ...x.run, goal: 'half' } };
  if (x.prefs) { const w = weekFor(x); if (!w.ok && w.conflict) { saveConflict = { draft: x, choices: fullFixes(x, w.conflict.choices || []) }; drawSetupWith(x);
    const box = document.createElement('div'); box.className = 'card stack'; box.id = 'hySaveConflict'; box.setAttribute('role', 'alert');
    box.innerHTML = `<p class="small" style="margin:0"><b>${esc(w.conflict.message)}</b></p>${saveConflict.choices.length ? `<div class="row" style="flex-wrap:wrap;gap:8px">${saveConflict.choices.map((c, i) => `<button type="button" class="mchip" data-hychoice="${i}">${esc(c.label)}</button>`).join('')}</div>` : '<p class="muted small" style="margin:0">Change the run or gym days above.</p>'}`;
    $('#hybridRoot').prepend(box); return; } }
  saveConflict = null; S().hybrid = x; delete S().hybridDraft; S().trainPick = { kind: 'hybrid', at: Date.now() }; ctx.persist(); ctx.toast(eased ? raceWords(S(), !runStop(guardNow())) : half ? `Half marathon first. ${HALF_FIRST_WHY}` : 'Your hybrid week is ready.'); return renderHybrid('week');
}
function readSetupInto(d) {
  if ($('#hyRunGoal')) d.run = { goal: $('#hyRunGoal').value, days: +$('#hyRunDays').value };
  if ($('#hyPriority')) d.priority = $('#hyPriority').value;
  if (d.side.kind === 'sport' && $('#hySport')) { d.side.sport = $('#hySport').value; const m = $('#hyMatchDay').value; d.side.matchDay = m === '' ? null : +m; }
  if (d.side.kind === 'gym' && $('#hyGymGoal')) { d.side.goal = $('#hyGymGoal').value; d.side.days = +$('#hyGymDays').value; }
  d.startedAt ||= Date.now(); return d;
}
function drawSetupWith(d) {
  S().hybridDraft = d; const keep = S().hybrid; ownGoal = keep?.run?.goal || null; S().hybrid = d; let html = setupHtml(); S().hybrid = keep;
  if (!keep) html = html.replace('Change your hybrid week', 'Build your hybrid week').replace('Update my week', 'Make my week');
  view = 'week'; $('#hyTabs').innerHTML = VIEWS.map(([k, l]) => `<button type="button" class="mchip ${k === view ? 'on' : ''}" data-hyview="${k}" aria-pressed="${k === view}">${l}</button>`).join('');
  $('#hybridRoot').innerHTML = html;
}
/** For the browser tests and the Training card. */
export const hybridSummary = () => { const c = currentWeek(); if (!c) return null; const d = c.w.days[todayDow()]; return { today: d.items.map(s => s.title), week: c.w.week }; };
