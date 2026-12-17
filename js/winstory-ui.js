// On screen: the month's story at the top of the monthly report, and "See my wins" inside Home's existing score card
// (Connected coaching brief §4–§5, 17 Dec 2026). No new tab, dashboard or questionnaire. Logic: js/winstory.js and
// js/acts.js; this file only draws and handles taps. Private by default: nothing here is shared or sent anywhere.
import * as A from './acts.js';
import { dayWins } from './wins.js';
import { keyOf, addDays } from './evidence.js';
import { MONTHS } from './winstory.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nice = key => { const [, m, d] = key.split('-').map(Number); return `${d} ${MONTHS[m - 1].slice(0, 3)}`; };
const dayName = (key, today) => (key === today ? 'Today' : key === addDays(today, -1) ? 'Yesterday' : new Date(key + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }));
const AREA = { training: 'Training', adapt: 'Training', rehab: 'Rehab', best: 'Training', nutrition: 'Food', activity: 'Activity', sleep: 'Sleep', recovery: 'Recovery', mind: 'Mind', fitness: 'Fitness', return: 'Back again' };

/** The month's first screen: headline, ≤3 wins, one small bar chart with the numbers as text, one next focus. */
export function storyHTML(st) {
  if (!st || st.empty) return '';
  const max = Math.max(1, ...(st.chart?.bars || []).map(b => b.count));
  const chart = st.chart ? `<figure class="ws-chart" aria-label="${esc(st.chart.title)}: ${esc(st.chart.alt)}">
      <figcaption class="small muted">${esc(st.chart.title)}</figcaption>
      <div class="ws-bars" aria-hidden="true">${st.chart.bars.map(b => `<div class="ws-bar"><span class="ws-fill" style="height:${Math.round(b.count / max * 100)}%"></span><b class="small">${b.count}</b><span class="small muted">${esc(b.label.replace('w/c ', ''))}</span></div>`).join('')}</div>
      <p class="sr-only">${esc(st.chart.alt)}</p></figure>` : '';
  const d = st.details;
  return `<section class="card stack ws-story" id="wsStory" aria-labelledby="wsHead">
    <span class="eyebrow">${esc(st.title)}${st.preview ? ' · so far' : ''}</span>
    <h3 id="wsHead" style="margin:0">${esc(st.headline)}</h3>
    ${st.sinceJoined ? `<p class="small muted" style="margin:0">${esc(st.sinceJoined)} to ${esc(nice(d.to))}.</p>` : ''}
    ${st.preview ? '<p class="small muted" style="margin:0">The month isn\'t finished: this is a preview and it will change.</p>' : ''}
    <ul class="ws-wins">${st.wins.map(w => `<li>${esc(w.text)}</li>`).join('')}</ul>
    ${chart}
    ${st.next ? `<p style="margin:0"><span class="eyebrow">${esc(st.next.label || 'Next month')}</span> ${esc(st.next.text)}</p>
      <div class="btn-row"><button type="button" class="cta" data-ws="keep:${st.next.perWeek}">Keep this goal</button><button type="button" class="ghost" data-ws="adjust">Adjust</button></div>
      <div class="ws-adjust" hidden><label class="small">Walks a week <select data-ws-goal>${[1, 2, 3, 4, 5, 6, 7].map(n => `<option value="${n}"${n === st.next.perWeek ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>` : ''}
    <details class="ws-details"><summary>View details</summary>
      <p class="small">Counted from ${esc(nice(d.from))} to ${esc(nice(d.to))}: ${d.recordedDays} of ${d.eligibleDays} days had a walk or step record.</p>
      ${d.walks.length ? `<ul class="small ws-dates">${d.walks.map(w => `<li>${esc(nice(w.date))} · ${w.mins} min${w.afterDinner ? ' · after dinner' : ''} · ${esc(w.devices.join(' and '))}${w.edited ? ' · corrected by you' : ''}</li>`).join('')}</ul>` : ''}
      <p class="small muted">${esc(d.provenance)}</p></details>
  </section>`;
}

/**
 * "See my wins" inside the Home card: the last 7 days grouped by day and area, quietly (no pop-ups, no red, no
 * streaks), plus this week's walks with Edit, a small "Log a walk" form and the optional walk goal.
 */
export function winsHistoryHTML(S, { uid = 'local', now = Date.now(), tz, exName } = {}) {
  const today = keyOf(now, tz), rows = [];
  for (let i = 0; i < 7; i++) {
    const key = addDays(today, -i);
    let ws = []; try { ws = dayWins(S, { uid, now, key, tz, exName }); } catch { ws = []; }
    if (!ws.length) continue;
    const by = {}; for (const w of ws) (by[AREA[w.cat] || 'Other'] ||= []).push(w);
    rows.push(`<div class="ws-day"><b class="small">${esc(dayName(key, today))}</b>${Object.entries(by).map(([area, xs]) => `<div class="small"><span class="muted">${esc(area)}</span> · ${xs.map(x => esc(x.title)).join(' · ')}</div>`).join('')}</div>`);
  }
  const habit = A.habitOf(S), weekWalks = A.walks(S, { uid, now, tz }).filter(w => w.localDate >= addDays(today, -13));
  const walkRows = weekWalks.slice(-8).reverse().map(w => `<li class="ws-walk" data-wid="${esc(w.id)}"><span class="small">${esc(dayName(w.localDate, today))} · ${w.mins} min${w.afterMeal ? ' · after dinner' : ''} <span class="muted">(${esc(A.provenanceText(w))})</span></span>
      <span class="ws-walk-btns"><label class="small sr-only" for="wd-${esc(w.id)}">Date</label><input type="date" class="ws-date" id="wd-${esc(w.id)}" data-ws-date="${esc(w.id)}" value="${w.localDate}" max="${today}" aria-label="Change the date of this walk"><button type="button" class="linkbtn small" data-ws="del:${esc(w.id)}" aria-label="Delete this walk">Delete</button></span></li>`).join('');
  return `<div class="ws-history" id="wsHistory">
    ${rows.length ? `<span class="eyebrow">My wins · last 7 days</span>${rows.join('')}` : '<p class="small muted" style="margin:0">Ready for one small step? Your wins will collect here.</p>'}
    <span class="eyebrow">Walks</span>
    ${walkRows ? `<ul class="ws-walks">${walkRows}</ul>` : '<p class="small muted" style="margin:0">No walks recorded in the last two weeks.</p>'}
    <form class="ws-log row" data-ws-form>
      <label class="small">Walk at <input type="time" name="time" required value="${new Date(now).toTimeString().slice(0, 5)}"></label>
      <label class="small">Minutes <input type="number" name="mins" min="${A.WALK_MIN}" max="${A.WALK_MAX}" required value="10" inputmode="numeric" style="width:5em"></label>
      <button type="submit" class="ghost">Log a walk</button></form>
    <label class="small">Weekly walk goal <select data-ws-goal-home><option value="0"${habit ? '' : ' selected'}>No goal</option>${[1, 2, 3, 4, 5, 6, 7].map(n => `<option value="${n}"${habit?.perWeek === n ? ' selected' : ''}>${n} a week</option>`).join('')}</select></label>
    <label class="check small"><input type="checkbox" data-ws-after ${habit ? (habit.after === 'Dinner' ? 'checked' : '') : 'checked'}> After dinner (counted only when dinner is logged before the walk)</label>
  </div>`;
}

/**
 * Taps inside the history and the story. ctx: { S, persist, rerender, toast, now, tz, uid }. Returns true when handled.
 */
export function handleWinsEvent(e, ctx) {
  const S = ctx.S(), now = Date.now(), tz = ctx.tz, uid = ctx.uid;
  const find = id => A.walks(S, { uid, now, tz }).find(w => w.id === id);
  if (e.type === 'submit' && e.target.matches?.('[data-ws-form]')) {
    e.preventDefault();
    const f = e.target, [h, m] = String(f.time.value || '').split(':').map(Number), mins = +f.mins.value;
    const d = new Date(now); d.setHours(h, m, 0, 0);
    let start = d.getTime(); if (start > now) start -= 864e5; // a time later than now today means last night
    const w = A.logWalk(S, { start, mins, tz, now });
    if (!w) { ctx.toast('That doesn\'t look like a walk: check the time and minutes.'); return true; }
    ctx.persist(); ctx.toast(`Walk logged: ${w.mins} minutes.`); ctx.rerender(); return true;
  }
  if (e.type === 'change') {
    const t = e.target;
    if (t.matches?.('[data-ws-date]')) { const w = find(t.dataset.wsDate); if (w && A.editWalk(S, w, { date: t.value }, now)) { ctx.persist(); ctx.toast(`Walk moved to ${nice(t.value)}.`); ctx.rerender(); } else ctx.toast('A walk can\'t be moved to the future.'); return true; }
    if (t.matches?.('[data-ws-goal-home],[data-ws-after]')) {
      const box = t.closest('.ws-history'), n = +box.querySelector('[data-ws-goal-home]').value, after = box.querySelector('[data-ws-after]').checked ? 'Dinner' : null;
      A.setHabit(S, { perWeek: n, after, now }); ctx.persist(); ctx.toast(n ? `Goal: ${n} walk${n === 1 ? '' : 's'} a week${after ? ' after dinner' : ''}.` : 'Walk goal removed.'); ctx.rerender(); return true;
    }
    if (t.matches?.('[data-ws-goal]')) { const h = A.habitOf(S); A.setHabit(S, { perWeek: +t.value, after: h?.after ?? 'Dinner', now }); ctx.persist(); ctx.toast(`Goal: ${t.value} a week.`); return true; }
    return false;
  }
  const b = e.target.closest?.('[data-ws]'); if (!b) return false;
  const [act, arg] = b.dataset.ws.split(/:(.*)/s);
  if (act === 'del') { const w = find(arg); if (w && confirm('Delete this walk? It won\'t come back if your watch sends it again.')) { A.editWalk(S, w, { deleted: true }, now); ctx.persist(); ctx.toast('Walk deleted.'); ctx.rerender(); } return true; }
  if (act === 'keep') { const h = A.habitOf(S); A.setHabit(S, { perWeek: +arg, after: h?.after ?? 'Dinner', now }); ctx.persist(); ctx.toast('Goal kept for next month.'); return true; }
  if (act === 'adjust') { const box = b.closest('.ws-story')?.querySelector('.ws-adjust'); if (box) box.hidden = !box.hidden; return true; }
  return false;
}
