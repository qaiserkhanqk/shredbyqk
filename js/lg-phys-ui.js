// Draws the short guided physical check inside the private Longevity panel (26 Dec 2026, Longevity brief section 04).
// Rules and records: js/lg-physical.js. One thing at a time: goal, the check and why, safety questions, set-up and timer,
// result. The safety decision is asked again at every start and resume. Sound and camera are off unless asked for.
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day
import * as P from './lg-physical.js';
import { fmtDay } from './fit-ui-parts.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let U = fresh();
function fresh() { return { step: null, test: null, setup: {}, answers: {}, value: null, src: 'manual', edit: null, ask: null, msg: '', run: null, last: null }; }
export function reset() { stopTimer(); U = fresh(); }
function stopTimer() { if (U.run?.t) clearInterval(U.run.t); if (U.run) U.run.t = null; }

const radios = (name, opts, v) => opts.map(([id, l]) => `<label class="fq-opt"><input type="radio" name="${name}" value="${esc(id)}"${v === id ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('');
const tick = (id, l, v) => `<label class="fq-opt"><input type="checkbox" id="${id}"${v ? ' checked' : ''}><span>${esc(l)}</span></label>`;
const msg = () => `<p class="small" id="pcMsg" role="alert" style="margin:0">${esc(U.msg)}</p>`;

function goalHTML(S) {
  const g = P.peek(S).goal;
  return `<fieldset class="lg4-fs fq" id="pcGoals"><legend class="small">What do you want to keep doing easily as you get older?</legend>${radios('pcGoal', P.GOALS.map(x => [x.id, x.label]), g?.id)}
    <label class="field" id="pcCustomWrap"${g?.id === 'custom' ? '' : ' hidden'}>In your words<input id="pcCustom" maxlength="80" value="${esc(g?.text || '')}"></label></fieldset>${msg()}
    <button type="button" class="cta" data-pc="goal">Next</button><button type="button" class="linkbtn" data-pc="skipgoal">Skip this</button>`;
}
function pickHTML(S) {
  const g = P.peek(S).goal, meta = P.GOALS.find(x => x.id === g?.id), t = U.test, prev = P.history(S).filter(r => r.status === 'done' && r.test === t).at(-1);
  return `<p class="small" style="margin:0">${g ? `Your goal: <b>${esc(P.goalText(g))}</b>. ` : ''}${esc(g && P.testFor(g.id) === t ? meta.why : 'A short check you can repeat.')}</p>
    <h3 class="lg-sub">${esc(P.TESTS[t].title)}</h3><p class="small" style="margin:0">About 3 minutes. You can stop at any time.</p>
    ${prev ? `<p class="small muted" style="margin:0">Last time: ${esc(P.show(prev))}, ${esc(fmtDay(prev.day))}.</p>` : ''}
    <button type="button" class="cta" data-pc="safety">Go on</button>
    <details class="fold"><summary>Choose a different check</summary>${P.choices().filter(x => x !== t).map(x => `<button type="button" class="ghost" data-pctest="${x}">${esc(P.TESTS[x].title)}</button>`).join('')}</details>
    <button type="button" class="linkbtn" data-pc="regoal">Change my goal</button>`;
}
const safetyHTML = () => `<p class="small" style="margin:0"><b>Before you start.</b> We ask this every time.</p>
    ${P.PRE.map(([k, q]) => `<fieldset class="lg4-fs fq"><legend class="small">${esc(q)}</legend>${radios('pcPre_' + k, [['yes', 'Yes'], ['no', 'No']], U.answers[k] === true ? 'yes' : U.answers[k] === false ? 'no' : null)}</fieldset>`).join('')}${msg()}
    <button type="button" class="cta" data-pc="start">Continue</button>`;
function setupHTML() {
  const T = P.TESTS[U.test], s = U.setup;
  return `<ol class="small lg4-inputs">${T.how.map(h => `<li>${esc(h)}</li>`).join('')}</ol>
    ${U.test === 'chair' ? `<label class="field">Seat height in cm, if you know it<input id="pcChair" type="number" inputmode="numeric" min="20" max="80" value="${s.chairCm ?? ''}"></label>${tick('pcArms', 'I need my arms to stand up', s.arms)}` : ''}
    ${['tug', 'walk4'].includes(U.test) ? tick('pcAid', 'I use a stick, frame or other aid', s.aid) : ''}
    ${U.test === 'walk4' ? tick('pcMeasured', 'I measured 4 metres with a tape', s.measured) : ''}
    ${U.test === 'own' ? `<label class="field">What you will do<input id="pcTask" maxlength="60" value="${esc(s.task || '')}"></label><label class="field">What the number counts, for example minutes<input id="pcUnit" maxlength="20" value="${esc(s.unit || '')}"></label>` : ''}
    ${U.test !== 'own' ? tick('pcAssist', 'Someone will help me stand or walk', s.assisted) : ''}
    ${U.test === 'chair' || U.test === 'tug' ? `<div class="pc-clock" id="pcClock" role="timer" aria-live="off">${U.test === 'chair' ? '30' : '0.0'}</div><button type="button" class="cta" data-pc="run" id="pcRun">Start the timer</button>` : ''}
    ${msg()}<button type="button" class="ghost" data-pc="enter">${U.test === 'chair' || U.test === 'tug' ? 'I timed it myself: enter my result' : 'Enter my result'}</button>
    ${U.test === 'chair' ? '<button type="button" class="linkbtn" data-pc="camera">Count with the camera instead</button>' : ''}<button type="button" class="linkbtn" data-pc="later">Pause and finish later</button>`;
}
function resultHTML() {
  const s = U.setup, w = U.test === 'walk4';
  return `<p class="small" style="margin:0"><b>${esc(P.TESTS[U.test].title)}</b>${U.edit ? '. Correcting a saved check. The date stays the same.' : ''}</p>
    ${w ? `<label class="field">Seconds for the 4 metres<input id="pcSecs" type="number" inputmode="decimal" step="0.1" value="${s.secs ?? ''}"></label>${tick('pcHelper', 'A helper timed me with a stopwatch', s.timedByHelper)}`
      : `<label class="field">${esc(U.test === 'chair' ? 'Full stands in 30 seconds' : U.test === 'tug' ? 'Seconds' : `Your result${s.unit ? ` (${s.unit})` : ''}`)}<input id="pcVal" type="number" inputmode="decimal" value="${U.value ?? ''}"></label>`}
    ${U.edit ? '' : `<fieldset class="lg4-fs fq"><legend class="small">How did it end?</legend>${radios('pcStop', P.STOPS, U.run?.stopped ? null : 'none')}</fieldset>`}${msg()}
    <button type="button" class="cta" data-pc="save">Save</button><button type="button" class="linkbtn" data-pc="drop">${U.edit ? 'Cancel' : 'Leave it, save nothing'}</button>`;
}
function doneHTML(S) {
  const r = P.history(S).find(x => x.id === U.last), c = r?.status === 'done' ? P.compare(S, r) : null, g = P.peek(S).goal; if (!r) return listHTML(S);
  const act = r.stop === 'pain' || r.stop === 'unwell' ? 'You stopped because something did not feel right. If it is still there, get it checked before you exercise.' : r.stop === 'unsteady' ? 'Next time have someone beside you, or ask a physio to do this with you.'
    : r.status === 'stopped' ? 'Nothing is counted against you. Try again another day if you like.' : r.kind === 'assisted' ? 'This was done with help or arms, so it is kept apart from checks done without.' : 'Keep doing the training already in your plan. Doing this check again the same way shows whether it changes.';
  return `<p class="fq-res"><b id="pcResult">${esc(P.show(r))}</b></p>
    ${c?.prev ? `<p class="small" style="margin:0">${c.word === 'same' ? 'About the same as' : c.d === 0 ? 'The same as' : c.d > 0 ? 'Up from' : 'Down from'} ${esc(P.show(c.prev))} on ${esc(fmtDay(c.prev.day))}, with the same set-up.</p>` : c?.changed ? '<p class="small" style="margin:0">Your set-up was different last time, so the two are not compared.</p>' : ''}
    <p class="small" style="margin:0" id="pcAct">${esc(act)}</p>
    ${r.status === 'done' ? `<p class="small" style="margin:0">Worth repeating after ${esc(fmtDay(localDay(r.at + P.RETEST_DAYS * 864e5)))}, with the same set-up.</p>` : ''}
    ${g && g.id !== 'custom' && !U.daily ? `<fieldset class="lg4-fs fq" id="pcDaily"><legend class="small">Separately: how did this feel in daily life this week? (${esc(P.goalText(g))})</legend><div class="fq-btns">${[['easier', 'Easier'], ['same', 'About the same'], ['harder', 'Harder'], ['', 'Skip']].map(([k, l]) => `<button type="button" class="ghost" data-pcday="${k}">${l}</button>`).join('')}</div></fieldset>` : ''}
    <button type="button" class="cta" data-lg4back="1">Done</button>${listHTML(S)}
    <p class="small muted" style="margin:0">A version of a clinic test that you do yourself. It gives no grade and does not clear you for exercise.</p>`;
}
function listHTML(S) {
  const xs = [...P.history(S)].reverse(); if (!xs.length) return '';
  return `<details class="fold" data-pclist${U.ask ? ' open' : ''}><summary>Your physical checks (${xs.length})</summary><ul class="fq-list">${xs.map(r => `<li><span><b>${esc(fmtDay(r.day))}</b><br><span class="small">${esc(P.TESTS[r.test]?.title || r.test)}: ${esc(P.show(r))}${r.kind === 'assisted' ? ' · with help or arms' : ''}</span></span><span class="fq-btns">${U.ask === r.id ? `<button type="button" class="ghost danger" data-pcdel2="${esc(r.id)}">Delete for good</button><button type="button" class="ghost" data-pc="keep">Keep</button>` : `${r.status === 'done' ? `<button type="button" class="linkbtn" data-pcedit="${esc(r.id)}">Correct</button>` : ''}<button type="button" class="linkbtn" data-pcdel="${esc(r.id)}">Delete</button>`}</span></li>`).join('')}</ul></details>`;
}

/** The panel's inside. */
export function html(S, { now = Date.now() } = {}) {
  const top = `<button type="button" class="back" data-lg4back="1">‹ Your four results</button><h2 class="display h2">Your physical check</h2>`, ok = P.mayStart(S, { now });
  if (!P.physOn()) return `${top}<p class="small">This check is not available.</p>`;
  if (U.step === 'result' && U.edit) return top + resultHTML();
  if (U.step === 'done') return top + doneHTML(S);
  if (!ok.ok) { stopTimer(); return `${top}<div class="alert assess" id="pcHeld"><b>${ok.why === 'safety-check' ? 'One step first' : 'No physical test today'}</b><span class="small">${esc(ok.text)}</span></div>${ok.why === 'safety-check' ? '<button type="button" class="cta" data-pc="health">Answer the safety check</button>' : ''}${listHTML(S)}`; }
  const p = P.peek(S);
  if (!U.step) { if (p.draft && P.TESTS[p.draft.test] && P.choices().includes(p.draft.test)) { U.test = p.draft.test; U.setup = { ...p.draft.setup }; U.step = 'safety'; } else if (p.goal || p.goalSkipped) { const last = P.history(S).filter(r => r.status === 'done').at(-1); U.test = last && P.choices().includes(last.test) ? last.test : P.testFor(p.goal?.id); U.setup = last?.test === U.test ? { ...last.setup, secs: undefined } : {}; U.step = 'pick'; } else U.step = 'goal'; }
  const body = U.step === 'goal' ? goalHTML(S) : U.step === 'pick' ? pickHTML(S) : U.step === 'safety' ? safetyHTML() : U.step === 'setup' ? setupHTML() : resultHTML();
  return top + body + (U.step === 'pick' || U.step === 'goal' ? listHTML(S) : '');
}

const val = (host, id) => { const v = host.querySelector('#' + id)?.value; return v === '' || v == null ? null : +v; };
const on = (host, id) => !!host.querySelector('#' + id)?.checked;
const picked = (host, n) => host.querySelector(`input[name="${n}"]:checked`)?.value || null;
function readSetup(host) {
  const s = U.setup; if (!host.querySelector('.lg4-inputs')) return s;
  if (U.test === 'chair') { s.chairCm = val(host, 'pcChair'); s.arms = on(host, 'pcArms'); }
  if (U.test === 'tug' || U.test === 'walk4') s.aid = on(host, 'pcAid');
  if (U.test === 'walk4') { s.measured = on(host, 'pcMeasured'); s.metres = s.measured ? 4 : null; }
  if (U.test === 'own') { s.task = host.querySelector('#pcTask').value.trim(); s.unit = host.querySelector('#pcUnit').value.trim(); } else s.assisted = on(host, 'pcAssist');
  return s;
}
export function change(host, e) { if (e.target.name === 'pcGoal') host.querySelector('#pcCustomWrap').hidden = e.target.value !== 'custom'; }

/** Returns true when the tap was ours. ctx: { S, save, rerender, camera(testId, cb) }. */
export function click(host, t, { S, save, rerender, camera = null, now = Date.now() }) {
  const d = t.dataset, go = step => { U.step = step; U.msg = ''; rerender(); host.querySelector('h2')?.setAttribute('tabindex', '-1'); host.querySelector('h2')?.focus(); }, say = m => { U.msg = m; const x = host.querySelector('#pcMsg'); if (x) x.textContent = m; };
  if (d.pctest) { U.test = d.pctest; const last = P.history(S).filter(r => r.status === 'done' && r.test === U.test).at(-1); U.setup = last ? { ...last.setup, secs: undefined } : {}; go('pick'); return true; }
  if (d.pcday !== undefined) { P.saveDaily(S, d.pcday || null, { now }); U.daily = true; save(); rerender(); return true; }
  if (d.pcedit) { const r = P.history(S).find(x => x.id === d.pcedit); if (r) { U.edit = r.id; U.test = r.test; U.setup = { ...r.setup }; U.value = r.value; go('result'); } return true; }
  if (d.pcdel) { U.ask = d.pcdel; rerender(); host.querySelector('[data-pcdel2]')?.focus(); return true; }
  if (d.pcdel2) { P.deleteTrial(S, d.pcdel2, now); U.ask = null; if (U.last === d.pcdel2) reset(); save(); rerender(); return true; }
  if (!d.pc) return false;
  if (d.pc === 'health') document.dispatchEvent(new CustomEvent('qk:health-profile', { detail: { edit: true } })); // Me, Health profile, with the questions open
  else if (d.pc === 'keep') { U.ask = null; rerender(); }
  else if (d.pc === 'goal') { const g = picked(host, 'pcGoal'), x = host.querySelector('#pcCustom').value; if (!g) say('Choose one, or skip this.'); else if (g === 'custom' && !x.trim()) say('Write a few words, or choose another.'); else { P.setGoal(S, g, x, now); U.test = P.testFor(g); U.setup = {}; save(); go('pick'); } }
  else if (d.pc === 'skipgoal') { P.skipGoal(S, now); U.test = 'chair'; save(); go('pick'); }
  else if (d.pc === 'regoal') go('goal');
  else if (d.pc === 'safety') { U.answers = {}; go('safety'); }
  else if (d.pc === 'start') { for (const [k] of P.PRE) { const v = picked(host, 'pcPre_' + k); U.answers[k] = v === 'yes' ? true : v === 'no' ? false : null; } const r = P.mayStart(S, { now, answers: U.answers }); if (!r.ok) say(r.text); else go('setup'); }
  else if (d.pc === 'later') { readSetup(host); stopTimer(); P.saveDraft(S, { test: U.test, setup: U.setup }, now); save(); reset(); host.querySelector('[data-lg4back]')?.click(); }
  else if (d.pc === 'drop') { stopTimer(); P.dropDraft(S); save(); reset(); rerender(); }
  else if (d.pc === 'run') runTimer(host, { S, go, say });
  else if (d.pc === 'enter') { readSetup(host); stopTimer(); if (U.test === 'walk4' && !U.setup.measured) say('Measure 4 metres with a tape first. Without that there is no speed.'); else if (U.test === 'own' && !(U.setup.task && U.setup.unit)) say('Write what you will do and what the number counts.'); else { U.value = null; U.src = 'manual'; go('result'); } }
  else if (d.pc === 'camera') { readSetup(host); stopTimer(); if (!camera) say('The camera is not available here. Count for yourself and enter the number.'); else if (!P.mayStart(S, { now: Date.now(), answers: U.answers }).ok) go('safety'); else camera('chairStand30', r => { U.src = r?.ok ? 'camera' : 'manual'; U.value = r?.ok ? r.value : null; U.step = 'result'; U.msg = r?.ok ? 'Counted by the camera. Change it if it looks wrong.' : 'The camera could not count that. Enter your own count, or leave it.'; rerender(); }); }
  else if (d.pc === 'save') {
    if (U.test === 'walk4') { U.setup.secs = val(host, 'pcSecs'); U.setup.timedByHelper = on(host, 'pcHelper'); }
    const v = val(host, 'pcVal'); if (U.edit) { const r = P.correctTrial(S, U.edit, { value: v, setup: U.setup }, now); if (r.error) { say(r.error); return true; } U.last = U.edit; U.edit = null; U.daily = true; save(); go('done'); return true; }
    const stop = picked(host, 'pcStop'); if (!stop) { say('Choose how it ended.'); return true; }
    const r = P.saveTrial(S, { test: U.test, value: v, setup: U.setup, stop, src: U.src === 'camera' && v === U.value ? 'camera' : 'manual' }, { now }); if (r.error) { say(r.error); return true; }
    U.last = r.rec.id; U.run = null; save(); go('done');
  }
  return true;
}
/** The on-screen timer. Chair: 30 seconds down. Timed up and go: counts up. Stopping early never makes a result. */
function runTimer(host, { S, go, say }) {
  const b = host.querySelector('#pcRun'), clock = host.querySelector('#pcClock');
  if (U.run?.t) { const s = (Date.now() - U.run.from) / 1000; stopTimer(); if (U.test === 'tug') { U.value = Math.round(s * 10) / 10; } else U.run.stopped = true; U.src = 'manual'; go('result'); return; }
  readSetup(host); const ok = P.mayStart(S, { now: Date.now(), answers: U.answers }); if (!ok.ok) { say(ok.text); return; }
  U.value = null; U.run = { from: Date.now(), t: null }; b.textContent = 'Stop'; for (const x of host.querySelectorAll('[data-pc=enter],[data-pc=camera],[data-pc=later]')) x.hidden = true;
  U.run.t = setInterval(() => {
    if (!clock.isConnected || document.hidden) { stopTimer(); U.run = null; if (clock.isConnected) { clock.textContent = 'Stopped'; b.textContent = 'Start again'; for (const x of host.querySelectorAll('[data-pc=enter],[data-pc=later]')) x.hidden = false; } return; } // the app went to the background: no guessed time
    const s = (Date.now() - U.run.from) / 1000; clock.textContent = U.test === 'chair' ? String(Math.max(0, Math.ceil(30 - s))) : s.toFixed(1);
    if (U.test === 'chair' && s >= 30) { stopTimer(); U.src = 'manual'; go('result'); }
  }, 100);
}
