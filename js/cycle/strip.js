// The one picture in the Cycle screen's Today block (27 Dec 2026): the last period she logged, today, and the app's own
// expected range for the next period, on one line. Pure: no storage, no DOM, today is passed in.
//
// What it uses, and nothing else: a logged start, a logged end (never an assumed one: an open period shows its first day
// only), and the range of js/cycle/predict.js, from today onwards as the calendar draws it.
// What it never shows: the days between are left plain, with no colour, word or mark. They are not "safe" days, not a
// fertile window, not an ovulation day and not a phase. (The four estimated phases have their own strip, overview-ui.js phasesHTML.) This line must not become something used for contraception or
// for timing a pregnancy.
import { diffDays, human } from './dates.js';

const pc = x => Math.round(x * 1000) / 10;
/**
 * @param o { periods: [{start, end}], today, est: the estimate the screen is showing, or null when it shows none }
 * @returns null | { last: {from, to, left, width}, today: {date, at}, next: {from, to, left, width} | null, label }
 *   left, width and at are percentages of the strip.
 */
export function cycleStrip({ periods = [], today, est = null } = {}) {
  const p = periods.filter(x => x.start && x.start <= today).sort((a, b) => a.start.localeCompare(b.start)).at(-1); if (!p) return null;
  const to = p.end && p.end >= p.start && p.end <= today ? p.end : null;
  // Late: the range is behind her, so the words on the screen say it and nothing is drawn ahead.
  const n = est?.rangeStart && est.rangeEnd && !est.overdue && est.rangeEnd >= today ? { from: est.rangeStart < today ? today : est.rangeStart, to: est.rangeEnd } : null;
  if (!n && p.start === today) return null; // one day is not a picture
  const days = diffDays(p.start, n ? n.to : today) + 1, at = d => diffDays(p.start, d) / days, wide = (a, b) => (diffDays(a, b) + 1) / days;
  const last = { from: p.start, to, left: 0, width: pc(wide(p.start, to || p.start)) };
  const next = n ? { ...n, left: pc(at(n.from)), width: pc(wide(n.from, n.to)) } : null;
  const span = (a, b) => (a === b ? human(a) : `${human(a)} to ${human(b)}`);
  return { last, today: { date: today, at: pc(at(today) + 0.5 / days) }, next,
    label: `Last period you logged: ${to ? span(p.start, to) : `started ${human(p.start)}`}. Today: ${human(today)}.${n ? ` Next period, estimated: ${span(n.from, n.to)}. It can come earlier or later.` : ''}` };
}
