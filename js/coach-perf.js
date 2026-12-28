// Coach dashboard: alerts, readiness / load / jumps / Combine per client, 6-week trends, and assigning a programme.
// The numbers come from each client's synced profile.perf (js/coachperf.js builds it in the app; js/clean.js re-checks
// it here). With no server (demo), sample clients carry sample numbers and "this phone" carries this device's own.
// Programme assignments: Supabase coach_programs when connected; in the demo, saved on this device and handed to the
// app on the same device through localStorage (same path as diet plan and habit edits).
import * as P from './coachperf.js';
import { LOCAL_ID } from './dash.js';
import * as B from './builder.js';
import { LIB } from './library.js';
import { byId as builtIn } from './programs.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const { DEMO_PROGRAM } = P;                        // demo hand-off to the app on this device: { id, note, at, acceptedAt }
const DEMO_KEY = 'qk_coach_programs';             // demo: { clientId: { id, note, at, acceptedAt } }
const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let ctx; // { state, cloud, toast, render, renderDetail, select }

const perfOf = id => ctx?.state.raw?.profiles.find(p => p.id === id)?.perf || null;
const first = c => esc((c?.name || 'them').split(' ')[0]);

export function initCoachPerf(c) {
  ctx = c; c.state.programs ||= {};
  $('#cdDetail').addEventListener('click', onClick);
  $('#cdDetail').addEventListener('input', onInput);
  $('#cdDetail').addEventListener('change', e => { if (e.target.id === 'apProg') phaseVisible(); });
  $('#cdAlertsList')?.addEventListener('click', e => { const b = e.target.closest('[data-alert]'); if (!b) return; ctx.select(b.dataset.alert); $('#cdDetail').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}

export async function loadPrograms(ids = []) {
  if (!ctx) return;
  const st = ctx.state;
  if (st.demo) {
    st.programs = read(DEMO_KEY) || {};
    const mine = read(DEMO_PROGRAM); // the app on this device writes acceptedAt here when the client starts it
    if (mine && st.programs[LOCAL_ID]?.at === mine.at) st.programs[LOCAL_ID].acceptedAt = mine.acceptedAt || null;
    return;
  }
  st.programs = {};
  for (const r of await ctx.cloud.programs(ids).catch(() => [])) { const a = P.cleanAssign(r); if (a) st.programs[r.client_id] = a; }
}

/** Every client's alerts, most urgent kind first, for the list at the top. */
export function allAlerts(now = Date.now()) {
  const order = { readiness: 0, load: 1, jump: 2, checkin: 3 };
  return (ctx?.state.cards || []).flatMap(c => P.alertsFor(perfOf(c.id), { now }).map(a => ({ ...a, id: c.id, name: c.name })))
    .sort((a, b) => order[a.kind] - order[b.kind] || a.name.localeCompare(b.name));
}
export function renderAlerts() {
  const box = $('#cdAlertsList'); if (!box || !ctx) return;
  const list = allAlerts();
  $('#cdAlertsCount').textContent = list.length ? `${list.length} alert${list.length > 1 ? 's' : ''}` : '';
  box.innerHTML = list.length ? list.map(a => `<button type="button" class="cd-today cd-alert ${a.kind}" data-alert="${esc(a.id)}"><span><b>${esc(a.name)} · ${esc(a.title)}</b><span class="why">${esc(a.why)}</span></span><span class="cd-act">Open ›</span></button>`).join('')
    : '<p class="empty">No alerts. Readiness, training load, jumps and check-ins all look usual for everyone.</p>';
}

/** Chips on the client's row in the list. */
export const perfRowChips = id => P.perfChips(perfOf(id)).map(x => ` · <span class="sc-chip ${x.tone}" data-perfchip="${x.k}">${esc(x.text)}</span>`).join('');

/* ---- small charts (SVG, no library) ---- */
function line(values, { w = 280, h = 56, lo = 0, hi = 100, label = '' } = {}) {
  const pts = values.map((v, i) => (v == null ? null : [values.length > 1 ? i / (values.length - 1) * (w - 8) + 4 : w / 2, h - 4 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo || 1) * (h - 8)]));
  const segs = []; let cur = [];
  for (const p of pts) { if (p) cur.push(p); else if (cur.length) { segs.push(cur); cur = []; } }
  if (cur.length) segs.push(cur);
  return `<svg class="pf-chart" viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="${esc(label)}">${segs.map(s => s.length > 1 ? `<polyline fill="none" stroke="currentColor" stroke-width="2" points="${s.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}"/>` : '').join('')}${pts.filter(Boolean).map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.2" fill="currentColor"/>`).join('')}</svg>`;
}
function bars(rows, { w = 280, h = 64, label = '' } = {}) {
  const max = Math.max(1, ...rows.map(r => r.v || 0)), bw = (w - 8) / rows.length;
  return `<svg class="pf-chart" viewBox="0 0 ${w} ${h + 14}" width="100%" height="${h + 14}" role="img" aria-label="${esc(label)}">${rows.map((r, i) => {
    const bh = (r.v || 0) / max * (h - 6), x = 4 + i * bw;
    return `<rect x="${(x + 3).toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" class="${r.hot ? 'hot' : ''}"/><text x="${(x + bw / 2).toFixed(1)}" y="${h + 11}" text-anchor="middle">${esc(r.t)}</text>`;
  }).join('')}</svg>`;
}

const fmt = n => (Number.isFinite(n) ? Math.round(n).toLocaleString('en-GB') : '–');
const short = d => P.nice(d).replace(/^\w+ /, ''); // "4 Dec"
/** Detail panel: today's readiness and what went into it, alerts, 6-week trends, Combine scores. */
export function perfHTML(c) {
  if (!ctx) return '';
  const pf = perfOf(c.id), now = Date.now();
  if (!pf) return `<div class="cd-food cd-perf"><span class="eyebrow">Readiness, load and jumps</span><p class="muted small" style="margin:0">Nothing yet. These appear once ${first(c)} does a morning check-in, logs a session's effort, or tests a jump in the app.</p></div>`;
  const alerts = P.alertsFor(pf, { now }), t = pf.today;
  // Daily readiness over 6 weeks: one point per calendar day, gaps where there was no check-in.
  const byDay = Object.fromEntries(pf.days.map(x => [x.d, x.r]));
  const keys = []; for (let i = P.DAYS - 1; i >= 0; i--) { const d = new Date(now - i * 864e5); keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); }
  const rd = keys.map(k => byDay[k] ?? null), rdN = rd.filter(v => v != null);
  // build 2, 23 Dec 2026: the chart shows one method only (the latest day's): averages and older best-only days are never drawn as one line.
  const jm = pf.jumps.at(-1)?.m || 'b', jumps = pf.jumps.filter(j => (j.m || 'b') === jm), jOld = pf.jumps.length - jumps.length, jWord = jm === 'a' ? 'average of the day\'s jumps' : 'best jump (older method)', jMin = Math.min(...jumps.map(j => j.cm)), jMax = Math.max(...jumps.map(j => j.cm));
  const combine = pf.combine?.scores?.length ? pf.combine : null;
  return `<div class="cd-food cd-perf"><span class="eyebrow">Readiness, load and jumps</span>
    ${alerts.length ? `<div class="stack" style="gap:4px">${alerts.map(a => `<p class="small pf-alert ${a.kind}" style="margin:0"><b>${esc(a.title)}.</b> ${esc(a.why)}</p>`).join('')}</div>` : '<p class="muted small" style="margin:0">No alerts: everything is in their usual range.</p>'}
    <div class="cd-kv">
      <span>Readiness today</span><span>${t ? `<b>${t.r}</b>/100` : 'No check-in today'}</span>
      ${t ? P.CONTRIBUTORS.map(([k, l]) => `<span>${l} <span class="muted">(1 good … 7 bad)</span></span><span>${t[k] ?? '–'}</span>`).join('') + `<span>Hours slept</span><span>${t.sh ?? '–'}</span>` : ''}
      <span>Training load, last 7 days</span><span>${fmt(pf.load?.week)} points${pf.load?.chronic ? ` · usual ${fmt(pf.load.chronic)}` : ''}</span>
      <span>Change in load <span class="muted">(this week ÷ their usual week)</span></span><span id="cpLoadChange">${pf.load?.acwr != null ? `×${pf.load.acwr.toFixed(2)}${pf.load.acwr > P.RULES.acwr ? ' · above ×' + P.RULES.acwr : ''}` : 'Needs 3 weeks of logged sessions'}</span>
      <span>Latest jump</span><span id="cpJump">${jumps.length ? `${jumps.at(-1).cm.toFixed(1)} cm · ${jWord} (${esc(short(jumps.at(-1).d))})` : '–'}</span>
    </div>
    <div class="pf-trend"><span class="small"><b>Readiness, 6 weeks</b> <span class="muted">${rdN.length ? `${rdN.length} check-ins · average ${Math.round(rdN.reduce((a, v) => a + v, 0) / rdN.length)}` : 'no check-ins'}</span></span>${rdN.length ? line(rd, { label: 'Daily readiness, last 6 weeks' }) : ''}</div>
    <div class="pf-trend"><span class="small"><b>Weekly training load, 6 weeks</b> <span class="muted">points; ratio to the 3 weeks before under each week</span></span>
      ${bars(pf.weeks.map(w => ({ v: w.load, hot: w.acwr != null && w.acwr > P.RULES.acwr, t: w.acwr != null ? '×' + w.acwr.toFixed(1) : short(w.w) })), { label: 'Weekly training load, last 6 weeks' })}
      <span class="muted small">${pf.weeks.map(w => `${esc(short(w.w))}: ${fmt(w.load)}${w.r != null ? ` · ready ${w.r}` : ''}`).join(' · ')}</span></div>
    ${jumps.length > 1 ? `<div class="pf-trend"><span class="small"><b>Jump height</b> <span class="muted">${jumps.length} test days · ${jMin.toFixed(1)}–${jMax.toFixed(1)} cm · ${jWord}${jOld ? ` · ${jOld} older best-only day${jOld === 1 ? '' : 's'} not drawn` : ''}</span></span>${line(jumps.map(j => j.cm), { lo: jMin - 2, hi: jMax + 2, label: 'Jump height, latest tests' })}</div>` : ''}
    ${combine ? `<div class="pf-trend"><span class="small"><b>Athlete Combine</b> <span class="muted">${esc(combine.sport)}${combine.at ? ` · last test ${esc(short(combine.at))}` : ''}</span></span>
      <div class="cd-kv">${combine.scores.map(s => `<span>${esc(P.testName(s.t))}${s.t === combine.limiter ? ' <span class="sc-chip mid">#1 limiter</span>' : ''}</span><span>${s.v ?? '–'} ${esc(P.testUnit(s.t))}${s.s != null ? ` · score ${s.s}` : ''}</span>`).join('')}</div></div>` : ''}
    <p class="muted small" style="margin:0">From ${first(c)}'s own check-ins, logged effort and tests: patterns to talk about, not a diagnosis.</p>
  </div>`;
}

/* ---- assign a programme ---- */
function options() {
  const a = P.assignable(), groups = {};
  for (const s of a.sport) (groups[s.group] ||= []).push(s);
  return `<optgroup label="Gym programmes">${a.gym.map(p => `<option value="${p.id}">${esc(p.name)} · ${esc(p.sub)}</option>`).join('')}</optgroup>`
    + Object.entries(groups).map(([g, rs]) => `<optgroup label="${esc(g)}">${rs.map(r => `<option value="${r.id}">${esc(g)}: ${esc(r.name)}</option>`).join('')}</optgroup>`).join('');
}
function phaseVisible() { const v = $('#apProg')?.value || ''; const w = $('#apPhaseWrap'); if (w) w.hidden = !v.startsWith('ath-'); }
/* ---- write your own (27 Dec 2026) ---- */
const draftOf = id => ctx.state.own?.[id] || null;
function ownHTML(c, d) {
  const f = first(c);
  return `<div class="cd-food cd-assign cd-own" id="apOwn"><span class="eyebrow">Your programme for ${f}</span>
    <label class="field">Name<input id="owName" maxlength="60" value="${esc(d.name)}" placeholder="Strength, block 1"></label>
    ${d.plan.map((day, di) => `<div class="bd-day" data-owday="${di}"><div class="bd-day-head"><input data-owdn="${di}" maxlength="40" value="${esc(day.name)}" aria-label="Name of day ${di + 1}">${d.plan.length > 1 ? `<button type="button" data-owdel="${di}" aria-label="Remove day ${di + 1}">✕</button>` : ''}</div>
      ${day.items.length ? '<div class="bd-cols" aria-hidden="true"><span>Exercise</span><span>Sets</span><span>Reps</span><span>Rest s</span><span></span></div>' : ''}
      ${day.items.map((it, ii) => { const n = esc(LIB[it[0]]?.name || it[0]); return `<div class="bd-item"><b>${n}</b>${[['Sets', 1, 'numeric'], ['Reps', 2, 'text'], ['Rest in seconds', 3, 'numeric']].map(([l, k, m]) => `<input data-owf="${di}|${ii}|${k}" inputmode="${m}" maxlength="12" value="${esc(it[k])}" aria-label="${l}: ${n}">`).join('')}<span class="bd-btns"><button type="button" data-owrm="${di}|${ii}" aria-label="Remove ${n}">✕</button></span></div>`; }).join('')}
      <input class="ow-q" type="search" data-owq="${di}" placeholder="+ Add an exercise: type its name" aria-label="Add an exercise to day ${di + 1}"><div class="bd-results ow-res" data-owres="${di}"></div></div>`).join('')}
    ${d.plan.length < P.OWN_MAX.days ? '<button type="button" class="ghost" data-owadd>+ Add day</button>' : ''}
    <textarea id="apNote" maxlength="200" placeholder="A note for ${f} (optional)">${esc(d.note || '')}</textarea>
    <p class="small" id="owErr" role="alert" hidden></p>
    <div class="btn-row"><button class="cta" type="button" data-owsend>Send to ${f}</button><button class="ghost" type="button" data-owcancel>Cancel</button></div>
    <p class="muted small" style="margin:0">${f}'s sore areas, health answers and equipment still change each session.</p></div>`;
}
function keepOwn(id) { const d = draftOf(id); if (d && $('#apOwn')) { d.name = $('#owName').value; d.note = $('#apNote').value; } return d; }
function onInput(e) {
  const d = draftOf(ctx.state.sel), t = e.target; if (!d || !t.closest('#apOwn')) return;
  $('#owErr').hidden = true;
  if (t.dataset.owdn != null) d.plan[+t.dataset.owdn].name = t.value;
  else if (t.dataset.owf) { const [di, ii, k] = t.dataset.owf.split('|').map(Number); d.plan[di].items[ii][k] = t.value; }
  else if (t.dataset.owq != null) { const di = +t.dataset.owq, q = t.value.trim();
    $(`[data-owres="${di}"]`).innerHTML = q ? B.search(LIB, q, { limit: 8, exclude: d.plan[di].items.map(x => x[0]) }).map(x => `<button type="button" data-owpick="${di}|${esc(x.id)}"><b>${esc(x.name)}</b><span>${esc((x.muscles || []).slice(0, 2).join(', '))}</span></button>`).join('') || '<p class="muted small" style="margin:0">Nothing found.</p>' : ''; }
}
/** Buttons of the editor. Returns true when it handled the tap. */
async function ownClick(e) {
  const st = ctx.state, id = st.sel, b = e.target.closest('button'); if (!b) return false;
  if ('ownew' in b.dataset || 'owcopy' in b.dataset) {
    const tpl = 'owcopy' in b.dataset ? builtIn($('#apProg').value) : null;
    if ('owcopy' in b.dataset && !tpl) { ctx.toast('Pick a gym programme to copy.'); return true; }
    (st.own ||= {})[id] = tpl ? { name: `${tpl.name}, my version`, note: '', plan: structuredClone(tpl.plan).slice(0, P.OWN_MAX.days).map(d => ({ name: d.name, items: d.items.filter(it => LIB[it[0]]).slice(0, P.OWN_MAX.items).map(it => it.slice(0, 4)) })) } : { name: '', note: '', plan: [{ name: 'Day 1', items: [] }] };
    ctx.renderDetail(); $('#owName')?.focus(); return true;
  }
  if (!b.closest('#apOwn')) return false;
  const d = keepOwn(id), v = b.dataset;
  if ('owcancel' in v) delete st.own[id];
  else if ('owadd' in v) d.plan.push({ name: `Day ${d.plan.length + 1}`, items: [] });
  else if (v.owdel != null) d.plan.splice(+v.owdel, 1);
  else if (v.owrm) { const [di, ii] = v.owrm.split('|').map(Number); d.plan[di].items.splice(ii, 1); }
  else if (v.owpick) { const di = +v.owpick.split('|')[0], ex = v.owpick.split('|')[1]; if (d.plan[di].items.length >= P.OWN_MAX.items) { ctx.toast(`A day holds up to ${P.OWN_MAX.items} exercises.`); return true; } d.plan[di].items.push([ex, ...B.defaults(LIB[ex])]); }
  else if ('owsend' in v) {
    const pid = P.newOwnId(), own = P.cleanOwn(d, pid), empty = d.plan.find(x => !x.items.length);
    if (!own || empty) { const errs = B.validate(d, LIB); $('#owErr').textContent = errs.slice(0, 2).join(' ') || 'Check the sets, reps and rest.'; $('#owErr').hidden = false; return true; }
    if (await send(id, { id: pid, own, note: String(d.note).trim().slice(0, 200), at: new Date().toISOString(), acceptedAt: null })) { delete st.own[id]; ctx.renderDetail(); }
    return true;
  }
  ctx.renderDetail(); return true;
}
export function assignHTML(c) {
  if (!ctx) return '';
  if (draftOf(c.id)) return ownHTML(c, draftOf(c.id));
  const a = ctx.state.programs[c.id], cur = c.program?.id ? P.programLabel(c.program.id) : null;
  return `<div class="cd-food cd-assign"><span class="eyebrow">Programme</span>
    <p class="small" style="margin:0">${cur ? `On <b>${esc(c.program?.name || cur)}</b> now.` : 'No programme running.'}${a ? ` You set <b>${esc(a.own?.name || P.programLabel(a.id))}</b> on ${esc(new Date(a.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}: ${a.acceptedAt ? `<span class="sc-chip good">started by ${first(c)}</span>` : `<span class="sc-chip mid">waiting for ${first(c)}</span>`}` : ''}</p>
    <label class="field">Set a programme<select id="apProg">${options()}</select></label>
    <label class="field" id="apPhaseWrap" hidden>Season phase<select id="apPhase">${P.assignable().phases.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
    <textarea id="apNote" maxlength="200" placeholder="A note for ${first(c)} (optional): why this programme"></textarea>
    <button class="cta" type="button" data-apsave>Send to ${first(c)}</button>
    <div class="btn-row"><button class="ghost" type="button" data-ownew>Write your own</button><button class="ghost" type="button" data-owcopy>Change a copy of this one</button></div>
    <p class="muted small" style="margin:0">${first(c)} sees "QK set your programme" next time the app syncs, and starts it with one tap.</p></div>`;
}

async function onClick(e) {
  if (await ownClick(e)) return;
  if (!e.target.closest('[data-apsave]')) return;
  const st = ctx.state, id = st.sel, c = st.cards.find(x => x.id === id); if (!c) return;
  let pid = $('#apProg').value; if (pid.startsWith('ath-')) pid = `${pid}-${$('#apPhase').value}`;
  if (!P.validProgramId(pid)) return ctx.toast('Pick a programme first.');
  await send(id, { id: pid, note: $('#apNote').value.trim().slice(0, 200), at: new Date().toISOString(), acceptedAt: null });
}
async function send(id, a) {
  const st = ctx.state, c = st.cards.find(x => x.id === id); if (!c) return false;
  try {
    if (!st.demo) await ctx.cloud.setProgram(id, a.id, a.note, a.own || null);
    else { write(DEMO_KEY, { ...(read(DEMO_KEY) || {}), [id]: a }); if (id === LOCAL_ID) write(DEMO_PROGRAM, a); }
    st.programs[id] = a; ctx.renderDetail();
    ctx.toast(st.demo && id !== LOCAL_ID ? `Sample mode: this would go to ${c.name}.` : st.demo ? 'Sent. Open the app on this phone to see it.' : `Sent. ${c.name.split(' ')[0]} sees it next time the app syncs.`);
    return true;
  } catch (err) { ctx.toast(`Couldn't send: ${err.message}`); return false; }
}
