// Brain and mood check screen (Mind > Brain Optimisation > Brain and mood check). Logic: js/braincheck.js.
// Everything stays on this phone (S.brainCheck: { mood: [...], speed: [...] }); it is in the backup file and removed by
// "Delete all my data". A self-harm answer stops the questions and shows support first.
import * as B from './braincheck.js';
import { planHTML, resultHTML, checkHTML } from './longevity-plan.js';
import { crisisLine } from './safety.js';

let X = null, form = 'phq4', ans = [], task = null, timer = null;
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const st = () => { const b = (X.S.brainCheck ||= {}); b.mood ||= []; b.speed ||= []; return b; };
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function initBrainCheck(x) { X = x; $('#braincheck').addEventListener('click', onClick); $('#braincheck').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'bcSpanIn') submitSpan(); }); }
export function leaveBrainCheck() { clearInterval(timer); clearTimeout(timer); timer = null; task = null; }
const lastOf = f => st().mood.filter(e => e.form === f).at(-1) || null;

export function renderBrainCheck() {
  const s = st();
  $('#bcCheck').innerHTML = checkHTML({ id: 'bc', eyebrow: 'Brain and mood check', title: 'How is your mind doing?', line: 'A 1-minute mood check and two short brain-speed tasks. Your results are compared only with your own earlier runs.', button: B.moodDue(s.mood) ? 'Start the weekly mood check' : 'Mood check again', attr: 'data-bcform="phq4"', last: s.mood.length ? `Last mood check ${day(s.mood.at(-1).at)}` : '' })
    .replace('</div>', '<div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="ghost" data-bctask="span">Sequence memory · 2 min</button><button type="button" class="ghost" data-bctask="symbol">Symbol match · 1 min</button></div></div>');
  renderForm(); renderTask(); renderResultPlan();
}
function renderForm() {
  const el = $('#bcForm'); if (!form) { el.hidden = true; return; }
  const f = B.FORMS[form]; el.hidden = false;
  el.innerHTML = `<div class="card-head"><b>${esc(f.title)}</b><span class="muted small">${ans.filter(v => v != null).length} of ${f.items.length}</span></div>
    <div class="chips-wrap" role="group" aria-label="Which check">${Object.entries(B.FORMS).map(([k, v]) => `<button type="button" class="mchip${k === form ? ' on' : ''}" aria-pressed="${k === form}" data-bcform="${k}">${esc(v.title)}</button>`).join('')}</div>
    <p class="small" style="margin:0"><b>${esc(B.STEM)}</b></p>
    ${f.items.map((q, i) => `<div class="bc-q" data-bcq="${i}"><span class="small">${i + 1}. ${esc(q)}</span><div class="chips-wrap">${B.OPTIONS.map((o, v) => `<button type="button" class="mchip${ans[i] === v ? ' on' : ''}" aria-pressed="${ans[i] === v}" data-bcans="${i}" data-v="${v}">${esc(o)}</button>`).join('')}</div></div>`).join('')}
    <button type="button" class="cta" data-bcsave ${ans.filter(v => v != null).length === f.items.length ? '' : 'disabled'}>See my result</button>
    <p class="muted small" style="margin:0">Questions © Pfizer, free to use (PHQ and GAD-7 screeners). Not a medical opinion.</p>
    <p class="muted small" style="margin:0">Struggling right now? <button type="button" class="linkbtn support-top" data-go="help">Help now</button></p>`;
}
function support() {
  $('#bcSupport').hidden = false;
  $('#bcSupport').innerHTML = `<b>Thank you for telling us. You do not have to carry this alone.</b>
    <p class="small" style="margin:0">If you might act on these thoughts, call now: ${esc(crisisLine('en'))}.</p>
    <p class="small" style="margin:0">If you are safe right now, please talk to someone today: a person you trust, your doctor, or a counsellor.</p>
    <button type="button" class="cta" data-bcgo="help">Open Help now</button>`;
  $('#bcSupport').scrollIntoView?.({ block: 'start' });
}
function save() {
  const f = B.FORMS[form]; if (ans.filter(v => v != null).length !== f.items.length) return;
  const s = st(); s.mood = B.addMood(s.mood, form, ans); X.persist();
  if (B.needsSupport(form, ans)) support();
  const r = B.score(form, ans); X.toast(B.meaning(form, r));
  if (form === 'phq4' && r.flag) { form = r.sub.mood >= 3 ? 'phq9' : 'gad7'; ans = []; } else { form = null; ans = []; }
  renderBrainCheck();
}

/* ---------- Brain-speed tasks ---------- */
function renderTask() {
  const el = $('#bcTask'); if (!task) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  if (task.kind === 'span') {
    el.innerHTML = task.phase === 'show' ? `<div class="card-head"><b>Sequence memory</b><span class="muted small">${task.st.len} digits</span></div><div class="bc-big" id="bcShow" aria-live="polite">${task.shown ?? ''}</div><p class="muted small" style="margin:0">Watch the digits. Then type them in order.</p>`
      : `<div class="card-head"><b>Sequence memory</b><span class="muted small">${task.st.len} digits</span></div><label class="field">Type the digits in order<input id="bcSpanIn" inputmode="numeric" autocomplete="off" maxlength="12"></label><button type="button" class="cta" data-bcspan>Check</button>`;
    if (task.phase === 'type') setTimeout(() => $('#bcSpanIn')?.focus(), 0);
  } else {
    el.innerHTML = `<div class="card-head"><b>Symbol match</b><span class="muted small" id="bcLeft">${task.left}s</span></div>
      <div class="bc-key">${B.SYMBOLS.map((sy, i) => `<span><b>${sy}</b><small>${i + 1}</small></span>`).join('')}</div>
      <div class="bc-big" id="bcSym">${task.trial.symbol}</div>
      <div class="bc-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button type="button" class="ghost" data-bcsym="${d}">${d}</button>`).join('')}</div>
      <p class="muted small" style="margin:0">Tap the number that goes with the symbol. As many as you can in 60 seconds.</p>`;
  }
}
function startSpan() { task = { kind: 'span', st: { len: 3, misses: 0, best: 0 } }; showSeq(); }
function showSeq() {
  task.seq = B.sequence(task.st.len); task.phase = 'show'; let i = 0; task.shown = ''; renderTask();
  clearInterval(timer); timer = setInterval(() => { if (!task) return clearInterval(timer); if (i < task.seq.length) { task.shown = task.seq[i++]; const e = $('#bcShow'); if (e) e.textContent = task.shown; } else { clearInterval(timer); task.phase = 'type'; renderTask(); } }, 900);
}
function submitSpan() {
  const v = ($('#bcSpanIn')?.value || '').replace(/\D/g, ''), ok = v === task.seq.join('');
  task.st = B.spanStep(task.st, ok);
  if (task.st.done) { finish({ span: task.st.best }); return; }
  X.toast(ok ? 'Right. One more digit.' : 'Not quite. Same length again.'); showSeq();
}
function startSymbol() {
  task = { kind: 'symbol', left: 60, answers: [], trial: B.symbolTrial() }; renderTask();
  clearInterval(timer); timer = setInterval(() => { if (!task) return clearInterval(timer); task.left--; const e = $('#bcLeft'); if (e) e.textContent = `${task.left}s`; if (task.left <= 0) { clearInterval(timer); finish({ symbol: B.symbolScore(task.answers).correct, wrong: B.symbolScore(task.answers).wrong }); } }, 1000);
}
function answerSymbol(d) { task.answers.push({ ok: d === task.trial.digit }); task.trial = B.symbolTrial(); const e = $('#bcSym'); if (e) e.textContent = task.trial.symbol; }
function finish(res) {
  clearInterval(timer); timer = null; const s = st(); s.speed.push({ at: Date.now(), ...res }); s.speed = s.speed.slice(-200); X.persist();
  task = null; X.toast(res.span != null ? `Longest sequence: ${res.span} digits.` : `${res.symbol} matched in 60 seconds.`); renderBrainCheck();
}

/* ---------- Result and plan ---------- */
function renderResultPlan() {
  const s = st(), last = { phq4: lastOf('phq4'), phq9: lastOf('phq9'), gad7: lastOf('gad7') };
  const spans = s.speed.filter(r => r.span != null), syms = s.speed.filter(r => r.symbol != null);
  const tSpan = B.speedTrend(spans, 'span'), tSym = B.speedTrend(syms, 'symbol');
  const tw = t => t.status === 'warmup' ? `Warming up: ${t.left} more run${t.left === 1 ? '' : 's'} before comparing` : t.status === 'building' ? 'One more run to compare' : t.status === 'same' ? 'About your own normal' : t.status === 'up' ? 'Better than your own normal' : 'Below your own normal';
  const tiles = [
    ...['phq4', 'phq9', 'gad7'].filter(k => last[k]).map(k => ({ id: k, label: B.FORMS[k].title, value: last[k].score, unit: `of ${B.FORMS[k].max}`, state: B.BAND_WORDS[last[k].band], change: day(last[k].at) })),
    tSpan.last != null && { id: 'span', label: 'Sequence memory', value: tSpan.last, unit: 'digits', state: tw(tSpan) },
    tSym.last != null && { id: 'symbol', label: 'Symbol match', value: tSym.last, unit: 'in 60 s', state: tw(tSym) },
  ].filter(Boolean);
  $('#bcResultPlan').innerHTML = resultHTML(tiles, { id: 'bc', title: 'Your mind today', note: 'Mood bands are the published ones for these questions. Brain speed is compared only with your own earlier runs.' })
    + `<div class="card stack" id="bcNoScan"><b>What about a brain scan?</b><p class="small" style="margin:0">${esc(B.NO_SCAN)}</p><span class="eyebrow">Ask your clinic for</span><ul class="sk-list">${B.ASK_CLINIC.map(a => `<li class="small">${esc(a)}</li>`).join('')}</ul></div>`
    + planHTML(B.brainPlan(last, { span: tSpan.status, symbol: tSym.status }, { minor: X.S.profile?.ageBand === 'under18', faith: false }), { id: 'bc', title: 'Your brain plan', lead: 'Built from your answers and runs.' });
}
function onClick(e) {
  const t = e.target;
  const f = t.closest('[data-bcform]'); if (f) { form = f.dataset.bcform; ans = []; renderForm(); return $('#bcForm').scrollIntoView?.({ block: 'start' }); }
  const a = t.closest('[data-bcans]'); if (a) { ans[+a.dataset.bcans] = +a.dataset.v; return renderForm(); }
  if (t.closest('[data-bcsave]')) return save();
  const k = t.closest('[data-bctask]'); if (k) { form = null; renderForm(); return k.dataset.bctask === 'span' ? startSpan() : startSymbol(); }
  if (t.closest('[data-bcspan]')) return submitSpan();
  const sy = t.closest('[data-bcsym]'); if (sy && task?.kind === 'symbol') return answerSymbol(+sy.dataset.bcsym);
  const g = t.closest('[data-bcgo]'); if (g) return X.go?.(g.dataset.bcgo);
}
