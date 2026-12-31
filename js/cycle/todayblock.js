// The Cycle screen's "Today" block (QK, 2026-12-12; docs/research/ux-benchmark-2026-12-12-cycle-longevity.md A5 #1
// and #6): one line saying where she is, one large button for the thing she most often comes to do, and one short
// line about what the estimate is. Pure logic; js/cycle/ui.js draws it (since 29 Dec 2026 as one line and two round
// buttons: this button waits behind "Log period", and the last line is in "About your next period").
//
// Rules kept from the rest of the cycle feature:
//   • Nothing is assumed or logged for her. The button only ever saves today's date, on her tap.
//   • The range is the app's existing estimate (js/cycle/predict.js), never a new one, and it is always called an
//     estimate. No fertile, safe or ovulation wording: this block is about periods only.
//   • In pregnancy mode, or while a "has your period started?" question is open, the block steps back so the
//     safety cards and the question come first.
//
// hide: she chose "Hide estimates". Then no range is given here; a late period still says so.
// ctx = { est, today, human, hide, openPeriod: {start}|null, startedToday, asking, pregnancy, paused, pausedLine }
// Returns null (draw nothing) or { line, sub, button: {label, act}|null, otherDay, caveat }.
export const CAVEAT = 'An estimate from your own dates. It can come earlier or later.';

/** The period she is on now, or null. One left without an end date is not read as "day 27 of your period" (30 Dec 2026):
 *  after OPEN_DAYS it counts only while she still logs bleeding, by flow or by a day ticked in the calendar. Nothing is closed for her; her history keeps it as it is. [J] */
export const OPEN_DAYS = 10;
export function openNow(s, today, diff) {
  // Only the latest period can be open: ending January's must not bring back December's (30-day test, 30 Dec 2026).
  const p = (s?.periods || []).filter(x => x.start && x.start <= today).reduce((m, x) => (!m || x.start > m.start ? x : m), null); if (!p || p.end) return null;
  if (diff(p.start, today) + 1 <= OPEN_DAYS) return p;
  return Object.entries(s.days || {}).some(([d, v]) => (v?.flow || v?.bleeding === 'period') && d >= p.start && d <= today && diff(d, today) <= 2) ? p : null;
}

export function todayBlock(ctx = {}) {
  const { est = {}, human = d => d } = ctx;
  if (ctx.pregnancy) return null; // pregnancy and postpartum cards lead that screen
  const day = est.cycleDay ? `Day ${est.cycleDay}.` : '';
  const other = !ctx.asking; // the open question already offers other days
  // A period she has logged and not yet ended: the useful button is the end, not another start.
  if (ctx.openPeriod) {
    const n = ctx.openPeriod.day || null;
    return { line: ctx.startedToday ? 'Day 1. Period start saved for today.' : `${n ? `Day ${n} of your period.` : 'Your period is open.'}`,
      sub: ctx.startedToday ? '' : `Started ${human(ctx.openPeriod.start)}. We won't close it for you.`,
      button: ctx.startedToday ? null : { label: 'My period ended today', act: 'logEndToday' }, otherDay: other, otherLabel: 'It ended on another day', caveat: '' };
  }
  const button = ctx.asking ? null : { label: 'My period started today', act: 'logStartToday' };
  const base = { button, otherDay: other, otherLabel: 'It started on another day' };
  if (ctx.paused || est.status === 'paused') return { ...base, line: 'Estimates are paused.', sub: ctx.pausedLine || '', caveat: '' };
  if (ctx.hide && !est.overdue && (est.rangeStart || est.status === 'none')) return { ...base, line: day || 'No period logged yet.', sub: 'Estimates are hidden.', caveat: '' };
  if (!est.rangeStart) {
    const why = est.status === 'stale' ? 'Your last logged start is a while ago, so there is no estimate.'
      : est.status === 'too_variable' ? 'Your recent cycles vary a lot, so a range would not be useful yet.'
        : 'No estimate yet. Two logged starts are enough to begin.';
    return { ...base, line: `${day} ${why}`.trim(), sub: '', caveat: '' };
  }
  const range = est.singleDate ? human(est.rangeStart) : `${human(est.rangeStart)} to ${human(est.rangeEnd)}`;
  if (est.overdue) return { ...base, line: `${day} Later than your recent cycles.`.trim(), sub: `${ctx.hide ? '' : `The range was ${range}. `}Cycles do vary.`, caveat: ctx.hide ? '' : CAVEAT };
  return { ...base, line: `${day} Next period expected ${range}.`.trim(), sub: est.live ? est.live.text : '', caveat: CAVEAT };
}

/** Home only (31 Dec 2026): from day 2 to day 14 after a logged start, "My period started today" is not offered there. It sat
 *  under her thumb three days after her period ended, and one wrong tap moves every estimate. The Cycle page always offers it.
 *  The 14 days are a judgement [J]. */
export const homeButton = (button, cycleDay) => (button?.act === 'logStartToday' && cycleDay >= 2 && cycleDay <= 14 ? null : button);
