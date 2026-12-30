// Hormones on screen (js/hormones.js). One section on the Bloods page (#bdHormones): lab hormone results over time
// (with the cycle day or phase, and the time of day, each against the lab's own range), the home test strip timeline
// (typed in, or read from Apple Health), the likely ovulation window and "Your patterns". The cycle page shows the
// same marks inside its own history (cycleCardHTML, called from js/cycle/ui.js), so there is one calendar, not two.
// Track and trend only: no plan change, no interpretation beyond in or out of the lab's range, never a hormone level
// estimated from sleep, heart or temperature, and never contraception.
import { sandboxHealth } from './ownerpreview.js';
import { nightSleepMin } from './health.js';
import * as B from './bloods.js';
import * as HM from './hormones.js';
import * as ST from './bloods-stage.js'; // the life stage at sample collection, kept apart from today's (23 Dec 2026)
import * as CS from './cycle/status.js';
import * as EV from './cycle/evidence.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = q => document.querySelector(q);
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60e3).toISOString().slice(0, 10);
const fmt = k => new Date(k + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const NO_CYCLE = Object.freeze({ starts: [], lh: {}, symptoms: {}, training: {}, status: null });
let H = null, cyc = NO_CYCLE, note = '';
/** What the cycle status allows (js/cycle/status.js); with no cycle tracking, a natural cycle. */
const showOf = st => st?.show || { fertileWindow: true, lhWindow: true, ovulationConfirm: true, phaseCards: true, symptoms: true, periodPrediction: true };

/** host: { S(), persist(), toast(t), render() } */
export function initHormones(host) {
  H = host;
  document.addEventListener('click', onClick);
  document.addEventListener('change', e => {
    if (!H) return;
    if (e.target.matches?.('[data-hmwindow]')) { H.S().hormones = HM.setWindowConsent(store(), !!e.target.checked); H.persist(); render(); return void import('./cycle/ui.js').then(m => m.renderCycle?.()).catch(() => {}); }
    if (e.target.id !== 'hmBbtRemind') return; store().bbtRemind = e.target.checked; H.persist(); syncBbt(); });
  syncBbt();
}
const store = () => (H.S().hormones ||= HM.blank());
const health = () => sandboxHealth(globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.Health); // no writes during an owner preview
const female = S => S.profile?.sex === 'female' || S.profile?.gender === 'woman';

/** Period starts, cycle-page LH results and symptoms, from her (encrypted, consented) cycle tracking. */
async function loadCycle() {
  try { const m = await import('./cycle/ui.js'); cyc = (await m.hormoneInputs?.()) || NO_CYCLE; /* she may have said no since: the last read is never kept */ } catch { /* cycle tracking off */ }
}
/** Daily series for "Your patterns": sleep, resting heart rate, HRV (Apple Health), wrist temperature, training feel. */
export function seriesFrom(S, hm = S.hormones, training = {}) {
  const d = S.health?.data || {}, pick = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, +v.value]).filter(([, v]) => Number.isFinite(v)));
  return {
    sleep: Object.fromEntries(Object.entries(d.nights || {}).map(([k, v]) => [k, nightSleepMin(v)]).filter(([, v]) => v > 0)),
    rhr: pick(d.daily?.resting_hr), hrv: pick(d.nightly?.hrv_sdnn),
    wrist: Object.fromEntries((hm?.temps || []).filter(t => t.kind === 'wrist').map(t => [t.date, t.value])),
    training,
  };
}

function labHTML(S) {
  const log = B.usableLog(S.longevity?.bloods || []), ids = B.MARKERS.filter(m => m.hormone).map(m => m.id).filter(id => log.some(e => e.id === id));
  if (!ids.length) return '<p class="muted small" style="margin:0" id="hmNoLab">No hormone results yet. Add them with Add report, with the cycle day or time of the test.</p>';
  return ids.map(id => {
    const m = B.marker(id), xs = B.trend(log, id).slice(-6).reverse();
    return `<div class="stack hm-lab" data-hmlab="${id}" style="gap:2px"><b class="small">${esc(m.name)}</b>${xs.map(e => {
      const a = B.assess(e, S.profile?.sex), ctx = [e.cycleDay ? `cycle day ${e.cycleDay}` : '', e.phase ? B.PHASES.find(p => p.id === e.phase)?.label.toLowerCase() : '', e.time ? B.TIMES.find(t => t.id === e.time)?.label.toLowerCase() : ''].filter(Boolean).join(', ');
      const st = ST.readFor(S, e); // a maternity-era, unknown-stage or no-cycle-context sample is shown, not read against a range
      const where = !st.interpret && a.level !== 'urgent' && a.level !== 'review' ? st.note : a.level === 'within' ? 'in the lab\'s range' : a.level === 'none' ? 'no lab range saved' : `${a.where === 'below' ? 'below' : 'above'} the lab's range. Talk to your doctor about this result`;
      return `<span class="small"><span class="data">${B.show(m, e.unit, e.si)} ${esc(e.unit)}</span> · ${fmt(B.dayKey(e.at))}${ctx ? ` (${esc(ctx)})` : ''} · ${esc(where)}</span>`;
    }).join('')}${m.when ? `<span class="muted small">${esc(m.when)}</span>` : ''}</div>`;
  }).join('') + (n => (n ? `<p class="small" style="margin:0" id="hmPill">${esc(n)}</p>` : ''))(ST.contraceptionNote(ids, cyc.status?.status)) + stageHTML(S, log.filter(e => ids.includes(e.id)));
}
/** One question per blood sample: her life stage WHEN IT WAS TAKEN (her answer, or "I don't know"; never guessed from
 *  today). Asked only where it changes how a result is read (js/bloods-stage.js asks). */
function stageHTML(S, entries) {
  const keys = new Map(); for (const e of entries) if (ST.asks(S, e)) { const k = ST.keyOf(e); if (!keys.has(k) || keys.get(k) < e.at) keys.set(k, e.at); }
  const rows = [...keys].sort((a, b) => b[1] - a[1]).slice(0, 4); if (!rows.length) return '';
  return `<div class="stack" id="hmStage" style="gap:6px">${rows.map(([key, at]) => { const a = ST.stageAt(S, key);
    return a ? `<span class="small" data-hmstagedone="${esc(key)}">Sample of ${fmt(B.dayKey(at))}: ${esc(ST.STAGE_LABELS[a].toLowerCase())}. <button type="button" class="linkbtn" data-hm="stageclear" data-key="${esc(key)}">Change</button></span>`
      : `<div class="stack" role="group" aria-label="${esc(ST.STAGE_Q)} Sample of ${fmt(B.dayKey(at))}" data-hmstageq="${esc(key)}" style="gap:4px"><span class="small"><b>Sample of ${fmt(B.dayKey(at))}.</b> ${esc(ST.STAGE_Q)}</span>
        <div class="row" style="gap:8px;flex-wrap:wrap">${ST.STAGE_ANSWERS.map(v => `<button type="button" class="mchip" data-hm="stage" data-key="${esc(key)}" data-stage="${v}">${esc(ST.STAGE_LABELS[v])}</button>`).join('')}</div></div>`; }).join('')}
    <span class="muted small">${esc(ST.STAGE_WHY)}</span></div>`;
}
function stripsHTML(S) {
  const h = store(), t = today(), xs = HM.allStrips(h, cyc.lh).filter(x => HM.diffDays(x.date, t) <= 120).reverse(), mk = HM.marks(h, cyc.lh);
  const row = x => `<li class="hm-strip ${x.result}" data-hmstrip="${x.date}|${x.kind}"><span class="small">${fmt(x.date)} · ${esc(HM.STRIP_KINDS[x.kind])}: <b>${esc(HM.STRIP_RESULTS[x.result])}</b>${x.source === 'health' ? ' <span class="muted">(Apple Health)</span>' : ''}</span>${x.source === 'typed' ? `<button type="button" class="linkbtn del" data-hm="del" data-date="${x.date}" data-kind="${x.kind}" aria-label="Remove ${esc(HM.STRIP_KINDS[x.kind])} of ${fmt(x.date)}">Remove</button>` : ''}</li>`;
  // 25 Dec 2026 (Twin brief 07): what her readings showed, in plain words. Never "rise confirmed".
  const rises = Object.entries(mk).filter(([, v]) => v.tempHigher).map(([d]) => `<li class="hm-strip rise"><span class="small">${fmt(d)} · ${esc(HM.MARK_WORDS.tempHigher)}</span></li>`);
  return xs.length || rises.length ? `<ul class="hm-strips">${[...xs.map(row), ...rises].join('')}</ul>` : '<p class="muted small" style="margin:0" id="hmNoStrips">No test strips logged yet.</p>';
}
function patternsHTML(S) {
  const ps = HM.patterns(cyc.starts, seriesFrom(S, store(), cyc.training), cyc.symptoms);
  return ps.length ? `<ul class="hm-patterns">${ps.slice(0, 4).map(p => `<li class="small" data-hmpattern="${esc(p.key)}">${esc(cyc.status?.show?.bleedPatterns ? p.text.replace(/your period/g, 'your bleed') : p.text)}</li>`).join('')}</ul><p class="muted small" style="margin:0">Your own patterns from your logs and Apple Health. They don't measure hormones.</p>`
    : `<p class="muted small" style="margin:0" id="hmNoPatterns">Your patterns appear after ${HM.PATTERN.MIN_CYCLES} logged cycles with sleep, heart or symptom data.</p>`;
}
/** Her own choice to see the estimate (js/hormones.js windowAllowed). Logging a strip never turns it on. */
const windowAskHTML = () => `<label class="check small" data-hmwindowask><input type="checkbox" data-hmwindow ${HM.windowAllowed(store()) ? 'checked' : ''}> <span>${esc(HM.WINDOW_ASK)} <span class="muted">${esc(HM.WINDOW_ASK_SUB)}</span></span></label>`;
/** The Hormones section on the Bloods page. */
export function sectionHTML() {
  if (!H) return '';
  const S = H.S(), fem = female(S), sh = showOf(cyc.status), lhu = fem ? lhState() : null, w = fem && sh.fertileWindow && sh.lhWindow && !lhu ? HM.likelyWindow(store(), today(), cyc.lh) : null, paused = HM.phasePaused(store(), today()) || !!cyc.status?.paused;
  return `<details class="card bd-hormones" id="bdHormonesFold"><summary><b>Hormones</b></summary><div class="stack" style="gap:10px;margin-top:8px">
    <span class="eyebrow">Lab results</span>${labHTML(S)}
    ${fem ? `<span class="eyebrow">Home test strips</span>
    ${paused ? `<p class="small" style="margin:0" id="hmPaused">${cyc.status?.paused ? esc(cyc.status.lines[0]) : 'Cycle-phase information is paused after a positive pregnancy test.'}</p>` : w ? `<p class="small" style="margin:0" id="hmWindow">${esc(w.text)}</p>` : cyc.status && !sh.fertileWindow ? `<p class="small" style="margin:0" id="hmNoWindow">${esc(cyc.status.lines[0] || 'No ovulation window is shown.')}</p>` : ''}
    ${!paused && !lhu && sh.fertileWindow && sh.lhWindow ? windowAskHTML() : ''}
    ${lhu ? `<p class="small" style="margin:0" id="hmLhUnreliable">${esc(EV.lhLine(irregularNow()))}</p>` : ''}
    ${sh.ovulationConfirm && !paused ? `<span class="eyebrow">What you logged, by cycle</span>${evidenceHTML(S)}` : ''}
    ${stripsHTML(S)}
    <div class="grid2"><label class="field">Day<input type="date" id="hmDate" max="${today()}" value="${today()}"></label>
      <label class="field">Test<select id="hmKind">${Object.entries(HM.STRIP_KINDS).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label></div>
    <label class="field">Result, as you read it<select id="hmResult">${Object.entries(HM.STRIP_RESULTS).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
    <div class="btn-row"><button type="button" class="ghost" data-hm="add">Save test result</button>${health() ? '<button type="button" class="ghost" data-hm="health">Read from Apple Health</button>' : ''}</div>
    ${note ? `<p class="small" role="status" style="margin:0" id="hmNote">${esc(note)}</p>` : ''}
    ${paused ? '' : bbtHTML()}
    <span class="eyebrow">Your patterns</span>${patternsHTML(S)}` : ''}
    <p class="muted small" style="margin:0">Tracking only: nothing here changes your plan. ${esc(HM.FERTILITY_LINE)}</p></div></details>`;
}
/** Marks for the cycle page (js/cycle/ui.js), inside its own history. */
export function cycleCardHTML(lhDays = {}, st = null) {
  if (!H) return '';
  // The window is an estimate for a member who chose to see it (HM.likelyWindow checks her choice); a logged result alone shows as a log line.
  const sh = showOf(st), h = store(), mk = HM.marks(h, lhDays), canWindow = sh.fertileWindow && sh.lhWindow && !st?.paused && !h.lhUnreliable && !HM.phasePaused(h, today()), w = canWindow ? HM.likelyWindow(h, today(), lhDays) : null, ds = Object.keys(mk).sort().reverse().slice(0, 6);
  if (!ds.length && !w) return '';
  return `<div class="card stack" id="cyHormoneMarks"><span class="eyebrow">Test strips on your cycle</span>
    ${ds.map(d => `<span class="small">${fmt(d)}: ${esc(HM.markWords(mk[d]).join(', '))}</span>`).join('')}
    ${w ? `<p class="small" style="margin:0">${esc(w.text)}</p>` : ''}${canWindow && ds.some(d => mk[d].lh) ? windowAskHTML() : ''}<p class="muted small" style="margin:0">${esc(HM.FERTILITY_LINE)}</p></div>`;
}
/** LH looks unreliable for her (sticky once seen in any cycle): { start } or null. */
function lhState(starts = cyc.starts, lh = cyc.lh, keep = true) {
  const h = store();
  if (!keep) { if (h.lhUnreliable) { delete h.lhUnreliable; H.persist?.(); } return EV.lhUnreliable({ starts, strips: HM.allStrips(h, lh), today: today() }) || null; } // she said no: worked out for the Cycle page only, nothing kept outside it
  if (!h.lhUnreliable) { const u = EV.lhUnreliable({ starts, strips: HM.allStrips(h, lh), today: today() }); if (u) { h.lhUnreliable = { ...u, at: new Date().toISOString() }; H.persist?.(); } }
  return h.lhUnreliable || null;
}
const irregularNow = (starts = cyc.starts) => cyc.status?.status === 'irregular' || CS.looksIrregular(starts, today());
/** Progesterone blood tests from Bloods: the date, and whether Bloods itself would read the sample (js/bloods-stage.js
 *  readFor). When Bloods refuses, every reader here refuses too; the value and the lab's range are not passed on at all
 *  (25 Dec 2026, Twin brief 07). */
const progLabs = S => B.usableLog(S.longevity?.bloods || []).filter(e => e.id === 'progesterone').map(e => ({ date: B.dayKey(e.at), readable: (() => { try { return ST.readFor(S, e).interpret === true; } catch { return false; } })() }));
/** The evidence ladder, per cycle (js/cycle/evidence.js). */
function evidenceHTML(S, starts = cyc.starts, st = cyc.status, lh = cyc.lh, keep = true) {
  const h = store(), rows = EV.evidenceByCycle({ starts, strips: HM.allStrips(h, lh), temps: h.temps || [], labs: progLabs(S), status: st?.status || 'natural', lhReliable: !lhState(starts, lh, keep), today: today() });
  if (!rows.length) return `<p class="small" style="margin:0" id="hmEvidence" data-level="none">${esc(EV.NONE_TEXT)} ${esc(EV.CHEAPEST)}</p>`;
  const last = rows.at(-1);
  return `<ul class="hm-confirm" id="hmEvidence">${rows.slice().reverse().map(r => `<li class="small" data-hmevidence="${r.start}" data-level="${r.level}">Cycle from ${fmt(r.start)}: <b>${esc(EV.LEVELS[r.level])}</b>. ${esc(r.text)}</li>`).join('')}</ul>${last.level === 'none' ? `<p class="muted small" style="margin:0" id="hmCheapest">${esc(EV.CHEAPEST)}</p>` : ''}`;
}
/** Morning temperature: one tap (yesterday's value pre-filled), "maybe off" reasons, the chart with its coverline. */
function bbtHTML() {
  const h = store(), last = (h.temps || []).filter(t => t.kind === 'bbt').at(-1), t = today(), from = cyc.starts.filter(d => d <= t).at(-1) || HM.addDays(t, -35);
  const done = (h.temps || []).some(x => x.kind === 'bbt' && x.date === t);
  return `<span class="eyebrow">Morning temperature</span>
    ${EV.chartSVG(h.temps || [], from, HM.addDays(t, 1))}
    <div class="grid2"><label class="field">°C, before you get up<input type="number" id="hmTemp" inputmode="decimal" step="0.01" min="35" max="38.5" value="${last ? last.value : ''}" placeholder="36.45"></label>
      <label class="field">Maybe off?<select id="hmOff"><option value="">No, a normal morning</option>${Object.entries(EV.OFF_REASONS).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label></div>
    <div class="btn-row"><button type="button" class="ghost" data-hm="temp">${done ? 'Update today\'s temperature' : 'Save today\'s temperature'}</button></div>
    <label class="check small"><input type="checkbox" id="hmBbtRemind" ${h.bbtRemind ? 'checked' : ''}> Remind me each morning</label>
    <p class="muted small" style="margin:0">Readings marked "maybe off" are kept but not used. A watch's wrist temperature counts too.</p>`;
}
/** TSH results from Bloods, oldest to newest (thyroid declared). */
function tshHTML(S) {
  const xs = B.trend(S.longevity?.bloods || [], 'tsh').slice(-4);
  if (!xs.length) return '<p class="muted small" style="margin:0" id="cyTsh">No TSH results yet. Add them on the Bloods page.</p>';
  return `<p class="small" style="margin:0" id="cyTsh">TSH: ${xs.map(e => `${B.show(B.marker('tsh'), e.unit, e.si)} ${esc(e.unit)} (${fmt(B.dayKey(e.at))})`).join(' → ')}</p>`;
}
/** Training days and food for the energy check (last 4 weeks). */
function loadAndEnergy(S, now = Date.now()) {
  const trainingDays = [...(S.sessions || []).filter(x => !x.demo).map(x => x.at), ...(S.runs || []).map(r => r.at || r.start).filter(Boolean)];
  return { load: CS.trainingLoad({ trainingDays, now }), energy: CS.energyAvailability({ food: S.food?.log || [], trainingDays, weightKg: +S.profile?.weightKg, bodyFat: +S.profile?.bodyFat || undefined, now }) };
}
/**
 * The cycle page's status card (js/cycle/ui.js): one line on what is shown and why, the PMOS cycle-by-cycle list,
 * the TSH trend, and the irregular-periods card (also flagged to the coach). ctx: { starts, today, setup }.
 */
export function statusCardHTML(st, { starts = [], today: t = today(), setup = null, gapConfirmed = false, lh = cyc.lh, share = true } = {}) {
  if (!H || !st) return '';
  const S = H.S();
  const { load, energy } = loadAndEnergy(S);
  const card = CS.irregularCard({ status: st.status, starts, today: t, setupAt: setup?.at, regularity: setup?.regularity, load, energy, gapConfirmed });
  // 25 Dec 2026 (Twin brief 08): drawing this card used to write S.cycleFlag = { irregular: true } into the app's own
  // saved state, for every member, whatever she had been asked (the flag was once sent to the coach; js/sync.js has
  // sent null since 12 Dec). No permission she has given names it, so nothing is written any more. The card is shown
  // here, privately, and a flag an older version saved is removed.
  if (S.cycleFlag) { delete S.cycleFlag; H.persist?.(); }
  const lhu = lhState(starts, lh, share);
  if (st.status === 'natural' && !card && !lhu) return '';
  return `<div class="card stack" id="cyStatus" data-status="${esc(st.status)}"><span class="eyebrow">${esc(st.label)}</span>
    ${st.lines.map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}
    ${lhu ? `<p class="small" style="margin:0" id="cyLhUnreliable">${esc(EV.lhLine(st.status === 'irregular' || CS.looksIrregular(starts, t)))}</p>` : ''}
    ${st.status === 'pmos' ? evidenceHTML(S, starts, st, lh, share) : ''}
    ${st.show.tshTrend ? tshHTML(S) : ''}
    ${card ? `<div class="stack" id="cyIrregular" style="gap:4px"><b class="small">${esc(card.text)}</b><button type="button" class="linkbtn" data-go="food">Check what you eat</button></div>` : ''}
    <p class="muted small" style="margin:0">Not a diagnosis, and not contraception. ${esc(HM.FERTILITY_LINE)}</p></div>`;
}
/**
 * getCycleSignals(): read-only, for other modules (the "brain" that combines bloods, cycle, sleep, HRV, mood and
 * training). Null when cycle tracking is off or she hasn't agreed to it. Never a hormone level, never a cause.
 * @returns { status, label, paused, phase: { status, label } | null, evidence: 'logged'|'none'|null (what she logged; never a confirmation),
 *   lhUnreliable: boolean, lastPeriod: date | null, starts: [date], nextStart: date | null (the cycle screen's own estimate) }
 */
export async function getCycleSignals() {
  if (!H) return null;
  let inp = null; try { const m = await import('./cycle/ui.js'); inp = await m.hormoneInputs?.(); } catch { return null; }
  if (!inp?.status) return null;
  // What other screens may read: the status from what she DECLARED (set-up answers and situation ticks), never an
  // irregularity worked out from her logs (js/cycle/ui.js hormoneInputs; 25 Dec 2026, Twin brief 08).
  const h = store(), st = inp.declared || inp.status, S = H.S();
  const ev = st.show.ovulationConfirm && !st.paused ? EV.evidenceByCycle({ starts: inp.starts, strips: HM.allStrips(h, inp.lh), temps: h.temps || [], labs: progLabs(S), status: st.status, lhReliable: !h.lhUnreliable, today: today() }).at(-1) : null;
  return { status: st.status, label: st.label, paused: !!st.paused, phase: inp.phase || null, evidence: ev ? ev.level : null,
    lhUnreliable: !!h.lhUnreliable, lastPeriod: inp.starts.at(-1) || null, starts: [...inp.starts], nextStart: inp.nextStart || null };
}
export const phasePaused = () => !!H && HM.phasePaused(H.S().hormones, today());

export async function render() {
  if (!H) return;
  const el = $('#bdHormones'); if (!el) return;
  const open = $('#bdHormonesFold')?.open;
  el.innerHTML = sectionHTML(); if (open) $('#bdHormonesFold').open = true;
  if (female(H.S())) { await loadCycle(); el.innerHTML = sectionHTML(); if (open) $('#bdHormonesFold').open = true; }
}
let LNX = null;
/** The opt-in morning reminder (local notification on the iPhone). */
export async function syncBbt() {
  try { LNX ||= await import('./localnotify.js'); await LNX.syncChannel('bbt', EV.bbtReminders({ on: !!H?.S().hormones?.bbtRemind })); } catch { /* web: no local notifications */ }
}
async function readHealth() {
  const P = health(); if (!P) return;
  note = 'Reading Apple Health…'; render();
  try {
    await P.requestAuthorization({ types: HM.HEALTH_TYPES });
    const t = today(), r = await P.read({ from: HM.addDays(t, -120), to: t, types: HM.HEALTH_TYPES });
    const rows = (r?.samples || []).map(HM.fromHealthRow).filter(Boolean);
    H.S().hormones = HM.merge(store(), rows); H.persist();
    note = rows.length ? `Read ${rows.length} entr${rows.length === 1 ? 'y' : 'ies'} from Apple Health.` : 'Nothing new in Apple Health.';
  } catch { note = 'Couldn\'t read Apple Health. Check the permissions in the Health app.'; }
  render();
}
function onClick(e) {
  const b = e.target.closest('[data-hm]'); if (!b || !H) return;
  const S = H.S();
  if (b.dataset.hm === 'health') return readHealth();
  if (b.dataset.hm === 'stage' || b.dataset.hm === 'stageclear') { const ch = b.dataset.hm === 'stage' ? ST.setStageAt(S, b.dataset.key, b.dataset.stage) : ST.clearStageAt(S, b.dataset.key); if (ch) { H.persist(); H.render?.(); } return render(); }
  if (b.dataset.hm === 'add') {
    const r = HM.addStrip(store(), { date: $('#hmDate').value, kind: $('#hmKind').value, result: $('#hmResult').value });
    if (!r.ok) { note = 'Pick a day and a result.'; return render(); }
    S.hormones = r.store; note = 'Saved.'; H.persist(); return render();
  }
  if (b.dataset.hm === 'temp') {
    const v = +$('#hmTemp').value, off = $('#hmOff').value || undefined, date = $('#hmDate')?.value || today();
    if (!(v >= 35 && v <= 38.5)) { note = 'Type the reading in °C, for example 36.45.'; return render(); }
    S.hormones = HM.merge(store(), [{ date, kind: 'bbt', value: +v.toFixed(2), off, source: 'typed' }]); note = off ? 'Saved, marked maybe off: it won\'t be used.' : 'Saved.'; H.persist(); return render();
  }
  if (b.dataset.hm === 'del') { S.hormones = HM.removeStrip(store(), b.dataset.date, b.dataset.kind); note = 'Removed.'; H.persist(); return render(); }
}
