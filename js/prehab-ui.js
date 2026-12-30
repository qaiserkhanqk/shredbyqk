// "Healthy knees" on Training (29 Dec 2026): one card, and the guided session rehab already uses. Rules: js/prehab.js.
import * as P from './prehab.js';
import { statusOf } from './rehab-session.js';
import { dayKey } from './load.js';

/**
 * host: where the running plan shows. ctx: { S(), persist(), now(), painAreas(S), limits() → rowsFor's limits (throws when
 * they cannot be read), guard() → true when the app holds training today (it has said why), lib, lang, esc,
 * ask(title, body, options), closeSheet(), session(x),
 * kneeQuestions() marks the knee sore and asks, kneeHelp() asks about a knee already marked, whereHurts(), unread(), offerHost (optional: the quiet place for the offer) }
 */
export function mountCard(host, ctx) {
  const lang = () => (typeof ctx.lang === 'function' ? ctx.lang() : ctx.lang);
  const t = (k, ...a) => P.TEXT[k][lang() === 'ur' ? 1 : 0].replace(/\{(\d)\}/g, (_, i) => a[+i]);
  const get = () => ctx.S().prehab, set = p => { ctx.S().prehab = p; ctx.persist(); draw(); };
  const who = () => P.whoCan(ctx.S(), { painAreas: ctx.painAreas, careful: ctx.careful?.() !== false });
  const where = () => { const p = get(); return { day: dayKey(ctx.now()), sign: `healthy-knees:${p.stepAt}:${p.step}`, stops: [], now: ctx.now() }; };
  const rows = () => P.rowsFor(get().step, { lib: ctx.lib, ...ctx.limits() });
  const ask = (k, options, sub = '') => ctx.ask(t(k), sub && t(sub), options.map(([id, label, go]) => ({ id, label: t(label), go })));
  const hurt = (then, why) => { set(P.pause(get(), ctx.now(), why)); then(); };
  /** Anything that happened elsewhere in the app comes first, before drawing and before every tap. */
  const notice = () => { const p = get(), q = p && P.noticed(p, ctx.S(), ctx.now(), { painAreas: ctx.painAreas }); if (q !== p) { ctx.S().prehab = q; ctx.persist(); } };
  const tooSoon = p => !!p?.paused && !P.canRestart(p, ctx.now()); // ending the plan does not shorten the wait

  function draw() {
    notice();
    const p = get(), w = who(), on = P.active(p), offer = ctx.offerHost, { esc } = ctx, now = ctx.now();
    host.hidden = true; host.innerHTML = ''; if (offer) { offer.hidden = true; offer.innerHTML = ''; }
    if (w === 'no' || (!on && (w === 'pain' || tooSoon(p)))) return;
    const dir = lang() === 'ur' ? ' dir="rtl" lang="ur"' : '', btn = (act, k, cls) => `<button type="button" class="${cls}" data-pre="${act}">${esc(t(k))}</button>`;
    if (!on) {
      let easy = true; try { easy = !P.rowsFor(1, { lib: ctx.lib, ...ctx.limits() }).some(x => x.id === 'jumpSquat'); } catch { /* the shorter line */ }
      const el = offer || host; el.hidden = false;
      el.innerHTML = `<button type="button" class="prog-line" data-pre="start" data-no-ur${dir}><span><b>${esc(t('title'))}</b><span class="muted small">${esc(t(easy ? 'whatEasy' : 'what'))}</span></span><span class="chev" aria-hidden="true">›</span></button>`;
      return;
    }
    const at = P.today(p, now), n = P.weekCount(p, now); let body;
    if (w === 'pain') body = `<p class="small" style="margin:0">${esc(t('sore'))}</p>${btn('help', 'help', 'ghost full')}`;
    else if (at === 'paused') body = `<p class="small" style="margin:0">${esc(t('paused'))}</p>${P.canRestart(p, now) ? btn('start', 'again', 'cta') : btn('help', 'help', 'ghost full')}`;
    else if (at === 'done' || at === 'week') body = `<p class="small" style="margin:0">${esc(t(at === 'done' ? 'doneToday' : 'doneWeek'))}</p>`;
    else { const s = statusOf(p.sess, where()); body = btn('start', s === 'open' ? 'cont' : s === 'finished' ? 'check' : 'start', 'cta'); }
    host.hidden = false;
    host.innerHTML = `<div class="stack-s" data-no-ur${dir}><div class="row" style="display:flex;justify-content:space-between;align-items:baseline;gap:12px"><b>${esc(t('title'))}</b><span class="muted small">${esc(t('step', p.step + 1))}</span></div>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${P.PER_WEEK}" aria-valuenow="${n}" aria-label="${esc(t('week', n))}"><i style="width:${Math.round(n / P.PER_WEEK * 100)}%"></i></div>
      <span class="muted small">${esc(t('week', n))}</span>${body}${btn('end', 'end', 'linkbtn')}</div>`;
  }

  function begin() {
    if (ctx.guard()) return;
    const p = get(), s = statusOf(p.sess, where());
    if (s === 'finished') return checkin();
    if (s === 'stopped') return stopped();
    ctx.session({ get: () => get()?.sess, set: v => { const { sess, ...rest } = get(); ctx.S().prehab = v ? { ...rest, sess: v } : rest; ctx.persist(); },
      where, rows, logged: () => ({}), log: () => {}, timed: () => true, restSecs: () => P.REST_SECS, blocked: () => ctx.guard() || who() !== 'ok',
      limitLine: t('limit'), rerender: draw, stop: stopped, checkin });
  }
  function checkin() {
    ask('askEnd', [['ok', 'no', () => { ctx.closeSheet(); set(P.finish(get(), { now: ctx.now() })); }], ['hurt', 'yes', () => { set(P.finish(get(), { now: ctx.now(), hurt: true })); ctx.kneeQuestions(); }]]);
  }
  function stopped() {
    ask('askStop', [['knee', 'stopKnee', () => hurt(ctx.kneeQuestions)], ['other', 'stopOther', () => hurt(ctx.whereHurts, 'other')],
      // The place is kept for today: Continue.
      ['done', 'stopDone', () => { const p = get(); ctx.closeSheet(); set(p.sess ? { ...p, sess: { ...p.sess, end: null } } : p); }]]);
  }
  function fresh() {
    const go = () => { ctx.closeSheet(); set(P.start(ctx.now(), get())); begin(); };
    const past = () => ask('askPast', [['no', 'no', () => go()], ['yes', 'yes', pro]]);
    const pro = () => ask('askPro', [['ok', 'ok', ctx.closeSheet], ['agreed', 'agreed', () => go()]]);
    ask('askNow', [['no', 'no', past], ['yes', 'yes', ctx.kneeQuestions]], 'askNowSub');
  }
  function resume() {
    const p = get(), now = ctx.now();
    if (P.askMorning(p, now)) return ask('askSince', [['ok', 'no', () => { ctx.closeSheet(); set(P.morning(p, false, now)); resume(); }], ['hurt', 'yes', () => hurt(ctx.kneeQuestions)]]);
    if (P.today(p, now) !== 'ready') return;
    if (['stopped', 'finished'].includes(statusOf(p.sess, where()))) return begin(); // its question was closed: asked again first
    if (P.canMoveOn(p, now)) return ask('askBalance', [['steady', 'yes', () => { ctx.closeSheet(); set(P.moveOn(p)); begin(); }], ['notYet', 'notYet', () => { ctx.closeSheet(); begin(); }]]);
    begin();
  }

  function act(a) {
    notice();
    const p = get(), w = who(), now = ctx.now();
    if (a === 'help') return w === 'pain' ? ctx.kneeHelp() : p?.why === 'other' ? ctx.whereHurts() : ctx.kneeQuestions();
    if (a === 'end') return ask('askEndPlan', [['end', 'end', () => { ctx.closeSheet(); set(P.end(get(), ctx.now())); }], ['keep', 'keep', ctx.closeSheet]]);
    if (a !== 'start' || w === 'no') return;
    if (w === 'pain') return ctx.kneeHelp();
    if (tooSoon(p)) return;
    if (ctx.guard()) return;
    try { ctx.limits(); } catch (e) { console.warn('healthy knees', e); return ctx.unread?.(); } // limits not read: nothing starts
    if (!P.active(p)) return fresh();
    if (p.paused) return fresh();
    resume();
  }
  const click = e => { const b = e.target.closest('[data-pre]'); if (b) act(b.dataset.pre); };
  host.onclick = click; if (ctx.offerHost) ctx.offerHost.onclick = click;
  draw();
  return { draw, act };
}
