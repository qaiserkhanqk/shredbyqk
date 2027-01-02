// Joints, flares and medicines: the screens on the Rehab page (js/joints.js has the logic and the reasons).
// Loaded the first time the Rehab page opens (js/app.js jointsMod). Draws into #jointsRoot.
// Sections: flare diary, joint map, medicine reminders (adults), bone-health check (adults), knee and hip function,
// "ask my physio to review me", and "about this app" (EULAR points for self-management apps).
import { testOpen } from './ux-fold.js';
import * as JT from './joints.js';
import { OXFORD, OPTIONS as OX_OPTIONS, OXFORD_LICENCE } from './joints-proms-data.js';
import { isAdult } from './aigate.js';
import { boneSaid } from './health-profile.js';
import { ambulanceLine } from './safety.js';
import { askPermission, syncChannel, showDue, isNative } from './localnotify.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = k => new Date(JT.keyTime(k)).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const fmtAt = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
let ctx = null, root = null;
const ui = { sec: 'diary', view: 'front', mode: 'today', sel: null, fn: 'knee_L', ox: null, boneOut: null, diaryDate: null };

const SECTIONS = [
  { id: 'diary', label: 'Flare diary' },
  { id: 'map', label: 'Joint map' },
  { id: 'meds', label: 'Medicines', adult: true },
  { id: 'bone', label: 'Bone check', adult: true },
  { id: 'fn', label: 'Knee and hip' },
  { id: 'review', label: 'Ask my physio' },
  { id: 'about', label: 'About this app' },
];

export function initJoints(c) {
  ctx = c; root = c.root || document.querySelector('#jointsRoot');
  if (!root) return;
  if (!document.getElementById('jtStyle')) {
    const st = document.createElement('style'); st.id = 'jtStyle';
    st.textContent = `
#jointsRoot .jt-nav{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px}
#jointsRoot .jt-row{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}
#jointsRoot .jt-scale{display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center;margin:8px 0}
#jointsRoot .jt-scale input[type=range]{grid-column:1/3;width:100%}
#jointsRoot .jt-fig{display:block;margin:6px auto;width:min(260px,70vw);height:auto;touch-action:manipulation}
#jointsRoot .jt-fig .body{fill:none;stroke:var(--surface-3);stroke-width:14;stroke-linecap:round;stroke-linejoin:round}
#jointsRoot .jt-fig .head{fill:var(--surface-3)}
#jointsRoot .jt-fig .jt{cursor:pointer}
#jointsRoot .jt-fig .jt .hit{fill:transparent}
#jointsRoot .jt-fig .jt .dot{fill:var(--surface);stroke:var(--text-2);stroke-width:2}
#jointsRoot .jt-fig .jt.on .dot{fill:var(--bad);stroke:var(--text)}
#jointsRoot .jt-fig .jt.sel .dot{stroke:var(--accent);stroke-width:4}
#jointsRoot .jt-fig .jt:focus{outline:none}
#jointsRoot .jt-fig .jt:focus .dot{stroke:var(--accent);stroke-width:4}
#jointsRoot .jt-fig .side{fill:var(--muted);font-size:11px}
#jointsRoot .jt-heat{border-collapse:collapse;font-size:.72rem;width:100%}
#jointsRoot .jt-heat th{text-align:left;font-weight:600;padding:2px 6px 2px 0;white-space:nowrap}
#jointsRoot .jt-heat td{width:8px;height:14px;padding:0;border:1px solid var(--ink)}
#jointsRoot .jt-tablewrap{overflow-x:auto}
#jointsRoot textarea{width:100%;min-height:64px;background:var(--surface-2);color:var(--text);border:1px solid var(--line);border-radius:var(--r-sm);padding:10px}
#jointsRoot .jt-dose{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}
#jointsRoot .jt-result{border:1px solid var(--line-strong);border-radius:var(--r-sm);padding:12px;margin-top:10px}
`;
    document.head.append(st);
  }
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', e => { const g = e.target.closest?.('[data-joint]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickJoint(g.dataset.joint); } });
  root.addEventListener('input', e => { if (e.target.matches('input[type=range][data-out]')) { const o = root.querySelector('#' + e.target.dataset.out); if (o) o.textContent = e.target.value; } });
}

const J = () => (ctx.S.joints = JT.ensure(ctx.S.joints));
const adult = () => isAdult(ctx.S.profile);
/** Save, and copy the shareable summary into the active rehab programme (its record and export pick it up). */
function save() {
  const p = ctx.S.rehab?.active;
  if (p) p.selfLog = JT.selfLogSummary(J());
  ctx.persist();
}

export function renderJoints() {
  if (!root) return;
  const ok = adult(), secs = SECTIONS.filter(s => !s.adult || ok);
  if (!secs.some(s => s.id === ui.sec)) ui.sec = 'diary';
  root.innerHTML = `<details class="card fold" id="jtCard"${(ui.cardOpen ?? (testOpen() || used())) ? ' open' : ''}><summary><b>Joints, flares${ok ? ' and medicines' : ''}</b></summary><div class="stack" style="margin-top:10px">
    <p class="muted small" style="margin:0">A daily record for you and your physio. It doesn't diagnose or treat anything.</p>
    <div class="jt-nav" role="group" aria-label="Joints, flares and medicines">${secs.map(s => `<button type="button" class="mchip ${ui.sec === s.id ? 'on' : ''}" data-jsec="${s.id}" aria-pressed="${ui.sec === s.id}">${esc(s.label)}</button>`).join('')}</div>
    <div id="jtPanel" class="stack">${panel()}</div>
    ${ok ? '' : '<p class="muted small" style="margin:0" id="jtAdultNote">Medicine reminders and the bone-health check are for adults (18 and over). Add your age in Profile to see them.</p>'}
  </div></details>`;
  root.querySelector('#jtCard').addEventListener('toggle', e => { if (e.target.id === 'jtCard') ui.cardOpen = e.target.open; });
  syncMeds();
}

// 27 Dec 2026 (QK: "way too crowded"): closed only while nothing has ever been recorded here, so a flare, a dose due or a
// medicine line is never behind a closed row.
const used = () => { const has = v => (Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? Object.values(v).some(has) : v != null && v !== '' && v !== false); try { const { v, ...kept } = J(); return has(kept); } catch { return true; } };
function panel() {
  switch (ui.sec) {
    case 'map': return mapPanel();
    case 'meds': return medsPanel();
    case 'bone': return bonePanel();
    case 'fn': return fnPanel();
    case 'review': return reviewPanel();
    case 'about': return aboutPanel();
    default: return diaryPanel();
  }
}

/* ---------- 1. Flare diary ---------- */
function slider(key, label, v, lo, hi) {
  return `<div class="jt-scale"><label for="jd_${key}"><b class="small">${esc(label)}</b> <span class="muted small">(0 ${esc(lo)}, 10 ${esc(hi)})</span></label><output id="jo_${key}" class="small" for="jd_${key}">${v ?? 0}</output>
    <input type="range" id="jd_${key}" min="0" max="10" step="1" value="${v ?? 0}" data-out="jo_${key}" aria-describedby="jo_${key}"></div>`;
}
function diaryPanel() {
  const j = J(), today = JT.dateKey(), date = ui.diaryDate || today, e = j.diary[date] || {}, open = JT.openFlare(j);
  const recent = Object.values(j.diary).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 7);
  const b = JT.buildUp(j), words = JT.buildUpWords(b);
  return `<div class="stack">
    <label class="field">Day<input type="date" id="jdDate" value="${date}" max="${today}"></label>
    ${slider('pain', 'Pain', e.pain, 'none', 'worst')}
    <label class="field">Morning stiffness, minutes<input type="number" id="jdStiff" inputmode="numeric" min="0" max="720" step="5" value="${e.stiffMin ?? ''}" placeholder="e.g. 30"></label>
    ${slider('fatigue', 'Tiredness', e.fatigue, 'none', 'worst')}
    <div><b class="small" id="jdSwellL">Any swelling?</b><div class="btn-row" role="group" aria-labelledby="jdSwellL">
      <button type="button" class="mchip ${e.swelling === true ? 'on' : ''}" data-swell="1" aria-pressed="${e.swelling === true}">Yes</button>
      <button type="button" class="mchip ${e.swelling === false ? 'on' : ''}" data-swell="0" aria-pressed="${e.swelling === false}">No</button></div></div>
    ${slider('sleep', 'Sleep last night', e.sleep, 'very poor', 'very good')}
    ${slider('stress', 'Stress', e.stress, 'none', 'very high')}
    <label class="field">Notes (optional)<textarea id="jdNote" maxlength="500">${esc(e.note || '')}</textarea></label>
    <button class="cta" type="button" id="jdSave">${j.diary[date] ? 'Update this day' : 'Save this day'}</button>
    <p class="note" id="jdMsg" role="status"></p>
  </div>
  <div class="card stack" id="jdFlare"><span class="eyebrow">Flares</span>
    <p class="small" style="margin:0">${open ? `Flare marked as started on ${esc(fmt(open.start))}.` : 'No flare marked now.'}</p>
    <div class="btn-row">${open ? '<button type="button" class="ghost" id="jdFlareEnd">My flare has ended</button>' : '<button type="button" class="ghost" id="jdFlareStart">My flare started today</button>'}</div>
    ${j.flares.length ? `<ul class="small" style="margin:0;padding-left:18px">${[...j.flares].reverse().slice(0, 6).map(f => `<li>${esc(fmt(f.start))} to ${f.end ? esc(fmt(f.end)) : 'now'}</li>`).join('')}</ul>` : ''}
  </div>
  <details class="card" id="jdBuild"><summary>Before past flares</summary>
    ${b.ready ? `<p class="small" style="margin:8px 0 0">In the ${b.days} days before ${b.flaresUsed} of your past flares, compared with your usual days:</p>
      ${words.length ? `<ul class="small" style="margin:6px 0 0;padding-left:18px">${words.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : '<p class="small" style="margin:6px 0 0">No clear difference from your usual days.</p>'}
      <div class="jt-tablewrap"><table class="jt-heat" style="margin-top:8px"><caption class="sr-only">Average for each day before a flare</caption><tr><th scope="col">Days before</th>${b.measures[0].byDay.map((_, i) => `<th scope="col">${b.days - i}</th>`).join('')}<th scope="col">Usual</th></tr>
      ${b.measures.map(m => `<tr><th scope="row">${esc(m.label)}</th>${m.byDay.map(v => `<td style="width:auto;padding:0 4px">${v ?? '–'}</td>`).join('')}<td style="width:auto;padding:0 4px">${m.usual ?? '–'}</td></tr>`).join('')}</table></div>`
      : `<p class="muted small" style="margin:8px 0 0">${esc(b.need)}</p>`}
    <p class="muted small" style="margin:8px 0 0">${esc(JT.BUILDUP_NOTE)}</p>
  </details>
  ${recent.length ? `<details class="card"><summary>Last ${recent.length} logged day${recent.length === 1 ? '' : 's'}</summary><div class="small">${recent.map(r => `<div class="jt-dose"><span>${esc(fmt(r.date))}</span><span class="muted">${[r.pain != null ? `pain ${r.pain}` : '', r.stiffMin != null ? `stiff ${r.stiffMin} min` : '', r.fatigue != null ? `tired ${r.fatigue}` : '', r.swelling != null ? (r.swelling ? 'swelling' : 'no swelling') : ''].filter(Boolean).join(' · ')}</span></div>`).join('')}</div></details>` : ''}
  <div class="jt-row"><span class="muted small">${ctx.S.rehab?.active ? 'Your diary and joint map are added to your rehab report and to the shared record if you share it.' : 'Start a rehab programme to add these to a report for your physio, or export them here.'}</span>
    <button type="button" class="ghost" id="jdExport">Export (CSV)</button></div>`;
}

/* ---------- 2. Joint map ---------- */
const LIMBS = 'M100 74 L100 200 M66 98 L134 98 M66 98 L52 160 L46 212 L36 246 M134 98 L148 160 L154 212 L164 246 M82 206 L118 206 M82 206 L84 284 L86 360 L84 384 M118 206 L116 284 L114 360 L116 384';
function figure() {
  const j = J(), today = JT.dateKey(), day = JT.marksOn(j, today), h = ui.mode === 'heat' ? JT.heat(j, { days: 28 }) : null;
  const max = h ? Math.max(1, ...Object.values(h)) : 1, front = ui.view === 'front';
  const dots = JT.JOINTS.filter(x => x[ui.view]).map(x => {
    const p = x[ui.view], marks = day[x.id] || [], n = h?.[x.id] || 0;
    const name = h ? `${x.label}: marked on ${n} of the last 28 days` : `${x.label}${marks.length ? ': ' + marks.join(', ') : ': not marked today'}`;
    const fill = h && n ? ` style="fill:rgba(var(--bad-rgb),${(0.25 + 0.75 * n / max).toFixed(2)})"` : '';
    return `<g class="jt ${!h && marks.length ? 'on' : ''} ${ui.sel === x.id ? 'sel' : ''}" data-joint="${x.id}" role="button" tabindex="0" aria-label="${esc(name)}"><circle class="hit" cx="${p.x}" cy="${p.y}" r="13"/><circle class="dot" cx="${p.x}" cy="${p.y}" r="7"${fill}/></g>`;
  }).join('');
  return `<svg class="jt-fig" viewBox="0 0 200 400" role="group" aria-label="${front ? 'Body from the front' : 'Body from the back'}">
    <circle class="head" cx="100" cy="38" r="22"/><path class="body" d="${LIMBS}"/>
    <text class="side" x="6" y="14" aria-hidden="true">${front ? 'Your right' : 'Your left'}</text><text class="side" x="194" y="14" text-anchor="end" aria-hidden="true">${front ? 'Your left' : 'Your right'}</text>
    ${dots}</svg>`;
}
function mapPanel() {
  const j = J(), today = JT.dateKey(), day = JT.marksOn(j, today), sel = ui.sel && JT.JOINT_BY_ID[ui.sel], cur = sel ? day[sel.id] || [] : [];
  const grid = JT.heatGrid(j, { days: 28 }), words = JT.dayWords(day);
  return `<div class="btn-row" role="group" aria-label="View"><button type="button" class="mchip ${ui.view === 'front' ? 'on' : ''}" data-jview="front" aria-pressed="${ui.view === 'front'}">Front</button><button type="button" class="mchip ${ui.view === 'back' ? 'on' : ''}" data-jview="back" aria-pressed="${ui.view === 'back'}">Back</button>
    <button type="button" class="mchip ${ui.mode === 'today' ? 'on' : ''}" data-jmode="today" aria-pressed="${ui.mode === 'today'}">Today</button><button type="button" class="mchip ${ui.mode === 'heat' ? 'on' : ''}" data-jmode="heat" aria-pressed="${ui.mode === 'heat'}">Last 4 weeks</button></div>
    <p class="muted small" style="margin:0">${ui.mode === 'heat' ? 'Darker means you marked that joint on more days.' : 'Tap a joint, then say how it is today.'}</p>
    ${figure()}
    ${sel && ui.mode === 'today' ? `<div class="card stack" id="jmPick"><b>${esc(sel.label)}</b><div class="btn-row" role="group" aria-label="${esc(sel.label)} today">${JT.MARKS.map(m => `<button type="button" class="mchip ${cur.includes(m.id) ? 'on' : ''}" data-jmark="${m.id}" aria-pressed="${cur.includes(m.id)}">${m.label}</button>`).join('')}
      <button type="button" class="ghost" data-jmark="">Clear</button></div></div>` : ''}
    <p class="small" style="margin:0" id="jmToday"><b>Marked today:</b> ${words.length ? esc(words.join('; ')) : 'nothing yet'}</p>
    ${grid.rows.length ? `<details class="card" id="jmHeat"><summary>Last 4 weeks, day by day</summary><div class="jt-tablewrap"><table class="jt-heat"><caption class="sr-only">Joints marked each day for the last 28 days, oldest first</caption>
      ${grid.rows.map(r => `<tr><th scope="row">${esc(r.label)} <span class="muted">(${r.days})</span></th>${r.cells.map((c, i) => `<td style="background:${c.length ? `rgba(var(--bad-rgb),${(0.3 + 0.23 * c.length).toFixed(2)})` : 'var(--surface-2)'}"><span class="sr-only">${esc(fmt(grid.dates[i]))}: ${c.length ? esc(c.join(', ')) : 'not marked'}</span></td>`).join('')}</tr>`).join('')}</table></div>
      <p class="muted small" style="margin:6px 0 0">A record of what you marked. It isn't a score.</p></details>` : ''}`;
}
function pickJoint(id) {
  if (ui.mode !== 'today') { ui.mode = 'today'; }
  ui.sel = id; renderJoints();
  root.querySelector('#jmPick button')?.focus();
}

/* ---------- 3. Medicine reminders (adults) ---------- */
function medsPanel() {
  if (!adult()) return '';
  const j = J(), today = JT.dateKey(), doses = JT.dosesOn(j, today), sum = JT.doseSummary(j);
  return `<p class="muted small" style="margin:0">${esc(JT.MEDS_NOTE)}</p>
    <div class="card stack" id="jmToday2"><span class="eyebrow">Today</span>
      ${doses.length ? doses.map(d => `<div class="jt-dose"><span class="small"><b>${esc(d.time)}</b> ${esc(d.name)}${d.dose ? ` <span class="muted">· ${esc(d.dose)}</span>` : ''}${d.status ? ` <span class="muted">· ${d.status}</span>` : ''}</span>
        <span class="btn-row" style="margin:0"><button type="button" class="mchip ${d.status === 'taken' ? 'on' : ''}" data-dose="${esc(d.key)}" data-st="taken" aria-pressed="${d.status === 'taken'}" aria-label="Taken: ${esc(d.name)} at ${d.time}">Taken</button><button type="button" class="mchip ${d.status === 'skipped' ? 'on' : ''}" data-dose="${esc(d.key)}" data-st="skipped" aria-pressed="${d.status === 'skipped'}" aria-label="Skipped: ${esc(d.name)} at ${d.time}">Skipped</button></span></div>`).join('') : '<span class="muted small">Nothing set for today.</span>'}
    </div>
    ${j.meds.length ? `<div class="card stack"><span class="eyebrow">Your reminders</span>${j.meds.map(m => `<div class="jt-dose"><span class="small"><b>${esc(m.name)}</b>${m.dose ? ` · ${esc(m.dose)}` : ''}<br><span class="muted">${esc(m.times.join(', '))} · ${m.days.length === 7 ? 'every day' : esc(m.days.map(d => JT.WEEKDAY_NAMES[d]).join(', '))}${sum[m.id] ? ` · last 14 days: taken ${sum[m.id].taken}, skipped ${sum[m.id].skipped}, not marked ${sum[m.id].unmarked}` : ''}</span></span>
      <button type="button" class="ghost" data-medrm="${esc(m.id)}" aria-label="Delete reminder for ${esc(m.name)}">Delete</button></div>`).join('')}</div>` : ''}
    <details class="card" id="jmAdd"${j.meds.length ? '' : ' open'}><summary>Add a reminder</summary><div class="stack" style="margin-top:8px">
      <label class="field">Medicine name<input id="jmName" maxlength="60" autocomplete="off"></label>
      <label class="field">Dose, as your prescriber wrote it (optional)<input id="jmDose" maxlength="80" autocomplete="off" placeholder="e.g. 1 tablet"></label>
      <label class="field">Times (comma between them)<input id="jmTimes" value="08:00" placeholder="08:00, 20:00"></label>
      <div><b class="small" id="jmDaysL">Days</b><div class="btn-row" role="group" aria-labelledby="jmDaysL">${JT.WEEKDAY_NAMES.map((n, i) => `<button type="button" class="mchip on" data-mday="${i}" aria-pressed="true">${n}</button>`).join('')}</div></div>
      <button class="cta" type="button" id="jmSave">Save reminder</button><p class="note" id="jmMsg" role="status"></p>
    </div></details>
    <p class="muted small" style="margin:0">${isNative() ? 'Reminders arrive on this phone even when Shred is closed. The lock screen only says "Reminder".' : 'In the browser, reminders show only while Shred is open. The lock screen only says "Reminder".'}</p>`;
}
async function syncMeds() {
  const items = adult() ? JT.medPlan(J()) : []; // under 18: nothing scheduled
  try { await syncChannel('meds', items); } catch {}
  if (!items.length) return;
  try { const shown = await showDue('meds', JT.medPlan(J(), { now: Date.now() - 6 * 3600e3 }).filter(x => x.at <= Date.now()), J().medShown || []); if (shown !== (J().medShown || [])) { J().medShown = shown; ctx.persist(); } } catch {}
}

/* ---------- 4. Bone-health check (adults) ---------- */
function bonePanel() {
  if (!adult()) return '';
  const fl = JT.readJointFlags(), pr = ctx.S.profile || {}, out = ui.boneOut;
  const yn = q => `<div class="jt-row" style="padding:6px 0;border-top:1px solid var(--line)"><span class="small" id="bq_${q.id}" style="flex:1 1 200px">${esc(q.q)}</span><span class="btn-row" style="margin:0" role="group" aria-labelledby="bq_${q.id}"><button type="button" class="mchip" data-bq="${q.id}" data-v="1" aria-pressed="false">Yes</button><button type="button" class="mchip" data-bq="${q.id}" data-v="0" aria-pressed="false">No</button></span></div>`;
  return `<p class="small" style="margin:0">${fl.fraxWording ? 'These questions follow the risk factors used by FRAX and the Royal Osteoporosis Society risk checker.' : 'A few questions about common bone-health risk factors, from NICE guidance (CG146).'}</p>
    <p class="muted small" style="margin:0">${esc(JT.BONE_NOTE)}</p>
    <div class="stack" id="jbForm">
      <label class="field">Age<input id="jbAge" type="number" inputmode="numeric" min="18" max="119" value="${pr.age > 0 ? Math.floor(pr.age) : ''}"></label>
      <div><b class="small" id="jbSexL">Sex at birth</b><div class="btn-row" role="group" aria-labelledby="jbSexL"><button type="button" class="mchip ${pr.sex === 'female' ? 'on' : ''}" data-bsex="female" aria-pressed="${pr.sex === 'female'}">Female</button><button type="button" class="mchip ${pr.sex === 'male' ? 'on' : ''}" data-bsex="male" aria-pressed="${pr.sex === 'male'}">Male</button></div></div>
      <label class="field" id="jbMenoWrap"${pr.sex === 'male' ? ' hidden' : ''}>Age your periods stopped for good (leave empty if they haven't)<input id="jbMeno" type="number" inputmode="numeric" min="20" max="70"></label>
      <div class="jt-row"><label class="field" style="flex:1">Height, cm<input id="jbH" type="number" inputmode="decimal" value="${pr.heightCm || ''}"></label><label class="field" style="flex:1">Weight, kg<input id="jbW" type="number" inputmode="decimal" value="${pr.weightKg || ''}"></label></div>
      ${JT.BONE_QS.map(yn).join('')}
      <button class="cta" type="button" id="jbGo">See the result</button><p class="note" id="jbMsg" role="status"></p>
    </div>
    ${out ? `<div class="jt-result" id="jbOut" role="status"><b>${esc(out.text)}</b>${out.factors.length ? `<ul class="small" style="margin:6px 0 0;padding-left:18px">${out.factors.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
      <p class="muted small" style="margin:6px 0 0">${out.result === 'ask' ? 'Show this list to your doctor. They decide whether a bone scan or other check is needed.' : out.result === 'none' ? 'Bone health can still change. Check again if anything above changes.' : ''}</p></div>` : ''}
    ${fl.fraxWording ? '<p class="muted small" style="margin:0">The Royal Osteoporosis Society has its own risk checker at theros.org.uk.</p>' : ''}`;
}
const boneAnswers = {};

/* ---------- 6. Knee and hip ---------- */
function fnPanel() {
  const j = J(), fl = JT.readJointFlags(), series = JT.fnSeries(j, ui.fn), last = series.slice(-6);
  return `${fl.functionRating ? `<div class="card stack" id="jfCard"><span class="eyebrow">Function rating</span>
      <div class="btn-row" role="group" aria-label="Which joint">${JT.FN_JOINTS.map(x => `<button type="button" class="mchip ${ui.fn === x.id ? 'on' : ''}" data-fnj="${x.id}" aria-pressed="${ui.fn === x.id}">${x.label}</button>`).join('')}</div>
      <div class="jt-scale"><label for="jfVal" class="small">${esc(JT.FN_QUESTION)}</label><output id="jfOut" class="small" for="jfVal">5</output><input type="range" id="jfVal" min="0" max="10" step="1" value="5" data-out="jfOut"></div>
      <button class="cta" type="button" id="jfSave">Save rating</button>
      <p class="small" style="margin:0" id="jfTrend">${last.length ? `Your last ratings: ${last.map(r => `${r.value} (${esc(fmtAt(r.at))})`).join(', ')}` : 'No ratings yet. Rate it once a week to see the trend.'}</p></div>` : ''}
    <div class="card stack"><span class="eyebrow">Measure it</span>
      <p class="small" style="margin:0">The camera and phone-on-limb range checks and the strength checks are in your rehab programme, under "Tests and scores".</p>
      <button type="button" class="ghost" id="jfTests">${ctx.S.rehab?.active ? 'Open my tests' : 'Start with a movement check'}</button></div>
    ${fl.oxfordScores ? oxfordCard() : `<p class="muted small" style="margin:0" id="jfOxOff">Oxford Knee and Hip Scores: off. ${esc(OXFORD_LICENCE.status)}.</p>`}`;
}
function oxfordCard() {
  const j = J(), kind = ui.ox || 'knee', f = OXFORD[kind], past = j.oxford.filter(r => r.kind === kind).slice(-5);
  return `<div class="card stack" id="jfOx"><span class="eyebrow">${esc(f.name)}</span>
    <div class="btn-row" role="group" aria-label="Which score"><button type="button" class="mchip ${kind === 'knee' ? 'on' : ''}" data-oxk="knee" aria-pressed="${kind === 'knee'}">Knee</button><button type="button" class="mchip ${kind === 'hip' ? 'on' : ''}" data-oxk="hip" aria-pressed="${kind === 'hip'}">Hip</button></div>
    ${OXFORD_LICENCE.placeholder ? '<p class="muted small" style="margin:0">Topic labels only until the licensed wording is added.</p>' : ''}
    <p class="small" style="margin:0">${esc(f.period)}:</p>
    ${f.items.map((it, i) => `<label class="field">${i + 1}. ${esc(it.text)}<select data-oxi="${i}"><option value="">Choose</option>${OX_OPTIONS.map(o => `<option value="${o.v}">${esc(o.label)}</option>`).join('')}</select></label>`).join('')}
    <button class="cta" type="button" id="jfOxSave">Save score</button><p class="note" id="jfOxMsg" role="status"></p>
    ${past.length ? `<p class="small" style="margin:0">Past totals (0 to 48, higher is better): ${past.map(r => `${r.total} (${esc(fmtAt(r.at))})`).join(', ')}</p>` : ''}</div>`;
}

/* ---------- 5. Ask my physio to review me ---------- */
function reviewPanel() {
  const j = J(), pend = JT.pendingReview(j);
  const cloud = ctx.cloud?.(), linked = !!(cloud?.signedIn && ctx.S.cloud?.coach);
  // Truthful delivery wording (19 Dec 2026, follow-up Phase 3): "Waiting to send" until the server took this exact
  // wording, then "Sent to your physio", which never claims the physio has read it.
  const st = JT.reviewStatus(j, { linked, fmt: fmtAt });
  return `<p class="small" style="margin:0">Tell your physio you'd like them to look at your progress. They see it with your shared record.</p>
    <label class="field">What's changed? (optional)<textarea id="jrWhy" maxlength="300" placeholder="e.g. More knee swelling this week">${esc(pend?.reason || '')}</textarea></label>
    <button class="cta" type="button" id="jrSend">${pend ? 'Update my request' : 'Ask my physio to review me'}</button>
    <p class="small" style="margin:0" id="jrStatus" role="status">${esc(st.text)}${JT.ackLine(j, { fmt: fmtAt }) ? ` ${esc(JT.ackLine(j, { fmt: fmtAt }))}` : ''}</p>
    <div class="alert"><span class="small">${esc(JT.REVIEW_NOTE)} If you feel very unwell or something sudden and severe happens, call an ambulance (${esc(ambulanceLine('en'))}).</span></div>`;
}

/* ---------- 7. About this app ---------- */
function aboutPanel() {
  const fl = JT.readJointFlags();
  return `<div class="stack" id="jaAbout">${JT.TRANSPARENCY.map(t => `<div><b class="small">${esc(t.h)}</b><p class="small" style="margin:2px 0 0">${esc(t.p)}</p></div>`).join('')}
    <div><b class="small">Licensed parts</b><ul class="small" style="margin:2px 0 0;padding-left:18px">${Object.entries(JT.JOINT_FLAGS).map(([k, d]) => `<li>${esc(d.label)}: ${fl[k] ? 'on' : 'off'} (${esc(d.licence)})</li>`).join('')}</ul></div>
    <p class="muted small" style="margin:0">Written to follow EULAR's points to consider for self-management apps (2019).</p></div>`;
}

/* ---------- Events ---------- */
const $ = s => root.querySelector(s);
const msg = (id, t) => { const el = $(id); if (el) el.textContent = t; };
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const cell = v => { const s = String(v ?? ''), f = /^[=+\-@\t\r]/.test(s) && typeof v === 'string'; return f || /[",\n\r]/.test(s) ? `"${(f ? "'" : '') + s.replace(/"/g, '""')}"` : s; };

async function onClick(e) {
  const t = e.target.closest('button, [data-joint]'); if (!t || !root.contains(t)) return;
  const j = J(), d = t.dataset;
  if (d.jsec) { ui.sec = d.jsec; ui.sel = null; return renderJoints(); }
  // Diary
  if (d.swell != null) { root.querySelectorAll('[data-swell]').forEach(b => { const on = b === t && !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); return; }
  if (t.id === 'jdSave') {
    const sw = root.querySelector('[data-swell].on'), date = $('#jdDate').value || JT.dateKey();
    try { JT.logDay(j, { date, pain: $('#jd_pain').value, stiffMin: $('#jdStiff').value, fatigue: $('#jd_fatigue').value, swelling: sw ? sw.dataset.swell === '1' : null, sleep: $('#jd_sleep').value, stress: $('#jd_stress').value, note: $('#jdNote').value }); }
    catch (err) { return msg('#jdMsg', err.message); }
    ui.diaryDate = date; save(); renderJoints(); msg('#jdMsg', `Saved for ${fmt(date)}.`); return;
  }
  if (t.id === 'jdFlareStart' || t.id === 'jdFlareEnd') {
    try { t.id === 'jdFlareStart' ? JT.startFlare(j) : JT.endFlare(j); } catch (err) { return ctx.toast(err.message); }
    save(); renderJoints(); ctx.toast(t.id === 'jdFlareStart' ? 'Flare marked as started' : 'Flare marked as ended'); return;
  }
  if (t.id === 'jdExport') {
    const s = JT.selfLogSummary(j), cols = ['at', 'type', 'item', 'side', 'value', 'method', 'by', 'detail'];
    const csv = [cols.join(','), ...JT.selfLogRows(s).sort((a, b) => a.at - b.at).map(r => cols.map(k => cell(k === 'at' ? new Date(r.at).toISOString() : r[k])).join(','))].join('\n');
    return download(`shred-diary-${JT.dateKey()}.csv`, csv, 'text/csv');
  }
  // Joint map
  if (d.joint) return pickJoint(d.joint);
  if (d.jview) { ui.view = d.jview; return renderJoints(); }
  if (d.jmode) { ui.mode = d.jmode; if (d.jmode === 'heat') ui.sel = null; return renderJoints(); }
  if (d.jmark != null && ui.sel) {
    const cur = JT.marksOn(j, JT.dateKey())[ui.sel] || [];
    const next = d.jmark === '' ? [] : cur.includes(d.jmark) ? cur.filter(m => m !== d.jmark) : [...cur, d.jmark];
    JT.setJointMarks(j, JT.dateKey(), ui.sel, next); save(); renderJoints(); root.querySelector(`[data-jmark="${d.jmark}"]`)?.focus(); return;
  }
  // Medicines
  if (d.mday != null) { const on = !t.classList.contains('on'); t.classList.toggle('on', on); t.setAttribute('aria-pressed', on); return; }
  if (t.id === 'jmSave') {
    const days = [...root.querySelectorAll('[data-mday].on')].map(b => +b.dataset.mday);
    try { JT.addMed(j, { name: $('#jmName').value, dose: $('#jmDose').value, times: $('#jmTimes').value.split(/[,\s]+/), days }); } catch (err) { return msg('#jmMsg', err.message); }
    save(); const allowed = await askPermission(); renderJoints(); syncMeds();
    ctx.toast(allowed ? 'Reminder saved' : 'Reminder saved. Notifications are off for Shred; turn them on in Settings to get them.'); return;
  }
  if (d.medrm) { if (!confirm('Delete this reminder?')) return; JT.removeMed(j, d.medrm); save(); renderJoints(); return; }
  if (d.dose) { const cur = j.doses.find(x => x.key === d.dose)?.status; JT.markDose(j, d.dose, cur === d.st ? null : d.st); save(); renderJoints(); return; }
  // Bone check
  if (d.bsex) { root.querySelectorAll('[data-bsex]').forEach(b => { b.classList.toggle('on', b === t); b.setAttribute('aria-pressed', b === t); }); const w = $('#jbMenoWrap'); if (w) w.hidden = d.bsex === 'male'; return; }
  if (d.bq) { boneAnswers[d.bq] = d.v === '1'; root.querySelectorAll(`[data-bq="${d.bq}"]`).forEach(b => { b.classList.toggle('on', b === t); b.setAttribute('aria-pressed', b === t); }); return; }
  if (t.id === 'jbGo') {
    const sex = root.querySelector('[data-bsex].on')?.dataset.bsex, missing = JT.BONE_QS.filter(q => boneAnswers[q.id] == null);
    if (missing.length) return msg('#jbMsg', `Answer every question (${missing.length} left).`);
    try { ui.boneOut = JT.boneCheck({ age: $('#jbAge').value, sex, menopauseAge: $('#jbMeno')?.value || 'none', heightCm: $('#jbH').value, weightKg: $('#jbW').value, ...boneAnswers }); }
    catch (err) { return msg('#jbMsg', err.message); }
    j.bone = { at: Date.now(), result: ui.boneOut.result };
    if (boneSaid(ctx.S, boneAnswers.diagnosed === true)) ctx.toast('Saved. Your workouts take this into account.'); // told once: Training's own bone rules read it
    save(); renderJoints(); $('#jbOut')?.scrollIntoView?.({ block: 'center' }); return;
  }
  // Knee and hip
  if (d.fnj) { ui.fn = d.fnj; return renderJoints(); }
  if (t.id === 'jfSave') { try { JT.rateFunction(j, ui.fn, $('#jfVal').value); } catch (err) { return ctx.toast(err.message); } save(); renderJoints(); ctx.toast('Rating saved'); return; }
  if (t.id === 'jfTests') { ctx.go('rehab'); setTimeout(() => { const m = document.querySelector('#rehabMore'); if (m) { m.open = true; m.scrollIntoView({ block: 'start' }); } else document.querySelector('#condList')?.scrollIntoView({ block: 'start' }); }, 50); return; }
  if (d.oxk) { ui.ox = d.oxk; return renderJoints(); }
  if (t.id === 'jfOxSave') {
    const answers = [...root.querySelectorAll('[data-oxi]')].map(s => (s.value === '' ? null : +s.value));
    try { const r = JT.recordOxford(j, ui.ox || 'knee', null, answers); save(); renderJoints(); ctx.toast(`Saved: ${r.total} of 48`); } catch (err) { msg('#jfOxMsg', err.message); }
    return;
  }
  // Review request
  if (t.id === 'jrSend') {
    JT.requestReview(j, $('#jrWhy').value); save();
    const cloud = ctx.cloud?.(), linked = !!(cloud?.signedIn && ctx.S.cloud?.coach);
    if (linked) { try { await ctx.syncNow?.(); } catch {} }
    renderJoints();
    ctx.toast(linked ? (JT.pendingReview(j) ? 'Saved on this phone. Waiting to send.' : 'Sent to your physio') : 'Saved on this phone. It will be sent once you are connected to your physio.');
  }
}
