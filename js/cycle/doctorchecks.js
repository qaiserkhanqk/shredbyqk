// "Worth talking to a doctor" checks, from her own logs only (added 2026-11-29; docs/research/cycle-audit-2026-11-29.md,
// gaps 3, 5 and 6). Pure functions: no storage, no DOM, nothing sent anywhere.
//
// What this is: a short list of things SHE logged that published guidance says are worth raising with a doctor, each
// with the numbers that were seen. What it is not: a diagnosis. No condition is ever named as a finding, nothing is
// inferred from a sensor, and a day without an entry is unknown (never "no bleeding" or "no pain").
//
// Every threshold below comes from a published source (SOURCES) and is a constant in one place (THRESHOLDS), so the
// gynaecologists reviewing the app can change a number without touching the logic. All wording is a placeholder
// awaiting their review (REVIEW_STATUS).
//
// Checks (looking back LOOKBACK_DAYS, about 6 months, as Apple's cycle deviation checks do):
//   cycleLength  2 or more usable cycles shorter than 24 or longer than 38 days (FIGO 2018 normal frequency).
//   variation    3 or more usable cycles whose shortest and longest differ by more than 9 days (FIGO 2018: 7–9).
//   noPeriod     90 days or more since her last logged period start (ACOG CO 651; StatPearls NBK431055).
//   longPeriods  2 or more periods that lasted longer than 8 days (FIGO 2018 "prolonged").
//   spotting     spotting between periods in 2 or more cycles (Apple "persistent spotting").
//   heavyFlow    heavy or very heavy flow that got in the way of her day in 2 or more cycles (NICE NG88: impact).
//   painImpact   pain that stopped her usual things in 2 or more cycles (NICE NG73: impact, not severity).
// Off entirely while she is pregnant, recently gave birth or breastfeeding, or using hormonal contraception (bleeds
// then follow different rules; Apple does the same). In perimenopause or menopause the three cycle-timing checks are
// off (the midlife card covers them); the bleeding and pain checks stay on.
// A gap that contains a pregnancy is not a cycle; after a pregnancy only logs since it ended are used.
import { addDays, diffDays, human } from './dates.js';
import { hasConsent, cycles, restartDate, CycleError } from './model.js';
import { pregnantSpans } from './checkins.js';

export const DOCTOR_CHECKS_VERSION = 'doctor-checks-0.1.0';
export const REVIEW_STATUS = 'awaiting_clinician_review';
export const THRESHOLDS = Object.freeze({
  LOOKBACK_DAYS: 183,          // about 6 months
  CYCLE_MIN_DAYS: 24, CYCLE_MAX_DAYS: 38, // FIGO 2018 normal frequency (the PCOS guideline's 21/35 is the alternative)
  VARIATION_DAYS: 9,           // FIGO 2018: shortest-to-longest of 7–9 days or less is regular; more than 9 is flagged
  MIN_CYCLES_FOR_VARIATION: 3,
  NO_PERIOD_DAYS: 90,          // ACOG CO 651; 3 months in StatPearls
  PERIOD_MAX_DAYS: 8,          // FIGO 2018: more than 8 days is prolonged
  MIN_TIMES: 2,                // "repeated": in 2 or more cycles (or 2 or more periods)
  MOOD_IMPACT_FROM: 7,         // 23 Dec 2026 [J]: a low, anxious or irritable mood on a day she rated symptoms 7+ of 10 for getting in the way (js/cycle/impact.js IMPACT_RAISE_FROM)
  HIDE_DAYS: 30,               // "Hide for now" lasts this long, or until something new appears (a UI choice)
});
export const SOURCES = [
  { key: 'figo2018', title: 'FIGO 2018: normal limits for cycle length, regularity and period length (Munro et al., Int J Gynaecol Obstet)', url: 'https://doi.org/10.1002/ijgo.12666', used: 'Cycle length 24–38 days, variation up to 7–9 days, periods up to 8 days.' },
  { key: 'acog651', title: 'ACOG Committee Opinion 651: the menstrual cycle as a vital sign', url: 'https://pubmed.ncbi.nlm.nih.gov/26595586/', used: '90 days without a period is worth checking.' },
  { key: 'missedPeriods', title: 'Periods that stop for 3 months or more (StatPearls, NCBI Bookshelf)', url: 'https://www.ncbi.nlm.nih.gov/books/NBK431055/', used: 'No period for 3 months; a pregnancy test comes first.' },
  { key: 'ng88', title: 'NICE NG88: heavy menstrual bleeding', url: 'https://www.nice.org.uk/guidance/ng88/chapter/Recommendations', used: 'Heavy bleeding is judged by how much it gets in the way of her life.' },
  { key: 'ng73', title: 'NICE NG73: period pain that affects daily activities', url: 'https://www.nice.org.uk/guidance/ng73/chapter/Recommendations', used: 'Pain that affects daily activities is worth a review.' },
  { key: 'acogPmd', title: 'ACOG Clinical Practice Guideline 7 (2023): premenstrual disorders', url: 'https://pubmed.ncbi.nlm.nih.gov/37973069/', used: 'Mood symptoms that get in the way of daily life are worth a review. The count of 2 cycles and the 7-of-10 mark are our judgement.' },
  { key: 'apple', title: 'Apple Cycle Tracking: cycle deviation notifications', url: 'https://support.apple.com/120356', used: 'Precedent for checks over about 6 months, and for spotting in 2 or more cycles.' },
];
export const TITLE = 'This is worth talking to a doctor about';
export const NOTE = 'These come only from what you logged. They are not a diagnosis, and there is often a simple explanation. A doctor can look into it with you. Your summary for a doctor (in settings) lists the same figures to take along.';
export const URGENT = 'Get medical help now if you soak through a pad or tampon every hour, feel faint or dizzy, or have severe pain that doesn\'t ease.';
const PAUSED = {
  pregnant: 'These checks are paused while you are pregnant.',
  postpartum: 'These checks are paused after a birth and while breastfeeding, because bleeding and cycles follow different rules then.',
  hormonalContraception: 'These checks are paused while you use hormonal contraception, because bleeds on it are not a natural cycle.',
};

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const list = xs => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const pausedBy = s => (s.situation?.pregnant || s.pregnancy ? 'pregnant' : s.postpartum || s.situation?.postpartum ? 'postpartum' : s.situation?.hormonalContraception ? 'hormonalContraception' : null);

/** The checks that apply today. Never changes her data.
 *  @returns {{version, reviewStatus, applicable, why, lookback:{from,to,days}, checks:Array<{id,title,seen,source}>, note, urgent, sources}} */
export function doctorChecks(s, today) {
  const T = THRESHOLDS, from = addDays(today, -T.LOOKBACK_DAYS);
  const base = { version: DOCTOR_CHECKS_VERSION, reviewStatus: REVIEW_STATUS, lookback: { from, to: today, days: T.LOOKBACK_DAYS }, checks: [], note: NOTE, urgent: URGENT, sources: SOURCES };
  if (!hasConsent(s)) return { ...base, applicable: false, why: null };
  const paused = pausedBy(s);
  if (paused) return { ...base, applicable: false, why: PAUSED[paused] };

  const since = restartDate(s, today), midlife = !!s.situation?.perimenopause;
  const lo = since && since > from ? since : from; // logs before her last pregnancy ended are not used
  const starts = s.periods.map(p => p.start).filter(d => d <= today).sort();
  const cycleOf = date => starts.filter(st => st <= date).at(-1) || 'before'; // the cycle a day belongs to
  const spans = pregnantSpans(s), crosses = c => spans.some(p => c.start < p.to && c.nextStart > p.from);
  const cs = cycles(s).filter(c => c.usable && c.nextStart <= today && c.nextStart >= lo && c.start >= (since || '') && !crosses(c));
  const lens = cs.map(c => c.length);
  const days = Object.entries(s.days).filter(([d]) => d >= lo && d <= today).sort(([a], [b]) => a.localeCompare(b));
  const byCycle = pred => { const hit = days.filter(([d, v]) => pred(v, d)); return { days: hit.length, cycles: new Set(hit.map(([d]) => cycleOf(d))).size }; };
  const checks = [], add = (id, seen, source) => checks.push({ id, title: TITLE, seen, source });

  if (!midlife) {
    const short = lens.filter(l => l < T.CYCLE_MIN_DAYS), long = lens.filter(l => l > T.CYCLE_MAX_DAYS), out = short.length + long.length;
    if (out >= T.MIN_TIMES) {
      const parts = [short.length ? `${short.length} shorter than ${T.CYCLE_MIN_DAYS} days (${list(short.map(String))})` : null, long.length ? `${long.length} longer than ${T.CYCLE_MAX_DAYS} days (${list(long.map(String))})` : null].filter(Boolean);
      add('cycleLength', `Of your last ${plural(lens.length, 'cycle')}, ${parts.join(' and ')}. Most cycles are between ${T.CYCLE_MIN_DAYS} and ${T.CYCLE_MAX_DAYS} days.`, 'figo2018');
    }
    if (lens.length >= T.MIN_CYCLES_FOR_VARIATION) {
      const min = Math.min(...lens), max = Math.max(...lens);
      if (max - min > T.VARIATION_DAYS) add('variation', `Your last ${lens.length} cycles were between ${min} and ${max} days long, a difference of ${max - min} days. A difference of up to about ${T.VARIATION_DAYS} days is usual.`, 'figo2018');
    }
    const last = starts.at(-1);
    if (last && (!since || last > since)) {
      const n = diffDays(last, today);
      if (n >= T.NO_PERIOD_DAYS) add('noPeriod', `No period has been logged for ${n} days (your last logged start was ${human(last)}). If you have had a period since, log it and this goes away.`, 'acog651');
    }
  }
  const longPs = s.periods.filter(p => p.end && p.start >= lo && p.start <= today).map(p => diffDays(p.start, p.end) + 1).filter(n => n > T.PERIOD_MAX_DAYS);
  if (longPs.length >= T.MIN_TIMES) add('longPeriods', `${longPs.length} of your periods in the last 6 months lasted longer than ${T.PERIOD_MAX_DAYS} days (${list(longPs.map(String))} days).`, 'figo2018');

  const inPeriod = d => s.periods.some(p => p.end && p.start <= d && d <= p.end);
  const spot = byCycle((v, d) => v.bleeding === 'spotting' && !inPeriod(d));
  if (spot.cycles >= T.MIN_TIMES) add('spotting', `You logged spotting between periods in ${spot.cycles} cycles in the last 6 months (${plural(spot.days, 'day')} in total).`, 'apple');

  const heavy = byCycle(v => (v.flow === 'heavy' || v.flow === 'very_heavy') && v.flowImpact === 'yes');
  if (heavy.cycles >= T.MIN_TIMES) add('heavyFlow', `In ${heavy.cycles} cycles in the last 6 months, you logged heavy or very heavy bleeding that got in the way of your day (${plural(heavy.days, 'day')} in total).`, 'ng88');

  const pain = byCycle(v => v.painImpact === 'yes');
  if (pain.cycles >= T.MIN_TIMES) add('painImpact', `In ${pain.cycles} cycles in the last 6 months, you logged pain that stopped you doing your usual things (${plural(pain.days, 'day')} in total).`, 'ng73');

  // 23 Dec 2026 (audit fixes-mind-cycle.md §3): mood symptoms that stop daily life. Only her own two taps on the same
  // day: a low, anxious or irritable mood, and a 7+ of 10 answer to "how much did cycle symptoms affect your usual
  // activities". In 2 or more cycles [J]. The wording names no condition.
  const moodHit = byCycle((v, d) => ['low', 'anxious', 'irritable'].includes(v.mood) && (s.impact?.[d]?.value ?? -1) >= T.MOOD_IMPACT_FROM);
  if (moodHit.cycles >= T.MIN_TIMES) add('moodImpact', `In ${moodHit.cycles} cycles in the last 6 months, you logged a low, anxious or irritable mood on days your symptoms made usual activities very hard (${plural(moodHit.days, 'day')} in total).`, 'acogPmd');

  return { ...base, applicable: true, why: null, checks };
}

/** What the screen shows: the checks, unless she hid them recently and nothing new has appeared since. */
export function doctorCard(s, today) {
  const r = doctorChecks(s, today);
  if (!r.applicable || !r.checks.length) return null;
  const h = s.settings?.doctorChecksHidden;
  if (h?.on && diffDays(h.on, today) >= 0 && diffDays(h.on, today) < THRESHOLDS.HIDE_DAYS && r.checks.every(c => (h.ids || []).includes(c.id))) return null;
  return r;
}
/** "Hide for now": hides the card for HIDE_DAYS, or until a new check appears. The doctor summary still lists them. */
export function hideDoctorChecks(s, today) {
  if (!hasConsent(s)) throw new CycleError('NO_CONSENT');
  s.settings.doctorChecksHidden = { on: today, ids: doctorChecks(s, today).checks.map(c => c.id) };
  return s;
}

/** A next step when her period is later than her range (audit gap 6). The app cannot tell whether she is pregnant and
 *  never suggests that she is: it says what a home test is for, and when a doctor is the next step. Null when there
 *  is nothing to add (not overdue; pregnant or postpartum; or, at 90 days, in situations where a long gap is expected). */
export function overdueNextStep(s, today, est) {
  if (!hasConsent(s) || !est?.lastStart) return null;
  const paused = pausedBy(s);
  if (paused === 'pregnant' || paused === 'postpartum') return null;
  const since = restartDate(s, today);
  if (since && est.lastStart <= since) return null; // no period logged since her pregnancy ended: nothing to count from
  const n = diffDays(est.lastStart, today), T = THRESHOLDS;
  if (n >= T.NO_PERIOD_DAYS) {
    if (paused || s.situation?.perimenopause) return null;
    return { level: 'doctor', days: n, text: `It has been ${n} days since your last logged period. If there's a chance you could be pregnant, a home pregnancy test can tell you. If not, this is worth talking to a doctor about. This app can't tell whether you are pregnant.` };
  }
  if (!est.overdue && est.status !== 'stale') return null;
  return { level: 'test', days: n, text: `Periods do not always come on time. If there's a chance you could be pregnant, a home pregnancy test can tell you. If your period still hasn't come by ${human(addDays(est.lastStart, T.NO_PERIOD_DAYS))} (3 months after your last one), talk to a doctor. This app can't tell whether you are pregnant.` };
}

/** Plain lines for the doctor summary. */
export const doctorChecksLines = r => r.checks.map(c => `  ${c.seen}`);
