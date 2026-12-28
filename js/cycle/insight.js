// Cycle insight (23 Dec 2026): her own history in one place, in plain words. Pure functions: no storage, no DOM,
// nothing sent anywhere. Drawn inside the "Your cycles at a glance" fold (js/cycle/overview-ui.js).
//
// What it says, all of it HISTORY from her own taps and never a forecast:
//   1. her cycle length range (from js/cycle/glance.js, which already leaves out gaps she marked or a pregnancy);
//   2. symptoms that came back before her periods (the existing rule in js/cycle/premenstrual.js; nothing new);
//   3. what she said helped on hard days (her "Did it help?" answers in js/cycle/comfort.js);
//   4. one kind line for where she is now: irregular cycles, no periods, hormonal contraception, pregnancy, after a
//      birth, perimenopause, or 12 months with no period. No "late", no blame, no alarm.
//
// What it never does: estimate a date, name a fertile or ovulation day, name a condition, or change training or food.
// The "what helped" list is read by this file and the comfort card only. No training or nutrition module imports it.
// It lives in the encrypted Cycle store (s.comfort) and is never uploaded.
//
// Numbers: HELPED.MIN_ANSWERS is [J] (our judgement: a floor so one answer is not shown back as a finding). The
// 12 months comes from js/cycle/midlife.js (STRAW+10, already cited there). The 90 days is the doctor checks' own
// NO_PERIOD_DAYS (ACOG Committee Opinion 651, already cited in js/cycle/doctorchecks.js). No new citation is added.
import { hasConsent, restartDate } from './model.js';
import { cycleGlance } from './glance.js';
import { premenstrualPatterns } from './premenstrual.js';
import { midlifeObservations } from './midlife.js';
import { THRESHOLDS } from './doctorchecks.js';
import { optionLabel } from './comfort.js';
import { diffDays, human } from './dates.js';

export const INSIGHT_VERSION = 'cycle-insight-0.1.0';
/** MIN_ANSWERS [J]: how many "Did it help?" answers before the list is shown back. MAX_LISTED: a display cap. */
export const HELPED = Object.freeze({ MIN_ANSWERS: 3, MAX_LISTED: 3 });
export const WHY = Object.freeze([
  'These lines count only what you logged. A day with no entry is unknown, not "nothing".',
  'They describe the past. They are not a forecast of your next period or your symptoms.',
  'Nothing here says when you can or cannot get pregnant.',
  'A symptom counts as "before your period" only when it came back in each of your last 3 logged cycles.',
  'What helps with period pain differs between people, so the list uses your own answers and nobody else\'s.',
  'Your answers never change your training or your food. They stay on this phone, encrypted.',
]);

const list = xs => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const times = n => `${n} ${n === 1 ? 'time' : 'times'}`;

/**
 * What she said helped, from her own "Did it help?" answers. Never changes her data.
 * Lines appear only once she has answered HELPED.MIN_ANSWERS times in total [J]; before that, one line says how it works.
 * @returns {{ answered, needed, enough, waiting, options: Array<{id,label,answered,yes,aLittle,no}>, lines: string[] }}
 */
export function whatHelped(s, today) {
  const empty = { version: INSIGHT_VERSION, answered: 0, needed: HELPED.MIN_ANSWERS, enough: false, waiting: 0, options: [], lines: [] };
  if (!s || !hasConsent(s)) return empty;
  const all = (s.comfort?.tries || []).filter(t => t && optionLabel(t.option) && (!today || t.date <= today));
  const done = all.filter(t => t.helped === 'yes' || t.helped === 'a_little' || t.helped === 'no');
  const by = new Map();
  for (const t of done) { const o = by.get(t.option) || { id: t.option, label: optionLabel(t.option), answered: 0, yes: 0, aLittle: 0, no: 0 }; o.answered++; o[t.helped === 'yes' ? 'yes' : t.helped === 'a_little' ? 'aLittle' : 'no']++; by.set(t.option, o); }
  const options = [...by.values()].sort((a, b) => b.yes / b.answered - a.yes / a.answered || b.aLittle / b.answered - a.aLittle / a.answered || b.answered - a.answered || a.label.localeCompare(b.label));
  const out = { ...empty, answered: done.length, waiting: all.length - done.length, options };
  if (done.length < HELPED.MIN_ANSWERS) {
    out.lines = [done.length ? `You have answered ${done.length} of ${HELPED.MIN_ANSWERS} times. A few more and your own list shows here.` : 'When you try a comfort idea, the app asks if it helped. Your answers build your own list here.'];
    return out;
  }
  const name = o => o.label.toLowerCase(), cap = xs => xs.slice(0, HELPED.MAX_LISTED);
  const yes = options.filter(o => o.yes > 0), little = options.filter(o => !o.yes && o.aLittle > 0), none = options.filter(o => !o.yes && !o.aLittle);
  const lines = [];
  if (yes.length) lines.push(`On hard days you said these helped: ${list(cap(yes).map(o => `${name(o)} (${o.yes} of ${o.answered})`))}.`);
  if (little.length) lines.push(`You said these helped a little: ${list(cap(little).map(o => `${name(o)} (${o.aLittle} of ${o.answered})`))}.`);
  if (none.length) lines.push(`You said these did not help: ${list(cap(none).map(o => `${name(o)} (${times(o.no)})`))}.`);
  if (!yes.length && !little.length) lines.push('If pain keeps getting in the way, a doctor can help.');
  return { ...out, enough: true, lines };
}

/* ---------- Where she is now ---------- */
const lastStart = (s, today) => (s.periods || []).map(p => p.start).filter(d => d && d <= today).sort().at(-1) || null;
/** The date her "after a birth" time counts from: the birth she entered, the end of her last pregnancy, or the day she ticked the answer. */
const birthSince = (s, today) => [s.postpartum?.birthDate, restartDate(s, today), s.situation?.postpartum && s.setup?.affects?.some(a => a === 'breastfeeding' || a === 'recentBaby') ? String(s.setup.at || '').slice(0, 10) : null].filter(Boolean).sort().at(-1) || null;

/**
 * The state the insight speaks to. Declared by her or read from her own log; the app never works out a cause.
 * @returns 'pregnant' | 'postpartum' | 'hormonal' | 'afterTwelveMonths' | 'perimenopause' | 'saidNone' | 'nothingLogged' | 'irregular' | 'natural'
 */
export function insightState(s, today, { irregular = false } = {}) {
  if (s.situation?.pregnant || s.pregnancy) return 'pregnant';
  if (s.situation?.postpartum || s.postpartum) return 'postpartum';
  if (s.situation?.hormonalContraception) return 'hormonal';
  if (s.situation?.perimenopause) { let m = null; try { m = midlifeObservations(s, today); } catch { m = null; } return m?.sinceLastPeriod?.twelveMonths ? 'afterTwelveMonths' : 'perimenopause'; }
  const last = lastStart(s, today);
  if (s.setup?.regularity === 'none' && (!last || diffDays(last, today) >= THRESHOLDS.NO_PERIOD_DAYS)) return 'saidNone';
  if (!last) return 'nothingLogged';
  return irregular || s.setup?.regularity === 'irregular' ? 'irregular' : 'natural';
}

const KIND = Object.freeze({
  natural: 'This is your own record. It looks back, and it is not a forecast.',
  irregular: 'Your cycles vary in length. That is simply what your record shows, with no judgement.',
  nothingLogged: 'Nothing is logged yet, and that is fine. Your history builds here as you log.',
  saidNone: 'You said you have no periods right now. That is fine here. Symptoms you log still count.',
  hormonal: 'On hormonal contraception, bleeds are not a natural cycle. This shows what you logged, nothing more.',
  pregnant: 'Cycle history is paused while you are pregnant. Your earlier record is kept.',
  postpartum: 'After a birth, periods can take months to come back. There is nothing you need to do here.',
  perimenopause: 'Cycles often change in these years. This is your own record, with no judgement.',
});

/**
 * A quiet line for the "Today" block and the learning card when no period is expected to be logged: no periods on
 * hormonal contraception, after a birth, 12 months with no period, or she said she has none. null in every other case.
 * Safer by default: it only removes a prompt to "log your first period" and, after 12 months, repeats the existing
 * "any bleeding is worth a check" line from js/cycle/midlife.js.
 * @returns null | { reason, line, sub }
 */
export function noPeriodState(s, today) {
  if (!s || !hasConsent(s)) return null;
  const st = insightState(s, today), last = lastStart(s, today);
  if (st === 'afterTwelveMonths') { const m = midlifeObservations(s, today).sinceLastPeriod; return { reason: st, line: `No period logged for ${m.months} months.`, sub: 'Nothing is estimated now. Any bleeding from here on is worth a doctor\'s check.' }; }
  if (st === 'hormonal' && (!last || diffDays(last, today) >= THRESHOLDS.NO_PERIOD_DAYS)) return { reason: st, line: last ? 'No bleed logged for a while.' : 'No bleeds logged.', sub: 'If you have none on your contraception, there is nothing to do here. Log one if it comes.' };
  if (st === 'postpartum') { const since = birthSince(s, today); if (!last || (since && last <= since)) return { reason: st, line: s.postpartum?.birthDate ? 'No period logged since the birth.' : 'No period logged for now.', sub: 'Periods can take months to come back. Nothing is estimated until they do.' }; }
  if (st === 'saidNone') return { reason: st, line: 'You said you have no periods right now.', sub: 'Nothing is estimated. Log one if it comes, and log symptoms any time.' };
  return null;
}

/** The "Today" block with the quiet line applied (pure; the block object is copied, never changed). The button stays,
 *  so she can still log a period if one comes. Nothing changes while a period is open or an estimate exists. */
export function quietToday(block, np, { estStatus = 'none', openPeriod = false } = {}) {
  if (!block || !np || openPeriod || !['none', 'stale', 'paused'].includes(estStatus)) return block;
  return { ...block, line: np.line, sub: np.sub, caveat: '' };
}

/**
 * The whole insight block. Never throws on empty data and never changes her data.
 * opts: { irregular: boolean (js/cycle/status.js looksIrregular), premenstrual: boolean (flag premenstrualPatterns) }
 * @returns null (no consent) | { version, state, kind, range, before, helped, lines, why }
 */
export function cycleInsight(s, today, { irregular = false, premenstrual = true } = {}) {
  if (!s || !hasConsent(s)) return null;
  const state = insightState(s, today, { irregular });
  let kind = KIND[state];
  if (state === 'afterTwelveMonths') { const m = midlifeObservations(s, today).sinceLastPeriod; kind = `No period logged for ${m.months} months. Your symptom record carries on here.`; }

  // 1. Her cycle length range: her own figures over the last 12 months. Not shown in pregnancy (history is paused).
  let range = null;
  if (state !== 'pregnant') {
    let c = null; try { c = cycleGlance(s, today, { months: 12 }).cycles; } catch { c = null; }
    const what = state === 'hormonal' ? 'gaps between bleeds' : 'cycles'; // on hormonal contraception a bleed is not a cycle
    if (c?.count === 1) range = state === 'hormonal' ? `Two bleeds logged in the last 12 months, ${c.shortest} days apart.` : `One full cycle logged in the last 12 months: ${c.shortest} days.`;
    else if (c?.count >= 2) range = c.shortest === c.longest ? `Your last ${c.count} ${what} were ${c.count === 2 ? 'both' : 'all'} ${c.shortest} days long.` : `Your last ${c.count} ${what} ran from ${c.shortest} to ${c.longest} days.`;
  }

  // 2. What came back before her periods: the existing premenstrual rule, said as history. Not used where that rule
  //    does not apply (pregnancy, after a birth, hormonal contraception) or once periods have stopped.
  let before = null;
  if (premenstrual && !['pregnant', 'postpartum', 'hormonal', 'afterTwelveMonths', 'saidNone'].includes(state)) {
    let p = null; try { p = premenstrualPatterns(s, today); } catch { p = null; }
    if (p?.status === 'found') before = `Before your last ${p.needed} periods you logged: ${list(p.patterns.map(x => x.notableLabel))}.`;
    else if (p?.status === 'none') before = `No symptom came back before each of your last ${p.needed} periods.`;
    else if (p?.status === 'learning') before = `Symptoms before a period show here after ${p.needed} cycles with logs.`;
  }

  const helped = whatHelped(s, today);
  // The "how this works" line is left out in pregnancy, where comfort ideas are not offered.
  const lines = [kind, range, before, ...(state === 'pregnant' && !helped.answered ? [] : helped.lines)].filter(Boolean);
  return { version: INSIGHT_VERSION, state, kind, range, before, helped, lines, why: WHY, asOf: human(today) };
}
