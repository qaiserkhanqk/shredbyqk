// Longevity screen: the Healthspan fitness score, the tests behind it, and the blood test log.
// Logic lives in js/longevity.js and js/bloods.js; this file only draws and saves. Everything stays on the phone.
import * as L from './longevity.js';
import * as B from './bloods.js';
import { readReport } from './bloodread.js';
import { chartSVG } from './bloodchart.js';
import * as PU from './picture-ui.js';

// reading: { found, unreadable, date, day, keep:Set, pages, pageCount, truncated } after a report upload, until saved.
// openHist: the test whose history (chart and every result) is open. editing: 'id|at' of the result being corrected.
let X = null, openTest = null, reading = null, openHist = null, editing = null, progress = '';
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
// Other screens also write here (bloodSnooze, lastReportAt), so make sure both lists exist before pushing to them.
const store = () => { const s = (X.S.longevity ||= {}); s.tests ||= []; s.bloods ||= []; return s; };
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Everything the score uses, from what the app already knows plus the tests logged here. */
export function inputs(S, now = Date.now()) {
  const p = S.profile || {}, t = S.longevity?.tests || [], v = id => L.latest(t, id, now)?.value ?? null;
  const fa = (S.fitage || []).filter(x => now - x.at <= 90 * DAY).slice(-1)[0];
  const days = new Set((S.sessions || []).filter(x => !x.demo && now - x.at <= 28 * DAY).map(x => new Date(x.at).toDateString()));
  const steps = Object.entries(S.food?.steps || {}).filter(([k, n]) => now - new Date(k).getTime() <= 14 * DAY && +n > 0).map(([, n]) => +n);
  const sleep = (S.readiness || []).filter(r => now - r.at <= 14 * DAY && r.sleepQ).map(r => r.sleepQ);
  const pulse = v('restHr') ?? (S.vitals || []).filter(x => x.bpm && now - x.at <= 30 * DAY).slice(-1)[0]?.bpm ?? null;
  return { age: +p.age || null, sex: p.sex, heightCm: +p.heightCm || null, fitnessAge: fa ? fa.fitnessAge : null, pushups: v('pushups'),
    strengthPerWeek: (S.sessions || []).some(x => !x.demo) ? days.size / 4 : null, srt: v('srt'), oneLeg: v('oneLeg'),
    steps: steps.length >= 3 ? steps.reduce((a, b) => a + b, 0) / steps.length : null, waist: v('waist'), restHr: pulse, sleepQ: sleep.length >= 3 ? sleep.reduce((a, b) => a + b, 0) / sleep.length : null, grip: v('grip') };
}

export function initLongevity(x) {
  X = x;
  $('#longevity').addEventListener('click', onClick);
  // The sample date on the review: changing it re-checks whether this report is already saved.
  $('#longevity').addEventListener('change', e => { if (e.target.id === 'lgbRDate' && reading) { reading.day = e.target.value; renderLongevity(); } });
}

export function renderLongevity() {
  const S = X.S, d = inputs(S), dom = L.domains(d), sc = L.score(dom), act = L.nextAction(dom), warn = L.cautions(d), st = store();
  PU.renderPicture(S);
  const bar = k => `<div class="lg-dom"><span>${L.LABELS[k]}</span><div class="bar"><i style="width:${dom[k] ?? 0}%"></i></div><b>${dom[k] ?? '–'}</b></div>`;
  $('#lgScore').innerHTML = `<div class="card-head"><b>Healthspan fitness</b><span class="muted small">out of 100</span></div>
    ${sc.score != null ? `<div class="num lg-big" id="lgNumber">${sc.score}</div>` : `<p class="muted" id="lgNeed" style="margin:0">Do ${sc.need} more checks below to see your score.</p>`}
    <div class="lg-doms">${Object.keys(L.WEIGHTS).map(bar).join('')}</div>
    ${act ? `<p class="qk-line" style="margin:0"><span class="eyebrow">Next step</span> ${esc(act.text)}</p>` : ''}
    ${warn.map(w => `<p class="small plan-short" style="margin:0">${esc(w)}</p>`).join('')}
    <p class="muted small" style="margin:0">Fitness tests linked to staying healthy for longer. Not a lifespan prediction or medical advice.</p>`;

  $('#lgTests').innerHTML = `<div class="card-head"><b>Six quick tests</b><span class="muted small">retest every 4–12 weeks</span></div>` + L.TESTS.map(t => {
    const last = L.latest(st.tests, t.id), open = openTest === t.id;
    return `<div class="lg-test"><button type="button" class="lg-test-head" data-lgopen="${t.id}" aria-expanded="${open}"><span><b>${esc(t.name)}</b><span class="muted small">${last ? `${last.value} ${esc(t.unit.split(',')[0].split(' (')[0])} · ${day(last.at)}` : 'Not done yet'}</span></span><span aria-hidden="true">${open ? '−' : '+'}</span></button>
      ${open ? `<div class="lg-test-body"><p class="small" style="margin:0">${esc(t.how)}</p>
        <div class="lg-row"><label class="field">${esc(t.unit)}<input id="lgVal" type="number" inputmode="decimal" min="${t.min}" max="${t.max}" step="${t.step}"></label><button type="button" class="cta" data-lgsave="${t.id}">Save</button></div></div>` : ''}</div>`;
  }).join('') + `<p class="muted small" style="margin:0">Also uses your steps, training and sleep.</p>`;

  const sex = S.profile?.sex, latest = B.latestAll(st.bloods, sex), ch = B.changesSinceLast(st.bloods, sex);
  const attention = latest.filter(r => r.level === 'urgent' || r.level === 'review');
  const groups = [...new Set(B.MARKERS.map(m => m.group))].map(g => [g, latest.filter(r => r.marker.group === g && !attention.includes(r))]).filter(([, rs]) => rs.length);
  $('#lgBloods').innerHTML = `${PU.loopHTML(S)}
    ${PU.pillsHTML(latest)}
    ${ch ? changesHTML(ch) : ''}
    ${attention.length ? `<span class="eyebrow">Needs attention</span>${attention.map(bloodCard).join('')}` : ''}
    ${groups.map(([g, rs]) => `<span class="eyebrow lg-group">${esc(g)}</span>${rs.map(bloodCard).join('')}`).join('')}
    <div class="lg-upload">
      <button type="button" class="cta" data-lgbscan>Upload your lab report</button>
      <span class="muted small">Photo or PDF, every page. Read on your phone, never uploaded.</span>
      ${progress ? `<p class="small" id="lgbProgress" role="status" style="margin:0">${esc(progress)}</p>` : ''}
      ${reading ? reviewHTML() : ''}
    </div>
    <details class="lg-add-fold"><summary>Type a result instead</summary>
    <div class="lg-add"><span class="eyebrow">Add a result</span>
      <div class="grid2"><label class="field">Test<select id="lgbId">${B.MARKERS.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></label>
        <label class="field">Unit<select id="lgbUnit"></select></label></div>
      <div class="grid2"><label class="field">Result<input id="lgbVal" type="number" inputmode="decimal" step="any"></label><label class="field">Date the sample was taken<input id="lgbDate" type="date"></label></div>
      <div class="grid2"><label class="field">Lab's range: low<input id="lgbLo" type="number" inputmode="decimal" step="any" placeholder="optional"></label><label class="field">Lab's range: high<input id="lgbHi" type="number" inputmode="decimal" step="any" placeholder="optional"></label></div>
      <p class="err small" id="lgbErr" role="alert" hidden></p>
      <button type="button" class="cta" data-lgbadd>Save result</button></div></details>
    <p class="muted small" style="margin:0">Compared with your lab's range, or a typical adult range. Not a diagnosis or medicine advice: talk to your doctor about results outside the range. Stays on this phone.</p>`;
  const sel = $('#lgbId'), units = () => { $('#lgbUnit').innerHTML = B.marker(sel.value).units.map(u => `<option>${esc(u)}</option>`).join(''); };
  sel.onchange = units; units();
  $('#lgbDate').value = new Date().toISOString().slice(0, 10);
}

const ARROW = { up: '↑', down: '↓', same: '→' };
const WHERE = { within: 'within', above: 'above', below: 'below' };
const val = (m, u, si, q) => `${q ? esc(q) + ' ' : ''}${B.show(m, u, si)} ${esc(u)}`;
/** "Changed since your last report": what moved between the two most recent report days. */
function changesHTML(ch) {
  const item = c => `<li class="lg-ch${c.moved ? ' moved' : ''}"><b>${esc(c.marker.name)}</b> <span class="data">${B.show(c.marker, c.now.unit, c.prev.si)} → ${val(c.marker, c.now.unit, c.now.si, c.now.q)}</span> <span aria-label="${c.dir === 'same' ? 'about the same' : c.dir === 'up' ? 'went up' : 'went down'}">${ARROW[c.dir]}</span>${c.moved ? `<br><span class="small">Was ${WHERE[c.before]} the range, now ${WHERE[c.after]} it.</span>` : ''}</li>`;
  const top = ch.items.slice(0, 8), more = ch.items.slice(8);
  return `<div class="lg-changes" id="lgChanges"><span class="eyebrow">Changed since your last report</span>
    <span class="muted small">${day(new Date(ch.from + 'T12:00').getTime())} → ${day(new Date(ch.to + 'T12:00').getTime())}</span>
    <ul class="lg-ch-list">${top.map(item).join('')}</ul>
    ${more.length ? `<details><summary class="small">${more.length} more</summary><ul class="lg-ch-list">${more.map(item).join('')}</ul></details>` : ''}</div>`;
}
/** One test's card: the latest result, the change since last time, and its history (chart from the second result). */
function bloodCard(r) {
  const st = store(), u = r.entry.unit, tr = B.trend(st.bloods, r.entry.id), prev = tr.length > 1 ? tr[tr.length - 2] : null, open = openHist === r.entry.id;
  const dir = prev ? (Math.abs(r.entry.si - prev.si) <= Math.abs(prev.si) * 0.02 ? 'same' : r.entry.si > prev.si ? 'up' : 'down') : null;
  return `<div class="lg-blood ${r.level}" data-lgcard="${esc(r.entry.id)}"><div class="lg-blood-top"><b>${esc(r.marker.name)}</b><span class="data">${val(r.marker, u, r.entry.si, r.entry.q)}</span></div>
    <span class="small">${esc(r.text)}</span><span class="muted small">${day(r.entry.at)}${prev ? ` · last time ${B.show(r.marker, u, prev.si)} ${esc(u)} ${ARROW[dir]}` : ''}</span>
    <div class="row" style="gap:12px"><button type="button" class="linkbtn" data-lghist="${esc(r.entry.id)}" aria-expanded="${open}">${open ? 'Hide history' : tr.length > 1 ? `Trend and history (${tr.length})` : 'History'}</button>
    <button type="button" class="linkbtn del" data-lgdel="${r.entry.id}|${r.entry.at}" aria-label="Remove this ${esc(r.marker.name)} result">Remove</button></div>
    ${open ? histHTML(r, tr) : ''}</div>`;
}
function histHTML(r, tr) {
  const m = r.marker, u = r.entry.unit;
  const rows = [...tr].reverse().map(e => {
    const key = `${e.id}|${e.at}`;
    if (editing === key) return `<li class="lg-hist-row editing"><div class="grid2"><label class="field">Result (${esc(e.unit)})<input id="lgeVal" type="number" inputmode="decimal" step="any" value="${B.show(m, e.unit, e.si)}"></label>
      <label class="field">Date the sample was taken<input id="lgeDate" type="date" value="${B.dayKey(e.at)}"></label></div><p class="err small" id="lgeErr" role="alert" hidden></p>
      <div class="row" style="gap:12px"><button type="button" class="cta" data-lgesave="${esc(key)}">Save</button><button type="button" class="linkbtn" data-lgecancel>Cancel</button></div></li>`;
    return `<li class="lg-hist-row"><span><span class="data">${val(m, e.unit, e.si, e.q)}</span> <span class="muted small">${day(e.at)}${e.lo != null || e.hi != null ? ` · lab range ${e.lo != null ? B.show(m, e.unit, e.lo) : ''}${e.lo != null && e.hi != null ? '–' : e.hi != null ? 'up to ' : ' and above'}${e.hi != null ? B.show(m, e.unit, e.hi) : ''}` : ''}</span></span>
      <span class="row" style="gap:10px"><button type="button" class="linkbtn" data-lgedit="${esc(key)}" aria-label="Correct the ${esc(m.name)} result of ${day(e.at)}">Edit</button><button type="button" class="linkbtn del" data-lgdel="${esc(key)}" aria-label="Remove the ${esc(m.name)} result of ${day(e.at)}">Remove</button></span></li>`;
  }).join('');
  const chart = tr.length > 1 ? chartSVG(store().bloods, m.id, X.S.profile?.sex, { unit: u }) : '';
  return `<div class="lg-hist">${chart ? `${chart}<span class="muted small">Shaded: ${tr.some(e => e.lo != null || e.hi != null) ? 'your lab\'s range' : 'the typical adult range'}.</span>` : '<span class="muted small">Upload your next report to see a trend here.</span>'}<ul class="lg-hist-list">${rows}</ul></div>`;
}
/** The kept results, dated with the confirmed sample day, and what saving them would add. */
function pending() {
  const at = reading.day ? new Date(reading.day + 'T12:00').getTime() : null;
  const xs = at ? reading.found.filter((_, i) => reading.keep.has(i)).map(f => ({ ...f.entry, at })) : [];
  return { at, xs, merge: B.mergeResults(store().bloods, xs) };
}
function reviewHTML() {
  const { at, xs, merge } = pending(), d = reading.date, sex = X.S.profile?.sex;
  const dup = at && xs.length && !merge.added && !merge.updated;
  return `<div class="lg-review" id="lgReview"><span class="eyebrow">Found on your report</span>
    <p class="small" style="margin:0">Read ${reading.pages} page${reading.pages === 1 ? '' : 's'}. Found ${reading.found.length} result${reading.found.length === 1 ? '' : 's'} Shred tracks.</p>
    ${reading.truncated ? `<p class="small plan-short" style="margin:0">This report has ${reading.pageCount} pages. Shred read the first ${reading.pages}; type any results from later pages below.</p>` : ''}
    ${reading.found.length ? `<label class="field">Date the sample was taken<input id="lgbRDate" type="date" value="${esc(reading.day || '')}" max="${B.dayKey(Date.now())}"></label>
    <p class="muted small" style="margin:0">${d ? `From your report: "${esc(d.line)}". Check it matches the ${d.kind === 'collected' ? 'collection' : d.kind === 'received' ? 'received' : d.kind === 'reported' ? 'report' : ''} date.` : 'No date found on the report. Pick the day the blood was taken, so your results line up over time.'}</p>
    ${dup ? `<p class="small plan-short" id="lgbDup" role="status" style="margin:0">You've already saved this report (${day(at)}). Saving it again won't add anything.</p>` : ''}` : ''}
    ${reading.found.length ? reading.found.map((f, i) => { const a = B.assess(f.entry, sex); return `<label class="lg-found ${a.level}"><input type="checkbox" data-lgkeep="${i}" ${reading.keep.has(i) ? 'checked' : ''}><span><b>${esc(f.name)}</b> <span class="data">${f.q ? esc(f.q) + ' ' : ''}${f.value} ${esc(f.unit)}</span>${f.labLow != null || f.labHigh != null ? ` <span class="muted small">(lab: ${f.labLow ?? ''}${f.labLow != null && f.labHigh != null ? '–' : f.labHigh != null ? 'up to ' : ' and above'}${f.labHigh ?? ''})</span>` : ''}<br><span class="small">${esc(a.text)}</span></span></label>`; }).join('') : '<p class="small" style="margin:0">No results I could read. Try a sharper photo, flat and in good light, or type them below.</p>'}
    ${reading.unreadable.length ? `<p class="muted small" style="margin:0">Couldn't read: ${esc(reading.unreadable.join(', '))}. Type ${reading.unreadable.length > 1 ? 'them' : 'it'} below.</p>` : ''}
    ${reading.found.length ? `<p class="muted small" style="margin:0">Check each number against your report before saving.</p><div class="row" style="gap:8px"><button type="button" class="cta" data-lgbkeep ${at ? '' : 'disabled'}>Save ${reading.keep.size} result${reading.keep.size === 1 ? '' : 's'}</button><button type="button" class="linkbtn" data-lgbdrop>Discard</button></div>` : ''}</div>`;
}

/** The phone reads the report (native TextScan: every page, up to 60); the results wait for the person to check the
 *  sample date and save. In a browser there is no reader, so it says where it works. */
async function scanReport() {
  const TS = globalThis.Capacitor?.Plugins?.TextScan;
  if (!TS) return X.toast('Reading a PDF or photo of your report works in the Shred app on iPhone. Here, type the results below.');
  let sub = null;
  try {
    sub = await TS.addListener?.('progress', e => { progress = `Reading page ${e.page} of ${e.of}…`; const el = document.querySelector('#lgbProgress'); if (el) el.textContent = progress; else renderLongevity(); });
    const r = await TS.scan(), out = readReport(r.lines || []);
    reading = { ...out, day: out.date?.date || '', keep: new Set(out.found.map((_, i) => i)), pages: r.pages || 1, pageCount: r.pageCount || r.pages || 1, truncated: !!r.truncated };
    console.log(`[bloods] read ${r.lines?.length || 0} lines from ${reading.pages} page(s), found ${out.found.map(f => f.id).join(',') || 'none'}, date ${out.date?.date || 'none'}`);
  } catch (e) { if (!/cancel/i.test(String(e?.message || e))) X.toast('Couldn\'t read that. Try a sharper photo, flat and in good light.'); }
  finally { progress = ''; try { sub?.remove?.(); } catch {} }
  renderLongevity();
  document.querySelector('#lgReview')?.scrollIntoView({ block: 'start' });
}
function onClick(e) {
  const st = store(), o = e.target.closest('[data-lgopen]'), s = e.target.closest('[data-lgsave]'), del = e.target.closest('[data-lgdel]');
  if (o) { openTest = openTest === o.dataset.lgopen ? null : o.dataset.lgopen; return renderLongevity(); }
  if (s) {
    const t = L.test(s.dataset.lgsave), v = parseFloat($('#lgVal').value);
    if (!(v >= t.min && v <= t.max)) return X.toast(`Enter a number from ${t.min} to ${t.max}.`);
    st.tests.push({ id: t.id, value: v, at: Date.now() }); if (st.tests.length > 400) st.tests.splice(0, st.tests.length - 400);
    openTest = null; X.persist(); renderLongevity(); return X.toast(`${t.name} saved`);
  }
  if (e.target.closest('[data-lgbscan]')) return scanReport();
  const kp = e.target.closest('[data-lgkeep]');
  if (kp && reading) { const i = +kp.dataset.lgkeep; kp.checked ? reading.keep.add(i) : reading.keep.delete(i); const b = document.querySelector('[data-lgbkeep]'); if (b) b.textContent = `Save ${reading.keep.size} result${reading.keep.size === 1 ? '' : 's'}`; return; }
  if (e.target.closest('[data-lgbdrop]')) { reading = null; return renderLongevity(); }
  if (e.target.closest('[data-lgbkeep]') && reading) {
    const { at, xs, merge } = pending(); if (!at) return X.toast('Pick the date the sample was taken.');
    st.bloods = merge.log; X.S.longevity.bloods = st.bloods;
    (st.reports ||= []).push({ at, savedAt: Date.now(), pages: reading.pages, n: xs.length, added: merge.added });
    st.lastReportAt = Date.now(); reading = null; X.persist(); renderLongevity();
    X.toast(merge.added || merge.updated
      ? `${merge.added + merge.updated} result${merge.added + merge.updated === 1 ? '' : 's'} saved under ${day(at)}${merge.same ? ` (${merge.same} already saved)` : ''}. QK will check in a month from now.`
      : `Already saved: this report (${day(at)}) is in your log, so nothing was added twice.`);
    if (xs.some(x => B.assess(x, X.S.profile?.sex).level === 'urgent')) X.toast('One result needs medical attention today. See its card.');
    return;
  }
  const hs = e.target.closest('[data-lghist]');
  if (hs) { // a pill tag opens that test's history and goes to its card
    const id = hs.dataset.lghist, pill = hs.hasAttribute('data-lgpill'); openHist = pill || openHist !== id ? id : null; editing = null; renderLongevity();
    if (pill) document.querySelector(`[data-lgcard="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    return;
  }
  const ed = e.target.closest('[data-lgedit]'); if (ed) { editing = ed.dataset.lgedit; return renderLongevity(); }
  if (e.target.closest('[data-lgecancel]')) { editing = null; return renderLongevity(); }
  const es = e.target.closest('[data-lgesave]');
  if (es) {
    const [id, at0] = es.dataset.lgesave.split('|'), i = st.bloods.findIndex(b => b.id === id && String(b.at) === at0); if (i < 0) return;
    const old = st.bloods[i], at = $('#lgeDate').value ? new Date($('#lgeDate').value + 'T12:00').getTime() : old.at;
    const r = B.readResult({ id, value: $('#lgeVal').value, unit: old.unit, at });
    $('#lgeErr').hidden = r.ok; $('#lgeErr').textContent = r.error || ''; if (!r.ok) return;
    const { q, ...keep } = old; st.bloods[i] = { ...keep, si: r.entry.si, at, edited: Date.now() };
    editing = null; X.persist(); renderLongevity(); return X.toast(`${B.marker(id).name} corrected`);
  }
  if (e.target.closest('[data-lgbadd]')) {
    const at = $('#lgbDate').value ? new Date($('#lgbDate').value + 'T12:00').getTime() : Date.now();
    const r = B.readResult({ id: $('#lgbId').value, value: $('#lgbVal').value, unit: $('#lgbUnit').value, labLow: $('#lgbLo').value, labHigh: $('#lgbHi').value, at });
    $('#lgbErr').hidden = r.ok; $('#lgbErr').textContent = r.error || '';
    if (!r.ok) return;
    const mg = B.mergeResults(st.bloods, [r.entry]); st.bloods = mg.log; X.S.longevity.bloods = st.bloods; X.persist(); renderLongevity();
    if (mg.same) X.toast('That result is already saved for that day.');
    const a = B.assess(r.entry, X.S.profile?.sex); if (a.level === 'urgent') X.toast('This result needs medical attention today. See the card.');
    return;
  }
  if (del) { const [id, at] = del.dataset.lgdel.split('|'); st.bloods = st.bloods.filter(b => !(b.id === id && String(b.at) === at)); X.S.longevity.bloods = st.bloods; X.persist(); renderLongevity(); }
}
