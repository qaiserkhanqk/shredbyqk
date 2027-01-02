// Her own numbers by phase (QK, 1 Jan 2027): sleep, resting heart rate, heart-rate variation and logged energy in each
// of the four estimated phases, against her own usual. Pure: no storage, no DOM, nothing sent anywhere.
//
// Where the data stays: the nights come from the app's Apple Health summary and are READ here while the page is drawn.
// Nothing about her cycle is handed back, and no night is copied into the Cycle store.
// Phases: finished cycles only, counted back from the real next period (fertile.js `past`), so there is nothing here with
// hormones, in pregnancy, after a birth, in perimenopause or with irregular cycles. Still an estimate, and called one.
// What it never does: give a cause, compare her with other women, or change or suggest training or food by phase.
//
// Evidence that a pattern can be there at all (groups of women, not her; all three came from companies that sell the watches):
//   doi:10.1038/s41746-024-01394-0  11,590 women (WHOOP staff): resting heart rate lowest about day 5, highest about day 26
//   doi:10.1177/17455057261503611   7,279 naturally cycling women (Google staff): about 3 bpm and 6 ms (14%) between
//                                   phases; sleep differed by 7 minutes, which the authors call negligible
// Against using it for training: doi:10.1249/MSS.0000000000004031 (24 women) and doi:10.1007/s40279-020-01319-3 (78 studies).
import { addDays } from './dates.js';
import { hasConsent, observedBleeding } from './model.js';
import { doctorChecks } from './doctorchecks.js';
import { primarySource, hrvSeries, nightSleepMin } from '../health.js';

export const PHASES = Object.freeze(['period', 'before', 'fertile', 'after']);
export const BY_PHASE = Object.freeze({
  MIN_CYCLES: 3,      // [J] about three finished cycles, each with enough nights in all four phases
  MIN_NIGHTS: 2,      // [J] nights per phase per cycle; fewer and that cycle does not count for that number
  MIN_SHARE: 0.75,    // [J] the app's own share for "repeated" (patterns.js PATTERN_PARAMS)
  RHR_UP: 2,          // [J] bpm above the rest of that cycle; the study average is about 3
  HRV_DOWN: 0.05,     // [J] 5% below the rest of that cycle; the study average is about 14%
  RECENT_DAYS: 3, MIN_RECENT: 2, // [J] "now" = today and the 2 days before, with at least 2 readings
});
export const USUAL_LINE = 'This is usual for you at this time.';
const LEFT_OUT = ['unwell', 'travel', 'alcohol', 'lateNight', 'hotOrColdRoom']; // model.js NIGHT_DISRUPTORS
const median = xs => { const a = [...xs].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const num = v => Number.isFinite(v) && v > 0;

/** One number from one device each: { sleep, rhr, hrv } as day → value. */
function series(health) {
  const one = (map, val) => { const src = primarySource(map); return new Map(Object.entries(map || {}).filter(([, v]) => v?.source === src).map(([d, v]) => [d, val(v)]).filter(([, v]) => num(v))); };
  return { sleep: one(health?.nights, nightSleepMin), rhr: one(health?.daily?.resting_hr, v => +v.value), hrv: new Map(hrvSeries(health?.nightly)?.rows || []) };
}
const DEFS = Object.freeze([{ id: 'sleep', label: 'Sleep', unit: 'min' }, { id: 'rhr', label: 'Resting heart rate', unit: 'bpm' }, { id: 'hrv', label: 'Heart-rate variation', unit: 'ms' }]);

/** Each finished cycle's days by phase. */
export const cyclesByPhase = (s, past) => past.map(r => {
  const end = addDays(r.likely.to, 14), next = s.periods.map(p => p.start).filter(d => d > r.start).sort()[0] || end, out = { period: [], before: [], fertile: [], after: [] };
  for (let d = r.start; d < next; d = addDays(d, 1)) out[observedBleeding(s, d) === 'period' ? 'period' : d < r.likely.from ? 'before' : d <= r.likely.to ? 'fertile' : 'after'].push(d);
  return out;
});
/** Per cycle, her middle value in each phase; only cycles with enough nights in all four. */
const perCycle = (s, cyc, map) => cyc.map(c => Object.fromEntries(PHASES.map(k => { const v = c[k].filter(d => !LEFT_OUT.some(x => s.days[d]?.[x])).map(d => map.get(d)).filter(num); return [k, v.length >= BY_PHASE.MIN_NIGHTS ? median(v) : null]; }))).filter(c => PHASES.every(k => c[k] != null));

/** @param fertile fertile.js fertileDays()   @param body { health: the app's S.health.data, held } or null
 *  @returns null (no estimate for her, or nothing to show) | { status: 'few'|'shown', needs, metrics: [{ id, label, unit, usual, phases: { [phase]: { value, diff } } }] }
 *  energy: value = % of her logged days called "lower than usual"; no usual and no diff. */
export function byPhase(s, fertile, body, today) {
  if (!s || !hasConsent(s) || !fertile?.past?.length) return null;
  const data = series(body?.health), cyc = cyclesByPhase(s, fertile.past), energy = Object.entries(s.days).filter(([d, v]) => d <= today && v.energy != null);
  if (!data.sleep.size && !data.rhr.size && !data.hrv.size && !energy.length) return null;
  const metrics = [];
  for (const d of DEFS) {
    const rows = perCycle(s, cyc, data[d.id]); if (rows.length < BY_PHASE.MIN_CYCLES) continue;
    const at = Object.fromEntries(PHASES.map(k => [k, median(rows.map(r => r[k]))])), usual = Math.round(median(PHASES.map(k => at[k])));
    metrics.push({ ...d, usual, phases: Object.fromEntries(PHASES.map(k => { const value = Math.round(at[k]); return [k, { value, diff: value - usual }]; })) });
  }
  const logged = cyc.map(c => Object.fromEntries(PHASES.map(k => [k, c[k].map(d => s.days[d]?.energy).filter(Boolean)]))).filter(c => PHASES.every(k => c[k].length >= BY_PHASE.MIN_NIGHTS));
  if (logged.length >= BY_PHASE.MIN_CYCLES) metrics.push({ id: 'energy', label: 'Lower energy', unit: '%', usual: null, phases: Object.fromEntries(PHASES.map(k => { const v = logged.flatMap(c => c[k]); return [k, { value: Math.round(v.filter(x => x === 'low').length / v.length * 100), diff: null }]; })) });
  return { status: metrics.length ? 'shown' : 'few', needs: BY_PHASE.MIN_CYCLES, metrics };
}

/**
 * May the page say USUAL_LINE today? Only when all of these hold:
 *   nothing is held: body.held is exactly false (the app's own illness, injury, pain and doctor checks; not knowing counts
 *     as held), she logged no unwell day or severe pain in the last 3 days, and no doctor check is open;
 *   today is after her possible fertile days and before her period (part 'after');
 *   resting heart rate was higher, or heart-rate variation lower, in that phase in 3 or more finished cycles and 3 in 4 of them;
 *   it is so again now, and neither number is beyond what those same days have shown in her earlier cycles.
 */
export function usualNow(s, fertile, body, today, { part = null } = {}) {
  if (part !== 'after' || !body || body.held !== false || !s || !hasConsent(s) || !fertile?.past?.length) return false;
  const B = BY_PHASE, recent = Array.from({ length: B.RECENT_DAYS }, (_, i) => addDays(today, -i));
  if (recent.some(d => s.days[d]?.unwell || s.days[d]?.pain === 'severe') || doctorChecks(s, today).checks.length) return false;
  const data = series(body.health), cyc = cyclesByPhase(s, fertile.past); let same = false;
  for (const [id, worse] of [['rhr', (v, base) => v - base >= B.RHR_UP], ['hrv', (v, base) => (base - v) / base >= B.HRV_DOWN]]) {
    const now = recent.map(d => data[id].get(d)).filter(num), rows = perCycle(s, cyc, data[id]);
    const seen = cyc.flatMap(c => c.after).filter(d => !LEFT_OUT.some(x => s.days[d]?.[x])).map(d => data[id].get(d)).filter(num);
    if (now.length && (!seen.length || (id === 'rhr' ? Math.max(...now) > Math.max(...seen) : Math.min(...now) < Math.min(...seen)))) return false; // beyond anything seen on these days
    if (now.length < B.MIN_RECENT || rows.length < B.MIN_CYCLES) continue;
    const base = r => median(['period', 'before', 'fertile'].map(k => r[k])), hit = rows.filter(r => worse(r.after, base(r))).length;
    if (hit >= B.MIN_CYCLES && hit / rows.length >= B.MIN_SHARE && worse(median(now), median(rows.map(base)))) same = true;
  }
  return same;
}
