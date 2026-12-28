// Sleep before her period, looked at backwards from CONFIRMED period starts (QK's brief, section 7 "Historical
// windows", and the reference check in section 13). Pure functions; no storage, no DOM, no prompts.
//
// For a completed cycle from confirmed start A to the next confirmed start B:
//   • narrow window = the nights labelled B−4 … B−1,
//   • broad window  = the nights labelled B−7 … B−1,
//   • comparison    = cycle days 4–10 of that SAME cycle, the nights labelled A+3 … A+9.
// These are night labels (the date a night's sleep is logged under), not timestamp differences.
//
// Which cycles: confirmed starts only (s.periods; predicted dates are never ground truth). Four starts give three
// completed intervals. From at most the RECENT (6) most recent completed cycles, the latest three ELIGIBLE ones are
// chosen BEFORE any sleep rating is looked at. Eligible means: usable (cycles() in model.js), comparison and broad
// windows do not overlap, no pregnancy inside it, after any restart, and no change of situation logged during it.
// If the latest three are too sparse, the answer is "Still learning": an older cycle is never picked to rescue a
// finding.
//
// Coverage (each of the three cycles): narrow 3 of 4 rated, broad 5 of 7 rated, comparison 4 of 7 rated. A missing
// night is never treated as Good. OK and Good both count as "rated, not Poor" for this binary comparison only; the raw
// grades are kept in the output. Nights marked Unwell or Travelling are left out (shown as unknown) because timing and
// sleep are less comparable then.
//
// Every number here is a product hypothesis to be checked, never a diagnostic criterion. A past frequency is not a
// probability of future sleep. This helper cannot schedule anything (see sleepoffer.js).
import { addDays, human } from './dates.js';
import { cycles, categoryOn, hasConsent, restartDate } from './model.js';
import { pregnantSpans } from './checkins.js';

export const SLEEP_RULE = Object.freeze({
  version: 'sleep-window-1.0.0', RECENT: 6, CYCLES: 3, PRE: 7, NARROW: 4, BASE_FROM_DAY: 4, BASE_TO_DAY: 10,
  NARROW_MIN: 3, BROAD_MIN: 5, BASE_MIN: 4, BROAD_DIFF: 0.30, GENERAL_SUPPORT_RATE: 0.5,
  note: 'Product hypotheses to check, not clinical criteria (QK brief, section 7). GENERAL_SUPPORT_RATE is an illustrative abstention rule, not a clinical cutoff.',
});
/** Every kind this can return. Findings are the first four. */
export const SLEEP_KINDS = Object.freeze(['pair-4-3', 'last-three', 'last-four', 'broad', 'general-support', 'no-finding', 'learning']);
export const FINDING_KINDS = Object.freeze(['pair-4-3', 'last-three', 'last-four', 'broad']);
/** Situations where a cycle-timed sleep claim is withheld (bleeds on hormonal contraception are not a natural cycle). */
const NOT_APPROPRIATE = ['pregnant', 'postpartum', 'hormonalContraception'];
const NIGHT_EXCLUDERS = ['unwell', 'travel'];

/** 'poor'|'ok'|'good' → 'p'|'o'|'g'; anything else → '.' (unknown, never Good). */
export const sleepCode = v => (v === 'poor' ? 'p' : v === 'ok' ? 'o' : v === 'good' ? 'g' : '.');
const rated = str => [...str].filter(v => v === 'p' || v === 'g' || v === 'o').length;
const poor = str => [...str].filter(v => v === 'p').length;
const rate = str => { const n = rated(str); return n ? poor(str) / n : 0; };
const valid = str => typeof str === 'string' && /^[pgo.]{7}$/.test(str);

/**
 * The core rule, on already-prepared rows (oldest to newest). Each row is { pre, base }: pre = nights B−7…B−1,
 * base = cycle days 4…10, as 7-character strings of p / g / o / . (unknown). Returns { kind, perCycle, narrow, broad }.
 * Same decisions as the brief's reference observedSleep (tests/sleep-observed.test.mjs checks both agree).
 */
export function classifySleepRows(rows, R = SLEEP_RULE) {
  const recent = (rows || []).slice(-R.CYCLES);
  const out = kind => ({ kind, narrow, broad, perCycle });
  let narrow = false, broad = false, perCycle = [];
  if (recent.length < R.CYCLES) return out('learning');
  const every = fn => recent.every(({ pre, base }) => fn(pre, base));
  if (!every((p, b) => valid(p) && valid(b) && rated(b) >= R.BASE_MIN)) return out('learning');
  perCycle = recent.map(({ pre, base }) => {
    const n = pre.slice(-R.NARROW);
    return { narrow: { rated: rated(n), poor: poor(n), of: R.NARROW }, broad: { rated: rated(pre), poor: poor(pre), of: R.PRE }, comparison: { rated: rated(base), poor: poor(base), of: 7 } };
  });
  narrow = every(p => rated(p.slice(-R.NARROW)) >= R.NARROW_MIN);
  broad = every(p => rated(p) >= R.BROAD_MIN);
  if (!narrow && !broad) return out('learning');
  // Poor through the comparison week too: not a cycle-timed finding. General support instead, never a disorder label.
  if (every((p, b) => rate(b) >= R.GENERAL_SUPPORT_RATE)) return out('general-support');
  if (narrow && every((p, b) => rate(p.slice(-R.NARROW)) > rate(b))) {
    if (every(p => p.endsWith('pppp'))) return out('last-four');  // said once: no second pair or three-night message
    if (every(p => p.endsWith('ppp'))) return out('last-three');
    if (every(p => p.slice(3, 5) === 'pp')) return out('pair-4-3'); // both nights −4 and −3 explicitly Poor every time
  }
  if (broad && every((p, b) => rate(p) - rate(b) >= R.BROAD_DIFF)) return out('broad');
  return out(broad ? 'no-finding' : 'learning');
}

/**
 * Pick the cycles and build the rows from her state. Chooses cycles on structure only, before reading any sleep value.
 * @returns {{ status, reason?, chosen:[{start,nextStart,preNights,baseNights,pre,base,rawPre,rawBase}], exclusions, excludedNights }}
 */
export function sleepWindowRows(s, today, R = SLEEP_RULE) {
  const exclusions = [], excludedNights = [];
  if (!hasConsent(s)) return { status: 'not-appropriate', reason: 'no_consent', chosen: [], exclusions, excludedNights };
  if (!categoryOn(s, 'sleep')) return { status: 'not-appropriate', reason: 'sleep_off', chosen: [], exclusions, excludedNights };
  if (s.pregnancy || NOT_APPROPRIATE.some(k => s.situation?.[k])) return { status: 'not-appropriate', reason: 'situation', chosen: [], exclusions, excludedNights };
  const since = restartDate(s, today), spans = pregnantSpans(s), log = s.situationLog || [];
  const completed = cycles(s).filter(c => c.nextStart <= today && (!since || c.start >= since)).slice(-R.RECENT);
  const eligible = [];
  for (const c of completed) {
    const baseEnd = addDays(c.start, R.BASE_TO_DAY - 1), preFrom = addDays(c.nextStart, -R.PRE);
    let why = null;
    if (!c.usable) why = 'unusable';
    else if (baseEnd >= preFrom) why = 'windows_overlap';
    else if (spans.some(p => c.start < p.to && c.nextStart > p.from)) why = 'pregnancy';
    else if (log.some(e => e.at && e.at.slice(0, 10) >= c.start && e.at.slice(0, 10) <= c.nextStart)) why = 'situation_changed';
    if (why) exclusions.push({ start: c.start, nextStart: c.nextStart, reason: why }); else eligible.push(c);
  }
  const chosen = eligible.slice(-R.CYCLES).map(c => {
    const night = d => {
      const day = s.days[d];
      if (day && NIGHT_EXCLUDERS.some(k => day[k] === true)) { if (day.sleep != null) excludedNights.push({ date: d, reason: NIGHT_EXCLUDERS.find(k => day[k] === true) }); return '.'; }
      return sleepCode(day?.sleep);
    };
    const preNights = Array.from({ length: R.PRE }, (_, j) => addDays(c.nextStart, j - R.PRE));
    const baseNights = Array.from({ length: R.BASE_TO_DAY - R.BASE_FROM_DAY + 1 }, (_, j) => addDays(c.start, R.BASE_FROM_DAY - 1 + j));
    return { start: c.start, nextStart: c.nextStart, preNights, baseNights,
      pre: preNights.map(night).join(''), base: baseNights.map(night).join(''),
      rawPre: preNights.map(d => s.days[d]?.sleep ?? null), rawBase: baseNights.map(d => s.days[d]?.sleep ?? null) };
  });
  return { status: chosen.length < R.CYCLES ? 'insufficient' : 'ok', chosen, exclusions, excludedNights };
}

const STARTS_TEXT = cs => cs.map(c => human(c.nextStart)).join(', ').replace(/, ([^,]*)$/, ' and $1');
const TEXT = {
  'pair-4-3': cs => `You rated sleep poor on both nights 4 and 3 before each of your last three logged periods (periods starting ${STARTS_TEXT(cs)}).`,
  'last-three': cs => `You rated sleep poor on each of the last three nights before each of your last three logged periods (periods starting ${STARTS_TEXT(cs)}).`,
  'last-four': cs => `You rated sleep poor on each of the last four nights before each of your last three logged periods (periods starting ${STARTS_TEXT(cs)}).`,
  broad: cs => `In each of your last three logged cycles, you rated sleep poor more often in the week before your period than on days 4 to 10 of that cycle (periods starting ${STARTS_TEXT(cs)}).`,
  'general-support': () => 'You rated sleep poor through much of the month, not only before your period, so this is not shown as a cycle pattern. Sleep help is here whenever you want it.',
  'no-finding': () => 'No repeated sleep pattern before your period in your last three logged cycles.',
  learning: () => 'Still learning. This needs three recent cycles with enough nights rated before your period and on days 4 to 10.',
};
const STATUS = kind => (FINDING_KINDS.includes(kind) ? 'observation' : kind === 'learning' ? 'insufficient' : 'none');

/**
 * Her retrospective sleep observation. Never changes data. Returns null without core consent.
 * { kind, status: observation|insufficient|none|not-appropriate, finding, offsets, ruleVersion, periodStarts,
 *   cycles (dates, grades, counts), coverage, exclusions, excludedNights, suppressed, text }
 */
export function observedSleep(s, today, R = SLEEP_RULE) {
  if (!hasConsent(s)) return null;
  const w = sleepWindowRows(s, today, R);
  const base = { ruleVersion: R.version, rule: R, exclusions: w.exclusions, excludedNights: w.excludedNights };
  if (w.status === 'not-appropriate') {
    const text = w.reason === 'situation' ? 'Cycle-timed sleep observations are paused in pregnancy, after a birth and on hormonal contraception. General sleep help is still here.' : 'Turn on sleep logging to see whether the nights before your period are different.';
    return { ...base, kind: 'learning', status: 'not-appropriate', finding: false, offsets: null, periodStarts: [], cycles: [], coverage: null, suppressed: w.reason, text };
  }
  const c = classifySleepRows(w.chosen, R);
  const cyclesOut = w.chosen.map((x, i) => ({ start: x.start, nextStart: x.nextStart, preNights: x.preNights, baseNights: x.baseNights, pre: x.pre, base: x.base, rawPre: x.rawPre, rawBase: x.rawBase, counts: c.perCycle[i] || null }));
  const periodStarts = w.chosen.length ? [w.chosen[0].start, ...w.chosen.map(x => x.nextStart)] : [];
  const coverage = c.perCycle.length ? { narrow: c.perCycle.map(p => `${p.narrow.rated}/${p.narrow.of}`), broad: c.perCycle.map(p => `${p.broad.rated}/${p.broad.of}`), comparison: c.perCycle.map(p => `${p.comparison.rated}/${p.comparison.of}`), narrowOk: c.narrow, broadOk: c.broad } : null;
  const offsets = { 'pair-4-3': [-4, -3], 'last-three': [-3, -2, -1], 'last-four': [-4, -3, -2, -1], broad: [-7, -1] }[c.kind] || null;
  const suppressed = c.kind === 'general-support' ? 'poor_all_month' : c.kind === 'learning' ? (w.chosen.length < R.CYCLES ? 'too_few_eligible_cycles' : 'coverage') : null;
  return { ...base, kind: c.kind, status: STATUS(c.kind), finding: FINDING_KINDS.includes(c.kind), offsets, periodStarts, cycles: cyclesOut, coverage, suppressed, text: TEXT[c.kind](w.chosen) };
}
