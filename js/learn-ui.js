// Progress screen: "What QK has learned about you" and "Your journey" (the lifelong record).
// Logic lives in js/learn.js and js/lifelog.js; this file only draws.
import * as learn from './learn.js';
import * as lifelog from './lifelog.js';
import * as care from './care.js';
import * as PM from './personal-model.js';
import * as PMA from './personal-model-app.js';
import { dayKey } from './load.js';
import { review as weekReview, monthReview, plannedDays } from './weekreview.js';
import * as EXP from './experiment.js';
import { decision as brainDecision } from './brain-today-ui.js';

let ctx = null, showAll = false, pmForgetAsk = false;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AREA = { training: 'Training', schedule: 'Schedule', movement: 'How you move', food: 'Food', recovery: 'Recovery', brain: 'Brain', strength: 'Strength' };
const KIND = { train: '🏋️', strength: '💪', body: '⚖️', brain: '🧠', mind: '🌙', recovery: '😴', time: '🎉' };
const day = at => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const monthName = m => new Date(m + '-15T12:00').toLocaleDateString(undefined, { month: 'short', year: '2-digit' });

export function initLearn(c) {
  ctx = c;
  try { lifelog.keep(c.S, { names: c.names(), goal: c.S.profile?.goal }); if (lifelog.slim(c.S)) c.persist(); else c.persist(); } catch (e) { console.warn('lifelog', e); }
  document.addEventListener('click', e => { if (e.target.closest('#lifeMore')) { showAll = !showAll; renderLearn(); } });
  // "Try this for me" (js/experiment.js): start, stop, keep, decline, reset. Each re-plans the reminders at once.
  document.addEventListener('click', e => { const b = e.target.closest('[data-exp]'); if (!b) return; const S = ctx.S, v = b.dataset.exp;
    if (v === 'stop') EXP.stop(S); else if (v === 'keep') EXP.keep(S); else if (v === 'decline') EXP.decline(S); else if (v === 'reset') EXP.reset(S); else EXP.start(S, +v);
    ctx.persist(); ctx.reminders?.(); renderLearn(); });
  // "Forget this": something they mentioned in chat that QK was going to ask about.
  document.addEventListener('click', e => { const b = e.target.closest('[data-qkforget]'); if (!b) return; (ctx.S.firstChoices || []).splice(+b.dataset.qkforget, 1); delete ctx.S.qkToday; ctx.persist(); renderLearn(); ctx.toast?.('Forgotten.'); });
  document.addEventListener('change', e => { if (e.target.id !== 'qkRememberLearn') return; (ctx.S.prefs ||= {}).remember = e.target.checked; if (!e.target.checked) delete ctx.S.qkToday; ctx.persist(); renderLearn(); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-careforget]'); if (!b) return; care.forget(ctx.S, b.dataset.careforget); ctx.persist(); renderLearn(); });
  // "Forget what the app has learned": a confirm step, then PM.forget() wipes the model and keeps today as forgotOn, so
  // nothing logged before today is read again by the model or the pattern cards (js/personal-model.js).
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pmforget]'); if (!b) return;
    const v = b.dataset.pmforget;
    if (v === 'ask') { pmForgetAsk = true; return renderLearn(); }
    pmForgetAsk = false;
    if (v === 'yes') { PM.forget(PMA.model(ctx.S), dayKey(Date.now())); ctx.persist(); ctx.toast?.('Forgotten. The app starts learning again from today.'); }
    renderLearn();
  });
  // Time-of-day offer (the "suggest" path, js/personal-model.js suggestion): Accept / Not now / Never, and Undo. Nothing
  // is drawn or done unless LEARN_FLAGS.suggest is on (off until QK decides). 14 Dec 2026 5/5 work (learning).
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pmoffer]'); if (!b) return;
    const S = ctx.S, M = PMA.model(S), today = dayKey(Date.now()), v = b.dataset.pmoffer;
    if (v === 'undo') {
      const u = PM.undoOffer(M); if (!u) return;
      if (u.answer === 'accept') { S.plan ||= {}; if (u.prev == null) delete S.plan.time; else S.plan.time = u.prev; ctx.reminders?.(); }
      ctx.persist(); renderLearn(); ctx.toast?.('Undone.'); return;
    }
    if (!suggestOn()) return;
    const o = PM.suggestion(M, today, flags()); if (!o) return;
    if (v === 'accept') { const prev = S.plan?.time ?? null; (S.plan ||= {}).time = o.time; PM.answerOffer(M, today, o.slot, 'accept', prev); ctx.reminders?.(); }
    else if (v === 'later' || v === 'never') PM.answerOffer(M, today, o.slot, v);
    else return;
    ctx.persist(); renderLearn();
    ctx.toast?.(v === 'accept' ? `Training time moved to ${o.time}. You can undo this.` : v === 'never' ? 'Got it. No more time suggestions.' : 'Okay, not now.');
  });
  // "What I've learned about you": the person can confirm, correct or hide anything the personal model says.
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pmfb]'); if (!b) return;
    const [id, verdict] = b.dataset.pmfb.split(':'), M = PMA.model(ctx.S), today = dayKey(Date.now());
    if (id === 'schedule' && verdict === 'confirm') PM.tellSchedule(M, today, PM.scheduleShift(M, today)?.slot || 'pm');
    PM.feedback(M, id, verdict, today); ctx.persist(); renderLearn();
    ctx.toast?.(verdict === 'confirm' ? 'Thanks. Noted.' : verdict === 'reject' ? 'Noted. It won\'t show this again unless it keeps happening.' : 'Hidden.');
  });
}
/** The flags in force. ctx.learnFlags exists for tests only; the app never sets it, so LEARN_FLAGS decides. */
const flags = () => ctx?.learnFlags || PM.LEARN_FLAGS;
const suggestOn = () => !!(flags().enabled && flags().suggest);
/** The time-of-day offer and, on the day it was answered, Undo. Empty whenever the suggest flag is off. */
export function suggestHTML(S) {
  if (!suggestOn() || !S?.pmodel?.since) return '';
  const M = S.pmodel, today = dayKey(Date.now()), last = M.lastOffer;
  if (last && last.day === today && ['accept', 'later', 'never'].includes(last.answer)) {
    const said = last.answer === 'accept' ? `Training time moved to ${PM.OFFER_TIME[last.slot]}.` : last.answer === 'never' ? 'No more time suggestions.' : 'Not now.';
    return `<div class="note" id="pmOffer"><p class="small" style="margin:0">${esc(said)}</p><p style="margin:4px 0 0"><button type="button" class="linkbtn small" data-pmoffer="undo">Undo</button></p></div>`;
  }
  const o = PM.suggestion(M, today, flags()); if (!o) return '';
  return `<div class="note" id="pmOffer"><p class="small" style="margin:0"><b>${esc(o.text)}</b></p><p class="muted small" style="margin:4px 0 0">${esc(o.evidence)} It is only a suggestion: nothing changes unless you accept.</p>
    <p style="margin:4px 0 0"><button type="button" class="linkbtn small" data-pmoffer="accept">Accept</button> · <button type="button" class="linkbtn small" data-pmoffer="later">Not now</button> · <button type="button" class="linkbtn small" data-pmoffer="never">Never</button></p></div>`;
}
/** What QK has learned, for other parts of the app (today's workout, Muhammad). */
export const learnedNow = () => learn.learned(ctx.S, { targets: ctx.targets?.() || null });

/** What QK is keeping an eye on (js/care.js watching), with Forget on things said in chat. */
const VERB = { confirm: 'That\'s right', reject: 'Not right', hide: 'Hide' };
const MAT = ['', 'Getting to know you', 'Knows your normal', 'Spots your patterns', 'Can look ahead', 'Keeps up as you change'];
/** "What I've learned about you", "No longer true" and "How your plan has evolved", from js/personal-model.js. */
function modelHTML(S) {
  const M = S.pmodel; if (!PM.LEARN_FLAGS.enabled || !M) return '';
  if (!M.since) return M.forgotOn ? `<span class="eyebrow">What I've learned about you</span><p class="muted small" style="margin:0" id="pmForgotOn">Forgotten on ${esc(day(M.forgotOn + 'T12:00'))}. The app learns again from your logs after that day only.</p>` : '';
  const today = dayKey(Date.now()), ins = PM.insights(M, today), gone = PM.retired(M), mat = PM.maturity(M, today);
  const evolved = (M.decisions || []).filter(x => x.changes.length).slice(-6).reverse();
  const area = { recovery: 'Recovery', wellbeing: 'Wellbeing', training: 'Training' };
  return `<span class="eyebrow">What I've learned about you</span>
    <div class="stack" style="gap:8px" id="pmInsights">${ins.length ? ins.map(i => `<div class="stack" style="gap:2px"><span class="small"><b>${esc(i.text)}</b></span><span class="muted small">${esc(i.evidence)}</span>
      <div class="btn-row">${i.can.map(v => `<button type="button" class="linkbtn small" data-pmfb="${esc(i.id)}:${v}">${VERB[v]}</button>`).join('')}</div></div>`).join('') : '<p class="muted small" style="margin:0">Nothing yet that holds up week after week. Keep logging sleep, how you feel and your sessions.</p>'}</div>
    ${gone.length ? `<span class="eyebrow">No longer true</span><div class="stack" style="gap:4px">${gone.map(g => `<span class="small muted">${esc(g.text || g.id)} (since ${esc(day(g.since))}).</span>`).join('')}</div>` : ''}
    <div class="stack" style="gap:6px" id="pmLevels">${Object.entries(mat).map(([k, v]) => `<div class="lr-row"><span class="lr-tag">${esc(area[k])}</span><span class="small">${esc(MAT[v])}</span></div>`).join('')}</div>
    ${evolved.length ? `<span class="eyebrow">How your plan has evolved</span><div class="stack" style="gap:4px" id="pmEvolved">${evolved.map(x => `<span class="small"><span class="muted">${esc(day(x.day + 'T12:00'))}:</span> ${esc(x.changes.map(c => c.text).join('; '))}${x.hold ? ' (rest day for safety)' : ''}</span>`).join('')}</div>` : ''}
    <p class="muted small" style="margin:0">Learned on this phone from your own logs only. Days you didn't log count as unknown, not missed. This is not medical advice.</p>
    ${forgetHTML(M)}`;
}
/** "Forget what the app has learned", with a confirm step. */
function forgetHTML(M) {
  const since = M.forgotOn ? `<p class="muted small" style="margin:0" id="pmForgotOn">Learning again since ${esc(day(M.forgotOn + 'T12:00'))}. Nothing logged before then is used.</p>` : '';
  if (!pmForgetAsk) return `${since}<div class="btn-row"><button type="button" class="linkbtn small" id="pmForget" data-pmforget="ask">Forget what the app has learned</button></div>`;
  return `${since}<div class="card stack" id="pmForgetConfirm" style="gap:6px"><p class="small" style="margin:0"><b>Forget everything the app has learned about you?</b> Your patterns, your answers here and how your plan evolved are wiped, and nothing logged before today is used again. Your workouts, food and other logs stay.</p>
    <div class="btn-row"><button type="button" class="cta" data-pmforget="yes" id="pmForgetYes">Yes, forget it</button><button type="button" class="ghost" data-pmforget="no" id="pmForgetNo">Cancel</button></div></div>`;
}
/** "What you told QK" (QK intelligence brief, section 02): the quick-start choices saved with Remember on, each with
 *  Forget, and the Remember switch itself. Forgetting removes the item from every later decision on this phone. */
const INTENT = { strength: 'Strength', quiet: 'A quiet break', move: 'Easy movement' };
// The weekly review (js/weekreview.js): four short lines, under a minute to read.
/** Today's safety hold from the daily brain's live decision (js/brain-today-ui.js), when it is today's. */
export function holdToday(d = null, now = Date.now()) {
  let x = d; if (!x) { try { x = brainDecision(); } catch { x = null; } }
  return !!(x?.hold && x.day === dayKey(now));
}
function weekHTML(S) {
  // A hold (illness, urgent bloods) always wins: the review says rest, and no "try a different time" offer is shown.
  let r; try { r = weekReview(S, { weights: [...(S.food?.weights || []), ...(S.scans || []).filter(x => x.weight).map(x => ({ at: x.at, kg: +x.weight }))], planned: (S.plan?.days || []).length, hold: holdToday() }); } catch (e) { console.warn('week review', e); return ''; }
  const row = (k, v) => `<div class="lr-row"><span class="lr-tag">${k}</span><span class="small">${esc(v)}</span></div>`;
  return `<span class="eyebrow">Your week</span><div class="stack" style="gap:6px" id="weekReview">${row('Changed', r.changed)}${row('Helped', r.helped)}${row('Not sure', r.uncertain)}${row('Next', r.next)}</div>${fourWeeks(S)}${r.hold ? '' : suggestHTML(S) + tryThis(S)}`;
}
function toldHTML(S) {
  const told = (S.firstChoices || []).map((x, i) => ({ ...x, i })).reverse(), on = S.prefs?.remember === true;
  if (!told.length && !S.profile?.quickStart) return '';
  return `<span class="eyebrow">What you told QK</span><div class="stack" style="gap:6px" id="qkTold">${told.length ? told.map(x => `<div class="lr-row"><span class="small" style="flex:1">${esc(day(x.at))}: ${esc(INTENT[x.intent] || x.intent)}${x.mins ? `, ${x.mins} minutes` : ''}${x.beforeWork ? ', before work' : ''} <span class="muted">(${x.scope === 'standing' ? 'usually' : 'that day'})</span></span><button type="button" class="linkbtn small" data-qkforget="${x.i}">Forget</button></div>`).join('') : '<p class="muted small" style="margin:0">Nothing saved.</p>'}</div>
    <label class="check small"><input type="checkbox" id="qkRememberLearn" ${on ? 'checked' : ''}> Remember my choices on this phone</label>
    <p class="muted small" style="margin:0">${on ? 'Your choices are kept on this phone only. Forget removes one; turning this off keeps nothing new.' : 'Off: choices last for the session only and nothing new is saved.'}</p>`;
}
function watchHTML(S) {
  const w = care.watching(S, { areaOf: ctx.areaOf }); if (!w.length) return '';
  return `<span class="eyebrow">Keeping an eye on</span><div class="stack" style="gap:6px" id="careWatch">${w.map(x => `<div class="lr-row"><span class="small" style="flex:1">${esc(x.text)}</span>${x.forget ? `<button type="button" class="linkbtn small" data-careforget="${esc(x.id)}">Forget</button>` : ''}</div>`).join('')}</div>
    <p class="muted small" style="margin:0">${care.isOff(S) ? 'Check-ins are off. Turn them on in Make it yours.' : 'One check-in a day at most. Turn off in Make it yours.'}</p>`;
}
export function renderLearn() {
  if (!ctx || !$('#learnCard')) return;
  const S = ctx.S, L = learnedNow(), st = L.stage, names = ctx.names();
  const ins = learn.insights(L, { labels: ctx.faultLabels(), goal: S.profile?.goal });
  const steps = learn.STAGES.map(s => `<span class="lr-step ${s.id === st.id ? 'on' : learn.STAGES.indexOf(s) < learn.STAGES.indexOf(st) ? 'done' : ''}">${esc(s.label)}</span>`).join('');
  const need = st.next ? [st.needSessions ? `${st.needSessions} more workout${st.needSessions === 1 ? '' : 's'}` : '', st.needDays ? `${st.needDays} more day${st.needDays === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ') : '';
  $('#learnCard').innerHTML = `<div><span class="eyebrow">Personal to you</span><h2 class="display h2">${esc(st.label)}</h2></div>
    <div class="lr-steps">${steps}</div><div class="bar"><i style="width:${Math.round(st.progress * 100)}%"></i></div>
    <p class="muted small" style="margin:0">${st.id === 'new' ? `The app is learning how you train, eat, sleep and move. First changes come after ${need || 'a few more workouts'}.` : st.id === 'learning' ? `The app is making small changes from what it has seen in ${L.trainDays} workouts. Full changes after ${need || 'a little more data'}.` : `Your plan is now shaped by ${L.trainDays} workouts over ${L.weeks} weeks, and it keeps changing every month.`}</p>
    ${ins.length ? `<div class="stack" style="gap:8px">${ins.map(i => `<div class="lr-row"><span class="lr-tag">${esc(AREA[i.area] || i.area)}</span><span class="small">${esc(i.text)}</span></div>`).join('')}</div>` : ''}${weekHTML(S)}${watchHTML(S)}${toldHTML(S)}${(() => { try { return modelHTML(S); } catch (e) { console.warn('personal model', e); return ''; } })()}`;

  try { if (lifelog.keep(S, { names, goal: S.profile?.goal }).length) ctx.persist(); } catch {}
  const story = lifelog.story(S, { names }), keepGoing = lifelog.consistency(S, { names }), todo = learn.toImprove(L, { labels: ctx.faultLabels(), goal: S.profile?.goal });
  const el = $('#lifeCard');
  if (!story.since) { el.innerHTML = `<div><span class="eyebrow">Your journey</span><h2 class="display h2">Starts with your first workout</h2></div><p class="muted small" style="margin:0">Everything you do is kept here: where you started, every win, and what to work on next.</p>`; return; }
  const wm = story.months.filter(m => m.w != null), wins = showAll ? story.wins : story.wins.slice(0, 5);
  const chart = wm.length >= 2 && ctx.lineChart ? `<span class="eyebrow">Body weight, month by month</span>${ctx.lineChart(wm.map(m => m.w), { min: Math.floor(Math.min(...wm.map(m => m.w)) - 1), max: Math.ceil(Math.max(...wm.map(m => m.w)) + 1), suffix: ' kg', labels: wm.map(m => monthName(m.m)) })}` : '';
  const bars = story.months.length >= 2 ? `<span class="eyebrow">Training days each month</span><div class="lf-bars">${story.months.slice(-24).map(m => `<span title="${esc(monthName(m.m))}: ${m.days}"><i style="height:${Math.max(4, Math.min(100, m.days / 20 * 100))}%"></i><small>${esc(monthName(m.m).slice(0, 3))}</small></span>`).join('')}</div>` : '';
  el.innerHTML = `<div><span class="eyebrow">Your journey</span><h2 class="display h2">Since ${esc(day(story.since))}</h2></div>
    <div class="lf-tiles"><div><b class="num">${story.workouts}</b><span>workouts</span></div><div><b class="num">${story.liftedKg >= 1000 ? Math.round(story.liftedKg / 100) / 10 + ' t' : story.liftedKg + ' kg'}</b><span>lifted</span></div><div><b class="num">${story.wins.length}</b><span>wins</span></div></div>
    ${story.rows.length ? `<span class="eyebrow">Where you started → where you are</span><div class="stack" style="gap:6px">${story.rows.map(r => `<div class="lf-row"><span>${esc(r.label)}</span><span class="data"><span class="muted">${esc(r.from)}</span> → <b class="${r.better === true ? 'up' : r.better === false ? 'down' : ''}">${esc(r.to)}</b></span></div>`).join('')}</div>` : '<p class="muted small" style="margin:0">Your start is saved. Comparisons appear once there is a second reading.</p>'}
    ${chart}${bars}
    ${keepGoing.length ? `<span class="eyebrow">Why keeping going matters, from your own numbers</span><div class="stack" style="gap:8px">${keepGoing.map(k => `<div class="lr-row"><span class="lr-tag">${esc(AREA[k.area] || k.area)}</span><span class="small">${esc(k.text)}</span></div>`).join('')}</div>` : ''}
    ${wins.length ? `<span class="eyebrow">Your wins</span><div class="stack" style="gap:6px" id="lifeWins">${wins.map(w => `<div class="lf-win"><span>${KIND[w.kind] || '✓'}</span><span class="small"><b>${esc(w.text)}</b><br><span class="muted">${esc(day(w.at))}</span></span></div>`).join('')}</div>${story.wins.length > 5 ? `<button type="button" class="linkbtn" id="lifeMore">${showAll ? 'Show fewer' : `Show all ${story.wins.length} wins`}</button>` : ''}` : ''}
    ${todo.length ? `<span class="eyebrow">To work on next</span><ul class="small lf-todo">${todo.slice(0, 4).map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`;
}

// The four-week look back (js/weekreview.js monthReview): confirmed sessions only; days with no record stay unknown.
function fourWeeks(S) {
  let m; try { const pd = plannedDays(S.plan, S.profile?.startedAt, Date.now()); if (!pd.length) return ''; m = monthReview(S, pd); } catch (e) { console.warn('four weeks', e); return ''; }
  return `<details class="note" id="fourWeeks" style="margin-top:8px"><summary>Last four weeks</summary><p style="margin:6px 0 0">${esc(m.text)}</p><p class="muted" style="margin:4px 0 0;font-size:.85em">Counted against the training days set now. Only sessions logged or confirmed by you count.</p></details>`;
}

// "Try this for me": one everyday-timing trial at a time, folded. Never a health or treatment change.
function tryThis(S) {
  if (!(S.plan?.days || []).length) return '';
  const e = S.experiment, r = e ? EXP.result(S) : null, cur = EXP.leadNow(S);
  const btn = (v, t) => `<button type="button" class="linkbtn small" data-exp="${v}">${esc(t)}</button>`;
  let body;
  if (!e || e.status === 'declined' || e.status === 'kept') body = `<p class="small" style="margin:6px 0 0">Your training reminder comes ${cur} minutes before. Try a different time for three weeks and compare with the three weeks before?</p><p style="margin:4px 0 0">${EXP.LEADS.filter(l => l !== cur).map(l => btn(l, `${l} min before`)).join(' · ')}</p>`;
  else body = `<p class="small" style="margin:6px 0 0">${esc(r.text)}</p><p class="muted small" style="margin:4px 0 0">${esc(`Trial ${e.trialFrom} to ${e.trialTo}.${r.verdict === 'running' ? ' No result until it ends.' : ''} Days you cancel or move are left out; days with no record stay unknown.`)}</p><p style="margin:4px 0 0">${e.status === 'running' && r.verdict === 'running' ? btn('stop', 'Stop the trial') : `${r.verdict === 'better' ? btn('keep', `Keep ${e.trialLead} min`) + ' · ' : ''}${btn('decline', 'No thanks')} · ${btn('reset', 'Forget it')}`}</p>`;
  return `<details class="note" id="tryThis" style="margin-top:8px"${e?.status === 'running' ? ' open' : ''}><summary>Try this for me</summary>${body}</details>`;
}

