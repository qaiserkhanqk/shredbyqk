// Bloods screen (Longevity > Bloods, QK 2026-12-10): "Your latest results" first (only tests entered, out-of-range ones
// highlighted), a sticky jump bar of groups plus search, then every group folded in lab-report order with one line
// each ("N of M entered · K to look at"). Adding: "Add from report photo" (the phone's own text reader, every value
// confirmed by the person before it is saved) or typing a result. Logic: js/bloods.js; everything stays on the phone.
import * as B from './bloods.js';
import * as P from './picture.js';
import { readReport } from './bloodread.js';
import { chartSVG } from './bloodchart.js';

// reading: a report being reviewed (nothing is pre-ticked: each value is confirmed). openHist: test whose history is open.
let X = null, reading = null, openHist = null, editing = null, progress = '', query = '';
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = () => { const s = (X.S.longevity ||= {}); s.tests ||= []; s.bloods ||= []; return s; };
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const canScan = () => !!globalThis.Capacitor?.Plugins?.TextScan;

/** Lab-report order. Names as people read them on a report. */
export const GROUPS = Object.freeze([
  ['Full blood count', 'Full blood count'], ['Sugar', 'Sugar'], ['Kidney', 'Kidney'], ['Liver', 'Liver'], ['Lipids', 'Lipids'],
  ['Thyroid', 'Thyroid'], ['Vitamins and minerals', 'Vitamins & minerals'], ['Iron', 'Iron'], ['Salts and minerals', 'Salts (electrolytes)'],
  ['Inflammation and muscle', 'Inflammation & muscle'], ['Hormones', 'Hormones'],
]);
const LOOK = new Set(['urgent', 'review', 'outside']);
const slug = g => g.toLowerCase().replace(/[^a-z]+/g, '-');

/** Per group: markers, the latest entered results, and how many to look at. Pure (tests/bloods-ui.test.mjs). */
export function groupSummary(latest) {
  return GROUPS.map(([id, label]) => {
    const markers = B.MARKERS.filter(m => m.group === id), rs = latest.filter(r => r.marker.group === id);
    return { id, label, slug: slug(id), markers, results: rs, entered: rs.length, total: markers.length, look: rs.filter(r => LOOK.has(r.level)).length };
  }).filter(g => g.total);
}
export const groupLine = g => `${g.entered} of ${g.total} entered${g.look ? ` · ${g.look} to look at` : ''}`;
/** Latest results, the ones to look at first (urgent, then review, then outside), then the rest by date. */
export const latestOrdered = latest => [...latest].sort((a, b) => (rank(b.level) - rank(a.level)) || b.entry.at - a.entry.at);
const rank = l => ({ urgent: 3, review: 2, outside: 1 }[l] || 0);

export function initBloods(x) {
  X = x;
  const root = $('#bloods'); if (!root) return;
  root.addEventListener('click', onClick);
  root.addEventListener('change', e => { if (e.target.id === 'lgbRDate' && reading) { reading.day = e.target.value; renderBloods(); } });
  root.addEventListener('input', e => { if (e.target.id === 'bdSearch') { query = e.target.value; filter(); } });
}

export function renderBloods() {
  const S = X.S, st = store(), sex = S.profile?.sex, latest = B.latestAll(st.bloods, sex), groups = groupSummary(latest), ch = B.changesSinceLast(st.bloods, sex);
  const look = latest.filter(r => LOOK.has(r.level)).length, scan = canScan();
  $('#lgBloods').innerHTML = `
    <div class="card stack" id="bdAdd">
      <button type="button" class="cta" data-lgbscan ${scan ? '' : 'disabled aria-describedby="bdSoon"'}>Add from report photo</button>
      ${scan ? '' : '<span class="muted small" id="bdSoon">Report photo: coming soon here. Type results for now.</span>'}
      ${progress ? `<p class="small" id="lgbProgress" role="status" style="margin:0">${esc(progress)}</p>` : ''}
      ${reading ? reviewHTML() : ''}
      <details class="lg-add-fold" id="bdTypeFold"><summary>Type a result</summary>
      <div class="lg-add">
        <div class="grid2"><label class="field">Test<select id="lgbId">${GROUPS.map(([g, label]) => `<optgroup label="${esc(label)}">${B.MARKERS.filter(m => m.group === g).map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
          <label class="field">Unit<select id="lgbUnit"></select></label></div>
        <div class="grid2"><label class="field">Result<input id="lgbVal" type="number" inputmode="decimal" step="any"></label><label class="field">Sample date<input id="lgbDate" type="date"></label></div>
        <div class="grid2"><label class="field">Lab range: low<input id="lgbLo" type="number" inputmode="decimal" step="any" placeholder="optional"></label><label class="field">Lab range: high<input id="lgbHi" type="number" inputmode="decimal" step="any" placeholder="optional"></label></div>
        <p class="err small" id="lgbErr" role="alert" hidden></p>
        <button type="button" class="cta" data-lgbadd>Save result</button></div></details>
    </div>
    <div class="card stack">${loopHTML(S)}</div>
    <div class="card stack" id="bdLatest"><div class="card-head"><b>Your latest results</b><span class="muted small">${latest.length ? `${latest.length} test${latest.length === 1 ? '' : 's'}${look ? ` · ${look} to look at` : ''}` : ''}</span></div>
      ${latest.length ? latestOrdered(latest).map(bloodCard).join('') : '<p class="muted small" style="margin:0" id="bdNone">No results yet. Add your last lab report above.</p>'}
      ${ch ? changesHTML(ch) : ''}</div>
    <div class="bd-jump" id="bdJump" role="navigation" aria-label="Blood test groups">
      <label class="field"><span class="sr-only">Search blood tests</span><input type="search" id="bdSearch" placeholder="Search tests" value="${esc(query)}" autocomplete="off"></label>
      <div class="bd-chips">${groups.map(g => `<button type="button" class="chip${g.look ? ' look' : ''}" data-bdjump="${g.slug}">${esc(g.label)}</button>`).join('')}</div>
    </div>
    <div class="stack bd-groups" id="bdGroups">${groups.map(groupHTML).join('')}<p class="muted small" id="bdNoMatch" style="margin:0" hidden>No test with that name.</p></div>
    <p class="muted small bd-foot" style="margin:0">General guidance, not a diagnosis.</p>`;
  const sel = $('#lgbId'), units = () => { $('#lgbUnit').innerHTML = B.marker(sel.value).units.map(u => `<option>${esc(u)}</option>`).join(''); };
  sel.onchange = units; units();
  $('#lgbDate').value = new Date().toISOString().slice(0, 10);
  if (query) filter();
}

function groupHTML(g) {
  const missing = g.markers.filter(m => !g.results.some(r => r.marker.id === m.id));
  return `<details class="card bd-group" id="bd-${g.slug}" data-bdgroup="${g.slug}"${g.results.some(r => r.entry.id === openHist) ? ' open' : ''}>
    <summary><b>${esc(g.label)}</b><span class="muted small bd-line${g.look ? ' look' : ''}">${groupLine(g)}</span></summary>
    <div class="stack bd-rows">${latestOrdered(g.results).map(r => `<button type="button" class="bd-row ${r.level}" data-bdname="${esc(r.marker.name.toLowerCase())}" data-lghist="${esc(r.entry.id)}" data-bdgo><span class="small">${esc(r.marker.name)}</span><span class="data small">${val(r.marker, r.entry.unit, r.entry.si, r.entry.q)}</span></button>`).join('')}
    ${missing.map(m => `<div class="bd-row bd-empty" data-bdname="${esc(m.name.toLowerCase())}"><span class="small">${esc(m.name)}</span><button type="button" class="linkbtn" data-bdaddid="${m.id}" aria-label="Add a ${esc(m.name)} result">Add</button></div>`).join('')}</div></details>`;
}
/** Search: show matching rows only, open the groups that have them. */
function filter() {
  const q = query.trim().toLowerCase(); let any = false;
  for (const d of document.querySelectorAll('#bdGroups [data-bdgroup]')) {
    let n = 0; for (const r of d.querySelectorAll('.bd-row')) { const hit = !q || r.dataset.bdname.includes(q); r.hidden = !hit; if (hit) n++; }
    d.hidden = !!q && !n; if (q && n) d.open = true; if (n) any = true;
  }
  const nm = $('#bdNoMatch'); if (nm) nm.hidden = !q || any;
}

/** Upload → Act → Retest → See the change. Each step is a button that goes to the part of the page for it. */
export function loopHTML(S, now = Date.now()) {
  const l = P.bloodLoop(S.longevity?.bloods || [], S.profile?.sex, now);
  const step = (name, i) => { const cls = i === l.step ? 'now' : l.done[i] ? 'done' : 'todo';
    return `<li class="${cls}"${i === l.step ? ' aria-current="step"' : ''}><button type="button" data-bdloop="${i}"><span class="pic-step-n" aria-hidden="true">${l.done[i] && i !== l.step ? '✓' : i + 1}</span><span>${esc(name)}</span>${cls === 'done' ? '<span class="sr-only"> (done)</span>' : ''}</button></li>`; };
  return `<div class="pic-loop-wrap" id="lgLoop"><span class="eyebrow">Your bloods loop</span>
    <ol class="pic-loop">${P.LOOP.map(step).join('')}</ol>
    <p class="small" style="margin:0" id="lgLoopLine">${esc(P.loopLine(l, now))}</p></div>`;
}
const LOOP_TO = ['#bdAdd', '#bdLatest', '#bdAdd', '#lgChanges'];

const ARROW = { up: '↑', down: '↓', same: '→' };
const WHERE = { within: 'within', above: 'above', below: 'below' };
const val = (m, u, si, q) => `${q ? esc(q) + ' ' : ''}${B.show(m, u, si)} ${esc(u)}`;
function changesHTML(ch) {
  const item = c => `<li class="lg-ch${c.moved ? ' moved' : ''}"><b>${esc(c.marker.name)}</b> <span class="data">${B.show(c.marker, c.now.unit, c.prev.si)} → ${val(c.marker, c.now.unit, c.now.si, c.now.q)}</span> <span aria-label="${c.dir === 'same' ? 'about the same' : c.dir === 'up' ? 'went up' : 'went down'}">${ARROW[c.dir]}</span>${c.moved ? `<br><span class="small">Was ${WHERE[c.before]} the range, now ${WHERE[c.after]} it.</span>` : ''}</li>`;
  return `<details class="lg-changes" id="lgChanges"><summary class="small"><b>Changed since your last report</b> · ${ch.items.length}</summary>
    <span class="muted small">${day(new Date(ch.from + 'T12:00').getTime())} → ${day(new Date(ch.to + 'T12:00').getTime())}</span>
    <ul class="lg-ch-list">${ch.items.map(item).join('')}</ul></details>`;
}
/** One test: latest value, one line, and its history in a fold. Urgent and review lines stay in full (safety). */
function bloodCard(r) {
  const st = store(), u = r.entry.unit, tr = B.trend(st.bloods, r.entry.id), prev = tr.length > 1 ? tr[tr.length - 2] : null, open = openHist === r.entry.id;
  const dir = prev ? (Math.abs(r.entry.si - prev.si) <= Math.abs(prev.si) * 0.02 ? 'same' : r.entry.si > prev.si ? 'up' : 'down') : null;
  const line = r.level === 'urgent' || r.level === 'review' ? r.text : SHORT[r.level](r);
  return `<div class="lg-blood ${r.level}" data-lgcard="${esc(r.entry.id)}"><div class="lg-blood-top"><b>${esc(r.marker.name)}</b><span class="data">${val(r.marker, u, r.entry.si, r.entry.q)}${dir ? ` <span aria-label="${dir === 'same' ? 'about the same as last time' : dir === 'up' ? 'up since last time' : 'down since last time'}">${ARROW[dir]}</span>` : ''}</span></div>
    <span class="small">${esc(line)}</span>
    <button type="button" class="linkbtn" data-lghist="${esc(r.entry.id)}" aria-expanded="${open}" aria-label="${open ? 'Hide' : 'More about'} ${esc(r.marker.name)}">${open ? 'Hide' : 'More'}</button>
    ${open ? histHTML(r, tr) : ''}</div>`;
}
const SHORT = {
  outside: r => `${r.where === 'above' ? 'Above' : 'Below'} the range · ${day(r.entry.at)}. Worth asking your doctor.`,
  within: r => `Within the range · ${day(r.entry.at)}`,
  none: r => `No range saved · ${day(r.entry.at)}`,
};
function histHTML(r, tr) {
  const m = r.marker;
  const rows = [...tr].reverse().map(e => {
    const key = `${e.id}|${e.at}`;
    if (editing === key) return `<li class="lg-hist-row editing"><div class="grid2"><label class="field">Result (${esc(e.unit)})<input id="lgeVal" type="number" inputmode="decimal" step="any" value="${B.show(m, e.unit, e.si)}"></label>
      <label class="field">Sample date<input id="lgeDate" type="date" value="${B.dayKey(e.at)}"></label></div><p class="err small" id="lgeErr" role="alert" hidden></p>
      <div class="row" style="gap:12px"><button type="button" class="cta" data-lgesave="${esc(key)}">Save</button><button type="button" class="linkbtn" data-lgecancel>Cancel</button></div></li>`;
    return `<li class="lg-hist-row"><span><span class="data">${val(m, e.unit, e.si, e.q)}</span> <span class="muted small">${day(e.at)}${e.lo != null || e.hi != null ? ` · lab range ${e.lo != null ? B.show(m, e.unit, e.lo) : ''}${e.lo != null && e.hi != null ? '–' : e.hi != null ? 'up to ' : ' and above'}${e.hi != null ? B.show(m, e.unit, e.hi) : ''}` : ''}</span></span>
      <span class="row" style="gap:10px"><button type="button" class="linkbtn" data-lgedit="${esc(key)}" aria-label="Correct the ${esc(m.name)} result of ${day(e.at)}">Edit</button><button type="button" class="linkbtn del" data-lgdel="${esc(key)}" aria-label="Remove the ${esc(m.name)} result of ${day(e.at)}">Remove</button></span></li>`;
  }).join('');
  const chart = tr.length > 1 ? chartSVG(store().bloods, m.id, X.S.profile?.sex, { unit: r.entry.unit }) : '';
  return `<div class="lg-hist">${r.level === 'outside' ? `<p class="small" style="margin:0">${esc(r.text)}</p>` : ''}${chart ? `${chart}<span class="muted small">Shaded: ${tr.some(e => e.lo != null || e.hi != null) ? 'your lab\'s range' : 'the typical adult range'}.</span>` : ''}<ul class="lg-hist-list">${rows}</ul></div>`;
}

/* ---------- Report photo: read on the phone, every value confirmed before saving ---------- */
function pending() {
  const at = reading.day ? new Date(reading.day + 'T12:00').getTime() : null;
  const xs = at ? reading.found.filter((_, i) => reading.keep.has(i)).map(f => ({ ...f.entry, at })) : [];
  return { at, xs, merge: B.mergeResults(store().bloods, xs) };
}
const saveLabel = n => (n ? `Save ${n} confirmed` : 'Confirm a result to save');
function reviewHTML() {
  const { at, xs, merge } = pending(), d = reading.date, sex = X.S.profile?.sex;
  const dup = at && xs.length && !merge.added && !merge.updated;
  return `<div class="lg-review" id="lgReview"><span class="eyebrow">Check each result</span>
    <p class="small" style="margin:0">Found ${reading.found.length} on ${reading.pages} page${reading.pages === 1 ? '' : 's'}. Tick each one that matches your report.</p>
    ${reading.truncated ? `<p class="small plan-short" style="margin:0">Read the first ${reading.pages} of ${reading.pageCount} pages. Type the rest.</p>` : ''}
    ${reading.found.length ? `<label class="field">Sample date<input id="lgbRDate" type="date" value="${esc(reading.day || '')}" max="${B.dayKey(Date.now())}"></label>
    ${d ? '' : '<p class="muted small" style="margin:0">No date found. Pick the day the blood was taken.</p>'}
    ${dup ? `<p class="small plan-short" id="lgbDup" role="status" style="margin:0">Already saved (${day(at)}).</p>` : ''}` : ''}
    ${reading.found.length > 1 ? `<p class="muted small" style="margin:0">Nothing is ticked until you check it against your report.</p><button type="button" class="linkbtn" data-lgball>${reading.keep.size === reading.found.length ? 'Untick all' : `I've checked them: tick all ${reading.found.length}`}</button>` : ''}
    ${reading.found.length ? reading.found.map((f, i) => { const a = B.assess(f.entry, sex); return `<label class="lg-found ${a.level}"><input type="checkbox" data-lgkeep="${i}" ${reading.keep.has(i) ? 'checked' : ''} aria-label="${esc(f.name)} ${f.value} ${esc(f.unit)} matches my report"><span><b>${esc(f.name)}</b> <span class="data">${f.q ? esc(f.q) + ' ' : ''}${f.value} ${esc(f.unit)}</span></span></label>`; }).join('') : '<p class="small" style="margin:0">Couldn\'t read any results. Try a sharper, flat photo, or type them.</p>'}
    ${reading.unreadable.length ? `<p class="muted small" style="margin:0">Couldn't read: ${esc(reading.unreadable.join(', '))}.</p>` : ''}
    ${reading.found.length ? `<div class="row" style="gap:8px"><button type="button" class="cta" data-lgbkeep ${at && reading.keep.size ? '' : 'disabled'}>${saveLabel(reading.keep.size)}</button><button type="button" class="linkbtn" data-lgbdrop>Discard</button></div>` : ''}</div>`;
}
async function scanReport() {
  const TS = globalThis.Capacitor?.Plugins?.TextScan; if (!TS) return;
  let sub = null;
  try {
    sub = await TS.addListener?.('progress', e => { progress = `Reading page ${e.page} of ${e.of}…`; const el = $('#lgbProgress'); if (el) el.textContent = progress; else renderBloods(); });
    const r = await TS.scan(), out = readReport(r.lines || []);
    // Nothing is pre-ticked (QK 2026-12-10): every scanned value is confirmed by the person before it is saved.
    reading = { ...out, day: out.date?.date || '', keep: new Set(), pages: r.pages || 1, pageCount: r.pageCount || r.pages || 1, truncated: !!r.truncated };
  } catch (e) { if (!/cancel/i.test(String(e?.message || e))) X.toast('Couldn\'t read that. Try a sharper photo, flat and in good light.'); }
  finally { progress = ''; try { sub?.remove?.(); } catch {} }
  renderBloods();
  $('#lgReview')?.scrollIntoView({ block: 'start' });
}

function openType(id) {
  const f = $('#bdTypeFold'); if (!f) return; f.open = true;
  if (id) { $('#lgbId').value = id; $('#lgbId').onchange(); }
  f.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => $('#lgbVal')?.focus(), 250);
}
function onClick(e) {
  const st = store(), del = e.target.closest('[data-lgdel]');
  if (e.target.closest('[data-lgbscan]')) return scanReport();
  const ad = e.target.closest('[data-bdaddid]'); if (ad) return openType(ad.dataset.bdaddid);
  const lp = e.target.closest('[data-bdloop]');
  if (lp) { const el = $(LOOP_TO[+lp.dataset.bdloop]) || $('#bdLatest'); if (el?.tagName === 'DETAILS') el.open = true; el?.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  const jp = e.target.closest('[data-bdjump]');
  if (jp) { const g = $(`#bd-${jp.dataset.bdjump}`); if (g) { g.open = true; g.scrollIntoView({ block: 'start', behavior: 'smooth' }); } return; }
  const kp = e.target.closest('[data-lgkeep]');
  if (kp && reading) { const i = +kp.dataset.lgkeep; kp.checked ? reading.keep.add(i) : reading.keep.delete(i); const b = $('[data-lgbkeep]'); if (b) { b.textContent = saveLabel(reading.keep.size); b.disabled = !(reading.keep.size && reading.day); } return; }
  if (e.target.closest('[data-lgball]') && reading) { reading.keep = reading.keep.size === reading.found.length ? new Set() : new Set(reading.found.map((_, i) => i)); renderBloods(); $('#lgReview')?.scrollIntoView({ block: 'start' }); return; }
  if (e.target.closest('[data-lgbdrop]')) { reading = null; return renderBloods(); }
  if (e.target.closest('[data-lgbkeep]') && reading) {
    const { at, xs, merge } = pending(); if (!at) return X.toast('Pick the date the sample was taken.');
    if (!xs.length) return X.toast('Tick each result that matches your report first.');
    st.bloods = merge.log; X.S.longevity.bloods = st.bloods;
    (st.reports ||= []).push({ at, savedAt: Date.now(), pages: reading.pages, n: xs.length, added: merge.added });
    st.lastReportAt = Date.now(); reading = null; X.persist(); renderBloods();
    X.toast(merge.added || merge.updated ? `${merge.added + merge.updated} result${merge.added + merge.updated === 1 ? '' : 's'} saved under ${day(at)}.` : `Already saved: nothing was added twice.`);
    if (xs.some(x => B.assess(x, X.S.profile?.sex).level === 'urgent')) X.toast('One result needs medical attention today. See its card.');
    return;
  }
  const hs = e.target.closest('[data-lghist]');
  if (hs) { const id = hs.dataset.lghist, fromGroup = hs.hasAttribute('data-bdgo'); openHist = fromGroup || openHist !== id ? id : null; editing = null; renderBloods(); $(`[data-lgcard="${CSS.escape(id)}"]`)?.scrollIntoView({ block: fromGroup ? 'start' : 'nearest', behavior: fromGroup ? 'smooth' : 'auto' }); return; }
  const ed = e.target.closest('[data-lgedit]'); if (ed) { editing = ed.dataset.lgedit; return renderBloods(); }
  if (e.target.closest('[data-lgecancel]')) { editing = null; return renderBloods(); }
  const es = e.target.closest('[data-lgesave]');
  if (es) {
    const [id, at0] = es.dataset.lgesave.split('|'), i = st.bloods.findIndex(b => b.id === id && String(b.at) === at0); if (i < 0) return;
    const old = st.bloods[i], at = $('#lgeDate').value ? new Date($('#lgeDate').value + 'T12:00').getTime() : old.at;
    const r = B.readResult({ id, value: $('#lgeVal').value, unit: old.unit, at });
    $('#lgeErr').hidden = r.ok; $('#lgeErr').textContent = r.error || ''; if (!r.ok) return;
    const { q, ...keep } = old; st.bloods[i] = { ...keep, si: r.entry.si, at, edited: Date.now() };
    editing = null; X.persist(); renderBloods(); return X.toast(`${B.marker(id).name} corrected`);
  }
  if (e.target.closest('[data-lgbadd]')) {
    const at = $('#lgbDate').value ? new Date($('#lgbDate').value + 'T12:00').getTime() : Date.now();
    const r = B.readResult({ id: $('#lgbId').value, value: $('#lgbVal').value, unit: $('#lgbUnit').value, labLow: $('#lgbLo').value, labHigh: $('#lgbHi').value, at });
    $('#lgbErr').hidden = r.ok; $('#lgbErr').textContent = r.error || '';
    if (!r.ok) return;
    const mg = B.mergeResults(st.bloods, [r.entry]); st.bloods = mg.log; X.S.longevity.bloods = st.bloods; X.persist(); renderBloods();
    if (mg.same) X.toast('That result is already saved for that day.');
    else X.toast(`${B.marker(r.entry.id).name} saved`);
    if (B.assess(r.entry, X.S.profile?.sex).level === 'urgent') X.toast('This result needs medical attention today. See the card.');
    return;
  }
  if (del) { const [id, at] = del.dataset.lgdel.split('|'); st.bloods = st.bloods.filter(b => !(b.id === id && String(b.at) === at)); X.S.longevity.bloods = st.bloods; X.persist(); renderBloods(); }
}
