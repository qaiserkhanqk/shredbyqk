// Month calendar for the Cycle screen (added 22 Dec 2026, five-star roadmap: docs/roadmap/cycle.md). Clue and Flo both
// open on a calendar; Shred had lists only. Pure functions: no storage, no DOM, nothing sent anywhere.
//
// What a day can show, and nothing else:
//   • what SHE logged: a period day (its first day marked), spotting, "no bleeding", flow, and whether anything else
//     was logged that day. A day without an entry is UNKNOWN and is drawn blank, never as "no bleeding". The later
//     days of a period with no logged end stay blank too (model.js observedBleeding), as everywhere else in Cycle.
//   • the app's EXISTING next-period estimate as a window of days from today onwards (js/cycle/predict.js), and, with
//     the planAhead switch on, the rough windows of js/cycle/ahead.js. Never a single predicted day.
//   • estimated fertile days (js/cycle/fertile.js; QK, 29 Dec 2026, in place of the earlier rule that they never show),
//     as a range, only for the women that file allows, with "Not contraception" beside them.
// What it never shows: one exact ovulation day, "safe" days or a phase.
import { isDate, addDays, diffDays, weekday, human } from './dates.js';
import { observedBleeding, categoryOn, CATEGORIES, FLOW, IMPACT_QUESTIONS, PLAUSIBLE } from './model.js';
import { pregnantSpans } from './checkins.js';
import { fertileOn } from './fertile.js';

export const CALENDAR_VERSION = 'cycle-calendar-0.1.0';
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const LEGEND = Object.freeze({ period: 'Period day you logged', spotting: 'Spotting you logged', logged: 'Something else logged', window: 'Estimated window for your next period', ahead: 'Rough window further ahead', likely: 'Fertile, most likely', possible: 'Fertile, possible' });
export const BLANK_NOTE = 'Blank means not logged.';
export const WINDOW_NOTE = 'An estimate, not a date. Not for contraception or planning a pregnancy.';

const RE = /^(\d{4})-(\d{2})$/;
export const isMonth = ym => { const m = typeof ym === 'string' && RE.exec(ym); return !!m && +m[2] >= 1 && +m[2] <= 12; };
export const monthOf = date => date.slice(0, 7);
export function shiftMonth(ym, n) { const m = RE.exec(ym), t = +m[1] * 12 + (+m[2] - 1) + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; }
export const monthLabel = ym => { const m = RE.exec(ym); return `${MONTHS[+m[2] - 1]} ${m[1]}`; };
/** How far the calendar may be turned: back to her earliest record (at most 5 years), forward 3 months. A UI choice. */
export function monthBounds(s, today) {
  const first = [...s.periods.map(p => p.start), ...Object.keys(s.days)].filter(isDate).sort()[0] || today, floor = shiftMonth(monthOf(today), -60);
  return { min: monthOf(first) < floor ? floor : monthOf(first), max: shiftMonth(monthOf(today), 3) };
}

/** The day of her cycle, counted from her own logged starts (29 Dec 2026). Never for a day still to come: that would be a
 *  forecast. None in a gap she marked as a missed log or that holds a pregnancy, and none past the longest plausible cycle. */
export function cycleDays(s, today) {
  const spans = pregnantSpans(s), now = !!(s.situation?.pregnant || s.pregnancy), ps = s.periods.filter(p => p.start <= today).sort((a, b) => a.start.localeCompare(b.start));
  const ok = ps.map((p, i) => { const n = ps[i + 1], end = n ? n.start : addDays(today, 1); return !n?.missedBefore && !(now && !n) && !spans.some(x => p.start < x.to && end > x.from); });
  return date => { if (date > today) return null; let i = -1; while (i + 1 < ps.length && ps[i + 1].start <= date) i++; if (i < 0 || !ok[i]) return null; const n = diffDays(ps[i].start, date) + 1; return n <= PLAUSIBLE.max ? n : null; };
}
/** Entries on a day that are neither bleeding nor flow: symptom categories still switched on, and the impact answers. */
const otherEntries = (s, d) => Object.keys(d || {}).filter(k => (k in CATEGORIES && categoryOn(s, k)) || k === 'flowImpact' || (k === 'painImpact' && categoryOn(s, 'pain'))).length;
const inWindow = (date, w) => !!w && date >= w.from && date <= w.to;

/**
 * @param s her state; @param ym 'YYYY-MM'; @param today local date
 * @param est the estimate to draw (estimateNext), or null when the Cycle screen is not showing an estimate (paused, or
 *            the "Your cycle" status hides it); @param ahead windows from ahead.js, or []
 * @returns {{version, ym, label, weeks: Array<Array<cell>>, hasWindow, hasAhead}} — six or fewer Monday-first weeks.
 *   cell = { date, day, inMonth, today, future, bleed: 'period'|'spotting'|'none'|null, start, flow, logged, window: 'next'|'ahead'|null, label }
 */
export function monthGrid(s, ym, today, { est = null, ahead = [], fertile = [] } = {}) {
  if (!isMonth(ym) || !isDate(today)) throw new Error('calendar: bad month or date');
  const first = `${ym}-01`, last = addDays(`${shiftMonth(ym, 1)}-01`, -1);
  const from = addDays(first, -((weekday(first) + 6) % 7)), n = Math.ceil((diffDays(from, last) + 1) / 7) * 7;
  const next = est?.rangeStart && !est.overdue ? { from: est.rangeStart < today ? today : est.rangeStart, to: est.rangeEnd } : null; // days already passed are ruled out
  const starts = new Set(s.periods.map(p => p.start)), nth = cycleDays(s, today);
  const weeks = [], seen = new Set(); let hasWindow = false, hasAhead = false, hasFertile = false; // seen: what the key under this month names
  for (let i = 0; i < n; i++) {
    const date = addDays(from, i), future = date > today, d = s.days[date], ob = future ? 'unknown' : observedBleeding(s, date);
    const window = !future && date !== today ? null : inWindow(date, next) ? 'next' : ahead.some(w => inWindow(date, w)) ? 'ahead' : null;
    const cell = { date, day: +date.slice(8), inMonth: date >= first && date <= last, today: date === today, future, bleed: ob === 'unknown' ? null : ob,
      start: !future && starts.has(date), flow: !future && d?.flow ? d.flow : null, logged: future ? 0 : otherEntries(s, d), window, cycleDay: nth(date), fertile: ob === 'period' || window === 'next' || date < first || date > last ? null : fertileOn(date, fertile) }; // her own log, then the period window, come first
    cell.label = `${human(date)}${cell.today ? ', today' : ''}${cell.cycleDay ? `, cycle day ${cell.cycleDay}` : ''}${cell.start ? ', first day of a period' : cell.bleed === 'period' ? ', period day' : cell.bleed === 'spotting' ? ', spotting' : ''}${cell.logged ? ', symptoms logged' : ''}${window === 'next' ? ', in your estimated window' : window === 'ahead' ? ', in a rough window further ahead' : ''}${cell.fertile ? `, ${cell.fertile === 'likely' ? 'most likely fertile' : 'possibly fertile'}, estimated` : ''}`;
    if (cell.inMonth) { hasWindow ||= window === 'next'; hasAhead ||= window === 'ahead'; hasFertile ||= !!cell.fertile; }
    if (cell.bleed === 'period' || cell.bleed === 'spotting') seen.add(cell.bleed); if (cell.logged) seen.add('logged'); if (window) seen.add(window === 'next' ? 'window' : 'ahead'); if (cell.fertile) seen.add(cell.fertile);
    if (i % 7 === 0) weeks.push([]);
    weeks.at(-1).push(cell);
  }
  return { version: CALENDAR_VERSION, ym, label: monthLabel(ym), weeks, seen, hasWindow, hasAhead, hasFertile };
}

/** What was logged on one day, in plain lines, or what the estimate says about a day still to come. Never changes data.
 *  @returns {{date, title, lines: string[], canLog: boolean, future: boolean}} */
export function dayDetail(s, date, today, { est = null, ahead = [], lh = false, fertile = [] } = {}) {
  if (!isDate(date) || !isDate(today)) throw new Error('calendar: bad date');
  const future = date > today, lines = [];
  if (!future) {
    const d = s.days[date] || {}, ob = observedBleeding(s, date), p = s.periods.find(x => x.start === date);
    if (p) lines.push('First day of a period.'); else if (ob === 'period') lines.push('Period day.'); else if (ob === 'spotting') lines.push('Spotting.'); else if (ob === 'none') lines.push('You logged no bleeding.');
    if (d.flow) lines.push(`Flow: ${FLOW[d.flow].toLowerCase()}.`);
    if (d.flowImpact) lines.push(`"${IMPACT_QUESTIONS.flowImpact}" ${d.flowImpact === 'yes' ? 'Yes' : 'No'}.`);
    for (const [k, c] of Object.entries(CATEGORIES)) if (d[k] != null && categoryOn(s, k)) lines.push(`${c.label}: ${(c.options.find(([v]) => v === d[k])?.[1] || '').toLowerCase()}.`);
    if (d.painImpact && categoryOn(s, 'pain')) lines.push(`"${IMPACT_QUESTIONS.painImpact}" ${d.painImpact === 'yes' ? 'Yes' : 'No'}.`);
    if (lh && d.lh) lines.push('An ovulation test result is recorded (as you read it; not interpreted).');
    const notes = [d.unwell && 'unwell', d.travel && 'travelling'].filter(Boolean); if (notes.length) lines.push(`Marked: ${notes.join(', ')}.`);
    if (!lines.length) lines.push('Nothing logged for this day. Blank means unknown, not "no bleeding".');
  }
  const part = observedBleeding(s, date) === 'period' ? null : fertileOn(date, fertile);
  if (part) lines.push(part === 'likely' ? 'Most likely a fertile day (estimated).' : 'Possibly a fertile day (estimated).');
  if (future || date === today) {
    const next = est?.rangeStart && !est.overdue && date >= est.rangeStart && date <= est.rangeEnd, far = ahead.find(w => inWindow(date, w));
    if (next) lines.push(`Inside the estimated window for your next period (${human(est.rangeStart < today ? today : est.rangeStart)} to ${human(est.rangeEnd)}). An estimate from your own dates; it can come earlier or later.`);
    else if (far) lines.push(`Inside a rough window further ahead (${human(far.from)} to ${human(far.to)}). It will move when your next period is logged.`);
    else if (future && !part) lines.push('Nothing is estimated for this day.');
  }
  return { date, title: human(date), lines, canLog: !future, future };
}
