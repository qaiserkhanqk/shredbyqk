// HTML for the three Cycle cards added 22 Dec 2026 (five-star roadmap, docs/roadmap/cycle.md): the month calendar
// (calendar.js), "Your cycles at a glance" (glance.js) and restore from her own export file (restore.js).
// String builders only: no storage, no listeners. js/cycle/ui.js draws them inside #cycleRoot and handles the taps
// (data-act calPrev / calNext / calToday / calDay / calGo / calEdit, #cyGlanceMonths, #cyRestoreFile). Which month, which day
// and which span she is looking at are view state held in ui.js variables: never stored, never sent.
import { monthGrid, dayDetail, monthBounds, monthOf, WEEKDAYS, LEGEND, BLANK_NOTE, WINDOW_NOTE } from './calendar.js';
import { cycleGlance, symptomHistory, GLANCE } from './glance.js';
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
export function calendarHTML(s, today, { ym, pick = null, est = null, ahead = [], lh = false } = {}) {
  const b = monthBounds(s, today), month = ym && ym >= b.min && ym <= b.max ? ym : monthOf(today), g = monthGrid(s, month, today, { est, ahead });
  const cell = c => `<button type="button" class="cy-cal-day${c.inMonth ? '' : ' cy-cal-out'}${c.today ? ' cy-cal-today' : ''}${c.bleed === 'period' ? ' cy-cal-period' : c.bleed === 'spotting' ? ' cy-cal-spot' : ''}${c.start ? ' cy-cal-start' : ''}${c.window ? ` cy-cal-${c.window === 'next' ? 'win' : 'ahead'}` : ''}${pick === c.date ? ' cy-cal-pick' : ''}" data-act="calDay" data-date="${c.date}" aria-label="${esc(c.label)}"${pick === c.date ? ' aria-pressed="true"' : ''}><span>${c.day}</span>${c.logged || c.flow ? '<i class="cy-cal-dot" aria-hidden="true"></i>' : ''}</button>`;
  const d = pick ? dayDetail(s, pick, today, { est, ahead, lh }) : null;
  const key = (cls, text) => `<span class="cy-cal-key"><i class="cy-cal-day ${cls}" aria-hidden="true"></i>${esc(text)}</span>`;
  return `<div class="card stack" id="cyCalendar"><span class="eyebrow">Calendar</span>
    <div class="cy-cal-head"><button class="ghost" type="button" data-act="calPrev" aria-label="Previous month" ${month <= b.min ? 'disabled' : ''}>‹</button><b id="cyCalLabel" aria-live="polite">${esc(g.label)}</b><button class="ghost" type="button" data-act="calNext" aria-label="Next month" ${month >= b.max ? 'disabled' : ''}>›</button></div>
    ${month !== monthOf(today) ? '<button class="linkbtn" type="button" data-act="calToday">Back to this month</button>' : ''}
    <div class="cy-cal" role="group" aria-label="${esc(g.label)}">${WEEKDAYS.map(w => `<span class="cy-cal-wd" aria-hidden="true">${w}</span>`).join('')}${g.weeks.flat().map(cell).join('')}</div>
    <div class="cy-cal-legend small muted">${key('cy-cal-period cy-cal-start', LEGEND.period)}${key('cy-cal-spot', LEGEND.spotting)}<span class="cy-cal-key"><i class="cy-cal-dot" aria-hidden="true"></i>${esc(LEGEND.logged)}</span>${g.hasWindow || est?.rangeStart ? key('cy-cal-win', LEGEND.window) : ''}${ahead.length ? key('cy-cal-ahead', LEGEND.ahead) : ''}</div>
    ${d ? `<div class="stack cy-cal-detail" id="cyCalDay" aria-live="polite"><b>${esc(d.title)}</b>${d.lines.map(l => `<p class="small" style="margin:0">${esc(l)}</p>`).join('')}${d.canLog ? `<button class="ghost" type="button" data-act="calEdit" data-date="${d.date}">Log or change this day</button>` : ''}</div>` : '<p class="muted small" style="margin:0">Tap a day to see what you logged.</p>'}
    <details class="cy-cal-more" id="cyCalMore"${testOpen() ? ' open' : ''}><summary class="small">Go to a date${ahead.length ? ', and further ahead' : ''}</summary><div class="cy-cal-jump"><label class="field">Pick a date<input type="date" id="cyCalDate" min="${b.min}-01" max="${monthEnd(b.max)}" value="${pick || ''}"></label><button class="ghost" type="button" data-act="calGo">Show this day</button></div>
    ${ahead.length ? `<div class="stack" id="cyAhead"><b class="small">Further ahead (rough)</b>${ahead.map(w => `<p class="small" style="margin:0">${esc(w.text)}</p>`).join('')}<p class="muted small" style="margin:0">${esc(AHEAD_NOTE)}</p></div>` : ''}</details>
    <p class="muted small" style="margin:0">${esc(BLANK_NOTE)}${est?.rangeStart || ahead.length ? ` ${esc(WINDOW_NOTE)}` : ''}</p></div>`;
}

/** Her own figures, a bar per cycle and a simple symptom history. Closed until she opens it. */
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
  const bars = g.bars.map(b => `<div class="cy-bar${b.usable ? '' : ' cy-bar-out'}"><span class="small">${esc(b.label)}</span><span class="cy-bar-track"><i style="width:${b.pct}%"></i></span><span class="small r">${b.length} days${b.usable ? '' : ' · not counted'}</span></div>`).join('');
  return `<details class="card" id="cyGlance"><summary><span class="eyebrow">Your cycles at a glance</span></summary><div class="stack" style="margin-top:10px">
    ${lead}
    <label class="field">Covering<select id="cyGlanceMonths">${GLANCE.MONTHS.map(m => `<option value="${m}" ${m === g.months ? 'selected' : ''}>Last ${m} months</option>`).join('')}</select></label>
    <div id="cyGlanceLines">${g.lines.map(l => `<p class="small" style="margin:0 0 4px">${esc(l)}</p>`).join('')}</div>
    ${bars ? `<div class="cy-bars" id="cyGlanceBars" role="img" aria-label="${esc(`Length of each cycle, oldest first: ${g.bars.map(b => `${b.label} ${b.length} days`).join(', ')}`)}">${bars}</div>` : ''}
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
