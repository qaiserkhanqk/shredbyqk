// The one morning flow on screen (23 Dec 2026). After Home's one tap ("How do you feel today?"), the same card asks
// what is still open today: mood and, on a period day, flow and pain. One tap each, saved at once, no extra screen.
// Rules: js/morning-flow.js. Every answer is saved by its own module into the store it always used:
//   mood        → the app-wide [data-mood] handler (js/moodui.js → S.moodLog)
//   flow, pain  → js/cycle/ui.js morningLog (the encrypted Cycle log, today's entry)
// The body answer itself is Home's own buttons (js/app.js setTodayFeel → S.readiness). No new store, and no new id for
// anything that already exists. Nothing here changes the plan: a poor answer is still only Home's offer.
import * as MF from './morning-flow.js';
import * as MD from './mood.js';
import { skippedToday } from './moodui.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = id => document.getElementById(id);
const HC_HIDE = 'qk_cycle_home_discreet';
let A = null, period = null, periodDay = null, loading = null;
/** api: { S(), dayKey(t), feelToday(), cycle(): Promise<js/cycle/ui.js> | null, changed(): redraw Home after a period answer } */
export function initMorningFlow(api) {
  A = api;
  document.addEventListener('click', e => {
    const box = e.target.closest('#morningRest');
    if (e.target.closest('#morningMore')) { clearShown(); return void render({ reload: true }); }
    if (!box) return;
    const c = e.target.closest('[data-mfcy]');
    if (c) { const [k, v] = c.dataset.mfcy.split(':'); return void savePeriod(k, v); }
    if (e.target.closest('#mfLater')) { markShown(A.dayKey(Date.now())); return void render(); }
    if (e.target.closest('[data-mood]')) setTimeout(() => render(), 0); // js/moodui.js has saved it; show the next row
  });
}
const discreet = () => { try { return localStorage.getItem(HC_HIDE) === '1'; } catch { return false; } };
const shownDay = () => { try { return localStorage.getItem(MF.SHOWN_KEY); } catch { return null; } };
const markShown = day => { try { localStorage.setItem(MF.SHOWN_KEY, day); } catch { /* storage blocked: the rows stay on Home today */ } };
const clearShown = () => { try { localStorage.removeItem(MF.SHOWN_KEY); } catch { /* blocked */ } };
function loadPeriod() {
  const day = A.dayKey(Date.now());
  return (loading ||= (async () => {
    let x = null; try { const m = await A.cycle?.(); x = m ? await m.morningInfo() : null; } catch { x = null; }
    period = x; periodDay = day; loading = null;
  })());
}
function state() {
  const S = A.S(), now = Date.now();
  const mood = MD.todayEntry(S.moodLog, now), feel = A.feelToday();
  // Home's own mood card (evening, or Mind's) may be on screen already: the same question is not drawn twice.
  const moodCardUp = !!document.querySelector('#moodHome .mood-faces')?.getClientRects().length;
  const rs = MF.rows({ feel, mood: mood || moodCardUp, period, discreet: discreet() });
  return { now, mood, feel, rs, moodSkipped: skippedToday(S, now), day: A.dayKey(now) };
}
async function savePeriod(k, v) {
  if (!period || !['flow', 'pain'].includes(k)) return;
  const next = period[k] === v ? null : v; // a second tap on the same answer clears it, as "Not logged" does in the Log card
  let ok = false; try { ok = await (await A.cycle()).morningLog({ [k]: next }); } catch { ok = false; }
  if (ok) { period = { ...period, [k]: next }; A.changed?.(); }
  render();
}

const chips = (k, opts, cur, label) => `<div class="mf-row" id="mf${k === 'flow' ? 'Flow' : 'Pain'}Row"><span class="mf-q">${esc(label)}</span><div class="mood-energy" role="group" aria-label="${esc(label)} today">${opts.map(([v, l]) =>
  `<button type="button" class="mood-chip${cur === v ? ' on' : ''}" data-mfcy="${k}:${esc(v)}" aria-pressed="${cur === v}">${esc(l)}</button>`).join('')}</div></div>`;
function html(st) {
  const open = new Set(MF.left(st.rs)), n = [...open].filter(id => id !== 'feel' && !(id === 'mood' && st.moodSkipped)).length;
  return `<span class="eyebrow" id="mfHead">Also today · ${n} quick tap${n === 1 ? '' : 's'}</span>
    ${open.has('mood') && !st.moodSkipped ? `<div class="mf-row" id="mfMoodRow"><span class="mf-q">Mood</span><div class="mood-faces" role="group" aria-label="How is your mood today?">${MD.MOODS.map(m =>
      `<button type="button" class="mood-face" data-mood="set:${m.v}" id="mfFace${m.v}"><span aria-hidden="true">${m.face}</span><span>${esc(m.word)}</span></button>`).join('')}</div></div>` : ''}
    ${open.has('flow') ? chips('flow', period.flowOptions, period.flow, 'Period flow') : ''}
    ${open.has('pain') ? chips('pain', period.painOptions, period.pain, 'Period pain') : ''}
    <button class="linkbtn" type="button" id="mfLater">Not now</button>`;
}

/** Draws the rows inside Home's check-in card, or the one-line link when she put them away today. Safe before init. */
export function render({ reload = false } = {}) {
  const box = $('morningRest'), link = $('morningMore'); if (!box || !A) return;
  const day = A.dayKey(Date.now());
  if (reload || periodDay !== day) { loadPeriod().then(() => draw(box, link)).catch(() => {}); if (periodDay !== day) return; }
  draw(box, link);
}
function draw(box, link) {
  const st = state(), label = st.feel ? MF.moreLabel(st.rs, { moodSkipped: st.moodSkipped }) : '';
  const show = !!st.feel && MF.autoOpen({ rows: st.rs, shownDay: shownDay(), day: st.day, moodSkipped: st.moodSkipped });
  box.hidden = !show; box.innerHTML = show ? html(st) : '';
  if (link) { link.hidden = show || !label; link.textContent = label; }
}
