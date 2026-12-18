// "Review my body": the kit's host adapter (js/twin/host.mjs, 18 Dec 2026), ported. Mount once inside an
// authenticated, private route. Pass scoped loaders, never global account stores. This file is NOT an authorisation
// boundary: the caller (js/twin/twin-ui.js) scopes every input and isCurrent() rechecks owner, switch and consent.
// Shred changes: .js; render options carry the host's navigation callbacks (anatomy, coaching, goal choices); a render
// error disposes instead of leaving a half-drawn view.
import { connect, dailyRow } from './bridge.js';
import { validDay, shift } from './core.js';

export function sleepRows(subject, day, nights, pickSleepSource, method) {
  if (!method || !validDay(day)) return [];
  const inside = d => validDay(d) && d <= day && d >= shift(day, -54);
  const selected = pickSleepSource(nights, inside);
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
