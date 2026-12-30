// "Your cycles at a glance" (added 22 Dec 2026, five-star roadmap: docs/roadmap/cycle.md). Clue's Analysis tab and Flo's
// cycle history show a woman her own figures; Shred had them only inside the doctor summary. Pure functions: no
// storage, no DOM, nothing sent anywhere.
//
// What it is: plain figures from HER logs (how long her cycles and periods were, the shortest and longest, a bar per
// cycle) and a simple symptom history (on which cycle days she logged the stronger answers). Nothing is estimated,
// predicted or interpreted here, no pattern is claimed, and a day without an entry is unknown.
// The one outside figure is a line of CONTEXT: the limits FIGO 2018 describes as usual for adults, taken from the
// constants and source list the doctor checks already use (doctorchecks.js THRESHOLDS and SOURCES: Munro et al.,
// "The two FIGO systems for normal and abnormal uterine bleeding symptoms and classification of causes of abnormal
// uterine bleeding in the reproductive years: 2018 revisions", Int J Gynaecol Obstet 2018, doi:10.1002/ijgo.12666).
// It is shown beside her figures without a verdict; whether something is worth raising with a doctor is decided only
// by doctorchecks.js, under its own rules and pauses. The context line is hidden whenever those checks are paused
// (pregnancy, after a birth, hormonal contraception) and in perimenopause, where those limits do not apply.
import { fertileOn } from './fertile.js';
import { addDays, diffDays, human } from './dates.js';
import { hasConsent, cycles, restartDate, categoryOn, CATEGORIES, CycleError, observedBleeding, PLAUSIBLE } from './model.js';
import { pregnantSpans } from './checkins.js';
import { doctorChecks, THRESHOLDS } from './doctorchecks.js';

export const GLANCE_VERSION = 'cycle-glance-0.1.0';
export const GLANCE = Object.freeze({ MONTHS: [6, 12], MAX_BARS: 12, SYMPTOM_CYCLES: 6, GRID_DAYS: 45, GRID_MIN_CYCLES: 2 }); // UI choices, not physiology. [J] GRID_MIN_CYCLES: one cycle alone has nothing to sit beside
export const CONTEXT = `For comparison only: published guidance for adults (FIGO 2018) describes cycles of ${THRESHOLDS.CYCLE_MIN_DAYS} to ${THRESHOLDS.CYCLE_MAX_DAYS} days, a difference of up to about ${THRESHOLDS.VARIATION_DAYS} days between the shortest and longest, and periods of up to ${THRESHOLDS.PERIOD_MAX_DAYS} days as usual. Many people sit outside these at times. This is context, not a judgement about you.`;
export const NOTE = 'These are your own logged figures. Nothing here is an estimate or a medical opinion, and days you did not log are unknown.';

const median = xs => { const a = [...xs].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const stats = xs => (xs.length ? { count: xs.length, typical: median(xs), shortest: Math.min(...xs), longest: Math.max(...xs), spread: Math.max(...xs) - Math.min(...xs) } : null);

/** Her figures for the last `months` months (about 30.5 days each). Never changes her data. */
export function cycleGlance(s, today, { months = 6 } = {}) {
  if (!hasConsent(s)) throw new CycleError('NO_CONSENT');
  if (!GLANCE.MONTHS.includes(months)) throw new CycleError('INVALID_INPUT');
  const since = restartDate(s, today), back = addDays(today, -Math.round(months * 30.5)), from = since && since > back ? since : back; // after a pregnancy, only since it ended
  const spans = pregnantSpans(s), crosses = c => spans.some(p => c.start < p.to && c.nextStart > p.from);
  const all = cycles(s).filter(c => c.nextStart <= today && c.nextStart >= from && c.start >= (since || '')).map(c => ({ start: c.start, nextStart: c.nextStart, length: c.length, usable: c.usable && !crosses(c) }));
  const cyc = stats(all.filter(c => c.usable).map(c => c.length));
  const per = stats(s.periods.filter(p => p.end && p.start >= from && p.start <= today).map(p => diffDays(p.start, p.end) + 1));
  const longest = Math.max(1, ...all.map(c => c.length));
  const bars = all.slice(-GLANCE.MAX_BARS).map(c => ({ ...c, label: human(c.start), pct: Math.round(c.length / longest * 100) }));
  const dc = doctorChecks(s, today), context = dc.applicable && !s.situation?.perimenopause && (cyc || per) ? CONTEXT : null;
  const lines = [];
  if (cyc) lines.push(cyc.count === 1 ? `1 cycle logged in the last ${months} months: ${cyc.typical} days.` : `${cyc.count} cycles in the last ${months} months: typically ${cyc.typical} days, from ${cyc.shortest} to ${cyc.longest} (a difference of ${plural(cyc.spread, 'day')}).`);
  else lines.push(`No complete cycle in the last ${months} months yet. A cycle is counted once two period starts are logged.`);
  const left = all.filter(c => !c.usable).length; if (left) lines.push(`${plural(left, 'gap')} left out of these figures (marked as a missed log, an unusual length that you have not confirmed, or a pregnancy).`);
  if (per) lines.push(per.count === 1 ? `1 period with an end date: ${plural(per.typical, 'day')}.` : `${per.count} periods with an end date: typically ${plural(per.typical, 'day')}, from ${per.shortest} to ${per.longest}.`);
  else lines.push('No period with an end date yet, so period length is not shown.');
  return { version: GLANCE_VERSION, months, from, to: today, cycles: cyc, periods: per, bars, lines, context, note: NOTE };
}

const recentCycles = (s, today, count) => {
  const since = restartDate(s, today), starts = s.periods.map(p => p.start).filter(d => d <= today && (!since || d >= since)).sort();
  return starts.map((st, i) => ({ start: st, end: starts[i + 1] ? addDays(starts[i + 1], -1) : today, current: i === starts.length - 1 })).slice(-count);
};
const symptomDefs = s => [{ key: 'flow', label: 'Flow', what: 'heavy or very heavy', strong: v => v === 'heavy' || v === 'very_heavy' },
  ...Object.entries(CATEGORIES).filter(([k]) => categoryOn(s, k)).map(([k, c]) => ({ key: k, label: c.label, what: c.notableLabel, strong: v => c.notable.includes(v) }))];

/** A simple symptom history: for each category she switched on, and for flow, the cycle days with a stronger answer in
 *  each of her last few cycles (the current one included). Counts only what she logged; claims no pattern.
 *  @returns {Array<{key, label, what, cycles: Array<{start, current, logged, days: number[]}>, text}>} rows with at least one entry */
export function symptomHistory(s, today, { count = GLANCE.SYMPTOM_CYCLES } = {}) {
  if (!hasConsent(s)) throw new CycleError('NO_CONSENT');
  const spansOf = recentCycles(s, today, count);
  if (!spansOf.length) return [];
  const defs = symptomDefs(s), out = [];
  for (const def of defs) {
    const cs = spansOf.map(sp => {
      let logged = 0; const days = [];
      for (const [d, v] of Object.entries(s.days)) if (d >= sp.start && d <= sp.end && v[def.key] != null) { logged++; if (def.strong(v[def.key])) days.push(diffDays(sp.start, d) + 1); }
      return { start: sp.start, current: sp.current, logged, days: days.sort((a, b) => a - b) };
    });
    if (!cs.some(c => c.logged)) continue;
    const text = [...cs].reverse().map(c => `${human(c.start)}${c.current ? ' (current)' : ''}: ${!c.logged ? 'not logged' : c.days.length ? `day ${c.days.join(', ')}` : `logged on ${plural(c.logged, 'day')}, none ${def.key === 'flow' ? 'heavy' : 'stronger'}`}`).join(' · ');
    out.push({ key: def.key, label: def.label, what: def.what, cycles: cs, text });
  }
  return out;
}

/** One symptom drawn as a grid (29 Dec 2026): a row per cycle, newest first, and a mark per day. The same cycles, answers
 *  and "stronger" rule as symptomHistory above; it draws her entries and claims no pattern.
 *  cells: 'strong' | 'logged' (answered, not one of the stronger answers) | null (nothing logged for it: unknown).
 *  @returns {{ options: [{key, label}], key, label, what, enough, days, rows: [{start, current, cells, cut}], spoken }} cut: that cycle goes on past the last day drawn; or null when she has logged none */
export function symptomGrid(s, today, key = null, { count = GLANCE.SYMPTOM_CYCLES } = {}) {
  const hist = symptomHistory(s, today, { count }); if (!hist.length) return null;
  const h = hist.find(r => r.key === key) || hist.find(r => r.key !== 'flow') || hist[0], def = symptomDefs(s).find(x => x.key === h.key);
  const rows = recentCycles(s, today, count).reverse().map(c => {
    const n = diffDays(c.start, c.end) + 1;
    return { start: c.start, current: c.current, cut: n > GLANCE.GRID_DAYS, cells: Array.from({ length: Math.min(n, GLANCE.GRID_DAYS) }, (_, i) => { const v = s.days[addDays(c.start, i)]?.[h.key]; return v == null ? null : def.strong(v) ? 'strong' : 'logged'; }) };
  });
  return { options: hist.map(r => ({ key: r.key, label: r.label })), key: h.key, label: h.label, what: h.what, enough: rows.filter(r => r.cells.some(Boolean)).length >= GLANCE.GRID_MIN_CYCLES,
    days: Math.max(...rows.map(r => r.cells.length)), rows, spoken: `${h.label}: cycle days with ${h.what}. ${h.text}. Other days: not logged, or logged as less.` };
}

/** Her cycles as rows of dots (29 Dec 2026), newest first: her own logged dates, and the most likely
 *  fertile days when fertile.js gives them (estimated). A gap that holds a pregnancy is not a cycle and gets no row.
 *  cells: 'period' (a period day she logged) | 'today' | 'fertile' (estimated) | null (any other day, logged or not).
 *  @returns {Array<{ start, length, current, counted, cut, cells, periodDays, text }>} */
export function cycleRows(s, today, { count = Infinity, fertile = [] } = {}) {
  if (!hasConsent(s)) throw new CycleError('NO_CONSENT');
  const spans = pregnantSpans(s), now = !!(s.situation?.pregnant || s.pregnancy), known = new Map(cycles(s).map(c => [c.start, c]));
  const starts = [...new Set(s.periods.map(p => p.start))].filter(d => d <= today).sort();
  return starts.map((start, i) => {
    const next = starts[i + 1] || null, current = !next, length = next ? diffDays(start, next) : diffDays(start, today) + 1;
    if (spans.some(p => start < p.to && (next || addDays(today, 1)) > p.from) || (current && (now || length > PLAUSIBLE.max))) return null; // no end in sight: a day count would say nothing
    const days = Array.from({ length }, (_, k) => addDays(start, k)), isPeriod = d => observedBleeding(s, d) === 'period';
    const cells = days.slice(0, GLANCE.GRID_DAYS).map(d => (d === today ? 'today' : isPeriod(d) ? 'period' : fertileOn(d, fertile) === 'likely' ? 'fertile' : null)), periodDays = days.filter(isPeriod).length, counted = current || !!known.get(start)?.usable;
    return { start, length, current, counted, cut: length > GLANCE.GRID_DAYS, cells, periodDays, todayPeriod: current && isPeriod(today), text: `${plural(length, 'day')}${current ? ' so far' : counted ? '' : ', not counted'}` };
  }).filter(Boolean).reverse().slice(0, count);
}
