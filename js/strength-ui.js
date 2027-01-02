// Strength logging extras drawn on the workout list and the exercise history sheet (22 Dec 2026, five-star roadmap:
// strength). js/app.js draws the list (renderWorkLog) and owns saving; this file adds, after each draw:
//   - "Previous" you can tap: one tap puts last time's weight and reps into that set (as in Hevy);
//   - a number field that selects its contents when tapped, so a new weight is typed over the old one, not after it;
//   - under the next set of a barbell lift, the plates for each side (js/platecalc.js), with a sheet to pick the bar
//     and the plates the gym has;
//   - a quiet note when the next set, done as planned, would be a new best (js/lifthistory.js toBeat). It only ever
//     speaks about the set as planned: it never asks for more reps than the plan, so it cannot push anyone past the
//     last-set rule (js/worklog.js lastSetRule). [J] design choice.
//   - superset labels (A1, A2) on the exercise cards (js/supersets.js).
// and, for the history sheet, the trend line, the records and the rep bests.
// It changes nothing about when a workout counts as done. No number here is new: each comes from the modules named.
import * as PC from './platecalc.js';
import * as LH from './lifthistory.js';

let D = null;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n2 = x => +(+x).toFixed(2);
const date = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const BEST_WORDS = { weight: 'your heaviest weight on this lift', e1rm: 'your best estimated 1-rep max', reps: 'your most reps at this weight' };

/**
 * deps: { S: () => state, persist, unit: () => 'kg'|'lb', lib, toUnit, fromUnit, fmtW, openSheet, closeSheet, toast,
 *         labels: () => ({ id: 'A1' }), history(ex): open its history sheet, addEntry(set): save a typed lift }
 */
export function initStrength(deps) {
  D = deps;
  const list = $('#wlList'); if (!list || list.dataset.sui) return;
  list.dataset.sui = '1';
  list.addEventListener('click', e => {
    const pv = e.target.closest('[data-wlprev]'); if (pv) return usePrev(pv);
    const pl = e.target.closest('[data-wlplates]'); if (pl) return openPlates(pl.dataset.wlplates);
  });
  list.addEventListener('keydown', e => { const pv = e.target.closest?.('[data-wlprev]'); if (pv && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); usePrev(pv); } });
  // Tap a number: it is selected, so typing replaces it (one tap fewer than clearing it first). The finger lifting
  // straight after the focus would put the caret back and drop the selection, so that one lift is swallowed.
  let selAt = 0, selEl = null;
  const sel = i => { try { i.select(); } catch { /* not selectable */ } };
  list.addEventListener('focusin', e => { const i = e.target.closest?.('input[data-wlf]'); if (i) { selAt = Date.now(); selEl = i; sel(i); } });
  list.addEventListener('mouseup', e => { if (e.target === selEl && Date.now() - selAt < 500) { e.preventDefault(); sel(selEl); selAt = 0; } });
  list.addEventListener('input', e => { const i = e.target.closest?.('input[data-wlf]'); const card = i?.closest('[data-wlex]'); if (card) hint(card); });
}

const fire = el => el.dispatchEvent(new Event('change', { bubbles: true }));
/** Last time's numbers into this row (the list's own change handler saves them). */
function usePrev(pv) {
  const row = pv.closest('.wl-row'); if (!row || row.classList.contains('done')) return;
  const kg = row.querySelector('[data-wlf="kg"]'), reps = row.querySelector('[data-wlf="reps"]');
  if (kg && pv.dataset.kg) kg.value = pv.dataset.kg;
  if (reps && pv.dataset.reps) reps.value = pv.dataset.reps;
  fire(reps || kg); hint(row.closest('[data-wlex]'));
  D.toast?.('Last time\'s numbers filled in. Tap ✓ when the set is done.');
}

/** After the list is drawn: make "Previous" tappable, add superset labels, and the line under each next set. */
export function decorate() {
  if (!D) return;
  const list = $('#wlList'); if (!list) return;
  let lab = {}; try { lab = D.labels?.() || {}; } catch { lab = {}; }
  for (const card of list.querySelectorAll('.wl-ex[data-wlex]')) {
    const k = card.dataset.wlex;
    if (lab[k] && !card.querySelector('.wl-ss')) { const b = card.querySelector('.wl-name b'); if (b) b.insertAdjacentHTML('beforebegin', `<span class="ss wl-ss" title="Superset: done back to back">${esc(lab[k])}</span> `); }
    for (const row of card.querySelectorAll('.wl-row:not(.done)')) {
      const pv = row.querySelector('.prev'), txt = pv?.textContent.trim() || '';
      const m = txt.match(/^([\d.]+)\s*\S+\s*×\s*(\d+)$/) || null, bw = !m && txt.match(/^(\d+)\s*reps$/);
      if (!pv || (!m && !bw)) continue;
      pv.dataset.wlprev = '1'; if (m) { pv.dataset.kg = m[1]; pv.dataset.reps = m[2]; } else pv.dataset.reps = bw[1];
      pv.setAttribute('role', 'button'); pv.tabIndex = 0; pv.classList.add('tap'); pv.setAttribute('aria-label', `Last time: ${txt}. Tap to use these numbers.`);
    }
    hint(card);
  }
}

/** The line under the next working set of one exercise: plates for a barbell lift, and "would be a new best". */
function hint(card) {
  if (!D || !card) return;
  card.querySelector('.wl-hint')?.remove();
  const row = [...card.querySelectorAll('.wl-row:not(.done)')].find(r => !r.classList.contains('ty-W')); if (!row) return;
  const k = card.dataset.wlex, item = D.lib[k], u = D.unit(), S = D.S();
  const kgIn = row.querySelector('[data-wlf="kg"]'), shown = kgIn ? parseFloat(kgIn.value) : NaN, reps = parseInt(row.querySelector('[data-wlf="reps"]')?.value, 10);
  const parts = [];
  if (kgIn && shown > 0 && PC.usesBar(item)) {
    const p = PC.plan(shown, PC.settings(S.prefs, u, { micro: !!S.profile?.micro }));
    if (p) parts.push(`<button type="button" class="linkbtn wl-plates" data-wlplates="${esc(k)}" aria-label="Plates: ${esc(p.text)}. Tap to change the bar or plates.">${esc(p.text)}</button>`);
  }
  if (reps > 0 && (!kgIn || shown > 0)) {
    const tb = LH.toBeat(sets(), k, kgIn ? D.fromUnit(shown, u) : 0);
    if (tb && tb.reps <= reps) parts.push(`<span class="wl-tobeat">🏆 Done as planned, this set would be ${BEST_WORDS[tb.kind] || 'a new best'}.</span>`);
  }
  if (parts.length) row.insertAdjacentHTML('afterend', `<div class="wl-hint">${parts.join('')}</div>`);
}

/* ---------- Plates sheet ---------- */
function openPlates(k) {
  const u = D.unit(), S = D.S(), card = $(`#wlList [data-wlex="${CSS.escape(k)}"]`);
  const row = card && [...card.querySelectorAll('.wl-row:not(.done)')].find(r => !r.classList.contains('ty-W'));
  const start = parseFloat(row?.querySelector('[data-wlf="kg"]')?.value) || '';
  D.openSheet(`<div class="stack" id="pcRoot"><div><span class="eyebrow">Plates</span><h2 class="display h2" id="rsheetTitle" style="margin-top:6px;font-size:1.3rem">${esc(D.lib[k]?.name || 'Barbell')}</h2></div>
    <label class="field">Weight on the bar (${u})<input id="pcKg" type="number" inputmode="decimal" step="0.5" min="0" value="${start}"></label>
    <div id="pcOut" class="pc-out" aria-live="polite"></div>
    <div><span class="eyebrow">Your bar</span><div class="chip-wrap" id="pcBars" role="group" aria-label="Bar weight"></div>
      <label class="field" style="margin-top:8px">Another bar (${u})<input id="pcBar" type="number" inputmode="decimal" step="0.5" min="${PC.BAR_LIMITS[u][0]}" max="${PC.BAR_LIMITS[u][1]}" placeholder="${PC.BAR_LIMITS[u][0]} to ${PC.BAR_LIMITS[u][1]}"></label></div>
    <div><span class="eyebrow">Plates your gym has</span><div class="chip-wrap" id="pcPlates" role="group" aria-label="Plates available"></div></div>
    <p class="muted small" style="margin:0">Collars are not counted. The app remembers your bar and plates.</p>
    <button type="button" class="cta" id="pcDone">Done</button></div>`);
  const draw = () => {
    const s = PC.settings(D.S().prefs, u, { micro: !!D.S().profile?.micro }), kg = parseFloat($('#pcKg').value), p = PC.plan(kg, s);
    $('#pcBars').innerHTML = PC.BARS[u].map(b => `<button type="button" class="chip${b.w === s.bar ? ' on' : ''}" data-pcbar="${b.w}" aria-pressed="${b.w === s.bar}">${b.w} ${u} · ${esc(b.name)}</button>`).join('');
    if (document.activeElement !== $('#pcBar')) $('#pcBar').value = PC.BARS[u].some(b => b.w === s.bar) ? '' : s.bar;
    $('#pcPlates').innerHTML = PC.allPlates(u).map(x => `<button type="button" class="chip${s.plates.includes(x) ? ' on' : ''}" data-pcplate="${x}" aria-pressed="${s.plates.includes(x)}">${x}</button>`).join('');
    const use = o => (o ? `<button type="button" class="ghost" data-pcuse="${o.total}">Use ${o.total} ${u}<span class="muted small"> · ${esc(PC.describe(s.bar, u, o.side))}</span></button>` : '');
    $('#pcOut').innerHTML = !p ? '<p class="muted small" style="margin:0">Type the weight to see the plates for each side.</p>'
      : p.exact ? `<p class="pc-line"><b>${esc(p.text)}</b></p>${picture(p)}`
      : p.under ? `<p class="pc-line"><b>${esc(p.text)}.</b></p><p class="muted small" style="margin:0">Pick a lighter bar below, or use dumbbells for this weight.</p>`
      : `<p class="pc-line"><b>${p.target} ${u} cannot be loaded with these plates.</b></p><p class="muted small" style="margin:0">The nearest weights:</p><div class="btn-row" style="flex-wrap:wrap">${use(p.below)}${p.above && p.above.total !== p.below.total ? use(p.above) : ''}</div>`;
  };
  const save = next => { const S2 = D.S(), cur = PC.settings(S2.prefs, u, { micro: !!S2.profile?.micro }); S2.prefs = PC.saveSettings(S2.prefs || {}, u, { ...cur, ...next }); D.persist(); draw(); };
  $('#pcRoot').onclick = e => {
    const b = e.target.closest('[data-pcbar]'); if (b) return save({ bar: +b.dataset.pcbar });
    const pl = e.target.closest('[data-pcplate]');
    if (pl) { const S2 = D.S(), cur = PC.settings(S2.prefs, u, { micro: !!S2.profile?.micro }), x = +pl.dataset.pcplate, on = cur.plates.includes(x);
      if (on && cur.plates.length === 1) return D.toast?.('Keep at least one plate.');
      return save({ plates: on ? cur.plates.filter(p => p !== x) : [...cur.plates, x] }); }
    const us = e.target.closest('[data-pcuse]');
    if (us) { const i = row?.isConnected ? row.querySelector('[data-wlf="kg"]') : null; if (i) { i.value = us.dataset.pcuse; fire(i); } $('#pcKg').value = us.dataset.pcuse; return draw(); }
    if (e.target.closest('#pcDone')) { D.closeSheet(); decorate(); }
  };
  $('#pcKg').oninput = draw;
  $('#pcBar').onchange = e => { const v = parseFloat(e.target.value), [lo, hi] = PC.BAR_LIMITS[u]; if (v >= lo && v <= hi) save({ bar: v }); else { e.target.value = ''; D.toast?.(`A bar weighs ${lo} to ${hi} ${u}.`); } };
  draw();
}
/** One side of the bar, drawn as plates (heaviest nearest the collar), for a glance while loading. */
function picture(p) {
  if (!p.side.length) return '';
  const max = Math.max(...PC.allPlates(p.unit));
  return `<div class="pc-bar" role="img" aria-label="One side of the bar: ${esc(PC.sideText(p.side))}"><i class="pc-sleeve"></i>${p.side.map(x => `<i class="pc-plate" style="height:${Math.round(30 + 60 * Math.sqrt(x / max))}%"><span>${x}</span></i>`).join('')}<i class="pc-end"></i></div>`;
}

/* ---------- One-rep max: the number, Add entry, See all (1 Jan 2027) ---------- */
const sets = () => LH.withEntries(D.S());
const kgText = kg => D.fmtW(Math.round(kg * 2) / 2, D.unit());
const moved = c => (c == null ? '' : Math.abs(c) < LH.FLAT ? '<span class="lh-dir">level</span>' : `<span class="lh-dir ${c > 0 ? 'up' : 'down'}">${c > 0 ? '+' : '−'}${Math.round(Math.abs(c) * 100)}%</span>`);
/** The newest estimate for one lift, its date and its change. '' with nothing to estimate from. */
export function oneRepHtml(k) {
  const o = D && LH.oneRep(sets(), k); if (!o) return '';
  return `<div class="or-now" data-or="${esc(k)}"><div><span class="eyebrow">Estimated 1-rep max</span><b class="or-kg">${esc(kgText(o.kg))}</b></div><div class="or-side">${moved(o.change)}<span class="muted small">${date(o.at)}</span></div></div>`;
}
/** The Strength card's own row: the number for the chosen lift, then the two buttons. */
export function drawOneRep(box, k) {
  if (!D || !box) return;
  box.innerHTML = `${k ? oneRepHtml(k) : ''}<div class="btn-row"><button type="button" class="ghost" data-oradd="${esc(k || '')}">Add entry</button>${LH.board(sets()).length ? '<button type="button" class="ghost" data-orall>See all</button>' : ''}</div>`;
  box.onclick = e => { const a = e.target.closest('[data-oradd]'); if (a) return openEntry(a.dataset.oradd); if (e.target.closest('[data-orall]')) openAll(); };
}
export function openAll() {
  const rows = LH.board(sets()).filter(r => D.lib[r.ex]);
  D.openSheet(`<div class="stack" id="orAll"><h2 class="display h2" id="rsheetTitle" style="font-size:1.4rem">1-rep max</h2><div class="or-list">${rows.map(r => `<button type="button" class="or-row" data-orex="${esc(r.ex)}"><span>${esc(D.lib[r.ex].name)}<span class="muted small">${date(r.at)}</span></span><b>${esc(kgText(r.kg))}</b>${moved(r.change)}</button>`).join('')}</div><button type="button" class="cta" data-oradd="">Add entry</button></div>`);
  $('#orAll').onclick = e => { const b = e.target.closest('[data-orex]'); if (b) return D.history(b.dataset.orex); if (e.target.closest('[data-oradd]')) openEntry(''); };
}
/** One lift, typed in. Saved as a logged set that never touches the plan (js/lifthistory.js entrySet). */
export function openEntry(k) {
  const S = D.S(), u = D.unit(), known = LH.board(sets()).map(r => r.ex), can = Object.keys(D.lib).filter(id => PC.usesBar(D.lib[id]) || known.includes(id));
  const ids = [...new Set([...(k ? [k] : []), ...known, ...can.sort((a, b) => D.lib[a].name.localeCompare(D.lib[b].name))])].filter(id => D.lib[id]);
  const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  D.openSheet(`<div class="stack" id="orEntry"><h2 class="display h2" id="rsheetTitle" style="font-size:1.4rem">Add entry</h2>
    <label class="field">Lift<select id="orLift">${ids.map(id => `<option value="${esc(id)}"${id === k ? ' selected' : ''}>${esc(D.lib[id].name)}</option>`).join('')}</select></label>
    <div class="grid2"><label class="field">Weight (${u})<input id="orKg" type="number" inputmode="decimal" min="0" step="0.5"></label><label class="field">Reps<input id="orReps" type="number" inputmode="numeric" min="1" max="12" step="1"></label></div>
    <label class="field">Date<input id="orDay" type="date" value="${today}" max="${today}"></label>
    <p class="small" id="orBad" role="alert" style="margin:0" hidden></p><button type="button" class="cta" id="orSave">Save</button></div>`);
  $('#orSave').onclick = () => {
    const ex = $('#orLift').value, e = LH.entrySet({ ex, kg: D.fromUnit(parseFloat($('#orKg').value), u), reps: Number($('#orReps').value), day: $('#orDay').value }, D.lib, { sessions: sets() });
    if (!e) { $('#orBad').textContent = 'Check the weight, 1 to 12 reps, and the date.'; $('#orBad').hidden = false; return; }
    D.addEntry(e); D.history(ex);
  };
}

/* ---------- History sheet ---------- */
/** The sessions that set a best: what was lifted, its share of the max, and that day's reps, volume and average. */
function recordRows(k) {
  const r = LH.recordDays(sets(), k); if (!r.length) return '';
  const row = x => `<div class="or-rec"><div><b>${esc(`${D.fmtW(x.set.kg, D.unit())} × ${x.set.reps}`)}</b><span class="muted small">${date(x.at)}</span></div><div class="or-nums">${[['of max', `${Math.round(x.pct * 100)}%`], ['reps', x.reps], ['volume', `${Math.round(D.toUnit(x.volume, D.unit())).toLocaleString('en-GB')} ${D.unit()}`], ['average', `${Math.round(x.intensity * 100)}%`]].map(([a, b]) => `<span><b>${esc(b)}</b><span class="muted small">${a}</span></span>`).join('')}</div></div>`;
  return `<div id="orRecs"><span class="eyebrow">Personal records</span>${r.slice(0, 3).map(row).join('')}${r.length > 3 ? `<details class="fold"><summary class="small">See all ${r.length}</summary>${r.slice(3).map(row).join('')}</details>` : ''}</div>`;
}
/** The trend, records and rep bests for exercise k, as HTML for the history sheet ('' with nothing logged). */
export function historyHtml(k) {
  if (!D) return '';
  const S = D.S(), u = D.unit(), w = kg => D.fmtW(Math.round(kg * 2) / 2, u), days = LH.sessionsFor(sets(), k);
  if (!days.length) return '';
  const tr = LH.trend(days), rec = LH.records(sets(), k), rb = LH.repBests(sets(), k), out = [];
  if (tr) {
    const sp = LH.spark(tr.values, { w: 132, h: 36 }), pct = Math.round(Math.abs(tr.change) * 100);
    const val = v => (tr.metric === 'e1rm' ? w(v) : `${v} reps`), what = tr.metric === 'e1rm' ? 'Estimated 1-rep max' : 'Best set';
    const word = tr.dir === 'up' ? `up ${pct}%` : tr.dir === 'down' ? `down ${pct}%` : 'level';
    out.push(`<div class="lh-trend" id="lhTrend" data-dir="${tr.dir}"><div><span class="eyebrow">Trend · last ${tr.n} sessions</span><p style="margin:2px 0 0"><b>${esc(val(tr.from))} → ${esc(val(tr.to))}</b> <span class="lh-dir ${tr.dir}">${word}</span></p><p class="muted small" style="margin:0">${what}, ${date(tr.days[0])} to ${date(tr.days[tr.days.length - 1])}.</p></div>
      ${sp ? `<svg viewBox="0 0 132 36" width="132" height="36" role="img" aria-label="${what} over the last ${tr.n} sessions: ${word}"><path d="${sp.d}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${sp.x}" cy="${sp.y}" r="3.5" fill="currentColor"/></svg>` : ''}</div>`);
  } else out.push(`<p class="muted small" id="lhTrend" style="margin:0">One session so far. Train it again and the trend shows here.</p>`);
  const cells = [];
  if (rec.heaviest?.kg > 0) cells.push(['Heaviest', `${w(rec.heaviest.kg)} × ${rec.heaviest.reps}`, rec.heaviest.at]);
  if (rec.bestE1) cells.push(['Est. 1-rep max', w(rec.bestE1.kg), rec.bestE1.set.at]);
  if (rec.mostReps) cells.push(['Most reps', rec.mostReps.kg > 0 ? `${rec.mostReps.reps} at ${w(rec.mostReps.kg)}` : `${rec.mostReps.reps}`, rec.mostReps.at]);
  if (rec.bestVolume?.kg > 0) cells.push(['Most in a session', `${Math.round(D.toUnit(rec.bestVolume.kg, u)).toLocaleString('en-GB')} ${u}`, rec.bestVolume.at]);
  if (cells.length) out.push(`<div><span class="eyebrow">Records · ${rec.sessions} session${rec.sessions === 1 ? '' : 's'}</span><div class="lh-recs" id="lhRecs">${cells.map(([a, b, at]) => `<div><span class="muted small">${a}</span><b>${esc(b)}</b><span class="muted small">${date(at)}</span></div>`).join('')}</div></div>`);
  out.push(recordRows(k));
  if (rb.length) out.push(`<div><span class="eyebrow">Best weight for reps</span><div class="lh-reps" id="lhReps">${rb.map(r => `<span><span class="muted small">${r.reps}+ rep${r.reps === 1 ? '' : 's'}</span><b>${esc(w(r.kg))}</b></span>`).join('')}</div></div>`);
  if (rec.bestE1) out.push(`<p class="muted small" style="margin:0">The 1-rep max is an estimate from your logged sets (Epley formula, sets of 12 reps or fewer). It is a guide, not a tested max.</p>`);
  return out.join('');
}
