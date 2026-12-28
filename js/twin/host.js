// "Review my body": the kit's host adapter (js/twin/host.mjs, 18 Dec 2026), ported. Mount once inside an
// authenticated, private route. Pass scoped loaders, never global account stores. This file is NOT an authorisation
// boundary: the caller (js/twin/twin-ui.js) scopes every input and isCurrent() rechecks owner, switch and consent.
// Shred changes: .js; render options carry the host's navigation callbacks (anatomy, coaching, goal choices); a render
// error disposes instead of leaving a half-drawn view.
import { connect, dailyRow } from './bridge.js';
import { validDay, shift, HISTORY_DAYS } from './core.js';

export function sleepRows(subject, day, nights, pickSleepSource, method) {
  if (!method || !validDay(day)) return [];
  // 25 Dec 2026 (Digital Twin brief, requirement 17, G14 and G14b): the source in use is still chosen from the last
  // 55 days, but that one source's nights now reach back the full history the review keeps (HISTORY_DAYS, 730), so
  // the 90-day and 365-day comparisons can run. Nothing is filled in: a missing night stays missing, the other
  // source's nights are never mixed in, and js/twin/core.js still withholds a comparison that lacks enough nights.
  const recent = d => validDay(d) && d <= day && d >= shift(day, -54);
  const inside = d => validDay(d) && d <= day && d >= shift(day, 1 - HISTORY_DAYS);
  const selected = pickSleepSource(nights, recent);
  if (!['reported', 'recorded'].includes(selected)) return [];
  return nights[selected].filter(x => inside(x.day) && Number.isFinite(x.h) && x.h > 0 && x.h <= 16)
    .flatMap(x => {
      const protocol = method(x.day, selected);
      return protocol ? [dailyRow(subject, x.day, 'sleep', Math.round(x.h * 60), selected === 'recorded' ? 'device' : 'manual', protocol)] : [];
    });
}
export function attach(container, ctx, api, render, opts = {}) {
  if (ctx.enabled !== true || ctx.consent !== true || typeof ctx.isCurrent !== 'function' || !ctx.isCurrent(ctx.subject) || !validDay(ctx.day) || ctx.signal?.aborted) return () => {};
  const observations = [...(ctx.observations || [])];
  if (ctx.sleepAllowed === true) {
    const nights = api.sleepByWakeDay(ctx.scopedState, { now: ctx.now });
    observations.push(...sleepRows(ctx.subject, ctx.day, nights, api.pickSleepSource, ctx.sleepMethod));
  }
  const report = ctx.privateReportAllowed === true && ctx.reportOwner === ctx.subject ? ctx.report : null;
  const frames = ctx.replayAllowed === true && ctx.replayOwner === ctx.subject ? ctx.frames : [];
  const model = connect({ ...ctx, observations, report, frames, summaryLines: api.summaryLines, bendSeries: api.bendSeries, openFor: api.openFor });
  if (!model || !ctx.isCurrent(ctx.subject) || ctx.signal?.aborted) return () => {};
  const guard = f => (typeof f === 'function' ? (...a) => (ctx.isCurrent(ctx.subject) ? f(...a) : undefined) : undefined);
  let off = () => {};
  try {
    off = render(container, model, { ...opts, onAction: guard(ctx.openReview), onNav: guard(opts.onNav), onAnatomy: guard(opts.onAnatomy), onGoal: guard(opts.onGoal) }) || (() => {});
  } catch (e) { console.warn('body review', e); }
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    ctx.signal?.removeEventListener('abort', dispose);
    try { off(); } catch (e) { console.warn('body review', e); }
  }
  if (ctx.signal?.aborted) dispose();
  else ctx.signal?.addEventListener('abort', dispose, { once: true });
  return dispose;
}
