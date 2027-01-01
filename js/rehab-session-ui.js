// Rehab: one Start for today's whole session (27 Dec 2026). The screen.
// Draws the steps js/rehab-session.js works out, in the app's own sheet: the exercise, its dose as the plan words it, a
// count for a timed hold, the rest, then the next one. The checks, the log, the stop questions and the pain check-in are
// the app's own, handed in as `ctx`; nothing about them is repeated here. Closing the sheet keeps the place for today.
import { stepsOf, begin, nextOf, progressOf, setDone, skip, stop, advance, EASIER_REVIEWED, canEase, easier, isEased, easeStep } from './rehab-session.js';
import * as RT from './resttimer.js';
import { mediaFor, mediaHtml, picsHtml, startClip } from './rehab-media.js';

// Urdu lines are drafts for a native speaker to check.
const T = {
  of: ['{0} of {1}', '{1} میں سے {0}'], set: ['Set {0} of {1}', 'سیٹ {0}، کل {1}'], side: ['Side {0} of 2', 'سائیڈ {0}، کل 2'],
  start: ['Start', 'شروع کریں'], done: ['Done', 'ہو گیا'], skip: ['Skip', 'چھوڑیں'], stop: ['Stop / This hurts', 'رکیں / درد ہو رہا ہے'],
  rest: ['Rest', 'آرام'], next: ['Next', 'اگلا'], ready: ['Ready', 'تیار'], set5: ['Get set', 'تیار ہو جائیں'], reps: ['reps', 'بار'], left: ['seconds left', 'سیکنڈ باقی'], minLeft: ['left', 'باقی'],
  easier: ['Easier', 'آسان'], eased: ['Half today', 'آج آدھا'],
  how: ['How to do it', 'کیسے کریں'], cont: ['Continue', 'جاری رکھیں'], check: ['Check in', 'چیک اِن کریں'],
};
const say2 = (lang, k, ...a) => T[k][lang === 'ur' ? 1 : 0].replace(/\{(\d)\}/g, (_, i) => a[+i]);
export const continueLabel = lang => say2(lang, 'cont');
export const checkinLabel = lang => say2(lang, 'check');
const LEAD_MS = 5000; // the same five seconds to get set as the voice-timed hold (js/app.js startGuided)
let running = null;

/**
 * ctx: { get(), set(sess), where() → { day, sign, stops, now }, rows() → today's prescriptions, logged(), blocked(id),
 *   log(id, { reps, secs, timed }), timed(id) → true when the app logs this exercise's time apart from its count, restSecs(id), limitLine,
 *   lib (the exercise library, for its drawings), lang, esc, openSheet, closeSheet, rerender, say, keepAwake, stop() the existing stop questions, checkin() }
 */
export function startSession(ctx) {
  running?.end();
  const t = (k, ...a) => say2(ctx.lang, k, ...a), { esc } = ctx, $ = q => root?.querySelector(q);
  let root = null, timer = null, clock = null, seen = null;
  let sess = begin(ctx.get(), ctx.where()), side = 1;
  const steps = () => stepsOf(ctx.rows()).map(x => (EASIER_REVIEWED ? easeStep(sess, x) : x)), save = s => { sess = s; ctx.set(s); };
  const alive = () => !!root?.isConnected && !root.closest('[hidden]');
  const end = () => { clearInterval(timer); timer = null; clock = null; if (running === me) running = null; document.removeEventListener('visibilitychange', wakeAgain); ctx.keepAwake(false); };
  const wakeAgain = () => { if (!document.hidden && alive()) ctx.keepAwake(true); };
  const me = { end };
  // Leaves the sheet alone when something else has opened in it (the pain questions a check asks).
  const leave = () => { const mineOpen = alive(); end(); if (mineOpen) ctx.closeSheet(); ctx.rerender(); };

  function go() {
    clock = null; side = 1;
    let list; try { list = steps(); } catch (e) { console.warn('rehab session', e); return leave(); }
    const r = advance(sess, list, { logged: ctx.logged(), blocked: ctx.blocked });
    if (r.do === 'step') { if (ctx.get() !== sess) save(sess); return drawStep(r.next, list); } // a Start the checks refused leaves nothing behind
    if (r.do === 'checkin') { save(r.sess); end(); ctx.rerender(); return ctx.checkin(); }
    if (r.do === 'nothing') save(null);
    leave();
  }
  function frame(list, at, inner, main, skipBtn, easeBtn = false) {
    if (!alive()) { ctx.openSheet('<div class="stack rsess" data-no-ur></div>'); root = document.querySelector('#rsheetBody .rsess'); if (ctx.lang === 'ur') { root.dir = 'rtl'; root.lang = 'ur'; } }
    const pct = Math.round(progressOf(sess, list, ctx.logged()) * 100);
    root.innerHTML = `<div class="row" style="justify-content:space-between"><span class="eyebrow">${esc(t('of', at, list.length))}</span></div>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(t('of', at, list.length))}"><i style="width:${pct}%"></i></div>
      ${inner}<button class="cta" type="button" id="rxMain">${esc(main)}</button>
      <p class="muted small" style="margin:0">${esc(ctx.limitLine)}</p>
      <div class="rsess-row">${easeBtn ? `<button class="ghost" type="button" id="rxEasier">${esc(t('easier'))}</button>` : ''}${skipBtn ? `<button class="ghost" type="button" id="rxSkip">${esc(t('skip'))}</button>` : ''}<button class="ghost rsess-stop" type="button" id="rxStop">${esc(t('stop'))}</button></div>`;
    $('#rxStop').onclick = () => { save(stop(sess)); end(); ctx.stop(); };
    $('#rxMain').focus({ preventScroll: true });
  }
  const big = (v, label) => `<div class="rsess-big"><b class="num" id="rxNum" role="timer">${esc(v)}</b><span class="muted small" id="rxLbl">${esc(label)}</span></div>`;

  function drawStep({ step, set, at }, list) {
    const timedStep = step.kind === 'hold' || step.kind === 'time', two = step.kind === 'hold' && step.sides === 2;
    const show = n => step.kind === 'time' ? RT.fmtRest(n, { ready: '0:00' }) : String(n);
    const media = mediaFor(step, { lib: ctx.lib }), pic = mediaHtml(media, step.name, { esc });
    const line = [step.sets > 1 ? t('set', set, step.sets) : '', two ? t('side', side) : '', EASIER_REVIEWED && isEased(sess, step) ? t('eased') : ''].filter(Boolean).join(' · ');
    frame(list, at, `<div><h2 class="display h2" id="rsheetTitle" dir="auto" style="font-size:1.4rem">${esc(step.name)}</h2><p style="margin:6px 0 0" dir="auto">${esc(step.dose)}</p>${line ? `<p class="muted small" style="margin:4px 0 0">${esc(line)}</p>` : ''}</div>
      ${pic}
      ${timedStep ? big(show(step.secs), t(step.kind === 'time' ? 'minLeft' : 'left')) : step.kind === 'reps' ? big(step.reps, t('reps')) : ''}
      ${step.guide ? `<details class="fold"><summary class="small">${esc(t('how'))}</summary><p class="small" dir="auto" style="margin:6px 0 0">${esc(step.guide)}</p></details>` : ''}`, t(timedStep ? 'start' : 'done'), true, EASIER_REVIEWED && canEase(step) && !isEased(sess, step));
    startClip(root, { reduce: matchMedia('(prefers-reduced-motion: reduce)').matches, fallback: media ? picsHtml(media.pics, step.name, esc) : '' });
    if (seen !== step.key) { seen = step.key; ctx.say(`${step.name}. ${step.guide}`, { id: 'rx_' + Date.now(), priority: 'high' }); }
    const ez = $('#rxEasier'); if (ez) ez.onclick = () => { save(easier(sess, step)); go(); };
    $('#rxSkip').onclick = () => { save(skip(sess, step)); go(); };

    const finish = secs => {
      clock = null;
      if (two && side === 1) { side = 2; return drawStep({ step, set, at }, list); }
      const before = ctx.logged();
      // What the single exercise would log: seconds held, minutes done or repetitions. Words with no number log no number.
      if (timedStep) ctx.log(step.id, ctx.timed(step.id) ? { reps: 0, secs, timed: true } : { reps: secs, secs: 0, timed: false });
      else if (step.kind === 'reps') ctx.log(step.id, { reps: step.reps, secs: 0, timed: false });
      save(setDone(sess, step, before));
      if (step.kind === 'time' || !nextOf(sess, list, ctx.logged())) return go(); // no rest after timed minutes, as today
      drawRest(step);
    };
    if (!timedStep) { $('#rxMain').onclick = () => finish(0); return; }
    $('#rxMain').onclick = () => {
      if (ctx.blocked(step.id)) return leave(); // the card may have sat here a while
      RT.readyBeep();
      const from = Date.now() + LEAD_MS, till = from + step.secs * 1000; let last = step.secs + 1;
      $('#rxMain').textContent = t('done'); $('#rxLbl').textContent = t('set5');
      $('#rxMain').onclick = () => { const held = Math.min(step.secs, Math.floor((Date.now() - from) / 1000)); if (held > 0) finish(held); };
      clock = () => {
        const now = Date.now(); if (now < from) return;
        const left = Math.max(0, Math.ceil((till - now) / 1000)); if (left === last) return;
        if (last > step.secs) { $('#rxLbl').textContent = t(step.kind === 'time' ? 'minLeft' : 'left'); ctx.say(step.kind === 'time' ? 'Go. Settle into your pace.' : 'Go. Hold it.', { id: 'rx_go_' + now, priority: 'high' }); }
        $('#rxNum').textContent = show(left);
        if (step.secs > 15 && RT.crossed(last, left).includes('ten')) ctx.say('Ten seconds left.', { id: 'rx_10_' + now, priority: 'high' });
        else if (left > 0 && left <= 3) ctx.say(String(left), { priority: 'low' });
        last = left;
        if (left === 0) { if (now - till < 5000) { RT.beep(); RT.buzz(); } finish(step.secs); }
      };
    };
  }

  function drawRest(step) {
    const list = steps(), next = nextOf(sess, list, ctx.logged()); if (!next) return go();
    RT.readyBeep();
    const rest = RT.startRest(ctx.restSecs(step.id)); let last = rest.total;
    frame(list, next.at, `<div><h2 class="display h2" id="rsheetTitle" style="font-size:1.4rem">${esc(t('rest'))}</h2></div>${big(RT.fmtRest(rest.total), '')}
      <p style="margin:0"><span class="muted small">${esc(t('next'))}</span><br><span dir="auto"><b>${esc(next.step.name)}</b> · ${esc(next.step.dose)}</span></p>`, t('next'), false);
    $('#rxMain').onclick = go;
    clock = () => { // the end of a rest only says so: the next set waits for a tap, as everywhere in the app
      const now = Date.now(), left = RT.leftOf(rest, now); if (left === last) return;
      $('#rxNum').textContent = RT.fmtRest(left, { ready: t('ready') });
      const over = RT.crossed(last, left).includes('over'); last = left;
      if (over) { clock = null; if (!RT.isLate(rest, now)) { RT.beep(); RT.buzz(); ctx.say('Rest over. Go when you\'re ready.', { id: 'rx_rest_' + now, priority: 'high' }); } }
    };
  }

  running = me; ctx.keepAwake(true); document.addEventListener('visibilitychange', wakeAgain);
  go();
  if (running === me) timer = setInterval(() => { if (!alive()) { end(); ctx.rerender(); return; } clock?.(); }, 250); // closed: the place is kept, the card says Continue
}
