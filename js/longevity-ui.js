// Longevity screen: the Healthspan fitness score, the tests behind it, and the blood test log.
// Logic lives in js/longevity.js and js/bloods.js; this file only draws and saves. Everything stays on the phone.
import * as L from './longevity.js';
import * as B from './bloods.js';

let X = null, openTest = null;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
const store = () => (X.S.longevity ||= { tests: [], bloods: [] });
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
}

export function renderLongevity() {
  const S = X.S, d = inputs(S), dom = L.domains(d), sc = L.score(dom), act = L.nextAction(dom), warn = L.cautions(d), st = store();
  const bar = k => `<div class="lg-dom"><span>${L.LABELS[k]}</span><div class="bar"><i style="width:${dom[k] ?? 0}%"></i></div><b>${dom[k] ?? '–'}</b></div>`;
  $('#lgScore').innerHTML = `<div class="card-head"><b>Healthspan fitness score</b><span class="muted small">out of 100</span></div>
    ${sc.score != null ? `<div class="num lg-big" id="lgNumber">${sc.score}</div>` : `<p class="muted" id="lgNeed" style="margin:0">Do ${sc.need} more of the checks below and your score appears. It needs at least 4 of the 6 areas.</p>`}
    <div class="lg-doms">${Object.keys(L.WEIGHTS).map(bar).join('')}</div>
    ${act ? `<p class="qk-line" style="margin:0"><span class="eyebrow">Next step</span> ${esc(act.text)}</p>` : ''}
    ${warn.map(w => `<p class="small plan-short" style="margin:0">${esc(w)}</p>`).join('')}
    <p class="muted small" style="margin:0">This describes your fitness today, from tests that research links with staying healthy for longer. It is not a prediction of how long you will live, and it is not medical advice.</p>`;

  $('#lgTests').innerHTML = `<div class="card-head"><b>Your checks</b><span class="muted small">retest every 4–12 weeks</span></div>` + L.TESTS.map(t => {
    const last = L.latest(st.tests, t.id), open = openTest === t.id;
    return `<div class="lg-test"><button type="button" class="lg-test-head" data-lgopen="${t.id}" aria-expanded="${open}"><span><b>${esc(t.name)}</b><span class="muted small">${last ? `${last.value} ${esc(t.unit.split(',')[0].split(' (')[0])} · ${day(last.at)}` : 'Not done yet'}</span></span><span aria-hidden="true">${open ? '−' : '+'}</span></button>
      ${open ? `<div class="lg-test-body"><p class="small" style="margin:0">${esc(t.how)}</p>
        <div class="lg-row"><label class="field">${esc(t.unit)}<input id="lgVal" type="number" inputmode="decimal" min="${t.min}" max="${t.max}" step="${t.step}"></label><button type="button" class="cta" data-lgsave="${t.id}">Save</button></div></div>` : ''}</div>`;
  }).join('') + `<p class="muted small" style="margin:0">Also used: your Fitness Age, your steps, your training days and your morning sleep ratings, from the rest of the app.</p>`;

  const latest = B.latestAll(st.bloods, S.profile?.sex);
  $('#lgBloods').innerHTML = `<div class="card-head"><b>Blood tests</b><span class="muted small">from your lab report</span></div>
    ${latest.map(r => { const u = r.entry.unit, tr = B.trend(st.bloods, r.entry.id), prev = tr.length > 1 ? tr[tr.length - 2] : null;
      return `<div class="lg-blood ${r.level}"><div class="lg-blood-top"><b>${esc(r.marker.name)}</b><span class="data">${B.show(r.marker, u, r.entry.si)} ${esc(u)}</span></div>
        <span class="small">${esc(r.text)}</span><span class="muted small">${day(r.entry.at)}${prev ? ` · last time ${B.show(r.marker, u, prev.si)} ${esc(u)}` : ''}</span>
        <button type="button" class="linkbtn del" data-lgdel="${r.entry.id}|${r.entry.at}" aria-label="Remove this ${esc(r.marker.name)} result">Remove</button></div>`; }).join('')}
    <div class="lg-add"><span class="eyebrow">Add a result</span>
      <div class="grid2"><label class="field">Test<select id="lgbId">${B.MARKERS.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></label>
        <label class="field">Unit<select id="lgbUnit"></select></label></div>
      <div class="grid2"><label class="field">Result<input id="lgbVal" type="number" inputmode="decimal" step="any"></label><label class="field">Date<input id="lgbDate" type="date"></label></div>
      <div class="grid2"><label class="field">Lab's range: low<input id="lgbLo" type="number" inputmode="decimal" step="any" placeholder="optional"></label><label class="field">Lab's range: high<input id="lgbHi" type="number" inputmode="decimal" step="any" placeholder="optional"></label></div>
      <p class="err small" id="lgbErr" role="alert" hidden></p>
      <button type="button" class="cta" data-lgbadd>Save result</button></div>
    <p class="muted small" style="margin:0">The app compares each result with your lab's range (or a typical adult range) and keeps the trend. It does not diagnose and does not recommend supplements or medicine: take results to your doctor. Results stay on this phone.</p>`;
  const sel = $('#lgbId'), units = () => { $('#lgbUnit').innerHTML = B.marker(sel.value).units.map(u => `<option>${esc(u)}</option>`).join(''); };
  sel.onchange = units; units();
  $('#lgbDate').value = new Date().toISOString().slice(0, 10);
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
  if (e.target.closest('[data-lgbadd]')) {
    const at = $('#lgbDate').value ? new Date($('#lgbDate').value + 'T12:00').getTime() : Date.now();
    const r = B.readResult({ id: $('#lgbId').value, value: $('#lgbVal').value, unit: $('#lgbUnit').value, labLow: $('#lgbLo').value, labHigh: $('#lgbHi').value, at });
    $('#lgbErr').hidden = r.ok; $('#lgbErr').textContent = r.error || '';
    if (!r.ok) return;
    st.bloods.push(r.entry); X.persist(); renderLongevity();
    const a = B.assess(r.entry, X.S.profile?.sex); if (a.level === 'urgent') X.toast('This result needs medical attention today. See the card.');
    return;
  }
  if (del) { const [id, at] = del.dataset.lgdel.split('|'); st.bloods = st.bloods.filter(b => !(b.id === id && String(b.at) === at)); X.S.longevity.bloods = st.bloods; X.persist(); renderLongevity(); }
}
