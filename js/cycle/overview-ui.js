// HTML for the three Cycle cards added 22 Dec 2026 (five-star roadmap, docs/roadmap/cycle.md): the month calendar
// (calendar.js), "Your cycles at a glance" (glance.js) and restore from her own export file (restore.js).
// String builders only: no storage, no listeners. js/cycle/ui.js draws them inside #cycleRoot and handles the taps
// (data-act calPrev / calNext / calToday / calDay / calGo / calEdit / tick…, gridSym, #cyGlanceMonths, #cyRestoreFile). Which month, which day
// and which span she is looking at are view state held in ui.js variables: never stored, never sent.
import { monthGrid, dayDetail, monthBounds, monthOf, shiftMonth, WEEKDAYS, LEGEND, BLANK_NOTE, WINDOW_NOTE } from './calendar.js';
import { FERTILE_NOTE, fertileRanges, cycleParts, partToday } from './fertile.js';
import { learnTopics, PARTS } from './learn.js';
import { cycleGlance, symptomHistory, symptomGrid, cycleRows, GLANCE } from './glance.js';
import { ticksNow } from './ticks.js';
import { AHEAD_NOTE } from './ahead.js';
import { isEmptyTracker } from './restore.js';
import { human } from './dates.js';
import { cycleStrip } from './strip.js';
import { testOpen } from '../ux-fold.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The strip in the Today block (js/cycle/strip.js). The same marks as the calendar: filled = a period she logged, dashed =
 *  the estimated window. The days between carry no colour and no word. said: the line above already gives the range. */
export function stripHTML(o, { said = false } = {}) {
  const x = cycleStrip(o); if (!x) return '';
  const range = x.next && (x.next.from === x.next.to ? human(x.next.from) : `${human(x.next.from)} to ${human(x.next.to)}`);
  return `<div class="cy-strip" id="cyStrip" role="img" aria-label="${esc(x.label)}"><span class="cy-strip-now small" style="left:${x.today.at}%;transform:translateX(-${x.today.at}%)">Today</span>
    <div class="cy-strip-line"><i class="cy-strip-last" style="width:${x.last.width}%"></i>${x.next ? `<i class="cy-strip-next" style="left:${x.next.left}%;width:${x.next.width}%"></i>` : ''}<i class="cy-strip-today" style="left:${x.today.at}%"></i></div>
    <div class="cy-strip-names small muted"><span>Last period<br>${esc(human(x.last.from))}</span>${x.next ? `<span>Next, estimated${said ? '' : `<br>${esc(range)}`}</span>` : ''}</div></div>`;
}

const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`; };
/** Month calendar. Marks never rely on colour alone: a period day is filled and its first day carries a bar, spotting
 *  is dotted, an estimated window is a dashed outline, and every day has a spoken label. */
export function calendarHTML(s, today, { ym, pick = null, est = null, ahead = [], lh = false, ticks = null, ask = null, fertile = null } = {}) {
  if (ticks) return tickHTML(s, today, { ym, ticks, ask });
  const b = monthBounds(s, today), month = ym && ym >= b.min && ym <= b.max ? ym : monthOf(today), ranges = fertileRanges(fertile), g = monthGrid(s, month, today, { est, ahead, fertile: ranges });
  const cell = c => `<button type="button" class="cy-cal-day${c.inMonth ? '' : ' cy-cal-out'}${c.today ? ' cy-cal-today' : ''}${c.bleed === 'period' ? ' cy-cal-period' : c.bleed === 'spotting' ? ' cy-cal-spot' : ''}${c.start ? ' cy-cal-start' : ''}${c.window ? ` cy-cal-${c.window === 'next' ? 'win' : 'ahead'}` : ''}${c.fertile ? ` cy-cal-${c.fertile}` : ''}${pick === c.date ? ' cy-cal-pick' : ''}" data-act="calDay" data-date="${c.date}" aria-label="${esc(c.label)}"${pick === c.date ? ' aria-pressed="true"' : ''}>${c.cycleDay ? `<small class="cy-cal-nth" aria-hidden="true">${c.cycleDay}</small>` : ''}<span>${c.day}</span>${c.logged || c.flow ? '<i class="cy-cal-dot" aria-hidden="true"></i>' : ''}</button>`;
  const d = pick ? dayDetail(s, pick, today, { est, ahead, lh, fertile: ranges }) : null;
  const key = (cls, text) => `<span class="cy-cal-key"><i class="cy-cal-day ${cls}" aria-hidden="true"></i>${esc(text)}</span>`;
  return `<div class="card stack" id="cyCalendar"><span class="eyebrow">Calendar</span>
    <div class="cy-cal-head"><button class="ghost" type="button" data-act="calPrev" aria-label="Previous month" ${month <= b.min ? 'disabled' : ''}>‹</button><b id="cyCalLabel" aria-live="polite">${esc(g.label)}</b><button class="ghost" type="button" data-act="calNext" aria-label="Next month" ${month >= b.max ? 'disabled' : ''}>›</button></div>
    ${month !== monthOf(today) ? '<button class="linkbtn" type="button" data-act="calToday">Back to this month</button>' : ''}
    <div class="cy-cal" role="group" aria-label="${esc(g.label)}">${WEEKDAYS.map(w => `<span class="cy-cal-wd" aria-hidden="true">${w}</span>`).join('')}${g.weeks.flat().map(cell).join('')}</div>
    <button class="ghost" type="button" data-act="tickOpen" data-stay="1">Edit period dates</button>
    ${g.seen.size ? `<div class="cy-cal-legend small muted">${[['period', 'cy-cal-period cy-cal-start'], ['spotting', 'cy-cal-spot'], ['logged', ''], ['window', 'cy-cal-win'], ['ahead', 'cy-cal-ahead'], ['likely', 'cy-cal-likely'], ['possible', 'cy-cal-possible']].filter(([k]) => g.seen.has(k)).map(([k, cls]) => (cls ? key(cls, LEGEND[k]) : `<span class="cy-cal-key"><i class="cy-cal-dot" aria-hidden="true"></i>${esc(LEGEND[k])}</span>`)).join('')}</div>` : ''}
    ${g.hasFertile ? `<p class="small" id="cyFertileNote" style="margin:0">${esc(FERTILE_NOTE)}</p>` : ''}${fertileAskHTML(fertile)}
    ${d ? `<div class="stack cy-cal-detail" id="cyCalDay" aria-live="polite"><b>${esc(d.title)}</b>${d.lines.map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}${d.canLog ? `<button class="ghost" type="button" data-act="calEdit" data-date="${d.date}">Log or change this day</button>` : ''}</div>` : '<p class="muted small" style="margin:0">Tap a day to see what you logged.</p>'}
    <details class="cy-cal-more" id="cyCalMore"${testOpen() ? ' open' : ''}><summary class="small">Go to a date${ahead.length ? ', and further ahead' : ''}</summary><div class="cy-cal-jump"><label class="field">Pick a date<input type="date" id="cyCalDate" min="${b.min}-01" max="${monthEnd(b.max)}" value="${pick || ''}"></label><button class="ghost" type="button" data-act="calGo">Show this day</button></div>
    ${ahead.length ? `<div class="stack" id="cyAhead"><b class="small">Further ahead (rough)</b>${ahead.map(w => `<p class="small" style="margin:0">${esc(w.text)}</p>`).join('')}<p class="muted small" style="margin:0">${esc(AHEAD_NOTE)}</p></div>` : ''}</details>
    <p class="muted small" style="margin:0">${esc(BLANK_NOTE)}${est?.rangeStart || ahead.length ? ` ${esc(WINDOW_NOTE)}` : ''}</p></div>`;
}

/** How far back the calendar turns while she is ticking: a year at least, so older periods can be added. A UI choice. */
export const tickBounds = (s, today) => { const b = monthBounds(s, today).min, y = shiftMonth(monthOf(today), -12); return { min: b < y ? b : y, max: monthOf(today) }; };
/** "Edit period dates" (js/cycle/ticks.js): the same month with a circle under each day. Nothing is saved until Save. */
function tickHTML(s, today, { ym, ticks, ask }) {
  const b = tickBounds(s, today), month = ym && ym >= b.min && ym <= b.max ? ym : b.max, g = monthGrid(s, month, today), on = ticksNow(s, ticks, today);
  const cell = c => `<button type="button" class="cy-cal-day cy-tick${c.inMonth ? '' : ' cy-cal-out'}${c.today ? ' cy-cal-today' : ''}" role="checkbox" aria-checked="${on.has(c.date)}" data-act="tickDay" data-date="${c.date}" aria-label="${esc(human(c.date))}${c.today ? ', today' : ''}, period day"${c.future ? ' disabled' : ''}><span>${c.day}</span><i aria-hidden="true"></i></button>`;
  return `<div class="card stack" id="cyCalendar" data-ticking="1"><span class="eyebrow">Tick your period days</span>
    <div class="cy-cal-head"><button class="ghost" type="button" data-act="calPrev" aria-label="Previous month" ${month <= b.min ? 'disabled' : ''}>‹</button><b id="cyCalLabel" aria-live="polite">${esc(g.label)}</b><button class="ghost" type="button" data-act="calNext" aria-label="Next month" ${month >= b.max ? 'disabled' : ''}>›</button></div>
    <div class="cy-cal" role="group" aria-label="${esc(g.label)}">${WEEKDAYS.map(w => `<span class="cy-cal-wd" aria-hidden="true">${w}</span>`).join('')}${g.weeks.flat().map(cell).join('')}</div>
    ${ask ? `<div class="stack cy-cal-detail" id="cyTickAsk" role="alert">${ask.map(j => `<b>${esc(human(j.from))} to ${esc(human(j.to))}: one period?</b>`).join('')}<div class="btn-row"><button class="cta" type="button" data-act="tickSave" data-agreed="1">Yes, save</button><button class="ghost" type="button" data-act="tickBack">No, go back</button></div></div>`
    : '<div class="btn-row"><button class="ghost" type="button" data-act="tickCancel">Cancel</button><button class="cta" type="button" data-act="tickSave">Save</button></div>'}
    <p class="muted small" style="margin:0">${esc(BLANK_NOTE)}</p></div>`;
}

/** One symptom, a row per cycle and a mark per day (glance.js symptomGrid). Three marks that differ in shape, not only in colour. */
export function gridHTML(s, today, key) {
  const g = symptomGrid(s, today, key), head = '<span class="eyebrow">Symptoms by cycle</span>';
  if (!g) return `<div class="card stack" id="cyGrid">${head}<p class="muted small" style="margin:0">Nothing logged yet.</p></div>`;
  const chips = `<div class="chips-wrap" role="group" aria-label="Symptom">${g.options.map(o => `<button type="button" class="mchip${o.key === g.key ? ' on' : ''}" aria-pressed="${o.key === g.key}" data-act="gridSym" data-key="${o.key}">${esc(o.label)}</button>`).join('')}</div>`;
  const row = r => `<span class="small muted">${esc(human(r.start))}</span><span class="cy-grid-days${r.cut ? ' cut' : ''}" style="grid-template-columns:repeat(${g.days}, minmax(0, 1fr))">${r.cells.map(c => `<i class="${c === 'strong' ? 'on' : c === 'logged' ? 'less' : 'blank'}"></i>`).join('')}</span>`;
  const key3 = (cls, t) => `<span class="cy-cal-key"><i class="cy-grid-key ${cls}" aria-hidden="true"></i>${esc(t)}</span>`;
  return `<div class="card stack" id="cyGrid">${head}${chips}
    ${g.enough ? `<div class="cy-grid" role="img" aria-label="${esc(g.spoken)}">${g.rows.map(row).join('')}<span></span><span class="cy-grid-foot small muted"><span>Day 1</span><span>Day ${g.days}</span></span></div>
    <div class="cy-cal-legend small muted">${key3('on', g.what.replace(/^./, x => x.toUpperCase()))}${key3('less', 'Logged, less than that')}${key3('blank', 'Not logged')}</div>`
    : '<p class="muted small" style="margin:0" id="cyGridFew">Shows once you have logged this in 2 cycles.</p>'}</div>`;
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const ROWS = 8; // a UI choice: what fits a phone without scrolling far
/** Her cycles, a row of dots each (glance.js cycleRows). The marks differ in shape as well as colour, with a word for each. */
export function cyclesHTML(s, today, fertile = null) {
  const all = cycleRows(s, today, { count: Infinity, fertile: fertileRanges(fertile) }), rows = all.slice(0, ROWS), left = all.length - rows.length, head = '<span class="eyebrow">Your cycles</span>';
  if (!rows.length) return `<div class="card stack" id="cyCycles">${head}<p class="muted small" style="margin:0">${s.periods.length ? 'No cycle to show right now. Your dates are kept.' : 'Nothing logged yet.'}</p></div>`;
  const key = (cls, t) => `<span class="cy-cal-key"><i class="cy-dot ${cls}" aria-hidden="true"></i>${t}</span>`;
  return `<div class="card stack" id="cyCycles">${head}<div class="cy-cycles" role="list">${rows.map(r => `<div role="listitem" class="cy-cyc${r.cut ? ' cut' : ''}"><span class="small"><b>${esc(r.text)}</b><span class="muted">${esc(human(r.start))}</span></span><span class="cy-dots" role="img" aria-label="${esc(`${plural(r.periodDays, 'period day')} logged${r.cells.includes('fertile') ? '. Fertile days, estimated, are marked' : ''}`)}">${r.cells.map(c => `<i class="cy-dot ${c === 'today' ? `today${r.todayPeriod ? ' on' : ''}` : c || ''}"></i>`).join('')}</span></div>`).join('')}</div>
    <div class="cy-cal-legend small muted">${key('period', 'Period')}${rows.some(r => r.cells.includes('today')) ? key('today', 'Today') : ''}${rows.some(r => r.cells.includes('fertile')) ? key('fertile', 'Fertile, estimated') : ''}${key('', 'Other days')}</div>${rows.some(r => r.cells.includes('fertile')) ? `<p class="small" style="margin:0">${esc(FERTILE_NOTE)}</p>` : ''}${left ? `<p class="muted small" style="margin:0">${plural(left, 'earlier cycle')} not shown.</p>` : ''}</div>`;
}

/** Her own figures and a simple symptom history. Closed until she opens it. */
/** Cycle insight (js/cycle/insight.js, 23 Dec 2026): her own history in plain lines, at the top of the glance fold.
 *  No button here: answers are given on the comfort card and on Training's card. */
export function insightBlockHTML(x) {
  if (!x || !x.lines.length) return '';
  return `<div class="stack" id="cyInsightBlock" style="gap:4px"><b class="small">Your history, in your words</b>
    ${x.lines.map((l, i) => `<p class="small" style="margin:0"${i === 0 ? ' id="cyInsightKind"' : ''}>${esc(l)}</p>`).join('')}
    <details id="cyInsightWhy"><summary class="linkbtn" style="min-height:44px">Why?</summary><ul class="issues small" style="margin-top:4px">${x.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul></details></div>`;
}

export function glanceHTML(s, today, { months = 6, lead = '' } = {}) {
  const g = cycleGlance(s, today, { months }), h = symptomHistory(s, today);
  return `<details class="card" id="cyGlance"><summary><span class="eyebrow">Your cycles at a glance</span></summary><div class="stack" style="margin-top:10px">
    ${lead}
    <label class="field">Covering<select id="cyGlanceMonths">${GLANCE.MONTHS.map(m => `<option value="${m}" ${m === g.months ? 'selected' : ''}>Last ${m} months</option>`).join('')}</select></label>
    <div id="cyGlanceLines">${g.lines.map(l => `<p class="small" style="margin:0 0 4px">${esc(l)}</p>`).join('')}</div>
    ${g.context ? `<p class="muted small" id="cyGlanceContext" style="margin:0">${esc(g.context)}</p>` : ''}
    <b class="small">Symptom history</b>
    ${h.length ? `<div class="list" id="cyGlanceSymptoms">${h.map(r => `<div class="row"><div><b>${esc(r.label)}</b> <span class="muted small">cycle days with ${esc(r.what)}</span><div class="muted small">${esc(r.text)}</div></div></div>`).join('')}</div>` : '<p class="muted small" style="margin:0">Nothing logged in your recent cycles yet. Flow and any symptom category you switch on will show here, by cycle day.</p>'}
    <p class="muted small" style="margin:0">${esc(g.note)}</p></div></details>`;
}

/** Settings: read her own exported file back in. Offered only while this tracker holds no periods and no day logs. */
export function restoreHTML(s) {
  return `<div class="stack" id="cyRestore"><b class="small">Restore from an exported file</b>
    ${isEmptyTracker(s) ? `<p class="muted small" style="margin:0">New phone, or you deleted the app? Choose a file you saved earlier with "Export my data". It is read on this phone only; nothing is uploaded. Your periods, day logs and "Your cycle" answers come back. Reminders, wearable nights and ovulation test results do not.</p>
    <label class="field">Exported file<input type="file" id="cyRestoreFile" accept="application/json,.json"></label>`
    : '<p class="muted small" style="margin:0">Offered only while this tracker is empty, so a file can never overwrite what you have logged here.</p>'}</div>`;
}
/** The question asked before anything is saved. Counts and the export date only. */
export function restoreConfirmText(file) {
  const p = Array.isArray(file.data.periods) ? file.data.periods.length : 0, d = file.data.days && typeof file.data.days === 'object' ? Object.keys(file.data.days).length : 0;
  const when = typeof file.exportedAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(file.exportedAt) ? ` exported on ${human(file.exportedAt.slice(0, 10))}` : '';
  return `This file${when} holds ${p} period${p === 1 ? '' : 's'} and ${d} day${d === 1 ? '' : 's'} with entries. Restore them into Cycle on this phone?`;
}

/** Why no fertile days are drawn, when one answer or more logging would change that. Nothing for anyone else. */
function fertileAskHTML(f) {
  if (f?.status === 'ask') return '<button class="ghost" type="button" data-act="fertileAsk">Show fertile days: answer one question</button>';
  const why = { late: 'No fertile days are estimated while your period is late or not logged.', test: 'Your ovulation test does not match your dates, so no fertile days are estimated this cycle.', other: 'Fertile days are not estimated with this contraception.', few: 'Fertile days show after a few more logged periods.', vary: 'Your cycles vary too much to estimate fertile days.' }[f?.status];
  return why ? `<p class="muted small" id="cyFertileWhy" style="margin:0">${why}</p>` : '';
}
/** The front line: only while those days are ahead or now. After them it says nothing, and never "safe". */
export function fertileLineHTML(f, today) {
  const c = f?.current; if (!c || today > c.possible.to) return '';
  const what = today > c.likely.to ? `Possibly fertile until ${human(c.possible.to)}` : today >= c.likely.from ? `Most fertile now, until ${human(c.likely.to)}` : `Most fertile ${human(c.likely.from)} to ${human(c.likely.to)}`;
  return `<p class="small" id="cyFertileLine" style="margin:0">${esc(what)}, estimated. Any day can be fertile. Not contraception.</p>`;
}
/** "About the menstrual cycle" (js/cycle/learn.js): the cycle as one line in four parts, then short topics behind a tap. */
export function learnHTML(o, { fertile = null, today, bleeding = false } = {}) {
  const p = cycleParts(fertile, o.own?.period), now = p && partToday(fertile, today, bleeding), seen = p ? Object.keys(PARTS).filter(k => p[k] > 0) : [];
  const line = p ? `<div class="card stack" id="cyParts"><div class="cy-parts" aria-hidden="true">${seen.map(k => `<i class="${k}${k === now ? ' now' : ''}" style="flex:${p[k]}"></i>`).join('')}</div>
    <div class="cy-cal-legend small">${seen.map(k => `<span class="cy-cal-key"><i class="cy-part ${k}" aria-hidden="true"></i>${k === now ? `<b>${esc(PARTS[k])} (today)</b>` : esc(PARTS[k])}</span>`).join('')}</div>${now === 'possible' ? '<b class="small">Today: possibly fertile</b>' : ''}<p class="muted small" style="margin:0">${esc(FERTILE_NOTE)}</p></div>` : '';
  return line + learnTopics(o).map(t => { const body = `<ul class="issues small" style="margin:8px 0 0">${t.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
    return t.open ? `<div class="card" id="cyLearn_${t.id}"><b>${esc(t.title)}</b>${body}</div>` : `<details class="card" id="cyLearn_${t.id}"><summary><b>${esc(t.title)}</b></summary>${body}</details>`; }).join('');
}
