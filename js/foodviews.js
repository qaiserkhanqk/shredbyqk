// Nutrition in three places, laid out as MacroFactor is (QK, 1 Jan 2027: "make it like MacroFactor"): Today (days, numbers,
// food), Progress (week, burn, weight, habits) and Plan (goal, the week's targets, diet plan, settings). Display only: every
// card keeps its id, its module and its handlers; it is moved, never copied. Adding food is a page of its own, opened from
// the bar above the tabs. Tests that open every section in place (qk_meopen, qk_unfold) keep the one long page.
import { testOpen } from './ux-fold.js';
import { openTo, hooks, isPage } from './pages.js';

/** Which cards sit in which place, in order. A card in none of them (a warning, a page that opens over the screen) always shows. */
export const VIEWS = [
  { id: 'today', label: 'Today', q: ['foodCal', 'foodToday', 'foodAllergy', 'foodOut', 'foodLogPage', 'suppToday', 'foodTips', 'foodExtra'] },
  { id: 'progress', label: 'Progress', q: ['foodGrid', 'foodTrend', 'foodHabits', 'foodWeight', 'foodWeekPage', 'foodMicros'] },
  { id: 'plan', label: 'Plan', q: ['foodGoal', 'foodProgram', 'foodDayNote', 'foodPhase', 'planNow', 'foodPlanCardPage', 'foodIgPage', 'foodEventsPage', 'foodSettings'] },
];
const EXTRA = ['foodDaily', 'foodIdeas', 'foodTags'];
/** After each redraw. A doctor's fluid limit is a safety line, so the water card then stays on the page itself. */
export function extras({ water = '', limit = false } = {}) {
  const row = $('#foodExtra'), daily = $('#foodDaily'); if (!ready || !row || !daily) return;
  const body = row.lastElementChild, out = daily.parentElement !== body;
  if (limit && !out) { daily.dataset.fv = 'today'; row.before(daily); } else if (!limit && out) { delete daily.dataset.fv; body.prepend(daily); }
  row.querySelector('summary > span').textContent = limit ? 'More' : 'Water and more'; $('#foodExtraN').textContent = limit ? '' : water;
  row.hidden = EXTRA.every(id => { const el = doc.getElementById(id); return !el || el.hidden || el.parentElement !== body; });
}
export const viewOf = id => VIEWS.find(v => v.q.includes(id))?.id || null;
const doc = globalThis.document, $ = q => doc.querySelector(q);
let now = 'today', ready = false, draw = () => {};
export const current = () => now;
export const isOn = () => ready;
export function show(id, { top = true } = {}) {
  if (!ready || !VIEWS.some(v => v.id === id)) return; const moved = id !== now; now = id;
  $('#food').dataset.view = id;
  for (const b of doc.querySelectorAll('#foodViews button')) { const on = b.dataset.fview === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  if (moved) { if (top) globalThis.scrollTo?.(0, 0); draw(); }
}
/** The place a card sits in comes forward, so a link from anywhere still lands on it. */
function reveal(el) { const c = el?.closest?.('#food > [data-fv]'); if (c && c.dataset.fv !== now) show(c.dataset.fv, { top: false }); }
/** Open the add page; focus: with the search box ready to type in. */
export function openAdd(focus = false) { const s = $('#foodSearch'); openTo(s); if (focus) s?.focus({ preventScroll: true }); }
/** Food was logged from the add page: back to the day, where it now shows. */
export function closeAdd() { const d = $('#foodAddPage'), box = $('#foodPhotoBox'); if (ready && d?.open && (!box || box.hidden || !box.childElementCount)) { d.open = false; queueMicrotask(() => show('today')); } }

/** o: { redraw, page(open) } */
export function initFoodViews(o = {}) {
  const sec = $('#food'); if (!sec || testOpen()) return; draw = o.redraw || draw;
  const seg = doc.createElement('div'); seg.id = 'foodViews'; seg.className = 'seg fseg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Nutrition');
  seg.innerHTML = VIEWS.map(v => `<button type="button" data-fview="${v.id}">${v.label}</button>`).join('');
  seg.onclick = e => { const b = e.target.closest('[data-fview]'); if (b) show(b.dataset.fview); };
  $('#foodCal').before(seg);
  // Adding food: the same controls, results and photo card, on one page.
  const add = doc.createElement('details'); add.className = 'card fold-more'; add.id = 'foodAddPage'; add.innerHTML = '<summary><span>Add food</span></summary><div class="stack fold-body"></div>';
  sec.append(add); for (const id of ['foodAddBar', 'foodPhotoBox', 'foodQuick', 'foodAdd', 'foodResults']) { const el = doc.getElementById(id); if (el) add.lastElementChild.append(el); }
  { const x = $('#foodEvents'); if (x) { const d = doc.createElement('details'); d.className = 'card fold-more'; d.id = 'foodEventsPage'; d.innerHTML = '<summary><span>Shaadi or dawat</span></summary><div class="stack fold-body"></div>'; x.before(d); d.lastElementChild.append(x); } }
  // 1 Jan 2027: Today keeps the numbers, the diet plan and the supplements; water, quick protein and "Anything different" open from one row.
  const more = doc.createElement('details'); more.className = 'card fold-more'; more.id = 'foodExtra'; more.innerHTML = '<summary><span>Water and more</span><span class="muted small fold-n" id="foodExtraN"></span></summary><div class="stack fold-body"></div>';
  sec.append(more); for (const id of EXTRA) { const el = doc.getElementById(id); if (el) more.lastElementChild.append(el); }
  for (const id of ['foodWeight', 'suppToday']) $('#' + id)?.classList.add('card');
  for (const v of VIEWS) for (const id of v.q) { const el = doc.getElementById(id); if (!el) continue; el.dataset.fv = v.id; sec.append(el); }
  { const x = $('#foodExport'), st = $('#foodSettings > .fold-body'); if (x && st) st.append(x); } // the diary download is a setting
  for (const id of ['goalPage', 'numPage', 'suppPage']) { const el = doc.getElementById(id); if (el) sec.append(el); } // pages that open over any of the three
  for (const id of ['foodMore', 'foodRest']) { const el = doc.getElementById(id); if (el) el.dataset.fv = 'none'; }
  const log = $('#foodLogPage'); // the day's food is the page itself, not a fold
  if (log) { const d = doc.createElement('div'); d.className = 'stack'; d.id = log.id; d.dataset.fv = log.dataset.fv; d.append(...log.querySelector('.fold-body').childNodes); const h = log.querySelector('#foodDayTitle'), n = log.querySelector('#foodLogN'); n.hidden = true; h.classList.add('day-title'); d.prepend(h); d.append(n); log.replaceWith(d); }
  const dock = $('#foodDock'); if (dock) dock.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.dock === 'chat') return $('#askOpen')?.click();
    openAdd(b.dataset.dock === 'search'); if (b.dataset.dock === 'photo') $('#foodPhotoBtn')?.click(); if (b.dataset.dock === 'scan') $('#foodScan')?.click();
  };
  add.addEventListener('toggle', () => o.page?.(add.open)); $('#foodMicros')?.classList.add('fold-more');
  $('#foodSearch')?.addEventListener('input', e => { if (e.target.value && !add.open) openAdd(); }); // a module elsewhere typed for the member
  sec.addEventListener('toggle', e => { if (e.target.open && isPage(e.target)) reveal(e.target); }, true); // pages only: a small fold drawn already open (the weigh-in's week note) used to throw the member onto Progress (1 Jan 2027)
  hooks.to = reveal; hooks.fresh = id => { if (id === 'food') show('today'); };
  ready = true; doc.documentElement.dataset.foodviews = '1'; show('today');
}
