// Stated timing (js/cycle/stated.js) and the future wind-down offer (js/cycle/sleepoffer.js): QK brief sections 5,
// 6 and 7. Synthetic data only. Run: node tests/sleep-offer.test.mjs
import * as M from '../js/cycle/model.js';
import { addDays } from '../js/cycle/dates.js';
import { FLAG_DEFS, readFlags } from '../js/cycle/flags.js';
import { setStatedTiming, setStatedReminder, statedTiming, clearStatedTiming } from '../js/cycle/stated.js';
import { evaluateSleepOffer, commonWindow, setSleepOfferConsent, answerSleepOffer, answerSleepHelped, OFFER_OPTIONS, HELPED } from '../js/cycle/sleepoffer.js';
import { observedSleep, FINDING_KINDS } from '../js/cycle/sleepwindows.js';
import { estimateNext } from '../js/cycle/predict.js';

let fails = 0, count = 0;
const check = (n, ok, d = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const throws = (fn, code) => { try { fn(); return false; } catch (e) { return e.code === code; } };
const AT = '2026-01-01T00:00:00.000Z';

// ---- Stated timing ----
{
  const s = M.blankState('u');
  check('stated timing needs consent', throws(() => setStatedTiming(s, 'sleepBefore', {}), 'NO_CONSENT'));
  M.giveConsent(s, AT);
  check('available on day one with no periods, no history, no watch', !s.periods.length && setStatedTiming(s, 'sleepBefore', { nights: { min: 3, max: 4 } }, { at: AT, tz: 'Asia/Dubai' }).source === 'stated');
  const st = statedTiming(s);
  check('always labelled "You told us", never as detected', st.label === 'You told us' && st.detected === false && st.kind === 'stated' && /^You told us/.test(st.summary) && /3–4 nights/.test(st.summary));
  check('the offer wording from the brief', st.text === 'You told us the days before your period can be difficult for sleep. Would you like a wind-down?');
  check('a stated preference is not a detected pattern', !observedSleep(s, '2026-12-13')?.finding);
  check('invalid nights refused', throws(() => setStatedTiming(s, 'sleepBefore', { nights: { min: 5, max: 2 } }), 'INVALID_INPUT'));
  setStatedReminder(s, 'sleepBefore', { date: '2026-12-20', time: '21:30' });
  check('a reminder on the date and time she sets', statedTiming(s).reminder.date === '2026-12-20' && statedTiming(s).reminder.chosenBy === 'user');
  check('bad reminder time refused', throws(() => setStatedReminder(s, 'sleepBefore', { date: '2026-12-20', time: '25:00' }), 'INVALID_INPUT'));
  check('stored privately in the cycle state (encrypted by store.js)', s.stated.sleepBefore.topic === 'sleepBefore');
  clearStatedTiming(s, 'sleepBefore');
  check('she can remove it', statedTiming(s) === null);
}

// ---- Flag ----
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"; licences for Atlas, Oxford Scores and FRAX confirmed). Was: off by default.
check('flag learnedSleepTiming is ON by default', FLAG_DEFS.learnedSleepTiming.default === true && readFlags({ getItem: () => null }).learnedSleepTiming === true);

// ---- Common window ----
check('common interval [U−4, L−1] for a 3-day range', JSON.stringify(commonWindow('2027-01-10', '2027-01-13')) === JSON.stringify({ from: '2027-01-09', to: '2027-01-09' }));
check('a single-date estimate gives the full 4 nights', JSON.stringify(commonWindow('2027-01-10', '2027-01-10')) === JSON.stringify({ from: '2027-01-06', to: '2027-01-09' }));
check('a range wider than 3 days gives no window', commonWindow('2027-01-08', '2027-01-12') === null);

// ---- Evaluator ----
function patternState() { // four starts, pair −4/−3 Poor each cycle
  const s = M.blankState('u'); M.giveConsent(s, AT); M.setCategory(s, 'sleep', true, { at: AT });
  const starts = ['2026-09-17', '2026-10-15', '2026-11-12', '2026-12-10'];
  for (const st of starts) M.logPeriodStart(s, st, { today: '2026-12-11', at: AT });
  for (let i = 0; i < 3; i++) { for (let k = 3; k < 10; k++) M.logDay(s, addDays(starts[i], k), { sleep: 'good' }, { at: AT }); for (let k = 1; k <= 7; k++) M.logDay(s, addDays(starts[i + 1], -k), { sleep: k === 4 || k === 3 ? 'poor' : 'good' }, { at: AT }); }
  return s;
}
const on = { learnedSleepTiming: true };
const narrow = { status: 'estimate', lastStart: '2026-12-10', rangeStart: '2027-01-07', rangeEnd: '2027-01-08', overdue: false }; // synthetic narrow range
{
  const s = patternState(), day = '2027-01-05';
  check('flag off: no offer', evaluateSleepOffer(s, day, { estimate: narrow }).reason === 'flag_off');
  check('flag on but no opt-in: no offer', evaluateSleepOffer(s, day, { flags: on, estimate: narrow }).reason === 'no_opt_in');
  setSleepOfferConsent(s, true, { at: AT });
  const r = evaluateSleepOffer(s, day, { flags: on, estimate: narrow });
  check('inside [U−4, L−1] with a narrow trusted range: one offer', r.offer && r.window.from === '2027-01-04' && r.window.to === '2027-01-06' && FINDING_KINDS.includes(r.basis), JSON.stringify(r));
  check('options: Start wind-down / Skip this cycle / Turn off', OFFER_OPTIONS.map(o => o[1]).join('|') === 'Start wind-down|Skip this cycle|Turn off' && r.options === OFFER_OPTIONS);
  check('neutral text: no date, no symptom, no plan change', r.text === 'Would you like a wind-down this evening?');
  check('outside the window: no offer', evaluateSleepOffer(s, '2027-01-07', { flags: on, estimate: narrow }).reason === 'outside_window');
  check('another check-in already today: no offer (shared daily allowance)', evaluateSleepOffer(s, day, { flags: on, estimate: narrow, askedToday: true }).reason === 'daily_allowance');
  for (const status of ['none', 'early', 'variable', 'too_variable', 'stale', 'paused']) check(`abstains when the estimate is ${status}`, evaluateSleepOffer(s, day, { flags: on, estimate: { ...narrow, status } }).reason === 'estimate_unreliable');
  check('abstains when overdue', evaluateSleepOffer(s, day, { flags: on, estimate: { ...narrow, overdue: true } }).reason === 'estimate_unreliable');
  check('abstains when the range is too wide for a common window', evaluateSleepOffer(s, day, { flags: on, estimate: { ...narrow, rangeStart: '2027-01-05', rangeEnd: '2027-01-11' } }).reason === 'range_too_wide');
  answerSleepOffer(s, r.cycleKey, 'start', { today: day });
  check('at most one offer per cycle', evaluateSleepOffer(s, '2027-01-06', { flags: on, estimate: narrow }).reason === 'already_this_cycle');
  answerSleepHelped(s, r.cycleKey, 'helped', { today: '2027-01-06' });
  check('"Did it help?" saves Helped / No difference / Made it worse / Unsure', HELPED.map(h => h[1]).join('|') === 'Helped|No difference|Made it worse|Unsure' && s.sleepOffer.helped[0].answer === 'helped');
  check('a bad answer value is refused', throws(() => answerSleepHelped(s, r.cycleKey, 'cured'), 'INVALID_INPUT'));
  answerSleepHelped(s, r.cycleKey, 'worse', { today: '2027-01-06' });
  check('"Made it worse" stops future offers', evaluateSleepOffer(s, day, { flags: on, estimate: { ...narrow, lastStart: '2027-01-07' } }).reason === 'turned_off');
}
{
  const s = patternState(); setSleepOfferConsent(s, true, { at: AT });
  answerSleepOffer(s, 'c1', 'skip'); answerSleepOffer(s, 'c2', 'skip');
  check('repeated "Skip this cycle" stops the prompts (muted)', s.sleepOffer.off === 'muted');
  const t = patternState(); setSleepOfferConsent(t, true, { at: AT }); answerSleepOffer(t, 'c1', 'off');
  check('"Turn off" turns it off', evaluateSleepOffer(t, '2027-01-05', { flags: on, estimate: narrow }).reason === 'turned_off');
}
{
  const s = M.blankState('u'); M.giveConsent(s, AT); M.setCategory(s, 'sleep', true); setSleepOfferConsent(s, true, { at: AT });
  check('no repeated observation: no learned offer (on-demand help is separate)', evaluateSleepOffer(s, '2027-01-05', { flags: on, estimate: narrow }).reason === 'no_observation');
}
{
  // Coverage of the rule with the app's real estimate: with the calibrated range the common window is usually empty.
  const s = patternState(); setSleepOfferConsent(s, true, { at: AT });
  const est = estimateNext(s, '2027-01-03'), r = evaluateSleepOffer(s, '2027-01-03', { flags: on });
  check('uses the full estimateNext range; abstains when it is wider than 3 days', (est.status === 'estimate' && (Date.parse(est.rangeEnd) - Date.parse(est.rangeStart)) / 864e5 > 3) ? r.reason === 'range_too_wide' : true, `${est.status} ${est.rangeStart}..${est.rangeEnd} → ${r.reason}`);
  console.log(`     (coverage note: real estimate ${est.status} ${est.rangeStart}..${est.rangeEnd} → ${r.reason})`);
}

// ---- Route audit (brief section 7): no automatic lighter day, no stale "we changed it" wording ----
{
  const BT = await import('../js/brain-today.js');
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"; licences for Atlas, Oxford Scores and FRAX confirmed). Was: off by default.
// 22 Dec 2026 (QK one-phone brief §5: "never … force changes from cycle phase"): expected behaviour changed back to
// off (QK's 12 Dec rule; this is what the heading of this block, "no automatic lighter day", always said).
  check('CYCLE_AUTO_LIGHTER is off', BT.CYCLE_AUTO_LIGHTER === false);
  const fc = { kind: 'cycle', text: 'x', plan: { day: '2027-01-05', rule: 'cycle.pattern-planned' } };
  const said = [BT.forecastText(fc, '2027-01-05', []), BT.forecastText(fc, '2027-01-04', []), BT.forecastText(fc, '2027-01-05', [{ setting: 'intensity', value: 'lighter' }])];
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"; licences for Atlas, Oxford Scores and FRAX confirmed). Was: off by default.
// 22 Dec 2026 (same change): the heads-up never says the app lightened or planned a lighter day.
  check('the cycle heads-up never claims the app lightened or planned a lighter day', said.every(t => !/We've (lightened|planned)/.test(t)), said.join(' | '));
  const { statedHTML } = await import('../js/cycle/setup-ui.js');
  const s = M.blankState('u'); M.giveConsent(s, AT); setStatedTiming(s, 'sleepBefore', { nights: { min: 3, max: 4 } }, { at: AT });
  const h = statedHTML(statedTiming(s));
  check('the private setup shows it labelled "You told us", with the 3–4 chip pressed', /You told us/.test(h) && /data-cystated="3-4" aria-pressed="true"/.test(h));
  const { readFileSync } = await import('node:fs');
  check('sign-up setup HTML (setupHTML) does not include the stated question', !/cyStated/.test((await import('../js/cycle/setup-ui.js')).setupHTML({})) && /statedHTML\(statedTiming\(s\)\)/.test(readFileSync(new URL('../js/cycle/ui.js', import.meta.url), 'utf8')));
}

console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`);
process.exit(fails ? 1 : 0);
