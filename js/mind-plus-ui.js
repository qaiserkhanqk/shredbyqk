// Mind, Mental Health part: the welcome-back card, "Your week" with the mood history, and the wind-down routine.
// 22 Dec 2026 (five-star, Mind). Logic: js/mind-return.js, js/mind-week.js, js/mind-winddown.js. This file only draws.
// Where it sits (index.html): #mindBack is between "What would help right now?" and the mood check-in; #mindPlus is
// under "Recent changes". Help now stays the first button on Mind, above both, and nothing here covers or delays it.
// The welcome-back card is not drawn while the low-mood care card is up (js/mind-return.js).
// No filled button is drawn here: the one filled button in this view belongs to the screen's own cards.
// Saved: S.mindPlus only (wind-down ticks, and which welcome-back was put away). It stays on the phone: the sync does
// not read it (tests/privacy-payloads.test.mjs), the backup file holds it and "Delete all my data" removes it with the
// rest of S (js/owner.js PERSONAL).
import * as WK from './mind-week.js';
import * as WD from './mind-winddown.js';
import * as RT from './mind-return.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let ctx = null; // { S, persist, toast, go, startCalm, save, refresh }
let offset = 0; // which week is showing: 0 = this week
let confirmDay = null; // the day whose note is one tap from being removed
const openFolds = new Set(); // folds the person opened: they stay open across redraws and across weeks

export function initMindPlus(c) {
  ctx = c;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mp]'); if (!b || !ctx) return;
    const [act, arg] = b.dataset.mp.split(':'), S = ctx.S, now = Date.now();
    if (act === 'week') { offset = Math.max(0, Math.min(WK.oldestOffset(S.moodLog, now), offset + (arg === 'earlier' ? 1 : -1))); confirmDay = null; }
    else if (act === 'askdel') confirmDay = arg;
    else if (act === 'keep') confirmDay = null;
    else if (act === 'del') { S.moodLog = WK.removeNote(S.moodLog, arg); confirmDay = null; ctx.persist(); ctx.toast('Note removed. The check-in itself is kept.'); ctx.refresh?.(); }
    else if (act === 'save') {
      const csv = arg === 'csv';
      Promise.resolve(ctx.save(WK.exportName(csv ? 'csv' : 'txt', now), csv ? WK.exportCsv(S) : WK.exportText(S, now), csv ? 'text/csv' : 'text/plain')).catch(() => ctx.toast('The file could not be saved on this phone.'));
      return;
    }
    else if (act === 'windopen') { if (arg === 'breathe') ctx.startCalm({ minutes: WD.WIND.breatheMin, goal: 'sleep' }); return; }
    else if (act === 'back') { S.mindPlus = RT.dismiss(S.mindPlus, S, now); ctx.persist(); if (arg === 'breathe') { renderMindPlus(); return ctx.startCalm({ minutes: 2 }); } }
    else return;
    renderMindPlus();
  });
  // "toggle" does not bubble, so it is caught on the way down. A fold removed by a redraw fires nothing.
  document.addEventListener('toggle', e => { const d = e.target; if (!d?.id || !d.closest?.('#mindPlus')) return; d.open ? openFolds.add(d.id) : openFolds.delete(d.id); }, true);
  document.addEventListener('change', e => {
    const c = e.target.closest?.('[data-mpwind]'); if (!c || !ctx) return;
    ctx.S.mindPlus = WD.tick(ctx.S.mindPlus, c.dataset.mpwind, c.checked, Date.now()); ctx.persist();
    const t = WD.tonight(ctx.S.mindPlus, Date.now());
    if (c.checked && t.done) ctx.toast('That is tonight\'s wind-down. Sleep well.');
    renderMindPlus({ keepOpen: true });
  });
}

function backHTML(r) {
  return `<div class="card stack mp-back" id="mpBack" role="region" aria-label="Welcome back">
    <b>${esc(r.title)}</b>
    <p class="small" style="margin:0">${esc(r.body)}</p>
    <div class="btn-row"><button type="button" class="ghost" data-mp="back:breathe" id="mpBackGo">${esc(r.action.label)}</button><button type="button" class="linkbtn mp-tap" data-mp="back:close" id="mpBackClose">${esc(r.close)}</button></div>
  </div>`;
}

function weekHTML(S, now) {
  const any = (S.moodLog || []).length > 0;
  if (!any) return `<div class="card stack" id="mpWeek"><div class="card-head"><b>Your week</b></div>
    <p class="muted small" id="mpWeekEmpty" style="margin:0">Your week, mood chart and patterns show here after your first check-in. One tap on a face is enough.</p></div>`;
  const max = WK.oldestOffset(S.moodLog, now); offset = Math.min(offset, max);
  const w = WK.week(S, offset, now), logged = w.days.filter(d => d.mood != null);
  return `<div class="card stack" id="mpWeek" data-offset="${w.offset}">
    <div class="card-head"><b>Your week</b><span class="muted small" id="mpWeekLabel">${esc(w.label)}</span></div>
    <div class="mp-days" role="img" aria-label="${esc(w.days.map(d => `${d.name}: ${d.word || (d.future ? 'not yet' : 'no check-in')}`).join(', '))}">${w.days.map(d =>
      `<span class="mp-day${d.mood ? ' on' : ''}${d.future ? ' later' : ''}"><span class="mp-dl">${d.letter}</span><span class="mp-df" aria-hidden="true">${d.face || '·'}</span></span>`).join('')}</div>
    <div class="stack" id="mpWeekLines" style="gap:4px">${w.lines.map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}</div>
    ${max ? `<div class="mp-nav"><button type="button" class="ghost" data-mp="week:earlier" id="mpEarlier" ${offset >= max ? 'disabled' : ''}>‹ Earlier</button><button type="button" class="ghost" data-mp="week:later" id="mpLater" ${offset <= 0 ? 'disabled' : ''}>Later ›</button></div>` : ''}
    ${logged.length ? `<details class="mp-fold" id="mpDaysFold"><summary>Day by day</summary><div class="stack" style="gap:10px;margin-top:8px">${logged.map(d => `<div class="mp-row" data-day="${d.day}">
        <span class="small"><b>${esc(d.label)}</b> · ${esc(d.word)}${d.energyWord ? ` · energy ${esc(d.energyWord.toLowerCase())}` : ''}</span>
        ${d.note ? `<span class="small mp-note">${esc(d.note)}</span>${confirmDay === d.day
          ? `<span class="btn-row"><button type="button" class="ghost" data-mp="del:${d.day}">Remove this note</button><button type="button" class="linkbtn mp-tap" data-mp="keep">Keep it</button></span>`
          : `<button type="button" class="linkbtn mp-tap" data-mp="askdel:${d.day}">Remove note</button>`}` : ''}</div>`).join('')}</div></details>` : ''}
    <details class="mp-fold" id="mpSaveFold"><summary>Save a copy of my mood log</summary><div class="stack" style="gap:8px;margin-top:8px">
      <p class="muted small" style="margin:0">A file with every check-in and note, saved by you, from this phone. It is not sent anywhere by the app. It holds your notes, so keep it somewhere private.</p>
      <div class="btn-row"><button type="button" class="ghost" data-mp="save:txt" id="mpSaveTxt">Save as text</button><button type="button" class="ghost" data-mp="save:csv" id="mpSaveCsv">Save as a spreadsheet file</button></div></div></details>
    <p class="muted small" style="margin:0">Your own one-tap answers in your own words. Not a test and not an assessment.</p>
  </div>`;
}

function windHTML(S, now, open) {
  const t = WD.tonight(S.mindPlus, now), c = WD.copy(S.mindPlus, now);
  return `<details class="card fold" id="mpWind" ${open ? 'open' : ''}><summary><b>${esc(c.title)}</b> <span class="muted small">${esc(c.sub)}</span></summary>
    <div class="stack" style="margin-top:10px">
      <p class="small" id="mpWindStatus" style="margin:0" role="status">${esc(c.status)}</p>
      ${t.steps.map((s, i) => `<div class="mp-step"><label class="check"><input type="checkbox" data-mpwind="${s.id}" id="mpWind_${s.id}" ${s.done ? 'checked' : ''}> <span><b>${i + 1}. ${esc(s.label)}</b><span class="muted small" style="display:block">${esc(s.hint)}</span></span></label>
        ${s.open === 'breathe' ? `<button type="button" class="ghost" data-mp="windopen:breathe" id="mpWindBreathe">${esc(s.openLabel)}</button>`
          : s.open === 'journal' ? `<button type="button" class="ghost" data-brain="journal" data-jprompt="tomorrow" id="mpWindList">${esc(s.openLabel)}</button>`
          : s.open === 'gratitude' ? `<button type="button" class="ghost" data-brain="gratitude" id="mpWindGood">${esc(s.openLabel)}</button>` : ''}</div>`).join('')}
      <details class="mp-fold" id="mpWindWhy"><summary data-srcs>Why?</summary><p class="muted small" style="margin:8px 0 0">${esc(c.about)}</p></details>
    </div></details>`; // 23 Dec 2026 (ease): the evidence line sits behind "Why?", so the five steps fit one screen
}

/** Draws #mindBack and #mindPlus. Safe to call when either is missing or before init. */
export function renderMindPlus(o = {}) {
  if (!ctx) return;
  const S = ctx.S, now = Date.now(), back = $('#mindBack'), host = $('#mindPlus');
  if (back) { let r = null; try { r = RT.returning(S, now); } catch { r = null; } back.innerHTML = r ? backHTML(r) : ''; back.hidden = !r; }
  if (!host) return;
  for (const d of host.querySelectorAll('details')) if (d.id) d.open ? openFolds.add(d.id) : openFolds.delete(d.id); // what is on screen now wins
  const t = WD.tonight(S.mindPlus, now), first = !host.dataset.drawn;
  // Opens by itself at night, once per app start. Not where a section opens as a full page (js/pages.js): there it covered
  // "I need help now" the moment Mind was opened at night (31 Dec 2026).
  if (o.keepOpen || (first && WD.isNight(now) && !t.done && document.documentElement.dataset.pages !== '1')) openFolds.add('mpWind');
  host.innerHTML = weekHTML(S, now) + windHTML(S, now, openFolds.has('mpWind'));
  host.dataset.drawn = '1';
  for (const id of openFolds) { const d = host.querySelector('#' + id); if (d) d.open = true; }
}
