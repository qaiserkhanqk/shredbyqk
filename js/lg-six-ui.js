// Draws the six-month plan inside the private Longevity panel (six-month Twin brief, section 5, 27 Dec 2026). Rules and
// records: js/lg-six.js. One question at a time and few words. The safety decision is read again at every drawing: while
// training is off, the plan waits and never asks for more.
import * as P from './lg-six.js';
import { activityGate } from './activity-gate.js';
import { monthReview } from './lg-month.js';
import { fmtDay } from './fit-ui-parts.js';
import { readLgFlags } from './lg-flags.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let U = fresh();
function fresh() { return { step: null, goal: null, ask: false, msg: '' }; }
export const reset = () => { U = fresh(); };
const radios = (name, opts, v) => opts.map(([id, l]) => `<label class="fq-opt"><input type="radio" name="${name}" value="${esc(id)}"${v === id ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('');
const RATE = [['1', '1 low'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5 high']];
const goalName = g => g.own || P.GOALS.find(x => x.id === g.goal)?.label || '';
const MARK = { done: 'Reviewed', missed: 'Not reviewed', now: 'Now', ahead: 'Ahead' };
const dots = marks => `<ol id="sixDots" style="display:flex;gap:8px;list-style:none;margin:0;padding:0">${marks.map((m, i) => `<li data-mark="${m}" aria-label="Month ${i + 1}: ${MARK[m]}" style="flex:1;height:10px;border-radius:5px;border:1px solid var(${m === 'missed' ? '--line-strong' : '--accent'});background:${m === 'done' ? 'var(--accent)' : m === 'now' ? 'var(--info)' : 'transparent'}"></li>`).join('')}</ol>`;
const say = () => `<p class="small" id="sixMsg" role="alert" style="margin:0">${esc(U.msg)}</p>`;

function pickHTML(change) {
  const g = P.GOALS.find(x => x.id === U.goal);
  if (!g) return `<fieldset class="lg4-fs fq"><legend>What matters most to you?</legend>${radios('sixGoal', P.GOALS.map(x => [x.id, x.label]))}</fieldset>${say()}<button type="button" class="cta" data-six="goal">Next</button>${change ? '<button type="button" class="linkbtn" data-six="cancel">Keep my goal</button>' : ''}`;
  return `<b>${esc(g.label)}</b>${g.id === 'own' ? '<label class="field">Your goal<input id="sixOwn" maxlength="60"></label>' : ''}
    <label class="field">One small thing to do<input id="sixDo" maxlength="120" value="${esc(g.behaviour)}"></label>
    ${g.measure === 'self' ? `<fieldset class="lg4-fs fq"><legend>How is it now?</legend>${radios('sixRate', RATE)}</fieldset>` : ''}${say()}
    <button type="button" class="cta" data-six="${change ? 'swap' : 'start'}">${change ? 'Save my goal' : 'Start'}</button><button type="button" class="linkbtn" data-six="cancel">Back</button>`;
}
/** What was seen. Two figures and their dates, or what is missing. Never a reason why it moved. */
export function seenHTML(c) {
  if (!c || c.self) return '';
  if (c.change != null) return `<p style="margin:0" id="sixSeen"><b>${esc(c.name)}</b><br><span class="num">${c.before.value}</span> → <span class="num">${c.now.value}</span><br><span class="muted small">${esc(fmtDay(c.before.to))} → ${esc(fmtDay(c.now.to))}</span></p>`;
  return `<p style="margin:0" id="sixSeen"><b>${esc(c.name)}</b>${c.now.value != null ? `<br><span class="num">${c.now.value}</span>` : ''}<br><span class="muted small">${c.why === 'overlap' ? 'Too soon to compare.' : 'Not enough days to compare.'}</span></p>`;
}
function reviewHTML(S, st, c, off) {
  const last = st.due === P.MONTHS, opts = (last ? P.LAST : P.NEXT).filter(([id]) => !(off && id === 'more'));
  return `<b>Month ${st.due}</b>${seenHTML(c)}
    ${c?.self ? `<fieldset class="lg4-fs fq"><legend>How is it now?</legend>${radios('sixRate', RATE)}</fieldset>` : ''}
    <fieldset class="lg4-fs fq"><legend>What helped?</legend>${radios('sixHelp', P.HELPED)}</fieldset>
    <fieldset class="lg4-fs fq"><legend>What next?</legend>${radios('sixNext', opts)}</fieldset>${say()}
    <button type="button" class="cta" data-six="review">Save</button>`;
}
const delHTML = () => (U.ask ? '<p class="small" role="alert" style="margin:0">Delete this plan and its reviews? This cannot be undone.</p><div class="btn-row"><button type="button" class="ghost" data-six="delete2">Delete</button><button type="button" class="linkbtn" data-six="cancel">Keep it</button></div>' : '<button type="button" class="linkbtn" data-six="delete">Delete this plan</button>');
/** The panel. Something urgent: only that, with no plan question beside it. */
export function html(S, { now, tz, m = null, on = readLgFlags().sixMonths } = {}) {
  if (!on) return `<h2 class="display h2">Your six months</h2><p style="margin:0" id="sixSwitchedOff">This is switched off for now.</p>${P.plan(S) ? delHTML() : ''}`; // deletion always stays
  if (m?.next?.suppressReassurance) return `<p id="sixHeld" style="margin:0"><b>${esc(m.next.why || 'Something needs attention first.')}</b></p><p class="small" style="margin:0">Your plan is saved and waits.</p>`;
  let gate = null; try { gate = activityGate(S, { now, tz }); } catch { gate = null; }
  const off = !gate || !gate.exercise, st = P.status(S, { now, tz }), done = st?.state === 'done';
  if (!st || (done && U.step === 'new')) return `<h2 class="display h2">Your six months</h2>${pickHTML(false)}`;
  if (U.step === 'change') return `<h2 class="display h2">Your six months</h2>${pickHTML(true)}`;
  const g = st.goal, c = P.compare(S, { now, tz });
  let month = null; try { month = m ? monthReview(S, { now, tz, m }) : null; } catch { month = null; }
  const line = (id, head, x) => (x ? `<p class="small" id="${id}" style="margin:0"><b>${head}</b> ${esc(x.text)}</p>` : '');
  const wait = off ? '<p class="small" id="sixOff" style="margin:0"><b>Training is off for now.</b> Your plan waits.</p>' : '';
  const body = done ? `<p style="margin:0" id="sixDone"><b>Six months done.</b></p>${seenHTML(c)}<button type="button" class="cta" data-six="new">Start a new goal</button>`
    : st.state === 'paused' ? '<p style="margin:0" id="sixPaused"><b>On a break.</b></p><button type="button" class="cta" data-six="resume">Carry on</button>'
      : st.due ? reviewHTML(S, st, c, off)
        : `<b>${esc(st.theme)}</b><p style="margin:0" id="sixDoNow">${esc(g.behaviour)}</p>${st.nextDue ? `<p class="muted small" id="sixNextDay" style="margin:0"><span>Next look:</span> ${esc(fmtDay(st.nextDue))}</p>` : ''}${line('sixWin', 'What improved.', month?.win)}${line('sixWatch', 'To keep an eye on.', month?.watch)}`;
  return `<h2 class="display h2">${esc(goalName(g))}</h2>${dots(st.marks)}${wait}${body}
    ${done ? '' : `<div class="btn-row">${st.state === 'on' ? '<button type="button" class="linkbtn" data-six="pause">Take a break</button><button type="button" class="linkbtn" data-six="change">Change my goal</button>' : ''}</div>`}
    ${delHTML()}`;
}
/** Taps. Returns true when the tap was for this panel. */
export function click(host, b, { S, save, rerender, now = Date.now(), tz }) {
  const act = b?.dataset?.six; if (!act) return false;
  if (!readLgFlags().sixMonths && !['delete', 'delete2', 'cancel'].includes(act)) return true; // switched off: only deletion works
  const pick = n => host.querySelector(`[name="${n}"]:checked`)?.value || null, val = id => host.querySelector('#' + id)?.value || '', at = { now, tz };
  const form = () => ({ goal: U.goal, own: val('sixOwn'), behaviour: val('sixDo'), rating: +pick('sixRate') || null });
  const finish = r => { if (r.ok) { U = fresh(); save(); } else U.msg = { goal: 'Pick one first.', own: 'Write your goal first.', behaviour: 'Write one small thing first.', next: 'Pick what is next.', 'not-due': 'This review has already moved on.' }[r.reason] || ''; rerender(); return true; };
  if (act === 'goal') { U.goal = pick('sixGoal'); U.msg = U.goal ? '' : 'Pick one first.'; rerender(); return true; }
  if (act === 'cancel') { U = U.goal && U.step !== 'change' ? { ...fresh(), step: U.step } : fresh(); rerender(); return true; }
  if (act === 'start') return finish(P.start(S, form(), at));
  if (act === 'swap') return finish(P.changeGoal(S, form(), at));
  if (act === 'review') { const next = pick('sixNext'), r = P.review(S, P.status(S, at)?.due, { helped: pick('sixHelp'), next, rating: +pick('sixRate') || null }, at); if (r.ok && !r.already && (next === 'change' || next === 'new')) { save(); U = { ...fresh(), step: next === 'new' ? 'new' : 'change' }; rerender(); return true; } return finish(r); }
  if (act === 'pause') return finish(P.pause(S, at));
  if (act === 'resume') return finish(P.resume(S, at));
  if (act === 'change' || act === 'new') { U = { ...fresh(), step: act }; rerender(); return true; }
  if (act === 'delete') { U.ask = true; rerender(); return true; }
  if (act === 'delete2') { P.remove(S); U = fresh(); save(); rerender(); return true; }
  return false;
}
