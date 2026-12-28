// Future timing for a sleep wind-down offer (QK brief, section 7 "Future timing and helpfulness"). Separate from the
// retrospective observation (sleepwindows.js): it uses only what is known today and never fits on a period that has
// not happened. Behind the default-OFF flag learnedSleepTiming AND her own opt-in (s.sleepOffer.consentAt).
//
// Rule (conservative, for evaluation): take estimateNext's FULL range [L, U] — never its midpoint, never the first
// possible date treated as certain. For the approved broad window of offsets [−4, −1], every plausible start date in
// [L, U] agrees only on the common interval [U−4, L−1]. If that interval is empty, there is no inferred offer. Abstain
// when the estimate is missing, early, variable, too variable, stale, paused or overdue. At most one offer per cycle,
// inside the shared daily allowance (no offer on a day another check-in was asked). On-demand help stays available
// any day without any of this. The offer never names a date or a symptom and never edits a plan.
import { addDays } from './dates.js';
import { CycleError, hasConsent } from './model.js';
import { estimateNext } from './predict.js';
import { observedSleep } from './sleepwindows.js';

export const OFFER_RULE = Object.freeze({ version: 'sleep-offer-1.0.0', OFFSETS: [-4, -1], MUTE_AFTER_SKIPS: 2,
  note: 'Product hypotheses to validate before release: the window, one offer per cycle and stopping after repeated skips.' });
export const OFFER_OPTIONS = Object.freeze([['start', 'Start wind-down'], ['skip', 'Skip this cycle'], ['off', 'Turn off']]);
export const HELPED = Object.freeze([['helped', 'Helped'], ['no-difference', 'No difference'], ['worse', 'Made it worse'], ['unsure', 'Unsure']]);
export const OFFER_TEXT = 'Would you like a wind-down this evening?';
const ABSTAIN = ['none', 'early', 'variable', 'too_variable', 'stale', 'paused'];
const slot = s => (s.sleepOffer ||= { consentAt: null, off: null, cycles: {}, skipsInRow: 0, helped: [] });

/** The common interval [U+a, L+b] for offsets [a, b] and range [L, U]; null when empty. */
export function commonWindow(L, U, [a, b] = OFFER_RULE.OFFSETS) {
  const from = addDays(U, a), to = addDays(L, b);
  return from <= to ? { from, to } : null;
}

/**
 * Should a wind-down offer show today? Pure: reads state, never writes.
 * opts: flags (from readFlags), estimate / observation (computed if not given), askedToday (another check-in today).
 * @returns { offer:boolean, reason, window?, range?, basis?, cycleKey?, options?, text? }
 */
export function evaluateSleepOffer(s, today, { flags = {}, estimate, observation, askedToday = false, R = OFFER_RULE } = {}) {
  const no = (reason, extra = {}) => ({ version: R.version, offer: false, reason, ...extra });
  if (!flags.learnedSleepTiming) return no('flag_off');
  if (!hasConsent(s) || !s.sleepOffer?.consentAt) return no('no_opt_in');
  if (s.sleepOffer.off) return no('turned_off');
  const obs = observation ?? observedSleep(s, today);
  if (!obs?.finding) return no('no_observation', { basis: obs?.kind ?? null });
  const est = estimate ?? estimateNext(s, today);
  if (!est || ABSTAIN.includes(est.status) || est.overdue || !est.rangeStart || !est.rangeEnd) return no('estimate_unreliable', { estimateStatus: est?.status ?? null });
  const range = { L: est.rangeStart, U: est.rangeEnd };
  const window = commonWindow(range.L, range.U, R.OFFSETS);
  if (!window) return no('range_too_wide', { range });
  const cycleKey = est.lastStart;
  if (s.sleepOffer.cycles?.[cycleKey]) return no('already_this_cycle', { range, window, cycleKey });
  if (today < window.from || today > window.to) return no('outside_window', { range, window, cycleKey });
  if (askedToday) return no('daily_allowance', { range, window, cycleKey });
  return { version: R.version, offer: true, reason: 'ok', range, window, basis: obs.kind, cycleKey, options: OFFER_OPTIONS, text: OFFER_TEXT };
}

/** Her opt-in (separate from the flag). Turning it off also clears pending offers. */
export function setSleepOfferConsent(s, on, { at = new Date().toISOString() } = {}) {
  if (!hasConsent(s)) throw new CycleError('NO_CONSENT');
  const o = slot(s); o.consentAt = on ? at : null; if (on) o.off = null; return o;
}
/** Start wind-down / Skip this cycle / Turn off. Any answer uses up this cycle's one offer. */
export function answerSleepOffer(s, cycleKey, choice, { today, R = OFFER_RULE } = {}) {
  if (!OFFER_OPTIONS.some(([k]) => k === choice) || !cycleKey) throw new CycleError('INVALID_INPUT');
  const o = slot(s); (o.cycles ||= {})[cycleKey] = { choice, on: today };
  if (choice === 'off') o.off = 'user';
  if (choice === 'skip') { o.skipsInRow = (o.skipsInRow || 0) + 1; if (o.skipsInRow >= R.MUTE_AFTER_SKIPS) o.off = 'muted'; } // stop muted prompts
  else o.skipsInRow = 0;
  return o;
}
/** Optional "Did it help?". One better night is not proof; "Made it worse" stops future offers. */
export function answerSleepHelped(s, cycleKey, answer, { today } = {}) {
  if (!HELPED.some(([k]) => k === answer)) throw new CycleError('INVALID_INPUT');
  const o = slot(s); (o.helped ||= []).push({ cycleKey, answer, on: today });
  if (answer === 'worse') o.off = 'unhelpful';
  return o;
}
