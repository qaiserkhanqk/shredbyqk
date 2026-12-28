// The Cycle screen's "Today" block (QK, 2026-12-12; docs/research/ux-benchmark-2026-12-12-cycle-longevity.md A5 #1
// and #6): one line saying where she is, one large button for the thing she most often comes to do, and one short
// line about what the estimate is. Pure logic; js/cycle/ui.js draws it.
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
