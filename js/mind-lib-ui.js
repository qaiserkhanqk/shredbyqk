// Mind library screen (#mindlib) and its one row on Mind (#mindLibRow). 23 Dec 2026 (software build-out, Mind).
// Logic: js/mind-lib.js (tools, timed guide), js/mind-paths.js (programmes), js/mind-learn.js (what shows first).
// This file only draws and listens.
//
// Where it sits: the row is under "Your week" and the wind-down on Mind, so it adds nothing to Mind's first view and
// is always below Help now and the care card. The library is its own screen: every tool is a closed fold, and the
// science is behind a "Why?" fold inside it. One filled button per view: the suggested tool's Start (or, in the timed
// guide, Next).
// Saved: S.mindLib only (uses and answers, the path she is on, her chosen wake time, read-aloud on or off). It stays on
// this phone: js/owner.js lists it, and tests/privacy-payloads.test.mjs pins that the sync never reads it.
import * as L from './mind-lib.js';
import * as P from './mind-paths.js';
import * as LN from './mind-learn.js';
import { careDue } from './mood.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let ctx = null;   // { S, persist, toast, go, startCalm, say, careUp, faith }
let run = null;   // the timed guide in progress (js/mind-lib.js guideStart), or null
let timer = null; // the guide's half-second tick
let ask = null;   // tool id whose "Did that help?" is showing after a timed guide
let spoken = -1;  // the step last read aloud, so a redraw never repeats it
const openFolds = new Set();

const lib = () => (ctx.S.mindLib = ctx.S.mindLib && typeof ctx.S.mindLib === 'object' ? ctx.S.mindLib : {});
const lctx = (now = Date.now()) => ({ careUp: !!careDue(ctx.S, now), faith: !!ctx.faith?.(), pathTool: P.todayTool(ctx.S, now) });
const save = () => { try { ctx.persist(); } catch { /* storage full or private mode: the screen still works */ } };

/* ---------- The row on Mind ---------- */
export function renderMindLibRow() {
  const host = $('#mindLibRow'); if (!host || !ctx) return;
  const now = Date.now(), t = P.today(ctx.S, now), s = LN.suggest(ctx.S, now, lctx(now));
  const sub = t && !t.finished ? `${t.path.name}: ${t.line}` : s ? `Try ${s.tool.name.toLowerCase()}. ${s.reason}` : 'Short tools and two programmes, each with its source.';
  host.innerHTML = `<button type="button" class="card ml-row" id="mlOpen" data-go="mindlib"><span><b>Tools and programmes</b><span class="muted small" id="mlRowSub">${esc(sub)}</span></span><span aria-hidden="true">›</span></button>`;
}

/* ---------- Pieces of the library ---------- */
const helpedHTML = id => `<div class="card stack ml-ask" id="mlAsk" role="group" aria-label="Did that help?"><b>Did ${esc(L.toolById(id).name.toLowerCase())} help?</b>
  <div class="ml-ans"><button type="button" class="ghost" data-ml="ans:${id}:better">Better</button><button type="button" class="ghost" data-ml="ans:${id}:same">About the same</button><button type="button" class="ghost" data-ml="ans:${id}:worse">Worse</button></div>
  <button type="button" class="linkbtn ml-tap" data-ml="ans:${id}:skip">Skip</button>
  <p class="muted small" style="margin:0">Your answer stays on this phone. It only changes which tool is shown first.</p></div>`;

/** The Start control for a tool: the timed guide, or a hand-over to the tool the app already has. */
function startBtn(t, cls = 'ghost', id = '') {
  const idAttr = id ? ` id="${id}"` : '', label = `Start · ${L.lengthLabel(t)}`;
  if (t.kind === 'timed') return `<button type="button" class="${cls}"${idAttr} data-ml="run:${t.id}">${esc(label)}</button>`;
  if (t.open === 'calm') return `<button type="button" class="${cls}"${idAttr} data-ml="calm:${t.id}">${esc(label)}</button>`;
  if (t.open === 'winddown') return `<button type="button" class="${cls}"${idAttr} data-ml="wind:${t.id}">Open the wind-down</button>`;
  return `<button type="button" class="${cls}"${idAttr} data-brain="${t.open}" data-mluse="${t.id}">${esc(label)}</button>`; // worry, ground, gratitude: js/brainui.js opens them
}

function firstHTML(S, now) {
  const s = LN.suggest(S, now, lctx(now)); if (!s) return '';
  const on = LN.learningOn(S);
  return `<div class="card stack" id="mlFirst" data-tool="${s.id}" data-basis="${s.basis}"><span class="eyebrow">First for you</span><b>${esc(s.tool.name)}</b>
    <p class="small" style="margin:0">${esc(s.tool.what)}</p><p class="small" id="mlFirstWhy" style="margin:0">${esc(s.reason)}</p>
    ${startBtn(s.tool, 'cta', 'mlFirstGo')}
    <div class="ml-links">${s.basis === 'path' ? '' : `<button type="button" class="linkbtn ml-tap" data-ml="skip:${s.id}" id="mlNotThis">Not this one</button>`}
      ${s.learned ? '<button type="button" class="linkbtn ml-tap" data-ml="learn:off" id="mlUsual">Use the usual order</button>' : !on ? '<button type="button" class="linkbtn ml-tap" data-ml="learn:on" id="mlLearnOn">Learn from my answers again</button>' : ''}</div></div>`;
}

function pathHTML(S, id, now) {
  const p = P.pathById(id), t = P.today(S, now), mine = t?.path.id === id, steps = P.stepsFor(id), kept = P.shelved(S, id);
  const head = `<summary><b>${esc(p.name)}</b> <span class="muted small">${mine ? esc(t.finished ? 'done' : `step ${t.i + 1} of ${t.n}`) : kept ? `${kept} of ${steps.length} done` : `${steps.length} short steps`}</span></summary>`;
  let body;
  if (mine) {
    const st = t.step, tool = st?.tool ? L.toolById(st.tool) : null;
    body = `<p class="small" id="mlPathLine" role="status" style="margin:0">${esc(t.line)}</p>
      ${st && !t.doneToday ? `<div class="stack ml-step" id="mlStep"><b>${t.i + 1}. ${esc(st.title)}</b><p class="small" style="margin:0">${esc(st.text)}</p>
        ${st.wake ? `<label class="field">Wake time<input type="time" id="mlWake" value="${esc(P.wake(S) || '')}"></label>` : ''}
        <div class="btn-row">${tool ? startBtn(tool) : st.go ? `<button type="button" class="ghost" data-go="${st.go}">Open ${st.go === 'sleep' ? 'the Sleep screen' : 'it'}</button>` : ''}
          <button type="button" class="ghost" data-ml="pdone" id="mlStepDone">Mark this step done</button></div></div>` : ''}
      ${t.doneToday ? '<button type="button" class="linkbtn ml-tap" data-ml="pundo" id="mlStepUndo">Undo today\'s step</button>' : ''}
      <button type="button" class="linkbtn ml-tap" data-ml="paway" id="mlPathAway">Put this programme away</button>`;
  } else {
    body = `<p class="small" style="margin:0">${esc(p.about)}</p><ol class="small ml-steps">${steps.map(x => `<li>${esc(x.title)}</li>`).join('')}</ol>
      <button type="button" class="ghost" data-ml="pstart:${id}" id="mlStart_${id}">${kept ? 'Carry on' : 'Start'}</button>`;
  }
  return `<details class="card fold ml-path" id="mlPath_${id}">${head}<div class="stack" style="margin-top:10px">${body}
    <p class="muted small" style="margin:0">No days are counted. A rest day, a sick day or time away never sets you back.</p>
    <details class="mp-fold" id="mlPathWhy_${id}"><summary>Why?</summary><ul class="small ml-why">${P.pathWhy(p).map(w => `<li>${esc(w)}</li>`).join('')}</ul></details></div></details>`;
}

function toolHTML(t) {
  return `<details class="card fold ml-tool" id="mlTool_${t.id}"><summary><b>${esc(t.name)}</b> <span class="muted small">${esc(L.lengthLabel(t))}</span></summary>
    <div class="stack" style="margin-top:10px"><p class="small" style="margin:0">${esc(t.what)}</p>
      <ol class="small ml-steps">${(t.outline || t.steps.map(x => x.text)).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      ${t.stop ? `<p class="small ml-stop" style="margin:0">${esc(t.stop)}</p>` : ''}
      ${startBtn(t, 'ghost', `mlGo_${t.id}`)}
      <details class="mp-fold" id="mlWhy_${t.id}"><summary>Why?</summary><ul class="small ml-why">${L.whyLines(t).map(w => `<li>${esc(w)}</li>`).join('')}</ul></details></div></details>`;
}

function helpedListHTML(S) {
  const rows = LN.summary(S), on = LN.learningOn(S);
  return `<details class="card fold" id="mlHelped"><summary><b>What helped me</b></summary><div class="stack" style="margin-top:10px">
    ${rows.length ? `<ul class="small ml-why" id="mlHelpedList">${rows.map(r => `<li>${esc(r.line)}${r.avoided ? ' No longer shown first.' : ''}</li>`).join('')}</ul>` : '<p class="small" id="mlHelpedNone" style="margin:0">Nothing yet. After a tool, one tap says whether it helped.</p>'}
    <label class="check"><input type="checkbox" id="mlLearn" ${on ? 'checked' : ''}> <span>Put first what I said helped</span></label>
    <p class="muted small" style="margin:0">Kept on this phone. Never sent to your coach.</p></div></details>`;
}

function guideHTML(now) {
  const v = L.guideView(run, now), t = v.tool, voice = lib().voice === true;
  if (v.done) return `<div class="card stack" id="mlGuide" data-done="1"><span class="eyebrow">${esc(t.name)}</span><b>Done.</b>
    ${t.journal ? '<button type="button" class="ghost" data-brain="journal" id="mlToJournal">Write it in the journal</button>' : ''}</div>${helpedHTML(t.id)}
    <button type="button" class="linkbtn ml-tap" data-ml="close" id="mlGuideClose">Back to the library</button>`;
  return `<div class="card stack" id="mlGuide" data-step="${v.i}"><span class="eyebrow">${esc(t.name)} · step ${v.i + 1} of ${v.n}</span>
    <p class="ml-now" id="mlGuideText" aria-live="polite">${esc(v.step.text)}</p>
    <div class="ml-clock num" id="mlGuideLeft" aria-hidden="true">${v.left != null ? `${v.left}s` : ''}</div>
    <button type="button" class="cta" data-ml="next" id="mlGuideNext">${v.i === v.n - 1 ? 'Finish' : 'Next'}</button>
    <div class="btn-row"><button type="button" class="ghost" data-ml="back" id="mlGuideBack" ${v.i === 0 ? 'disabled' : ''}>Back</button>
      ${v.step.sec ? `<button type="button" class="ghost" data-ml="${v.paused ? 'resume' : 'pause'}" id="mlGuidePause">${v.paused ? 'Carry on' : 'Pause'}</button>` : ''}</div>
    ${t.stop ? `<p class="small ml-stop" style="margin:0">${esc(t.stop)}</p>` : ''}
    <label class="check"><input type="checkbox" id="mlVoice" ${voice ? 'checked' : ''}> <span>Read the steps aloud</span></label>
    <button type="button" class="linkbtn ml-tap" data-ml="close" id="mlGuideClose">Stop and go back</button></div>`;
}

/* ---------- Draw ---------- */
export function renderMindLib() {
  const root = $('#mindLibRoot'); if (!root || !ctx) return;
  const S = ctx.S, now = Date.now();
  if (run) { if (!run.done && !timer) timer = setInterval(tick, 500); root.innerHTML = guideHTML(now); speak(now); return; }
  for (const d of root.querySelectorAll('details')) if (d.id) d.open ? openFolds.add(d.id) : openFolds.delete(d.id);
  const pend = ask || LN.pending(S, now), t = P.today(S, now);
  if (t && !t.finished && !root.dataset.drawn) openFolds.add(`mlPath_${t.path.id}`); // her own programme is open on arrival
  const tools = L.toolsFor({ faith: !!ctx.faith?.() });
  root.innerHTML = `<button type="button" class="ghost ml-help" data-go="help" id="mlHelp">Help now</button>
    ${pend ? helpedHTML(pend) : ''}${firstHTML(S, now)}
    <div class="stack" id="mlPaths"><span class="eyebrow">Programmes</span>${P.PATH_IDS.map(id => pathHTML(S, id, now)).join('')}</div>
    <div class="stack" id="mlTools"><span class="eyebrow">Tools</span>${tools.map(toolHTML).join('')}</div>
    ${helpedListHTML(S)}
    <p class="muted small" style="margin:0">Self-help skills, not medical care. If things feel too heavy, use Help now or talk to a doctor.</p>`;
  root.dataset.drawn = '1';
  for (const id of openFolds) { const d = root.querySelector('#' + CSS.escape(id)); if (d) d.open = true; }
}

/* ---------- The timed guide ---------- */
function speak(now) {
  const v = L.guideView(run, now); if (!v || v.done || lib().voice !== true || spoken === v.i) return;
  spoken = v.i; try { ctx.say?.(v.step.text); } catch { /* no voice on this phone: the words are on screen */ }
}
function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
function tick() {
  if (!run) return stopTimer();
  if (!$('#mindlib')?.classList.contains('on')) { run = L.guidePause(run, Date.now()); return stopTimer(); } // left the screen: the guide pauses with its seconds kept
  const now = Date.now(), before = run.i, wasDone = run.done;
  run = L.guideTick(run, now);
  if (run.done !== wasDone || run.i !== before) { if (run.done) finish(); return renderMindLib(); }
  const el = $('#mlGuideLeft'), v = L.guideView(run, now); if (el && v) el.textContent = v.left != null ? `${v.left}s` : '';
}
function finish() { stopTimer(); ask = run.id; }
function begin(id) {
  const t = L.toolById(id); if (!t) return;
  LN.used(ctx.S, id); save();
  run = L.guideStart(id); spoken = -1; ask = null; stopTimer(); timer = setInterval(tick, 500);
  renderMindLib(); $('#mindlib')?.scrollIntoView({ block: 'start' }); $('#mlGuideNext')?.focus({ preventScroll: true });
}
function closeGuide() { stopTimer(); run = null; spoken = -1; renderMindLib(); renderMindLibRow(); }

/* ---------- Listen ---------- */
function onClick(e) {
  const u = e.target.closest('[data-mluse]'); if (u && ctx) { LN.used(ctx.S, u.dataset.mluse); save(); } // the tool itself opens through its own handler
  const b = e.target.closest('[data-ml]'); if (!b || !ctx) return;
  const [act, a1, a2] = b.dataset.ml.split(':'), S = ctx.S, now = Date.now();
  if (act === 'run') return begin(a1);
  if (act === 'calm') { LN.used(S, a1); save(); return ctx.startCalm({ minutes: L.T.breatheMin }); }
  if (act === 'wind') { LN.used(S, a1); save(); ctx.go('brain'); return setTimeout(() => { const d = $('#mpWind'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } }, 60); }
  if (act === 'next') { run = L.guideNext(run, now); if (run.done) finish(); return renderMindLib(); }
  if (act === 'back') { run = L.guideBack(run, now); spoken = -1; return renderMindLib(); }
  if (act === 'pause') { run = L.guidePause(run, now); return renderMindLib(); }
  if (act === 'resume') { run = L.guideResume(run, now); return renderMindLib(); }
  if (act === 'close') return closeGuide();
  if (act === 'ans') { LN.answer(S, a1, a2, now); ask = null; save(); ctx.toast(a2 === 'worse' ? 'Noted. If it keeps feeling worse, that tool steps back.' : a2 === 'skip' ? 'Skipped.' : 'Noted. Thank you.'); return run ? closeGuide() : (renderMindLib(), renderMindLibRow()); }
  if (act === 'skip') { LN.notThisOne(S, a1, now); save(); const undo = () => { LN.bringBack(S, a1); save(); renderMindLib(); renderMindLibRow(); }; ctx.toastAct ? ctx.toastAct('Hidden from the top for a week.', 'Undo', undo) : ctx.toast('Hidden from the top for a week.'); }
  else if (act === 'learn') { LN.setLearning(S, a1 === 'on'); save(); ctx.toast(a1 === 'on' ? 'On. What you said helped comes first.' : 'Usual order back. Your answers are kept.'); }
  else if (act === 'pstart') { P.start(S, a1, now); openFolds.add(`mlPath_${a1}`); save(); }
  else if (act === 'paway') { P.putAway(S); save(); ctx.toast('Put away. Your place is kept.'); }
  else if (act === 'pdone') { const w = $('#mlWake'); if (w?.value) P.setWake(S, w.value); if (P.complete(S, now)) { save(); ctx.toast('Step done.'); } }
  else if (act === 'pundo') { if (P.undoToday(S, now)) save(); }
  else return;
  renderMindLib(); renderMindLibRow();
}
function onChange(e) {
  if (!ctx) return;
  if (e.target.id === 'mlLearn') { LN.setLearning(ctx.S, e.target.checked); save(); renderMindLib(); renderMindLibRow(); }
  else if (e.target.id === 'mlVoice') { lib().voice = e.target.checked; save(); spoken = -1; if (e.target.checked) speak(Date.now()); }
  else if (e.target.id === 'mlWake' && e.target.value) { P.setWake(ctx.S, e.target.value); save(); }
}

export function initMindLib(c) {
  ctx = c;
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('toggle', e => { const d = e.target; if (!d?.id || !d.closest?.('#mindLibRoot')) return; d.open ? openFolds.add(d.id) : openFolds.delete(d.id); }, true);
}
/** For tests and for leaving the screen: is a timed guide running? */
export const guideRunning = () => !!run && !run.done;
