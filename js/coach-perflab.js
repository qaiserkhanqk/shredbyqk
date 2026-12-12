// Coach dashboard: Performance Lab review. The coach's job is to check and send, not to write: every new test
// arrives with an automatic draft (findings, programme, retest date; js/perflab-rules.js). The coach reads the full
// OpenSim report (left/right angles, flags, curves), makes light edits (edit a line, swap or remove a drill) and taps
// Approve & send. Also: the squad overview per club (who's tested, flags, waiting for review, retest due) and each
// athlete's history with baseline vs latest. Logic: js/perflab.js. Server: js/perflab-cloud.js.
import * as P from './perflab.js';
import { perfCloud } from './perflab-cloud.js';
import { LIB } from './library.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' });
const isoDay = t => new Date(t).toISOString().slice(0, 10);
let X = null; // { state, cloud, toast }
const st = { db: null, uid: null, r: null, club: null, ath: null, test: null, draft: null, errs: [], cmp: null };

export function initCoachPerfLab(x) {
  X = x;
  const root = $('#pfCoachRoot'); if (!root) return;
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('input', e => { const i = e.target.dataset.pfText; if (i != null && st.draft) { st.draft = P.editFinding(st.draft, +i, e.target.value); } });
}

export async function loadPerfLab() {
  if (!$('#pfCoachRoot')) return;
  if (X.state.demo) { st.r = null; st.uid = P.LOCAL_COACH; st.db = P.loadDb() || P.demoDb(); P.saveDb(st.db); }
  else { st.r = perfCloud(X.cloud); st.uid = X.cloud.uid; st.db = await st.r.staffDb(); }
  const clubs = P.staffClubs(st.db, st.uid);
  if (!clubs.some(c => c.id === st.club)) st.club = clubs[0]?.id || null;
  render();
}

function pickTest(id) {
  st.test = id; const t = st.db.tests.find(x => x.id === id);
  st.draft = t ? structuredClone(t.draft) : null; st.errs = [];
}

function render() {
  const root = $('#pfCoachRoot'), clubs = P.staffClubs(st.db, st.uid);
  if (!clubs.length) { root.innerHTML = '<p class="empty">No club yet. QK creates a club on the server and adds you as its coach (supabase/migrations/20261210_perflab.sql).</p>'; $('#pfCount').textContent = ''; return; }
  const sq = P.squadOverview(st.db, st.club);
  const waiting = sq.reduce((a, x) => a + x.toReview, 0);
  $('#pfCount').textContent = waiting ? `${waiting} to review` : 'Nothing to review';
  if (!st.ath || !sq.some(a => a.id === st.ath)) st.ath = (sq.find(a => a.toReview) || sq[0])?.id || null;
  const T = st.ath ? P.history(st.db, st.ath) : [];
  if (!st.test || !T.some(t => t.id === st.test)) pickTest((T.filter(t => t.status !== 'released').at(-1) || T.at(-1))?.id || null);
  root.innerHTML = `
    ${clubs.length > 1 ? `<div class="cd-tools"><label class="field">Club<select id="pfClub">${clubs.map(c => `<option value="${esc(c.id)}" ${c.id === st.club ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></div>` : `<p class="muted small" style="margin:0">${esc(clubs[0].name)}${X.state.demo ? ' · demo on this device' : ''}</p>`}
    <div class="cd-grid">
      <div class="cd-list" role="list" id="pfSquad">${sq.map(squadRow).join('') || '<p class="empty">No athletes in this club yet.</p>'}</div>
      <aside class="card cd-detail stack" id="pfDetail">${detail(T)}</aside>
    </div>`;
}

function squadRow(a) {
  const badges = [a.toReview ? `<b class="pf-badge hot">${a.toReview} to review</b>` : '', a.due === 'due' ? '<b class="pf-badge">Retest due</b>' : a.due === 'never' ? '<b class="pf-badge">Not tested</b>' : '',
    a.gate.need === 'parent' ? '<b class="pf-badge">Needs parent agreement</b>' : a.gate.need === 'adult' ? '<b class="pf-badge">No consent yet</b>' : a.gate.need === 'age' ? '<b class="pf-badge">Age missing</b>' : ''].join('');
  return `<button type="button" class="cd-row ${a.id === st.ath ? 'sel' : ''}" data-pf-ath="${esc(a.id)}"><span class="cd-dot ${a.toReview ? 'slipping' : a.flags ? 'inactive' : 'on-track'}"></span><b>${esc(a.name)}</b>
    <span class="nums"><strong>${a.tests}</strong> tests<span>${a.flags ? `${a.flags} finding${a.flags > 1 ? 's' : ''}` : 'no findings'}</span></span>
    <span class="why">${esc(a.team || '–')}${a.last ? ` · last ${day(a.last)} (${esc(P.PRESETS[a.lastPreset] || a.lastPreset)})` : ''} ${badges}</span></button>`;
}

function detail(T) {
  const a = st.db.athletes.find(x => x.id === st.ath);
  if (!a) return '<p class="empty">Pick an athlete.</p>';
  const t = T.find(x => x.id === st.test);
  return `<div><span class="eyebrow">${esc(a.team || '')}</span><h3 class="display h2" style="margin:2px 0 0">${esc(a.name)}</h3></div>
    <div class="stack" style="gap:4px"><span class="eyebrow">Tests</span>${T.slice().reverse().map(x => `<button type="button" class="pf-test ${x.id === st.test ? 'sel' : ''}" data-pf-test="${esc(x.id)}"><span>${day(x.at)} · ${esc(P.PRESETS[x.preset] || x.preset)}</span><span class="${x.status === 'released' ? 'muted' : 'pf-badge hot'}">${x.status === 'released' ? 'Sent' : 'To review'}</span></button>`).join('') || '<p class="muted small">No tests yet.</p>'}</div>
    ${t ? (t.status === 'released' ? sentView(t) : draftView(t)) + reportView(t.report) : ''}
    ${historyView(T)}`;
}

function draftView(t) {
  const d = st.draft;
  return `<div class="card stack pf-draft" id="pfDraft"><span class="eyebrow">Draft for the athlete · written by the app</span>
    <p class="muted small" style="margin:0">Check it, edit lightly if needed, then send. Nothing reaches the athlete before you approve.</p>
    ${(d.coachFlags || []).map(f => `<p class="sq-flag"><b>For you only:</b> ${esc(f.text)} <span class="muted small">${esc(f.why)}</span></p>`).join('')}
    ${d.findings.map((f, i) => `<div class="pf-finding stack" style="gap:4px"><textarea rows="2" maxlength="280" aria-label="Finding ${i + 1}" data-pf-text="${i}">${esc(f.text)}</textarea>
      <details><summary class="muted small">Why</summary><p class="muted small" style="margin:2px 0 0">${esc(f.why)}</p></details>
      ${f.drills.length ? `<ul class="pf-drills">${f.drills.map((x, j) => `<li><b>${esc(LIB[x.id]?.name || x.id)}</b> <span class="muted small">${x.sets} × ${esc(x.reps)}, ${x.perWeek}× a week</span>
        ${f.swap?.length ? `<select aria-label="Swap" data-pf-swap="${i}:${j}"><option value="">Swap…</option>${f.swap.map(id => `<option value="${esc(id)}">${esc(LIB[id]?.name || id)}</option>`).join('')}</select>` : ''}
        <button type="button" class="ghost pf-x" data-pf-rm="${i}:${j}" aria-label="Remove ${esc(LIB[x.id]?.name || x.id)}">Remove</button></li>`).join('')}</ul>` : ''}
      <button type="button" class="ghost pf-x" data-pf-rmf="${i}">Remove this finding</button></div>`).join('')}
    <label class="field">Retest date<input type="date" id="pfRetest" value="${isoDay(d.retestAt)}"></label>
    ${st.errs.length ? `<div class="cd-err" id="pfErrs">${st.errs.map(esc).join('<br>')}</div>` : ''}
    <div class="btn-row"><button type="button" class="cta" id="pfApprove">Approve &amp; send</button><button type="button" class="ghost" id="pfSaveDraft">Save edits</button></div></div>`;
}

function sentView(t) {
  const rel = st.db.releases.find(r => r.testId === t.id);
  const d = t.draft;
  return `<div class="card stack" id="pfSent"><span class="eyebrow">Sent to the athlete${t.releasedAt ? ` · ${day(t.releasedAt)}` : ''}</span>
    <ol class="small stack" style="margin:0;padding-left:18px;gap:6px">${(rel?.findings || d.findings).map(f => `<li>${esc(f.text)}${f.drills?.length ? `<span class="muted"> — ${f.drills.map(x => esc(x.name || LIB[x.id]?.name || x.id)).join(', ')}</span>` : ''}</li>`).join('')}</ol>
    <p class="muted small" style="margin:0">Retest around ${day((rel || d).retestAt)}.</p></div>`;
}

const UNIT = { overstrideCm: ' cm', contactMs: ' ms' };
const ROWVAL = (v, k) => (v == null || !Number.isFinite(+v) ? '–' : `about ${Math.round(v)}${UNIT[k] ?? '°'}`);
const LEVEL = { good: 'steady', fair: 'rough' };
/** Deep analysis: the expected error after a value, e.g. "± 5° · rough". */
const pm = (r, k) => { const x = r.deep?.reliability?.[k]; return x?.sd != null ? ` <span class="muted small">± ${Math.max(1, Math.round(x.sd))}°${LEVEL[x.level] ? ' · ' + LEVEL[x.level] : ''}</span>` : ''; };

function reportView(r) {
  if (!r) return '';
  return `<details class="card stack" id="pfReport" open><summary><b>Full report</b> <span class="muted small">${esc(r.engine)} · ${esc(r.presetName)}</span></summary>
    ${deepHead(r)}
    <div class="lab-row head"><span>Measurement</span><span>Min</span><span>Max</span><span>${esc(r.key?.label || 'Range')}</span></div>
    ${r.rows.map(x => `<div class="lab-row"><span>${esc(x.name)}</span><span>${ROWVAL(x.min, x.k)}</span><span>${ROWVAL(x.max, x.k)}</span><span><b>${r.key ? ROWVAL(x.at, x.k) : ROWVAL(x.range, x.k)}</b>${pm(r, x.k)}</span></div>`).join('')}
    ${r.sides.length ? `<span class="eyebrow" style="margin-top:8px">Left / right</span>${r.sides.map(s => `<div class="lab-row"><span>${esc(s.name)}</span><span>L ${ROWVAL(s.left)}</span><span>R ${ROWVAL(s.right)}</span><span>${Math.round(s.diff)}° (${s.pct}%)</span></div>`).join('')}` : ''}
    ${deepHidden(r)}
    ${r.flags.map(f => `<p class="fa-note low" style="margin:0">${esc(f)}</p>`).join('')}
    ${curves(r)}
    ${r.notes.map(n => `<p class="muted small" style="margin:0">${esc(n)}</p>`).join('')}</details>`;
}

/** Deep analysis: how it was measured and what grade of estimate it is. */
function deepHead(r) {
  if (!r.deep) return '';
  const ev = r.deep.events || {}, run = ev.running, bits = [];
  if (ev.reps?.length) bits.push(`${ev.reps.length} reps found`);
  if (ev.jump) bits.push(`flight time ${Math.round(ev.jump.flightS * 1000)} ms (jump height about ${Math.round(ev.jump.jumpHeightCm)} cm)`);
  if (run?.available && run.cadence) bits.push(`cadence about ${run.cadence} steps a minute`);
  if (run && !run.available) bits.push(run.reason);
  return `<p class="small" style="margin:0"><b>Deep analysis.</b> ${esc(r.deep.methodText)} ${esc(r.deep.grade)}: each value shows its expected error, taken from published studies (not yet checked on Shred's own tests).</p>
    ${bits.length ? `<p class="muted small" style="margin:0">${esc(bits.join(' · '))}</p>` : ''}`;
}

/** Deep analysis: angles left out because the cameras couldn't judge them well (no rule can fire on them). */
function deepHidden(r) {
  const h = r.deep?.hidden || []; if (!h.length) return '';
  return `<p class="muted small" style="margin:0"><b>Left out (too uncertain for this camera set-up):</b> ${h.map(k => { const x = r.deep.reliability?.[k]; return esc(x?.name || k) + (x?.sd != null ? ` (± ${Math.round(x.sd)}°)` : ''); }).join(', ')}.</p>`;
}

function curves(r) {
  const c = r.curves || {}; if (!c.t?.length) return '';
  const pairs = [['kneeL', 'kneeR', 'Knee bend'], ['hipL', 'hipR', 'Hip bend'], ['elbowL', 'elbowR', 'Elbow bend'], ['ankleL', 'ankleR', 'Ankle bend'], ['trunkLean', null, 'Trunk lean'], ['sideBend', null, 'Side-bend'], ['separation', null, 'Hip–shoulder separation']].filter(([a]) => c[a]);
  const W = 300, H = 70, t0 = c.t[0], t1 = c.t.at(-1) || 1;
  const line = (vals, lo, hi, cls) => `<polyline fill="none" class="${cls}" stroke-width="2" points="${vals.map((v, i) => (v == null ? null : `${(6 + (c.t[i] - t0) / ((t1 - t0) || 1) * (W - 12)).toFixed(1)},${(6 + (1 - (v - lo) / ((hi - lo) || 1)) * (H - 12)).toFixed(1)}`)).filter(Boolean).join(' ')}"/>`;
  return `<span class="eyebrow" style="margin-top:8px">Curves${r.key?.t != null ? ' · dashed line: ' + esc(r.key.label.toLowerCase()) : ''}</span><div class="pf-curves">${pairs.map(([a, b, nm]) => {
    const all = [...c[a], ...(b ? c[b] || [] : [])].filter(v => v != null), lo = Math.min(...all), hi = Math.max(...all);
    const kx = r.key?.t != null ? 6 + (r.key.t - t0) / ((t1 - t0) || 1) * (W - 12) : null;
    return `<figure style="margin:0"><figcaption class="muted small">${esc(nm)}${b ? ' · <span class="pf-l">left</span> / <span class="pf-r">right</span>' : ''}</figcaption><svg viewBox="0 0 ${W} ${H}" class="sq-chart" role="img" aria-label="${esc(nm)} over the clip">${kx != null ? `<line x1="${kx}" x2="${kx}" y1="0" y2="${H}" stroke-dasharray="3 3" style="stroke:var(--muted)"/>` : ''}${line(c[a], lo, hi, 'pf-l')}${b && c[b] ? line(c[b], lo, hi, 'pf-r') : ''}</svg></figure>`;
  }).join('')}</div>`;
}

function historyView(T) {
  if (T.length < 1) return '';
  const presets = [...new Set(T.map(t => t.preset))], p = presets.includes(st.cmp) ? st.cmp : T.at(-1).preset, H = T.filter(t => t.preset === p);
  const rows = H.length >= 2 ? P.compare(H[0], H.at(-1)) : [];
  return `<div class="stack" id="pfHistory" style="gap:6px"><span class="eyebrow">History</span>
    ${T.map(t => `<div class="sq-row"><span>${day(t.at)}</span><span>${esc(P.PRESETS[t.preset] || t.preset)}</span><span class="muted small">${(t.keyNumbers || []).slice(0, 2).map(k => `${esc(k.label)} ${k.v}°`).join(' · ')}</span><span class="muted small">${t.status === 'released' ? `${(t.draft?.findings || []).length} notes sent` : 'to review'}</span></div>`).join('')}
    <label class="field">Compare first and latest<select id="pfCmp">${presets.map(x => `<option value="${x}" ${x === p ? 'selected' : ''}>${esc(P.PRESETS[x] || x)}</option>`).join('')}</select></label>
    ${rows.length ? `<div id="pfCompare">${rows.map(x => `<div class="lab-row"><span>${esc(x.label)}</span><span>${day(H[0].at)}: about ${x.base}°</span><span>${day(H.at(-1).at)}: about ${x.latest}°</span><b>${x.change > 0 ? '+' : ''}${x.change}°</b></div>`).join('')}</div>` : '<p class="muted small" style="margin:0">Two tests of the same movement are needed to compare.</p>'}</div>`;
}

async function persistDb(next, msg) {
  st.db = next; if (!st.r) P.saveDb(next);
  if (msg) X.toast(msg);
  render();
}

async function onClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.pfAth) { st.ath = b.dataset.pfAth; st.test = null; return render(); }
  if (b.dataset.pfTest) { pickTest(b.dataset.pfTest); return render(); }
  if (b.dataset.pfRm) { const [i, j] = b.dataset.pfRm.split(':').map(Number); st.draft = P.removeDrill(st.draft, i, j); return render(); }
  if (b.dataset.pfRmf != null) { st.draft = P.removeFinding(st.draft, +b.dataset.pfRmf); return render(); }
  const t = st.db.tests.find(x => x.id === st.test);
  if (b.id === 'pfSaveDraft' && t) {
    try { if (st.r) await st.r.saveDraft(t.id, st.draft); await persistDb(st.r ? { ...st.db, tests: st.db.tests.map(x => (x.id === t.id ? { ...x, draft: structuredClone(st.draft) } : x)) } : P.saveDraft(st.db, st.uid, t.id, st.draft), 'Edits saved. Not sent yet.'); }
    catch (err) { X.toast(`Not saved: ${err.message}`); }
  }
  if (b.id === 'pfApprove' && t) {
    st.errs = P.checkDraft(st.draft, LIB);
    if (st.errs.length) return render();
    try {
      if (st.r) { await st.r.approve(t, st.draft, LIB); st.db = await st.r.staffDb(); render(); X.toast('Sent to the athlete.'); }
      else await persistDb(P.approve(st.db, st.uid, t.id, { draft: st.draft, lib: LIB }), X.state.demo ? 'Sent. Open the app on this device to see the athlete’s view.' : 'Sent to the athlete.');
    } catch (err) { st.errs = err.errors || [err.message]; render(); }
  }
}

function onChange(e) {
  const el = e.target;
  if (el.id === 'pfClub') { st.club = el.value; st.ath = null; st.test = null; return render(); }
  if (el.id === 'pfCmp') { st.cmp = el.value; return render(); }
  if (el.id === 'pfRetest' && st.draft) { const t = Date.parse(el.value + 'T09:00:00Z'); if (t > 0) st.draft = { ...st.draft, retestAt: t }; return; }
  if (el.dataset.pfSwap && el.value) { const [i, j] = el.dataset.pfSwap.split(':').map(Number); st.draft = P.swapDrill(st.draft, i, j, el.value); render(); }
}

if (typeof window !== 'undefined') window.__qkCoachPerf = st;
