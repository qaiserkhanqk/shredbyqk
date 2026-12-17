// Month and year picker for the day calendars on Training and Food (QK, 2026-12-05: "if I want to go to 3 months back,
// I can't swipe it… it should have that yearly calendar as well"). The day strips stay as they are; tapping the month
// title opens this: a month grid with ‹ › to change month, the year to see 12 small months, then any day.
// Pure: returns HTML and the next state; the caller puts it in a sheet and handles the picked day. Tested by tests/calpick.test.mjs.
const pad = n => String(n).padStart(2, '0');
export const keyOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Days of one month for a Monday-first grid: nulls before the 1st, then { key, day }. */
export function monthDays(y, m) {
  const lead = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
  return [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => ({ key: keyOf(y, m, i + 1), day: i + 1 }))];
}
/** A start state: the month of `key` (or today), month view. */
export const start = (key, now = Date.now()) => { const d = key ? new Date(key + 'T12:00') : new Date(now); return { view: 'month', y: d.getFullYear(), m: d.getMonth() }; };

/**
 * The picker's HTML. opts: { sel, today, marks (Set of day keys, e.g. trained days), max (last pickable key),
 * min (first pickable key), markLabel (what a mark means, for screen readers) }.
 */
export function render(state, { sel = '', today = '', marks = new Set(), max = '9999-12-31', min = '0000-01-01', markLabel = 'logged' } = {}) {
  const ok = k => k >= min && k <= max;
  if (state.view === 'year') {
    const months = MONTHS.map((name, m) => {
      const cells = monthDays(state.y, m).map(c => c ? `<i class="${marks.has(c.key) ? 'on' : ''}${c.key === today ? ' now' : ''}"></i>` : '<i class="pad"></i>').join('');
      const has = monthDays(state.y, m).filter(c => c && marks.has(c.key)).length;
      const can = keyOf(state.y, m, new Date(state.y, m + 1, 0).getDate()) >= min && keyOf(state.y, m, 1) <= max;
      return `<button type="button" class="cp-mini" data-cpmonth="${state.y}-${m}" ${can ? '' : 'disabled'} aria-label="${name} ${state.y}${has ? `, ${has} day${has === 1 ? '' : 's'} ${esc(markLabel)}` : ''}"><b>${name.slice(0, 3)}</b><span class="cp-dots">${cells}</span></button>`;
    }).join('');
    return `<div class="cp" data-cpview-now="year"><div class="cp-nav"><button type="button" class="linkbtn" data-cpnav="-1" aria-label="Previous year">‹</button><b>${state.y}</b><button type="button" class="linkbtn" data-cpnav="1" aria-label="Next year">›</button></div>
      <div class="cp-year">${months}</div></div>`;
  }
  const head = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<span class="cp-h">${d}</span>`).join('');
  const days = monthDays(state.y, state.m).map(c => c
    ? `<button type="button" class="cp-d${marks.has(c.key) ? ' on' : ''}${c.key === today ? ' now' : ''}${c.key === sel ? ' sel' : ''}" data-cpday="${c.key}" ${ok(c.key) ? '' : 'disabled'} aria-label="${c.day} ${MONTHS[state.m]}${marks.has(c.key) ? `, ${esc(markLabel)}` : ''}">${c.day}</button>`
    : '<span></span>').join('');
  return `<div class="cp" data-cpview-now="month"><div class="cp-nav"><button type="button" class="linkbtn" data-cpnav="-1" aria-label="Previous month">‹</button>
      <button type="button" class="linkbtn cp-title" data-cpview="year" aria-label="Show the whole year">${MONTHS[state.m]} ${state.y} ▾</button>
      <button type="button" class="linkbtn" data-cpnav="1" aria-label="Next month">›</button></div>
    <div class="cp-grid">${head}${days}</div>${today ? `<button type="button" class="linkbtn cp-today" data-cpday="${today}">Today</button>` : ''}</div>`;
}

/** A tap inside the picker: { state } to redraw, { pick: key } for a day, or null when the tap was not on the picker. */
export function tap(state, el) {
  const b = el?.closest?.('[data-cpnav],[data-cpview],[data-cpmonth],[data-cpday]'); if (!b || b.disabled) return null;
  if (b.dataset.cpday) return { pick: b.dataset.cpday };
  if (b.dataset.cpview) return { state: { ...state, view: b.dataset.cpview } };
  if (b.dataset.cpmonth) { const [y, m] = b.dataset.cpmonth.split('-').map(Number); return { state: { view: 'month', y, m } }; }
  const step = +b.dataset.cpnav;
  if (state.view === 'year') return { state: { ...state, y: state.y + step } };
  const d = new Date(state.y, state.m + step, 1); return { state: { ...state, y: d.getFullYear(), m: d.getMonth() } };
}
/** Whole days from `key` back to today: 0 today, 1 yesterday, −1 tomorrow (the Food tab's viewDays). */
export const daysAgo = (key, now = Date.now()) => { const a = new Date(now); a.setHours(12, 0, 0, 0); return Math.round((a - new Date(key + 'T12:00')) / 864e5); };
