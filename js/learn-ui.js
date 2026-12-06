// Progress screen: "What QK has learned about you" and "Your journey" (the lifelong record).
// Logic lives in js/learn.js and js/lifelog.js; this file only draws.
import * as learn from './learn.js';
import * as lifelog from './lifelog.js';
import * as care from './care.js';

let ctx = null, showAll = false;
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
  // "Forget this": something they mentioned in chat that QK was going to ask about.
  document.addEventListener('click', e => { const b = e.target.closest('[data-careforget]'); if (!b) return; care.forget(ctx.S, b.dataset.careforget); ctx.persist(); renderLearn(); });
}
/** What QK has learned, for other parts of the app (today's workout, Muhammad). */
export const learnedNow = () => learn.learned(ctx.S, { targets: ctx.targets?.() || null });

/** What QK is keeping an eye on (js/care.js watching), with Forget on things said in chat. */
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
    ${ins.length ? `<div class="stack" style="gap:8px">${ins.map(i => `<div class="lr-row"><span class="lr-tag">${esc(AREA[i.area] || i.area)}</span><span class="small">${esc(i.text)}</span></div>`).join('')}</div>` : ''}${watchHTML(S)}`;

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
